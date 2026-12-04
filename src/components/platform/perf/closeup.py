"""Element screenshots of Fig. 1 and each Fig. 2 step. Usage: closeup.py <base> <outdir> <scheme>"""
import sys
from playwright.sync_api import sync_playwright
base, out, scheme = sys.argv[1], sys.argv[2], sys.argv[3]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, color_scheme=scheme, reduced_motion="no-preference")
    pg = ctx.new_page()
    pg.goto(base + "platform/", wait_until="networkidle")
    pg.locator("#fig-1").scroll_into_view_if_needed(); pg.wait_for_timeout(800)
    pg.locator('[data-block="compiler"]').click(); pg.wait_for_timeout(300)
    pg.locator("#fig-1 details").first.evaluate("d => d.open = true")
    pg.locator("#fig-1").screenshot(path=f"{out}/fig1-{scheme}.png")
    pg.locator("#fig-2").scroll_into_view_if_needed(); pg.wait_for_timeout(800)
    for i in range(6):
        pg.locator("#fig-2 .pf-chip-btn").nth(i).click(); pg.wait_for_timeout(400)
        pg.locator("#fig-2").screenshot(path=f"{out}/fig2-step{i+1}-{scheme}.png")
    b.close()
