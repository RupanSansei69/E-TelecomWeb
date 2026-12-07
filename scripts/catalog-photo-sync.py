"""Discover original Motorola accessory photographs for the development catalog.
Never generate images, guess image URLs, use other models, or alter radio records.
Official public pages only; respect robots.txt, request pacing and access restrictions.
A match requires an exact product-page SKU and a matching image URL, a decodable
PNG, no conflicting image identifiers and no duplicate image across SKUs.
"""
from collections import deque, defaultdict
from pathlib import Path
from urllib.parse import urljoin, urlparse, unquote
from urllib.robotparser import RobotFileParser
import hashlib
import io
import json
import re
import time
import requests
from bs4 import BeautifulSoup
from PIL import Image

CATALOG = Path("src/data/productos.json")
HOST = "www.motorolasolutions.com"
ROOT = "https://" + HOST
AGENT = "E-Telecom-Catalog-Photo-Research/1.0"
CATEGORIES = {"accesorios", "repuestos"}
SEEDS = [
    ROOT + "/" + locale + "/products/two-way-radio-accessories.html"
    for locale in ("es_xl", "en_xl", "en_xu", "en_xp", "en_us")
]
SEEDS += [
    ROOT + "/es_xl/products/two-way-radio-accessories/ion-accessories.html",
    ROOT + "/es_xl/products/two-way-radio-accessories/antenna-accessories/portable-radio-antennas.html",
    ROOT + "/es_xl/products/two-way-radio-accessories/audio-accessories/earpieces.html",
]
MAX_INDEX = 85
MAX_PRODUCTS = 450
MAX_REQUESTS = 700
MAX_BYTES = 12_000_000
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": AGENT})
Image.MAX_IMAGE_PIXELS = 30_000_000
requests_count = 0
last_request = 0.0

def official(url):
    u = urlparse(url)
    return u.scheme == "https" and u.hostname == HOST and not u.username and not u.password and not u.port

def clean_url(base, value):
    if not isinstance(value, str):
        return None
    url = urljoin(base, value.strip()).split("#", 1)[0]
    if not official(url):
        return None
    return url.split("?", 1)[0]

def raw_get(url, limit=MAX_BYTES):
    global requests_count, last_request
    if not official(url) or requests_count >= MAX_REQUESTS:
        return None
    wait = 1.0 - (time.monotonic() - last_request)
    if wait > 0:
        time.sleep(wait)
    last_request = time.monotonic()
    requests_count += 1
    try:
        with SESSION.get(url, timeout=(8, 14), stream=True, allow_redirects=False) as resp:
            if resp.status_code != 200:
                return None
            result = bytearray()
            for chunk in resp.iter_content(65536):
                result.extend(chunk)
                if len(result) > limit:
                    return None
            return bytes(result), resp.headers.get("Content-Type", "")
    except requests.RequestException:
        return None

robots_response = raw_get(ROOT + "/robots.txt", 500_000)
if not robots_response:
    raise SystemExit("No se pudo verificar robots.txt; se detiene sin modificar catálogo.")
robots = RobotFileParser()
robots.parse(robots_response[0].decode("utf-8", "replace").splitlines())

def get(url, limit=MAX_BYTES):
    if not robots.can_fetch(AGENT, url):
        return None
    return raw_get(url, limit)

def sku_pattern(sku):
    # The bare part number or its ordinary A revision; full suffixed SKUs
    # require an exact match. No fuzzy search or substring of another code.
    suffix = "A?" if re.fullmatch(r"[A-Z]{2,6}\d{4}", sku) else ""
    return re.compile(r"(?<![A-Z0-9])" + re.escape(sku) + suffix + r"(?![A-Z0-9])", re.I)

def page_path(url):
    path = urlparse(url).path.lower()
    return (
        path.endswith(".html") and
        re.match(r"^/(es_xl|en_xl|en_xu|en_xp|en_us|en_xa)/products/(two-way-radio-accessories|accessories-full-portfolio)(?:/|\.html)", path)
        is not None
    )

def html(url):
    result = get(url, 5_000_000)
    if not result or "html" not in result[1].lower():
        return None
    return BeautifulSoup(result[0], "html.parser")

def verified_png(url):
    result = get(url)
    if not result:
        return None
    try:
        with Image.open(io.BytesIO(result[0])) as im:
            if im.format != "PNG" or min(im.size) < 180:
                return None
            im.load()
            alpha = im.convert("RGBA").getchannel("A").getextrema()
            return {
                "sha256": hashlib.sha256(result[0]).hexdigest(),
                "transparent": alpha[0] == 0 and alpha[1] == 255,
                "width": im.width, "height": im.height,
            }
    except (OSError, ValueError, Image.DecompressionBombError):
        return None

def find_candidates(soup, url, sku, patterns):
    # The page must identify the SKU in its heading, not merely mention it
    # in a list of compatible products.
    pat = patterns[sku]
    headings = [tag.get_text(" ", strip=True) for tag in soup.select("h1,h2,title")]
    if not any(pat.search(x) for x in headings):
        return []
    images = {}
    for img in soup.find_all("img"):
        alt = img.get("alt") or ""
        for attr in ("src", "data-src", "data-original", "data-lazy-src", "data-image"):
            image = clean_url(url, img.get(attr))
            if not image:
                continue
            path = unquote(urlparse(image).path)
            if not path.startswith("/content/dam/msi/") or not path.lower().endswith(".png"):
                continue
            if any(word in path.lower() for word in ("placeholder", "not-available", "no-image", "logo", "icon")):
                continue
            if not pat.search(path):
                continue
            other = [k for k, p in patterns.items() if k != sku and (p.search(path) or p.search(alt))]
            if other:
                continue
            images[image] = 1 if pat.search(alt) else 0
    return sorted(images, key=lambda item: (-images[item], item))

def main():
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    before = json.loads(json.dumps(data))
    physical = [p for p in data if p.get("categoria") in CATEGORIES]
    pending = {
        p["sku"]: p for p in physical
        if p.get("fabricante") == "MOTOROLA" and p.get("sku") and not p.get("imagen_oficial") and p.get("imagen_pendiente")
    }
    patterns = {p["sku"]: sku_pattern(p["sku"]) for p in physical if p.get("fabricante") == "MOTOROLA" and p.get("sku")}
    queue = deque((seed, 0) for seed in SEEDS)
    visited = set()
    product_pages = defaultdict(list)
    index_count = 0
    print(f"Referencias Motorola sin foto: {len(pending)}", flush=True)
    while queue and index_count < MAX_INDEX and requests_count < MAX_REQUESTS:
        url, depth = queue.popleft()
        if url in visited:
            continue
        visited.add(url)
        soup = html(url)
        if soup is None:
            continue
        index_count += 1
        for link in soup.find_all("a", href=True):
            target = clean_url(url, link["href"])
            if not target or not page_path(target):
                continue
            slug = unquote(urlparse(target).path.rsplit("/", 1)[-1])
            match = [k for k, p in patterns.items() if p.search(slug)]
            if len(match) == 1:
                if match[0] in pending and target not in product_pages[match[0]]:
                    product_pages[match[0]].append(target)
                continue
            if match or re.search(r"(?i)[a-z]{2,6}\d{4}", slug):
                continue
            if depth < 3 and target not in visited:
                queue.append((target, depth+1))
    print(f"Índices consultados: {index_count}; SKUs con página exacta: {len(product_pages)}", flush=True)
    used_urls = {p["imagen_oficial"] for p in physical if p.get("imagen_oficial")}
    used_hashes = {p["imagen_sha256"] for p in physical if p.get("imagen_sha256")}
    added = []
    checked = 0
    for sku, item in pending.items():
        for source in product_pages.get(sku, [])[:2]:
            if checked >= MAX_PRODUCTS or requests_count >= MAX_REQUESTS:
                break
            checked += 1
            soup = html(source)
            if soup is None:
                continue
            candidates = find_candidates(soup, source, sku, patterns)
            success = False
            for photo in candidates[:3]:
                if photo in used_urls:
                    continue
                meta = verified_png(photo)
                if not meta or meta["sha256"] in used_hashes:
                    continue
                # Only native transparency for unattended additions. Opaque
                # originals and ambiguous cases require separate review.
                if not meta["transparent"]:
                    continue
                item["imagen_oficial"] = photo
                item["fuente_imagen"] = source
                item["imagen_sha256"] = meta["sha256"]
                item["imagen_transparencia_verificada"] = True
                used_urls.add(photo)
                used_hashes.add(meta["sha256"])
                added.append(sku)
                print(f"Foto oficial PNG con alpha: {sku}", flush=True)
                success = True
                break
            if success:
                break
        if checked >= MAX_PRODUCTS or requests_count >= MAX_REQUESTS:
            break
    # Invariant: exactly the same products, same order, same fields except
    # four added photo fields on previously pending physical accessories.
    mutable = {"imagen_oficial","fuente_imagen","imagen_sha256","imagen_transparencia_verificada"}
    assert len(data) == len(before)
    for old, new in zip(before, data):
        if old == new:
            continue
        assert old.get("categoria") in CATEGORIES and old.get("sku") in added
        assert not old.get("imagen_oficial")
        assert {k:v for k,v in new.items() if k not in mutable} == {k:v for k,v in old.items() if k not in mutable}
    if added:
        CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Nuevas fotos enlazadas: {len(added)}. Total físico enlazado: {sum(bool(p.get('imagen_oficial')) for p in physical)}/{len(physical)}. Solicitudes: {requests_count}", flush=True)

if __name__ == "__main__":
    main()
