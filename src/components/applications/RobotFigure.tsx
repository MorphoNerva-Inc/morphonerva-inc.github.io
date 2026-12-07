import { useMemo, useState } from 'react';
import EventView from './EventView';
import { ROBOT, SEED, countUpTo, simRobot, type RobotScene } from './sim';
import { Grid, PAD_L, PLOT_W, Shell, TimeAxis, VB_W, fmt, pointerTime, useSweep } from './Shell';

/* Robotics: a small mobile robot approaching an obstacle with an event camera, braking on time to contact. SYNTHETIC. */

const SCENES = [
  { id: 'approach', label: 'Obstacle ahead' },
  { id: 'cruise', label: 'Open corridor' },
  { id: 'parked', label: 'Robot parked' },
];
const T = ROBOT.T_END;
const X = (t: number) => PAD_L + (t / T) * PLOT_W;
const A = { y0: 30, y1: 150 };
const D = { y0: 182, y1: 292, max: 3.2 };
const VB_H = 350;
const YD = (m: number) => D.y1 - (Math.min(m, D.max) / D.max) * (D.y1 - D.y0);

export default function RobotFigure() {
  const [scene, setScene] = useState<RobotScene>('approach');
  const sim = useMemo(() => simRobot(scene), [scene]);
  const sweep = useSweep(T, 0.6, scene);
  const t = sweep.t;
  const { ev, kin } = sim;

  const { layer, rmax } = useMemo(() => {
    const bin = 20; // ms
    const nb = T / bin;
    const r = new Float32Array(nb);
    for (let i = 0; i < ev.t.length; i++) r[Math.min(nb - 1, Math.floor(ev.t[i] / bin))]++;
    for (let k = 0; k < nb; k++) r[k] /= bin; // events per ms = thousand per second
    const rmax = Math.max(5, Math.ceil(Math.max(...r) / 5) * 5);
    const YA = (v: number) => A.y1 - (v / rmax) * (A.y1 - A.y0);
    let d = `M${X(0)},${A.y1}`;
    for (let k = 0; k < nb; k++) d += `L${X(k * bin).toFixed(1)},${YA(r[k]).toFixed(1)}L${X((k + 1) * bin).toFixed(1)},${YA(r[k]).toFixed(1)}`;
    d += `L${X(T)},${A.y1}Z`;
    let dist = '';
    if (scene !== 'cruise') for (let k = 0; k <= T; k += 10) dist += `${k ? 'L' : 'M'}${X(k).toFixed(1)},${YD(kin.d[k]).toFixed(1)}`;
    return {
      rmax,
      layer: (
        <g>
          <path d={d} className="ap-area" />
          {dist && <path d={dist} className="ap-line2" fill="none" />}
        </g>
      ),
    };
  }, [ev, kin, scene]);
  const YA = (v: number) => A.y1 - (v / rmax) * (A.y1 - A.y0);

  const ti = Math.min(T, Math.max(0, Math.round(t)));
  const v = kin.v[ti];
  const dNow = kin.d[ti];
  const ttc = scene === 'approach' && v > 0.01 ? dNow / v : null;
  const nEv = countUpTo(ev.t, t);
  const brake = kin.brakeAt;

  return (
    <Shell
      sweep={sweep}
      scenes={SCENES}
      scene={scene}
      setScene={(s) => setScene(s as RobotScene)}
      evidence="Synthetic"
      ariaControls="Robotics figure controls"
      readout={
        <>
          <span>t = <b>{(t / 1000).toFixed(2)}</b> s</span>
          <span>speed <b>{v.toFixed(2)}</b> m/s</span>
          {scene !== 'cruise' && <span>distance <b>{dNow.toFixed(2)}</b> m</span>}
          {scene === 'approach' && <span>time to contact <b>{ttc === null ? 'stopped' : `${ttc.toFixed(2)} s`}</b></span>}
          <span>events so far <b>{fmt(nEv)}</b></span>
        </>
      }
      caption={
        <>
          <span className="fig-title">Approaching an obstacle makes the event rate climb, which is exactly when the robot needs to react.</span> A
          small robot drives at {ROBOT.V0} m/s with a forward-looking synthetic event camera mounted 0.3 m above the floor. Left: the events of the last
          30 ms; the box ahead grows on the sensor as the robot closes in, and the floor texture streams past below. Panel A is the event rate in
          thousands per second; panel B is the true distance to the box. The time to contact is distance divided by speed; it can also be read straight
          from how fast the box's edges expand. When it falls to {ROBOT.TTC_BRAKE} s the robot brakes at {ROBOT.DECEL} m/s² and stops short of the box,
          and the event rate falls with the motion. With an open corridor only the floor moves, and a parked robot sees almost nothing, so an
          event-driven pipeline idles until the scene changes.
        </>
      }
      meta={
        <>
          <span>Evidence: SYNTHETIC, pinhole camera and constant-deceleration models with made-up scene, seed {SEED + 50}</span>
          <span>Braking uses the simulated geometry, not a perception model. Intended use only.</span>
        </>
      }
    >
      <div className="ap-grid2">
        <EventView ev={ev} t={t >= T ? (scene === 'approach' ? 1980 : 1500) : t} windowMs={30} snapshotT={scene === 'approach' ? 1980 : 1500} title="Synthetic forward event camera on a mobile robot" />
        <div className="ap-scroll" tabIndex={0} role="region" aria-label="Plot, robot-obstacle example (scrolls sideways on narrow screens)">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            className="ap-svg"
            role="img"
            aria-label={`Event rate and distance to obstacle over 3 seconds for ${SCENES.find((s) => s.id === scene)!.label}.`}
            onPointerMove={(e) => sweep.setHover(pointerTime(e, T))}
            onPointerLeave={() => sweep.setHover(null)}
          >
            <defs><clipPath id="ap-r-clip"><rect x={PAD_L} y={0} width={(t / T) * PLOT_W} height={VB_H} /></clipPath></defs>
            <text x={PAD_L} y={20} className="ap-t ap-head">A · Event rate (thousand events per second, 20 ms bins)</text>
            <text x={PAD_L} y={174} className="ap-t ap-head">B · Distance to the obstacle (m){scene === 'cruise' ? ': none in view' : ''}</text>
            {[A, D].map((p, i) => <rect key={i} x={PAD_L} y={p.y0} width={PLOT_W} height={p.y1 - p.y0} className="ap-frame" />)}
            <Grid tEnd={T} step={500} y0={A.y0} y1={D.y1} />
            {[0, rmax / 2, rmax].map((n) => (
              <text key={n} x={PAD_L - 8} y={YA(n) + 4} textAnchor="end" className="ap-t ap-tick">{n}</text>
            ))}
            {[0, 1, 2, 3].map((m) => (
              <text key={m} x={PAD_L - 8} y={YD(m) + 4} textAnchor="end" className="ap-t ap-tick">{m}</text>
            ))}
            <g clipPath="url(#ap-r-clip)">
              {layer}
              {brake >= 0 && (
                <g>
                  <line x1={X(brake)} x2={X(brake)} y1={A.y0} y2={D.y1} className="ap-marker" />
                  <text x={X(brake) + 5} y={D.y0 + 14} className="ap-t ap-tick">brake: time to contact {ROBOT.TTC_BRAKE} s</text>
                </g>
              )}
            </g>
            <line x1={X(t)} x2={X(t)} y1={A.y0} y2={D.y1} className="ap-cursor" />
            <TimeAxis tEnd={T} y={D.y1 + 18} step={500} unit="Time (s)" scale={0.001} />
          </svg>
        </div>
      </div>
    </Shell>
  );
}
