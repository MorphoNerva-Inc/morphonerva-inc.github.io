"""Print the QA_MATRIX.md tables from committed receipts.
Usage: python tools/perf/qa_tables.py <receipts-dir> <base-sha> <head-sha>"""
import json, sys, collections
sys.stdout.reconfigure(encoding="utf-8")
d, bs, hs = sys.argv[1:4]
B = json.load(open(f'{d}/budgets-base-{bs}.json')); H = json.load(open(f'{d}/budgets-head-{hs}.json'))
jb = json.load(open(f'{d}/route-js-base-{bs}.json')); jh = json.load(open(f'{d}/route-js-head-{hs}.json'))
row = lambda D, p, r: next(x for x in D['rows'] if x['profile'] == p and x['route'] == r)
print('| Route | Route JS gzip KB (budget 250) | First load KB, phone (budget 1,536) | Scene assets KB (budget 2,048) | LCP ms, phone (budget 2,500) | CLS, phone (budget 0.1) | Idle main-thread busy at footer, phone % | Scene fps / p95 frame ms, phone | Console errors |')
print('|---|---|---|---|---|---|---|---|---|')
for r in jh:
    b, h = row(B, 'mobile', r), row(H, 'mobile', r)
    hd = row(H, 'desktop', r)
    fps = ', '.join(f"{s['island']} {s['fps']}/{s['p95_ms']}" for s in h['scenes']) or 'no canvas'
    errs = len(h['console_errors']) + len(hd['console_errors'])
    print(f"| `{r}` | {jb[r][1]} → **{jh[r][1]}** | {b['first_load_kb']} → **{h['first_load_kb']}** | {h['scene_kb']} | {b['lcp_ms']} → **{h['lcp_ms']}** | {b['cls']} → **{h['cls']}** | {b['idle_busy_footer_pct']} → **{h['idle_busy_footer_pct']}** | {fps} | {errs} |")
for name in ('browser-matrix', 'canvas-painted'):
    try: M = json.load(open(f'{d}/{name}-head-{hs}.json'))
    except FileNotFoundError: continue
    if name == 'browser-matrix':
        g = collections.defaultdict(lambda: [0, 0, 0, 0, 0])
        for x in M['rows']:
            k = (x['browser'], x['profile']); v = g[k]; v[0] += 1; v[1] += bool(x['errors']); v[2] += x['applied_theme'] != x['theme']; v[3] += x['hscroll']; v[4] += x['islands'] - x['hydrated']
        print('\n| Browser | Profile | Route × theme runs | Runs with page/console errors | Theme mismatches | Horizontal overflow | Islands not hydrated |')
        print('|---|---|---|---|---|---|---|')
        for (b_, p), v in g.items(): print(f'| {b_} | {p} | {v[0]} | {v[1]} | {v[2]} | {v[3]} | {v[4]} |')
    else:
        print('\n| Browser · route | Canvases painted (element screenshot std-dev > 0) |')
        print('|---|---|')
        for k, v in M.items(): print(f"| {k} | {sum(1 for n, s in v if isinstance(s, float) and s > 0)} of {len(v)}: " + ', '.join(f'{n} {s}' for n, s in v) + ' |')
