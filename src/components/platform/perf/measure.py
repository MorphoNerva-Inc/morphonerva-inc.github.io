"""Measure the /platform/ page in desktop Chromium: JS bytes, WebGL contexts,
main-thread busy time while the figure is on screen, heap. Usage: measure.py <base> <label>"""
import sys, json, statistics
from playwright.sync_api import sync_playwright
base, label = sys.argv[1], sys.argv[2]
sel = sys.argv[3] if len(sys.argv) > 3 else '[data-measure-figure]'
runs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for r in range(3):
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
        pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        cdp.send("Performance.enable")
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        pg.goto(base + "platform/", wait_until="networkidle")
        # bring the main figure into view, let it settle
        pg.evaluate("(document.querySelector('" + sel + "')||document.querySelector('.instrument-panel'))?.scrollIntoView({block:'center'})")
        pg.wait_for_timeout(2500)
        m0 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
        pg.wait_for_timeout(5000)
        m1 = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
        js = pg.evaluate("""() => performance.getEntriesByType('resource').filter(e => e.initiatorType==='script' || e.name.endsWith('.js')).reduce((a,e)=>a+(e.decodedBodySize||0),0)""")
        gl = pg.evaluate("""() => [...document.querySelectorAll('canvas')].length""")
        load = pg.evaluate("""() => { const n = performance.getEntriesByType('navigation')[0]; return n.loadEventEnd; }""")
        runs.append({
            "busy_pct_5s": round(100 * (m1["TaskDuration"] - m0["TaskDuration"]) / 5.0, 1),
            "script_ms_5s": round(1000 * (m1["ScriptDuration"] - m0["ScriptDuration"]), 1),
            "heap_mb": round(m1["JSHeapUsedSize"] / 1e6, 1),
            "js_kb": round(js / 1024, 1),
            "canvases": gl,
            "load_ms": round(load),
        })
        ctx.close()
    b.close()
med = {k: statistics.median(r[k] for r in runs) for k in runs[0]}
print(json.dumps({"label": label, "cpu_throttle": "4x", "viewport": "1440x900", "runs": runs, "median": med}, indent=1))
