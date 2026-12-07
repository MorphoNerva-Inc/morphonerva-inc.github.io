import { useEffect, useMemo, useRef, useState } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * LayeredNetworkFigure — Website v3.3, Technology.
 * A small 8-6-3 leaky integrate-and-fire network with a toy moving stimulus. Every number on
 * screen comes from the simulation below (deterministic, fixed weights, no randomness at run time).
 * TOY MODEL: unitless membrane values, leak factor and threshold chosen for teaching.
 * It is not a MorphoNerva numerical contract, quantisation format or measured result.
 */

const N_IN = 8, N_HID = 6, N_OUT = 3, T = 120;
const LEAK = 0.88, THRESH = 1.0, REFRAC = 2;

const hash = (n: number) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

interface Result { inSp: number[][]; hidV: number[][]; hidSp: number[][]; outV: number[][]; outSp: number[][]; w1: number[][]; w2: number[][]; }

function simulate(): Result {
  // fixed weights: hidden neuron h prefers a small neighbourhood of inputs (semantic routing: position -> neuron)
  const w1 = Array.from({ length: N_HID }, (_, h) => Array.from({ length: N_IN }, (_, i) => {
    const centre = (h / (N_HID - 1)) * (N_IN - 1); const d = Math.abs(i - centre);
    return d < 1.2 ? 0.62 : d < 2.2 ? 0.22 : -0.04;
  }));
  // output o reads the hidden neurons of one third of the array (left / middle / right)
  const w2 = Array.from({ length: N_OUT }, (_, o) => Array.from({ length: N_HID }, (_, h) => {
    const g = Math.min(N_OUT - 1, Math.floor((h / N_HID) * N_OUT)); return g === o ? 0.55 : -0.05;
  }));
  const inSp = Array.from({ length: T }, () => new Array(N_IN).fill(0));
  const hidV = Array.from({ length: T }, () => new Array(N_HID).fill(0));
  const hidSp = Array.from({ length: T }, () => new Array(N_HID).fill(0));
  const outV = Array.from({ length: T }, () => new Array(N_OUT).fill(0));
  const outSp = Array.from({ length: T }, () => new Array(N_OUT).fill(0));
  let vh = new Array(N_HID).fill(0), vo = new Array(N_OUT).fill(0);
  const rh = new Array(N_HID).fill(0), ro = new Array(N_OUT).fill(0);
  for (let t = 0; t < T; t++) {
    // stimulus: a bright edge sweeps left to right once, with sparse background noise
    const pos = (t / T) * (N_IN + 2) - 1;
    for (let i = 0; i < N_IN; i++) {
      const near = Math.abs(i - pos) < 1.1;
      inSp[t][i] = (near && hash(t * 13 + i) < 0.7) || hash(t * 7 + i * 31 + 5) < 0.015 ? 1 : 0;
    }
    const prevHid = t > 0 ? hidSp[t - 1] : new Array(N_HID).fill(0);
    for (let h = 0; h < N_HID; h++) {
      vh[h] *= LEAK;
      for (let i = 0; i < N_IN; i++) vh[h] += w1[h][i] * inSp[t][i];
      if (rh[h] > 0) { rh[h]--; vh[h] = 0; }
      else if (vh[h] >= THRESH) { hidSp[t][h] = 1; vh[h] = 0; rh[h] = REFRAC; }
      hidV[t][h] = vh[h];
    }
    for (let o = 0; o < N_OUT; o++) {
      vo[o] *= LEAK;
      for (let h = 0; h < N_HID; h++) vo[o] += w2[o][h] * prevHid[h];
      if (ro[o] > 0) { ro[o]--; vo[o] = 0; }
      else if (vo[o] >= THRESH) { outSp[t][o] = 1; vo[o] = 0; ro[o] = REFRAC; }
      outV[t][o] = vo[o];
    }
  }
  return { inSp, hidV, hidSp, outV, outSp, w1, w2 };
}

type Sel = { layer: 'hid' | 'out'; idx: number };
const W = 400, H = 280;
const X = { in: 50, hid: 200, out: 350 };
const nodeY = (n: number, i: number) => 40 + ((i + 0.5) / n) * (H - 80);

export default function LayeredNetworkFigure() {
  const root = useRef<HTMLElement>(null);
  const focused = useMotionFocus(root);
  const r = useMemo(simulate, []);
  const [t, setT] = useState(0);
  const [running, setRunning] = useState(false);
  const [sel, setSel] = useState<Sel>({ layer: 'hid', idx: 2 });

  useEffect(() => {
    if (!running || !focused) return;
    const id = window.setInterval(() => setT((x) => (x + 1 >= T ? 0 : x + 1)), 90);
    return () => window.clearInterval(id);
  }, [running, focused]);

  const total = {
    inp: r.inSp.flat().reduce((a, b) => a + b, 0),
    hid: r.hidSp.flat().reduce((a, b) => a + b, 0),
    out: r.outSp.flat().reduce((a, b) => a + b, 0),
  };
  const outCounts = [0, 1, 2].map((o) => r.outSp.reduce((a, row) => a + row[o], 0));
  const firstSpike = [0, 1, 2].map((o) => r.outSp.findIndex((row) => row[o] === 1) + 1);
  const ordered = firstSpike.every((v) => v > 0) && firstSpike[0] < firstSpike[1] && firstSpike[1] < firstSpike[2];
  const trace = sel.layer === 'hid' ? r.hidV.map((row) => row[sel.idx]) : r.outV.map((row) => row[sel.idx]);
  const spikes = sel.layer === 'hid' ? r.hidSp.map((row) => row[sel.idx]) : r.outSp.map((row) => row[sel.idx]);

  // raster geometry
  const RW = 760, RH = 170, rowsN = N_IN + N_HID + N_OUT, rowH = (RH - 20) / rowsN;
  const tx = (k: number) => 40 + (k / T) * (RW - 60);
  const raster: { x: number; y: number; c: string }[] = [];
  for (let k = 0; k < T; k++) {
    for (let i = 0; i < N_IN; i++) if (r.inSp[k][i]) raster.push({ x: tx(k), y: 10 + i * rowH, c: 'in' });
    for (let h = 0; h < N_HID; h++) if (r.hidSp[k][h]) raster.push({ x: tx(k), y: 10 + (N_IN + h) * rowH, c: 'hid' });
    for (let o = 0; o < N_OUT; o++) if (r.outSp[k][o]) raster.push({ x: tx(k), y: 10 + (N_IN + N_HID + o) * rowH, c: 'out' });
  }
  const tracePath = trace.map((v, k) => `${k ? 'L' : 'M'}${tx(k).toFixed(1)},${(100 - Math.max(0, Math.min(v, 1.3)) / 1.3 * 80).toFixed(1)}`).join('');

  const fillFor = (v: number, sp: number) => sp ? 'var(--ln-spike)' : `color-mix(in srgb, var(--ln-v) ${Math.round(Math.max(0, Math.min(v, 1)) * 70)}%, var(--ln-bg))`;

  return (
    <figure className="ln" ref={root} aria-labelledby="ln-cap">
      <div className="ln__head"><strong>Fig. 2b. A small layered network, step by step</strong><span className="ln__badge">TOY MODEL · SYNTHETIC INPUT · step {t + 1} / {T}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ln__net" role="group" aria-label="Network with 8 input channels, 6 hidden neurons and 3 output neurons. Click a neuron to inspect it.">
        {r.w1.map((row, h) => row.map((w, i) => w > 0.2 ? <line key={`a${h}-${i}`} x1={X.in} y1={nodeY(N_IN, i)} x2={X.hid} y2={nodeY(N_HID, h)} className="ln__edge" style={{ opacity: w > 0.5 ? 0.55 : 0.2 }} /> : null))}
        {r.w2.map((row, o) => row.map((w, h) => w > 0.2 ? <line key={`b${o}-${h}`} x1={X.hid} y1={nodeY(N_HID, h)} x2={X.out} y2={nodeY(N_OUT, o)} className="ln__edge" style={{ opacity: 0.45 }} /> : null))}
        {Array.from({ length: N_IN }, (_, i) => <circle key={`i${i}`} cx={X.in} cy={nodeY(N_IN, i)} r={9} className={`ln__n ${r.inSp[t][i] ? 'is-spike' : ''}`} />)}
        {Array.from({ length: N_HID }, (_, h) => (
          <circle key={`h${h}`} cx={X.hid} cy={nodeY(N_HID, h)} r={12} tabIndex={0} role="button" aria-label={`Hidden neuron ${h + 1}`} aria-pressed={sel.layer === 'hid' && sel.idx === h}
            className={`ln__n ln__sel ${sel.layer === 'hid' && sel.idx === h ? 'is-sel' : ''}`} style={{ fill: fillFor(r.hidV[t][h], r.hidSp[t][h]) }}
            onClick={() => setSel({ layer: 'hid', idx: h })} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel({ layer: 'hid', idx: h })} />
        ))}
        {Array.from({ length: N_OUT }, (_, o) => (
          <circle key={`o${o}`} cx={X.out} cy={nodeY(N_OUT, o)} r={14} tabIndex={0} role="button" aria-label={`Output neuron ${o + 1}`} aria-pressed={sel.layer === 'out' && sel.idx === o}
            className={`ln__n ln__sel ${sel.layer === 'out' && sel.idx === o ? 'is-sel' : ''}`} style={{ fill: fillFor(r.outV[t][o], r.outSp[t][o]) }}
            onClick={() => setSel({ layer: 'out', idx: o })} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel({ layer: 'out', idx: o })} />
        ))}
        <text x={X.in} y={20} className="ln__lab" textAnchor="middle">input channels</text>
        <text x={X.hid} y={20} className="ln__lab" textAnchor="middle">hidden</text>
        <text x={X.out} y={20} className="ln__lab" textAnchor="middle">output</text>
      </svg>
      <p className="ln__sel-info" role="status">Selected: {sel.layer === 'hid' ? 'hidden' : 'output'} neuron {sel.idx + 1} · membrane value now {trace[t].toFixed(2)}{trace[t] < 0 ? ' (inhibited; drawn at 0)' : ''}, threshold {THRESH.toFixed(2)} · spikes so far {spikes.slice(0, t + 1).reduce((a, b) => a + b, 0)}</p>
      <svg viewBox={`0 0 ${RW} ${RH + 120}`} className="ln__rast" role="img" aria-label="Spike raster of all neurons and membrane trace of the selected neuron over time">
        {Array.from({ length: rowsN }, (_, k) => <line key={k} x1={40} x2={RW - 20} y1={10 + k * rowH} y2={10 + k * rowH} className="ln__grid" />)}
        {raster.map((p, k) => <circle key={k} cx={p.x} cy={p.y} r={1.6} className={`ln__dot ln__dot--${p.c}`} />)}
        <text x={4} y={10 + 3.5 * rowH} className="ln__sm">in</text>
        <text x={4} y={10 + (N_IN + 3) * rowH} className="ln__sm">hid</text>
        <text x={4} y={10 + (N_IN + N_HID + 1) * rowH} className="ln__sm">out</text>
        <line x1={tx(t)} x2={tx(t)} y1={4} y2={RH} className="ln__cursor" />
        <g transform={`translate(0,${RH + 10})`}>
          <text x={4} y={14} className="ln__sm">membrane</text>
          <line x1={40} x2={RW - 20} y1={100 - 80 / 1.3 * THRESH} y2={100 - 80 / 1.3 * THRESH} className="ln__thr" />
          <path d={tracePath} className="ln__trace" />
          <line x1={tx(t)} x2={tx(t)} y1={10} y2={104} className="ln__cursor" />
          <text x={RW - 20} y={118} className="ln__sm" textAnchor="end">time step (toy units, 1 to {T})</text>
        </g>
      </svg>
      <div className="ln__controls">
        <button type="button" className="btn-ghost" onClick={() => setRunning((v) => !v)} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
        <button type="button" className="btn-ghost" onClick={() => { setRunning(false); setT((x) => Math.max(0, x - 1)); }}>Step back</button>
        <button type="button" className="btn-ghost" onClick={() => { setRunning(false); setT((x) => Math.min(T - 1, x + 1)); }}>Step</button>
        <button type="button" className="btn-ghost" onClick={() => { setRunning(false); setT(0); }}>Reset</button>
        <label className="ln__scrub">Time <input type="range" min={0} max={T - 1} value={t} onChange={(e) => { setRunning(false); setT(Number(e.target.value)); }} aria-label="Time step" /></label>
      </div>
      <ul className="ln__legend"><li><i className="ln__sw ln__sw--spike" />spike this step</li><li><i className="ln__sw ln__sw--v" />membrane charge (brighter = closer to threshold)</li><li>blue dots: input spikes · green: hidden · amber: output</li></ul>
      <p className="ln__sum" role="status">Summary of the whole run: {total.inp} input spikes → {total.hid} hidden spikes → {total.out} output spikes. A bright edge sweeps across the inputs from left to right and hidden neurons respond to nearby inputs. Output neurons (left / middle / right third) spike {outCounts.join(' / ')} times, first at step {firstSpike.map((v) => (v > 0 ? v : 'never')).join(' / ')}{ordered ? ', in left-to-right order, so spike timing follows the edge.' : '.'}</p>
      <figcaption id="ln-cap">Toy 8-6-3 network with fixed weights (a few are inhibitory, so a membrane value can dip below zero; the trace and node shading show those moments at zero), leak factor {LEAK}, threshold {THRESH} and a {REFRAC}-step refractory period; all values unitless and synthetic. This illustrates how spikes, membrane state and routing relate; it is not a MorphoNerva numerical contract, a quantisation scheme or a measurement. <em>Hardware takeaway: most neurons are silent most of the time, so work follows spikes rather than a clock tick over every neuron.</em></figcaption>
      <style>{`
        .ln{--ln-bg:var(--bg,#fff);--ln-v:#14b8a6;--ln-spike:#f59e0b;margin:2.4rem 0 1.6rem}
        .ln__head{display:flex;flex-wrap:wrap;gap:.5rem 1rem;justify-content:space-between;align-items:baseline;margin-bottom:.5rem}
        .ln__badge{font:600 .7rem var(--font-mono,monospace);color:var(--text-muted);border:1px solid var(--border);padding:.15rem .5rem;border-radius:4px}
        .ln svg{width:100%;height:auto;display:block;border:1px solid var(--border);border-radius:10px;background:var(--surface-subtle);margin-bottom:.5rem}
        .ln__edge{stroke:var(--text-muted);stroke-width:1}
        .ln__n{fill:var(--ln-bg);stroke:var(--text-muted);stroke-width:1.5}
        .ln__n.is-spike{fill:#38bdf8;stroke:#0284c7}
        .ln__sel{cursor:pointer}.ln__sel.is-sel{stroke:var(--text);stroke-width:3}
        .ln__sel:focus-visible{outline:2px solid var(--text);outline-offset:2px}
        .ln__lab{fill:var(--text);font:600 12px var(--font-mono,monospace)}
        .ln__sm{fill:var(--text-muted);font:11px var(--font-mono,monospace)}
        .ln__grid{stroke:var(--border);stroke-width:.5}
        .ln__dot--in{fill:#0284c7}.ln__dot--hid{fill:#059669}.ln__dot--out{fill:#d97706}
        .ln__trace{fill:none;stroke:var(--text);stroke-width:1.5}
        .ln__thr{stroke:#d97706;stroke-dasharray:4 3;stroke-width:1}
        .ln__cursor{stroke:var(--text);stroke-width:1;opacity:.6}
        .ln__controls{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
        .ln__scrub{display:flex;gap:.5rem;align-items:center;font-size:.85rem;color:var(--text-muted);flex:1;min-width:180px}.ln__scrub input{flex:1}
        .ln__sel-info{font:12px var(--font-mono,monospace);color:var(--text);margin:.2rem 0 .5rem}
        .ln__net{max-width:560px}
        .ln__legend{display:flex;flex-wrap:wrap;gap:.3rem 1.2rem;list-style:none;padding:0;margin:.7rem 0 0;font-size:.82rem;color:var(--text-muted)}
        .ln__sw{display:inline-block;width:.8rem;height:.8rem;border-radius:50%;margin-right:.35rem;vertical-align:-1px;border:1.5px solid var(--text-muted)}
        .ln__sw--spike{background:var(--ln-spike)}.ln__sw--v{background:var(--ln-v)}
        .ln__sum{font-size:.9rem;background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin:.7rem 0 0}
        .ln figcaption{margin-top:.7rem;font-size:.92rem;color:var(--text-muted)}.ln figcaption em{color:var(--text)}
      `}</style>
    </figure>
  );
}
