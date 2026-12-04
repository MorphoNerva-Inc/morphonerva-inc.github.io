import { useState } from 'react';
import { BLOCKS, EDGES, LANES, LANE_COLOR, type Block } from './blocks';
import './platform.css';

/*
 * Fig. 1: explorable platform block diagram (CONCEPTUAL). Static 2D SVG, no animation loop.
 * Progressive disclosure: name on the diagram → one-line gist on hover/focus →
 * what / why on select → typed inputs and outputs, placement and evidence on expand.
 */

const W = 1080;
const H = 430;
const M = { l: 150, r: 18, t: 18, b: 64 };
const COLS = 6;
const colW = (W - M.l - M.r) / COLS;
const rowH = (H - M.t - M.b) / LANES.length;
const BW = 140;
const BH = 46;

const laneIndex = (b: Block) => LANES.findIndex((l) => l.id === b.lane);
const cx = (b: Block) => M.l + colW * (b.step - 0.5);
const cy = (b: Block) => M.t + rowH * (laneIndex(b) + 0.5);
const byId = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));

/*
 * Orthogonal routing. 'h': straight across one lane. 'hv': leave the right side, turn
 * into the target's top or bottom. 'vh': leave the bottom, turn into the target's left side.
 * `sx` / `ex` shift the start / end along the block edge so ports do not overlap.
 */
const ROUTES: Record<string, { kind: 'h' | 'hv' | 'vh'; sx?: number; ex?: number }> = {
  'model-nir': { kind: 'hv' },
  'nir-sim': { kind: 'vh' },
  'nir-compiler': { kind: 'h' },
  'sim-compiler': { kind: 'hv', ex: -0.25 },
  'compiler-fpga': { kind: 'vh', sx: 0.2 },
  'sim-evidence': { kind: 'vh' },
  'fpga-evidence': { kind: 'hv' },
};

function edgePath(a: Block, b: Block) {
  const r = ROUTES[`${a.id}-${b.id}`] ?? { kind: 'h' };
  const ax = cx(a), ay = cy(a), bx = cx(b), by = cy(b);
  const down = by > ay;
  if (r.kind === 'h') {
    const x1 = ax + BW / 2, x2 = bx - BW / 2 - 2;
    return { d: `M${x1},${ay} H${x2}`, lx: (x1 + x2) / 2, ly: ay - 6, anchor: 'middle' as const };
  }
  if (r.kind === 'hv') {
    const x1 = ax + BW / 2, xe = bx + (r.ex ?? 0) * BW;
    const y2 = down ? by - BH / 2 - 2 : by + BH / 2 + 2;
    return { d: `M${x1},${ay} H${xe} V${y2}`, lx: x1 + 4, ly: ay - 6, anchor: 'start' as const };
  }
  const xs = ax + (r.sx ?? 0) * BW, x2 = bx - BW / 2 - 2;
  return { d: `M${xs},${ay + BH / 2} V${by} H${x2}`, lx: (xs + x2) / 2, ly: by - 6, anchor: 'middle' as const };
}

export function goToExampleStep(step: number) {
  window.dispatchEvent(new CustomEvent('pf:step', { detail: step }));
  document.getElementById('fig-2')?.scrollIntoView({ block: 'start' });
}

export default function PlatformExplorer() {
  const [selected, setSelected] = useState('sim');
  const [hover, setHover] = useState<string | null>(null);
  const sel = byId[selected];
  const hint = byId[hover ?? selected];
  const linked = (from: string, to: string) => from === selected || to === selected;

  return (
    <figure className="instrument-panel pf-figure" id="fig-1" data-measure-figure>
      <div className="panel-head">
        <span>FIG. 1 · PLATFORM BLOCKS · SELECT A BLOCK</span>
        <span className="evidence-tag">CONCEPTUAL</span>
      </div>

      <div className="pf-diagram-wrap">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="pf-diagram"
          role="group"
          aria-label="Platform block diagram. Six blocks placed by pipeline step and by where they run."
        >
          <defs>
            <marker id="pf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--pf-edge)" />
            </marker>
            <marker id="pf-arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--text)" />
            </marker>
          </defs>

          {/* lanes = y axis: where it sits */}
          {LANES.map((l, i) => (
            <g key={l.id}>
              <rect x={M.l} y={M.t + rowH * i + 3} width={W - M.l - M.r} height={rowH - 6} rx={6} className="pf-lane" />
              <rect x={M.l} y={M.t + rowH * i + 3} width={4} height={rowH - 6} fill={LANE_COLOR[l.id]} />
              <text x={M.l - 10} y={M.t + rowH * (i + 0.5)} className="pf-axis-text" textAnchor="end" dominantBaseline="middle">
                {l.short}
              </text>
            </g>
          ))}
          <text transform={`translate(18 ${M.t + (H - M.t - M.b) / 2}) rotate(-90)`} className="pf-axis-title" textAnchor="middle">
            Where it sits (layer)
          </text>

          {/* x axis: pipeline step */}
          <line x1={M.l} x2={W - M.r} y1={H - M.b + 4} y2={H - M.b + 4} className="pf-axis-line" />
          {Array.from({ length: COLS }, (_, i) => (
            <g key={i}>
              <line x1={M.l + colW * (i + 0.5)} x2={M.l + colW * (i + 0.5)} y1={H - M.b + 4} y2={H - M.b + 9} className="pf-axis-line" />
              <text x={M.l + colW * (i + 0.5)} y={H - M.b + 24} className="pf-axis-text" textAnchor="middle">{i + 1}</text>
            </g>
          ))}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 12} className="pf-axis-title" textAnchor="middle">
            Pipeline step (order data passes through, 1 → 6)
          </text>

          {/* edges */}
          {EDGES.map(([f, t, label]) => {
            const p = edgePath(byId[f], byId[t]);
            const on = linked(f, t);
            return (
              <g key={`${f}-${t}`} className={on ? 'pf-edge is-on' : 'pf-edge'}>
                <path d={p.d} markerEnd={on ? 'url(#pf-arrow-on)' : 'url(#pf-arrow)'} />
                <text x={p.lx} y={p.ly} textAnchor={p.anchor} className="pf-edge-label">{label}</text>
              </g>
            );
          })}

          {/* blocks */}
          {BLOCKS.map((b) => {
            const isSel = b.id === selected;
            return (
              <g
                key={b.id}
                className={`pf-block${isSel ? ' is-selected' : ''}`}
                transform={`translate(${cx(b) - BW / 2} ${cy(b) - BH / 2})`}
                tabIndex={0}
                role="button"
                aria-pressed={isSel}
                aria-label={`Step ${b.step}, ${b.name}: ${b.gist}`}
                onClick={() => setSelected(b.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(b.id); }
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const next = BLOCKS[(BLOCKS.indexOf(b) + (e.key === 'ArrowRight' ? 1 : BLOCKS.length - 1)) % BLOCKS.length];
                    setSelected(next.id);
                    (e.currentTarget.parentNode?.querySelector(`[data-block="${next.id}"]`) as SVGGElement | null)?.focus();
                  }
                }}
                onMouseEnter={() => setHover(b.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(b.id)}
                onBlur={() => setHover(null)}
                data-block={b.id}
              >
                <rect width={BW} height={BH} rx={7} className="pf-block-box" style={{ stroke: LANE_COLOR[b.lane] }} />
                <rect width={BW} height={5} rx={2} fill={LANE_COLOR[b.lane]} />
                <text x={10} y={23} className="pf-block-name">{b.name}</text>
                <text x={10} y={38} className="pf-block-sub">{String(b.step).padStart(2, '0')} · {LANES[laneIndex(b)].short}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="pf-hint" aria-live="polite">
        <strong>{hint.name}.</strong> {hint.gist}{' '}
        <span className="pf-hint-key">{hover && hover !== selected ? 'Click or press Enter for details.' : 'Arrow keys move between blocks.'}</span>
      </p>

      <div className="pf-legend" aria-label="Legend">
        {LANES.map((l) => (
          <span key={l.id}><i style={{ background: LANE_COLOR[l.id] }} />{l.label}</span>
        ))}
        <span><i className="pf-legend-edge" />data passed (label = what)</span>
        <span><i className="pf-legend-edge is-on" />linked to selected block</span>
      </div>

      <section className="pf-detail" aria-live="polite" aria-labelledby="pf-detail-title">
        <div className="pf-detail-head">
          <span className="pf-detail-step" style={{ background: LANE_COLOR[sel.lane] }}>{String(sel.step).padStart(2, '0')}</span>
          <h3 id="pf-detail-title">{sel.name}</h3>
          <span className="evidence-tag">{sel.tier}</span>
        </div>
        <p className="pf-detail-what">{sel.what}</p>
        <p className="pf-detail-why"><strong>Why it matters.</strong> {sel.why}</p>
        <details className="pf-more">
          <summary>Inputs and outputs <span>{sel.inputs.length} in · {sel.outputs.length} out</span></summary>
          <div className="pf-io">
            <div>
              <h4>Inputs</h4>
              <ul>{sel.inputs.map((p) => <li key={p.name}><strong>{p.name}</strong><code>{p.type}</code></li>)}</ul>
            </div>
            <div>
              <h4>Outputs</h4>
              <ul>{sel.outputs.map((p) => <li key={p.name}><strong>{p.name}</strong><code>{p.type}</code></li>)}</ul>
            </div>
          </div>
        </details>
        <details className="pf-more">
          <summary>Where it sits and evidence <span>{LANES[laneIndex(sel)].short} · {sel.tier}</span></summary>
          <dl className="pf-dl">
            <dt>Layer</dt><dd>{LANES[laneIndex(sel)].label}</dd>
            <dt>Evidence tier</dt><dd>{sel.tier}: a public, block-level description, not a specification.</dd>
            <dt>Status</dt><dd>{sel.status}</dd>
          </dl>
        </details>
        <button type="button" className="btn-ghost pf-jump pf-needs-js" onClick={() => goToExampleStep(sel.step)}>
          See step {sel.step} in the worked example (Fig. 2) ↓
        </button>
      </section>

      <figcaption className="figure-caption pf-caption">
        <strong>Fig. 1. The MorphoNerva platform as six blocks.</strong> Each block is placed by the order data passes
        through it (horizontal) and by the layer it runs in (vertical): your training framework, OmniSDK, the OmniSim
        simulator, the FPGA prototype target, and the evidence bundle that records every result. A model leaves the
        framework once, as an open NIR graph; that single file feeds both the simulator and the compiler, and the
        evidence bundle compares what the two produce. Select a block to see its typed inputs and outputs. Evidence:
        CONCEPTUAL; public block-level architecture, not a hardware or compiler specification.
      </figcaption>
    </figure>
  );
}
