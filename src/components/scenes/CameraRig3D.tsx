import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * CameraRig3D — Website v3.3, Technology.
 * One synthetic moving object seen two ways from the same camera position and the same
 * time origin: a frame sensor (every pixel, fixed 4 Hz) and an event sensor (only pixels
 * whose brightness changed, as x, y, t, polarity). Events trail back along the time axis
 * as a space-time cloud and feed a conceptual core.
 * ALL DATA SYNTHETIC. This is a teaching model, not a recording and not a camera measurement.
 */

const COLS = 24, ROWS = 14, CELL = 0.12;
const R = 2.1; // object radius in cells
const SPEED = 0.9; // rad/s
const FRAME_T = 0.25;
const MAX_EV = 900;
const T_SPAN = 2.2; // seconds of event history shown
const Z_PER_S = 1.0; // world units of depth per second of history

interface Sim { theta: number; acc: number; ft: number; frames: number; events: number; win: number[]; prev: Uint8Array; frame: Uint8Array; }
const newSim = (): Sim => ({ theta: 0, acc: 0, ft: 0, frames: 0, events: 0, win: [], prev: new Uint8Array(COLS * ROWS), frame: new Uint8Array(COLS * ROWS) });

function mask(theta: number, out: Uint8Array) {
  const cx = (COLS - 1) / 2 + Math.cos(theta) * 8, cy = (ROWS - 1) / 2 + Math.sin(theta * 2) * 3.6;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) out[j * COLS + i] = (i - cx) ** 2 + (j - cy) ** 2 < R * R ? 1 : 0;
  return { cx, cy };
}
const px = (i: number) => (i - (COLS - 1) / 2) * CELL;
const py = (j: number) => ((ROWS - 1) / 2 - j) * CELL;

const PANEL_X = 0.7;
const FRAME_Y = 1.25, EVENT_Y = -0.9;

function Rig({ sim, active, onTick }: { sim: Sim; active: boolean; onTick: () => void }) {
  const ball = useRef<THREE.Mesh>(null);
  const frameMesh = useRef<THREE.InstancedMesh>(null);
  const flash = useRef<THREE.MeshStandardMaterial>(null);
  const evPos = useMemo(() => new Float32Array(MAX_EV * 3), []);
  const evCol = useMemo(() => new Float32Array(MAX_EV * 3), []);
  const evT = useRef(new Float32Array(MAX_EV).fill(-1e9));
  const evX = useRef(new Float32Array(MAX_EV));
  const evY = useRef(new Float32Array(MAX_EV));
  const evP = useRef(new Uint8Array(MAX_EV));
  const head = useRef(0);
  const clock = useRef(0);
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(evPos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(evCol, 3));
    return g;
  }, [evPos, evCol]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const on = useMemo(() => new THREE.Color('#5eead4'), []);
  const off = useMemo(() => new THREE.Color('#f472b6'), []);
  const lit = useMemo(() => new THREE.Color('#e0f2fe'), []);
  const dim = useMemo(() => new THREE.Color('#14232e'), []);

  useEffect(() => {
    // initial static frame so the poster state is meaningful when paused
    const m = frameMesh.current; if (!m) return;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      dummy.position.set(px(i), py(j), 0); dummy.updateMatrix(); m.setMatrixAt(j * COLS + i, dummy.matrix); m.setColorAt(j * COLS + i, dim);
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    mask(0, sim.prev);
  }, [dummy, dim, sim]);

  useFrame((_, raw) => {
    if (!active) return;
    const dt = Math.min(raw, 0.05);
    sim.acc += dt; clock.current += dt;
    const STEP = 1 / 120;
    while (sim.acc >= STEP) {
      sim.acc -= STEP; sim.theta += SPEED * STEP;
      const cur = new Uint8Array(COLS * ROWS); mask(sim.theta, cur);
      for (let k = 0; k < cur.length; k++) {
        if (cur[k] !== sim.prev[k]) {
          const h = head.current++ % MAX_EV;
          evT.current[h] = clock.current; evX.current[h] = px(k % COLS); evY.current[h] = py(Math.floor(k / COLS)); evP.current[h] = cur[k];
          sim.events++; sim.win.push(clock.current);
        }
      }
      sim.prev = cur;
    }
    while (sim.win.length && sim.win[0] < clock.current - 1) sim.win.shift();

    // frame sensor: sample the whole array at a fixed rate
    sim.ft += dt;
    if (sim.ft >= FRAME_T && frameMesh.current) {
      sim.ft = 0; sim.frames++;
      mask(sim.theta, sim.frame);
      for (let k = 0; k < sim.frame.length; k++) frameMesh.current.setColorAt(k, sim.frame[k] ? lit : dim);
      if (frameMesh.current.instanceColor) frameMesh.current.instanceColor.needsUpdate = true;
    }

    // event cloud: x,y fixed, depth = age
    for (let n = 0; n < MAX_EV; n++) {
      const age = clock.current - evT.current[n];
      if (age > T_SPAN || age < 0) { evPos[n * 3 + 1] = -50; continue; }
      evPos[n * 3] = PANEL_X + evX.current[n] * 0 + evX.current[n];
      evPos[n * 3 + 1] = EVENT_Y + evY.current[n];
      evPos[n * 3 + 2] = -age * Z_PER_S;
      const c = evP.current[n] ? on : off;
      const f = 0.45 + 0.55 * (1 - age / T_SPAN);
      evCol[n * 3] = c.r * f; evCol[n * 3 + 1] = c.g * f; evCol[n * 3 + 2] = c.b * f;
    }
    (geom.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geom.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    const { cx, cy } = mask(sim.theta, new Uint8Array(COLS * ROWS));
    if (ball.current) ball.current.position.set(-4.3 + px(Math.round(cx)) * 0.0 + (cx - (COLS - 1) / 2) * CELL * 1.0, ((ROWS - 1) / 2 - cy) * CELL, 0);
    if (flash.current) flash.current.emissiveIntensity = 0.3 + Math.min(sim.win.length / 60, 1.2);
    onTick();
  });

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      {/* scene: backdrop and moving object */}
      <mesh position={[-4.3, 0, -0.4]}><boxGeometry args={[3.4, 2.2, 0.06]} /><meshStandardMaterial color="#1e293b" roughness={0.9} /></mesh>
      <mesh ref={ball} position={[-4.3, 0, 0]}><sphereGeometry args={[R * CELL, 24, 16]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.35} /></mesh>
      {/* camera body + lens, facing the scene */}
      <group position={[-1.9, 0, 0]}>
        <mesh><boxGeometry args={[0.9, 0.7, 0.7]} /><meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} /></mesh>
        <mesh position={[-0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.26, 0.3, 0.4, 24]} /><meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[-0.82, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.03, 24]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.5} /></mesh>
      </group>
      {/* two sensor read-outs */}
      <group position={[PANEL_X, FRAME_Y, 0]}>
        <instancedMesh ref={frameMesh} args={[undefined, undefined, COLS * ROWS]}>
          <boxGeometry args={[CELL * 0.86, CELL * 0.86, 0.02]} /><meshBasicMaterial />
        </instancedMesh>
      </group>
      <mesh position={[PANEL_X, EVENT_Y, 0]}><planeGeometry args={[COLS * CELL, ROWS * CELL]} /><meshBasicMaterial color="#0b1520" transparent opacity={0.6} /></mesh>
      <points geometry={geom} frustumCulled={false}><pointsMaterial vertexColors size={0.15} sizeAttenuation transparent depthWrite={false} /></points>
      {/* conceptual core, receives the event stream */}
      <mesh position={[PANEL_X, EVENT_Y, -T_SPAN * Z_PER_S - 0.5]}><boxGeometry args={[1.6, 0.9, 0.5]} /><meshStandardMaterial ref={flash} color="#1e293b" emissive="#34d399" emissiveIntensity={0.3} /></mesh>
    </>
  );
}

function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/** Scale the camera distance to the viewport aspect on mount and on every
 *  resize (rotation, window resize), so the rig stays framed at any width. */
function RigFit() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(size.height, 1);
    const k = Math.max(1, 1.45 / aspect);
    c.position.set(4.2 * k, 2.2 * k, 7.4 * k);
    c.lookAt(-0.3, 0, -1.2);
  }, [camera, size]);
  return null;
}

export default function CameraRig3D() {
  const root = useRef<HTMLElement>(null);
  const focused = useMotionFocus(root);
  const sim = useMemo(newSim, []);
  const [running, setRunning] = useState(true);
  const [webgl, setWebgl] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [reduced, setReduced] = useState(false);
  const readout = useRef<HTMLParagraphElement>(null);
  const tickN = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches); if (mq.matches) setRunning(false);
    setWebgl(hasWebGL()); setMounted(true);
  }, []);

  const onTick = () => {
    if (++tickN.current % 6 || !readout.current) return;
    const px = COLS * ROWS;
    readout.current.textContent = `Frame sensor: ${sim.frames} frames x ${px} pixels = ${sim.frames * px} values sent. Event sensor: ${sim.events} events (${sim.win.length} in the last second). Synthetic, same motion and time origin.`;
  };
  const active = running && focused && webgl;

  return (
    <figure className="crig" ref={root} aria-labelledby="crig-cap">
      <div className="crig__stage">
        {mounted && webgl ? (
          <Canvas dpr={[1, 1.5]} frameloop={active ? 'always' : 'demand'} camera={{ position: [4.2, 2.2, 7.4], fov: 40 }} gl={{ antialias: true, alpha: true }}>
            <RigFit />
            <Rig sim={sim} active={active} onTick={onTick} />
          </Canvas>
        ) : (
          <div className="crig__poster" aria-hidden="true"><span>scene</span><i>&rarr;</i><span>camera</span><i>&rarr;</i><span>frames: every pixel, 4 Hz</span><span>events: only changes, x,y,t,polarity</span><i>&rarr;</i><span>core</span></div>
        )}
        {mounted && webgl && <button className="btn-ghost crig__play" type="button" aria-pressed={running} onClick={() => setRunning((v) => !v)}>{running ? 'Pause' : reduced ? 'Play (paused for reduced motion)' : 'Play'}</button>}
      </div>
      <ul className="crig__legend"><li>Left: scene and camera</li><li>Top panel: frame sensor, every pixel at a fixed 4 Hz</li><li>Lower panel: event sensor; each point is one event, older ones trail into the page (time axis)</li><li>Teal = brighter, pink = darker; green block = conceptual core</li></ul>
      <p className="crig__read" ref={readout} aria-live="off">Frame sensor and event sensor read the same synthetic motion. Press Play to count values sent by each.</p>
      <figcaption id="crig-cap">
        One synthetic object, one camera position, one time origin. Teal and pink points are brightness-up and brightness-down events at their pixel (x, y), pushed back in depth by age (t).
        Frames are a synthetic render of the same object, not a conventional camera measurement; this is not a recording.
        <em> Hardware takeaway: events scale with how much changes, not with pixels times frame rate.</em>
      </figcaption>
      <style>{`
        .crig{margin:1.2rem 0}
        .crig__stage{position:relative;height:460px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 30%,#12333f 0%,#0a1520 60%,#060a12 100%)}
        @media(max-width:640px){.crig__stage{height:340px}}
        .crig__stage canvas{position:absolute!important;inset:0}
        .crig__poster{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:.6rem;flex-wrap:wrap;padding:1rem;color:#cbd5e1;font-size:.9rem}
        .crig__poster span{border:1px solid #334155;border-radius:8px;padding:.5rem .7rem;background:#0f172a}
        .crig__legend{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;list-style:none;padding:0;margin:.7rem 0 0;font-size:.82rem;color:var(--text-muted)}
        .crig__play{position:absolute;left:1rem;bottom:1rem;z-index:2}
        .crig__read{font-family:var(--font-mono);font-size:.78rem;color:var(--text);background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin-top:.6rem}
        .crig figcaption{margin-top:.7rem;font-size:.92rem;color:var(--text-muted)}
        .crig figcaption em{color:var(--text)}
      `}</style>
    </figure>
  );
}
