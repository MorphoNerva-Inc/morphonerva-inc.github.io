"""Screenshot /platform/ in light, dark and reduced-motion. Usage: shoot.py <base> <outdir>"""
import sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for name, scheme, motion, js in [("light", "light", "no-preference", True), ("dark", "dark", "no-preference", True), ("reduced-motion", "light", "reduce", True), ("no-js", "light", "no-preference", False)]:
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, color_scheme=scheme, reduced_motion=motion, java_script_enabled=js)
        pg = ctx.new_page()
        pg.goto(base + "platform/", wait_until="networkidle")
        h = pg.evaluate("document.body.scrollHeight")
        for y in range(0, h, 500):
            pg.evaluate(f"window.scrollTo(0,{y})"); pg.wait_for_timeout(80)
        pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{out}/platform-{name}.png", full_page=True)
        ctx.close()
    b.close()
