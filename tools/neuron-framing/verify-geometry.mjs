import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_URL = import.meta.url;
const SCRIPT_PATH = fileURLToPath(SCRIPT_URL);
const REPO = path.resolve(path.dirname(SCRIPT_PATH), '..', '..');
const require = createRequire(path.join(REPO, 'package.json'));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--') && i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      out[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) {
      out[a.slice(2)] = true;
    }
  }
  return out;
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const args = parseArgs(process.argv.slice(2));
const { createServer } = require('vite');
const THREE = await import(pathToFileURL(require.resolve('three')).href);

const server = await createServer({
  root: REPO,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
});

let result;
try {
  const framingMod = await server.ssrLoadModule('/src/components/scenes/neuronFraming.ts');
  const simMod = await server.ssrLoadModule('/src/components/scenes/neuronSim.ts');
  const { neuronFraming, DENDRITE_DIRS, AXON_CURVE } = framingMod;

  const group = new THREE.Group();
  group.position.set(-0.9, 0.1, 0);
  const add = (geo, pos, rot, scale = 1) => {
    const m = new THREE.Mesh(geo);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.setScalar(scale);
    group.add(m);
    return m;
  };
  const soma = add(new THREE.SphereGeometry(0.55, 64, 64));
  add(new THREE.TorusGeometry(0.78, 0.022, 20, 128), undefined, [Math.PI / 2.4, 0, 0]);
  const dendCurves = DENDRITE_DIRS.map((dir) => {
    const inner = dir.clone().multiplyScalar(0.5);
    const outer = dir.clone().multiplyScalar(1.85);
    const mid = inner.clone().lerp(outer, 0.5).add(new THREE.Vector3(0, 0.12, 0));
    return new THREE.CatmullRomCurve3([inner, mid, outer]);
  });
  for (const c of dendCurves) add(new THREE.TubeGeometry(c, 80, 0.05, 16, false));
  const pulseMeshes = dendCurves.map(() => add(new THREE.SphereGeometry(0.09, 24, 24)));
  add(new THREE.TubeGeometry(AXON_CURVE, 128, 0.085, 20, false));
  for (const t of [0.92, 1]) {
    const p = AXON_CURVE.getPoint(t).add(new THREE.Vector3(0, t === 1 ? -0.16 : 0.1, t === 1 ? 0.1 : -0.12));
    add(new THREE.SphereGeometry(0.09, 24, 24), p.toArray());
  }
  const spike = add(new THREE.SphereGeometry(0.15, 24, 24));

  const sim = simMod.createSim();
  const states = [];
  for (let step = 0; step < 900; step += 1) {
    simMod.stepSim(sim, 1 / 60);
    if (step % 3 === 0) {
      states.push({
        charge: THREE.MathUtils.clamp(sim.v / sim.threshold, 0, 1.15),
        pulses: Array.from({ length: 5 }, (_, i) => 1 - sim.pulsePhase[i] / simMod.PULSE_PERIOD),
        spikeT: sim.spikeT,
      });
    }
  }
  states.push({ charge: 1.15, pulses: [0, 0.2, 0.4, 0.6, 0.8], spikeT: simMod.SPIKE_TRAVEL * 0.5 });
  states.push({ charge: 0, pulses: [1, 0.5, 0.1, 0.9, 0.3], spikeT: null });

  const v = new THREE.Vector3();
  const densePts = [];
  function collectPoints() {
    group.updateMatrixWorld(true);
    densePts.length = 0;
    group.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        densePts.push(v.x, v.y, v.z);
      }
    });
    return Float32Array.from(densePts);
  }

  function projectBounds(f, w, h, pts) {
    const cam = new THREE.PerspectiveCamera(f.fov, w / h, 0.1, 1000);
    cam.position.set(f.position[0], f.position[1], f.position[2]);
    cam.lookAt(f.target[0], f.target[1], f.target[2]);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
      v.set(pts[i], pts[i + 1], pts[i + 2]).project(cam);
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    return { minX, maxX, minY, maxY };
  }

  const baselineF = { position: [0.7, 1.5, 5.4], target: [0, 0, 0], fov: 42 };
  const sizeList = [
    [200, 400, 'extra-narrow 200x400'],
    [232, 400, 'narrow stage 232x400'],
    [272, 400, 'mobile-320 stage 272x400'],
    [302, 400, 'narrow-mid stage 302x400'],
    [312, 400, 'mobile-360 stage 312x400'],
    [342, 400, 'mobile-390 stage 342x400'],
    [382, 400, 'stage 382x400'],
    [432, 400, 'stage 432x400 (1-row controls boundary)'],
    [505.5, 440, 'split-1024 stage 505.5x440'],
    [512, 400, 'stage 512x400'],
    [600.5, 440, 'desktop-1440 stage 600.5x440'],
    [720, 440, 'tablet-768 stage 720x440'],
    [852, 440, 'stage 852x440'],
    [1200, 440, 'ultrawide stage 1200x440'],
  ];

  const meterBottom = 31;
  const rows = [];
  for (const [w, h, label] of sizeList) {
    const f = neuronFraming(w, h);
    const padX = Math.max(14, Math.round(w * 0.05));
    const topInset = 44;
    const bottomInset = w < 430 ? 86 : 64;
    const ctrlInset = w < 430 ? 72.4 : 48.4;
    const after = { minLeft: Infinity, minRight: Infinity, minY: Infinity, maxY: Infinity, minMeterGap: Infinity, minCtrlGap: Infinity };
    const before = { minLeft: Infinity, minRight: Infinity };
    let maxInkW = 0;
    for (const st of states) {
      soma.scale.setScalar(1 + st.charge * 0.07);
      pulseMeshes.forEach((m, i) => {
        const s = THREE.MathUtils.clamp(st.pulses[i], 0, 1);
        m.position.copy(dendCurves[i].getPoint(s));
        m.scale.setScalar(THREE.MathUtils.clamp(1 - s * 2.4, 0.25, 1));
      });
      const travelling = st.spikeT !== null;
      spike.visible = travelling;
      if (travelling) {
        spike.position.copy(AXON_CURVE.getPoint(THREE.MathUtils.clamp(st.spikeT / simMod.SPIKE_TRAVEL, 0, 1)));
        spike.scale.setScalar(0.8 + Math.sin((st.spikeT / simMod.SPIKE_TRAVEL) * Math.PI) * 0.7);
      }
      const pts = collectPoints();
      const b = projectBounds(f, w, h, pts);
      const bb = projectBounds(baselineF, w, h, pts);
      after.minLeft = Math.min(after.minLeft, b.minX);
      after.minRight = Math.min(after.minRight, w - b.maxX);
      after.minY = Math.min(after.minY, b.minY);
      after.maxY = Math.max(after.maxY, b.maxY);
      after.minMeterGap = Math.min(after.minMeterGap, b.minY - meterBottom);
      after.minCtrlGap = Math.min(after.minCtrlGap, (h - ctrlInset) - b.maxY);
      maxInkW = Math.max(maxInkW, b.maxX - b.minX);
      before.minLeft = Math.min(before.minLeft, bb.minX);
      before.minRight = Math.min(before.minRight, w - bb.maxX);
    }
    const pass =
      after.minLeft >= padX - 0.5 &&
      after.minRight >= padX - 0.5 &&
      after.minY >= topInset - 0.5 &&
      after.maxY <= h - bottomInset + 0.5;
    rows.push({
      label,
      w,
      h,
      framing: f,
      statesTested: states.length,
      baselineModel: 'PerspectiveCamera fov 42 at [0.7, 1.5, 5.4] lookAt (0,0,0)',
      beforeWorstLeftPx: +before.minLeft.toFixed(1),
      beforeWorstRightPx: +before.minRight.toFixed(1),
      beforeClipsHorizontally: before.minLeft < 0 || before.minRight < 0,
      afterMinLeftPx: +after.minLeft.toFixed(1),
      afterMinRightPx: +after.minRight.toFixed(1),
      afterMinYPx: +after.minY.toFixed(1),
      afterMaxYPx: +after.maxY.toFixed(1),
      afterMinMeterGapPx: +after.minMeterGap.toFixed(1),
      afterMinCtrlGapPx: +after.minCtrlGap.toFixed(1),
      padX,
      topInset,
      bottomInset,
      maxInkWidthPx: +maxInkW.toFixed(1),
      inkFillFraction: +(maxInkW / w).toFixed(3),
      pass,
    });
  }

  const headSha = git(['rev-parse', 'HEAD']);
  const relScript = path.relative(REPO, SCRIPT_PATH).split(path.sep).join('/');
  const harnessBlobSha = git(['rev-parse', `HEAD:${relScript}`]);
  const allPass = rows.every((r) => r.pass);
  result = {
    evidenceLabel: 'MEASURED (lab)',
    method: 'Deterministic projection of dense independent scene geometry across simulated neuron states (three + Vite SSR)',
    command: `node ${relScript}`,
    nodeVersion: process.version,
    headSha,
    harnessBlobSha,
    generatedAt: new Date().toISOString(),
    statesTested: states.length,
    allPass,
    rows,
  };

  for (const r of rows) {
    console.log(
      `${r.pass ? 'PASS' : 'FAIL'} ${r.w}x${r.h} | baseline L/R ${r.beforeWorstLeftPx}/${r.beforeWorstRightPx} | after L/R ${r.afterMinLeftPx}/${r.afterMinRightPx} | minY ${r.afterMinYPx} maxY ${r.afterMaxYPx} | meterGap ${r.afterMinMeterGapPx} ctrlGap ${r.afterMinCtrlGapPx}`,
    );
  }
  console.log(`ALL PASS: ${allPass}`);
} finally {
  await server.close();
}

const defaultOut = path.join(REPO, '.perf-receipts', 'neuron-framing', `geometry-${(result.headSha || 'unknown').slice(0, 12)}.json`);
const outPath = path.resolve(args.out || defaultOut);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
console.log(`Wrote geometry receipt: ${path.relative(process.cwd(), outPath).split(path.sep).join('/')}`);
process.exit(result.allPass ? 0 : 1);
