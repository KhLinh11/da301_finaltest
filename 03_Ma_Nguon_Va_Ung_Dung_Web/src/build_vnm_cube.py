"""Export compact multidimensional Fact Cube (data_cube_vnm.json, < 2 MB)
from cleaned Vinamilk Parquet tables so Vercel Static Mode computes 100% real
filtered KPIs, 3-page Dashboard charts, detail tables, and 2-path Reconciliation
with ZERO hardcoded/mock numbers.
"""
from __future__ import annotations
import json
import math
import sys
from datetime import datetime
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import DIR_MODELS, DIR_PARQUET

STATIC_DATA_DIR = Path(__file__).resolve().parent.parent / "app" / "static" / "data"
STATIC_DATA_DIR.mkdir(parents=True, exist_ok=True)

REGION_LABEL = {
    "Bắc": "Miền Bắc",
    "Miền Bắc": "Miền Bắc",
    "Trung": "Miền Trung",
    "Miền Trung": "Miền Trung",
    "Nam": "Miền Nam",
    "Miền Nam": "Miền Nam",
}

CAT_COL_MAP = [
    ("Kem – phô mai", "rev_cat_kem_pho_mai"),
    ("Nước giải khát", "rev_cat_nuoc_giai_khat"),
    ("Sữa bột trẻ em", "rev_cat_sua_bot_tre_em"),
    ("Sữa chua uống", "rev_cat_sua_chua_uong"),
    ("Sữa chua ăn", "rev_cat_sua_chua_an"),
    ("Sữa hạt – đậu nành", "rev_cat_sua_hat_dau_nanh"),
    ("Sữa tươi tiệt trùng", "rev_cat_sua_tuoi_tiet_trung"),
    ("Sữa đặc", "rev_cat_sua_dac"),
]


def _norm_reg(r: str) -> str:
    return REGION_LABEL.get(str(r or "").strip(), str(r or "").strip())


def _sanitize(obj):
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: _sanitize(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize(v) for v in obj]
    return obj


def main():
    con = duckdb.connect(":memory:")
    panel_p = DIR_PARQUET / "outlet_week_panel.parquet"
    dist_p = DIR_PARQUET / "distributors_clean.parquet"
    rep_p = DIR_PARQUET / "sales_reps_clean.parquet"
    stock_p = DIR_PARQUET / "distributor_stock_clean.parquet"
    prod_p = DIR_PARQUET / "products_clean.parquet"
    order_p = DIR_PARQUET / "order_lines_clean.parquet"

    # 1. Master Dimensions & Region -> Distributors Mapping
    dist_rows = con.execute(
        f"SELECT distributor_id, distributor_name, province, region FROM '{dist_p}' ORDER BY distributor_id"
    ).fetchall()
    distributors = {}
    region_distributors = {"Miền Bắc": [], "Miền Trung": [], "Miền Nam": []}
    for did, dname, prov, reg in dist_rows:
        rn = _norm_reg(reg)
        distributors[did] = {"id": did, "name": dname, "province": prov, "region": rn}
        region_distributors.setdefault(rn, []).append(did)

    rep_rows = con.execute(
        f"SELECT r.rep_id, r.distributor_id, d.province, d.region, r.territory_type, r.route_km_per_day FROM '{rep_p}' r LEFT JOIN '{dist_p}' d ON r.distributor_id = d.distributor_id ORDER BY r.rep_id"
    ).fetchall()
    reps = {}
    for rid, did, prov, reg, terr, km in rep_rows:
        reps[rid] = {"id": rid, "distributor_id": did, "province": prov, "region": _norm_reg(reg), "territory_type": terr, "route_km_per_day": round(float(km or 0), 1)}

    # 2. Table 1: Multidimensional Sales/Orders/Returns/Stock Cube
    # Grain: year x ym x region x distributor_id x area_type x size_class
    cat_sum_sql = ", ".join(f"ROUND(SUM({col}), 0)" for _, col in CAT_COL_MAP)
    s_rows = con.execute(
        f"""
        SELECT year,
               strftime(week_start, '%Y-%m') AS ym,
               region,
               distributor_id,
               area_type,
               size_class,
               ROUND(SUM(net_revenue_vnd), 0) AS net_rev,
               ROUND(SUM(gross_revenue_vnd), 0) AS gross_rev,
               ROUND(SUM(discount_vnd), 0) AS disc_vnd,
               ROUND(SUM(return_vnd), 0) AS ret_vnd,
               CAST(SUM(orders_count) AS BIGINT) AS orders_cnt,
               ROUND(SUM(expected_visits), 2) AS exp_v,
               CAST(SUM(actual_visits) AS BIGINT) AS act_v,
               ROUND(SUM(stockout_rate), 6) AS so_sum,
               COUNT(*) AS row_cnt,
               {cat_sum_sql}
        FROM '{panel_p}'
        GROUP BY 1, 2, 3, 4, 5, 6
        ORDER BY 1, 2, 4, 5, 6
        """
    ).fetchall()

    sales_cube = []
    for r in s_rows:
        sales_cube.append([
            int(r[0]),           # 0: year
            str(r[1]),           # 1: ym
            _norm_reg(r[2]),     # 2: region
            str(r[3]),           # 3: distributor_id
            str(r[4]),           # 4: area_type
            str(r[5]),           # 5: size_class
            float(r[6] or 0),    # 6: net_revenue_vnd
            float(r[7] or 0),    # 7: gross_revenue_vnd
            float(r[8] or 0),    # 8: discount_vnd
            float(r[9] or 0),    # 9: return_vnd
            int(r[10] or 0),     # 10: orders_count
            float(r[11] or 0),   # 11: expected_visits
            int(r[12] or 0),     # 12: actual_visits
            float(r[13] or 0),   # 13: stockout_sum
            int(r[14] or 0),     # 14: row_cnt
            [float(r[15 + i] or 0) for i in range(len(CAT_COL_MAP))],  # 15: category net rev array
        ])

    # 3. Table 2: Visit & Route Load Cube
    # Grain: year x region x distributor_id x area_type x size_class x rep_id
    v_rows = con.execute(
        f"""
        SELECT year,
               region,
               distributor_id,
               area_type,
               size_class,
               rep_id,
               COUNT(DISTINCT canonical_outlet_id) AS outlets_cnt,
               ROUND(SUM(expected_visits), 2) AS exp_v,
               CAST(SUM(actual_visits) AS BIGINT) AS act_v,
               CAST(SUM(orders_count) AS BIGINT) AS orders_cnt,
               ROUND(SUM(net_revenue_vnd), 0) AS net_rev,
               ROUND(SUM(return_vnd), 0) AS ret_vnd,
               ROUND(SUM(stockout_rate), 6) AS so_sum,
               COUNT(*) AS row_cnt
        FROM '{panel_p}'
        GROUP BY 1, 2, 3, 4, 5, 6
        ORDER BY 1, 3, 6, 4, 5
        """
    ).fetchall()

    visit_rep_cube = [
        [
            int(r[0]),          # 0: year
            _norm_reg(r[1]),    # 1: region
            str(r[2]),          # 2: distributor_id
            str(r[3]),          # 3: area_type
            str(r[4]),          # 4: size_class
            str(r[5]),          # 5: rep_id
            int(r[6] or 0),     # 6: outlets_cnt (distinct within cell)
            float(r[7] or 0),   # 7: expected_visits
            int(r[8] or 0),     # 8: actual_visits
            int(r[9] or 0),     # 9: orders_count
            float(r[10] or 0),  # 10: net_revenue_vnd
            float(r[11] or 0),  # 11: return_vnd
            float(r[12] or 0),  # 12: stockout_sum
            int(r[13] or 0),    # 13: row_cnt
        ]
        for r in v_rows
    ]

    # 4. Exact Distinct Outlet Counts by (region, distributor_id, area_type, size_class)
    # (outlets are stable across 2024/2025; also store per-year exact counts for ALL combos)
    oc_rows = con.execute(
        f"""
        SELECT distributor_id, region, area_type, size_class,
               COUNT(DISTINCT canonical_outlet_id) AS cnt_all,
               COUNT(DISTINCT CASE WHEN year = 2024 THEN canonical_outlet_id END) AS cnt_2024,
               COUNT(DISTINCT CASE WHEN year = 2025 THEN canonical_outlet_id END) AS cnt_2025
        FROM '{panel_p}'
        GROUP BY 1, 2, 3, 4
        ORDER BY 1, 3, 4
        """
    ).fetchall()
    outlet_cells = [
        [str(r[0]), _norm_reg(r[1]), str(r[2]), str(r[3]), int(r[4]), int(r[5]), int(r[6])]
        for r in oc_rows
    ]

    # 5. Distributor x Category Stockout & Revenue Hotspot (for Step 3 Matrix Hotspot!)
    hs_rows = con.execute(
        f"""
        SELECT EXTRACT(YEAR FROM s.stock_date)::INT AS year,
               s.distributor_id,
               d.region,
               p.category,
               COUNT(*) AS sku_days,
               SUM(CASE WHEN s.stockout_flag = 1 THEN 1 ELSE 0 END) AS so_days,
               ROUND(100.0 * AVG(s.stockout_flag), 2) AS so_pct
        FROM '{stock_p}' s
        LEFT JOIN '{dist_p}' d ON s.distributor_id = d.distributor_id
        LEFT JOIN '{prod_p}' p ON s.sku = p.sku
        GROUP BY 1, 2, 3, 4
        ORDER BY 1, 2, 4
        """
    ).fetchall()
    stockout_hotspot = [
        [int(r[0]), str(r[1]), _norm_reg(r[2]), str(r[3]), int(r[4]), int(r[5]), float(r[6] or 0)]
        for r in hs_rows
    ]

    # 6. Category-level summary (orders & net sales from order_lines_clean for verification)
    tot_net_check = float(con.execute(f"SELECT ROUND(SUM(net_revenue_vnd), 0) FROM '{panel_p}'").fetchone()[0])
    tot_orders_check = int(con.execute(f"SELECT SUM(orders_count) FROM '{panel_p}'").fetchone()[0])
    tot_cat_sum = sum(sum(row[15]) for row in sales_cube)
    con.close()

    cube = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "source": "outlet_week_panel.parquet + distributor_stock_clean.parquet",
        "control_totals": {
            "net_revenue_vnd": tot_net_check,
            "orders_count": tot_orders_check,
            "sales_cube_rows": len(sales_cube),
            "visit_rep_cube_rows": len(visit_rep_cube),
            "cat_sum_vnd": tot_cat_sum,
        },
        "meta": {
            "categories": [c[0] for c in CAT_COL_MAP],
            "regions": ["Miền Bắc", "Miền Trung", "Miền Nam"],
            "region_distributors": region_distributors,
            "distributors": distributors,
            "reps": reps,
            "filter_options": {
                "year": ["2024", "2025"],
                "region": ["Miền Bắc", "Miền Trung", "Miền Nam"],
                "distributor_id": sorted(distributors.keys()),
                "area_type": ["Thành thị", "Nông thôn"],
                "size_class": ["A", "B", "C"],
            },
        },
        "sales_cols": ["year", "ym", "region", "distributor_id", "area_type", "size_class", "net_revenue_vnd", "gross_revenue_vnd", "discount_vnd", "return_vnd", "orders_count", "expected_visits", "actual_visits", "stockout_sum", "row_cnt", "cat_revs"],
        "sales_cube": sales_cube,
        "visit_cols": ["year", "region", "distributor_id", "area_type", "size_class", "rep_id", "outlets_cnt", "expected_visits", "actual_visits", "orders_count", "net_revenue_vnd", "return_vnd", "stockout_sum", "row_cnt"],
        "visit_rep_cube": visit_rep_cube,
        "outlet_cells": outlet_cells,
        "stockout_hotspot": stockout_hotspot,
    }

    out_p = STATIC_DATA_DIR / "data_cube_vnm.json"
    text = json.dumps(_sanitize(cube), ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    out_p.write_text(text, encoding="utf-8")
    size_kb = out_p.stat().st_size / 1024
    print(f"DONE! Wrote {out_p.name}: {size_kb:.1f} KB | sales_cube={len(sales_cube)} rows | visit_rep_cube={len(visit_rep_cube)} rows | net_rev={tot_net_check:,.0f} VNĐ")
    assert size_kb < 2048, f"Cube exceeded 2 MB: {size_kb:.1f} KB"


if __name__ == "__main__":
    main()
