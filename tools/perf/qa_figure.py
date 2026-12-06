"""Plot v3.3 perf budgets, baseline vs head, from a receipts directory kept outside this repository.
Usage: python tools/perf/qa_figure.py <receipts-dir> <base-sha> <head-sha> <out-stem>"""
import json, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

d, bs, hs, out = sys.argv[1:5]
jb = json.load(open(f'{d}/route-js-base-{bs}.json')); jh = json.load(open(f'{d}/route-js-head-{hs}.json'))
B = json.load(open(f'{d}/budgets-base-{bs}.json')); H = json.load(open(f'{d}/budgets-head-{hs}.json'))
routes = list(jh.keys()); names = [r.strip('/') or 'home' for r in routes]
mob = lambda D, r, k: next(x[k] for x in D['rows'] if x['profile'] == 'mobile' and x['route'] == r)
import os
medf = f'{d}/lcp-median-head-{hs}.json'
med = json.load(open(medf)) if os.path.exists(medf) else None
lcp_h = [med[r]['median_ms'] for r in routes] if med else [mob(H, r, 'lcp_ms') for r in routes]

fig, ax = plt.subplots(1, 3, figsize=(15, 4.6), constrained_layout=True)
x = range(len(routes)); w = 0.38
panels = [
    ('Route JavaScript, gzip (KB)', [jb[r][1] for r in routes], [jh[r][1] for r in routes], 250, 'budget 250 KB'),
    ('Largest Contentful Paint, phone (ms)' + (' (after = median of 3)' if med else ''), [mob(B, r, 'lcp_ms') for r in routes], lcp_h, 2500, 'budget 2.5 s'),
    ('Main-thread busy, idle at footer, phone (%)', [mob(B, r, 'idle_busy_footer_pct') for r in routes], [mob(H, r, 'idle_busy_footer_pct') for r in routes], None, None),
]
for a, (title, b, h, lim, lab) in zip(ax, panels):
    a.bar([i - w / 2 for i in x], b, w, label=f'before ({bs})', color='#9aa3b2')
    a.bar([i + w / 2 for i in x], h, w, label=f'after ({hs})', color='#0f766e')
    if lim: a.axhline(lim, color='#b45309', ls='--', lw=1.2, label=lab)
    a.set_xticks(list(x)); a.set_xticklabels(names, rotation=35, ha='right'); a.set_title(title, fontsize=11)
    a.set_xlabel('Route'); a.spines[['top', 'right']].set_visible(False)
ax[0].set_ylabel('KB (gzip level 6)'); ax[1].set_ylabel('ms'); ax[2].set_ylabel('% of wall time over 4 s')
ax[0].legend(frameon=False, fontsize=9)
fig.suptitle('Website v3.3 performance budgets, before vs after. Evidence: MEASURED (lab): headless Chromium, hardware WebGL, '
             '\nphone = Pixel 7 emulation, 4x CPU throttle, 1.6 Mbps / 150 ms network; one run per route (LCP after: median of 3 where available)', fontsize=9.5)
fig.savefig(out + '.png', dpi=150); fig.savefig(out + '.svg')
print('wrote', out)
