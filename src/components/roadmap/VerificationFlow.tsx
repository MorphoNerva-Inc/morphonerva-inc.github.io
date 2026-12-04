import { STATUS_AS_OF } from './phases';
import './roadmap.css';

/*
 * Roadmap Fig. 02: how evidence moves from one stage to the next. Static SVG (rendered at build
 * time, no island, no animation loop). Stage level only: no block names or internal sequence.
 */

type S = 'ref' | 'underway' | 'next' | 'waiting';
type N = { x: number; label: string[]; state: S; tip: string };

const Y = 120;
const W = 190;
const H = 70;
const NODES: N[] = [
  { x: 14, label: ['Reference model', '(Phase 1)'], state: 'ref', tip: 'Approved reference contract and golden model; baseline evidence in simulation.' },
  { x: 244, label: ['Block-level simulation', 'and verification'], state: 'underway', tip: 'Underway, against the reference model.' },
  { x: 474, label: ['Whole-core agreement', 'with the reference'], state: 'next', tip: 'The next gate for Phase 2.' },
  { x: 704, label: ['Board bring-up', '(Phase 3)'], state: 'waiting', tip: 'Awaits whole-core verification and board readiness.' },
];
const STATE_TEXT: Record<S, string> = { ref: 'baseline verified', underway: 'underway', next: 'next gate', waiting: 'waiting' };
const CLS: Record<S, string> = { ref: 'is-landed', underway: 'is-review', next: 'is-todo', waiting: 'is-todo' };

export default function VerificationFlow() {
  return (
    <figure className="fig vf">
      <div className="fig-body">
        <div className="rt-scroll" tabIndex={0} role="region" aria-label="Figure: stage-level evidence flow (scrolls sideways on narrow screens)">
          <svg viewBox="0 0 900 290" className="rt-svg" role="img" aria-label="Stage-level evidence flow: the reference model from Phase 1, then block-level simulation and verification (underway), then whole-core agreement with the reference (next gate), then board bring-up (waiting on whole-core verification and board readiness).">
            <defs>
              <pattern id="vf-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" className="rt-hatch-bg" />
                <line x1="0" y1="0" x2="0" y2="6" className="rt-hatch-line" />
              </pattern>
              <marker id="vf-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" className="rt-arrowhead" />
              </marker>
            </defs>
            <text x={14} y={40} className="rt-t rt-axis">Phase 1</text>
            <text x={244} y={40} className="rt-t rt-axis">Phase 2</text>
            <text x={704} y={40} className="rt-t rt-axis">Phase 3</text>
            <line x1={234} x2={234} y1={30} y2={240} className="rt-grid" />
            <line x1={694} x2={694} y1={30} y2={240} className="rt-grid" />
            {NODES.slice(0, -1).map((n, i) => (
              <path key={i} d={`M${n.x + W},${Y + H / 2} L${NODES[i + 1].x - 3},${Y + H / 2}`} className={`vf-edge${i === 2 ? ' is-gate' : ''}`} markerEnd="url(#vf-arrow)" />
            ))}
            <text x={(NODES[2].x + W + NODES[3].x) / 2} y={Y + H / 2 - 8} textAnchor="middle" className="rt-t rt-tick">gate</text>
            {NODES.map((n) => (
              <g key={n.x} className={`vf-node ${CLS[n.state]}`}>
                <title>{n.tip}</title>
                <rect x={n.x} y={Y} width={W} height={H} />
                {n.label.map((l, i) => (
                  <text key={l} x={n.x + 10} y={Y + 22 + i * 15} className="rt-t vf-label">{l}</text>
                ))}
                <text x={n.x + 10} y={Y + H - 9} className="rt-t vf-state">{STATE_TEXT[n.state]}</text>
              </g>
            ))}
            <path d={`M${NODES[0].x + W / 2},${Y + H} C${NODES[0].x + W / 2},250 ${NODES[2].x + W / 2},250 ${NODES[2].x + W / 2},${Y + H + 3}`} className="vf-edge" fill="none" markerEnd="url(#vf-arrow)" />
            <text x={250} y={262} className="rt-t rt-tick">the same reference model scores each stage</text>
          </svg>
        </div>
        <div className="rt-legend">
          <span><i className="rt-key is-reached" /> baseline verified</span>
          <span><i className="rt-key is-partial" /> underway</span>
          <span><i className="rt-key is-target" /> next gate, or waiting</span>
        </div>
      </div>
      <figcaption className="fig-cap">
        <span className="fig-title">How evidence moves from one stage to the next.</span> Every stage is scored against the same reference model
        from Phase 1. Phase 2 starts with block-level simulation and verification, which is underway now. Its gate is whole-core agreement: the
        assembled core must reproduce the reference model on the reference vectors. Board bring-up in Phase 3 waits on that gate and on board
        readiness. The x direction is dependency order, not time. Hover a stage for its state.
        <span className="fig-meta">
          <span>Evidence: status record, as of {STATUS_AS_OF}. Stage level only; “underway” means simulation, not hardware.</span>
        </span>
      </figcaption>
    </figure>
  );
}
