import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdditiveBlending, Color, Group, InstancedMesh, MathUtils, Object3D, ShaderMaterial, Vector2 } from 'three';
import { gsap } from 'gsap';

const COUNT = 12 * 8;
const dummy = new Object3D();
const palette = ['#7bf7dc', '#67c8ff', '#cf91ff'];

function SiliconField({ burst, pointer, active }: { burst: boolean; pointer: Vector2; active: boolean }) {
  const tiles = useRef<InstancedMesh>(null);
  const packets = useRef<Group>(null);
  const packetMaterial = useMemo(() => new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float pulse=0.72+0.28*sin(uTime*6.0+vUv.x*9.0); gl_FragColor=vec4(vec3(0.25,0.95,0.82)*pulse,0.9); }',
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  }), []);
  const { camera } = useThree();
  const targets = useMemo(() => Array.from({ length: COUNT }, (_, i) => {
    const col = i % 12;
    const row = Math.floor(i / 12);
    return { x: (col - 5.5) * 0.43, z: (row - 3.5) * 0.43, phase: (i * 13) % 37 };
  }), []);
  const packetPositions = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    x: -2.65 + i * 0.68,
    z: Math.sin(i * 1.7) * 1.15,
  })), []);
  const color = useMemo(() => new Color(), []);
  const elapsed = useRef(0);
  const burstUntil = useRef(0);

  useEffect(() => {
    if (burst) burstUntil.current = elapsed.current + 2.2;
  }, [burst]);

  useFrame((state, delta) => {
    if (!active) return;
    elapsed.current += delta;
    const t = elapsed.current;
    packetMaterial.uniforms.uTime.value = t;
    const burstNow = t < burstUntil.current;
    if (tiles.current) {
      targets.forEach((tile, i) => {
        const wave = Math.max(0, 1 - Math.abs(((t * (burstNow ? 1.6 : 0.7) + tile.phase * 0.13) % 7) - tile.phase * 0.14) / 1.8);
        const cursorWave = Math.max(0, 1 - Math.hypot(tile.x - pointer.x * 2.4, tile.z - pointer.y * 2.1) / 1.8);
        const energy = Math.max(0.12, wave, cursorWave * 0.9);
        dummy.position.set(tile.x, Math.sin(t * 0.7 + tile.phase) * energy * 0.12, tile.z);
        dummy.scale.set(0.34, 0.11 + energy * 0.22, 0.34);
        dummy.rotation.set(0, Math.sin(t * 0.25 + tile.phase) * 0.025, 0);
        dummy.updateMatrix();
        tiles.current!.setMatrixAt(i, dummy.matrix);
        color.set(palette[(i + Math.floor(t * (burstNow ? 4 : 1))) % palette.length]).multiplyScalar(0.5 + energy * 1.5);
        tiles.current!.setColorAt(i, color);
      });
      tiles.current.instanceMatrix.needsUpdate = true;
      if (tiles.current.instanceColor) tiles.current.instanceColor.needsUpdate = true;
    }
    if (packets.current) {
      packets.current.children.forEach((child, i) => {
        const phase = (t * (burstNow ? 1.5 : 0.52) + i * 0.14) % 1;
        const path = packetPositions[i % packetPositions.length];
        child.position.set(-3.55 + phase * 7.1, 0.02 + Math.sin(phase * Math.PI) * 0.34, path.z + Math.sin(phase * Math.PI * 2 + i) * 0.08);
        child.scale.setScalar(0.045 + Math.sin(phase * Math.PI) * 0.025);
      });
    }
    camera.position.x = MathUtils.damp(camera.position.x, pointer.x * 0.32, 1.8, delta);
    camera.position.y = MathUtils.damp(camera.position.y, 2.9 + pointer.y * 0.22, 1.8, delta);
    camera.lookAt(0, 0, 0);
  });

  return (
    <group rotation={[-0.26, -0.1, 0]}>
      <instancedMesh ref={tiles} args={[undefined, undefined, COUNT]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#6edfcf" metalness={0.72} roughness={0.24} emissive="#064e57" emissiveIntensity={1.25} />
      </instancedMesh>
      <group ref={packets}>
        {packetPositions.map((_, i) => <mesh key={i} material={packetMaterial}><sphereGeometry args={[1, 12, 12]} /></mesh>)}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.14, 0]}>
        <planeGeometry args={[8.2, 5.5]} />
        <meshBasicMaterial color="#071019" transparent opacity={0.38} />
      </mesh>
    </group>
  );
}

export default function HeroCodex() {
  const root = useRef<HTMLElement>(null);
  const [running, setRunning] = useState(true);
  const [burst, setBurst] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const pointerVec = useMemo(() => new Vector2(), []);

  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let orbit: gsap.core.Tween | undefined;
    setReduced(reduced.matches);
    if (reduced.matches) setRunning(false);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      orbit?.paused(!entry.isIntersecting);
    }, { threshold: 0.01 });
    observer.observe(rootEl);
    const onPreference = (event: MediaQueryListEvent) => { setReduced(event.matches); setRunning(!event.matches); };
    reduced.addEventListener('change', onPreference);
    const context = gsap.context(() => {
      if (!reduced.matches) orbit = gsap.to('[data-hero-orbit]', { rotation: 360, duration: 84, repeat: -1, ease: 'none' });
    }, rootEl);
    return () => { observer.disconnect(); reduced.removeEventListener('change', onPreference); context.revert(); };
  }, []);

  const updatePointer = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height * 2 - 1);
    pointerVec.set(x, y);
  };

  return (
    <section className="codex-hero" ref={root} onPointerMove={updatePointer} aria-labelledby="codex-title">
      <div className="codex-hero__glow" data-hero-orbit aria-hidden="true" />
      <div className="codex-hero__content">
        <p className="eyebrow">MorphoNerva / Event systems</p>
        <h1 id="codex-title">A core that wakes<br />when the world changes.</h1>
        <p className="codex-hero__lead">A living field of compute: signals arrive, travel across the tile array, and leave the quiet regions undisturbed.</p>
        <div className="codex-hero__links"><a className="btn-primary" href="/technology/">Explore the architecture</a><a className="btn-secondary" href="/roadmap/">Follow the evidence</a></div>
      </div>
      <div className="codex-hero__visual" aria-label="Interactive conceptual 3D illustration of event packets moving across a neuromorphic tile field">
        <div className="codex-hero__poster" aria-hidden="true"><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /></div>
        <Canvas dpr={[1, typeof window !== 'undefined' && window.innerWidth < 720 ? 1.35 : 1.75]} camera={{ position: [0, 3, 7.8], fov: 39 }} frameloop={running && visible ? 'always' : 'never'} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={0.7} />
          <pointLight position={[-3, 4, 3]} intensity={34} color="#67d8ff" />
          <pointLight position={[3, 3, -2]} intensity={25} color="#a78bfa" />
          <SiliconField burst={burst} pointer={pointerVec} active={running && visible} />
          <EffectComposer><Bloom intensity={1.35} luminanceThreshold={0.22} luminanceSmoothing={0.3} mipmapBlur /></EffectComposer>
        </Canvas>
        <div className="codex-hero__controls" role="group" aria-label="Illustration controls">
          <button className="btn-ghost" type="button" aria-pressed={running} disabled={reduced} onClick={() => setRunning((value) => !value)}>{running ? 'Pause' : reduced ? 'Paused for reduced motion' : 'Play'}</button>
          <button className="btn-ghost" type="button" onClick={() => { setBurst(false); requestAnimationFrame(() => setBurst(true)); }}>Trigger burst</button>
        </div>
        <p className="codex-hero__caption">Illustration: simulated event-driven activity. Not measured data.</p>
      </div>
      <style>{`
        .codex-hero{position:relative;isolation:isolate;overflow:hidden;min-height:min(780px,calc(100svh - 72px));display:grid;grid-template-columns:minmax(300px,.9fr) minmax(420px,1.1fr);align-items:center;gap:2rem;padding:clamp(2rem,5vw,5rem);background:radial-gradient(ellipse at 76% 49%,#102c3a 0%,#09131d 44%,#060a12 100%);color:#f3f8fb}
        .codex-hero__content{position:relative;z-index:2;max-width:590px}.codex-hero .eyebrow{color:#80ead7}.codex-hero h1{font-size:clamp(2.8rem,6vw,5.8rem);letter-spacing:-.065em;line-height:.98;margin:1rem 0 1.4rem}.codex-hero__lead{color:#b6c8d3;font-size:clamp(1.05rem,1.5vw,1.25rem);max-width:47ch}.codex-hero__links{display:flex;gap:.75rem;flex-wrap:wrap;margin-top:2rem}.codex-hero .btn-secondary{background:#111d29;color:#e7f1f5;border-color:#34495a}.codex-hero__visual{position:relative;aspect-ratio:1.2;max-height:680px;min-height:400px}.codex-hero__visual canvas{position:absolute;inset:0;z-index:1}.codex-hero__poster{position:absolute;inset:12% 4%;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;transform:perspective(800px) rotateX(54deg) rotateZ(-32deg) scale(.9);opacity:.86}.codex-hero__poster span{border:1px solid #60d7c8;background:linear-gradient(145deg,#183c47,#0c1722 60%,#327c82);border-radius:8px;box-shadow:0 0 24px #56d9c544,inset 0 0 16px #69e4cf44;aspect-ratio:1.3}.codex-hero__controls{position:absolute;z-index:3;right:1rem;bottom:2.25rem;display:flex;gap:.5rem}.codex-hero__caption{position:absolute;bottom:.2rem;left:0;color:#9cb0bc;font:12px var(--font-mono,monospace)}.codex-hero__glow{position:absolute;z-index:-1;left:60%;top:5%;width:30vw;height:30vw;border:1px solid #7cf3dc20;border-radius:50%;box-shadow:0 0 100px #25c7ad13,inset 0 0 80px #52beff14;transform-origin:center}
        @media(max-width:900px){.codex-hero{grid-template-columns:1fr;gap:0;padding:3.5rem 1.5rem 1.5rem}.codex-hero__visual{width:100%;min-height:360px;max-height:500px}.codex-hero h1{font-size:clamp(2.6rem,10vw,4.6rem)}}
        @media(prefers-reduced-motion:reduce){.codex-hero__poster{opacity:1}.codex-hero__glow{transform:none!important}}
      `}</style>
    </section>
  );
}
