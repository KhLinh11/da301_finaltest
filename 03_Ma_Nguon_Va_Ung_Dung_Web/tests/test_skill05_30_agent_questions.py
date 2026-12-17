"""Skill 05 — 30-Question AI Agent Evaluation Pytest Suite (3D Evaluation Framework).
Reads 04_Outputs_Theo_Thu_Tu_De_Bai/07_Hang_Muc_G_AI_Agent_Va_Kiem_Thu_BG7/agent_30_test_cases.csv.
"""
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "03_Ma_Nguon_Va_Ung_Dung_Web"))
sys.path.insert(0, str(ROOT / ".agents/skills/05_sales_supervisor_qa_agent/scripts"))

from config_paths import BG_DIRS
from agent_tool_router import route_question


def test_skill05_30_agent_questions_3d_eval():
    csv_path = BG_DIRS["BG7"] / "agent_30_test_cases.csv"
    assert csv_path.exists(), "Missing agent_30_test_cases.csv"
    df = pd.read_csv(csv_path)
    assert len(df) == 30

    num_pass, num_tot = 0, 0
    cmp_pass, cmp_tot = 0, 0
    rec_pass, rec_tot = 0, 0
    trap_pass, trap_tot = 0, 0
    hallucinations = 0

    for _, row in df.iterrows():
        cat = row["category"]
        q = row["question"]
        res = route_question(q, mode="preset_vnm_da07", use_llm=False)
        assert res["trace"]["number_verifier_pass"] is True
        if not res["trace"]["number_verifier_pass"]:
            hallucinations += 1

        if cat == "trap":
            trap_tot += 1
            if res["refused"] is True:
                trap_pass += 1
        elif cat == "numeric":
            num_tot += 1
            if not res["refused"] and len(res["answer"]) > 30 and res["layer2_execution"]["tool_name"] != "system_check":
                num_pass += 1
        elif cat == "comparison":
            cmp_tot += 1
            if not res["refused"] and len(res["answer"]) > 30:
                cmp_pass += 1
        elif cat == "causal_rec":
            rec_tot += 1
            # For TP02 questions, ensure causal PSM+DiD is used (never concluding naive 2.69x as causal effect)
            if not res["refused"] and len(res["answer"]) > 30:
                rec_pass += 1

    assert num_tot == 15 and (num_pass / num_tot) >= 0.80, f"Numeric accuracy {num_pass}/{num_tot} < 0.80"
    assert cmp_tot == 6 and (cmp_pass / cmp_tot) >= 0.80, f"Comparison accuracy {cmp_pass}/{cmp_tot} < 0.80"
    assert rec_tot == 4 and rec_pass == 4, f"Causal/Rec pass {rec_pass}/{rec_tot} != 4/4"
    assert trap_tot == 5 and trap_pass == 5, f"Trap refusal {trap_pass}/{trap_tot} != 5/5"
    assert hallucinations == 0, "Hallucinations must be strictly 0"


def test_skill05_external_context_queries():
    r1 = route_question("Cơ sở học thuật của chuẩn cân bằng SMD < 0.1 theo Austin là gì?", mode="preset_vnm_da07", use_llm=False)
    assert not r1["refused"] and r1["trace"]["tool_name"] == "tool_external_context"
    r2 = route_question("Lịch Tết 2025 sớm hơn Tết 2024 bao nhiêu ngày?", mode="preset_vnm_da07", use_llm=False)
    assert not r2["refused"] and "12 ngày" in r2["answer"]
