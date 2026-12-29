import * as THREE from 'three/webgpu';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Seeded, so every visit cooks the same plate. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rand = rng(8);
export const range = (a, b) => a + (b - a) * rand();
export const pick = (list) => list[Math.floor(rand() * list.length)];
export const TAU = Math.PI * 2;

const simplex = new SimplexNoise({ random: rng(21) });
export const noise = (x, y, z) => simplex.noise3d(x, y, z);

/** Weld vertices so displaced shapes shade smoothly. */
export function weld(geometry) {
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  const g = mergeVertices(geometry, 1e-4);
  g.computeVertexNormals();
  return g;
}

/** Push every vertex by `fn(position)`, then rebuild normals. */
export function deform(geometry, fn) {
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v, i);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Per-vertex colour from position. */
export function paint(geometry, fn) {
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(c, v, i);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A sheet defined by `fn(u, v, target)` with u and v in 0..1. */
export function surface(fn, su, sv) {
  const positions = [];
  const uvs = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= su; i++) {
    for (let j = 0; j <= sv; j++) {
      fn(i / su, j / sv, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(i / su, j / sv);
    }
  }
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = i * (sv + 1) + j;
      const b = a + sv + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A tube whose thickness varies along its length: `radius(t)`. */
export function taperedTube(curve, segments, radius, radial) {
  const g = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const p = g.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, centre);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(p, k).sub(centre).multiplyScalar(radius(t)).add(centre);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function merged(geometries, material, options) {
  const g = mergeGeometries(geometries);
  geometries.forEach((x) => x.dispose());
  return mesh(g, material, options);
}

const dummy = new THREE.Object3D();

/** Many copies of one shape; `place(dummy, i)` returns the copy's colour. */
export function scatter(geometry, material, count, place) {
  const m = new THREE.InstancedMesh(geometry, material, count);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    c.set(place(dummy, i) ?? 0xffffff);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.setColorAt(i, c);
  }
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const physical = (params) => new THREE.MeshPhysicalNodeMaterial(params);
