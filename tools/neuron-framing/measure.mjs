import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const REPO = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const CASES = [
  { slug: 'mobile-320', width: 320, height: 740 },
  { slug: 'mobile-360', width: 360, height: 780 },
  { slug: 'mobile-390', width: 390, height: 844 },
  { slug: 'tablet-768', width: 768, height: 1024 },
  { slug: 'split-1024', width: 1024, height: 900 },
  { slug: 'desktop-1440', width: 1440, height: 900 },
];

const MOTIONS = [
  { slug: 'normal', emulated: 'no-preference' },
  { slug: 'reduced', emulated: 'reduce' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[a.slice(2)] = argv[++i];
    else out[a.slice(2)] = true;
  }
  return out;
}

function relPosix(p) {
  return path.relative(process.cwd(), path.resolve(p)).split(path.sep).join('/') || '.';
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

function chromeCandidates() {
  const list = [];
  if (process.env.CHROME_PATH) list.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env.LOCALAPPDATA;
    list.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    );
    if (local) list.push(path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else {
    list.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  }
  return list;
}

function serve(dist) {
  const root = path.resolve(dist);
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      let fp = path.resolve(root, rel || 'index.html');
      if (!fp.startsWith(root + path.sep) && fp !== root) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
      if (!fs.existsSync(fp) && fs.existsSync(path.join(fp, 'index.html'))) fp = path.join(fp, 'index.html');
      if (!fs.existsSync(fp)) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(fp).pipe(res);
    } catch (e) {
      res.writeHead(500);
      res.end(String(e));
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (e) => reject(new Error(`WebSocket error: ${e.message || 'connect failed'}`)));
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
        return;
      }
      if (msg.method) {
        for (const fn of this.listeners.get(msg.method) || []) fn(msg.params || {}, msg.sessionId);
      }
    });
  }

  async send(method, params = {}, sessionId) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }

  off(method, fn) {
    this.listeners.get(method)?.delete(fn);
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

function launchChrome(userDir, explicit) {
  const bin = explicit || chromeCandidates().find((p) => p && fs.existsSync(p));
  if (!bin) {
    throw new Error('Chrome/Chromium not found. Pass --chrome <path> or set CHROME_PATH.');
  }
  const proc = spawn(
    bin,
    [
      '--remote-debugging-port=0',
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--hide-scrollbars',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      `--user-data-dir=${userDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
  );
  return new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      try {
        proc.kill('SIGKILL');
      } catch {}
      reject(new Error(`Chrome did not report DevTools endpoint within 30s. stderr tail: ${stderrBuf.slice(-400)}`));
    }, 30000);
    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: m[1] });
      }
    });
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (code ${code}). stderr tail: ${stderrBuf.slice(-400)}`));
    });
    proc.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function evaluate(cdp, sessionId, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(`Page evaluate failed: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
  }
  return res.result?.value;
}

async function captureClip(cdp, sessionId, clip, outFile) {
  const { data } = await cdp.send(
    'Page.captureScreenshot',
    { format: 'png', clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 }, captureBeyondViewport: true },
    sessionId,
  );
  const buf = Buffer.from(data, 'base64');
  fs.writeFileSync(outFile, buf);
  return buf;
}

async function stagePageClip(cdp, sessionId) {
  return evaluate(
    cdp,
    sessionId,
    `(() => {
      const st = document.querySelector('.neuron-island .island-stage');
      if (!st) throw new Error('stage not found');
      st.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = st.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height, viewportTop: r.top, viewportBottom: r.bottom };
    })()`,
  );
}

async function shotElement(cdp, sessionId, selector, outFile) {
  const clip = await evaluate(
    cdp,
    sessionId,
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('selector not found');
      const st = el.querySelector('.island-stage') || (el.classList.contains('island-stage') ? el : document.querySelector('.neuron-island .island-stage'));
      if (st) st.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
    })()`,
  );
  return captureClip(cdp, sessionId, clip, outFile);
}

const args = parseArgs(process.argv.slice(2));
const label = String(args.label || 'run');
const distArg = String(args.dist || 'dist');
const distDir = path.resolve(process.cwd(), distArg);
if (!fs.existsSync(path.join(distDir, 'technology', 'index.html'))) {
  console.error(`dist not built (missing technology/index.html under ${relPosix(distDir)}). Run npm run build first.`);
  process.exit(2);
}

const outDir = path.resolve(
  args.out || path.join(REPO, '.perf-receipts', 'neuron-framing', `browser-${label}`),
);
fs.mkdirSync(outDir, { recursive: true });

const logLines = [];
const log = (line) => {
  logLines.push(line);
  console.log(line);
  fs.writeFileSync(path.join(outDir, `${label}-run.log`), logLines.join('\n') + '\n');
};

const { server, port } = await serve(distDir);
const baseUrl = `http://127.0.0.1:${port}`;
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'neuron-framing-cdp-'));

let chromeProc = null;
let cdp = null;
const results = [];
const cleanup = async () => {
  if (cdp) cdp.close();
  if (chromeProc && chromeProc.exitCode === null) {
    try {
      chromeProc.kill('SIGKILL');
    } catch {}
  }
  await new Promise((r) => server.close(() => r()));
  await sleep(300);
  try {
    fs.rmSync(userDir, { recursive: true, force: true });
  } catch {}
};
process.on('SIGINT', async () => {
  await cleanup();
  process.exit(130);
});

try {
  const launched = await launchChrome(userDir, args.chrome ? String(args.chrome) : undefined);
  chromeProc = launched.proc;
  cdp = new Cdp(launched.wsUrl);
  const version = await cdp.send('Browser.getVersion');
  const chromeProduct = version.product || 'unknown';
  log(`Serving ${relPosix(distDir)} at ${baseUrl} [label=${label}] chrome=${chromeProduct}`);

  for (const c of CASES) {
    for (const m of MOTIONS) {
      const target = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
      const pageErrors = [];
      let inflight = 0;
      const onExc = (p, sid) => {
        if (sid === sessionId) pageErrors.push(String(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception'));
      };
      const onReq = (_p, sid) => {
        if (sid === sessionId) inflight += 1;
      };
      const onDone = (_p, sid) => {
        if (sid === sessionId) inflight = Math.max(0, inflight - 1);
      };
      cdp.on('Runtime.exceptionThrown', onExc);
      cdp.on('Network.requestWillBeSent', onReq);
      cdp.on('Network.loadingFinished', onDone);
      cdp.on('Network.loadingFailed', onDone);

      try {
        await cdp.send('Page.enable', {}, sessionId);
        await cdp.send('Runtime.enable', {}, sessionId);
        await cdp.send('Network.enable', {}, sessionId);
        await cdp.send(
          'Emulation.setDeviceMetricsOverride',
          { width: c.width, height: c.height, deviceScaleFactor: 1, mobile: false },
          sessionId,
        );
        await cdp.send(
          'Emulation.setEmulatedMedia',
          { features: [{ name: 'prefers-reduced-motion', value: m.emulated }] },
          sessionId,
        );
        await cdp.send('Page.navigate', { url: `${baseUrl}/technology/` }, sessionId);

        const navDeadline = Date.now() + 45000;
        let ready = false;
        while (Date.now() < navDeadline) {
          try {
            ready = await evaluate(
              cdp,
              sessionId,
              `document.readyState === 'complete' && ${inflight} === 0`,
            );
            if (ready) {
              await sleep(400);
              const stillQuiet = await evaluate(cdp, sessionId, `document.readyState === 'complete'`);
              if (stillQuiet) break;
            }
          } catch {}
          await sleep(250);
        }
        await evaluate(cdp, sessionId, `document.querySelector('.neuron-island .island-stage')?.scrollIntoView({ block: 'center', behavior: 'instant' }); true`);
        const islandDeadline = Date.now() + 45000;
        let canvasOk = false;
        while (Date.now() < islandDeadline) {
          try {
            canvasOk = await evaluate(
              cdp,
              sessionId,
              `(() => { const c = document.querySelector('.neuron-island canvas'); if (!c) return false; const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()`,
            );
          } catch {}
          if (canvasOk) break;
          await sleep(250);
        }
        if (!canvasOk) throw new Error('Timed out waiting for visible .neuron-island canvas');
        await evaluate(cdp, sessionId, `(document.fonts ? document.fonts.ready.then(() => true) : Promise.resolve(true))`);
        await sleep(1500);

        const webglInfo = await evaluate(
          cdp,
          sessionId,
          `(() => {
            const cv = document.createElement('canvas');
            const gl = cv.getContext('webgl2');
            if (!gl) return { webgl2: false, rendererClass: 'none' };
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
            const cls = /swiftshader/i.test(r) ? 'software (SwiftShader)' : /llvmpipe|softpipe/i.test(r) ? 'software (llvmpipe)' : 'hardware/other';
            return { webgl2: true, rendererClass: cls };
          })()`,
        );

        const pressState = () =>
          evaluate(
            cdp,
            sessionId,
            `(() => {
              const root = document.querySelector('.neuron-island');
              const btns = [...root.querySelectorAll('.island-controls button')];
              const pause = btns[0];
              const inject = btns.find((b) => b.textContent.includes('Inject input'));
              return { pressed: pause.getAttribute('aria-pressed'), injectDisabled: !!inject?.disabled };
            })()`,
          );
        const clickPause = () =>
          evaluate(cdp, sessionId, `document.querySelector('.neuron-island .island-controls button').click(); true`);

        const init = await pressState();
        const initialRunning = init.pressed;
        const initialInjectDisabled = init.injectDisabled;

        const scenePath = path.join(outDir, `${label}-${c.slug}-${m.slug}-scene.png`);
        await shotElement(cdp, sessionId, '.neuron-island', scenePath);

        if (initialRunning === 'true') {
          await clickPause();
          await sleep(350);
        }

        const layout = await evaluate(
          cdp,
          sessionId,
          `(() => {
            const st = document.querySelector('.neuron-island .island-stage').getBoundingClientRect();
            const ctrl = document.querySelector('.neuron-island .island-controls').getBoundingClientRect();
            const meter = document.querySelector('.neuron-island .island-meter').getBoundingClientRect();
            return {
              stage: { w: st.width, h: st.height },
              ctrlLeftRel: ctrl.left - st.left, ctrlRightRel: ctrl.right - st.left,
              ctrlTopRel: ctrl.top - st.top, ctrlBottomRel: ctrl.bottom - st.top,
              meterLeftRel: meter.left - st.left, meterRightRel: meter.right - st.left,
              meterTopRel: meter.top - st.top, meterBottomRel: meter.bottom - st.top,
            };
          })()`,
        );

        await evaluate(
          cdp,
          sessionId,
          `(() => {
            let s = document.querySelector('style[data-capture-style="ink"]');
            if (!s) { s = document.createElement('style'); s.setAttribute('data-capture-style', 'ink'); document.head.appendChild(s); }
            s.textContent = '.neuron-island .island-controls, .neuron-island .island-meter { visibility: hidden !important; }';
            return true;
          })()`,
        );
        await sleep(150);
        const stageClip = await stagePageClip(cdp, sessionId);
        const stageBufA = await captureClip(cdp, sessionId, stageClip, path.join(outDir, `${label}-${c.slug}-${m.slug}-ink.png`));

        await evaluate(
          cdp,
          sessionId,
          `(() => {
            const s = document.querySelector('style[data-capture-style="ink"]');
            s.textContent += ' .neuron-island canvas { visibility: hidden !important; }';
            return true;
          })()`,
        );
        await sleep(150);
        const stageBufB = await captureClip(cdp, sessionId, stageClip, path.join(outDir, `${label}-${c.slug}-${m.slug}-bg.png`));
        await evaluate(cdp, sessionId, `document.querySelector('style[data-capture-style="ink"]')?.remove(); true`);

        if (initialRunning === 'true') {
          await clickPause();
          await sleep(200);
        }

        const ink = await evaluate(
          cdp,
          sessionId,
          `(async ([aB64, bB64]) => {
            async function loadPixels(b64) {
              const img = new Image();
              img.src = 'data:image/png;base64,' + b64;
              await img.decode();
              const cv = document.createElement('canvas');
              cv.width = img.naturalWidth; cv.height = img.naturalHeight;
              const ctx = cv.getContext('2d');
              ctx.drawImage(img, 0, 0);
              return { data: ctx.getImageData(0, 0, cv.width, cv.height).data, width: cv.width, height: cv.height };
            }
            const A = await loadPixels(aB64);
            const B = await loadPixels(bB64);
            const width = A.width, height = A.height;
            let minX = width, minY = height, maxX = -1, maxY = -1, count = 0;
            let leftEdge = 0, rightEdge = 0, topEdge = 0, bottomEdge = 0;
            for (let y = 0; y < height; y++) {
              for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                const r = B.data[i], g = B.data[i + 1], b = B.data[i + 2];
                const d = Math.max(Math.abs(A.data[i] - r), Math.abs(A.data[i + 1] - g), Math.abs(A.data[i + 2] - b));
                if (d > 24) {
                  count++;
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                  if (x < 3) leftEdge++;
                  if (x >= width - 3) rightEdge++;
                  if (y < 3) topEdge++;
                  if (y >= height - 3) bottomEdge++;
                }
              }
            }
            return { width, height, count, minX, maxX, minY, maxY, leftEdge, rightEdge, topEdge, bottomEdge };
          })(${JSON.stringify([stageBufA.toString('base64'), stageBufB.toString('base64')])})`,
        );

        let functional = {};
        if (initialRunning !== 'true') {
          await clickPause();
          await sleep(300);
          const s1 = await pressState();
          await clickPause();
          await sleep(200);
          const s2 = await pressState();
          functional = {
            reducedInitialPaused: true,
            afterPlayPressed: s1.pressed,
            afterPlayInjectDisabled: s1.injectDisabled,
            afterPausePressed: s2.pressed,
            afterPauseInjectDisabled: s2.injectDisabled,
          };
        } else {
          await clickPause();
          await sleep(200);
          const s1 = await pressState();
          await clickPause();
          await sleep(200);
          const s2 = await pressState();
          functional = {
            normalInitialRunning: true,
            pausedPressed: s1.pressed,
            pausedInjectDisabled: s1.injectDisabled,
            resumedPressed: s2.pressed,
          };
        }

        const leftMarginPx = ink.minX;
        const rightMarginPx = ink.width - 1 - ink.maxX;
        const topMarginPx = ink.minY;
        const bottomMarginPx = ink.height - 1 - ink.maxY;
        const topClearOfMeterPx = +(ink.minY - layout.meterBottomRel).toFixed(1);
        const bottomClearOfControlsPx = +(layout.ctrlTopRel - ink.maxY).toFixed(1);
        const clipped =
          ink.count === 0 ||
          leftMarginPx < 2 ||
          rightMarginPx < 2 ||
          topClearOfMeterPx < 4 ||
          bottomClearOfControlsPx < 4 ||
          ink.leftEdge > 0 ||
          ink.rightEdge > 0;
        const safeClearOk =
          ink.count > 0 &&
          leftMarginPx >= 8 &&
          rightMarginPx >= 8 &&
          topClearOfMeterPx >= 8 &&
          bottomClearOfControlsPx >= 8;
        const funcOk =
          initialRunning === 'true'
            ? functional.pausedPressed === 'false' &&
              functional.pausedInjectDisabled === true &&
              functional.resumedPressed === 'true'
            : functional.afterPlayPressed === 'true' &&
              functional.afterPlayInjectDisabled === false &&
              functional.afterPausePressed === 'false';

        const rec = {
          label,
          slug: c.slug,
          motion: m.slug,
          viewport: { w: c.width, h: c.height },
          deviceScaleFactor: 1,
          reducedMotionEmulated: m.emulated,
          initialRunning,
          initialInjectDisabled,
          webgl2: webglInfo.webgl2,
          rendererClass: webglInfo.rendererClass,
          ink,
          layout,
          functional,
          funcOk,
          clipped,
          safeClearOk,
          pageErrors: [...new Set(pageErrors)],
          leftMarginPx,
          rightMarginPx,
          topMarginPx,
          bottomMarginPx,
          bottomClearOfControlsPx,
          topClearOfMeterPx,
          images: {
            scene: `${label}-${c.slug}-${m.slug}-scene.png`,
            ink: `${label}-${c.slug}-${m.slug}-ink.png`,
            bg: `${label}-${c.slug}-${m.slug}-bg.png`,
          },
        };
        results.push(rec);
        log(
          `${label} ${c.slug}/${m.slug}: ink x=[${ink.minX},${ink.maxX}]/${ink.width} y=[${ink.minY},${ink.maxY}]/${ink.height} | L=${leftMarginPx} R=${rightMarginPx} | meterClear=${topClearOfMeterPx} ctrlClear=${bottomClearOfControlsPx} | clipped=${clipped} safeClearOk=${safeClearOk} | edges L/R/T/B=${ink.leftEdge}/${ink.rightEdge}/${ink.topEdge}/${ink.bottomEdge} | funcOk=${funcOk} | errs=${rec.pageErrors.length}`,
        );
      } finally {
        cdp.off('Runtime.exceptionThrown', onExc);
        cdp.off('Network.requestWillBeSent', onReq);
        cdp.off('Network.loadingFinished', onDone);
        cdp.off('Network.loadingFailed', onDone);
        try {
          await cdp.send('Target.closeTarget', { targetId: target.targetId });
        } catch {}
      }
    }
  }

  const headSha = git(['rev-parse', 'HEAD']);
  const relScript = path.relative(REPO, SCRIPT_PATH).split(path.sep).join('/');
  const harnessBlobSha = git(['rev-parse', `HEAD:${relScript}`]);
  let buildInfo = null;
  try {
    buildInfo = JSON.parse(fs.readFileSync(path.join(distDir, 'build-info.json'), 'utf8'));
  } catch {}

  const summary = {
    evidenceLabel: 'MEASURED (lab)',
    label,
    capturedAt: new Date().toISOString(),
    command: `node ${relScript} --label ${label} --dist ${relPosix(distDir)} --out ${relPosix(outDir)}`,
    nodeVersion: process.version,
    chromeProduct: (await cdp.send('Browser.getVersion')).product || 'unknown',
    harnessRepoHeadSha: headSha,
    harnessBlobSha,
    buildInfo,
    measurement: {
      stageInkThresholdRgbDelta: 24,
      marginsMeasured: 'CSS pixels at deviceScaleFactor 1 from background-subtracted stage pixels with overlays hidden; overlays from DOM getBoundingClientRect in paused state',
      clippedDefinition: 'ink count 0, or left/right margin < 2px, or meter/control clearance < 4px, or ink pixels in 3px outer left/right edge bands',
      safeClearOkDefinition: 'non-empty ink and left/right margins >= 8px and meter/control clearances >= 8px',
    },
    allUnclipped: results.every((r) => !r.clipped),
    allSafeClearOk: results.every((r) => r.safeClearOk),
    allFunctionalOk: results.every((r) => r.funcOk),
    allWebgl2: results.every((r) => r.webgl2),
    allNoPageErrors: results.every((r) => r.pageErrors.length === 0),
    results,
  };

  const outJson = path.join(outDir, `${label}-results.json`);
  fs.writeFileSync(outJson, JSON.stringify(summary, null, 2));
  log(`Summary: unclipped=${summary.allUnclipped} safeClearOk=${summary.allSafeClearOk} functional=${summary.allFunctionalOk} webgl2=${summary.allWebgl2} noPageErrors=${summary.allNoPageErrors}`);

  await cleanup();
  cdp = null;
  chromeProc = null;
  if (args['expect-clean'] && !(summary.allUnclipped && summary.allSafeClearOk && summary.allFunctionalOk && summary.allWebgl2 && summary.allNoPageErrors)) {
    process.exit(1);
  }
  process.exit(0);
} catch (e) {
  log(`FATAL: ${e?.stack || e}`);
  await cleanup();
  process.exit(1);
}
