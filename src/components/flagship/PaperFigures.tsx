import { useMemo, useState } from 'react';

/* Fig. 1: sparse event stream vs fixed-rate samples. Fig. 2: LIF membrane trace. All SYNTHETIC. */

const PF_CSS = `.pf{margin:0}.pf-t{fill:var(--text-muted);font:11px var(--font-mono,monospace)}.pf-axis{stroke:var(--border-strong);stroke-width:1.5}.pf-tick{stroke:var(--text-muted);stroke-width:1.5}.pf-ev{stroke:var(--accent-teal);stroke-width:3}.pf-th{stroke:var(--signal-amber);stroke-dasharray:5 4;stroke-width:1.5}.pf-trace{stroke:var(--accent-text,var(--accent));stroke-width:2}.pf-spk{stroke:var(--accent-teal);stroke-width:2}.pf-refr{fill:var(--accent-teal);opacity:.12}.pf-ctl{display:flex;flex-wrap:wrap;gap:1rem;font-size:.85rem;margin:.9rem 0 .5rem}.pf-legend{display:flex;flex-wrap:wrap;gap:1.2rem;font-size:.78rem;color:var(--text-muted);margin:.4rem 0}.pf-legend i{display:inline-block;width:1.2rem;margin-right:.35rem;vertical-align:middle;border-top:2px solid var(--accent)}.pf-legend .legend-threshold{border-color:var(--signal-amber);border-top-style:dashed}.pf-legend .legend-refractory{height:.7rem;background:var(--accent-teal);opacity:.2;border:0}.pf figcaption{margin-top:.6rem;font-size:.92rem;color:var(--text-muted)}.pf figcaption strong,.pf figcaption em{color:var(--text)}.pf .mono{font-family:var(--font-mono,monospace)}`;
const EVENT_T = [0.04, 0.07, 0.08, 0.31, 0.33, 0.34, 0.36, 0.62, 0.9, 0.93];

export function TimelineFigure() {
  const x = (t: number) => 185 + t * 425;
  return (
    <figure className="pf">
      <svg viewBox="0 0 640 230" role="img" aria-labelledby="f1t f1d" width="100%">
        <title id="f1t">Fixed-rate samples versus sparse events on one time axis</title>
        <desc id="f1d">Top row: 20 evenly spaced samples every 50 milliseconds. Bottom row: 10 events clustered where the signal changes.</desc>
        <text x="8" y="40" className="pf-t">Fixed clock · 20 samples</text>
        <line x1="185" y1="60" x2="610" y2="60" className="pf-axis" />
        {Array.from({ length: 20 }, (_, i) => <line key={i} x1={x((i + 1) / 20)} y1="44" x2={x((i + 1) / 20)} y2="76" className="pf-tick" />)}
        <text x="8" y="130" className="pf-t">Sparse events · 10</text>
        <line x1="185" y1="150" x2="610" y2="150" className="pf-axis" />
        {EVENT_T.map((t, i) => <line key={i} x1={x(t)} y1="120" x2={x(t)} y2="150" className="pf-ev" />)}
        <text x="185" y="190" className="pf-t">0</text><text x="395" y="190" className="pf-t">0.5</text><text x="600" y="190" className="pf-t">1.0</text>
        <text x="397" y="220" textAnchor="middle" className="pf-t">time (s, synthetic)</text>
      </svg>
      <figcaption><strong>Fig. 1. Sparse events versus a fixed-rate stream.</strong> Both rows describe one signal over one second: 20 samples spaced 50 ms apart, and 10 timestamped events clustered around changes. The horizontal axis is time in seconds; the row labels distinguish fixed samples from event marks. <em>SYNTHETIC, deterministic hand-built example.</em> Hardware takeaway: event traffic can concentrate around activity, while fixed-rate traffic follows the sampling schedule.</figcaption>
      <style>{PF_CSS}</style>
    </figure>
  );
}

function lif(leak: number, drive: number) {
  const dt = 1, vth = 1, vreset = 0, refr = 6;
  const v: number[] = []; const spikes: number[] = [];
  let m = 0, r = 0;
  for (let k = 0; k < 160; k++) {
    const input = k > 10 && k < 140 && (k % 20 < 6) ? drive : 0; // bursts
    if (r > 0) { r--; m = vreset; } else { m = m * Math.exp(-dt * leak) + input; if (m >= vth) { spikes.push(k); m = vreset; r = refr; v.push(vth); continue; } }
    v.push(m);
  }
  return { v, spikes };
}

export function MembraneFigure() {
  const [leak, setLeak] = useState(0.06);
  const [drive, setDrive] = useState(0.22);
  const { v, spikes } = useMemo(() => lif(leak, drive), [leak, drive]);
  const X = (k: number) => 50 + (k / 159) * 560, Y = (val: number) => 170 - val * 120;
  return (
    <figure className="pf">
      <div className="pf-ctl">
        <label>Leak rate (1/step) <input type="range" min={0.01} max={0.3} step={0.01} value={leak} onChange={(e) => setLeak(+e.target.value)} /> <span className="mono">{leak.toFixed(2)}</span></label>
        <label>Input weight per event <input type="range" min={0.08} max={0.5} step={0.01} value={drive} onChange={(e) => setDrive(+e.target.value)} /> <span className="mono">{drive.toFixed(2)}</span></label>
      </div>
      <svg viewBox="0 0 640 210" width="100%" role="img" aria-label={`Membrane potential over 160 time steps with ${spikes.length} output spikes`}>
        <line x1="50" y1={Y(1)} x2="610" y2={Y(1)} className="pf-th" />
        <text x="54" y={Y(1) - 5} className="pf-t">threshold V_th = 1.0</text>
        <line x1="50" y1={Y(0)} x2="610" y2={Y(0)} className="pf-axis" />
        <text x="54" y={Y(0) + 14} className="pf-t">reset / rest = 0</text>
        <polyline fill="none" className="pf-trace" points={v.map((val, k) => `${X(k)},${Y(val)}`).join(' ')} />
        {spikes.map((k) => (
          <g key={k}><line x1={X(k)} y1={Y(1)} x2={X(k)} y2={20} className="pf-spk" /><rect x={X(k)} y={Y(1)} width={X(6) - X(0)} height={Y(0) - Y(1)} className="pf-refr" /></g>
        ))}
        <text x="300" y="206" className="pf-t">time (arbitrary steps)</text>
        <text x="4" y="20" className="pf-t">membrane potential (arb. units)</text>
      </svg>
      <div className="pf-legend"><span><i className="legend-trace"/> membrane potential</span><span><i className="legend-threshold"/> firing threshold</span><span><i className="legend-refractory"/> refractory interval</span></div>
      <figcaption><strong>Fig. 2. Leaky integrate-and-fire membrane trace.</strong> The horizontal axis is time in arbitrary model steps and the vertical axis is membrane potential in arbitrary units. The potential rises with each input event, decays by the leak between events, and fires at threshold; it then resets and ignores input during the shaded refractory interval. {spikes.length} output spikes at the shown settings. <em>SYNTHETIC, deterministic textbook dynamics; no MorphoNerva parameters.</em> Hardware takeaway: a neuron model needs state, threshold comparison and reset behaviour, whose implementation cost depends on its chosen numerical representation.</figcaption>
      <style>{PF_CSS}</style>
    </figure>
  );
}

export function OperatorConcepts() {
  const ops = [
    ['Integrate', 'Add the weight of an arriving event to the neuron state.'],
    ['Leak', 'Let state decay toward rest between events (exponential or linear).'],
    ['Threshold and reset', 'Emit a spike when state crosses a limit, then return to rest.'],
    ['Refractory period', 'Ignore input briefly after a spike, bounding the output rate.'],
    ['Event routing', 'Deliver each spike to the neurons that listen to it.'],
    ['Fixed-point quantisation', 'Store state and weights in few bits; check accuracy loss in simulation first.'],
  ];
  return (
    <div className="pf-ops">
      {ops.map(([n, d]) => <div key={n}><h3>{n}</h3><p>{d}</p></div>)}
      <style>{`.pf-ops{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.8rem}.pf-ops div{border:1px solid var(--border);border-radius:8px;padding:.8rem}.pf-ops h3{font-size:1rem;margin:0 0 .3rem}.pf-ops p{margin:0;font-size:.88rem;color:var(--text-muted)}`}</style>
    </div>
  );
}
