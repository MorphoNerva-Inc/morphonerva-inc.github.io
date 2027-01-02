import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DENDRITES, PULSE_PERIOD, SPIKE_TRAVEL, REST, stepSim, type NeuronSim } from './neuronSim';
import { AXON_CURVE, DENDRITE_DIRS, neuronFraming } from './neuronFraming';

/** Keeps the neuron framed inside the overlay-free stage area on every viewport size. */
function CameraRig() {
  const { camera, size, invalidate } = useThree();
  const framing = useMemo(() => neuronFraming(size.width, size.height), [size.width, size.height]);
  useLayoutEffect(() => {
    camera.position.set(framing.position[0], framing.position[1], framing.position[2]);
    camera.lookAt(framing.target[0], framing.target[1], framing.target[2]);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = framing.fov;
      camera.aspect = size.width / size.height;
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, framing, size.width, size.height, invalidate]);
  return null;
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


export default function NeuronCanvas({ sim, active, meter, readout }: { sim: NeuronSim; active: boolean; meter: React.MutableRefObject<HTMLDivElement | null>; readout: React.MutableRefObject<HTMLParagraphElement | null> }) {
  return (
    <Canvas
      dpr={[1, typeof window !== 'undefined' && window.innerWidth < 720 ? 1.35 : 1.75]}
      camera={{ position: [0.7, 1.5, 5.4], fov: 42 }}
      frameloop={active ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true }}
      onPointerDown={() => { if (active) sim.inject += 0.45; }}
    >
      <CameraRig />
      <ambientLight intensity={0.75} />
      <pointLight position={[-3, 4, 3]} intensity={30} color="#67e8f9" />
      <pointLight position={[3, 2, -2]} intensity={22} color="#a78bfa" />
      <group position={[-0.9, 0.1, 0]}>
        <Soma sim={sim} active={active} />
        <Dendrites sim={sim} active={active} />
        <Axon sim={sim} active={active} />
        <Reporter sim={sim} active={active} meter={meter} readout={readout} />
      </group>
    </Canvas>
  );
}
