import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Color, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useMotionFocus } from '../../lib/motionFocus';

gsap.registerPlugin(ScrollTrigger);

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

const STAGES = [
  { name: 'Simulation', status: 'In development', detail: 'Models and synthetic activity explore the design space.' },
  { name: 'RTL', status: 'In progress', detail: 'The digital design moves through verification.' },
  { name: 'FPGA', status: 'Next', detail: 'Hardware bring-up follows the verified design.' },
  { name: 'Silicon', status: 'Roadmap', detail: 'Custom silicon remains a future evidence stage.' },
];
function JourneyGeometry({ active, progress, reduced }: { active: number; progress: { value: number }; reduced: boolean }) {
  const group = useRef<Group>(null);
  const stageMeshes = useRef<(Mesh | null)[]>([]);
  const points = useMemo(() => STAGES.map((_, i) => new Vector3((i - 1.5) * 2.6, Math.sin(i * 1.2) * 0.35, -i * 1.8)), []);
  const color = useMemo(() => new Color(), []);
  // Reduced motion renders on demand: redraw once per stage change instead of every frame.
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => { invalidate(); }, [active, reduced, invalidate]);

  useFrame((state, delta) => {
    if (!group.current) return;
    const journey = reduced ? active / (STAGES.length - 1) : progress.value;
    const position = journey * (STAGES.length - 1);
    const lower = Math.floor(position);
    const upper = Math.min(STAGES.length - 1, lower + 1);
    const t = position - lower;
    const x = MathUtils.lerp(points[lower].x, points[upper].x, t);
    const z = MathUtils.lerp(points[lower].z, points[upper].z, t);
    if (reduced) {
      state.camera.position.set(x * 0.38, 2.6, 7.4 - z * 0.5);
    } else {
      state.camera.position.x = MathUtils.damp(state.camera.position.x, x * 0.38, 2, delta);
      state.camera.position.z = MathUtils.damp(state.camera.position.z, 7.4 - z * 0.5, 1.5, delta);
    }
    state.camera.lookAt(x, 0, z);
    stageMeshes.current.forEach((mesh, index) => {
      if (mesh) {
        if (!reduced && index === 0) mesh.rotation.y += delta * 0.18;
        color.set(index <= position ? '#67ead6' : '#527084');
        if (mesh.material instanceof MeshStandardMaterial) mesh.material.color.copy(color);
      }
    });
  });

  return (
    <group ref={group}>
      <ambientLight intensity={1.1} />
      <pointLight position={[0, 4, 3]} intensity={40} color="#5be8d0" />
      <pointLight position={[3, 2, -6]} intensity={20} color="#738dff" />
      {points.map((point, index) => (
        <group key={STAGES[index].name} position={point}>
          <mesh ref={(element) => { stageMeshes.current[index] = element; }}>
            <icosahedronGeometry args={[index === 0 ? 0.78 : 0.54, 1]} />
            <meshStandardMaterial color="#398e8b" emissive="#19a890" emissiveIntensity={index === 0 ? 0.8 : 0.25} metalness={0.66} roughness={0.28} wireframe={index === 1} />
          </mesh>
          <mesh position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.65, 0.68, 48]} /><meshBasicMaterial color="#8cefe0" transparent opacity={0.65} />
          </mesh>
        </group>
      ))}
      <mesh position={[-3.9, -1.1, -2.7]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[9.3, 0.05, 12]} /><meshStandardMaterial color="#17313e" metalness={0.6} roughness={0.5} />
      </mesh>
    </group>
  );
}

export default function RoadmapJourneyScene() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef({ value: 0 });
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [lite, setLite] = useState(false);
  const focused = useMotionFocus(root);
  // null until mounted: the canvas is only created once WebGL is known to work.
  const [webgl, setWebgl] = useState<boolean | null>(null);

  useEffect(() => { setWebgl(hasWebGL()); }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    setLite(window.matchMedia('(max-width: 820px), (pointer: coarse)').matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const rootElement = root.current;
    if (!reduced && rootElement) {
      const trigger = ScrollTrigger.create({
        trigger: rootElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.8,
        onUpdate: (self) => {
          progress.current.value = self.progress;
          const stage = Math.min(STAGES.length - 1, Math.round(self.progress * (STAGES.length - 1)));
          setActive((current) => current === stage ? current : stage);
        },
      });
      return () => trigger.kill();
    }
    return undefined;
  }, [reduced]);

  return (
    <section ref={root} className="roadmap-journey" aria-label="Interactive roadmap journey">
      <div className="roadmap-journey__sticky">
        <div className="roadmap-journey__canvas" aria-hidden="true">
          <div className="roadmap-journey__poster"><span>SIMULATION</span><span>RTL</span><span>FPGA</span><span>SILICON</span></div>
          {webgl && (
          <Canvas camera={{ position: [0, 2.6, 7.4], fov: 42 }} dpr={[1, lite ? 1.25 : 1.5]} frameloop={reduced ? 'demand' : focused ? 'always' : 'never'}>
            <JourneyGeometry active={active} progress={progress.current} reduced={reduced} />
            <RenderOnChange token={`${active}:${reduced}`} />
          </Canvas>
          )}
          {webgl === false && <p className="roadmap-journey__fallback" style={{ inset: '5rem 1rem auto 1rem', fontSize: '0.85rem', color: '#9fb4c2' }}>3D journey unavailable. The evidence stages are listed below.</p>}
        </div>
        <div className="roadmap-journey__copy" aria-live="polite">
          <p className="eyebrow">Evidence journey</p>
          <h2>{STAGES[active].name}</h2>
          <p>{STAGES[active].detail}</p>
          <span className="evidence-tag">{STAGES[active].status}</span>
          <nav className="roadmap-journey__steps" aria-label="Choose an evidence stage">
            {STAGES.map((stage, index) => <button key={stage.name} type="button" className={active === index ? 'is-active' : ''} aria-current={active === index ? 'step' : undefined} onClick={() => { setActive(index); progress.current.value = index / (STAGES.length - 1); }}>{stage.name}</button>)}
          </nav>
          <p className="roadmap-journey__hint">Scroll through the journey or choose a stage.</p>
        </div>
      </div>
      <style>{`
        .roadmap-journey{height:250vh;position:relative;border-block:1px solid var(--border);background:#070e17;color:#eff6fa}.roadmap-journey__sticky{position:sticky;top:0;height:100svh;min-height:560px;overflow:hidden;display:grid;grid-template-columns:1.25fr .75fr;align-items:center;max-width:1440px;margin:auto;padding:clamp(1rem,4vw,4rem)}.roadmap-journey__canvas{position:absolute;inset:0}.roadmap-journey__canvas canvas{position:absolute;inset:0}.roadmap-journey__canvas:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 38%,#070e17 78%),linear-gradient(0deg,#070e17 0%,transparent 34%);pointer-events:none}.roadmap-journey__poster{position:absolute;inset:20% 35% 15% 3%;display:flex;align-items:center;justify-content:space-around;color:#85e5d2;font:11px var(--font-mono,monospace);letter-spacing:.1em}.roadmap-journey__poster span{border:1px solid #4aa99b80;border-radius:50%;padding:1.4rem .7rem;box-shadow:0 0 28px #38d4b522}.roadmap-journey__copy{grid-column:2;position:relative;z-index:2;padding:2rem}.roadmap-journey__copy h2{font-size:clamp(2.3rem,5vw,4.8rem);letter-spacing:-.05em;margin:.5rem 0 1rem}.roadmap-journey__copy>p:not(.eyebrow){color:#b4c4ce;font-size:1.08rem;max-width:36ch;margin-bottom:1rem}.roadmap-journey .eyebrow{color:#74dec9}.roadmap-journey__steps{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:2rem}.roadmap-journey__steps button{background:#111e29;color:#d8e8ed;border:1px solid #3a5260;border-radius:999px;padding:.55rem .8rem;font:500 .82rem var(--font-sans,system-ui);cursor:pointer}.roadmap-journey__steps button.is-active{background:#17443f;border-color:#67d9c7;color:white}.roadmap-journey__hint{font:12px var(--font-mono,monospace)!important;margin-top:1rem!important}.roadmap-journey__fallback{position:absolute;z-index:2;inset:1rem;color:#eff6fa}.roadmap-journey .evidence-tag{color:#c4d1d8;background:#13222e;border-color:#344957}
        @media(max-width:760px){.roadmap-journey{height:200vh}.roadmap-journey__sticky{grid-template-columns:1fr;align-items:end;padding:1.25rem;min-height:540px}.roadmap-journey__canvas:after{background:linear-gradient(0deg,#070e17 10%,#070e17e8 45%,transparent 100%)}.roadmap-journey__copy{grid-column:1;padding:1.2rem 0;align-self:end}.roadmap-journey__copy h2{font-size:3rem}.roadmap-journey__poster{inset:5% 5% 40%;font-size:9px}}
        @media(prefers-reduced-motion:reduce){.roadmap-journey{height:auto}.roadmap-journey__sticky{position:relative;height:auto;min-height:680px}.roadmap-journey__hint{display:none}}
      `}</style>
    </section>
  );
}
