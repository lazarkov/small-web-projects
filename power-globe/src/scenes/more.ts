import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  Vector3,
  type Mesh,
} from 'three';

import { baseplate, brick, brickShip, figure, mesh, PLATE, plastic, sky, smoke, smooth, spray, STUD, water } from './kit';
import type { EventScene } from './types';

function light(scene: Scene, sky: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
  scene.add(new HemisphereLight(sky, groundC, hemi));
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -40;
  c.right = c.top = 40;
  c.far = 300;
  scene.add(d, d.target);
  return d;
}

/** A brick tree: a trunk of round 1x1 bricks under stacked green bricks. */
function tree(height = 1, pine = false): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.18, 0.18, 1.2 * height, 10), plastic('#5c3a21'), 0, 0.6 * height));
  const greens = pine ? ['#2f5d34', '#356b3a', '#3e7a42', '#468a4a'] : ['#3e7a35', '#4b8a3c', '#5a9a44'];
  greens.forEach((c, k) => {
    const n = (pine ? 5 : 4) - k;
    const b = brick(n, n, 3, c);
    b.position.y = 1.1 * height + k * 3 * PLATE;
    g.add(b);
  });
  return g;
}

/** A flag of plates: stripes, and a canton. */
function flag(stripes: string[], canton: string, cantonMark?: string): Group {
  const g = new Group();
  const h = 0.12;
  stripes.forEach((c, k) => g.add(mesh(new BoxGeometry(3.2, h, 0.05), plastic(c), 1.6, -k * h)));
  g.add(mesh(new BoxGeometry(1.4, h * 7, 0.07), plastic(canton), 0.7, -h * 3));
  if (cantonMark) g.add(mesh(new BoxGeometry(1.4, 0.06, 0.08), plastic(cantonMark), 0.7, -h * 3), mesh(new BoxGeometry(0.06, h * 7, 0.08), plastic(cantonMark), 0.7, -h * 3));
  return g;
}

/** A minifig, kneeling (gold panning, the find at the mill). */
function kneel(f: ReturnType<typeof figure>): void {
  f.group.children.slice(0, 2).forEach((leg) => (leg.scale.y = 0.45));
  f.group.position.y -= 0.22;
}

// ------------------------------------------------------------------ Jamestown

/** May 1607: three ships at anchor in the James River, and the triangular fort going up. */
export function jamestown(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 260);
  light(scene, '#e6f0ff', '#5a6a3a', 1.1, 2.0, [30, 60, 40]);
  const river = water(320, '#3f7486', 0.12, 60, true);
  scene.add(river.mesh);
  const land = baseplate(220, '#5a8f43');
  land.position.set(0, 0.25, -118);
  scene.add(land);
  for (let k = 0; k < 40; k++) {
    const t = tree(0.9 + (k % 3) * 0.25, k % 4 === 0);
    t.position.set(-60 + (k % 20) * 6 + Math.sin(k) * 2, 0.25, -26 - Math.floor(k / 20) * 9 - (k % 3) * 2);
    scene.add(t);
  }
  // The Susan Constant, the Godspeed and the Discovery.
  const ships = [0.75, 0.6, 0.46].map((sc, k) => {
    const s = brickShip({ sails: 'furled', hull: '#7a4a28' });
    s.group.scale.setScalar(sc);
    s.group.position.set(-16 + k * 11, 0, 4 + k * 1.5);
    s.group.rotation.y = 0.3 - k * 0.15;
    scene.add(s.group);
    return s;
  });
  const cross = flag(['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'], '#ffffff');
  cross.add(mesh(new BoxGeometry(3.2, 0.14, 0.08), plastic('#c8102e'), 1.6, -0.36), mesh(new BoxGeometry(0.22, 0.84, 0.08), plastic('#c8102e'), 1.6, -0.36));
  cross.position.set(-0.6, 13.5, 0);
  ships[0].group.add(cross); // St George's cross
  // The fort: a triangle of palisade logs, raised one by one.
  const logs: Mesh[] = [];
  const logMat = plastic('#7a5232');
  const corners = [new Vector3(-8, 0, -12), new Vector3(8, 0, -12), new Vector3(0, 0, -24)];
  for (let side = 0; side < 3; side++) {
    const a = corners[side];
    const b = corners[(side + 1) % 3];
    const n = Math.round(a.distanceTo(b) / 0.45);
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(b, k / n);
      const log = mesh(new CylinderGeometry(0.21, 0.21, 2.6, 10), logMat, p.x, 0.25 + 1.3, p.z) as Mesh;
      log.scale.y = 0.001;
      scene.add(log);
      logs.push(log);
    }
  }
  const crew = Array.from({ length: 8 }, (_, k) => {
    const f = figure(['#7a4b2a', '#3d5a80', '#8c2f2f', '#4f6b3a'][k % 4], k % 2 ? '#2b2620' : null);
    f.group.position.set(-6 + k * 1.7, 0.25, -11 + (k % 2) * 1.2);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 7,
    update(t) {
      river.update(t);
      for (const [k, s] of ships.entries()) {
        s.group.position.y = river.height(s.group.position.x, s.group.position.z, t) * 0.5 + 0.05;
        s.group.rotation.z = Math.sin(t * 0.9 + k) * 0.02;
      }
      // Logs go up in order round the triangle.
      const done = smooth(0.6, 6.2, t) * logs.length;
      logs.forEach((l, k) => (l.scale.y = Math.max(0.001, Math.min(1, done - k))));
      for (const [k, f] of crew.entries()) {
        const swing = Math.sin(t * 6 + k) * 0.9;
        f.right.rotation.x = -1.2 + swing * 0.4;
        f.left.rotation.x = -1.2 - swing * 0.4;
      }
      const c = smooth(0, 7, t);
      camera.position.set(-26 + 16 * c, 7 + 3 * c, 24 - 6 * c);
      camera.lookAt(-4 + 6 * c, 2, -6 - 6 * c);
    },
  };
}

// ---------------------------------------------------- the Declaration, 1776

/** Philadelphia: the Declaration read in front of the State House as its bell rings. */
export function declaration(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 300);
  light(scene, '#eaf2ff', '#6a7a52', 1.0, 2.2, [-30, 60, 40]);
  scene.add(baseplate(260, '#6f9a54'));
  const plaza = baseplate(40, '#c9b78f');
  plaza.position.set(0, 0.01, 8);
  scene.add(plaza);
  // The State House: red brick, white windows, the white tower and cupola.
  const hall = new Group();
  const red = '#a3392a';
  const body = brick(50, 16, 24, red, false);
  hall.add(body);
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 11; k++) {
      const x = -9 + k * 1.8;
      if (Math.abs(x) < 1.2) continue;
      hall.add(mesh(new BoxGeometry(0.8, 1.2, 0.06), plastic('#f4f1ea'), x, 1.1 + row * 1.6, 3.22));
      hall.add(mesh(new BoxGeometry(0.62, 1.0, 0.07), plastic('#2a3140'), x, 1.1 + row * 1.6, 3.24));
    }
  }
  hall.add(mesh(new BoxGeometry(1.6, 2.4, 0.08), plastic('#f4f1ea'), 0, 1.2, 3.22)); // doorway
  const roof = brick(52, 18, 3, '#4a4d52');
  roof.position.y = 24 * PLATE;
  hall.add(roof);
  const tower = brick(8, 8, 30, red, false);
  tower.position.set(0, 0, -1.2);
  hall.add(tower);
  const upper = brick(8, 8, 15, '#f4f1ea');
  upper.position.set(0, 30 * PLATE, -1.2);
  hall.add(upper);
  hall.add(mesh(new CylinderGeometry(0.55, 0.55, 0.06, 20), plastic('#ffffff'), 0, 30 * PLATE + 1.2, 0.42).rotateX(Math.PI / 2)); // clock
  const cupola = mesh(new CylinderGeometry(1.1, 1.2, 1.6, 8), plastic('#f4f1ea'), 0, 45 * PLATE + 0.8, -1.2);
  hall.add(cupola);
  hall.add(mesh(new ConeGeometry(0.9, 2.2, 8), plastic('#f4f1ea'), 0, 45 * PLATE + 2.7, -1.2));
  // The bell in the cupola, swinging as it rings.
  const bell = new Group();
  bell.position.set(0, 45 * PLATE + 1.25, -1.2);
  bell.add(mesh(new CylinderGeometry(0.22, 0.48, 0.7, 16), plastic('#6b5a3a'), 0, -0.4));
  hall.add(bell);
  hall.position.z = -6;
  scene.add(hall);
  // The reader on a platform, and the crowd.
  const stage = brick(8, 6, 3, '#7a5232');
  stage.position.set(0, 0, 0);
  scene.add(stage);
  const reader = figure('#1f2a44', '#1e1c1a');
  reader.group.position.set(0, 3 * PLATE, 0);
  const scroll = mesh(new BoxGeometry(0.5, 0.65, 0.03), plastic('#f2ead6'), 0, -0.5, 0.15);
  reader.right.add(scroll);
  scene.add(reader.group);
  const crowd = Array.from({ length: 24 }, (_, k) => {
    const f = figure(['#7a4b2a', '#3d5a80', '#8c2f2f', '#4f6b3a', '#5a4a6b'][k % 5], k % 3 ? '#1f1c18' : null);
    f.group.position.set(-7 + (k % 8) * 2 + Math.sin(k) * 0.4, 0, 4.5 + Math.floor(k / 8) * 1.6);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  const colours = flag(['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], '#24305e', '#ffffff');
  const pole = mesh(new CylinderGeometry(0.06, 0.06, 6, 8), plastic('#d6d6d6'), -6, 3, 2);
  scene.add(pole);
  colours.position.set(-6, 5.9, 2);
  scene.add(colours);
  const hats = spray(140, '#1d1a16', 0.25);
  scene.add(hats.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  let cheered = false;
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
      reader.right.rotation.x = -2.6 * smooth(0.3, 1.0, t);
      bell.rotation.z = Math.sin(t * 5) * 0.55 * smooth(3.4, 4.0, t);
      colours.rotation.y = Math.sin(t * 2) * 0.15;
      if (t > 4.2 && !cheered) {
        cheered = true;
        hats.burst(new Vector3(-2, 1.7, 6), 60, 6);
        hats.burst(new Vector3(3, 1.7, 7), 60, 6);
      }
      for (const [k, f] of crowd.entries()) {
        const up = smooth(4.0, 4.4, t) * (1 + 0.2 * Math.sin(t * 10 + k));
        f.left.rotation.x = -2.8 * up;
        f.right.rotation.x = -2.8 * up;
      }
      hats.update(dt, 0);
      const c = smooth(0, 7, t);
      camera.position.set(8 - 12 * c, 4 + 4 * c, 22 - 4 * c);
      camera.lookAt(0, 3 + 2 * c, -4);
    },
  };
}

// ------------------------------------------------- the California Gold Rush

/** Sutter's Mill, January 1848: Marshall sees gold in the tailrace; the prospectors follow. */
export function goldRush(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 60, 260);
  light(scene, '#eef4ff', '#6a5a3a', 1.0, 2.0, [40, 55, 30]);
  scene.add(baseplate(260, '#7a8f4a'));
  const river = water(220, '#4a86b0', 0.05, 40, true);
  river.mesh.scale.set(1, 1, 0.05);
  river.mesh.position.set(0, 0.12, 2);
  scene.add(river.mesh);
  const flow = (river.mesh.material as MeshStandardMaterial).map!;
  for (let k = 0; k < 30; k++) {
    const t = tree(1.1 + (k % 3) * 0.3, true);
    t.position.set(-50 + (k % 15) * 7 + Math.sin(k * 3) * 2, 0, -14 - Math.floor(k / 15) * 10 - (k % 2) * 3);
    scene.add(t);
  }
  // The mill: brick shed on posts, and its wheel turning in the race.
  const mill = new Group();
  const shed = brick(14, 10, 15, '#8a5a32');
  shed.position.set(0, 1.2, -4);
  mill.add(shed);
  const shedRoof = brick(16, 12, 2, '#4a4d52');
  shedRoof.position.set(0, 1.2 + 15 * PLATE, -4);
  mill.add(shedRoof);
  for (const [x, z] of [[-2.4, -2.2], [2.4, -2.2], [-2.4, -5.8], [2.4, -5.8]]) {
    const post = brick(1, 1, 8, '#5c3a21', false);
    post.position.set(x, 0, z);
    mill.add(post);
  }
  const wheel = new Group();
  wheel.position.set(3.6, 1.4, 0.4);
  for (let k = 0; k < 10; k++) {
    const paddle = mesh(new BoxGeometry(0.1, 0.9, 1.2), plastic('#7a5232'), 0, 1.0);
    const arm = new Group();
    arm.rotation.z = (k / 10) * Math.PI * 2;
    arm.add(paddle);
    wheel.add(arm);
  }
  wheel.add(mesh(new CylinderGeometry(0.25, 0.25, 1.4, 12), plastic('#5c3a21')).rotateX(Math.PI / 2));
  mill.add(wheel);
  mill.position.set(-6, 0, 0);
  scene.add(mill);
  // James Marshall, in the tailrace.
  const marshall = figure('#6b4a2b', '#3a3026');
  marshall.group.position.set(0.5, 0, 2.6);
  marshall.group.rotation.y = -Math.PI / 2;
  scene.add(marshall.group);
  // Gold looks like gold: metallic, not a pastel brick.
  // (Only part metallic: fully metallic needs a sky to reflect, and these
  // scenes have none - it would render dark brown.)
  const gold = new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.55 });
  const nugget = mesh(new SphereGeometry(0.2, 10, 8), gold);
  nugget.scale.set(1.2, 0.8, 1);
  nugget.visible = false;
  marshall.right.add(nugget);
  nugget.position.set(0.05, -0.42, 0.05);
  const glint = spray(400, '#ffe27a', 0.14, true);
  scene.add(glint.points);
  // Flakes and nuggets glittering on the riverbed.
  const flakes: Mesh[] = [];
  for (let k = 0; k < 70; k++) {
    const r = 0.06 + (k % 4) * 0.035;
    const f = mesh(new SphereGeometry(r, 6, 4), gold, -8 + ((k * 37) % 26) + Math.sin(k) * 0.5, 0.14, 0.6 + ((k * 13) % 30) / 10) as Mesh;
    f.scale.y = 0.45;
    scene.add(f);
    flakes.push(f);
  }
  // The prospectors who came after, with pans and tents.
  const prospectors = Array.from({ length: 6 }, (_, k) => {
    const f = figure(['#3d5a80', '#8c2f2f', '#4f6b3a', '#7a4b2a', '#5a4a6b', '#3a3a3c'][k], '#3a3026');
    f.group.position.set(16 + k * 2, 0, 3.4 + (k % 2) * 0.4);
    f.group.rotation.y = 0;
    const pan = mesh(new CylinderGeometry(0.32, 0.22, 0.08, 16), plastic('#8a8d91'), 0.1, -0.45, 0.25);
    // Gold in the bottom of every pan.
    for (const [gx, gz] of [[-0.08, 0.02], [0.07, -0.06], [0.02, 0.09]]) pan.add(mesh(new SphereGeometry(0.06, 6, 4), gold, gx, 0.05, gz));
    f.right.add(pan);
    scene.add(f.group);
    return { f, x0: 16 + k * 2, kneeled: false, home: 4 + k * 2.2 };
  });
  const tents = Array.from({ length: 5 }, (_, k) => {
    const tent = mesh(new ConeGeometry(1.2, 1.5, 4), plastic('#f2ede0'), 6 + k * 3.4, 0.75, -6 - (k % 2) * 2);
    tent.rotation.y = Math.PI / 4;
    tent.scale.setScalar(0.001);
    scene.add(tent);
    return tent;
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  let found = false;
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      flow.offset.x -= dt * 0.6;
      wheel.rotation.z -= dt * 1.4;
      // Marshall bends to the water, then holds up the flake of gold.
      const bend = smooth(0.6, 1.4, t) - smooth(1.8, 2.3, t);
      marshall.right.rotation.x = -1.2 * bend - 2.6 * smooth(2.2, 2.6, t);
      if (t > 2.4 && !found) {
        found = true;
        nugget.visible = true;
        glint.burst(new Vector3(0.5, 2.2, 2.6), 90, 2.6);
      }
      // The riverbed twinkles.
      for (const [k, f] of flakes.entries()) f.rotation.y = t * 2 + k;
      if (Math.random() < 0.35) {
        const f = flakes[Math.floor(Math.random() * flakes.length)];
        glint.burst(f.position.clone().setY(0.3), 5, 1.0);
      }
      glint.update(dt, 0);
      // They come in along the river, kneel, and pan.
      for (const p of prospectors) {
        const walk = smooth(2.8, 5.2, t);
        p.f.group.position.x = p.x0 + (p.home - p.x0) * walk;
        p.f.group.rotation.y = walk < 1 ? -Math.PI / 2 : 0;
        const stride = walk > 0 && walk < 1 ? Math.sin(t * 12) * 0.7 : 0;
        p.f.left.rotation.x = stride;
        if (walk >= 1) {
          if (!p.kneeled) {
            p.kneeled = true;
            kneel(p.f);
          }
          p.f.right.rotation.x = -0.9 + Math.sin(t * 9 + p.home) * 0.15;
        } else p.f.right.rotation.x = -0.6;
      }
      tents.forEach((tent, k) => tent.scale.setScalar(Math.max(0.001, smooth(4.6 + k * 0.35, 5.2 + k * 0.35, t))));
      const c = smooth(0, 7.5, t);
      camera.position.set(-6 + 14 * c, 4.2 + 1.5 * c, 16 - 2 * c);
      camera.lookAt(1 + 4 * c, 1.4, 0);
    },
  };
}

// ----------------------------------------------- the Civil War: Fort Sumter

/** 4:30 a.m., 12 April 1861: the batteries open on Fort Sumter, its flag still flying. */
export function fortSumter(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6074A1', '#FF698F', 50, 240); // dawn: Sand Blue to Coral
  light(scene, '#8a9ac8', '#3a2a24', 0.8, 1.2, [-60, 25, -40], '#ffb98a');
  const harbor = water(300, '#2c4a6c', 0.12, 60, true);
  scene.add(harbor.mesh);
  // Fort Sumter as it stood: a brick pentagon on its island in the harbour,
  // two tiers of casemate gun ports in each wall, a gun-lined parapet on top,
  // corner bastions, and the barracks and officers' quarters inside along the
  // gorge wall, with their roofs - all on a rocky riprap base.
  const fort = new Group();
  const R = 7; // corner radius
  const side = 2 * R * Math.sin(Math.PI / 5);
  const apothem = R * Math.cos(Math.PI / 5);
  const brickC = '#8a4a32';
  const dark = plastic('#2a2a2e');
  const stone = plastic('#8a8d91');
  const island = mesh(new CylinderGeometry(R + 1.8, R + 2.2, 0.4, 5), plastic('#a8956c'), 0, 0.05);
  island.rotation.y = Math.PI / 10;
  fort.add(island);
  for (let k = 0; k < 26; k++) {
    // Riprap: rough grey rocks round the island's edge.
    const a = (k / 26) * Math.PI * 2;
    const rock = mesh(new SphereGeometry(0.55 + (k % 3) * 0.15, 6, 5), stone, Math.cos(a) * (R + 2.1), 0.15, Math.sin(a) * (R + 2.1));
    rock.scale.y = 0.55;
    fort.add(rock);
  }
  const parade = brick(Math.round((apothem * 1.6) / STUD), Math.round((apothem * 1.6) / STUD), 1, '#c9b78f');
  parade.position.y = 0.25;
  fort.add(parade);
  const WALL_PLATES = 18; // ~2.9 units: 50 ft of brick, drawn
  const wallH = WALL_PLATES * PLATE;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 10; // facing direction of this wall
    const wall = new Group();
    wall.add(brick(Math.round(side / STUD), 3, WALL_PLATES, brickC, false));
    // Two tiers of casemate gun ports on the outer face.
    for (const y of [0.75, 1.75]) {
      for (let g = -3; g <= 3; g++) wall.add(mesh(new BoxGeometry(0.42, 0.55, 0.06), dark, g * 1.05, y, 0.62));
    }
    // The parapet: crenellations on top, and barbette guns between them.
    for (let g = -4; g <= 4; g++) {
      const merlon = brick(2, 1, 3, brickC);
      merlon.position.set(g * 0.9, wallH, 0.4);
      wall.add(merlon);
      if (g % 2 === 0) {
        const gun = mesh(new CylinderGeometry(0.1, 0.14, 1.1, 10), dark, g * 0.9 + 0.45, wallH + 0.3, 0.3);
        gun.rotation.x = Math.PI / 2 - 0.1;
        wall.add(gun);
      }
    }
    wall.position.set(Math.cos(a) * apothem, 0.25, Math.sin(a) * apothem);
    wall.rotation.y = -a + Math.PI / 2;
    fort.add(wall);
    // A bastion where two walls meet.
    const c = (k / 5) * Math.PI * 2 + Math.PI / 10 + Math.PI / 5;
    const corner = brick(3, 3, WALL_PLATES + 3, brickC);
    corner.position.set(Math.cos(c) * R, 0.25, Math.sin(c) * R);
    corner.rotation.y = -c;
    fort.add(corner);
  }
  // Inside, along the gorge wall: the barracks and officers' quarters, roofed.
  for (const [x, z, w] of [[-1.6, -2.6, 12], [1.9, -1.0, 9]] as [number, number, number][]) {
    const block = brick(w, 4, 12, '#b08a5a', false);
    block.position.set(x, 0.41, z);
    block.rotation.y = 0.35;
    fort.add(block);
    for (let g = 0; g < Math.floor(w / 2); g++) block.add(mesh(new BoxGeometry(0.3, 0.4, 0.05), dark, (g - (w / 2 - 1) / 2) * 0.8, 1.1, 0.82));
    // A pitched slate roof: a triangular prism along the block.
    const roof = mesh(new CylinderGeometry(1.0, 1.0, w * STUD, 3), plastic('#6c6e68'), 0, 12 * PLATE + 0.35, 0);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 6;
    roof.scale.set(1, 1, 0.9);
    block.add(roof);
  }
  const pole = mesh(new CylinderGeometry(0.06, 0.06, 7, 8), plastic('#d6d6d6'), 0, 3.6, 1.6);
  fort.add(pole);
  const stars = new Group();
  const flagGroup = flag(['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], '#24305e');
  const starMat = plastic('#ffffff');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) stars.add(mesh(new BoxGeometry(0.12, 0.08, 0.1), starMat, 0.25 + i * 0.3, -0.1 - j * 0.28));
  flagGroup.add(stars);
  flagGroup.position.set(0, 7.0, 1.6);
  fort.add(flagGroup);
  fort.position.set(0, 0, -14);
  scene.add(fort);
  // Fort Johnson's batteries across the water, to the left.
  const shore = baseplate(60, '#5a6a3a');
  shore.position.set(-48, 0.2, 6);
  scene.add(shore);
  const guns = [-30, -27, -24].map((x, k) => {
    const g = new Group();
    g.add(brick(3, 4, 3, '#5c3a21'));
    const barrel = mesh(new CylinderGeometry(0.18, 0.24, 1.8, 12), plastic('#1d1d1e'), 0.6, 0.85, 0);
    barrel.rotation.z = -Math.PI / 2 + 0.5;
    g.add(barrel);
    g.position.set(x, 0.25, 4 + k * 1.4);
    g.lookAt(0, 0.25, -14);
    scene.add(g);
    return g;
  });
  const flashes = guns.map((g) => {
    const l = new PointLight('#ffb35a', 0, 30, 1.4);
    l.position.copy(g.position).add(new Vector3(0, 1.4, 0));
    scene.add(l);
    return l;
  });
  const shellMat = new MeshBasicMaterial({ color: '#2a2622' });
  const shellGeo = new SphereGeometry(0.16, 10, 8);
  const trail = smoke(400, '#c9c1b6', 0.9);
  const burst = spray(500, '#ffb35a', 0.2, true);
  const dust = smoke(400, '#8a7a6a', 2.4);
  scene.add(trail.points, burst.points, dust.points);
  // Shots: the signal shell at 4:30, then the batteries in turn.
  const shots = [1.0, 2.2, 2.9, 3.5, 4.2, 4.8, 5.3, 5.9].map((at, k) => {
    const m = mesh(shellGeo, shellMat) as Mesh;
    m.visible = false;
    scene.add(m);
    return { at, gun: k % guns.length, m, done: false };
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  const target = new Vector3();
  return {
    scene,
    camera,
    duration: 7.5,
    exposure: () => 1.4,
    update(t, dt) {
      harbor.update(t);
      flagGroup.rotation.y = Math.sin(t * 2.2) * 0.2;
      for (const f of flashes) f.intensity *= 0.85;
      for (const s of shots) {
        const flight = 1.3;
        const u = (t - s.at) / flight;
        const from = guns[s.gun].position.clone().add(new Vector3(0, 1.6, 0));
        if (u < 0) continue;
        if (u < 1) {
          if (!s.m.visible) {
            s.m.visible = true;
            flashes[s.gun].intensity = 60;
            dust.emit(from.clone(), 8, new Vector3(0.4, 1.2, -0.4), 0.6);
          }
          // A high arc over the water onto the fort.
          target.set(Math.sin(s.at * 7) * 2.5, 2 + (s.at === 1.0 ? 7 : 0), -14 + Math.cos(s.at * 5) * 2.5);
          s.m.position.copy(from).lerp(target, u);
          s.m.position.y += Math.sin(Math.PI * u) * 9;
          if (Math.random() < 0.7) trail.emit(s.m.position.clone(), 1, new Vector3(0, 0.2, 0), 0.05);
        } else if (!s.done) {
          s.done = true;
          s.m.visible = false;
          burst.burst(s.m.position.clone(), 70, 4);
          dust.emit(s.m.position.clone().setY(1.5), 18, new Vector3(0.6, 1.6, 0.3), 1.6);
        }
      }
      trail.update(dt, 2.2);
      burst.update(dt, 0);
      dust.update(dt, 5);
      const c = smooth(0, 7.5, t);
      camera.position.set(-14 + 8 * c, 5 + 1.5 * c, 18 - 4 * c);
      camera.lookAt(-6 + 5 * c, 2.5, -9);
    },
  };
}

