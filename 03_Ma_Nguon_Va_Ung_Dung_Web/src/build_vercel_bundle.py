"""Export a compact, 100% real-data static JSON bundle + ZIP into app/static/data/
so the web platform runs identically on Vercel Static Hosting AND localhost:8000.
"""
from __future__ import annotations
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import BG_DIRS, DIR_MODELS, DIR_OUTPUTS, DIR_PARQUET, ensure_dirs
from app.main import _resolve_session, _run_session_dashboard_query
from app.generic_pipeline import analyze_generic_dataset, ensure_sample_retail_2t

STATIC_DATA_DIR = Path(__file__).resolve().parent.parent / "app" / "static" / "data"
STATIC_DATA_DIR.mkdir(parents=True, exist_ok=True)


def _read_json(name: str):
    p = DIR_MODELS / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def main():
    ensure_dirs()
    print("Building Vercel static real-data bundle...", flush=True)

    bg12 = _read_json("bg1_bg2_profile.json")
    bg3 = _read_json("bg3_audit_summary.json")
    bg4 = _read_json("bg4_results.json")
    bg5 = _read_json("bg5_diagnostics.json")
    bg7 = _read_json("bg7_eval_results.json")
    bg8_10 = _read_json("bg8_bg9_bg10.json")
    dash = _run_session_dashboard_query(_resolve_session("preset_vnm_da07"), {})
    reports = []
    for key, d in BG_DIRS.items():
        if d.exists():
            for fp in sorted(d.iterdir()):
                if fp.is_file():
                    reports.append({"bg": key, "name": fp.name, "size_kb": round(fp.stat().st_size / 1024, 1)})
    sample_retail_2t = analyze_generic_dataset(ensure_sample_retail_2t(), "Case mẫu: Bán lẻ Tổng hợp (2 bảng)", "sample_retail_2t")

    # Also precompute lightweight summary tables for client-side Agent queries on Vercel
    con = duckdb.connect(":memory:")
    panel_p = DIR_PARQUET / "outlet_week_panel.parquet"
    orders_p = DIR_PARQUET / "order_lines_clean.parquet"
    stock_p = DIR_PARQUET / "distributor_stock_clean.parquet"
    dist_p = DIR_PARQUET / "distributors_clean.parquet"

    by_year = con.execute(
        f"""
        SELECT year,
               COUNT(DISTINCT canonical_outlet_id) AS canonical_outlets,
               ROUND(SUM(expected_visits), 1) AS planned_visits,
               SUM(actual_visits) AS actual_visits,
               ROUND(100.0 * SUM(actual_visits)/NULLIF(SUM(expected_visits),0), 2) AS compliance_pct,
               SUM(orders_count) AS orders_count,
               ROUND(SUM(net_revenue_vnd), 0) AS net_revenue_vnd,
               ROUND(SUM(return_vnd), 0) AS return_vnd
        FROM '{panel_p}' GROUP BY 1 ORDER BY 1
        """
    ).df().to_dict(orient="records")

    by_category = con.execute(
        f"""
        SELECT category,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(net_line_vnd), 0) AS net_revenue_vnd,
               ROUND(100.0 * SUM(net_line_vnd)/SUM(SUM(net_line_vnd)) OVER (), 2) AS share_pct
        FROM '{orders_p}' GROUP BY 1 ORDER BY net_revenue_vnd DESC
        """
    ).df().to_dict(orient="records")

    stockout_by_dist_year = con.execute(
        f"""
        SELECT s.distributor_id, d.province, d.region,
               EXTRACT(YEAR FROM s.stock_date)::INT AS year,
               COUNT(*) AS sku_days,
               SUM(CASE WHEN s.stockout_flag = 1 THEN 1 ELSE 0 END) AS stockout_sku_days,
               ROUND(100.0 * AVG(s.stockout_flag), 2) AS stockout_rate_pct
        FROM '{stock_p}' s
        LEFT JOIN '{dist_p}' d ON s.distributor_id = d.distributor_id
        GROUP BY 1,2,3,4
        ORDER BY stockout_rate_pct DESC
        """
    ).df().to_dict(orient="records")
    con.close()

    bundle = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "project": "VNM-GT-DA-07",
        "bg1_bg2": bg12,
        "bg3": bg3,
        "bg4": bg4,
        "bg5": bg5,
        "bg7": bg7,
        "bg8_bg9_bg10": bg8_10,
        "dashboard": dash,
        "reports": reports,
        "sample_retail_2t": sample_retail_2t,
        "agent_facts": {
            "by_year": by_year,
            "by_category": by_category,
            "stockout_by_dist_year": stockout_by_dist_year,
        },
    }

    def _sanitize_nan(obj):
        import math
        if isinstance(obj, float):
            return None if (math.isnan(obj) or math.isinf(obj)) else obj
        if isinstance(obj, dict):
            return {k: _sanitize_nan(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [_sanitize_nan(v) for v in obj]
        return obj

    out_json = STATIC_DATA_DIR / "vercel_bundle.json"
    out_json.write_text(json.dumps(_sanitize_nan(bundle), ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")

    # Copy ZIP deliverable into static/data/ so download works on Vercel too
    zip_src = DIR_OUTPUTS / "VNM_GT_DA_07_Full_Deliverables_BG1_BG10.zip"
    if zip_src.exists():
        shutil.copy2(zip_src, STATIC_DATA_DIR / zip_src.name)

    print(f"DONE! Wrote {out_json.name} ({out_json.stat().st_size/1024:.1f} KB) + ZIP to static/data/")


if __name__ == "__main__":
    main()
