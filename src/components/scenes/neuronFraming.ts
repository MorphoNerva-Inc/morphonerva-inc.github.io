import * as THREE from 'three';
import { DENDRITES } from './neuronSim';

/** Fan of dendrite directions (unit vectors, upper-left hemisphere). */
export const DENDRITE_DIRS = Array.from({ length: DENDRITES }, (_, i) => {
  const a = Math.PI * (0.62 + (i / (DENDRITES - 1)) * 0.76);
  return new THREE.Vector3(Math.cos(a), 0.55 + 0.12 * Math.sin(i * 2.1), Math.sin(a) * 0.55).normalize();
});

export const AXON_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.5, -0.12, 0),
  new THREE.Vector3(1.3, -0.34, 0.12),
  new THREE.Vector3(2.2, -0.5, -0.1),
  new THREE.Vector3(3.1, -0.42, 0.08),
]);

export const NEURON_FOV = 42;

const GROUP_OFFSET = new THREE.Vector3(-0.9, 0.1, 0);
const VIEW_DIR = new THREE.Vector3(0.7, 1.5, 5.4).normalize();

let cachedEnvelope: { points: Float32Array; center: THREE.Vector3 } | null = null;

/**
 * World-space vertex envelope covering the soma at max charge scale, ring, dendrite
 * tubes, moving dendrite pulses, axon, terminals and a max-size travelling spike.
 */
function getEnvelope() {
  if (cachedEnvelope) return cachedEnvelope;
  const group = new THREE.Group();
  group.position.copy(GROUP_OFFSET);
  const geos: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, pos?: number[], rot?: number[], scale = 1) => {
    const mesh = new THREE.Mesh(geo);
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.scale.setScalar(scale);
    group.add(mesh);
    geos.push(geo);
  };

  add(new THREE.SphereGeometry(0.55, 24, 16), undefined, undefined, 1.0805);
  add(new THREE.TorusGeometry(0.78, 0.022, 10, 64), undefined, [Math.PI / 2.4, 0, 0]);
  for (const dir of DENDRITE_DIRS) {
    const inner = dir.clone().multiplyScalar(0.5);
    const outer = dir.clone().multiplyScalar(1.85);
    const mid = inner.clone().lerp(outer, 0.5).add(new THREE.Vector3(0, 0.12, 0));
    const curve = new THREE.CatmullRomCurve3([inner, mid, outer]);
    add(new THREE.TubeGeometry(curve, 20, 0.05, 8, false));
    for (let t = 0; t <= 1.001; t += 0.05) {
      add(new THREE.SphereGeometry(0.09, 10, 8), curve.getPoint(t).toArray());
    }
  }
  add(new THREE.TubeGeometry(AXON_CURVE, 48, 0.085, 10, false));
  for (const t of [0.92, 1]) {
    const p = AXON_CURVE.getPoint(t).add(new THREE.Vector3(0, t === 1 ? -0.16 : 0.1, t === 1 ? 0.1 : -0.12));
    add(new THREE.SphereGeometry(0.09, 12, 12), p.toArray());
  }
  for (let t = 0; t <= 1.001; t += 0.05) {
    add(new THREE.SphereGeometry(0.15, 10, 8), AXON_CURVE.getPoint(t).toArray(), undefined, 1.5);
  }
  group.updateMatrixWorld(true);

  let count = 0;
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) count += o.geometry.attributes.position.count;
  });
  const points = new Float32Array(count * 3);
  let k = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const v = new THREE.Vector3();
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      points[k++] = v.x;
      points[k++] = v.y;
      points[k++] = v.z;
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
  });
  for (const g of geos) g.dispose();
  cachedEnvelope = {
    points,
    center: new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2),
  };
  return cachedEnvelope;
}

export interface NeuronFraming {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/**
 * Camera position + lookAt target that keep the whole neuron inside the stage's
 * overlay-free rectangle (below the V/V_th meter, above the control row(s), with
 * horizontal padding) while preserving the original view angle and 42 deg FOV.
 */
export function neuronFraming(width: number, height: number): NeuronFraming {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const aspect = w / h;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(NEURON_FOV) * 0.5);
  const padX = Math.max(14, Math.round(w * 0.05));
  const topInset = 44;
  const bottomInset = w < 430 ? 86 : 64;
  const rx0 = padX, rx1 = w - padX, ry0 = topInset, ry1 = h - bottomInset;
  const rcx = (rx0 + rx1) * 0.5, rcy = (ry0 + ry1) * 0.5;

  const { points, center } = getEnvelope();
  const cam = new THREE.PerspectiveCamera(NEURON_FOV, aspect, 0.1, 1000);
  const look = center.clone();
  const pos = new THREE.Vector3();
  let d = 8;
  const n = points.length;

  for (let iter = 0; iter < 10; iter++) {
    pos.copy(look).addScaledVector(VIEW_DIR, d);
    cam.position.copy(pos);
    cam.lookAt(look);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    const me = cam.matrixWorld.elements;
    const rX = me[0], rY = me[1], rZ = me[2];
    const uX = me[4], uY = me[5], uZ = me[6];
    const bX = me[8], bY = me[9], bZ = me[10];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i += 3) {
      const px = points[i] - pos.x;
      const py = points[i + 1] - pos.y;
      const pz = points[i + 2] - pos.z;
      const cx = px * rX + py * rY + pz * rZ;
      const cy = px * uX + py * uY + pz * uZ;
      const D = Math.max(0.05, -(px * bX + py * bY + pz * bZ));
      const sx = (cx / (D * tanHalf * aspect) * 0.5 + 0.5) * w;
      const sy = (0.5 - cy / (D * tanHalf) * 0.5) * h;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    const dxPx = rcx - (minX + maxX) * 0.5;
    const dyPx = rcy - (minY + maxY) * 0.5;
    const worldPerPx = (2 * d * tanHalf) / h;
    const alpha = -dxPx * worldPerPx;
    const beta = dyPx * worldPerPx;
    look.x += rX * alpha + uX * beta;
    look.y += rY * alpha + uY * beta;
    look.z += rZ * alpha + uZ * beta;
    const s = Math.max((maxX - minX) / (rx1 - rx0), (maxY - minY) / (ry1 - ry0));
    d = d * s * 1.004;
  }
  pos.copy(look).addScaledVector(VIEW_DIR, d);
  return {
    position: [+pos.x.toFixed(4), +pos.y.toFixed(4), +pos.z.toFixed(4)],
    target: [+look.x.toFixed(4), +look.y.toFixed(4), +look.z.toFixed(4)],
    fov: NEURON_FOV,
  };
}
