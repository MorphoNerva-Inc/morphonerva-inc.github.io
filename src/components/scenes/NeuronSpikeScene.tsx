import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * NeuronSpikeScene — Website v3.1.
 * Interactive 3D leaky integrate-and-fire neuron: dendrite input events arrive
 * as travelling pulses, the soma integrates them with leak, and when the
 * membrane potential crosses threshold a spike travels down the axon.
 * All data synthetic and illustrative — no measured silicon data.
 */

const REST = 0;
const TAU_LEAK = 1.5; // s — membrane leak time constant (illustrative)
const CHARGE = 0.13; // V bump per background input event
const VOLLEY_CHARGE = 0.3; // V bump per dendrite in a synchronous volley
const DENDRITES = 5;
const PULSE_PERIOD = 2.7; // s per dendrite background cycle
const VOLLEY_EVERY = 5; // s between synchronous volleys
const SPIKE_TRAVEL = 0.85; // s for a spike to travel the axon

interface NeuronSim {
  v: number;
  threshold: number;
  refractory: number;
  volleyT: number;
  inject: number;
  spikes: number;
  pulsePhase: number[];
  spikeT: number | null;
}

function createSim(): NeuronSim {
  return {
    v: REST,
    threshold: 1,
    refractory: 0,
    volleyT: 1.2,
    inject: 0,
    spikes: 0,
    pulsePhase: Array.from({ length: DENDRITES }, (_, i) => (i / DENDRITES) * PULSE_PERIOD),
    spikeT: null,
  };
}

/** Fan of dendrite directions (unit vectors, upper-left hemisphere). */
const DENDRITE_DIRS = Array.from({ length: DENDRITES }, (_, i) => {
  const a = Math.PI * (0.62 + (i / (DENDRITES - 1)) * 0.76);
  return new THREE.Vector3(Math.cos(a), 0.55 + 0.12 * Math.sin(i * 2.1), Math.sin(a) * 0.55).normalize();
});

const AXON_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.5, -0.12, 0),
  new THREE.Vector3(1.3, -0.34, 0.12),
  new THREE.Vector3(2.2, -0.5, -0.1),
  new THREE.Vector3(3.1, -0.42, 0.08),
]);

function stepSim(sim: NeuronSim, delta: number) {
  const dt = Math.min(delta, 0.05);
  // Leak toward rest.
  sim.v += (REST - sim.v) * (dt / TAU_LEAK);
  if (sim.refractory > 0) sim.refractory -= dt;
  // Background pulses: one arrival per dendrite per period, staggered.
  for (let i = 0; i < DENDRITES; i++) {
    sim.pulsePhase[i] += dt;
    if (sim.pulsePhase[i] >= PULSE_PERIOD) {
      sim.pulsePhase[i] -= PULSE_PERIOD;
      if (sim.refractory <= 0) sim.v += CHARGE;
    }
  }
  // Synchronous volley: every dendrite fires at once.
  sim.volleyT -= dt;
  if (sim.volleyT <= 0) {
    sim.volleyT += VOLLEY_EVERY;
    if (sim.refractory <= 0) sim.v += VOLLEY_CHARGE * DENDRITES;
    for (let i = 0; i < DENDRITES; i++) sim.pulsePhase[i] = 0;
  }
  // Pointer / button injection.
  if (sim.inject > 0) {
    if (sim.refractory <= 0) sim.v += sim.inject;
    sim.inject = 0;
  }
  // Fire.
  if (sim.v >= sim.threshold && sim.refractory <= 0 && sim.spikeT === null) {
    sim.spikeT = 0;
    sim.spikes += 1;
    sim.refractory = 0.5;
  }
  // Advance an in-flight spike; reset the membrane once it leaves the soma.
  if (sim.spikeT !== null) {
    if (sim.spikeT === 0) sim.v = REST;
    sim.spikeT += dt;
    if (sim.spikeT >= SPIKE_TRAVEL) sim.spikeT = null;
  }
}

function Soma({ sim, active }: { sim: NeuronSim; active: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame((_, rawDelta) => {
    if (!active) return;
    stepSim(sim, rawDelta);
    const charge = THREE.MathUtils.clamp(sim.v / sim.threshold, 0, 1.15);
    if (mesh.current) {
      const m = mesh.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.25 + charge * 2.4;
      const s = 1 + charge * 0.07;
      mesh.current.scale.setScalar(s);
    }
    if (glow.current) glow.current.intensity = 2 + charge * 26;
    if (ring.current) {
      const r = ring.current.material as THREE.MeshBasicMaterial;
      r.opacity = 0.25 + charge * 0.6;
    }
  });
  return (
    <group>
      <mesh ref={mesh}>
        <sphereGeometry args={[0.55, 40, 40]} />
        <meshStandardMaterial color="#123b43" emissive="#2dd4bf" emissiveIntensity={0.4} roughness={0.3} metalness={0.35} />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[0.78, 0.022, 10, 64]} />
        <meshBasicMaterial color="#f59e0b" toneMapped={false} transparent opacity={0.4} />
      </mesh>
      <pointLight ref={glow} color="#2dd4bf" intensity={3} distance={6} decay={2} />
    </group>
  );
}

function Dendrites({ sim, active }: { sim: NeuronSim; active: boolean }) {
  const pulses = useRef<(THREE.Mesh | null)[]>([]);
  const tubes = useMemo(
    () =>
      DENDRITE_DIRS.map((dir) => {
        const inner = dir.clone().multiplyScalar(0.5);
        const outer = dir.clone().multiplyScalar(1.85);
        const mid = inner.clone().lerp(outer, 0.5).add(new THREE.Vector3(0, 0.12, 0));
        const curve = new THREE.CatmullRomCurve3([inner, mid, outer]);
        return { curve, geo: new THREE.TubeGeometry(curve, 20, 0.05, 8, false) };
      }),
    [],
  );
  useFrame(() => {
    if (!active) return;
    for (let i = 0; i < DENDRITES; i++) {
      const mesh = pulses.current[i];
      if (!mesh) continue;
      const s = 1 - sim.pulsePhase[i] / PULSE_PERIOD; // 1 at soma … 0 at tip
      const pos = tubes[i].curve.getPoint(THREE.MathUtils.clamp(s, 0, 1));
      mesh.position.copy(pos);
      const near = THREE.MathUtils.clamp(1 - s * 2.4, 0.25, 1);
      mesh.scale.setScalar(near);
    }
  });
  return (
    <group>
      {tubes.map((t, i) => (
        <mesh key={`d${i}`} geometry={t.geo}>
          <meshStandardMaterial color="#1d4b55" emissive="#155e63" emissiveIntensity={0.7} roughness={0.45} metalness={0.3} />
        </mesh>
      ))}
      {tubes.map((_, i) => (
        <mesh key={`p${i}`} ref={(m) => { pulses.current[i] = m; }}>
          <sphereGeometry args={[0.09, 14, 14]} />
          <meshBasicMaterial color="#7bf7dc" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Axon({ sim, active }: { sim: NeuronSim; active: boolean }) {
  const spike = useRef<THREE.Mesh>(null);
  const spikeGlow = useRef<THREE.PointLight>(null);
  const tube = useMemo(() => new THREE.TubeGeometry(AXON_CURVE, 48, 0.085, 10, false), []);
  useFrame(() => {
    const travelling = active && sim.spikeT !== null;
    if (spike.current) {
      spike.current.visible = travelling;
      if (travelling && sim.spikeT !== null) {
        spike.current.position.copy(AXON_CURVE.getPoint(THREE.MathUtils.clamp(sim.spikeT / SPIKE_TRAVEL, 0, 1)));
        const bell = Math.sin((sim.spikeT / SPIKE_TRAVEL) * Math.PI);
        spike.current.scale.setScalar(0.8 + bell * 0.7);
      }
    }
    if (spikeGlow.current) {
      spikeGlow.current.visible = travelling;
      if (travelling && spike.current) spikeGlow.current.position.copy(spike.current.position);
    }
  });
  return (
    <group>
      <mesh geometry={tube}>
        <meshStandardMaterial color="#1d4b55" emissive="#0e7490" emissiveIntensity={0.55} roughness={0.45} metalness={0.3} />
      </mesh>
      {/* Axon terminals */}
      {[0.92, 1].map((t) => (
        <mesh key={t} position={AXON_CURVE.getPoint(t).add(new THREE.Vector3(0, t === 1 ? -0.16 : 0.1, t === 1 ? 0.1 : -0.12))}>
          <sphereGeometry args={[0.09, 12, 12]} />
          <meshStandardMaterial color="#155e63" emissive="#2dd4bf" emissiveIntensity={0.8} roughness={0.4} />
        </mesh>
      ))}
      <mesh ref={spike} visible={false}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshBasicMaterial color="#fbbf24" toneMapped={false} />
      </mesh>
      <pointLight ref={spikeGlow} visible={false} color="#f59e0b" intensity={18} distance={5} decay={2} />
    </group>
  );
}

/** Writes membrane / spike readouts into plain DOM nodes (no re-renders). */
function Reporter({
  sim,
  active,
  meter,
  readout,
}: {
  sim: NeuronSim;
  active: boolean;
  meter: React.RefObject<HTMLDivElement | null>;
  readout: React.RefObject<HTMLParagraphElement | null>;
}) {
  const last = useRef(0);
  useFrame((state) => {
    if (!active) return;
    if (state.clock.elapsedTime - last.current < 0.12) return;
    last.current = state.clock.elapsedTime;
    const charge = THREE.MathUtils.clamp(sim.v / sim.threshold, 0, 1);
    if (meter.current) {
      meter.current.style.transform = `scaleX(${charge.toFixed(3)})`;
      meter.current.style.background = sim.spikeT !== null ? '#f59e0b' : '#2dd4bf';
    }
    if (readout.current) {
      readout.current.textContent =
        `V ${sim.v.toFixed(2)} / threshold ${sim.threshold.toFixed(2)} · output spikes ${sim.spikes} (synthetic).`;
    }
  });
  return null;
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Reduced-motion / no-WebGL still: the same story as one static figure. */
function NeuronPoster() {
  return (
    <svg viewBox="0 0 520 300" width="100%" role="img" aria-label="Static diagram of a neuron: dendrites feed a soma, one spike leaves along the axon">
      <g stroke="#155e63" strokeWidth="7" strokeLinecap="round">
        <line x1="150" y1="150" x2="60" y2="70" />
        <line x1="150" y1="150" x2="55" y2="150" />
        <line x1="150" y1="150" x2="60" y2="230" />
      </g>
      <circle cx="150" cy="150" r="46" fill="#123b43" stroke="#2dd4bf" strokeWidth="3" />
      <circle cx="150" cy="150" r="60" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 5" />
      <text x="150" y="155" textAnchor="middle" fontSize="15" fill="#7bf7dc" fontFamily="monospace">soma</text>
      <line x1="196" y1="150" x2="430" y2="150" stroke="#0e7490" strokeWidth="10" strokeLinecap="round" />
      <circle cx="330" cy="150" r="13" fill="#f59e0b" />
      <text x="330" y="122" textAnchor="middle" fontSize="13" fill="#fbbf24" fontFamily="monospace">spike</text>
      <text x="60" y="52" fontSize="13" fill="#9cb0bc" fontFamily="monospace">input events</text>
      <text x="392" y="182" fontSize="13" fill="#9cb0bc" fontFamily="monospace">axon</text>
    </svg>
  );
}

export default function NeuronSpikeScene() {
  const root = useRef<HTMLElement>(null);
  const meter = useRef<HTMLDivElement | null>(null);
  const readout = useRef<HTMLParagraphElement | null>(null);
  const sim = useMemo(createSim, []);
  const [running, setRunning] = useState(true);
  const visible = useMotionFocus(root);
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [threshold, setThreshold] = useState(1);

  useEffect(() => {
    sim.threshold = threshold;
  }, [sim, threshold]);

  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    setWebgl(hasWebGL());
    setMounted(true);
    if (mq.matches) setRunning(false);
    const onPreference = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
      setRunning(!event.matches);
    };
    mq.addEventListener('change', onPreference);
    return () => {
      mq.removeEventListener('change', onPreference);
    };
  }, []);

  // Reduced-motion starts paused (calm default) but the visitor can opt in with Play;
  // a hard lock made the scenes look frozen on desktops with OS animation effects off.
  const active = running && visible && webgl;
  const showCanvas = mounted && webgl;

  return (
    <figure className="neuron-island" ref={root} data-gsap-reveal aria-labelledby="neuron-fig-title">
      <div className="island-stage">
        <div className="island-poster" aria-hidden="true" />
        {showCanvas ? (
          <Canvas
            dpr={[1, typeof window !== 'undefined' && window.innerWidth < 720 ? 1.35 : 1.75]}
            camera={{ position: [0.7, 1.5, 5.4], fov: 42 }}
            frameloop={active ? 'always' : 'never'}
            gl={{ antialias: true, alpha: true }}
            onPointerDown={() => { sim.inject += 0.45; }}
          >
            <ambientLight intensity={0.75} />
            <pointLight position={[-3, 4, 3]} intensity={30} color="#67d8ff" />
            <pointLight position={[3, 2, -2]} intensity={22} color="#a78bfa" />
            <group position={[-0.9, 0.1, 0]}>
              <Soma sim={sim} active={active} />
              <Dendrites sim={sim} active={active} />
              <Axon sim={sim} active={active} />
              <Reporter sim={sim} active={active} meter={meter} readout={readout} />
            </group>
          </Canvas>
        ) : (
          <NeuronPoster />
        )}
        {mounted && (
          <>
        <div className="island-meter" aria-hidden="true">
          <span>V</span>
          <div className="island-meter__track"><div className="island-meter__fill" ref={meter} /></div>
          <span>V_th</span>
        </div>
        <div className="island-controls" role="group" aria-label="Neuron illustration controls">
          <button className="btn-ghost" type="button" aria-pressed={running} disabled={!webgl} onClick={() => setRunning((v) => !v)}>
            {running ? 'Pause' : reduced ? 'Play (paused for reduced motion)' : 'Play'}
          </button>
          <button className="btn-ghost" type="button" disabled={!webgl} onClick={() => { sim.inject += 0.45; }}>
            Inject input
          </button>
          <label className="island-slider">
            Threshold
            <input
              type="range" min={0.6} max={1.4} step={0.05} value={threshold} disabled={!webgl}
              onChange={(e) => setThreshold(Number(e.target.value))}
              aria-label="Firing threshold"
            />
          </label>
        </div>
          </>
        )}
      </div>
      <figcaption>
        <strong id="neuron-fig-title">A neuron that only speaks when it matters.</strong>{' '}
        Dendrite pulses (teal) charge the soma; leak drains it back, and only a volley that crosses
        threshold (amber ring) fires a spike down the axon. Touch the scene or press “Inject input”
        to add charge. Illustration with synthetic inputs — not measured data.{' '}
        <em>Hardware takeaway: integrate-and-leak means quiet inputs cost quiet work; the firing
        threshold is the knob that trades activity (energy) against sensitivity.</em>
      </figcaption>
      <p className="island-readout" ref={readout}>V 0.00 / threshold 1.00 · output spikes 0 (synthetic).</p>
      <style>{`
        .neuron-island{margin:0}
        .neuron-island .island-stage{position:relative;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 40%,#0e2b33 0%,#09131d 55%,#060a12 100%);height:440px}
        @media(max-width:640px){.neuron-island .island-stage{height:400px}}
        .neuron-island canvas{position:absolute!important;inset:0;z-index:1}
        .neuron-island .island-poster{position:absolute;inset:0;background:radial-gradient(circle at 32% 50%,#134e5a55 0%,transparent 42%),radial-gradient(circle at 78% 55%,#f59e0b22 0%,transparent 30%)}
        .neuron-island svg{position:relative;z-index:1;display:block;padding:1rem}
        .neuron-island .island-meter{position:absolute;z-index:2;left:1rem;top:1rem;display:flex;align-items:center;gap:.5rem;color:#9cb0bc;font:11px var(--font-mono,monospace)}
        .neuron-island .island-meter__track{width:110px;height:8px;border-radius:4px;background:#0b1622;border:1px solid #24404b;overflow:hidden}
        .neuron-island .island-meter__fill{height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:#2dd4bf}
        .neuron-island .island-controls{position:absolute;z-index:2;left:1rem;bottom:1rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}
        .neuron-island .island-slider{display:flex;align-items:center;gap:.5rem;color:#9cb0bc;font:11px var(--font-mono,monospace)}
        .neuron-island .island-slider input{accent-color:#2dd4bf}
        .neuron-island figcaption{margin-top:.9rem;font-size:.95rem;color:var(--text-muted)}
        .neuron-island figcaption strong{color:var(--text)}
        .neuron-island figcaption em{color:var(--text)}
        .neuron-island .island-readout{font-family:var(--font-mono);font-size:.78rem;color:var(--text);background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin-top:.6rem}
      `}</style>
    </figure>
  );
}
