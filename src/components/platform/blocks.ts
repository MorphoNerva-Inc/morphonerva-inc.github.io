/*
 * Platform blocks: Website v3.2.
 * Public-level architecture only. Each block says what it is, what goes in and out,
 * where it sits, why it matters and its evidence tier. No compiler passes, no
 * numerical-contract details, no mechanisms.
 */

export type Lane = 'framework' | 'sdk' | 'sim' | 'fpga' | 'evidence';

export const LANES: { id: Lane; label: string; short: string }[] = [
  { id: 'framework', label: 'Your framework', short: 'Framework' },
  { id: 'sdk', label: 'OmniSDK (compiler / SDK)', short: 'OmniSDK' },
  { id: 'sim', label: 'OmniSim (simulator)', short: 'OmniSim' },
  { id: 'fpga', label: 'FPGA target', short: 'FPGA' },
  { id: 'evidence', label: 'Evidence bundle', short: 'Evidence' },
];

export type Tier = 'CONCEPTUAL' | 'SYNTHETIC' | 'SIMULATED' | 'MEASURED' | 'ESTIMATED';

export interface Port {
  name: string;
  /** Type, with format and units. */
  type: string;
}

export interface Block {
  id: string;
  step: number;
  lane: Lane;
  name: string;
  /** One line, shown on hover / focus. */
  gist: string;
  /** Two sentences: what it is. */
  what: string;
  inputs: Port[];
  outputs: Port[];
  why: string;
  tier: Tier;
  status: string;
}

export const BLOCKS: Block[] = [
  {
    id: 'model',
    step: 1,
    lane: 'framework',
    name: 'Model',
    gist: 'A spiking network you train in a framework you already use.',
    what:
      'A spiking neural network (SNN) defined and trained in a standard Python framework such as snnTorch. Nothing here is MorphoNerva code: the platform starts from the model you already have.',
    inputs: [
      { name: 'Training data', type: 'tensors, float32 (e.g. event frames or sensor windows)' },
      { name: 'Network definition', type: 'Python module (layers, neuron model, time step in ms)' },
    ],
    outputs: [{ name: 'Trained model', type: 'float32 weights + neuron parameters (decay, threshold)' }],
    why: 'Researchers keep their tools, datasets and training recipes; the hardware path does not dictate how a model is built.',
    tier: 'CONCEPTUAL',
    status: 'Uses public open-source frameworks.',
  },
  {
    id: 'nir',
    step: 2,
    lane: 'sdk',
    name: 'NIR import',
    gist: 'The model becomes an open, framework-neutral graph file.',
    what:
      'The trained model is exported to the Neuromorphic Intermediate Representation (NIR), an open graph format shared by many SNN frameworks and chips. OmniSDK reads that graph, so the same file feeds both the simulator and the hardware toolchain.',
    inputs: [{ name: 'Trained model', type: 'framework object, exported with the framework’s NIR writer' }],
    outputs: [
      { name: 'NIR graph', type: '.nir file (HDF5): nodes such as Affine, LIF; edges; float parameters' },
    ],
    why: 'One portable description avoids per-framework converters and vendor lock-in, and lets others check our results with their own tools.',
    tier: 'CONCEPTUAL',
    status: 'Open NIR import path is on the public roadmap (active).',
  },
  {
    id: 'sim',
    step: 3,
    lane: 'sim',
    name: 'OmniSim reference',
    gist: 'Runs the graph in fixed-point, event by event, as the core would.',
    what:
      'OmniSim is the reference simulator: it runs the NIR graph with the same fixed-point arithmetic the core is designed to use. It is the “golden model” every hardware result is compared against.',
    inputs: [
      { name: 'NIR graph', type: '.nir file' },
      { name: 'Input events', type: 'list of (time µs, channel id, polarity ±1)' },
    ],
    outputs: [
      { name: 'Output spikes', type: 'list of (time µs, neuron id)' },
      { name: 'State traces', type: 'membrane values per step, integer units' },
      { name: 'Activity counts', type: 'synaptic events per time bin (count)' },
    ],
    why: 'Quantization effects show up here, on a laptop, before any synthesis run. A disagreement with the float model is cheap to find now and expensive later.',
    tier: 'CONCEPTUAL',
    status: 'Reference model work is on the public roadmap (active).',
  },
  {
    id: 'compiler',
    step: 4,
    lane: 'sdk',
    name: 'Compiler / mapper',
    gist: 'Fits the graph onto core resources and writes a configuration.',
    what:
      'OmniSDK maps the graph onto the core’s resources: placement, routing and configuration. The result is a configuration image the target loads, plus a report of what went where.',
    inputs: [
      { name: 'NIR graph', type: '.nir file, checked against OmniSim' },
      { name: 'Target description', type: 'core resource limits (neurons, synapses, memory)' },
    ],
    outputs: [
      { name: 'Configuration image', type: 'binary file loaded by the target' },
      { name: 'Mapping report', type: 'JSON: resource use per layer (counts)' },
    ],
    why: 'It turns a portable graph into something a specific chip can run, and says early when a model will not fit.',
    tier: 'CONCEPTUAL',
    status: 'Block-level only; internals are not published.',
  },
  {
    id: 'fpga',
    step: 5,
    lane: 'fpga',
    name: 'FPGA core',
    gist: 'The event-driven core, running on an FPGA before custom silicon.',
    what:
      'The digital core is first built on an FPGA (field-programmable gate array), a reconfigurable chip used to prototype hardware. It processes input events as they arrive, so a quiet input means little work.',
    inputs: [
      { name: 'Configuration image', type: 'binary file from the compiler' },
      { name: 'Input events', type: 'stream of (time µs, channel id, polarity ±1)' },
    ],
    outputs: [
      { name: 'Output events', type: 'stream of (time µs, neuron id)' },
      { name: 'Counters', type: 'events processed, latency (µs), power (mW) once instrumented' },
    ],
    why: 'Real timing and power can only be measured on real hardware. The FPGA is the first place those numbers can come from.',
    tier: 'CONCEPTUAL',
    status: 'RTL in progress; FPGA bring-up is next on the public roadmap. No hardware numbers yet.',
  },
  {
    id: 'evidence',
    step: 6,
    lane: 'evidence',
    name: 'Evidence bundle',
    gist: 'Every result ships with the files needed to reproduce it.',
    what:
      'An evidence bundle collects what a run produced and how: the command, the code version, the seeds, the result files and their SHA-256 hashes. Each number it carries has an evidence label such as SIMULATED or MEASURED.',
    inputs: [
      { name: 'OmniSim outputs', type: 'spikes, traces, counts (JSON)' },
      { name: 'Target outputs', type: 'events and counters (JSON)' },
      { name: 'Run metadata', type: 'command, commit id, seeds, tool versions' },
    ],
    outputs: [
      { name: 'Bundle', type: 'folder + manifest (JSON) with SHA-256 per file' },
      { name: 'Agreement check', type: 'simulator vs target: matching spikes (count, %)' },
    ],
    why: 'A partner or reviewer can rerun a claim instead of trusting it. Numbers without a bundle are not published.',
    tier: 'CONCEPTUAL',
    status: 'Used internally for every reported result.',
  },
];

/** Directed edges between blocks (data flow). */
export const EDGES: [string, string, string][] = [
  ['model', 'nir', 'export'],
  ['nir', 'sim', 'graph'],
  ['nir', 'compiler', 'graph'],
  ['sim', 'compiler', 'checked'],
  ['compiler', 'fpga', 'config'],
  ['sim', 'evidence', 'reference'],
  ['fpga', 'evidence', 'measured'],
];

export const LANE_COLOR: Record<Lane, string> = {
  framework: 'var(--pf-framework)',
  sdk: 'var(--pf-sdk)',
  sim: 'var(--pf-sim)',
  fpga: 'var(--pf-fpga)',
  evidence: 'var(--pf-evidence)',
};
