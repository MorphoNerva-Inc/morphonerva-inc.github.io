import { useMemo, useState } from 'react';
import { MACHINE, SEED, countUpTo, envelopePath, simMachine, type MachineScene } from './sim';
import { Grid, PAD_L, PLOT_W, Shell, TimeAxis, VB_W, fmt, pointerTime, useSweep } from './Shell';

/* Industrial sensing: accelerometer on a bearing housing, healthy vs outer-race defect. SYNTHETIC. */

const SCENES = [
  { id: 'healthy', label: 'Healthy bearing' },
  { id: 'early', label: 'Early defect' },
  { id: 'fault', label: 'Developed defect' },
];
const T = MACHINE.T_END;
const X = (t: number) => PAD_L + (t / T) * PLOT_W;
const A = { y0: 30, y1: 170, g: 1.4 };
const B = { y0: 198, y1: 262 };
const C = { y0: 292, y1: 392, max: 10 };
const YA = (g: number) => (A.y0 + A.y1) / 2 - (Math.max(-A.g, Math.min(A.g, g)) / A.g) * ((A.y1 - A.y0) / 2);
const YC = (n: number) => C.y1 - (Math.min(n, C.max) / C.max) * (C.y1 - C.y0);
const VB_H = 448;

export default function MachineFigure() {
  const [scene, setScene] = useState<MachineScene>('fault');
  const sim = useMemo(() => simMachine(scene), [scene]);
  const sweep = useSweep(T, 0.09, scene);
  const t = sweep.t;

  const layer = useMemo(() => {
    const wave = envelopePath(sim.y, PLOT_W, (b) => PAD_L + b, YA);
    let on = '';
    let off = '';
    const mid = (B.y0 + B.y1) / 2;
    for (let i = 0; i < sim.ev.t.length; i++) {
      const x = X(sim.ev.t[i]).toFixed(1);
      if (sim.ev.p[i] > 0) on += `M${x},${B.y0 + 4}V${mid - 2}`;
      else off += `M${x},${mid + 2}V${B.y1 - 4}`;
    }
    let bars = '';
    const bw = PLOT_W / T;
    for (let k = 0; k < T; k++) if (sim.bins[k] > 0) bars += `M${(X(k) + bw / 2).toFixed(1)},${C.y1}V${YC(sim.bins[k]).toFixed(1)}`;
    return (
      <g>
        <path d={wave} className="ap-trace" />
        <path d={on} className="ap-ev-on" />
        <path d={off} className="ap-ev-off" />
        <path d={bars} className="ap-bar" style={{ strokeWidth: Math.max(1, bw - 0.4) }} />
      </g>
    );
  }, [sim]);

  const nEv = countUpTo(sim.ev.t, t);
  const nSamp = Math.floor(t / MACHINE.DT);
  const recent = nEv - countUpTo(sim.ev.t, t - 10);
  const total = sim.ev.t.length;

  return (
    <Shell
      sweep={sweep}
      scenes={SCENES}
      scene={scene}
      setScene={(s) => setScene(s as MachineScene)}
      evidence="Synthetic"
      ariaControls="Industrial sensing figure controls"
      readout={
        <>
          <span>t = <b>{t.toFixed(0)}</b> ms</span>
          <span>fixed-rate samples (20 kHz) <b>{fmt(nSamp)}</b></span>
          <span>events <b>{fmt(nEv)}</b></span>
          <span>events in last 10 ms <b>{recent}</b></span>
          <span>whole window: <b>{fmt(total)}</b> events vs <b>{fmt(T / MACHINE.DT)}</b> samples</span>
        </>
      }
      caption={
        <>
          <span className="fig-title">A bearing defect turns a quiet vibration signal into bursts of events.</span> Panel A is a synthetic
          accelerometer trace from a bearing housing on a pump shaft turning at {MACHINE.SHAFT_HZ} Hz (1,770 rpm). A healthy bearing shows only the
          smooth shaft rotation. A crack in the outer race adds a sharp impact each time a ball rolls over it, about {MACHINE.BPFO_HZ} times a second,
          and each impact rings the housing at a {MACHINE.RES_HZ / 1000} kHz resonance for a few milliseconds. Panel B shows the events a send-on-delta
          encoder emits (one each time the signal moves {MACHINE.DELTA_G} g from its last event level; up ticks for rises, down ticks for falls), and
          panel C counts them per millisecond. A fixed-rate pipeline takes the same 8,000 samples in every scene; the event count stays near the
          floor for a healthy machine and jumps with every impact, so downstream work follows the fault. Hover or touch to read any instant.
        </>
      }
      meta={
        <>
          <span>Evidence: SYNTHETIC, textbook bearing-defect model with made-up parameters, seed {SEED}</span>
          <span>Not a recording and not MorphoNerva hardware. Intended use only.</span>
        </>
      }
    >
      <div className="ap-scroll" tabIndex={0} role="region" aria-label="Plot, machine-vibration example (scrolls sideways on narrow screens)">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="ap-svg"
          role="img"
          aria-label={`Synthetic bearing vibration over ${T} milliseconds, ${SCENES.find((s) => s.id === scene)!.label}: ${fmt(total)} delta events versus ${fmt(T / MACHINE.DT)} fixed-rate samples.`}
          onPointerMove={(e) => sweep.setHover(pointerTime(e, T))}
          onPointerLeave={() => sweep.setHover(null)}
        >
          <defs><clipPath id="ap-m-clip"><rect x={PAD_L} y={0} width={(t / T) * PLOT_W} height={VB_H} /></clipPath></defs>
          <text x={PAD_L} y={20} className="ap-t ap-head">A · Acceleration on the bearing housing (g)</text>
          <text x={PAD_L} y={190} className="ap-t ap-head">B · Delta events (up: rise of {MACHINE.DELTA_G} g, down: fall)</text>
          <text x={PAD_L} y={284} className="ap-t ap-head">C · Events per millisecond</text>
          {[A, B, C].map((p, i) => <rect key={i} x={PAD_L} y={p.y0} width={PLOT_W} height={p.y1 - p.y0} className="ap-frame" />)}
          <Grid tEnd={T} step={50} y0={A.y0} y1={C.y1} />
          {[-1, 0, 1].map((g) => (
            <g key={g}>
              <line x1={PAD_L} x2={PAD_L + PLOT_W} y1={YA(g)} y2={YA(g)} className={g === 0 ? 'ap-zero' : 'ap-grid'} />
              <text x={PAD_L - 8} y={YA(g) + 4} textAnchor="end" className="ap-t ap-tick">{g}</text>
            </g>
          ))}
          <text x={PAD_L - 8} y={B.y0 + 18} textAnchor="end" className="ap-t ap-tick">up</text>
          <text x={PAD_L - 8} y={B.y1 - 8} textAnchor="end" className="ap-t ap-tick">down</text>
          {[0, 5, 10].map((n) => (
            <text key={n} x={PAD_L - 8} y={YC(n) + 4} textAnchor="end" className="ap-t ap-tick">{n === 10 ? '≥10' : n}</text>
          ))}
          <g clipPath="url(#ap-m-clip)">{layer}</g>
          <line x1={X(t)} x2={X(t)} y1={A.y0} y2={C.y1} className="ap-cursor" />
          <TimeAxis tEnd={T} y={C.y1 + 18} step={50} unit="Time (ms)" />
        </svg>
      </div>
    </Shell>
  );
}
