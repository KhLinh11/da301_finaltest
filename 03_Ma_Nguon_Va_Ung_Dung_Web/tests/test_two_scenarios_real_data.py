"""Two Independent Real-Data Scenarios Verification Pytest Suite:
Scenario A: 50-row custom enterprise CSV (zero Vinamilk leakage, hidden GPS, dynamic filters & reconciliation).
Scenario B: Sample #1 Vinamilk 9-table dataset (Pages 1/2/3, 100% live KPI reconciliation).
"""
import io
import httpx

BASE = "http://127.0.0.1:8000"


def test_scenario_a_custom_50_row_csv_zero_leakage():
    # Generate 50-row custom retail CSV completely unrelated to Vinamilk
    rows = ["invoice_id,branch_name,sale_date,line_of_business,qty,unit_price,discount_pct,stockout_flag"]
    branches = ["ChiNhanh_Alpha", "ChiNhanh_Beta", "ChiNhanh_Gamma", "ChiNhanh_Delta", "ChiNhanh_Omega"]
    lobs = ["ThietBiVanPhong", "NoiThat", "PhanMem"]
    for i in range(1, 51):
        br = branches[i % 5]
        lob = lobs[i % 3]
        mo = (i % 6) + 1
        qty = (i % 7) + 1
        price = 250000 if lob == "ThietBiVanPhong" else (800000 if lob == "NoiThat" else 450000)
        so = 1 if i % 10 == 0 else 0
        rows.append(f"INV{i:03d},{br},2025-0{mo}-12,{lob},{qty},{price},0,{so}")
    csv_data = ("\n".join(rows) + "\n").encode("utf-8")

    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        # 1. Verify clean Landing & Header HTML (removed floating cards, 4 header buttons, and BG7 30-Q UI table!)
        html = c.get("/").text
        for removed in ("Tính toán Xác định 100%", "AI Agent Chống Bịa Số", "Strict Gate", "Demo Tự do", "Tài liệu & Báo cáo xuất bản", "Bộ 30 câu hỏi kiểm thử"):
            assert removed not in html, f"Removed UI element still present: {removed}"

        # 2. Upload 50-row CSV -> verify session_id created & has_gps == False
        up = c.post("/api/step1/upload", files=[("files", ("enterprise_50_rows.csv", io.BytesIO(csv_data), "text/csv"))]).json()
        assert up["ok"] is True and up["has_gps"] is False
        sid = up["session_id"]

        # 3. Verify Step 2 hides GPS & cleans exact 50 rows
        s2 = c.get(f"/api/step2/audit?session_id={sid}").json()
        assert s2["has_gps"] is False and s2["data"]["clean_rows"] == 50

        # 4. Verify Step 4 Dashboard + Live Reconciliation computes exact custom numbers (0 Vinamilk leakage!)
        dash_all = c.post("/api/dashboard/query", json={"session_id": sid, "filters": {}}).json()
        assert dash_all["kpis"]["records_count"] == 50
        assert dash_all["kpis"]["entities_count"] == 5
        assert dash_all["kpis"]["net_value"] < 1_000_000_000  # Far below Vinamilk's 2,116B VND!

        rec_all = c.post("/api/step4/reconcile", json={"session_id": sid, "filters": {}}).json()
        assert rec_all["all_matched"] is True

        # 5. Apply filter on branch_name -> verify BOTH Dashboard KPI & Reconciliation Table update dynamically!
        dash_f = c.post("/api/dashboard/query", json={"session_id": sid, "filters": {"branch_name": "ChiNhanh_Alpha"}}).json()
        rec_f = c.post("/api/step4/reconcile", json={"session_id": sid, "filters": {"branch_name": "ChiNhanh_Alpha"}}).json()
        assert dash_f["kpis"]["records_count"] == 10
        assert dash_f["kpis"]["net_value"] < dash_all["kpis"]["net_value"]
        assert rec_f["all_matched"] is True
        assert rec_f["rows"][0]["dash_val"] == dash_f["kpis"]["net_value"]

        # 6. Dynamic AI Agent suggestions reflect actual column names of this 50-row CSV!
        sug = c.get(f"/api/agent/suggestions?session_id={sid}").json()
        assert len(sug["suggestions"]) == 3
        assert any("branch_name" in s or "line_of_business" in s for s in sug["suggestions"])


def test_scenario_b_vinamilk_sample_9_tables():
    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        ld = c.post("/api/step1/load-vinamilk").json()
        assert ld["ok"] is True and ld["session_id"] == "preset_vnm_da07" and ld["has_gps"] is True

        dash = c.post("/api/dashboard/query", json={"session_id": "preset_vnm_da07", "filters": {}}).json()
        assert dash["is_preset_vnm"] is True
        assert len(dash["page1_reps"]) == 86 and len(dash["page2_distributors"]) == 12

        rec = c.post("/api/step4/reconcile", json={"session_id": "preset_vnm_da07", "filters": {}}).json()
        assert rec["all_matched"] is True
        assert all(r["diff"] == 0 for r in rec["rows"])

        # Filtered reconciliation (NPP07)
        rec07 = c.post("/api/step4/reconcile", json={"session_id": "preset_vnm_da07", "filters": {"distributor_id": "NPP07"}}).json()
        assert rec07["all_matched"] is True
        assert rec07["rows"][0]["dash_val"] < rec["rows"][0]["dash_val"]

        # Reset back to clean empty session after tests
        c.post("/api/workflow/reset-empty")
