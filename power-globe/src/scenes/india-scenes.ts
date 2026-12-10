import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

import { baseplate, brick, mesh, plastic, sky, smoke, smooth, softDot, spray, water } from './kit';
import {
  bands,
  box,
  camPath,
  dome,
  elephant,
  type Fig,
  flagPole,
  follow,
  glow,
  gold,
  handPoint,
  headwear,
  hips,
  light,
  Panes,
  palm,
  person,
  robe,
  round,
  slab,
  solid,
} from './asia-kit';
import type { EventScene, SceneDef } from './types';

/**
 * India in toy bricks: the Great Bath of Mohenjo-daro, the Chola fleet, the
 * Taj Mahal going up, Gandhi at Dandi, the tricolour over the Red Fort, and
 * Chandrayaan-3 on the Moon.
 */

const SKIN_TORSOS = ['#FFFFFF', '#F8BB3D', '#FF698F', '#9FC3E9', '#DFEEA5', '#AC78BA', '#E4CD9E', '#36AEBF'];

/** A minifig seated: thighs forward, lowered so it sits on `y`. */
function sit(f: Fig, y: number): void {
  const [l, r] = hips(f);
  l.rotation.x = r.rotation.x = -1.5;
  f.group.position.y = y - 0.3;
}

/** Spoked chakra: a navy ring with 24 spokes, facing +z, radius r. */
function chakra(r: number): Group {
  const g = new Group();
  const navy = plastic('#24305e');
  g.add(mesh(new TorusGeometry(r, r * 0.1, 6, 28), navy));
  for (let k = 0; k < 12; k++) g.add(mesh(new BoxGeometry(r * 0.08, r * 2, 0.02), navy).rotateZ((k * Math.PI) / 12));
  return g;
}

/** India's tricolour, hoist at x = 0, top edge at y = 0. */
function tricolourIndia(w = 2.4, h = 1.6): Group {
  const f = bands(['#F8BB3D', '#FFFFFF', '#4b8a3c'], w, h);
  const c = chakra(h * 0.14);
  c.position.set(w / 2, -h / 2, 0.05);
  f.add(c);
  return f;
}

/** A brick bullock: a zebu with a hump and curved horns, facing +z; legs to animate. */
function bullock(coat = '#FFFFFF') {
  const g = new Group();
  const c = plastic(coat);
  g.add(box(0.6, 0.6, 1.5, c, 0, 0.75, 0), box(0.36, 0.3, 0.4, c, 0, 1.3, 0.45));
  const head = new Group();
  head.position.set(0, 1.25, 0.85);
  head.add(box(0.34, 0.4, 0.5, c, 0, -0.3, 0.12));
  for (const s of [-1, 1]) head.add(mesh(new CylinderGeometry(0.03, 0.05, 0.4, 6), plastic('#E4CD9E'), s * 0.2, 0.15, 0).rotateZ(-s * 0.6));
  g.add(head);
  const legs: Group[] = [];
  for (const [x, z] of [[-0.18, 0.55], [0.18, 0.55], [-0.18, -0.55], [0.18, -0.55]]) {
    const p = new Group();
    p.position.set(x, 0.8, z);
    p.add(box(0.15, 0.8, 0.16, c, 0, -0.8, 0));
    g.add(p);
    legs.push(p);
  }
  solid(g, 'bullock', -0.35, 0.35, -0.8, 1.15, 0, 1.6);
  return { group: g, legs, head };
}

/** Four legs swinging in diagonal pairs, keyed to distance walked. */
function stride(legs: Group[], dist: number, amp = 0.35, rate = 2.6): void {
  const a = Math.sin(dist * rate) * amp;
  legs[0].rotation.x = legs[3].rotation.x = a;
  legs[1].rotation.x = legs[2].rotation.x = -a;
}

/** A pot carried on the head (a round brick with a rim). */
function potOnHead(f: Fig, color = '#AA7D55'): void {
  f.group.add(round(0.17, 0.26, color, 0, 1.52, 0, 14), round(0.11, 0.06, color, 0, 1.78, 0, 12));
}

/** A crowd of minifigs on a grid, facing `ry`, jittered; returns them for animating. */
function crowd(parent: Object3D, n: number, x0: number, x1: number, z0: number, z1: number, cols: number, ry: number, seed = 1): { f: Fig; k: number }[] {
  const out: { f: Fig; k: number }[] = [];
  const rows = Math.ceil(n / cols);
  for (let k = 0; k < n; k++) {
    const i = k % cols;
    const j = Math.floor(k / cols);
    const x = x0 + ((x1 - x0) * (i + 0.5)) / cols + Math.sin(k * 3.7 + seed) * 0.18;
    const z = z0 + ((z1 - z0) * (j + 0.5)) / rows + Math.cos(k * 2.3 + seed) * 0.15;
    const f = person(parent, SKIN_TORSOS[(k + seed) % SKIN_TORSOS.length], null, k % 3 ? '#FFFFFF' : '#6C6E68', x, 0, z, ry + Math.sin(k * 1.3) * 0.25);
    const look = (k + seed) % 5;
    if (look === 0) headwear(f, 'topi', '#FFFFFF');
    else if (look === 1) headwear(f, 'turban', ['#F8BB3D', '#FF698F', '#FFFFFF', '#36AEBF'][k % 4]);
    else if (look === 2) {
      headwear(f, 'veil', ['#FF698F', '#AC78BA', '#F8BB3D', '#36AEBF'][k % 4]);
      robe(f, ['#FF698F', '#AC78BA', '#F8BB3D', '#36AEBF'][k % 4]);
    } else headwear(f, 'hair', '#2b2620');
    out.push({ f, k });
  }
  return out;
}

// ------------------------------------------------------------ Mohenjo-daro

/** c. 2500 BC: the citadel of Mohenjo-daro, its Great Bath, brick lanes and covered drains. */
function greatBath(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 70, 260);
  light(scene, '#fff1d6', '#c9a26b', 1.0, 2.1, [34, 42, 22], '#fff1d6', 45);
  scene.add(baseplate(320, '#E4CD9E'));
  const brickC = '#AA7D55';
  const paleBrick = '#E4CD9E';
  // The river Indus far off.
  const river = water(400, '#36AEBF', 0.05, 40, true);
  river.mesh.scale.set(1, 1, 0.06);
  river.mesh.position.set(0, 0.05, -80);
  scene.add(river.mesh);

  // The citadel mound, its top at y = 1.2, with the bath sunk into it.
  const TOP = 1.2;
  scene.add(
    slab(8, 23, TOP, brickC, -8, 0, -4.5),
    slab(8, 23, TOP, brickC, 8, 0, -4.5),
    slab(8, 10.5, TOP, brickC, 0, 0, -9.75),
    slab(8, 7.5, TOP, brickC, 0, 0, 4.25),
    slab(8, 5, 0.2, paleBrick, 0, 0, -2)
  );
  const bath = water(8, '#36AEBF', 0.025, 16, true);
  bath.mesh.scale.set(1, 1, 5 / 8);
  bath.mesh.position.set(0, 0.82, -2);
  scene.add(bath.mesh);
  // Steps down at both ends.
  const stepTop = [0.95, 0.7, 0.45];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) scene.add(box(0.5, stepTop[k] - 0.2, 2.0, paleBrick, s * (3.75 - 0.5 * k), 0.2, -2));
  // Low kerbs on the long sides.
  for (const z of [0.62, -4.62]) scene.add(brick(20, 1, 1, paleBrick).translateY(TOP).translateZ(z));
  // A colonnade of brick piers around it, and the cells behind.
  for (let k = 0; k <= 8; k++) {
    const x = -6.4 + k * 1.6;
    for (const z of [-6.8, 3.0]) scene.add(solid(brick(2, 2, 9, brickC).translateX(x).translateY(TOP).translateZ(z), 'pier', -0.4, 0.4, -0.4, 0.4, 0, 1.5));
  }
  for (const z of [-4.6, -2.0, 0.6]) for (const x of [-6.4, 6.4]) scene.add(brick(2, 2, 9, brickC).translateX(x).translateY(TOP).translateZ(z));
  scene.add(brick(36, 2, 12, brickC).translateY(TOP).translateZ(-8.6));
  const doors = new Panes();
  for (let k = 0; k < 6; k++) doors.add(-6 + k * 2.4, TOP + 0.6, -8.18, 0.7, 1.2);
  for (let k = 0; k < 4; k++) scene.add(brick(2, 10, 9, brickC).translateX(-6 + k * 4).translateY(TOP).translateZ(-11.4));
  // The granary: a brick podium cut by air channels, a timber store on top.
  scene.add(slab(6, 4.4, 1.0, paleBrick, -8.6, TOP, 5.4));
  for (let k = 0; k < 5; k++) scene.add(box(0.3, 1.0, 4.42, '#6C6E68', -10.8 + k * 1.1, TOP, 5.4));
  scene.add(box(5.4, 1.4, 3.8, '#8a5a32', -8.6, TOP + 1.0, 5.4), brick(14, 10, 1, '#AA7D55').translateX(-8.6).translateY(TOP + 2.4).translateZ(5.4));
  solid(new Object3D(), 'granary', -11.6, -5.6, 3.2, 7.6);
  // A pillared hall and priests' houses at the back of the mound.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) scene.add(brick(2, 2, 9, paleBrick).translateX(-10.6 + i * 1.6).translateY(TOP).translateZ(-14 + j * 1.6));
  scene.add(box(6, 0.3, 4.6, brickC, -8.2, TOP + 1.44, -12.4));
  for (const [x, z, h] of [[8.4, -13.4, 2.2], [10.6, -10.2, 1.8], [-10.8, 1.0, 1.6]] as [number, number, number][]) {
    scene.add(solid(box(3.0, h, 2.8, '#c8a070', x, TOP, z), 'house', -1.5, 1.5, -1.4, 1.4, -h / 2, h / 2), brick(7, 1, 2, brickC).translateX(x).translateY(TOP + h).translateZ(z + 1.2));
    doors.add(x - 0.5, TOP + 0.6, z + 1.43, 0.6, 1.1);
  }
  scene.add(doors.build(plastic('#3a3530')));
  // A well on the citadel, with a woman drawing water.
  scene.add(round(0.6, 0.6, paleBrick, 7.4, TOP, 4.8, 16), round(0.42, 0.62, '#36AEBF', 7.4, TOP, 4.8, 16));
  const drawer = person(scene, '#FF698F', null, '#FF698F', 8.5, TOP, 4.8, -Math.PI / 2);
  headwear(drawer, 'bun', '#2b2620');
  robe(drawer, '#FF698F');
  const rope = round(0.02, 1, '#E4CD9E', 7.7, TOP, 4.8, 6);
  const bucket = round(0.14, 0.22, '#AA7D55', 7.7, TOP, 4.8, 10);
  scene.add(rope, bucket);
  solid(new Object3D(), 'well', 6.8, 8.0, 4.2, 5.4);
  for (let k = 0; k < 3; k++) scene.add(round(0.17, 0.32, '#AA7D55', 9.3 + k * 0.42, TOP, 3.9, 12));

  // The lower town all round: flat-roofed brick houses on a grid of lanes, drains along them.
  const houses = new Panes();
  for (const bx of [-48, -38, -28, -18, 18, 28, 38, 48]) {
    for (const bz of [-42, -32, -22, -12, -2, 12, 22]) {
      if (Math.abs(bx) < 14 && bz > -20) continue;
      for (const [dx, dz] of [[-2, -1.8], [2, -1.8], [-2, 1.8], [2, 1.8]]) {
        const x = bx + dx;
        const z = bz + dz;
        const w = 3.4;
        const h = 1.8 + Math.abs(Math.sin(bx * 0.7 + bz + dx * 3 + dz)) * 1.4;
        scene.add(solid(box(w, h, w, (x * 3 + z) % 3 > 1.5 ? brickC : '#c8a070', x, 0, z), 'house', -w / 2, w / 2, -w / 2, w / 2, -h / 2, h / 2));
        scene.add(brick(8, 1, 2, brickC).translateX(x).translateY(h).translateZ(z + w / 2 - 0.2));
        houses.add(x - 0.6, 0.6, z + w / 2 + 0.03, 0.6, 1.1);
        if (Math.abs(Math.sin(x * 7 + z)) < 0.3) scene.add(box(1, 0.9, 1, brickC, x + 0.9, h, z - 0.8));
      }
    }
  }
  // And the blocks behind the mound.
  for (const bx of [-8, 2, 10]) for (const [dx, dz] of [[-2, -1.8], [2, -1.8]]) {
    const h = 2 + Math.abs(Math.sin(bx + dx)) * 1.2;
    scene.add(solid(box(3.4, h, 3.4, '#c8a070', bx + dx, 0, -20 + dz), 'house', -1.7, 1.7, -1.7, 1.7, -h / 2, h / 2));
  }
  scene.add(houses.build(plastic('#3a3530')));
  // Covered drains beside the main lane (z = 4.4).
  scene.add(box(42, 0.18, 0.6, '#8a5a32', 36, 0, 6.6));
  for (let k = 0; k < 26; k++) scene.add(box(1.4, 0.08, 0.7, paleBrick, 16 + k * 1.6, 0.18, 6.6));
  // A ramp down from the citadel to the town.
  const ramp = box(4.2, 0.2, 3, brickC, 0, 0, 0);
  ramp.rotation.z = -0.29;
  ramp.position.set(14, 0.5, 4.4);
  scene.add(ramp);

  // People of the citadel.
  const priest = person(scene, '#FFFFFF', null, '#FFFFFF', -4.6, TOP, 0.0, Math.PI / 2);
  robe(priest, '#FFFFFF');
  headwear(priest, 'hair', '#2b2620');
  priest.group.add(round(0.2, 0.05, '#F2CD37', 0, 1.47, 0, 16));
  const trefoils = new Panes();
  for (let k = 0; k < 8; k++) trefoils.add(Math.sin(k * 2.1) * 0.15, 0.75 + (k % 4) * 0.12, 0.27, 0.06, 0.06);
  priest.group.add(trefoils.build(plastic('#FF698F')));
  const bathers = [0, 1].map((k) => {
    const f = person(scene, k ? '#9FC3E9' : '#FFFFFF', null, k ? '#9FC3E9' : '#FFFFFF', -8, TOP, -2.5 + k * 0.9, Math.PI / 2);
    headwear(f, k ? 'bun' : 'hair', '#2b2620');
    return f;
  });
  const swimmer = person(scene, '#FFFFFF', null, '#FFFFFF', 1.6, 0.2, -3.0, -Math.PI / 2);
  headwear(swimmer, 'hair', '#2b2620');
  const sitter = person(scene, '#F8BB3D', null, '#F8BB3D', 3.75, 0.95, -1.4, -Math.PI / 2);
  headwear(sitter, 'bun', '#2b2620');
  sit(sitter, 0.95);
  const strollers = [0, 1].map((k) => {
    const f = person(scene, k ? '#DFEEA5' : '#E4CD9E', null, '#FFFFFF', -2.5 + k * 0.8, TOP, 1.8, Math.PI / 2);
    headwear(f, k ? 'turban' : 'hair', k ? '#FFFFFF' : '#2b2620');
    return f;
  });
  // Elders talking on the mound, a trader with his basket.
  const elders = [[1.0, 5.6, 2.6], [2.2, 5.0, -1.9], [2.4, 6.3, -2.6]].map(([x, z, ry], k) => {
    const f = person(scene, ['#FFFFFF', '#E4CD9E', '#DFEEA5'][k], null, '#FFFFFF', x, TOP, z, ry);
    robe(f, ['#FFFFFF', '#E4CD9E', '#DFEEA5'][k]);
    headwear(f, k === 1 ? 'turban' : 'hair', k === 1 ? '#FFFFFF' : '#2b2620');
    return f;
  });
  const trader = person(scene, '#F8BB3D', null, '#FFFFFF', -9.5, TOP, -1.0, 0);
  headwear(trader, 'turban', '#FF698F');
  trader.group.add(round(0.28, 0.3, '#E4CD9E', 0, 1.5, 0, 12));
  // The town: a bullock cart, women with pots, a potter, children.
  const cart = new Group();
  cart.add(brick(4, 6, 2, '#AA7D55').translateY(0.5), box(0.1, 0.36, 2.4, '#8a5a32', -0.78, 0.82, 0), box(0.1, 0.36, 2.4, '#8a5a32', 0.78, 0.82, 0));
  const wheels = [-0.92, 0.92].map((x) => {
    const w = new Group();
    w.position.set(x, 0.5, -0.2);
    w.add(round(0.5, 0.14, '#8a5a32', 0, -0.07, 0, 16).rotateZ(Math.PI / 2), round(0.12, 0.2, '#6C6E68', 0, -0.1, 0, 10).rotateZ(Math.PI / 2));
    cart.add(w);
    return w;
  });
  cart.add(box(0.1, 0.1, 1.8, '#8a5a32', 0, 0.6, 2.0));
  for (const [x, z] of [[-0.4, -0.5], [0.4, -0.5], [0, 0.4]]) cart.add(round(0.25, 0.5, '#E4CD9E', x, 0.82, z, 12));
  const ox = bullock('#FFFFFF');
  ox.group.position.z = 2.9;
  cart.add(ox.group);
  const driver = person(cart, '#F8BB3D', null, '#FFFFFF', 0, 0.82, 0.9, 0);
  headwear(driver, 'turban', '#FFFFFF');
  sit(driver, 0.82);
  cart.rotation.y = Math.PI / 2;
  scene.add(solid(cart, 'cart', -1, 1, -1.3, 3.9, 0, 1.8));
  const carriers = [0, 1, 2].map((k) => {
    const f = person(scene, ['#FF698F', '#AC78BA', '#36AEBF'][k], null, ['#FF698F', '#AC78BA', '#36AEBF'][k], 33, 0, -9 + k * 1.3, Math.PI);
    robe(f, ['#FF698F', '#AC78BA', '#36AEBF'][k]);
    headwear(f, 'bun', '#2b2620');
    potOnHead(f);
    return f;
  });
  const potter = person(scene, '#E4CD9E', null, '#FFFFFF', 23, 0, 9.9, Math.PI);
  sit(potter, 0.35);
  const wheel = round(0.4, 0.1, '#8a5a32', 23, 0.35, 9.2, 16);
  const pot = round(0.15, 0.3, '#AA7D55', 23, 0.45, 9.2, 12);
  scene.add(wheel, pot, round(0.15, 0.35, '#6C6E68', 23, 0, 9.2, 10));
  for (let k = 0; k < 4; k++) scene.add(round(0.16, 0.3, '#AA7D55', 23.7, 0, 10.4 + k * 0.4, 12));
  const kids = [0, 1].map((k) => person(scene, k ? '#F8BB3D' : '#9FC3E9', null, '#E4CD9E', 33, 0, 9.5, 0));
  kids.forEach((f) => f.group.scale.setScalar(0.8));

  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [30, 19, 28], [6, 0, -4]],
    [5.5, [17, 10, 16], [1.5, 0.8, -3]],
    [10, [7.5, 5.2, 7.8], [-1.0, 0.9, -2.2]],
  ]);
  // The bathers' way down the steps: on the mound, then a step at a time.
  const stepY = (x: number) => (x < -4 ? TOP : x < -3.5 ? 0.95 : x < -3 ? 0.7 : x < -2.5 ? 0.45 : 0.2);
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      bath.update(t);
      river.update(t);
      bathers.forEach((f, k) => {
        const z = -2.5 + k * 0.9;
        const path = (u: number): [number, number] => {
          const s = smooth(0.8 + k * 1.2, 6.5 + k * 1.2, u);
          return [-8 + (-2.3 + k * 0.5 + 8) * s, z];
        };
        const x = path(t)[0];
        follow(f, path, t, Math.PI / 2, 0, k);
        f.group.position.y += stepY(x);
      });
      // The swimmer scoops water over his shoulders; the priest raises his hands.
      swimmer.right.rotation.x = -1.2 - 1.2 * Math.max(0, Math.sin(t * 2.2));
      swimmer.left.rotation.x = -0.4 - 0.5 * Math.max(0, Math.sin(t * 2.2 + 1));
      const lift = smooth(5, 6.5, t);
      priest.left.rotation.x = priest.right.rotation.x = -0.4 - 2.2 * lift;
      priest.left.rotation.z = -0.3 * lift;
      priest.right.rotation.z = 0.3 * lift;
      sitter.right.rotation.x = -0.6 - 0.3 * Math.sin(t * 1.5);
      strollers.forEach((f, k) => {
        const path = (u: number): [number, number] => [-2.5 + k * 0.8 + 4.5 * smooth(0, 10, u), 1.8];
        follow(f, path, t, Math.PI / 2, TOP, k * 2);
      });
      elders.forEach((f, k) => {
        f.right.rotation.x = -0.4 - 0.5 * Math.max(0, Math.sin(t * 1.7 + k * 2));
        f.group.rotation.y += Math.sin(t * 0.9 + k) * 0.002;
      });
      {
        const path = (u: number): [number, number] => [-9.5, -1.0 - 0.7 * u];
        follow(trader, path, t, Math.PI, TOP, 1, false);
        trader.left.rotation.x = trader.right.rotation.x = -2.8;
      }
      // Drawing water: the bucket goes down and comes up.
      const dip = 0.5 + 0.5 * Math.sin(t * 1.4);
      bucket.position.y = TOP + 0.15 + dip * 0.9;
      rope.position.y = TOP + 0.15 + dip * 0.9 + 0.6;
      rope.scale.y = 1.2;
      drawer.left.rotation.x = drawer.right.rotation.x = -1.4 - dip * 0.8;
      // The cart trundles along the lane.
      const cx = 17 + 1.3 * t;
      cart.position.set(cx, 0, 4.4);
      wheels.forEach((w) => (w.rotation.x = (cx - 17) / 0.5));
      stride(ox.legs, cx * 1.2, 0.35, 2.2);
      ox.head.rotation.x = 0.08 * Math.sin(t * 3);
      carriers.forEach((f, k) => {
        const path = (u: number): [number, number] => [33, -9 + k * 1.3 - 0.9 * u];
        follow(f, path, t, Math.PI, 0, k, false);
        f.left.rotation.x = -2.8;
      });
      wheel.rotation.y += dt * 9;
      pot.rotation.y += dt * 9;
      potter.left.rotation.x = potter.right.rotation.x = -1.0;
      kids.forEach((f, k) => {
        const path = (u: number): [number, number] => [33 + Math.cos(u * 1.6 + k * Math.PI) * 0.6, 10 + Math.sin(u * 1.6 + k * Math.PI) * 1.4];
        follow(f, path, t, 0, 0, k);
        f.group.position.y += Math.abs(Math.sin(t * 7 + k)) * 0.12;
      });
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- the Cholas

/** A Chola ship, bow toward +x: a brick hull, a striped square sail, rowers at the oars, warriors at the bow. */
function cholaShip(sail: [string, string], k = 0) {
  const g = new Group();
  const N = 12;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const x = (i - (N - 1) / 2) * 0.8;
    const beam = Math.max(2, Math.round(6 * (1 - 0.7 * Math.pow(Math.abs(2 * u - 1), 3))));
    ['#8a5a32', '#F2CD37', '#AA7D55'].forEach((c, layer) => {
      const b = brick(2, beam, 3, c, layer === 2);
      b.position.set(x, layer * 0.48, 0);
      g.add(b);
    });
    // Raised stern and a prow that sweeps up.
    if (i < 2) for (let l = 3; l < 5; l++) g.add(brick(2, beam, 3, l === 4 ? '#AA7D55' : '#8a5a32', l === 4).translateX(x).translateY(l * 0.48));
    if (i >= N - 2) for (let l = 3; l < 3 + (i - N + 4) * 1.5; l++) g.add(brick(2, 2, 3, '#8a5a32', false).translateX(x + (l - 3) * 0.12).translateY(l * 0.48));
  }
  const deck = 1.44;
  // The prow's carved head (a yali), eyes forward.
  const head = new Group();
  head.position.set(5.2, deck + 1.9, 0);
  head.add(box(0.7, 0.55, 0.6, '#F2CD37', 0, 0, 0), box(0.3, 0.2, 0.5, '#F2CD37', 0.42, 0.05, 0));
  for (const z of [-0.2, 0.2]) head.add(mesh(new SphereGeometry(0.07, 8, 6), plastic('#FFFFFF'), 0.36, 0.38, z));
  g.add(head);
  // Mast, yard and a sail in two colours.
  g.add(round(0.13, 6.4, '#5c3a21', 0.4, deck, 0, 10));
  g.add(box(0.14, 0.14, 4.6, '#5c3a21', 0.4, deck + 5.7, 0));
  const sailG = new Group();
  sailG.position.set(0.55, deck + 5.6, 0);
  for (let s = 0; s < 4; s++) sailG.add(box(0.06, 0.9, 4.2, sail[s % 2], 0, -0.9 * (s + 1), 0));
  g.add(sailG);
  // The tiger pennant at the masthead.
  const pennant = new Group();
  pennant.position.set(0.45, deck + 6.3, 0);
  const flag = new Group();
  flag.add(box(1.1, 0.6, 0.05, '#F8BB3D', -0.55, -0.6, 0));
  for (let s = 0; s < 3; s++) flag.add(box(0.1, 0.6, 0.07, '#3a3530', -0.25 - s * 0.3, -0.6, 0));
  pennant.add(flag);
  g.add(pennant);
  // Rowers on both sides, each with an oar on a pivot at the gunwale.
  const oars: { pivot: Group; side: number; f: Fig }[] = [];
  for (const x of [-2.6, -1.5, 1.5, 2.6]) {
    for (const side of [-1, 1]) {
      const f = person(g, SKIN_TORSOS[(Math.abs(x * 3) + side + k) % SKIN_TORSOS.length | 0], null, '#FFFFFF', x, deck, side * 0.65, side > 0 ? Math.PI : 0);
      headwear(f, 'turban', '#FFFFFF');
      sit(f, deck + 0.3);
      const pivot = new Group();
      pivot.position.set(x + 0.2, deck + 0.75, side * 1.05);
      const oar = round(0.045, 3.2, '#AA7D55', 0, -1.6, 0, 6);
      oar.rotation.x = Math.PI / 2;
      oar.position.set(0, 0, side * 1.0);
      const blade = box(0.08, 0.5, 0.26, '#AA7D55', 0, -0.25, side * 2.5);
      const arm = new Group();
      arm.add(oar, blade);
      arm.rotation.x = side * 0.55;
      pivot.add(arm);
      g.add(pivot);
      oars.push({ pivot, side, f });
    }
  }
  // Warriors at the bow with spears and round shields; a drummer at the stern.
  const crew: Fig[] = [];
  for (const z of [-0.45, 0.45]) {
    const w = person(g, '#FF698F', null, '#FFFFFF', 3.5, deck, z, Math.PI / 2);
    headwear(w, 'helmet', '#F2CD37');
    w.right.add(round(0.03, 2.2, '#8a5a32', 0.07, -1.0, 0.05, 6), mesh(new ConeGeometry(0.06, 0.22, 8), plastic('#A0A5A9'), 0.07, 0.2, 0.05));
    w.left.add(mesh(new CylinderGeometry(0.32, 0.32, 0.05, 16), plastic('#F2CD37'), -0.12, -0.35, 0.05).rotateZ(Math.PI / 2));
    crew.push(w);
  }
  const drummer = person(g, '#F8BB3D', null, '#FFFFFF', -3.4, deck + 0.96, 0.4, Math.PI / 2);
  headwear(drummer, 'turban', '#FF698F');
  g.add(round(0.28, 0.4, '#E4CD9E', -3.0, deck + 0.96, 0.4, 14));
  const captain = person(g, '#F2CD37', null, '#FFFFFF', -3.4, deck + 0.96, -0.4, Math.PI / 2);
  headwear(captain, 'turban', '#F2CD37');
  captain.group.add(mesh(new TorusGeometry(0.17, 0.03, 6, 14), gold(), 0, 1.15, 0).rotateX(Math.PI / 2));
  // The steering oar off the stern quarter.
  g.add(round(0.06, 3, '#5c3a21', -4.6, deck - 1.4, 1.0, 8).rotateX(0.2));
  solid(g, 'ship', -5.2, 5.8, -1.3, 1.3, 0, 8.6);
  return { group: g, oars, sail: sailG, flag, crew, drummer };
}

/** c. 1025: Rajendra Chola's fleet puts out from Nagapattinam for Srivijaya. */
function cholaNavy(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 70, 280);
  light(scene, '#fff3dc', '#5a8aa0', 1.05, 2.0, [40, 30, 30], '#ffe9c8', 60);
  const sea = water(400, '#36AEBF', 0.2, 100, true);
  scene.add(sea.mesh);
  // The shore of Nagapattinam: sand, palms, a temple tower, a crowd seeing the fleet off.
  scene.add(slab(240, 40, 0.6, '#E4CD9E', 0, -0.2, -58));
  const gopuram = new Group();
  for (let k = 0; k < 7; k++) {
    const w = 7 - k * 0.8;
    gopuram.add(box(w, 1.6, w * 0.6, k % 2 ? '#E4CD9E' : '#F6D7B3', 0, k * 1.6, 0));
    for (let s = -2; s <= 2; s++) gopuram.add(box(0.4, 0.6, 0.1, '#AA7D55', s * w * 0.18, k * 1.6 + 0.5, w * 0.3 + 0.03));
  }
  gopuram.add(mesh(new CylinderGeometry(1.0, 1.0, 1.8, 16, 1, false, 0, Math.PI), plastic('#F2CD37'), 0, 11.2, 0).rotateZ(Math.PI / 2).rotateY(Math.PI / 2));
  for (const x of [-0.8, 0, 0.8]) gopuram.add(mesh(new ConeGeometry(0.15, 0.6, 10), gold(), x, 12.3, 0));
  gopuram.position.set(-12, 0.4, -46);
  scene.add(solid(gopuram, 'temple', -4, 4, -2.5, 2.5, 0, 12));
  scene.add(box(14, 2.4, 6, '#F6D7B3', -12, 0.4, -53));
  for (let k = 0; k < 14; k++) scene.add(palm(4 + (k % 3), k).translateX(-60 + k * 9 + Math.sin(k) * 2).translateY(0.4).translateZ(-42 - (k % 3) * 3));
  const onShore = crowd(scene, 26, -26, 14, -39.5, -38, 13, 0, 3);
  onShore.forEach(({ f }) => (f.group.position.y = 0.4));
  const tusker = elephant('#A0A5A9', '#FF698F');
  tusker.group.position.set(18, 0.4, -40);
  tusker.group.rotation.y = Math.PI / 2;
  scene.add(tusker.group);
  // A stone jetty running out into the water.
  scene.add(slab(3, 10, 1.0, '#A0A5A9', 4, -0.4, -34));

  // The fleet: all on the same course and speed, well apart.
  const SPEED = 1.5;
  const ships = [
    [0, 0, ['#FFFFFF', '#FF698F']],
    [-13, -8, ['#FFFFFF', '#F8BB3D']],
    [-25, -1.5, ['#F8BB3D', '#FF698F']],
    [-6, -17, ['#FFFFFF', '#36AEBF']],
    [-22, -16, ['#FFFFFF', '#FF698F']],
    [-37, -9, ['#F8BB3D', '#FFFFFF']],
  ].map(([x, z, sail], k) => {
    const s = cholaShip(sail as [string, string], k);
    scene.add(s.group);
    return { s, x0: x as number, z: z as number, k };
  });
  const spume = spray(500, '#FFFFFF', 0.14);
  scene.add(spume.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const at = new Vector3();
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      sea.update(t);
      for (const { s, x0, z, k } of ships) {
        const x = x0 + SPEED * t;
        const h = sea.height(x, z, t);
        const ahead = sea.height(x + 3, z, t);
        const side = sea.height(x, z + 1, t);
        s.group.position.set(x, h - 0.55, z);
        s.group.rotation.z = Math.atan2(ahead - h, 3) * 0.8;
        s.group.rotation.x = -Math.atan2(side - h, 1) * 0.5;
        // The stroke: blades sweep aft through the water, lift and swing forward.
        const ph = t * 2.2 + k;
        for (const { pivot, side: sd, f } of s.oars) {
          pivot.rotation.y = sd * 0.35 * Math.sin(ph);
          pivot.rotation.x = sd * 0.12 * Math.cos(ph);
          f.left.rotation.x = f.right.rotation.x = -1.3 - 0.35 * Math.sin(ph);
        }
        s.sail.rotation.y = 0.06 * Math.sin(t * 0.8 + k);
        s.flag.rotation.y = 0.3 * Math.sin(t * 3 + k);
        s.drummer.left.rotation.x = -1.1 - 0.4 * Math.max(0, Math.sin(ph * 2));
        s.drummer.right.rotation.x = -1.1 - 0.4 * Math.max(0, Math.sin(ph * 2 + Math.PI));
        s.crew.forEach((c, j) => (c.left.rotation.x = -0.6 - 0.1 * Math.sin(t * 2 + j)));
        if (Math.random() < 0.5) spume.burst(new Vector3(x + 5.6, 0.2, z + (Math.random() - 0.5) * 1.6), 3, 1.6);
      }
      spume.update(dt, 0);
      onShore.forEach(({ f, k }) => {
        f.right.rotation.x = -2.6 - 0.3 * Math.sin(t * 5 + k);
        f.right.rotation.z = 0.25 * Math.sin(t * 6 + k);
      });
      tusker.trunk.rotation.x = 0.25 * Math.sin(t * 1.3);
      tusker.ears.forEach((e, j) => (e.rotation.y = (j ? -1 : 1) * 0.25 * Math.sin(t * 2)));
      // The camera rides alongside the flagship, then draws back to show the line of ships.
      const lead = SPEED * t;
      const u = smooth(0, 10, t);
      camera.position.set(lead + 11 - 15 * u, 3.6 + 4.5 * u, 13 + 5 * u);
      at.set(lead + 1 - 12 * u, 2.6, -1 - 5 * u);
      camera.lookAt(at);
    },
  };
}

// ------------------------------------------------------------ the Taj Mahal

/** Agra, 1632-1653: the Taj Mahal rising at the end of its garden, marble hauled up by elephant. */
function tajMahal(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 80, 300);
  light(scene, '#fff6e8', '#7a9a6a', 1.05, 2.0, [30, 45, 35], '#fff1dc', 50);
  scene.add(baseplate(340, '#A0BCAC'));
  const white = plastic('#FFFFFF');
  const shade = plastic('#A0A5A9');
  const red = '#AA7D55';
  const TZ = -30;
  // The plinth, the tomb, its dome and chhatris.
  scene.add(slab(17, 17, 1.6, '#FFFFFF', 0, 0, TZ));
  const tomb = mesh(new CylinderGeometry(5.2, 5.2, 5.4, 8), white, 0, 1.6 + 2.7, TZ);
  tomb.rotation.y = Math.PI / 8;
  scene.add(solid(tomb, 'tomb', -5.2, 5.2, -5.2, 5.2, -2.7, 2.7));
  const ap = 5.2 * Math.cos(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const g = new Group();
    g.rotation.y = a;
    g.position.set(0, 1.6, TZ);
    if (k % 2 === 0) {
      // A great arched portal in a raised frame.
      g.add(box(3.4, 5.0, 0.2, white, 0, 0.2, ap + 0.05), box(2.0, 3.4, 0.1, shade, 0, 0.6, ap + 0.16));
      // Its pointed top: a diamond whose lower half merges into the recess.
      const arch = box(1.42, 1.42, 0.1, shade, 0, 0, ap + 0.16);
      arch.position.y = 4.0;
      arch.rotation.z = Math.PI / 4;
      g.add(arch);
      g.add(box(2.4, 0.12, 0.1, plastic('#E4CD9E'), 0, 4.6, ap + 0.17));
    } else {
      for (const y of [0.5, 2.9]) g.add(box(1.3, 1.9, 0.1, shade, 0, y, ap + 0.06));
    }
    scene.add(g);
  }
  scene.add(round(2.5, 1.4, white, 0, 7.0, TZ, 24), dome(2.6, white, 0, 8.4, TZ, true, gold()));
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const cx = Math.cos(a) * 3.6;
    const cz = TZ + Math.sin(a) * 3.6;
    for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) scene.add(round(0.08, 1.0, white, cx + dx, 7.0, cz + dz, 8));
    scene.add(box(1.2, 0.12, 1.2, white, cx, 8.0, cz), dome(0.6, white, cx, 8.12, cz, true, gold()));
  }
  // Four minarets at the plinth's corners; the front-left one still in scaffolding.
  const scaffold = new Group();
  for (const [mx, mz] of [[-7.6, TZ + 7.6], [7.6, TZ + 7.6], [-7.6, TZ - 7.6], [7.6, TZ - 7.6]]) {
    scene.add(solid(round(0.5, 10, white, mx, 1.6, mz, 14), 'minaret', -0.5, 0.5, -0.5, 0.5, 0, 10));
    for (const y of [4.6, 8.1, 11.4]) scene.add(round(0.72, 0.16, white, mx, 1.6 + y - 0.16, mz, 16));
    for (const [dx, dz] of [[-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]]) scene.add(round(0.05, 0.8, white, mx + dx, 11.6, mz + dz, 6));
    scene.add(dome(0.55, white, mx, 12.4, mz, true, gold()));
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) scaffold.add(round(0.05, 11, '#AA7D55', dx, 0, dz, 6));
  for (let y = 1.5; y < 11; y += 1.6) {
    scaffold.add(box(2.1, 0.06, 0.06, '#AA7D55', 0, y, -1), box(2.1, 0.06, 0.06, '#AA7D55', 0, y, 1));
    scaffold.add(box(0.06, 0.06, 2.1, '#AA7D55', -1, y, 0), box(0.06, 0.06, 2.1, '#AA7D55', 1, y, 0));
  }
  scaffold.position.set(-7.6, 1.6, TZ + 7.6);
  scene.add(scaffold);
  const climber = person(scene, '#F8BB3D', null, '#FFFFFF', -7.6, 1.6 + 6.3, TZ + 8.65, 0);
  headwear(climber, 'turban', '#FFFFFF');
  scene.add(box(0.8, 0.1, 0.5, '#AA7D55', -7.6, 1.6 + 6.25, TZ + 8.65));
  // The mosque and the guest house of red sandstone on either side.
  for (const s of [-1, 1]) {
    scene.add(box(9, 4, 4, red, s * 15, 0, TZ), dome(1.3, white, s * 15, 4, TZ, true, gold()), dome(0.9, white, s * 15 - 3, 4, TZ, true, gold()), dome(0.9, white, s * 15 + 3, 4, TZ, true, gold()));
    scene.add(box(2, 2.6, 0.1, shade, s * 15, 0.2, TZ + 2.02));
  }
  // The river behind.
  const yamuna = water(400, '#36AEBF', 0.04, 40, true);
  yamuna.mesh.scale.set(1, 1, 0.05);
  yamuna.mesh.position.set(0, 0.05, TZ - 22);
  scene.add(yamuna.mesh);

  // The garden: a long pool with fountains, marble walks, cypresses and beds.
  const pool = water(36, '#36AEBF', 0.015, 40, true);
  pool.mesh.scale.set(2.4 / 36, 1, 1);
  pool.mesh.position.set(0, 0.22, -3.5);
  scene.add(pool.mesh);
  for (const s of [-1, 1]) {
    scene.add(box(0.3, 0.34, 35, white, s * 1.35, 0, -3.5));
    scene.add(slab(4.6, 35, 0.12, '#F6D7B3', s * 3.75, 0, -3.5));
    for (let z = -18; z <= 12; z += 3) {
      const c = new Group();
      c.add(round(0.12, 0.6, '#5c3a21', 0, 0, 0, 6), mesh(new ConeGeometry(0.62, 3.2, 10), plastic('#3e7a35'), 0, 2.2, 0));
      c.position.set(s * 7.5, 0, z);
      scene.add(solid(c, 'cypress', -0.65, 0.65, -0.65, 0.65, 0, 3.8));
    }
    for (let z = -16; z <= 10; z += 6) scene.add(slab(4, 4, 0.2, '#DFEEA5', s * 11, 0, z));
  }
  const fountains = spray(500, '#FFFFFF', 0.13);
  scene.add(fountains.points);

  // The gateway of red sandstone, which we look through first.
  const gate = new Group();
  gate.add(box(6, 9, 2, red, -5, 0, 0), box(6, 9, 2, red, 5, 0, 0), box(4, 3, 2, red, 0, 6, 0));
  gate.add(box(4.6, 0.3, 0.1, white, 0, 6.0, -1.02), box(0.3, 6, 0.1, white, -2.15, 0, -1.02), box(0.3, 6, 0.1, white, 2.15, 0, -1.02));
  for (let k = 0; k < 9; k++) gate.add(dome(0.42, white, -6 + k * 1.5, 9, 0, true, gold()));
  for (const x of [-8, 8]) gate.add(round(0.7, 10.5, red, x, 0, 0, 8), dome(0.8, white, x, 10.5, 0, true, gold()));
  gate.position.z = 18;
  scene.add(solid(gate, 'gate', -8.7, 8.7, -1, 1, 0, 9));

  // Shah Jahan and his court, watching, under a parasol.
  const shah = person(scene, '#F2CD37', null, '#FFFFFF', -4.6, 0.12, 12.6, Math.PI);
  headwear(shah, 'turban', '#FFFFFF');
  robe(shah, '#F2CD37');
  shah.group.add(mesh(new SphereGeometry(0.05, 8, 6), plastic('#FF698F'), 0, 1.58, 0.17));
  const bearer = person(scene, '#FFFFFF', null, '#FFFFFF', -5.4, 0.12, 13.2, Math.PI);
  headwear(bearer, 'turban', '#FF698F');
  const parasol = new Group();
  parasol.add(round(0.03, 2.2, '#F2CD37', 0, 0, 0, 6), mesh(new ConeGeometry(0.9, 0.35, 14), plastic('#FF698F'), 0, 2.2, 0));
  parasol.position.set(0.3, -0.4, 0.05);
  bearer.right.add(parasol);
  bearer.right.rotation.x = -0.25;
  const courtiers = [[-3.4, 13.0], [-4.2, 13.9]].map(([x, z], k) => {
    const f = person(scene, k ? '#36AEBF' : '#AC78BA', null, '#FFFFFF', x, 0.12, z, Math.PI);
    headwear(f, 'turban', k ? '#F8BB3D' : '#FFFFFF');
    robe(f, k ? '#36AEBF' : '#AC78BA');
    return f;
  });
  // Porters bringing marble slabs up the left walk.
  const porters = [0, 1, 2, 3].map((k) => {
    const f = person(scene, SKIN_TORSOS[k + 1], null, '#FFFFFF', k % 2 ? -4.4 : -3.0, 0.12, 10 - k * 2.4, Math.PI);
    headwear(f, 'turban', '#FFFFFF');
    f.group.add(box(0.7, 0.12, 0.9, '#FFFFFF', 0, 1.55, 0));
    return f;
  });
  // An elephant dragging a marble block on a sled up the right walk, its mahout aboard.
  const ele = elephant('#A0A5A9', '#FF698F');
  ele.group.rotation.y = Math.PI;
  scene.add(ele.group);
  const mahout = person(ele.group, '#F8BB3D', null, '#FFFFFF', 0, ele.seat, 0.6, 0);
  headwear(mahout, 'turban', '#FF698F');
  sit(mahout, ele.seat + 0.1);
  const sled = new Group();
  sled.add(box(1.4, 0.2, 2.0, '#8a5a32', 0, 0, 0), box(1.2, 1.0, 1.6, white, 0, 0.2, 0));
  sled.rotation.y = Math.PI;
  scene.add(solid(sled, 'sled', -0.7, 0.7, -1, 1, 0, 1.2));
  const ropes = [-0.4, 0.4].map(() => {
    const r = mesh(new CylinderGeometry(0.03, 0.03, 1, 6), plastic('#E4CD9E'));
    scene.add(r);
    return r;
  });
  // Masons dressing the plinth.
  const masons = [-5.5, -3.2, 3.2, 5.5].map((x, k) => {
    const f = person(scene, SKIN_TORSOS[(k + 3) % 8], null, '#FFFFFF', x, 0, TZ + 9.3, Math.PI);
    headwear(f, 'turban', '#FFFFFF');
    f.right.add(box(0.08, 0.08, 0.32, '#6C6E68', 0.07, -0.42, 0.18));
    return f;
  });
  scene.add(box(0.8, 0.5, 0.6, '#FFFFFF', 4.3, 0, TZ + 9.6));

  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [0, 3.0, 25], [0, 6, TZ]],
    [3.8, [0, 3.2, 13], [0, 6.5, TZ]],
    [7, [0.9, 4.6, 2], [0, 7, TZ]],
    [10.5, [0.8, 6.4, -6], [0, 8, TZ]],
  ]);
  const UP = new Vector3(0, 1, 0);
  const span = (m: Mesh, a: Vector3, b: Vector3) => {
    const d = b.clone().sub(a);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, d.length(), 1);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
  };
  return {
    scene,
    camera,
    duration: 10.5,
    update(t, dt) {
      pool.update(t);
      yamuna.update(t);
      for (let k = 0; k < 4; k++) fountains.burst(new Vector3(0, 0.3, -18 + Math.floor(Math.random() * 11) * 3), 1, 2.2);
      fountains.update(dt, 0.25);
      // The elephant walks toward the tomb, the sled sliding behind.
      const ez = 8 - 1.55 * t;
      ele.group.position.set(4.2, 0.12, ez);
      stride(ele.legs, 8 - ez, 0.3, 2.0);
      ele.trunk.rotation.x = 0.2 * Math.sin(t * 1.6);
      ele.trunk.children[0].rotation.x = 0.15 * Math.sin(t * 1.6 + 1);
      ele.ears.forEach((e, j) => (e.rotation.y = (j ? -1 : 1) * 0.2 * Math.sin(t * 2.4)));
      sled.position.set(4.2, 0.12, ez + 3.4);
      ropes.forEach((r, j) => span(r, new Vector3(4.2 + (j ? 0.4 : -0.4), 1.4, ez + 1.1), new Vector3(4.2 + (j ? 0.5 : -0.5), 0.6, ez + 2.4)));
      mahout.right.rotation.x = -0.8 - 0.3 * Math.sin(t * 2);
      porters.forEach((f, k) => {
        const z0 = 10 - k * 2.4;
        const path = (u: number): [number, number] => [k % 2 ? -4.4 : -3.0, z0 - 1.05 * u];
        follow(f, path, t, Math.PI, 0.12, k, false);
        f.left.rotation.x = f.right.rotation.x = -2.9;
      });
      masons.forEach((f, k) => (f.right.rotation.x = -1.2 - 0.8 * Math.max(0, Math.sin(t * 6 + k * 1.3))));
      climber.right.rotation.x = -2.0 - 0.6 * Math.sin(t * 3);
      shah.right.rotation.x = -0.4 - 0.9 * smooth(5, 6, t) * (1 - smooth(8, 9, t));
      courtiers.forEach((f, k) => (f.group.rotation.y = Math.PI + 0.3 * Math.sin(t * 0.8 + k)));
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------ the Salt March

/** Dandi, 6 April 1930: Gandhi leads the marchers onto the shore and picks up a lump of salt. */
function saltMarch(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#fff3dc', '#b49a6a', 1.0, 2.1, [-30, 40, 30], '#fff0d6', 40);
  const sea = water(400, '#36AEBF', 0.12, 80, true);
  scene.add(sea.mesh);
  // The shore runs along z = -6; the sea beyond it.
  scene.add(slab(220, 100, 0.3, '#E4CD9E', 0, 0, 44));
  scene.add(slab(220, 3, 0.18, '#F6D7B3', 0, 0, -7.2));
  const salt = new Panes();
  for (let k = 0; k < 40; k++) salt.add(-3 + (k % 10) * 1.1 + Math.sin(k) * 0.3, 0.32, -2.2 - Math.floor(k / 10) * 0.9 + Math.cos(k * 2) * 0.2, 0.5 + 0.3 * Math.abs(Math.sin(k)), 0.04, 0, 0.6);
  scene.add(salt.build(plastic('#FFFFFF')));
  // Palms and a village of thatched huts behind.
  for (let k = 0; k < 12; k++) scene.add(palm(4 + (k % 3) * 0.8, k).translateX(-34 + k * 5 + Math.sin(k * 2) * 1.5).translateY(0.3).translateZ(9 + (k % 3) * 2.5));
  for (const [x, z] of [[-20, 8], [-15, 10], [-24, 3], [-9, 13]]) {
    const hut = new Group();
    hut.add(box(3, 1.8, 2.6, '#FFFFFF', 0, 0, 0), box(0.8, 1.2, 0.05, '#5c3a21', 0, 0, 1.32));
    const roofM = mesh(new ConeGeometry(2.4, 1.6, 4), plastic('#E4CD9E'), 0, 2.6, 0);
    roofM.rotation.y = Math.PI / 4;
    roofM.scale.set(1.0, 1, 0.9);
    hut.add(roofM);
    hut.position.set(x, 0.3, z);
    scene.add(solid(hut, 'hut', -1.6, 1.6, -1.4, 1.4, 0, 3.4));
  }
  const G = 0.3; // ground
  const E = new Vector3(1.2, 0, -3.2);
  const d = new Vector3(0.941, 0, -0.339);
  const n = new Vector3(0.339, 0, 0.941);
  const along = (s: number, lat: number): [number, number] => [E.x + d.x * s + n.x * lat, E.z + d.z * s + n.z * lat];
  const face = Math.atan2(d.x, d.z);

  // Gandhi: bald, round glasses, a white shawl and dhoti, his staff.
  const gandhi = person(scene, '#FFFFFF', null, '#FFFFFF', ...([0, 0, 0] as [number, number, number]), face);
  gandhi.group.rotation.order = 'YXZ';
  robe(gandhi, '#FFFFFF', false);
  const shawl = box(0.5, 0.16, 0.3, '#F6D7B3', 0, 0.95, 0);
  shawl.rotation.z = 0.7;
  gandhi.group.add(shawl);
  for (const x of [-0.06, 0.06]) gandhi.group.add(mesh(new TorusGeometry(0.045, 0.012, 6, 14), plastic('#3a3530'), x, 1.38, 0.15));
  const staff = round(0.035, 1.9, '#AA7D55', 0.07, -1.2, 0.08, 6);
  gandhi.right.add(staff);
  const lump = box(0.22, 0.16, 0.18, '#FFFFFF', 0, -0.08, 0.04);
  lump.visible = false;
  handPoint(gandhi, 'left').add(lump);
  // The marchers, two by two, in white khadi and caps; the flag of the movement.
  const marchers: { f: Fig; row: number; lat: number; k: number }[] = [];
  for (let k = 0; k < 26; k++) {
    const row = Math.floor(k / 2);
    const lat = k % 2 ? 0.4 : -0.4;
    const f = person(scene, '#FFFFFF', null, '#FFFFFF', 0, G, 0, face);
    if (k % 5 === 3) headwear(f, 'hair', '#2b2620');
    else headwear(f, 'topi', '#FFFFFF');
    if (k % 7 === 2) robe(f, '#FFFFFF', false);
    if (k === 1 || k === 12) {
      const fl = new Group();
      fl.add(...bands(['#FFFFFF', '#4b8a3c', '#e23d3d'], 1.2, 0.8).children);
      const wheel = mesh(new TorusGeometry(0.16, 0.03, 6, 14), plastic('#AA7D55'), 0.6, -0.4, 0.05);
      fl.add(wheel);
      const pole = flagPole(fl, 2.3, '#AA7D55');
      pole.position.set(0.07, -0.4, 0.05);
      pole.rotation.x = 0.35;
      f.right.add(pole);
    }
    marchers.push({ f, row, lat, k });
  }
  // Villagers watching from either side; a photographer by the shore.
  const watchers: { f: Fig; k: number }[] = [];
  const spotsW: [number, number][] = [[-11, -2.4], [-10, -3.1], [-8.6, -2.6], [-7.2, 2.4], [-6, 2.8], [-5, -2.5], [-3.6, -2.7], [-2.2, -2.4], [-3.2, 2.6], [-1.6, -3.6], [-5.2, 2.9], [-12.6, 2.6], [-9.5, 3.2]];
  spotsW.forEach(([s, lat], k) => {
    const [x, z] = along(s, lat);
    const f = person(scene, SKIN_TORSOS[(k + 2) % 8], null, k % 2 ? '#FFFFFF' : '#6C6E68', x, G, z, face + (lat > 0 ? Math.PI / 2 + 0.3 : -Math.PI / 2 - 0.3));
    if (k % 3 === 0) {
      headwear(f, 'veil', ['#FF698F', '#AC78BA', '#F8BB3D'][k % 3]);
      robe(f, ['#FF698F', '#AC78BA', '#F8BB3D'][k % 3]);
    } else headwear(f, k % 3 === 1 ? 'turban' : 'hair', k % 3 === 1 ? '#FFFFFF' : '#2b2620');
    if (k % 5 === 4) f.group.scale.setScalar(0.78);
    watchers.push({ f, k });
  });
  const [px, pz] = along(1.0, -2.0);
  const photo = person(scene, '#6C6E68', '#3a3530', '#3a3530', px, G, pz, Math.atan2(E.x - px, E.z - pz));
  const tripod = new Group();
  tripod.add(box(0.36, 0.3, 0.3, '#3a3530', 0, 1.25, 0), round(0.08, 0.14, '#6C6E68', 0, 1.3, 0.2, 10).rotateX(Math.PI / 2));
  for (let k = 0; k < 3; k++) tripod.add(round(0.025, 1.3, '#AA7D55', Math.cos(k * 2.1) * 0.18, 0, Math.sin(k * 2.1) * 0.18, 6));
  const [tx, tz] = along(0.5, -1.45);
  tripod.position.set(tx, G, tz);
  tripod.rotation.y = photo.group.rotation.y;
  scene.add(tripod);
  const flash = new PointLight('#fff8e0', 0, 12);
  flash.position.set(tx, G + 1.6, tz);
  scene.add(flash);
  const puff = smoke(60, '#FFFFFF', 0.8);
  scene.add(puff.points);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [5, 3.4, 7.5], [-6, 1.0, 0]],
    [4.6, [5.6, 2.8, 4], [-0.5, 1.0, -2.2]],
    [8, [4.9, 1.9, -3.55], [1.0, 1.3, -3.2]],
    [10.5, [5.6, 2.6, -2.6], [0.2, 1.3, -2.6]],
  ]);
  const START = -6.0;
  let flashed = false;
  return {
    scene,
    camera,
    duration: 10.5,
    update(t, dt) {
      sea.update(t);
      // Gandhi walks to the salt; the column follows and closes up behind him.
      const sG = Math.min(0, START + 1.25 * t);
      const gpath = (u: number): [number, number] => along(Math.min(0, START + 1.25 * u), 0);
      const stoop = smooth(4.9, 5.5, t) * (1 - smooth(5.9, 6.4, t));
      follow(gandhi, gpath, t, face, G, 0, false);
      gandhi.group.rotation.x = 0.32 * stoop;
      gandhi.group.position.y = G + (gandhi.group.position.y - G) - 0.18 * stoop;
      gandhi.right.rotation.x = -0.35 + 0.1 * Math.sin(t * 4) * (sG < 0 ? 1 : 0);
      lump.visible = t > 5.5;
      const raise = smooth(6.0, 6.8, t);
      gandhi.left.rotation.x = -0.2 + Math.sin((gandhi.group.userData.dist ?? 0) * 2.8) * 0.3 * (sG < 0 ? 1 : 0) - 1.0 * stoop - 2.25 * raise;
      for (const { f, row, lat, k } of marchers) {
        const stop = -1.2 * (row + 1);
        const path = (u: number): [number, number] => along(Math.min(stop, START - 1.2 * (row + 1) + 1.25 * u), lat);
        follow(f, path, t, face, G, k);
        const cheer = smooth(6.6, 7.2, t) * (0.6 + 0.4 * Math.sin(t * 5 + k));
        if (k !== 1 && k !== 12 && t > 6.6) f.left.rotation.x = -0.3 - 2.4 * cheer;
      }
      for (const { f, k } of watchers) {
        const cheer = smooth(6.6, 7.2, t);
        f.right.rotation.x = -0.3 - 2.4 * cheer * (0.7 + 0.3 * Math.sin(t * 6 + k));
        f.left.rotation.x = -0.3 - (k % 2 ? 2.4 * cheer : 0.4 * Math.sin(t + k));
        f.group.position.y = G + cheer * Math.abs(Math.sin(t * 6 + k)) * 0.1;
      }
      photo.right.rotation.x = -1.4;
      photo.left.rotation.x = -1.2;
      if (t > 6.9 && !flashed) {
        flashed = true;
        puff.emit(new Vector3(tx, G + 1.65, tz), 20, new Vector3(0, 0.5, 0), 0.3);
      }
      flash.intensity = t > 6.9 ? Math.max(0, 30 * (1 - (t - 6.9) * 5)) : 0;
      puff.update(dt, 3);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------- Indian independence

/** August 1947: the tricolour unfurls over the Lahori Gate of the Red Fort, petals falling on the crowd. */
function redFort(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF4E0', 80, 300);
  light(scene, '#fff3dc', '#a08a6a', 1.0, 2.0, [-28, 40, 34], '#fff0d6', 45);
  scene.add(baseplate(340, '#E4CD9E'));
  scene.add(slab(40, 8, 0.12, '#A0BCAC', 0, 0, 6));
  const red = '#AA7D55';
  const white = plastic('#FFFFFF');
  // The fort wall with its battlements, and the gate between two octagonal towers.
  scene.add(solid(box(46, 7, 3, red, 0, 0, -12), 'wall', -23, 23, -1.5, 1.5, -3.5, 3.5));
  for (let k = 0; k < 38; k++) if (Math.abs(-22.2 + k * 1.2) > 5) scene.add(brick(2, 2, 3, red).translateX(-22.2 + k * 1.2).translateY(7).translateZ(-10.7));
  scene.add(box(46, 0.3, 0.2, '#E4CD9E', 0, 4.8, -10.45));
  scene.add(solid(box(9, 10, 4, red, 0, 0, -11.5), 'gate', -4.5, 4.5, -2, 2, -5, 5));
  scene.add(box(4.0, 6.4, 0.1, '#E4CD9E', 0, 0, -9.46), box(3.0, 5.4, 0.1, '#3a3530', 0, 0, -9.42));
  scene.add(mesh(new CylinderGeometry(1.5, 1.5, 0.1, 20, 1, false, -Math.PI / 2, Math.PI), plastic('#3a3530'), 0, 5.4, -9.42).rotateX(Math.PI / 2));
  // The gate's face: a band of little arched niches, white trims, a balcony over the arch.
  const niches = new Panes();
  for (let k = 0; k < 9; k++) niches.add(-3.6 + k * 0.9, 8.1, -9.46, 0.5, 1.0);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) niches.add(s * (2.7 + (k % 2) * 0.9), 2.2 + Math.floor(k / 2) * 2.4, -9.46, 0.6, 1.6);
  scene.add(niches.build(plastic('#6C6E68')));
  scene.add(box(9.1, 0.18, 0.2, '#FFFFFF', 0, 7.4, -9.45), box(9.1, 0.18, 0.2, '#FFFFFF', 0, 9.82, -9.45));
  scene.add(box(3.4, 0.2, 0.8, '#FFFFFF', 0, 6.6, -9.2), box(3.4, 0.5, 0.08, '#E4CD9E', 0, 6.8, -8.82));
  for (let k = 0; k < 7; k++) {
    const x = -3 + k;
    for (const dx of [-0.3, 0.3]) scene.add(round(0.05, 0.8, white, x + dx, 10, -11.9, 6));
    scene.add(box(0.8, 0.08, 0.8, white, x, 10.8, -11.9), dome(0.4, white, x, 10.88, -11.9, false, gold()));
  }
  for (const s of [-1, 1]) {
    scene.add(solid(round(1.5, 11, red, s * 5.8, 0, -10.6, 8), 'tower', -1.5, 1.5, -1.5, 1.5, 0, 11));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      scene.add(round(0.07, 1.3, white, s * 5.8 + Math.cos(a) * 1.0, 11, -10.6 + Math.sin(a) * 1.0, 6));
    }
    scene.add(round(1.3, 0.15, white, s * 5.8, 12.3, -10.6, 16), dome(1.1, white, s * 5.8, 12.45, -10.6, true, gold()));
    for (const y of [3, 6, 9]) scene.add(round(1.53, 0.12, '#E4CD9E', s * 5.8, y, -10.6, 8));
  }
  // The flagpole on the rampart, the flag going up furled.
  const POLE = { x: 0, y: 10, z: -10.0, h: 7 };
  scene.add(round(0.07, POLE.h, '#d6d6d6', POLE.x, POLE.y, POLE.z, 8), mesh(new SphereGeometry(0.12, 10, 8), plastic('#F2CD37'), POLE.x, POLE.y + POLE.h + 0.08, POLE.z));
  const hoist = new Group();
  scene.add(hoist);
  const furled = round(0.18, 1.6, '#F8BB3D', 0.2, -1.6, 0, 10);
  hoist.add(furled);
  const flag = tricolourIndia(2.4, 1.6);
  flag.position.set(0.07, 0, 0);
  hoist.add(flag);
  const cord = round(0.012, 1, '#FFFFFF', 0.1, 0, 0, 4);
  scene.add(cord);
  // On the rampart: the prime minister in white, with a Gandhi cap, and others.
  const pm = person(scene, '#FFFFFF', null, '#FFFFFF', 0.75, POLE.y, POLE.z - 0.35, 0);
  headwear(pm, 'topi', '#FFFFFF');
  pm.group.add(mesh(new SphereGeometry(0.05, 8, 6), plastic('#FF698F'), -0.1, 1.0, 0.13));
  const others = [[-1.2, -0.5], [-2.2, -0.6], [2.0, -0.6], [3.0, -0.5]].map(([dx, dz], k) => {
    const f = person(scene, k % 2 ? '#FFFFFF' : '#E4CD9E', null, '#FFFFFF', dx, POLE.y, POLE.z + dz, 0);
    headwear(f, k === 2 ? 'turban' : 'topi', '#FFFFFF');
    return f;
  });
  // Soldiers drawn up in front, a band, and the crowd filling the ground.
  const troops: Fig[] = [];
  for (let k = 0; k < 18; k++) {
    const f = person(scene, '#E4CD9E', null, '#E4CD9E', -10.2 + (k % 9) * 1.1 + (k > 8 ? 13.4 : 0) - (k > 8 ? 9.9 : 0) * 0, 0, -6.6 + (k > 8 ? 1.1 : 0), 0);
    headwear(f, 'turban', '#F8BB3D');
    f.right.add(round(0.03, 1.4, '#6C6E68', 0.07, -0.9, 0.1, 6));
    troops.push(f);
  }
  const band: Fig[] = [];
  for (let k = 0; k < 8; k++) {
    const f = person(scene, '#FFFFFF', null, '#24305e', 4.2 + (k % 4) * 1.1, 0, -6.4 + Math.floor(k / 4) * 1.1, -0.15);
    headwear(f, 'turban', '#FF698F');
    if (k % 4 === 0) f.group.add(round(0.28, 0.32, '#FFFFFF', 0, 0.65, 0.32, 14));
    else f.right.add(mesh(new ConeGeometry(0.08, 0.4, 10), gold(), 0.07, -0.42, 0.2).rotateX(-1.4));
    band.push(f);
  }
  const people = crowd(scene, 72, -15, 15, -2.6, 11, 18, Math.PI, 5);
  const petals = spray(700, '#F8BB3D', 0.16);
  const petals2 = spray(500, '#FF698F', 0.14);
  scene.add(petals.points, petals2.points);
  const balloons = Array.from({ length: 16 }, (_, k) => {
    const b = mesh(new SphereGeometry(0.22, 12, 10), plastic(['#F8BB3D', '#FFFFFF', '#4b8a3c'][k % 3]), -12 + (k % 8) * 2.4, -50, -1.8 + Math.floor(k / 8) * 2.0);
    scene.add(b);
    return b;
  });
  const pigeons = spray(40, '#A0A5A9', 0.35);
  scene.add(pigeons.points);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [6, 2.2, 15], [0, 6.5, -10]],
    [4.5, [4.0, 5.0, 10], [0.6, 12, -10]],
    [10.5, [6.5, 8.5, 8.5], [0.8, 12.6, -10]],
  ]);
  let unfurled = false;
  return {
    scene,
    camera,
    duration: 10.5,
    update(t, dt) {
      const up = smooth(1.0, 4.8, t);
      const y = POLE.y + 2.0 + up * (POLE.h - 2.1);
      hoist.position.set(POLE.x, y, POLE.z);
      const open = smooth(5.0, 5.8, t);
      furled.visible = open < 0.05;
      flag.visible = open >= 0.05;
      flag.scale.set(Math.max(0.05, open), 1, 1);
      flag.rotation.y = 0.18 * Math.sin(t * 2.6) * open;
      cord.position.set(POLE.x + 0.1, (POLE.y + 0.9 + y - 1.6) / 2, POLE.z + 0.05);
      cord.scale.y = Math.max(0.05, y - 1.6 - POLE.y - 0.9);
      // The prime minister hauls on the cord, then salutes.
      const pull = t < 5 ? Math.sin(t * 5) : 0;
      pm.left.rotation.x = -1.6 - 0.5 * pull;
      pm.right.rotation.x = t < 5 ? -1.6 + 0.5 * pull : -2.7 * smooth(5.6, 6.0, t);
      if (t >= 5) pm.left.rotation.x = -0.2;
      others.forEach((f) => (f.right.rotation.x = -2.5 * smooth(5.6, 6.2, t)));
      if (!unfurled && t > 5.1) {
        unfurled = true;
        petals.burst(new Vector3(POLE.x + 1.2, y - 0.8, POLE.z), 260, 2.0);
        petals2.burst(new Vector3(POLE.x + 1.2, y - 0.8, POLE.z), 160, 2.0);
      }
      // Petals drift down slowly; balloons and pigeons go up.
      petals.update(dt * 0.35, 0);
      petals2.update(dt * 0.35, 0);
      if (t > 5.4 && t < 6.2) pigeons.burst(new Vector3((Math.random() - 0.5) * 20, 1.5, 4), 2, 7);
      pigeons.update(dt * 0.6, 0);
      balloons.forEach((b, k) => {
        const s = Math.max(0, t - 5.5 - (k % 5) * 0.15);
        b.position.y = s > 0 ? 1.6 + s * (1.2 + (k % 3) * 0.25) : -50;
        b.position.x = -12 + (k % 8) * 2.4 + Math.sin(t * 1.4 + k) * 0.4;
      });
      troops.forEach((f) => (f.right.rotation.x = -0.25 - 0.5 * smooth(5.6, 6.0, t)));
      band.forEach((f, k) => {
        if (k % 4 === 0) f.left.rotation.x = f.right.rotation.x = -0.9 - 0.4 * Math.max(0, Math.sin(t * 9 + k));
        else f.right.rotation.x = -1.4 + 0.08 * Math.sin(t * 6 + k);
      });
      for (const { f, k } of people) {
        const cheer = smooth(5.2, 5.9, t);
        f.right.rotation.x = -0.2 - 2.6 * cheer * (0.75 + 0.25 * Math.sin(t * 5 + k));
        f.left.rotation.x = -0.2 - (k % 3 ? 2.4 * cheer : 0.2);
        f.group.position.y = cheer * Math.abs(Math.sin(t * 6 + k)) * 0.08;
      }
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------ Chandrayaan-3

/** 23 August 2023: Vikram lands near the lunar south pole and Pragyan rolls out; cheers in mission control. */
function chandrayaan(aspect: number): EventScene {
  const scene = new Scene();
  // A black sky of stars (not a scene sky, so no clouds or gulls are added on the Moon).
  scene.add(new Mesh(new SphereGeometry(520, 24, 16), new MeshBasicMaterial({ color: '#03040a', side: BackSide, fog: false })));
  const starPos = new Float32Array(1500 * 3);
  for (let i = 0; i < 1500; i++) {
    const v = new Vector3().randomDirection();
    if (v.y < 0.02) v.y = Math.abs(v.y) + 0.02;
    v.multiplyScalar(480);
    starPos.set([v.x, v.y, v.z], i * 3);
  }
  scene.add(new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(starPos, 3)), new PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, map: softDot(), transparent: true, depthWrite: false })));
  // The Earth, low over the horizon, half lit.
  const earth = new Group();
  earth.add(mesh(new SphereGeometry(9, 32, 20), new MeshStandardMaterial({ color: '#36AEBF', roughness: 0.5, emissive: '#0a2040', emissiveIntensity: 0.4 })));
  for (let k = 0; k < 16; k++) {
    const p = mesh(new SphereGeometry(1.1 + (k % 3) * 0.5, 12, 8), new MeshStandardMaterial({ color: k % 3 === 0 ? '#FFFFFF' : k % 3 === 1 ? '#A0BCAC' : '#E4CD9E', roughness: 0.7 }));
    p.position.setFromSphericalCoords(8.6, 0.4 + (k % 8) * 0.3, k * 2.4);
    p.lookAt(0, 0, 0);
    p.scale.set(1, 1, 0.3);
    earth.add(p);
  }
  earth.position.set(-117, 48, -81);
  scene.add(earth);
  scene.add(new HemisphereLight('#8090b0', '#202020', 0.25));
  const sun = new DirectionalLight('#ffffff', 3.2);
  sun.position.set(60, 14, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 300 });
  scene.add(sun, sun.target);
  // The grey regolith: a studded baseplate with craters and boulders.
  scene.add(baseplate(300, '#A0A5A9'));
  for (const [x, z, r] of [[-8, -6, 2.4], [9, -12, 3.2], [-14, 6, 1.6], [14, 4, 1.2], [3, -22, 4.5], [-22, -18, 3.6], [24, -6, 2.2]]) {
    scene.add(mesh(new TorusGeometry(r, r * 0.16, 6, 28), plastic('#A0A5A9'), x, 0.05, z).rotateX(Math.PI / 2));
    scene.add(mesh(new CylinderGeometry(r * 0.9, r * 0.9, 0.04, 28), plastic('#6C6E68'), x, 0.02, z));
  }
  for (let k = 0; k < 26; k++) {
    const b = box(0.4 + (k % 4) * 0.25, 0.3 + (k % 3) * 0.2, 0.5 + (k % 5) * 0.2, k % 3 ? '#A0A5A9' : '#6C6E68', Math.sin(k * 7.3) * 26, 0, Math.cos(k * 3.1) * 22 - 6);
    b.rotation.y = k;
    if (Math.hypot(b.position.x, b.position.z) > 4.5) scene.add(b);
  }

  // Vikram: a gold-foil box on four legs, a solar panel, a ramp folded against one side.
  const lander = new Group();
  const foil = new MeshStandardMaterial({ color: '#F2CD37', metalness: 0.5, roughness: 0.35, emissive: '#6a4a00', emissiveIntensity: 0.25 });
  lander.add(mesh(new BoxGeometry(2.0, 1.3, 2.0), foil, 0, 1.55, 0));
  lander.add(box(2.06, 0.12, 2.06, '#FFFFFF', 0, 2.2, 0), box(2.06, 0.12, 2.06, '#FFFFFF', 0, 0.9, 0));
  lander.add(mesh(new CylinderGeometry(0.3, 0.42, 0.5, 14), plastic('#6C6E68'), 0, 0.65, 0));
  // A solar panel and the flag on the +x side; the hatch and its ramp on the +z side, toward us.
  lander.add(box(0.06, 1.0, 1.2, '#6074A1', 1.03, 1.0, -0.3));
  for (let k = 0; k < 3; k++) lander.add(box(0.07, 0.03, 1.2, '#A0A5A9', 1.04, 1.25 + k * 0.25, -0.3));
  lander.add(round(0.04, 0.6, '#A0A5A9', 0.6, 2.32, -0.5, 6), mesh(new SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#FFFFFF'), 0.6, 2.9, -0.5).rotateX(Math.PI));
  const flagD = bands(['#F8BB3D', '#FFFFFF', '#4b8a3c'], 0.45, 0.3);
  flagD.position.set(1.04, 1.9, 0.75);
  flagD.rotation.y = Math.PI / 2;
  lander.add(flagD);
  const legs: Group[] = [];
  const UPV = new Vector3(0, 1, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const g = new Group();
    g.position.set(x * 0.9, 1.05, z * 0.9);
    // A strut from the body's corner down and out to its footpad.
    const foot = new Vector3(x * 0.55, -1.05, z * 0.55);
    const strut = mesh(new CylinderGeometry(0.06, 0.06, 1, 6), plastic('#A0A5A9'));
    strut.position.copy(foot).multiplyScalar(0.5);
    strut.scale.y = foot.length();
    strut.quaternion.setFromUnitVectors(UPV, foot.clone().normalize());
    g.add(strut, round(0.28, 0.08, '#A0A5A9', foot.x, foot.y, foot.z, 12));
    lander.add(g);
    legs.push(g);
  }
  lander.add(box(0.8, 1.0, 0.02, '#1a1a1a', 0, 0.95, 1.005));
  const rampHinge = new Group();
  rampHinge.position.set(0, 0.9, 1.03);
  rampHinge.add(box(0.9, 1.3, 0.06, '#A0A5A9', 0, -1.3, 0), box(0.9, 0.04, 0.07, '#6C6E68', 0, -0.4, 0), box(0.9, 0.04, 0.07, '#6C6E68', 0, -0.9, 0));
  rampHinge.rotation.x = Math.PI;
  lander.add(rampHinge);
  // Pragyan faces +z, the way it will drive out.
  const rover = new Group();
  rover.add(box(0.6, 0.35, 0.8, '#F2CD37', 0, 0.22, 0), box(0.66, 0.04, 0.9, '#6074A1', 0, 0.62, 0), round(0.03, 0.4, '#A0A5A9', 0, 0.57, 0.3, 6), box(0.2, 0.1, 0.16, '#6C6E68', 0, 0.95, 0.3));
  const rWheels: Mesh[] = [];
  for (const z of [-0.3, 0, 0.3]) for (const x of [-0.36, 0.36]) {
    const w = mesh(new CylinderGeometry(0.12, 0.12, 0.1, 12), plastic('#6C6E68'), x, 0.12, z);
    w.rotation.z = Math.PI / 2;
    rover.add(w);
    rWheels.push(w);
  }
  scene.add(lander, rover);
  rover.visible = false;
  const plume = mesh(new ConeGeometry(0.4, 2.4, 16, 1, true), new MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false }), 0, -0.6, 0);
  plume.rotation.x = Math.PI;
  lander.add(plume);
  const dust = smoke(500, '#c8c8c8', 1.4);
  scene.add(dust.points);
  // Pragyan's tracks: little dark plates laid behind it.
  const tracks = new InstancedMesh(new BoxGeometry(0.1, 0.02, 0.12), plastic('#6C6E68'), 240);
  tracks.count = 0;
  scene.add(tracks);

  // Mission control in Bengaluru, far off in the same scene: rows of desks, a big screen, people.
  const room = new Group();
  room.position.set(0, 0, 300);
  scene.add(room);
  room.add(slab(24, 18, 0.2, '#6C6E68', 0, 0, 0), box(24, 8, 0.4, '#A0A5A9', 0, 0, -9), box(0.4, 8, 18, '#A0A5A9', -12, 0, 0), box(0.4, 8, 18, '#A0A5A9', 12, 0, 0), box(24, 8, 0.4, '#A0A5A9', 0, 0, 9), box(24, 0.4, 18, '#6C6E68', 0, 8, 0));
  const screenMat = glow('#1a2a4a');
  room.add(box(12, 4.6, 0.1, screenMat, 0, 2.2, -8.7));
  room.add(mesh(new CylinderGeometry(1.5, 1.5, 0.05, 28), glow('#c8c8c8'), -3, 4.5, -8.6).rotateX(Math.PI / 2), box(1.0, 0.7, 0.05, glow('#F2CD37'), 3, 4.0, -8.6));
  const big = box(6, 0.6, 0.05, glow('#4b8a3c'), 0, 2.6, -8.6);
  room.add(big);
  const staff: Fig[] = [];
  for (let r = 0; r < 3; r++) {
    room.add(box(16, 0.9, 1.0, '#FFFFFF', 0, 0.2 + r * 0.3, -3 + r * 3.2));
    for (let k = 0; k < 7; k++) {
      const x = -6.6 + k * 2.2;
      room.add(box(0.9, 0.6, 0.06, glow(k % 2 ? '#36AEBF' : '#DFEEA5'), x, 1.1 + r * 0.3, -3.2 + r * 3.2));
      const f = person(room, ['#FFFFFF', '#9FC3E9', '#FF698F', '#F8BB3D', '#DFEEA5'][(k + r) % 5], null, '#6C6E68', x, 0.2 + r * 0.3, -2.0 + r * 3.2, Math.PI);
      if ((k + r) % 3 === 0) {
        headwear(f, 'bun', '#2b2620');
        robe(f, ['#FF698F', '#AC78BA', '#F8BB3D'][k % 3]);
      } else headwear(f, 'hair', '#2b2620');
      staff.push(f);
    }
  }
  const roomLight = new PointLight('#fff6e8', 0, 60, 1.2);
  roomLight.position.set(0, 7, 300);
  scene.add(roomLight);

  const camera = new PerspectiveCamera(40, aspect, 0.1, 1200);
  const moonCam = camPath([
    [0, [9, 3.5, 12], [0, 6, 0]],
    [3.6, [7, 2.6, 9], [0, 1.6, 0]],
    [8.2, [5.6, 1.8, 6.4], [-0.6, 0.8, 2.6]],
  ]);
  const roomCam = camPath([
    [8.2, [0, 3.2, 307.5], [0, 1.6, 296]],
    [11.5, [-2, 3.8, 306], [0, 1.6, 294]],
  ]);
  const m = new Matrix4();
  let laid = 0;
  return {
    scene,
    camera,
    duration: 11.5,
    update(t, dt) {
      // The descent: slowing, a little drift, a hover, then down.
      const land = 3.6;
      const u = Math.min(1, t / land);
      const alt = t < land ? 11 * Math.pow(1 - u, 1.6) : 0;
      lander.position.set(0.8 * (1 - u) * (1 - u), alt, 0);
      lander.rotation.z = 0.08 * (1 - u) * Math.sin(t * 1.5);
      const burn = t < land + 0.15 ? 1 : 0;
      plume.visible = burn > 0;
      plume.scale.set(1, 0.8 + 0.3 * Math.sin(t * 40), 1);
      if (burn && alt < 4) dust.emit(new Vector3(0, 0.15, 0), 10, new Vector3((Math.random() - 0.5) * 8, 0.35, (Math.random() - 0.5) * 8), 1.2);
      // Touchdown: the legs give a little.
      const squash = t > land ? Math.exp(-(t - land) * 6) * Math.sin((t - land) * 18) * 0.05 : 0;
      legs.forEach((g) => (g.scale.y = 1 - Math.abs(squash)));
      dust.update(dt, 3.5);
      // The ramp swings out and down to the ground, and Pragyan rolls out and away.
      const ramp = smooth(4.3, 5.3, t);
      rampHinge.rotation.x = Math.PI + ramp * 2.337;
      const roll = smooth(5.4, 8.0, t);
      rover.visible = t > 5.0;
      const pts = [new Vector3(0, 0.93, 0.45), new Vector3(0, 0.93, 1.03), new Vector3(0, 0.03, 1.97), new Vector3(-1.8, 0, 6.2)];
      const lens = [0.58, 1.3, 4.6];
      let dist = roll * (lens[0] + lens[1] + lens[2]);
      let seg = 0;
      while (seg < 2 && dist > lens[seg]) dist -= lens[seg++];
      rover.position.copy(pts[seg]).lerp(pts[seg + 1], Math.min(1, dist / lens[seg]));
      rover.rotation.x = seg === 1 ? 0.765 * smooth(0, 0.3, dist) * (1 - smooth(lens[1] - 0.3, lens[1], dist)) : 0;
      rover.rotation.y = seg === 2 ? -0.4 * smooth(0, 1.0, dist) : 0;
      rWheels.forEach((w) => (w.rotation.x = roll * 30));
      if (seg === 2 && laid < 240) {
        const want = Math.floor((dist / lens[2]) * 120);
        while (laid / 2 < want && laid < 240) {
          const q = pts[2].clone().lerp(pts[3], laid / 2 / 120);
          const side = laid % 2 ? 0.36 : -0.36;
          m.makeTranslation(q.x + side * 0.92, 0.02, q.z + side * 0.39 - 0.4);
          tracks.setMatrixAt(laid, m);
          laid++;
        }
        tracks.count = laid;
        tracks.instanceMatrix.needsUpdate = true;
      }
      // Then the room in Bengaluru: everyone up, arms in the air.
      const inRoom = t >= 8.2;
      roomLight.intensity = inRoom ? 60 : 0;
      (big.material as MeshBasicMaterial).color.set(inRoom ? '#4b8a3c' : '#1a2a4a');
      staff.forEach((f, k) => {
        const c = smooth(8.4 + (k % 5) * 0.08, 9.0, t);
        f.right.rotation.x = -0.6 - 2.3 * c * (0.75 + 0.25 * Math.sin(t * 6 + k));
        f.left.rotation.x = -0.6 - (k % 2 ? 2.3 * c : 0.4 * c);
        f.group.position.y = 0.2 + Math.floor(k / 7) * 0.3 + c * Math.abs(Math.sin(t * 7 + k)) * 0.12;
      });
      if (inRoom) roomCam(camera, t);
      else moonCam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^mohenjo-daro$/i, build: greatBath, caption: 'The Great Bath, Mohenjo-daro · c. 2500 BC' },
  { test: /^the chola navy$/i, build: cholaNavy, caption: 'The Chola fleet sails for Srivijaya · c. 1025' },
  { test: /^the taj mahal$/i, build: tajMahal, caption: 'The Taj Mahal, Agra · 1632–1653' },
  { test: /^the salt march$/i, build: saltMarch, caption: 'Dandi · 6 April 1930' },
  { test: /^indian independence$/i, build: redFort, caption: 'The Red Fort, Delhi · August 1947' },
  { test: /^chandrayaan-3$/i, build: chandrayaan, caption: 'Near the Moon’s south pole · 23 August 2023' },
];
