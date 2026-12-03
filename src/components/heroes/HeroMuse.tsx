import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';

/*
 * HeroMuse — MORP-122 Model Trial, Muse leg (Art Direction candidate).
 * Full-bleed cinematic "living silicon": an original stylised neuromorphic
 * tile field where sparse event packets arrive on a sensor bus and ripple
 * across cores. Bloom + depth of field + scroll camera choreography.
 * Public-safe: no mechanisms, no unpublished numbers, no hardware photos.
 */

const COLS = 9;
const ROWS = 5;
const COUNT = COLS * ROWS;
const SX = 2.3;
const SZ = 2.3;

const BUS_X = -((COLS - 1) * SX) / 2 - 2.2;

const TEAL = new THREE.Color('#2dd4bf');
const AMBER = new THREE.Color('#f5a623');
const BASE = new THREE.Color('#101a2c');
const BASE_VAR = new THREE.Color('#16233a');

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Packet {
  t: number;
  speed: number;
  fromZ: number;
  toIdx: number;
  hot: boolean;
}

interface Sim {
  energy: Float32Array;
  packets: Packet[];
  pointer: { active: boolean; x: number; z: number };
  paused: boolean;
  burst: number;
  spawnAcc: number;
  time: number;
  activeCount: number;
}

function createSim(): Sim {
  // Pre-seeded static frame: a diagonal activity wave + hot cores, so the
  // first (and reduced-motion) frame is already informative.
  const rng = mulberry32(20261203);
  const energy = new Float32Array(COUNT);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const wave = Math.max(0, 1 - Math.abs(c - r * 1.4 - 1.5) / 3.2);
      energy[i] = Math.min(1, wave * 0.9 + (rng() < 0.12 ? 0.7 : 0));
    }
  }
  const packets: Packet[] = [];
  for (let k = 0; k < 10; k++) {
    packets.push({
      t: 0.15 + rng() * 0.7,
      speed: 0.55 + rng() * 0.5,
      fromZ: (rng() - 0.5) * ROWS * SZ,
      toIdx: Math.floor(rng() * COUNT),
      hot: rng() < 0.3,
    });
  }
  return {
    energy,
    packets,
    pointer: { active: false, x: 0, z: 0 },
    paused: false,
    burst: 0,
    spawnAcc: 0,
    time: 0,
    activeCount: energy.reduce((n, v) => n + (v > 0.15 ? 1 : 0), 0),
  };
}

function tilePos(i: number): [number, number, number] {
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  return [(c - (COLS - 1) / 2) * SX, 0, (r - (ROWS - 1) / 2) * SZ];
}

function Field({ sim }: { sim: Sim }) {
  const tiles = useRef<THREE.InstancedMesh>(null!);
  const cores = useRef<THREE.InstancedMesh>(null!);
  const shots = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const hotFlags = useMemo(() => {
    const rng = mulberry32(77);
    return Array.from({ length: COUNT }, () => rng() < 0.22);
  }, []);
  const reportAcc = useRef(0);

  useEffect(() => {
    for (let i = 0; i < COUNT; i++) {
      const [x, , z] = tilePos(i);
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tiles.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 0.42, z);
      dummy.updateMatrix();
      cores.current.setMatrixAt(i, dummy.matrix);
      tmpColor.copy(i % 2 === 0 ? BASE : BASE_VAR);
      tiles.current.setColorAt(i, tmpColor);
      cores.current.setColorAt(i, tmpColor);
    }
    tiles.current.instanceMatrix.needsUpdate = true;
    cores.current.instanceMatrix.needsUpdate = true;
    if (tiles.current.instanceColor) tiles.current.instanceColor.needsUpdate = true;
    if (cores.current.instanceColor) cores.current.instanceColor.needsUpdate = true;
  }, [dummy, tmpColor]);

  useFrame((_, rawDelta) => {
    if (sim.paused) return;
    const delta = Math.min(rawDelta, 0.05);
    sim.time += delta;

    // Spawn event packets from the sensor bus.
    const rate = sim.burst > 0 ? 16 : 2.4;
    if (sim.burst > 0) sim.burst -= delta;
    sim.spawnAcc += delta * rate;
    while (sim.spawnAcc >= 1) {
      sim.spawnAcc -= 1;
      if (sim.packets.length < 30) {
        sim.packets.push({
          t: 0,
          speed: 0.55 + Math.random() * 0.6,
          fromZ: (Math.random() - 0.5) * ROWS * SZ,
          toIdx: Math.floor(Math.random() * COUNT),
          hot: sim.burst > 0 ? Math.random() < 0.6 : Math.random() < 0.25,
        });
      }
    }

    // Cursor / touch injection: wake the tiles under the pointer.
    if (sim.pointer.active) {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < COUNT; i++) {
        const [x, , z] = tilePos(i);
        const dx = x - sim.pointer.x;
        const dz = z - sim.pointer.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (bestD < 9) {
        sim.energy[best] = Math.min(1.2, sim.energy[best] + delta * 6);
      }
    }

    // Advance packets; arrivals excite the target + neighbours (ripple).
    sim.packets = sim.packets.filter((p) => {
      p.t += delta * p.speed;
      if (p.t >= 1) {
        sim.energy[p.toIdx] = 1.1;
        const r = Math.floor(p.toIdx / COLS);
        const c = p.toIdx % COLS;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            const ni = nr * COLS + nc;
            sim.energy[ni] = Math.min(1.1, sim.energy[ni] + 0.38);
          }
        }
        return false;
      }
      return true;
    });

    // Decay.
    const decay = Math.exp(-delta * 2.1);
    for (let i = 0; i < COUNT; i++) sim.energy[i] *= decay;

    // Paint tiles (diffuse, HDR-boosted when hot so bloom catches them).
    const hot = hotFlags;
    for (let i = 0; i < COUNT; i++) {
      const e = Math.min(1, sim.energy[i]);
      tmpColor.copy(i % 2 === 0 ? BASE : BASE_VAR).lerp(hot[i] ? AMBER : TEAL, e * 0.85);
      tmpColor.multiplyScalar(1 + e * 2.4);
      tiles.current.setColorAt(i, tmpColor);
      // Core dots: bright unlit glow markers.
      tmpColor.copy(hot[i] ? AMBER : TEAL).multiplyScalar(0.25 + e * 3.2);
      cores.current.setColorAt(i, tmpColor);
      const [x, , z] = tilePos(i);
      const s = 0.55 + e * 1.1 + Math.sin(sim.time * 2 + i) * 0.04;
      dummy.position.set(x, 0.42, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      cores.current.setMatrixAt(i, dummy.matrix);
    }
    tiles.current.instanceColor!.needsUpdate = true;
    cores.current.instanceColor!.needsUpdate = true;
    cores.current.instanceMatrix.needsUpdate = true;

    // Paint packets in flight.
    for (let k = 0; k < 30; k++) {
      const p = sim.packets[k];
      if (!p) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
      } else {
        const [tx, , tz] = tilePos(p.toIdx);
        const x = BUS_X + (tx - BUS_X) * p.t;
        const z = p.fromZ + (tz - p.fromZ) * p.t;
        const y = 0.55 + Math.sin(p.t * Math.PI) * 0.7;
        dummy.position.set(x, y, z);
        const s = p.hot ? 1.5 : 1;
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      shots.current.setMatrixAt(k, dummy.matrix);
      tmpColor.copy(p?.hot ? AMBER : TEAL).multiplyScalar(2.6);
      shots.current.setColorAt(k, tmpColor);
    }
    shots.current.instanceMatrix.needsUpdate = true;
    shots.current.instanceColor!.needsUpdate = true;

    // Throttled active-node report for the panel header.
    reportAcc.current += delta;
    if (reportAcc.current > 0.5) {
      reportAcc.current = 0;
      let n = 0;
      for (let i = 0; i < COUNT; i++) if (sim.energy[i] > 0.15) n++;
      sim.activeCount = n;
    }
  });

  const onGroundMove = (e: ThreeEvent<PointerEvent>) => {
    sim.pointer.active = true;
    sim.pointer.x = e.point.x;
    sim.pointer.z = e.point.z;
  };

  return (
    <group>
      {/* Sensor input bus */}
      <mesh position={[BUS_X, 0.5, 0]}>
        <boxGeometry args={[0.18, 1.1, ROWS * SZ + 1.4]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
      <mesh position={[BUS_X, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerMove={onGroundMove} onPointerLeave={() => { sim.pointer.active = false; }}>
        <planeGeometry args={[(COLS + 2) * SX, (ROWS + 2) * SZ]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* Tile field */}
      <instancedMesh ref={tiles} args={[undefined, undefined, COUNT]}>
        <boxGeometry args={[1.75, 0.5, 1.75]} />
        <meshStandardMaterial roughness={0.35} metalness={0.55} />
      </instancedMesh>
      {/* Glowing core dots */}
      <instancedMesh ref={cores} args={[undefined, undefined, COUNT]}>
        <octahedronGeometry args={[0.22]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* Event packets in flight */}
      <instancedMesh ref={shots} args={[undefined, undefined, 30]} frustumCulled={false}>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <gridHelper args={[44, 22, '#155e75', '#1e293b']} position={[0, -0.45, 0]} />
    </group>
  );
}

function CameraRig({ sim, scrollT }: { sim: Sim; scrollT: React.MutableRefObject<number> }) {
  useFrame((state, rawDelta) => {
    if (sim.paused) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = scrollT.current;
    const px = state.pointer.x * 1.1;
    const py = 10.5 + t * 2.6 + state.pointer.y * 0.5;
    const pz = 15 + t * 4.5;
    const k = 1 - Math.exp(-delta * 2.5);
    state.camera.position.x += (px - state.camera.position.x) * k;
    state.camera.position.y += (py - state.camera.position.y) * k;
    state.camera.position.z += (pz - state.camera.position.z) * k;
    state.camera.lookAt(0, 0.4, 0);
  });
  return null;
}

export default function HeroMuse() {
  const sim = useMemo(() => createSim(), []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrollT = useRef(0);
  const [visible, setVisible] = useState(true);
  const [running, setRunning] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeCount, setActiveCount] = useState(sim.activeCount);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setRunning(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    sim.paused = !running || reducedMotion;
  }, [running, reducedMotion, sim]);

  useEffect(() => {
    const onScroll = () => {
      scrollT.current = Math.min(1, Math.max(0, window.scrollY / 700));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running || reducedMotion) return;
    const id = window.setInterval(() => setActiveCount(sim.activeCount), 600);
    return () => window.clearInterval(id);
  }, [running, reducedMotion, sim]);

  const animate = visible && running && !reducedMotion;

  const triggerBurst = () => {
    if (!running || reducedMotion) setRunning(true);
    window.setTimeout(() => {
      // A left-to-right excitation wave across the field.
      for (let c = 0; c < COLS; c++) {
        window.setTimeout(() => {
          for (let r = 0; r < ROWS; r++) {
            sim.energy[r * COLS + c] = 1.1;
          }
          sim.burst = Math.max(sim.burst, 0.9);
        }, c * 90);
      }
    }, 0);
  };

  return (
    <div className="instrument-panel" ref={wrapRef}>
      <div className="panel-head">
        <span>LIVING SILICON · MUSE CANDIDATE · {activeCount}/{COUNT} NODES ACTIVE</span>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button type="button" className="btn-ghost" onClick={triggerBurst} title="Fire a ripple wave across the tile field">
            Trigger burst
          </button>
          <button type="button" className="btn-ghost" aria-pressed={running} onClick={() => setRunning((r) => !r)}>
            {running ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>
      <div
        style={{
          position: 'relative',
          borderRadius: '6px',
          overflow: 'hidden',
          background: 'radial-gradient(120% 90% at 50% 10%, #0b1526 0%, #05080f 70%)',
        }}
      >
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 10.5, 15], fov: 40 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          frameloop={animate ? 'always' : 'never'}
          role="img"
          aria-label="Conceptual living-silicon illustration: sparse sensor events ripple across a neuromorphic tile field"
          style={{ width: '100%', height: 'min(58vw, 430px)', display: 'block' }}
        >
          <color attach="background" args={['#05080f']} />
          <fog attach="fog" args={['#05080f', 20, 42]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[6, 10, 4]} intensity={1.6} />
          <pointLight position={[-8, 4, -4]} intensity={12} color="#0ea5e9" />
          <Field sim={sim} />
          <CameraRig sim={sim} scrollT={scrollT} />
          <EffectComposer multisampling={0}>
            <DepthOfField focusDistance={0} focalLength={0.02} bokehScale={1.6} height={480} />
            <Bloom intensity={1.15} luminanceThreshold={0.5} luminanceSmoothing={0.25} mipmapBlur />
            <Vignette eskil={false} offset={0.22} darkness={0.78} />
          </EffectComposer>
        </Canvas>
      </div>
      <p className="figure-caption">
        Illustration: simulated event-driven activity. Not measured data. Sparse sensor packets arrive on the left bus and
        wake only the targeted cores; idle tiles stay dark. Move the cursor (or touch) over the field to inject events;
        scroll to dolly the camera.
      </p>
    </div>
  );
}
