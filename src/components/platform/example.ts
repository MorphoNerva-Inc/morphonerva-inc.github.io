/*
 * Worked example for Fig. 2 (SYNTHETIC). Deterministic: fixed seed, no wall clock.
 * Four accelerometers on a machine → delta-encoded events → 8-4-2 spiking network,
 * run twice: float reference and an illustrative fixed-point grid (1/64 steps).
 * The fixed-point grid here is a teaching choice, not the core's numerical format.
 */

export const SEED = 7;
export const T_MS = 200;
export const DT_MS = 1;
export const N_SENSORS = 4;
export const N_IN = 8;
export const N_HID = 4;
export const N_OUT = 2;
export const BIN_MS = 10;
export const ENC_STEP_G = 0.12;
export const BETA = 0.9;
export const THRESH = 1.0;
export const Q = 64;

export const OUT_LABELS = ['Out 0 · transient on any sensor', 'Out 1 · transient on several sensors'];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number) {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Bursts: a struck bearing rings on nearby sensors with a small delay. */
const BURSTS = [
  { t0: 80, amp: [0.62, 0.5, 0.34, 0], delay: [0, 4, 11, 0] },
  { t0: 148, amp: [0, 0, 0, 0.42], delay: [0, 0, 0, 0] },
];

export interface InputEvent { t: number; ch: number; pol: 1 | -1 }
export interface Spike { t: number; n: number }

export interface ExampleRun {
  time: number[];
  accel: number[][]; // [sensor][t] in g
  events: InputEvent[]; // input channel = 2*sensor + (pol<0)
  W1: number[][]; // [hidden][input]
  W2: number[][]; // [out][hidden]
  float: Trace;
  fixed: Trace;
  opsEvent: number[]; // synaptic events per bin (fixed-point run)
  opsDense: number[]; // same network stepped densely, per bin
  agreement: { matched: number; total: number; within1ms: number };
}

export interface Trace {
  vOut: number[][]; // [out][t] in units of threshold
  hidSpikes: Spike[];
  outSpikes: Spike[];
}

function makeWeights() {
  const W1 = Array.from({ length: N_HID }, (_, h) =>
    Array.from({ length: N_IN }, (_, i) => (i >> 1 === h ? 0.55 : 0.04)),
  );
  const W2 = [
    [0.8, 0.8, 0.8, 0.8],
    [0.3, 0.3, 0.3, 0.3],
  ];
  return { W1, W2 };
}

function simulate(events: InputEvent[], W1: number[][], W2: number[][], fixed: boolean): Trace {
  const q = (x: number) => (fixed ? Math.round(x * Q) : x);
  const w1 = W1.map((r) => r.map(q));
  const w2 = W2.map((r) => r.map(q));
  const beta = fixed ? Math.round(BETA * Q) : BETA;
  const th = q(THRESH);
  const decay = (v: number) => (fixed ? Math.trunc((v * beta) / Q) : v * beta);
  const vh = new Array(N_HID).fill(0);
  const vo = new Array(N_OUT).fill(0);
  const vOut: number[][] = Array.from({ length: N_OUT }, () => []);
  const hidSpikes: Spike[] = [];
  const outSpikes: Spike[] = [];
  const byT: InputEvent[][] = Array.from({ length: T_MS }, () => []);
  events.forEach((e) => byT[e.t].push(e));

  for (let t = 0; t < T_MS; t++) {
    const inCh = byT[t].map((e) => 2 * e.ch + (e.pol < 0 ? 1 : 0));
    const hidFired: number[] = [];
    for (let h = 0; h < N_HID; h++) {
      let v = decay(vh[h]);
      for (const i of inCh) v += w1[h][i];
      if (v >= th) { v -= th; hidFired.push(h); hidSpikes.push({ t, n: h }); }
      vh[h] = v;
    }
    for (let o = 0; o < N_OUT; o++) {
      let v = decay(vo[o]);
      for (const h of hidFired) v += w2[o][h];
      let fired = false;
      if (v >= th) { fired = true; outSpikes.push({ t, n: o }); }
      // Record the pre-reset peak so a spike is visible on the trace.
      vOut[o].push((fixed ? v / Q : v) / THRESH);
      if (fired) v -= th;
      vo[o] = v;
    }
  }
  return { vOut, hidSpikes, outSpikes };
}

export function runExample(): ExampleRun {
  const rand = mulberry32(SEED);
  const time = Array.from({ length: T_MS }, (_, t) => t * DT_MS);
  const hum = [50, 50, 60, 60];
  const accel = Array.from({ length: N_SENSORS }, (_, c) =>
    time.map((t) => {
      let x = 0.045 * Math.sin((2 * Math.PI * hum[c] * t) / 1000 + c) + 0.012 * gauss(rand);
      for (const b of BURSTS) {
        const s = t - b.t0 - b.delay[c];
        if (b.amp[c] > 0 && s >= 0) x += b.amp[c] * Math.exp(-s / 14) * Math.sin((2 * Math.PI * 110 * s) / 1000);
      }
      return x;
    }),
  );

  // Delta (send-on-change) encoding: an event each time a signal moves one step.
  const events: InputEvent[] = [];
  for (let c = 0; c < N_SENSORS; c++) {
    let ref = accel[c][0];
    for (let t = 1; t < T_MS; t++) {
      const d = accel[c][t] - ref;
      if (d >= ENC_STEP_G) { events.push({ t, ch: c, pol: 1 }); ref += ENC_STEP_G * Math.floor(d / ENC_STEP_G); }
      else if (d <= -ENC_STEP_G) { events.push({ t, ch: c, pol: -1 }); ref -= ENC_STEP_G * Math.floor(-d / ENC_STEP_G); }
    }
  }

  const { W1, W2 } = makeWeights();
  const float = simulate(events, W1, W2, false);
  const fixed = simulate(events, W1, W2, true);

  const bins = T_MS / BIN_MS;
  const opsEvent = new Array(bins).fill(0);
  events.forEach((e) => { opsEvent[Math.floor(e.t / BIN_MS)] += N_HID; });
  fixed.hidSpikes.forEach((s) => { opsEvent[Math.floor(s.t / BIN_MS)] += N_OUT; });
  const dense = (N_IN * N_HID + N_HID * N_OUT) * BIN_MS;
  const opsDense = new Array(bins).fill(dense);

  const key = (s: Spike) => `${s.t}:${s.n}`;
  const a = new Set(float.outSpikes.map(key));
  const b = new Set(fixed.outSpikes.map(key));
  let matched = 0;
  a.forEach((k) => { if (b.has(k)) matched++; });
  const total = new Set([...a, ...b]).size;
  // Pair each float spike with an unused fixed-point spike of the same neuron within ±1 ms.
  const pool = run1(fixed.outSpikes);
  let within1ms = 0;
  float.outSpikes.forEach((s) => {
    const j = pool.findIndex((p) => p.n === s.n && Math.abs(p.t - s.t) <= 1);
    if (j >= 0) { pool.splice(j, 1); within1ms++; }
  });

  return { time, accel, events, W1, W2, float, fixed, opsEvent, opsDense, agreement: { matched, total, within1ms } };
}

function run1(s: Spike[]) { return s.map((x) => ({ ...x })); }

export const SYNAPSES = N_IN * N_HID + N_HID * N_OUT;

/** Bundle manifest for step 6; values come from this run only. */
export function manifest(run: ExampleRun) {
  return {
    example: 'platform-fig2-vibration',
    evidence: 'SYNTHETIC',
    seed: SEED,
    duration_ms: T_MS,
    input_events: run.events.length,
    output_spikes_float: run.float.outSpikes.length,
    output_spikes_fixed: run.fixed.outSpikes.length,
    synaptic_events: run.opsEvent.reduce((x, y) => x + y, 0),
    dense_equivalent: run.opsDense.reduce((x, y) => x + y, 0),
    spikes_exact_match: run.agreement.matched,
    spikes_within_1ms: `${run.agreement.within1ms}/${run.float.outSpikes.length}`,
  };
}
