"""Usage: python lcp_element.py <base-url> <route> [...]  (phone profile: Pixel 7, 4x CPU, 1.6 Mbps/150 ms; prints LCP time and element)."""
import sys,time
from playwright.sync_api import sync_playwright
base=sys.argv[1]
INIT=r"""window.__l=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__l.push([Math.round(e.startTime),e.element?(e.element.tagName+'.'+(e.element.className||'')+' '+(e.element.currentSrc||e.element.textContent||'').slice(-50)):'?'])}).observe({type:'largest-contentful-paint',buffered:true})"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11'])
    for r in sys.argv[2:]:
        ctx=b.new_context(**p.devices['Pixel 7']); ctx.add_init_script(INIT); pg=ctx.new_page(); cdp=ctx.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate',{'rate':4}); cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':2e5,'uploadThroughput':9.4e4})
        pg.goto(base+r,wait_until='networkidle',timeout=180000); time.sleep(1.5)
        print(r, pg.evaluate('window.__l')[-3:]); ctx.close()
