"""02b — Integrate 4 Official External Data CSVs (Mục 6.3) into DuckDB/Parquet, Data Mart & Reports.
Strictly preserves data integrity: never fabricates unverified GSO province statistics.
"""
from __future__ import annotations
import json
import sys
from datetime import datetime
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
from scipy import stats

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import BG_DIRS, DIR_MODELS, DIR_PARQUET, DIR_RAW, ensure_dirs

ensure_dirs()
EXT_DIR = DIR_RAW / "external_data"


def main():
    print("=== 02b: INTEGRATING 4 EXTERNAL DATA CSVs (MỤC 6.3) ===", flush=True)
    access_date = datetime.now().strftime("%Y-%m-%d")

    f1 = pd.read_csv(EXT_DIR / "ext_01_vietnam_dairy_market.csv")
    f2 = pd.read_csv(EXT_DIR / "ext_02_seasonality_calendar_2024_2025.csv")
    f3 = pd.read_csv(EXT_DIR / "ext_03_did_matching_references.csv")
    f4 = pd.read_csv(EXT_DIR / "ext_04_province_demographics.csv")

    f1["access_date"] = access_date
    f2["start_date"] = pd.to_datetime(f2["start_date"]).dt.date
    f2["end_date"] = pd.to_datetime(f2["end_date"]).dt.date
    f2["peak_date"] = pd.to_datetime(f2["peak_date"]).dt.date
    f2["access_date"] = access_date
    f3["access_date"] = access_date
    f4["access_date"] = access_date

    # Check exact 12 rows / unique provinces in distributors.csv
    dist_df = pd.read_csv(DIR_RAW / "distributors.csv")
    dist_provinces = sorted(dist_df["province"].dropna().unique().tolist())
    ext_prov_set = set(f4["province"].dropna().tolist())
    missing_rows = []
    for p in dist_provinces:
        if p not in ext_prov_set:
            missing_rows.append(
                {
                    "province": p,
                    "region_group": "Chưa đối chiếu",
                    "population_density_per_km2": np.nan,
                    "urbanization_rate_pct": np.nan,
                    "reference_year": 2024,
                    "source_name": "Tong cuc Thong ke (Cho bo sung bang Excel GSO)",
                    "official_url": "https://www.gso.gov.vn/",
                    "status": "MISSING_GSO_VERIFY",
                    "access_date": access_date,
                }
            )
    if missing_rows:
        f4 = pd.concat([f4, pd.DataFrame(missing_rows)], ignore_index=True)

    missing_gso_provs = f4[f4["status"] == "MISSING_GSO_VERIFY"]["province"].tolist()
    print(f"Distributors unique provinces ({len(dist_provinces)}): {dist_provinces}")
    print(f"MISSING_GSO_VERIFY provinces ({len(missing_gso_provs)}): {missing_gso_provs}")

    # Export 4 clean Parquet tables
    f1.to_parquet(DIR_PARQUET / "ext_dairy_market.parquet", index=False)
    f2.to_parquet(DIR_PARQUET / "ext_seasonality_calendar.parquet", index=False)
    f3.to_parquet(DIR_PARQUET / "ext_academic_refs.parquet", index=False)
    f4.to_parquet(DIR_PARQUET / "ext_province_demographics.parquet", index=False)

    # LEFT JOIN ext_seasonality_calendar into outlet_week_panel.parquet
    con = duckdb.connect(":memory:")
    panel_p = DIR_PARQUET / "outlet_week_panel.parquet"
    cal_p = DIR_PARQUET / "ext_seasonality_calendar.parquet"
    demo_p = DIR_PARQUET / "ext_province_demographics.parquet"
    reps_p = DIR_PARQUET / "sales_reps_clean.parquet"

    if panel_p.exists():
        # Drop previous calendar flags if re-running idempotently
        cols = [r[0] for r in con.execute(f"DESCRIBE SELECT * FROM '{panel_p}'").fetchall()]
        drop_cols = [c for c in ("is_tet_pre", "is_tet_holiday", "season_event_code", "population_density_per_km2", "urbanization_rate_pct") if c in cols]
        excl = f"EXCLUDE ({', '.join(drop_cols)})" if drop_cols else ""

        con.execute(
            f"""
            COPY (
                WITH wk_flags AS (
                    SELECT DISTINCT p.week_start,
                           BOOL_OR(c.event_code LIKE 'TET_PRE%') AS is_tet_pre,
                           BOOL_OR(c.event_code LIKE 'TET_HOL%') AS is_tet_holiday,
                           MIN(c.event_code) AS season_event_code
                    FROM (SELECT DISTINCT week_start FROM '{panel_p}') p
                    LEFT JOIN '{cal_p}' c
                      ON (p.week_start + INTERVAL 5 DAY) >= c.start_date
                     AND p.week_start <= c.end_date
                    GROUP BY 1
                )
                SELECT p.* {excl},
                       COALESCE(wf.is_tet_pre, FALSE) AS is_tet_pre,
                       COALESCE(wf.is_tet_holiday, FALSE) AS is_tet_holiday,
                       wf.season_event_code,
                       d.population_density_per_km2,
                       d.urbanization_rate_pct
                FROM '{panel_p}' p
                LEFT JOIN wk_flags wf ON p.week_start = wf.week_start
                LEFT JOIN '{demo_p}' d ON p.province = d.province
            ) TO '{DIR_PARQUET / 'outlet_week_panel_ext_tmp.parquet'}' (FORMAT PARQUET)
            """
        )
        (DIR_PARQUET / "outlet_week_panel_ext_tmp.parquet").replace(panel_p)

        # Compute exact Seasonal Comparison 2024 vs 2025 from joined calendar
        seas_stats = con.execute(
            f"""
            SELECT
                c.event_code, c.event_name, c.year,
                COUNT(DISTINCT p.week_start) AS weeks_cnt,
                ROUND(SUM(p.net_revenue_vnd), 0) AS total_rev_vnd,
                ROUND(SUM(p.net_revenue_vnd) / NULLIF(COUNT(DISTINCT p.week_start), 0), 0) AS avg_weekly_rev_vnd
            FROM '{panel_p}' p
            JOIN '{cal_p}' c
              ON (p.week_start + INTERVAL 5 DAY) >= c.start_date
             AND p.week_start <= c.end_date
            GROUP BY 1, 2, 3
            ORDER BY 3, 1
            """
        ).df().to_dict(orient="records")

        # Correlation check on provinces that have GSO numbers (excluding MISSING_GSO_VERIFY)
        prov_corr_df = con.execute(
            f"""
            SELECT p.province,
                   MAX(d.population_density_per_km2) AS density,
                   MAX(d.urbanization_rate_pct) AS urban_pct,
                   AVG(r.route_km_per_day) AS avg_km_day,
                   100.0 * SUM(p.actual_visits)/NULLIF(SUM(p.expected_visits),0) AS comp_pct
            FROM '{panel_p}' p
            JOIN '{demo_p}' d ON p.province = d.province
            LEFT JOIN '{reps_p}' r ON p.rep_id = r.rep_id
            WHERE d.population_density_per_km2 IS NOT NULL
            GROUP BY 1
            """
        ).df()
        corr_info = {"verified_provinces_n": int(len(prov_corr_df)), "rows": prov_corr_df.to_dict(orient="records")}
        if len(prov_corr_df) >= 3:
            r_du, p_du = stats.pearsonr(prov_corr_df["urban_pct"], prov_corr_df["avg_km_day"])
            corr_info["urban_vs_km_r"] = round(float(r_du), 3)
            corr_info["urban_vs_km_p"] = round(float(p_du), 4)
    else:
        seas_stats = []
        corr_info = {}

    con.close()

    # Save structured summary & update bg1_bg2_profile.json
    ext_summary = {
        "access_date": access_date,
        "dairy_market": f1.fillna("").to_dict(orient="records"),
        "seasonality_calendar": f2.astype(str).to_dict(orient="records"),
        "academic_refs": f3.fillna("").to_dict(orient="records"),
        "province_demographics": f4.where(pd.notna(f4), None).to_dict(orient="records"),
        "missing_gso_provinces": missing_gso_provs,
        "seasonal_revenue_comparison": seas_stats,
        "province_demo_correlation": corr_info,
    }
    (DIR_MODELS / "external_data_summary.json").write_text(json.dumps(ext_summary, ensure_ascii=False, indent=2), encoding="utf-8")

    # Merge into bg1_bg2_profile.json so Step 1 UI displays all 4 official tables with clickable URLs
    bg12_p = DIR_MODELS / "bg1_bg2_profile.json"
    if bg12_p.exists():
        bg12 = json.loads(bg12_p.read_text(encoding="utf-8"))
        bg12["external_data_structured"] = ext_summary
        bg12_p.write_text(json.dumps(bg12, ensure_ascii=False, indent=2), encoding="utf-8")

    # Append official clickable-URL external tables into BG2 report
    bg2_md_p = BG_DIRS["BG2"] / "BG2_Bao_Cao_Kham_Pha_ERD_Tu_Dien_Va_Du_Lieu_Ngoai.md"
    if bg2_md_p.exists():
        cur_txt = bg2_md_p.read_text(encoding="utf-8")
        marker = "## 8. Bảng 4 Nguồn Dữ liệu Bên ngoài Chính thống"
        if marker in cur_txt:
            cur_txt = cur_txt.split(marker)[0].rstrip()
        add_lines = [
            "",
            f"{marker} (Ngày đối chiếu: {access_date})",
            "",
            "### 8.1. Thị trường Sữa VN & Kết quả Vinamilk (`ext_01_vietnam_dairy_market.csv`)",
            "| Mã | Chỉ số | Năm | Giá trị | Nguồn & Link chính thống | Độ tin cậy |",
            "|---|---|---|---:|---|---|",
        ]
        for r in ext_summary["dairy_market"]:
            add_lines.append(f"| `{r['metric_id']}` | {r['metric_name']} | {r['year']} | {r['value']} {r['unit']} | [{r['source_name']}]({r['official_url']}) | {r['reliability_level']} |")

        add_lines += [
            "",
            "### 8.2. Lịch Mùa vụ 2024–2025 & Đối chiếu Doanh thu (`ext_02_seasonality_calendar_2024_2025.csv`)",
            "| Sự kiện | Giai đoạn | Nguồn | Tác động dự kiến |",
            "|---|---|---|---|",
        ]
        for r in ext_summary["seasonality_calendar"]:
            add_lines.append(f"| `{r['event_code']}` — {r['event_name']} | {r['start_date']} → {r['end_date']} | [{r['source_name']}]({r['official_url']}) | {r['expected_impact_on_sales']} |")

        add_lines += [
            "",
            "### 8.3. Tài liệu Học thuật DiD & Matching (`ext_03_did_matching_references.csv`)",
            "| Mã | Tác giả & Năm | Tiêu đề & Link DOI chính thống | Quy tắc phương pháp |",
            "|---|---|---|---|",
        ]
        for r in ext_summary["academic_refs"]:
            add_lines.append(f"| `{r['ref_id']}` | {r['authors']} ({r['year']}) | [{r['title']}]({r['official_doi_or_url']}) | {r['core_method_rule']} |")

        add_lines += [
            "",
            "### 8.4. Đặc điểm Địa bàn Tỉnh thí điểm (`ext_04_province_demographics.csv` — Không tự bịa số GSO)",
            "| Tỉnh / Thành | Mật độ (/km²) | Đô thị hóa (%) | Nguồn | Trạng thái |",
            "|---|---:|---:|---|---|",
        ]
        for r in ext_summary["province_demographics"]:
            den = f"{r['population_density_per_km2']:,.0f}" if r["population_density_per_km2"] is not None else "Chờ bảng GSO"
            urb = f"{r['urbanization_rate_pct']}%" if r["urbanization_rate_pct"] is not None else "Chờ bảng GSO"
            add_lines.append(f"| {r['province']} | {den} | {urb} | [{r['source_name']}]({r['official_url']}) | `{r['status']}` |")

        bg2_md_p.write_text(cur_txt + "\n" + "\n".join(add_lines) + "\n", encoding="utf-8")

    print("DONE 02b! Exported 4 external Parquet tables & updated outlet_week_panel + BG2 report.")


if __name__ == "__main__":
    main()
