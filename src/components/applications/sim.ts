/*
 * Seeded synthetic sensor scenarios for the Applications figures (MORP-182).
 * Every generator is a textbook physical model with made-up parameters. Nothing here is
 * MorphoNerva hardware behaviour or a measurement. Seed: 20261204 unless noted.
 */

export const SEED = 20261204;

export function rng(seed = SEED) {
  let s = seed >>> 0;
  const u = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) + 0.5) / 4294967296;
  const g = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  return { u, g };
}

/** Index of the first element > t in a sorted array (count of elements <= t). */
export function countUpTo(arr: ArrayLike<number>, t: number) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (arr[m] <= t) lo = m + 1;
    else hi = m;
  }
  return lo;
}

/** Min/max decimation of a uniformly sampled trace into `bins` columns, as an SVG path. */
export function envelopePath(y: Float32Array, bins: number, X: (i: number) => number, Y: (v: number) => number) {
  const per = y.length / bins;
  let d = '';
  for (let b = 0; b < bins; b++) {
    const a = Math.floor(b * per);
    const e = Math.min(y.length, Math.floor((b + 1) * per));
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = a; i < e; i++) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; }
    const x = X(b + 0.5).toFixed(1);
    d += `M${x},${Y(hi).toFixed(1)}V${Y(lo).toFixed(1)}`;
  }
  return d;
}

/** Send-on-delta (level-crossing) encoder: an event each time the signal moves one step from the last event level. */
export function deltaEncode(y: ArrayLike<number>, dt: number, delta: number) {
  const t: number[] = [];
  const p: number[] = [];
  let ref = y[0];
  for (let i = 1; i < y.length; i++) {
    while (y[i] - ref >= delta) { ref += delta; t.push(i * dt); p.push(1); }
    while (ref - y[i] >= delta) { ref -= delta; t.push(i * dt); p.push(-1); }
  }
  return { t: Float64Array.from(t), p: Int8Array.from(p) };
}

/* ------------------------------------------------------------------ */
/* Industrial sensing: bearing vibration (accelerometer)               */
/* ------------------------------------------------------------------ */
export type MachineScene = 'healthy' | 'early' | 'fault';
export const MACHINE = {
  T_END: 400, // ms
  DT: 0.05, // ms (20 kHz accelerometer)
  SHAFT_HZ: 29.5, // 1770 rpm
  BPFO_HZ: 105.6, // outer-race defect frequency, about 3.58 x shaft for a common deep-groove bearing
  RES_HZ: 2200, // structural resonance excited by each impact
  TAU_MS: 1.2,
  DELTA_G: 0.12,
};

export function simMachine(scene: MachineScene) {
  const { T_END, DT, SHAFT_HZ, BPFO_HZ, RES_HZ, TAU_MS, DELTA_G } = MACHINE;
  const r = rng(SEED + (scene === 'healthy' ? 0 : scene === 'early' ? 1 : 2));
  const n = Math.round(T_END / DT);
  const y = new Float32Array(n);
  const amp = scene === 'healthy' ? 0 : scene === 'early' ? 0.32 : 0.95;
  const impacts: number[] = [];
  if (amp > 0) {
    const period = 1000 / BPFO_HZ;
    for (let tk = 3.1; tk < T_END; tk += period * (1 + 0.012 * r.g())) impacts.push(tk);
  }
  const impAmp = impacts.map(() => amp * (0.7 + 0.3 * r.u()) * (r.u() < 0.5 ? 1 : -1));
  let k0 = 0;
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    const ts = t / 1000;
    let v = 0.2 * Math.sin(2 * Math.PI * SHAFT_HZ * ts) + 0.07 * Math.sin(2 * Math.PI * 2 * SHAFT_HZ * ts + 0.6) + 0.02 * r.g();
    while (k0 < impacts.length && impacts[k0] + 8 * TAU_MS < t) k0++;
    for (let k = k0; k < impacts.length && impacts[k] <= t; k++) {
      const u = t - impacts[k];
      v += impAmp[k] * Math.exp(-u / TAU_MS) * Math.sin((2 * Math.PI * RES_HZ * u) / 1000);
    }
    y[i] = v;
  }
  const ev = deltaEncode(y, DT, DELTA_G);
  const bins = new Float32Array(T_END); // events per 1 ms bin
  for (let i = 0; i < ev.t.length; i++) bins[Math.min(T_END - 1, Math.floor(ev.t[i]))]++;
  return { y, ev, bins, impacts };
}

/* ------------------------------------------------------------------ */
/* Edge audio: 16-channel cochlear-style filterbank with delta events */
/* ------------------------------------------------------------------ */
export type AudioScene = 'quiet' | 'knock' | 'keyword';
export const AUDIO = {
  T_END: 1000, // ms
  FRAME_MS: 2,
  CH: 16,
  F_LO: 100,
  F_HI: 6400,
  DELTA_DB: 4,
  FS: 8000, // waveform drawing rate (Hz)
};
export const audioCentre = (c: number) => AUDIO.F_LO * Math.pow(AUDIO.F_HI / AUDIO.F_LO, c / (AUDIO.CH - 1));

export function simAudio(scene: AudioScene) {
  const { T_END, FRAME_MS, CH, DELTA_DB, FS } = AUDIO;
  const r = rng(SEED + 10 + (scene === 'quiet' ? 0 : scene === 'knock' ? 1 : 2));
  const nF = T_END / FRAME_MS;
  // Channel levels in dB SPL per frame.
  const E: Float32Array[] = Array.from({ length: CH }, () => new Float32Array(nF));
  const knockT = 180;
  const syl = [
    { a: 420, b: 560, f1: 650, f2: 1750, f0: 135 },
    { a: 605, b: 780, f1: 420, f2: 2300, f0: 118 },
  ];
  const hasKnock = scene !== 'quiet';
  const hasWord = scene === 'keyword';
  const chOf = (f: number) => (Math.log(f / AUDIO.F_LO) / Math.log(AUDIO.F_HI / AUDIO.F_LO)) * (CH - 1);
  const env = (t: number, a: number, b: number) => (t < a || t > b + 40 ? 0 : Math.min(1, (t - a) / 15) * (t > b ? Math.exp(-(t - b) / 12) : 1));
  for (let c = 0; c < CH; c++) {
    let drift = 0;
    for (let f = 0; f < nF; f++) {
      const t = f * FRAME_MS;
      drift = 0.85 * drift + 0.55 * r.g();
      let p = Math.pow(10, (30 - 0.35 * c + drift) / 10); // noise floor (quiet room), power
      if (hasKnock && t >= knockT) p += Math.pow(10, (62 - 0.9 * Math.abs(c - 5)) / 10) * Math.exp(-(t - knockT) / 14);
      if (hasWord) {
        for (const s of syl) {
          const e = env(t, s.a, s.b);
          if (e <= 0) continue;
          const g1 = Math.exp(-((c - chOf(s.f1)) ** 2) / (2 * 0.8 ** 2));
          const g2 = Math.exp(-((c - chOf(s.f2)) ** 2) / (2 * 0.9 ** 2));
          const g0 = Math.exp(-((c - chOf(s.f0 * 2)) ** 2) / (2 * 1.1 ** 2));
          p += e * (Math.pow(10, 66 / 10) * g1 + Math.pow(10, 58 / 10) * g2 + Math.pow(10, 56 / 10) * g0);
        }
        const fr = env(t, 560, 590); // fricative between syllables, high channels
        if (fr > 0 && c >= 12) p += fr * Math.pow(10, 50 / 10);
      }
      E[c][f] = 10 * Math.log10(p);
    }
  }
  // Delta events per channel (dB steps).
  const evT: number[] = [];
  const evC: number[] = [];
  const evP: number[] = [];
  for (let c = 0; c < CH; c++) {
    let ref = E[c][0];
    for (let f = 1; f < nF; f++) {
      while (E[c][f] - ref >= DELTA_DB) { ref += DELTA_DB; evT.push(f * FRAME_MS); evC.push(c); evP.push(1); }
      while (ref - E[c][f] >= DELTA_DB) { ref -= DELTA_DB; evT.push(f * FRAME_MS); evC.push(c); evP.push(-1); }
    }
  }
  const order = evT.map((_, i) => i).sort((a, b) => evT[a] - evT[b]);
  const ev = {
    t: Float64Array.from(order.map((i) => evT[i])),
    c: Uint8Array.from(order.map((i) => evC[i])),
    p: Int8Array.from(order.map((i) => evP[i])),
  };
  // Waveform for drawing only (mPa): noise floor + knock burst + voiced harmonics + fricative.
  const n = (T_END / 1000) * FS;
  const y = new Float32Array(n);
  const P0 = 20e-3; // 20 µPa in mPa
  const floor = P0 * Math.pow(10, 38 / 20);
  for (let i = 0; i < n; i++) {
    const t = (i / FS) * 1000;
    let v = floor * r.g();
    if (hasKnock && t >= knockT) v += P0 * Math.pow(10, 72 / 20) * Math.exp(-(t - knockT) / 9) * r.g();
    if (hasWord) {
      for (const s of syl) {
        const e = env(t, s.a, s.b);
        if (e <= 0) continue;
        const f0 = s.f0 * (1 - 0.1 * ((t - s.a) / (s.b - s.a)));
        let h = 0;
        for (let k = 1; k <= 24; k++) {
          const fk = k * f0;
          const w = Math.exp(-((fk - s.f1) ** 2) / (2 * 180 ** 2)) + 0.5 * Math.exp(-((fk - s.f2) ** 2) / (2 * 260 ** 2)) + 0.25 / k;
          h += w * Math.sin(2 * Math.PI * fk * (t / 1000) + k);
        }
        v += e * P0 * Math.pow(10, 68 / 20) * 0.35 * h;
      }
      const fr = env(t, 560, 590);
      if (fr > 0) v += fr * P0 * Math.pow(10, 56 / 20) * r.g();
    }
    y[i] = v;
  }
  return { E, ev, y };
}

/* ------------------------------------------------------------------ */
/* Event camera: dynamic vision sensor model (log-intensity changes)   */
/* ------------------------------------------------------------------ */
export const SENSOR = { W: 64, H: 48, C: 0.22, BA_HZ: 0.2 };

export type EventStream = { t: Float32Array; x: Uint8Array; y: Uint8Array; p: Int8Array; rate: Float32Array };

/**
 * Generic DVS pixel model: each pixel remembers the log intensity at its last event and fires
 * ON/OFF when the current log intensity differs by the contrast threshold C. Plus background
 * activity noise at BA_HZ per pixel. `logI(x, y, t)` describes the scene.
 */
export function dvs(logI: (x: number, y: number, t: number) => number, tEnd: number, stepMs: number, seed: number): EventStream {
  const { W, H, C, BA_HZ } = SENSOR;
  const r = rng(seed);
  const ref = new Float64Array(W * H);
  // Per-pixel contrast-threshold mismatch (about 10 % spread), as in real event sensors.
  const thr = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { ref[j * W + i] = logI(i, j, 0); thr[j * W + i] = C * Math.max(0.6, 1 + 0.1 * r.g()); }
  const T: number[] = []; const X: number[] = []; const Y: number[] = []; const P: number[] = [];
  const pBA = (BA_HZ * stepMs) / 1000;
  for (let t = stepMs; t <= tEnd; t += stepMs) {
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        const L = logI(i, j, t) + 0.03 * (r.u() - 0.5); // small temporal pixel noise
        const Ck = thr[k];
        let d = L - ref[k];
        let guard = 0;
        while (Math.abs(d) >= Ck && guard++ < 4) {
          const s = d > 0 ? 1 : -1;
          ref[k] += s * Ck; d -= s * Ck;
          T.push(t - stepMs * r.u()); X.push(i); Y.push(j); P.push(s);
        }
        if (r.u() < pBA) { T.push(t - stepMs * r.u()); X.push(i); Y.push(j); P.push(r.u() < 0.5 ? 1 : -1); }
      }
    }
  }
  const order = T.map((_, i) => i).sort((a, b) => T[a] - T[b]);
  const rate = new Float32Array(Math.ceil(tEnd)); // events per ms
  for (const t of T) rate[Math.min(rate.length - 1, Math.floor(t))]++;
  return {
    t: Float32Array.from(order.map((i) => T[i])),
    x: Uint8Array.from(order.map((i) => X[i])),
    y: Uint8Array.from(order.map((i) => Y[i])),
    p: Int8Array.from(order.map((i) => P[i])),
    rate,
  };
}

const smooth = (z: number) => 1 / (1 + Math.exp(-z * 2.2));

function bgTexture(seed: number) {
  const r = rng(seed);
  const { W, H } = SENSOR;
  const tex = new Float32Array(W * H);
  const blobs = Array.from({ length: 14 }, () => ({ x: r.u() * W, y: r.u() * H, s: 4 + r.u() * 9, a: (r.u() - 0.5) * 0.5 }));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let v = 1.6 + 0.004 * i;
    for (const b of blobs) v += b.a * Math.exp(-((i - b.x) ** 2 + (j - b.y) ** 2) / (2 * b.s * b.s));
    tex[j * W + i] = v;
  }
  return tex;
}

/* Event vision: a hand in front of the sensor. */
export type GestureScene = 'still' | 'wave' | 'swipe';
export const GESTURE = { T_END: 800, STEP: 2 };
export function gesturePose(scene: GestureScene, t: number) {
  if (scene === 'still') return { cx: 32, cy: 25 };
  if (scene === 'wave') {
    const u = Math.max(0, t - 150) / 1000;
    return { cx: 32 + 13 * Math.sin(2 * Math.PI * 1.8 * u), cy: 25 - 1.5 * Math.abs(Math.sin(2 * Math.PI * 1.8 * u)) };
  }
  // swipe: enters left at 250 ms, exits right at 520 ms (about 0.4 px/ms)
  const u = Math.min(1, Math.max(0, (t - 250) / 270));
  const e = u * u * (3 - 2 * u);
  return { cx: -12 + 88 * e, cy: 26 };
}
export function simGesture(scene: GestureScene) {
  const tex = bgTexture(SEED + 21);
  const { W } = SENSOR;
  const logI = (x: number, y: number, t: number) => {
    const { cx, cy } = gesturePose(scene, t);
    if (x < cx - 13 || x > cx + 13 || y < cy - 22 || y > cy + 15) return tex[y * W + x]; // outside the hand's reach
    const dx = (x - cx) / 8; const dy = (y - cy) / 11;
    const rr = Math.sqrt(dx * dx + dy * dy);
    // palm plus a raised index finger, brighter than the background
    const fx = (x - (cx + 2)) / 1.8; const fy = (y - (cy - 14)) / 5;
    const inside = Math.max(smooth((1 - rr) * 8), smooth((1 - Math.sqrt(fx * fx + fy * fy)) * 4));
    return tex[y * W + x] + 0.9 * inside;
  };
  return dvs(logI, GESTURE.T_END, GESTURE.STEP, SEED + 30 + (scene === 'still' ? 0 : scene === 'wave' ? 1 : 2));
}

/* Robotics: a mobile robot driving at an obstacle, with time-to-contact braking. */
export type RobotScene = 'approach' | 'cruise' | 'parked';
export const ROBOT = { T_END: 3000, STEP: 4, D0: 3.0, V0: 1.0, F_PX: 50, BOX_W: 0.5, BOX_H: 0.4, TTC_BRAKE: 0.9, DECEL: 2.5 };
export function robotKinematics(scene: RobotScene) {
  const { T_END, D0, V0, TTC_BRAKE, DECEL } = ROBOT;
  const n = T_END + 1;
  const d = new Float32Array(n); const v = new Float32Array(n); const odo = new Float32Array(n);
  let dist = D0; let travelled = 0; let vel = scene === 'parked' ? 0 : V0; let brakeAt = -1;
  for (let t = 0; t < n; t++) {
    d[t] = dist; v[t] = vel; odo[t] = travelled;
    if (scene === 'approach' && brakeAt < 0 && vel > 0 && dist / vel <= TTC_BRAKE) brakeAt = t;
    if (brakeAt >= 0) vel = Math.max(0, vel - DECEL / 1000);
    dist -= vel / 1000;
    travelled += vel / 1000;
    // open corridor: no box is drawn, so distance only matters for the floor
  }
  return { d, v, odo, brakeAt };
}
export function simRobot(scene: RobotScene) {
  const kin = robotKinematics(scene);
  const tex = bgTexture(SEED + 41);
  const { W, H } = SENSOR;
  const { F_PX, BOX_W, BOX_H } = ROBOT;
  // Floor texture optic flow: stripes on the floor move down-outward with speed.
  const logI = (x: number, y: number, t: number) => {
    const ti = Math.min(kin.d.length - 1, Math.round(t));
    const travelled = kin.odo[ti];
    let L = tex[y * W + x];
    if (y > H / 2 + 2) {
      const depth = (F_PX * 0.3) / (y - H / 2); // metres to the floor point seen at row y: camera 0.3 m above the floor, f = 50 px
      L += 0.1 * Math.sin(2 * Math.PI * (depth + travelled) * 1.4 + x * 0.05);
    }
    if (scene !== 'cruise') {
      const hw0 = (F_PX * BOX_W) / 2 / kin.d[ti] + 4;
      const hh0 = (F_PX * BOX_H) / 2 / kin.d[ti] + 4;
      if (Math.abs(x - W / 2) > hw0 || Math.abs(y - H / 2 - 2) > hh0) return L;
      const hw = (F_PX * BOX_W) / 2 / kin.d[ti];
      const hh = (F_PX * BOX_H) / 2 / kin.d[ti];
      const cx = W / 2; const cy = H / 2 + 2;
      const inside = smooth((hw - Math.abs(x - cx)) * 1.5) * smooth((hh - Math.abs(y - cy)) * 1.5);
      // a crate with slats: its texture scales with the box as it looms
      L += inside * (0.8 + 0.35 * Math.sin((2 * Math.PI * 2.5 * (x - cx)) / hw) * Math.cos((2 * Math.PI * 1.5 * (y - cy)) / hh));
    }
    return L;
  };
  const ev = dvs(logI, ROBOT.T_END, ROBOT.STEP, SEED + 50 + (scene === 'approach' ? 0 : scene === 'cruise' ? 1 : 2));
  return { ev, kin };
}
