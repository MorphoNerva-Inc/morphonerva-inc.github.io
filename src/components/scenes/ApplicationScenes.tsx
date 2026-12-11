import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * ApplicationScenes — Website v3.3.
 * Three recognisable scenes, each telling the same chain:
 *   environment -> sensor -> physical change -> events -> conceptual core -> output.
 * Procedural geometry (no downloads), synthetic signals, illustrative only.
 * Not a MorphoNerva product, measured data or customer deployment.
 *
 * Art pass (v3.3): each scene has its own setting and light; events travel along a visible
 * signal cable from the sensor into a conceptual core whose die cells light where work happens,
 * and an output LED marks a detection. The robot's wrist camera shows its view cone and an
 * event-view inset (only the moving part's edges respond).
 */

type SceneId = 'machine' | 'buoy' | 'robot';

const SCENES: { id: SceneId; label: string; env: string; sensor: string; change: string; out: string }[] = [
  {
    id: 'machine', label: 'Machine health',
    env: 'Motor driving a pump on a plant floor', sensor: 'Vibration sensor on the bearing housing',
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
    env: 'Robot arm over a conveyor in a workcell', sensor: 'Event camera on the wrist',
    change: 'A part crosses the view; only its moving edges respond',
    out: "Core flags \"object moved\" from the sensor's microsecond-scale event stream",
  },
];

/** Where each scene's sensor sits, and the control points of its signal cable to the core. */
const SENSOR: Record<SceneId, THREE.Vector3> = {
  machine: new THREE.Vector3(-3.25, 1.02, 0.4),
  buoy: new THREE.Vector3(-2.5, 1.62, 0.12),
  robot: new THREE.Vector3(-1.95, 1.32, 0.55),
};
const CORE = new THREE.Vector3(2.9, 0, 0.1);
const CORE_IN = new THREE.Vector3(CORE.x - 0.62, 0.42, CORE.z);
const CABLE_MID: Record<SceneId, THREE.Vector3[]> = {
  machine: [new THREE.Vector3(-2.2, 1.5, 0.7), new THREE.Vector3(0, 1.25, 0.8), new THREE.Vector3(1.6, 0.6, 0.4)],
  buoy: [new THREE.Vector3(-1.8, 2.3, 0.3), new THREE.Vector3(0.2, 1.7, 0.5), new THREE.Vector3(1.6, 0.8, 0.3)],
  robot: [new THREE.Vector3(-1.5, 1.9, 0.6), new THREE.Vector3(0.4, 1.9, 0.4), new THREE.Vector3(1.7, 0.75, 0.3)],
};
const POOL = 64;
const CELLS = 8; // die cells per side

/** Deterministic hash noise in [0,1). */
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Event rate (per second) of the physical change for each scene at time t. */
function activity(id: SceneId, t: number): number {
  if (id === 'machine') { const ph = (t * 2.2) % 1; return ph < 0.1 ? 90 : 3; } // impulse each revolution
  if (id === 'buoy') { return swell(t) > 1.0 ? 40 : 1.5; }
  return partInView(t) ? 55 : 1; // part crosses the view
}
const swell = (t: number) => Math.sin(t * 0.9) + 0.6 * Math.sin(t * 0.37 + 1);
const partX = (t: number) => -1.9 + ((t * 0.35) % 1) * 4.2; // along the conveyor, scene-local
const partInView = (t: number) => Math.abs(partX(t) - 1.1) < 0.75;

function useCable(id: SceneId) {
  return useMemo(() => new THREE.CatmullRomCurve3([SENSOR[id], ...CABLE_MID[id], CORE_IN], false, 'centripetal'), [id]);
}

/** The signal cable and the events travelling along it. */
function SignalPath({ id, active, onHit }: { id: SceneId; active: boolean; onHit: () => void }) {
  const curve = useCable(id);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 96, 0.022, 6, false), [curve]);
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POOL * 3), 3));
    return g;
  }, []);
  const age = useRef(new Float32Array(POOL).fill(-1));
  const next = useRef(0);
  const acc = useRef(0);
  const clock = useRef(0);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const flash = useRef(0);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, raw) => {
    if (!active) return;
    const dt = Math.min(raw, 0.05);
    clock.current += dt;
    const rate = activity(id, clock.current);
    acc.current += rate * dt;
    while (acc.current >= 1) {
      acc.current -= 1;
      age.current[next.current % POOL] = 0;
      next.current += 1;
      flash.current = 1;
    }
    flash.current = Math.max(0, flash.current - dt * 6);
    if (glow.current) glow.current.opacity = 0.18 + Math.min(rate / 90, 1) * 0.35;
    if (ring.current) {
      const s = 0.6 + flash.current * 0.7;
      ring.current.scale.set(s, s, s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = flash.current * 0.45;
    }
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < POOL; i++) {
      let a = age.current[i];
      if (a < 0) { pos.setXYZ(i, 0, -50, 0); continue; }
      a += dt / 1.2; // 1.2 s transit
      if (a >= 1) { age.current[i] = -1; onHit(); pos.setXYZ(i, 0, -50, 0); continue; }
      age.current[i] = a;
      curve.getPointAt(a, tmp);
      const j = (rnd(i * 3.1) - 0.5) * 0.05;
      pos.setXYZ(i, tmp.x + j, tmp.y + j, tmp.z - j);
    }
    pos.needsUpdate = true;
  });
  const s = SENSOR[id];
  return (
    <>
      <mesh geometry={tube}><meshBasicMaterial ref={glow} color="#22d3ee" transparent opacity={0.22} depthWrite={false} /></mesh>
      <mesh ref={ring} position={[s.x, s.y, s.z]}>
        <sphereGeometry args={[0.1, 16, 12]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0} depthWrite={false} />
      </mesh>
      <points geometry={geom}>
        <pointsMaterial color="#a5f3fc" size={0.12} sizeAttenuation transparent opacity={0.95} depthWrite={false} />
      </points>
    </>
  );
}

/** Conceptual event-driven core: board, package, die cells that light with work, output LED. */
function Core({ hits }: { hits: React.MutableRefObject<number> }) {
  const cells = useRef<THREE.InstancedMesh>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const heat = useRef(new Float32Array(CELLS * CELLS));
  const prevHits = useRef(0);
  const seed = useRef(0);
  const color = useMemo(() => new THREE.Color(), []);
  const idle = useMemo(() => new THREE.Color('#0f2a2a'), []);
  const lit = useMemo(() => new THREE.Color('#34d399'), []);
  useEffect(() => {
    const m = cells.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const pitch = 0.075;
    for (let i = 0; i < CELLS * CELLS; i++) {
      o.position.set(((i % CELLS) - (CELLS - 1) / 2) * pitch, 0, (Math.floor(i / CELLS) - (CELLS - 1) / 2) * pitch);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, idle);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [idle]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const m = cells.current;
    // Each arriving event wakes one cell; cells cool when nothing arrives.
    const arrived = Math.max(0, Math.round((hits.current - prevHits.current) / 0.35));
    for (let k = 0; k < arrived; k++) { seed.current += 1; heat.current[Math.floor(rnd(seed.current) * CELLS * CELLS)] = 1; }
    hits.current = Math.max(0, hits.current - dt * 3);
    prevHits.current = hits.current;
    if (m) {
      for (let i = 0; i < CELLS * CELLS; i++) {
        heat.current[i] = Math.max(0, heat.current[i] - dt * 1.8);
        m.setColorAt(i, color.copy(idle).lerp(lit, heat.current[i]));
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (led.current) {
      const on = hits.current > 0.9; // a burst of events = one detection
      led.current.emissiveIntensity += ((on ? 2.2 : 0.08) - led.current.emissiveIntensity) * Math.min(1, dt * 10);
    }
  });
  return (
    <group position={[CORE.x, CORE.y, CORE.z]}>
      {/* board */}
      <RoundedBox args={[1.9, 0.08, 1.7]} radius={0.03} position={[0, 0.1, 0]}><meshStandardMaterial color="#0b3b2c" roughness={0.75} /></RoundedBox>
      {[-0.55, -0.3, 0.3, 0.55].map((z) => (
        <mesh key={z} position={[-0.7, 0.145, z]}><boxGeometry args={[0.5, 0.006, 0.025]} /><meshStandardMaterial color="#c9a227" metalness={0.9} roughness={0.35} /></mesh>
      ))}
      {/* package */}
      <RoundedBox args={[0.95, 0.16, 0.95]} radius={0.04} position={[0, 0.23, 0]}><meshStandardMaterial color="#1c2230" metalness={0.3} roughness={0.5} /></RoundedBox>
      {[-0.36, -0.18, 0, 0.18, 0.36].map((z) => (
        <group key={z}>
          <mesh position={[-0.53, 0.17, z]}><boxGeometry args={[0.14, 0.025, 0.06]} /><meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.25} /></mesh>
          <mesh position={[0.53, 0.17, z]}><boxGeometry args={[0.14, 0.025, 0.06]} /><meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.25} /></mesh>
        </group>
      ))}
      {/* die window and cells */}
      <mesh position={[0, 0.312, 0]}><boxGeometry args={[0.66, 0.01, 0.66]} /><meshStandardMaterial color="#0b1220" metalness={0.6} roughness={0.3} /></mesh>
      <instancedMesh ref={cells} args={[undefined, undefined, CELLS * CELLS]} position={[0, 0.322, 0]}>
        <boxGeometry args={[0.062, 0.012, 0.062]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* output LED */}
      <mesh position={[0.72, 0.18, 0.62]}><cylinderGeometry args={[0.06, 0.06, 0.06, 16]} /><meshStandardMaterial ref={led} color="#7c2d12" emissive="#f59e0b" emissiveIntensity={0.08} /></mesh>
    </group>
  );
}

const steel = { color: '#8a97a8', metalness: 0.75, roughness: 0.38 } as const;
const darkSteel = { color: '#3b4656', metalness: 0.6, roughness: 0.5 } as const;

function Machine({ active }: { active: boolean }) {
  const body = useRef<THREE.Group>(null);
  const shaft = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  const t = useRef(0);
  useFrame((_, raw) => {
    if (!active) return;
    t.current += Math.min(raw, 0.05);
    if (shaft.current) shaft.current.rotation.x = t.current * 2.2 * Math.PI * 2;
    const ph = (t.current * 2.2) % 1;
    if (body.current) body.current.position.y = ph < 0.1 ? Math.sin(ph * 160) * 0.025 * (1 - ph * 10) : 0;
    if (beacon.current) beacon.current.emissiveIntensity = ph < 0.1 ? 1.6 : 0.25;
  });
  return (
    <group position={[-3.3, 0, 0]}>
      {/* concrete floor with safety walkway markings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.6, 0.002, -3]}><planeGeometry args={[12, 22]} /><meshStandardMaterial color="#2a2f36" roughness={0.95} /></mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, -0.6]} position={[-1.2 + i * 0.32, 0.004, 1.35]}><planeGeometry args={[0.12, 0.5]} /><meshStandardMaterial color={i % 2 ? '#111827' : '#eab308'} roughness={0.8} /></mesh>
      ))}
      {/* baseplate with bolts */}
      <RoundedBox args={[3.4, 0.14, 1.3]} radius={0.03} position={[0.2, 0.08, 0]}><meshStandardMaterial {...darkSteel} /></RoundedBox>
      {[-1.4, -0.4, 0.8, 1.8].flatMap((x) => [-0.5, 0.5].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.17, z]}><cylinderGeometry args={[0.04, 0.04, 0.05, 6]} /><meshStandardMaterial {...steel} /></mesh>
      )))}
      <group ref={body}>
        {/* motor: finned housing, end bells, feet, terminal box */}
        <mesh position={[0.95, 0.68, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.48, 0.48, 1.3, 32]} /><meshStandardMaterial color="#1d4f91" metalness={0.45} roughness={0.42} /></mesh>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[0.4 + i * 0.14, 0.68, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.53, 0.53, 0.035, 32]} /><meshStandardMaterial color="#1a4580" metalness={0.45} roughness={0.5} /></mesh>
        ))}
        <mesh position={[1.66, 0.68, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.42, 0.48, 0.14, 32]} /><meshStandardMaterial {...darkSteel} /></mesh>
        <mesh position={[0.24, 0.68, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.48, 0.4, 0.14, 32]} /><meshStandardMaterial {...darkSteel} /></mesh>
        <RoundedBox args={[0.34, 0.2, 0.3]} radius={0.03} position={[1.0, 1.24, 0]}><meshStandardMaterial color="#1a4580" metalness={0.4} roughness={0.5} /></RoundedBox>
        {[0.45, 1.45].map((x) => <RoundedBox key={x} args={[0.22, 0.3, 0.9]} radius={0.02} position={[x, 0.3, 0]}><meshStandardMaterial {...darkSteel} /></RoundedBox>)}
        {/* bearing housing with the vibration sensor puck */}
        <mesh position={[0.05, 0.68, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.26, 0.26, 0.22, 24]} /><meshStandardMaterial {...steel} /></mesh>
        <mesh position={[0.05, 0.97, 0.36]} rotation={[0.5, 0, 0]}><cylinderGeometry args={[0.08, 0.08, 0.09, 20]} /><meshStandardMaterial color="#0ea5e9" metalness={0.3} roughness={0.35} emissive="#0ea5e9" emissiveIntensity={0.35} /></mesh>
        {/* shaft, coupling and pump */}
        <group ref={shaft} position={[-0.4, 0.68, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.7, 16]} /><meshStandardMaterial {...steel} /></mesh>
          <mesh position={[-0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.12, 6]} /><meshStandardMaterial color="#f97316" roughness={0.5} /></mesh>
        </group>
        <mesh position={[-1.05, 0.62, 0]}><sphereGeometry args={[0.42, 28, 18]} /><meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.45} /></mesh>
        <mesh position={[-1.05, 1.1, 0]}><cylinderGeometry args={[0.12, 0.12, 0.35, 16]} /><meshStandardMaterial {...steel} /></mesh>
        <mesh position={[-1.05, 1.28, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 1.6, 16]} /><meshStandardMaterial {...steel} /></mesh>
        {/* status beacon flashes with each impulse */}
        <mesh position={[1.0, 1.4, 0]}><cylinderGeometry args={[0.05, 0.05, 0.08, 12]} /><meshStandardMaterial ref={beacon} color="#78350f" emissive="#f59e0b" emissiveIntensity={0.25} /></mesh>
      </group>
      {/* background: column and overhead pipe rack */}
      <mesh position={[-1.9, 1.6, -1.6]}><boxGeometry args={[0.3, 3.2, 0.3]} /><meshStandardMaterial color="#334155" roughness={0.7} /></mesh>
      <mesh position={[2.2, 2.7, -1.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 8.5, 12]} /><meshStandardMaterial color="#475569" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[2.2, 2.45, -1.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 8.5, 12]} /><meshStandardMaterial color="#b45309" metalness={0.3} roughness={0.6} /></mesh>
    </group>
  );
}

function Sky({ top, bottom }: { top: string; bottom: string }) {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(30, 24, 12);
    const c = new Float32Array(g.attributes.position.count * 3);
    const a = new THREE.Color(top), b = new THREE.Color(bottom), m = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      const y = g.attributes.position.getY(i) / 30;
      m.copy(b).lerp(a, Math.min(1, Math.max(0, y * 1.6 + 0.05)));
      c.set([m.r, m.g, m.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }, [top, bottom]);
  return <mesh geometry={geo}><meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

function Buoy({ active }: { active: boolean }) {
  const buoy = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  const t = useRef(0);
  // Oversized toward the camera: the aspect-aware pull-back on narrow screens must
  // never reveal the plane's near edge against the background.
  const geo = useMemo(() => new THREE.PlaneGeometry(64, 64, 56, 44), []);
  const frame = useRef(0);
  useFrame((_, raw) => {
    if (!active) return;
    t.current += Math.min(raw, 0.05);
    const tt = t.current;
    const big = Math.max(0, swell(tt) - 0.6); // swell peaks lift the whole sea surface near the buoy
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const near = Math.exp(-((x + 1.9) ** 2 + y * y) / 30);
      p.setZ(i, Math.sin(x * 0.9 + tt * 1.6) * 0.06 + Math.sin(y * 1.3 + tt) * 0.05 + Math.sin(x * 0.35 - tt * 0.9) * 0.12 + big * 0.35 * near);
    }
    p.needsUpdate = true;
    if ((frame.current++ & 1) === 0) geo.computeVertexNormals(); // normals every other frame
    if (buoy.current) {
      buoy.current.position.y = 0.2 + swell(tt) * 0.09 + big * 0.25;
      buoy.current.rotation.z = Math.sin(tt * 0.9) * 0.08;
      buoy.current.rotation.x = Math.sin(tt * 0.6 + 0.4) * 0.05;
    }
    if (lamp.current) lamp.current.emissiveIntensity = (tt % 2.5) < 0.18 ? 2.5 : 0.1;
  });
  return (
    <group position={[-0.6, 0, 0]}>
      <Sky top="#0b2a4a" bottom="#5b7c99" />
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[1.2, 0.02, -14]}>
        <meshStandardMaterial color="#0b3a5c" roughness={0.18} metalness={0.35} />
      </mesh>
      {/* distant headland on the horizon */}
      <mesh position={[7, -0.05, -24]} scale={[7, 1.1, 1.5]}><sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#1f3b4d" roughness={1} /></mesh>
      <group ref={buoy} position={[-1.9, 0.2, 0.1]}>
        {/* hull, deck band, lattice tower, solar panels, sensor pod, lamp, antenna */}
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.62, 0.5, 0.42, 32]} /><meshStandardMaterial color="#ea580c" roughness={0.45} /></mesh>
        <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.64, 0.62, 0.08, 32]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
        {[0, 1, 2, 3].map((k) => {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          return <mesh key={k} position={[Math.cos(a) * 0.2, 0.9, Math.sin(a) * 0.2]} rotation={[Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]}><cylinderGeometry args={[0.02, 0.025, 1.05, 6]} /><meshStandardMaterial color="#facc15" roughness={0.5} /></mesh>;
        })}
        {[0.62, 0.95].map((y) => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.19 - (y - 0.62) * 0.2, 0.012, 6, 20]} /><meshStandardMaterial color="#facc15" roughness={0.5} /></mesh>)}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.36, 0.78, 0]} rotation={[0, 0, s * 0.6]}><boxGeometry args={[0.38, 0.02, 0.32]} /><meshStandardMaterial color="#1e3a8a" metalness={0.7} roughness={0.15} /></mesh>
        ))}
        <RoundedBox args={[0.16, 0.12, 0.16]} radius={0.02} position={[0, 1.42, 0.12]}><meshStandardMaterial color="#0ea5e9" emissive="#0ea5e9" emissiveIntensity={0.35} /></RoundedBox>
        <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.07, 0.07, 0.12, 16]} /><meshStandardMaterial ref={lamp} color="#78350f" emissive="#fde047" emissiveIntensity={0.1} /></mesh>
        <mesh position={[0.08, 1.85, 0]}><cylinderGeometry args={[0.008, 0.012, 0.6, 6]} /><meshStandardMaterial {...steel} /></mesh>
        {/* mooring line */}
        <mesh position={[0.1, -0.6, 0]} rotation={[0, 0, 0.15]}><cylinderGeometry args={[0.012, 0.012, 1.4, 6]} /><meshStandardMaterial color="#1f2937" /></mesh>
      </group>
    </group>
  );
}

/** Event-camera view: a small texture where only the moving part's leading and trailing edges fire. */
function useEventView() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 80;
    const ctx = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { c, ctx, tex };
  }, []);
}

function Robot({ active }: { active: boolean }) {
  const yaw = useRef<THREE.Group>(null);
  const a1 = useRef<THREE.Group>(null);
  const a2 = useRef<THREE.Group>(null);
  const part = useRef<THREE.Group>(null);
  const cone = useRef<THREE.MeshBasicMaterial>(null);
  const t = useRef(0);
  const lastX = useRef(0);
  const viewTick = useRef(0);
  const view = useEventView();
  useFrame((_, raw) => {
    if (!active) return;
    const dt = Math.min(raw, 0.05);
    t.current += dt;
    const tt = t.current;
    if (yaw.current) yaw.current.rotation.y = -0.55 + Math.sin(tt * 0.35) * 0.05;
    if (a1.current) a1.current.rotation.z = -0.3 + Math.sin(tt * 0.5) * 0.05;
    if (a2.current) a2.current.rotation.z = -0.05 + Math.sin(tt * 0.5 + 1) * 0.04;
    const x = partX(tt);
    if (part.current) part.current.position.x = x;
    const inView = partInView(tt);
    if (cone.current) cone.current.opacity += ((inView ? 0.2 : 0.05) - cone.current.opacity) * Math.min(1, dt * 8);
    // Event view at 15 Hz (every other 30 Hz render): fade old events, draw new ones only where the part's edges moved.
    viewTick.current += 1;
    if (viewTick.current & 1) return;
    const { ctx, tex, c } = view;
    ctx.fillStyle = 'rgba(6,10,18,0.35)';
    ctx.fillRect(0, 0, c.width, c.height);
    if (inView) {
      const toPx = (wx: number) => ((wx - (1.1 - 0.75)) / 1.5) * c.width;
      const half = 0.21;
      const dir = Math.sign(x - lastX.current) || 1;
      for (const [edge, pol] of [[x + half * dir, '#22d3ee'], [x - half * dir, '#f472b6']] as const) {
        const px = toPx(edge);
        ctx.fillStyle = pol;
        for (let k = 0; k < 14; k++) ctx.fillRect(px + (Math.random() - 0.5) * 3, 22 + Math.random() * 36, 2, 2);
      }
    }
    lastX.current = x;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '8px sans-serif';
    ctx.fillText('WRIST EVENT CAMERA', 4, 10);
    tex.needsUpdate = true;
  });
  return (
    <group position={[-3.1, 0, 0]}>
      {/* workcell floor and safety fence */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.4, 0.002, -3]}><planeGeometry args={[12, 22]} /><meshStandardMaterial color="#2b3038" roughness={0.9} /></mesh>
      {[-1.6, -0.4, 0.8, 2.0, 3.2].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.8, -1.5]}><boxGeometry args={[0.06, 1.6, 0.06]} /><meshStandardMaterial color="#eab308" roughness={0.6} /></mesh>
          <mesh position={[x + 0.6, 0.85, -1.5]}><planeGeometry args={[1.14, 1.3]} /><meshStandardMaterial color="#94a3b8" transparent opacity={0.12} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      {/* conveyor: frame, rollers, belt */}
      <RoundedBox args={[4.6, 0.08, 0.8]} radius={0.02} position={[0.9, 0.48, 0.9]}><meshStandardMaterial color="#111827" roughness={0.85} /></RoundedBox>
      <group>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[-1.2 + i * 0.38, 0.42, 0.9]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.76, 10]} /><meshStandardMaterial {...steel} /></mesh>
        ))}
      </group>
      {[-1.3, 0.9, 3.1].map((x) => [0.5, 1.3].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.2, z]}><boxGeometry args={[0.06, 0.4, 0.06]} /><meshStandardMaterial {...darkSteel} /></mesh>
      )))}
      <group ref={part} position={[-1.9, 0.68, 0.9]}>
        <RoundedBox args={[0.42, 0.32, 0.42]} radius={0.04}><meshStandardMaterial color="#f59e0b" roughness={0.45} /></RoundedBox>
      </group>
      {/* robot arm: base, yaw turret, shoulder, upper arm, elbow, forearm, wrist with event camera */}
      <group position={[0, 0, -0.2]}>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.5, 0.58, 0.2, 32]} /><meshStandardMaterial {...darkSteel} /></mesh>
        <group ref={yaw} position={[0, 0.2, 0]} rotation={[0, -0.55, 0]}>
          <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.3, 0.36, 0.4, 28]} /><meshStandardMaterial color="#f1f5f9" roughness={0.35} /></mesh>
          <group ref={a1} position={[0, 0.48, 0]} rotation={[0, 0, -0.3]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.42, 24]} /><meshStandardMaterial color="#f97316" roughness={0.4} /></mesh>
            <RoundedBox args={[0.24, 1.25, 0.26]} radius={0.08} position={[0, 0.62, 0]}><meshStandardMaterial color="#f1f5f9" roughness={0.35} /></RoundedBox>
            <group ref={a2} position={[0, 1.25, 0]} rotation={[0, 0, -0.05]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.16, 0.16, 0.36, 24]} /><meshStandardMaterial color="#f97316" roughness={0.4} /></mesh>
              <RoundedBox args={[1.05, 0.2, 0.22]} radius={0.07} position={[0.52, 0, 0]}><meshStandardMaterial color="#f1f5f9" roughness={0.35} /></RoundedBox>
              <group position={[1.08, 0, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 0.14, 20]} /><meshStandardMaterial {...darkSteel} /></mesh>
                <RoundedBox args={[0.2, 0.16, 0.24]} radius={0.03} position={[0.06, -0.13, 0.15]}><meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.35} /></RoundedBox>
                <mesh position={[0.06, -0.22, 0.2]}><cylinderGeometry args={[0.05, 0.06, 0.06, 16]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.6} /></mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
      {/* the camera's field of view on the belt */}
      <mesh position={[1.15, 0.92, 0.75]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.6, 0.72, 4, 1, true]} />
        <meshBasicMaterial ref={cone} color="#38bdf8" transparent opacity={0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* event-view inset: what the wrist camera reports */}
      <group position={[1.15, 2.55, -0.9]}>
        <mesh><planeGeometry args={[1.5, 0.94]} /><meshBasicMaterial map={view.tex} toneMapped={false} /></mesh>
        <mesh position={[0, 0, -0.01]}><planeGeometry args={[1.58, 1.02]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.5} /></mesh>
      </group>
    </group>
  );
}

const LOOK: Record<SceneId, { fog: string; floorless: boolean }> = {
  machine: { fog: '#0a1520', floorless: false },
  buoy: { fog: '#35546f', floorless: true },
  robot: { fog: '#0b1220', floorless: false },
};

/** Illustrative scenes render at a steady 30 Hz: half the main-thread draw work of 60 Hz, motion is time-based. */
function Ticker({ active }: { active: boolean }) {
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    if (!active) return;
    const h = window.setInterval(() => invalidate(), 1000 / 30);
    return () => window.clearInterval(h);
  }, [active, invalidate]);
  return null;
}

function World({ id, active }: { id: SceneId; active: boolean }) {
  const hits = useRef(0);
  const look = LOOK[id];
  return (
    <>
      <Ticker active={active} />
      <fog attach="fog" args={[look.fog, 9, id === 'buoy' ? 34 : 18]} />
      <hemisphereLight args={[id === 'buoy' ? '#bcd7f0' : '#cbd5e1', '#1f2937', id === 'buoy' ? 1.1 : 0.7]} />
      <directionalLight position={[4, 6, 5]} intensity={id === 'buoy' ? 2.6 : 2.1} color="#fff7ed" />
      <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#67e8f9" />
      {id !== 'buoy' && <pointLight position={[0.5, 3.2, 1.5]} intensity={6} distance={9} color="#e2e8f0" />}
      {id === 'machine' && <Machine active={active} />}
      {id === 'buoy' && <Buoy active={active} />}
      {id === 'robot' && <Robot active={active} />}
      {look.floorless && (
        <mesh position={[CORE.x, -0.02, CORE.z]}><cylinderGeometry args={[1.25, 1.35, 0.1, 32]} /><meshStandardMaterial color="#334155" roughness={0.6} /></mesh>
      )}
      <SignalPath id={id} active={active} onHit={() => { hits.current = Math.min(hits.current + 0.35, 1.5); }} />
      <Core hits={hits} />
    </>
  );
}

/** Pull the camera back when the canvas is narrower than the scene so nothing is cropped (aspect-aware). */
export function fitCamera(camera: THREE.Camera, size: { width: number; height: number }, baseZ: number, sceneWidth: number, lookY: number) {
  const cam = camera as THREE.PerspectiveCamera;
  const aspect = size.width / Math.max(size.height, 1);
  const halfV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const need = sceneWidth / 2 / (halfV * aspect);
  cam.position.z = Math.max(baseZ, need);
  cam.lookAt(0, lookY, 0);
}

/** Half-widths the camera must cover per scene: the machine's pump pipe and
 *  background column reach further left than the other scenes' content. */
const SCENE_WIDTH: Record<SceneId, number> = { machine: 10.8, buoy: 9.2, robot: 9.2 };

/** Refit the camera on mount and on every resize (rotation, window resize),
 *  so the sensor → events → core chain stays framed at any viewport. */
function FitCam({ id }: { id: SceneId }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => { fitCamera(camera, size, 6.6, SCENE_WIDTH[id], 0.95); }, [camera, size, id]);
  return null;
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
          <Canvas dpr={[1, 1.25]} camera={{ position: [0.2, 2.6, 6.6], fov: 38 }} frameloop="demand" gl={{ antialias: true, alpha: true }} key={id}>
            <FitCam id={id} />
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
        Cyan points are events travelling the signal line from the sensor to a conceptual event-driven core (right); its die cells light where work arrives, and the amber LED marks a detection.
        In the robot scene, the inset shows what the wrist event camera reports: only the moving part's edges (cyan = brighter, pink = darker).
        <em> Hardware takeaway: the sensor reports only what changed, so the core's work follows the physical activity.</em>
      </figcaption>
      <style>{`
        .appscene{margin:1.2rem 0 0}
        .appscene__tabs{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.7rem}
        .appscene__tabs button{padding:.45rem .9rem;border-radius:999px;border:1px solid var(--border);background:var(--surface-subtle);color:var(--text);font:inherit;font-size:.9rem;cursor:pointer}
        .appscene__tabs button.is-on{background:var(--accent,#0e7490);color:#fff;border-color:transparent}
        .appscene__stage{position:relative;height:440px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 30%,#12333f 0%,#0a1520 60%,#060a12 100%)}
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
