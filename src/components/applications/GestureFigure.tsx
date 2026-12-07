import { useMemo, useState } from 'react';
import EventView from './EventView';
import { GESTURE, SEED, SENSOR, countUpTo, gesturePose, simGesture, type GestureScene } from './sim';
import { Grid, PAD_L, PLOT_W, Shell, TimeAxis, VB_W, fmt, pointerTime, useSweep } from './Shell';

/* Event vision: a hand gesture seen by a 64 x 48 event sensor, against a 30 fps frame camera. SYNTHETIC. */

const SCENES = [
  { id: 'still', label: 'Hand held still' },
  { id: 'wave', label: 'Hand waving' },
  { id: 'swipe', label: 'Fast swipe' },
];
const T = GESTURE.T_END;
const X = (t: number) => PAD_L + (t / T) * PLOT_W;
const A = { y0: 30, y1: 150 };
const F = { y0: 176, y1: 200 };
const S = { y0: 228, y1: 300, max: 0.5 };
const VB_H = 356;
const FPS = 30;
const PIXELS = SENSOR.W * SENSOR.H;
const SNAP: Record<GestureScene, number> = { still: 400, wave: 440, swipe: 400 };

function speedAt(scene: GestureScene, t: number) {
  const a = gesturePose(scene, t - 2);
  const b = gesturePose(scene, t + 2);
  return Math.hypot(b.cx - a.cx, b.cy - a.cy) / 4; // px per ms
}

export default function GestureFigure() {
  const [scene, setScene] = useState<GestureScene>('wave');
  const ev = useMemo(() => simGesture(scene), [scene]);
  const sweep = useSweep(T, 0.16, scene);
  const t = sweep.t;

  const { layer, rmax } = useMemo(() => {
    // events per ms smoothed over 5 ms, shown as thousands of events per second (= events per ms)
    const r = ev.rate;
    const sm = new Float32Array(T);
    for (let k = 0; k < T; k++) { let s = 0; let n = 0; for (let j = k - 2; j <= k + 2; j++) if (j >= 0 && j < T) { s += r[j]; n++; } sm[k] = s / n; }
    const rmax = Math.max(20, Math.ceil(Math.max(...sm) / 20) * 20);
    const YA = (v: number) => A.y1 - (v / rmax) * (A.y1 - A.y0);
    let d = `M${X(0)},${A.y1}`;
    for (let k = 0; k < T; k++) d += `L${X(k + 0.5).toFixed(1)},${YA(sm[k]).toFixed(1)}`;
    d += `L${X(T)},${A.y1}Z`;
    let sp = '';
    const YS = (v: number) => S.y1 - (Math.min(v, S.max) / S.max) * (S.y1 - S.y0);
    for (let k = 0; k <= T; k += 2) sp += `${k ? 'L' : 'M'}${X(k).toFixed(1)},${YS(speedAt(scene, k)).toFixed(1)}`;
    let fr = '';
    for (let f = 0; f * (1000 / FPS) <= T; f++) { const x = X(f * (1000 / FPS)).toFixed(1); fr += `M${x},${F.y0 + 4}V${F.y1 - 4}`; }
    return {
      rmax,
      layer: (
        <g>
          <path d={d} className="ap-area" />
          <path d={fr} className="ap-frame-tick" />
          <path d={sp} className="ap-line2" fill="none" />
        </g>
      ),
    };
  }, [ev, scene]);
  const YA = (v: number) => A.y1 - (v / rmax) * (A.y1 - A.y0);

  const nEv = countUpTo(ev.t, t);
  const nFrames = Math.floor(t / (1000 / FPS)) + 1;
  const total = ev.t.length;
  const totalPx = (Math.floor(T / (1000 / FPS)) + 1) * PIXELS;

  return (
    <Shell
      sweep={sweep}
      scenes={SCENES}
      scene={scene}
      setScene={(s) => setScene(s as GestureScene)}
      evidence="Synthetic"
      ariaControls="Event vision figure controls"
      readout={
        <>
          <span>t = <b>{t.toFixed(0)}</b> ms</span>
          <span>frame camera pixel values read <b>{fmt(nFrames * PIXELS)}</b> ({nFrames} frames)</span>
          <span>events <b>{fmt(nEv)}</b></span>
          <span>whole clip: <b>{fmt(total)}</b> events vs <b>{fmt(totalPx)}</b> pixel values</span>
        </>
      }
      caption={
        <>
          <span className="fig-title">An event sensor reports the moving hand, not the whole picture.</span> Left: a synthetic {SENSOR.W} × {SENSOR.H}-pixel
          event camera looking at a hand in front of a textured wall. Each pixel fires on its own when its log brightness changes by a contrast
          step ({SENSOR.C}); teal pixels got brighter and amber ones darker in the last 20 ms. Right, panel A: the event rate over time (one event per ms
          equals one thousand per second); panel B: when a {FPS} fps frame camera would read all {fmt(PIXELS)} pixels; panel C: the hand's speed on the
          sensor. The rate tracks the speed: a still hand leaves only sparse background noise, a wave produces bursts at each swing, and a fast swipe
          gives one sharp peak. The frame camera reads the same number of pixels in every scene. The model is the standard textbook pixel model, not a
          specific commercial sensor.
        </>
      }
      meta={
        <>
          <span>Evidence: SYNTHETIC, contrast-threshold pixel model with made-up scene, seed {SEED + 30}</span>
          <span>Not a recording and not MorphoNerva hardware. Intended use only.</span>
        </>
      }
    >
      <div className="ap-grid2">
        <EventView ev={ev} t={t >= T ? SNAP[scene] : t} windowMs={20} snapshotT={SNAP[scene]} title="Synthetic event camera view of a hand" />
        <div className="ap-scroll" tabIndex={0} role="region" aria-label="Plot, hand-gesture example (scrolls sideways on narrow screens)">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            className="ap-svg"
            role="img"
            aria-label={`Event rate, frame times and hand speed over ${T} ms for ${SCENES.find((s) => s.id === scene)!.label}.`}
            onPointerMove={(e) => sweep.setHover(pointerTime(e, T))}
            onPointerLeave={() => sweep.setHover(null)}
          >
            <defs><clipPath id="ap-g-clip"><rect x={PAD_L} y={0} width={(t / T) * PLOT_W} height={VB_H} /></clipPath></defs>
            <text x={PAD_L} y={20} className="ap-t ap-head">A · Event rate (thousand events per second)</text>
            <text x={PAD_L} y={170} className="ap-t ap-head">B · Frame camera exposures ({FPS} fps), each reads all {fmt(PIXELS)} pixels</text>
            <text x={PAD_L} y={220} className="ap-t ap-head">C · Hand speed on the sensor (pixels per ms)</text>
            {[A, F, S].map((p, i) => <rect key={i} x={PAD_L} y={p.y0} width={PLOT_W} height={p.y1 - p.y0} className="ap-frame" />)}
            <Grid tEnd={T} step={100} y0={A.y0} y1={S.y1} />
            {[0, rmax / 2, rmax].map((v) => (
              <text key={v} x={PAD_L - 8} y={YA(v) + 4} textAnchor="end" className="ap-t ap-tick">{v}</text>
            ))}
            {[0, 0.25, 0.5].map((v) => (
              <text key={v} x={PAD_L - 8} y={S.y1 - (v / S.max) * (S.y1 - S.y0) + 4} textAnchor="end" className="ap-t ap-tick">{v}</text>
            ))}
            <g clipPath="url(#ap-g-clip)">{layer}</g>
            <line x1={X(t)} x2={X(t)} y1={A.y0} y2={S.y1} className="ap-cursor" />
            <TimeAxis tEnd={T} y={S.y1 + 18} step={100} unit="Time (ms)" />
          </svg>
        </div>
      </div>
    </Shell>
  );
}
