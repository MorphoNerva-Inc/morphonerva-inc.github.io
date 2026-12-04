import { useState } from 'react';
import { PHASES, STATUS_AS_OF, TIERS, type CellState, type PhaseStatus } from './phases';
import './roadmap.css';

/*
 * Roadmap Fig. 01: phase tracker. Columns are the four phases in dependency order; rows are the five
 * evidence tiers (strongest at the top). Each cell says whether that phase has reached that tier.
 * Hover, focus or tap a phase to open what is proven, what is next and the gate it must pass.
 * No animation loop: the only motion is a CSS pulse on the in-progress cell, off under reduced motion.
 * SSR renders the full matrix with Phase 2 open, so no-JS readers get the same figure.
 */

const VB_W = 900;
const PAD_L = 168;
const PAD_R = 16;
const COL_GAP = 26;
const COL_W = (VB_W - PAD_L - PAD_R - COL_GAP * (PHASES.length - 1)) / PHASES.length;
const HEAD_Y = 14;
const HEAD_H = 92;
const ROW_Y0 = HEAD_Y + HEAD_H + 30;
const ROW_H = 50;
const VB_H = ROW_Y0 + ROW_H * TIERS.length + 58;

const colX = (i: number) => PAD_L + i * (COL_W + COL_GAP);
// Strongest tier on top.
const rowY = (tierIdx: number) => ROW_Y0 + (TIERS.length - 1 - tierIdx) * ROW_H;

const STATUS_CLASS: Record<PhaseStatus, string> = {
  'Baseline verified': 'is-done',
  'In progress': 'is-progress',
  Blocked: 'is-blocked',
  'Not started': 'is-notstarted',
};

const CELL_TEXT: Record<CellState, string> = {
  reached: 'reached',
  partial: 'partly reached',
  target: 'next target',
  none: '',
};

function highestReached(cells: Record<string, CellState>): string {
  let best = 'none yet';
  TIERS.forEach((t) => { if (cells[t] === 'reached' || cells[t] === 'partial') best = cells[t] === 'partial' ? `${t} (partly)` : t; });
  return best;
}

export default function RoadmapTracker() {
  const [sel, setSel] = useState(1); // Phase 2 is the current frontier
  const p = PHASES[sel];

  return (
    <figure className="fig rt">
      <div className="fig-body">
        <div className="rt-top">
          <span className="rt-asof">Status as of {STATUS_AS_OF}, summarised from the engineering progress log</span>
          <span className="fig-label">Status record</span>
        </div>

        <div className="rt-scroll">
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="rt-svg" role="group" aria-label="Phase tracker: four phases against five evidence tiers">
          <defs>
            <pattern id="rt-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="rt-hatch-bg" />
              <line x1="0" y1="0" x2="0" y2="6" className="rt-hatch-line" />
            </pattern>
            <marker id="rt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="rt-arrowhead" />
            </marker>
          </defs>

          {/* y axis: tiers */}
          <text x={PAD_L - 12} y={ROW_Y0 - 10} textAnchor="end" className="rt-t rt-axis">Tier, stronger ↑</text>
          {TIERS.map((t, ti) => (
            <g key={t}>
              <line x1={PAD_L - 6} x2={VB_W - PAD_R} y1={rowY(ti) + ROW_H} y2={rowY(ti) + ROW_H} className="rt-grid" />
              <text x={PAD_L - 12} y={rowY(ti) + ROW_H / 2 + 4} textAnchor="end" className="rt-t rt-tier">
                {ti + 1}. {t}
              </text>
            </g>
          ))}
          <line x1={PAD_L - 6} x2={VB_W - PAD_R} y1={ROW_Y0} y2={ROW_Y0} className="rt-grid" />

          {/* dependency arrows between phases */}
          {PHASES.slice(0, -1).map((_, i) => (
            <line
              key={`d${i}`}
              x1={colX(i) + COL_W + 2}
              x2={colX(i + 1) - 3}
              y1={HEAD_Y + HEAD_H / 2}
              y2={HEAD_Y + HEAD_H / 2}
              className="rt-dep"
              markerEnd="url(#rt-arrow)"
            />
          ))}

          {PHASES.map((ph, i) => {
            const active = i === sel;
            return (
              <g key={ph.n}>
                {active && <rect x={colX(i) - 6} y={HEAD_Y - 6} width={COL_W + 12} height={VB_H - HEAD_Y - 40} className="rt-colhl" />}
                <g
                  className={`rt-head ${STATUS_CLASS[ph.status]}${active ? ' is-active' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={active}
                  aria-label={`Phase ${ph.n}: ${ph.name}. Status ${ph.status}. Highest evidence tier reached: ${highestReached(ph.cells)}.`}
                  onMouseEnter={() => setSel(i)}
                  onFocus={() => setSel(i)}
                  onClick={() => setSel(i)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i); } }}
                >
                  <rect x={colX(i)} y={HEAD_Y} width={COL_W} height={HEAD_H} className="rt-headbox" />
                  <text x={colX(i) + 10} y={HEAD_Y + 20} className="rt-t rt-phase">PHASE {ph.n}</text>
                  {ph.lines.map((l, li) => (
                    <text key={l} x={colX(i) + 10} y={HEAD_Y + 39 + li * 17} className="rt-t rt-pname">{l}</text>
                  ))}
                  <rect x={colX(i) + 10} y={HEAD_Y + 66} width={ph.status.length * 7.2 + 14} height={17} className="rt-badge" />
                  <text x={colX(i) + 17} y={HEAD_Y + 78} className="rt-t rt-badge-t">{ph.status}</text>
                </g>
                {TIERS.map((t, ti) => {
                  const st = ph.cells[t];
                  const x = colX(i) + 8;
                  const y = rowY(ti) + 8;
                  const w = COL_W - 16;
                  const h = ROW_H - 16;
                  if (st === 'none') return <circle key={t} cx={colX(i) + COL_W / 2} cy={rowY(ti) + ROW_H / 2} r={2} className="rt-none" />;
                  return (
                    <g key={t}>
                      <rect x={x} y={y} width={w} height={h} className={`rt-cell is-${st}${ph.status === 'In progress' && st === 'partial' ? ' rt-pulse' : ''}`} />
                      <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" className={`rt-t rt-cell-t is-${st}`}>{CELL_TEXT[st]}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          <text x={PAD_L + (VB_W - PAD_L - PAD_R) / 2} y={VB_H - 14} textAnchor="middle" className="rt-t rt-axis">
            Phase, in dependency order (each arrow is a gate the next phase waits on)
          </text>
        </svg>
        </div>

        <div className="rt-legend" aria-label="Legend">
          <span><i className="rt-key is-reached" /> reached: evidence exists at this tier</span>
          <span><i className="rt-key is-partial" /> partly reached: evidence at this tier is underway</span>
          <span><i className="rt-key is-target" /> next target for this phase</span>
          <span><i className="rt-key is-none" /> not yet</span>
        </div>

        <div className={`rt-detail ${STATUS_CLASS[p.status]}`} aria-live="polite">
          <div className="rt-detail-head">
            <h3>Phase {p.n} · {p.name}</h3>
            <span className="rt-status">{p.status}</span>
          </div>
          <p className="rt-note">{p.statusNote}</p>
          <div className="rt-cols">
            <div>
              <h4>What is proven</h4>
              <ul>
                {p.proven.map((it) => (
                  <li key={it.text}>{it.text}{it.label && <span className="rt-ev">{it.label}</span>}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4>What is next</h4>
              <ul>{p.next.map((it) => <li key={it.text}>{it.text}</li>)}</ul>
            </div>
          </div>
          <dl className="rt-facts">
            <div><dt>Highest tier reached</dt><dd>{highestReached(p.cells)}</dd></div>
            <div><dt>Next gate</dt><dd>{p.gate}</dd></div>
            <div><dt>Depends on</dt><dd>{p.dependsOn}</dd></div>
            <div><dt>When</dt><dd>{p.when}</dd></div>
          </dl>
        </div>
      </div>
      <figcaption className="fig-cap">
        <span className="fig-title">Where each phase stands on the evidence ladder.</span> Columns are the four phases in the order they depend on each other;
        rows are the five evidence tiers we use for every claim, from Simulation at the bottom to Deployed silicon at the top. A filled cell means that
        phase already has evidence at that tier, a hatched cell means evidence at that tier is underway but not complete, and a dashed cell is the tier the phase exists to reach.
        Phase 2 is the current frontier: block-level simulation and verification are underway, and the next gate is whole-core agreement with
        the reference model. Nothing has reached
        Synthesis, Board measurement or Deployed silicon yet. Hover, focus or tap a phase to read what is proven, what is next and the gate it must pass.
        <span className="fig-meta">
          <span>Evidence: status record, summarised from the engineering progress log as of {STATUS_AS_OF}</span>
          <span>No completion percentages. Dates are conditional on gates.</span>
        </span>
      </figcaption>
    </figure>
  );
}
