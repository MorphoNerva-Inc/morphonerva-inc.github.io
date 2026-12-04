import { useEffect, useMemo, useRef, useState } from 'react';

/*
 * Fig. 02: input events, fixed-rate sampling and a leaky integrate-and-fire (LIF)
 * membrane trace on one shared time axis. SIMULATED with a textbook model and
 * made-up inputs (seeded), so the figure is reproducible and shows no MorphoNerva
 * hardware behaviour. Static fallback: the same traces fully drawn (no motion).
 */

const T_END = 600; // ms shown
const DT = 0.5; // ms integration step
const TAU = 30; // ms membrane time constant
const V_TH = 1.0; // threshold (a.u.)
const V_RESET = 0.0;
const T_REF = 8; // ms refractory period
const W = 0.3; // synaptic weight per event (a.u.)
const SAMPLE_MS = 10; // fixed-rate sampling period (100 Hz)

type Mode = 'quiet' | 'bursty' | 'dense';
const MODES: { id: Mode; label: string; base: number; bursts: [number, number, number][] }[] = [
  { id: 'quiet', label: 'Quiet scene', base: 6, bursts: [] },
  { id: 'bursty', label: 'Two events in the scene', base: 6, bursts: [[90, 150, 220], [360, 410, 260]] },
  { id: 'dense', label: 'Busy scene', base: 90, bursts: [] },
];

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function simulate(mode: Mode) {
  const cfg = MODES.find((m) => m.id === mode)!;
  const rnd = lcg(20261204);
  const events: number[] = [];
  for (let t = 0; t < T_END; t += DT) {
    let rate = cfg.base; // events per second
    for (const [a, b, r] of cfg.bursts) if (t >= a && t < b) rate += r;
    if (rnd() < (rate * DT) / 1000) events.push(t);
  }
  const n = Math.round(T_END / DT) + 1;
  const v = new Float32Array(n);
  const spikes: number[] = [];
  let V = 0;
  let refUntil = -1;
  let ei = 0;
  for (let k = 0; k < n; k++) {
    const t = k * DT;
    V += (-V / TAU) * DT;
    while (ei < events.length && events[ei] <= t) {
      if (t >= refUntil) V += W;
      ei++;
    }
    if (V >= V_TH) {
      spikes.push(t);
      v[k] = 1.35; // spike marker height, drawn as a vertical stroke
      V = V_RESET;
      refUntil = t + T_REF;
    } else v[k] = V;
  }
  return { events, spikes, v };
}

const VB_W = 900;
const VB_H = 456;
const PAD_L = 64;
const PAD_R = 18;
const PLOT_W = VB_W - PAD_L - PAD_R;
const X = (t: number) => PAD_L + (t / T_END) * PLOT_W;
const LANE_A = { y0: 36, y1: 92 }; // events
const LANE_B = { y0: 126, y1: 168 }; // samples
const LANE_C = { y0: 216, y1: 386 }; // membrane
const YV = (v: number) => LANE_C.y1 - (Math.min(v, 1.4) / 1.4) * (LANE_C.y1 - LANE_C.y0);

export default function SpikeTraceFigure() {
  const [mode, setMode] = useState<Mode>('bursty');
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(false);
  const [cursor, setCursor] = useState(T_END); // ms; T_END means fully drawn
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const raf = useRef(0);
  const sim = useMemo(() => simulate(mode), [mode]);

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReduced(rm);
    if (!rm) setCursor(0);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // One lightweight loop: advances the sweep cursor, only while visible and playing.
  useEffect(() => {
    if (reduced || !playing || !inView) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      setCursor((c) => (c >= T_END ? 0 : Math.min(T_END, c + dt * 0.12)));
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, inView, reduced]);

  const shown = hover ?? cursor;
  const nEv = sim.events.filter((t) => t <= shown).length;
  const nSp = sim.spikes.filter((t) => t <= shown).length;
  const nSamples = Math.floor(shown / SAMPLE_MS);
  const idx = Math.min(sim.v.length - 1, Math.round(shown / DT));
  const vNow = sim.v[idx] >= 1.3 ? V_TH : sim.v[idx];

  const path = useMemo(() => {
    let d = '';
    for (let k = 0; k < sim.v.length; k += 1) {
      const t = k * DT;
      const val = sim.v[k] >= 1.3 ? V_TH : sim.v[k];
      d += `${k === 0 ? 'M' : 'L'}${X(t).toFixed(1)},${YV(val).toFixed(1)}`;
    }
    return d;
  }, [sim]);

  const clipW = (shown / T_END) * PLOT_W;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VB_W;
    setHover(Math.max(0, Math.min(T_END, ((x - PAD_L) / PLOT_W) * T_END)));
  };

  return (
    <figure className="fig">
      <div className="fig-body" ref={wrap}>
        <div className="sf-controls" role="group" aria-label="Figure 2 controls">
          {MODES.map((m) => (
            <button key={m.id} type="button" className="btn-ghost" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setCursor(reduced ? T_END : 0); }}>
              {m.label}
            </button>
          ))}
          {!reduced && (
            <button type="button" className="btn-ghost" aria-pressed={!playing} onClick={() => setPlaying((p) => !p)}>
              {playing ? 'Pause' : 'Play'}
            </button>
          )}
          <span className="fig-label is-simulated" style={{ marginLeft: 'auto' }}>Simulated</span>
        </div>

        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          role="img"
          aria-label={`Simulated input events, fixed-rate samples and membrane potential over ${T_END} milliseconds. In the ${MODES.find((m) => m.id === mode)!.label} case there are ${sim.events.length} input events, ${Math.floor(T_END / SAMPLE_MS)} fixed-rate samples and ${sim.spikes.length} output spikes.`}
          className="sf-svg"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id="sf-clip"><rect x={PAD_L} y="0" width={clipW} height={VB_H} /></clipPath>
          </defs>

          {/* lane labels */}
          <text x="8" y="68" className="sf-t sf-lane">A</text>
          <text x="8" y="152" className="sf-t sf-lane">B</text>
          <text x="8" y="306" className="sf-t sf-lane">C</text>
          <text x={PAD_L} y="22" className="sf-t sf-head">A · Input events (one tick per event)</text>
          <text x={PAD_L} y="117" className="sf-t sf-head">B · Fixed-rate samples (every {SAMPLE_MS} ms)</text>
          <text x={PAD_L} y="206" className="sf-t sf-head">C · Membrane potential V (arbitrary units)</text>

          {/* lane frames */}
          {[LANE_A, LANE_B, LANE_C].map((l, i) => (
            <rect key={i} x={PAD_L} y={l.y0} width={PLOT_W} height={l.y1 - l.y0} className="sf-frame" />
          ))}

          {/* time grid */}
          {Array.from({ length: 7 }, (_, i) => i * 100).map((t) => (
            <g key={t}>
              <line x1={X(t)} x2={X(t)} y1={LANE_A.y0} y2={LANE_C.y1} className="sf-grid" />
              <text x={X(t)} y={LANE_C.y1 + 16} textAnchor="middle" className="sf-t sf-tick">{t}</text>
            </g>
          ))}
          <text x={PAD_L + PLOT_W / 2} y={LANE_C.y1 + 36} textAnchor="middle" className="sf-t sf-axis">Time (ms)</text>

          {/* y ticks for membrane */}
          {[0, 0.5, 1.0].map((v) => (
            <g key={v}>
              <line x1={PAD_L - 4} x2={PAD_L} y1={YV(v)} y2={YV(v)} className="sf-tickline" />
              <text x={PAD_L - 8} y={YV(v) + 4} textAnchor="end" className="sf-t sf-tick">{v.toFixed(1)}</text>
            </g>
          ))}

          {/* refractory shading is drawn from the spikes revealed so far */}
          <g clipPath="url(#sf-clip)">
            {sim.spikes.map((t) => (
              <rect key={`r${t}`} x={X(t)} y={LANE_C.y0} width={(T_REF / T_END) * PLOT_W} height={LANE_C.y1 - LANE_C.y0} className="sf-refr" />
            ))}
            {sim.events.map((t) => (
              <line key={`e${t}`} x1={X(t)} x2={X(t)} y1={LANE_A.y0 + 8} y2={LANE_A.y1 - 8} className="sf-event" />
            ))}
            {Array.from({ length: Math.floor(T_END / SAMPLE_MS) }, (_, i) => (i + 1) * SAMPLE_MS).map((t) => (
              <line key={`s${t}`} x1={X(t)} x2={X(t)} y1={LANE_B.y0 + 10} y2={LANE_B.y1 - 10} className="sf-sample" />
            ))}
            <path d={path} className="sf-v" fill="none" />
            {sim.spikes.map((t) => (
              <line key={`p${t}`} x1={X(t)} x2={X(t)} y1={YV(V_TH)} y2={LANE_C.y0 + 2} className="sf-spike" />
            ))}
          </g>

          {/* threshold, reset */}
          <line x1={PAD_L} x2={PAD_L + PLOT_W} y1={YV(V_TH)} y2={YV(V_TH)} className="sf-thr" />
          <text x={PAD_L + PLOT_W - 4} y={YV(V_TH) - 5} textAnchor="end" className="sf-t sf-thr-t">threshold V_th = {V_TH.toFixed(1)}</text>
          <text x={PAD_L + PLOT_W - 4} y={YV(0) - 5} textAnchor="end" className="sf-t sf-thr-t">reset = {V_RESET.toFixed(1)}</text>

          {/* cursor */}
          <line x1={X(shown)} x2={X(shown)} y1={LANE_A.y0} y2={LANE_C.y1} className="sf-cursor" />
        </svg>

        <div className="sf-readout" aria-live="off">
          <span>t = <b>{shown.toFixed(0)}</b> ms</span>
          <span>input events so far <b>{nEv}</b></span>
          <span>fixed-rate samples so far <b>{nSamples}</b></span>
          <span>V = <b>{vNow.toFixed(2)}</b></span>
          <span>output spikes so far <b>{nSp}</b></span>
        </div>
      </div>

      <figcaption className="fig-cap">
        <span className="fig-title">Work follows events, not the clock.</span> Panel A marks each input event on a shared time axis; panel B marks the fixed-rate
        samples a conventional pipeline would take over the same window (one every {SAMPLE_MS} ms). Panel C shows a leaky integrate-and-fire neuron: each event adds
        charge (w = {W}), the potential leaks back toward rest with a {TAU} ms time constant, and when V crosses the threshold the neuron emits one spike, resets,
        and ignores input for a {T_REF} ms refractory period (shaded). Switch scenes to see the sample count stay fixed while event and spike counts follow the
        scene. Hover or touch the plot to read values at any time.
        <span className="fig-meta">
          <span>Evidence: SIMULATED, textbook LIF model, seeded made-up input (seed 20261204)</span>
          <span>Not MorphoNerva hardware behaviour. Not a measurement.</span>
        </span>
      </figcaption>
    </figure>
  );
}
