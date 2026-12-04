/*
 * Public-safe roadmap status for Phases 1 to 4.
 *
 * Source: the engineering progress log, summarised at stage level in public wording.
 * Each claim and its source line are listed in the pull request that last changed this file. Rules: no completion percentages, no calendar promises (dates are
 * conditional on gates), no mechanisms, no unpublished numbers, no HPC product claims.
 * Update STATUS_AS_OF and the rows below when a gate changes.
 */

export const STATUS_AS_OF = '2026-12-03';

/** The five evidence tiers, weakest first. Exact public wording. */
export const TIERS = ['Simulation', 'Verification', 'Synthesis', 'Board measurement', 'Deployed silicon'] as const;
export type Tier = (typeof TIERS)[number];

export type PhaseStatus = 'Baseline verified' | 'In progress' | 'Blocked' | 'Not started';
/** reached: the phase has evidence at this tier. partial: evidence at this tier is underway. target: the tier this phase exists to reach. */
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
    status: 'Baseline verified',
    statusNote: 'The baseline evidence is verified: an approved reference contract and simulation evidence against it. Formal release steps for the contract are still open.',
    cells: { Simulation: 'reached', Verification: 'none', Synthesis: 'none', 'Board measurement': 'none', 'Deployed silicon': 'none' },
    proven: [
      { text: 'The v1 reference numerical contract is approved, with reference test vectors.', label: 'Specification' },
      { text: 'An integer golden model implements the contract and serves as the reference for later stages.', label: 'Simulated' },
      { text: 'The simulator agrees with the golden model on the reference vector sets.', label: 'Simulated' },
    ],
    next: [
      { text: 'Complete the formal release steps for the reference contract.' },
      { text: 'Evaluate later contract versions against the v1 reference.' },
    ],
    gate: 'Simulator and golden model agree on the reference vector sets. Met for the baseline in simulation.',
    dependsOn: 'Nothing. This is the foundation.',
    when: 'Baseline evidence in place; contract release steps still open.',
  },
  {
    n: 2,
    short: 'Prototype 0 RTL and verification',
    lines: ['Prototype 0 RTL', 'and verification'],
    name: 'Prototype 0 RTL and verification',
    status: 'In progress',
    statusNote: 'Block-level simulation and verification are underway. The next gate is whole-core agreement with the reference model.',
    cells: { Simulation: 'reached', Verification: 'partial', Synthesis: 'target', 'Board measurement': 'none', 'Deployed silicon': 'none' },
    proven: [
      { text: 'Block-level simulation and verification are underway against the reference model.', label: 'Simulated' },
    ],
    next: [
      { text: 'Whole-core agreement with the reference model.' },
    ],
    gate: 'Whole-core agreement with the reference model.',
    dependsOn: 'Phase 1: the reference contract and its test vectors.',
    when: 'After block-level verification is complete. No date is promised.',
  },
  {
    n: 3,
    short: 'FPGA bring-up',
    lines: ['FPGA bring-up', 'and measurement'],
    name: 'FPGA bring-up and measurement',
    status: 'Blocked',
    statusNote: 'Board bring-up awaits whole-core verification and board readiness.',
    cells: { Simulation: 'none', Verification: 'none', Synthesis: 'target', 'Board measurement': 'target', 'Deployed silicon': 'none' },
    proven: [{ text: 'Nothing on hardware yet.' }],
    next: [
      { text: 'Synthesis for the target FPGA, then board bring-up.' },
      { text: 'Instrumented power and latency measurement, against targets written down before the run.' },
    ],
    gate: 'Measured power and latency on a board, with receipts.',
    dependsOn: 'Phase 2 whole-core verification, and board readiness.',
    when: 'Starts when whole-core verification passes and the board is ready. No date is promised.',
  },
  {
    n: 4,
    short: 'Custom silicon',
    lines: ['Custom silicon'],
    name: 'Custom silicon and heterogeneous host-accelerator extensibility',
    status: 'Not started',
    statusNote: 'A future direction. Nothing here is claimed as built or measured.',
    cells: { Simulation: 'none', Verification: 'none', Synthesis: 'none', 'Board measurement': 'none', 'Deployed silicon': 'target' },
    proven: [{ text: 'Nothing yet. This stage is a plan.' }],
    next: [
      { text: 'A custom silicon path, informed by the board measurements.' },
      { text: 'Heterogeneous host-accelerator extensibility: the core working next to a conventional host processor in edge systems.' },
    ],
    gate: 'Board measurements from Phase 3 that justify silicon.',
    dependsOn: 'Phase 3 measurements.',
    when: 'Depends on Phase 3 results. No date is promised.',
  },
];
