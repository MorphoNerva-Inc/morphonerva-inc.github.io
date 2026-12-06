"""Usage: python tools/perf/critical_js.py <base-url>  (run from repo root after npm run build + astro preview; gzip-6 KB of JS requested before the load event, i.e. the critical path before deferred 3D modules)."""
import gzip,os,time,sys
BASE=sys.argv[1]
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1440,'height':900})
    for r in ['','technology/','platform/','research/','roadmap/','collaborate/','about/','contact/']:
        pg.goto(BASE+r,wait_until='networkidle'); time.sleep(2)
        names=pg.evaluate(r"(()=>{const nav=performance.getEntriesByType('navigation')[0];return performance.getEntriesByType('resource').filter(e=>/\.m?js$/.test(new URL(e.name).pathname)&&e.startTime<nav.loadEventStart).map(e=>new URL(e.name).pathname)})()")
        gz=sum(len(gzip.compress(open('dist'+n,'rb').read(),6)) for n in set(names) if os.path.exists('dist'+n))
        print('/'+r,'JS requested before load event, gzip KB',round(gz/1024),sorted(set(os.path.basename(n)[:14] for n in names)))
