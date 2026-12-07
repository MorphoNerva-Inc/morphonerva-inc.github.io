"""Usage: python canvas_painted.py <base-url> <out.json>  (element screenshot of every canvas per browser; stddev > 0 means it painted)."""
import io, json, sys, time
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
BASE=sys.argv[1]; OUT=sys.argv[2]; out={}
with sync_playwright() as p:
    for bt in (p.chromium, p.firefox, p.webkit):
        b=bt.launch(); pg=b.new_page(viewport={'width':1440,'height':900})
        for r in ('','technology/','collaborate/','about/'):
            pg.goto(BASE+r, wait_until='load'); time.sleep(1); res=[]
            n=pg.evaluate("document.querySelectorAll('canvas').length")
            h=pg.evaluate('document.body.scrollHeight')
            for k in range(1,16): pg.evaluate(f'window.scrollTo(0,{h*k/15})'); time.sleep(0.12)
            n=pg.evaluate("document.querySelectorAll('canvas').length")
            for i in range(n):
                el=pg.query_selector_all('canvas')[i]
                y=pg.evaluate("(c)=>{const r=c.getBoundingClientRect();return r.top+scrollY-innerHeight/2+Math.min(r.height,innerHeight)/2}", el); y0=pg.evaluate('scrollY')
                for k in range(1,7): pg.evaluate(f'window.scrollTo(0,{y0+(y-y0)*k/6})'); time.sleep(0.1)
                time.sleep(1.5)
                try:
                    im=Image.open(io.BytesIO(el.screenshot(timeout=8000))).convert('L'); sd=ImageStat.Stat(im).stddev[0]
                    name=pg.evaluate("(c)=>{const i=c.closest('astro-island');return i?(i.getAttribute('component-url')||'').split('/').pop().split('.')[0]:'?'}", el)
                    res.append((name, round(sd,1)))
                except Exception as e: res.append(('err',str(e)[:60]))
            out[f'{bt.name} /{r}']=res; print(bt.name,'/'+r,res)
        b.close()
json.dump(out,open(OUT,'w'),indent=1)
