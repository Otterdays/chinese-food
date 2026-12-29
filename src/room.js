import * as THREE from 'three/webgpu';
import { uv, time, vec3, mx_noise_float, smoothstep, float, uniform } from 'three/tsl';
import * as ware from './tableware.js';
import { wood, paperLantern } from './textures.js';
import { mesh, physical, rng } from './util.js';

export function table() {
  const group = new THREE.Group();
  const rosewood = physical({ map: wood('#3a150c', '#120503', 3, [1, 1]), roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const top = mesh(new THREE.CircleGeometry(11, 160), rosewood, { cast: false });
  top.rotation.x = -Math.PI / 2;
  top.position.y = -0.42;
  group.add(top);
  group.add(ware.turned([[11, -0.42], [11.22, -0.5], [11.25, -0.75], [11.05, -0.95], [10.2, -1.05]], rosewood, 160));

  for (const side of [-1, 1]) {
    const a = side * 0.66;
    const sticks = ware.chopsticks();
    sticks.scale.setScalar(0.8);
    sticks.position.set(Math.sin(a) * 9.2, -0.42, Math.cos(a) * 9.2);
    sticks.rotation.y = a + side * 0.12;
    group.add(sticks);

    const b = side * 0.31;
    const cookie = ware.fortuneCookie();
    cookie.position.set(Math.sin(b) * 8.7, -0.41, Math.cos(b) * 8.7);
    cookie.rotation.y = side * 0.9 + 0.3;
    group.add(cookie);
  }
  return group;
}

/** The turning tray, with the pot and condiments riding in the middle. */
export function lazySusan() {
  const group = new THREE.Group();
  const lacquer = physical({ map: wood('#5c150c', '#1b0402', 11, [1, 1]), roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.12 });
  const gold = physical({ color: 0xc99a45, roughness: 0.25, metalness: 1 });

  const top = mesh(new THREE.CircleGeometry(7.15, 160), lacquer, { cast: false });
  top.rotation.x = -Math.PI / 2;
  group.add(top);
  group.add(ware.turned([[7.15, 0], [7.25, -0.04], [7.27, -0.18], [7.1, -0.26], [6, -0.28]], gold, 160));
  group.add(ware.turned([[2.6, -0.42], [2.4, -0.27]], gold, 64));
  for (const r of [6.95, 2.02, 1.9]) {
    const inlay = mesh(new THREE.RingGeometry(r - 0.035, r, 160), gold, { cast: false });
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.004;
    group.add(inlay);
  }

  const pot = ware.teapot();
  pot.scale.setScalar(0.85);
  pot.position.set(-0.3, 0, -0.25);
  pot.rotation.y = 0.5;
  group.add(pot);
  for (const [x, z] of [[0.75, 0.85], [-0.55, 1.2]]) {
    const cup = ware.teacup();
    cup.position.set(x, 0, z);
    group.add(cup);
  }
  const soy = ware.soyBottle();
  soy.position.set(1.15, 0, -0.55);
  soy.scale.setScalar(0.85);
  group.add(soy);
  return group;
}

/** The rest of the restaurant: lanterns far enough back to melt into bokeh. */
export function restaurant() {
  const group = new THREE.Group();
  const random = rng(77);
  const map = paperLantern();
  const paper = new THREE.MeshBasicNodeMaterial({ map });
  paper.color.setScalar(1.5);
  const cap = new THREE.MeshBasicNodeMaterial({ color: 0x2a1405 });
  const body = new THREE.LatheGeometry(
    Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI;
      return new THREE.Vector2(0.45 + Math.sin(a) * 0.65, -Math.cos(a) * 0.85);
    }),
    40,
  );
  const ring = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 32);
  for (let i = 0; i < 26; i++) {
    const lantern = new THREE.Group();
    lantern.add(new THREE.Mesh(body, paper));
    for (const y of [-0.92, 0.92]) {
      const end = new THREE.Mesh(ring, cap);
      end.position.y = y;
      lantern.add(end);
    }
    const side = i % 2 ? 1 : -1;
    lantern.position.set(side * (2 + random() * 40), -12 + random() * 15, -24 - random() * 34);
    lantern.scale.setScalar(0.55 + random() * 0.65);
    group.add(lantern);
  }

  const spark = new THREE.SphereGeometry(0.11, 10, 8);
  const flame = new THREE.MeshBasicNodeMaterial();
  flame.color.set(0xffb45a).multiplyScalar(3);
  const sparks = new THREE.InstancedMesh(spark, flame, 130);
  const m = new THREE.Matrix4();
  for (let i = 0; i < sparks.count; i++) {
    m.makeTranslation((random() - 0.5) * 100, -16 + random() * 16, -20 - random() * 40);
    sparks.setMatrixAt(i, m);
  }
  group.add(sparks);
  group.traverse((o) => { o.userData.noFog = true; });
  return group;
}

let blot;
/** Soft darkening where a dish meets the tray. */
export function contactShadow(radius) {
  blot ??= new THREE.MeshBasicNodeMaterial({ color: 0x000000, transparent: true, depthWrite: false });
  blot.opacityNode = smoothstep(0.5, 0.3, uv().sub(0.5).length()).mul(0.55);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), blot);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.002;
  return plane;
}

/** A wisp of steam: scrolling noise on an upright sheet. */
export function steam(width, height, seed) {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const p = uv();
  const strength = uniform(0.17);
  const sway = mx_noise_float(vec3(p.y.mul(2.5), time.mul(0.25), float(seed))).mul(0.22).mul(p.y);
  const x = p.x.add(sway);
  const coarse = mx_noise_float(vec3(x.mul(4), p.y.mul(2.6).sub(time.mul(0.55)), time.mul(0.12).add(seed)));
  const fine = mx_noise_float(vec3(x.mul(9), p.y.mul(6).sub(time.mul(0.9)), float(seed)));
  const shape = smoothstep(0, 0.34, x).mul(smoothstep(1, 0.66, x))
    .mul(smoothstep(0, 0.22, p.y)).mul(smoothstep(1, 0.3, p.y));
  material.colorNode = vec3(1, 0.95, 0.88);
  material.opacityNode = smoothstep(-0.05, 0.75, coarse.add(fine.mul(0.45))).mul(shape).mul(strength);
  const geometry = new THREE.PlaneGeometry(width, height);
  geometry.translate(0, height / 2, 0);
  const plume = new THREE.Mesh(geometry, material);
  plume.userData.strength = strength;
  return plume;
}
