import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as ware from './tableware.js';
import {
  mesh, merged, scatter, surface, taperedTube, weld, deform, paint, physical,
  rand, range, pick, noise, TAU,
} from './util.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const smooth = THREE.MathUtils.smoothstep;

const fbm = (v, f) => noise(v.x * f, v.y * f, v.z * f) * 0.65 + noise(v.x * f * 2.3, v.y * f * 2.3, v.z * f * 2.3) * 0.35;
/** Even spread over a disc. */
function onDisc(radius) {
  const a = rand() * TAU;
  const r = Math.sqrt(rand()) * radius;
  return [Math.cos(a) * r, Math.sin(a) * r, r];
}
const anyTurn = (o) => o.rotation.set(range(0, TAU), range(0, TAU), range(0, TAU));

/* ---------- shared ingredients ---------- */

let kit;
function ingredients() {
  if (kit) return kit;

  const scallion = (() => {
    const g = new THREE.LatheGeometry(
      [[0.05, -0.028], [0.075, -0.028], [0.082, 0], [0.075, 0.028], [0.05, 0.028], [0.044, 0], [0.05, -0.028]].map(([x, y]) => new THREE.Vector2(x, y)),
      16,
    );
    return deform(g, (v) => { v.x *= 1.18; });
  })();

  const pea = (() => {
    const g = weld(new THREE.IcosahedronGeometry(0.095, 5));
    return deform(g, (v) => { v.multiplyScalar(1 + 0.05 * fbm(v, 14)); v.y *= 0.9; });
  })();

  const dice = deform(new RoundedBoxGeometry(0.15, 0.13, 0.15, 3, 0.028), (v) => {
    v.multiplyScalar(1 + 0.14 * fbm(v, 7));
  });

  const curd = deform(weld(new THREE.IcosahedronGeometry(0.2, 9)), (v) => {
    v.multiplyScalar(1 + 0.55 * fbm(v, 7));
    v.y *= 0.55;
  });

  const sesame = deform(weld(new THREE.IcosahedronGeometry(0.038, 2)), (v) => {
    v.y *= 0.38;
    v.x *= 0.62 - v.z * 4;
  });

  kit = {
    scallion, pea, dice, curd, sesame,
    wet: physical({ roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.2 }),
    matte: physical({ roughness: 0.55, clearcoat: 0.15 }),
  };
  return kit;
}

function scallions(count, place) {
  const { scallion, matte } = ingredients();
  return scatter(scallion, matte, count, (o, i) => {
    place(o, i);
    o.rotation.set(range(-0.6, 0.6), range(0, TAU), range(-0.6, 0.6));
    o.scale.setScalar(range(0.8, 1.15));
    return pick([0x4f8a1f, 0x6aa32a, 0x376d18, 0x9fc35c, 0xdbe8b4]);
  });
}

/* ---------- fried rice ---------- */

export function friedRice() {
  const group = new THREE.Group();
  group.add(ware.plate());
  const { pea, dice, curd, wet, matte } = ingredients();

  const R = 1.72;
  const height = (x, z) => {
    const q = Math.min(1, (x * x + z * z) / (R * R));
    return 0.12 + 0.98 * (1 - q) ** 0.75 * (1 + 0.16 * noise(x * 1.4, z * 1.4, 4));
  };

  // packed core so no porcelain shows between grains
  const core = surface((u, v, p) => {
    const a = v * TAU;
    const x = Math.cos(a) * u * R * 0.96;
    const z = -Math.sin(a) * u * R * 0.96;
    p.set(x, Math.max(0.1, height(x, z) - 0.1), z);
  }, 40, 96);
  group.add(mesh(core, physical({ color: 0xb98a3e, roughness: 0.7 })));

  const grain = deform(weld(new THREE.IcosahedronGeometry(1, 1)), (v) => {
    const z = v.z;
    v.set(v.x * 0.036, v.y * 0.031 + z * z * 0.014, z * 0.092);
  });
  const shades = [0xf3dfa6, 0xeacb7c, 0xe2b862, 0xf7e9be, 0xd6a24c, 0xefd595, 0xc98f3d];
  const tint = new THREE.Color();
  group.add(scatter(grain, wet, 5400, (o) => {
    const [x, z] = onDisc(R * 1.02);
    const buried = rand() ** 2;
    o.position.set(x, height(x, z) - buried * 0.13 + 0.01, z);
    o.rotation.set(range(-0.45, 0.45) + z * 0.3, range(0, TAU), range(-0.45, 0.45) - x * 0.3);
    o.scale.setScalar(range(0.9, 1.18));
    return tint.set(pick(shades)).multiplyScalar(1 - buried * 0.4);
  }));
  // a few that got away
  group.add(scatter(grain, wet, 26, (o) => {
    const a = rand() * TAU;
    const r = range(1.74, 1.98);
    o.position.set(Math.cos(a) * r, 0.17 + (r - 1.72) * 0.45, Math.sin(a) * r);
    o.rotation.y = range(0, TAU);
    return pick(shades);
  }));

  const top = (o, lift, radius = R * 0.93) => {
    const [x, z] = onDisc(radius);
    o.position.set(x, height(x, z) + lift, z);
  };

  group.add(scatter(curd, matte, 30, (o) => {
    top(o, -0.01);
    o.rotation.set(range(-0.3, 0.3), range(0, TAU), range(-0.3, 0.3));
    o.scale.set(range(0.6, 1.1), range(0.6, 1), range(0.6, 1.1));
    return pick([0xffc928, 0xffd84f, 0xf4b41c, 0xffe27a]);
  }));
  group.add(scatter(pea, wet, 58, (o) => {
    top(o, 0.025);
    anyTurn(o);
    o.scale.setScalar(range(0.82, 1));
    return pick([0x5f9e24, 0x74ae2c, 0x4d8a1c]);
  }));
  group.add(scatter(dice, wet, 46, (o) => {
    top(o, 0.02);
    anyTurn(o);
    o.scale.setScalar(range(0.7, 0.92));
    return pick([0xf06a0c, 0xe85a05, 0xfa7d18]);
  }));
  group.add(scatter(dice, wet, 40, (o) => {
    top(o, 0.03);
    anyTurn(o);
    o.scale.set(range(1.1, 1.6), range(0.8, 1.1), range(0.9, 1.3));
    return pick([0x8c2412, 0xa8341a, 0x6e1a0c, 0xb8482a]);
  }));
  group.add(scallions(80, (o) => top(o, 0.065)));
  return group;
}

/* ---------- beef lo mein ---------- */

export function loMein() {
  const group = new THREE.Group();
  group.add(ware.shallowBowl());
  const { sesame, wet, matte } = ingredients();

  const floor = (r) => 0.24 + 0.5 * (r / 1.85) ** 3;
  const crown = (r) => 0.62 + 0.86 * Math.max(0, 1 - (r / 1.95) ** 2);

  const noodleMat = physical({ vertexColors: true, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const noodles = [];
  const tones = [0xd99a32, 0xc9842a, 0xe4ad48, 0xb46f20, 0xeab958].map((c) => new THREE.Color(c));
  const COUNT = 320;
  for (let n = 0; n < COUNT; n++) {
    const layer = (n / COUNT) ** 0.8;
    // each strand is a loose arc round its own off-centre point
    const [cx, cz] = onDisc(0.95);
    const radius = range(0.2, 0.85);
    const start = rand() * TAU;
    const sweep = range(1.6, 3.8);
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const a = start + (i / 12) * sweep;
      const wob = 1 + 0.3 * noise(n * 3.1, i * 0.45, 0);
      let x = cx + Math.cos(a) * radius * wob + 0.14 * noise(n * 7.3, i * 0.8, 2);
      let z = cz + Math.sin(a) * radius * wob + 0.14 * noise(n * 5.9, i * 0.8, 9);
      const r = Math.hypot(x, z);
      if (r > 1.78) { x *= 1.78 / r; z *= 1.78 / r; }
      const rr = Math.min(r, 1.78);
      const y = THREE.MathUtils.lerp(floor(rr), crown(rr), layer) + 0.1 * noise(n * 1.7, i * 0.6, 5);
      points.push(V3(x, Math.max(floor(rr), y), z));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, range(0.036, 0.046), 7, false);
    const tone = tones[n % tones.length].clone().multiplyScalar(0.5 + 0.5 * Math.min(1, layer * 1.4));
    paint(g, (c, v) => {
      const sauce = smooth(fbm(v, 2.1), -0.1, 0.55);
      c.copy(tone).lerp(new THREE.Color(0x6a3208), sauce * 0.75);
    });
    g.deleteAttribute('uv');
    noodles.push(g);
  }
  group.add(merged(noodles, noodleMat));

  const spots = (count, radius, fn) => {
    const golden = 2.39996;
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt((i + 0.5) / count) * radius;
      const a = i * golden;
      fn(Math.cos(a) * r + range(-0.1, 0.1), Math.sin(a) * r + range(-0.1, 0.1), i);
    }
  };

  const beefMat = physical({ vertexColors: true, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.22 });
  spots(15, 1.45, (x, z, i) => {
    const g = deform(new THREE.BoxGeometry(0.72, 0.1, 0.38, 36, 6, 18), (v) => {
      const end = Math.abs(v.x) / 0.36;
      v.z *= 1 - 0.35 * end ** 3 + 0.3 * noise(v.x * 4, i, 0);
      v.y *= 1 - 0.5 * (Math.abs(v.z) / 0.2) ** 3;
      v.y += 0.07 * Math.sin(v.x * 6 + i) + 0.035 * fbm(v, 7 + (i % 3)) + 0.006 * Math.sin(v.x * 60 + v.z * 25);
      v.x += 0.05 * noise(v.z * 6, i, 2);
    });
    paint(g, (c, v) => {
      c.set(0x6a2c14)
        .lerp(new THREE.Color(0xa85a2c), smooth(noise(v.x * 6 + i, v.z * 14, 1), -0.2, 0.7))
        .lerp(new THREE.Color(0x2c0d04), smooth(fbm(v, 5), 0.1, 0.55));
    });
    const m = mesh(g, beefMat);
    m.position.set(x, crown(Math.hypot(x, z)) + 0.05, z);
    m.rotation.set(range(-0.25, 0.25) + z * 0.2, range(0, TAU), range(-0.25, 0.25) - x * 0.2);
    group.add(m);
  });

  const julienne = deform(new RoundedBoxGeometry(0.62, 0.055, 0.075, 2, 0.02), (v) => {
    v.y += 0.09 * Math.cos(v.x * 4);
  });
  group.add(scatter(julienne, matte, 46, (o) => {
    const [x, z, r] = onDisc(1.6);
    o.position.set(x, crown(r) - 0.02 + rand() * 0.08, z);
    o.rotation.set(range(-0.5, 0.5), range(0, TAU), range(-0.3, 0.3));
    o.scale.x = range(0.7, 1.15);
    return pick([0xef6c10, 0xf98a24, 0xe25a06]);
  }));

  // onion: thin curved slivers
  const onion = surface((u, v, p) => {
    const a = (u - 0.5) * 2.1;
    const w = 0.13 * Math.sin(u * Math.PI) + 0.012;
    p.set(Math.sin(a) * 0.34, (v - 0.5) * w, Math.cos(a) * 0.34 - 0.34);
  }, 24, 4);
  group.add(scatter(onion, physical({ roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide }), 34, (o) => {
    const [x, z, r] = onDisc(1.55);
    o.position.set(x, crown(r) + rand() * 0.06, z);
    o.rotation.set(range(0.6, 2.4), range(0, TAU), range(-0.6, 0.6));
    return pick([0xf1e3bd, 0xe8d4a0, 0xf6ecd2]);
  }));

  group.add(scallions(58, (o) => {
    const [x, z, r] = onDisc(1.5);
    o.position.set(x, crown(r) + range(0.05, 0.13), z);
  }));
  group.add(scatter(sesame, matte, 130, (o) => {
    const [x, z, r] = onDisc(1.35);
    o.position.set(x, crown(r) + range(0.04, 0.16), z);
    anyTurn(o);
    return pick([0xf8ebc8, 0xefdcae]);
  }));
  return group;
}

/* ---------- General Tso's ---------- */

export function generalTso() {
  const group = new THREE.Group();
  group.add(ware.plate());
  const { sesame, matte } = ingredients();

  const glazed = physical({ vertexColors: true, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.16 });
  const shapes = [0, 1, 2, 3, 4].map((s) => {
    const g = weld(new THREE.IcosahedronGeometry(0.36, 14));
    const lumps = [];
    deform(g, (v, i) => {
      const n = v.clone();
      const big = noise(n.x * 3.2 + s * 9, n.y * 3.2, n.z * 3.2);
      const small = noise(n.x * 9 + s, n.y * 9, n.z * 9);
      const fine = noise(n.x * 22, n.y * 22, n.z * 22 + s);
      lumps[i] = small * 0.7 + fine * 0.3;
      v.multiplyScalar(1 + 0.34 * big + 0.09 * small + 0.035 * fine);
      v.y *= 0.82;
    });
    return paint(g, (c, v, i) => {
      // sauce pools in the hollows, crisp edges catch lighter
      c.set(0x9a2c05)
        .lerp(new THREE.Color(0x3c0a02), smooth(-lumps[i], -0.1, 0.55))
        .lerp(new THREE.Color(0xd8620c), smooth(lumps[i], 0.05, 0.6));
    });
  });

  const skins = [];
  const piece = (x, y, z) => {
    const m = mesh(shapes[skins.length % shapes.length], glazed);
    m.position.set(x, y, z);
    m.rotation.set(range(-0.5, 0.5), range(0, TAU), range(-0.5, 0.5));
    m.scale.setScalar(range(0.85, 1.12));
    group.add(m);
    skins.push(m);
  };
  const ring = (n, r, y, turn) => {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU;
      piece(Math.cos(a) * r + range(-0.08, 0.08), y + range(-0.04, 0.06), Math.sin(a) * r * 0.85 + 0.25);
    }
  };
  ring(9, 1.18, 0.4, 0);
  ring(4, 0.55, 0.43, 0.4);
  ring(5, 0.68, 0.82, 0.9);
  piece(0.05, 1.14, 0.22);

  // sesame stuck to the upward faces
  const spots = [];
  const v = V3(0, 0, 0);
  const n = V3(0, 0, 0);
  for (const m of skins) {
    m.updateMatrix();
    const { position, normal } = m.geometry.attributes;
    let found = 0;
    for (let tries = 0; tries < 400 && found < 16; tries++) {
      const i = Math.floor(rand() * position.count);
      n.fromBufferAttribute(normal, i).transformDirection(m.matrix);
      if (n.y < 0.55) continue;
      v.fromBufferAttribute(position, i).applyMatrix4(m.matrix);
      spots.push({ p: v.clone(), n: n.clone() });
      found++;
    }
  }
  group.add(scatter(sesame, matte, spots.length, (o, i) => {
    o.position.copy(spots[i].p).addScaledVector(spots[i].n, 0.01);
    o.quaternion.setFromUnitVectors(UP, spots[i].n);
    o.rotateY(range(0, TAU));
    return pick([0xfff0cc, 0xf2dca4]);
  }));

  // dried red chillies
  const chiliMat = physical({ color: 0x7a0c05, roughness: 0.3, clearcoat: 0.8 });
  const stemMat = physical({ color: 0x8a7a34, roughness: 0.7 });
  [[-1.5, 0.3, 0.9], [1.45, 0.3, 0.8], [0.45, 0.3, 1.5], [-0.7, 0.3, 1.42], [-0.45, 1.08, 0.7], [0.65, 1.1, -0.05], [-0.95, 0.76, -0.1], [1.72, 0.28, -0.1]].forEach(([x, y, z], k) => {
    const curve = new THREE.CatmullRomCurve3([V3(-0.34, 0, 0), V3(-0.1, 0.05, 0.05), V3(0.14, 0.03, -0.04), V3(0.36, 0.09, 0.02)]);
    const pod = taperedTube(curve, 40, (t) => 0.082 * Math.sin((0.12 + t * 0.86) * Math.PI) ** 0.6, 14);
    deform(pod, (p) => { p.y += 0.014 * noise(p.x * 24, p.z * 24, k); p.z += 0.012 * noise(p.x * 18, p.y * 30, k); });
    const chili = mesh(pod, chiliMat);
    const stemCurve = new THREE.CatmullRomCurve3([V3(-0.34, 0, 0), V3(-0.42, 0.02, 0), V3(-0.47, 0.08, 0.02)]);
    chili.add(mesh(taperedTube(stemCurve, 10, () => 0.022, 8), stemMat));
    chili.position.set(x, y, z);
    chili.rotation.set(range(-0.25, 0.25), range(0, TAU), range(-0.2, 0.2));
    group.add(chili);
  });

  // broccoli along the back of the plate
  const bud = deform(weld(new THREE.IcosahedronGeometry(1, 2)), (p) => p.multiplyScalar(1 + 0.3 * fbm(p, 3.5)));
  const crownMat = physical({ roughness: 0.62, sheen: 0.3, sheenColor: new THREE.Color(0x9acb50) });
  const stalkMat = physical({ color: 0x9dbb62, roughness: 0.45, clearcoat: 0.3 });
  const broccoli = () => {
    const floret = new THREE.Group();
    const stalks = [];
    const heads = [[0, 0.62, 0, 0.3], [0.24, 0.5, 0.05, 0.21], [-0.22, 0.52, 0.1, 0.22], [0.02, 0.5, -0.24, 0.2]];
    for (const [hx, hy, hz] of heads) {
      const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(hx * 0.3, hy * 0.45, hz * 0.3), V3(hx, hy, hz)]);
      stalks.push(taperedTube(curve, 16, (t) => 0.16 - t * 0.08, 12));
    }
    floret.add(merged(stalks, stalkMat));
    const buds = [];
    for (const [hx, hy, hz, r] of heads) {
      const count = Math.round(r * 260);
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / count) * 1.15;
        const q = Math.sqrt(1 - y * y);
        const a = i * 2.39996;
        buds.push({ p: V3(hx + Math.cos(a) * q * r, hy + y * r * 0.85, hz + Math.sin(a) * q * r), s: r * range(0.2, 0.28) });
      }
    }
    floret.add(scatter(bud, crownMat, buds.length, (o, i) => {
      o.position.copy(buds[i].p);
      anyTurn(o);
      o.scale.setScalar(buds[i].s);
      return pick([0x2c5c14, 0x3b7019, 0x487d1e, 0x214a10]);
    }));
    return floret;
  };
  [[-1.6, -0.25], [-1.12, -0.98], [-0.25, -1.3], [0.68, -1.2], [1.42, -0.68]].forEach(([x, z]) => {
    const floret = broccoli();
    floret.position.set(x, 0.24, z);
    floret.rotation.set(z * 0.3, range(0, TAU), -x * 0.3);
    group.add(floret);
  });

  group.add(scallions(34, (o) => {
    const s = spots[Math.floor(rand() * spots.length)];
    o.position.copy(s.p).addScaledVector(s.n, 0.04);
  }));
  return group;
}

/* ---------- dumplings ---------- */

function dumplingGeometry(seed) {
  const g = surface((u, v, p) => {
    const s = u;
    const a = v * TAU;
    const r = Math.max(0, Math.sin(Math.PI * (0.015 + s * 0.97))) ** 0.55;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const up = Math.max(0, n);
    const seam = up ** 7;
    const pleat = Math.sin(s * Math.PI * 15 + seed);
    const fold = smooth(r, 0.35, 0.8);

    let z = c * 0.34 * r;
    let y = n * 0.31 * r * (n < 0 ? 0.6 : 1);
    z *= 1 - 0.7 * seam;
    z += seam * pleat * 0.075 * fold;
    y += seam * 0.19 * r * (1 + 0.22 * pleat * fold);
    // gathers running down the flanks from the seam
    const gather = up ** 2.5 * (1 - seam) * fold * Math.sin(s * Math.PI * 15 + seed + c * 2.2);
    y += gather * 0.024;
    z += gather * 0.028 * c;

    z -= 0.3 * (1 - 4 * (s - 0.5) ** 2) - 0.2; // crescent
    y += 0.012 * noise(s * 6 + seed, a * 2, 0);
    p.set((s - 0.5) * 1.34, y, z);
  }, 150, 72);
  g.deleteAttribute('uv');
  return paint(g, (c, v) => {
    c.set(0xe9dcbc)
      .lerp(new THREE.Color(0xf8f1dd), smooth(v.y, -0.05, 0.3))
      // filling showing through the thin skin
      .lerp(new THREE.Color(0xc6b27c), Math.max(0, 1 - Math.hypot(v.x * 1.7, v.y * 3)) * 0.75);
  });
}

export function dumplings() {
  const group = new THREE.Group();
  group.add(ware.steamer());
  const leaf = ware.cabbageLeaf();
  leaf.position.y = 0.245;
  group.add(leaf);

  const skin = physical({
    vertexColors: true, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.3,
    sheen: 0.4, sheenColor: new THREE.Color(0xfff2d0), side: THREE.DoubleSide,
  });
  const put = (x, z, turn) => {
    const m = mesh(dumplingGeometry(group.children.length * 1.3), skin);
    m.position.set(x, 0.49, z);
    m.rotation.y = turn;
    m.scale.setScalar(range(0.97, 1.05));
    group.add(m);
  };
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.63;
    put(Math.sin(a) * 1.25, Math.cos(a) * 1.25, a + range(-0.15, 0.15));
  }
  put(0, 0.02, 0.4);

  const dip = ware.sauceDish();
  dip.position.set(-2.15, 0, 1.55);
  dip.add(scallions(9, (o) => o.position.set(range(-0.3, 0.3), 0.25, range(-0.3, 0.3))));
  group.add(dip);
  return group;
}

/* ---------- wonton soup ---------- */

function wonton(seed) {
  const g = new THREE.Group();
  const skin = physical({ color: 0xf2e2b6, roughness: 0.24, clearcoat: 0.8, side: THREE.DoubleSide });
  const belly = deform(weld(new THREE.IcosahedronGeometry(0.3, 10)), (v) => {
    v.multiplyScalar(1 + 0.12 * noise(v.x * 6 + seed, v.y * 6, v.z * 6));
    v.y *= 0.72;
  });
  g.add(mesh(belly, skin));
  // the loose wrapper trailing from the pinched end
  const tail = surface((u, v, p) => {
    const a = (v - 0.5) * 2.5;
    const r = 0.14 + u * 0.42;
    const wave = Math.sin(v * 17 + seed) * 0.065 * u + 0.04 * noise(u * 4, v * 5, seed);
    p.set(Math.cos(a) * r, 0.03 + wave + u * 0.06 * Math.cos(v * 7 + seed), Math.sin(a) * r * (0.5 + 0.5 * u));
  }, 16, 48);
  g.add(mesh(tail, skin));
  return g;
}

function bokChoy() {
  const g = surface((u, v, p) => {
    const t = v * 2 - 1;
    const leafy = smooth(u, 0.28, 0.62);
    const width = (0.11 + 0.34 * leafy) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.7) / 0.3) ** 2)) + 0.01;
    const ruffle = leafy * Math.abs(t) ** 2 * 0.05 * Math.sin(u * 30);
    p.set((u - 0.5) * 1.5, t * t * 0.13 + ruffle + 0.02 * noise(u * 5, t * 3, 7) + 0.1 * u * u, t * width);
  }, 48, 20);
  const colors = [];
  const c = new THREE.Color();
  for (let i = 0; i <= 48; i++) {
    for (let j = 0; j <= 20; j++) {
      const u = i / 48;
      const t = (j / 20) * 2 - 1;
      const vein = Math.exp(-((t * (6 + u * 6)) ** 2));
      c.set(0xe6edc4).lerp(new THREE.Color(0x2f6b12), smooth(u, 0.3, 0.66)).lerp(new THREE.Color(0xd8e6a8), vein * 0.9);
      colors.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return mesh(g, physical({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }));
}

export function wontonSoup() {
  const group = new THREE.Group();
  group.add(ware.soupBowl());
  const LEVEL = 1.08;

  [[-0.85, 0.35], [0.05, 0.8], [-0.2, -0.75], [0.85, -0.45], [-0.95, -0.55], [0.2, 0.0]].forEach(([x, z], i) => {
    const w = wonton(i * 2.7);
    w.position.set(x, LEVEL - 0.04, z);
    w.rotation.set(range(-0.2, 0.2), range(0, TAU), range(-0.2, 0.2));
    group.add(w);
  });
  [[-0.35, 1.05, -0.5], [-1.15, -0.1, 1.4], [0.25, -1.15, 0.5]].forEach(([x, z, turn]) => {
    const leaf = bokChoy();
    leaf.position.set(x, LEVEL - 0.07, z);
    leaf.rotation.y = turn;
    group.add(leaf);
  });
  group.add(scallions(34, (o) => {
    const [x, z] = onDisc(1.45);
    o.position.set(x, LEVEL + 0.035 + (Math.hypot(x, z) < 1 ? rand() * 0.06 : 0), z);
  }));

  const ladle = ware.spoon();
  ladle.position.set(0.45, 0.86, 0.3);
  ladle.rotation.y = -0.25;
  group.add(ladle);

  const broth = new THREE.CircleGeometry(1.72, 96);
  broth.rotateX(-Math.PI / 2);
  const liquid = physical({
    color: 0xbf9404, roughness: 0.02, transparent: true, opacity: 0.62, depthWrite: false,
  });
  const surfaceMesh = mesh(broth, liquid, { cast: false });
  surfaceMesh.position.y = LEVEL;
  group.add(surfaceMesh);

  // sesame-oil beads
  const bead = new THREE.CircleGeometry(1, 20);
  bead.rotateX(-Math.PI / 2);
  const oil = scatter(bead, physical({ roughness: 0.02, transparent: true, opacity: 0.4, depthWrite: false }), 60, (o) => {
    const [x, z] = onDisc(1.6);
    o.position.set(x, LEVEL + 0.004, z);
    o.scale.setScalar(range(0.015, 0.06));
    return 0xffc24a;
  });
  oil.castShadow = false;
  group.add(oil);
  return group;
}
