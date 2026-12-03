"""Export selected raw PNGs to web-optimized WebP (1200px wide, q80) in public/assets/concept/."""
import pathlib
import sys

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
OUT_DIR = HERE.parent.parent / "public" / "assets" / "concept"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def main() -> None:
    for src_name in sys.argv[1:]:
        src = HERE / "out" / src_name
        img = Image.open(src).convert("RGB")
        w, h = img.size
        nw = 1200
        nh = round(h * nw / w)
        img = img.resize((nw, nh), Image.LANCZOS)
        # raw stem like machines-infrastructure_local_s1301 -> card id machines-infrastructure
        stem = pathlib.Path(src_name).stem.split("_local_s")[0].split("_s")[0]
        dst = OUT_DIR / (stem + ".webp")
        img.save(dst, "WEBP", quality=80, method=6)
        print(dst.name, dst.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
