// MORP-184 laptop-perf smoke harness (lab tool, stdlib only — no npm deps).
// Drives system Chrome over CDP: serves a dist/ build, samples frame times,
// long tasks, heap, canvas counts, theme-toggle leaks, DPR/CPU-throttle tiers,
// and captures light/dark/reduced-motion screenshots.
//
// Usage (from repo root):
//   node tools/perf/measure.mjs --dist dist --out docs/perf/receipts/<run-id>
//     [--chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"]
//     [--pages /,/technology/,/platform/] [--quick]
//
// Evidence label for every number this script emits: MEASURED (lab).
// Same-machine, same-build comparisons only — never a universal claim.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const raw = process.argv.slice(2);
const args = {};
for (let i = 0; i < raw.length; i++) {
  const a = raw[i];
  if (!a.startsWith('--')) continue;
  const eq = a.indexOf('=');
  if (eq > 0) args[a.slice(2, eq)] = a.slice(eq + 1);
  else if (i + 1 < raw.length && !raw[i + 1].startsWith('--')) args[a.slice(2)] = raw[++i];
  else args[a.slice(2)] = true;
}
const DIST = args.dist ?? 'dist';
const OUT = args.out ?? `docs/perf/receipts/local-${Date.now()}`;
const CHROME =
  args.chrome ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PAGES = String(args.pages ?? '/,/technology/,/platform/').split(',');
const QUICK = Boolean(args.quick);
const FPS_MS = QUICK ? 2500 : 6000;
const STRESS_MS = QUICK ? 2000 : 4000;

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml',
  '.txt': 'text/plain', '.webmanifest': 'application/manifest+json',
};

function serve(dist) {
  return new Promise((resolve) => {
    const srv = createServer(async (req, res) => {
      try {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p.endsWith('/')) p += 'index.html';
        const file = join(dist, p);
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404); res.end('nope');
      }
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

// Minimal CDP client over the built-in WebSocket (Node 21+).
class Cdp {
  constructor(url) { this.ws = new WebSocket(url); this.id = 0; this.pending = new Map(); this.handlers = new Map();
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (ev) => { const m = JSON.parse(String(ev.data));
      if (m.id && this.pending.has(m.id)) { const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id);
        m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
      else if (m.method) { const hs = this.handlers.get(m.method) ?? []; hs.forEach((h) => h(m.params)); } };
  }
  on(method, fn) { if (!this.handlers.has(method)) this.handlers.set(method, []); this.handlers.get(method).push(fn); }
  send(method, params = {}, sessionId) { const id = ++this.id;
    const msg = { id, method, params }; if (sessionId) msg.sessionId = sessionId;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify(msg)); }); }
  close() { this.ws.close(); }
}

async function launchChrome(port, userDir) {
  const proc = spawn(CHROME, [
    `--remote-debugging-port=${port}`, '--headless=new', '--no-first-run',
    '--no-default-browser-check', `--user-data-dir=${userDir}`,
    // Uncapped BeginFrames: rAF deltas then measure true production cost
    // (JS + GPU) instead of vsync-idle. Lab-only; absolute numbers are NOT
    // comparable across machines — only before/after on the same host.
    '--disable-frame-rate-limit', '--disable-gpu-vsync',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    let buf = ''; const t = setTimeout(() => reject(new Error('no devtools url')), 20000);
    proc.stderr.on('data', (d) => { buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
    proc.on('error', reject);
  });
  return { proc, url };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evaluate(cdp, sessionId, expression, awaitPromise = false) {
  const r = await cdp.send('Runtime.evaluate', {
    expression, awaitPromise, returnByValue: true,
    userGesture: true, allowUnsafeEvalBlockedByCSP: true,
  }, sessionId);
  if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.text ?? JSON.stringify(r.exceptionDetails)));
  return r.result.value;
}

const SAMPLE_FN = `(() => new Promise((resolve) => {
  const deltas = []; let last = 0; let longtasks = 0; let longtaskMs = 0;
  try {
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) { longtasks++; longtaskMs += e.duration; } });
    po.observe({ entryTypes: ['longtask'] });
    setTimeout(() => po.disconnect(), __MS__ + 500);
  } catch {}
  const t0 = performance.now();
  function frame(t) {
    if (last) deltas.push(t - last);
    last = t;
    if (t - t0 < __MS__) requestAnimationFrame(frame);
    else resolve({
      frames: deltas.length,
      deltas: deltas.slice().sort((a, b) => a - b),
      longtasks, longtaskMs,
      heap: (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024) : null),
      canvases: document.querySelectorAll('canvas').length,
    });
  }
  requestAnimationFrame(frame);
}))()`;

// GPU fence probe: re-acquires the page's own WebGL context (same underlying
// context R3F/three created) and forces a pipeline sync per sample. The
// readPixels latency includes all queued GPU work for that context, so it
// tracks real GPU cost where rAF deltas stay vsync-flat. Returns null when
// the page has no WebGL canvas.
const GPU_FN = `(() => {
  const c = document.querySelector('canvas');
  if (!c) return null;
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  if (!gl) return null;
  const N = 48; const ts = [];
  const px = new Uint8Array(4);
  for (let i = 0; i < N; i++) {
    const t0 = performance.now();
    try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } catch (e) { return { error: String(e).slice(0, 120) }; }
    ts.push(performance.now() - t0);
  }
  ts.sort((a, b) => a - b);
  return { samples: N, meanMs: +(ts.reduce((a, b) => a + b, 0) / N).toFixed(2),
    p50Ms: +ts[Math.floor(0.5 * (N - 1))].toFixed(2), p95Ms: +ts[Math.floor(0.95 * (N - 1))].toFixed(2) };
})()`;

// Proves CPU throttling is actually applied (busy-loop wall time).
const CPU_FN = `(() => { const t0 = performance.now(); let x = 0;
  for (let i = 0; i < 4e6; i++) x += Math.sqrt(i);
  return { busyMs: +(performance.now() - t0).toFixed(1), x }; })()`;

async function newPage(cdp, browserUrl, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Log.enable', {}, sessionId);
  const errors = [];
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error' && !String(p.args?.[0]?.value ?? '').includes('THREE_CJS')) errors.push(p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  });
  cdp.on('Runtime.exceptionThrown', (p) => errors.push(String(p.exceptionDetails?.text ?? 'exception').slice(0, 300)));
  cdp.on('Log.entryAdded', (p) => { if (['error'].includes(p.entry.level)) errors.push(String(p.entry.text).slice(0, 300)); });
  await cdp.send('Page.navigate', { url }, sessionId);
  await cdp.send('Page.loadEventFired', {}, sessionId).catch(() => sleep(4000));
  await sleep(2500); // let islands hydrate
  return { sessionId, targetId, errors };
}

async function fpsSample(cdp, sessionId, ms) {
  return summarize(await evaluate(cdp, sessionId, SAMPLE_FN.replaceAll('__MS__', String(ms)), true));
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const srv = await serve(DIST);
  const port = srv.address().port;
  const origin = `http://127.0.0.1:${port}`;
  const dbgPort = 19311 + Math.floor(Math.random() * 500);
  const { proc, url } = await launchChrome(dbgPort, join(tmpdir(), `mnperf-${Date.now()}`));
  const cdp = new Cdp(url);
  await cdp.ready;
  const { execSync } = await import('node:child_process');
  const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  const chromeVer = await cdp.send('Browser.getVersion').then((v) => v.product).catch(() => 'unknown');

  const pages = {};
  for (const page of PAGES) {
    const u = origin + (page === '/' ? '/index.html' : page + 'index.html');
    console.log('== measuring', page);
    // COLD: fresh cache + fresh target.
    const cold = await newPage(cdp, url, 'about:blank');
    await cdp.send('Network.enable', {}, cold.sessionId).catch(() => {});
    await cdp.send('Network.clearBrowserCache', {}, cold.sessionId).catch(() => {});
    await cdp.send('Page.navigate', { url: u }, cold.sessionId);
    await sleep(4500);
    const coldSample = await fpsSample(cdp, cold.sessionId, FPS_MS);
    const coldErrors = cold.errors.splice(0);
    await cdp.send('Target.closeTarget', { targetId: cold.targetId }).catch(() => {});

    // WARM: cached second load on a new target.
    const warm = await newPage(cdp, url, u);
    const warmSample = await fpsSample(cdp, warm.sessionId, FPS_MS);
    const gpuWarm = await evaluate(cdp, warm.sessionId, GPU_FN);
    const cpuUnthrottled = await evaluate(cdp, warm.sessionId, CPU_FN);

    // DPR sweep at full speed: GPU fence cost vs backing-store size.
    const dprSweep = {};
    for (const dsf of (QUICK ? [1, 2] : [1, 1.5, 2, 3])) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 900, deviceScaleFactor: dsf, mobile: false,
      }, warm.sessionId);
      await sleep(900);
      dprSweep[`dpr${dsf}`] = {
        fps: await fpsSample(cdp, warm.sessionId, Math.min(FPS_MS, 3000)),
        gpu: await evaluate(cdp, warm.sessionId, GPU_FN),
      };
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride', {}, warm.sessionId).catch(() => {});

    // STRESS: DPR 2 + 4x CPU throttle (laptop proxy).
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440, height: 900, deviceScaleFactor: 2, mobile: false,
    }, warm.sessionId);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }, warm.sessionId);
    await sleep(800);
    const cpuThrottled = await evaluate(cdp, warm.sessionId, CPU_FN);
    const stressSample = await fpsSample(cdp, warm.sessionId, STRESS_MS);
    const gpuStress = await evaluate(cdp, warm.sessionId, GPU_FN);
    // Scroll sweep under stress: hero ScrollTrigger choreography + reveals.
    await evaluate(cdp, warm.sessionId, `new Promise((res) => {
      let y = 0; const h = document.body.scrollHeight;
      const iv = setInterval(() => { y += Math.max(120, h / 12); window.scrollTo(0, y);
        if (y >= h) { clearInterval(iv); window.scrollTo(0, 0); res(1); } }, 250);
    })`, true);
    const stressScroll = await fpsSample(cdp, warm.sessionId, STRESS_MS);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }, warm.sessionId).catch(() => {});
    await cdp.send('Emulation.clearDeviceMetricsOverride', {}, warm.sessionId).catch(() => {});

    // THEME 20x: leak check — heap + canvas count must not grow unboundedly.
    const heapBefore = await evaluate(cdp, warm.sessionId, '(performance.memory ? performance.memory.usedJSHeapSize : null)');
    const canvasBefore = await evaluate(cdp, warm.sessionId, `document.querySelectorAll('canvas').length`);
    for (let i = 0; i < 20; i++) {
      await evaluate(cdp, warm.sessionId, `document.getElementById('theme-toggle')?.click()`);
      await sleep(120);
    }
    await sleep(500);
    const heapAfter = await evaluate(cdp, warm.sessionId, '(performance.memory ? performance.memory.usedJSHeapSize : null)');
    const canvasAfter = await evaluate(cdp, warm.sessionId, `document.querySelectorAll('canvas').length`);
    const fpsAfterTheme = await fpsSample(cdp, warm.sessionId, Math.min(FPS_MS, 3000));

    // Screenshots: current theme is flipped odd times (dark if started light).
    const slug = page.replaceAll('/', '_') || 'root';
    const shot = async (sess, name) => {
      await evaluate(cdp, sess, 'window.scrollTo(0,0)');
      await sleep(400);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }, sess);
      writeFileSync(join(OUT, `${slug}-${name}.png`), Buffer.from(data, 'base64'));
    };
    await evaluate(cdp, warm.sessionId, `document.documentElement.setAttribute('data-theme','light')`);
    await sleep(600); await shot(warm.sessionId, 'light');
    await evaluate(cdp, warm.sessionId, `document.documentElement.setAttribute('data-theme','dark')`);
    await sleep(600); await shot(warm.sessionId, 'dark');
    await cdp.send('Target.closeTarget', { targetId: warm.targetId }).catch(() => {});

    // REDUCED-MOTION: fresh target with emulation set BEFORE load.
    const rm = await newPage(cdp, url, 'about:blank');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, rm.sessionId);
    await cdp.send('Page.navigate', { url: u }, rm.sessionId);
    await sleep(4500);
    const rmSample = await fpsSample(cdp, rm.sessionId, Math.min(FPS_MS, 3000));
    const rmCanvases = await evaluate(cdp, rm.sessionId, `document.querySelectorAll('canvas').length`);
    const rmMatch = await evaluate(cdp, rm.sessionId, `window.matchMedia('(prefers-reduced-motion: reduce)').matches`);
    await shot(rm.sessionId, 'reduced-motion');
    await cdp.send('Target.closeTarget', { targetId: rm.targetId }).catch(() => {});

    // NO-JS: scripts disabled before load — static fallback must still read well.
    const nj = await newPage(cdp, url, 'about:blank');
    await cdp.send('Emulation.setScriptExecutionDisabled', { value: true }, nj.sessionId);
    await cdp.send('Page.navigate', { url: u }, nj.sessionId);
    await sleep(2500);
    const nojs = await evaluate(cdp, nj.sessionId, `(()=>({
      canvases: document.querySelectorAll('canvas').length,
      svgs: document.querySelectorAll('svg').length,
      h1: (document.querySelector('h1')?.textContent ?? '').slice(0, 120),
      bodyChars: document.body.innerText.length,
      figcaptions: document.querySelectorAll('figcaption,.figure-caption').length,
    }))()`);
    await cdp.send('Page.captureScreenshot', { format: 'png' }, nj.sessionId)
      .then(({ data }) => writeFileSync(join(OUT, `${slug}-nojs.png`), Buffer.from(data, 'base64')))
      .catch(() => {});
    await cdp.send('Target.closeTarget', { targetId: nj.targetId }).catch(() => {});

    pages[page] = {
      cold: coldSample, coldConsoleErrors: [...new Set(coldErrors)].slice(0, 10),
      nojs,
      warm: { ...warmSample, gpu: gpuWarm },
      cpuCalibration: { unthrottledBusyMs: cpuUnthrottled.busyMs, throttledBusyMs: cpuThrottled.busyMs },
      dprSweep, stress_dpr2_cpu4x: { ...stressSample, gpu: gpuStress },
      stress_scroll_dpr2_cpu4x: stressScroll,
      theme20x: {
        heapKiBBefore: heapBefore == null ? null : Math.round(heapBefore / 1024),
        heapKiBAfter: heapAfter == null ? null : Math.round(heapAfter / 1024),
        canvasesBefore: canvasBefore, canvasesAfter: canvasAfter,
        fpsAfter: fpsAfterTheme,
      },
      consoleErrors: [...new Set(warm.errors)].slice(0, 10),
      reducedMotion: { ...rmSample, canvases: rmCanvases, matchMediaReduce: rmMatch },
    };
  }

  const receipt = {
    runId: OUT.split(/[/\\]/).pop(), startedAt: new Date().toISOString(),
    evidence: 'MEASURED (lab)', commit, chrome: chromeVer,
    gpu: await (async () => {
      try {
        const p = await newPage(cdp, url, 'about:blank');
        const r = await evaluate(cdp, p.sessionId,
          `(()=>{try{const c=document.createElement('canvas');const gl=c.getContext('webgl2');const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}catch(err){return 'unavailable:'+String(err).slice(0,80)}})()`);
        await cdp.send('Target.closeTarget', { targetId: p.targetId }).catch(() => {});
        return typeof r === 'string' ? r : JSON.stringify(r);
      } catch { return 'probe-failed'; }
    })(),
    command: process.argv.slice(1).join(' '),
    viewport: { w: 1440, h: 900 }, note: 'Headless lab numbers on this machine only; same-machine before/after comparison.',
    pages,
  };
  writeFileSync(join(OUT, 'run.json'), JSON.stringify(receipt, null, 2));
  console.log('wrote', join(OUT, 'run.json'));
  cdp.close(); proc.kill(); srv.close();
}

run().catch((e) => { console.error('FATAL', e); process.exit(1); });

function summarize(s) {
  if (!s || !s.deltas?.length) return { note: 'no-frames' };
  const d = s.deltas; const q = (p) => d[Math.min(d.length - 1, Math.floor(p * d.length))];
  return {
    frames: s.frames, fpsMean: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1),
    p50ms: +q(0.5).toFixed(2), p95ms: +q(0.95).toFixed(2), droppedOver50ms: d.filter((x) => x > 50).length,
    longtasks: s.longtasks, longtaskMs: +s.longtaskMs.toFixed(1),
    heapKiB: s.heap, canvases: s.canvases,
  };
}
