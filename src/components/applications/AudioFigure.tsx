import { useMemo, useState } from 'react';
import { AUDIO, SEED, audioCentre, countUpTo, envelopePath, simAudio, type AudioScene } from './sim';
import { Grid, PAD_L, PLOT_W, Shell, TimeAxis, VB_W, fmt, pointerTime, useSweep } from './Shell';

/* Edge audio: always-on listening for an acoustic wake event. SYNTHETIC. */

const SCENES = [
  { id: 'quiet', label: 'Quiet room' },
  { id: 'knock', label: 'Door knock' },
  { id: 'keyword', label: 'Knock, then a spoken word' },
];
const T = AUDIO.T_END;
const X = (t: number) => PAD_L + (t / T) * PLOT_W;
const A = { y0: 30, y1: 150, max: 150 };
const B = { y0: 182, y1: 342 };
const ROW = (B.y1 - B.y0) / AUDIO.CH;
const C = { y0: 372, y1: 432, max: 40 };
const VB_H = 488;
const YA = (v: number) => (A.y0 + A.y1) / 2 - (Math.max(-A.max, Math.min(A.max, v)) / A.max) * ((A.y1 - A.y0) / 2);
const YB = (c: number) => B.y1 - (c + 0.5) * ROW; // channel 0 (lowest frequency) at the bottom
const YC = (n: number) => C.y1 - (Math.min(n, C.max) / C.max) * (C.y1 - C.y0);
const BIN = 10; // ms

export default function AudioFigure() {
  const [scene, setScene] = useState<AudioScene>('keyword');
  const sim = useMemo(() => simAudio(scene), [scene]);
  const sweep = useSweep(T, 0.22, scene);
  const t = sweep.t;

  const { layer, bins } = useMemo(() => {
    const wave = envelopePath(sim.y, PLOT_W, (b) => PAD_L + b, YA);
    let on = '';
    let off = '';
    for (let i = 0; i < sim.ev.t.length; i++) {
      const x = X(sim.ev.t[i]).toFixed(1);
      const y = YB(sim.ev.c[i]);
      if (sim.ev.p[i] > 0) on += `M${x},${(y - ROW * 0.42).toFixed(1)}V${y.toFixed(1)}`;
      else off += `M${x},${y.toFixed(1)}V${(y + ROW * 0.42).toFixed(1)}`;
    }
    const nb = T / BIN;
    const bins = new Float32Array(nb);
    for (let i = 0; i < sim.ev.t.length; i++) bins[Math.min(nb - 1, Math.floor(sim.ev.t[i] / BIN))]++;
    let bars = '';
    const bw = (PLOT_W * BIN) / T;
    for (let k = 0; k < nb; k++) if (bins[k] > 0) bars += `M${(X(k * BIN) + bw / 2).toFixed(1)},${C.y1}V${YC(bins[k]).toFixed(1)}`;
    return {
      bins,
      layer: (
        <g>
          <path d={wave} className="ap-trace" />
          <path d={on} className="ap-ev-on" />
          <path d={off} className="ap-ev-off" />
          <path d={bars} className="ap-bar" style={{ strokeWidth: bw - 1.5 }} />
        </g>
      ),
    };
  }, [sim]);

  const nEv = countUpTo(sim.ev.t, t);
  const nVals = Math.floor(t / AUDIO.FRAME_MS) * AUDIO.CH;
  const total = sim.ev.t.length;
  const totalVals = (T / AUDIO.FRAME_MS) * AUDIO.CH;
  const busiest = Math.max(...bins);

  return (
    <Shell
      sweep={sweep}
      scenes={SCENES}
      scene={scene}
      setScene={(s) => setScene(s as AudioScene)}
      evidence="Synthetic"
      ariaControls="Edge audio figure controls"
      readout={
        <>
          <span>t = <b>{t.toFixed(0)}</b> ms</span>
          <span>fixed-rate filterbank values <b>{fmt(nVals)}</b></span>
          <span>events <b>{fmt(nEv)}</b></span>
          <span>whole second: <b>{fmt(total)}</b> events vs <b>{fmt(totalVals)}</b> values</span>
          <span>busiest 10 ms <b>{busiest}</b> events</span>
        </>
      }
      caption={
        <>
          <span className="fig-title">An always-on listener only has work to do when the sound changes.</span> Panel A is one second of synthetic
          microphone signal in sound pressure (mPa): the near-silent floor of a quiet room, a door knock at 180 ms, and a two-syllable spoken word
          from 420 ms. Panel B splits the sound into {AUDIO.CH} frequency channels from {AUDIO.F_LO} Hz to {AUDIO.F_HI / 1000} kHz, like a cochlea, and
          marks an event each time a channel's level rises (up tick) or falls (down tick) by {AUDIO.DELTA_DB} dB. Panel C counts events per {BIN} ms.
          A fixed-rate front end computes all {AUDIO.CH} channels every {AUDIO.FRAME_MS} ms whatever happens; here the quiet room produces only a
          handful of events, the knock lights up every channel for a few tens of milliseconds, and the word paints its formants in the mid bands.
          That silence-heavy pattern is typical of always-on wake-word and acoustic-event detection.
        </>
      }
      meta={
        <>
          <span>Evidence: SYNTHETIC, formant-style speech and impulse models with made-up levels, seed {SEED + 10}</span>
          <span>Not a recording and not MorphoNerva hardware. Intended use only.</span>
        </>
      }
    >
      <div className="ap-scroll" tabIndex={0} role="region" aria-label="Plot, audio example (scrolls sideways on narrow screens)">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="ap-svg"
          role="img"
          aria-label={`Synthetic one-second audio scene, ${SCENES.find((s) => s.id === scene)!.label}: ${fmt(total)} level-change events versus ${fmt(totalVals)} fixed-rate filterbank values.`}
          onPointerMove={(e) => sweep.setHover(pointerTime(e, T))}
          onPointerLeave={() => sweep.setHover(null)}
        >
          <defs><clipPath id="ap-a-clip"><rect x={PAD_L} y={0} width={(t / T) * PLOT_W} height={VB_H} /></clipPath></defs>
          <text x={PAD_L} y={20} className="ap-t ap-head">A · Sound pressure at the microphone (mPa)</text>
          <text x={PAD_L} y={174} className="ap-t ap-head">B · Level-change events per channel (centre frequency, Hz)</text>
          <text x={PAD_L} y={364} className="ap-t ap-head">C · Events per {BIN} ms, all channels</text>
          {[A, B, C].map((p, i) => <rect key={i} x={PAD_L} y={p.y0} width={PLOT_W} height={p.y1 - p.y0} className="ap-frame" />)}
          <Grid tEnd={T} step={100} y0={A.y0} y1={C.y1} />
          {[-100, 0, 100].map((v) => (
            <g key={v}>
              <line x1={PAD_L} x2={PAD_L + PLOT_W} y1={YA(v)} y2={YA(v)} className={v === 0 ? 'ap-zero' : 'ap-grid'} />
              <text x={PAD_L - 8} y={YA(v) + 4} textAnchor="end" className="ap-t ap-tick">{v}</text>
            </g>
          ))}
          {[0, 5, 10, 15].map((c) => (
            <text key={c} x={PAD_L - 8} y={YB(c) + 4} textAnchor="end" className="ap-t ap-tick">
              {audioCentre(c) >= 1000 ? `${(audioCentre(c) / 1000).toFixed(1)}k` : Math.round(audioCentre(c))}
            </text>
          ))}
          {[0, 20, 40].map((n) => (
            <text key={n} x={PAD_L - 8} y={YC(n) + 4} textAnchor="end" className="ap-t ap-tick">{n === 40 ? '≥40' : n}</text>
          ))}
          <g clipPath="url(#ap-a-clip)">{layer}</g>
          <line x1={X(t)} x2={X(t)} y1={A.y0} y2={C.y1} className="ap-cursor" />
          <TimeAxis tEnd={T} y={C.y1 + 18} step={100} unit="Time (ms)" />
        </svg>
      </div>
    </Shell>
  );
}
