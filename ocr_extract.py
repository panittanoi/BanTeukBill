"""ทดลองอ่านสลิปด้วย Tesseract OCR และอ่าน QR

วางไฟล์นี้ในโฟลเดอร์โปรเจกต์ (ที่มีโฟลเดอร์ slips อยู่) แล้วรัน: py ocr_extract.py
ผลลัพธ์อยู่ใน slips/results/ (มีข้อมูลส่วนตัว ห้ามขึ้น GitHub)
"""
import csv
import re
import shutil
from datetime import date
from pathlib import Path

import pytesseract
import zxingcpp
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SLIPS = ROOT / "slips"
OUT = SLIPS / "results"
DEFAULT_TESSERACT = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")


MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
MONEY = re.compile(r"(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?!\d)")
DATE = re.compile(r"(?<!\d)(\d{1,2})\s*([ก-๙][ก-๙. ]{1,7}?)\s*(25\d{2}|\d{2})(?!\d)")
TIME = re.compile(r"(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)")


def find_month(word):
    clean = re.sub(r"[. ]", "", word)
    names = [m.replace(".", "") for m in MONTHS]
    if clean in names:
        return names.index(clean) + 1

    def bare(t):  # ตัดสระและวรรณยุกต์ที่ OCR มักอ่านเกินหรือเพี้ยน
        return re.sub("[^ก-ฮ]", "", t)

    hits = [i + 1 for i, n in enumerate(names) if bare(n) == bare(clean)]
    return hits[0] if len(hits) == 1 else None  # กำกวมให้เว้นว่าง ไม่เดา


def extract(text):
    text = text.replace("ํา", "ำ")  # รวมสระอำที่ถูกแยกเป็นสองตัว
    amount = when = clock = ""
    label = re.search("จำนวน", text)
    if label:
        found = MONEY.search(text, label.end())
        if found:
            amount = found.group(1).replace(",", "") + "." + found.group(2)
    for m in DATE.finditer(text):
        month = find_month(m.group(2))
        if not month:
            continue
        year = int(m.group(3))
        year = (year if year > 2500 else 2500 + year) - 543
        try:
            when = date(year, month, int(m.group(1))).isoformat()
        except ValueError:
            continue
        t = TIME.search(text, m.end())
        if t:
            clock = f"{int(t.group(1)):02d}:{t.group(2)}"
        break
    return {"amount": amount, "date": when, "time": clock}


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
        info = extract(text)
        rows.append({"file": path.name, "bank": bank, **info, "qr_found": "yes" if qr else "no", "qr_data": qr})
        print(f"{bank}/{path.name}: amount={info['amount'] or '?'}  date={info['date'] or '?'}  "
              f"time={info['time'] or '?'}  QR={'yes' if qr else 'no'}")

    # utf-8-sig เพื่อให้ Excel แสดงภาษาไทยถูกต้อง
    with open(OUT / "summary.csv", "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print(f"\nเสร็จแล้ว {len(rows)} ใบ ดูผลที่ {OUT}")


if __name__ == "__main__":
    main()