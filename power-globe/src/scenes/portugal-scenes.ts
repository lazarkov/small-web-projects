import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

import {
  bands,
  box,
  breathe,
  caravel,
  cheer,
  fireworks,
  flagPole,
  follow,
  glow,
  gold,
  light,
  Panes,
  person,
  ride,
  roof,
  round,
  slab,
  solid,
  spots,
  tree,
  type Fig,
} from './france-scenes';
import { brick, brickShip, mesh, PLATE, plastic, sky, smoke, smooth, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The history of Portugal in toy bricks: Prince Henry's caravels leaving the
 * Algarve, Vasco da Gama's ships at Calicut, Pombal's Lisbon rising after the
 * earthquake, carnations in the rifles of 25 April 1974, and Expo 98.
 */

/** A camera key: [time, x, y, z]. */
type Key = [number, number, number, number];
/** Ease through a list of keys: smoothstep between each pair. */
function keyed(keys: Key[], t: number): Vector3 {
  if (t <= keys[0][0]) return new Vector3(keys[0][1], keys[0][2], keys[0][3]);
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1, z1] = keys[i];
    const [t0, x0, y0, z0] = keys[i - 1];
    if (t <= t1) {
      const u = smooth(t0, t1, t);
      return new Vector3(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u);
    }
  }
  const k = keys[keys.length - 1];
  return new Vector3(k[1], k[2], k[3]);
}

/** A palm: a leaning trunk of round bricks and a crown of drooping fronds. */
function palm(h = 4, lean = 0.15, seed = 0): Group {
  const g = new Group();
  const trunk = new Group();
  trunk.rotation.z = lean;
  for (let i = 0; i < Math.round(h / 0.4); i++) trunk.add(round(0.17 - i * 0.004, 0.4, i % 2 ? '#AA7D55' : '#8a6040', 0, i * 0.4, 0, 10));
  const top = new Group();
  top.position.y = h;
  for (let k = 0; k < 7; k++) {
    const frond = new Group();
    frond.rotation.y = (k / 7) * Math.PI * 2 + seed;
    const leaf = box(0.32, 0.06, 1.7, k % 2 ? '#4b8a3c' : '#5a9a44', 0, 0, 0.85);
    leaf.rotation.x = 0.45;
    frond.add(leaf);
    top.add(frond);
  }
  top.add(mesh(new SphereGeometry(0.14, 8, 6), plastic('#AA7D55'), 0.1, -0.1, 0), mesh(new SphereGeometry(0.14, 8, 6), plastic('#AA7D55'), -0.1, -0.12, 0.08));
  trunk.add(top);
  g.add(trunk);
  return solid(g, 'palm', -0.3, 0.3, -0.3, 0.3, 0, h);
}

/** A sack (of pepper, of cinnamon): a soft brick with a tied neck. */
function sack(parent: Object3D, x: number, y: number, z: number, color = '#E4CD9E'): void {
  parent.add(box(0.5, 0.55, 0.4, color, x, y, z), round(0.1, 0.12, color, x, y + 0.55, z, 8));
}

/** A rowing boat, bow toward +x, with `oars` pairs that can sweep; `seats` along its length for rowers. */
function longboat(color = '#8a5a32', oars = 3) {
  const g = new Group();
  g.add(box(3.6, 0.4, 1.3, color, 0, 0, 0), box(0.8, 0.4, 0.8, color, 2.1, 0, 0), box(3.7, 0.1, 1.4, '#5c3a21', 0, 0.4, 0));
  g.add(box(3.2, 0.06, 1.1, '#b08a5a', 0, 0.32, 0));
  const sweeps: Group[] = [];
  for (let i = 0; i < oars; i++) {
    for (const s of [-1, 1]) {
      const p = new Group();
      p.position.set(-1.0 + i * 0.9, 0.48, s * 0.68);
      const oar = box(0.06, 0.06, 1.8, '#E4CD9E', 0, 0, s * 0.8);
      oar.rotation.x = s * 0.45;
      p.add(oar);
      g.add(p);
      sweeps.push(p);
    }
  }
  return { group: solid(g, 'boat', -1.9, 2.6, -0.7, 0.7, 0, 1.6), sweeps };
}

// ------------------------------------------------------ Henry the Navigator

function navigator(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF1DA', 60, 260);
  light(scene, '#fff4e2', '#c9a070', 1.1, 2.1, [30, 40, 25]);
  const sea = water(300, '#36AEBF', 0.22, 90, true);
  scene.add(sea.mesh);
  // The beach and yard at Lagos, the coast running back, the Sagres headland far out.
  scene.add(slab(44, 60, 0.5, '#E4CD9E', -23, 0, -6));
  scene.add(slab(14, 50, 1.4, '#F8BB3D', -38, 0.5, -10), slab(10, 46, 1.4, '#AA7D55', -40, 1.9, -12));
  // The headland of Sagres: ochre cliffs, a low fort wall on top.
  const cape = new Group();
  cape.add(slab(30, 12, 5, '#F8BB3D', 0, 0, 0), slab(26, 9, 1.2, '#DFEEA5', -1, 5, 0));
  for (let k = 0; k < 9; k++) cape.add(brick(3, 2, 6, '#E4CD9E').translateX(-10 + k * 2.6).translateY(6.2).translateZ(3));
  cape.add(box(3, 4, 3, '#E4CD9E', 9, 6.2, 0), roof(3.2, 3.2, 1.2, '#FF698F', 9, 10.2, 0));
  cape.position.set(10, -0.4, -70);
  scene.add(cape);
  // The slipway: a ramp of planks from the yard down into the water.
  const SX0 = -10;
  const SX1 = 6;
  const SY0 = 2.2;
  const SY1 = -0.8;
  const slope = (SY1 - SY0) / (SX1 - SX0);
  const slipY = (x: number) => SY0 + (x - SX0) * slope;
  const ramp = new Group();
  const L = Math.hypot(SX1 - SX0, SY1 - SY0);
  ramp.add(box(L, 0.24, 2.6, '#AA7D55', 0, -0.24, 0));
  for (let k = 0; k < 14; k++) ramp.add(box(0.2, 0.1, 3.2, '#5c3a21', -L / 2 + 0.6 + k * (L / 14), 0, 0));
  ramp.position.set((SX0 + SX1) / 2, (SY0 + SY1) / 2, 0);
  ramp.rotation.z = Math.atan(slope);
  scene.add(ramp);
  // Under the top of the ramp, a timber trestle down to the beach.
  for (const x of [-9.5, -7, -4.5, -2]) for (const z of [-1, 1]) scene.add(box(0.3, slipY(x) - 0.5, 0.3, '#5c3a21', x, 0.5, z));

  const ship = caravel({ rig: ['lateen', 'lateen'], len: 12, flag: ['#FFFFFF', '#24305e', '#FFFFFF'] });
  scene.add(ship.group);
  // The crew on deck, waving to the shore.
  const crew: Fig[] = [];
  for (const [x, z] of [[-1.5, 1.0], [0.8, -1.0], [2.2, 0.8], [-3.5, -0.4]]) crew.push(person(ship.group, ['#FFFFFF', '#6074A1', '#AA7D55', '#c8102e'][crew.length], crew.length === 3 ? '#c8102e' : null, '#6C6E68', x, x < -3 ? 0.3 + 18 * PLATE : ship.deck, z, Math.PI / 2 + 1.2));

  // Shipwrights by the ramp: two with mallets at the chocks, others watching.
  const wrights: Fig[] = [];
  for (const [x, z, ry] of [[-3.6, 2.4, Math.PI], [-6.4, 2.4, Math.PI], [-2.2, -3.4, 0], [-5.5, 3.9, Math.PI - 0.3], [-7.5, -3.5, 0.4], [-1.8, 3.6, -2.6]] as [number, number, number][]) {
    const f = person(scene, ['#E4CD9E', '#FFFFFF', '#AA7D55', '#6074A1', '#E4CD9E', '#A0BCAC'][wrights.length], wrights.length % 2 ? '#AA7D55' : null, '#6C6E68', x, 0.5, z, ry);
    if (wrights.length < 2) f.right.add(box(0.06, 0.5, 0.06, '#5c3a21', 0.07, -0.5, 0.05), box(0.24, 0.18, 0.18, '#8a5a32', 0.07, -0.8, 0.05));
    wrights.push(f);
  }
  // Timber, a saw-horse and coils of rope in the yard.
  for (let k = 0; k < 5; k++) scene.add(box(4, 0.3, 0.3, '#AA7D55', -9, 0.5 + (k % 3) * 0.3, 6 + Math.floor(k / 2) * 0.35 + (k % 2) * 0.1));
  scene.add(solid(new Object3D(), 'timber', -11, -7, 5.8, 7.2, 0, 1.4));
  for (const [x, z] of [[-4.5, 6.5], [-3.6, 6.9]]) scene.add(mesh(new TorusGeometry(0.32, 0.12, 6, 14), plastic('#E4CD9E'), x, 0.62, z).rotateX(Math.PI / 2));

  // The prince and his navigators at a chart table on the rise behind.
  scene.add(slab(8, 6, 0.8, '#E4CD9E', -10, 0.5, -9));
  const TY = 1.3;
  const table = new Group();
  table.add(box(2.2, 0.08, 1.2, '#AA7D55', 0, 0.85, 0));
  for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) table.add(box(0.1, 0.85, 0.1, '#5c3a21', x, 0, z));
  // The chart: parchment, the coast of Africa running south, a compass rose.
  table.add(box(1.7, 0.02, 0.95, '#F6D7B3', 0, 0.93, 0), box(0.12, 0.02, 0.7, '#4b8a3c', -0.3, 0.95, 0.05), box(0.3, 0.02, 0.15, '#4b8a3c', -0.5, 0.95, -0.25), box(0.04, 0.02, 0.6, '#9FC3E9', 0.3, 0.95, 0), box(0.6, 0.02, 0.04, '#9FC3E9', 0.3, 0.95, 0));
  table.position.set(-10, TY, -9.5);
  scene.add(solid(table, 'chart table', -1.1, 1.1, -0.6, 0.6, 0, 1));
  const henry = person(scene, '#2b2620', '#2b2620', '#2b2620', -10, TY, -8.4, Math.PI);
  henry.group.add(box(0.5, 0.2, 0.34, '#2b2620', 0, 1.62, 0)); // the broad chaperon
  const navs: Fig[] = [];
  for (const [x, z, ry, c] of [[-11.6, -9.6, Math.PI / 2, '#6074A1'], [-8.4, -9.6, -Math.PI / 2, '#c8102e'], [-10.4, -10.8, 0, '#FFFFFF'], [-8.9, -8.2, Math.PI + 0.6, '#A0BCAC']] as [number, number, number, string][]) {
    navs.push(person(scene, c, navs.length === 2 ? '#c8102e' : '#3a3530', '#3a3530', x, TY, z, ry));
  }
  // An astrolabe in one navigator's raised hand.
  const astro = new Group();
  astro.add(mesh(new TorusGeometry(0.18, 0.03, 6, 18), gold()), box(0.34, 0.03, 0.03, '#f5c542', 0, 0, 0));
  astro.position.set(0.07, -0.62, 0.05);
  navs[3].right.add(astro);
  // A brazier of pitch on a stand, a cross banner of the Order of Christ.
  const banner = new Group();
  banner.add(box(0.9, 1.1, 0.05, '#FFFFFF', 0.45, -0.55, 0), box(0.18, 0.8, 0.07, '#c8102e', 0.45, -0.95, 0), box(0.7, 0.18, 0.07, '#c8102e', 0.45, -0.55, 0));
  const pole = flagPole(banner, 3.4, '#5c3a21');
  pole.position.set(-12.6, TY, -10.8);
  scene.add(pole);
  for (let k = 0; k < 6; k++) scene.add(tree(0.8 + (k % 3) * 0.2, ['#5a9a44', '#4b8a3c', '#A0BCAC']).translateX(-20 - (k % 3) * 2.5).translateY(0.5).translateZ(-14 + Math.floor(k / 3) * 8));
  // Fishing boats at anchor in the bay, and a second caravel already out.
  const other = caravel({ rig: ['lateen', 'lateen', 'lateen'], len: 13 });
  scene.add(other.group);
  const boats = [0, 1, 2].map(() => {
    const b = longboat(['#6074A1', '#c8102e', '#F2CD37'][0], 0);
    scene.add(b.group);
    return b.group;
  });

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const CAM: Key[] = [[0, -16, 4.2, -14], [2.8, -17, 5, 2], [5.5, 6, 6, 15], [12, 16, 6.5, 16]];
  const LOOK: Key[] = [[0, -9.5, 2.2, -8], [2.8, -6, 2.5, -2], [5.5, -3, 2.5, 0], [12, 0, 3, -3]];
  const shipX = (t: number) => {
    const u = Math.max(0, t - 4.4);
    const a = 0.8;
    const u1 = Math.sqrt(9 / a);
    if (u < u1) return -4.5 + a * u * u;
    const v = 2 * a * u1;
    const w = u - u1;
    return 4.5 + (v / 1.3) * (1 - Math.exp(-1.3 * w)) + 1.6 * Math.log(1 + Math.exp(w - 2.2));
  };
  return {
    scene,
    camera,
    duration: 12,
    update(t) {
      sea.update(t);
      const x = shipX(t);
      const onWater = smooth(3.0, 5.5, x);
      const slipPose = new Object3D();
      slipPose.position.set(x, slipY(x) - 0.3 + 0.24, 0);
      slipPose.rotation.set(0, 0, Math.atan(slope));
      const float = new Object3D();
      ride(float, sea, x, 0, t, 0, 0.75, 10);
      ship.group.position.lerpVectors(slipPose.position, float.position, onWater);
      ship.group.quaternion.slerpQuaternions(slipPose.quaternion, float.quaternion, onWater);
      breathe(ship.sails, t);
      ride(other.group, sea, 26 + t * 0.9, -26, t, 0.25, 0.75, 10);
      boats.forEach((b, k) => ride(b, sea, 14 + k * 6, 14 + k * 4, t, 1 + k, 0.2, 3));
      // The mallets knock out the last chocks, then everyone waves.
      const go = smooth(4.4, 4.8, t);
      wrights.forEach((f, k) => {
        if (k < 2 && t < 4.4) {
          f.right.rotation.x = -1.2 - 0.9 * Math.max(0, Math.sin(t * 6 + k * 2));
          f.left.rotation.x = -0.3;
        } else cheer(f, t, k, go);
      });
      crew.forEach((f, k) => cheer(f, t, k + 2, smooth(6, 7, t)));
      // At the chart: Henry points along the coast; the navigator sights the sun.
      henry.right.rotation.x = -1.0 - 0.25 * Math.sin(t * 1.3);
      henry.group.rotation.y = Math.PI + 0.6 * smooth(5, 6.5, t);
      navs[0].right.rotation.x = -0.9 + 0.2 * Math.sin(t * 1.7);
      navs[1].left.rotation.x = -0.6 - 0.2 * Math.sin(t * 2.1);
      navs[3].right.rotation.x = -2.3 + 0.08 * Math.sin(t * 2);
      (pole.children[2] as Group).rotation.y = Math.sin(t * 1.6) * 0.25;
      // From the prince at his chart, down to the ramp, then out with the ship.
      camera.position.copy(keyed(CAM, t));
      camera.lookAt(keyed(LOOK, t).add(new Vector3(Math.max(0, x + 4.5) * smooth(6, 9, t) * 0.7, 0, 0)));
    },
  };
}


// ------------------------------------------------------------------ Calicut

/** A brick elephant facing +z; its trunk and ears are returned to swing. */
function elephant() {
  const g = new Group();
  const grey = plastic('#A0A5A9');
  g.add(box(1.4, 1.3, 2.4, grey, 0, 1.2, 0));
  const legs: Group[] = [];
  for (const [x, z] of [[-0.45, 0.8], [0.45, 0.8], [-0.45, -0.8], [0.45, -0.8]]) {
    const p = new Group();
    p.position.set(x, 1.3, z);
    p.add(round(0.28, 1.3, grey, 0, -1.3, 0, 12));
    g.add(p);
    legs.push(p);
  }
  const head = new Group();
  head.position.set(0, 2.2, 1.3);
  head.add(box(1.0, 1.0, 0.9, grey, 0, -0.6, 0.2));
  const ears = [-1, 1].map((s) => {
    const e = new Group();
    e.position.set(s * 0.5, -0.1, 0.1);
    e.add(box(0.7, 0.9, 0.08, '#6C6E68', s * 0.35, -0.6, 0));
    head.add(e);
    return e;
  });
  const trunk: Group[] = [];
  let parent: Object3D = head;
  for (let i = 0; i < 4; i++) {
    const seg = new Group();
    seg.position.set(0, i === 0 ? -0.75 : -0.32, i === 0 ? 0.6 : 0);
    seg.add(round(0.17 - i * 0.025, 0.34, grey, 0, -0.34, 0, 10));
    parent.add(seg);
    trunk.push(seg);
    parent = seg;
  }
  for (const s of [-1, 1]) head.add(mesh(new ConeGeometry(0.07, 0.5, 8), plastic('#FFFFFF'), s * 0.3, -0.95, 0.75).rotateX(Math.PI / 2 + 0.4));
  g.add(head);
  // A red and gold saddle cloth.
  g.add(box(1.46, 0.7, 1.2, '#c8102e', 0, 1.9, -0.1), box(1.48, 0.12, 1.22, '#F2CD37', 0, 1.9, -0.1));
  return { group: solid(g, 'elephant', -0.75, 0.75, -1.25, 2.4, 0, 3), trunk, ears, legs, head };
}

function calicut(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFE9C8', 60, 260);
  light(scene, '#fff4e2', '#c9a070', 1.1, 2.2, [40, 45, 20], '#ffe9c8');
  const sea = water(300, '#36AEBF', 0.3, 90, true);
  scene.add(sea.mesh);
  // The beach, the coconut groves behind it, the town's tiled roofs among the palms.
  scene.add(slab(44, 70, 0.4, '#E4CD9E', -22, 0, 0), slab(30, 70, 0.5, '#DFEEA5', -29, 0.4, 0));
  const palms: Group[] = [];
  for (const [x, z, h, l] of [[-3.5, -9, 5, 0.25], [-4.5, 7, 4.4, 0.3], [-9, 11, 5.2, -0.1], [-11, -14, 4.6, 0.12], [-16, 3, 5.4, 0.05], [-18, -6, 5, -0.1], [-15, 12, 4.8, 0.15], [-6, -16, 4.2, 0.3], [-21, -12, 5.6, 0.05], [-22, 9, 5.2, -0.1], [-26, -2, 5, 0.1], [-5, 15, 4.8, 0.25]]) {
    const p = palm(h, l, x);
    p.position.set(x, x < -14 ? 0.9 : 0.4, z);
    p.rotation.y = Math.atan2(z, x) + Math.PI;
    scene.add(p);
    palms.push(p);
  }
  for (const [x, z, w, d] of [[-24, -9, 5, 4], [-25, 6, 6, 4], [-30, -1, 6, 5], [-33, 12, 5, 4], [-32, -14, 6, 4]]) {
    const hse = new Group();
    hse.add(box(w, 2.0, d, '#F6D7B3', 0, 0, 0), roof(w + 1.2, d + 1.4, 1.6, '#AA7D55', 0, 2.0, 0), box(0.9, 1.4, 0.06, '#5c3a21', 0, 0, d / 2 + 0.02));
    hse.position.set(x, 0.9, z);
    hse.rotation.y = Math.PI / 2;
    scene.add(hse);
  }
  // A temple with a stepped copper roof.
  const temple = new Group();
  temple.add(box(5, 2.4, 5, '#FFFFFF', 0, 0, 0), roof(5.6, 5.8, 1.3, '#A0BCAC', 0, 2.4, 0), box(3.2, 1.2, 3.2, '#FFFFFF', 0, 3.2, 0), roof(3.8, 3.8, 1.2, '#A0BCAC', 0, 4.4, 0), mesh(new ConeGeometry(0.15, 0.8, 8), gold(), 0, 5.9));
  temple.position.set(-38, 0.9, 3);
  scene.add(temple);

  // The two naus at anchor off the beach, and Coelho's caravel.
  const naus = [
    { s: caravel({ rig: ['square', 'square', 'lateen'], len: 16, flag: ['#FFFFFF', '#24305e', '#FFFFFF'] }), x: 26, z: -9, yaw: 2.7 },
    { s: caravel({ rig: ['square', 'square', 'lateen'], len: 16, hull: '#5c3a21' }), x: 36, z: 2, yaw: 2.9 },
    { s: caravel({ rig: ['lateen', 'lateen'], len: 12 }), x: 44, z: -16, yaw: 2.6 },
  ];
  for (const n of naus) scene.add(n.s.group);
  for (const n of naus.slice(0, 2)) for (const [x, z] of [[-2, 1.2], [1.5, -1.0], [3, 1.0]]) person(n.s.group, '#FFFFFF', '#c8102e', '#6C6E68', x, n.s.deck, z, Math.PI / 2 + 0.9);

  // The longboat, rowed in to the beach with da Gama standing in the bow.
  const lb = longboat('#8a5a32', 3);
  scene.add(lb.group);
  const rowers: Fig[] = [];
  for (let i = 0; i < 3; i++) for (const zz of [-0.32, 0.32]) {
    const f = person(lb.group, ['#FFFFFF', '#6074A1', '#E4CD9E'][i], '#c8102e', '#6C6E68', -1.25 + i * 0.9, -0.05, zz, -Math.PI / 2);
    rowers.push(f);
  }
  const gama = person(lb.group, '#c8102e', '#2b2620', '#2b2620', 1.9, 0.38, 0, Math.PI / 2);
  gama.group.add(box(0.5, 0.55, 0.06, '#c8102e', 0, 0.62, -0.15)); // his cloak
  const banner = new Group();
  banner.add(box(0.8, 0.6, 0.04, '#FFFFFF', 0.4, -0.3, 0), box(0.14, 0.44, 0.06, '#c8102e', 0.4, -0.3, 0), box(0.44, 0.14, 0.06, '#c8102e', 0.4, -0.3, 0));
  const bpole = flagPole(banner, 2.6, '#5c3a21');
  bpole.position.set(-1.7, 0.38, 0);
  lb.group.add(bpole);

  // On the beach: the Zamorin's envoys under a parasol, merchants with pepper and cloth, an elephant.
  const envoys: Fig[] = [];
  for (const [x, z, c] of [[-2.2, 0.4, '#FFFFFF'], [-2.8, -0.9, '#F2CD37'], [-2.9, 1.6, '#FFFFFF'], [-3.6, 0.3, '#FFFFFF']] as [number, number, string][]) {
    const f = person(scene, c, c === '#F2CD37' ? '#c8102e' : '#FFFFFF', '#FFFFFF', x, 0.4, z, Math.PI / 2);
    envoys.push(f);
  }
  envoys[1].group.add(box(0.5, 0.06, 0.5, gold(), 0, 1.7, 0));
  const parasol = new Group();
  parasol.add(round(0.04, 2.6, '#5c3a21', 0, 0, 0, 6), mesh(new ConeGeometry(1.0, 0.45, 12), plastic('#c8102e'), 0, 2.75), round(1.02, 0.08, '#F2CD37', 0, 2.5, 0, 12));
  parasol.position.set(-3.3, 0.4, -0.5);
  scene.add(solid(parasol, 'parasol', -0.06, 0.06, -0.06, 0.06, 0, 2.6));
  const traders: Fig[] = [];
  for (const [x, z] of spots(16, -12, -5, -10, 10, 7, 1.2)) {
    if (Math.abs(z) < 3 && x > -6) continue;
    if (Math.hypot(x + 9.6, z - 5.2) < 3) continue;
    traders.push(person(scene, ['#FFFFFF', '#F8BB3D', '#E4CD9E', '#FFFFFF', '#c8102e'][traders.length % 5], traders.length % 3 ? null : '#FFFFFF', traders.length % 2 ? '#FFFFFF' : '#E4CD9E', x, 0.4, z, Math.PI / 2 + Math.sin(x * 3) * 0.6));
  }
  for (const [x, z, c] of [[-6, -4.6, '#E4CD9E'], [-6.6, -4.6, '#3a3530'], [-6.3, -5.3, '#F8BB3D'], [-7, -5.3, '#E4CD9E'], [-6, 5.2, '#AA7D55'], [-6.7, 5.4, '#3a3530']] as [number, number, string][]) sack(scene, x, 0.4, z, c);
  scene.add(solid(new Object3D(), 'sacks', -7.3, -5.7, -5.6, -4.3, 0, 0.7), solid(new Object3D(), 'sacks', -7, -5.7, 4.9, 5.7, 0, 0.7));
  // A cloth stall.
  const stall = new Group();
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) stall.add(round(0.05, 1.9, '#5c3a21', x, 0, z, 6));
  stall.add(box(2.3, 0.1, 1.5, '#F8BB3D', 0, 1.9, 0), box(2.0, 0.6, 1.0, '#AA7D55', 0, 0, 0));
  for (let k = 0; k < 4; k++) stall.add(box(0.4, 0.1 + k * 0.02, 0.8, ['#c8102e', '#F2CD37', '#36AEBF', '#FFFFFF'][k], -0.7 + k * 0.45, 0.6, 0));
  stall.position.set(-9, 0.4, -7.5);
  scene.add(solid(stall, 'stall', -1.15, 1.15, -0.75, 0.75, 0, 2));
  const ele = elephant();
  ele.group.position.set(-9.6, 0.4, 5.2);
  ele.group.rotation.y = 2.2;
  scene.add(ele.group);
  const mahout = person(scene, '#FFFFFF', '#FFFFFF', '#FFFFFF', 0, 0, 0, 0);
  ele.group.remove(mahout.group);
  scene.remove(mahout.group);
  mahout.group.position.set(0, 2.55, 0.6);
  for (const m of mahout.group.children.slice(0, 2)) m.visible = false;
  ele.group.add(mahout.group);
  // Fishing canoes drawn up on the sand.
  for (const [x, z, r] of [[-1.5, -6, 0.3], [-1.8, 8, -0.2]]) {
    const c = new Group();
    c.add(box(3.4, 0.4, 0.7, '#5c3a21', 0, 0, 0), box(3.0, 0.06, 0.5, '#AA7D55', 0, 0.36, 0));
    c.position.set(x, 0.4, z);
    c.rotation.y = r;
    scene.add(solid(c, 'canoe', -1.7, 1.7, -0.35, 0.35, 0, 0.5));
  }
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const CAM: Key[] = [[0, 44, 9, 16], [6, 16, 5, 10], [12, 5, 3.4, 9]];
  const LOOK: Key[] = [[0, 18, 3, -6], [6, 3, 1.8, -1], [12, -4, 1.8, -1]];
  // The boat comes in on strokes, slowing as the bow grounds on the sand.
  const boatX = (t: number) => 2.6 + 14.5 * Math.exp(-0.32 * t) - 14.5 * Math.exp(-0.32 * 12) * (t / 12);
  return {
    scene,
    camera,
    duration: 12,
    update(t) {
      sea.update(t);
      for (const n of naus) ride(n.s.group, sea, n.x, n.z, t, n.yaw, 0.85, 12);
      const bx = boatX(t);
      const landed = smooth(8.5, 10, t);
      ride(lb.group, sea, bx, 0, t, Math.PI, 0.05 * (1 - landed), 3);
      lb.group.position.y = lb.group.position.y * (1 - landed) + 0.42 * landed;
      // Oars: pull, lift, return - in time, until the boat grounds.
      const row = 1 - landed;
      const ph = t * 3.2;
      lb.sweeps.forEach((p) => {
        const side = Math.sign(p.position.z);
        p.rotation.y = side * Math.sin(ph) * 0.55 * row;
        p.rotation.x = side * (Math.cos(ph) > 0 ? 0.0 : -0.12) * row;
      });
      rowers.forEach((f) => {
        f.left.rotation.x = f.right.rotation.x = -1.3 + Math.sin(ph) * 0.45 * row;
      });
      gama.right.rotation.x = -0.3 - 2.0 * smooth(9, 10, t);
      // The envoys bow and raise their hands in greeting as the boat comes in.
      envoys.forEach((f, k) => {
        const g = smooth(8.5 + k * 0.2, 9.5 + k * 0.2, t);
        f.right.rotation.x = -0.2 - 1.6 * g;
        f.left.rotation.x = -0.2 - 1.6 * g * (k % 2);
      });
      traders.forEach((f, k) => {
        f.group.rotation.y = turn2(f.group.rotation.y, Math.atan2(bx - f.group.position.x, -f.group.position.z), 0.04);
        f.right.rotation.x = -0.3 - 0.5 * Math.max(0, Math.sin(t * 2 + k)) * smooth(4, 6, t);
      });
      palms.forEach((p, k) => (p.children[0].rotation.x = Math.sin(t * 0.9 + k) * 0.025));
      ele.trunk.forEach((s, i) => (s.rotation.x = 0.18 * Math.sin(t * 1.4 - i * 0.5) + 0.12));
      ele.ears.forEach((e, i) => (e.rotation.y = (i ? -1 : 1) * 0.3 * Math.max(0, Math.sin(t * 2.2))));
      (bpole.children[2] as Group).rotation.y = Math.sin(t * 2) * 0.25;
      camera.position.copy(keyed(CAM, t));
      camera.lookAt(keyed(LOOK, t));
    },
  };
}

/** Ease angle `a` toward `b` by `w`, the short way round. */
function turn2(a: number, b: number, w: number): number {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * w;
}


// ------------------------------------------------------------ the Pombaline Baixa

const FLOOR = 1.5;

/**
 * A finished Pombaline block, `w` along x and `d` along z, its street face
 * toward `face` (+1: +x, -1: -x): an arcaded ground floor of shops, three
 * storeys of identical windows with iron balconies on the first, a cornice
 * and a tiled mansard roof with dormers.
 */
function pombaline(w: number, d: number, color: string, face: 1 | -1, arcade = false): Group {
  const g = new Group();
  const H = FLOOR * 4;
  g.add(box(w, H, d, color, 0, 0, 0), box(w + 0.16, 0.18, d + 0.16, '#FFFFFF', 0, H, 0), box(w + 0.1, 0.12, d + 0.1, '#FFFFFF', 0, FLOOR, 0));
  g.add(roof(d, w, 1.3, '#FF698F', 0, H + 0.18, 0).rotateY(Math.PI / 2));
  const panes = new Panes();
  const frames = new Panes();
  const x = face * (w / 2 + 0.02);
  const n = Math.max(2, Math.floor(d / 1.1));
  const dz = d / n;
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + dz * (i + 0.5);
    for (let f = 1; f < 4; f++) {
      panes.add(x, FLOOR * f + 0.75, z, 0.5, 0.85, Math.PI / 2);
      frames.add(x, FLOOR * f + 0.75, z, 0.66, 1.0, Math.PI / 2, 0.03);
    }
    if (arcade) {
      panes.add(x, 0.65, z, 0.7, 1.3, Math.PI / 2);
      frames.add(x, 0.65, z, 0.86, 1.42, Math.PI / 2, 0.03);
    } else panes.add(x, 0.6, z, 0.6, 1.1, Math.PI / 2);
    g.add(box(0.2, 0.06, 0.7, '#3a3530', x + face * 0.1, FLOOR + 0.08, z)); // balcony
    g.add(box(0.4, 0.5, 0.36, '#FF698F', face * (w / 2 - 0.1), H + 0.35, z).translateX(-face * 0.25)); // dormer
  }
  g.add(frames.build(plastic('#FFFFFF')), panes.build(plastic('#6074A1')));
  return solid(g, 'building', -w / 2, w / 2, -d / 2, d / 2, 0, H + 1.5);
}

/**
 * A block going up: the gaiola - the timber cage of posts, beams and
 * St Andrew's crosses that held the masonry together in an earthquake - and
 * the walls rising around it storey by storey. Returns a function that shows
 * `built` storeys (fractional: the top one part-way up).
 */
function gaiolaBlock(w: number, d: number, color: string, face: 1 | -1) {
  const g = new Group();
  const wood = plastic('#AA7D55');
  const rod = new CylinderGeometry(0.05, 0.05, 1, 6);
  const beam = (a: Vector3, b: Vector3) => {
    const m = mesh(rod, wood);
    const dir = b.clone().sub(a);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.scale.set(1, dir.length(), 1);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    g.add(m);
  };
  const nx = Math.round(w / 1.2);
  const nz = Math.round(d / 1.2);
  const xs = Array.from({ length: nx + 1 }, (_, i) => -w / 2 + (i * w) / nx);
  const zs = Array.from({ length: nz + 1 }, (_, i) => -d / 2 + (i * d) / nz);
  for (let f = 0; f < 4; f++) {
    const y0 = f * FLOOR;
    const y1 = y0 + FLOOR;
    // Around the four walls: posts, a beam at each floor, crosses in the panels.
    const ring: [number, number][] = [
      ...xs.map((x) => [x, -d / 2] as [number, number]),
      ...zs.slice(1).map((z) => [w / 2, z] as [number, number]),
      ...xs.slice(0, -1).reverse().map((x) => [x, d / 2] as [number, number]),
      ...zs.slice(1, -1).reverse().map((z) => [-w / 2, z] as [number, number]),
    ];
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[(i + 1) % ring.length];
      beam(new Vector3(ax, y0, az), new Vector3(ax, y1, az));
      beam(new Vector3(ax, y1, az), new Vector3(bx, y1, bz));
      beam(new Vector3(ax, y0, az), new Vector3(bx, y1, bz));
      beam(new Vector3(bx, y0, bz), new Vector3(ax, y1, az));
    }
  }
  // The masonry walls, one per storey per side, hidden until they are laid.
  const walls: Mesh[][] = [];
  const winM = plastic('#3a3530');
  for (let f = 0; f < 4; f++) {
    const y = f * FLOOR;
    const list: Mesh[] = [];
    for (const [ww, dd, x, z] of [[w, 0.2, 0, -d / 2], [w, 0.2, 0, d / 2], [0.2, d, w / 2, 0], [0.2, d, -w / 2, 0]] as [number, number, number, number][]) {
      const m = box(ww + 0.02, FLOOR, dd + 0.02, color, x, 0, z);
      m.geometry.translate(0, FLOOR / 2, 0);
      m.position.y = y;
      list.push(m);
      g.add(m);
    }
    // Window holes on the street face.
    const n = Math.max(2, Math.floor(d / 1.1));
    for (let i = 0; i < n; i++) {
      const wm = box(0.06, 0.85, 0.5, winM, face * (w / 2 + 0.12), 0, -d / 2 + (d / n) * (i + 0.5));
      wm.geometry.translate(0, 0.42, 0);
      wm.position.y = y + 0.33;
      list.push(wm);
      g.add(wm);
    }
    walls.push(list);
  }
  // Scaffold poles along the street face.
  for (const z of zs) g.add(round(0.06, FLOOR * 4 + 1, '#5c3a21', face * (w / 2 + 0.6), 0, z, 6));
  for (let f = 1; f < 4; f++) g.add(box(0.5, 0.08, d, '#AA7D55', face * (w / 2 + 0.45), f * FLOOR - 0.04, 0));
  solid(g, 'building site', -w / 2 - 0.8, w / 2 + 0.8, -d / 2, d / 2, 0, FLOOR * 4 + 1);
  return {
    group: g,
    build(built: number) {
      walls.forEach((list, f) => {
        const k = Math.min(1, Math.max(0, built - f));
        for (const m of list) {
          m.visible = k > 0.01;
          m.scale.y = Math.max(0.01, k);
        }
      });
    },
  };
}

function baixa(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF1DA', 70, 280);
  light(scene, '#fff4e2', '#c9a070', 1.15, 2.1, [-30, 45, 35]);
  const sea = water(300, '#6074A1', 0.18, 80, true);
  sea.mesh.position.z = 150 + 18;
  scene.add(sea.mesh);
  // The ground: the street grid paved in pale stone, the square by the river.
  scene.add(slab(80, 60, 0.4, '#E4CD9E', 0, 0, -12), slab(28, 18, 0.06, '#FFFFFF', 0, 0.4, 8));
  for (let k = 0; k < 6; k++) scene.add(slab(28, 0.3, 0.06, '#A0A5A9', 0, 0.4, 0.5 + k * 3));
  const G = 0.46;
  // Rua Augusta between rows of blocks, cross streets between them.
  const colors = ['#F2CD37', '#F6D7B3', '#E4ADC8', '#FFFFFF', '#F8BB3D', '#ADC3C0'];
  const blocks: [number, number, number, number][] = [];
  for (const side of [-1, 1] as const) {
    for (const [z0, z1] of [[-31, -21], [-18, -10], [-7, -1.5]]) {
      for (const [x0, x1] of [[3.2, 10.2], [13.2, 20.2]]) blocks.push([side * (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0]);
    }
  }
  const SITE = [6.7, -14];
  let ci = 0;
  for (const [x, z, w, d] of blocks) {
    if (x === SITE[0] && z === SITE[1]) continue;
    const b = pombaline(w, d, colors[ci++ % colors.length], x > 0 ? -1 : 1);
    b.position.set(x, G, z);
    scene.add(b);
  }
  const site = gaiolaBlock(7, 8, '#F6D7B3', -1);
  site.group.position.set(SITE[0], G, SITE[1]);
  scene.add(site.group);
  // Praça do Comércio: arcaded wings either side, open to the Tagus; the Cais das Colunas steps.
  for (const side of [-1, 1] as const) {
    const wing = pombaline(5, 16, '#F2CD37', side > 0 ? -1 : 1, true);
    wing.position.set(side * 12, G, 8);
    scene.add(wing);
  }
  for (const x of [-1.2, 1.2]) scene.add(round(0.3, 3.2, '#FFFFFF', x, 0.4, 16.6, 12), round(0.38, 0.2, '#FFFFFF', x, 3.6, 16.6, 12));
  for (let k = 0; k < 3; k++) scene.add(box(4, 0.14, 0.6, '#FFFFFF', 0, 0.4 - k * 0.14, 17.2 + k * 0.5));

  // The treadwheel crane in the cross street, hoisting a stone to the scaffold.
  const crane = new Group();
  crane.add(box(0.3, 7.4, 0.3, '#5c3a21', 0, 0, 0), box(0.2, 0.2, 1.6, '#5c3a21', 0, 7.2, 0.5));
  const wheel = new Group();
  wheel.position.set(-1.5, 1.4, 0);
  wheel.add(mesh(new TorusGeometry(1.2, 0.08, 6, 20), plastic('#AA7D55')));
  for (let k = 0; k < 4; k++) wheel.add(box(0.06, 2.4, 0.06, '#AA7D55', 0, -1.2, 0).rotateZ((k * Math.PI) / 4));
  crane.add(wheel, box(1.5, 0.2, 0.2, '#5c3a21', -0.75, 1.3, 0));
  const rope = round(0.02, 1, '#3a3530', 0, 0, 0, 4);
  crane.add(rope);
  const stone = box(0.7, 0.45, 0.5, '#FFFFFF', 0, 0, 0);
  crane.add(stone);
  crane.position.set(6.7, G, -19.8);
  scene.add(solid(crane, 'crane', -2.8, 0.3, -0.3, 1.25, 0, 7.5));
  const treader = person(crane, '#E4CD9E', null, '#6C6E68', -1.5, 0.3, 0, Math.PI / 2);

  // Pombal and the engineers with the plan of the new city, at a table in the square.
  const table = new Group();
  table.add(box(2.4, 0.08, 1.3, '#AA7D55', 0, 0.85, 0));
  for (const [x, z] of [[-1.1, -0.55], [1.1, -0.55], [-1.1, 0.55], [1.1, 0.55]]) table.add(box(0.1, 0.85, 0.1, '#5c3a21', x, 0, z));
  table.add(box(2.0, 0.02, 1.1, '#FFFFFF', 0, 0.93, 0));
  for (let k = 0; k < 5; k++) table.add(box(1.8, 0.02, 0.04, '#6074A1', 0, 0.95, -0.4 + k * 0.2), box(0.04, 0.02, 0.9, '#6074A1', -0.8 + k * 0.4, 0.95, 0));
  table.position.set(-4, G, 6);
  scene.add(solid(table, 'plan table', -1.2, 1.2, -0.65, 0.65, 0, 1));
  const pombal = person(scene, '#c8102e', '#FFFFFF', '#FFFFFF', -4, G, 7.2, Math.PI);
  pombal.group.add(box(0.36, 0.3, 0.3, '#FFFFFF', 0, 1.36, -0.05)); // the wig
  const engineers = [person(scene, '#24305e', '#2b2620', '#2b2620', -5.6, G, 5.8, Math.PI / 2), person(scene, '#6C6E68', '#2b2620', '#2b2620', -2.4, G, 6.0, -Math.PI / 2)];
  const roll = round(0.06, 0.6, '#FFFFFF', 0, 0, 0, 8).rotateZ(Math.PI / 2);
  roll.position.set(0.07, -0.45, 0.1);
  engineers[0].right.add(roll);
  // Ships on the Tagus.
  const ships = [brickShip({ sails: 'set' }), brickShip({ sails: 'furled', hull: '#5c3a21' })];
  for (const sh of ships) scene.add(sh.group);

  // Carriers bringing beams up the street; a mule cart with stone; masons on the scaffold.
  const carriers: { f: Fig; x: number; z0: number; z1: number; k: number }[] = [];
  for (let k = 0; k < 4; k++) {
    const f = person(scene, ['#E4CD9E', '#FFFFFF', '#AA7D55', '#A0BCAC'][k], k % 2 ? '#AA7D55' : null, '#6C6E68', -1.4, G, 10 - k * 1.6, Math.PI);
    f.group.add(box(0.14, 0.14, 3, '#AA7D55', 0.24, 1.15, 0));
    carriers.push({ f, x: k % 2 ? -1.0 : -1.9, z0: 12 - k * 1.8, z1: -15 - k * 1.5, k });
  }
  // Each carrier walks at the same pace, so they keep their distance.
  const cart = new Group();
  const bed = new Group();
  bed.add(box(1.6, 0.12, 2.2, '#AA7D55', 0, 0.55, 0), box(1.0, 0.5, 0.8, '#FFFFFF', 0, 0.67, 0.3), box(0.8, 0.4, 0.6, '#FFFFFF', 0.2, 0.67, -0.6));
  const wheels = [-0.92, 0.92].map((x) => {
    const wgrp = new Group();
    wgrp.position.set(x, 0.55, 0);
    wgrp.add(mesh(new TorusGeometry(0.5, 0.06, 6, 16), plastic('#5c3a21')).rotateY(Math.PI / 2), box(0.06, 1.0, 0.06, '#5c3a21', 0, -0.5, 0), box(0.06, 0.06, 1.0, '#5c3a21', 0, 0, 0));
    bed.add(wgrp);
    return wgrp;
  });
  for (const x of [-0.4, 0.4]) bed.add(box(0.07, 0.07, 1.6, '#5c3a21', x, 0.6, 1.9));
  cart.add(bed);
  const mule = (() => {
    const g = new Group();
    const c = plastic('#AA7D55');
    g.add(box(0.5, 0.55, 1.3, c, 0, 0.8, 0), box(0.3, 0.6, 0.35, c, 0, 1.25, 0.65).rotateX(0.5), box(0.28, 0.3, 0.55, c, 0, 1.6, 0.95), box(0.06, 0.25, 0.06, c, -0.1, 1.9, 0.8), box(0.06, 0.25, 0.06, c, 0.1, 1.9, 0.8));
    const legs: Group[] = [];
    for (const [x, z] of [[-0.15, 0.5], [0.15, 0.5], [-0.15, -0.5], [0.15, -0.5]]) {
      const pv = new Group();
      pv.position.set(x, 0.85, z);
      pv.add(box(0.13, 0.85, 0.14, c, 0, -0.85, 0));
      g.add(pv);
      legs.push(pv);
    }
    g.position.z = 3.1;
    return { g, legs };
  })();
  cart.add(mule.g);
  const carter = person(cart, '#FFFFFF', '#2b2620', '#6C6E68', -0.7, 0, 3.6, 0);
  scene.add(solid(cart, 'mule cart', -1.0, 1.0, -1.1, 4.0, 0, 2.2));
  const masons: Fig[] = [];
  for (const [f, z] of [[1, -16], [2, -13.3], [3, -12]]) masons.push(person(site.group, '#FFFFFF', null, '#6C6E68', -3.5 - 0.45, f * FLOOR + 0.04, z - SITE[1], Math.PI / 2));
  // Townspeople in the square watching their city come back.
  const crowd: Fig[] = [];
  for (const [x, z] of spots(14, -8, 8, 9, 15, 3, 1.1)) {
    if (Math.abs(x) < 3.2) continue;
    crowd.push(person(scene, colors[crowd.length % 6], crowd.length % 3 ? '#2b2620' : null, '#3a3530', x, G, z, Math.PI + Math.sin(x) * 0.5));
  }

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const CAM: Key[] = [[0, -3, 15, 34], [5, -8, 6.5, 14], [12, -1.6, 6.8, -3.5]];
  const LOOK: Key[] = [[0, 0, 2, -6], [5, -3.5, 1.5, 5], [12, 5, 3.6, -17.5]];
  return {
    scene,
    camera,
    duration: 12,
    update(t) {
      sea.update(t);
      ride(ships[0].group, sea, -30 + t * 1.4, 36, t, 0, 0.6, 14);
      ride(ships[1].group, sea, 16, 30, t, 0.3, 0.6, 14);
      site.build(0.4 + (t / 12) * 2.8);
      // The crane: the treader walks the wheel, the stone rises toward the third floor.
      const lift = smooth(1, 10, t);
      wheel.rotation.z = -lift * 6;
      treader.group.position.y = 0.3 + walkBob(t);
      treader.left.rotation.x = Math.sin(t * 5) * 0.4;
      treader.right.rotation.x = -Math.sin(t * 5) * 0.4;
      const sy = 0.2 + lift * 4.4;
      stone.position.set(0, sy, 0.9);
      rope.position.set(0, (sy + 0.45 + 7.2) / 2, 0.9);
      rope.scale.y = 7.2 - sy - 0.45;
      // The beams come up the street.
      for (const c of carriers) {
        follow(c.f, (tt) => [c.x, c.z0 + (c.z1 - c.z0) * smooth(c.k * 0.6, 11 + c.k * 0.3, tt)], t, Math.PI, G);
        c.f.right.rotation.x = c.f.left.rotation.x = -2.9;
      }
      // The cart rolls down Rua Augusta from the site toward the river.
      const cz = -8 + 14 * smooth(0.5, 11.5, t);
      cart.position.set(1.2, G, cz);
      wheels.forEach((w) => (w.rotation.x = cz / 0.5));
      mule.legs.forEach((l, k) => (l.rotation.x = Math.sin(cz * 3 + (k % 2 ? 0 : Math.PI) + (k > 1 ? Math.PI : 0)) * 0.35));
      carter.left.rotation.x = -0.6;
      masons.forEach((f, k) => {
        f.right.rotation.x = -1.2 - 0.6 * Math.max(0, Math.sin(t * 5 + k * 2));
        f.left.rotation.x = -0.8;
      });
      pombal.right.rotation.x = -1.1 - 0.3 * Math.sin(t * 1.2);
      pombal.group.rotation.y = Math.PI + 0.5 * Math.sin(t * 0.5);
      engineers[1].right.rotation.x = -0.9 + 0.2 * Math.sin(t * 1.9);
      crowd.forEach((f, k) => (f.group.rotation.y = Math.PI + 0.4 * Math.sin(t * 0.4 + k)));
      camera.position.copy(keyed(CAM, t));
      camera.lookAt(keyed(LOOK, t));
    },
  };
}

/** A small bob for a figure treading on the spot. */
function walkBob(t: number): number {
  return Math.abs(Math.sin(t * 5)) * 0.04;
}


// ------------------------------------------------------- the Carnation Revolution

/** A 1970s armoured car, facing +x: a boxy olive hull on four big wheels, a small turret. `deck` is its roof height. */
function armouredCar() {
  const g = new Group();
  const olive = plastic('#A0BCAC');
  const dark = plastic('#6C6E68');
  g.add(box(4.4, 0.8, 2.0, olive, 0, 0.45, 0), box(3.8, 0.7, 1.8, olive, -0.2, 1.25, 0));
  const nose = box(0.9, 0.7, 1.8, olive, 0, 0, 0);
  nose.position.set(1.95, 1.0, 0);
  nose.rotation.z = -0.6;
  g.add(nose);
  g.add(round(0.55, 0.45, olive, -0.5, 1.95, 0, 14), box(1.3, 0.12, 0.12, dark, 0.3, 2.15, 0));
  for (const z of [-0.5, 0.5]) g.add(box(0.06, 0.25, 0.5, '#3a3530', 1.75, 1.4, z));
  const wheels: Group[] = [];
  for (const x of [-1.4, 1.3]) for (const z of [-1.05, 1.05]) {
    const w = new Group();
    w.position.set(x, 0.55, z);
    w.add(mesh(new CylinderGeometry(0.55, 0.55, 0.36, 14), plastic('#3a3530')).rotateX(Math.PI / 2), mesh(new CylinderGeometry(0.25, 0.25, 0.38, 10), dark).rotateX(Math.PI / 2));
    g.add(w);
    wheels.push(w);
  }
  return { group: solid(g, 'armoured car', -2.2, 2.3, -1.25, 1.25, 0, 2.4), deck: 1.95 };
}

/** A rifle held upright in the right hand; returns the marker at its muzzle. */
function rifle(f: Fig): Object3D {
  const r = new Group();
  r.add(box(0.07, 0.9, 0.1, '#3a3530', 0, 0, 0), box(0.08, 0.3, 0.12, '#5c3a21', 0, -0.25, 0), box(0.04, 0.4, 0.04, '#3a3530', 0, 0.62, 0));
  r.position.set(0.07, -0.42, 0.12);
  f.right.add(r);
  const muzzle = new Object3D();
  muzzle.position.set(0, 0.82, 0);
  r.add(muzzle);
  return muzzle;
}

/** A red carnation: a ruffled flower head on a green stem. */
function carnation(): Group {
  const g = new Group();
  g.add(round(0.02, 0.32, '#4b8a3c', 0, -0.32, 0, 5));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#c8102e'), 0, 0.03), mesh(new ConeGeometry(0.11, 0.08, 10), plastic('#c8102e'), 0, 0.1));
  return g;
}

/** The Portuguese flag (roughly): green at the hoist, red, the yellow sphere on the line between. */
function flagPT(w = 1.5, h = 1.0): Group {
  const g = new Group();
  g.add(box(w * 0.4, h, 0.05, '#4b8a3c', w * 0.2, -h, 0), box(w * 0.6, h, 0.05, '#c8102e', w * 0.7, -h, 0));
  g.add(mesh(new CylinderGeometry(h * 0.28, h * 0.28, 0.08, 16), plastic('#F2CD37'), w * 0.4, -h / 2).rotateX(Math.PI / 2));
  return g;
}

function carnation74(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF4E6', 60, 240);
  light(scene, '#fff4e2', '#c9a070', 1.15, 2.0, [25, 40, 30]);
  scene.add(slab(70, 60, 0.3, '#FFFFFF', 0, 0, 0));
  const G = 0.34;
  // The Carmo barracks behind, where Caetano held out; the roofless Gothic arches of the Carmo convent on the left.
  const barracks = new Group();
  barracks.add(box(26, 7, 2, '#F6D7B3', 0, 0, 0), box(26.4, 0.3, 2.3, '#FFFFFF', 0, 7, 0));
  const win = new Panes().grid(-11.5, 1.2, 1.02, 0, 12, 3, 2.1, 2.2, 0.9, 1.3);
  barracks.add(win.build(plastic('#6074A1')), box(3, 3.2, 0.1, '#5c3a21', 0, 0, 1.02), box(4, 0.1, 0.8, '#3a3530', 0, 3.4, 1.3));
  barracks.position.set(2, G, -9);
  scene.add(barracks);
  const officers: Fig[] = [];
  for (const x of [-1, 0, 1]) officers.push(person(scene, '#A0BCAC', '#A0BCAC', '#A0BCAC', 2 + x, G + 3.5, -7.8, 0));
  for (let k = 0; k < 4; k++) {
    const x = -16 - k * 0.5;
    const z = -6 + k * 3.4;
    const arch = new Group();
    arch.add(box(1.0, 9, 1.0, '#E4CD9E', 0, 0, -1.6), box(1.0, 9, 1.0, '#E4CD9E', 0, 0, 1.6));
    for (const s2 of [-1, 1]) {
      const a = box(0.9, 2.6, 0.9, '#E4CD9E', 0, 0, 0);
      a.position.set(0, 8.4, s2 * 0.9);
      a.rotation.x = s2 * 0.6;
      arch.add(a);
    }
    arch.position.set(x, G, z);
    scene.add(arch);
  }
  // Trees and the little fountain pavilion.
  for (const [x, z] of [[-10, 12], [12, 12], [-11, -4], [13, -3], [-12, 4]]) scene.add(tree(1.3, ['#5a9a44', '#4b8a3c', '#AC78BA']).translateX(x).translateZ(z).translateY(G));
  const fountain = new Group();
  fountain.add(round(1.6, 0.6, '#FFFFFF', 0, 0, 0, 16), round(1.4, 0.06, '#9FC3E9', 0, 0.55, 0, 16));
  for (let k = 0; k < 6; k++) fountain.add(round(0.12, 2.0, '#FFFFFF', Math.cos((k * Math.PI) / 3) * 0.8, 0.6, Math.sin((k * Math.PI) / 3) * 0.8, 8));
  fountain.add(mesh(new ConeGeometry(1.2, 1.2, 6), plastic('#FFFFFF'), 0, 3.2));
  fountain.position.set(-7, G, 9);
  scene.add(solid(fountain, 'fountain', -1.6, 1.6, -1.6, 1.6, 0, 3.8));

  // The column's armoured cars, facing the barracks gate.
  const cars = [armouredCar(), armouredCar()];
  cars[0].group.position.set(-2.6, G, -3.8);
  cars[0].group.rotation.y = Math.PI / 2 + 0.15;
  cars[1].group.position.set(3.8, G, -3.4);
  cars[1].group.rotation.y = Math.PI / 2 - 0.2;
  for (const c of cars) scene.add(c.group);
  // People already up on the first car (standing on its hull, clear of the turret).
  const onTop: Fig[] = [];
  for (const [x, z, c] of [[1.2, -0.4, '#FFFFFF'], [1.0, 0.45, '#36AEBF'], [-1.6, 0.3, '#F8BB3D']] as [number, number, string][]) onTop.push(person(cars[0].group, c, null, '#3a3530', x, cars[0].deck - 0.7 + (x < 0 ? 0 : 0) + 0.7 * 0 + 0.7, z, -Math.PI / 2));
  // One climbing onto the second car over its front wheel.
  const climber = person(cars[1].group, '#E4ADC8', null, '#6074A1', 1.0, 0, 1.6, Math.PI);

  // The soldiers in a line before the cars, rifles upright.
  const soldiers: { f: Fig; m: Object3D; c: Group; at: number }[] = [];
  for (let k = 0; k < 7; k++) {
    const x = -5.4 + k * 1.7;
    const f = person(scene, '#A0BCAC', '#A0BCAC', '#A0BCAC', x, G, 0.6, 0);
    f.group.add(round(0.2, 0.1, '#6C6E68', 0, 1.56, 0, 12)); // beret band
    const m = rifle(f);
    f.right.rotation.x = -0.15;
    const c = carnation();
    c.visible = false;
    scene.add(c);
    soldiers.push({ f, m, c, at: 2.6 + k * 1.05 });
  }
  // The flower-seller with her basket, walking the line.
  const celeste = person(scene, '#3a3530', null, '#3a3530', -6.5, G, 2.4, Math.PI / 2);
  const basket = new Group();
  basket.add(round(0.3, 0.3, '#AA7D55', 0, 0, 0, 12));
  for (let k = 0; k < 7; k++) basket.add(mesh(new SphereGeometry(0.08, 8, 6), plastic('#c8102e'), Math.cos(k) * 0.18, 0.34, Math.sin(k) * 0.18));
  basket.position.set(-0.07, -0.55, 0.2);
  celeste.left.add(basket);
  celeste.left.rotation.x = -0.5;

  // The crowd pours in from the street on the right, everyone on parallel paths.
  const crowd: { f: Fig; x: number; z: number; d: number; k: number }[] = [];
  const shirts = ['#FFFFFF', '#F8BB3D', '#36AEBF', '#E4ADC8', '#6074A1', '#c8102e', '#DFEEA5', '#AA7D55'];
  for (const [x, z] of spots(54, -9.5, 11, 4.4, 15, 11, 0.85)) {
    if (Math.hypot(x + 7, z - 9) < 2.4) continue;
    if (x > -0.5 && x < 3.5 && z < 8) continue; // the camera's way in
    const k = crowd.length;
    const f = person(scene, shirts[k % 8], k % 4 === 0 ? '#2b2620' : null, k % 3 ? '#3a3530' : '#6074A1', x + 14, G, z, -Math.PI / 2);
    crowd.push({ f, x, z, d: 0.4 * (k % 5), k });
  }
  // Flags and banners carried at the back.
  const flags: Group[] = [];
  for (const [x, z] of [[-4.5, 14.2], [5.5, 13.6], [9.5, 11]]) {
    const fl = flagPT();
    const fp = flagPole(fl, 3.4, '#5c3a21');
    fp.position.set(x + 14, G, z);
    scene.add(fp);
    flags.push(fp);
  }
  const flagHome = flags.map((f) => f.position.x - 14);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const CAM: Key[] = [[0, 1.5, 3.2, 13], [4, 1.8, 2.4, 6.4], [8, -1.6, 2.7, 6.4], [12, 1, 9.5, 21]];
  const LOOK: Key[] = [[0, 0, 1.6, -2], [4, -0.8, 1.7, 1.2], [8, 1.2, 1.9, 1.0], [12, 0, 1, -2]];
  const v = new Vector3();
  return {
    scene,
    camera,
    duration: 12.5,
    update(t) {
      // The crowd arrives: one easing for all, so nobody walks into anybody.
      const inn = smooth(0, 6.5, t);
      for (const c of crowd) {
        follow(c.f, (tt) => [c.x + 14 * (1 - smooth(0, 6.5, tt)), c.z], t, -Math.PI / 2 + (inn > 0.98 ? Math.sin(c.k) * 0.5 - Math.PI / 2 + Math.PI / 2 : 0), G, c.k);
        if (inn > 0.98) {
          c.f.group.rotation.y = turn2(c.f.group.rotation.y, Math.PI + Math.sin(c.k) * 0.5, 0.05);
          cheer(c.f, t, c.k, smooth(6.5 + (c.k % 5) * 0.2, 7.2 + (c.k % 5) * 0.2, t) * (c.k % 3 ? 1 : 0.5));
        }
      }
      flags.forEach((f, k) => {
        f.position.x = flagHome[k] + 14 * (1 - inn);
        (f.children[2] as Group).rotation.y = Math.sin(t * 2 + k) * 0.25;
      });
      // She walks along the line; at each soldier a carnation goes from her basket into the barrel.
      const sx = -6.5 + 12.2 * smooth(2.0, 10.5, t);
      follow(celeste, (tt) => [-6.5 + 12.2 * smooth(2.0, 10.5, tt), 2.4], t, Math.PI, G);
      celeste.left.rotation.x = -0.5;
      for (const s of soldiers) {
        s.m.getWorldPosition(v);
        const u = smooth(s.at, s.at + 0.7, t);
        s.c.visible = t > s.at;
        // From her right hand, up in an arc, into the muzzle.
        const from = new Vector3(sx + 0.3, G + 1.1, 2.1);
        s.c.position.lerpVectors(from, v, u).add(new Vector3(0, Math.sin(u * Math.PI) * 0.5, 0));
        s.c.rotation.z = 0.2 * (1 - u);
        s.f.right.rotation.x = -0.15 - 0.4 * smooth(s.at - 0.4, s.at, t) * (1 - smooth(s.at + 0.8, s.at + 1.3, t));
        s.f.group.rotation.y = 0.4 * smooth(s.at - 0.8, s.at, t) * (1 - smooth(s.at + 1, s.at + 1.6, t));
        s.f.left.rotation.x = -0.2 - 1.6 * smooth(s.at + 0.8, s.at + 1.2, t) * (1 - smooth(s.at + 2, s.at + 2.4, t));
      }
      const handing = soldiers.some((s) => t > s.at - 0.4 && t < s.at + 0.3);
      celeste.right.rotation.x = handing ? -1.3 : -0.3;
      celeste.group.rotation.y = handing ? Math.PI : celeste.group.rotation.y;
      onTop.forEach((f, k) => cheer(f, t, k + 4, 0.6 + 0.4 * smooth(6, 7, t)));
      // The climber: up the side over the wheel (outside the hull), then onto the roof.
      const up = smooth(3.5, 5.5, t);
      const over = smooth(5.6, 6.8, t);
      climber.group.position.set(1.0, up * cars[1].deck, 1.6 - 0.15 * up - 1.15 * over);
      climber.group.rotation.y = Math.PI;
      climber.left.rotation.x = climber.right.rotation.x = -2.6 * (1 - over) + (up > 0 && up < 1 ? 0.3 * Math.sin(t * 8) : 0);
      if (over >= 1) cheer(climber, t, 9, 1);
      officers.forEach((f, k) => (f.right.rotation.x = -0.3 - 0.3 * Math.sin(t + k)));
      camera.position.copy(keyed(CAM, t));
      camera.lookAt(keyed(LOOK, t));
    },
  };
}


// ------------------------------------------------------------------- Expo 98

function expo98(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#2f3f78', '#F8BB3D', 70, 300);
  light(scene, '#cfdcff', '#8a7a9a', 1.35, 1.1, [30, 40, -50], '#ffcf9a');
  const sea = water(320, '#6074A1', 0.15, 80, true);
  sea.mesh.position.z = 160;
  scene.add(sea.mesh);
  // The riverside promenade of the new district, paved, a railing at the water.
  scene.add(slab(110, 50, 0.5, '#A0A5A9', 0, 0, -25), slab(110, 6, 0.06, '#E4CD9E', 0, 0.5, -3));
  const G = 0.56;
  for (let k = 0; k < 28; k++) scene.add(box(0.08, 0.7, 0.08, '#FFFFFF', -54 + k * 4, G, -0.2), box(4, 0.08, 0.08, '#FFFFFF', -52 + k * 4, G + 0.7, -0.2));
  const lampM = glow('#ffe7a8');
  for (let k = 0; k < 10; k++) {
    const lp = new Group();
    lp.add(round(0.07, 3.2, '#3a3a3c', 0, 0, 0, 8), mesh(new SphereGeometry(0.22, 10, 8), lampM, 0, 3.35));
    lp.position.set(-27 + k * 6, G, -0.8);
    scene.add(solid(lp, 'lamp', -0.1, 0.1, -0.1, 0.1, 0, 3.5));
  }

  // The Oceanarium, out on the water: a grey box with a glass crown and four masts, a footbridge to the shore.
  const ocean = new Group();
  ocean.add(box(8, 3.2, 8, '#A0A5A9', 0, 0, 0), box(5, 2.2, 5, new MeshStandardMaterial({ color: '#9FC3E9', roughness: 0.1, metalness: 0.2, emissive: '#36AEBF', emissiveIntensity: 0.5 }), 0, 3.2, 0));
  ocean.add(box(8.4, 0.2, 8.4, '#FFFFFF', 0, 3.2, 0), box(5.4, 0.2, 5.4, '#FFFFFF', 0, 5.4, 0));
  for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) ocean.add(round(0.1, 8.5, '#FFFFFF', x, 0, z, 8));
  const tanks = new Panes().grid(-3.2, 0.8, 4.02, 0, 5, 2, 1.6, 1.2, 1.0, 0.7);
  ocean.add(tanks.build(glow('#36AEBF')));
  ocean.position.set(8, -0.4, 12);
  scene.add(solid(ocean, 'oceanarium', -4, 4, -4, 4, 0, 8.5));
  scene.add(box(2.2, 0.2, 8.2, '#FFFFFF', 8, G - 0.1, 3.9), box(0.08, 0.6, 8.2, '#FFFFFF', 7, G + 0.1, 3.9), box(0.08, 0.6, 8.2, '#FFFFFF', 9, G + 0.1, 3.9));
  for (const z of [2, 5, 7.5]) scene.add(round(0.2, 1.2, '#FFFFFF', 8, -0.7, z, 8));

  // The Vasco da Gama Tower: a slim mast with a sail of glass and a crow's nest on top.
  const tower = new Group();
  tower.add(box(1.0, 22, 1.0, '#FFFFFF', 0, 0, 0));
  for (let k = 0; k < 11; k++) {
    const h = k * 1.9 + 1;
    const w = 2.6 * Math.sin((k / 11) * Math.PI) + 0.4;
    tower.add(box(0.2, 1.9, w, new MeshStandardMaterial({ color: '#9FC3E9', roughness: 0.1, metalness: 0.3, emissive: '#6074A1', emissiveIntensity: 0.4 }), 0.6 + 0.6 * Math.sin((k / 11) * Math.PI), h, w / 2 - 0.1));
  }
  tower.add(box(2.4, 1.2, 2.4, '#FFFFFF', 0, 22, 0), box(2.0, 0.8, 2.0, glow('#ffe7a8'), 0, 22.2, 0), round(0.06, 3, '#FFFFFF', 0, 23.2, 0, 6));
  const beacon = mesh(new SphereGeometry(0.2, 8, 6), glow('#FF698F'), 0, 26.3);
  tower.add(beacon);
  tower.position.set(-20, G, 4);
  scene.add(slab(6, 6, 0.6, '#A0A5A9', -20, -0.04, 4));
  scene.add(solid(tower, 'tower', -1.2, 1.2, -1.2, 3, 0, 26));

  // The Portugal Pavilion's concrete canopy, hung like a sheet of paper between two porticos.
  const pav = new Group();
  pav.add(box(3, 5, 12, '#E4CD9E', -9, 0, 0), box(3, 5, 12, '#E4CD9E', 9, 0, 0));
  for (let k = 0; k < 24; k++) {
    const x = -7.5 + (k + 0.5) * (15 / 24);
    const sag = 0.9 * (1 - ((x / 7.5) ** 2));
    pav.add(box(15 / 24 + 0.02, 0.18, 10, '#E4CD9E', x, 4.8 - sag, 0));
  }
  pav.position.set(18, G, -16);
  scene.add(pav);
  // Behind: the pavilions of the fair, flags of the nations along the avenue.
  for (const [x, w, c] of [[-40, 10, '#FFFFFF'], [-28, 8, '#F8BB3D'], [-4, 10, '#36AEBF'], [36, 9, '#E4ADC8']] as [number, number, string][]) {
    scene.add(box(w, 4 + (x % 3), 7, c, x, G, -22), box(w + 0.4, 0.3, 7.4, '#FFFFFF', x, G + 4 + (x % 3), -22));
  }
  const flags: Group[] = [];
  const cols = [['#c8102e', '#FFFFFF', '#c8102e'], ['#4b8a3c', '#FFFFFF', '#c8102e'], ['#24305e', '#FFFFFF', '#c8102e'], ['#F2CD37', '#c8102e', '#F2CD37'], ['#3a3530', '#c8102e', '#F2CD37'], ['#36AEBF', '#FFFFFF', '#36AEBF']];
  for (let k = 0; k < 12; k++) {
    const fp = flagPole(bands(cols[k % 6], 1.2, 0.8), 4.2, '#FFFFFF');
    fp.position.set(-30 + k * 4.6, G, -9);
    scene.add(solid(fp, 'flag', -0.1, 0.1, -0.1, 0.1, 0, 4.2));
    flags.push(fp.children[2] as Group);
  }

  // The cable car along the river: pylons, a cable, cabins gliding on it.
  const CZ = -6.5;
  const CY = 8.4;
  for (const x of [-40, -12, 16, 44]) scene.add(solid(box(0.6, CY + 0.6, 0.6, '#FFFFFF', x, G, CZ), 'pylon', x - 0.3, x + 0.3, CZ - 0.3, CZ + 0.3, 0, CY + 1), box(0.4, 0.4, 3.0, '#FFFFFF', x, G + CY, CZ));
  scene.add(box(100, 0.04, 0.04, '#3a3530', 0, G + CY, CZ - 1.05), box(100, 0.04, 0.04, '#3a3530', 0, G + CY, CZ + 1.05));
  const cabins: { g: Group; x0: number; dir: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const g = new Group();
    const dir = k % 2 ? 1 : -1;
    g.add(box(0.06, 1.0, 0.06, '#3a3530', 0, -1.0, 0), box(1.3, 1.1, 1.0, k % 3 ? '#F2CD37' : '#FF698F', 0, -2.1, 0), box(1.32, 0.45, 1.02, glow('#ffe7a8'), 0, -1.65, 0));
    scene.add(g);
    cabins.push({ g, x0: -48 + k * 10, dir });
  }

  // Visitors strolling both ways along the promenade, in two lanes; some at the railing.
  const walkers: { f: Fig; x0: number; z: number; v: number; k: number }[] = [];
  const shirts = ['#FFFFFF', '#F8BB3D', '#36AEBF', '#E4ADC8', '#6074A1', '#c8102e', '#DFEEA5', '#AC78BA'];
  for (let k = 0; k < 26; k++) {
    const lane = k % 2;
    const z = lane ? -2.2 : -3.8;
    const v = lane ? 0.62 : -0.62;
    const x0 = -26 + Math.floor(k / 2) * 4.1 + lane * 1.7;
    const f = person(scene, shirts[k % 8], k % 5 === 0 ? '#F2CD37' : null, k % 3 ? '#6074A1' : '#3a3530', x0, G, z, 0);
    if (k % 7 === 3) f.group.scale.setScalar(0.72);
    walkers.push({ f, x0, z, v, k });
  }
  const watchers: Fig[] = [];
  for (const x of [-10.2, -7.6, -4.3, -2.4, 1.6, 4.2, 12.3, 13.7, 16.5]) watchers.push(person(scene, shirts[watchers.length % 8], null, '#3a3530', x, G, -0.85, 0));

  const fw = fireworks(4200, 1.0);
  scene.add(fw.points);
  const shows: [number, number, number, number, string][] = [];
  const palette = ['#FF698F', '#F8BB3D', '#9FC3E9', '#DFEEA5', '#E4ADC8', '#F2CD37', '#AC78BA', '#36AEBF', '#ffffff'];
  for (let k = 0; k < 18; k++) shows.push([2.2 + k * 0.55, -22 + ((k * 23) % 46), 13 + (k % 3) * 2.5, 24 + (k % 4) * 3.5, palette[k % 9]]);
  let shown = 0;
  const trails = smoke(300, '#ffe7a8', 0.4);
  scene.add(trails.points);
  const glowLight = new PointLight('#ffd9a0', 0, 80, 1.2);
  glowLight.position.set(0, 18, 34);
  scene.add(glowLight);

  // The bridge across the Tagus, far off: a long low deck on piers, two cable-stayed towers.
  const bridge = new Group();
  bridge.add(box(260, 0.6, 2, '#FFFFFF', 0, 3, 0));
  for (let k = 0; k < 40; k++) bridge.add(box(0.6, 3, 0.6, '#FFFFFF', -130 + k * 6.6, 0, 0));
  for (const x of [-20, 20]) {
    bridge.add(box(1.2, 16, 1.2, '#FFFFFF', x, 0, 0));
    for (let k = 1; k <= 5; k++) for (const s2 of [-1, 1]) {
      const c = mesh(new CylinderGeometry(0.04, 0.04, 1, 4), plastic('#FFFFFF'));
      const a = new Vector3(x, 15.5, 0);
      const b = new Vector3(x + s2 * k * 3.4, 3.6, 0);
      const d = b.clone().sub(a);
      c.position.copy(a).addScaledVector(d, 0.5);
      c.scale.set(1, d.length(), 1);
      c.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
      bridge.add(c);
    }
  }
  const bridgeLights = new Panes();
  for (let k = 0; k < 80; k++) bridgeLights.add(-130 + k * 3.3, 3.75, 1.1, 0.25, 0.2);
  bridge.add(bridgeLights.build(glow('#ffe7a8')));
  bridge.position.set(10, -0.3, 110);
  bridge.rotation.y = 0.12;
  scene.add(bridge);

  const camera = new PerspectiveCamera(44, aspect, 0.1, 600);
  const CAM: Key[] = [[0, 4, 3.4, -9.5], [5, -9, 5, -12], [13, 30, 18, -27]];
  const LOOK: Key[] = [[0, -16, 7, 2], [5, -4, 6, 10], [13, 2, 7, 20]];
  const v = new Vector3();
  return {
    scene,
    camera,
    duration: 13,
    exposure: () => 1.2,
    update(t, dt) {
      sea.update(t);
      for (const c of cabins) {
        const x = ((c.x0 + c.dir * 1.4 * t + 50) % 100 + 100) % 100 - 50;
        c.g.position.set(x, G + CY, CZ + c.dir * 1.05);
      }
      for (const w of walkers) {
        follow(w.f, (tt) => [w.x0 + w.v * tt, w.z], t, w.v > 0 ? Math.PI / 2 : -Math.PI / 2, G, w.k);
      }
      watchers.forEach((f, k) => {
        f.group.rotation.y = 0.15 * Math.sin(t * 0.5 + k);
        cheer(f, t, k, smooth(3, 3.5, t) * (k % 2 ? 1 : 0.6) * (0.5 + 0.5 * Math.sin(t * 1.3 + k)));
      });
      flags.forEach((f, k) => (f.rotation.y = Math.sin(t * 2 + k) * 0.25));
      (beacon.material as typeof lampM).color.setRGB(1, 0.4 + 0.3 * Math.max(0, Math.sin(t * 3)), 0.55);
      // Fireworks over the river: a trail rising, then the burst.
      let flash = 0;
      while (shown < shows.length && t > shows[shown][0]) {
        const [, x, y, z, c] = shows[shown++];
        fw.burst(v.set(x, y, z), 230, c, 6.5);
      }
      for (const [at, x, y, z] of shows) {
        if (t > at - 0.8 && t < at) trails.emit(new Vector3(x, y - (at - t) * 14, z), 1, new Vector3(0, -0.5, 0), 0.05);
        if (t > at && t < at + 0.5) flash = Math.max(flash, 1 - (t - at) / 0.5);
      }
      glowLight.intensity = 60 * flash;
      fw.update(dt);
      trails.update(dt, 1);
      camera.position.copy(keyed(CAM, t));
      camera.lookAt(keyed(LOOK, t));
    },
  };
}


/**
 * Play a scene in `seconds`: its own timeline, written at a slower pace,
 * runs faster to fit - the tour moves on after about 11 s.
 */
function fit(build: (aspect: number) => EventScene, seconds = 10): (aspect: number) => EventScene {
  return (aspect) => {
    const e = build(aspect);
    const k = e.duration / seconds;
    return { ...e, duration: seconds, update: (t, dt) => e.update(t * k, dt * k) };
  };
}

// ------------------------------------------------------------------ registry

export const SCENES: SceneDef[] = [
  { test: /^henry the navigator$/i, build: fit(navigator), caption: 'Sagres and Lagos, the Algarve · c. 1434' },
  { test: /^vasco da gama reaches india$/i, build: fit(calicut), caption: 'Calicut, India · 20 May 1498' },
  { test: /^the pombaline baixa$/i, build: fit(baixa), caption: 'The Baixa, Lisbon · rebuilt after 1755' },
  { test: /^the carnation revolution$/i, build: fit(carnation74), caption: 'Largo do Carmo, Lisbon · 25 April 1974' },
  { test: /^expo 98$/i, build: fit(expo98), caption: 'Expo 98, Lisbon · 1998' },
];
