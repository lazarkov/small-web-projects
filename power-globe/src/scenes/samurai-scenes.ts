import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  DoubleSide,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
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

import { box, camPath, curvedRoof, follow, glow, headwear, light, person, robe, round, slab, solid, walk, type Fig } from './asia-kit';
import { gallop, hall, horse, JP, katana, kabuto, armour, mount, nobori, pine, samurai, sashimono, stoneBase, tenshu, torii, woodShip, yumi } from './japan-kit';
import { baseplate, mesh, plastic, sky, smoke, smooth, softDot, spray, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The samurai in toy bricks: the sea battle at Dan-no-ura, yabusame at
 * Kamakura, Masamune's forge, the guns of Nagashino, the siege of Osaka
 * Castle, the forty-seven rōnin's snowy march and the dawn at Shiroyama.
 * Battles are manoeuvre, banners and smoke - nobody falls.
 */

// ------------------------------------------------------------------ helpers


/** Arrows in flight: shot along a ballistic arc, pointing along their path, gone where they land. */
function arrows(parent: Object3D, n: number) {
  const list: { g: Group; p: Vector3; v: Vector3; on: boolean; tag: number }[] = [];
  const shaft = plastic('#AA7D55');
  const feather = plastic('#FFFFFF');
  for (let k = 0; k < n; k++) {
    const g = new Group();
    g.add(mesh(new BoxGeometry(0.03, 0.03, 0.8), shaft), mesh(new BoxGeometry(0.01, 0.08, 0.16), feather, 0, 0, -0.34), mesh(new ConeGeometry(0.035, 0.1, 6), plastic('#6C6E68'), 0, 0, 0.42).rotateX(Math.PI / 2));
    g.visible = false;
    parent.add(g);
    list.push({ g, p: new Vector3(), v: new Vector3(), on: false, tag: 0 });
  }
  let next = 0;
  const G = 9.8;
  const ahead = new Vector3();
  return {
    /** From `a` to `b` in `T` seconds. */
    shoot(a: Vector3, b: Vector3, T: number, tag = 0) {
      const s = list[next++ % n];
      s.p.copy(a);
      s.v.set((b.x - a.x) / T, (b.y - a.y + 0.5 * G * T * T) / T, (b.z - a.z) / T);
      s.on = true;
      s.tag = tag;
      s.g.visible = true;
    },
    /** `land(p, tag)` says whether an arrow at `p` has arrived (and does what happens there). */
    update(dt: number, land: (p: Vector3, tag: number) => boolean, gravity = 1) {
      for (const s of list) {
        if (!s.on) continue;
        const steps = 3;
        for (let i = 0; i < steps && s.on; i++) {
          s.v.y -= G * gravity * (dt / steps);
          s.p.addScaledVector(s.v, dt / steps);
          if (land(s.p, s.tag)) {
            s.on = false;
            s.g.visible = false;
          }
        }
        s.g.position.copy(s.p);
        s.g.lookAt(ahead.copy(s.p).add(s.v));
      }
    },
  };
}

/** Falling snow (or ash): points drifting down through a box, wrapping at the bottom. */
function snowfall(n: number, w: number, h: number, d: number, cx = 0, cz = 0, size = 0.25, color = '#FFFFFF') {
  const geo = new BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([cx + (Math.random() - 0.5) * w, Math.random() * h, cz + (Math.random() - 0.5) * d], i * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const points = new Points(geo, new PointsMaterial({ color, size, map: softDot(), transparent: true, depthWrite: false, opacity: 0.95 }));
  points.frustumCulled = false;
  return {
    points,
    update(t: number, dt: number) {
      for (let i = 0; i < n; i++) {
        let y = pos[i * 3 + 1] - dt * (0.9 + (i % 7) * 0.08);
        if (y < 0) y += h;
        pos[i * 3 + 1] = y;
        pos[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.3;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Rows of oars along both sides of a ship, swept in time. */
function oars(ship: Group, len: number, n: number, beam: number) {
  const pivots: Group[] = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const p = new Group();
      p.position.set(-len * 0.3 + (k * len * 0.55) / (n - 1), 0.95, side * beam);
      const o = box(0.08, 0.08, 2.4, JP.wood, 0, 0, side * 1.2);
      o.position.y = 0;
      p.add(o);
      p.rotation.x = side * 0.5;
      p.userData.side = side;
      ship.add(p);
      pivots.push(p);
    }
  }
  return (t: number) => {
    for (const p of pivots) {
      const s = p.userData.side as number;
      p.rotation.y = Math.sin(t * 2.4) * 0.35 * s;
      p.rotation.x = s * (0.5 + 0.12 * Math.cos(t * 2.4));
    }
  };
}

/** A matchlock arquebus held in both hands, pointing along +z; returns its muzzle. */
function arquebus(f: Fig): Object3D {
  const g = new Group();
  g.add(box(0.08, 0.1, 1.15, JP.wood, 0, -0.05, 0.2), box(0.05, 0.05, 0.6, '#3a3530', 0, 0.02, 0.6));
  const muzzle = new Object3D();
  muzzle.position.set(0, 0.03, 0.92);
  g.add(muzzle);
  g.position.set(0.06, 0.92, 0.3);
  f.group.add(g);
  f.left.rotation.x = -1.35;
  f.right.rotation.x = -1.2;
  f.left.rotation.z = -0.35;
  return muzzle;
}

/** A spear (yari) held upright in the right hand. */
function yari(f: Fig, h = 2.8): void {
  const s = new Group();
  s.add(round(0.03, h, JP.wood, 0, -h * 0.35, 0, 6), mesh(new ConeGeometry(0.05, 0.3, 4), plastic('#E4E4E4'), 0, h * 0.65 + 0.15, 0));
  s.position.set(0.07, -0.38, 0.05);
  s.rotation.x = 0;
  f.right.add(s);
  f.right.rotation.x = -0.25;
}

/** Two swords thrust through the sash at the left hip, sheathed. */
function hipSword(f: Fig): void {
  for (const [len, y] of [[1.0, 0.66], [0.6, 0.74]] as [number, number][]) {
    const s = box(0.05, 0.05, len, JP.black, -0.24, y, 0.05);
    s.rotation.x = -0.35;
    f.group.add(s);
  }
}

// ------------------------------------------------------------- Dan-no-ura

function danNoUra(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#f4ead8', 70, 260);
  light(scene, '#eaf2ff', '#36AEBF', 1.0, 2.3, [25, 45, 30], '#fff0d8', 50);
  const sea = water(320, '#36AEBF', 0.22, 90, true);
  scene.add(sea.mesh);
  // The shores of the strait: Honshū on one side, Kyūshū on the other, wooded hills.
  for (const [z, x] of [[-70, 0], [70, 20]] as [number, number][]) {
    const shore = slab(240, 30, 2, '#A0BCAC', x, -1, z);
    scene.add(shore);
    for (let k = 0; k < 12; k++) {
      const h = slab(14 + (k % 3) * 4, 12, 4 + (k % 4) * 2, k % 2 ? '#4b7a3c' : '#5a8a44', x - 100 + k * 18, 0, z + (z < 0 ? -4 : 4));
      scene.add(h);
    }
  }
  const LEN = 10;
  const ships: { s: ReturnType<typeof woodShip>; x0: number; z: number; dir: number; row: (t: number) => void; archers: Fig[] }[] = [];
  const fire = arrows(scene, 60);
  const splash = spray(400, '#FFFFFF', 0.18);
  scene.add(splash.points);
  const fleet = (side: 'taira' | 'minamoto', x0: number, z: number) => {
    const taira = side === 'taira';
    const color = taira ? JP.red : JP.white;
    const s = woodShip(LEN, taira ? '#FF698F' : '#F4F1EA');
    const dir = taira ? 1 : -1;
    s.group.rotation.y = taira ? 0 : Math.PI;
    // A smaller, brighter sail than the kit's, so the archers on deck show.
    s.sail.scale.set(1, 0.62, 0.7);
    s.sail.position.y = s.deckY + LEN * 0.48;
    s.sail.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.geometry.type === 'PlaneGeometry') m.material = new MeshStandardMaterial({ color: taira ? '#FF698F' : '#F4F1EA', roughness: 0.6, side: DoubleSide, emissive: taira ? '#7a2030' : '#555555', emissiveIntensity: 0.35 });
    });
    scene.add(s.group);
    const row = oars(s.group, LEN, 5, 1.9);
    // Standing shields along the side facing the enemy (+z in the ship's frame).
    for (let k = 0; k < 6; k++) s.group.add(box(0.8, 0.8, 0.08, taira ? '#AA7D55' : '#E4CD9E', -3 + k * 1.2, s.deckY, 1.55));
    const archers: Fig[] = [];
    for (let k = 0; k < 4; k++) {
      const f = samurai(s.group, taira ? '#c8102e' : '#F4F1EA', color, -2.6 + k * 1.6, s.deckY, 0.9, 0);
      yumi(f);
      f.left.rotation.x = -1.4;
      archers.push(f);
    }
    // A commander amidships under his banner, the helmsman aft.
    const lord = samurai(s.group, taira ? '#AC78BA' : '#6074A1', null, -3.6, s.deckY, -0.4, Math.PI / 2);
    lord.right.rotation.x = -0.6;
    katana(lord, 'right');
    const helm = person(s.group, '#E4CD9E', null, JP.black, -4.4, s.deckY, -0.5, -Math.PI / 2);
    headwear(helm, 'hair', JP.black);
    for (const x of [-4.6, 4.2]) {
      const nb = nobori(color, taira ? null : JP.black, 3.6);
      nb.position.set(x, s.deckY, -1.0);
      s.group.add(nb);
    }
    ships.push({ s, x0, z, dir, row, archers });
  };
  for (const x of [-22, -8, 6, 20]) fleet('taira', x, -8);
  for (const x of [-12, 2, 16, 30]) fleet('minamoto', x, 8);
  const fired = new Map<Fig, number>();
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-36, 6, 1], [-8, 2.5, 0]],
    [6, [-27, 10, 5], [0, 2, -1]],
    [12, [-14, 14, 19], [6, 2, -3]],
  ]);
  const a = new Vector3();
  const b = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      sea.update(t);
      for (const sh of ships) {
        const x = sh.x0 + sh.dir * 0.9 * t;
        const g = sh.s.group;
        g.position.set(x, sea.height(x, sh.z, t) * 0.8 - 0.45, sh.z);
        g.rotation.z = (sea.height(x + 3, sh.z, t) - sea.height(x - 3, sh.z, t)) * 0.06 * sh.dir;
        g.rotation.x = Math.sin(t * 0.9 + sh.x0) * 0.03;
        sh.row(t + sh.x0);
        sh.s.sail.rotation.y = 0.1 * Math.sin(t * 0.7 + sh.x0);
        // The archers draw and loose in turn, over the shields toward the other fleet.
        sh.archers.forEach((f, k) => {
          const period = 2.6;
          const phase = (t + k * 0.65 + sh.x0 * 0.13) % period;
          const draw = smooth(0.4, 1.4, phase) * (1 - smooth(1.5, 1.7, phase));
          f.right.rotation.x = -1.4 + 0.25 * draw;
          f.right.rotation.z = 0.5 * draw;
          const last = fired.get(f) ?? -9;
          if (phase > 1.5 && t - last > 1.2 && t > 0.6) {
            fired.set(f, t);
            f.group.updateMatrixWorld(true);
            f.group.localToWorld(a.set(0, 1.4, 0.4));
            const toward = Math.sign(-sh.z);
            b.set(a.x + sh.dir * (1 + Math.random() * 3), 0, toward * (Math.random() * 4 - 1));
            fire.shoot(a, b, 1.1 + Math.random() * 0.3);
          }
        });
      }
      fire.update(dt, (p) => {
        if (p.y > sea.height(p.x, p.z, t) - 0.1) return false;
        splash.burst(p.clone().setY(0.1), 6, 1.6);
        return true;
      });
      splash.update(dt, -0.3);
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- Yabusame

function yabusame(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#fff4e2', '#7a8a5a', 1.05, 2.3, [-25, 40, 30], '#fff0d8', 50);
  scene.add(baseplate(260, '#A0BCAC'));
  // The sandy track (baba) between rope fences.
  scene.add(slab(76, 3.2, 0.16, '#E4CD9E', 0, 0, 0));
  for (const z of [-1.9, 1.9]) {
    for (let k = 0; k <= 25; k++) scene.add(round(0.07, 1.0, JP.wood, -36 + k * 3, 0, z, 6));
    scene.add(box(75, 0.05, 0.05, '#F4F1EA', 0, 0.85, z));
  }
  // Three targets on posts beside the track, to the rider's left.
  const targets: { x: number; whole: Group; halves: Group[]; hit: number }[] = [];
  for (const x of [-14, 0, 14]) {
    const post = box(0.16, 1.5, 0.16, JP.wood, x, 0, -2.6);
    scene.add(post);
    const whole = new Group();
    const halves: Group[] = [];
    for (const s of [-1, 1]) {
      const h = new Group();
      h.add(box(0.6, 1.2, 0.06, '#E4CD9E', s * 0.3, -0.6, 0));
      h.add(box(0.05, 1.2, 0.07, JP.black, s * 0.025, -0.6, 0.005));
      h.position.set(0, 0.45, 0);
      whole.add(h);
      halves.push(h);
    }
    whole.position.set(x, 1.6, -2.5);
    scene.add(whole);
    targets.push({ x, whole, halves, hit: -1 });
  }
  // The shrine beyond the far end: a torii, then the hall on its platform; pines behind.
  const t1 = torii(5, 5);
  t1.position.set(44, 0, 0);
  t1.rotation.y = Math.PI / 2;
  scene.add(t1);
  const shrine = hall(12, 7, 3.2, '#3e6e3a', '#c8102e', '#c8102e');
  shrine.position.set(56, 0.6, 0);
  shrine.rotation.y = Math.PI / 2;
  scene.add(stoneBase(14, 10, 0.6).translateX(56).rotateY(Math.PI / 2), shrine);
  for (let k = 0; k < 18; k++) scene.add(pine(3.5 + (k % 3), k).translateX(-40 + k * 5.2).translateZ(-12 - (k % 2) * 4));
  for (let k = 0; k < 10; k++) scene.add(pine(3 + (k % 2), k + 7).translateX(-38 + k * 9).translateZ(17 + (k % 2) * 3));
  // Spectators behind the fence on the near side, officials in a pavilion on the far side.
  const crowd: Fig[] = [];
  const robesC = ['#AC78BA', '#36AEBF', '#F8BB3D', '#6074A1', '#A0BCAC', '#FF698F', '#E4CD9E'];
  for (let k = 0; k < 34; k++) {
    const x = -32 + k * 1.9 + Math.sin(k * 3.1) * 0.3;
    const z = 3.2 + (k % 2) * 1.0;
    const f = person(scene, robesC[k % 7], null, JP.black, x, 0, z, Math.PI);
    if (k % 3 === 0) robe(f, robesC[(k + 2) % 7]);
    headwear(f, k % 4 === 0 ? 'conical' : 'hair', k % 4 === 0 ? '#E4CD9E' : JP.black);
    crowd.push(f);
  }
  // Far-side spectators, clear of the targets, and banners along the course.
  for (let k = 0; k < 22; k++) {
    const x = -33 + k * 3.1;
    if ([-14, 0, 14].some((tx) => Math.abs(x - tx) < 2.2) || Math.abs(x) < 5) continue;
    const f = person(scene, robesC[(k + 3) % 7], null, JP.black, x, 0, -4.6 - (k % 2) * 0.9, 0);
    headwear(f, k % 3 === 0 ? 'conical' : 'hair', k % 3 === 0 ? '#E4CD9E' : JP.black);
    crowd.push(f);
  }
  for (let k = 0; k < 12; k++) {
    if (Math.abs(-33 + k * 6) < 6) continue;
    const nb = nobori(k % 2 ? JP.white : JP.red, k % 2 ? JP.red : null, 3.6);
    nb.position.set(-33 + k * 6, 0, -8.5);
    scene.add(nb);
  }
  const pav = new Group();
  pav.add(slab(8, 4, 0.5, '#AA7D55', 0, 0, 0));
  for (const [x, z] of [[-3.7, -1.7], [3.7, -1.7], [-3.7, 1.7], [3.7, 1.7]]) pav.add(round(0.12, 2.8, JP.wood, x, 0.5, z, 8));
  pav.add(curvedRoof(9.5, 5.5, 1.0, JP.tile, 0, 3.3, 0));
  pav.position.set(0, 0, -7.5);
  scene.add(solid(pav, 'pavilion', -4, 4, -2, 2, 0, 4));
  const lord = person(pav, '#F4F1EA', null, JP.black, 0, 0.5, 0.6, 0);
  robe(lord, '#6074A1');
  lord.group.add(round(0.1, 0.32, JP.black, 0, 1.48, -0.02, 12));
  for (const x of [-2, 2, -1, 1]) {
    const f = person(pav, '#AC78BA', null, JP.black, x, 0.5, x % 2 ? -0.6 : 0.6, 0);
    robe(f, '#AC78BA');
    f.group.add(round(0.1, 0.32, JP.black, 0, 1.48, -0.02, 12));
  }
  // The rider: a hunting costume, a deerskin over the legs, a tall bow.
  const steed = horse('#AA7D55', JP.red);
  const archer = person(scene, '#F8BB3D', null, '#E4CD9E', 0, 0, 0, 0);
  robe(archer, '#E4CD9E', false);
  archer.group.add(mesh(new CylinderGeometry(0.34, 0.36, 0.06, 16), plastic('#E4CD9E'), 0, 1.53, 0), round(0.12, 0.12, '#E4CD9E', 0, 1.56, 0));
  mount(archer, steed);
  const bow = yumi(archer);
  bow.visible = true;
  scene.add(steed.group);
  steed.group.rotation.y = Math.PI / 2;
  const fly = arrows(scene, 6);
  const chips = spray(200, '#E4CD9E', 0.14);
  scene.add(chips.points);
  const dust = smoke(160, '#E4CD9E', 1.0);
  scene.add(dust.points);
  const x0 = -34;
  // Distance along the track: up to gallop, steady past the targets, easing to a stop beyond.
  const xAt = (t: number) => {
    const v = 10;
    if (t < 1.5) return x0 + (v * t * t) / 3;
    if (t < 6.15) return x0 + v * 0.75 + v * (t - 1.5);
    const u = Math.min(t - 6.15, 2.5);
    return x0 + v * 0.75 + v * 4.65 + v * (u - (u * u) / 5);
  };
  const shotAt = targets.map((tg) => {
    // Loose when the target is 3.5 units ahead, so the arrow strikes as the rider passes it.
    for (let t = 0; t < 9; t += 0.01) if (xAt(t) > tg.x - 3.5) return t;
    return 99;
  });
  const shot = targets.map(() => false);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const a = new Vector3();
  return {
    scene,
    camera,
    duration: 11,
    update(t, dt) {
      const x = xAt(t);
      const v = (xAt(t + 0.02) - x) / 0.02;
      steed.group.position.set(x, 0.16 + Math.abs(Math.sin(x * 1.1)) * 0.12 * Math.min(1, v / 6), 0);
      gallop(steed, x, 0, 0.75 * Math.min(1, v / 5));
      steed.group.rotation.x = Math.sin(x * 2.2) * 0.04 * Math.min(1, v / 6);
      // Draw, twist to the left, loose; reach back for the next arrow.
      let twist = 0;
      targets.forEach((tg, k) => {
        const ts = shotAt[k];
        twist = Math.max(twist, smooth(ts - 0.9, ts - 0.3, t) * (1 - smooth(ts + 0.15, ts + 0.6, t)));
        if (!shot[k] && t >= ts) {
          shot[k] = true;
          archer.group.updateMatrixWorld(true);
          archer.group.localToWorld(a.set(0, 1.25, 0.3));
          fly.shoot(a.clone(), new Vector3(tg.x, 1.62, -2.47), 0.32, k);
        }
      });
      archer.group.rotation.y = twist * 1.2;
      archer.left.rotation.x = -0.4 - 1.1 * twist;
      archer.right.rotation.x = -0.4 - 1.2 * twist;
      archer.right.rotation.z = 0.6 * twist;
      fly.update(
        dt,
        (p, k) => {
          const tg = targets[k];
          if (p.z > -2.45 || tg.hit >= 0) return false;
          tg.hit = t;
          chips.burst(new Vector3(tg.x, 1.6, -2.5), 30, 2.5);
          return true;
        },
        0.2
      );
      // A hit board splits and its halves spin off the post.
      for (const tg of targets) {
        if (tg.hit < 0) continue;
        const u = t - tg.hit;
        tg.halves.forEach((h, s) => {
          const sg = s ? 1 : -1;
          const y = Math.max(-1.55, 0.45 + 2.2 * u - 4.9 * u * u);
          h.position.set(sg * Math.min(u, 0.6) * 1.4, y, -Math.min(u, 0.6) * 0.9);
          h.rotation.z = y > -1.55 ? sg * u * 6 : sg * Math.PI / 2;
        });
      }
      chips.update(dt, 0.05);
      if (v > 3 && Math.random() < 0.6) dust.emit(new Vector3(x - 0.8, 0.2, 0), 1, new Vector3(-0.5, 0.4, 0), 0.4);
      dust.update(dt, 2);
      // Crowd cheers as the rider passes.
      crowd.forEach((f, k) => {
        const near = smooth(6, 1, Math.abs(f.group.position.x - x));
        f.left.rotation.x = f.right.rotation.x = -near * (2.4 + 0.3 * Math.sin(t * 12 + k));
      });
      // The camera runs alongside, then holds on the split targets.
      const c = smooth(6.5, 10, t);
      camera.position.set((x - 7) * (1 - c) + 4 * c, 4.4 + c * 3, 9 + c * 4);
      camera.lookAt((x + 2) * (1 - c) + 6 * c, 1.2, -1.5);
    },
  };
}

// ----------------------------------------------------------- Masamune's forge

function forge(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#3a3530', '#6C6E68', 30, 90);
  light(scene, '#e8eef8', '#6C6E68', 1.0, 1.1, [10, 20, 18], '#fff4e2', 20);
  scene.add(baseplate(120, '#6C6E68'));
  scene.add(slab(16, 10, 0.16, '#A0A5A9', 0, 0, -1));
  // The workshop: plank walls on two sides, a roof beam, the open front.
  scene.add(box(16, 6, 0.4, JP.plaster, 0, 0, -6), box(0.4, 6, 10, JP.plaster, -8, 0, -1));
  for (let k = 0; k < 5; k++) scene.add(box(0.22, 6, 0.1, '#5c3a21', -7.75, 0, -5 + k * 2.2).rotateY(Math.PI / 2));
  for (let k = 0; k < 8; k++) scene.add(box(0.22, 6, 0.1, '#5c3a21', -7 + k * 2, 0, -5.75));
  scene.add(box(16, 0.4, 0.4, '#5c3a21', 0, 5.6, 3.5), round(0.2, 5.6, '#5c3a21', 7.6, 0, 3.5), round(0.2, 5.6, '#5c3a21', -7.6, 0, 3.5));
  scene.add(curvedRoof(18, 12, 1.8, JP.tile, 0, 6, -1));
  // The forge: a clay hearth of glowing charcoal, the box bellows beside it.
  const coalMat = new MeshStandardMaterial({ color: '#ff7a1a', emissive: '#ff5a00', emissiveIntensity: 1.2, roughness: 0.6 });
  const hearth = new Group();
  hearth.add(box(2.4, 0.9, 1.8, '#AA7D55', 0, 0, 0), box(2.6, 0.12, 2.0, '#8a5a32', 0, 0.9, 0));
  hearth.add(box(1.6, 0.14, 1.0, coalMat, 0, 0.88, 0));
  for (let k = 0; k < 10; k++) hearth.add(box(0.22, 0.12, 0.22, k % 2 ? coalMat : '#3a3530', -0.6 + (k % 5) * 0.3, 1.0, -0.3 + Math.floor(k / 5) * 0.5));
  hearth.add(box(1.0, 2.6, 1.0, '#AA7D55', 0, 1.6, -0.6), box(0.6, 1.8, 0.6, '#8a5a32', 0, 4.2, -0.6));
  hearth.position.set(-4.5, 0.16, -2.6);
  scene.add(solid(hearth, 'hearth', -1.3, 1.3, -1.1, 1, 0, 5));
  const bellows = new Group();
  bellows.add(box(1.2, 1.0, 2.0, '#5c3a21', 0, 0, 0));
  const handle = box(0.12, 0.12, 1.4, '#AA7D55', 0, 0.6, 1.2);
  bellows.add(handle);
  bellows.position.set(-6.6, 0.16, -2.6);
  scene.add(solid(bellows, 'bellows', -0.6, 0.6, -1, 1, 0, 1));
  // The sacred rope (shimenawa) over the hearth, with zigzag paper streamers.
  const rope = new Group();
  for (let k = 0; k < 12; k++) {
    const seg = round(0.12, 0.3, '#E4CD9E', 0, 0, 0, 8);
    seg.rotation.z = Math.PI / 2;
    seg.position.set(-1.6 + k * 0.28, 3.3 - 0.25 * Math.sin((k / 11) * Math.PI), 0);
    rope.add(seg);
  }
  for (const x of [-1, 0, 1]) for (let j = 0; j < 3; j++) rope.add(box(0.2, 0.18, 0.02, '#FFFFFF', x + (j % 2 ? 0.08 : -0.08), 2.9 - j * 0.18, 0.05));
  rope.position.set(-4.5, 0, -1.6);
  scene.add(rope);
  // Anvil on a wooden block, a water trough, the rack of finished blades on the back wall.
  scene.add(box(0.9, 0.55, 0.9, '#5c3a21', 0, 0.16, -0.6), box(1.0, 0.18, 0.6, '#6C6E68', 0, 0.71, -0.6));
  const trough = new Group();
  trough.add(box(2.4, 0.6, 0.9, '#8a5a32', 0, 0, 0));
  trough.add(box(2.2, 0.04, 0.7, new MeshStandardMaterial({ color: '#36AEBF', roughness: 0.2 }), 0, 0.5, 0));
  trough.position.set(3.4, 0.16, -0.6);
  scene.add(solid(trough, 'trough', -1.2, 1.2, -0.45, 0.45, 0, 0.6));
  const rack = new Group();
  rack.add(box(4.4, 0.12, 0.3, JP.wood, 0, 2.2, 0), box(4.4, 0.12, 0.3, JP.wood, 0, 3.4, 0));
  for (let k = 0; k < 5; k++) {
    const b = box(3.2, 0.06, 0.04, '#e8eef2', 0, 0, 0);
    (b.material as MeshStandardMaterial).metalness = 0.7;
    (b.material as MeshStandardMaterial).roughness = 0.2;
    b.position.set(0.1, 2.35 + k * 0.22, 0.12);
    b.rotation.z = 0.04;
    rack.add(b, box(0.7, 0.08, 0.06, JP.black, -1.9, 2.35 + k * 0.22, 0.12));
  }
  rack.position.set(3.4, 0, -5.6);
  scene.add(rack);
  // Tools and charcoal sacks about the floor.
  for (const [x, z] of [[-6.8, 0.8], [-6.0, 1.4], [6.4, -3.4]]) scene.add(round(0.45, 0.8, '#E4CD9E', x, 0.16, z, 10));
  // The smith in white, the apprentices with long-handled hammers, one at the bellows.
  const smith = person(scene, '#FFFFFF', null, '#FFFFFF', -4.2, 0.16, -1.0, 0);
  robe(smith, '#FFFFFF', false);
  smith.group.add(box(0.36, 0.08, 0.32, JP.black, 0, 1.53, 0), box(0.06, 0.24, 0.24, JP.black, 0, 1.68, -0.02));
  const tongs = new Group();
  const steel = new MeshStandardMaterial({ color: '#ffb060', emissive: '#ff6a00', emissiveIntensity: 1.4, metalness: 0.3, roughness: 0.4 });
  tongs.add(box(0.05, 0.05, 0.7, '#3a3530', 0, 0, 0.35), box(0.07, 0.03, 1.1, steel, 0, 0, 1.2));
  tongs.position.set(0.05, 0.85, 0.25);
  smith.group.add(tongs);
  smith.right.rotation.x = smith.left.rotation.x = -1.1;
  const strikers: Fig[] = [];
  const hammers: Group[] = [];
  for (const s of [-1, 1]) {
    const f = person(scene, '#F4F1EA', null, '#6074A1', s * 0.9, 0.16, 0.9, Math.PI + s * 0.5);
    headwear(f, 'hair', JP.black);
    f.group.add(box(0.36, 0.06, 0.3, '#FFFFFF', 0, 1.52, 0));
    const h = new Group();
    h.add(box(0.06, 0.06, 1.3, '#AA7D55', 0, 0, 0.55), box(0.24, 0.2, 0.38, '#6C6E68', 0, 0, 1.2));
    h.position.set(0, 0.95, 0.12);
    f.group.add(h);
    strikers.push(f);
    hammers.push(h);
  }
  const blower = person(scene, '#F4F1EA', null, '#6074A1', -6.6, 0.16, -0.2, Math.PI);
  headwear(blower, 'hair', JP.black);
  blower.left.rotation.x = blower.right.rotation.x = -1.3;
  const sparks = spray(500, '#ffb347', 0.12, true);
  scene.add(sparks.points);
  const steam = smoke(160, '#F4F1EA', 1.0);
  scene.add(steam.points);
  const fumes = smoke(100, '#6C6E68', 1.2);
  scene.add(fumes.points);
  const fire = new PointLight('#ff8a3a', 30, 14, 1.6);
  fire.position.set(-4.5, 2, -1.8);
  scene.add(fire);
  // The smith's path: at the hearth, to the anvil, then to the trough.
  // In front of the hearth facing it, then behind the anvil, then at the end of the trough.
  const path = (t: number): [number, number] => {
    const a = smooth(2.0, 3.0, t);
    const b = smooth(7.0, 8.0, t);
    return [-4.2 + 4.2 * a + 1.4 * b, -0.4 - 1.2 * a + 1.0 * b];
  };
  const camera = new PerspectiveCamera(44, aspect, 0.1, 200);
  const cam = camPath([
    [0, [-1, 3.4, 7.5], [-3.6, 1.4, -2]],
    [4, [4.6, 2.6, 2.6], [0, 1.0, -0.9]],
    [8, [6.8, 3.0, 3.8], [2.6, 0.8, -0.9]],
    [12, [3, 5, 10], [0, 2, -3]],
  ]);
  let lastBeat = -1;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      follow(smith, path, t, t < 2.5 ? Math.PI : t < 7.5 ? 0 : Math.PI / 2, 0.16, 0, false);
      // Tongs held forward, dipping into the coals, onto the anvil, then into the water.
      const dip = smooth(7.9, 8.4, t);
      tongs.rotation.x = 0.1 + 0.5 * dip;
      tongs.position.y = 0.85 - 0.05 * smooth(2.6, 3, t);
      const heat = t < 7.9 ? 1 - 0.3 * smooth(2.8, 7.8, t) : 1 - smooth(7.9, 9.0, t);
      steel.emissiveIntensity = 1.6 * heat;
      steel.color.set(heat > 0.2 ? '#ffb060' : '#c9d3dc');
      // Hammering: two strikers in turn, a spark burst on each blow.
      const hammering = t > 3.0 && t < 7.0;
      strikers.forEach((f, k) => {
        const ph = (t * 1.6 + k * 0.5) % 1;
        const up = hammering ? Math.sin(Math.min(ph, 0.8) / 0.8 * Math.PI) : 0.2;
        const ang = -0.9 - 1.6 * up;
        f.left.rotation.x = f.right.rotation.x = ang;
        hammers[k].rotation.x = -1.6 * up + 0.3;
        hammers[k].position.y = 0.95 + 0.3 * up;
        const beat = Math.floor(t * 1.6 + k * 0.5) * 2 + k;
        if (hammering && ph < 0.05 && beat !== lastBeat) {
          lastBeat = beat;
          sparks.burst(new Vector3(0, 0.95, -0.6), 45, 3.4);
        }
      });
      // The smith taps with his own hammer between blows - his left hand.
      smith.left.rotation.x = hammering ? -1.2 - 0.4 * Math.max(0, Math.sin(t * 10)) : -1.1;
      blower.group.position.z = -0.2 + 0.25 * Math.sin(t * 3);
      blower.group.position.y = 0.16 + walk(blower, Math.sin(t * 3) * 0.3, 0, 0.2, false);
      handle.position.z = 1.2 + 0.25 * Math.sin(t * 3);
      fire.intensity = 26 + 6 * Math.sin(t * 9) + 4 * Math.sin(t * 23) + (t > 7.9 && t < 9 ? 20 * (1 - smooth(7.9, 9, t)) : 0);
      if (Math.random() < 0.4) fumes.emit(new Vector3(-4.5, 5.6, -3.2), 1, new Vector3(0, 1, 0), 0.3);
      if (t > 7.95 && t < 9.4) steam.emit(new Vector3(3.4 + (Math.random() - 0.5) * 1.4, 0.8, -0.6), 3, new Vector3(0, 1.8, 0), 0.6);
      sparks.update(dt, 0.2);
      steam.update(dt, 2);
      fumes.update(dt, 4);
      cam(camera, t);
    },
  };
}

// --------------------------------------------------------------- Nagashino

function nagashino(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#f4ead8', 70, 260);
  light(scene, '#fff4e2', '#6a7a4a', 1.0, 2.3, [-30, 40, 20], '#fff0d8', 55);
  scene.add(baseplate(300, '#A0BCAC'));
  // The Rengogawa stream across the field, the Oda palisade on the far bank.
  scene.add(slab(120, 3, 0.1, '#36AEBF', 0, 0, 0));
  const fence = new Group();
  for (let k = 0; k < 40; k++) {
    if (k % 8 === 7) continue; // gaps for sallies
    const x = -40 + k * 2;
    fence.add(round(0.12, 2.4, '#8a5a32', x, 0, 0, 6));
  }
  for (const y of [0.8, 1.7]) fence.add(box(80, 0.12, 0.12, '#AA7D55', 0, y, 0.12));
  fence.position.z = -6;
  scene.add(solid(fence, 'palisade', -40, 40, -6.2, -5.8, 0, 2.4));
  // Three ranks of arquebusiers behind it; Oda yellow and Tokugawa white banners behind them.
  const guns: { f: Fig; muzzle: Object3D; rank: number; k: number }[] = [];
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 22; k++) {
      const x = -21 + k * 2 + r * 0.7;
      const f = person(scene, r === 0 ? '#3a3530' : '#6C6E68', null, JP.black, x, 0, -7.2 - r * 1.3, 0);
      headwear(f, 'conical', '#3a3530');
      f.group.add(box(0.5, 0.3, 0.3, '#3a3530', 0, 0.75, 0));
      guns.push({ f, muzzle: arquebus(f), rank: r, k });
    }
  }
  for (let k = 0; k < 14; k++) {
    const nb = nobori(k % 3 === 2 ? '#FFFFFF' : '#F2CD37', JP.black, 4.2);
    nb.position.set(-26 + k * 4, 0, -12.5 - (k % 2));
    scene.add(nb);
  }
  for (let k = 0; k < 8; k++) {
    const s = samurai(scene, k % 2 ? '#3a3530' : '#6074A1', '#F2CD37', -14 + k * 4, 0, -15, 0, JP.black);
    katana(s);
  }
  for (let k = 0; k < 10; k++) scene.add(pine(4 + (k % 3), k).translateX(-60 + k * 13).translateZ(-26 - (k % 2) * 5));
  // The Takeda cavalry: red armour, red banners; they charge to the stream, wheel and ride back.
  const riders: { h: ReturnType<typeof horse>; r: Fig; x0: number; delay: number; dir: number; dist: number }[] = [];
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 9; k++) {
      const h = horse(k % 3 ? '#AA7D55' : '#3a3530', JP.red);
      const r = person(scene, JP.red, null, JP.black, 0, 0, 0, 0);
      armour(r, JP.red);
      kabuto(r);
      sashimono(r, JP.red, '#F2CD37');
      yari(r, 2.6);
      r.right.rotation.x = -1.2;
      mount(r, h);
      scene.add(h.group);
      riders.push({ h, r, x0: -18 + k * 4.5, delay: row * 0.9 + (k % 2) * 0.25, dir: k % 2 ? 1 : -1, dist: 0 });
    }
  }
  const R = 1.3;
  const SPEED = 6.2;
  const START = 46;
  const L1 = START - 4;
  /** Along the charge: straight in to z = 4, a tight half-turn, straight back. */
  const along = (s: number, x0: number, dir: number): [number, number] => {
    if (s < L1) return [x0, START - s];
    const arc = Math.PI * R;
    if (s < L1 + arc) {
      const a = (s - L1) / R;
      return [x0 + dir * (R - R * Math.cos(a)), 4 - R * Math.sin(a)];
    }
    return [x0 + dir * 2 * R, 4 + (s - L1 - arc)];
  };
  // The Takeda side: wooded hills, their camp's red banners on the rise behind.
  for (let k = 0; k < 9; k++) scene.add(slab(22 + (k % 3) * 6, 14, 3 + (k % 4) * 1.5, k % 2 ? '#5a8a44' : '#4b7a3c', -80 + k * 20, 0, 78 + (k % 2) * 6));
  for (let k = 0; k < 16; k++) scene.add(pine(4 + (k % 3), k + 3).translateX(-62 + k * 8).translateZ(64 + (k % 3) * 3));
  for (let k = 0; k < 12; k++) scene.add(nobori(JP.red, '#F2CD37', 4).translateX(-24 + k * 4.4).translateZ(58));
  for (let k = 0; k < 10; k++) {
    const f = samurai(scene, JP.red, JP.red, -20 + k * 4.4, 0, 56, Math.PI, '#F2CD37');
    yari(f, 2.6);
  }
  const gunSmoke = smoke(1600, '#F4F1EA', 2.4);
  scene.add(gunSmoke.points);
  const dust = smoke(300, '#E4CD9E', 1.2);
  scene.add(dust.points);
  const flashMat = glow('#ffd27a', { transparent: true, opacity: 0.95, blending: AdditiveBlending });
  const flashes = guns.map((g) => {
    const m = new Mesh(new SphereGeometry(0.18, 8, 6), flashMat);
    m.visible = false;
    g.muzzle.add(m);
    return m;
  });
  const fired = guns.map(() => -9);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-4, 3.4, -11.5], [0, 1.6, 12]],
    [6, [-24, 7, -15], [0, 1.5, 8]],
    [12, [-36, 13, 8], [0, 1, -2]],
  ]);
  const w = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      for (const rd of riders) {
        const tt = Math.max(0, t - rd.delay);
        const s = SPEED * tt;
        const [x, z] = along(s, rd.x0, rd.dir);
        const [px, pz] = along(Math.max(0, s - 0.3), rd.x0, rd.dir);
        rd.h.group.position.set(x, Math.abs(Math.sin(s * 1.1)) * 0.12, z);
        rd.h.group.rotation.y = s > 0.3 ? Math.atan2(x - px, z - pz) : Math.PI;
        // Lean into the turn.
        rd.h.group.rotation.z = s > L1 && s < L1 + Math.PI * R ? rd.dir * 0.15 : 0;
        gallop(rd.h, s, rd.x0, 0.75);
        if (Math.random() < 0.25) dust.emit(new Vector3(px, 0.2, pz), 1, new Vector3(0, 0.5, 0), 0.5);
      }
      // Volleys: each rank fires down its line in a ripple, then reloads while the next fires.
      guns.forEach((g, i) => {
        const T0 = 3.2;
        const cycle = Math.floor((t - T0) / 3.3);
        const at = T0 + cycle * 3.3 + g.rank * 1.1 + g.k * 0.03;
        if (t >= at && fired[i] < at && t > T0) {
          fired[i] = at;
          g.muzzle.getWorldPosition(w);
          gunSmoke.emit(w, 6, new Vector3(0.3, 0.3, 1.2), 0.4);
        }
        flashes[i].visible = t - fired[i] < 0.08;
        // Recoil, then the slow business of reloading with the ramrod.
        const since = t - fired[i];
        g.f.group.rotation.x = since < 0.25 ? -0.12 * (1 - since / 0.25) : 0;
      });
      gunSmoke.update(dt, 7);
      dust.update(dt, 2.5);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------ Siege of Osaka

function osaka(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#f4ead8', 90, 320);
  light(scene, '#fff4e2', '#6a7a4a', 1.0, 2.3, [-30, 50, 40], '#fff0d8', 70);
  // The moat: water below, land around it as four slabs, the castle island in the middle.
  const moat = water(200, '#36AEBF', 0.06, 40, true);
  moat.mesh.position.y = -0.3;
  scene.add(moat.mesh);
  const OUT = 30;
  const GAP = 7;
  for (const [x, z, w, d] of [[0, OUT + 40, 200, 80], [0, -OUT - 40, 200, 80], [OUT + 40, 0, 80, 2 * OUT], [-OUT - 40, 0, 80, 2 * OUT]] as [number, number, number, number][]) scene.add(slab(w, d, 0.6, '#A0BCAC', x, -0.4, z));
  const ISL = OUT - GAP;
  const castle = new Group();
  castle.add(stoneBase(2 * ISL, 2 * ISL, 4.2, 1.6));
  castle.add(slab(2 * ISL - 3.2, 2 * ISL - 3.2, 0.2, '#E4CD9E', 0, 4.1, 0));
  // White walls round the top with corner towers (yagura).
  const top = 4.3;
  const e = ISL - 2.2;
  for (const s of [-1, 1]) {
    castle.add(box(2 * e, 1.2, 0.5, JP.plaster, 0, top, s * e), box(2 * e + 0.6, 0.3, 1.0, JP.tile, 0, top + 1.2, s * e));
    castle.add(box(0.5, 1.2, 2 * e, JP.plaster, s * e, top, 0), box(1.0, 0.3, 2 * e + 0.6, JP.tile, s * e, top + 1.2, 0));
  }
  for (const [x, z] of [[-e, -e], [e, -e], [-e, e], [e, e]]) {
    castle.add(box(4, 2.6, 4, JP.plaster, x, top, z), curvedRoof(5.4, 5.4, 1, JP.tile, x, top + 2.6, z), box(3, 1.4, 3, JP.plaster, x, top + 3.4, z), curvedRoof(4.2, 4.2, 0.9, JP.tile, x, top + 4.8, z));
  }
  // The great keep: black-walled with gold trim, on its own base.
  const keep = tenshu(9, 5, '#3a3530', '#6C6E68');
  keep.group.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && (m.material as MeshStandardMaterial).color?.getHexString() === 'd9d4c7') m.material = plastic('#F2CD37');
  });
  keep.group.position.set(-3, top, -4);
  castle.add(keep.group);
  // Defenders' banners on the walls - Toyotomi red.
  for (let k = 0; k < 8; k++) castle.add(nobori(JP.red, '#F2CD37', 2.6).translateX(-e + 2 + k * ((2 * e - 4) / 7)).translateY(top + 1.5).translateZ(e - 0.4));
  // Palace halls in the courtyard, clear of the keep.
  for (const [x, z, w, d] of [[11, 9, 9, 6], [-13, 10, 8, 5], [12, -11, 7, 7], [-15, -12, 6, 5]] as [number, number, number, number][]) castle.add(hall(w, d, 2.4).translateX(x).translateY(top).translateZ(z));
  // Toyotomi defenders on the wall-walks behind the parapets, red banners on their backs.
  const defenders: Fig[] = [];
  for (let k = 0; k < 14; k++) {
    const x = -e + 3 + k * ((2 * e - 6) / 13);
    defenders.push(samurai(castle, k % 2 ? '#c8102e' : '#3a3530', JP.red, x, top, e - 1.0, 0));
  }
  for (let k = 0; k < 8; k++) {
    const z = -e + 4 + k * ((2 * e - 8) / 7);
    defenders.push(samurai(castle, '#c8102e', JP.red, e - 1.0, top, z, Math.PI / 2));
  }
  for (const d of defenders) yari(d, 2.2);
  scene.add(solid(castle, 'castle', -ISL, ISL, -ISL, ISL, 0, top + keep.height));
  // The besiegers: blocks of Tokugawa troops advancing across the plain toward the moat.
  const blocks: { g: Group; men: Fig[]; z0: number; stop: number }[] = [];
  const blockAt = (x: number, z0: number, stop: number, color: string, banner: string) => {
    const g = new Group();
    const men: Fig[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const f = samurai(g, color, banner, (c - 2.5) * 1.1, 0.2, -r * 1.2, Math.PI, r === 0 ? null : JP.black);
        yari(f, 2.4);
        men.push(f);
      }
    }
    const nb = nobori(banner, JP.black, 4.4);
    nb.position.set(-3.8, 0.2, -1.5);
    g.add(nb);
    g.position.set(x, 0, z0);
    scene.add(g);
    blocks.push({ g, men, z0, stop });
  };
  blockAt(-18, 62, OUT + 6, '#3a3530', '#FFFFFF');
  blockAt(-4, 66, OUT + 8, '#6074A1', '#FFFFFF');
  blockAt(10, 60, OUT + 5, '#3a3530', '#F2CD37');
  blockAt(24, 68, OUT + 7, '#6074A1', '#FFFFFF');
  // Cannon batteries on the flanks: barrels on wooden carriages, firing in turn.
  const cannons: Object3D[] = [];
  for (const x of [-36, -30, 32, 38]) {
    const c = new Group();
    c.add(box(1.4, 0.5, 2, JP.wood, 0, 0.2, 0));
    for (const s of [-0.75, 0.75]) c.add(round(0.45, 0.15, '#5c3a21', s, 0.15, 0, 12).rotateZ(Math.PI / 2));
    const barrel = round(0.25, 2.6, '#3a3530', 0, 0, 0, 12);
    barrel.rotation.x = Math.PI / 2 - 0.2;
    barrel.position.set(0, 0.9, -0.6);
    c.add(barrel);
    const m = new Object3D();
    m.position.set(0, 1.2, -2.0);
    c.add(m);
    c.position.set(x, 0.2, OUT + 6);
    c.rotation.y = Math.atan2(-x, -(OUT + 6)) + Math.PI;
    scene.add(c);
    cannons.push(m);
    for (let k = 0; k < 3; k++) samurai(scene, '#6C6E68', null, x + (k - 1) * 1.2, 0.2, OUT + 8.2, Math.PI);
  }
  for (let k = 0; k < 16; k++) scene.add(pine(4 + (k % 3), k).translateX(-70 + k * 9).translateZ(-OUT - 16 - (k % 2) * 6));
  const gunSmoke = smoke(700, '#F4F1EA', 3.4);
  scene.add(gunSmoke.points);
  const fired = cannons.map(() => -9);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 600);
  const cam = camPath([
    [0, [8, 3.5, 74], [0, 3, 50]],
    [5, [30, 9, 60], [0, 6, 20]],
    [11, [18, 24, 62], [-3, 6, 10]],
  ]);
  const w = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      moat.update(t);
      for (const b of blocks) {
        const z = Math.max(b.stop, b.z0 - 3.0 * t);
        const moving = z > b.stop + 0.01;
        b.g.position.z = z;
        b.men.forEach((m, k) => (m.group.position.y = 0.2 + walk(m, (b.z0 - z) * 1, k % 2 ? Math.PI : 0, moving ? 0.42 : 0, false)));
      }
      cannons.forEach((m, i) => {
        const at = 1.5 + i * 0.9 + Math.floor(Math.max(0, t - 1.5) / 3.6) * 3.6;
        if (t >= at && fired[i] < at) {
          fired[i] = at;
          m.getWorldPosition(w);
          gunSmoke.emit(w, 28, new Vector3(0, 0.7, -1.0), 1.2);
        }
      });
      gunSmoke.update(dt, 7);
      cam(camera, t);
    },
  };
}

// --------------------------------------------------------- The 47 rōnin

function ronin(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#141a2e', '#3a4566', 40, 170);
  light(scene, '#8fa3d6', '#2a3048', 0.7, 0.9, [-20, 40, 25], '#c8d6ff', 50);
  scene.add(baseplate(260, '#F4F1EA'));
  // A frozen canal crossed by an arched wooden bridge.
  scene.add(slab(10, 200, 0.06, '#6074A1', 0, -0.02, 0));
  const ARCH = 1.1;
  const bridgeY = (x: number) => (Math.abs(x) < 6 ? ARCH * Math.cos((x / 6) * (Math.PI / 2)) : 0);
  const bridge = new Group();
  for (let k = 0; k < 24; k++) {
    const x = -6 + k * 0.5 + 0.25;
    bridge.add(box(0.52, 0.18, 3, '#8a5a32', x, bridgeY(x) - 0.04, 0));
    bridge.add(box(0.52, 0.06, 3.02, '#FFFFFF', x, bridgeY(x) + 0.14, 0));
  }
  for (const z of [-1.4, 1.4]) {
    for (let k = 0; k <= 6; k++) {
      const x = -6 + k * 2;
      bridge.add(box(0.14, 0.9, 0.14, '#c8102e', x, bridgeY(x), z));
    }
    for (let k = 0; k < 12; k++) {
      const x = -5.5 + k;
      bridge.add(box(1.02, 0.1, 0.1, '#c8102e', x, bridgeY(x) + 0.8, z));
    }
  }
  for (const x of [-3, 0, 3]) bridge.add(box(0.3, 1.2, 0.3, '#5c3a21', x, -0.5, 0));
  bridge.rotation.y = 0;
  scene.add(bridge);
  // The temple gate ahead (Sengaku-ji), snow on its roof; town houses along the way.
  const gate = new Group();
  for (const x of [-2.2, 2.2]) gate.add(box(0.4, 3.4, 0.4, '#5c3a21', x, 0, 0));
  gate.add(box(5.2, 0.6, 1.4, '#5c3a21', 0, 3.4, 0), curvedRoof(7, 3.6, 1.2, '#E4E4E4', 0, 4.0, 0));
  for (const s of [-1, 1]) gate.add(box(8, 2, 0.5, JP.plaster, s * 6.2, 0, 0), box(8.2, 0.3, 0.9, '#E4E4E4', s * 6.2, 2, 0));
  gate.position.set(20, 0, -12);
  scene.add(solid(gate, 'gate', -10, 10, -0.7, 0.7, 0, 5));
  const lit = new MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb050', emissiveIntensity: 0.8 });
  for (let k = 0; k < 6; k++) {
    const h = new Group();
    h.add(box(5, 2.6, 4, '#5c3a21', 0, 0, 0), curvedRoof(6.2, 5.2, 1.1, '#E4E4E4', 0, 2.6, 0));
    h.add(box(1.0, 0.8, 0.05, lit, -1, 1.2, 2.02), box(1.0, 0.8, 0.05, lit, 1, 1.2, 2.02));
    h.position.set(-34 + (k % 4) * 6.4, 0, -6);
    if (k >= 4) {
      h.position.set(-30 + (k - 4) * 9, 0, 7);
      h.rotation.y = Math.PI;
    }
    scene.add(solid(h, 'house', -2.5, 2.5, -2, 2, 0, 4));
  }
  for (let k = 0; k < 6; k++) scene.add(pine(3.5, k).translateX(14 + k * 3.2).translateZ(-16 - (k % 2) * 2));
  // The route: along the street, over the bridge, turning to the temple gate.
  const route = (s: number): [number, number] => {
    if (s < 50) return [-36 + s, 0];
    const u = s - 50;
    const r = 6;
    if (u < (Math.PI / 2) * r) {
      const a = u / r;
      return [14 + r * Math.sin(a), -r + r * Math.cos(a)];
    }
    return [20, -r - (u - (Math.PI / 2) * r)];
  };
  const men: { f: Fig; lamp: Mesh | null; off: number }[] = [];
  const lampMat = new MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffb347', emissiveIntensity: 1.3 });
  const N = 30;
  for (let k = 0; k < N; k++) {
    const f = person(scene, '#3a3530', null, '#3a3530', 0, 0, 0, 0);
    // The black coats with white mountain-pattern triangles at the hem and sleeves.
    for (let j = 0; j < 4; j++) {
      for (const side of [1, -1]) {
        const tri = mesh(new ConeGeometry(0.06, 0.12, 3), plastic('#FFFFFF'), -0.17 + j * 0.115, 0.7, side * 0.125);
        f.group.add(tri);
      }
    }
    f.group.add(box(0.48, 0.08, 0.27, '#FFFFFF', 0, 0.98, 0));
    if (k % 3 === 0) headwear(f, 'helmet', '#3a3530');
    else f.group.add(mesh(new SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#3a3530'), 0, 1.42, -0.01), box(0.32, 0.06, 0.04, '#FFFFFF', 0, 1.42, 0.16));
    let lamp: Mesh | null = null;
    if (k % 4 === 1) {
      const l = new Group();
      l.add(round(0.02, 0.5, JP.wood, 0, 0, 0, 6));
      lamp = mesh(new CylinderGeometry(0.13, 0.13, 0.3, 12), lampMat, 0, -0.15, 0);
      l.add(lamp);
      l.position.set(0.07, -0.4, 0.3);
      l.rotation.x = 0;
      f.right.add(l);
      f.right.rotation.x = -0.9;
    } else if (k % 4 !== 3) yari(f, 2.8);
    if (k % 4 === 3) katana(f, 'left');
    men.push({ f, lamp, off: k * 1.35 });
  }
  const lamps = [new PointLight('#ffb347', 14, 9, 1.6), new PointLight('#ffb347', 14, 9, 1.6)];
  for (const l of lamps) scene.add(l);
  const snow = snowfall(2600, 90, 22, 60, 0, -2, 0.3);
  scene.add(snow.points);
  // The moon, low over the roofs.
  const moon = mesh(new SphereGeometry(2.4, 24, 16), new MeshBasicMaterial({ color: '#f4f1e0', fog: false }), 30, 26, -80);
  scene.add(moon);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  const cam = camPath([
    [0, [-8, 2.6, 10], [-12, 1.6, 0]],
    [5, [-5, 3.5, 9], [2, 1.4, 0]],
    [11, [6, 5.5, 9], [19, 2, -9]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      const SPEED = 2.4;
      men.forEach(({ f, off }, k) => {
        const s = SPEED * t + 37 - off;
        const path = (tt: number) => route(Math.max(0, SPEED * tt + 37 - off));
        const [x] = route(Math.max(0, s));
        follow(f, path, t, Math.PI / 2, bridgeY(x), k * 0.7, k % 4 !== 1);
      });
      // Two lantern lights move with the lantern bearers at the head and in the middle.
      [1, 13].forEach((k, i) => {
        men[k].lamp!.getWorldPosition(lamps[i].position);
        lamps[i].intensity = 12 + 2 * Math.sin(t * 7 + i);
      });
      snow.update(t, dt);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------- Shiroyama

function shiroyama(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#8a7fb8', '#ffc89a', 90, 320);
  const sun = light(scene, '#ffe0c8', '#6a5a6a', 1.0, 0.8, [-10, 6, -60], '#ffb070', 50);
  // A soft fill from the west, so faces are not lost against the dawn.
  light(scene, '#ffffff', '#ffffff', 0, 0.5, [10, 12, 40], '#ffd8c0', 30);
  scene.add(baseplate(80, '#5a7a54'));
  // Kagoshima Bay beyond, and Sakurajima smoking across it.
  const bay = water(400, '#6074A1', 0.1, 60, true);
  bay.mesh.position.set(0, -6.8, -140);
  scene.add(bay.mesh);
  const volcano = new Group();
  for (let k = 0; k < 10; k++) {
    const u = k / 10;
    volcano.add(mesh(new CylinderGeometry(30 * (1 - u) * 0.9 + 3, 30 * (1 - u) + 3, 2.2, 32), new MeshStandardMaterial({ color: u > 0.7 ? '#6C6E68' : '#5a6a74', roughness: 0.9 }), 0, k * 2.2 + 1.1, 0));
  }
  volcano.position.set(-30, -7, -170);
  scene.add(volcano);
  const ash = smoke(300, '#8a8a90', 9);
  scene.add(ash.points);
  // The hill: stepped terraces down toward the town and the plain.
  scene.add(slab(60, 30, 1.4, '#4b7a3c', 0, 0, 0));
  scene.add(slab(100, 30, 7, '#5a8a44', 0, -7.4, -26), slab(140, 40, 7, '#4b7a3c', 0, -7.8, -55));
  for (const [x, z, h] of [[-12, 4, 5], [-7, -4, 4.5], [11, 2, 5.5], [14, -6, 4], [-18, -8, 4.5], [-10, 12, 4], [20, 8, 5]] as [number, number, number][]) scene.add(pine(h, x).translateX(x).translateY(1.4).translateZ(z));
  // The last samurai: Saigō in a plain kimono, his men in old armour and hakama, facing the dawn.
  const group: Fig[] = [];
  const saigo = person(scene, '#6074A1', null, '#3a3530', 0, 1.4, -2, Math.PI);
  robe(saigo, '#3a3530');
  saigo.group.scale.setScalar(1.12);
  headwear(saigo, 'hair', JP.black);
  hipSword(saigo);
  group.push(saigo);
  const kit: [number, number, string, boolean][] = [
    [-1.4, -1.2, '#c8102e', true], [1.4, -1.0, '#3a3530', true], [-2.6, 0.2, '#E4CD9E', false], [2.6, 0.4, '#6C6E68', true],
    [-0.6, 0.9, '#AA7D55', false], [0.9, 1.4, '#6074A1', false], [-3.6, -1.6, '#3a3530', true], [3.8, -1.4, '#AC78BA', false],
  ];
  for (const [x, z, c, armoured] of kit) {
    const f = person(scene, c, null, JP.black, x, 1.4, z, Math.PI + Math.sin(x) * 0.15);
    if (armoured) {
      armour(f, c);
      kabuto(f);
    } else {
      robe(f, '#3a3530');
      headwear(f, 'hair', JP.black);
      f.group.add(box(0.5, 0.06, 0.3, '#FFFFFF', 0, 1.47, 0));
    }
    hipSword(f);
    group.push(f);
  }
  // Their banner: the Shimazu crest of Satsuma, a cross in a ring, white on dark blue.
  const flag = nobori('#6074A1', null, 3.6);
  const crest = new Group();
  crest.add(mesh(new TorusGeometry(0.2, 0.04, 8, 20), plastic('#FFFFFF')), box(0.36, 0.05, 0.05, '#FFFFFF', 0, -0.025, 0), box(0.05, 0.36, 0.05, '#FFFFFF', 0, -0.18, 0));
  crest.position.set(0.36, 2.6, 0.04);
  flag.add(crest);
  flag.position.set(-1.6, 1.4, -0.6);
  scene.add(flag);
  // Imperial troops far below in ranks, in dark blue with kepis and rifles, standing.
  const troops = new Group();
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 30; c++) {
      const f = person(troops, '#6074A1', null, '#3a3530', (c - 15) * 1.1 + (r % 2) * 0.5, 0, -r * 1.3, 0);
      headwear(f, 'cap', '#6074A1');
      f.right.add(round(0.03, 1.4, JP.wood, 0.07, -0.4, 0.06, 6));
      f.right.rotation.x = -0.1;
    }
  }
  troops.position.set(10, -0.4, -30);
  troops.rotation.y = Math.PI;
  scene.add(troops);
  // The rising sun: a disc climbing out of the bay behind the volcano's shoulder.
  const sunDisc = mesh(new SphereGeometry(6, 24, 16), new MeshBasicMaterial({ color: '#ffcf7a', fog: false }), 30, -10, -200);
  scene.add(sunDisc);
  const halo = mesh(new SphereGeometry(11, 24, 16), new MeshBasicMaterial({ color: '#ff9a5a', transparent: true, opacity: 0.25, fog: false, depthWrite: false }), 30, -10, -201);
  scene.add(halo);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [2.5, 2.9, -8.5], [0, 2.4, -1]],
    [5, [9.5, 4.5, 3], [0, 2.4, -2]],
    [12, [3, 6.5, 12], [6, 3, -60]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      bay.update(t);
      const rise = smooth(0, 12, t);
      sunDisc.position.y = -10 + 26 * rise;
      halo.position.y = sunDisc.position.y;
      sun.position.set(-10 + 30 * rise, 4 + 30 * rise, -60);
      sun.intensity = 0.6 + 1.6 * rise;
      group.forEach((f, k) => {
        // Stillness: a breath, a hand coming to rest on the sword.
        f.left.rotation.x = -0.35 - 0.05 * Math.sin(t * 0.8 + k);
        f.right.rotation.x = -0.1 * smooth(3 + k * 0.3, 5 + k * 0.3, t);
      });
      // At the end, they bow their heads to the rising sun.
      const bow = smooth(8, 10, t);
      for (const f of group) f.group.rotation.x = -0.12 * bow;
      if (Math.random() < 0.5) ash.emit(new Vector3(-30, 16, -170), 1, new Vector3(2.4, 3.5, 0), 2);
      ash.update(dt, 10);
      cam(camera, t);
    },
  };
}

export const SCENES: SceneDef[] = [
  { test: /^dan-no-ura$/i, build: danNoUra, caption: 'The Shimonoseki Strait · 25 April 1185' },
  { test: /^yabusame$/i, build: yabusame, caption: 'Tsurugaoka Hachimangū, Kamakura · 1187' },
  { test: /^masamune, swordsmith$/i, build: forge, caption: 'A forge in Sagami · c. 1300' },
  { test: /^nagashino$/i, build: nagashino, caption: 'Shitarabara, Nagashino · 28 June 1575' },
  { test: /^the siege of osaka$/i, build: osaka, caption: 'Osaka Castle · 1615' },
  { test: /^the forty-seven rōnin$/i, build: ronin, caption: 'Edo · the night of 30 January 1703' },
  { test: /^shiroyama$/i, build: shiroyama, caption: 'Shiroyama, Kagoshima · dawn, 24 September 1877' },
];
