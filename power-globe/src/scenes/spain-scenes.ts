import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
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

import { baseplate, brick, mesh, plastic, ridge, sky, smoke, smooth, softDot, water } from './kit';
import {
  bands,
  box,
  caravel,
  cheer,
  fireworks,
  flagPole,
  follow,
  glow,
  gold,
  handPoint,
  hips,
  light,
  mounted,
  gallop,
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
import type { EventScene, SceneDef } from './types';

/**
 * The history of Spain in toy bricks: the Court of the Lions, the keys of
 * Granada, Columbus leaving Palos, the Armada in the Channel, Don Quixote at
 * the windmills and the flaming arrow of Barcelona 1992.
 */

// ------------------------------------------------------------------ helpers

/** A turban on a minifig (in place of a hat). */
function turban(f: Fig, color = '#FFFFFF'): void {
  f.group.add(mesh(new TorusGeometry(0.16, 0.07, 8, 16), plastic(color), 0, 1.52).rotateX(Math.PI / 2));
  f.group.add(mesh(new SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(color), 0, 1.53));
}

/** A long robe over a standing minifig's legs. */
function robe(f: Fig, color: string): void {
  f.group.add(mesh(new CylinderGeometry(0.2, 0.27, 0.66, 14), plastic(color), 0, 0.33));
}

/** A crown of gold on a hatless minifig. */
function crown(f: Fig): void {
  const g = gold();
  f.group.add(mesh(new CylinderGeometry(0.17, 0.16, 0.12, 14, 1, true), g, 0, 1.56));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    f.group.add(mesh(new ConeGeometry(0.035, 0.1, 6), g, Math.cos(a) * 0.15, 1.66, Math.sin(a) * 0.15));
  }
}

/** Seat a minifig: legs forward, the figure lowered so it sits on a surface at `y`. */
function sit(f: Fig, y: number): void {
  const [l, r] = hips(f);
  l.rotation.x = r.rotation.x = -Math.PI / 2;
  f.group.position.y = y - 0.42;
}

/** The arms of Castile and León as a simple quartered flag: castle red, lion white. Hoist at x = 0, top at y = 0. */
function quartered(w = 1.4, h = 1.0): Group {
  const g = new Group();
  const cells: [number, number, string][] = [[0, 0, '#c8102e'], [1, 0, '#FFFFFF'], [0, 1, '#FFFFFF'], [1, 1, '#c8102e']];
  for (const [i, j, c] of cells) g.add(box(w / 2, h / 2, 0.06, c, w / 4 + (i * w) / 2, -h / 2 - (j * h) / 2, 0));
  // A gold castle in the red quarters, a purple lion in the white.
  for (const [i, j] of [[0, 0], [1, 1]]) g.add(box(w * 0.18, h * 0.2, 0.08, '#F2CD37', w / 4 + (i * w) / 2, -h * 0.38 - (j * h) / 2, 0));
  for (const [i, j] of [[1, 0], [0, 1]]) g.add(box(w * 0.16, h * 0.2, 0.08, '#AC78BA', w / 4 + (i * w) / 2, -h * 0.38 - (j * h) / 2, 0));
  return g;
}

/** A red saltire on white: the Cross of Burgundy, Spain's naval flag. Hoist at x = 0, top at y = 0. */
function burgundy(w = 1.2, h = 0.8): Group {
  const g = new Group();
  g.add(box(w, h, 0.05, '#FFFFFF', w / 2, -h, 0));
  for (const r of [0.6, -0.6]) {
    const b = box(w * 1.05, 0.12, 0.07, '#c8102e', 0, 0, 0);
    b.position.set(w / 2, -h / 2, 0);
    b.rotation.z = r;
    g.add(b);
  }
  return g;
}

/** A red cross on white: St George, for the English ships. */
function stGeorge(w = 1.2, h = 0.8): Group {
  const g = new Group();
  g.add(box(w, h, 0.05, '#FFFFFF', w / 2, -h, 0));
  g.add(box(w, 0.16, 0.07, '#c8102e', w / 2, -h / 2 - 0.08, 0), box(0.16, h, 0.07, '#c8102e', w / 2, -h, 0));
  return g;
}

/** Particles with a given velocity, falling under gravity: fountain jets. */
function droplets(count: number, color: string, size = 0.1) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3).fill(-999);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const points = new Points(geo, new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity: 0.85, depthWrite: false }));
  points.frustumCulled = false;
  const vel = new Float32Array(count * 3);
  const alive = new Uint8Array(count);
  let next = 0;
  return {
    points,
    emit(at: Vector3, v: Vector3, jitter = 0.15) {
      const i = next++ % count;
      pos.set([at.x, at.y, at.z], i * 3);
      vel.set([v.x + (Math.random() - 0.5) * jitter, v.y + (Math.random() - 0.5) * jitter, v.z + (Math.random() - 0.5) * jitter], i * 3);
      alive[i] = 1;
    },
    update(dt: number, floor = 0) {
      for (let i = 0; i < count; i++) {
        if (!alive[i]) continue;
        vel[i * 3 + 1] -= 9.8 * dt;
        for (let a = 0; a < 3; a++) pos[i * 3 + a] += vel[i * 3 + a] * dt;
        if (pos[i * 3 + 1] < floor) {
          alive[i] = 0;
          pos[i * 3 + 1] = -999;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Flames: glowing particles that rise, flicker and fade (a cauldron, a burning arrow). */
function flames(count: number, size = 0.6) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3).fill(-999);
  const col = new Float32Array(count * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  const points = new Points(geo, new PointsMaterial({ size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }));
  points.frustumCulled = false;
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count).fill(-1);
  const max = new Float32Array(count).fill(1);
  let next = 0;
  return {
    points,
    emit(at: Vector3, n: number, spread: number, rise: number, lifeS = 0.9) {
      for (let k = 0; k < n; k++) {
        const i = next++ % count;
        pos.set([at.x + (Math.random() - 0.5) * spread, at.y + Math.random() * spread * 0.3, at.z + (Math.random() - 0.5) * spread], i * 3);
        vel.set([(Math.random() - 0.5) * 0.6, rise * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 0.6], i * 3);
        life[i] = 0;
        max[i] = lifeS * (0.6 + Math.random() * 0.6);
      }
    },
    update(dt: number) {
      for (let i = 0; i < count; i++) {
        if (life[i] < 0) continue;
        life[i] += dt;
        const u = life[i] / max[i];
        if (u > 1) {
          life[i] = -1;
          pos[i * 3 + 1] = -999;
          continue;
        }
        for (let a = 0; a < 3; a++) pos[i * 3 + a] += vel[i * 3 + a] * dt;
        // White-yellow at the root, orange, then a dull red as it dies.
        const f = 1 - u;
        col.set([f * 1.0, f * (0.85 - 0.5 * u), f * (0.4 - 0.38 * u)], i * 3);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

/** A brick windmill of La Mancha: white tower, dark cap, four lattice sails facing +z. */
function windmill(hub = 4.4, arm = 3.0) {
  const g = new Group();
  g.add(round(1.3, 1.6, '#FFFFFF', 0, 0, 0, 18), round(1.22, 1.6, '#FFFFFF', 0, 1.6, 0, 18), round(1.14, 1.5, '#FFFFFF', 0, 3.2, 0, 18));
  g.add(mesh(new ConeGeometry(1.35, 1.5, 18), plastic('#6C6E68'), 0, 4.7 + 0.75));
  g.add(box(0.7, 1.1, 0.1, '#5c3a21', 0, 0, 1.3), box(0.4, 0.5, 0.1, '#6074A1', 0, 2.4, 1.22));
  // The axle out of the cap, the sails on it.
  g.add(mesh(new CylinderGeometry(0.12, 0.12, 0.6, 8), plastic('#5c3a21'), 0, hub, 1.3).rotateX(Math.PI / 2));
  const sails = new Group();
  sails.position.set(0, hub, 1.6);
  for (let k = 0; k < 4; k++) {
    const a = new Group();
    a.rotation.z = (k * Math.PI) / 2;
    a.add(box(0.12, arm, 0.1, '#5c3a21', 0, 0, 0));
    // Lattice frame with a canvas sail on one side.
    a.add(box(0.7, arm * 0.8, 0.04, '#E4CD9E', 0.42, arm * 0.2, 0.04));
    for (let r = 0; r < 4; r++) a.add(box(0.8, 0.05, 0.08, '#5c3a21', 0.38, arm * 0.25 + r * arm * 0.22, 0.06));
    sails.add(a);
  }
  sails.add(round(0.22, 0.3, '#3a3530', 0, -0.15, 0, 10).rotateX(Math.PI / 2));
  g.add(sails);
  solid(g, 'windmill', -1.35, 1.35, -1.35, 1.7, 0, 6.3);
  return { group: g, sails };
}

// ----------------------------------------------------- the Court of the Lions

function alhambra(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF1D8', 40, 160);
  light(scene, '#fff3dc', '#c9a070', 1.15, 2.1, [-18, 26, 10], '#ffe9c4');
  scene.add(baseplate(160, '#E4CD9E'));
  // The court's floor of white marble, the channels of water in a cross.
  scene.add(slab(17, 11, 0.16, '#FFFFFF', 0, 0, 0));
  const waterM = new MeshStandardMaterial({ color: '#9FC3E9', roughness: 0.1, metalness: 0.1, emissive: '#5c8fb8', emissiveIntensity: 0.25 });
  scene.add(box(0.36, 0.04, 10.4, waterM, 0, 0.16, 0), box(16.4, 0.04, 0.36, waterM, 0, 0.16, 0));
  // The fountain: a twelve-sided basin on the backs of twelve lions, in a low pool.
  const F = 0.16;
  scene.add(round(2.2, 0.36, '#FFFFFF', 0, F, 0, 12), mesh(new CylinderGeometry(2.0, 2.0, 0.04, 12), waterM, 0, F + 0.37));
  scene.add(solid(new Object3D(), 'fountain', -2.2, 2.2, -2.2, 2.2, 0, 2.2));
  const mouths: { at: Vector3; out: Vector3 }[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const lion = new Group();
    const c = plastic('#E4CD9E');
    lion.add(box(0.34, 0.42, 0.62, c, 0, 0.2, 0), box(0.4, 0.4, 0.3, '#AA7D55', 0, 0.5, 0.26), box(0.26, 0.26, 0.24, c, 0, 0.55, 0.44));
    for (const x of [-0.11, 0.11]) lion.add(box(0.1, 0.22, 0.1, c, x, 0, 0.22), box(0.1, 0.22, 0.1, c, x, 0, -0.22));
    lion.position.set(Math.cos(a) * 0.85, F + 0.3, Math.sin(a) * 0.85);
    lion.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    scene.add(lion);
    mouths.push({ at: new Vector3(Math.cos(a) * 1.42, F + 0.85, Math.sin(a) * 1.42), out: new Vector3(Math.cos(a) * 1.3, 1.0, Math.sin(a) * 1.3) });
  }
  scene.add(round(0.4, 0.8, '#FFFFFF', 0, F + 0.3, 0, 16));
  scene.add(mesh(new CylinderGeometry(1.25, 0.55, 0.36, 12), plastic('#FFFFFF'), 0, F + 1.28), round(0.12, 0.5, '#FFFFFF', 0, F + 1.46, 0, 10));
  scene.add(mesh(new CylinderGeometry(1.12, 1.12, 0.04, 12), waterM, 0, F + 1.45));
  const jets = droplets(1100, '#eef7ff', 0.15);
  scene.add(jets.points);

  // The arcades: slender columns all round, arches, a carved frieze, tiled roofs, walls behind.
  const colM = plastic('#FFFFFF');
  const tan = plastic('#E4CD9E');
  const column = (x: number, z: number) => {
    scene.add(round(0.1, 2.5, colM, x, F, z, 10), box(0.26, 0.18, 0.26, tan, x, F + 2.5, z), box(0.22, 0.1, 0.22, tan, x, F, z));
  };
  const arch = (x: number, z: number, along: 'x' | 'z', w: number) => {
    const a = mesh(new TorusGeometry(w / 2, 0.07, 6, 14, Math.PI), tan, x, F + 2.68, z);
    if (along === 'z') a.rotation.y = Math.PI / 2;
    scene.add(a);
  };
  const H = F + 2.68;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 15; i++) {
      const x = -7.5 + i;
      column(x, s * 5);
      if (i < 15) arch(x + 0.5, s * 5, 'x', 1);
    }
    scene.add(box(16.4, 1.1, 0.34, '#FFFFFF', 0, H, s * 5), box(16.4, 0.14, 0.4, tan, 0, H + 1.1, s * 5));
    scene.add(new Panes().grid(-7.5, H + 0.35, s * 5 + s * 0.18, 0, 16, 1, 1, 1, 0.6, 0.4).build(plastic('#9FC3E9')));
    const r = roof(17.2, 2.8, 0.9, '#FF698F', 0, H + 1.24, s * 6.2);
    scene.add(r, box(17.6, 4.5, 0.4, '#FFFFFF', 0, F, s * 7.5));
    scene.add(solid(new Object3D(), 'arcade', -8.3, 8.3, -0.2, 0.2, 0, 4).translateZ(s * 5), solid(new Object3D(), 'wall', -8.8, 8.8, -0.2, 0.2, 0, 4.5).translateZ(s * 7.5));
    // The short sides, and their pavilions jutting into the court.
    for (let j = 0; j <= 8; j++) {
      const z = -4 + j;
      if (Math.abs(z) > 1.2) column(s * 8, z);
    }
    for (const z of [-1.2, -0.4, 0.4, 1.2]) column(s * 6.8, z);
    for (const z of [-1.8, 1.8]) column(s * 6.8, z);
    scene.add(box(2.6, 1.3, 4.0, '#FFFFFF', s * 7.6, H, 0));
    scene.add(mesh(new ConeGeometry(2.2, 1.8, 4), plastic('#FF698F'), s * 7.6, H + 1.3 + 0.9, 0).rotateY(Math.PI / 4));
    scene.add(box(0.34, 1.1, 10, '#FFFFFF', s * 8, H, 0), box(0.4, 4.5, 15.4, '#FFFFFF', s * 9.6, F, 0));
    const sr = roof(10.4, 2.8, 0.9, '#FF698F', 0, H + 1.24, 0);
    sr.rotation.y = Math.PI / 2;
    sr.position.x = s * 8.8;
    scene.add(sr);
    scene.add(solid(new Object3D(), 'pavilion', -1.4, 1.4, -2.0, 2.0, 0, 4).translateX(s * 7.8));
  }
  // Glazed tiles along the foot of the gallery walls.
  const tiles = new Panes();
  for (let i = 0; i < 34; i++) for (const sz of [-7.28, 7.28]) tiles.add(-8.25 + i * 0.5, F + 0.5, sz, 0.46, 0.7);
  const tileM = new MeshStandardMaterial({ roughness: 0.25 });
  const tileMesh = tiles.build(tileM);
  for (let i = 0; i < tiles.count; i++) tileMesh.setColorAt(i, new Color(['#36AEBF', '#F8BB3D', '#FFFFFF', '#4b8a3c'][i % 4]));
  scene.add(tileMesh);
  // Orange trees in the four quarters.
  for (const [x, z] of [[-4, -2.7], [4, -2.7]]) {
    const t = tree(0.8, ['#4b8a3c', '#5a9a44', '#4b8a3c']);
    t.position.set(x, F, z);
    for (let i = 0; i < 5; i++) t.add(mesh(new SphereGeometry(0.09, 8, 6), plastic('#F8BB3D'), Math.cos(i * 1.3) * 0.55, 1.25 + (i % 2) * 0.3, Math.sin(i * 1.3) * 0.55));
    scene.add(t);
  }

  // The sultan, Muhammad V, on cushions in the east pavilion, with his vizier.
  scene.add(box(1.6, 0.2, 2.2, '#c8102e', 7.5, F, 0), box(1.4, 0.06, 2.0, '#F8BB3D', 7.5, F + 0.2, 0));
  const sultan = person(scene, '#FFFFFF', null, '#FFFFFF', 7.6, 0, 0, -Math.PI / 2);
  turban(sultan, '#36AEBF');
  sit(sultan, F + 0.26);
  sultan.group.add(box(0.5, 0.5, 0.05, '#36AEBF', 0, 0.68, -0.14));
  const vizier = person(scene, '#6074A1', null, '#6074A1', 7.7, F, 1.55, -Math.PI / 2 - 0.4);
  turban(vizier);
  robe(vizier, '#6074A1');
  vizier.left.add(box(0.3, 0.4, 0.03, '#f2ead6', 0, -0.42, 0.12));
  vizier.left.rotation.x = -1.0;
  // Musicians in the west pavilion: an oud, a frame drum, a flute.
  scene.add(box(2.0, 0.12, 2.6, '#AC78BA', -7.4, F, 0));
  const musicians: Fig[] = [];
  [[-7.2, -0.8], [-7.5, 0.1], [-7.2, 1.0]].forEach(([x, z], k) => {
    const f = person(scene, ['#FF698F', '#F8BB3D', '#A0BCAC'][k], null, '#6074A1', x, 0, z, Math.PI / 2 - (z * 0.3));
    turban(f, ['#FFFFFF', '#E4CD9E', '#FFFFFF'][k]);
    sit(f, F + 0.12);
    musicians.push(f);
  });
  const oud = new Group();
  const body = mesh(new SphereGeometry(0.22, 12, 8), plastic('#AA7D55'));
  body.scale.set(1, 1, 0.5);
  oud.add(body, box(0.08, 0.5, 0.04, '#5c3a21', 0.0, 0.18, 0));
  oud.position.set(0, 0.85, 0.26);
  oud.rotation.z = 0.9;
  musicians[0].group.add(oud);
  musicians[1].group.add(mesh(new CylinderGeometry(0.24, 0.24, 0.06, 16), plastic('#E4CD9E'), 0, 0.95, 0.28).rotateX(Math.PI / 2));
  musicians[2].group.add(box(0.04, 0.04, 0.5, '#AA7D55', 0.05, 1.27, 0.3));
  // Courtiers strolling in the galleries, a servant with fruit, a gardener with a can.
  const walkers: { f: Fig; path: (t: number) => [number, number]; rest: number; k: number }[] = [];
  const robes = ['#FFFFFF', '#AC78BA', '#36AEBF', '#F8BB3D', '#E4ADC8', '#A0BCAC'];
  for (let k = 0; k < 4; k++) {
    const s = k < 2 ? -1 : 1;
    const z = s * 6.0;
    const off = (k % 2) * 0.75;
    const f = person(scene, robes[k], null, robes[(k + 2) % 6], 0, F, z, 0);
    turban(f, robes[(k + 3) % 6]);
    walkers.push({ f, path: (t) => [s * (-6 + 0.55 * t + off), z + (k % 2 ? 0.4 : -0.3)], rest: s > 0 ? Math.PI / 2 : -Math.PI / 2, k });
  }
  const servant = person(scene, '#FFFFFF', null, '#AA7D55', 0, F, 0, 0);
  turban(servant, '#c8102e');
  const tray = new Group();
  tray.add(round(0.35, 0.05, gold(), 0, 0, 0, 16));
  for (let i = 0; i < 5; i++) tray.add(mesh(new SphereGeometry(0.08, 8, 6), plastic(i % 2 ? '#F8BB3D' : '#AC78BA'), Math.cos(i) * 0.2, 0.08, Math.sin(i) * 0.2));
  tray.position.set(0, 1.4, 0.3);
  servant.group.add(tray);
  walkers.push({ f: servant, path: (t) => [7.2 - 0.5 * Math.min(t, 11), -6.3 + 0], rest: -Math.PI / 2, k: 9 });
  const gardener = person(scene, '#A0BCAC', '#E4CD9E', '#AA7D55', 0, F, -4.4, 0);
  const can = new Group();
  can.add(round(0.14, 0.26, '#6C6E68', 0, -0.13, 0, 10), box(0.04, 0.04, 0.3, '#6C6E68', 0, 0.02, 0.18).rotateX(-0.6));
  can.position.set(0.07, -0.5, 0.15);
  gardener.right.add(can);
  walkers.push({ f: gardener, path: (t) => [2.5 + 1.5 * (1 - Math.cos(t * 0.6)), -4.4], rest: 0, k: 3 });
  // Children by the pool's edge.
  const kids = [person(scene, '#F8BB3D', null, '#6074A1', -2.5, F, 1.5, 2.3), person(scene, '#E4ADC8', null, '#AC78BA', -2.7, F, -1.3, 1.0)];
  for (const kid of kids) kid.group.scale.setScalar(0.75);

  const camera = new PerspectiveCamera(48, aspect, 0.1, 300);
  const D = 10;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      // The jets: from each lion's mouth out into the pool, and up from the bowl.
      for (const m of mouths) for (let i = 0; i < 2; i++) jets.emit(m.at, m.out, 0.2);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        jets.emit(new Vector3(0, F + 1.98, 0), new Vector3(Math.cos(a) * 0.5, 2.6, Math.sin(a) * 0.5), 0.2);
      }
      jets.update(dt, F + 0.3);
      for (const w of walkers) follow(w.f, w.path, t, w.rest, F, w.k, w.f !== servant && w.f !== gardener);
      servant.left.rotation.x = servant.right.rotation.x = -1.6;
      gardener.right.rotation.x = -0.5 - 0.4 * smooth(0, 1, Math.sin(t * 1.2));
      // The music: strumming, drumming, the flute.
      musicians[0].right.rotation.x = -0.9 + 0.25 * Math.sin(t * 14);
      musicians[0].left.rotation.x = -1.3;
      musicians[1].right.rotation.x = -1.2 - 0.25 * Math.max(0, Math.sin(t * 9));
      musicians[1].left.rotation.x = -1.3;
      musicians[2].right.rotation.x = musicians[2].left.rotation.x = -1.45 + 0.04 * Math.sin(t * 5);
      sultan.right.rotation.x = -0.6 - 0.5 * smooth(5, 6, t) * (1 - smooth(8, 9, t));
      vizier.right.rotation.x = -0.3 - 0.3 * Math.sin(t * 1.4);
      kids[0].group.rotation.y = 2.3 + 0.3 * Math.sin(t * 2);
      kids[0].right.rotation.x = -1.4 - 0.3 * Math.sin(t * 4);
      kids[1].left.rotation.x = -1.2 - 0.2 * Math.sin(t * 3.3);
      // Across the court, from the west pavilion toward the sultan's.
      const c = smooth(0, D, t);
      camera.position.set(-6.0 + 8.4 * c, 4.4 - 0.5 * Math.sin(Math.PI * c), 3.9);
      camera.lookAt(-1.6 + 8.6 * c, 0.9 + 0.3 * c, -1.0 + 1.0 * c);
    },
  };
}

// ------------------------------------------------------------ the fall of Granada

function granada(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 240);
  light(scene, '#eef4ff', '#a08060', 1.1, 2.0, [20, 30, 25], '#fff0d8');
  scene.add(baseplate(300, '#A0BCAC'));
  scene.add(ridge(320, 26, 150, '#A0A5A9', 4), ridge(300, 14, 140, '#FFFFFF', 7));
  // The Sabika hill, with the red walls and towers of the Alhambra along its top.
  const HZ = -24;
  scene.add(slab(70, 14, 0.96, '#DFEEA5', 0, 0, HZ - 4), slab(60, 11, 0.96, '#A0BCAC', 0, 0.96, HZ - 5), slab(52, 9, 0.96, '#DFEEA5', 0, 1.92, HZ - 6));
  const wallC = '#AA7D55';
  const HY = 2.88;
  const crenels = new Panes();
  scene.add(box(44, 3.4, 1.0, wallC, 0, HY, HZ - 3));
  for (let x = -21.5; x <= 21.5; x += 0.8) crenels.add(x, HY + 3.6, HZ - 2.6, 0.4, 0.4);
  const towers: [number, number][] = [[-20, 4.6], [-13, 7.5], [-6, 5.2], [2, 4.6], [9, 6.0], [16, 4.8], [21, 4.2]];
  for (const [x, h] of towers) {
    scene.add(box(3.0, h, 3.0, wallC, x, HY, HZ - 3));
    for (let i = 0; i < 4; i++) crenels.add(x - 1.2 + i * 0.8, HY + h + 0.2, HZ - 1.45, 0.4, 0.4);
  }
  scene.add(crenels.build(plastic(wallC)));
  scene.add(new Panes().grid(-13.5, HY + 5.2, HZ - 1.47, 0, 2, 1, 1.0, 1, 0.3, 0.6).grid(8.5, HY + 3.6, HZ - 1.47, 0, 2, 1, 1.0, 1, 0.3, 0.6).build(plastic('#3a3530')));
  // Palaces behind the walls, and the cypresses of the Generalife.
  for (const [x, w, h] of [[-8, 6, 4.4], [4, 7, 5.2], [13, 4, 4.0]]) scene.add(box(w, h, 4, '#E4CD9E', x, HY, HZ - 7), roof(w + 0.2, 4.2, 1.2, '#FF698F', x, HY + h, HZ - 7));
  for (let k = 0; k < 9; k++) scene.add(mesh(new ConeGeometry(0.5, 4, 8), plastic('#4b8a3c'), 24 + k * 1.3, 2.88 + 2, HZ - 8 + (k % 2)));
  // The gate, and the road down to the plain.
  scene.add(box(3.0, 2.2, 0.3, '#3a3530', 2, HY, HZ - 2.4));
  scene.add(slab(3.0, 30, 0.04, '#E4CD9E', 1.1, 0, -6));
  // The Christian banner, waiting at the foot of the Torre de la Vela's pole.
  const vela = flagPole(quartered(2.2, 1.5), 5.0, '#5c3a21');
  vela.position.set(-13, HY + 7.5, HZ - 3);
  scene.add(vela);
  const velaFlag = vela.children[2] as Group;

  // Ferdinand and Isabella, side by side, facing the city.
  const ferdinand = mounted(scene, '#AA7D55', '#c8102e', null, '#3a3530', '#F2CD37');
  crown(ferdinand.rider);
  ferdinand.group.position.set(0, 0, 2.6);
  ferdinand.group.rotation.y = Math.PI;
  const isabella = mounted(scene, '#3a3530', '#AC78BA', null, '#AC78BA', '#F2CD37');
  crown(isabella.rider);
  isabella.rider.group.add(mesh(new CylinderGeometry(0.2, 0.32, 0.5, 14), plastic('#AC78BA'), 0, 0.45, 0));
  isabella.group.position.set(-1.6, 0, 2.8);
  isabella.group.rotation.y = Math.PI;
  // Their household knights behind, and banners.
  const knights: ReturnType<typeof mounted>[] = [];
  for (let k = 0; k < 6; k++) {
    const m = mounted(scene, ['#AA7D55', '#E4CD9E', '#3a3530', '#A0A5A9'][k % 4], '#A0A5A9', '#6C6E68', '#6C6E68', ['#c8102e', '#24305e'][k % 2]);
    m.group.position.set(-4.2 + k * 1.4, 0, 6.2 + (k % 2) * 0.4);
    m.group.rotation.y = Math.PI;
    m.rider.right.add(round(0.04, 3.0, '#5c3a21', 0.07, -1.0, 0.05, 6));
    m.rider.right.rotation.x = -0.15;
    knights.push(m);
  }
  const banners: Group[] = [];
  for (const [x, z, make] of [[-3.0, 3.6, quartered], [-4.7, 3.0, quartered]] as [number, number, () => Group][]) {
    const bearer = person(scene, '#c8102e', '#F2CD37', '#F2CD37', x, 0, z, Math.PI);
    const fp = flagPole(make(), 3.4, '#5c3a21');
    fp.position.set(x + 0.32, 0, z);
    scene.add(fp);
    banners.push(fp.children[2] as Group);
    bearer.right.rotation.x = -0.4;
  }
  // Cardinal Mendoza on foot in his red, and the silver cross.
  const cardinal = person(scene, '#c8102e', '#c8102e', '#c8102e', -3.3, 0, 1.4, Math.PI - 0.3);
  robe(cardinal, '#c8102e');
  const cross = new Group();
  cross.add(round(0.04, 2.8, '#A0A5A9', 0, 0, 0, 6), box(0.5, 0.06, 0.06, '#E4E4E4', 0, 2.5, 0), box(0.06, 0.6, 0.06, '#E4E4E4', 0, 2.3, 0));
  cross.position.set(-3.75, 0, 1.0);
  scene.add(cross);
  // Foot soldiers lining the road, pikes up.
  const soldiers: Fig[] = [];
  for (const side of [-1, 1]) {
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 8; i++) {
        const x = 1.1 + side * (3.4 + r * 0.9);
        const z = -9 + i * 1.3;
        const f = person(scene, i % 3 ? '#c8102e' : '#F2CD37', '#A0A5A9', '#6C6E68', x, 0, z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
        f.right.add(round(0.035, 3.2, '#5c3a21', 0.07, -1.0, 0.05, 6), mesh(new ConeGeometry(0.07, 0.25, 6), plastic('#A0A5A9'), 0.07, 2.32, 0.05));
        f.right.rotation.x = -0.25;
        soldiers.push(f);
      }
    }
  }
  // Townsfolk of the plain watching from further off.
  const folk: Fig[] = [];
  spots(22, 8, 16, -6, 6, 3, 0.8).forEach(([x, z], k) => {
    const f = person(scene, ['#FFFFFF', '#E4CD9E', '#A0BCAC', '#6074A1', '#F8BB3D'][k % 5], k % 3 ? null : '#AA7D55', '#AA7D55', x, 0, z, -Math.PI / 2 + Math.sin(k) * 0.4);
    if (k % 3) turban(f, k % 2 ? '#FFFFFF' : '#E4CD9E');
    folk.push(f);
  });
  for (const [x, z] of [[-12, 4], [-15, -3], [19, 8], [-18, 10], [14, -12]]) scene.add(tree(1.2).translateX(x).translateZ(z));

  // Boabdil rides down from the gate with his attendants, the keys in his hand.
  const boabdil = mounted(scene, '#FFFFFF', '#36AEBF', null, '#FFFFFF', '#36AEBF');
  turban(boabdil.rider);
  boabdil.rider.group.add(box(0.5, 0.5, 0.05, '#36AEBF', 0, 0.68, -0.14));
  const attendants: Fig[] = [];
  for (let k = 0; k < 4; k++) {
    const f = person(scene, ['#FFFFFF', '#36AEBF', '#FFFFFF', '#A0BCAC'][k], null, '#FFFFFF', 0, 0, -20, 0);
    turban(f, k % 2 ? '#FFFFFF' : '#36AEBF');
    attendants.push(f);
  }
  const keys = new Group();
  for (const dx of [-0.05, 0.07]) keys.add(box(0.04, 0.32, 0.04, gold(), dx, -0.16, 0), mesh(new TorusGeometry(0.06, 0.02, 6, 12), gold(), dx, 0.04, 0));
  scene.add(keys);
  const bHand = handPoint(boabdil.rider, 'left');
  const fHand = handPoint(ferdinand.rider, 'left');
  const BX = 1.15;
  const BZ = 2.2;
  const bz = (t: number) => -19 + (BZ + 19) * smooth(0.2, 5.6, t);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const a = new Vector3();
  const b = new Vector3();
  const D = 10;
  return {
    scene,
    camera,
    duration: D,
    update(t) {
      // Boabdil's ride down: a walk, the horse's legs keyed to the ground covered.
      const z = bz(t);
      const pace = Math.min(1, Math.abs(z - bz(t - 0.05)) / 0.05 / 3);
      boabdil.group.position.set(BX, 0, z);
      gallop(boabdil, z * 0.12, pace * 0.45);
      boabdil.head.rotation.x = 0.1 * Math.sin(t * 2);
      attendants.forEach((f, k) => {
        const lag = 2.4 + Math.floor(k / 2) * 1.0;
        follow(f, (tt) => [BX + (k % 2 ? 0.42 : -0.42), Math.min(bz(tt) - lag, BZ - lag)], t, 0, 0, k, true);
      });
      // The keys: offered from Boabdil's hand, taken by Ferdinand.
      const offer = smooth(5.2, 5.8, t);
      boabdil.rider.left.rotation.x = -1.4 * offer;
      boabdil.rider.left.rotation.z = -0.5 * offer;
      const take = smooth(6.1, 6.8, t);
      ferdinand.rider.left.rotation.x = -1.3 * smooth(5.5, 6.1, t) + 0.6 * smooth(7.0, 7.7, t);
      ferdinand.rider.left.rotation.z = 0.45 * smooth(5.5, 6.1, t);
      scene.updateMatrixWorld();
      bHand.getWorldPosition(a);
      fHand.getWorldPosition(b);
      keys.position.lerpVectors(a, b, take);
      ferdinand.head.rotation.x = 0.08 * Math.sin(t * 1.3);
      isabella.head.rotation.x = 0.08 * Math.sin(t * 1.1 + 1);
      isabella.rider.right.rotation.x = -0.4 - 2.0 * smooth(7.6, 8.1, t);
      // The banner goes up the Torre de la Vela; the army cheers.
      velaFlag.visible = t > 6.9;
      velaFlag.position.y = 0.6 + 4.3 * smooth(7.0, 9.2, t);
      velaFlag.rotation.y = Math.sin(t * 2.2) * 0.2;
      banners.forEach((f, k) => (f.rotation.y = Math.sin(t * 2 + k) * 0.25));
      const joy = smooth(7.8, 8.3, t);
      soldiers.forEach((f, k) => {
        f.left.rotation.x = -joy * (2.2 + 0.4 * Math.sin(t * 7 + k));
      });
      folk.forEach((f, k) => cheer(f, t, k, joy * 0.8));
      knights.forEach((m, k) => {
        m.head.rotation.x = 0.1 * Math.sin(t * 1.7 + k);
        m.rider.right.rotation.x = -0.15 - 0.5 * joy;
      });
      cardinal.left.rotation.x = -0.5 - 1.6 * joy;
      // From behind the monarchs to the handover, then up to the tower.
      const c1 = smooth(0, 5.8, t);
      const c2 = smooth(7.0, 9.8, t);
      camera.position.set(5 + 2.5 * c1 - 1 * c2, 7 - 2.8 * c1 + 3.7 * c2, 15 - 8.5 * c1 + 7 * c2);
      camera.lookAt(0.6 - 0.2 * c1 - 7 * c2, 2.8 - 1.0 * c1 + 4.6 * c2, -10 + 11.8 * c1 - 24 * c2);
    },
  };
}

// --------------------------------------------------------- Columbus leaves Palos

function palos(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6074A1', '#F8BB3D', 60, 260);
  light(scene, '#ffd9b0', '#6074A1', 1.0, 2.2, [10, 14, -80], '#ffcf96');
  const sea = water(400, '#36AEBF', 0.22, 90, true);
  scene.add(sea.mesh);
  // The low sun on the horizon, ahead of the ships.
  const sun = new Mesh(new CylinderGeometry(9, 9, 0.5, 40), new MeshBasicMaterial({ color: '#ffe2a0', fog: false }));
  sun.rotation.x = Math.PI / 2;
  sun.position.set(-20, 5, -240);
  scene.add(sun);
  // The quay of Palos: a sandy bank, a wooden pier, crates and barrels.
  scene.add(slab(140, 26, 0.8, '#E4CD9E', 0, -0.2, 17));
  scene.add(slab(1.6, 6, 0.24, '#AA7D55', -5.5, 0.4, 1.2));
  for (const z of [-1.4, 0.6, 2.6]) for (const x of [-6.2, -4.8]) scene.add(round(0.12, 1.2, '#5c3a21', x, -0.6, z, 8));
  scene.add(solid(new Object3D(), 'pier', -6.3, -4.7, -1.8, 4.2, 0, 1));
  for (const [x, z] of [[4, 5.0], [4.8, 5.4], [-9, 5.2], [12, 5.6]]) scene.add(brick(2, 2, 3, '#AA7D55').translateX(x).translateY(0.6).translateZ(z));
  for (const [x, z] of [[5.5, 4.9], [-10, 4.8], [13, 4.9]]) scene.add(round(0.3, 0.7, '#AA7D55', x, 0.6, z, 12));
  // The town behind: whitewashed houses, coral roofs, the church of San Jorge; La Rábida on its hill.
  for (let k = 0; k < 12; k++) {
    const x = 19 + (k % 6) * 4.4 + Math.sin(k) * 0.6;
    const z = 8.5 + Math.floor(k / 6) * 3.4 + (k % 2) * 0.5;
    const h = 1.8 + (k % 2) * 0.9;
    scene.add(box(3.4, h, 2.6, '#FFFFFF', x, 0.6, z), roof(3.5, 2.7, 1.0, '#FF698F', x, 0.6 + h, z));
    scene.add(new Panes().grid(x - 0.8, 1.2, z - 1.32, 0, 2, 1, 1.6, 1, 0.4, 0.5).build(plastic('#6074A1')));
  }
  scene.add(box(4, 3.6, 6, '#E4CD9E', 24, 0.6, 18), roof(4.1, 6.2, 1.4, '#FF698F', 24, 4.2, 18).rotateY(Math.PI / 2));
  scene.add(box(1.6, 7, 1.6, '#E4CD9E', 26.6, 0.6, 16.4), mesh(new ConeGeometry(1.1, 1.4, 4), plastic('#FF698F'), 26.6, 8.3, 16.4).rotateY(Math.PI / 4));
  scene.add(slab(16, 12, 1.4, '#A0BCAC', -34, 0.6, 6), box(7, 2.6, 5, '#FFFFFF', -34, 2.0, 6), roof(7.1, 5.2, 1.2, '#FF698F', -34, 4.6, 6));
  for (const [x, z] of [[-28, 2], [-40, 3], [17, 13], [-16, 16], [34, 16]]) scene.add(tree(1.1).translateX(x).translateY(0.6).translateZ(z));

  // The ships: the Santa María (a nau), the caravels Pinta and Niña.
  const ships = [
    { s: caravel({ rig: ['square', 'square', 'lateen'], len: 16, hull: '#5c3a21', flag: ['#c8102e', '#F2CD37', '#c8102e'] }), x: 0, z0: -4.5, v: 1.0 },
    { s: caravel({ rig: ['square', 'square', 'lateen'], len: 13, hull: '#7a4a28' }), x: -12, z0: -7, v: 1.05 },
    { s: caravel({ rig: ['lateen', 'lateen', 'lateen'], len: 12, hull: '#7a4a28' }), x: 11.5, z0: -9, v: 0.95 },
  ];
  const crews: Fig[] = [];
  ships.forEach(({ s }, n) => {
    scene.add(s.group);
    const half = s.length / 2 - 1.25;
    for (const [x, z] of [[half * 0.18, 1.0], [half * 0.18, -1.0], [-half * 0.4, 1.1], [half * 0.75, -0.7]]) {
      const f = person(s.group, ['#E4CD9E', '#FFFFFF', '#6074A1', '#AA7D55'][(crews.length + n) % 4], '#c8102e', '#6C6E68', x, s.deck, z, Math.PI / 2 - 0.4);
      crews.push(f);
    }
  });
  // Columbus on the Santa María's stern castle.
  const columbus = person(ships[0].s.group, '#24305e', '#3a3530', '#3a3530', -4.6, ships[0].s.deck + 0.96, 1.1, Math.PI / 2 - 1.0);

  // Townsfolk and friars of La Rábida on the quay, waving.
  const folk: Fig[] = [];
  spots(34, -16, 16, 5.6, 9.5, 7, 0.72).forEach(([x, z], k) => {
    if (x > -7 && x < -4 && z < 6.5) return;
    const friar = k % 6 === 0;
    const f = person(scene, friar ? '#AA7D55' : ['#FFFFFF', '#E4ADC8', '#A0BCAC', '#F8BB3D', '#6074A1'][k % 5], friar ? null : k % 2 ? '#3a3530' : null, friar ? '#AA7D55' : '#3a3530', x, 0.6, z, Math.PI + Math.sin(k) * 0.4);
    if (friar) robe(f, '#AA7D55');
    folk.push(f);
  });

  const camera = new PerspectiveCamera(44, aspect, 0.1, 600);
  const D = 10;
  return {
    scene,
    camera,
    duration: D,
    update(t) {
      sea.update(t);
      ships.forEach(({ s, x, z0, v }, n) => {
        // Out of the harbour, bow first, gathering way.
        const z = z0 - v * (1.6 * t * smooth(0, 4, t) + 0.3 * t);
        ride(s.group, sea, x, z, t, Math.PI / 2, 1.0 + n * 0.02, s.length);
        s.sails.forEach((m, k) => {
          if (m.userData.square) m.scale.x = 1 + 0.6 * smooth(0.5, 3, t) + 0.1 * Math.sin(t * 1.5 + k);
        });
      });
      crews.forEach((f, k) => cheer(f, t, k, 0.7 + 0.3 * Math.sin(t + k)));
      columbus.right.rotation.x = -0.4 - 1.8 * smooth(1, 2, t) * (1 - smooth(6, 7, t));
      columbus.group.rotation.y = Math.PI / 2 - 1.0 + 0.8 * smooth(6, 8, t);
      folk.forEach((f, k) => cheer(f, t, k, 0.6 + 0.4 * Math.sin(t * 0.7 + k)));
      const c = smooth(0, D, t);
      camera.position.set(7 - 5 * c, 4.2 + 5.5 * c, 15 + 4 * c);
      camera.lookAt(-1 + 0 * c, 3.2 - 0.8 * c, -6 - 16 * c);
    },
  };
}

// ------------------------------------------------------------- the Spanish Armada

function armada(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#E1E8F0', 80, 320);
  light(scene, '#eef4ff', '#36AEBF', 1.1, 1.9, [-30, 40, -40]);
  const sea = water(700, '#6074A1', 0.38, 110, true);
  scene.add(sea.mesh);
  // The English coast far off: chalk cliffs and green downs.
  const cliffs = ridge(700, 10, 230, '#FFFFFF', 2);
  cliffs.rotation.y = Math.PI;
  cliffs.position.z = 230;
  scene.add(cliffs);
  // The Armada's crescent: big dark galleons, horns trailing, sailing up-Channel (+x).
  type S = { s: ReturnType<typeof caravel>; x: number; z: number; v: number; side: number; flag: Group };
  const fleet: S[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) / 4;
    const s = caravel({ rig: ['square', 'square', 'lateen'], len: 18, hull: i % 2 ? '#5c3a21' : '#3a3530' });
    const fp = flagPole(burgundy(1.4, 0.9), 2.0, '#5c3a21');
    fp.position.set(-s.length / 2 + 1.6, s.deck + 0.96, 0);
    s.group.add(fp);
    scene.add(s.group);
    fleet.push({ s, x: -24 * a * a + Math.sin(i * 2.1) * 1.5, z: 30 * a, v: 1.1, side: 1, flag: fp.children[2] as Group });
  }
  // English ships, smaller and quicker, in line on the Armada's seaward flank and astern.
  for (let i = 0; i < 5; i++) {
    const s = caravel({ rig: ['square', 'square', 'lateen'], len: 13, hull: '#AA7D55', cross: false });
    const fp = flagPole(stGeorge(1.2, 0.8), 2.0, '#5c3a21');
    fp.position.set(-s.length / 2 + 1.4, s.deck + 0.96, 0);
    s.group.add(fp);
    scene.add(s.group);
    fleet.push({ s, x: -70 + i * 17, z: -44, v: 1.35, side: 1, flag: fp.children[2] as Group });
  }
  for (let i = 0; i < 3; i++) {
    const s = caravel({ rig: ['square', 'square', 'lateen'], len: 13, hull: '#AA7D55', cross: false });
    scene.add(s.group);
    const fp = flagPole(stGeorge(1.2, 0.8), 2.0, '#5c3a21');
    fp.position.set(-s.length / 2 + 1.4, s.deck + 0.96, 0);
    s.group.add(fp);
    fleet.push({ s, x: -58, z: -14 + i * 14, v: 1.15, side: -1, flag: fp.children[2] as Group });
  }
  // Sailors aboard each.
  const crews: Fig[] = [];
  for (const { s } of fleet) {
    for (const [x, z] of [[1.0, 1.0], [-2.0, -1.0]]) crews.push(person(s.group, '#E4CD9E', '#3a3530', '#6C6E68', x, s.deck, z, 0));
  }
  const powder = smoke(1600, '#FFFFFF', 5.5);
  const flash = flames(400, 1.4);
  scene.add(powder.points, flash.points);
  // Who fires when: the English flank broadsides at the crescent's horn, the Spanish reply.
  const shots: { ship: number; t: number; side: number }[] = [];
  for (let k = 0; k < 5; k++) for (const tt of [1.6, 4.2, 6.8]) shots.push({ ship: 9 + k, t: tt + k * 0.35, side: 1 });
  for (const tt of [2.8, 5.4, 8.0]) for (const i of [0, 1, 2]) shots.push({ ship: i, t: tt + i * 0.3, side: -1 });
  for (const tt of [3.3, 6.1]) for (const k of [14, 15, 16]) shots.push({ ship: k, t: tt + (k - 14) * 0.4, side: 1 });
  const fired = new Set<number>();
  const camera = new PerspectiveCamera(42, aspect, 0.1, 900);
  const p = new Vector3();
  const D = 10;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      sea.update(t);
      fleet.forEach(({ s, x, z, v, flag }, n) => {
        ride(s.group, sea, x + v * t, z, t, 0, 1.0, s.length);
        flag.rotation.y = Math.sin(t * 2.5 + n) * 0.25;
        s.sails.forEach((m, k) => {
          if (m.userData.square) m.scale.x = 1.5 + 0.1 * Math.sin(t * 1.4 + k + n);
        });
      });
      crews.forEach((f, k) => {
        f.right.rotation.x = -0.4 - 0.4 * Math.sin(t * 2 + k);
        f.left.rotation.x = -0.3 - 0.3 * Math.sin(t * 2.4 + k);
      });
      shots.forEach((sh, k) => {
        if (fired.has(k) || t < sh.t) return;
        fired.add(k);
        const sp = fleet[sh.ship];
        sp.s.group.updateMatrixWorld();
        // A broadside: puffs along the ship's side, toward the enemy.
        for (let g = 0; g < 5; g++) {
          p.set(-3 + g * 1.6, sp.s.deck - 0.6, sh.side * 2.2);
          sp.s.group.localToWorld(p);
          powder.emit(p.clone(), 8, new Vector3(0.9, 0.45, sh.side * 1.2), 1.4);
          flash.emit(p.clone(), 6, 0.4, 0.6, 0.25);
        }
      });
      powder.update(dt, 8);
      flash.update(dt);
      // Along the fleet with the English, high over the swell.
      const c = smooth(0, D, t);
      camera.position.set(-58 + 1.2 * t + 22 * c, 13 + 2 * c, -74 + 4 * c);
      camera.lookAt(-4 + 1.2 * t + 10 * c, 2, 2 * c);
    },
  };
}

// ---------------------------------------------------------- Don Quixote's windmills

function quixote(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFF6E0', 60, 260);
  light(scene, '#fff6e2', '#c9a070', 1.1, 2.2, [24, 30, 18], '#fff0d0');
  scene.add(baseplate(320, '#E4CD9E'));
  // The ridge of the windmills behind, fields of stubble and the road.
  scene.add(slab(80, 18, 0.48, '#DFEEA5', 0, 0, -30), slab(66, 12, 0.48, '#E4CD9E', 0, 0.48, -31), slab(54, 8, 0.48, '#DFEEA5', 0, 0.96, -32));
  for (const [x, z, w, d] of [[14, 2, 10, 8], [-14, 8, 9, 6], [16, -12, 8, 6]]) {
    scene.add(slab(w, d, 0.1, '#F8BB3D', x, 0, z));
    for (let r = 0; r < Math.floor(d / 0.8); r++) scene.add(slab(w - 0.4, 0.3, 0.12, '#F2CD37', x, 0.1, z - d / 2 + 0.5 + r * 0.8));
  }
  scene.add(slab(2.2, 40, 0.04, '#AA7D55', -0.4, 0, 8));
  // The giant he takes on, and its brothers on the ridge.
  const MZ = -8;
  const giant = windmill(4.4, 3.0);
  giant.group.position.set(0, 0, MZ);
  scene.add(giant.group);
  const others: Group[] = [];
  for (const [x, ry] of [[-14, 0.3], [-6, 0.1], [8, -0.2], [16, -0.4]] as [number, number][]) {
    const m = windmill(4.4, 3.0);
    m.group.position.set(x, 1.44, -32);
    m.group.rotation.y = ry;
    scene.add(m.group);
    others.push(m.sails);
  }
  // A village, olives, a flock of sheep.
  for (let k = 0; k < 6; k++) scene.add(box(2.8, 1.8, 2.2, '#FFFFFF', 22 + k * 3.2, 0, -16 + (k % 2) * 2), roof(2.9, 2.3, 0.8, '#FF698F', 22 + k * 3.2, 1.8, -16 + (k % 2) * 2));
  for (const [x, z] of [[-9, 4], [-11, -4], [-9, -12], [-18, 14], [24, 2], [-6, 18]]) scene.add(tree(0.8, ['#A0BCAC', '#A0BCAC', '#DFEEA5']).translateX(x).translateZ(z));
  const sheep: Group[] = [];
  for (let k = 0; k < 7; k++) {
    const s = new Group();
    s.add(box(0.5, 0.36, 0.7, '#FFFFFF', 0, 0.28, 0), box(0.24, 0.24, 0.26, '#3a3530', 0, 0.42, 0.42));
    for (const [x, z] of [[-0.15, 0.22], [0.15, 0.22], [-0.15, -0.22], [0.15, -0.22]]) s.add(box(0.08, 0.28, 0.08, '#3a3530', x, 0, z));
    s.position.set(13 + (k % 4) * 1.4, 0.2, -4 + Math.floor(k / 4) * 1.6 + (k % 2) * 0.4);
    s.rotation.y = k * 1.1;
    scene.add(solid(s, 'sheep', -0.25, 0.25, -0.35, 0.55, 0, 0.7));
    sheep.push(s);
  }

  // Don Quixote on lean Rocinante: dented armour, a barber's basin for a helmet, the lance couched.
  const roci = mounted(scene, '#E4CD9E', '#A0A5A9', null, '#6C6E68', '#AA7D55');
  roci.group.scale.set(0.8, 1, 1);
  roci.rider.group.scale.set(1.25, 1, 1);
  roci.rider.group.add(round(0.28, 0.04, gold(), 0, 1.5, 0, 16), mesh(new SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold(), 0, 1.52));
  roci.rider.group.add(box(0.34, 0.4, 0.06, '#E4CD9E', -0.27, 0.95, 0.05));
  roci.rider.right.rotation.x = -1.1;
  const lance = new Group();
  lance.add(mesh(new CylinderGeometry(0.035, 0.06, 4.0, 8), plastic('#AA7D55'), 0, 2.0), mesh(new ConeGeometry(0.06, 0.25, 8), plastic('#A0A5A9'), 0, 4.1));
  const LY = 1.75;
  lance.position.set(0.32, LY, -0.6);
  lance.rotation.x = Math.PI / 2 - 0.12;
  roci.group.add(lance);
  // Sancho Panza on his donkey, a little way behind.
  const sancho = mounted(scene, '#A0A5A9', '#AA7D55', '#E4CD9E', '#6074A1', '#c8102e');
  sancho.group.scale.setScalar(0.72);
  sancho.rider.group.scale.setScalar(1 / 0.72);
  sancho.rider.group.position.y = sancho.seat - 0.12;
  sancho.rider.group.add(mesh(new CylinderGeometry(0.28, 0.24, 0.4, 14), plastic('#AA7D55'), 0, 0.85));
  for (const x of [-0.09, 0.09]) sancho.head.add(box(0.07, 0.38, 0.06, '#A0A5A9', x, 0.3, -0.02).rotateX(-0.25));
  const dust = smoke(300, '#E4CD9E', 1.1);
  scene.add(dust.points);

  // The charge: he runs at the sails, the lance meets a sweeping blade at TC and is flung away.
  const TC = 5.2;
  const SAIL_Z = MZ + 1.62;
  const ZS = SAIL_Z + 3.7;
  const qz = (t: number) => 15 - (15 - ZS) * smooth(1.0, TC, t);
  const W = 0.9;
  const PHI = Math.PI + W * TC;
  let free = false;
  const lv = new Vector3();
  let spin = 0;
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 10;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      const rot = -W * t + PHI;
      giant.sails.rotation.z = rot;
      others.forEach((s, k) => (s.rotation.z = -W * t * (0.9 + k * 0.05) + k));
      // Rocinante's charge, and the rear at the shock.
      const z = qz(t);
      const speed = Math.abs(z - qz(t - 0.05)) / 0.05;
      const rear = smooth(TC - 0.05, TC + 0.3, t) * (1 - smooth(TC + 0.7, TC + 1.5, t));
      roci.group.position.set(0, 0.3 * rear, z);
      roci.group.rotation.set(0.32 * rear, Math.PI, 0);
      gallop(roci, (15 - z) * 0.11, Math.min(1, speed / 3) + 0.4 * rear);
      if (speed > 1.5 && Math.random() < 0.6) dust.emit(new Vector3(0, 0.15, z + 1.0), 2, new Vector3(0, 0.6, 1.2), 0.6);
      // The lance: carried, then caught and thrown up, tumbling to land flat beside the road.
      if (!free && t >= TC) {
        free = true;
        scene.attach(lance);
        lance.rotation.order = 'YXZ';
        // Tumble about the lance's middle, not its butt.
        lance.updateMatrixWorld();
        const mid = new Vector3(0, 2, 0).applyMatrix4(lance.matrixWorld);
        for (const ch of lance.children) ch.position.y -= 2;
        lance.position.copy(mid);
        lv.set(-2.4, 4.6, 0.4);
        spin = 0;
      }
      if (free) {
        const land = 0.06;
        if (lance.position.y > land || lv.y > 0) {
          lv.y -= 9.8 * dt;
          lance.position.addScaledVector(lv, dt);
          spin = Math.min(1, spin + dt / 1.05);
          lance.rotation.set(Math.PI / 2 - 0.12 + (Math.PI * 2 + 0.12) * spin, Math.PI, 0);
          if (lance.position.y <= land && lv.y < 0) {
            lance.position.y = land;
            lv.set(0, 0, 0);
            lance.rotation.set(Math.PI / 2, Math.PI, 0);
          }
        }
      }
      const jolt = smooth(TC, TC + 0.25, t) * (1 - smooth(TC + 1.0, TC + 2.2, t));
      roci.rider.group.rotation.x = -0.35 * jolt;
      roci.rider.right.rotation.x = -1.1 - 1.6 * jolt;
      roci.rider.left.rotation.x = -0.4 - 2.2 * jolt;
      const dazed = smooth(TC + 2.2, TC + 2.8, t);
      roci.rider.group.rotation.z = 0.12 * dazed * Math.sin(t * 3);
      // Sancho trots up, then throws his hands to his head.
      const sz = 19 - (19 - (ZS + 2.6)) * smooth(1.6, TC + 1.8, t);
      const sspeed = Math.abs(sz - (19 - (19 - (ZS + 2.6)) * smooth(1.6, TC + 1.8, t - 0.05))) / 0.05;
      sancho.group.position.set(-2.0, 0, sz);
      sancho.group.rotation.y = Math.PI;
      gallop(sancho, (19 - sz) * 0.16, Math.min(1, sspeed / 2.5) * 0.7);
      const alarm = smooth(TC + 0.2, TC + 0.7, t);
      sancho.rider.right.rotation.x = sancho.rider.left.rotation.x = -0.3 - 2.6 * alarm;
      sancho.rider.right.rotation.z = -0.4 * alarm;
      sancho.rider.left.rotation.z = 0.4 * alarm;
      sheep.forEach((s, k) => (s.rotation.y = k * 1.1 + 0.2 * Math.sin(t * 0.8 + k)));
      dust.update(dt, 2.5);
      // Alongside the charge, then back to take in the knight, the giant and the squire.
      const c = smooth(TC - 1.2, TC + 2.2, t);
      const follow = Math.max(z, ZS);
      camera.position.set(8.5 + 2 * c, 2.8 + 2.4 * c, follow + 3.5 + 2.5 * c);
      camera.lookAt(0, 2.0 + 1.2 * c, follow - 2.5 - 2 * c);
    },
  };
}

// ------------------------------------------------------- the Barcelona Olympics

function barcelona(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#0b1026', '#24305e', 80, 300);
  light(scene, '#6074A1', '#24305e', 0.9, 1.1, [20, 50, 30], '#cfd8ff');
  scene.add(baseplate(300, '#6C6E68'));
  // The track and the infield.
  const A = 22;
  const B = 14;
  const oval = (r: number, h: number, color: string, y: number) => {
    const m = mesh(new CylinderGeometry(1, 1, h, 64), plastic(color), 0, y + h / 2, 0);
    m.scale.set(r * (A / B), 1, r);
    return m;
  };
  scene.add(oval(B + 2.4, 0.12, '#FF698F', 0), oval(B, 0.16, '#4b8a3c', 0));
  // The stands: rising tiers all round, packed with people.
  const N = 96;
  const tiers = 9;
  const seat = new InstancedMesh(new BoxGeometry(1, 1, 1), plastic('#A0A5A9'), N * tiers);
  const heads = new InstancedMesh(new BoxGeometry(0.28, 0.32, 0.28), new MeshStandardMaterial({ roughness: 0.5 }), N * tiers * 3);
  const m4 = new Matrix4();
  const col = new Color();
  const palette = ['#FFFFFF', '#F2CD37', '#c8102e', '#9FC3E9', '#F8BB3D', '#E4ADC8', '#A0BCAC'];
  let hk = 0;
  for (let k = 0; k < tiers; k++) {
    const r = B + 4 + k * 1.1;
    const y = 0.55 * (k + 1);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const x = Math.cos(a) * r * (A / B);
      const z = Math.sin(a) * r;
      const len = ((Math.PI * 2 * r * (1 + A / B)) / 2 / N) * 1.08;
      m4.makeRotationY(-Math.atan2(z * (A / B), x / (A / B)) + Math.PI / 2);
      m4.scale(new Vector3(len, y, 1.15));
      m4.setPosition(x, y / 2, z);
      seat.setMatrixAt(k * N + i, m4);
      for (let j = 0; j < 3; j++) {
        const u = a + ((j - 1) / N) * Math.PI * 2 * 0.3;
        m4.makeTranslation(Math.cos(u) * r * (A / B), y + 0.18, Math.sin(u) * r);
        heads.setMatrixAt(hk, m4);
        heads.setColorAt(hk, col.set(palette[(hk * 7 + k) % palette.length]));
        hk++;
      }
    }
  }
  scene.add(seat, heads);
  // Camera flashes twinkling in the crowd.
  const fN = 160;
  const flashGeo = new BufferGeometry();
  const fPos = new Float32Array(fN * 3);
  for (let i = 0; i < fN; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = B + 4 + Math.random() * tiers * 1.1;
    fPos.set([Math.cos(a) * r * (A / B), 0.55 * ((r - B - 4) / 1.1 + 1) + 0.5, Math.sin(a) * r], i * 3);
  }
  flashGeo.setAttribute('position', new BufferAttribute(fPos, 3));
  const flashM = new PointsMaterial({ color: '#ffffff', size: 0.9, map: softDot(), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.9 });
  const flashes = new Points(flashGeo, flashM);
  scene.add(flashes);
  // Floodlight towers on the rim.
  const lamp = glow('#fff6dd');
  for (const a of [0.6, 2.5, 3.8, 5.7]) {
    const x = Math.cos(a) * (B + 15) * (A / B);
    const z = Math.sin(a) * (B + 15);
    scene.add(round(0.3, 14, '#A0A5A9', x, 0, z, 8), box(3, 1.6, 0.4, lamp, x, 14, z).rotateY(-a + Math.PI / 2));
  }
  // The cauldron on its pedestal above the stands at the west end.
  const CX = -(B + 15) * (A / B) + 4;
  scene.add(round(0.7, 9.5, '#FFFFFF', CX, 0, 0, 14), mesh(new CylinderGeometry(1.5, 0.7, 1.2, 18), plastic('#A0A5A9'), CX, 10.1, 0));
  const CAUL = new Vector3(CX, 10.7, 0);
  const fire = flames(1400, 1.6);
  const bigLight = new PointLight('#ffb050', 0, 90, 1.2);
  bigLight.position.set(CX, 13, 0);
  scene.add(fire.points, bigLight);

  // The archer on his little stage, the torchbearer coming to light his arrow.
  const SX = 8;
  scene.add(round(1.3, 0.4, '#FFFFFF', SX, 0, 0, 20));
  const archer = person(scene, '#FFFFFF', null, '#24305e', SX, 0.4, 0, -Math.PI / 2);
  const bow = mesh(new TorusGeometry(0.6, 0.03, 6, 20, Math.PI), plastic('#3a3530'));
  bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
  bow.position.set(-0.07, -0.42, 0.05);
  archer.left.add(bow);
  const torchie = person(scene, '#FFFFFF', null, '#FFFFFF', 18, 0.16, 0, -Math.PI / 2);
  const torch = new Group();
  torch.add(round(0.05, 0.5, '#F2CD37', 0, -0.25, 0, 8));
  torch.position.set(0.07, -0.42, 0.1);
  torchie.right.add(torch);
  const torchTip = new Object3D();
  torchTip.position.set(0, 0.3, 0);
  torch.add(torchTip);
  // The arrow: on the string, then away on its arc to the cauldron.
  const arrow = new Group();
  arrow.add(round(0.025, 0.9, '#AA7D55', 0, -0.45, 0, 6), box(0.1, 0.18, 0.02, '#c8102e', 0, -0.42, 0));
  scene.add(arrow);
  const tip = new Object3D();
  tip.position.set(0, 0.45, 0);
  arrow.add(tip);

  // Athletes in their delegations on the infield, flags among them.
  const athletes: Fig[] = [];
  const kits = ['#c8102e', '#24305e', '#F2CD37', '#4b8a3c', '#FFFFFF', '#36AEBF', '#F8BB3D', '#AC78BA'];
  for (let g = 0; g < 8; g++) {
    const gx = -12 + (g % 4) * 6.2;
    const gz = g < 4 ? -6 : 5.5;
    for (let i = 0; i < 9; i++) {
      const f = person(scene, kits[g], i % 3 === 0 ? kits[(g + 3) % 8] : null, '#FFFFFF', gx + (i % 3) * 0.75, 0.16, gz + Math.floor(i / 3) * 0.75, -Math.PI / 2 + 0.4 * Math.sign(gz) * -1);
      athletes.push(f);
    }
    const fp = flagPole(bands([kits[g], '#FFFFFF', kits[(g + 2) % 8]], 1.0, 0.7), 2.6);
    fp.position.set(gx - 0.8, 0.16, gz + 0.75);
    scene.add(fp);
  }
  const sparks = fireworks(2400, 0.7);
  scene.add(sparks.points);
  const trail = flames(500, 0.7);
  scene.add(trail.points);

  const T_LIT = 2.2;
  const T_SHOOT = 4.2;
  const T_HIT = 5.8;
  const start = new Vector3(SX - 0.6, 2.1, 0.0);
  const arc = (u: number) => new Vector3().lerpVectors(start, CAUL.clone().add(new Vector3(0, 0.6, 0)), u).add(new Vector3(0, 18 * 4 * u * (1 - u), 0));
  const camera = new PerspectiveCamera(45, aspect, 0.1, 600);
  const v = new Vector3();
  const D = 10;
  let nextBurst = 6.3;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      // The torchbearer runs to the stage and holds out the flame.
      follow(torchie, (tt) => [18 - 8.4 * smooth(0.2, 1.9, tt), 0.0], t, -Math.PI / 2, 0.16, 0, true);
      torchie.right.rotation.x = -1.0 - 0.4 * smooth(1.8, 2.2, t);
      torchie.group.updateMatrixWorld();
      torchTip.getWorldPosition(v);
      trail.emit(v, 2, 0.15, 1.4, 0.4);
      // The draw: bow arm out toward the cauldron, the string hand back.
      const draw = smooth(2.8, 3.9, t);
      archer.left.rotation.x = -1.55 * smooth(2.4, 2.9, t);
      archer.left.rotation.z = -0.35 * smooth(2.4, 2.9, t);
      archer.right.rotation.x = -1.5 * smooth(2.4, 2.9, t);
      archer.right.rotation.z = 0.25 + 0.5 * draw * (1 - smooth(T_SHOOT, T_SHOOT + 0.15, t));
      if (t < T_SHOOT) {
        // On the string, aimed high toward the cauldron.
        arrow.position.set(SX - 0.4 - 0.1 * (1 - draw), 1.55 + 0.6 * smooth(2.4, 2.9, t), 0.25);
        arrow.rotation.set(0, 0, Math.PI / 2 + 0.55 * smooth(2.8, 3.8, t));
        if (t < 2.4) arrow.position.set(SX + 0.25, 1.2, 0.3), arrow.rotation.set(0, 0, 0);
      } else {
        const u = Math.min(1, (t - T_SHOOT) / (T_HIT - T_SHOOT));
        const p = arc(u);
        const q = arc(Math.min(1, u + 0.01));
        arrow.position.copy(p);
        const d = q.sub(p);
        arrow.rotation.set(0, 0, Math.atan2(-d.x, d.y));
        arrow.visible = u < 1;
      }
      if (t > T_LIT && arrow.visible) {
        arrow.updateMatrixWorld();
        tip.getWorldPosition(v);
        trail.emit(v, t > T_SHOOT ? 6 : 2, 0.2, 0.8, t > T_SHOOT ? 0.7 : 0.35);
      }
      trail.update(dt);
      // The cauldron catches with a whoosh.
      const lit = smooth(T_HIT, T_HIT + 0.4, t);
      if (lit > 0) fire.emit(CAUL, Math.round(30 * lit), 2.2 + 1.2 * (1 - smooth(T_HIT + 0.4, T_HIT + 1.5, t)), 4.5, 1.3);
      fire.update(dt);
      bigLight.intensity = 140 * lit * (0.85 + 0.15 * Math.sin(t * 17));
      // Fireworks over the stadium; the athletes cheer.
      if (t > nextBurst) {
        nextBurst += 0.45;
        const a = Math.random() * Math.PI * 2;
        sparks.burst(new Vector3(-26 + Math.cos(a) * 14, 15 + Math.random() * 8, Math.sin(a) * 14), 160, palette[Math.floor(Math.random() * palette.length)], 7);
      }
      sparks.update(dt);
      const joy = smooth(T_HIT, T_HIT + 0.5, t);
      athletes.forEach((f, k) => cheer(f, t, k, 0.25 + 0.75 * joy));
      // Flashes.
      flashM.opacity = 0.4 + 0.6 * Math.random() * (0.5 + joy);
      flashes.rotation.y = Math.floor(t * 8) * 0.37;
      // Behind the archer, along the arrow's flight, then wide over the stadium.
      const c1 = smooth(T_SHOOT - 0.4, T_HIT, t);
      const c2 = smooth(T_HIT + 0.6, D, t);
      camera.position.set(15 - 2 * c1 + 4 * c2, 2.6 + 3 * c1 + 9 * c2, 4.5 + 2 * c1 + 18 * c2);
      camera.lookAt(SX - 6 - 16 * c1 - 10 * c2 + 0 * t, 2.6 + 10 * c1 - 6 * c2, -0.5 * c1);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^the alhambra$/i, build: alhambra, caption: 'The Court of the Lions, the Alhambra, Granada · c. 1370' },
  { test: /^the fall of granada$/i, build: granada, caption: 'Granada · 2 January 1492' },
  { test: /^columbus sets sail$/i, build: palos, caption: 'Palos de la Frontera · 3 August 1492' },
  { test: /^the spanish armada$/i, build: armada, caption: 'The Armada in the English Channel · 1588' },
  { test: /^don quixote$/i, build: quixote, caption: 'La Mancha · Don Quixote, 1605' },
  { test: /^the barcelona olympics$/i, build: barcelona, caption: 'Montjuïc, Barcelona · 25 July 1992' },
];

