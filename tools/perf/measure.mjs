// MORP-184 laptop-perf smoke harness (lab tool, stdlib only — no npm deps).
// Drives system Chrome over CDP: serves a dist/ build, samples frame times,
// long tasks, heap, canvas counts, theme-toggle leaks, DPR/CPU-throttle tiers,
// and captures light/dark/reduced-motion screenshots.
//
// Usage (from repo root):
//   node tools/perf/measure.mjs --dist dist --out docs/perf/receipts/<run-id>
//     [--chrome <path-to-chrome>]   (or env CHROME_PATH; autodetected otherwise)
//     [--pages /,/technology/,/platform/] [--quick]
//
// Evidence label for every number this script emits: MEASURED (lab).
// Same-machine, same-build comparisons only — never a universal claim.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, isAbsolute } from 'node:path';
import { gzipSync } from 'node:zlib';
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
const OUT = args.out ?? 'docs/perf/receipts/local';
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const CHROME = args.chrome ?? CHROME_CANDIDATES.find((c) => c && existsSync(c));
if (!CHROME) { console.error('FATAL: no Chrome found; pass --chrome or set CHROME_PATH'); process.exit(1); }
const TRACE_PAGES = String(args['trace-pages'] ?? '/').split(',');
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
    '--no-default-browser-check', `--user-data-dir=${userDir}`, '--enable-precise-memory-info',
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

// ---------------------------------------------------------------------------
// Lifecycle probes (MORP-184 rerun). Run in a dedicated target, never the one
// used for fps timing, because they wrap rAF / WebGL draw calls.
// ---------------------------------------------------------------------------
const INSTR = `(() => {
  const S = window.__mnp = { rafCbs: 0, draws: 0, ctxs: [], created: 0, lost: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { S.rafCbs++; cb(t); });
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const m of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const o = C.prototype[m]; if (!o) continue;
      C.prototype[m] = function (...a) { S.draws++; return o.apply(this, a); };
    }
  }
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...r) {
    const c = gc.call(this, t, ...r);
    if (c && /webgl/.test(t) && !S.ctxs.some((w) => w.deref() === this)) {
      S.created++; S.ctxs.push(new WeakRef(this));
      this.addEventListener('webglcontextlost', () => S.lost++);
    }
    return c;
  };
  S.snap = () => {
    const live = S.ctxs.map((w) => w.deref()).filter((c) => c && c.isConnected);
    return { t: performance.now(), rafCbs: S.rafCbs, draws: S.draws, created: S.created, lost: S.lost,
      liveWebglCanvases: live.length,
      backingStoreMiB: +(live.reduce((a, c) => a + c.width * c.height * 4, 0) / 1048576).toFixed(2),
      visibility: document.visibilityState,
      heapKiB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024) : null };
  };
})()`;

const IXN_FN = (clicks) => `(() => new Promise((resolve) => {
  window.__ixnMap = new Map(); window.__ixnPO?.disconnect();
  try { window.__ixnPO = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__ixnMap.set(e.interactionId, Math.max(e.duration, window.__ixnMap.get(e.interactionId) ?? 0)); })
    .observe({ type: 'event', durationThreshold: 16, buffered: false }); } catch (e) { resolve({ unsupported: String(e).slice(0, 80) }); return; }
  const r = document.getElementById('theme-toggle')?.getBoundingClientRect();
  resolve(r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { missing: true });
}))()`;

function pctl(a, p) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); }

function gpuProcessMemMiB(procs) {
  // Working set of the Chrome GPU process via the OS; null when not readable.
  const g = procs.find((p) => p.type === 'GPU' || p.type === 'gpu');
  if (!g) return null;
  try {
    if (process.platform === 'win32') {
      const out = execFileSync('tasklist', ['/FI', `PID eq ${g.id}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
      const kb = out.split('","')[4]?.replace(/[^\d]/g, '');
      return kb ? +(Number(kb) / 1024).toFixed(1) : null;
    }
    return +(Number(execFileSync('ps', ['-o', 'rss=', '-p', String(g.id)], { encoding: 'utf8' }).trim()) / 1024).toFixed(1);
  } catch { return null; }
}
async function gpuMem(cdp) {
  const r = await cdp.send('SystemInfo.getProcessInfo').catch(() => null);
  return r ? gpuProcessMemMiB(r.processInfo) : null;
}

function summarizeTrace(events) {
  const tasks = events.filter((e) => e.ph === 'X' && e.name === 'RunTask' && e.dur);
  const ms = (e) => e.dur / 1000;
  const gpuTasks = events.filter((e) => e.ph === 'X' && /^GPUTask$/.test(e.name) && e.dur);
  return {
    totalEvents: events.length,
    runTasks: tasks.length, runTaskMs: +tasks.reduce((a, e) => a + ms(e), 0).toFixed(1),
    runTasksOver50ms: tasks.filter((e) => ms(e) > 50).length,
    maxRunTaskMs: +Math.max(0, ...tasks.map(ms)).toFixed(1),
    gpuTasks: gpuTasks.length, gpuTaskMs: +gpuTasks.reduce((a, e) => a + ms(e), 0).toFixed(1),
    functionCalls: events.filter((e) => e.name === 'FunctionCall').length,
  };
}

async function probePage(cdp, origin, u, page, slug, writeTrace) {
  const out = {};
  const t = await (async () => {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    return { targetId, sessionId };
  })();
  const S = t.sessionId;
  await cdp.send('Page.enable', {}, S); await cdp.send('Runtime.enable', {}, S);
  await cdp.send('HeapProfiler.enable', {}, S).catch(() => {});
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }, S);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTR }, S);
  await cdp.send('Page.navigate', { url: u }, S);
  await sleep(5000);
  const snap = () => evaluate(cdp, S, 'window.__mnp?.snap()');
  const rate = async (ms) => { const a = await snap(); await sleep(ms); const b = await snap(); const dt = (b.t - a.t) / 1000;
    return { windowS: +dt.toFixed(2), rafPerSec: +((b.rafCbs - a.rafCbs) / dt).toFixed(1), drawsPerSec: +((b.draws - a.draws) / dt).toFixed(1), visibility: b.visibility, liveWebglCanvases: b.liveWebglCanvases }; };
  const gc = async () => { await cdp.send('HeapProfiler.collectGarbage', {}, S).catch(() => {}); await sleep(300); };

  out.instrumentation = await snap();
  out.visibleRate = await rate(3000);

  // Hidden tab: activate a second target; fall back to lifecycle freeze if the headless
  // build keeps the page 'visible'.
  const other = await cdp.send('Target.createTarget', { url: 'about:blank' });
  await cdp.send('Target.activateTarget', { targetId: other.targetId }).catch(() => {});
  await sleep(600);
  out.hiddenRate = await rate(3000);
  out.hiddenRate.note = out.hiddenRate.visibility === 'hidden'
    ? 'page reported hidden via second-target activation'
    : 'LIMITATION: headless Chromium kept document.visibilityState=visible after activating another target; this row is NOT a hidden-tab measurement';
  await cdp.send('Target.activateTarget', { targetId: t.targetId }).catch(() => {});
  await cdp.send('Target.closeTarget', { targetId: other.targetId }).catch(() => {});
  await sleep(600);
  // Emulated hide: dispatch visibilitychange with a forced hidden state (what the page's own pause hooks observe).
  await evaluate(cdp, S, `(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(500);
  out.hiddenEmulated = await rate(3000);
  out.hiddenEmulated.note = 'EMULATED: visibilityState/hidden overridden + visibilitychange dispatched; browser compositor still produces frames, so rafPerSec reflects page-side pausing only';
  await evaluate(cdp, S, `(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(600);

  // Offscreen: scroll the hero out of view.
  await evaluate(cdp, S, `window.scrollTo(0, document.body.scrollHeight)`);
  await sleep(800);
  out.offscreenRate = await rate(3000);
  await evaluate(cdp, S, `window.scrollTo(0, 0)`); await sleep(600);

  // Resize x12 (three viewports), then settle.
  const pre = await snap(); await gc(); const preGpu = await gpuMem(cdp);
  const sizes = [[1100, 700], [1920, 1080], [1440, 900]];
  for (let i = 0; i < 12; i++) {
    const [w, h] = sizes[i % 3];
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false }, S);
    await sleep(150);
  }
  await sleep(800); await gc();
  const post = await snap(); const postGpu = await gpuMem(cdp);
  out.resize12x = { before: pre, after: post, gpuProcessMiBBefore: preGpu, gpuProcessMiBAfter: postGpu, rateAfter: await rate(2000) };

  // Theme 20x with context/loop/GPU accounting.
  await gc(); const t0 = await snap(); const g0 = await gpuMem(cdp);
  for (let i = 0; i < 20; i++) { await evaluate(cdp, S, `document.getElementById('theme-toggle')?.click()`); await sleep(150); }
  await sleep(800); await gc();
  const t1 = await snap(); const g1 = await gpuMem(cdp);
  out.theme20x = { before: t0, after: t1, gpuProcessMiBBefore: g0, gpuProcessMiBAfter: g1, rateAfter: await rate(2000) };

  // Interaction latency: real input events at the theme toggle, per CPU tier.
  out.interaction = {};
  await evaluate(cdp, S, `window.scrollTo(0,0)`);
  for (const rateX of [1, 4, 6]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: rateX }, S);
    await sleep(500);
    const pos = await evaluate(cdp, S, IXN_FN(), true);
    if (!pos || pos.missing || pos.unsupported) { out.interaction[`cpu${rateX}x`] = { limitation: pos?.unsupported ?? 'no #theme-toggle on this page' }; continue; }
    for (let i = 0; i < 20; i++) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', { type, x: pos.x, y: pos.y, button: 'left', clickCount: 1 }, S);
      }
      await sleep(350);
    }
    await sleep(500);
    const d = await evaluate(cdp, S, '[...window.__ixnMap.values()]');
    out.interaction[`cpu${rateX}x`] = { interactions: d.length, medianMs: pctl(d, 0.5), p98Ms: pctl(d, 0.98), maxMs: d.length ? +Math.max(...d).toFixed(1) : null,
      note: 'Event Timing interaction duration (input->next paint, 8 ms granularity)' };
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }, S);

  // DevTools trace: 3 s at DPR2 + 4x CPU throttle.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }, S);
  const events = [];
  cdp.on('Tracing.dataCollected', (p) => events.push(...p.value));
  const done = new Promise((res) => cdp.on('Tracing.tracingComplete', res));
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'gpu', 'v8.execute', 'loading'], recordMode: 'recordUntilFull' }, transferMode: 'ReportEvents' });
  await sleep(3000);
  await cdp.send('Tracing.end'); await done;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }, S);
  out.trace = { window: '3 s, DPR 2, CPU 4x', ...summarizeTrace(events) };
  if (writeTrace) {
    const f = `${slug}-trace.json.gz`;
    writeFileSync(join(OUT, f), gzipSync(JSON.stringify({ traceEvents: events })));
    out.trace.file = f;
  }
  // GPU memory: process working set + derived canvas backing store (the browser exposes no per-context GPU counter).
  out.gpuMemoryLimitation = 'Chromium exposes no per-page GPU memory counter over CDP; gpuProcessMiB is the whole GPU process working set read from the OS, backingStoreMiB is derived (width*height*4 per live WebGL canvas).';
  await cdp.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  return out;
}

// Only filesystem-valued flags are redacted; --pages values like '/' are URL paths and kept.
const FS_FLAGS = new Set(['dist', 'out', 'chrome']);
const portable = (k, v) => (FS_FLAGS.has(k) && typeof v === 'string' && (isAbsolute(v) || v.includes('..')) ? `<${k}>` : v);

async function run() {
  mkdirSync(OUT, { recursive: true });
  const srv = await serve(DIST);
  const port = srv.address().port;
  const origin = `http://127.0.0.1:${port}`;
  const dbgPort = 19311 + Math.floor(Math.random() * 500);
  const { proc, url } = await launchChrome(dbgPort, join(tmpdir(), `mnperf-${Date.now()}`));
  const cdp = new Cdp(url);
  await cdp.ready;
  // Bind the receipt to the build that is actually served: dist/build-info.json is
  // stamped at build time (tools/perf/stamp-build.mjs) and read back over HTTP here.
  const bi = await fetch(origin + '/build-info.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!bi || !/^[0-9a-f]{40}$/.test(bi.sha ?? '')) {
    console.error('FATAL: served build has no build-info.json with a full 40-char sha; run tools/perf/stamp-build.mjs after the build');
    process.exit(1);
  }
  const harnessSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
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
    // 6x tier.
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }, warm.sessionId);
    await sleep(800);
    const cpu6 = await evaluate(cdp, warm.sessionId, CPU_FN);
    const stress6 = await fpsSample(cdp, warm.sessionId, STRESS_MS);
    const gpuStress6 = await evaluate(cdp, warm.sessionId, GPU_FN);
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

    const slugP = page.replaceAll('/', '_') || 'root';
    const probes = await probePage(cdp, origin, u, page, slugP, TRACE_PAGES.includes(page));
    pages[page] = {
      probes,
      stress_dpr2_cpu6x: { ...stress6, gpu: gpuStress6, busyMs: cpu6.busyMs },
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
    evidence: 'MEASURED (lab)', buildSha: bi.sha, buildRef: bi.ref ?? null, harnessSha, chrome: chromeVer,
    gpu: await (async () => {
      // Report class only (accelerated or not + backend); no hardware model strings in committed receipts.
      try {
        const p = await newPage(cdp, url, 'about:blank');
        const r = await evaluate(cdp, p.sessionId,
          `(()=>{try{const c=document.createElement('canvas');const gl=c.getContext('webgl2');const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}catch(err){return 'unavailable:'+String(err).slice(0,80)}})()`);
        await cdp.send('Target.closeTarget', { targetId: p.targetId }).catch(() => {});
        const str = typeof r === 'string' ? r : JSON.stringify(r);
        return { accelerated: !/swiftshader|llvmpipe|software/i.test(str), backend: (str.match(/Direct3D11|D3D11|Metal|OpenGL|Vulkan/i) ?? ['unknown'])[0] };
      } catch { return 'probe-failed'; }
    })(),
    // Portable: no absolute or parent-relative paths, no browser path.
    command: 'node tools/perf/measure.mjs ' + Object.entries(args).filter(([k]) => k !== 'chrome')
      .map(([k, v]) => (v === true ? `--${k}` : `--${k} ${portable(k, v)}`)).join(' '),
    node: process.version, platform: process.platform,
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
