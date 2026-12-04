/*
 * Deterministic synthetic scene + frame/event sensor models (SYNTHETIC).
 * Intensity is an analytic function of (x, y, t), so scrubbing is exact and
 * the event stream is generated once per scene and cached.
 */
export const W = 64;
export const H = 40;
export const DURATION = 6; // seconds, loops
export const FPS = 10; // frame camera rate
export const CONTRAST = 0.18; // event threshold C on ln(I)
export const SIM_DT = 0.01; // s, synthetic event sampling step (10 ms)

export type SceneId = 'object' | 'pan';

export function intensity(scene: SceneId, x: number, y: number, t: number): number {
  const pan = scene === 'pan' ? 9 * t : 0;
  const u = x + pan;
  const ground = y > 24 ? 0.22 + 0.08 * Math.sin(u * 0.9) : 0.55 + 0.1 * Math.cos(u * 0.35 + y * 0.2);
  const texture = 0.06 * Math.sin(u * 1.7 + y * 0.9) * Math.cos(u * 0.6);
  let v = ground + texture;
  if (scene === 'object') {
    const cx = 32 + 22 * Math.sin((2 * Math.PI * t) / DURATION);
    const cy = 22 + 5 * Math.sin((4 * Math.PI * t) / DURATION);
    const d = Math.hypot((x - cx) / 1.4, y - cy);
    if (d < 5) v = 0.95;
  }
  return Math.min(1, Math.max(0.03, v));
}

export interface EventStream {
  t: Float32Array;
  idx: Uint16Array; // y*W+x
  pol: Int8Array;
  count: number;
  /** cumulative events at each step boundary, for fast windowing */
}

const cache = new Map<SceneId, EventStream>();

export function eventStream(scene: SceneId): EventStream {
  const hit = cache.get(scene);
  if (hit) return hit;
  const n = W * H;
  const ref = new Float32Array(n);
  for (let i = 0; i < n; i++) ref[i] = Math.log(intensity(scene, i % W, (i / W) | 0, 0));
  const ts: number[] = [];
  const ids: number[] = [];
  const ps: number[] = [];
  for (let t = SIM_DT; t < DURATION; t += SIM_DT) {
    for (let i = 0; i < n; i++) {
      const L = Math.log(intensity(scene, i % W, (i / W) | 0, t));
      let d = L - ref[i];
      while (Math.abs(d) >= CONTRAST) {
        const p = d > 0 ? 1 : -1;
        ref[i] += p * CONTRAST;
        d = L - ref[i];
        ts.push(t); ids.push(i); ps.push(p);
      }
    }
  }
  const s: EventStream = { t: Float32Array.from(ts), idx: Uint16Array.from(ids), pol: Int8Array.from(ps), count: ts.length };
  cache.set(scene, s);
  return s;
}

/** First index with t >= x. */
export function lowerBound(a: Float32Array, x: number, n = a.length): number {
  let lo = 0, hi = n;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; }
  return lo;
}

/* Illustrative energy model (ESTIMATED, pedagogical; not MorphoNerva performance).
 * E = bits moved x energy per bit, plus a fixed idle term for the event array. */
export const ENERGY = {
  frameBitsPerPixel: 8,
  eventBits: 32, // x, y, polarity, timestamp
  eBitPJ: 10, // pJ/bit, order-of-magnitude link + buffer energy
  eBitRange: [3, 30] as const, // pJ/bit plausible spread
  idleEventUW: 5, // uW per event array, fixed
};

export function energyNJ(framesPerWindow: number, events: number, windowS: number, eBit = ENERGY.eBitPJ) {
  const frame = (framesPerWindow * W * H * ENERGY.frameBitsPerPixel * eBit) / 1000; // nJ
  const evt = (events * ENERGY.eventBits * eBit) / 1000 + ENERGY.idleEventUW * windowS * 1000; // nJ (uW*s = uJ -> *1000 nJ)
  return { frame, evt };
}
