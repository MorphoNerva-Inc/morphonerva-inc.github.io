"""Usage: python tools/perf/axe_routes.py <base-url> <out.json>  (axe-core WCAG 2.x A/AA on every route, desktop and phone, light and dark, after a full scroll; needs `npm i --no-save axe-core`)."""
import sys, json, time, subprocess, datetime
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
R = ['', 'technology/', 'platform/', 'research/', 'roadmap/', 'collaborate/', 'about/', 'contact/']
AXE = open('node_modules/axe-core/axe.min.js', encoding='utf-8').read()
rows = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for prof in ('desktop', 'phone'):
        for th in ('light', 'dark'):
            dev = p.devices['Pixel 7'] if prof == 'phone' else {'viewport': {'width': 1440, 'height': 900}}
            ctx = b.new_context(**dev, color_scheme=th, reduced_motion='reduce')
            for r in R:
                pg = ctx.new_page(); pg.goto(BASE + r, wait_until='networkidle'); h = pg.evaluate('document.body.scrollHeight')
                for k in range(1, 13): pg.evaluate(f'window.scrollTo(0,{h*k/12})'); time.sleep(0.12)
                time.sleep(1.5); pg.evaluate('window.scrollTo(0,0)'); time.sleep(0.5)
                pg.add_script_tag(content=AXE)
                res = pg.evaluate("axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}, resultTypes: ['violations']})")
                v = [{'id': x['id'], 'impact': x['impact'], 'n': len(x['nodes']), 'targets': [', '.join(n['target']) for n in x['nodes'][:4]], 'summary': x['nodes'][0]['failureSummary'][:300] if x['nodes'] else ''} for x in res['violations']]
                rows.append(dict(route='/' + r, profile=prof, theme=th, violations=v))
                print(prof, th, '/' + r, [(x['id'], x['impact'], x['n']) for x in v]); pg.close()
            ctx.close()
    b.close()
json.dump({'measured': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(), 'axe': json.load(open('node_modules/axe-core/package.json'))['version'], 'rows': rows}, open(OUT, 'w'), indent=1)
