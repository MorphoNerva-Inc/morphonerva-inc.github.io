/* Synthetic stimulus for Art Direction #3: a smooth bump (a moving edge) sweeping
 * across a 1-D array of channels, plus rare seeded noise. Deterministic (seed 3303).
 * An "event" is a channel whose value changed by more than THRESH since the last tick.
 * All numbers derived from this generator are synthetic, not measurements. */
export const CH = 40;
export const TICKS = 150;
export const THRESH = 0.05;
export const SEED = 3303;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build() {
  const r = rng(SEED);
  const ev = new Uint8Array(CH * TICKS);
  const cum = new Uint32Array(TICKS); // cumulative events through tick t
  let total = 0;
  const pos = (t: number) => {
    const u = (t / TICKS) * 2;
    const tri = u < 1 ? u : 2 - u; // there and back
    return 4 + tri * (CH - 8);
  };
  const val = (c: number, t: number) => Math.exp(-((c - pos(t)) ** 2) / (2 * 2.4 * 2.4));
  for (let t = 0; t < TICKS; t++) {
    for (let c = 0; c < CH; c++) {
      const d = t === 0 ? 0 : Math.abs(val(c, t) - val(c, t - 1));
      const noise = r() < 0.004;
      if (d > THRESH || noise) { ev[c * TICKS + t] = 1; total++; }
    }
    cum[t] = total;
  }
  return { ev, cum, total, samples: CH * TICKS };
}

export const RASTER = build();
