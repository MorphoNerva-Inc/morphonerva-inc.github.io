"""Measure v3.3 perf budgets per route. Usage: python budget.py <base-url> <out.json> [gpu]"""
import sys, json, time, statistics, subprocess, datetime
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]; GPU = 'gpu' in sys.argv[3:]
ROUTES = ['', 'technology/', 'platform/', 'research/', 'roadmap/', 'collaborate/', 'about/', 'contact/']
BYTES = r"""() => { const r = performance.getEntriesByType('resource'), n = performance.getEntriesByType('navigation')[0];
  const sz = e => e.encodedBodySize || e.transferSize || 0; const sum = f => r.filter(f).reduce((a, e) => a + sz(e), 0);
  return { total: sum(() => true) + (n ? sz(n) : 0), js: sum(e => /\.m?js(\?|$)/.test(e.name)),
    scene: sum(e => /\.(glb|gltf|bin|ktx2|hdr)(\?|$)/.test(e.name)), img: sum(e => /\.(avif|webp|jpe?g|png|svg)(\?|$)/.test(e.name)),
    font: sum(e => /\.woff2?(\?|$)/.test(e.name)), requests: r.length + 1 } }"""
VITALS_INIT = r"""window.__lcp = 0; window.__cls = 0;
 try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }) } catch (e) { window.__lcp = -1 }
 try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true }) } catch (e) { window.__cls = -1 }"""
FPS = r"""ms => new Promise(res => { const t = []; let last = performance.now(); const end = last + ms;
  function f(now) { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b);
    res({ fps: +(1000 / t[Math.floor(t.length / 2)]).toFixed(1), p95_ms: +t[Math.floor(t.length * 0.95)].toFixed(1) }) } }
  requestAnimationFrame(f) })"""
def busy(pg, cdp, secs):
    m0 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}; time.sleep(secs)
    m1 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    return round(100 * (m1['TaskDuration'] - m0['TaskDuration']) / secs, 1)
def run(p, profile):
    args = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] if GPU else []
    b = p.chromium.launch(args=args); rows = []
    for r in ROUTES:
        ctx = b.new_context(**(p.devices['Pixel 7'] if profile == 'mobile' else {'viewport': {'width': 1440, 'height': 900}}))
        ctx.add_init_script(VITALS_INIT); pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg); cdp.send('Performance.enable')
        if profile == 'mobile':
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4}); cdp.send('Network.enable')
            cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 150, 'downloadThroughput': 1.6e6 / 8, 'uploadThroughput': 750e3 / 8})
        errs = []; pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(BASE + r, wait_until='networkidle', timeout=180000); time.sleep(2)
        first = pg.evaluate(BYTES); lcp = pg.evaluate('window.__lcp'); idle_top = busy(pg, cdp, 4)
        renderer = pg.evaluate("""() => { const c = document.createElement('canvas').getContext('webgl'); if (!c) return 'none';
          const d = c.getExtension('WEBGL_debug_renderer_info'); const s = d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; return /SwiftShader|software|llvmpipe/i.test(s) ? 'software' : 'hardware' }""")
        scenes = []
        n = pg.evaluate("document.querySelectorAll('canvas').length")
        for i in range(pg.evaluate("document.querySelectorAll('astro-island').length")):
            # Step the scroll (smooth-scroll libraries revert a single programmatic jump).
            target = pg.evaluate(f"(() => {{ const r = document.querySelectorAll('astro-island')[{i}].getBoundingClientRect(); return Math.max(0, r.top + scrollY - innerHeight / 2 + Math.min(r.height, innerHeight) / 2) }})()")
            y0 = pg.evaluate('scrollY')
            for k in range(1, 9): pg.evaluate(f"window.scrollTo(0, {y0 + (target - y0) * k / 8})"); time.sleep(0.12)
            time.sleep(2.5)
            if pg.evaluate(f"!!document.querySelectorAll('astro-island')[{i}].querySelector('canvas')"):
                f = pg.evaluate(FPS, 2500); f['island'] = pg.evaluate(f"document.querySelectorAll('astro-island')[{i}].getAttribute('component-url').split('/').pop().split('.')[0]"); scenes.append(f)
        y0 = pg.evaluate('scrollY'); h = pg.evaluate('document.body.scrollHeight')
        for k in range(1, 11): pg.evaluate(f"window.scrollTo(0, {y0 + (h - y0) * k / 10})"); time.sleep(0.12)
        time.sleep(3)
        idle_off = busy(pg, cdp, 4); full = pg.evaluate(BYTES)
        rows.append(dict(route='/' + r, profile=profile, webgl=renderer, first_load_kb=round(first['total'] / 1024), first_js_kb=round(first['js'] / 1024),
            full_js_kb=round(full['js'] / 1024), full_total_kb=round(full['total'] / 1024), scene_kb=round(full['scene'] / 1024), requests=full['requests'],
            lcp_ms=round(lcp), cls=round(pg.evaluate('window.__cls'), 3), idle_busy_top_pct=idle_top, idle_busy_footer_pct=idle_off,
            canvases=pg.evaluate("document.querySelectorAll('canvas').length"), scenes=scenes, console_errors=errs))
        print(json.dumps(rows[-1])); ctx.close()
    b.close(); return rows
with sync_playwright() as p:
    res = {'measured': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
           'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
           'command': 'python budget.py ' + ' '.join(sys.argv[1:]), 'browser': 'chromium ' + p.chromium.launch().version,
           'rows': run(p, 'desktop') + run(p, 'mobile')}
json.dump(res, open(OUT, 'w'), indent=1)
