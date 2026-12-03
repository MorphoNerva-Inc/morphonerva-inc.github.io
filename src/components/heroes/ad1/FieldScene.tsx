import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

/*
 * Art Direction #1: cinematic, scroll-choreographed "event field".
 * One point cloud, four layouts blended by scroll progress in the vertex shader:
 *   0 rest grid  ->  1 event streams  ->  2 converging aperture  ->  3 sparse lattice.
 * Almost every point is a dim ink dot at all times; only points inside a
 * travelling event window light up (amber). That ratio is the message:
 * most of the system is idle. Illustration only: counts and speeds are visual choices.
 */

export interface FieldProps {
  progress: { current: number };
  running: boolean;
  lite: boolean;
  pointer: { x: number; y: number };
}

const VERT = /* glsl */ `
  uniform float uT;
  uniform float uP;      // 0..1 scroll
  uniform float uSize;
  attribute vec4 aRand;  // x: lane, y: along, z: jitter, w: seed
  varying float vHot;
  varying float vFade;

  float smoother(float a, float b, float x) { return smoothstep(a, b, x); }

  void main() {
    float lane = aRand.x, along = aRand.y, jit = aRand.z, seed = aRand.w;

    // Layout A: rest grid on a slightly tilted plane.
    vec3 A = vec3((lane - 0.5) * 16.0, (along - 0.5) * 9.0, -2.0 + jit * 0.15);

    // Layout B: streams (lanes of flowing filaments).
    float yb = (floor(lane * 24.0) / 24.0 - 0.5) * 8.0;
    float xb = (along - 0.5) * 22.0;
    float wob = sin(xb * 0.45 + yb * 1.7 + uT * 0.35) * 0.55 + sin(xb * 0.17 - uT * 0.2 + seed * 6.0) * 0.3;
    vec3 B = vec3(xb, yb + wob + (jit - 0.5) * 0.12, (jit - 0.5) * 1.2);

    // Layout C: converging aperture (concentric rings).
    float ring = floor(lane * 14.0) / 14.0;
    float ang = along * 6.2831853 + ring * 2.0 + uT * 0.05;
    float rad = 0.8 + ring * 5.2;
    vec3 C = vec3(cos(ang) * rad, sin(ang) * rad * 0.62, -ring * 2.5 + (jit - 0.5) * 0.3);

    // Layout D: sparse lattice, only a sparse subset kept bright.
    vec3 D = vec3((floor(lane * 28.0) / 28.0 - 0.5) * 14.0, (floor(along * 16.0) / 16.0 - 0.5) * 8.0, -1.0 + jit * 0.05);

    float p = uP * 3.0;
    vec3 pos = A;
    pos = mix(pos, B, smoother(0.0, 1.0, p));
    pos = mix(pos, C, smoother(1.0, 2.0, p));
    pos = mix(pos, D, smoother(2.0, 3.0, p));

    // Event window: a front travelling along x (stage B), radial (stage C), diagonal (stage D).
    float head = fract(uT * 0.09 + floor(lane * 24.0) * 0.173);
    float dB = fract(head - (pos.x + 11.0) / 22.0); // distance behind the head, 0..1
    float winB = exp(-dB * 14.0) * step(dB, 0.3) * step(0.45, fract(floor(lane * 24.0) * 0.618 + 0.3));
    float rr = length(vec2(pos.x, pos.y / 0.62));
    float winC = smoothstep(0.05, 0.0, abs(fract(rr * 0.12 - uT * 0.16) - 0.5) - 0.4) * step(0.72, seed);
    float winD = step(0.93, fract(seed * 17.0 + floor(uT * 0.8 + seed * 5.0) * 0.37));
    float stageB = smoother(0.2, 1.0, p) * (1.0 - smoother(1.0, 1.6, p));
    float stageC = smoother(1.3, 2.0, p) * (1.0 - smoother(2.0, 2.4, p));
    float stageD = smoother(2.3, 3.0, p);
    float hot = winB * stageB + winC * stageC + winD * stageD;
    // Rest stage: a few isolated flickers.
    float rest = step(0.985, fract(seed * 31.0 + floor(uT * 0.6 + seed * 9.0) * 0.21)) * (1.0 - smoother(0.0, 1.0, p));
    hot = clamp(hot + rest, 0.0, 1.0);

    pos.z += hot * 0.6;
    vHot = hot;
    // Dim non-event points further in the lattice stage so the sparsity reads.
    vFade = mix(1.0, 0.55, stageD) * (0.45 + 0.55 * smoothstep(0.0, 0.5, seed)) * (1.0 + 0.9 * (stageB + stageC));

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (1.0 + hot * 1.6) * (8.0 / -mv.z);
  }
`;

const FRAG = /* glsl */ `
  varying float vHot;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float core = 1.0 - smoothstep(0.28, 0.5, d);
    vec3 ink = vec3(0.74, 0.79, 0.86) * 0.8;
    vec3 amber = vec3(1.0, 0.62, 0.12) * 2.2;
    vec3 col = mix(ink, amber, vHot);
    float a = clamp(mix(0.85 * vFade, 1.0, vHot), 0.0, 1.0) * core;
    gl_FragColor = vec4(col, a);
  }
`;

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

function Cloud({ progress, running, lite, pointer }: FieldProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const groupRef = useRef<THREE.Group>(null);
  const t = useRef(0);
  const count = lite ? 7000 : 26000;

  const geometry = useMemo(() => {
    const rnd = mulberry32(3101);
    const g = new THREE.BufferGeometry();
    const rand = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      rand[i * 4] = rnd();
      rand[i * 4 + 1] = rnd();
      rand[i * 4 + 2] = rnd();
      rand[i * 4 + 3] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
    return g;
  }, [count]);

  const uniforms = useMemo(() => ({ uT: { value: 0 }, uP: { value: 0 }, uSize: { value: lite ? 4.2 : 3.4 } }), [lite]);

  useFrame((state, dt) => {
    if (running) t.current += Math.min(dt, 0.05);
    const mu = matRef.current?.uniforms ?? uniforms;
    mu.uT.value = t.current;
    const p = progress.current;
    mu.uP.value += (p - mu.uP.value) * Math.min(1, dt * 6);
    const cam = state.camera as THREE.PerspectiveCamera;
    const up = mu.uP.value as number;
    // Dolly: wide establishing shot -> push in along streams -> pull to frontal lattice.
    const z = 11 - 3.2 * Math.sin(Math.min(up * 1.5, 1) * Math.PI * 0.5) + 2.4 * Math.max(0, up - 0.66) * 3;
    cam.position.set(pointer.x * 0.6, 1.6 * (1 - up) + pointer.y * 0.4, z);
    cam.lookAt(0, 0, -1);
    if (groupRef.current) groupRef.current.rotation.x = -0.35 * (1 - Math.min(1, up * 2.2));
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial ref={matRef} vertexShader={VERT} fragmentShader={FRAG} uniforms={uniforms} transparent depthWrite={false} blending={THREE.NormalBlending} />
      </points>
    </group>
  );
}

export default function FieldScene(props: FieldProps & { frameloop: 'always' | 'demand' | 'never' }) {
  const { frameloop, ...rest } = props;
  return (
    <Canvas
      frameloop={frameloop}
      dpr={rest.lite ? [1, 1.25] : [1, 2]}
      camera={{ fov: 38, near: 0.1, far: 80, position: [0, 1.6, 11] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => gl.setClearColor('#05070a')}
      aria-hidden="true"
    >
      <Cloud {...rest} />
      {!rest.lite && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.55} luminanceThreshold={0.7} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette eskil={false} offset={0.2} darkness={0.75} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
