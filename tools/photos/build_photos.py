"""Fetch, crop, colour-grade and encode the site's third-party photographs.

Usage:  python tools/photos/build_photos.py [--offline]

Reads tools/photos/manifest.json. For every photo it:
  1. downloads the Wikimedia Commons file (or a 2400 px rendition of it) with a
     generic User-Agent, caching it under tools/photos/.cache/ (git-ignored);
  2. reads author, licence and source from the Commons API, unless the manifest
     overrides them;
  3. crops to the manifest aspect ratio around the focus point, optionally grades
     it to the site palette, and writes AVIF, WebP and JPEG renditions to
     public/assets/photos/;
  4. writes src/data/photos.json (consumed by src/components/PhotoFigure.astro)
     and regenerates the photo table in SOURCES.md and public/SOURCES.md.

Needs Pillow, plus `npm ci` (AVIF is encoded with sharp via tools/photos/encode_avif.mjs).
"""
import hashlib, html, json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageEnhance, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "tools", "photos", "manifest.json")
CACHE = os.path.join(ROOT, "tools", "photos", ".cache")
OUT_DIR = os.path.join(ROOT, "public", "assets", "photos")
DATA = os.path.join(ROOT, "src", "data", "photos.json")
RECEIPT = os.path.join(ROOT, "tools", "photos", "receipt.json")
SOURCES = [os.path.join(ROOT, "SOURCES.md"), os.path.join(ROOT, "public", "SOURCES.md")]

UA = "MorphoNervaSiteAssetBot/1.0 (https://morphonerva-inc.github.io; contact via the MorphoNerva-Inc GitHub organization)"
WIDTHS = [480, 960, 1600]
FALLBACK_WIDTH = 960
ASPECTS = {"21:9": 21 / 9, "3:2": 3 / 2, "4:3": 4 / 3, "1:1": 1.0, "16:9": 16 / 9}
GRADE_NOTE = "colour-graded to the site palette (saturation -12%, warmer white balance, shadows lifted)"
PAGE_NAMES = {"home": "Home", "technology": "Technology", "platform": "Platform", "research": "Research",
              "roadmap": "Roadmap", "collaborate": "Collaborate", "about": "About", "contact": "Contact",
              "docs": "Docs", "404": "404 page"}


def http_get(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            return urllib.request.urlopen(req, timeout=120).read()
        except Exception as exc:  # network hiccup or 429: back off and retry
            print("  retry:", exc)
            time.sleep(3 * (attempt + 1))
    raise SystemExit("download failed: " + url)


def clean(value):
    text = re.sub(r"<[^>]+>", "", value or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def commons_info(title, offline):
    path = os.path.join(CACHE, hashlib.sha1(title.encode()).hexdigest() + ".json")
    if offline or os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    query = dict(action="query", titles=title, prop="imageinfo", iiprop="url|size|extmetadata",
                 iiurlwidth=2400, format="json", formatversion="2")
    page = json.loads(http_get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(query)))
    info = page["query"]["pages"][0]["imageinfo"][0]
    meta = info["extmetadata"]
    out = {
        "page_url": info["descriptionurl"],
        "download_url": info["thumburl"] if info["width"] > 2400 else info["url"],
        "original_size": [info["width"], info["height"]],
        "artist": clean(meta.get("Artist", {}).get("value")),
        "license": clean(meta.get("LicenseShortName", {}).get("value")),
        "license_url": meta.get("LicenseUrl", {}).get("value", ""),
        "retrieved": time.strftime("%Y-%m-%d"),
    }
    json.dump(out, open(path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    time.sleep(1)
    return out


def fetch(info, slug, offline):
    ext = os.path.splitext(urllib.parse.urlparse(info["download_url"]).path)[1].lower() or ".jpg"
    path = os.path.join(CACHE, slug + ext)
    if not os.path.exists(path):
        if offline:
            raise SystemExit("not cached: " + slug)
        open(path, "wb").write(http_get(info["download_url"]))
        time.sleep(1)
    return path


def crop(img, aspect, focus, frac):
    if frac:
        w, h = img.size
        img = img.crop((int(frac[0] * w), int(frac[1] * h), int(frac[2] * w), int(frac[3] * h)))
    if not aspect:
        return img
    target = ASPECTS[aspect]
    w, h = img.size
    if w / h > target:
        nw, nh = int(round(h * target)), h
    else:
        nw, nh = w, int(round(w / target))
    x = min(max(int(focus[0] * w - nw / 2), 0), w - nw)
    y = min(max(int(focus[1] * h - nh / 2), 0), h - nh)
    return img.crop((x, y, x + nw, y + nh))


def grade(img):
    img = ImageEnhance.Color(img).enhance(0.88)
    r, g, b = img.split()
    r = r.point(lambda v: min(255, int(v * 1.02 + 2)))
    g = g.point(lambda v: min(255, int(v * 1.0 + 1)))
    b = b.point(lambda v: min(255, int(v * 0.95)))
    img = Image.merge("RGB", (r, g, b))
    # Lift the deepest shadows toward the site's ink colour (#1b1a17) so photos sit on paper, not on black.
    return img.point(lambda v: int(18 + v * (255 - 18) / 255))


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def main():
    offline = "--offline" in sys.argv
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(DATA), exist_ok=True)
    manifest = json.load(open(MANIFEST, encoding="utf-8"))
    data, receipt, rows, avif_jobs = {}, {}, [], []
    for p in manifest["photos"]:
        slug = p["slug"]
        print(slug)
        info = commons_info(p["commons"], offline)
        src_path = fetch(info, slug, offline)
        img = ImageOps.exif_transpose(Image.open(src_path)).convert("RGB")
        img = crop(img, p.get("aspect"), p.get("focus", [0.5, 0.5]), p.get("crop_frac"))
        if p.get("grade"):
            img = grade(img)
        widths = [w for w in WIDTHS if w <= img.width] or [img.width]
        outputs = {}
        for w in widths:
            h = round(img.height * w / img.width)
            im = img.resize((w, h), Image.LANCZOS)
            fn = f"{slug}-{w}.webp"
            im.save(os.path.join(OUT_DIR, fn), "WEBP", quality=78, method=6)
            outputs[fn] = None
            png = os.path.join(CACHE, f"{slug}-{w}.png")
            im.save(png, "PNG")
            avif_jobs.append([png, os.path.join(OUT_DIR, f"{slug}-{w}.avif")])
            outputs[f"{slug}-{w}.avif"] = None
        fb_w = max(w for w in widths if w <= FALLBACK_WIDTH) if any(w <= FALLBACK_WIDTH for w in widths) else widths[0]
        fb = f"{slug}-{fb_w}.jpg"
        img.resize((fb_w, round(img.height * fb_w / img.width)), Image.LANCZOS).save(
            os.path.join(OUT_DIR, fb), "JPEG", quality=82, optimize=True, progressive=True)
        outputs[fb] = sha256(os.path.join(OUT_DIR, fb))

        credit = p.get("credit") or info["artist"] or "Unknown author"
        licence = p.get("licence") or info["license"]
        licence_url = p.get("licence_url", info["license_url"])
        changes = []
        if p.get("crop_frac"):
            changes.append(p.get("crop_note", "cropped to remove an overlay or border"))
        changes.append(f"cropped to {p['aspect']}" if p.get("aspect") else "not cropped")
        if p.get("grade"):
            changes.append(GRADE_NOTE)
        changes.append("resized and re-encoded (AVIF, WebP, JPEG)")
        data[slug] = {
            "alt": p["alt"], "caption": p["caption"], "credit": credit, "licence": licence,
            "licenceUrl": licence_url, "sourceUrl": info["page_url"], "pages": p["pages"],
            "widths": widths, "fallback": fb, "aspect": [img.width, img.height],
            "graded": bool(p.get("grade")), "status": p["status"],
        }
        receipt[slug] = {"commons_title": p["commons"], "download_url": info["download_url"],
                         "source_sha256": sha256(src_path), "retrieved": info["retrieved"], "outputs": outputs}
        pages = ", ".join(PAGE_NAMES[x] for x in p["pages"])
        lic_md = f"[{licence}]({licence_url})" if licence_url else licence
        if p.get("licence_note"):
            lic_md += "; " + p["licence_note"]
        status = {"restored": "kept from v3", "restored-v2": "restored from v2", "new": "new in v3.2"}[p["status"]]
        rows.append(f"| `assets/photos/{slug}-*` | {pages} | {p['alt']} | {credit} | {lic_md} | "
                    f"{(lambda c: c[0].upper() + c[1:])('; '.join(changes))} | [Wikimedia Commons]({info['page_url']}) | "
                    f"{info['retrieved']} | {status} | `{receipt[slug]['source_sha256'][:16]}…` |")

    jobs = os.path.join(CACHE, "avif_jobs.json")
    json.dump(avif_jobs, open(jobs, "w"))
    subprocess.run(["node", os.path.join(ROOT, "tools", "photos", "encode_avif.mjs"), jobs], check=True)
    for r in receipt.values():
        for fn in r["outputs"]:
            r["outputs"][fn] = sha256(os.path.join(OUT_DIR, fn))
    json.dump(data, open(DATA, "w", encoding="utf-8", newline="\n"), indent=1, ensure_ascii=False)
    json.dump(receipt, open(RECEIPT, "w", encoding="utf-8", newline="\n"), indent=1, ensure_ascii=False)
    table = ("| Image | Page | What it shows | Credit | Licence | Changes | Source | Retrieved | Status | Source SHA-256 |\n"
             "|---|---|---|---|---|---|---|---|---|---|\n" + "\n".join(rows))
    for path in SOURCES:
        text = open(path, encoding="utf-8").read()
        text = re.sub(r"(<!-- photos:begin -->\n).*?(<!-- photos:end -->)",
                      lambda m: m.group(1) + table + "\n" + m.group(2), text, flags=re.S)
        open(path, "w", encoding="utf-8", newline="\n").write(text)
    print(f"{len(data)} photos, {sum(len(r['outputs']) for r in receipt.values())} files")


if __name__ == "__main__":
    main()
