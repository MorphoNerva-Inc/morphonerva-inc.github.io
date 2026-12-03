import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Instance, Instances, Environment } from '@react-three/drei';
import { EffectComposer, Bloom, DepthOfField } from '@react-three/postprocessing';
import * as THREE from 'three';

const GRID_COLS = 12;
const GRID_ROWS = 8;
const TILE_COUNT = GRID_COLS * GRID_ROWS;
const TILE_SPACING = 1.15;
const TILE_SIZE = 0.72;

interface EventPacket {
  sourceIdx: number;
  targetIdx: number;
  progress: number;
  speed: number;
}

function TileArray({
  running,
  burst,
  pointer,
}: {
  running: boolean;
  burst: boolean;
  pointer: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const glowRef = useRef<THREE.InstancedMesh>(null!);
  const timeRef = useRef(0);
  const activations = useRef<Float32Array>(new Float32Array(TILE_COUNT));
  const packetsRef = useRef<EventPacket[]>([]);
  const tempObj = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const tilePositions = useMemo(() => {
    const positions: [number, number, number][] = [];
    const offsetX = ((GRID_COLS - 1) * TILE_SPACING) / 2;
    const offsetY = ((GRID_ROWS - 1) * TILE_SPACING) / 2;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        positions.push([
          c * TILE_SPACING - offsetX,
          r * TILE_SPACING - offsetY,
          0,
        ]);
      }
    }
    return positions;
  }, []);

  const neighbors = useMemo(() => {
    const adj: number[][] = Array.from({ length: TILE_COUNT }, () => []);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const idx = r * GRID_COLS + c;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
            adj[idx].push(nr * GRID_COLS + nc);
          }
        }
      }
    }
    return adj;
  }, []);

  useFrame((_, delta) => {
    if (!meshRef.current || !glowRef.current) return;
    const dt = Math.min(delta, 0.05);

    if (running) {
      timeRef.current += dt;

      const spawnRate = burst ? 8 : 2;
      if (Math.random() < spawnRate * dt) {
        const px = pointer.current.x;
        const py = pointer.current.y;
        const col = Math.round((px + ((GRID_COLS - 1) * TILE_SPACING) / 2) / TILE_SPACING);
        const row = Math.round((py + ((GRID_ROWS - 1) * TILE_SPACING) / 2) / TILE_SPACING);
        const clampedC = Math.max(0, Math.min(GRID_COLS - 1, col));
        const clampedR = Math.max(0, Math.min(GRID_ROWS - 1, row));
        const sourceIdx = clampedR * GRID_COLS + clampedC;

        const targetCandidates = neighbors[sourceIdx];
        if (targetCandidates.length > 0) {
          const targetIdx = targetCandidates[Math.floor(Math.random() * targetCandidates.length)];
          packetsRef.current.push({
            sourceIdx,
            targetIdx,
            progress: 0,
            speed: 1.2 + Math.random() * 0.8,
          });
        }
      }

      const newPackets: EventPacket[] = [];
      for (const pkt of packetsRef.current) {
        pkt.progress += pkt.speed * dt;
        if (pkt.progress >= 1) {
          activations.current[pkt.targetIdx] = Math.min(1, activations.current[pkt.targetIdx] + 0.7);
          if (burst && Math.random() < 0.4) {
            const nextTargets = neighbors[pkt.targetIdx];
            if (nextTargets.length > 0) {
              const next = nextTargets[Math.floor(Math.random() * nextTargets.length)];
              newPackets.push({
                sourceIdx: pkt.targetIdx,
                targetIdx: next,
                progress: 0,
                speed: pkt.speed * 0.9,
              });
            }
          }
        } else {
          newPackets.push(pkt);
        }
      }
      packetsRef.current = newPackets;

      for (let i = 0; i < TILE_COUNT; i++) {
        activations.current[i] = Math.max(0, activations.current[i] - dt * 0.8);
      }
    }

    for (let i = 0; i < TILE_COUNT; i++) {
      const [bx, by, bz] = tilePositions[i];
      const act = activations.current[i];
      const hover = 0.08 * Math.sin(timeRef.current * 1.5 + i * 0.3);

      tempObj.position.set(bx, by, bz + act * 0.35 + hover);
      tempObj.scale.setScalar(TILE_SIZE + act * 0.12);
      tempObj.rotation.set(0, 0, act * 0.15);
      tempObj.updateMatrix();
      meshRef.current.setMatrixAt(i, tempObj.matrix);

      const baseR = 0.055;
      const baseG = 0.082;
      const baseB = 0.145;
      const activeR = 0.11;
      const activeG = 0.83;
      const activeB = 0.75;
      tempColor.setRGB(
        baseR + (activeR - baseR) * act,
        baseG + (activeG - baseG) * act,
        baseB + (activeB - baseB) * act,
      );
      meshRef.current.setColorAt(i, tempColor);

      tempObj.position.set(bx, by, bz + act * 0.35 + hover);
      tempObj.scale.setScalar(TILE_SIZE * 1.3 + act * 0.4);
      tempObj.updateMatrix();
      glowRef.current.setMatrixAt(i, tempObj.matrix);

      const glowAlpha = act * 0.35;
      tempColor.setRGB(0.11 * glowAlpha, 0.83 * glowAlpha, 0.75 * glowAlpha);
      glowRef.current.setColorAt(i, tempColor);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    glowRef.current.instanceMatrix.needsUpdate = true;
    if (glowRef.current.instanceColor) glowRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <Instances limit={TILE_COUNT} ref={glowRef}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial transparent opacity={0.15} toneMapped={false} />
      </Instances>
      <Instances limit={TILE_COUNT} ref={meshRef}>
        <boxGeometry args={[1, 1, 0.18]} />
        <meshStandardMaterial roughness={0.35} metalness={0.7} />
      </Instances>

      <EventLines
        packetsRef={packetsRef}
        tilePositions={tilePositions}
        running={running}
      />
    </group>
  );
}

function EventLines({
  packetsRef,
  tilePositions,
  running,
}: {
  packetsRef: React.MutableRefObject<EventPacket[]>;
  tilePositions: [number, number, number][];
  running: boolean;
}) {
  const lineRef = useRef<THREE.LineSegments>(null!);
  const maxLines = 64;
  const positions = useMemo(() => new Float32Array(maxLines * 6), []);
  const colors = useMemo(() => new Float32Array(maxLines * 6), []);

  useFrame(() => {
    if (!lineRef.current || !running) return;
    const geom = lineRef.current.geometry;
    let lineIdx = 0;

    for (const pkt of packetsRef.current) {
      if (lineIdx >= maxLines) break;
      const s = tilePositions[pkt.sourceIdx];
      const t = tilePositions[pkt.targetIdx];
      const px = s[0] + (t[0] - s[0]) * pkt.progress;
      const py = s[1] + (t[1] - s[1]) * pkt.progress;
      const pz = s[2] + (t[2] - s[2]) * pkt.progress + 0.15;

      const base = lineIdx * 6;
      positions[base] = s[0];
      positions[base + 1] = s[1];
      positions[base + 2] = s[2] + 0.1;
      positions[base + 3] = px;
      positions[base + 4] = py;
      positions[base + 5] = pz;

      const alpha = 1 - pkt.progress;
      colors[base] = 0.96 * alpha;
      colors[base + 1] = 0.62 * alpha;
      colors[base + 2] = 0.04 * alpha;
      colors[base + 3] = 0.11;
      colors[base + 4] = 0.83;
      colors[base + 5] = 0.75;

      lineIdx++;
    }

    for (let i = lineIdx * 6; i < maxLines * 6; i++) {
      positions[i] = 0;
      colors[i] = 0;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setDrawRange(0, lineIdx * 2);
  });

  return (
    <lineSegments ref={lineRef}>
      <bufferGeometry />
      <lineBasicMaterial vertexColors transparent opacity={0.8} toneMapped={false} />
    </lineSegments>
  );
}

function CameraRig({ pointer }: { pointer: React.MutableRefObject<{ x: number; y: number }> }) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const px = pointer.current.x * 0.3;
    const py = pointer.current.y * 0.2;
    target.set(px, py, 0);
    camera.position.x += (target.x - camera.position.x) * delta * 1.5;
    camera.position.y += (target.y + 1.5 - camera.position.y) * delta * 1.5;
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function Scene({
  running,
  burst,
  pointer,
}: {
  running: boolean;
  burst: boolean;
  pointer: React.MutableRefObject<{ x: number; y: number }>;
}) {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[5, 8, 6]} intensity={0.8} color="#e0f0ff" />
      <pointLight position={[-4, -3, 4]} intensity={0.4} color="#2dd4bf" />

      <Float speed={0.6} rotationIntensity={0.08} floatIntensity={0.15}>
        <TileArray running={running} burst={burst} pointer={pointer} />
      </Float>

      <CameraRig pointer={pointer} />

      <EffectComposer>
        <Bloom
          luminanceThreshold={0.3}
          luminanceSmoothing={0.9}
          intensity={0.8}
          mipmapBlur
        />
        <DepthOfField
          focusDistance={0.01}
          focalLength={0.08}
          bokehScale={3}
        />
      </EffectComposer>
    </>
  );
}

export default function HeroOpenWeight() {
  const [running, setRunning] = useState(true);
  const [burst, setBurst] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [visible, setVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    if (mq.matches) setRunning(false);
    const handler = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) setRunning(false);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.1 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const worldX = nx * ((GRID_COLS - 1) * TILE_SPACING) / 2;
    const worldY = ny * ((GRID_ROWS - 1) * TILE_SPACING) / 2;
    pointer.current = { x: worldX, y: worldY };
  }, []);

  return (
    <div
      ref={containerRef}
      className="hero-open-weight"
      onPointerMove={handlePointerMove}
      style={{
        position: 'relative',
        width: '100%',
        height: '100vh',
        minHeight: '500px',
        maxHeight: '900px',
        overflow: 'hidden',
        background: 'linear-gradient(145deg, #070b14 0%, #0a1628 50%, #071020 100%)',
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.5, 10], fov: 45 }}
        gl={{ antialias: true, alpha: false }}
        style={{ position: 'absolute', inset: 0 }}
        frameloop={visible && running ? 'always' : 'never'}
      >
        <color attach="background" args={['#070b14']} />
        <fog attach="fog" args={['#070b14', 8, 18]} />
        <Scene running={running && visible} burst={burst} pointer={pointer} />
      </Canvas>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          pointerEvents: 'none',
          zIndex: 2,
          padding: '2rem',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 'clamp(0.7rem, 1vw, 0.85rem)',
            fontFamily: 'var(--font-mono)',
            color: '#2dd4bf',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            marginBottom: '0.75rem',
            opacity: 0.9,
          }}
        >
          Open-weight model candidate · Qwen
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2rem, 5vw, 3.8rem)',
            fontWeight: 700,
            color: '#eef3f9',
            lineHeight: 1.1,
            maxWidth: '14ch',
            margin: '0 0 1rem',
            textShadow: '0 2px 24px rgba(0,0,0,0.5)',
          }}
        >
          Living silicon, event-driven.
        </h1>
        <p
          style={{
            fontSize: 'clamp(0.95rem, 1.5vw, 1.15rem)',
            color: '#a6b6cf',
            maxWidth: '42ch',
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Sparse events ripple across a neuromorphic tile array — compute wakes only when inputs change.
        </p>
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: '1.25rem',
          right: '1.25rem',
          display: 'flex',
          gap: '0.5rem',
          zIndex: 3,
        }}
      >
        <button
          type="button"
          aria-pressed={burst}
          onClick={() => setBurst((b) => !b)}
          style={{
            padding: '0.4rem 0.85rem',
            fontSize: '0.8rem',
            fontFamily: 'var(--font-mono)',
            color: burst ? '#070b14' : '#2dd4bf',
            background: burst ? '#2dd4bf' : 'rgba(14, 21, 37, 0.75)',
            border: '1px solid rgba(45, 212, 191, 0.35)',
            borderRadius: '6px',
            cursor: 'pointer',
            backdropFilter: 'blur(8px)',
            transition: 'all 150ms ease',
          }}
        >
          {burst ? 'Quiet mode' : 'Burst'}
        </button>
        <button
          type="button"
          aria-pressed={running}
          onClick={() => setRunning((r) => !r)}
          style={{
            padding: '0.4rem 0.85rem',
            fontSize: '0.8rem',
            fontFamily: 'var(--font-mono)',
            color: running ? '#2dd4bf' : '#a6b6cf',
            background: 'rgba(14, 21, 37, 0.75)',
            border: '1px solid rgba(45, 212, 191, 0.25)',
            borderRadius: '6px',
            cursor: 'pointer',
            backdropFilter: 'blur(8px)',
            transition: 'all 150ms ease',
          }}
        >
          {running ? 'Pause' : 'Play'}
        </button>
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: '1.25rem',
          left: '1.25rem',
          zIndex: 3,
          fontSize: '0.72rem',
          color: '#64748b',
          fontFamily: 'var(--font-mono)',
          maxWidth: '36ch',
          lineHeight: 1.5,
        }}
      >
        Illustration: simulated event-driven activity. Not measured data.
      </div>

      {reducedMotion && (
        <noscript>
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(145deg, #070b14, #0a1628)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#a6b6cf',
            fontFamily: 'var(--font-sans)',
            fontSize: '1rem',
            padding: '2rem',
            textAlign: 'center',
            zIndex: 10,
          }}>
            Neuromorphic tile array — static view (animation paused for reduced motion preference).
          </div>
        </noscript>
      )}
    </div>
  );
}
