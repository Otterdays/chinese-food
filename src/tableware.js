import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { porcelain, wood } from './textures.js';
import { mesh, surface, taperedTube, physical, range, deform, noise, TAU } from './util.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function turned(points, material, segments = 128) {
  return mesh(new THREE.LatheGeometry(points.map(([x, y]) => V2(x, y)), segments), material);
}

const glaze = (map, extra) => physical({ map, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

export const whiteGlaze = physical({ color: 0xf0ede4, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });

export function plate() {
  const map = porcelain({
    keys: [[0.575, 0.68]],
    lines: [[0.52, 14], [0.71, 6], [0.82, 9], [0.85, 3], [0.3, 6]],
  });
  return turned([
    [0, 0.02], [1.5, 0.02], [1.6, 0], [1.75, 0.03], [2.2, 0.25], [2.4, 0.37],
    [2.35, 0.41], [2.12, 0.34], [1.75, 0.16], [1.4, 0.13], [0.6, 0.12], [0, 0.12],
  ], glaze(map));
}

export function shallowBowl() {
  const map = porcelain({
    waves: [[0.37, 0.49]],
    keys: [[0.645, 0.695]],
    lines: [[0.33, 8], [0.52, 8], [0.73, 5]],
  });
  return turned([
    [0, 0.08], [0.9, 0.08], [1, 0], [1.15, 0.02], [1.25, 0.14], [1.9, 0.45], [2.36, 1],
    [2.28, 1.04], [2.14, 0.92], [1.75, 0.5], [1.1, 0.27], [0, 0.22],
  ], glaze(map));
}

export function soupBowl() {
  const map = porcelain({
    waves: [[0.375, 0.53]],
    keys: [[0.69, 0.725]],
    lines: [[0.33, 8], [0.565, 7], [0.665, 4], [0.75, 4]],
  });
  return turned([
    [0, 0.1], [0.75, 0.1], [0.85, 0], [1, 0.02], [1.1, 0.18], [1.78, 0.62], [2.05, 1.46],
    [1.97, 1.5], [1.86, 1.4], [1.62, 0.76], [1, 0.36], [0, 0.3],
  ], glaze(map));
}

export function sauceDish(sauce = 0x1c0803) {
  const group = new THREE.Group();
  const map = porcelain({ lines: [[0.4, 26], [0.55, 8]] });
  group.add(turned([[0, 0.02], [0.42, 0], [0.62, 0.32], [0.57, 0.35], [0.42, 0.1], [0, 0.09]], glaze(map), 64));
  const liquid = mesh(new THREE.CircleGeometry(0.52, 48), physical({ color: sauce, roughness: 0.04, clearcoat: 1 }), { cast: false });
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.24;
  group.add(liquid);
  return group;
}

export function steamer() {
  const group = new THREE.Group();
  const bamboo = physical({ map: wood('#c99a58', '#7a4a1c', 5, [3, 1]), roughness: 0.55, clearcoat: 0.25 });
  const binding = physical({ map: wood('#a8743a', '#5a3310', 9, [6, 1]), roughness: 0.5 });
  group.add(turned([
    [2.04, 0.03], [2.08, 0], [2.22, 0], [2.25, 0.03], [2.25, 0.82], [2.22, 0.86],
    [2.08, 0.86], [2.04, 0.82], [2.04, 0.03],
  ], bamboo));
  for (const y of [0.14, 0.68]) {
    group.add(turned([[2.24, y - 0.09], [2.3, y - 0.06], [2.3, y + 0.06], [2.24, y + 0.09]], binding));
  }
  for (let x = -1.8; x <= 1.81; x += 0.36) {
    const length = 2 * Math.sqrt(2.08 ** 2 - x * x);
    const slat = mesh(new RoundedBoxGeometry(0.28, 0.1, length, 2, 0.04), bamboo);
    slat.position.set(x, 0.18, 0);
    group.add(slat);
  }
  const stitch = physical({ color: 0x4a2a10, roughness: 0.7 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    for (const y of [0.14, 0.68]) {
      const pin = mesh(new THREE.CapsuleGeometry(0.022, 0.09, 4, 8), stitch);
      pin.position.set(Math.sin(a) * 2.305, y, Math.cos(a) * 2.305);
      group.add(pin);
    }
  }
  return group;
}

/** Napa cabbage leaf used to line the steamer. */
export function cabbageLeaf() {
  const g = surface((u, v, p) => {
    const a = v * TAU;
    const ruffle = 1 + 0.05 * Math.sin(a * 17) * u + 0.09 * noise(Math.cos(a) * 3, Math.sin(a) * 3, 0);
    const r = u * 1.88 * ruffle;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    p.set(x, 0.015 * noise(x * 3, z * 3, 1) + u ** 3 * 0.09 * (1 + Math.sin(a * 17)), z);
  }, 24, 160);
  const colors = [];
  const c = new THREE.Color();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const vein = Math.max(
      Math.exp(-((x * 9) ** 2)),
      Math.exp(-((Math.sin((z - Math.abs(x) * 0.8) * 5) * 3.2) ** 2)) * 0.7,
    );
    c.set(0x9fb267).lerp(new THREE.Color(0xe3e6c0), vein);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return mesh(g, physical({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }));
}

/** Chinese soup spoon, tip at the origin, handle rising toward +x. */
export function spoon() {
  const length = 2;
  const shell = (offset) => surface((u, v, p) => {
    const t = v * 2 - 1;
    const bowl = u < 0.42 ? Math.sin((u / 0.42) * Math.PI * 0.82 + 0.02) : 0;
    const width = Math.max(0.11 + 0.02 * u, bowl * 0.38) * Math.min(1, u * 14 + 0.25) * (u > 0.96 ? Math.sqrt((1 - u) / 0.04) + 0.15 : 1);
    const depth = u < 0.42 ? 0.06 + bowl * 0.2 : 0.06;
    const rise = u < 0.3 ? 0 : (u - 0.3) ** 1.35 * 1.45;
    p.set(u * length, rise + depth * (t * t - 1) + 0.2 + offset, t * width);
  }, 64, 16);
  const group = new THREE.Group();
  group.add(mesh(shell(0), whiteGlaze), mesh(shell(0.045), whiteGlaze));
  return group;
}

export function teapot() {
  const group = new THREE.Group();
  const celadon = physical({ color: 0x7fa48c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
  group.add(turned([
    [0, 0.03], [0.55, 0], [0.62, 0.08], [0.9, 0.3], [0.98, 0.65], [0.86, 1], [0.55, 1.2], [0.45, 1.22], [0.4, 1.18],
  ], celadon, 96));
  const lid = turned([[0.5, 1.2], [0.47, 1.27], [0.3, 1.38], [0.1, 1.42], [0.09, 1.48], [0.16, 1.57], [0.11, 1.65], [0, 1.67]], celadon, 64);
  group.add(lid);
  const spout = new THREE.CatmullRomCurve3([V3(0.75, 0.45, 0), V3(1.2, 0.65, 0), V3(1.35, 1.05, 0), V3(1.62, 1.25, 0)]);
  group.add(mesh(taperedTube(spout, 32, (t) => 0.22 - t * 0.13, 20), celadon));
  const handle = new THREE.CatmullRomCurve3([V3(-0.75, 0.98, 0), V3(-1.35, 1.05, 0), V3(-1.45, 0.6, 0), V3(-0.85, 0.35, 0)]);
  group.add(mesh(taperedTube(handle, 40, () => 0.11, 14), celadon));
  return group;
}

export function teacup() {
  const group = new THREE.Group();
  const celadon = physical({ color: 0x7fa48c, roughness: 0.18, clearcoat: 1 });
  group.add(turned([[0, 0.05], [0.25, 0.05], [0.27, 0], [0.3, 0.06], [0.45, 0.55], [0.41, 0.56], [0.28, 0.14], [0, 0.11]], celadon, 48));
  const tea = mesh(new THREE.CircleGeometry(0.385, 40), physical({ color: 0x8a4a0e, roughness: 0.03, clearcoat: 1 }), { cast: false });
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.45;
  group.add(tea);
  return group;
}

export function soyBottle() {
  const group = new THREE.Group();
  const glass = physical({ color: 0x1a0702, roughness: 0.05, clearcoat: 1, metalness: 0.1 });
  group.add(turned([[0, 0.02], [0.38, 0], [0.42, 0.1], [0.42, 0.85], [0.18, 1.2], [0.17, 1.35], [0, 1.35]], glass, 48));
  group.add(turned([[0.19, 1.3], [0.22, 1.36], [0.2, 1.55], [0.08, 1.64], [0, 1.64]], physical({ color: 0xb3160c, roughness: 0.3, clearcoat: 1 }), 32));
  const label = mesh(new THREE.CylinderGeometry(0.427, 0.427, 0.36, 48, 1, true), physical({ color: 0xd9b36a, roughness: 0.6 }));
  label.position.y = 0.48;
  group.add(label);
  return group;
}

/** A pair of lacquered chopsticks on a porcelain rest, lying along z. */
export function chopsticks() {
  const group = new THREE.Group();
  const lacquer = physical({ color: 0x3a0805, roughness: 0.2, clearcoat: 1 });
  const gold = physical({ color: 0xd2a44a, roughness: 0.28, metalness: 1 });
  for (const side of [-1, 1]) {
    // square at the grip, round at the tip
    const stick = (length, shift, top, bottom, material) => {
      const g = new THREE.CylinderGeometry(bottom, top, length, 24, 12);
      deform(g, (v) => {
        const along = THREE.MathUtils.clamp((v.y + shift) / 4.6 + 0.5, 0, 1);
        const a = Math.atan2(v.z, v.x);
        const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        const k = 1 + (Math.min(square, 1.3) - 1) * along;
        v.x *= k;
        v.z *= k;
      });
      const m = mesh(g, material);
      m.rotation.x = Math.PI / 2;
      m.position.set(side * 0.13, 0.24, shift);
      m.rotation.z = side * 0.012;
      group.add(m);
    };
    stick(4.6, 0, 0.038, 0.072, lacquer);
    stick(0.1, 1.55, 0.069, 0.07, gold);
    stick(0.34, 2.08, 0.074, 0.076, gold);
  }
  const rest = mesh(deform(new RoundedBoxGeometry(0.8, 0.2, 0.28, 6, 0.09), (v) => {
    v.y -= Math.max(0, 0.05 * Math.cos((v.x / 0.4) * Math.PI)) * (v.y > 0 ? 1 : 0);
  }), glaze(porcelain({ lines: [[0.5, 90]] })));
  rest.position.set(0, 0.1, -1.6);
  group.add(rest);
  return group;
}

export function fortuneCookie() {
  const R = 0.55;
  const g = surface((u, v, p) => {
    const a = v * TAU;
    const x = Math.cos(a) * u * R;
    const y = Math.sin(a) * u * R;
    // fold the disc into a pocket, then bend the pocket over its middle
    const fold = (y / R) * Math.PI * 0.86;
    const fat = 0.26 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2)) + 0.015;
    const z = Math.sin(fold) * fat;
    const h = (1 - Math.cos(fold)) * fat * 0.75;
    const bend = (x / R) * 1.15;
    p.set(Math.sin(bend) * 0.42, h * Math.cos(bend) + (Math.cos(bend) - 1) * 0.42 + 0.27, z + Math.sin(bend) * 0.02);
  }, 24, 96);
  const colors = [];
  const c = new THREE.Color();
  for (let i = 0; i <= 24; i++) {
    for (let j = 0; j <= 96; j++) {
      c.set(0xe0a44c).lerp(new THREE.Color(0x9a561c), THREE.MathUtils.smoothstep(i / 24, 0.7, 1));
      c.offsetHSL(0, 0, range(-0.025, 0.025));
      colors.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return mesh(g, physical({ vertexColors: true, roughness: 0.42, clearcoat: 0.25, side: THREE.DoubleSide }));
}
