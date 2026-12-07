/* Neuron toy simulation shared by the static shell and the lazy 3D canvas. Synthetic, illustrative. */
export const REST = 0;
export const TAU_LEAK = 1.5; // s — membrane leak time constant (illustrative)
export const CHARGE = 0.13; // V bump per background input event
export const VOLLEY_CHARGE = 0.3; // V bump per dendrite in a synchronous volley
export const DENDRITES = 5;
export const PULSE_PERIOD = 2.7; // s per dendrite background cycle
export const VOLLEY_EVERY = 5; // s between synchronous volleys
export const SPIKE_TRAVEL = 0.85; // s for a spike to travel the axon

export interface NeuronSim {
  v: number;
  threshold: number;
  refractory: number;
  volleyT: number;
  inject: number;
  spikes: number;
  pulsePhase: number[];
  spikeT: number | null;
}

export function createSim(): NeuronSim {
  return {
    v: REST,
    threshold: 1,
    refractory: 0,
    volleyT: 1.2,
    inject: 0,
    spikes: 0,
    pulsePhase: Array.from({ length: DENDRITES }, (_, i) => (i / DENDRITES) * PULSE_PERIOD),
    spikeT: null,
  };
}


export function stepSim(sim: NeuronSim, delta: number) {
  const dt = Math.min(delta, 0.05);
  // Leak toward rest.
  sim.v += (REST - sim.v) * (dt / TAU_LEAK);
  if (sim.refractory > 0) sim.refractory -= dt;
  // Background pulses: one arrival per dendrite per period, staggered.
  for (let i = 0; i < DENDRITES; i++) {
    sim.pulsePhase[i] += dt;
    if (sim.pulsePhase[i] >= PULSE_PERIOD) {
      sim.pulsePhase[i] -= PULSE_PERIOD;
      if (sim.refractory <= 0) sim.v += CHARGE;
    }
  }
  // Synchronous volley: every dendrite fires at once.
  sim.volleyT -= dt;
  if (sim.volleyT <= 0) {
    sim.volleyT += VOLLEY_EVERY;
    if (sim.refractory <= 0) sim.v += VOLLEY_CHARGE * DENDRITES;
    for (let i = 0; i < DENDRITES; i++) sim.pulsePhase[i] = 0;
  }
  // Pointer / button injection.
  if (sim.inject > 0) {
    if (sim.refractory <= 0) sim.v += sim.inject;
    sim.inject = 0;
  }
  // Fire.
  if (sim.v >= sim.threshold && sim.refractory <= 0 && sim.spikeT === null) {
    sim.spikeT = 0;
    sim.spikes += 1;
    sim.refractory = 0.5;
  }
  // Advance an in-flight spike; reset the membrane once it leaves the soma.
  if (sim.spikeT !== null) {
    if (sim.spikeT === 0) sim.v = REST;
    sim.spikeT += dt;
    if (sim.spikeT >= SPIKE_TRAVEL) sim.spikeT = null;
  }
}
