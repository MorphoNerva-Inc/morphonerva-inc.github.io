import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMotionFocus } from '../../lib/motionFocus';

/*
 * ChipJourney — Website v3.3, Home Fig. 01 context scene.
 * Wafer -> die array -> exploded package -> generic accelerator card, one
 * continuous scene with camera moves between stages. Manual stepping always
 * works; "Guided tour" is opt-in; scrolling never drives the camera.
 * Geometry: original illustrative GLBs (see public/SOURCES.md). Not product CAD.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const URLS = {
  wafer: `${BASE}assets/models/01_wafer_die_array.glb`,
  pkg: `${BASE}assets/models/02_exploded_chip_package.glb`,
  card: `${BASE}assets/models/04_fpga_accelerator_card.glb`,
};

const STAGES = [
  { id: 'wafer', title: 'Wafer', body: 'Many identical dies are made on one wafer, then cut apart.', cam: [0, 7, 9], look: [0, 0, 0] },
  { id: 'die', title: 'One die', body: 'A single die is tested, then mounted in a package.', cam: [0.4, 3.4, 4.4], look: [0, 0.2, 0] },
  { id: 'pkg', title: 'Package, exploded', body: 'Solder balls, substrate, die, thermal interface and lid, drawn pulled apart to show the layers.', cam: [3.6, 3.2, 6.2], look: [0, 0, 0] },
  { id: 'card', title: 'On a board', body: 'The package sits on a card with memory, power and a connector, a generic stand-in for an evaluation system.', cam: [3, 3.2, 6.5], look: [0, 0.2, 0] },
] as const;

function fit(root: THREE.Object3D, size: number) {
  const box = new THREE.Box3().setFromObject(root);
  const s = box.getSize(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z, 1e-6);
  root.scale.multiplyScalar(k);
  const c = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
  root.position.sub(c);
}

function Rig({ stage, active, tour }: { stage: number; active: boolean; tour: boolean }) {
  const wafer = useGLTF(URLS.wafer);
  const pkg = useGLTF(URLS.pkg);
  const card = useGLTF(URLS.card);
  const camTarget = useRef(new THREE.Vector3());
  const lookCur = useRef(new THREE.Vector3(0, 0, 0));
  const { camera, invalidate } = useThree();
  const groups = useRef<Record<string, THREE.Group | null>>({});

  const w = useMemo(() => { const o = wafer.scene.clone(true); fit(o, 5.2); return o; }, [wafer]);
  const p = useMemo(() => { const o = pkg.scene.clone(true); o.rotation.x = -Math.PI / 2; o.updateMatrixWorld(true); fit(o, 3.2); return o; }, [pkg]);
  const c = useMemo(() => { const o = card.scene.clone(true); fit(o, 5.6); return o; }, [card]);

  useEffect(() => { invalidate(); }, [stage, invalidate]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const st = STAGES[stage];
    camTarget.current.set(st.cam[0], st.cam[1], st.cam[2]);
    const a = 1 - Math.exp(-dt * 3.2);
    camera.position.lerp(camTarget.current, a);
    lookCur.current.lerp(new THREE.Vector3(...(st.look as unknown as [number, number, number])), a);
    camera.lookAt(lookCur.current);
    // crossfade by scale so only the relevant object is visible at each stage
    const show = { wafer: stage <= 1, pkg: stage === 2, card: stage === 3 };
    (Object.keys(show) as (keyof typeof show)[]).forEach((key) => {
      const g = groups.current[key]; if (!g) return;
      const target = show[key] ? 1 : 0.0001;
      const s = THREE.MathUtils.lerp(g.scale.x, target, a);
      g.scale.setScalar(s); g.visible = s > 0.01;
    });
    if (stage === 1) { const g = groups.current.wafer; if (g) g.scale.setScalar(1); }
    if (active && tour) { groups.current.pkg && (groups.current.pkg.rotation.y += dt * 0.25); }
    if (!active) return;
  });

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 5]} intensity={2.6} />
      <pointLight position={[-4, 2, -3]} intensity={18} color="#67e8f9" />
      <group ref={(g) => { groups.current.wafer = g; }}><primitive object={w} /></group>
      <group ref={(g) => { groups.current.pkg = g; }}><primitive object={p} /></group>
      <group ref={(g) => { groups.current.card = g; }}><primitive object={c} /></group>
    </>
  );
}

function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export default function ChipJourney() {
  const root = useRef<HTMLElement>(null);
  const focused = useMotionFocus(root);
  const [stage, setStage] = useState(0);
  const [setExplode] = useState(1);
  const [tour, setTour] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setWebgl(hasWebGL());
    setMounted(true);
  }, []);

  // Opt-in guided tour: advance every 6 s while this figure is in focus; any manual step stops it.
  useEffect(() => {
    if (!tour || !focused) return;
    const id = window.setInterval(() => setStage((s) => (s + 1) % STAGES.length), 6000);
    return () => window.clearInterval(id);
  }, [tour, focused]);

  const st = STAGES[stage];
  const go = (n: number) => { setTour(false); setStage(Math.max(0, Math.min(STAGES.length - 1, n))); };

  return (
    <figure className="cj" ref={root} aria-labelledby="cj-cap">
      <div className="cj__stage">
        {mounted && webgl ? (
          <Canvas dpr={[1, 1.5]} frameloop={focused ? 'always' : 'demand'} camera={{ position: [0, 7, 9], fov: 36 }} gl={{ antialias: true, alpha: true }}>
            <Rig stage={stage} active={focused && !reduced} tour={tour} />
          </Canvas>
        ) : (
          <div className="cj__poster" aria-hidden="true">
            {STAGES.map((s, i) => <span key={s.id} className={i === stage ? 'is-on' : ''}>{s.title}</span>)}
          </div>
        )}
        <div className="cj__label" aria-live="polite"><strong>{stage + 1}/{STAGES.length} · {st.title}</strong><span>{st.body}</span></div>
      </div>
      <div className="cj__controls">
        <button type="button" className="btn-ghost" onClick={() => go(stage - 1)} disabled={stage === 0}>Previous</button>
        <button type="button" className="btn-ghost" onClick={() => go(stage + 1)} disabled={stage === STAGES.length - 1}>Next</button>
        <ol className="cj__dots">{STAGES.map((s, i) => <li key={s.id}><button type="button" aria-label={`Go to ${s.title}`} aria-current={i === stage} className={i === stage ? 'is-on' : ''} onClick={() => go(i)} /></li>)}</ol>
        <button type="button" className="btn-ghost" aria-pressed={tour} onClick={() => setTour((v) => !v)}>{tour ? 'Stop tour' : 'Guided tour'}</button>
      </div>
      <figcaption id="cj-cap">
        Illustrative scene built from original generic geometry; arbitrary scale. Not MorphoNerva silicon, CAD, a package or a board.
        {reduced && ' Reduced motion: camera moves are still available by stepping.'}
      </figcaption>
      <style>{`
        .cj{margin:1.2rem 0 0}
        .cj__stage{position:relative;height:440px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 40% 30%,#12333f 0%,#0a1520 60%,#060a12 100%)}
        @media(max-width:640px){.cj__stage{height:340px}}
        .cj__stage canvas{position:absolute!important;inset:0}
        .cj__label{position:absolute;left:1rem;right:1rem;bottom:1rem;color:#e2e8f0;font-size:.9rem;display:flex;flex-direction:column;gap:.2rem;text-shadow:0 1px 6px #000;pointer-events:none}
        .cj__label strong{font-size:.78rem;letter-spacing:.05em;text-transform:uppercase;color:#67e8f9}
        .cj__poster{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:.6rem;flex-wrap:wrap;color:#cbd5e1}
        .cj__poster span{border:1px solid #334155;border-radius:8px;padding:.5rem .8rem;background:#0f172a}
        .cj__poster span.is-on{border-color:#67e8f9}
        .cj__controls{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-top:.7rem}
        .cj__dots{display:flex;gap:.4rem;list-style:none;margin:0;padding:0}
        .cj__dots button{width:14px;height:14px;border-radius:50%;border:1px solid var(--border);background:var(--surface-subtle);cursor:pointer;padding:0}
        .cj__dots button.is-on{background:#0e7490;border-color:#0e7490}
        .cj__slider{display:flex;gap:.5rem;align-items:center;font-size:.85rem;color:var(--text-muted)}
        .cj figcaption{margin-top:.7rem;font-size:.92rem;color:var(--text-muted)}
      `}</style>
    </figure>
  );
}
