import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';
import { BLOCKS, LANE_COLOR } from './blocks';
import {
  BIN_MS, ENC_STEP_G, N_HID, N_IN, N_OUT, OUT_LABELS, Q, SEED, SYNAPSES, T_MS,
  manifest, runExample, type ExampleRun,
} from './example';
import './platform.css';

/*
 * Fig. 2: worked example (SYNTHETIC) flowing through the six platform blocks.
 * Stepper picks the block, scrubber picks the time. Play advances both, only while
 * this figure is the motion focus; reduced motion shows every step stacked instead.
 * `staticOnly` renders the stacked version with no controls (used inside <noscript>).
 */

const PW = 880;
const PH = 270;
const PM = { l: 58, r: 16, t: 14, b: 42 };
const iw = PW - PM.l - PM.r;
const ih = PH - PM.t - PM.b;
const xT = (t: number) => PM.l + (t / T_MS) * iw;
const SENSOR_COLORS = ['var(--pf-sdk)', 'var(--pf-sim)', 'var(--pf-fpga)', 'var(--pf-evidence)'];
const TIMED = [true, false, true, false, true, true];
const PLAY_MS_PER_S = 40;

function Axes({ yTicks, yLabel, y, xLabel = 'Time (ms)', xTicks = [0, 50, 100, 150, 200], x = xT }: {
  yTicks: { v: number; label: string }[];
  yLabel: string;
  y: (v: number) => number;
  xLabel?: string;
  xTicks?: number[];
  x?: (v: number) => number;
}) {
  return (
    <g className="pf-axes">
      <line x1={PM.l} x2={PM.l} y1={PM.t} y2={PM.t + ih} />
      <line x1={PM.l} x2={PM.l + iw} y1={PM.t + ih} y2={PM.t + ih} />
      {yTicks.map((t) => (
        <g key={t.label}>
          <line x1={PM.l - 4} x2={PM.l} y1={y(t.v)} y2={y(t.v)} />
          <text x={PM.l - 7} y={y(t.v)} textAnchor="end" dominantBaseline="middle">{t.label}</text>
        </g>
      ))}
      {xTicks.map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={PM.t + ih} y2={PM.t + ih + 4} />
          <text x={x(v)} y={PM.t + ih + 16} textAnchor="middle">{v}</text>
        </g>
      ))}
      <text className="pf-axis-title" x={PM.l + iw / 2} y={PH - 6} textAnchor="middle">{xLabel}</text>
      <text className="pf-axis-title" transform={`translate(14 ${PM.t + ih / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
    </g>
  );
}

function Playhead({ t }: { t: number }) {
  if (t >= T_MS - 1) return null;
  return <line className="pf-playhead" x1={xT(t)} x2={xT(t)} y1={PM.t} y2={PM.t + ih} />;
}

function Legend({ items }: { items: { label: string; color: string; kind?: 'line' | 'dash' | 'box' | 'dot' }[] }) {
  return (
    <div className="pf-legend pf-legend-sm">
      {items.map((it) => (
        <span key={it.label}><i className={`pf-key-${it.kind ?? 'line'}`} style={{ background: it.kind === 'dash' ? undefined : it.color, borderColor: it.color }} />{it.label}</span>
      ))}
    </div>
  );
}

function poly(vals: number[], t: number, y: (v: number) => number) {
  let d = '';
  for (let i = 0; i <= Math.min(t, vals.length - 1); i++) d += `${i ? 'L' : 'M'}${xT(i).toFixed(1)},${y(vals[i]).toFixed(1)}`;
  return d;
}

/* ── step plots ─────────────────────────────────────────── */

function SensorPlot({ run, t }: { run: ExampleRun; t: number }) {
  const top = PM.t + ih * 0.55;
  const yA = (v: number) => PM.t + (1 - (v + 0.7) / 1.4) * (top - PM.t - 10);
  const rowH = (PM.t + ih - top - 10) / N_IN;
  const yR = (ch: number) => top + 10 + rowH * (ch + 0.5);
  return (
    <>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="pf-plot" role="img" aria-label="Acceleration of four sensors over 200 ms, and the input events derived from them.">
        <Axes
          y={(v) => v}
          yTicks={[{ v: yA(0.5), label: '+0.5 g' }, { v: yA(0), label: '0 g' }, { v: yA(-0.5), label: '−0.5 g' }, { v: yR(0), label: 'ch 0' }, { v: yR(7), label: 'ch 7' }]}
          yLabel="Accel. (g) · input channel"
        />
        <line x1={PM.l} x2={PM.l + iw} y1={top} y2={top} className="pf-grid" />
        {run.accel.map((a, c) => <path key={c} d={poly(a, t, yA)} className="pf-trace" style={{ stroke: SENSOR_COLORS[c] }} />)}
        {run.events.filter((e) => e.t <= t).map((e, k) => {
          const ch = 2 * e.ch + (e.pol < 0 ? 1 : 0);
          return <line key={k} x1={xT(e.t)} x2={xT(e.t)} y1={yR(ch) - rowH * 0.4} y2={yR(ch) + rowH * 0.4} className="pf-tick" style={{ stroke: SENSOR_COLORS[e.ch], opacity: e.pol > 0 ? 1 : 0.55 }} />;
        })}
        <Playhead t={t} />
      </svg>
      <Legend items={[0, 1, 2, 3].map((c) => ({ label: `Sensor ${c} (ch ${2 * c} up / ${2 * c + 1} down)`, color: SENSOR_COLORS[c] }))} />
    </>
  );
}

function WeightPlot({ run }: { run: ExampleRun }) {
  const cell = 26;
  const ox1 = 110, oy = 40, ox2 = 420;
  const shade = (w: number) => `color-mix(in srgb, var(--pf-sdk) ${Math.round(Math.min(1, w / 0.8) * 100)}%, var(--surface-subtle))`;
  const chain = ['Input [8]', 'Affine 8→4', 'LIF [4]', 'Affine 4→2', 'LIF [2]'];
  return (
    <>
      <svg viewBox={`0 0 ${PW} 215`} className="pf-plot" role="img" aria-label="NIR graph chain and the two weight matrices as heatmaps.">
        {chain.map((c, i) => (
          <g key={c} transform={`translate(${14 + i * 125} 6)`}>
            <rect width={104} height={22} rx={4} className="pf-chip" />
            <text x={52} y={15} textAnchor="middle" className="pf-chip-text">{c}</text>
            {i < chain.length - 1 && <path d="M106,11 L118,11 M114,7 L119,11 L114,15" className="pf-chain-arrow" />}
          </g>
        ))}
        {run.W1.map((r, h) => r.map((w, i) => <rect key={`a${h}${i}`} x={ox1 + i * cell} y={oy + 20 + h * cell} width={cell - 2} height={cell - 2} fill={shade(w)} />))}
        {run.W2.map((r, o) => r.map((w, h) => <rect key={`b${o}${h}`} x={ox2 + h * cell} y={oy + 20 + o * cell} width={cell - 2} height={cell - 2} fill={shade(w)} />))}
        <g className="pf-axes">
          {Array.from({ length: N_IN }, (_, i) => <text key={i} x={ox1 + i * cell + cell / 2 - 1} y={oy + 20 + N_HID * cell + 13} textAnchor="middle">{i}</text>)}
          {Array.from({ length: N_HID }, (_, h) => <text key={h} x={ox1 - 6} y={oy + 20 + h * cell + cell / 2} textAnchor="end" dominantBaseline="middle">{h}</text>)}
          {Array.from({ length: N_HID }, (_, h) => <text key={h} x={ox2 + h * cell + cell / 2 - 1} y={oy + 20 + N_OUT * cell + 13} textAnchor="middle">{h}</text>)}
          {Array.from({ length: N_OUT }, (_, o) => <text key={o} x={ox2 - 6} y={oy + 20 + o * cell + cell / 2} textAnchor="end" dominantBaseline="middle">{o}</text>)}
          <text className="pf-axis-title" x={ox1 + (N_IN * cell) / 2} y={oy + 20 + N_HID * cell + 30} textAnchor="middle">Input channel → (W1, 4 × 8)</text>
          <text className="pf-axis-title" transform={`translate(${ox1 - 26} ${oy + 20 + (N_HID * cell) / 2}) rotate(-90)`} textAnchor="middle">Hidden neuron</text>
          <text className="pf-axis-title" x={ox2 + (N_HID * cell) / 2} y={oy + 20 + N_OUT * cell + 30} textAnchor="middle">Hidden neuron → (W2, 2 × 4)</text>
          <text className="pf-axis-title" transform={`translate(${ox2 - 26} ${oy + 20 + (N_OUT * cell) / 2}) rotate(-90)`} textAnchor="middle">Output</text>
        </g>
        <g transform={`translate(${ox2} ${oy + 120})`}>
          {Array.from({ length: 9 }, (_, k) => <rect key={k} x={k * 16} y={0} width={16} height={10} fill={shade(k * 0.1)} />)}
          <g className="pf-axes"><text x={0} y={24}>0</text><text x={128} y={24}>0.8</text><text x={0} y={40} className="pf-axis-title">Weight (dimensionless)</text></g>
        </g>
      </svg>
      <Legend items={[{ label: 'NIR node (type [size])', color: 'var(--border-strong)', kind: 'box' }, { label: 'Weight value (colour scale)', color: 'var(--pf-sdk)', kind: 'box' }]} />
    </>
  );
}

function MembranePlot({ run, t }: { run: ExampleRun; t: number }) {
  const y = (v: number) => PM.t + (1 - (v + 0.1) / 2.3) * ih;
  const outC = ['var(--pf-sim)', 'var(--pf-evidence)'];
  return (
    <>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="pf-plot" role="img" aria-label="Membrane potential of the two output neurons, float reference and fixed-point, with the firing threshold.">
        <Axes y={y} yTicks={[0, 0.5, 1, 1.5, 2].map((v) => ({ v, label: v.toFixed(1) }))} yLabel="Membrane (× threshold)" />
        <line x1={PM.l} x2={PM.l + iw} y1={y(1)} y2={y(1)} className="pf-threshold" />
        <text x={PM.l + iw - 4} y={y(1) - 5} textAnchor="end" className="pf-annot">threshold</text>
        {[0, 1].map((o) => (
          <g key={o}>
            <path d={poly(run.float.vOut[o], t, y)} className="pf-trace pf-dash" style={{ stroke: outC[o] }} />
            <path d={poly(run.fixed.vOut[o], t, y)} className="pf-trace" style={{ stroke: outC[o] }} />
            {run.fixed.outSpikes.filter((s) => s.n === o && s.t <= t).map((s) => <circle key={s.t} cx={xT(s.t)} cy={y(2.12 - o * 0.1)} r={2.6} fill={outC[o]} />)}
          </g>
        ))}
        <Playhead t={t} />
      </svg>
      <Legend items={[
        { label: `${OUT_LABELS[0]}`, color: outC[0] },
        { label: `${OUT_LABELS[1]}`, color: outC[1] },
        { label: 'solid = fixed-point, dashed = float', color: 'var(--text-muted)', kind: 'dash' },
        { label: 'dot = spike (fixed-point)', color: 'var(--text-muted)', kind: 'dot' },
      ]} />
    </>
  );
}

function MappingPlot() {
  const rows = [
    { label: 'Inputs', neurons: 0, synapses: 0, ch: N_IN },
    { label: 'Layer 1 · LIF [4]', neurons: N_HID, synapses: N_IN * N_HID, ch: 0 },
    { label: 'Layer 2 · LIF [2]', neurons: N_OUT, synapses: N_HID * N_OUT, ch: 0 },
  ];
  const max = 35;
  const x = (v: number) => 170 + (v / max) * (PW - 170 - PM.r);
  const y = (i: number) => PM.t + 18 + i * 54;
  return (
    <>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="pf-plot" role="img" aria-label="Resource counts per layer for the toy network: channels, neurons and synapses.">
        <g className="pf-axes">
          <line x1={170} x2={170} y1={PM.t} y2={PM.t + ih} />
          <line x1={170} x2={PW - PM.r} y1={PM.t + ih} y2={PM.t + ih} />
          {[0, 10, 20, 30].map((v) => (
            <g key={v}><line x1={x(v)} x2={x(v)} y1={PM.t + ih} y2={PM.t + ih + 4} /><text x={x(v)} y={PM.t + ih + 16} textAnchor="middle">{v}</text></g>
          ))}
          <text className="pf-axis-title" x={170 + (PW - 170) / 2} y={PH - 6} textAnchor="middle">Count (this toy network)</text>
          {rows.map((r, i) => <text key={r.label} x={162} y={y(i) + 14} textAnchor="end" dominantBaseline="middle">{r.label}</text>)}
        </g>
        {rows.map((r, i) => (
          <g key={r.label}>
            {r.ch > 0 && <><rect x={170} y={y(i)} width={x(r.ch) - 170} height={12} fill="var(--pf-framework)" /><text x={x(r.ch) + 5} y={y(i) + 10} className="pf-annot">{r.ch}</text></>}
            {r.neurons > 0 && <><rect x={170} y={y(i)} width={x(r.neurons) - 170} height={12} fill="var(--pf-sim)" /><text x={x(r.neurons) + 5} y={y(i) + 10} className="pf-annot">{r.neurons}</text></>}
            {r.synapses > 0 && <><rect x={170} y={y(i) + 16} width={x(r.synapses) - 170} height={12} fill="var(--pf-sdk)" /><text x={x(r.synapses) + 5} y={y(i) + 26} className="pf-annot">{r.synapses}</text></>}
          </g>
        ))}
      </svg>
      <Legend items={[
        { label: 'Input channels', color: 'var(--pf-framework)', kind: 'box' },
        { label: 'Neurons', color: 'var(--pf-sim)', kind: 'box' },
        { label: 'Synapses (weights)', color: 'var(--pf-sdk)', kind: 'box' },
      ]} />
    </>
  );
}

function TargetPlot({ run, t }: { run: ExampleRun; t: number }) {
  const split = PM.t + ih * 0.42;
  const rows = N_HID + N_OUT;
  const rh = (split - PM.t - 4) / rows;
  const yR = (r: number) => PM.t + rh * (r + 0.5);
  const yB = (v: number) => PM.t + ih - (v / 420) * (PM.t + ih - split - 8);
  const bins = run.opsEvent.length;
  const bw = iw / bins;
  const nowBin = Math.floor(t / BIN_MS);
  return (
    <>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="pf-plot" role="img" aria-label="Spike raster of hidden and output neurons, and synaptic events per 10 ms bin compared with a dense baseline.">
        <Axes y={(v) => v} yTicks={[{ v: yR(0), label: 'h0' }, { v: yR(3), label: 'h3' }, { v: yR(4), label: 'out 0' }, { v: yR(5), label: 'out 1' }, { v: yB(0), label: '0' }, { v: yB(400), label: '400' }]} yLabel="Neuron · synaptic events / 10 ms" />
        <line x1={PM.l} x2={PM.l + iw} y1={split} y2={split} className="pf-grid" />
        {run.fixed.hidSpikes.filter((s) => s.t <= t).map((s, k) => <rect key={`h${k}`} x={xT(s.t) - 1} y={yR(s.n) - rh * 0.38} width={2.4} height={rh * 0.76} fill="var(--pf-sim)" />)}
        {run.fixed.outSpikes.filter((s) => s.t <= t).map((s, k) => <rect key={`o${k}`} x={xT(s.t) - 1} y={yR(N_HID + s.n) - rh * 0.38} width={2.4} height={rh * 0.76} fill="var(--pf-fpga)" />)}
        <line x1={PM.l} x2={PM.l + iw} y1={yB(run.opsDense[0] / 1)} y2={yB(run.opsDense[0])} className="pf-dense" />
        <text x={PM.l + 6} y={yB(run.opsDense[0]) - 5} className="pf-annot">dense: {run.opsDense[0]} per bin, every bin</text>
        {run.opsEvent.map((v, i) => i <= nowBin && v > 0 && (
          <g key={i}>
            <rect x={PM.l + i * bw + 2} y={yB(v)} width={bw - 4} height={yB(0) - yB(v)} fill="var(--pf-fpga)" />
            <text x={PM.l + i * bw + bw / 2} y={yB(v) - 3} textAnchor="middle" className="pf-annot">{v}</text>
          </g>
        ))}
        <Playhead t={t} />
      </svg>
      <Legend items={[
        { label: 'Hidden spike', color: 'var(--pf-sim)', kind: 'box' },
        { label: 'Output spike / event-driven work', color: 'var(--pf-fpga)', kind: 'box' },
        { label: 'Dense baseline (every synapse, every ms)', color: 'var(--text-muted)', kind: 'dash' },
      ]} />
    </>
  );
}

function EvidencePlot({ run, t }: { run: ExampleRun; t: number }) {
  const rows = ['O0 float', 'O0 fixed', 'O1 float', 'O1 fixed'];
  const rh = ih / rows.length;
  const yR = (r: number) => PM.t + rh * (r + 0.5);
  const fixedKeys = new Set(run.fixed.outSpikes.map((s) => `${s.t}:${s.n}`));
  const floatKeys = new Set(run.float.outSpikes.map((s) => `${s.t}:${s.n}`));
  const mark = (s: { t: number; n: number }, row: number, other: Set<string>, k: string) => (
    <rect key={k} x={xT(s.t) - 1.2} y={yR(row) - rh * 0.3} width={2.6} height={rh * 0.6}
      fill={other.has(`${s.t}:${s.n}`) ? 'var(--pf-sim)' : 'var(--pf-fpga)'} />
  );
  return (
    <>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="pf-plot" role="img" aria-label="Output spikes of the float reference and fixed-point runs, side by side; exact matches and one-step shifts are coloured differently.">
        <Axes y={(v) => v} yTicks={rows.map((r, i) => ({ v: yR(i), label: r }))} yLabel="Output neuron · run" />
        {run.float.outSpikes.filter((s) => s.t <= t).map((s, k) => mark(s, s.n * 2, fixedKeys, `f${k}`))}
        {run.fixed.outSpikes.filter((s) => s.t <= t).map((s, k) => mark(s, s.n * 2 + 1, floatKeys, `q${k}`))}
        <Playhead t={t} />
      </svg>
      <Legend items={[
        { label: 'Spike in both runs at the same ms', color: 'var(--pf-sim)', kind: 'box' },
        { label: 'Spike shifted or missing in the other run', color: 'var(--pf-fpga)', kind: 'box' },
      ]} />
    </>
  );
}

function useSha256(text: string) {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    if (typeof crypto === 'undefined' || !crypto.subtle) return;
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then((buf) => {
      setHash([...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''));
    });
  }, [text]);
  return hash;
}

/* ── step copy ──────────────────────────────────────────── */

interface StepDef { block: string; title: string; body: (r: ExampleRun) => ReactNode; plot: (r: ExampleRun, t: number) => ReactNode }

const STEPS: StepDef[] = [
  {
    block: 'model',
    title: 'Sensor input becomes events',
    body: (r) => (
      <>Four accelerometers on a machine hum quietly for 80 ms, then a struck bearing rings on sensors 0–2, reaching each a few
      milliseconds later; at 148 ms a smaller knock hits sensor 3 alone. A send-on-change encoder emits an event only when a
      signal moves by {ENC_STEP_G} g, so the quiet first 80 ms produce no events and the whole run produces {r.events.length}.</>
    ),
    plot: (r, t) => <SensorPlot run={r} t={t} />,
  },
  {
    block: 'nir',
    title: 'The model as an NIR graph',
    body: () => (
      <>The spiking network is exported as an NIR graph: {N_IN} input channels, an Affine layer into {N_HID} leaky
      integrate-and-fire (LIF) neurons, and an Affine layer into {N_OUT} outputs. Each hidden neuron listens mostly to one
      sensor; output 0 needs one active sensor to fire, output 1 needs several at once. This step has no time axis.</>
    ),
    plot: (r) => <WeightPlot run={r} />,
  },
  {
    block: 'sim',
    title: 'Fixed-point reference run',
    body: (r) => (
      <>The same events drive the network twice: once in float, once on an integer grid of 1/{Q} (an illustrative fixed-point
      choice for teaching, not the core’s format). Output 0 fires {r.fixed.outSpikes.filter((s) => s.n === 0).length} times and
      also catches the lone knock at 148 ms; output 1 fires only during the multi-sensor burst. The dashed and solid traces
      stay close but are not identical.</>
    ),
    plot: (r, t) => <MembranePlot run={r} t={t} />,
  },
  {
    block: 'compiler',
    title: 'Mapping onto core resources',
    body: () => (
      <>The compiler places {N_HID + N_OUT} neurons and {SYNAPSES} synapses and reports what went where. A real target has far
      more room; the point is that the mapping report states resource use in plain counts before anything is built. This
      step has no time axis.</>
    ),
    plot: () => <MappingPlot />,
  },
  {
    block: 'fpga',
    title: 'Event-driven execution (emulated here)',
    body: (r) => {
      const ev = r.opsEvent.reduce((a, b) => a + b, 0);
      const dn = r.opsDense.reduce((a, b) => a + b, 0);
      return (
        <>Run event by event, the network does {ev} synaptic updates in 200 ms; stepping every synapse every millisecond would
        take {dn}. Work tracks the input: zero in the quiet stretch, a burst when the bearing rings. This target run is
        emulated in your browser with the same fixed-point model. It is not a hardware measurement and says nothing about
        energy.</>
      );
    },
    plot: (r, t) => <TargetPlot run={r} t={t} />,
  },
  {
    block: 'evidence',
    title: 'Agreement check and manifest',
    body: (r) => (
      <>The bundle compares the reference and the run under test. Here {r.agreement.matched} output spikes match to the
      millisecond and {r.agreement.within1ms} of {r.float.outSpikes.length} float spikes have a fixed-point partner within ±1 ms:
      quantization shifts a few spikes by one step. On real hardware the same check compares OmniSim with the FPGA, and the
      manifest below lists this run’s numbers; a real bundle also stores a SHA-256 for every result file.</>
    ),
    plot: (r, t) => <EvidencePlot run={r} t={t} />,
  },
];

function Manifest({ run }: { run: ExampleRun }) {
  const json = useMemo(() => JSON.stringify(manifest(run), null, 2), [run]);
  const hash = useSha256(json);
  return (
    <div className="pf-manifest">
      <pre><code>{json}</code></pre>
      <p className="pf-hash">
        SHA-256 of this manifest: <code>{hash ?? 'computed in your browser when JavaScript runs'}</code>
      </p>
    </div>
  );
}

function StepBlock({ run, i, t, headingLevel = 'h3' }: { run: ExampleRun; i: number; t: number; headingLevel?: 'h3' | 'h4' }) {
  const s = STEPS[i];
  const b = BLOCKS.find((x) => x.id === s.block)!;
  const H = headingLevel;
  // The plot is drawn once at full length; playback only moves a curtain over the future.
  const plot = useMemo(() => s.plot(run, T_MS - 1), [s, run]);
  const body = useMemo(() => s.body(run), [s, run]);
  const showCurtain = TIMED[i] && t < T_MS - 1;
  return (
    <div className="pf-step">
      <H className="pf-step-title">
        <span className="pf-detail-step" style={{ background: LANE_COLOR[b.lane] }}>{String(i + 1).padStart(2, '0')}</span>
        {b.name}: {s.title}
      </H>
      <div className="pf-step-plot">
        {plot}
        {showCurtain && (
          // Compositor-only playback: transforms, no SVG repaint per frame.
          <div className="pf-curtain" aria-hidden="true" style={{ aspectRatio: `${PW} / ${PH}` }}>
            <div className="pf-curtain-area" style={{ left: `${(PM.l / PW) * 100}%`, top: `${(PM.t / PH) * 100}%`, width: `${(iw / PW) * 100}%`, height: `${(ih / PH) * 100}%` }}>
              <div className="pf-curtain-mask" style={{ transform: `scaleX(${1 - t / T_MS})` }} />
              <div className="pf-curtain-head" style={{ transform: `translateX(${(t / T_MS) * 100}%)` }} />
            </div>
          </div>
        )}
      </div>
      <p className="pf-step-body">{body}</p>
      {i === 5 && <Manifest run={run} />}
    </div>
  );
}

const CAPTION = (
  <figcaption className="figure-caption pf-caption">
    <strong>Fig. 2. A worked example through all six blocks.</strong> A 200 ms vibration record from four synthetic
    accelerometers (seed {SEED}) is turned into events, run through a small 8-4-2 spiking network in float and in an
    illustrative fixed-point grid, mapped, executed event by event, and checked. Every curve and count is computed in your
    browser from the same seeded data, so the figure is reproducible but is not a measurement of MorphoNerva hardware.
    Time axes are in milliseconds (1 ms steps); acceleration in g; work in synaptic updates per 10 ms bin. Evidence:
    SYNTHETIC.
  </figcaption>
);

export default function WorkedExample({ staticOnly = false }: { staticOnly?: boolean }) {
  const run = useMemo(runExample, []);
  const wrapRef = useRef<HTMLElement>(null);
  const focused = useMotionFocus(wrapRef);
  const [step, setStep] = useState(0);
  const [t, setT] = useState(T_MS - 1);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const autoStarted = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;
  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setReduced(mq.matches); if (mq.matches) { setPlaying(false); setShowAll(true); } };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Fig. 1 can jump to a step.
  useEffect(() => {
    const on = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      setShowAll(false);
      setPlaying(false);
      setStep(Math.max(0, Math.min(STEPS.length - 1, n - 1)));
      setT(T_MS - 1);
    };
    window.addEventListener('pf:step', on);
    return () => window.removeEventListener('pf:step', on);
  }, []);

  // Play once, from the start, the first time the figure becomes the motion focus.
  useEffect(() => {
    if (focused && !reduced && !autoStarted.current && !staticOnly) {
      autoStarted.current = true;
      setStep(0);
      setT(0);
      setPlaying(true);
    }
  }, [focused, reduced, staticOnly]);

  // Playback clock: an 8 Hz timer, only while playing and focused. The playhead steps
  // like a scope sweep instead of tweening, so the page renders 8 frames a second, not 60.
  useEffect(() => {
    if (!playing || !focused || reduced) return;
    const TICK = 1 / 8;
    let hold = 0;
    const id = window.setInterval(() => {
      const s = stepRef.current;
      const cur = tRef.current;
      if (TIMED[s] && cur < T_MS - 1) {
        setT(Math.min(T_MS - 1, cur + TICK * PLAY_MS_PER_S));
        return;
      }
      hold += TICK;
      if (hold > (TIMED[s] ? 1.4 : 4)) {
        hold = 0;
        if (s >= STEPS.length - 1) { setPlaying(false); return; }
        setStep(s + 1);
        setT(TIMED[s + 1] ? 0 : T_MS - 1);
      }
    }, TICK * 1000);
    return () => window.clearInterval(id);
  }, [playing, focused, reduced]);

  if (staticOnly) {
    return (
      <figure className="instrument-panel pf-figure">
        <div className="panel-head"><span>FIG. 2 · WORKED EXAMPLE · ALL STEPS</span><span className="evidence-tag">SYNTHETIC</span></div>
        <ol className="pf-steps-static">{STEPS.map((_, i) => <li key={i}><StepBlock run={run} i={i} t={T_MS - 1} /></li>)}</ol>
        {CAPTION}
      </figure>
    );
  }

  const ti = Math.round(t);
  // While playing, the scrubber readout moves in 20 ms steps (2 Hz): each update repaints the page layer.
  const shown = playing ? Math.floor(ti / 20) * 20 : ti;
  const go = (n: number) => { setPlaying(false); setStep(n); setT(T_MS - 1); };

  return (
    <figure className="instrument-panel pf-figure pf-needs-js" id="fig-2" ref={wrapRef}>
      <div className="panel-head">
        <span>FIG. 2 · WORKED EXAMPLE · {showAll ? 'ALL STEPS' : `STEP ${step + 1} OF ${STEPS.length}`}</span>
        <span className="evidence-tag">SYNTHETIC</span>
      </div>

      <div className="pf-controls">
        <div className="pf-stepper" role="group" aria-label="Worked example steps">
          <button type="button" className="btn-ghost" onClick={() => go(Math.max(0, step - 1))} disabled={showAll || step === 0} aria-label="Previous step">←</button>
          {STEPS.map((s, i) => {
            const b = BLOCKS.find((x) => x.id === s.block)!;
            return (
              <button key={s.block} type="button" className={`pf-chip-btn${!showAll && i === step ? ' is-on' : ''}`}
                aria-current={!showAll && i === step ? 'step' : undefined} onClick={() => { setShowAll(false); go(i); }}
                style={{ '--chip': LANE_COLOR[b.lane] } as React.CSSProperties}>
                {i + 1} · {b.name}
              </button>
            );
          })}
          <button type="button" className="btn-ghost" onClick={() => go(Math.min(STEPS.length - 1, step + 1))} disabled={showAll || step === STEPS.length - 1} aria-label="Next step">→</button>
        </div>
        <div className="pf-scrub">
          <button type="button" className="btn-ghost" onClick={() => {
            if (playing) { setPlaying(false); return; }
            setShowAll(false);
            if (step === STEPS.length - 1 && t >= T_MS - 1) { setStep(0); setT(0); } else if (TIMED[step] && t >= T_MS - 1) setT(0);
            setPlaying(true);
          }} disabled={reduced} title={reduced ? 'Autoplay is off because your system asks for reduced motion' : undefined}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <label>
            <span>t = <output>{shown}</output> ms</span>
            <input type="range" min={0} max={T_MS - 1} step={1} value={shown} disabled={showAll || !TIMED[step]}
              aria-label="Time in the worked example, milliseconds"
              onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          </label>
          <button type="button" className="btn-ghost" aria-pressed={showAll} onClick={() => { setPlaying(false); setShowAll((v) => !v); }}>
            {showAll ? 'One step at a time' : 'Show all steps'}
          </button>
        </div>
        {!TIMED[step] && !showAll && <p className="pf-note">This step has no time axis; the scrubber applies to steps 1, 3, 5 and 6.</p>}
      </div>

      {showAll ? (
        <ol className="pf-steps-static">{STEPS.map((_, i) => <li key={i}><StepBlock run={run} i={i} t={T_MS - 1} /></li>)}</ol>
      ) : (
        <div aria-live={playing ? 'off' : 'polite'}><StepBlock run={run} i={step} t={ti} /></div>
      )}
      {CAPTION}
    </figure>
  );
}
