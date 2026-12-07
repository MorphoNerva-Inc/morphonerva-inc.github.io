"""Usage: python forced_dark_shots.py <page-url> <outdir>  (Pixel 7 emulation, light/dark, with and without Chromium forced dark; full-page screenshots)."""
import sys, subprocess, time
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    for forced in (False, True):
        args = ['--blink-settings=forceDarkModeEnabled=true'] if forced else []
        b = p.chromium.launch(args=args)
        for scheme in ('light', 'dark'):
            ctx = b.new_context(**p.devices['Pixel 7'], color_scheme=scheme)
            pg = ctx.new_page()
            errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto(url, wait_until='networkidle'); time.sleep(1.5)
            tag = f"{'forced' if forced else 'plain'}-{scheme}"
            pg.screenshot(path=f'{out}/platform-{tag}.png', full_page=True)
            info = pg.evaluate("""() => ({theme: document.documentElement.dataset.theme,
              cs: getComputedStyle(document.documentElement).colorScheme,
              bg: getComputedStyle(document.body).backgroundColor})""")
            print(tag, info, 'errors:', errs)
            ctx.close()
        b.close()
