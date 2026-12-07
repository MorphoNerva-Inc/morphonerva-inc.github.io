"""Usage: python browser_matrix.py <base-url> <out.json>  (Chromium, Firefox, WebKit x desktop/phone x light/dark x every route: errors, theme, hydration, overflow)."""
import sys, json, time, datetime, subprocess
from playwright.sync_api import sync_playwright
BASE=sys.argv[1]
R=['','technology/','platform/','research/','roadmap/','collaborate/','about/','contact/']
rows=[]
with sync_playwright() as p:
    for bt in (p.chromium, p.firefox, p.webkit):
        b=bt.launch()
        for prof in ('desktop','phone'):
            for th in ('light','dark'):
                if prof=='phone':
                    dev=p.devices['iPhone 13'] if bt.name=='webkit' else p.devices['Pixel 7']
                    if bt.name=='firefox': dev={k:v for k,v in dev.items() if k not in ('is_mobile',)}
                else: dev={'viewport':{'width':1440,'height':900}}
                ctx=b.new_context(**dev, color_scheme=th)
                for r in R:
                    pg=ctx.new_page(); errs=[]
                    pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)[:200]))
                    pg.on('console', lambda m: errs.append('console: '+m.text[:200]) if m.type=='error' else None)
                    pg.goto(BASE+r, wait_until='load', timeout=120000); time.sleep(1)
                    h=pg.evaluate('document.body.scrollHeight')
                    for k in range(1,16): pg.evaluate(f'window.scrollTo(0,{h*k/15})'); time.sleep(0.15)
                    time.sleep(1.5)
                    st=pg.evaluate("""() => { const cs=[...document.querySelectorAll('canvas')]; let painted=0;
                      for (const c of cs) { try { const g=c.getContext('webgl2')||c.getContext('webgl'); if(!g){continue}
                        const px=new Uint8Array(4*64); g.readPixels(Math.floor(c.width/2)-16,Math.floor(c.height/2),16,1,g.RGBA,g.UNSIGNED_BYTE,px);
                        if (px.some(v=>v)) painted++ } catch(e){} }
                      return {applied_theme: document.documentElement.dataset.theme, canvases: cs.length, painted, posters: document.querySelectorAll('[class*=poster]').length,
                        hydrated: document.querySelectorAll('astro-island:not([ssr])').length, islands: document.querySelectorAll('astro-island').length,
                        hscroll: document.documentElement.scrollWidth > innerWidth + 1} }""")
                    rows.append(dict(browser=f'{bt.name} {b.version}', profile=prof, theme=th, route='/'+r, errors=errs, **st))
                    print(bt.name, prof, th, '/'+r, st, len(errs), errs[:2]); pg.close()
                ctx.close()
        b.close()
json.dump({'measured': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'commit': subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(), 'rows': rows}, open(sys.argv[2],'w'), indent=1)
