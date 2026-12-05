import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * ApplicationScenes — Website v3.3.
 * Three recognisable scenes, each telling the same chain:
 *   environment -> sensor -> physical change -> events -> conceptual core -> output.
 * Procedural geometry (no downloads), synthetic signals, illustrative only.
 * Not a MorphoNerva product, measured data or customer deployment.
 */

type SceneId = 'machine' | 'buoy' | 'robot';

const SCENES: { id: SceneId; label: string; env: string; sensor: string; change: string; out: string }[] = [
  {
    id: 'machine', label: 'Machine health',
    env: 'Motor on a plant floor', sensor: 'Vibration sensor on the housing',
    change: 'A worn bearing adds a sharp impulse every revolution',
    out: 'Core reports "bearing impulse" instead of streaming raw samples',
  },
  {
    id: 'buoy', label: 'Remote buoy',
    env: 'Open water, solar-powered buoy', sensor: 'Motion and level sensor on the mast',
    change: 'Rare swell peaks stand out from calm rocking',
    out: 'Core wakes the radio only for notable swell events',
  },
  {
    id: 'robot', label: 'Robot vision',
    env: 'Robot arm in a workcell', sensor: 'Event camera on the wrist',
    change: 'A part crosses the view; only changing pixels respond',
    out: 'Core flags "object moved" with microsecond-scale timestamps',
  },
];

const SENSOR: Record<SceneId, THREE.Vector3> = {
  machine: new THREE.Vector3(-2.4, 0.95, 0.35),
  buoy: new THREE.Vector3(-2.5, 1.55, 0),
  robot: new THREE.Vector3(-2.0, 1.55, 0.3),
};
const CORE = new THREE.Vector3(2.9, 0.75, 0);
const POOL = 48;

/** Deterministic hash noise in [0,1). */
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Event rate (per second) of the physical change for each scene at time t. */
function activity(id: SceneId, t: number): number {
  if (id === 'machine') { const ph = (t * 2.2) % 1; return ph < 0.1 ? 90 : 3; } // impulse each revolution
  if (id === 'buoy') { const w = Math.sin(t * 0.9) + 0.6 * Math.sin(t * 0.37 + 1); return w > 1.0 ? 40 : 1.5; }
  const ph = (t * 0.35) % 1; return ph > 0.25 && ph < 0.75 ? 55 : 1; // part crosses the view
}

function Events({ id, active, onHit }: { id: SceneId; active: boolean; onHit: () => void }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POOL * 3), 3));
    return g;
  }, []);
  const age = useRef(new Float32Array(POOL).fill(-1));
  const seed = useRef(1);
  const next = useRef(0);
  const acc = useRef(0);
  const clock = useRef(0);
  useFrame((_, raw) => {
    if (!active) return;
    const dt = Math.min(raw, 0.05);
    clock.current += dt;
    acc.current += activity(id, clock.current) * dt;
    const from = SENSOR[id];
    while (acc.current >= 1) {
      acc.current -= 1;
      age.current[next.current % POOL] = 0;
      next.current += 1;
    }
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < POOL; i++) {
      let a = age.current[i];
      if (a < 0) { pos.setXYZ(i, 0, -50, 0); continue; }
      a += dt / 1.4; // 1.4 s transit
      if (a >= 1) { age.current[i] = -1; onHit(); pos.setXYZ(i, 0, -50, 0); continue; }
      age.current[i] = a;
      const j = (rnd(i + seed.current) - 0.5) * 0.18;
      pos.setXYZ(i, from.x + (CORE.x - from.x) * a, from.y + (CORE.y - from.y) * a + Math.sin(a * Math.PI) * 0.9 + j, from.z + j);
    }
    pos.needsUpdate = true;
  });
  return (
    <points geometry={geom}>
      <pointsMaterial color="#67e8f9" size={0.17} sizeAttenuation transparent opacity={0.95} depthWrite={false} />
    </points>
  );
}

function Core({ hits }: { hits: React.MutableRefObject<number> }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    if (!mat.current) return;
    hits.current = Math.max(0, hits.current - dt * 3);
    mat.current.emissiveIntensity = 0.25 + Math.min(hits.current, 1.2);
  });
  return (
    <group position={[CORE.x, 0, 0]}>
      <mesh position={[0, 0.12, 0]}><boxGeometry args={[1.5, 0.12, 1.5]} /><meshStandardMaterial color="#14532d" roughness={0.7} /></mesh>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.95, 0.5, 0.95]} />
        <meshStandardMaterial ref={mat} color="#1e293b" emissive="#34d399" emissiveIntensity={0.25} metalness={0.4} roughness={0.35} />
      </mesh>
      {[-0.6, -0.3, 0, 0.3, 0.6].map((z) => (
        <group key={z}>
          <mesh position={[-0.62, 0.2, z]}><boxGeometry args={[0.2, 0.04, 0.08]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} /></mesh>
          <mesh position={[0.62, 0.2, z]}><boxGeometry args={[0.2, 0.04, 0.08]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  );
}

const steel = { color: '#64748b', metalness: 0.7, roughness: 0.4 } as const;

function Machine({ active }: { active: boolean }) {
  const body = useRef<THREE.Group>(null);
  const shaft = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  useFrame((_, raw) => {
    if (!active) return;
    t.current += Math.min(raw, 0.05);
    if (shaft.current) shaft.current.rotation.x = t.current * 2.2 * Math.PI * 2;
    if (body.current) {
      const ph = (t.current * 2.2) % 1;
      body.current.position.y = ph < 0.1 ? Math.sin(ph * 160) * 0.03 * (1 - ph * 10) : 0;
    }
  });
  return (
    <group position={[-3.4, 0, 0]}>
      <mesh position={[0.4, 0.06, 0]}><boxGeometry args={[3.2, 0.12, 1.6]} /><meshStandardMaterial color="#334155" roughness={0.8} /></mesh>
      <group ref={body}>
        <mesh position={[0.4, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.52, 0.52, 1.5, 28]} /><meshStandardMaterial color="#0e7490" metalness={0.5} roughness={0.45} /></mesh>
        {[-0.5, -0.25, 0, 0.25, 0.5].map((x) => (
          <mesh key={x} position={[0.4 + x, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.55, 0.55, 0.05, 28]} /><meshStandardMaterial color="#155e75" metalness={0.5} roughness={0.5} /></mesh>
        ))}
        <mesh ref={shaft} position={[-0.75, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 0.9, 16]} /><meshStandardMaterial {...steel} />
        </mesh>
        <mesh position={[-1.35, 0.62, 0]}><boxGeometry args={[0.18, 0.9, 0.9]} /><meshStandardMaterial {...steel} /></mesh>
        <mesh position={[1.1, 1.18, 0.35]}><boxGeometry args={[0.2, 0.14, 0.2]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} /></mesh>
      </group>
    </group>
  );
}

function Buoy({ active }: { active: boolean }) {
  const water = useRef<THREE.Mesh>(null);
  const buoy = useRef<THREE.Group>(null);
  const t = useRef(0);
  const geo = useMemo(() => new THREE.PlaneGeometry(10, 5, 44, 22), []);
  useFrame((_, raw) => {
    if (!active) return;
    t.current += Math.min(raw, 0.05);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, Math.sin(x * 0.9 + t.current * 1.6) * 0.07 + Math.sin(y * 1.3 + t.current) * 0.05 + Math.sin(x * 0.4 - t.current * 0.9) * 0.1);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    if (buoy.current) {
      const w = Math.sin(t.current * 0.9) + 0.6 * Math.sin(t.current * 0.37 + 1);
      buoy.current.position.y = 0.22 + w * 0.09;
      buoy.current.rotation.z = Math.sin(t.current * 0.9) * 0.1;
    }
  });
  return (
    <group position={[-0.6, 0, 0]}>
      <mesh ref={water} geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0.8, 0.05, 0]}>
        <meshStandardMaterial color="#0c4a6e" roughness={0.25} metalness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <group ref={buoy} position={[-1.9, 0.22, 0]}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.55, 0.7, 0.45, 24]} /><meshStandardMaterial color="#ea580c" roughness={0.5} /></mesh>
        <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.5, 0.55, 0.2, 24]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
        <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.04, 0.05, 1.1, 8]} /><meshStandardMaterial {...steel} /></mesh>
        <mesh position={[0, 1.7, 0]}><boxGeometry args={[0.16, 0.12, 0.16]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} /></mesh>
        <mesh position={[0.3, 0.75, 0.2]} rotation={[-0.5, 0, 0]}><boxGeometry args={[0.55, 0.03, 0.4]} /><meshStandardMaterial color="#1e3a8a" metalness={0.6} roughness={0.2} /></mesh>
      </group>
    </group>
  );
}

function Robot({ active }: { active: boolean }) {
  const a1 = useRef<THREE.Group>(null);
  const a2 = useRef<THREE.Group>(null);
  const part = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  useFrame((_, raw) => {
    if (!active) return;
    t.current += Math.min(raw, 0.05);
    if (a1.current) a1.current.rotation.z = -0.35 + Math.sin(t.current * 0.5) * 0.12;
    if (a2.current) a2.current.rotation.z = 0.38 + Math.sin(t.current * 0.5 + 1) * 0.06;
    if (part.current) { const ph = (t.current * 0.35) % 1; part.current.position.x = -1.6 + ph * 3.6; part.current.visible = true; }
  });
  return (
    <group position={[-3.5, 0, 0]}>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.55, 0.65, 0.24, 24]} /><meshStandardMaterial color="#334155" roughness={0.7} /></mesh>
      <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.28, 0.32, 0.4, 20]} /><meshStandardMaterial color="#e2e8f0" roughness={0.4} /></mesh>
      <group ref={a1} position={[0, 0.6, 0]}>
        <mesh position={[0.05, 0.55, 0]}><boxGeometry args={[0.24, 1.1, 0.24]} /><meshStandardMaterial color="#e2e8f0" roughness={0.4} /></mesh>
        <group ref={a2} position={[0, 1.1, 0]}>
          <mesh position={[0.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 0.2]} /><meshStandardMaterial color="#cbd5e1" roughness={0.4} /></mesh>
          <mesh position={[1.05, 0.0, 0.1]}><boxGeometry args={[0.26, 0.2, 0.3]} /><meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[1.05, -0.08, 0.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.09, 0.16, 16]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} /></mesh>
        </group>
      </group>
      <mesh position={[2.1, 0.1, 0.9]}><boxGeometry args={[4.2, 0.1, 1.4]} /><meshStandardMaterial color="#334155" roughness={0.8} /></mesh>
      <mesh ref={part} position={[-1.6, 0.35, 0.9]}><boxGeometry args={[0.35, 0.35, 0.35]} /><meshStandardMaterial color="#fbbf24" roughness={0.45} /></mesh>
    </group>
  );
}

function World({ id, active }: { id: SceneId; active: boolean }) {
  const hits = useRef(0);
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} color="#f8fafc" />
      <pointLight position={[-4, 3, 2]} intensity={14} color="#67e8f9" />
      {id === 'machine' && <Machine active={active} />}
      {id === 'buoy' && <Buoy active={active} />}
      {id === 'robot' && <Robot active={active} />}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={id !== 'buoy'}>
        <planeGeometry args={[11, 5]} /><meshStandardMaterial color="#0f172a" roughness={0.95} />
      </mesh>
      <Events id={id} active={active} onHit={() => { hits.current = Math.min(hits.current + 0.35, 1.5); }} />
      <Core hits={hits} />
    </>
  );
}

function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export default function ApplicationScenes() {
  const root = useRef<HTMLElement>(null);
  const focused = useMotionFocus(root);
  const [id, setId] = useState<SceneId>('machine');
  const [running, setRunning] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    if (mq.matches) setRunning(false);
    setWebgl(hasWebGL());
    setMounted(true);
  }, []);
  const active = running && focused && webgl;
  const s = SCENES.find((x) => x.id === id)!;
  const chain = [['Environment', s.env], ['Sensor', s.sensor], ['Physical change', s.change], ['Core output', s.out]];

  return (
    <figure className="appscene" ref={root} aria-labelledby="appscene-title">
      <div className="appscene__tabs" role="tablist" aria-label="Application scene">
        {SCENES.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === id} className={x.id === id ? 'is-on' : ''} onClick={() => setId(x.id)} type="button">{x.label}</button>
        ))}
      </div>
      <div className="appscene__stage">
        {mounted && webgl ? (
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 2.3, 6.2], fov: 38 }} onCreated={({ camera }) => camera.lookAt(0, 0.9, 0)} frameloop={active ? 'always' : 'demand'} gl={{ antialias: true, alpha: true }} key={id}>
            <World id={id} active={active} />
          </Canvas>
        ) : (
          <div className="appscene__poster" aria-hidden="true">
            <span>{s.env}</span><i>&rarr;</i><span>{s.sensor}</span><i>&rarr;</i><span>events</span><i>&rarr;</i><span>core</span>
          </div>
        )}
        {mounted && webgl && (
          <button className="appscene__play btn-ghost" type="button" aria-pressed={running} onClick={() => setRunning((v) => !v)}>
            {running ? 'Pause' : reduced ? 'Play (paused for reduced motion)' : 'Play'}
          </button>
        )}
      </div>
      <ol className="appscene__chain">
        {chain.map(([k, v]) => (<li key={k}><strong>{k}</strong><span>{v}</span></li>))}
      </ol>
      <figcaption id="appscene-title">
        Illustrative scenes with synthetic signals; not a MorphoNerva product, measured data or a customer deployment.
        Cyan points are events leaving the sensor; the green block is a conceptual event-driven core.
        <em> Hardware takeaway: the sensor reports only what changed, so the core's work follows the physical activity.</em>
      </figcaption>
      <style>{`
        .appscene{margin:1.2rem 0 0}
        .appscene__tabs{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.7rem}
        .appscene__tabs button{padding:.45rem .9rem;border-radius:999px;border:1px solid var(--border);background:var(--surface-subtle);color:var(--text);font:inherit;font-size:.9rem;cursor:pointer}
        .appscene__tabs button.is-on{background:var(--accent,#0e7490);color:#fff;border-color:transparent}
        .appscene__stage{position:relative;height:420px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 30%,#12333f 0%,#0a1520 60%,#060a12 100%)}
        @media(max-width:640px){.appscene__stage{height:320px}}
        .appscene__stage canvas{position:absolute!important;inset:0}
        .appscene__poster{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:.6rem;flex-wrap:wrap;padding:1rem;color:#cbd5e1;font-size:.9rem}
        .appscene__poster span{border:1px solid #334155;border-radius:8px;padding:.5rem .7rem;background:#0f172a}
        .appscene__play{position:absolute;left:1rem;bottom:1rem;z-index:2}
        .appscene__chain{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.6rem;margin:.8rem 0 0;padding:0;counter-reset:c}
        .appscene__chain li{counter-increment:c;border:1px solid var(--border);border-radius:8px;padding:.6rem .75rem;background:var(--surface-subtle);font-size:.88rem;color:var(--text-muted)}
        .appscene__chain strong{display:block;color:var(--text);font-size:.78rem;letter-spacing:.04em;text-transform:uppercase}
        .appscene__chain strong::before{content:counter(c) ". "}
        .appscene figcaption{margin-top:.8rem;font-size:.92rem;color:var(--text-muted)}
        .appscene figcaption em{color:var(--text)}
      `}</style>
    </figure>
  );
}
