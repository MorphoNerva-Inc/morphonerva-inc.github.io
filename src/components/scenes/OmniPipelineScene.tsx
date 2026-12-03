import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * OmniPipelineScene — Website v3.1.
 * 3D flythrough of the model → NIR → compiler → core pipeline at public-safe
 * block level (no proprietary compiler pass details, no mechanisms).
 */

export const STAGES = [
  {
    id: 'model',
    index: '01',
    name: 'Model',
    color: '#38bdf8',
    title: 'Model in a familiar framework',
    body: 'Start where researchers already work: train or import a spiking model with familiar tools. OmniSDK accepts common model formats.',
  },
  {
    id: 'nir',
    index: '02',
    name: 'NIR graph',
    color: '#2dd4bf',
    title: 'Portable graph via open NIR',
    body: 'The model becomes an open NIR graph — a portable, framework-neutral description of the network both OmniSim and the toolchain share.',
  },
  {
    id: 'compiler',
    index: '03',
    name: 'Compiler',
    color: '#f59e0b',
    title: 'Mapped onto core resources',
    body: 'OmniSDK maps the graph onto core resources: placement, routing and configuration. Block-level view only — no implementation details shown.',
  },
  {
    id: 'core',
    index: '04',
    name: 'Core',
    color: '#a78bfa',
    title: 'Event-driven execution',
    body: 'The configured core runs the network event by event. Quiet inputs cost quiet work — that is the whole idea.',
  },
] as const;

const STATION_X = (i: number) => (i - (STAGES.length - 1) / 2) * 7;

interface PipeSim {
  packets: number[];
  time: number;
  paused: boolean;
}

function Stations({
  sim,
  selected,
  onSelect,
}: {
  sim: PipeSim;
  selected: number | null;
  onSelect: (i: number) => void;
}) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const curve = useMemo(() => {
    const pts = STAGES.map((_, i) => new THREE.Vector3(STATION_X(i), 3.1, 0));
    return new THREE.CatmullRomCurve3(pts);
  }, []);

  useFrame((state, rawDelta) => {
    if (sim.paused) return;
    const delta = Math.min(rawDelta, 0.05);
    sim.time += delta;
    sim.packets = sim.packets.map((t) => (t + delta * 0.09) % 1);
  });

  useFrame(() => {
    for (let i = 0; i < STAGES.length; i++) {
      const ring = rings.current[i];
      if (!ring) continue;
      const isSel = selected === i;
      const pulse = 1 + Math.sin(sim.time * 2.2 + i * 1.3) * (isSel ? 0.09 : 0.045);
      ring.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group>
      {STAGES.map((s, i) => {
        const x = STATION_X(i);
        const isSel = selected === i;
        return (
          <group key={s.id} position={[x, 0, 0]}>
            {/* platform */}
            <mesh position={[0, -0.2, 0]} onClick={(e) => { e.stopPropagation(); onSelect(i); }}>
              <cylinderGeometry args={[2.3, 2.6, 0.4, 40]} />
              <meshStandardMaterial color={isSel ? '#1c2f4d' : '#101a2c'} roughness={0.4} metalness={0.5} />
            </mesh>
            {/* monolith */}
            <mesh position={[0, 1.7, 0]} onClick={(e) => { e.stopPropagation(); onSelect(i); }}>
              <boxGeometry args={[1.5, 2.6, 1.5]} />
              <meshStandardMaterial
                color={isSel ? s.color : '#24344f'}
                emissive={s.color}
                emissiveIntensity={isSel ? 0.55 : 0.12}
                roughness={0.35}
                metalness={0.4}
              />
            </mesh>
            {/* pulse ring */}
            <mesh
              ref={(m) => { rings.current[i] = m; }}
              position={[0, 0.06, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <torusGeometry args={[2.75, 0.055, 12, 64]} />
              <meshBasicMaterial color={s.color} toneMapped={false} transparent opacity={isSel ? 1 : 0.55} />
            </mesh>
            <Html position={[0, 3.6, 0]} center style={{ pointerEvents: 'none', textAlign: 'center' }}>
              <div
                style={{
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  letterSpacing: '0.08em',
                  color: isSel ? '#fff' : '#cbd5e1',
                  background: 'rgba(5, 8, 15, 0.72)',
                  border: `1px solid ${isSel ? s.color : '#334155'}`,
                  borderRadius: '6px',
                  padding: '4px 10px',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.index} · {s.name.toUpperCase()}
              </div>
            </Html>
          </group>
        );
      })}
      {/* connector spine */}
      <mesh position={[0, 3.1, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, STATION_X(3) - STATION_X(0), 12]} />
        <meshBasicMaterial color="#475569" toneMapped={false} transparent opacity={0.7} />
      </mesh>
      <FlowPackets sim={sim} curve={curve} />
      <gridHelper args={[48, 24, '#155e75', '#1e293b']} position={[0, -0.45, 0]} />
    </group>
  );
}

function FlowPackets({ sim, curve }: { sim: PipeSim; curve: THREE.CatmullRomCurve3 }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const a = useMemo(() => new THREE.Color('#38bdf8'), []);
  const b = useMemo(() => new THREE.Color('#f59e0b'), []);
  const N = 26;

  useEffect(() => {
    // Spread packets along the path so the first frame already flows.
    sim.packets = Array.from({ length: N }, (_, k) => k / N);
  }, [sim]);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let k = 0; k < N; k++) {
      const t = sim.packets[k] ?? k / N;
      const p = curve.getPoint(t);
      dummy.position.copy(p);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      tmp.copy(a).lerp(b, t).multiplyScalar(2.4);
      mesh.setColorAt(k, tmp);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[0.14, 12, 12]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function PipeCamera({
  sim,
  selected,
  tourT,
}: {
  sim: PipeSim;
  selected: number | null;
  tourT: React.MutableRefObject<number>;
}) {
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const k = sim.paused ? 1 : 1 - Math.exp(-delta * 2.2);
    if (selected !== null) {
      const x = STATION_X(selected);
      target.set(x * 0.82, 4.6, 8.2);
      state.camera.position.lerp(target, k);
      state.camera.lookAt(x, 1.6, 0);
    } else {
      // Scroll flythrough: glide along the spine, looking at it.
      const t = tourT.current;
      const span = STATION_X(3) - STATION_X(0);
      const x = STATION_X(0) - 3 + t * (span + 6);
      target.set(x, 5.2 + Math.sin(t * Math.PI) * 1.2, 9.5);
      state.camera.position.lerp(target, k);
      state.camera.lookAt(x + 1.5, 1.8, 0);
    }
  });
  return null;
}

/** True when the browser can create a WebGL context. */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Requests one frame when `token` changes, so a paused (on-demand) canvas stays in sync. */
function RenderOnChange({ token }: { token: string }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => { invalidate(); }, [token, invalidate]);
  return null;
}

export default function OmniPipelineScene() {
  const sim = useMemo<PipeSim>(() => ({ packets: [], time: 0, paused: false }), []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tourT = useRef(0.5);
  const visible = useMotionFocus(wrapRef);
  // Mobile budget: capped DPR and no post-processing on small or touch screens.
  const [lite, setLite] = useState(false);
  const [running, setRunning] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  // null until mounted: the canvas is only created once WebGL is known to work.
  const [webgl, setWebgl] = useState<boolean | null>(null);

  useEffect(() => { setWebgl(hasWebGL()); }, []);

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
    const el = wrapRef.current;
    const onScroll = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const p = (vh - r.top) / (vh + r.height);
      tourT.current = Math.min(1, Math.max(0, p));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setLite(window.matchMedia('(max-width: 820px), (pointer: coarse)').matches);
  }, []);

  const animate = visible && running && !reducedMotion;
  const active = selected !== null ? STAGES[selected] : null;

  return (
    <div className="instrument-panel" ref={wrapRef}>
      <div className="panel-head">
        <span>OMNISIM / OMNISDK PIPELINE · {active ? active.name.toUpperCase() : 'FLYTHROUGH'}</span>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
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
        {webgl ? (
        <Canvas
          dpr={[1, lite ? 1.25 : 1.5]}
          camera={{ position: [0, 5.2, 9.5], fov: 42 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          frameloop={animate ? 'always' : 'demand'}
          role="img"
          aria-label="Block-level illustration of the model to NIR to compiler to core pipeline"
          style={{ width: '100%', height: 'min(58vw, 400px)', display: 'block' }}
        >
          <color attach="background" args={['#05080f']} />
          <fog attach="fog" args={['#05080f', 22, 46]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[6, 10, 4]} intensity={1.6} />
          <pointLight position={[0, 5, -6]} intensity={14} color="#38bdf8" />
          <Stations sim={sim} selected={selected} onSelect={setSelected} />
          <PipeCamera sim={sim} selected={selected} tourT={tourT} />
          <RenderOnChange token={`${selected}:${running}:${reducedMotion}`} />
          {lite ? null : (
            <EffectComposer multisampling={0}>
              <Bloom intensity={1.0} luminanceThreshold={0.5} luminanceSmoothing={0.25} mipmapBlur />
              <Vignette eskil={false} offset={0.22} darkness={0.78} />
            </EffectComposer>
          )}
        </Canvas>
        ) : (
          <div style={{ height: 'min(58vw, 400px)', display: 'grid', placeItems: 'center', padding: '1rem' }}>
            {webgl === false && (
              <p className="figure-caption" style={{ margin: 0, textAlign: 'center' }}>
                3D view unavailable in this browser. The four stages are described below.
              </p>
            )}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.9rem' }} role="group" aria-label="Pipeline stages">
        <button
          type="button"
          className="btn-ghost"
          aria-pressed={selected === null}
          onClick={() => setSelected(null)}
          style={selected === null ? { borderColor: 'var(--accent)', color: 'var(--accent-text)' } : undefined}
        >
          Overview
        </button>
        {STAGES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="btn-ghost"
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            style={selected === i ? { borderColor: s.color, color: '#fff', background: '#1c2942' } : undefined}
          >
            {s.index} · {s.name}
          </button>
        ))}
      </div>
      <div style={{ marginTop: '0.8rem', minHeight: '4.2rem' }} aria-live="polite">
        {active ? (
          <>
            <h3 style={{ fontSize: '1.02rem', marginBottom: '0.3rem' }}>{active.title}</h3>
            <p className="prose" style={{ fontSize: '0.95rem' }}>{active.body}</p>
          </>
        ) : (
          <p className="prose" style={{ fontSize: '0.95rem' }}>
            Scroll to fly along the pipeline, or pick a stage. Packets flow from model to core; each block only names
            its public role.
          </p>
        )}
      </div>
      <p className="figure-caption">
        Block-level illustration. No proprietary implementation details. Scroll drives the camera; selecting a stage
        focuses it.
      </p>
    </div>
  );
}
