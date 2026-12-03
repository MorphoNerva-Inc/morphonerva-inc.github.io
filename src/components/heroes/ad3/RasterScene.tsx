import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CH, TICKS, RASTER } from './rasterData';

/*
 * Art Direction #3: restrained scientific-editorial. Two aligned raster panels over the same
 * synthetic stimulus. Top: a clocked system touches every channel every tick (a full grid).
 * Bottom: an event-driven system marks only the cells that changed. Orthographic, flat, no bloom.
 */

export interface RasterProps {
  progress: { current: number };
  cursor: { current: number }; // hover tick override, -1 if none
  lite: boolean;
}

const INK = new THREE.Color('#1b2a3a');
const FAINT = new THREE.Color('#b9b3a4');
const SIGNAL = new THREE.Color('#c2410c');

function Panels({ progress, cursor }: RasterProps) {
  const { size } = useThree();
  const clocked = useRef<THREE.InstancedMesh>(null);
  const events = useRef<THREE.InstancedMesh>(null);
  const line = useRef<THREE.Mesh>(null);
  const shown = useRef(-1);
  const tmp = useMemo(() => new THREE.Object3D(), []);

  // Panel layout in world units == CSS pixels (orthographic, 1 unit = 1px).
  const w = size.width, h = size.height;
  const padL = 0, padR = 0;
  const gap = Math.max(18, h * 0.06);
  const ph = (h - gap) / 2;
  const cw = (w - padL - padR) / TICKS;
  const ch = ph / CH;
  const evCount = RASTER.total;

  const evIdx = useMemo(() => {
    const a: Array<[number, number]> = [];
    for (let c = 0; c < CH; c++) for (let t = 0; t < TICKS; t++) if (RASTER.ev[c * TICKS + t]) a.push([c, t]);
    return a;
  }, []);

  const setUpTo = (col: number) => {
    const cm = clocked.current, em = events.current;
    if (!cm || !em) return;
    const topY = h / 2 - ph / 2; // clocked panel centre
    const botY = -h / 2 + ph / 2; // event panel centre
    let i = 0;
    for (let c = 0; c < CH; c++) {
      for (let t = 0; t < TICKS; t++, i++) {
        const on = t <= col;
        tmp.position.set(-w / 2 + padL + (t + 0.5) * cw, topY + ph / 2 - (c + 0.5) * ch, 0);
        tmp.scale.set(on ? Math.max(1, cw * 0.55) : 0, on ? Math.max(1, ch * 0.55) : 0, 1);
        tmp.updateMatrix();
        cm.setMatrixAt(i, tmp.matrix);
      }
    }
    cm.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < evIdx.length; k++) {
      const [c, t] = evIdx[k];
      const on = t <= col;
      tmp.position.set(-w / 2 + padL + (t + 0.5) * cw, botY + ph / 2 - (c + 0.5) * ch, 0);
      tmp.scale.set(on ? Math.max(1.6, cw * 0.8) : 0, on ? Math.max(1.6, ch * 0.8) : 0, 1);
      tmp.updateMatrix();
      em.setMatrixAt(k, tmp.matrix);
    }
    em.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const cm = clocked.current;
    if (cm) for (let i = 0; i < CH * TICKS; i++) cm.setColorAt(i, FAINT);
    if (cm?.instanceColor) cm.instanceColor.needsUpdate = true;
    const em = events.current;
    if (em) for (let k = 0; k < evCount; k++) em.setColorAt(k, SIGNAL);
    if (em?.instanceColor) em.instanceColor.needsUpdate = true;
    shown.current = -1;
  }, [w, h, evCount]);

  useFrame(() => {
    const col = cursor.current >= 0 ? cursor.current : Math.min(TICKS - 1, Math.floor(progress.current * (TICKS + 8)));
    if (col !== shown.current) {
      shown.current = col;
      setUpTo(col);
    }
    if (line.current) {
      line.current.position.x = -w / 2 + padL + (col + 1) * cw;
      line.current.scale.set(1, h, 1);
    }
  });

  return (
    <>
      <instancedMesh ref={clocked} args={[undefined, undefined, CH * TICKS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={events} args={[undefined, undefined, evCount]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>
      <mesh ref={line} position={[0, 0, 0.1]}>
        <planeGeometry args={[1.25, 1]} />
        <meshBasicMaterial color={INK} />
      </mesh>
    </>
  );
}

export default function RasterScene(props: RasterProps & { frameloop: 'always' | 'demand' | 'never' }) {
  const { frameloop, ...rest } = props;
  return (
    <Canvas
      orthographic
      frameloop={frameloop}
      dpr={rest.lite ? [1, 1.5] : [1, 2]}
      camera={{ zoom: 1, position: [0, 0, 10], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => gl.setClearColor('#f4f1ea')}
      aria-hidden="true"
    >
      <Panels {...rest} />
    </Canvas>
  );
}
