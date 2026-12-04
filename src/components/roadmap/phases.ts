/*
 * Public-safe roadmap status for Phases 1 to 4.
 *
 * Source: the engineering progress log (Prototype 0 PROGRESS and phase map), summarised in
 * public wording. Rules: no completion percentages, no calendar promises (dates are
 * conditional on gates), no mechanisms, no unpublished numbers, no HPC product claims.
 * Update STATUS_AS_OF and the rows below when a gate changes.
 */

export const STATUS_AS_OF = '2026-12-03';

/** The five evidence tiers, weakest first. Exact public wording. */
export const TIERS = ['Simulation', 'Verification', 'Synthesis', 'Board measurement', 'Deployed silicon'] as const;
export type Tier = (typeof TIERS)[number];

export type PhaseStatus = 'Done' | 'In progress' | 'Blocked' | 'Not started';
/** reached: the phase has evidence at this tier. partial: some blocks have it. target: the tier this phase exists to reach. */
export type CellState = 'reached' | 'partial' | 'target' | 'none';

export type Item = { text: string; label?: string };

export type Phase = {
  n: number;
  short: string;
  /** Header text in the tracker, at most two short lines. */
  lines: string[];
  name: string;
  status: PhaseStatus;
  statusNote: string;
  cells: Record<Tier, CellState>;
  proven: Item[];
  next: Item[];
  gate: string;
  dependsOn: string;
  when: string;
};

export const PHASES: Phase[] = [
  {
    n: 1,
    short: 'Contract and golden model',
    lines: ['Contract and', 'golden model'],
    name: 'Numerical contract and golden model',
    status: 'Done',
    statusNote: 'Gate passed. The v1 contract is frozen as the reference; later versions are tracked against it.',
    cells: { Simulation: 'reached', Verification: 'none', Synthesis: 'none', 'Board measurement': 'none', 'Deployed silicon': 'none' },
    proven: [
      { text: 'The v1 numerical contract is approved and frozen, with fixed-point neuron semantics and reference test vectors.', label: 'Specification' },
      { text: 'An integer golden model implements the contract and is the oracle for every later stage.', label: 'Simulated' },
      { text: 'The OmniSim simulator agrees with the golden model bit for bit on the reference vector sets.', label: 'Simulated' },
      { text: 'Spiking models trained on public datasets compile to a model image and replay bit-exact in simulation.', label: 'Simulated' },
    ],
    next: [
      { text: 'Versioned contract revisions are evaluated against the frozen v1 reference, with migration notes and rollback kept.' },
    ],
    gate: 'Golden model and simulator agree bit for bit on every reference vector set. Passed.',
    dependsOn: 'Nothing. This is the foundation.',
    when: 'Complete.',
  },
  {
    n: 2,
    short: 'Prototype 0 RTL and verification',
    lines: ['Prototype 0 RTL', 'and verification'],
    name: 'Prototype 0 RTL and verification',
    status: 'In progress',
    statusNote: 'Block-level RTL is landing. Core-level verification has not started yet.',
    cells: { Simulation: 'reached', Verification: 'partial', Synthesis: 'target', 'Board measurement': 'none', 'Deployed silicon': 'none' },
    proven: [
      { text: 'The neuron block in SystemVerilog matches the golden model in RTL simulation.', label: 'Simulated' },
      { text: 'The scheduler and processing array match the golden model bit for bit on the v1 contract in RTL simulation.', label: 'Simulated' },
      { text: 'Every block lands with its own cocotb scoreboard that compares it with the golden model.', label: 'Verification' },
    ],
    next: [
      { text: 'Memories, event input and output, and control registers (in review).' },
      { text: 'Assemble the top-level core from the verified blocks.' },
      { text: 'Core-level conformance: the whole core replays the golden vectors for the reference models.' },
      { text: 'Formal properties on the product core, and adversarial tests on the neuron.' },
      { text: 'Open-source synthesis estimates as a sanity check before any vendor flow.' },
    ],
    gate: 'The assembled core reproduces the golden model on every reference vector set (core-level conformance).',
    dependsOn: 'Phase 1: the frozen contract and golden vectors.',
    when: 'Core-level conformance follows once the remaining blocks pass review. No date is promised before that.',
  },
  {
    n: 3,
    short: 'FPGA bring-up',
    lines: ['FPGA bring-up', 'and measurement'],
    name: 'FPGA bring-up and measurement',
    status: 'Blocked',
    statusNote: 'Waiting on two things: Phase 2 conformance and the choice of FPGA board. The board is not yet selected.',
    cells: { Simulation: 'none', Verification: 'none', Synthesis: 'target', 'Board measurement': 'target', 'Deployed silicon': 'none' },
    proven: [{ text: 'Nothing on hardware yet. There has been no vendor synthesis run and no board.' }],
    next: [
      { text: 'Vendor synthesis, place and route, and timing closure for the selected FPGA.' },
      { text: 'Board programming and bring-up.' },
      { text: 'Instrumented power and latency measurement on the reference models, against targets written down before the run.' },
    ],
    gate: 'Measured power and latency on a board, with receipts, for the reference models.',
    dependsOn: 'Phase 2 conformance, and a selected board.',
    when: 'Starts when Phase 2 conformance passes and a board is selected. No date is promised before both.',
  },
  {
    n: 4,
    short: 'Custom silicon',
    lines: ['Custom silicon'],
    name: 'Custom silicon and heterogeneous host-accelerator extensibility',
    status: 'Not started',
    statusNote: 'A future evidence stage. Nothing here is claimed as built or measured.',
    cells: { Simulation: 'none', Verification: 'none', Synthesis: 'none', 'Board measurement': 'none', 'Deployed silicon': 'target' },
    proven: [{ text: 'Nothing yet. This stage is a plan.' }],
    next: [
      { text: 'Choose an ASIC process and tape-out path informed by the FPGA measurements.' },
      { text: 'Define how the neuromorphic core attaches to a conventional host processor in edge systems.' },
    ],
    gate: 'Board measurements from Phase 3 that justify silicon, reviewed before any tape-out decision.',
    dependsOn: 'Phase 3 measurements.',
    when: 'Depends on Phase 3 results. No date is promised.',
  },
];
