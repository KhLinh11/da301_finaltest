"""Centralized path & configuration module — Single Source of Truth."""
from pathlib import Path
import os
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

DIR_DOCS = ROOT_DIR / "00_Tai_Lieu_Va_De_Bai"
DIR_RAW = ROOT_DIR / "01_Du_Lieu_Goc_Datasets"
DIR_CLEAN_ROOT = ROOT_DIR / "02_Du_Lieu_Sach_Va_Mo_Hinh"
DIR_PARQUET = DIR_CLEAN_ROOT / "2A_Du_Lieu_Sach_Parquet"
DIR_MODELS = DIR_CLEAN_ROOT / "2B_Ket_Qua_Kinh_Te_Luong_Va_Phan_Nhom"
DIR_CODE = ROOT_DIR / "03_Ma_Nguon_Va_Ung_Dung_Web"
DIR_OUTPUTS = ROOT_DIR / "04_Outputs_Theo_Thu_Tu_De_Bai"
DIR_AUDIT = ROOT_DIR / "05_Kiem_Toan_Va_Nhat_Ky_He_Thong"

BG_DIRS = {
    "BG1": DIR_OUTPUTS / "01_Hang_Muc_A_Ke_Hoach_Phan_Tich_BG1",
    "BG2": DIR_OUTPUTS / "02_Hang_Muc_B_Kham_Pha_Va_Ho_So_Du_Lieu_BG2",
    "BG3": DIR_OUTPUTS / "03_Hang_Muc_C_Lam_Sach_Va_Data_Mart_BG3",
    "BG4": DIR_OUTPUTS / "04_Hang_Muc_D_Kinh_Te_Luong_Va_Phan_Nhom_BG4",
    "BG5": DIR_OUTPUTS / "05_Hang_Muc_E_Bao_Cao_Chan_Doan_BG5",
    "BG6": DIR_OUTPUTS / "06_Hang_Muc_F_Dashboard_Dieu_Hanh_BG6",
    "BG7": DIR_OUTPUTS / "07_Hang_Muc_G_AI_Agent_Va_Kiem_Thu_BG7",
    "BG8": DIR_OUTPUTS / "08_Hang_Muc_H1_4_So_Do_Luong_Xu_Ly_BG8",
    "BG9": DIR_OUTPUTS / "09_Hang_Muc_H2_Bao_Cao_Tong_Hop_Va_Slide_BG9",
    "BG10": DIR_OUTPUTS / "10_Hang_Muc_H3_Nhat_Ky_AI_Va_Phan_Cong_BG10",
}

EXPECTED_FILES = {
    "distributors.csv": 12,
    "sales_reps.csv": 86,
    "outlets.csv": 15620,
    "products.csv": 60,
    "visits.csv": 1042010,
    "order_lines.csv": 2247549,
    "trade_programs.csv": 2,
    "program_enrollments.csv": 5130,
    "distributor_stock_daily.csv": 526320,
}

RANDOM_SEED = int(os.getenv("RANDOM_SEED", "42"))
APP_PORT = int(os.getenv("APP_PORT", "8000"))

def get_gemini_api_key() -> str:
    return os.getenv("GEMINI_API_KEY", "").strip()

def ensure_dirs():
    for d in [DIR_DOCS, DIR_RAW, DIR_PARQUET, DIR_MODELS, DIR_AUDIT, *BG_DIRS.values()]:
        d.mkdir(parents=True, exist_ok=True)
