"""Persistent workflow state & HITL gate controller for Multi-Enterprise Decision Studio."""
from __future__ import annotations
import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import DIR_AUDIT, ensure_dirs

STATE_FILE = DIR_AUDIT / "workflow_state.json"

DEFAULT_STATE: Dict[str, Any] = {
    "active_case": "empty",  # "empty" | "custom" | "sample_retail_2t" | "vinamilk_da07"
    "case_label": "Chưa chọn dữ liệu",
    "mode": "strict",  # "strict" | "demo"
    "current_step": 1,
    "step1_integration_option": "option_a_relational",
    "hitl_confirmations": {
        "gate1": False,
        "gate2": False,
        "gate3": False,
        "gate4": False,
    },
    "cleaning_config": {
        "entity_distance_m": 100,
        "internal_error_alert_pct": 3.0,
    },
    "custom_session_id": None,
    "custom_uploads": [],
    "updated_at": None,
}


def load_state() -> Dict[str, Any]:
    ensure_dirs()
    if not STATE_FILE.exists():
        state = json.loads(json.dumps(DEFAULT_STATE))
        state["updated_at"] = datetime.now().isoformat(timespec="seconds")
        save_state(state)
        return state
    try:
        data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        for k, v in DEFAULT_STATE.items():
            if k not in data:
                data[k] = v
        return data
    except Exception:
        return json.loads(json.dumps(DEFAULT_STATE))


def save_state(state: Dict[str, Any]) -> Dict[str, Any]:
    ensure_dirs()
    state["updated_at"] = datetime.now().isoformat(timespec="seconds")
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    return state
