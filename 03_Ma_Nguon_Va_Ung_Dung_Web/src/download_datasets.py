"""Download the 9 raw CSV datasets from Google Drive using `gdrive` CLI with retry/backoff."""
import subprocess
import time
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import DIR_RAW, ensure_dirs

FILES = [
    ("1wdbWiGjn-_0vd2ym-jZdYe8aHVOfaRFp", "distributors.csv"),
    ("1H6A6SR517eZiBR3jVcCb3ZKpfYr2kmqQ", "sales_reps.csv"),
    ("140snb5LtMvhWgJV1YAwkl752zCYLA8UG", "outlets.csv"),
    ("1dineu2ukYDPUb7wtni7ObBRModwEziko", "products.csv"),
    ("13ksgQnjI58IYUDD6CIC1B1TYombZRiRi", "trade_programs.csv"),
    ("19CsLFG3lScZcYpkBDi6z883TuhzQ40cU", "program_enrollments.csv"),
    ("1jPGAXz7bvCxSBH1zJExwl50vszHTDWAT", "distributor_stock_daily.csv"),
    ("1B5zWmYGkHAq6Pzd0LTaS7NGU6cyHjckO", "visits.csv"),
    ("156CGuUyw1Dvrm7jDTHmokV71bDWJV7JO", "order_lines.csv"),
]

def main():
    ensure_dirs()
    for fid, fname in FILES:
        out_path = DIR_RAW / fname
        if out_path.exists() and out_path.stat().st_size > 100:
            print(f"[SKIP] {fname} ({out_path.stat().st_size:,} bytes)")
            continue
        for attempt in range(1, 12):
            res = subprocess.run(
                ["gdrive", "readonly", "download", fid, "--out", str(out_path)],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0:
                print(f"[OK] {fname} ({out_path.stat().st_size:,} bytes)")
                break
            wait = min(4 * attempt, 25)
            print(f"[RETRY {attempt}] {fname}: {res.stderr.strip()[:120]} -> sleep {wait}s", flush=True)
            time.sleep(wait)
        else:
            print(f"[FAIL] {fname}", file=sys.stderr)
            sys.exit(1)
    print("ALL 9 CSV DATASETS DOWNLOADED SUCCESSFULLY.")

if __name__ == "__main__":
    main()
