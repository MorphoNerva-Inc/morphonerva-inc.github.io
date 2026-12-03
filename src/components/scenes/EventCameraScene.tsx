import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

/*
 * EventCameraScene — MORP-155 (Website v3.1, MORP-122).
 * One moving ball over a pixel grid, read out two ways: a frame camera that
 * transmits every pixel on every tick, and an event sensor where only
 * changing pixels emit. All data synthetic and illustrative.
 */

const COLS = 22;
const ROWS = 13;
const CELLS = COLS * ROWS;
const SPACING = 0.155;
const FRAME_PERIOD = 0.25; // 4 fps fixed frame clock (illustrative)
const BALL_R = 2.3; // ball radius in cells
const SPEED = 0.85; // rad/s

const PANEL_X = 2.05;

interface CamSim {
  theta: number;
  moving: boolean;
  frameT: number;
  sampleT: number;
  frames: number;
  eventsTotal: number;
  windowEvents: number;
  windowT: number;
  eventRate: number;
}

function createSim(): CamSim {
  return { theta: 0, moving: true, frameT: 0, sampleT: 0, frames: 0, eventsTotal: 0, windowEvents: 0, windowT: 0, eventRate: 0 };
}

function ballCell(theta: number): { x: number; y: number } {
  return {
    x: (COLS - 1) / 2 + Math.cos(theta) * 7.4,
    y: (ROWS - 1) / 2 + Math.sin(theta * 2) * 4.1,
  };
}

function cellPos(col: number, row: number): [number, number] {
  return [(col - (COLS - 1) / 2) * SPACING, (row - (ROWS - 1) / 2) * SPACING];
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const FRAME_DIM = new THREE.Color('#12242f');
const FRAME_LIT = new THREE.Color('#cdeeff');
const EVENT_DIM = new THREE.Color('#0a141c');
const EVENT_LIT = new THREE.Color('#7bf7dc');

function PixelGrid({
  sim,
  active,
  kind,
  frameRef,
  eventRef,
}: {
  sim: CamSim;
  active: boolean;
  kind: 'frame' | 'event';
  frameRef: React.RefObject<HTMLParagraphElement | null>;
  eventRef: React.RefObject<HTMLParagraphElement | null>;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const ball = useRef<THREE.Mesh>(null);
  const bright = useMemo(() => new Float32Array(CELLS).fill(kind === 'frame' ? 1 : 0), [kind]);
  const last = useRef(0);

  useFrame((state, rawDelta) => {
    if (!active) return;
    const dt = Math.min(rawDelta, 0.05);
    const m = mesh.current;
    if (!m) return;
    // Advance the shared scene clock once (the frame panel owns it).
    if (kind === 'frame' && sim.moving) sim.theta += dt * SPEED;

    if (kind === 'frame') {
      // Fixed-rate full readout: every pixel fires on every tick.
      sim.frameT -= dt;
      if (sim.frameT <= 0) {
        sim.frameT += FRAME_PERIOD;
        sim.frames += 1;
        bright.fill(1);
      }
      const decay = Math.exp(-dt * 2.4);
      for (let i = 0; i < CELLS; i++) bright[i] *= decay;
    } else {
      // Sparse readout: only cells under the moving edge emit.
      const decay = Math.exp(-dt * 5.5);
      for (let i = 0; i < CELLS; i++) bright[i] *= decay;
      if (sim.moving) {
        const b = ballCell(sim.theta);
        let hits = 0;
        for (let row = 0; row < ROWS; row++) {
          for (let col = 0; col < COLS; col++) {
            const dx = col - b.x;
            const dy = row - b.y;
            if (dx * dx + dy * dy <= BALL_R * BALL_R) {
              const i = row * COLS + col;
              if (bright[i] < 0.5) hits += 1;
              bright[i] = 1;
            }
          }
        }
        sim.windowEvents += hits;
        sim.eventsTotal += hits;
      }
      sim.windowT += dt;
      if (sim.windowT >= 1) {
        sim.eventRate = sim.windowEvents / sim.windowT;
        sim.windowEvents = 0;
        sim.windowT = 0;
      }
    }

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col;
        dummy.position.set(...cellPos(col, row), 0);
        dummy.scale.setScalar(0.92);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        tmpColor.copy(kind === 'frame' ? FRAME_DIM : EVENT_DIM).lerp(kind === 'frame' ? FRAME_LIT : EVENT_LIT, bright[i]);
        m.setColorAt(i, tmpColor);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;

    // Ball marker follows the scene in both panels.
    if (ball.current) {
      ball.current.visible = sim.moving;
      if (sim.moving) {
        const b = ballCell(sim.theta);
        ball.current.position.set(
          (b.x - (COLS - 1) / 2) * SPACING,
          (b.y - (ROWS - 1) / 2) * SPACING,
          0.22,
        );
      }
    }

    // DOM readouts at ~8 Hz without re-rendering React.
    if (state.clock.elapsedTime - last.current > 0.12) {
      last.current = state.clock.elapsedTime;
      if (kind === 'frame' && frameRef.current) {
        frameRef.current.textContent =
          `frames ${sim.frames} · ${CELLS} px/frame · every tick transmits the full grid (synthetic).`;
      }
      if (kind === 'event' && eventRef.current) {
        eventRef.current.textContent =
          sim.moving
            ? `~${Math.round(sim.eventRate)} events/s · only edge pixels emit · total ${sim.eventsTotal} (synthetic).`
            : `~0 events/s · static scene stays silent · total ${sim.eventsTotal} (synthetic).`;
      }
    }
  });

  return (
    <group position={[kind === 'frame' ? -PANEL_X : PANEL_X, 0, 0]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, CELLS]}>
        <planeGeometry args={[SPACING * 0.86, SPACING * 0.86]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      {kind === 'frame' ? (
        <mesh ref={ball}>
          <sphereGeometry args={[BALL_R * SPACING * 0.82, 20, 20]} />
          <meshBasicMaterial color="#e8f6ff" toneMapped={false} transparent opacity={0.9} />
        </mesh>
      ) : (
        <mesh ref={ball}>
          <sphereGeometry args={[BALL_R * SPACING * 0.82, 12, 8]} />
          <meshBasicMaterial color="#7bf7dc" wireframe transparent opacity={0.55} />
        </mesh>
      )}
    </group>
  );
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Reduced-motion / no-WebGL still: full grid vs sparse edge pixels. */
function CameraPoster() {
  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 14; col++) {
      const dx = col - 7;
      const dy = row - 4;
      const edge = Math.abs(dx * dx + dy * dy - 9) < 4;
      cells.push(
        <g key={`${row}-${col}`}>
          <rect x={20 + col * 16} y={10 + row * 16} width={13} height={13} rx={2} fill={edge ? '#7bf7dc' : '#12242f'} />
          <rect x={280 + col * 16} y={10 + row * 16} width={13} height={13} rx={2} fill="#cdeeff" opacity={0.85} />
        </g>,
      );
    }
  }
  return (
    <svg viewBox="0 0 520 160" width="100%" role="img" aria-label="Static comparison: frame camera transmits the full grid, event sensor transmits only edge pixels">
      {cells}
      <text x={20} y={152} fontSize="12" fill="#9cb0bc" fontFamily="monospace">EVENT: edge pixels only</text>
      <text x={280} y={152} fontSize="12" fill="#9cb0bc" fontFamily="monospace">FRAME: full grid every tick</text>
    </svg>
  );
}

export default function EventCameraScene() {
  const root = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLParagraphElement | null>(null);
  const eventRef = useRef<HTMLParagraphElement | null>(null);
  const sim = useMemo(createSim, []);
  const [running, setRunning] = useState(true);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [moving, setMoving] = useState(true);

  useEffect(() => {
    sim.moving = moving;
  }, [sim, moving]);

  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    setWebgl(hasWebGL());
    if (mq.matches) setRunning(false);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 });
    observer.observe(rootEl);
    const onPreference = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
      setRunning(!event.matches);
    };
    mq.addEventListener('change', onPreference);
    return () => {
      observer.disconnect();
      mq.removeEventListener('change', onPreference);
    };
  }, []);

  const active = running && visible && !reduced && webgl;
  const showCanvas = !reduced && webgl;

  return (
    <figure className="camera-island" ref={root} data-gsap-reveal aria-labelledby="camera-fig-title">
      <div className="island-stage">
        <div className="island-poster" aria-hidden="true" />
        <div className="island-labels" aria-hidden="true">
          <span>FRAME CAMERA · fixed 4 fps</span>
          <span>EVENT SENSOR · sparse</span>
        </div>
        {showCanvas ? (
          <Canvas
            dpr={[1, typeof window !== 'undefined' && window.innerWidth < 720 ? 1.1 : 1.5]}
            camera={{ position: [0, 0, 6.4], fov: 40 }}
            frameloop={active ? 'always' : 'never'}
            gl={{ antialias: true, alpha: true }}
          >
            <PixelGrid sim={sim} active={active} kind="frame" frameRef={frameRef} eventRef={eventRef} />
            <PixelGrid sim={sim} active={active} kind="event" frameRef={frameRef} eventRef={eventRef} />
          </Canvas>
        ) : (
          <CameraPoster />
        )}
        <div className="island-controls" role="group" aria-label="Sensor comparison controls">
          <button className="btn-ghost" type="button" aria-pressed={running} disabled={reduced || !webgl} onClick={() => setRunning((v) => !v)}>
            {running ? 'Pause' : reduced ? 'Paused for reduced motion' : 'Play'}
          </button>
          <button
            className="btn-ghost" type="button" aria-pressed={moving} disabled={reduced || !webgl}
            style={moving ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
            onClick={() => setMoving((v) => !v)}
          >
            {moving ? 'Moving object' : 'Static scene'}
          </button>
        </div>
      </div>
      <figcaption>
        <strong id="camera-fig-title">Same scene, two readout budgets.</strong>{' '}
        The frame camera re-transmits all 286 pixels on every 4 fps tick — even when nothing moves.
        The event sensor emits only the edge pixels the ball crosses, and falls silent on a static
        scene. Same motion, far fewer packets. Synthetic scene — illustrative, not measured data.{' '}
        <em>Hardware takeaway: sparse sensing makes memory traffic and dynamic power proportional
        to scene activity, not pixel count — that is the bandwidth an event-driven core never has
        to move.</em>
      </figcaption>
      <div className="island-readouts">
        <p ref={frameRef}>frames 0 · 286 px/frame · every tick transmits the full grid (synthetic).</p>
        <p ref={eventRef}>~0 events/s · only edge pixels emit (synthetic).</p>
      </div>
      <style>{`
        .camera-island{margin:0}
        .camera-island .island-stage{position:relative;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#0c2531 0%,#09131d 55%,#060a12 100%);height:400px}
        @media(max-width:640px){.camera-island .island-stage{height:380px}}
        .camera-island canvas{position:absolute!important;inset:0;z-index:1}
        .camera-island .island-poster{position:absolute;inset:0;background:radial-gradient(circle at 24% 55%,#67d8ff22 0%,transparent 35%),radial-gradient(circle at 76% 55%,#2dd4bf22 0%,transparent 35%)}
        .camera-island svg{position:relative;z-index:1;display:block;padding:2.2rem 1rem 1rem}
        .camera-island .island-labels{position:absolute;z-index:2;top:.8rem;left:0;right:0;display:flex;justify-content:space-around;color:#9cb0bc;font:11px var(--font-mono,monospace);pointer-events:none}
        .camera-island .island-labels span:last-child{color:#7bf7dc}
        .camera-island .island-controls{position:absolute;z-index:2;left:1rem;bottom:1rem;display:flex;gap:.5rem;flex-wrap:wrap}
        .camera-island figcaption{margin-top:.9rem;font-size:.95rem;color:var(--text-muted)}
        .camera-island figcaption strong{color:var(--text)}
        .camera-island figcaption em{color:var(--text)}
        .camera-island .island-readouts{display:grid;grid-template-columns:1fr 1fr;gap:.6rem;margin-top:.6rem}
        .camera-island .island-readouts p{font-family:var(--font-mono);font-size:.76rem;color:var(--text);background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin:0}
        .camera-island .island-readouts p:last-child{border-left:3px solid var(--accent-teal)}
        @media(max-width:640px){.camera-island .island-readouts{grid-template-columns:1fr}}
      `}</style>
    </figure>
  );
}
