import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

import {
  bands,
  box,
  camel,
  amble,
  camPath,
  curvedRoof,
  fireworks,
  flagPole,
  glow,
  headwear,
  light,
  Panes,
  person,
  robe,
  round,
  slab,
  solid,
  tree,
  walk,
  type Fig,
} from './asia-kit';
import { baseplate, brick, mesh, plastic, sky, smoke, smooth, spray, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * China in toy bricks: the Terracotta Army in its pit, a Silk Road caravan,
 * Zheng He's treasure fleet, the Forbidden City, the proclamation at
 * Tiananmen and the Bird's Nest on the night of 8 August 2008.
 */

// ------------------------------------------------------------------ helpers

/** Every part of a minifig in one material: a clay statue. Stays clickable. */
function statue(f: Fig, color: string): void {
  const m = plastic(color);
  f.group.traverse((o) => {
    const x = o as Mesh;
    if (x.isMesh) x.material = m;
  });
}

/** A small brick horse facing +z, legs on pivots. */
function horse(coat: string, mane = '#3a3530') {
  const g = new Group();
  const c = plastic(coat);
  const dark = plastic(mane);
  g.add(box(0.52, 0.6, 1.5, c, 0, 0.85));
  const neck = box(0.36, 0.8, 0.4, c);
  neck.position.set(0, 1.62, 0.7);
  neck.rotation.x = 0.55;
  g.add(neck);
  const head = new Group();
  head.position.set(0, 1.95, 0.95);
  head.add(box(0.3, 0.32, 0.66, c, 0, -0.16, 0.22), box(0.31, 0.12, 0.12, dark, 0, -0.18, 0.5));
  head.add(box(0.06, 0.16, 0.08, c, -0.09, 0.14, -0.04), box(0.06, 0.16, 0.08, c, 0.09, 0.14, -0.04));
  g.add(head);
  g.add(box(0.1, 0.5, 0.5, dark, 0, 1.4, 0.68).rotateX(0.55));
  const legs: Group[] = [];
  for (const [x, z] of [[-0.15, 0.58], [0.15, 0.58], [-0.15, -0.58], [0.15, -0.58]]) {
    const p = new Group();
    p.position.set(x, 0.95, z);
    p.add(box(0.15, 0.8, 0.17, c, 0, -0.9, 0), box(0.17, 0.12, 0.19, dark, 0, -0.95, 0));
    g.add(p);
    legs.push(p);
  }
  solid(g, 'horse', -0.29, 0.29, -0.86, 1.5, 0, 2.2);
  return { group: g, legs, head };
}

/** The red flag with five yellow stars, hoist at x = 0, top edge at y = 0. */
function starFlag(w = 1.8, h = 1.2): Group {
  const f = bands(['#c8102e'], w, h);
  const s = (x: number, y: number, r: number) => mesh(new CylinderGeometry(r, r, 0.08, 5), plastic('#F2CD37'), x * w, -y * h, 0).rotateX(Math.PI / 2);
  f.add(s(0.17, 0.25, h * 0.15), s(0.33, 0.1, h * 0.05), s(0.4, 0.2, h * 0.05), s(0.4, 0.35, h * 0.05), s(0.33, 0.45, h * 0.05));
  return f;
}

/** A red paper lantern, its top at the origin. */
function lantern(r = 0.4): Group {
  const g = new Group();
  const body = mesh(new SphereGeometry(r, 16, 10), new MeshStandardMaterial({ color: '#e0353a', roughness: 0.5, emissive: '#c0202a', emissiveIntensity: 0.35 }), 0, -r * 1.1);
  body.scale.y = 0.85;
  g.add(round(0.03, r * 0.3, '#F2CD37', 0, -0.25 * r, 0, 6), body, round(r * 0.45, r * 0.12, '#F2CD37', 0, -r * 0.35, 0), round(r * 0.45, r * 0.12, '#F2CD37', 0, -r * 1.95, 0));
  for (let k = 0; k < 5; k++) g.add(box(0.025, r * 0.6, 0.025, '#F2CD37', Math.cos(k * 1.26) * r * 0.25, -r * 2.6, Math.sin(k * 1.26) * r * 0.25));
  return g;
}

/** A guardian lion on its plinth, facing +z. */
function lion(m: Material | string = '#6C6E68'): Group {
  const g = new Group();
  g.add(box(1.0, 0.7, 1.4, '#FFFFFF', 0, 0, 0), box(1.1, 0.12, 1.5, '#E4CD9E', 0, 0.7, 0));
  g.add(box(0.6, 0.6, 0.9, m, 0, 0.82, -0.1), box(0.62, 0.62, 0.55, m, 0, 1.3, 0.2));
  g.add(mesh(new SphereGeometry(0.36, 12, 8), typeof m === 'string' ? plastic(m) : m, 0, 2.1, 0.28));
  for (let k = 0; k < 6; k++) g.add(mesh(new SphereGeometry(0.1, 8, 6), typeof m === 'string' ? plastic(m) : m, Math.cos(k) * 0.3, 2.3 + Math.sin(k * 2) * 0.1, 0.18));
  g.add(mesh(new SphereGeometry(0.2, 10, 8), typeof m === 'string' ? plastic(m) : m, 0.18, 0.95, 0.55));
  return solid(g, 'lion', -0.55, 0.55, -0.75, 0.75, 0, 2.6);
}

/** A bronze incense burner on three legs; smoke rises from `mouth`. */
function burner(): { group: Group; mouth: Vector3 } {
  const g = new Group();
  const b = new MeshStandardMaterial({ color: '#6b5a3a', metalness: 0.5, roughness: 0.4 });
  for (let k = 0; k < 3; k++) g.add(round(0.07, 0.5, b, Math.cos(k * 2.1) * 0.35, 0, Math.sin(k * 2.1) * 0.35, 8));
  g.add(mesh(new SphereGeometry(0.5, 16, 10), b, 0, 0.8), round(0.42, 0.2, b, 0, 1.15, 0), mesh(new ConeGeometry(0.5, 0.5, 6), b, 0, 1.7));
  return { group: solid(g, 'burner', -0.5, 0.5, -0.5, 0.5, 0, 2), mouth: new Vector3(0, 1.4, 0) };
}

/** A white marble balustrade along x, `n` posts. */
function balustrade(n: number, gap = 0.8): Group {
  const g = new Group();
  const w = plastic('#FFFFFF');
  for (let k = 0; k < n; k++) g.add(box(0.14, 0.6, 0.14, w, (k - (n - 1) / 2) * gap, 0, 0), mesh(new SphereGeometry(0.09, 8, 6), w, (k - (n - 1) / 2) * gap, 0.68, 0));
  g.add(box((n - 1) * gap, 0.1, 0.08, w, 0, 0.42, 0), box((n - 1) * gap, 0.08, 0.08, w, 0, 0.12, 0));
  return g;
}

// ------------------------------------------------------------- Terracotta Army

/** The pit near Xi'an: ranks of clay soldiers in their corridors, archaeologists at work. */
function terracotta(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 60, 220);
  light(scene, '#fff1dc', '#8a6a45', 1.1, 2.0, [-25, 40, 30], '#ffe8c8');
  // The pit floor, and the ground around it a brick course higher.
  scene.add(baseplate(200, '#AA7D55'));
  const RIM = 2.4;
  const earth = '#E4CD9E';
  scene.add(slab(60, 30, RIM, earth, 0, 0, -21), slab(60, 30, RIM, earth, 0, 0, 25), slab(24, 16, RIM, earth, -28, 0, 2), slab(24, 16, RIM, earth, 32, 0, 2));
  // Earth partition walls between the corridors, with roof timbers once laid across them.
  const corridors = [-4.5, -1.5, 1.5, 4.5];
  const walls = [-6, -3, 0, 3, 6];
  for (const z of walls) {
    scene.add(solid(slab(28, 0.9, 0.8, '#F6D7B3', -2, 0, z), 'wall', -14, 14, -0.45, 0.45, 0, 0.8));
    for (let k = 0; k < 7; k++) scene.add(box(0.26, 0.16, 1.0, '#8a5a32', -14.5 + k * 4, 0.8, z));
  }
  // The soldiers: four corridors, two files each, facing east (+x).
  const tones = ['#AA7D55', '#E4CD9E', '#AA7D55', '#F6D7B3'];
  const soldiers: Fig[] = [];
  corridors.forEach((cz, ci) => {
    for (let i = 0; i < 12; i++) {
      for (const dz of [-0.55, 0.55]) {
        const x = -12.5 + i * 1.6 + (ci % 2) * 0.3;
        // The front of the second corridor holds a chariot instead.
        if (ci === 1 && i > 8) continue;
        const f = person(scene, '#AA7D55', null, '#AA7D55', x, 0, cz + dz, Math.PI / 2);
        // Armour of small plates, a topknot, a hand closed round a spear long gone.
        f.group.add(box(0.5, 0.36, 0.3, '#E4CD9E', 0, 0.74, 0), box(0.52, 0.06, 0.32, '#AA7D55', 0, 0.86, 0), box(0.52, 0.06, 0.32, '#AA7D55', 0, 0.98, 0));
        f.group.add(mesh(new SphereGeometry(0.08, 10, 8), plastic('#AA7D55'), 0.06, 1.56, -0.06));
        if ((i + ci) % 3 === 0) f.right.rotation.x = -0.6;
        else f.left.rotation.x = f.right.rotation.x = -0.2;
        statue(f, tones[(i * 3 + ci + (dz > 0 ? 1 : 0)) % 4]);
        soldiers.push(f);
      }
    }
  });
  // A chariot with two horses at the head of the second corridor.
  for (const dz of [-0.4, 0.4]) {
    const h = horse('#AA7D55', '#AA7D55');
    h.group.position.set(4.2, 0, corridors[1] + dz);
    h.group.rotation.y = Math.PI / 2;
    h.group.traverse((o) => ((o as Mesh).isMesh ? ((o as Mesh).material = plastic('#AA7D55')) : null));
    scene.add(h.group);
  }
  const chariot = new Group();
  chariot.add(box(1.2, 0.5, 1.6, '#E4CD9E', 0, 0.7, 0), box(1.2, 0.08, 1.6, '#AA7D55', 0, 1.2, 0));
  for (const z of [-0.95, 0.95]) chariot.add(mesh(new TorusGeometry(0.6, 0.08, 6, 16), plastic('#AA7D55'), 0, 0.65, z));
  chariot.add(box(2.4, 0.1, 0.1, '#AA7D55', 2.0, 1.0, 0));
  chariot.position.set(2.4, 0, corridors[1]);
  scene.add(solid(chariot, 'chariot', -0.7, 2.4, -1.05, 1.05, 0, 1.4));
  const driver = person(chariot, '#AA7D55', null, '#AA7D55', -0.2, 0.75, 0, Math.PI / 2);
  statue(driver, '#E4CD9E');
  driver.left.rotation.x = driver.right.rotation.x = -1.1;

  // The dig at the east end: a worker brushing a soldier, one kneeling with a trowel, a sieve, buckets, a wheelbarrow.
  const brushers: Fig[] = [];
  const dig = (x: number, z: number, ry: number, torso: string, kneel = false) => {
    const f = person(scene, torso, null, '#6074A1', x, kneel ? -0.3 : 0, z, ry);
    headwear(f, 'cap', '#FFFFFF');
    f.right.add(box(0.06, 0.06, 0.34, '#AA7D55', 0.07, -0.42, 0.18), box(0.1, 0.12, 0.08, '#F2CD37', 0.07, -0.42, 0.36));
    brushers.push(f);
    return f;
  };
  dig(8.6, corridors[0] + 0.55, -Math.PI / 2, '#FFFFFF');
  dig(8.6, corridors[2] - 0.55, -Math.PI / 2, '#9FC3E9', true);
  dig(8.2, corridors[3], -Math.PI / 2 - 0.4, '#FFFFFF');
  // Half-dug warriors still in the earth: only their shoulders and heads show.
  for (const [x, z] of [[10.6, corridors[0]], [10.4, corridors[2]], [11.2, corridors[3] + 0.4]] as [number, number][]) {
    const f = person(scene, '#AA7D55', null, '#AA7D55', x, -0.7, z, Math.PI / 2);
    statue(f, '#E4CD9E');
    scene.add(mesh(new SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#E4CD9E'), x + 0.6, 0, z));
  }
  for (const [x, z, c] of [[9.4, -3.9, '#FF698F'], [9.6, 2.1, '#F2CD37'], [12.5, 5.0, '#FF698F']] as [number, number, string][]) scene.add(solid(round(0.22, 0.35, c, x, 0, z, 12), 'bucket', -0.22, 0.22, -0.22, 0.22, 0, 0.4));
  const sieve = new Group();
  sieve.add(round(0.5, 0.12, '#AA7D55', 0, 0.8, 0), round(0.04, 0.8, '#5c3a21', -0.4, 0, 0, 6), round(0.04, 0.8, '#5c3a21', 0.4, 0, 0, 6));
  sieve.position.set(12.8, 0, -1.5);
  scene.add(solid(sieve, 'sieve', -0.5, 0.5, -0.5, 0.5, 0, 1));
  // The barrow man works his way down the east aisle, past the dig.
  const barrowMan = person(scene, '#36AEBF', null, '#3a3530', 14, 0, 6, Math.PI);
  headwear(barrowMan, 'cap', '#F2CD37');
  barrowMan.left.rotation.x = barrowMan.right.rotation.x = -0.6;
  const barrow = new Group();
  barrow.add(box(0.8, 0.4, 1.0, '#6C6E68', 0, 0.35, 0), box(0.7, 0.18, 0.85, '#AA7D55', 0, 0.62, 0));
  barrow.add(mesh(new TorusGeometry(0.22, 0.07, 6, 12), plastic('#3a3530'), 0, 0.22, 0.6).rotateY(Math.PI / 2));
  for (const x of [-0.3, 0.3]) barrow.add(box(0.06, 0.06, 1.2, '#8a5a32', x, 0.55, -0.7));
  scene.add(barrow);

  // The viewing walkway along the north rim, visitors at the rail.
  const walkway = new Group();
  walkway.add(box(40, 0.2, 2.2, '#A0A5A9', 0, RIM, 0));
  for (let k = 0; k < 41; k++) walkway.add(box(0.08, 0.9, 0.08, '#6C6E68', -20 + k, RIM + 0.2, 1.05));
  walkway.add(box(40, 0.08, 0.1, '#6C6E68', 0, RIM + 1.05, 1.05));
  walkway.position.set(0, 0, -8.6);
  scene.add(walkway);
  const visitors: { f: Fig; x0: number; v: number; k: number }[] = [];
  const coats = ['#FF698F', '#36AEBF', '#F2CD37', '#AC78BA', '#FFFFFF', '#DFEEA5', '#6074A1'];
  for (let k = 0; k < 12; k++) {
    const x0 = -16 + k * 2.8;
    const v = k % 3 === 0 ? 0.5 * (k % 2 ? 1 : -1) : 0;
    const f = person(scene, coats[k % 7], k % 4 === 1 ? '#FFFFFF' : null, k % 2 ? '#3a3530' : '#6074A1', x0, RIM + 0.2, -8.6 + (v ? -0.5 : 0.4), v ? (v > 0 ? Math.PI / 2 : -Math.PI / 2) : 0);
    if (!v && k % 2 === 0) {
      f.right.add(box(0.2, 0.14, 0.12, '#3a3530', 0.07, -0.45, 0.1));
      f.right.rotation.x = f.left.rotation.x = -1.5;
    }
    visitors.push({ f, x0, v, k });
  }
  // Floodlights on the rim.
  for (const x of [-16, 0, 16]) {
    const l = new Group();
    l.add(round(0.08, 3, '#6C6E68'), box(0.6, 0.4, 0.4, '#6C6E68', 0, 3, 0), box(0.5, 0.3, 0.05, glow('#fff6d8'), 0, 3.05, 0.21));
    l.position.set(x, RIM, -10.3);
    scene.add(l);
  }
  for (let k = 0; k < 6; k++) scene.add(tree(1.1).translateX(-24 + k * 9.5).translateY(RIM).translateZ(-14 - (k % 2) * 2));

  const dust = smoke(160, '#F6D7B3', 0.5);
  scene.add(dust.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 400);
  const cam = camPath([
    [0, [17, 8.5, 11], [3, 0.4, -1]],
    [5, [2, 6.5, 10.5], [-6, 0.4, -1]],
    [10, [-17, 5.5, 7], [-2, 0.4, -1]],
  ]);
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      brushers.forEach((f, k) => {
        const s = Math.sin(t * (5 + k) + k);
        f.right.rotation.x = -1.1 + 0.25 * s;
        f.right.rotation.z = 0.2 * s;
        f.left.rotation.x = -0.4;
        if (Math.random() < 0.15) dust.emit(f.group.localToWorld(new Vector3(0, 0.9, 0.6)), 1, new Vector3(0, 0.25, 0), 0.3);
      });
      // Push the barrow north along the aisle east of the dig, stop, tip it.
      const bz = 6 - 9 * smooth(0.5, 7.5, t);
      const bx = 14;
      const d = 9 * smooth(0.5, 7.5, t);
      barrowMan.group.position.set(bx, walk(barrowMan, d, 0, 0.42 * Math.min(1, (1 - Math.abs(smooth(0.5, 7.5, t) * 2 - 1)) * 3), false), bz);
      barrow.position.set(bx, 0, bz - 1.3);
      barrow.rotation.y = Math.PI;
      (barrow.children[2] as Mesh).rotation.x = -d / 0.22;
      for (const { f, x0, v, k } of visitors) {
        if (v) {
          const x = x0 + v * t;
          f.group.position.x = x;
          f.group.position.y = RIM + 0.2 + walk(f, Math.abs(v * t), k);
        } else if (k % 2) f.right.rotation.x = -0.3 - 1.0 * smooth(2 + k * 0.3, 2.6 + k * 0.3, t) * (0.6 + 0.4 * Math.sin(t * 2 + k));
      }
      dust.update(dt, 2.5);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------------ Silk Road

/** A caravan crossing the dunes at sunset toward the gate tower, a beacon smoking on the ridge. */
function silkRoad(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#E1D5ED', '#F8BB3D', 70, 260);
  light(scene, '#ffd9b0', '#AA7D55', 0.95, 2.3, [60, 18, 10], '#ffc58a', 50);
  scene.add(baseplate(260, '#E4CD9E'));
  // Dunes: long sand ridges behind and beside the track.
  const sand = plastic('#E4CD9E');
  const sandDark = plastic('#F8BB3D');
  for (const [x, z, sx, sy, sz, m] of [
    [-20, -22, 18, 5, 8, sand], [8, -28, 22, 7, 9, sandDark], [34, -20, 14, 4, 7, sand], [-40, -10, 12, 3.5, 7, sandDark],
    [-10, 18, 16, 3, 6, sand], [26, 20, 18, 3.5, 7, sandDark], [-36, 24, 14, 4, 6, sand],
  ] as [number, number, number, number, number, Material][]) {
    const d = mesh(new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
    d.scale.set(sx, sy, sz);
    d.position.set(x, 0, z);
    scene.add(d);
  }
  // The gate: a square rammed-earth fort with a door, and a watchtower on top.
  const gate = new Group();
  gate.add(box(8, 6, 8, '#E4CD9E', 0, 0, 0), box(8.4, 0.4, 8.4, '#AA7D55', 0, 6, 0));
  gate.add(box(1.8, 2.6, 0.1, '#3a3530', 0, 0, 4.02));
  for (let k = 0; k < 10; k++) gate.add(brick(1, 1, 3, '#E4CD9E').translateX(-3.8 + k * 0.84).translateY(6.4).translateZ(4.0));
  const tower = new Group();
  tower.add(box(3, 2, 3, '#FF698F', 0, 0, 0));
  tower.add(curvedRoof(4.4, 4.4, 1.1, '#6C6E68', 0, 2, 0));
  tower.position.set(0, 6.4, -1);
  gate.add(tower);
  const gFlag = flagPole(bands(['#c8102e', '#F2CD37'], 1.4, 0.9), 2.4);
  gFlag.position.set(2.6, 6.4, 2.6);
  gate.add(gFlag);
  gate.position.set(24, 0, -8);
  gate.rotation.y = -0.5;
  scene.add(solid(gate, 'gate', -4.2, 4.2, -4.2, 4.2, 0, 9));
  // Guards at the gate.
  [-1.6, 1.6].forEach((dx) => {
    const g = person(gate, '#c8102e', null, '#3a3530', dx, 0, 4.8, 0);
    headwear(g, 'helmet', '#6C6E68');
    g.right.add(round(0.03, 2.4, '#8a5a32', 0.07, -1.0, 0.05, 6), mesh(new ConeGeometry(0.07, 0.3, 8), plastic('#A0A5A9'), 0.07, 1.55, 0.05));
    return g;
  });
  // A beacon tower on the ridge, sending up its smoke.
  const beacon = new Group();
  beacon.add(box(2.2, 5, 2.2, '#E4CD9E', 0, 0, 0), box(2.6, 0.3, 2.6, '#AA7D55', 0, 5, 0), round(0.5, 0.4, '#3a3530', 0, 5.3, 0));
  beacon.position.set(-6, 0, -16);
  scene.add(solid(beacon, 'beacon', -1.1, 1.1, -1.1, 1.1, 0, 5.6));
  // Tamarisk scrub and a few poplars.
  for (const [x, z] of [[-12, 6], [4, 7], [14, 5.5], [-22, -4], [10, -6]] as [number, number][]) {
    const b = new Group();
    for (let k = 0; k < 4; k++) b.add(mesh(new SphereGeometry(0.5 + (k % 2) * 0.2, 8, 6), plastic(k % 2 ? '#A0BCAC' : '#DFEEA5'), Math.cos(k * 1.7) * 0.5, 0.4, Math.sin(k * 1.7) * 0.5));
    b.position.set(x, 0, z);
    scene.add(solid(b, 'scrub', -1, 1, -1, 1, 0, 1));
  }
  for (const [x, z] of [[15, -10], [17.5, -12], [31, -3]]) scene.add(tree(1.4, ['#DFEEA5', '#A0BCAC', '#DFEEA5']).translateX(x).translateZ(z));

  // The caravan: five camels on a lead line heading east (+x), merchants alongside.
  const SPEED = 1.05;
  const loads = ['#FF698F', '#9FC3E9', '#F2CD37', '#AC78BA', '#36AEBF'];
  const camels = loads.map((c, k) => {
    const cm = camel('#E4CD9E', c);
    cm.group.rotation.y = Math.PI / 2;
    scene.add(cm.group);
    return { cm, x0: -6 - k * 3.4, k };
  });
  // Ropes from each camel's head to the one in front's tail.
  const ropes = camels.slice(1).map(() => {
    const r = mesh(new CylinderGeometry(0.025, 0.025, 1, 5), plastic('#5c3a21'));
    scene.add(r);
    return r;
  });
  // A rider on the lead camel.
  const rider = person(camels[0].cm.group, '#36AEBF', null, '#3a3530', 0, 1.5, -0.05, 0);
  for (const leg of rider.group.children.slice(0, 3)) leg.visible = false;
  headwear(rider, 'turban', '#FFFFFF');
  rider.right.rotation.x = -0.7;
  const walkers: { f: Fig; x0: number; z: number; k: number }[] = [];
  const robes = ['#AA7D55', '#AC78BA', '#FFFFFF', '#6074A1', '#c8102e'];
  for (let k = 0; k < 5; k++) {
    // Each walks beside the gap between two camels, on the near side.
    const x0 = -4.3 - k * 3.4 - 1.7;
    const f = person(scene, robes[k], null, '#3a3530', x0, 0, 1.6, Math.PI / 2);
    headwear(f, k % 2 ? 'conical' : 'turban', k % 2 ? '#E4CD9E' : '#FFFFFF');
    robe(f, robes[k], false);
    if (k === 1) f.right.add(round(0.03, 1.8, '#8a5a32', 0.07, -1.0, 0.05, 6));
    walkers.push({ f, x0, z: 1.6, k });
  }
  // A dog trotting at the back.
  const dogG = new Group();
  dogG.add(box(0.3, 0.26, 0.7, '#AA7D55', 0, 0.26, 0), box(0.26, 0.26, 0.3, '#AA7D55', 0, 0.45, 0.4));
  scene.add(dogG);

  const dust = smoke(220, '#F6D7B3', 0.9);
  const signal = smoke(160, '#6C6E68', 2.2);
  scene.add(dust.points, signal.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-22, 5, 17], [-12, 1.8, 0]],
    [5, [-12, 6, 19], [-4, 2, -1]],
    [10, [-2, 7, 21], [8, 2.5, -4]],
  ]);
  const tmp = new Vector3();
  const tmp2 = new Vector3();
  return {
    scene,
    camera,
    duration: 10,
    exposure: () => 1.05,
    update(t, dt) {
      const d = SPEED * t;
      for (const { cm, x0, k } of camels) {
        cm.group.position.set(x0 + d, 0, 0);
        amble(cm, d * 1.6, k * 1.3);
        cm.head.rotation.x = 0.08 * Math.sin(t * 1.6 + k);
        if (Math.random() < 0.25) dust.emit(new Vector3(x0 + d - 0.6, 0.1, 0), 1, new Vector3(-0.3, 0.3, 0), 0.6);
      }
      ropes.forEach((r, i) => {
        const front = camels[i].cm.group;
        const back = camels[i + 1].cm;
        tmp.set(front.position.x - 0.85, 1.4, 0);
        back.head.getWorldPosition(tmp2);
        const dir = tmp.clone().sub(tmp2);
        r.position.copy(tmp2).addScaledVector(dir, 0.5);
        r.scale.set(1, dir.length(), 1);
        r.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
      });
      for (const { f, x0, z, k } of walkers) {
        f.group.position.set(x0 + d, walk(f, d, k), z);
        if (k === 1) f.right.rotation.x = -0.4;
      }
      dogG.position.set(-24 + d * 1.0 + Math.sin(t) * 0.3, Math.abs(Math.sin(t * 9)) * 0.06, 1.0);
      dogG.rotation.y = Math.PI / 2;
      if (Math.random() < 0.3) signal.emit(new Vector3(-6, 5.6, -16), 1, new Vector3(0.4, 1.6, 0.1), 0.5);
      gFlag.children[2].rotation.y = Math.sin(t * 2.4) * 0.25;
      dust.update(dt, 2);
      signal.update(dt, 6);
      cam(camera, t);
    },
  };
}

// -------------------------------------------------------------- treasure fleet

/** A junk: a hull of bricks with a high stern, battened sails on `masts`, painted eyes at the bow. Bow toward +x. */
function junk(len: number, masts: number, sailC = '#FF698F') {
  const g = new Group();
  const slices = Math.round(len / 0.8);
  const hullC = '#8a5a32';
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 0.8;
    const u = k / (slices - 1); // 0 stern, 1 bow
    const beam = Math.max(3, Math.round((len * 0.42) * (1 - 0.55 * Math.pow(Math.abs(u - 0.45) / 0.55, 2)) / 0.4));
    // The sheer rises toward the stern, and a little at the bow.
    const lift = u < 0.25 ? (0.25 - u) * 4 * 1.4 : u > 0.85 ? (u - 0.85) * 4 : 0;
    for (let layer = 0; layer < 3; layer++) {
      const b = brick(2, Math.max(2, beam - (2 - layer) * 2), 3, layer === 2 ? '#F2CD37' : hullC, false);
      b.position.set(x, layer * 0.48, 0);
      g.add(b);
    }
    const deck = brick(2, beam, 1, '#E4CD9E');
    deck.position.set(x, 1.44 + lift, 0);
    g.add(deck);
    if (lift > 0.05) g.add(box(0.8, lift, beam * 0.4, u < 0.25 ? '#c8102e' : hullC, x, 1.44, 0));
    // Red gunwales along the deck's edges.
    for (const side of [-1, 1]) {
      const r = brick(2, 1, 2, '#c8102e', false);
      r.position.set(x, 1.6 + lift, side * (beam - 1) * 0.2);
      g.add(r);
    }
  }
  const deckY = 1.44 + 0.16;
  // A stern house with a curved roof.
  const sternX = -len / 2 + len * 0.12;
  g.add(box(len * 0.16, 1.2, len * 0.28, '#c8102e', sternX, deckY + 1.2, 0), curvedRoof(len * 0.2, len * 0.34, 0.5, '#F2CD37', sternX, deckY + 2.4, 0));
  // Eyes on the bow.
  for (const z of [-1, 1]) {
    const eye = new Group();
    eye.add(mesh(new CylinderGeometry(0.32, 0.32, 0.05, 16), plastic('#FFFFFF')).rotateX(Math.PI / 2), mesh(new CylinderGeometry(0.16, 0.16, 0.07, 12), plastic('#3a3530')).rotateX(Math.PI / 2));
    eye.position.set(len / 2 - 0.9, 1.05, z * (len * 0.12 + 0.05));
    eye.rotation.y = z * -0.25;
    g.add(eye);
  }
  // Masts with battened sails, tallest amidships.
  const sails: Group[] = [];
  for (let m = 0; m < masts; m++) {
    const u = masts === 1 ? 0.5 : m / (masts - 1);
    const x = -len * 0.26 + u * len * 0.6;
    const h = len * (0.55 + 0.25 * Math.sin(u * Math.PI)) ;
    g.add(round(0.12, h, '#5c3a21', x, deckY, 0, 10));
    const sail = new Group();
    const sw = h * 0.42;
    const sh = h * 0.72;
    sail.add(box(0.06, sh, sw, sailC, 0, 0, 0));
    for (let b = 0; b <= 6; b++) sail.add(box(0.1, 0.07, sw + 0.1, '#5c3a21', 0.02, (b / 6) * sh, 0));
    sail.position.set(x + 0.12, deckY + h * 0.22, -sw * 0.15);
    g.add(sail);
    sails.push(sail);
    const fl = flagPole(bands(['#F2CD37'], 0.9, 0.5), 0.8, '#5c3a21');
    fl.position.set(x, deckY + h, 0);
    g.add(fl);
  }
  solid(g, 'junk', -len / 2, len / 2, -len * 0.22, len * 0.22, 0, len);
  return { group: g, sails, deckY };
}

/** Zheng He's fleet under sail: the great treasure ship, escorts around it, all bow-first. */
function treasureFleet(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 80, 300);
  light(scene, '#eaf2ff', '#36AEBF', 1.0, 2.2, [30, 50, 30], '#fff2dc', 50);
  const sea = water(360, '#36AEBF', 0.18, 80, true);
  scene.add(sea.mesh);
  const flag = junk(18, 5, '#FF698F');
  scene.add(flag.group);
  const escorts = [
    { j: junk(10, 3, '#F8BB3D'), x: -6, z: -16 },
    { j: junk(9, 3, '#FF698F'), x: 10, z: -26 },
    { j: junk(11, 4, '#F8BB3D'), x: -22, z: -30 },
    { j: junk(8, 2, '#FF698F'), x: -18, z: 13 },
    { j: junk(9, 3, '#F8BB3D'), x: 18, z: -48 },
  ];
  for (const e of escorts) scene.add(e.j.group);
  // The crew on the great ship: sailors at the sheets, a drummer, the admiral on the stern deck under a parasol.
  const crew: Fig[] = [];
  const dy = flag.deckY;
  for (const [x, z, c] of [[-2, 1.6, '#FFFFFF'], [1.5, -1.6, '#6074A1'], [4.5, 1.4, '#FFFFFF'], [6.2, -1.2, '#6074A1'], [-4.5, -1.5, '#FFFFFF'], [0, 1.9, '#6074A1']] as [number, number, string][]) {
    const f = person(flag.group, c, null, '#3a3530', x, dy, z, z > 0 ? Math.PI : 0);
    headwear(f, 'conical', '#E4CD9E');
    crew.push(f);
  }
  const lookout = person(flag.group, '#6074A1', null, '#3a3530', 8.0, dy + 0.4, 0, Math.PI / 2);
  headwear(lookout, 'conical', '#E4CD9E');
  const admiral = person(flag.group, '#c8102e', '#3a3530', '#3a3530', -3.6, dy + 0.06, 0.9, Math.PI / 2);
  robe(admiral, '#c8102e');
  const aide = person(flag.group, '#AC78BA', '#3a3530', '#3a3530', -3.6, dy + 0.06, 2.0, Math.PI / 2);
  robe(aide, '#AC78BA');
  const drummer = person(flag.group, '#F2CD37', null, '#3a3530', -3.2, dy + 0.06, -1.0, Math.PI / 2);
  drummer.group.add(round(0.35, 0.4, '#c8102e', 0.0, 0.6, 0.42, 16));
  // Crew on the escorts too.
  for (const e of escorts) for (const x of [-1, 1.5]) headwear(person(e.j.group, '#FFFFFF', null, '#3a3530', x, e.j.deckY, 0.6, Math.PI / 2), 'conical', '#E4CD9E');
  const wake = spray(400, '#FFFFFF', 0.25);
  scene.add(wake.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const SPEED = 1.6;
  const cam = camPath([
    [0, [16, 5, 22], [0, 6, 0]],
    [5, [4, 7, 26], [-4, 6, -6]],
    [10, [-14, 10, 22], [-6, 6, -10]],
  ]);
  const ride = (g: Group, x: number, z: number, t: number, k: number) => {
    g.position.set(x, sea.height(x, z, t) * 0.8 - 0.55, z);
    g.rotation.z = (sea.height(x + 3, z, t) - sea.height(x - 3, z, t)) * 0.08;
    g.rotation.x = Math.sin(t * 0.9 + k) * 0.02;
  };
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      sea.update(t);
      const d = SPEED * t;
      ride(flag.group, -6 + d, 0, t, 0);
      escorts.forEach((e, k) => ride(e.j.group, e.x + d * (1 - 0.03 * k), e.z, t, k + 1));
      for (const s of [...flag.sails, ...escorts.flatMap((e) => e.j.sails)]) s.rotation.y = -0.35 + 0.03 * Math.sin(t * 1.4);
      crew.forEach((f, k) => {
        f.left.rotation.x = f.right.rotation.x = -1.2 - 0.5 * Math.max(0, Math.sin(t * 2.2 + k));
      });
      lookout.right.rotation.x = -2.4;
      admiral.right.rotation.x = -1.4 * smooth(3, 4, t) + 0.6 * smooth(7, 8, t);
      drummer.left.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 9));
      drummer.right.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 9 + Math.PI));
      if (Math.random() < 0.7) {
        const p = flag.group.localToWorld(new Vector3(9, 0.3, (Math.random() - 0.5) * 3));
        wake.burst(p, 2, 1.6);
        for (const e of escorts) if (Math.random() < 0.3) wake.burst(e.j.group.localToWorld(new Vector3(e.j.group.children.length ? 5 : 0, 0.3, 0)), 1, 1.2);
      }
      wake.update(dt, -0.5);
      cam(camera, t);
      camera.position.x += d;
      camera.lookAt(new Vector3(-4 + d, 6, -4));
    },
  };
}

// ------------------------------------------------------------ Forbidden City

/** The Hall of Supreme Harmony on its marble terraces; the emperor carried in, the court bowing. */
function forbiddenCity(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#fff4e2', '#8a7a5a', 1.05, 2.2, [-30, 45, 35], '#fff0d8', 50);
  scene.add(baseplate(260, '#A0A5A9'));
  // The courtyard paving and the imperial way up the middle.
  scene.add(slab(70, 50, 0.16, '#E4CD9E', 0, 0, 6), slab(4, 50, 0.32, '#FFFFFF', 0, 0, 6));
  // Three tiers of white marble terrace, with balustrades.
  const tiers = [[34, 16, 0], [30, 13, 1.2], [26, 10, 2.4]];
  const terrace = new Group();
  for (const [w, d, y] of tiers) {
    terrace.add(slab(w, d, 1.2, '#FFFFFF', 0, y, 0));
    for (const side of [-1, 1]) {
      const b = balustrade(Math.round(w / 1.6), 1.6);
      b.position.set(0, y + 1.2, side * (d / 2 - 0.15));
      if (side > 0) {
        // Gap in the front rail for the stairs.
        b.children.forEach((c) => {
          if (Math.abs(c.position.x) < 3) c.visible = false;
        });
        b.children.slice(-2).forEach((c) => (c.visible = false));
        terrace.add(balustrade(Math.round((w / 2 - 3) / 1.6), 1.6).translateX(-(w / 4 + 1.5)).translateY(y + 1.2).translateZ(d / 2 - 0.15));
        terrace.add(balustrade(Math.round((w / 2 - 3) / 1.6), 1.6).translateX(w / 4 + 1.5).translateY(y + 1.2).translateZ(d / 2 - 0.15));
      } else terrace.add(b);
    }
  }
  // Stairs up the front, a carved ramp between them.
  for (let k = 0; k < 9; k++) {
    for (const x of [-1.9, 1.9]) terrace.add(box(1.6, 0.4 * (k + 1), 0.6, '#FFFFFF', x, 0, 8 + 3.0 - k * 0.6));
  }
  const ramp = box(1.8, 0.2, 6, '#E4CD9E', 0, 0, 0);
  ramp.position.set(0, 1.8, 8.4);
  ramp.rotation.x = 0.6;
  terrace.add(ramp);
  terrace.position.z = -12;
  scene.add(solid(terrace, 'terrace', -17, 17, -8, 11.5, 0, 3.6));
  // The hall: red columns and walls, double yellow roof.
  const hall = new Group();
  const red = plastic('#c8102e');
  hall.add(box(22, 6, 8, red, 0, 0, -0.6));
  for (let k = 0; k < 12; k++) hall.add(round(0.32, 6, red, -10.5 + k * 1.9, 0, 3.6, 12));
  const lattice = new Panes();
  for (let k = 0; k < 11; k++) for (let r = 0; r < 4; r++) lattice.add(-9.6 + k * 1.9, 1.2 + r * 1.2, 3.42, 1.2, 0.9);
  hall.add(lattice.build(plastic('#F8BB3D')));
  hall.add(box(24, 0.5, 9.6, '#36AEBF', 0, 6, 0), box(24, 0.3, 9.6, '#F2CD37', 0, 6.5, 0));
  hall.add(curvedRoof(28, 13, 2.2, '#F2CD37', 0, 6.6, 0));
  hall.add(box(18, 2.2, 6, red, 0, 8.4, 0), curvedRoof(22, 10, 2.6, '#F2CD37', 0, 10.4, 0));
  hall.position.set(0, 3.6, -13);
  scene.add(solid(hall, 'hall', -12, 12, -5, 4, 0, 14));
  // Bronze burners and lions on the terrace and in the court.
  const burners = [-6, 6].map((x) => {
    const b = burner();
    b.group.position.set(x, 3.6, -7);
    scene.add(b.group);
    return b;
  });
  for (const x of [-4.2, 4.2]) scene.add(lion().translateX(x).translateZ(1.6));
  // The palace wall behind, and the roofs of the inner court beyond it.
  scene.add(box(80, 4.5, 1.2, red, 0, 0, -26), box(81, 0.5, 2, '#F2CD37', 0, 4.5, -26));
  for (const [x, w] of [[-26, 12], [-8, 10], [8, 10], [26, 12]] as [number, number][]) scene.add(box(w - 2, 4, 6, red, x, 0, -34), curvedRoof(w, 8, 1.8, '#F2CD37', x, 4, -34));
  // Side halls closing the court.
  for (const side of [-1, 1]) {
    const s = new Group();
    s.add(box(6, 3.4, 36, red), curvedRoof(7.6, 37, 1.4, '#F2CD37', 0, 3.4, 0));
    s.position.set(side * 30, 0, 6);
    scene.add(solid(s, 'side hall', -3, 3, -18, 18, 0, 5));
  }

  // The court: ranks of officials either side of the way, guards along the front, musicians.
  const robesC = ['#AC78BA', '#36AEBF', '#c8102e', '#6074A1', '#A0BCAC'];
  const officials: Fig[] = [];
  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        const x = side * (3.4 + r * 1.4);
        const z = 4 + c * 1.9;
        const f = person(scene, robesC[r % 5], '#3a3530', '#3a3530', x, 0.16, z, -side * Math.PI / 2);
        robe(f, robesC[r % 5]);
        f.group.add(box(0.26, 0.24, 0.05, '#F2CD37', 0, 0.85, 0.13));
        officials.push(f);
      }
    }
  }
  const guards: Fig[] = [];
  for (let k = 0; k < 10; k++) {
    const x = -14 + k * 3.1 + (k >= 5 ? 0.4 : -0.4);
    if (Math.abs(x) < 3) continue;
    const g = person(scene, '#F2CD37', null, '#3a3530', x, 3.6, -5.8, 0);
    headwear(g, 'helmet', '#c8102e');
    g.right.add(round(0.03, 2.6, '#8a5a32', 0.07, -1.0, 0.05, 6), mesh(new ConeGeometry(0.1, 0.4, 4), plastic('#A0A5A9'), 0.07, 1.8, 0.05));
    guards.push(g);
  }
  // The procession up the imperial way: banners, parasols, the sedan chair on eight bearers.
  const proc = new Group();
  scene.add(proc);
  const bearers: Fig[] = [];
  for (const [x, z] of [[-0.75, 1.2], [0.75, 1.2], [-0.75, -1.2], [0.75, -1.2], [-0.75, 2.1], [0.75, 2.1], [-0.75, -2.1], [0.75, -2.1]] as [number, number][]) {
    const b = person(proc, '#c8102e', '#3a3530', '#3a3530', x, 0, z, Math.PI);
    b.left.rotation.x = b.right.rotation.x = -0.3;
    bearers.push(b);
  }
  const chair = new Group();
  // An open chair: a seat, a back, four posts and a little roof, so the emperor can be seen.
  chair.add(box(1.1, 0.4, 1.2, '#c8102e', 0, 1.2, 0), box(1.1, 0.6, 0.12, '#F2CD37', 0, 1.6, 0.56));
  for (const [x, z] of [[-0.5, -0.55], [0.5, -0.55], [-0.5, 0.55], [0.5, 0.55]]) chair.add(round(0.05, 1.5, '#F2CD37', x, 1.6, z, 8));
  chair.add(box(1.3, 0.12, 1.4, '#c8102e', 0, 3.1, 0), curvedRoof(1.7, 1.7, 0.4, '#F2CD37', 0, 3.2, 0));
  for (const x of [-0.75, 0.75]) chair.add(box(0.1, 0.1, 5.0, '#5c3a21', x, 1.12, 0));
  proc.add(chair);
  const emperor = person(chair, '#F2CD37', '#3a3530', '#F2CD37', 0, 1.05, 0.15, Math.PI);
  for (const leg of emperor.group.children.slice(0, 2)) leg.visible = false;
  const heralds: Fig[] = [];
  for (const [x, z, kind] of [[-1.4, -4.2, 'banner'], [1.4, -4.2, 'banner'], [-1.4, 3.6, 'parasol'], [1.4, 3.6, 'parasol'], [0, -5.6, 'none']] as [number, number, string][]) {
    const f = person(proc, kind === 'parasol' ? '#F2CD37' : '#36AEBF', '#3a3530', '#3a3530', x, 0, z, Math.PI);
    robe(f, kind === 'parasol' ? '#F2CD37' : '#36AEBF');
    if (kind === 'banner') {
      const fl = flagPole(bands(['#F2CD37', '#c8102e'], 0.7, 1.4), 2.6, '#5c3a21');
      fl.position.set(0.07, -0.4, 0.05);
      f.right.add(fl);
      f.right.rotation.x = -0.3;
    }
    if (kind === 'parasol') {
      const p = new Group();
      p.add(round(0.03, 2.6, '#5c3a21', 0, 0, 0, 6), mesh(new ConeGeometry(0.8, 0.4, 12), plastic('#F2CD37'), 0, 2.7, 0), round(0.82, 0.25, '#c8102e', 0, 2.3, 0));
      p.position.set(0.07, -0.4, 0.05);
      f.right.add(p);
      f.right.rotation.x = -0.3;
    }
    heralds.push(f);
  }

  const incense = smoke(200, '#E1D5ED', 1.2);
  scene.add(incense.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [0, 4.5, 36], [0, 3, 10]],
    [5, [10, 7, 26], [0, 4, 0]],
    [10, [14, 11, 18], [0, 6, -10]],
  ]);
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      // The procession comes up the way and halts at the foot of the stairs.
      const s = smooth(0, 6.5, t);
      const z = 26 - 20 * s;
      const pace = 20 * s;
      proc.position.set(0, 0.32, z);
      const moving = t < 6.5 ? 1 : 0;
      bearers.forEach((b, k) => (b.group.position.y = walk(b, pace, k % 2 ? Math.PI : 0, 0.42 * moving, false)));
      heralds.forEach((h, k) => (h.group.position.y = walk(h, pace, k, 0.42 * moving, false)));
      chair.position.y = Math.abs(Math.sin(pace * 3)) * 0.04 * moving;
      emperor.right.rotation.x = -1.6 * smooth(6.6, 7.4, t);
      // Officials bow as the chair passes them.
      officials.forEach((f) => {
        const near = smooth(2.2, 0.6, Math.abs(f.group.position.z - z));
        const bow = Math.max(near, smooth(6.6, 7.4, t));
        f.group.rotation.x = 0;
        f.left.rotation.x = f.right.rotation.x = -1.3 * bow;
        f.group.position.y = 0.16;
        f.group.children[3].rotation.x = 0;
      });
      for (const b of burners) if (Math.random() < 0.35) incense.emit(b.group.localToWorld(b.mouth.clone()), 1, new Vector3(0.1, 0.8, 0), 0.2);
      incense.update(dt, 5);
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- Tiananmen

/** 1 October 1949: Tiananmen Gate, the rostrum, the crowd in the square and the new flag going up. */
function tiananmen(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#fff4e2', '#7a7a6a', 1.05, 2.2, [-25, 40, 40], '#fff0d8', 50);
  scene.add(baseplate(260, '#A0A5A9'));
  const red = plastic('#c8102e');
  // The gate: a red wall on a base, five arched doors, the hall on top with its double roof.
  const gate = new Group();
  gate.add(box(40, 7, 9, red, 0, 0, 0), box(41, 0.6, 9.6, '#FFFFFF', 0, 7, 0));
  for (const [x, w] of [[0, 2.6], [-5, 2.2], [5, 2.2], [-10, 1.8], [10, 1.8]] as [number, number][]) {
    gate.add(box(w, 3.4, 0.1, '#3a3530', x, 0, 4.52), mesh(new CylinderGeometry(w / 2, w / 2, 0.1, 18, 1, false, -Math.PI / 2, Math.PI), plastic('#3a3530'), x, 3.4, 4.52).rotateX(-Math.PI / 2));
  }
  // The portrait panel over the central door is left plain: a framed board.
  gate.add(box(2.6, 3.0, 0.12, '#F2CD37', 0, 3.8, 4.55), box(2.2, 2.6, 0.14, '#A0A5A9', 0, 4.0, 4.56));
  const rail = balustrade(40, 1.0);
  rail.position.set(0, 7.6, 4.4);
  gate.add(rail);
  gate.add(box(28, 4.6, 6.4, red, 0, 7.6, -0.8));
  for (let k = 0; k < 15; k++) gate.add(round(0.28, 4.6, red, -13.3 + k * 1.9, 7.6, 2.7, 12));
  gate.add(box(30, 0.4, 8, '#36AEBF', 0, 12.2, -0.6), curvedRoof(34, 11, 2.0, '#F2CD37', 0, 12.6, -0.6), box(24, 1.8, 5, red, 0, 14.2, -0.6), curvedRoof(28, 8.4, 2.4, '#F2CD37', 0, 16.0, -0.6));
  // Red lanterns along the rostrum's eaves.
  for (const x of [-12, -7, -2.2, 2.2, 7, 12]) gate.add(lantern(0.55).translateX(x).translateY(12.1).translateZ(3.6));
  // Banners hung on the wall either side of the doors (plain slogans boards).
  for (const x of [-15, 15]) gate.add(box(6, 1.6, 0.1, '#FFFFFF', x, 4.4, 4.55));
  gate.position.set(0, 0, -24);
  scene.add(solid(gate, 'gate', -20, 20, -4.5, 4.5, 0, 18));
  // The leaders on the rostrum, and a microphone stand.
  const rostrum: Fig[] = [];
  for (let k = 0; k < 9; k++) {
    const x = -4 + k;
    const f = person(gate, k === 4 ? '#6C6E68' : ['#3a3530', '#6074A1', '#AA7D55'][k % 3], k === 4 ? null : '#3a3530', '#3a3530', x, 7.6, 3.6, 0);
    rostrum.push(f);
  }
  const speaker = rostrum[4];
  gate.add(round(0.03, 1.3, '#3a3530', 0, 7.6, 4.0, 6), mesh(new SphereGeometry(0.1, 8, 6), plastic('#3a3530'), 0, 9.0, 4.0));
  // The Jinshui bridges across the moat in front.
  scene.add(slab(60, 2, 0.1, '#36AEBF', 0, 0, -17.5));
  for (const x of [-8, -4, 0, 4, 8]) {
    const b = new Group();
    b.add(box(2.4, 0.4, 3.2, '#FFFFFF', 0, 0.1, 0));
    b.add(balustrade(4, 0.8).rotateY(Math.PI / 2).translateX(1.2), balustrade(4, 0.8).rotateY(Math.PI / 2).translateX(-1.2));
    b.position.set(x, 0, -17.5);
    scene.add(b);
  }
  for (const x of [-12.5, 12.5]) {
    const hb = new Group();
    hb.add(box(1, 0.8, 1, '#FFFFFF'), round(0.35, 7, '#FFFFFF', 0, 0.8, 0, 8), box(2, 0.3, 0.3, '#FFFFFF', 0, 6.6, 0), mesh(new SphereGeometry(0.4, 8, 6), plastic('#FFFFFF'), 0, 8.1, 0));
    hb.position.set(x, 0, -15);
    scene.add(solid(hb, 'pillar', -1, 1, -0.5, 0.5, 0, 8));
  }
  for (const x of [-16, 16]) scene.add(lion('#A0A5A9').translateX(x).translateZ(-15).rotateY(0));

  // The flagpole in the square, the new flag climbing it.
  const POLE = 14;
  const pole = new Group();
  pole.add(box(2.4, 0.5, 2.4, '#FFFFFF'), round(0.12, POLE, '#d6d6d6', 0, 0.5, 0, 10), mesh(new SphereGeometry(0.2, 10, 8), plastic('#F2CD37'), 0, POLE + 0.6));
  pole.position.set(0, 0, -6);
  scene.add(solid(pole, 'flagpole', -1.2, 1.2, -1.2, 1.2, 0, POLE));
  const newFlag = starFlag(3.0, 2.0);
  newFlag.position.set(0.12, 2.6, 0);
  pole.add(newFlag);
  // The crowd: blocks of people with red flags, kept clear of the pole and the way to the gate.
  const crowd: { f: Fig; k: number; flag: Group | null }[] = [];
  const coats = ['#6074A1', '#A0A5A9', '#3a3530', '#FFFFFF', '#AA7D55', '#A0BCAC'];
  let k = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 22; c++, k++) {
      const x = -17 + c * 1.6 + (r % 2) * 0.5;
      const z = -11 + r * 1.9;
      if (Math.abs(x) < 2.4 && z < -3) continue;
      const f = person(scene, coats[k % 6], k % 4 === 0 ? '#3a3530' : null, k % 3 ? '#3a3530' : '#6074A1', x, 0, z, Math.PI + Math.sin(k) * 0.15);
      if (k % 4 === 0) headwear(f, 'cap', '#6074A1');
      let flag: Group | null = null;
      if (k % 5 === 2) {
        const fp = flagPole(bands(['#c8102e'], 0.9, 0.6), 1.6, '#AA7D55');
        fp.position.set(0.07, -0.4, 0.05);
        fp.rotation.x = 0.4;
        f.right.add(fp);
        flag = fp.children[2] as Group;
      }
      crowd.push({ f, k, flag });
    }
  }
  // Balloons to let go, and doves.
  const balloons: { m: Mesh; x: number; z: number; v: number; k: number }[] = [];
  const bc = ['#c8102e', '#F2CD37', '#FF698F', '#36AEBF', '#FFFFFF', '#AC78BA'];
  for (let i = 0; i < 40; i++) {
    const m = mesh(new SphereGeometry(0.35, 12, 8), plastic(bc[i % 6]));
    m.scale.y = 1.2;
    m.visible = false;
    scene.add(m);
    balloons.push({ m, x: -16 + (i % 20) * 1.7, z: -9 + Math.floor(i / 20) * 5, v: 1.6 + (i % 5) * 0.25, k: i });
  }
  const doves: { g: Group; l: Group; r: Group; k: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const g = new Group();
    g.add(mesh(new CylinderGeometry(0.12, 0.08, 0.6, 8), plastic('#FFFFFF')).rotateX(Math.PI / 2), mesh(new SphereGeometry(0.12, 8, 6), plastic('#FFFFFF'), 0, 0.06, 0.32));
    const wing = (s: number) => {
      const p = new Group();
      p.position.x = s * 0.08;
      p.add(box(0.5, 0.03, 0.3, '#FFFFFF', s * 0.25, 0, 0));
      g.add(p);
      return p;
    };
    const l = wing(-1);
    const r = wing(1);
    g.visible = false;
    scene.add(g);
    doves.push({ g, l, r, k: i });
  }
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [12, 5, 17], [0, 7, -16]],
    [4, [-8, 6, 12], [0, 9, -18]],
    [10, [2, 10, 20], [0, 11, -14]],
  ]);
  return {
    scene,
    camera,
    duration: 10,
    update(t, dt) {
      // The speaker reads the proclamation, then the flag climbs the pole.
      speaker.right.rotation.x = -0.9 - 0.2 * Math.sin(t * 3) * (t < 2.4 ? 1 : 0);
      speaker.left.rotation.x = -0.6;
      rostrum.forEach((f, i) => {
        if (i === 4) return;
        f.right.rotation.x = -2.6 * smooth(5.4, 6.0, t) * (0.7 + 0.3 * Math.sin(t * 4 + i));
      });
      const up = smooth(2.2, 6.4, t);
      newFlag.position.y = 2.6 + (POLE - 2.4 - 0.2) * up;
      newFlag.rotation.y = Math.sin(t * 2.2) * 0.18 * (0.4 + up);
      for (const { f, k, flag } of crowd) {
        const cheer = smooth(6.0, 6.6, t);
        if (flag) {
          f.right.rotation.x = -1.0 - 0.5 * Math.sin(t * 5 + k);
          flag.rotation.y = Math.sin(t * 5 + k) * 0.3;
        } else f.right.rotation.x = -2.6 * cheer * (0.6 + 0.4 * Math.sin(t * 5 + k));
        f.left.rotation.x = -2.4 * cheer * (0.6 + 0.4 * Math.sin(t * 4 + k * 2));
        f.group.position.y = Math.abs(Math.sin(t * 6 + k)) * 0.08 * cheer;
      }
      for (const b of balloons) {
        const t0 = 6.4 + (b.k % 10) * 0.05;
        b.m.visible = t > t0;
        const a = Math.max(0, t - t0);
        b.m.position.set(b.x + Math.sin(a * 1.3 + b.k) * 0.4 * a, 2.2 + b.v * a, b.z - a * 0.6);
      }
      for (const d of doves) {
        const t0 = 6.6 + d.k * 0.04;
        d.g.visible = t > t0;
        const a = Math.max(0, t - t0);
        const ang = d.k * 0.4 - 1.6;
        d.g.position.set(-1 + Math.sin(ang) * a * 4, 2 + a * 3, -8 + Math.cos(ang) * a * 4 - a);
        d.g.rotation.y = ang;
        d.l.rotation.z = 0.7 * Math.sin(t * 16 + d.k);
        d.r.rotation.z = -0.7 * Math.sin(t * 16 + d.k);
      }
      void dt;
      cam(camera, t);
    },
  };
}

// --------------------------------------------------------------- Bird's Nest

/** 8 August 2008, 8 pm: the Bird's Nest lit red, drummers on the field, fireworks, the cauldron lit. */
function birdsNest(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#141a33', '#3a3060', 80, 320);
  light(scene, '#6a6aa0', '#2a2030', 0.7, 0.6, [-30, 50, 20], '#c8c8ff', 60);
  scene.add(baseplate(300, '#3a3a3c'));
  const A = 30;
  const B = 24;
  // The bowl: tiers of seats in rings, rising outward; the field in the middle.
  const field = slab(2 * (A - 13), 2 * (B - 11), 0.16, '#A0BCAC', 0, 0, 0);
  scene.add(field);
  const seatGeo = new BoxGeometry(1, 1, 1);
  const tierCount = 9;
  const segs = 90;
  const seats = new InstancedMesh(seatGeo, new MeshStandardMaterial({ roughness: 0.5 }), tierCount * segs);
  const fans = new InstancedMesh(new BoxGeometry(0.3, 0.42, 0.3), new MeshStandardMaterial({ roughness: 0.5 }), tierCount * segs * 3);
  const m = new Matrix4();
  const q = new Quaternion();
  const col = new Color();
  let n = 0;
  let nf = 0;
  const fanC = ['#FF698F', '#FFFFFF', '#F2CD37', '#9FC3E9', '#c8102e', '#DFEEA5'];
  for (let tier = 0; tier < tierCount; tier++) {
    const s = 1 + tier * 0.068;
    const a = (A - 12.5) * s;
    const b = (B - 10.5) * s;
    const y = 0.6 + tier * 1.1;
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const x = Math.cos(th) * a;
      const z = Math.sin(th) * b;
      q.setFromAxisAngle(new Vector3(0, 1, 0), -Math.atan2(z * a * a, x * b * b));
      const len = (2 * Math.PI * Math.sqrt((a * a + b * b) / 2)) / segs + 0.05;
      m.compose(new Vector3(x, y / 2, z), q, new Vector3(1.6, y, len));
      seats.setMatrixAt(n, m);
      seats.setColorAt(n++, col.set(tier % 2 ? '#c8102e' : '#e0353a'));
      for (let j = 0; j < 3; j++) {
        const u = th + (j / 3) * ((Math.PI * 2) / segs);
        const fx = Math.cos(u) * (a + 0.2);
        const fz = Math.sin(u) * (b + 0.2);
        m.compose(new Vector3(fx, y + 0.21, fz), q, new Vector3(1, 1, 1));
        fans.setMatrixAt(nf, m);
        fans.setColorAt(nf++, col.set(fanC[(i * 3 + j + tier) % 6]));
      }
    }
  }
  scene.add(seats, fans);
  const fanMat = fans.material as MeshStandardMaterial;
  fanMat.emissive = new Color('#ffffff');
  fanMat.emissiveIntensity = 0.15;
  // The outer nest: steel bars criss-crossing the outer shell and the roof, lit red from within.
  const steel = new MeshStandardMaterial({ color: '#A0A5A9', roughness: 0.35, metalness: 0.3, emissive: '#3a3c48', emissiveIntensity: 0.6 });
  const glowWall = new Mesh(new CylinderGeometry(0.9, 0.96, 1, 64, 1, true), new MeshStandardMaterial({ color: '#c8102e', emissive: '#ff3030', emissiveIntensity: 0.8, side: 2 }));
  glowWall.scale.set(A, 12, B);
  glowWall.position.y = 6;
  scene.add(glowWall);
  const rnd = (i: number) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  const up = new Vector3(0, 1, 0);
  const H = 12.5;
  // A point on the shell: angle th, height y (the shell leans in toward the top).
  const shell = (th: number, y: number, inset = 0) => {
    const k = 1 - 0.07 * (y / H) - inset;
    return new Vector3(Math.cos(th) * A * k, y, Math.sin(th) * B * k);
  };
  const segs2: [Vector3, Vector3][] = [];
  // Two families of diagonals, one leaning each way, weaving a net; a few strays off the pattern.
  for (let i = 0; i < 240; i++) {
    const th0 = (i / 240) * Math.PI * 2 + rnd(i) * 0.02;
    const dir = i % 2 ? 1 : -1;
    segs2.push([shell(th0, 0), shell(th0 + dir * (0.5 + rnd(i + 5) * 0.08), H)]);
  }
  for (let i = 0; i < 40; i++) {
    const th0 = rnd(i + 40) * Math.PI * 2;
    segs2.push([shell(th0, rnd(i + 41) * 3), shell(th0 + (rnd(i + 42) - 0.5) * 0.9, H)]);
  }
  // The roof: bars from the rim in toward the opening, crossing as they go.
  for (let i = 0; i < 110; i++) {
    const th0 = (i / 110) * Math.PI * 2;
    const dir = i % 2 ? 1 : -1;
    segs2.push([shell(th0, H), shell(th0 + dir * 0.3, H + 0.5, 0.2)]);
  }
  for (let i = 0; i < 70; i++) {
    const th0 = (i / 70) * Math.PI * 2;
    segs2.push([shell(th0, H + 0.5, 0.2), shell(th0 + (Math.PI * 2) / 70 + 0.02, H + 0.5, 0.2)]);
  }
  const bars = new InstancedMesh(new BoxGeometry(0.55, 1, 0.55), steel, segs2.length);
  segs2.forEach(([p0, p1], k) => {
    const d = p1.clone().sub(p0);
    q.setFromUnitVectors(up, d.clone().normalize());
    m.compose(p0.clone().addScaledVector(d, 0.5), q, new Vector3(1, d.length() + 0.4, 1));
    bars.setMatrixAt(k, m);
  });
  scene.add(bars);
  // Drummers in a grid on the field, each with a lit drum.
  const drumMats: MeshStandardMaterial[] = [];
  const drummers: { f: Fig; k: number; mat: MeshStandardMaterial; x: number; z: number }[] = [];
  let k = 0;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 14; c++, k++) {
      const x = -13 + c * 2.0;
      const z = -6 + r * 2.0;
      const f = person(scene, '#c8102e', null, '#c8102e', x, 0.16, z + 0.55, Math.PI);
      headwear(f, 'cap', '#c8102e');
      const mat = new MeshStandardMaterial({ color: '#FFFFFF', emissive: '#ffd27a', emissiveIntensity: 0.0 });
      drumMats.push(mat);
      const drum = new Group();
      drum.add(box(0.8, 0.7, 0.8, '#c8102e'), box(0.84, 0.08, 0.84, '#F2CD37', 0, 0.7, 0), box(0.72, 0.05, 0.72, mat, 0, 0.78, 0));
      drum.position.set(x, 0.16, z - 0.3);
      scene.add(solid(drum, 'drum', -0.42, 0.42, -0.42, 0.42, 0, 0.9));
      for (const arm of [f.left, f.right]) arm.add(round(0.025, 0.6, '#c8102e', 0, -0.7, 0.2, 6).rotateX(1.0));
      drummers.push({ f, k, mat, x, z });
    }
  }
  // The cauldron up on the roof of the nest, as it was.
  const cauldron = new Group();
  cauldron.add(box(2.4, 0.4, 2.4, '#A0A5A9'), round(0.6, 1.4, '#A0A5A9', 0, 0.4, 0, 12), mesh(new CylinderGeometry(1.6, 0.6, 1.6, 16), new MeshStandardMaterial({ color: '#c8102e', metalness: 0.3, roughness: 0.3 }), 0, 2.6));
  cauldron.position.set(0, 13.3, -(B - 10.5) * 1.55 + 0.6);
  scene.add(cauldron);
  const flame = smoke(260, '#ffb040', 1.6);
  const flameCore = smoke(120, '#fff2a0', 0.9);
  (flame.points.material as { blending: number }).blending = 2;
  (flameCore.points.material as { blending: number }).blending = 2;
  scene.add(flame.points, flameCore.points);
  const fireLight = new PointLight('#ffb050', 0, 60);
  fireLight.position.set(0, 19, -(B - 10.5) * 1.55 + 2);
  scene.add(fireLight);
  const fieldLight = new PointLight('#ffd8a0', 600, 80);
  fieldLight.position.set(0, 18, 0);
  scene.add(fieldLight);
  const fw = fireworks(3000, 0.7);
  scene.add(fw.points);
  const fwColors = ['#ff5a5a', '#ffd23a', '#7ad0ff', '#ff8ad8', '#ffffff', '#9aff9a'];
  const camera = new PerspectiveCamera(46, aspect, 0.1, 600);
  const cam = camPath([
    [0, [0, 7, 72], [0, 10, 0]],
    [4, [12, 24, 52], [0, 6, 0]],
    [10, [4, 48, 24], [0, 0, -4]],
  ]);
  let nextBurst = 0.4;
  return {
    scene,
    camera,
    duration: 10,
    exposure: () => 1.2,
    update(t, dt) {
      // Waves of drumbeats roll across the grid; each drum flashes as it is struck.
      for (const { f, k, mat, x, z } of drummers) {
        const ph = t * 6 - (x + z) * 0.18;
        const hit = Math.max(0, Math.sin(ph));
        f.left.rotation.x = f.right.rotation.x = -0.6 - 0.7 * hit;
        mat.emissiveIntensity = 1.6 * Math.pow(hit, 6);
        void k;
      }
      fanMat.emissiveIntensity = 0.15 + 0.1 * Math.sin(t * 3);
      if (t > nextBurst) {
        nextBurst = t + 0.35 + Math.random() * 0.4;
        const th = Math.random() * Math.PI * 2;
        const at = new Vector3(Math.cos(th) * A * 0.8, 20 + Math.random() * 10, Math.sin(th) * B * 0.8 - 6);
        fw.burst(at, 160, fwColors[Math.floor(Math.random() * fwColors.length)], 6);
      }
      fw.update(dt);
      // The cauldron catches at 5 s.
      const fire = smooth(5.2, 5.8, t);
      if (fire > 0) {
        const top = new Vector3(0, 16.6, -(B - 10.5) * 1.55 + 0.6);
        flame.emit(top, Math.ceil(4 * fire), new Vector3(0, 3.2, 0), 1.6);
        flameCore.emit(top, Math.ceil(2 * fire), new Vector3(0, 2.4, 0), 0.8);
      }
      fireLight.intensity = 500 * fire * (0.85 + 0.15 * Math.sin(t * 20));
      flame.update(dt, 1.0);
      flameCore.update(dt, 0.7);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^the terracotta army$/i, build: terracotta, caption: 'The first emperor’s tomb, near Xi’an · 210 BC' },
  { test: /^the silk road$/i, build: silkRoad, caption: 'The Silk Road near Dunhuang · 2nd century BC' },
  { test: /^zheng he.s voyages$/i, build: treasureFleet, caption: 'Zheng He’s treasure fleet · 1405' },
  { test: /^the forbidden city$/i, build: forbiddenCity, caption: 'The Forbidden City, Beijing · 1420' },
  { test: /^the people.s republic$/i, build: tiananmen, caption: 'Tiananmen, Beijing · 1 October 1949' },
  { test: /^the beijing olympics$/i, build: birdsNest, caption: 'The Bird’s Nest, Beijing · 8 August 2008' },
];
