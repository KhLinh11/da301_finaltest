"""8 Technical Gates Pytest Suite for Skills 01 & 02 (Data Quality, MV-01..08, PK->FK, KPI Cross-Verify, Idempotency)."""
import json
import sys
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "03_Ma_Nguon_Va_Ung_Dung_Web"))
sys.path.insert(0, str(ROOT / ".agents/skills/01_data_ingestion_and_cleaning/scripts"))
sys.path.insert(0, str(ROOT / ".agents/skills/02_kpi_and_eda_engine/scripts"))

from config_paths import DIR_PARQUET
from run_cleaning_gate0 import clean_dataframe_rules, run_preset_gate0
from metrics_engine import cross_verify_kpis, safe_ratio


def test_01_standardization_date_text_price10x():
    prods = pd.DataFrame([{"sku": "VM001", "list_price": 40000}])
    raw = pd.DataFrame([
        {"order_id": "O1", "sku": "VM001", "order_date": "15/02/2025", "outlet_type": "tạp hóa", "qty": 5, "unit_price": 400000, "discount_pct": 0},
        {"order_id": "O2", "sku": "VM001", "order_date": "2025-03-01", "outlet_type": "Siêu thị mini", "qty": 3, "unit_price": 40000, "discount_pct": 5},
    ])
    clean, q, d, rep = clean_dataframe_rules(raw, "order_lines.csv", products_df=prods)
    assert rep["gate1_pass"] is True
    assert list(clean["order_date"]) == ["2025-02-15", "2025-03-01"]
    assert clean.loc[0, "outlet_type"] == "Tạp hóa"
    assert clean.loc[0, "unit_price_raw"] == 400000
    assert clean.loc[0, "unit_price_clean"] == 40000
    assert clean.loc[0, "price_fixed_10x"] == 1


def test_02_deduplication_and_audit_log():
    raw = pd.DataFrame([
        {"visit_id": "V1", "outlet_id": "C1", "visit_date": "2025-01-05", "duration_min": 10},
        {"visit_id": "V1", "outlet_id": "C1", "visit_date": "2025-01-05", "duration_min": 10},
        {"visit_id": "V2", "outlet_id": "C2", "visit_date": "2025-01-06", "duration_min": 12},
    ])
    clean, q, d, rep = clean_dataframe_rules(raw, "visits.csv")
    assert rep["raw_rows"] == rep["clean_rows"] + rep["quarantine_rows"] + rep["duplicate_rows"]
    assert rep["duplicate_rows"] == 1
    assert rep["clean_rows"] == 2
    assert len(d) == 1


def test_03_missing_values_matrix():
    # (a) Missing critical key/date -> Quarantine with 4 trace columns
    raw_a = pd.DataFrame([
        {"order_id": "O1", "sku": "VM001", "order_date": None, "qty": 2, "unit_price": 40000},
        {"order_id": "O2", "sku": "VM001", "order_date": "2025-01-10", "qty": 2, "unit_price": 40000},
    ])
    c_a, q_a, _, rep_a = clean_dataframe_rules(raw_a, "orders_test.csv")
    assert len(q_a) == 1 and len(c_a) == 1
    for col in ("source_file", "source_row", "error_code", "quarantine_reason"):
        assert col in q_a.columns

    # (b) closing_stock_units = NaN stays NaN + stock_unknown_flag = 1 (NEVER becomes 0 when stockout_flag == 0!)
    raw_b = pd.DataFrame([{"stock_date": "2025-01-01", "distributor_id": "NPP01", "sku": "VM001", "closing_stock_units": np.nan, "stockout_flag": 0}])
    c_b, _, _, _ = clean_dataframe_rules(raw_b, "stock_test.csv")
    assert pd.isna(c_b.loc[0, "closing_stock_units"])
    assert c_b.loc[0, "stock_unknown_flag"] == 1

    # (c) Blank categorical -> "Không xác định"; (d) GPS (0,0) -> NaN + invalid_geo_flag=1 while row kept
    raw_cd = pd.DataFrame([{"outlet_id": "CH1", "area_type": "", "outlet_type": None, "latitude": 0.0, "longitude": 0.0, "qty": 5, "unit_price": 30000}])
    c_cd, _, _, _ = clean_dataframe_rules(raw_cd, "outlets_test.csv")
    assert len(c_cd) == 1
    assert c_cd.loc[0, "area_type"] == "Không xác định"
    assert c_cd.loc[0, "outlet_type"] == "Không xác định"
    assert pd.isna(c_cd.loc[0, "latitude"]) and c_cd.loc[0, "invalid_geo_flag"] == 1
    assert c_cd.loc[0, "net_sales_line"] == 150000


def test_04_preserve_valid_outliers_and_returns():
    rows = [{"order_id": f"O{i}", "sku": "VM001", "order_date": "2025-01-15", "qty": 10, "unit_price": 50000, "discount_pct": 0} for i in range(100)]
    rows.append({"order_id": "O_TET", "sku": "VM001", "order_date": "2025-01-18", "qty": 500, "unit_price": 50000, "discount_pct": 0})
    rows.append({"order_id": "O_RET", "sku": "VM001", "order_date": "2025-02-10", "qty": -4, "unit_price": 50000, "discount_pct": 0})
    clean, _, _, _ = clean_dataframe_rules(pd.DataFrame(rows), "orders.csv")
    tet_row = clean[clean["order_id"] == "O_TET"].iloc[0]
    ret_row = clean[clean["order_id"] == "O_RET"].iloc[0]
    assert tet_row["is_valid_outlier"] == 1
    assert ret_row["qty"] == -4 and ret_row["is_return"] == 1 and ret_row["net_sales_line"] < 0


def test_05_pk_fk_relation_and_zero_fanout():
    con = duckdb.connect(":memory:")
    try:
        panel_rev = float(con.execute(f"SELECT SUM(net_revenue_vnd) FROM '{DIR_PARQUET / 'outlet_week_panel.parquet'}'").fetchone()[0])
        ord_rev = float(con.execute(f"SELECT SUM(net_line_vnd) FROM '{DIR_PARQUET / 'order_lines_clean.parquet'}'").fetchone()[0])
        orphans = int(con.execute(f"SELECT COUNT(*) FROM '{DIR_PARQUET / 'order_lines_clean.parquet'}' WHERE canonical_outlet_id IS NULL").fetchone()[0])
        assert abs(panel_rev - ord_rev) < 1e-2
        assert orphans == 0
    finally:
        con.close()


def test_06_independent_kpi_reconciliation():
    assert safe_ratio(100, 0) is None
    assert safe_ratio(100, None) is None
    res = cross_verify_kpis()
    assert res["cross_verify_pass"] is True
    assert len(res["verification_rows"]) >= 5
    for row in res["verification_rows"]:
        assert row["rel_diff"] < 1e-6


def test_07_idempotency_replay():
    h1 = run_preset_gate0(100, 3.0)
    h2 = run_preset_gate0(100, 3.0)
    assert h1["control_totals"]["panel_rows"] == h2["control_totals"]["panel_rows"]
    assert h1["control_totals"]["canonical_outlets"] == h2["control_totals"]["canonical_outlets"]
    assert h1["control_totals"]["net_sales_panel_diff_vnd"] == 0.0


def test_08_missing_required_column_guard():
    before_mtime = (DIR_PARQUET / "outlet_week_panel.parquet").stat().st_mtime
    bad_df = pd.DataFrame([{"order_id": "O1", "qty": 5}])  # Missing sku, order_date, unit_price
    clean, _, _, rep = clean_dataframe_rules(bad_df, "bad_orders.csv", required_cols=["order_id", "sku", "order_date", "qty", "unit_price"])
    assert rep["gate1_pass"] is False
    assert "sku" in rep["missing_columns"]
    assert len(clean) == 0
    # Verify existing clean parquet remained untouched!
    assert (DIR_PARQUET / "outlet_week_panel.parquet").stat().st_mtime == before_mtime
