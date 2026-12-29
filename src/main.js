import * as THREE from 'three/webgpu';
import { pass, screenUV, uniform, smoothstep, mix, vec4 } from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { MENU, buildMenu } from './menu.js';
import * as food from './food.js';
import { table, lazySusan, restaurant, steam, contactShadow } from './room.js';
import { TAU } from './util.js';

const stage = document.getElementById('stage');
const card = document.getElementById('card');
const loading = document.getElementById('loading');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const RADIUS = 4.55;
const STEP = TAU / MENU.length;
const FOV = 33;

async function start() {
  const renderer = new THREE.WebGPURenderer({
    antialias: true,
    // ?webgl forces the fallback backend, handy for comparing
    forceWebGL: new URLSearchParams(location.search).has('webgl'),
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init();
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120706);
  scene.fog = new THREE.Fog(0x120706, 40, 100);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.5, 300);

  scene.add(new THREE.HemisphereLight(0xffe4c4, 0x200a06, 0.55));
  const key = new THREE.DirectionalLight(0xffe2bc, 2.3);
  key.position.set(-9, 17, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 5, far: 45 });
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  // shadows are only redrawn when the tray has moved
  key.shadow.autoUpdate = false;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff9a52, 0.8);
  rim.position.set(9, 11, -10);
  scene.add(rim);

  /* ---------- the table ---------- */

  scene.add(table());
  const room = restaurant();
  room.traverse((o) => { if (o.material) o.material.fog = false; });
  scene.add(room);
  const susan = lazySusan();
  scene.add(susan);

  const builders = {
    'fried-rice': food.friedRice,
    'lo-mein': food.loMein,
    'general-tso': food.generalTso,
    dumplings: food.dumplings,
    'wonton-soup': food.wontonSoup,
  };
  const hitMaterial = new THREE.MeshBasicNodeMaterial();
  const targets = MENU.map((item, i) => {
    const dish = builders[item.id]();
    const angle = i * STEP;
    dish.position.set(Math.sin(angle) * RADIUS, 0.01, Math.cos(angle) * RADIUS);
    dish.rotation.y = angle;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.1, 1.8, 24), hitMaterial);
    hit.position.y = 0.9;
    hit.visible = false;
    hit.userData.dish = i;
    dish.add(hit, contactShadow(i === 3 ? 2.75 : 2.6));
    susan.add(dish);
    return hit;
  });

  // where steam rises from, per dish: [height, strength of the plume]
  const hot = { 'fried-rice': [0.85, 2.3], 'lo-mein': [1.25, 2.6], 'general-tso': [1.1, 2.2], dumplings: [0.7, 3], 'wonton-soup': [1.05, 3.4] };
  const plumes = [];
  MENU.forEach((item, i) => {
    const [height, tall] = hot[item.id];
    for (let k = 0; k < 2; k++) {
      const plume = steam(2.2 - k * 0.4, tall - k * 0.5, i * 3.7 + k * 1.9);
      Object.assign(plume.userData, { dish: i, angle: i * STEP, height, offset: k ? 0.55 : -0.4 });
      scene.add(plume);
      plumes.push(plume);
    }
  });

  /* ---------- picture finishing ---------- */

  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode();

  const focus = uniform(20);
  const depthRange = uniform(14);
  // depth of field: a half-resolution blur, mixed in by distance from the focus
  const soft = gaussianBlur(color, null, 3, { resolutionScale: 0.5 });
  const away = scenePass.getViewZNode().negate().sub(focus).abs();
  const lens = mix(color, soft, smoothstep(depthRange.mul(0.3), depthRange, away));
  const vignette = smoothstep(0.92, 0.3, screenUV.sub(0.5).length()).mul(0.4).add(0.6);

  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputNode = vec4(lens.rgb.mul(vignette), 1);

  /* ---------- choosing and spinning ---------- */

  let selected = null;
  let spin = 0.35;
  let goal = null; // angle the tray is easing toward
  let velocity = 0;
  let idle = !calm;

  const show = buildMenu(document.getElementById('dishes'), (i) => select(i));

  function select(i) {
    idle = false;
    velocity = 0;
    selected = i === null ? null : ((i % MENU.length) + MENU.length) % MENU.length;
    if (selected !== null) {
      // turn whichever way is shorter
      const want = -selected * STEP;
      goal = want + Math.round((spin - want) / TAU) * TAU;
    } else {
      goal = null;
    }
    show(selected);
  }

  document.getElementById('overview').addEventListener('click', () => select(null));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') select(null);
    else if (e.key === 'ArrowRight') select(selected === null ? 0 : selected + 1);
    else if (e.key === 'ArrowLeft') select(selected === null ? MENU.length - 1 : selected - 1);
    else if (/^[1-9]$/.test(e.key) && Number(e.key) <= MENU.length) select(Number(e.key) - 1);
    else return;
    e.preventDefault();
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(9, 9);
  const dishAt = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(targets, false)[0]?.object.userData.dish ?? null;
  };

  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false };
    idle = false;
    velocity = 0;
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) {
      stage.classList.toggle('pointing', dishAt(e) !== null);
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      drag.moved = true;
      goal = null;
      stage.classList.add('dragging');
    }
    if (!drag.moved) return;
    const turn = (e.clientX - drag.last) * 0.0045;
    spin += turn;
    velocity = turn / Math.max(0.008, (e.timeStamp - drag.at) / 1000);
    drag.last = e.clientX;
    drag.at = e.timeStamp;
  });
  const release = (e) => {
    if (!drag) return;
    const { moved, at } = drag;
    drag = null;
    stage.classList.remove('dragging');
    if (e.type === 'pointercancel') return;
    if (!moved) {
      const i = dishAt(e);
      if (i !== null) select(i);
      return;
    }
    if (e.timeStamp - at > 90) velocity = 0;
    velocity = THREE.MathUtils.clamp(velocity, -6, 6);
    // up close, settle on whichever dish the flick was heading for
    if (selected !== null) {
      // (a flick carries at most one dish past where the finger let go)
      const here = Math.round(-spin / STEP);
      const heading = Math.round(-(spin + velocity * 0.22) / STEP);
      select(here + THREE.MathUtils.clamp(heading - here, -1, 1));
    }
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  /* ---------- camera ---------- */

  const view = {
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    shiftX: 0,
    shiftY: 0,
    range: 14,
  };
  const lookAt = new THREE.Vector3();
  const wanted = new THREE.Vector3();
  const sheet = () => matchMedia('(max-width: 760px), (max-aspect-ratio: 3/4)').matches;
  const parallax = new THREE.Vector2();
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !calm) parallax.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  });

  function frameCamera(dt) {
    const narrow = sheet();
    const box = card.getBoundingClientRect();
    // the part of the screen the card leaves free
    const freeW = narrow ? innerWidth : innerWidth - box.right;
    const freeH = narrow ? box.top : innerHeight;
    const close = selected !== null;

    wanted.set(0, close ? 0.7 : 0, close ? RADIUS + 0.05 : 0.9);
    const halfW = close ? 2.85 : narrow ? 7.4 : 9.6;
    const halfH = close ? 2.5 : 6.3;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const distance = Math.max(
      close ? 10 : 21,
      (halfW * innerHeight) / (tan * freeW),
      (halfH * innerHeight) / (tan * freeH),
    );
    const pitch = close ? 0.66 : 0.68;
    const swing = parallax.x * (close ? 0.12 : 0.08);
    const tilt = pitch + parallax.y * 0.05;
    const position = new THREE.Vector3(
      Math.sin(swing) * Math.cos(tilt), Math.sin(tilt), Math.cos(swing) * Math.cos(tilt),
    ).multiplyScalar(distance).add(wanted);

    const k = calm ? 1 : 1 - Math.exp(-dt * 4);
    view.position.lerp(position, k);
    view.target.lerp(wanted, k);
    view.shiftX += ((narrow ? 0 : box.right / 2) - view.shiftX) * k;
    view.shiftY += ((narrow ? (innerHeight - box.top) / 2 : 0) - view.shiftY) * k;
    view.range += ((close ? 6 : 16) - view.range) * k;

    camera.position.copy(view.position);
    camera.lookAt(lookAt.copy(view.target));
    camera.setViewOffset(innerWidth, innerHeight, -view.shiftX, view.shiftY, innerWidth, innerHeight);

    const d = camera.position.distanceTo(view.target);
    focus.value = d;
    depthRange.value = view.range;
    scene.fog.near = d + 12;
    scene.fog.far = d + 70;
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const timer = new THREE.Timer();
  timer.connect(document);

  // slower graphics cards trade some sharpness for a smooth spin
  let frames = 0;
  let spent = 0;
  let plain = false;
  let shadowSpin = null;
  function adapt(seconds) {
    if (seconds > 0.2) return; // a background tab, not a slow card
    frames += 1;
    spent += seconds;
    if (spent < 2) return;
    const ratio = renderer.getPixelRatio();
    if (spent / frames > 1 / 40) {
      if (ratio > 1) renderer.setPixelRatio(Math.max(1, ratio - 0.25));
      else if (!plain) {
        // last step down: drop the lens effects
        plain = true;
        pipeline.outputNode = vec4(color.rgb.mul(vignette), 1);
        pipeline.needsUpdate = true;
      }
    }
    frames = 0;
    spent = 0;
  }

  function frame(timestamp) {
    timer.update(timestamp);
    adapt(timer.getDelta());
    const dt = Math.min(timer.getDelta(), 0.05);

    if (!drag?.moved) {
      if (goal !== null) {
        spin = calm ? goal : THREE.MathUtils.damp(spin, goal, 5.5, dt);
      } else if (Math.abs(velocity) > 0.01) {
        spin += velocity * dt;
        velocity *= Math.exp(-dt * 1.7);
      } else if (idle) {
        spin += dt * 0.07;
      }
    }
    susan.rotation.y = spin;
    if (shadowSpin === null || Math.abs(spin - shadowSpin) > 0.001) {
      key.shadow.needsUpdate = true;
      shadowSpin = spin;
    }

    frameCamera(dt);

    for (const plume of plumes) {
      const { dish, angle, height, offset, strength } = plume.userData;
      // only the dish being looked at steams in full, so the others don't smear the view
      const wantedSteam = selected === null ? 0.14 : selected === dish ? 0.11 : 0.02;
      strength.value = THREE.MathUtils.damp(strength.value, wantedSteam, 3, dt);
      const a = angle + spin;
      const x = Math.sin(a) * RADIUS;
      const z = Math.cos(a) * RADIUS;
      const facing = Math.atan2(camera.position.x - x, camera.position.z - z);
      plume.position.set(x + Math.cos(facing) * offset, height, z - Math.sin(facing) * offset);
      plume.rotation.y = facing;
    }

    pipeline.render();
  }

  // start where the camera wants to be, then draw one frame before lifting the curtain
  frameCamera(100);
  await renderer.setAnimationLoop(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => loading.classList.add('done')));

  window.__menu = { select, backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2' };
}

start().catch((error) => {
  console.error(error);
  loading.firstElementChild.textContent = 'This menu needs a browser with WebGPU or WebGL2.';
});
