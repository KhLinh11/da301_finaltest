"""Gemini / Vertex AI Express client with automatic key-mode detection.
Never logs or exposes GEMINI_API_KEY in responses, logs, or UI.
"""
from __future__ import annotations
import os
import sys
from pathlib import Path
from typing import Any, Dict, Optional

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import get_gemini_api_key

_CACHED_HEALTH: Optional[Dict[str, Any]] = None


def _build_client(api_key: str):
    from google import genai  # type: ignore

    # Keys starting with "AQ." are Google Cloud / Vertex AI Express API keys
    if api_key.startswith("AQ."):
        return genai.Client(vertexai=True, api_key=api_key), "vertex_ai_express"
    return genai.Client(api_key=api_key), "google_ai_studio"


def check_api_health(force: bool = False) -> Dict[str, Any]:
    """Verify GEMINI_API_KEY connectivity without exposing the key."""
    global _CACHED_HEALTH
    if _CACHED_HEALTH is not None and not force:
        return _CACHED_HEALTH

    key = get_gemini_api_key()
    if not key:
        _CACHED_HEALTH = {
            "ok": False,
            "status_label": "API CHƯA CẤU HÌNH",
            "mode": "none",
            "model": None,
            "message": "Thiếu GEMINI_API_KEY trong tệp .env.",
        }
        return _CACHED_HEALTH

    candidate_models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"]
    last_err = ""
    mode = "vertex_ai_express" if key.startswith("AQ.") else "google_ai_studio"

    try:
        client, mode = _build_client(key)
        for model_name in candidate_models:
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents="Reply with exactly: OK",
                )
                txt = (getattr(resp, "text", None) or "").strip()
                if txt:
                    _CACHED_HEALTH = {
                        "ok": True,
                        "status_label": "API OK",
                        "mode": mode,
                        "model": model_name,
                        "message": f"Kết nối thành công ({mode} · {model_name}).",
                    }
                    return _CACHED_HEALTH
            except Exception as e:
                last_err = str(e)
                # If vertexai=True fails on an AQ. key, try standard client as fallback
                continue

        # Fallback: try standard non-vertex client if AQ. failed on vertex
        if key.startswith("AQ."):
            from google import genai  # type: ignore

            client_std = genai.Client(api_key=key)
            for model_name in candidate_models:
                try:
                    resp = client_std.models.generate_content(
                        model=model_name,
                        contents="Reply with exactly: OK",
                    )
                    txt = (getattr(resp, "text", None) or "").strip()
                    if txt:
                        _CACHED_HEALTH = {
                            "ok": True,
                            "status_label": "API OK",
                            "mode": "google_ai_studio_fallback",
                            "model": model_name,
                            "message": f"Kết nối thành công (AI Studio · {model_name}).",
                        }
                        return _CACHED_HEALTH
                except Exception as e:
                    last_err = str(e)
                    continue
    except Exception as e:
        last_err = str(e)

    # Sanitize error message so key is never leaked
    safe_err = last_err.replace(key, "[REDACTED]")[:260]
    _CACHED_HEALTH = {
        "ok": False,
        "status_label": "API LỖI KẾT NỐI",
        "mode": mode,
        "model": None,
        "message": f"Không thể kết nối Gemini API ({safe_err}). Hệ thống vẫn hoạt động ở chế độ diễn giải xác định (Deterministic Fallback).",
    }
    return _CACHED_HEALTH


def polish_grounded_answer(question: str, evidence_json: str, draft_answer: str) -> tuple[str, bool, str]:
    """Use Gemini strictly to polish Vietnamese narrative grounded in deterministic DuckDB/Python facts.
    Returns (final_text, used_llm, model_used). Never invents numbers.
    """
    health = check_api_health(force=False)
    if not health.get("ok"):
        return draft_answer, False, "deterministic_template"

    key = get_gemini_api_key()
    model_name = health.get("model") or "gemini-2.5-flash"
    use_vertex = health.get("mode") == "vertex_ai_express"

    prompt = f"""Bạn là Trợ lý Giám sát Bán hàng Vinamilk (Đề 07 — VNM-GT-DA-07).
QUY TẮC BẮT BUỘC:
1. CHỈ sử dụng ĐÚNG các con số có trong DỮ LIỆU ĐÃ KIỂM CHỨNG dưới đây. Tuyệt đối KHÔNG tự tính thêm, KHÔNG làm tròn lệch, KHÔNG bịa số liệu hay nguồn trích dẫn.
2. Trả lời bằng tiếng Việt súc tích, chuyên nghiệp cho Giám sát Bán hàng.
3. Giữ nguyên cấu trúc 3 phần: (a) Kết luận trực tiếp, (b) Bằng chứng & phạm vi dữ liệu, (c) Lưu ý / Giới hạn (nếu có).
4. Không tiết lộ thông tin cá nhân chủ cửa hàng và không dùng ngôn từ kỷ luật cá nhân.

CÂU HỎI NGƯỜI DÙNG:
{question}

DỮ LIỆU ĐÃ KIỂM CHỨNG (JSON từ DuckDB/Python):
{evidence_json}

BẢN NHÁP XÁC ĐỊNH (tham chiếu đầy đủ con số):
{draft_answer}

Hãy viết câu trả lời hoàn chỉnh, rõ ràng, giữ chính xác 100% mọi con số từ bản nháp và JSON."""

    try:
        from google import genai  # type: ignore

        client = genai.Client(vertexai=use_vertex, api_key=key) if use_vertex else genai.Client(api_key=key)
        resp = client.models.generate_content(model=model_name, contents=prompt)
        text = (getattr(resp, "text", None) or "").strip()
        if text:
            return text, True, model_name
    except Exception:
        pass
    return draft_answer, False, "deterministic_template"
