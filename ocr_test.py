"""ทดลองอ่านสลิปด้วย Tesseract OCR และอ่าน QR

วางไฟล์นี้ในโฟลเดอร์โปรเจกต์ (ที่มีโฟลเดอร์ slips อยู่) แล้วรัน: python ocr_test.py
ผลลัพธ์อยู่ใน slips/results/ (มีข้อมูลส่วนตัว ห้ามขึ้น GitHub)
"""
import csv
import shutil
from pathlib import Path

import pytesseract
import zxingcpp
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SLIPS = ROOT / "slips"
OUT = SLIPS / "results"
DEFAULT_TESSERACT = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")


def setup_tesseract():
    if not shutil.which("tesseract"):
        if not DEFAULT_TESSERACT.exists():
            raise SystemExit("ไม่พบ Tesseract กรุณาติดตั้งก่อน")
        pytesseract.pytesseract.tesseract_cmd = str(DEFAULT_TESSERACT)
    missing = {"tha", "eng"} - set(pytesseract.get_languages())
    if missing:
        raise SystemExit(f"ยังไม่มีข้อมูลภาษา: {', '.join(sorted(missing))}")


def read_text(img):
    gray = ImageOps.grayscale(img)
    if gray.width < 1500:  # ขยายรูปเล็ก ช่วยให้อ่านตัวอักษรได้ดีขึ้น
        gray = gray.resize((gray.width * 2, gray.height * 2), Image.LANCZOS)
    return pytesseract.image_to_string(gray, lang="tha+eng")


def read_qr(img):
    return " | ".join(code.text for code in zxingcpp.read_barcodes(img))


def main():
    setup_tesseract()
    files = sorted(
        p for p in SLIPS.rglob("*")
        if p.suffix.lower() in {".jpg", ".jpeg", ".png"} and OUT not in p.parents
    )
    if not files:
        raise SystemExit(f"ไม่พบรูปใน {SLIPS}")
    OUT.mkdir(exist_ok=True)

    rows = []
    for path in files:
        bank = path.parent.name
        with Image.open(path) as raw:
            img = ImageOps.exif_transpose(raw).convert("RGB")
        text = read_text(img)
        qr = read_qr(img)
        (OUT / f"{bank}_{path.stem}.txt").write_text(text, encoding="utf-8")
        rows.append({"file": path.name, "bank": bank, "qr_found": "yes" if qr else "no", "qr_data": qr})
        print(f"{bank}/{path.name}: OCR {len(text.strip())} ตัวอักษร, QR {'พบ' if qr else 'ไม่พบ'}")

    # utf-8-sig เพื่อให้ Excel แสดงภาษาไทยถูกต้อง
    with open(OUT / "summary.csv", "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"\nเสร็จแล้ว {len(rows)} ใบ ดูผลที่ {OUT}")


if __name__ == "__main__":
    main()