"""Extract three verified catalog photos. Run from repository root.
Requires: python -m pip install pymupdf pillow
Run: python scripts/extract_catalog_photos.py
Review the output before committing. No existing photos are overwritten.
"""
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen
import fitz
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src/data/productos.json"
TARGET = ROOT / "public/images/accesorios"
SOURCES = [
    ("CZ083AN006", 2, "https://grupopv-public.s3.amazonaws.com/assets/pdf/documents/radios/vertex-standard/vz-30/vz-30.pdf", (0.126, 0.466, 0.171, 0.635)),
    ("PMLN4468", 2, "https://grupopv-public.s3.amazonaws.com/assets/pdf/documents/brochures/comunicacionestarascas/radios/motorola/mag-one-a8.pdf", (0.562, 0.810, 0.641, 0.900)),
    ("CZ083AUA02", 3, "https://manuals.plus/m/c5776b28e5e3071b34cc691dd5b5d3d44f293c80ef19ecf2f977ee87edf1723a.pdf", (0.532, 0.305, 0.742, 0.365)),
]
data = json.loads(CATALOG.read_text(encoding="utf-8"))
TARGET.mkdir(parents=True, exist_ok=True)
changes = []
for sku, page_index, url, bounds in SOURCES:
    row = next((p for p in data if p.get("sku") == sku), None)
    if not row or "/pendiente-" not in row.get("imagen", ""):
        continue
    try:
        filename = sku.lower() + "-catalogo.webp"
        output = TARGET / filename
        if output.exists():
            raise RuntimeError("Refusing to overwrite an existing photo")
        with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as response:
            pdf = response.read(15_000_001)
        if not pdf.startswith(b"%PDF") or len(pdf) > 15_000_000:
            raise ValueError("Invalid source PDF")
        with fitz.open(stream=pdf, filetype="pdf") as doc:
            page = doc[page_index]
            w, h = page.rect.width, page.rect.height
            clip = fitz.Rect(bounds[0]*w, bounds[1]*h, bounds[2]*w, bounds[3]*h)
            pix = page.get_pixmap(matrix=fitz.Matrix(5, 5), clip=clip, alpha=False)
            img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        diff = ImageChops.difference(img, Image.new("RGB", img.size, "white")).convert("L")
        box = diff.point(lambda x: 255 if x > 30 else 0).getbbox()
        if not box:
            raise ValueError("Empty crop")
        img = img.crop(box)
        img.thumbnail((720, 720), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (800, 800), "white")
        canvas.paste(img, ((800-img.width)//2, (800-img.height)//2))
        canvas.save(output, "WEBP", quality=93)
        row["imagen"] = "/images/accesorios/" + filename
        row["fuente_imagen"] = url + "#page=" + str(page_index + 1)
        row["imagen_pendiente"] = True
        changes.append(sku)
        print("Extracted", sku, output)
    except Exception as exc:
        print("FAILED", sku, exc)
if changes:
    CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Updated:", changes)
