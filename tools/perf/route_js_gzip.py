"""Usage: python route_js_gzip.py <base-url> <out.json>  (run from the repo root after npm run build; gzip-6 size of every JS file a route loads after a full scroll)."""
import time, gzip, os, json
from playwright.sync_api import sync_playwright
import sys; BASE=sys.argv[1]; OUT=sys.argv[2]
R=['','technology/','platform/','research/','roadmap/','collaborate/','about/','contact/']; out={}
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1440,'height':900})
    for r in R:
        pg.goto(BASE+r,wait_until='networkidle'); h=pg.evaluate('document.body.scrollHeight')
        for k in range(1,25): pg.evaluate(f'window.scrollTo(0,{h*k/24})'); time.sleep(0.2)
        time.sleep(2)
        names=pg.evaluate("performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname).filter(n=>/\\.m?js$/.test(n))")
        raw=gz=0
        for n in set(names):
            f='dist'+n
            if os.path.exists(f): d=open(f,'rb').read(); raw+=len(d); gz+=len(gzip.compress(d,6))
        out['/'+r]=(round(raw/1024),round(gz/1024)); print('/'+r, 'js raw KB',round(raw/1024),'gzip KB',round(gz/1024))
json.dump(out,open(OUT,'w'))
