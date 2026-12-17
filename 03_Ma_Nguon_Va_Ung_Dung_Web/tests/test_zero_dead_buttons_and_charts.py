"""Zero Dead Buttons Static Audit + Skill 07 Adaptive Chart Switching & Slicers/What-if Pytest Suite."""
import io
import re
from pathlib import Path

import httpx
import pytest

ROOT = Path(__file__).resolve().parents[2]
STATIC_DIR = ROOT / "03_Ma_Nguon_Va_Ung_Dung_Web/app/static"
BASE = "http://127.0.0.1:8000"


def test_no_dead_buttons_in_frontend():
    html = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
    js = (STATIC_DIR / "app.js").read_text(encoding="utf-8")

    # 1. Zero forbidden placeholder strings or alert()
    for forbidden in ("TODO", "coming soon", "chưa hỗ trợ", "alert("):
        assert forbidden.lower() not in html.lower(), f"Found '{forbidden}' in index.html"
        assert forbidden.lower() not in js.lower(), f"Found '{forbidden}' in app.js"

    # 2. Every <button> tag in index.html must have an onclick handler!
    buttons = re.findall(r"<button\b[^>]*>", html, flags=re.IGNORECASE)
    assert len(buttons) >= 15
    for b in buttons:
        assert "onclick=" in b, f"Dead button without onclick handler: {b}"


def test_adaptive_chart_switching():
    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        c.post("/api/step1/load-vinamilk")
        # Valid switches on ranking
        for ct in ("horizontal_bar", "lollipop", "pareto", "table"):
            r = c.post("/api/charts/render", json={"session_id": "preset_vnm_da07", "problem_type": "ranking", "chart_type": ct, "metric": "net_revenue_vnd", "dimension": "distributor_id"})
            assert r.status_code == 200, f"Ranking {ct} failed: {r.text}"
            assert r.json()["ok"] is True and len(r.json()["table_rows"]) > 0

        # Valid switches on financial_bridge & matrix_hotspot & causal_effect
        for pt, ct in [("financial_bridge", "waterfall"), ("financial_bridge", "diverging_bar"), ("matrix_hotspot", "heatmap"), ("matrix_hotspot", "grouped_bar_top5"), ("causal_effect", "bar_error_ci95"), ("causal_effect", "forest_love_plot")]:
            r = c.post("/api/charts/render", json={"session_id": "preset_vnm_da07", "problem_type": pt, "chart_type": ct})
            assert r.status_code == 200, f"{pt}/{ct} failed: {r.text}"

        # Forbidden chart types MUST be blocked with HTTP 400 + reason!
        r_bad1 = c.post("/api/charts/render", json={"session_id": "preset_vnm_da07", "problem_type": "composition", "chart_type": "donut", "dimension": "distributor_id"})
        assert r_bad1.status_code == 400 and "khóa" in r_bad1.json()["detail"].lower()

        r_bad2 = c.post("/api/charts/render", json={"session_id": "preset_vnm_da07", "problem_type": "financial_bridge", "chart_type": "pie"})
        assert r_bad2.status_code == 400

        r_bad3 = c.post("/api/charts/render", json={"session_id": "preset_vnm_da07", "problem_type": "target_vs_actual", "chart_type": "dual_axis"})
        assert r_bad3.status_code == 400


def test_slicers_and_whatif_real_recompute():
    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        c.post("/api/step1/load-vinamilk")
        q1 = c.post("/api/dashboard/query", json={"session_id": "preset_vnm_da07", "filters": {"distributor_id": "NPP01"}}).json()
        q2 = c.post("/api/dashboard/query", json={"session_id": "preset_vnm_da07", "filters": {"distributor_id": "NPP07"}}).json()
        assert q1["kpis"]["net_revenue_vnd"] != q2["kpis"]["net_revenue_vnd"]

        w15 = c.post("/api/whatif/simulate", json={"session_id": "preset_vnm_da07", "gross_margin_pct": 15, "visit_recovery_pct": 15, "stockout_reduction_pct": 50}).json()
        w25 = c.post("/api/whatif/simulate", json={"session_id": "preset_vnm_da07", "gross_margin_pct": 25, "visit_recovery_pct": 15, "stockout_reduction_pct": 50}).json()
        assert w25["scenarios"][1]["net_profit_impact"] > w15["scenarios"][1]["net_profit_impact"]


def test_custom_csv_dynamic_charts():
    csv_bytes = (
        "order_id,store_code,order_date,product_group,qty,unit_price,discount_pct\n"
        + "\n".join(f"ORD{i},SHOP{(i%5)+1},2025-0{(i%6)+1}-10,Nhom{(i%3)+1},{i+2},{(i%4+1)*100000},5" for i in range(1, 25))
    ).encode("utf-8")
    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        up = c.post("/api/step1/upload", files=[("files", ("custom_sales.csv", io.BytesIO(csv_bytes), "text/csv"))]).json()
        sid = up["session_id"]
        opts = c.get(f"/api/charts/options?session_id={sid}").json()
        assert len(opts["available_metrics"]) >= 1 and len(opts["available_dimensions"]) >= 1
        r = c.post("/api/charts/render", json={"session_id": sid, "problem_type": "ranking", "chart_type": "horizontal_bar"}).json()
        assert r["ok"] is True and len(r["table_rows"]) > 0
