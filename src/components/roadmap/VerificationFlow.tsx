import { STATUS_AS_OF } from './phases';
import './roadmap.css';

/*
 * Roadmap Fig. 02: how Phase 2 earns its evidence. Static SVG (rendered at build time, no island,
 * no animation loop). Every block is compared with the same golden model before it joins the core.
 * Node states come from the engineering progress log in public wording.
 */

type S = 'landed' | 'review' | 'todo';
type N = { id: string; x: number; y: number; w: number; label: string[]; state: S | 'ref'; tip: string };

const NODES: N[] = [
  { id: 'gm', x: 20, y: 150, w: 150, label: ['Golden model', '(Phase 1, frozen)'], state: 'ref', tip: 'Integer reference model of the v1 contract. Every block is scored against it.' },
  { id: 'nr', x: 240, y: 40, w: 180, label: ['Neuron block'], state: 'landed', tip: 'Matches the golden model in RTL simulation.' },
  { id: 'sa', x: 240, y: 110, w: 180, label: ['Scheduler and', 'processing array'], state: 'landed', tip: 'Bit-exact with the golden model on the v1 contract in RTL simulation.' },
  { id: 'mem', x: 240, y: 190, w: 180, label: ['Memories, event I/O,', 'control registers'], state: 'review', tip: 'In review, each with its own scoreboard.' },
  { id: 'fm', x: 240, y: 270, w: 180, label: ['Formal properties', '(product core)'], state: 'todo', tip: 'Not started on the product core.' },
  { id: 'top', x: 490, y: 130, w: 150, label: ['Top-level core'], state: 'todo', tip: 'Assembled from the verified blocks. Not started.' },
  { id: 'conf', x: 490, y: 230, w: 150, label: ['Core conformance', 'on golden vectors'], state: 'todo', tip: 'The gate for Phase 2. Not started.' },
  { id: 'p3', x: 710, y: 180, w: 170, label: ['Phase 3: vendor', 'synthesis on a board'], state: 'todo', tip: 'Blocked until conformance passes and a board is selected.' },
];
const H = 52;
const byId = (id: string) => NODES.find((n) => n.id === id)!;
const EDGES: [string, string, string?][] = [
  ['gm', 'nr', 'scoreboard'], ['gm', 'sa'], ['gm', 'mem'], ['gm', 'fm'],
  ['nr', 'top'], ['sa', 'top'], ['mem', 'top'],
  ['top', 'conf'], ['fm', 'conf'], ['gm', 'conf'],
  ['conf', 'p3', 'gate'],
];
const STATE_TEXT: Record<N['state'], string> = { ref: 'reference', landed: 'landed · simulated', review: 'in review', todo: 'not started' };

export default function VerificationFlow() {
  return (
    <figure className="fig vf">
      <div className="fig-body">
        <div className="rt-scroll" tabIndex={0} role="region" aria-label="Figure: Phase 2 verification flow (scrolls sideways on narrow screens)">
        <svg viewBox="0 0 900 360" className="rt-svg" role="img" aria-label="Phase 2 verification flow. The golden model scores every block. Neuron block and scheduler with processing array have landed and match in simulation. Memories, event input and output and control registers are in review. Formal properties, the top-level core and core conformance have not started. Phase 3 synthesis waits on conformance.">
          <defs>
            <pattern id="vf-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="rt-hatch-bg" />
              <line x1="0" y1="0" x2="0" y2="6" className="rt-hatch-line" />
            </pattern>
            <marker id="vf-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="rt-arrowhead" />
            </marker>
          </defs>
          {EDGES.map(([a, b, lab]) => {
            const A = byId(a); const B = byId(b);
            const x1 = A.x + A.w; const y1 = A.y + H / 2; const x2 = B.x - 3; const y2 = B.y + H / 2;
            const mx = (x1 + x2) / 2;
            const d = a === 'gm' && b === 'conf'
              ? `M${A.x + A.w / 2},${A.y + H} C${A.x + A.w / 2},340 ${B.x + B.w / 2},345 ${B.x + B.w / 2},${B.y + H + 3}`
              : `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
            return (
              <g key={`${a}-${b}`}>
                <path d={d} className={`vf-edge${b === 'p3' ? ' is-gate' : ''}`} fill="none" markerEnd="url(#vf-arrow)" />
                {lab && <text x={mx} y={Math.min(y1, y2) - 6} textAnchor="middle" className="rt-t rt-tick">{lab}</text>}
              </g>
            );
          })}
          <text x={300} y={352} className="rt-t rt-tick">every block and the whole core are compared with the same golden vectors</text>
          {NODES.map((n) => (
            <g key={n.id} className={`vf-node is-${n.state}`}>
              <title>{n.tip}</title>
              <rect x={n.x} y={n.y} width={n.w} height={H} />
              {n.label.map((l, i) => (
                <text key={l} x={n.x + 10} y={n.y + 18 + i * 14} className="rt-t vf-label">{l}</text>
              ))}
              <text x={n.x + 10} y={n.y + H - 6} className="rt-t vf-state">{STATE_TEXT[n.state]}</text>
            </g>
          ))}
          <text x={240} y={22} className="rt-t rt-axis">Block RTL (each with a scoreboard)</text>
          <text x={490} y={112} className="rt-t rt-axis">Integration</text>
          <text x={710} y={162} className="rt-t rt-axis">Next phase</text>
        </svg>
        </div>
        <div className="rt-legend">
          <span><i className="rt-key is-reached" /> landed: matches the golden model in RTL simulation</span>
          <span><i className="rt-key is-partial" /> in review</span>
          <span><i className="rt-key is-target" /> not started</span>
        </div>
      </div>
      <figcaption className="fig-cap">
        <span className="fig-title">How Phase 2 earns its evidence.</span> Each hardware block is written in SystemVerilog and must reproduce the
        golden model before it may join the core: a cocotb scoreboard replays the same inputs through both and fails on any difference. Two blocks
        have passed that check in RTL simulation; the memory, event input and output and control-register blocks are in review. The arrows show
        what waits on what: the top-level core needs all blocks, conformance needs the core, and Phase 3 synthesis on a board needs conformance.
        The x direction is dependency order, not time. Hover a block for its state.
        <span className="fig-meta">
          <span>Evidence: status record, as of {STATUS_AS_OF}. “Landed” means simulated agreement, not hardware.</span>
          <span>Block names are generic; no internal design detail is shown.</span>
        </span>
      </figcaption>
    </figure>
  );
}
