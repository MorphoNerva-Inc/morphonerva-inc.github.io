import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { EffectComposer, Bloom, DepthOfField, Noise, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

/*
 * Art Direction #2: editorial scientific / architectural.
 * A near-orthographic (telephoto) view of a stylised tile array drawn like a
 * technical plate. Sparse "events" start wavefronts; only some tiles touched by
 * a wavefront fire, lift and glow, then decay. Illustration only: the tile
 * count, speeds and densities are visual choices, not hardware parameters.
 */

export interface SceneControls {
  /** 0..1 scroll progress through the pinned hero. */
  progress: { current: number };
  /** Simulation advances only while true. */
  running: boolean;
  /** Incremented by the Burst button. */
  burstToken: number;
  /** Mobile / low-power tier. */
  lite: boolean;
  /** Called a few times per second with the simulated count of lit tiles. */
  onActivity?: (active: number, total: number) => void;
}

const MAX_SRC = 12;
const WAVE_SPEED = 5.2; // tiles per second
const DECAY = 3.4; // afterglow decay rate per second
const FIRE_DENSITY = 0.24; // share of touched tiles that fire

interface Source { x: number; z: number; t0: number; amp: number; id: number }

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(a: number, b: number) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const TILE_VERT = /* glsl */ `
  attribute float aAct;
  attribute float aSeed;
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying float vAct;
  varying float vSeed;
  void main() {
    vLocal = position;
    vAct = aAct;
    vSeed = aSeed;
    vec3 p = position;
    float h = 0.14 + 0.62 * aAct;
    p.y = (position.y + 0.5) * h;
    vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TILE_FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uLine;
  uniform vec3 uHot;
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying float vAct;
  varying float vSeed;
  void main() {
    vec3 q = abs(vLocal) * 2.0;
    float mx = max(q.x, max(q.y, q.z));
    float mn = min(q.x, min(q.y, q.z));
    float mid = q.x + q.y + q.z - mx - mn;
    float fw = fwidth(mid) * 1.4;
    float edge = smoothstep(1.0 - fw, 1.0, mid);

    float top = step(0.5, vNormalW.y);
    // Inner plate outline and a centre mark on the top face: reads like a drawing.
    float inner = max(q.x, q.z);
    float fwi = fwidth(inner) * 1.2;
    float plate = top * (1.0 - smoothstep(0.0, fwi, abs(inner - 0.58)));
    float dotm = top * (1.0 - smoothstep(0.08, 0.08 + fwi, length(vLocal.xz)));

    vec3 L = normalize(vec3(-0.45, 0.85, 0.3));
    float diff = 0.35 + 0.65 * max(dot(vNormalW, L), 0.0);
    // Two tile families (compute vs memory-like) by seed: tonal variety only.
    float fam = step(0.78, vSeed);
    vec3 base = uBase * diff * mix(1.0, 1.45, fam);

    float a = vAct;
    vec3 hot = uHot * (0.6 + 3.4 * a);
    vec3 col = base;
    col = mix(col, hot, top * smoothstep(0.02, 0.6, a));
    vec3 lineCol = mix(uLine * 0.55, uHot * 2.4, smoothstep(0.05, 0.4, a));
    col = mix(col, lineCol, max(edge, max(plate * 0.7, dotm * 0.8)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const FLOOR_VERT = /* glsl */ `
  varying vec2 vW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLOOR_FRAG = /* glsl */ `
  #define MAX_SRC ${MAX_SRC}
  uniform vec4 uSrc[MAX_SRC];
  uniform float uTime;
  uniform float uHalf;
  uniform float uSpeed;
  uniform vec3 uBg;
  uniform vec3 uLine;
  uniform vec3 uCool;
  varying vec2 vW;

  float gridLine(vec2 p, float step_) {
    vec2 g = abs(fract(p / step_ - 0.5) - 0.5) * step_;
    vec2 fw = fwidth(p) * 1.1;
    vec2 l = 1.0 - smoothstep(vec2(0.0), fw, g);
    return max(l.x, l.y);
  }

  void main() {
    vec2 p = vW;
    float r = length(p);
    float fade = 1.0 - smoothstep(uHalf * 0.9, uHalf * 2.6, r);

    float minor = gridLine(p, 1.0) * 0.16;
    float major = gridLine(p, 4.0) * 0.32;

    // Die outline, ruler ticks and corner registration crosses.
    float m = uHalf + 0.7;
    vec2 d = abs(p);
    vec2 fwp = fwidth(p) * 1.2;
    float outline = (1.0 - smoothstep(0.0, fwp.x, abs(d.x - m))) * step(d.y, m)
                  + (1.0 - smoothstep(0.0, fwp.y, abs(d.y - m))) * step(d.x, m);
    float tickX = step(m, d.y) * step(d.y, m + 0.45) * step(d.x, m)
                * (1.0 - smoothstep(0.0, fwp.x, abs(fract(p.x + 0.5) - 0.5)));
    float tickZ = step(m, d.x) * step(d.x, m + 0.45) * step(d.y, m)
                * (1.0 - smoothstep(0.0, fwp.y, abs(fract(p.y + 0.5) - 0.5)));
    vec2 c = d - vec2(m + 1.4);
    float cross_ = step(length(c), 0.9) * (1.0 - smoothstep(0.0, max(fwp.x, fwp.y), min(abs(c.x), abs(c.y))));

    float lines = max(max(minor, major) * fade, max(outline * 0.9, max(max(tickX, tickZ) * 0.6, cross_ * 0.8)));
    vec3 col = uBg + uLine * lines;

    // Continuous wavefront rings (the "telemetry" trace of each event).
    float ring = 0.0;
    for (int i = 0; i < MAX_SRC; i++) {
      vec4 s = uSrc[i];
      if (s.w <= 0.0) continue;
      float age = uTime - s.z;
      if (age < 0.0) continue;
      float rad = age * uSpeed;
      float dd = length(p - s.xy) - rad;
      float fwr = fwidth(dd) * 1.5;
      float line = 1.0 - smoothstep(0.0, fwr + 0.015, abs(dd));
      float glow = exp(-dd * dd / 0.18) * 0.18;
      ring += (line + glow) * s.w * exp(-age * 0.42);
    }
    col += uCool * ring * fade * 1.6;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function TileField({ progress, running, burstToken, lite, onActivity }: SceneControls) {
  const N = lite ? 18 : 28;
  const half = N / 2;
  const total = N * N;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const simTime = useRef(4.2);
  const sources = useRef<Source[]>([]);
  const nextId = useRef(1);
  const rng = useMemo(() => mulberry32(126), []);
  const nextAuto = useRef(5.0);
  const lastReport = useRef(0);
  const lastPointerSpawn = useRef(-1);
  const { camera, invalidate, size } = useThree();

  const { geometry, seeds, centers, actAttr } = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const seedsArr = new Float32Array(total);
    const actArr = new Float32Array(total);
    const centersArr = new Float32Array(total * 2);
    for (let i = 0; i < total; i++) {
      const ix = i % N;
      const iz = Math.floor(i / N);
      centersArr[i * 2] = ix - half + 0.5;
      centersArr[i * 2 + 1] = iz - half + 0.5;
      seedsArr[i] = hash2(ix + 0.37, iz + 1.91);
    }
    const act = new THREE.InstancedBufferAttribute(actArr, 1);
    act.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAct', act);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedsArr, 1));
    return { geometry: g, seeds: seedsArr, centers: centersArr, actAttr: act };
  }, [N, half, total]);

  const tileMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
    uniforms: {
      uBase: { value: new THREE.Color('#141a24') },
      uLine: { value: new THREE.Color('#dfe6ee') },
      uHot: { value: new THREE.Color('#ff9f1c') },
    },
  }), []);

  const floorMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERT,
    fragmentShader: FLOOR_FRAG,
    uniforms: {
      uSrc: { value: Array.from({ length: MAX_SRC }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uTime: { value: 0 },
      uHalf: { value: half },
      uSpeed: { value: WAVE_SPEED },
      uBg: { value: new THREE.Color('#06080c') },
      uLine: { value: new THREE.Color('#8b98aa') },
      uCool: { value: new THREE.Color('#5fd4ff') },
    },
  }), [half]);

  useEffect(() => () => { geometry.dispose(); tileMat.dispose(); floorMat.dispose(); }, [geometry, tileMat, floorMat]);

  // Tile layout.
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < total; i++) {
      m.makeScale(0.84, 1, 0.84);
      m.setPosition(centers[i * 2], 0, centers[i * 2 + 1]);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [centers, total]);

  const spawn = (x: number, z: number, delay = 0, amp = 1) => {
    sources.current.push({ x, z, t0: simTime.current + delay, amp, id: nextId.current++ });
    const cap = lite ? 8 : MAX_SRC;
    if (sources.current.length > cap) sources.current.splice(0, sources.current.length - cap);
  };

  // Seed a composed still: three events at different ages, so a paused or
  // reduced-motion frame already shows wavefronts and a sparse fire pattern.
  useEffect(() => {
    sources.current = [];
    const t = simTime.current;
    sources.current.push({ x: -half * 0.45, z: -half * 0.3, t0: t - 2.1, amp: 1, id: nextId.current++ });
    sources.current.push({ x: half * 0.35, z: half * 0.4, t0: t - 0.9, amp: 1, id: nextId.current++ });
    sources.current.push({ x: half * 0.55, z: -half * 0.55, t0: t - 0.25, amp: 0.8, id: nextId.current++ });
    invalidate();
  }, [half, invalidate]);

  // Burst: a short volley of events, staggered.
  const lastBurst = useRef(burstToken);
  useEffect(() => {
    if (burstToken === lastBurst.current) return;
    lastBurst.current = burstToken;
    for (let k = 0; k < 5; k++) {
      spawn((rng() - 0.5) * N * 0.8, (rng() - 0.5) * N * 0.8, k * 0.16, 1);
    }
    invalidate();
  }, [burstToken]);

  const onPointer = (e: ThreeEvent<PointerEvent>) => {
    if (!running) return;
    const now = simTime.current;
    if (e.type === 'pointermove' && now - lastPointerSpawn.current < 0.45) return;
    lastPointerSpawn.current = now;
    const { x, z } = e.point;
    if (Math.abs(x) > half + 1 || Math.abs(z) > half + 1) return;
    spawn(x, z, 0, e.type === 'pointerdown' ? 1 : 0.6);
  };

  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      pointer.current.x = (ev.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (ev.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((_, delta) => {
    if (running) simTime.current += Math.min(delta, 1 / 20);
    const t = simTime.current;

    // Sparse background events (Poisson-like, deterministic seed).
    if (running && t >= nextAuto.current) {
      spawn((rng() - 0.5) * N * 0.9, (rng() - 0.5) * N * 0.9, 0, 0.55 + rng() * 0.45);
      nextAuto.current = t + 1.4 + rng() * 2.2;
    }

    // Retire sources whose wavefront has left the die.
    const maxAge = (N * 1.5) / WAVE_SPEED;
    sources.current = sources.current.filter((s) => t - s.t0 < maxAge);

    // Per-tile activation: fire once when the wavefront arrives, then decay.
    const act = actAttr.array as Float32Array;
    let lit = 0;
    for (let i = 0; i < total; i++) {
      const cx = centers[i * 2];
      const cz = centers[i * 2 + 1];
      let a = 0;
      for (const s of sources.current) {
        if (hash2(seeds[i] * 91.7, s.id) > FIRE_DENSITY) continue;
        const d = Math.hypot(cx - s.x, cz - s.z);
        const dt = t - s.t0 - d / WAVE_SPEED;
        if (dt < -0.12) continue;
        const env = dt < 0 ? Math.exp(dt * 22) : Math.exp(-dt * DECAY);
        a += env * s.amp * Math.exp(-d * 0.045);
      }
      a = Math.min(1, a);
      act[i] = a;
      if (a > 0.2) lit++;
    }
    actAttr.needsUpdate = true;

    const u = floorMat.uniforms;
    u.uTime.value = t;
    const arr = u.uSrc.value as THREE.Vector4[];
    for (let k = 0; k < MAX_SRC; k++) {
      const s = sources.current[k];
      if (s) arr[k].set(s.x, s.z, s.t0, s.amp);
      else arr[k].set(0, 0, 0, 0);
    }

    // Scroll-driven orbit: isometric plate -> low raking elevation -> plan view.
    const p = progress.current;
    const az = THREE.MathUtils.degToRad(45 - 70 * p) + pointer.current.x * 0.05;
    const el = THREE.MathUtils.degToRad(35.26 + (p < 0.5 ? -14 * (p * 2) : -14 + 48 * ((p - 0.5) * 2))) - pointer.current.y * 0.03;
    // Fit the plate to the viewport (telephoto fov 16deg), allowing some crop on
    // narrow screens; on wide screens the plate sits right of the headline.
    const aspect = size.width / Math.max(1, size.height);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(8));
    const portrait = aspect < 1;
    const fit = Math.max((N * 0.95) / (2 * tanHalf), (N * (portrait ? 1.3 : 1.45)) / (2 * tanHalf * aspect));
    const dist = fit * (1 - 0.14 * Math.sin(p * Math.PI) + 0.12 * p);
    const cam = camera as THREE.PerspectiveCamera;
    // Wide: plate sits right of the headline. Portrait: plate sits above the copy.
    const shiftX = aspect > 1.2 ? -size.width * 0.14 : 0;
    const shiftY = portrait ? size.height * 0.27 : 0;
    const v = cam.view;
    if (!v || v.offsetX !== shiftX || v.offsetY !== shiftY || v.fullWidth !== size.width || v.fullHeight !== size.height) {
      cam.setViewOffset(size.width, size.height, shiftX, shiftY, size.width, size.height);
    }
    camera.position.set(
      Math.cos(el) * Math.sin(az) * dist,
      Math.sin(el) * dist,
      Math.cos(el) * Math.cos(az) * dist,
    );
    camTarget.set(0, 0, 0);
    camera.lookAt(camTarget);

    if (onActivity && t - lastReport.current > 0.25) {
      lastReport.current = t;
      onActivity(lit, total);
    }
  });

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.001} material={floorMat} onPointerDown={onPointer} onPointerMove={onPointer}>
        <planeGeometry args={[half * 8, half * 8]} />
      </mesh>
      <instancedMesh ref={meshRef} args={[geometry, tileMat, total]} frustumCulled={false} />
    </group>
  );
}

export interface WavefrontDieSceneProps extends SceneControls {
  /** 'always' while animating, 'demand' when paused, 'never' when offscreen. */
  frameloop: 'always' | 'demand' | 'never';
}

/** When paused, scroll still re-renders the plate so the orbit stays responsive. */
function InvalidateOnScroll() {
  const { invalidate } = useThree();
  useEffect(() => {
    const onScroll = () => invalidate();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('hc-progress', onScroll);
    return () => {
      window.removeEventListener('hc-progress', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [invalidate]);
  return null;
}

export default function WavefrontDieScene({ frameloop, lite, ...rest }: WavefrontDieSceneProps) {
  return (
    <Canvas
      frameloop={frameloop}
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ fov: 16, near: 20, far: 400, position: [60, 55, 60] }}
      onCreated={({ gl }) => gl.setClearColor('#06080c')}
      aria-hidden="true"
    >
      <InvalidateOnScroll />
      <TileField lite={lite} {...rest} />
      {lite ? (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={1.0} radius={0.65} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.32} darkness={0.6} />
        </EffectComposer>
      ) : (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <DepthOfField target={[0, 0, 0]} focusRange={14} bokehScale={2.2} />
          <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={1.15} radius={0.72} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Noise opacity={0.035} premultiply />
          <Vignette offset={0.32} darkness={0.62} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
