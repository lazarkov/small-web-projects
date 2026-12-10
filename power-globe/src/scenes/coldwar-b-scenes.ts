import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  SphereGeometry,
  SpotLight,
  TorusGeometry,
  Vector3,
} from 'three';

import { bands, box, camPath, flagPole, glow, headwear, hips, light, Panes, palm, person, round, slab, solid, tree, turn, walk, type Fig, type Mat } from './asia-kit';
import { LEGO, baseplate, mesh, plastic, ridge, sky, smooth, softDot, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The later Cold War in toy bricks: Nixon landing in Beijing, the last
 * helicopters off a Saigon rooftop, the Lenin Shipyard gate in Gdańsk,
 * Reagan and Gorbachev at Höfði House, and the red flag coming down over the
 * Kremlin on Christmas night 1991.
 */

// ------------------------------------------------------------------ helpers

const INK = '#3a3530';

/** A timed path: [t, x, y, z] keys, straight lines between them, held at the ends. */
type Key = [number, number, number, number];
function at(keys: Key[], t: number): [number, number, number] {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2], keys[0][3]];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b[0]) {
      const u = (t - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u];
    }
  }
  const l = keys[keys.length - 1];
  return [l[1], l[2], l[3]];
}

/** Walk a minifig along timed keys: legs keyed to the distance, turning smoothly to face the way it goes, `rest` when it stands. */
function go(f: Fig, keys: Key[], t: number, dt: number, rest: number, k = 0, arms = true): boolean {
  const [x, y, z] = at(keys, t);
  const [px, , pz] = at(keys, t - 0.05);
  const v = Math.hypot(x - px, z - pz) / 0.05;
  const ud = f.group.userData;
  const target = v > 0.05 ? Math.atan2(x - px, z - pz) : rest;
  ud.ry = ud.ry === undefined ? target : turn(ud.ry, target, dt > 0 ? 1 - Math.exp(-12 * dt) : 1);
  f.group.rotation.y = ud.ry;
  if (ud.gx !== undefined) ud.dist = (ud.dist ?? 0) + Math.hypot(x - ud.gx, z - ud.gz, (y - ud.gy) * 1.4);
  ud.gx = x;
  ud.gy = y;
  ud.gz = z;
  const pace = Math.min(1, Math.max(v, Math.abs(y - (at(keys, t - 0.05)[1])) / 0.05) / 0.6);
  f.group.position.set(x, y + walk(f, ud.dist ?? 0, k, 0.42 * pace, arms), z);
  return v > 0.05;
}

/**
 * Where two minifigs stand to shake hands at (mx, mz), the first facing
 * (dx, dz) toward the second: right hands meet at the point.
 */
function meet(mx: number, mz: number, dx: number, dz: number) {
  const n = Math.hypot(dx, dz);
  dx /= n;
  dz /= n;
  const [lx, lz] = [dz, -dx]; // the first figure's local +x
  const F = 0.35;
  const L = 0.095;
  return {
    a: [mx - dx * F - lx * L, mz - dz * F - lz * L] as [number, number],
    b: [mx + dx * F + lx * L, mz + dz * F + lz * L] as [number, number],
    ra: Math.atan2(dx, dz),
    rb: Math.atan2(-dx, -dz),
  };
}

/** The right arm out for a handshake (`w` 0..1), pumping. */
function shake(f: Fig, w: number, t: number): void {
  f.right.rotation.order = 'YXZ';
  f.right.rotation.x = (-1.25 + 0.12 * Math.sin(t * 10) * Math.min(1, w * 2 - 1)) * w;
  f.right.rotation.y = -0.5 * w;
}

/** A wave with the right arm (`w` 0..1). */
function wave(f: Fig, w: number, t: number, k = 0): void {
  f.right.rotation.order = 'XYZ';
  f.right.rotation.x = -2.7 * w;
  f.right.rotation.z = 0.35 * Math.sin(t * 8 + k) * w;
}

/** A short dark moustache on a minifig's face. */
function moustache(f: Fig, color = '#5c3a21'): void {
  f.group.add(box(0.17, 0.045, 0.03, color, 0, 1.27, 0.15));
}

/** A fur or a peaked hat on a bare head. */
function hat(f: Fig, kind: 'fur' | 'peak' | 'fedora', color: string): void {
  const g = f.group;
  if (kind === 'fur') g.add(box(0.36, 0.2, 0.34, color, 0, 1.45, 0), box(0.06, 0.2, 0.3, color, -0.18, 1.3, 0), box(0.06, 0.2, 0.3, color, 0.18, 1.3, 0));
  if (kind === 'peak') g.add(round(0.2, 0.08, color, 0, 1.5, 0), round(0.16, 0.1, color, 0, 1.45, 0), box(0.24, 0.03, 0.12, INK, 0, 1.46, 0.17));
  if (kind === 'fedora') g.add(round(0.24, 0.03, color, 0, 1.47, 0), round(0.15, 0.16, color, 0, 1.48, 0));
}

/** A rifle carried upright at the shoulder. */
function rifle(f: Fig): void {
  f.group.add(box(0.06, 0.95, 0.06, '#5c3a21', 0.3, 0.75, 0.12), box(0.03, 0.2, 0.03, '#A0A5A9', 0.3, 1.7, 0.12));
  f.right.rotation.x = -0.25;
}

/** A press photographer: camera at the eye, a flash that fires. */
const flashMat = () => new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false, fog: false });
function pressman(parent: Group | Scene, x: number, y: number, z: number, ry: number, coat: string, hatC: string | null = null) {
  const f = person(parent, coat, null, INK, x, y, z, ry);
  if (hatC) hat(f, 'fedora', hatC);
  else headwear(f, 'hair', '#5c3a21');
  f.group.add(box(0.3, 0.2, 0.16, INK, 0, 1.17, 0.3), round(0.06, 0.12, INK, 0, 0, 0).rotateX(Math.PI / 2).translateY(1.27).translateZ(-0.42));
  f.group.add(box(0.12, 0.12, 0.1, '#A0A5A9', 0.08, 1.37, 0.3));
  const flash = mesh(new SphereGeometry(0.16, 8, 6), flashMat(), 0.08, 1.44, 0.38);
  flash.castShadow = false;
  flash.visible = false;
  f.group.add(flash);
  f.left.rotation.x = f.right.rotation.x = -1.75;
  return { f, flash, k: Math.random() };
}
/** Fire the flashes now and then while `on`. */
function flashes(list: { flash: Mesh; k: number }[], t: number, on: number, rate = 0.9): void {
  for (const p of list) {
    const ph = (t * rate + p.k * 7.3) % 1;
    p.flash.visible = on > 0.5 && ph < 0.06;
    p.flash.scale.setScalar(1 + ph * 12);
  }
}

/** Falling snow or rain in a box round `c`. */
function precip(scene: Scene, n: number, w: number, h: number, d: number, c: Vector3, color: string, size: number, speed: number) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([c.x + (Math.random() - 0.5) * w, c.y + Math.random() * h, c.z + (Math.random() - 0.5) * d], i * 3);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const pts = new Points(geo, new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return (t: number, dt: number) => {
    for (let i = 0; i < n; i++) {
      let y = pos[i * 3 + 1] - dt * speed * (0.8 + (i % 5) * 0.1);
      if (y < c.y) y += h;
      pos[i * 3 + 1] = y;
      pos[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.3;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

/** A five-pointed star in the x-y plane, radius `r`, `depth` thick. */
function star(r: number, m: Mat, depth = 0.1): Mesh {
  const s = new Shape();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.42 : r;
    if (k === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return mesh(geo, typeof m === 'string' ? plastic(m) : m);
}

/** A flag of the United States, simplified: stripes and a blue canton with a few white studs. Hoist at x = 0, top at y = 0. */
function usFlag(w = 1.8, h = 1.2): Group {
  const g = bands(['#c8102e', '#FFFFFF', '#c8102e', '#FFFFFF', '#c8102e', '#FFFFFF', '#c8102e'], w, h);
  g.add(box(w * 0.42, h * 0.54, 0.08, LEGO.sandBlue, w * 0.21, -h * 0.54, 0));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.add(box(0.05, 0.05, 0.1, '#FFFFFF', w * (0.05 + i * 0.1), -h * (0.1 + j * 0.16), 0));
  return g;
}

/** The red flag: a hammer and sickle and a star in the corner, on both faces. Hoist at x = 0, top at y = 0. */
function sovietFlag(w = 3, h = 2): Group {
  const g = bands(['#c8102e'], w, h);
  const gold = plastic('#F2CD37');
  for (const s of [-1, 1]) {
    const zz = s * 0.045;
    g.add(star(h * 0.07, gold, 0.02).translateX(w * 0.17).translateY(-h * 0.12).translateZ(zz));
    const sickle = mesh(new TorusGeometry(h * 0.1, h * 0.022, 6, 16, Math.PI * 1.3), gold, w * 0.15, -h * 0.3, zz);
    sickle.rotation.z = -0.9;
    g.add(sickle);
    const hammer = box(h * 0.035, h * 0.24, 0.02, gold, 0, 0, 0);
    const hp = new Group();
    hp.add(hammer, box(h * 0.11, h * 0.05, 0.02, gold, 0, h * 0.22, 0));
    hp.position.set(w * 0.17, -h * 0.42, zz);
    hp.rotation.z = 0.75;
    g.add(hp);
  }
  return g;
}

/** A brass band player: an instrument at the lips (or a drum), arms up to it. */
function bandsman(parent: Scene | Group, x: number, z: number, ry: number, kind: number): Fig {
  const f = person(parent, '#FFFFFF', null, LEGO.sandGreen, x, 0, z, ry);
  hat(f, 'peak', LEGO.sandGreen);
  const brass = new MeshStandardMaterial({ color: '#f5c542', metalness: 0.5, roughness: 0.3 });
  if (kind === 0) {
    f.group.add(round(0.26, 0.3, '#FFFFFF', 0, 0.65, 0.3), round(0.27, 0.04, '#c8102e', 0, 0.65, 0.3), round(0.27, 0.04, '#c8102e', 0, 0.91, 0.3));
    f.left.rotation.x = f.right.rotation.x = -0.9;
  } else {
    f.group.add(mesh(new CylinderGeometry(0.05, 0.05, 0.5, 8), brass, 0.1, 1.27, 0.4).rotateX(Math.PI / 2));
    f.group.add(mesh(new ConeGeometry(0.14, 0.22, 12, 1, true), brass, 0.1, 1.27, 0.7).rotateX(-Math.PI / 2));
    f.left.rotation.x = f.right.rotation.x = -1.65;
  }
  return f;
}

// ----------------------------------------------------------------- Beijing 1972

/** A four-engined jet airliner, nose toward -x, wheels on the ground at y = 0. */
function jet() {
  const g = new Group();
  const white = plastic('#FFFFFF');
  const blue = plastic(LEGO.brightLightBlue);
  const deep = plastic(LEGO.sandBlue);
  const grey = plastic(LEGO.lightBluishGray);
  const R = 1.6;
  const CY = 3.0;
  g.add(mesh(new CylinderGeometry(R, R, 26, 24), white, 0, CY).rotateZ(Math.PI / 2));
  // Belly in grey, cheatlines in two blues along the windows.
  g.add(mesh(new CylinderGeometry(R * 1.005, R * 1.005, 26, 24, 1, true, Math.PI * 0.75, Math.PI * 0.5), grey, 0, CY).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) {
    g.add(box(25.6, 0.38, 0.1, blue, 0, CY - 0.1, s * (R - 0.02)));
    g.add(box(25.6, 0.14, 0.1, deep, 0, CY - 0.28, s * (R - 0.01)));
  }
  const win = new Panes();
  for (let k = 0; k < 30; k++) for (const s of [-1, 1]) if (Math.abs(-11 + k * 0.78 + 9) > 0.8) win.add(-11 + k * 0.78, CY + 0.42, s * R * 0.96, 0.22, 0.28, 0, 0.12);
  g.add(win.build(plastic(INK)));
  // Nose with the cockpit glazing, tail cone.
  const nose = mesh(new SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), white, -13, CY);
  nose.rotation.z = Math.PI / 2;
  nose.scale.set(1, 1.5, 1);
  g.add(nose);
  for (const s of [-1, 1]) g.add(box(0.9, 0.3, 0.1, plastic(INK), -13.9, CY + 0.7, s * 1.22).rotateY(s * 0.5));
  const tail = mesh(new ConeGeometry(R, 4, 24), white, 15, CY + 0.25);
  tail.rotation.z = -Math.PI / 2;
  g.add(tail);
  // Swept wings, low on the fuselage, with four podded engines.
  const sweep = 0.5;
  for (const s of [-1, 1]) {
    const w = box(2.8, 0.22, 8.8, white, 0, -0.11, 0);
    const wg = new Group();
    wg.add(w);
    wg.position.set(1.5, CY - 1.0, s * 5.9);
    wg.rotation.y = s * sweep;
    g.add(wg);
    for (const z of [4.1, 7.4]) {
      const x = 1.5 + (z - 5.9) * Math.tan(sweep) - 0.9;
      g.add(box(0.2, 0.5, 0.2, grey, x + 0.6, CY - 1.55, s * z));
      g.add(mesh(new CylinderGeometry(0.42, 0.36, 2.4, 14), grey, x, CY - 1.85, s * z).rotateZ(Math.PI / 2));
      g.add(mesh(new CylinderGeometry(0.3, 0.3, 0.05, 14), plastic(INK), x - 1.22, CY - 1.85, s * z).rotateZ(Math.PI / 2));
    }
  }
  // Tail fin and tailplanes, a blue fin flash.
  const fin = new Group();
  fin.add(box(3.0, 4.2, 0.22, white, 0, 0, 0), box(3.0, 0.5, 0.24, blue, 0, 2.8, 0));
  fin.position.set(12.8, CY + 1.2, 0);
  fin.rotation.z = -0.45;
  g.add(fin);
  for (const s of [-1, 1]) {
    const tp = new Group();
    tp.add(box(2.0, 0.16, 4.4, white, 0, 0, 0));
    tp.position.set(13.8, CY + 0.4, s * 2.6);
    tp.rotation.y = s * 0.5;
    g.add(tp);
  }
  // Landing gear.
  const wheels: Mesh[] = [];
  const wheel = (x: number, z: number) => {
    const m = mesh(new CylinderGeometry(0.42, 0.42, 0.32, 16), plastic(INK), x, 0.42, z);
    m.rotation.x = Math.PI / 2;
    g.add(m);
    wheels.push(m);
  };
  g.add(box(0.16, 1.2, 0.16, grey, -10.5, 0.4, 0));
  wheel(-10.5, 0.2);
  wheel(-10.5, -0.2);
  for (const s of [-1, 1]) {
    g.add(box(0.2, 1.4, 0.2, grey, 2.4, 0.4, s * 2.6));
    wheel(2.0, s * 2.6);
    wheel(2.8, s * 2.6);
  }
  // The forward door on the left side (+z), its recess and a panel that swings forward.
  g.add(box(1.0, 1.85, 0.06, plastic(INK), -9, 2.1, R - 0.24));
  const door = new Group();
  door.position.set(-9.5, 0, R - 0.18);
  door.add(box(1.0, 1.85, 0.08, white, 0.5, 2.1, 0));
  g.add(door);
  return { group: solid(g, 'jet', -14.6, 15, -10, 10, 0, 7.5), wheels, door };
}

/** A mobile stair on a little truck: top platform at `top`, stairs running down toward +z. */
function stairTruck(top: number, run: number) {
  const g = new Group();
  const steps = 9;
  const rise = top / steps;
  const tread = run / steps;
  const tan = plastic('#FFFFFF');
  g.add(box(1.6, 0.14, 0.9, LEGO.lightBluishGray, 0, top - 0.14, 0.45));
  for (let k = 1; k < steps; k++) g.add(box(1.4, 0.1, tread + 0.02, LEGO.lightBluishGray, 0, top - k * rise - 0.1, 0.9 + (k - 0.5) * tread));
  for (const s of [-1, 1]) {
    const side = box(0.1, 0.5, Math.hypot(run, top) + 0.2, tan, s * 0.75, 0, 0);
    const sg = new Group();
    sg.add(side);
    sg.position.set(0, top / 2 - 0.4, 0.9 + run / 2);
    sg.rotation.x = Math.atan2(top, run);
    g.add(sg);
    const rail = box(0.06, 0.06, Math.hypot(run, top), tan, s * 0.75, 0, 0);
    const rg = new Group();
    rg.add(rail);
    rg.position.set(0, top / 2 + 0.85, 0.9 + run / 2);
    rg.rotation.x = Math.atan2(top, run);
    g.add(rg);
    g.add(box(0.06, 1.0, 0.06, tan, s * 0.75, top, 0.1), box(0.06, 0.06, 0.9, tan, s * 0.75, top + 0.95, 0.45));
  }
  // The chassis and cab under the high end.
  g.add(box(1.8, 0.4, 2.6, LEGO.brightLightOrange, 0, 0.35, 1.1), box(1.6, 0.8, 1.0, LEGO.brightLightOrange, 0, 0.75, 0.2), box(1.5, 0.4, 0.1, LEGO.brightLightBlue, 0, 1.05, -0.3));
  for (const s of [-1, 1]) for (const z of [0.2, 2.0]) g.add(round(0.28, 0.18, INK, 0, 0, 0).rotateZ(Math.PI / 2).translateX(0.28).translateY(-s * 0.95).translateZ(z));
  return solid(g, 'stairs', -0.9, 0.9, -0.3, run + 1, 0, top + 1);
}

function nixonChina(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#A9B6C4', '#E8E6E0', 70, 260);
  light(scene, '#e8ecf2', '#7a7a70', 1.15, 1.6, [-30, 40, 35], '#fff6ea', 45);
  scene.add(baseplate(260, '#A0A5A9'));
  // The apron's painted taxi line and a pale concrete pad.
  scene.add(slab(70, 30, 0.04, '#E4CD9E', 0, 0, 0).translateY(-0.03));
  scene.add(box(60, 0.02, 0.3, '#F2CD37', 8, 0.02, 0));
  // The terminal, with banners on its front and flags on the roof.
  const term = new Group();
  term.add(box(60, 6, 8, '#E4CD9E', 0, 0, 0), box(61, 0.5, 9, '#FFFFFF', 0, 6, 0), box(14, 3, 6, '#E4CD9E', 0, 6.5, 0), box(14.6, 0.4, 6.6, '#FFFFFF', 0, 9.5, 0));
  const tw = new Panes();
  for (let k = 0; k < 28; k++) for (const y of [1.4, 3.8]) tw.add(-27 + k * 2, y, 4.02, 1.3, 1.4);
  term.add(tw.build(plastic(LEGO.sandBlue)));
  for (const x of [-18, 18]) term.add(box(12, 1.2, 0.1, '#c8102e', x, 4.9, 4.08));
  for (const x of [-4, -1.5, 1.5, 4]) term.add(flagPole(x < 0 ? usFlag(1.5, 1.0) : bands(['#c8102e'], 1.5, 1.0), 3, '#d6d6d6').translateX(x).translateY(9.9));
  term.position.set(-6, 0, -26);
  scene.add(solid(term, 'terminal', -30, 30, -4, 4, 0, 12));
  // Trees in winter along the far side.
  for (let k = 0; k < 10; k++) scene.add(tree(0.9, ['#8a7a5a', '#A0BCAC', '#A0A5A9']).translateX(-40 + k * 8.5).translateZ(-36));

  const J = jet();
  scene.add(J.group);
  const DOOR_X = -9;
  const TOP = 2.15;
  const RUN = 3.5;
  const stairs = stairTruck(TOP, RUN);
  scene.add(stairs);
  const STAIR_Z = 1.55;

  // The welcoming party: Zhou Enlai in a grey tunic and three officials.
  const zhou = person(scene, '#6C6E68', null, '#6C6E68', -12.6, 0, 6.6, Math.PI / 2);
  headwear(zhou, 'hair', INK);
  const officials = [0, 1, 2].map((i) => {
    const f = person(scene, i === 1 ? '#6074A1' : '#6C6E68', null, i === 1 ? '#6074A1' : '#6C6E68', -13.4 - i * 0.2, 0, 7.6 + i * 0.8, Math.PI / 2);
    headwear(f, 'hair', INK);
    return f;
  });
  // The honour guard: three ranks facing the aircraft.
  const guard: Fig[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      const f = person(scene, LEGO.sandGreen, null, LEGO.sandGreen, -17 - r * 1.2, 0, 0.6 + c * 1.05, Math.PI / 2);
      hat(f, 'peak', LEGO.sandGreen);
      rifle(f);
      guard.push(f);
    }
  }
  // The band beside them.
  const band: Fig[] = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) band.push(bandsman(scene, -15.5 + c * 1.0, 11 + r * 1.2, Math.PI * 0.85, c === 2 ? 0 : 1));
  // The press, cameras up.
  const press: ReturnType<typeof pressman>[] = [];
  for (let k = 0; k < 7; k++) press.push(pressman(scene, -5.4 + (k % 4) * 1.1, 0, 8.4 + Math.floor(k / 4) * 1.1, -Math.PI * 0.8 + k * 0.03, ['#6C6E68', '#AA7D55', INK, '#A0A5A9'][k % 4], k % 2 ? '#6C6E68' : null));

  // Nixon in a dark suit, Pat Nixon in her red coat.
  const nixon = person(scene, INK, null, INK, DOOR_X, TOP, 0.9, 0);
  headwear(nixon, 'hair', '#5c3a21');
  const pat = person(scene, '#c8102e', null, '#c8102e', DOOR_X, TOP, 0.9, 0);
  headwear(pat, 'bun', '#AA7D55');
  nixon.group.visible = pat.group.visible = false;

  const m = meet(-9.55, 6.75, -1, 0); // Nixon (a) facing -x, Zhou (b) facing +x
  const stairY = (z: number) => TOP * (1 - Math.min(1, Math.max(0, (z - 2.45) / RUN)));
  const nixonKeys: Key[] = [
    [6.0, DOOR_X, TOP, 0.9], [6.5, DOOR_X, TOP, 1.9], [7.3, DOOR_X, TOP, 1.9], [7.35, DOOR_X, TOP, 2.2],
    [9.3, DOOR_X, 0, 6.05], [9.9, m.a[0], 0, m.a[1]],
  ];
  const patKeys: Key[] = [
    [6.7, DOOR_X, TOP, 0.9], [7.2, DOOR_X, TOP, 1.9], [7.9, DOOR_X, TOP, 1.9], [7.95, DOOR_X, TOP, 2.2], [9.9, DOOR_X, 0, 6.05], [10.6, DOOR_X + 0.6, 0, 6.35],
  ];
  // Nixon's descent follows the steps: y from his z.
  const onStairs = (keys: Key[]) => keys.map(([tt, x, y, z]) => [tt, x, y === TOP && z > 2.2 ? stairY(z) : y, z] as Key);
  const NK = onStairs(nixonKeys);
  const PK = onStairs(patKeys);
  const zhouKeys: Key[] = [[8.4, -12.6, 0, 6.6], [9.8, m.b[0], 0, m.b[1]]];

  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  const cam = camPath([
    [0, [16, 6.5, 26], [2, 3, 0]],
    [4.2, [6, 5, 19], [-6, 2.8, 2]],
    [8, [-4, 4.0, 15], [-8.8, 1.9, 4]],
    [12.5, [-7.2, 2.6, 11.6], [-9.4, 1.25, 6.6]],
  ]);
  return {
    scene,
    camera,
    duration: 12.5,
    update(t, dt) {
      // The jet taxis in and stops, nose dipping on the brakes.
      const u = Math.min(1, t / 3.8);
      const X = 36 * (1 - u) * (1 - u);
      J.group.position.x = X;
      J.group.rotation.z = -0.012 * Math.sin(Math.PI * smooth(3.2, 4.4, t));
      for (const w of J.wheels) w.rotation.y = (36 - X) / 0.42;
      // The stair truck rolls up to the door; the door swings open forward.
      const s = 1 - (1 - smooth(3.6, 5.6, t)) ** 2;
      stairs.position.set(DOOR_X, 0, STAIR_Z + 16 * (1 - Math.min(1, (t - 3.6) / 2)) ** 2 * (t < 3.6 ? 1 : 1));
      void s;
      J.door.rotation.y = -1.9 * smooth(5.4, 6.1, t);
      // Nixon appears, waves from the top, and comes down; Pat behind him.
      nixon.group.visible = t > 5.9;
      pat.group.visible = t > 6.6;
      go(nixon, NK, t, dt, -Math.PI / 2, 0);
      go(pat, PK, t, dt, -Math.PI / 2 + 0.3, 1);
      if (t > 6.5 && t < 7.4) wave(nixon, smooth(6.5, 6.7, t) * (1 - smooth(7.2, 7.4, t)), t);
      if (t > 7.2 && t < 7.95) wave(pat, smooth(7.2, 7.4, t) * (1 - smooth(7.8, 7.95, t)), t, 2);
      go(zhou, zhouKeys, t, dt, m.rb, 2);
      const hs = smooth(9.9, 10.3, t);
      if (t > 9.8) {
        shake(nixon, hs, t);
        shake(zhou, hs, t);
      }
      officials.forEach((f, i) => (f.left.rotation.x = -0.2 * Math.sin(t + i)));
      // The band plays, the guard stands still; cameras flash.
      band.forEach((f, i) => {
        f.group.position.y = Math.abs(Math.sin(t * 4 + i)) * 0.04 * smooth(6, 6.5, t);
        if (i === 2) {
          f.right.rotation.x = -0.9 - 0.5 * Math.abs(Math.sin(t * 6)) * smooth(6, 6.5, t);
          f.left.rotation.x = -0.9 - 0.5 * Math.abs(Math.cos(t * 6)) * smooth(6, 6.5, t);
        }
      });
      flashes(press, t, t > 6 ? 1 : 0, 1.1);
      press.forEach((p, i) => (p.f.group.rotation.y = Math.atan2(DOOR_X - p.f.group.position.x, (t < 9.3 ? 2.5 : 6.5) - p.f.group.position.z) + Math.sin(i) * 0.05));
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- Saigon 1975

/** A Huey helicopter, nose toward +x, skids at y = 0. The main rotor spins about y, the tail rotor about z. */
function huey(body: string, stripe: string) {
  const g = new Group();
  const b = plastic(body);
  const dark = plastic(INK);
  for (const s of [-1, 1]) {
    g.add(round(0.06, 4.4, '#6C6E68', 0, 0, 0).rotateZ(Math.PI / 2).translateX(0.06).translateY(-0.5).translateZ(s * 0.85));
    for (const x of [-0.6, 1.4]) g.add(box(0.1, 0.55, 0.1, '#6C6E68', x, 0.06, s * 0.82));
  }
  g.add(box(2.9, 0.15, 2.1, b, 0.15, 0.55, 0)); // cabin floor
  g.add(box(3.4, 0.2, 2.1, b, 0.35, 2.1, 0)); // roof
  g.add(box(2.1, 0.45, 1.2, b, -0.45, 2.3, 0), box(0.9, 0.3, 0.8, dark, -1.1, 2.75, 0)); // engine and exhaust
  g.add(box(0.4, 1.4, 2.1, b, -1.1, 0.7, 0)); // rear wall
  g.add(box(0.14, 1.4, 2.1, b, 1.55, 0.7, 0)); // door pillar
  g.add(box(1.0, 0.55, 2.0, b, 2.1, 0.7, 0)); // cockpit lower
  const glass = new MeshStandardMaterial({ color: '#9FC3E9', roughness: 0.15, transparent: true, opacity: 0.7 });
  const ws = box(0.12, 1.2, 1.9, glass, 0, 0, 0);
  const wg = new Group();
  wg.add(ws);
  wg.position.set(2.55, 1.15, 0);
  wg.rotation.z = 0.45;
  g.add(wg);
  g.add(box(0.3, 0.3, 2.0, b, 2.75, 0.7, 0));
  for (const s of [-1, 1]) g.add(box(1.0, 0.2, 0.06, plastic(stripe), 2.1, 1.0, s * 1.02), box(2.9, 0.12, 0.06, plastic(stripe), 0.35, 2.12, s * 1.06));
  // Pilots in the cockpit.
  for (const s of [-1, 1]) {
    const p = person(g, '#6C6E68', null, '#6C6E68', 1.95, 0.35, s * 0.45, Math.PI / 2);
    headwear(p, 'helmet', '#FFFFFF');
    delete p.group.userData.solid;
  }
  // A bench for the passengers, back to back down the middle.
  g.add(box(2.2, 0.08, 0.3, '#6C6E68', 0.1, 0.7, 0));
  const boom = mesh(new CylinderGeometry(0.17, 0.4, 6.2, 12), b, -4.2, 1.9);
  boom.rotation.z = Math.PI / 2;
  g.add(boom);
  const fin = box(1.0, 1.6, 0.1, b, 0, 0, 0);
  const fg = new Group();
  fg.add(fin);
  fg.position.set(-7.2, 1.85, 0);
  fg.rotation.z = -0.35;
  g.add(fg, box(0.7, 0.08, 1.8, b, -5.6, 1.9, 0));
  const tail = new Group();
  tail.position.set(-7.4, 2.7, 0.2);
  tail.add(box(0.12, 1.5, 0.04, dark, 0, -0.75, 0), round(0.08, 0.1, dark, 0, -0.05, 0).rotateX(Math.PI / 2));
  g.add(tail);
  g.add(round(0.08, 0.45, dark, 0.2, 2.7, 0, 8));
  const rotor = new Group();
  rotor.position.set(0.2, 3.15, 0);
  rotor.add(box(9.2, 0.05, 0.32, dark, 0, 0, 0), round(0.18, 0.12, dark, 0, -0.04, 0));
  g.add(rotor);
  // Seats: on the floor facing out of the side doors.
  const seats: [number, number, number][] = [];
  for (const x of [-0.6, 0.05, 0.7]) for (const s of [1, -1]) seats.push([x, s * 0.36, s > 0 ? 0 : Math.PI]);
  return { group: g, rotor, tail, seats };
}

/** Sit a minifig on the floor, legs straight out. */
function sitDown(f: Fig): void {
  const [l, r] = hips(f);
  l.rotation.x = r.rotation.x = -1.5;
  f.left.rotation.x = f.right.rotation.x = -0.6;
}

/** A grey warship far out, bow toward +x. */
function warship(len: number): Group {
  const g = new Group();
  const grey = plastic('#8a9098');
  g.add(box(len, len * 0.1, len * 0.12, grey, 0, 0, 0), box(len * 0.12, len * 0.06, len * 0.08, grey, len * 0.48, len * 0.02, 0));
  g.add(box(len * 0.3, len * 0.12, len * 0.08, grey, -len * 0.05, len * 0.1, 0), box(len * 0.12, len * 0.1, len * 0.06, grey, -len * 0.02, len * 0.22, 0));
  g.add(round(len * 0.01, len * 0.18, grey, 0, len * 0.3, 0, 6));
  return g;
}

function saigon(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F4E8D6', 90, 470);
  light(scene, '#fff2dc', '#8a7a60', 1.1, 2.0, [30, 45, 30], '#ffeccc', 40);
  scene.add(baseplate(400, '#A0BCAC'));
  const R = 10;
  // The building: pale stucco, a window grid, a parapet; the lift housing with the pad on top.
  const bld = new Group();
  bld.add(box(16, R, 14, '#E4CD9E', 0, 0, 1));
  const bw = new Panes();
  for (let fl = 0; fl < 4; fl++) for (let k = 0; k < 8; k++) bw.add(-7 + k * 2, 1.4 + fl * 2.3, 8.02, 1.1, 1.3).add(8.02, 1.4 + fl * 2.3, -5 + k * 1.6, 1.0, 1.3, Math.PI / 2);
  bld.add(bw.build(plastic(LEGO.sandBlue)));
  for (let fl = 1; fl < 5; fl++) bld.add(box(16.4, 0.18, 0.4, '#FFFFFF', 0, fl * 2.3 - 0.6, 8.1));
  bld.add(slab(16, 14, 0.12, '#A0A5A9', 0, R, 1));
  for (const [x, z, w, d] of [[0, 7.9, 16, 0.2], [0, -5.9, 16, 0.2], [7.9, 1, 0.2, 14], [-7.9, 1, 0.2, 14]] as number[][]) bld.add(box(w, 0.7, d, '#FFFFFF', x, R, z));
  bld.add(box(6, 2.4, 6, '#A0A5A9', 0, R, 0), slab(6.4, 6.4, 0.16, '#6C6E68', 0, R + 2.4, 0), box(1.0, 1.8, 0.06, INK, -1.5, R, 3.02));
  bld.add(box(3.2, 0.06, 0.4, '#FFFFFF', 0.5, R + 2.58, 0), box(0.4, 0.06, 3.2, '#FFFFFF', 0.5, R + 2.58, 0)); // the pad's cross
  // The ladder up the housing's front.
  for (const s of [-1, 1]) bld.add(box(0.08, 3.4, 0.08, '#6C6E68', 2.2 + s * 0.32, R, 3.1));
  for (let k = 0; k < 9; k++) bld.add(box(0.64, 0.06, 0.06, '#6C6E68', 2.2, R + 0.3 + k * 0.32, 3.1));
  bld.add(box(0.06, 0.8, 0.06, '#d6d6d6', 3.1, R + 2.56, 3.05), box(0.06, 0.8, 0.06, '#d6d6d6', 3.1, R + 2.56, -3.05), box(0.06, 0.06, 6.1, '#d6d6d6', 3.1, R + 3.3, 0));
  scene.add(solid(bld, 'building', -8, 8, -6, 8, 0, R + 2.6));
  // The city round about: low blocks with roofs and water tanks, trees and palms in the streets.
  const coloursB = ['#E4CD9E', '#FFFFFF', '#F6D7B3', '#A0BCAC', '#E1D5ED'];
  let seed = 3;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = -6; i <= 6; i++) {
    for (let j = -8; j <= 2; j++) {
      const x = i * 12 + (rnd() - 0.5) * 3;
      const z = j * 12 + (rnd() - 0.5) * 3;
      if (Math.abs(x) < 14 && Math.abs(z) < 14) continue;
      if (z > 10 && x > -30 && x < 10) continue; // keep the camera's side open
      const h = 3 + rnd() * (z < -30 ? 10 : 6);
      const w = 6 + rnd() * 3;
      const d = 6 + rnd() * 3;
      const b = new Group();
      b.add(box(w, h, d, coloursB[(i + j + 20) % 5], 0, 0, 0), box(w + 0.3, 0.3, d + 0.3, '#FFFFFF', 0, h, 0));
      const p = new Panes();
      for (let y = 1; y < h - 1; y += 2) for (let k = 0; k < Math.floor(w / 1.6); k++) p.add(-w / 2 + 0.9 + k * 1.6, y + 0.3, d / 2 + 0.02, 0.7, 0.9);
      if (p.count) b.add(p.build(plastic(LEGO.sandBlue)));
      if (rnd() < 0.4) b.add(round(0.6, 1.2, '#A0A5A9', w * 0.2, h + 0.3, 0, 10));
      b.position.set(x, 0, z);
      scene.add(b);
      if (rnd() < 0.5) scene.add((rnd() < 0.5 ? palm(4 + rnd() * 2, i + j) : tree(1.1)).translateX(x + w / 2 + 1.5).translateZ(z + d / 2 + 1.5));
    }
  }
  // The river to the north, and far out the fleet waiting offshore.
  scene.add(slab(400, 18, 0.1, '#36AEBF', 0, 0.01, -118));
  const sea = water(500, '#6074A1', 0.2, 30, true);
  sea.mesh.position.set(0, 0.05, -400);
  scene.add(slab(500, 40, 0.1, '#A0BCAC', 0, 0, -140)); // the delta's flats before the sea
  scene.add(sea.mesh);
  for (const [x, z, l] of [[-50, -175, 44], [30, -195, 52], [100, -180, 38], [-120, -200, 46]]) scene.add(warship(l).translateX(x).translateZ(z));

  // The helicopter on the pad.
  const H = huey('#A0A5A9', '#6074A1');
  H.group.position.set(0.5, R + 2.56, 0);
  scene.add(H.group);
  // A second helicopter circling, in olive.
  const H2 = huey(LEGO.sandGreen, '#FFFFFF');
  H2.group.rotation.order = 'YZX';
  scene.add(H2.group);

  // The queue on the roof: six to board, more waiting; a crewman at the top of the ladder.
  const coats = ['#FFFFFF', '#9FC3E9', '#F6D7B3', '#AA7D55', '#E1D5ED', '#A0BCAC', '#FFFFFF', '#6074A1'];
  const N = 6;
  const slot = (s: number): [number, number] => (s <= 0 ? [2.2, 3.4] : [2.2 + 0.85 * s, 4.1 + 0.2 * s]);
  const boarders = Array.from({ length: N }, (_, i) => {
    const f = person(scene, coats[i], null, i % 2 ? '#6C6E68' : INK, ...([slot(i)[0], R + 0.12, slot(i)[1]] as [number, number, number]), Math.PI);
    headwear(f, i % 3 === 1 ? 'bun' : 'hair', INK);
    return { f, start: 0.6 + i * 1.3, seated: false };
  });
  const waiting: Fig[] = [];
  for (let k = 0; k < 9; k++) {
    const f = person(scene, coats[(k + 3) % 8], null, k % 2 ? INK : '#6C6E68', -6 + (k % 5) * 1.1, R + 0.12, 4.4 + Math.floor(k / 5) * 1.3 + (k % 2) * 0.3, Math.PI * 0.8);
    headwear(f, k % 3 === 0 ? 'bun' : 'hair', INK);
    waiting.push(f);
  }
  const crew = person(scene, '#6C6E68', null, '#6C6E68', 3.0, R + 2.56, 2.5, -Math.PI * 0.75);
  headwear(crew, 'helmet', '#FFFFFF');

  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const cam = camPath([
    [0, [10, R + 2.2, 13], [1.5, R + 2.4, 1.5]],
    [5, [-4, R + 3.5, 14], [1, R + 2.6, 0]],
    [9, [-10, R + 5, 16], [1, R + 4, -2]],
    [12.5, [-13, R + 6.5, 17], [8, R + 6, -12]],
  ]);
  return {
    scene,
    camera,
    duration: 12.5,
    update(t, dt) {
      // Rotors turning: idling, then full for take-off.
      const lift = smooth(9.6, 10.6, t);
      H.rotor.rotation.y += dt * (14 + 10 * lift);
      H.tail.rotation.z += dt * 40;
      H2.rotor.rotation.y += dt * 24;
      H2.tail.rotation.z += dt * 40;
      // Boarding: queue up, climb, cross the pad, sit inside.
      boarders.forEach((b, i) => {
        const f = b.f;
        if (b.seated) return;
        const s0 = b.start;
        if (t < s0) {
          let s = i;
          for (let j = 0; j < i; j++) s -= smooth(boarders[j].start, boarders[j].start + 0.7, t);
          const [x, z] = slot(s);
          go(f, [[0, x, R + 0.12, z]], t, dt, Math.PI, i);
          if (f.group.userData.gx !== undefined) {
            /* walking from slot to slot is driven by the changing target */
          }
          return;
        }
        if (t < s0 + 1.3) {
          // On the ladder: climbing hand over hand.
          const u = (t - s0) / 1.3;
          f.group.position.set(2.2, R + 0.12 + 2.5 * u, 3.32);
          f.group.rotation.y = Math.PI;
          const ph = Math.sin(u * Math.PI * 6);
          f.left.rotation.x = -2.6 + 0.4 * ph;
          f.right.rotation.x = -2.6 - 0.4 * ph;
          const [l, r] = hips(f);
          l.rotation.x = -0.5 - 0.4 * ph;
          r.rotation.x = -0.5 + 0.4 * ph;
          return;
        }
        if (t < s0 + 2.2) {
          f.left.rotation.x = f.right.rotation.x = 0;
          go(f, [[s0 + 1.3, 2.2, R + 2.62, 2.75], [s0 + 1.7, 2.0, R + 2.62, 2.2], [s0 + 2.2, H.group.position.x + 0.1 + (i % 3) * 0.3, R + 2.62, 1.7]], t, dt, Math.PI, i);
          return;
        }
        // Into the cabin.
        b.seated = true;
        const [sx, sz, sr] = H.seats[i];
        H.group.add(f.group);
        f.group.position.set(sx, 0.7 - 0.42, sz);
        f.group.rotation.y = sr;
        delete f.group.userData.solid;
        sitDown(f);
      });
      // The crewman reaches down to help each one up.
      crew.right.rotation.x = -1.2 - 0.3 * Math.sin(t * 3) * (t < 9 ? 1 : 0);
      crew.left.rotation.x = t > 9.2 ? -2.6 * smooth(9.2, 9.6, t) : -0.4;
      if (t > 9.3) crew.left.rotation.z = 0.3 * Math.sin(t * 7);
      // Those left behind wave as it goes.
      waiting.forEach((f, k) => {
        f.group.rotation.y = Math.PI * 0.8 + Math.sin(t * 0.7 + k) * 0.15;
        if (k % 2 === 0) wave(f, smooth(9.5 + k * 0.1, 10 + k * 0.1, t), t, k);
      });
      // Lift off: rise, nose down, away to the east.
      const up = smooth(9.6, 11, t);
      const away = Math.max(0, t - 10.4);
      H.group.position.set(0.5 + away * away * 2.2, R + 2.56 + up * 3 + away * 1.6, 0);
      H.group.rotation.z = -0.16 * smooth(10.2, 10.9, t);
      // The other helicopter circles over the city, banked into the turn.
      const a = 0.42 * t + 1.6;
      const cx = 4;
      const cz = -28;
      const rad = 8;
      H2.group.position.set(cx + Math.cos(a) * rad, R + 11 + Math.sin(t * 0.8) * 0.4, cz + Math.sin(a) * rad);
      const vx = -Math.sin(a);
      const vz = Math.cos(a);
      const yaw = Math.atan2(-vz, vx);
      H2.group.rotation.y = yaw;
      // Bank toward the centre: the centre lies on the helicopter's local +z or -z side.
      const lzx = Math.sin(yaw);
      const lzz = Math.cos(yaw);
      const side = Math.sign(-Math.cos(a) * lzx - Math.sin(a) * lzz);
      H2.group.rotation.x = side * 0.32;
      H2.group.rotation.z = -0.12;
      sea.update(t);
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------------------- Gdańsk 1980

/** A shipyard crane: a portal on rails, a tower, the cab, and a long jib, facing +x. */
function crane(h: number, jib: number, body: string, cab: string): { group: Group; top: Group } {
  const g = new Group();
  const m = plastic(body);
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) g.add(box(0.5, 6, 0.5, m, x, 0, z));
  g.add(box(6, 0.8, 6, m, 0, 6, 0));
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) g.add(box(0.3, h - 7, 0.3, m, x, 6.8, z));
  for (let y = 8; y < h; y += 2.2) g.add(box(1.9, 0.18, 1.9, m, 0, y, 0));
  const top = new Group();
  top.position.y = h;
  top.add(box(2.4, 1.8, 2.2, cab, 0.8, 0, 0), box(0.1, 0.8, 1.6, plastic(LEGO.brightLightBlue), 2.02, 0.8, 0));
  top.add(box(2.6, 1.6, 2.0, '#6C6E68', -2.6, 0.2, 0));
  const jg = new Group();
  jg.position.set(1.5, 1.4, 0);
  jg.rotation.z = 0.35;
  for (const z of [-0.4, 0.4]) jg.add(box(jib, 0.2, 0.2, m, jib / 2, 0, z));
  jg.add(box(jib, 0.2, 0.2, m, jib / 2, 0.8, 0));
  for (let x = 1; x < jib; x += 1.5) jg.add(box(0.12, 0.9, 0.9, m, x, -0.05, 0));
  top.add(jg);
  // A hook hanging from the jib's end.
  const ex = 1.5 + Math.cos(0.35) * jib;
  const ey = 1.4 + Math.sin(0.35) * jib;
  top.add(box(0.05, ey + 4, 0.05, INK, ex, -4, 0), box(0.4, 0.4, 0.3, cab, ex, -4.3, 0));
  g.add(top);
  return { group: g, top };
}

function gdansk(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#8FB6E0', '#F2EEE6', 70, 280);
  light(scene, '#fff4e2', '#7a7468', 1.1, 2.1, [25, 40, 35], '#fff0d8', 45);
  scene.add(baseplate(300, '#A0A5A9'));
  // The street outside, the cobbled yard inside.
  scene.add(slab(60, 20, 0.06, '#6C6E68', 0, 0, 10));
  // Gate No. 2: brick pillars, steel bars, a walkway along its top, the shipyard's name board above.
  const gate = new Group();
  const brickC = '#AA7D55';
  for (const x of [-5.7, 5.7]) gate.add(box(1.4, 6.4, 1.4, brickC, x, 0, 0), box(1.6, 0.3, 1.6, '#FFFFFF', x, 6.4, 0));
  for (let k = 0; k <= 32; k++) gate.add(round(0.05, 3.0, '#6C6E68', -4.95 + k * 0.31, 0, 0, 6));
  for (const y of [0.25, 1.5]) gate.add(box(10, 0.12, 0.12, '#6C6E68', 0, y, 0));
  gate.add(box(10, 0.14, 0.6, '#6C6E68', 0, 2.95, 0)); // the walkway on top
  gate.add(box(12.8, 0.6, 1.0, '#6C6E68', 0, 6.4, 0), box(9, 1.2, 0.12, '#FFFFFF', 0, 6.95, 0.1), box(8.4, 0.3, 0.14, '#c8102e', 0, 7.4, 0.11));
  // The board's letters, as dark tiles.
  for (let k = 0; k < 18; k++) gate.add(box(0.28, 0.4, 0.04, INK, -3.9 + k * 0.46, 7.0, 0.18));
  // A framed portrait on the bars, and flowers wound all along them.
  gate.add(box(1.4, 1.7, 0.1, '#F2CD37', 0, 0.9, 0.12), box(1.1, 1.4, 0.12, '#FFFFFF', 0, 1.05, 0.13), round(0.28, 0.06, '#F6D7B3', 0, 0, 0).rotateX(Math.PI / 2).translateY(1.85).translateZ(-0.2));
  gate.add(box(0.7, 0.5, 0.06, '#FFFFFF', 0, 1.2, 0.21), round(0.16, 0.05, '#FFFFFF', 0, 0, 0).rotateX(Math.PI / 2).translateY(2.12).translateZ(-0.21));
  const flowerC = ['#c8102e', '#FFFFFF', '#F2CD37', '#FF698F', '#E4ADC8', '#F8BB3D'];
  const fl = new Panes();
  const flG = new Group();
  for (let k = 0; k < 120; k++) {
    const x = -4.9 + Math.random() * 9.8;
    const y = Math.random() < 0.6 ? 0.2 + Math.random() * 0.5 : 1.3 + Math.random() * 0.6;
    if (Math.abs(x) < 0.8 && y > 0.8) continue;
    flG.add(mesh(new SphereGeometry(0.1, 8, 6), plastic(flowerC[k % 6]), x, y, 0.12));
    fl.add(x, y - 0.15, 0.1, 0.03, 0.3);
  }
  flG.add(fl.build(plastic('#4b8a3c')));
  // Bouquets and wreaths at the foot of the gate.
  for (let k = 0; k < 14; k++) flG.add(mesh(new SphereGeometry(0.22, 10, 8), plastic(flowerC[(k * 5) % 6]), -4.6 + k * 0.7, 0.18, 0.45));
  gate.add(flG);
  // Polish flags on the pillars.
  for (const x of [-5.7, 5.7]) {
    const fp = flagPole(bands(['#FFFFFF', '#c8102e'], 1.6, 1.0), 2.2, '#d6d6d6');
    fp.position.set(x, 6.7, 0.5);
    fp.rotation.z = x < 0 ? 0.35 : -0.35;
    fp.rotation.y = x < 0 ? Math.PI : 0;
    gate.add(fp);
  }
  scene.add(solid(gate, 'gate', -6.4, 6.4, -0.7, 0.7, 0, 7.6));
  // The shipyard halls either side, with saw-tooth roofs, and the wall.
  for (const s of [-1, 1]) {
    const hall = new Group();
    hall.add(box(14, 6, 12, brickC, 0, 0, 0));
    for (let k = 0; k < 4; k++) hall.add(box(3.4, 1.4, 12, '#6C6E68', -5.2 + k * 3.5, 6, 0).rotateZ(0.35));
    const hw = new Panes();
    for (let k = 0; k < 6; k++) hw.add(-5.5 + k * 2.2, 2.8, 6.02, 1.2, 2.4);
    hall.add(hw.build(plastic(LEGO.sandBlue)));
    hall.position.set(s * 13.4, 0, -6.1);
    scene.add(solid(hall, 'hall', -7, 7, -6, 6, 0, 8));
    scene.add(box(30, 2.6, 0.4, brickC, s * 36, 0, 0));
  }
  // Cranes and a hull on the slipway behind.
  const cranes = [crane(24, 16, '#A0A5A9', '#F8BB3D'), crane(28, 18, '#F8BB3D', '#FFFFFF'), crane(22, 15, '#A0A5A9', '#c8102e')];
  cranes.forEach((c, k) => {
    c.group.position.set(-26 + k * 22, 0, -36 - (k % 2) * 6);
    c.top.rotation.y = 0.8 + k * 0.9;
    scene.add(solid(c.group, 'crane', -3, 3, -3, 3, 0, 30));
  });
  const hull = new Group();
  hull.add(box(40, 6, 8, '#6C6E68', 0, 2, 0), box(40, 2, 7, '#c8102e', 0, 0, 0), box(8, 5, 6, '#FFFFFF', -14, 8, 0));
  hull.position.set(6, 0, -52);
  scene.add(hull);

  // The crowd outside the gate: families, flowers, waving.
  const coats = ['#6074A1', '#A0A5A9', '#AA7D55', '#FFFFFF', '#E4ADC8', '#A0BCAC', INK, '#F6D7B3'];
  const outside: Fig[] = [];
  let k = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 15; c++, k++) {
      const x = -9 + c * 1.25 + (r % 2) * 0.55 + Math.sin(k * 3.1) * 0.15;
      const z = 2.2 + r * 1.35 + Math.cos(k * 2.3) * 0.15;
      const f = person(scene, coats[k % 8], null, k % 3 ? INK : '#6074A1', x, 0.06, z, Math.PI + Math.sin(k) * 0.25);
      headwear(f, k % 4 === 1 ? 'bun' : k % 4 === 3 ? 'cap' : 'hair', ['#5c3a21', '#AA7D55', INK, '#E4CD9E'][k % 4]);
      outside.push(f);
    }
  }
  // Workers on top of the gate, waving flags and caps.
  const onTop: Fig[] = [];
  for (const x of [-3.9, -2.2, -0.7, 0.8, 2.3, 3.9]) {
    const f = person(scene, x > 0 ? LEGO.sandBlue : '#6074A1', null, LEGO.sandBlue, x, 3.09, 0, Math.sin(x) * 0.2);
    headwear(f, 'helmet', x % 2 ? '#FFFFFF' : '#F2CD37');
    const fp = flagPole(bands(['#FFFFFF', '#c8102e'], 0.8, 0.5), 1.4, '#AA7D55');
    fp.position.set(0.07, -0.4, 0.05);
    if (Math.round(x * 10) % 3 === 0) f.right.add(fp);
    onTop.push(f);
  }
  // Inside: strikers in overalls round the electric cart.
  const yard: Fig[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 12; c++) {
      const x = -8 + c * 1.4 + (r % 2) * 0.6;
      const z = -9 - r * 1.4;
      const f = person(scene, ['#6074A1', LEGO.sandBlue, '#A0A5A9', '#36AEBF'][(r + c) % 4], null, LEGO.sandBlue, x, 0, z, Math.atan2(0 - x, -5 - z));
      headwear(f, 'helmet', ['#FFFFFF', '#F2CD37', '#F8BB3D'][(r * 3 + c) % 3]);
      yard.push(f);
    }
  }
  // The cart, with Wałęsa standing on its bed, a megaphone in hand.
  const cart = new Group();
  cart.add(box(2.6, 0.5, 1.4, '#F8BB3D', 0, 0.3, 0), box(0.8, 1.0, 1.3, '#F8BB3D', 1.0, 0.8, 0), box(0.06, 0.6, 1.2, plastic(LEGO.brightLightBlue), 1.42, 1.1, 0), box(1.0, 0.08, 1.4, '#FFFFFF', 1.0, 2.1, 0));
  for (const x of [1.4, 0.6]) cart.add(box(0.06, 1.2, 0.06, '#6C6E68', x, 0.9, 0.62), box(0.06, 1.2, 0.06, '#6C6E68', x, 0.9, -0.62));
  const cartWheels: Mesh[] = [];
  for (const x of [-0.8, 0.9]) for (const z of [-0.7, 0.7]) {
    const w = mesh(new CylinderGeometry(0.28, 0.28, 0.16, 12), plastic(INK), x, 0.28, z);
    w.rotation.x = Math.PI / 2;
    cart.add(w);
    cartWheels.push(w);
  }
  const driver = person(cart, '#A0A5A9', null, INK, 1.0, 0.5, 0, Math.PI / 2);
  for (const m of driver.group.children.slice(0, 2)) m.visible = false;
  delete driver.group.userData.solid;
  const walesa = person(cart, '#AA7D55', null, '#6C6E68', -0.55, 0.8, 0, Math.PI);
  headwear(walesa, 'hair', '#5c3a21');
  moustache(walesa);
  delete walesa.group.userData.solid;
  const mega = new Group();
  mega.add(mesh(new ConeGeometry(0.2, 0.42, 14, 1, true), plastic('#FFFFFF'), 0, 0, 0).rotateX(-Math.PI / 2), round(0.05, 0.16, INK, 0, -0.2, -0.24));
  mega.position.set(0.18, 1.3, 0.42);
  walesa.group.add(mega);
  scene.add(solid(cart, 'cart', -1.3, 1.5, -0.7, 0.7, 0, 2.2));

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [3, 3.2, 18], [0, 3.6, 0]],
    [3.5, [-2, 6, 13], [0, 3.5, 0]],
    [7.2, [5.5, 14, 2], [0, 1.5, -6]],
    [12.5, [3.2, 4.0, -12.6], [-0.6, 2.4, -4.5]],
  ]);
  return {
    scene,
    camera,
    duration: 12.5,
    update(t, dt) {
      // The cart hums in from the left and stops in the yard.
      const u = Math.min(1, t / 3.4);
      const cx = -16 * (1 - u) * (1 - u);
      cart.position.set(cx, 0, -5);
      for (const w of cartWheels) w.rotation.y = -(cx + 16) / 0.28;
      // He speaks into the megaphone, then raises a fist with the crowd.
      const speak = smooth(3.4, 3.9, t) * (1 - smooth(8.6, 9.0, t));
      walesa.right.rotation.x = -2.0 * speak - 2.8 * smooth(9.0, 9.4, t);
      mega.visible = t < 8.8;
      walesa.left.rotation.x = -0.9 * speak * (0.6 + 0.4 * Math.sin(t * 3)) - 2.8 * smooth(9.0, 9.4, t);
      walesa.group.rotation.y = Math.PI + Math.sin(t * 0.9) * 0.35 * speak;
      walesa.group.position.y = 0.8 + Math.abs(Math.sin(t * 4)) * 0.03 * speak;
      const cheer = smooth(9.2, 9.7, t);
      yard.forEach((f, i) => {
        f.right.rotation.x = -2.6 * cheer * (0.7 + 0.3 * Math.sin(t * 5 + i)) - 0.1 * Math.sin(t + i);
        f.left.rotation.x = -2.4 * cheer * (0.6 + 0.4 * Math.sin(t * 4 + i * 2));
        f.group.position.y = Math.abs(Math.sin(t * 6 + i)) * 0.1 * cheer;
      });
      outside.forEach((f, i) => {
        const w = Math.max(cheer, i % 4 === 0 ? 1 : 0);
        f.right.rotation.x = -2.5 * w * (0.7 + 0.3 * Math.sin(t * 5 + i));
        f.left.rotation.x = -2.3 * cheer * (0.6 + 0.4 * Math.sin(t * 4 + i * 2));
        f.group.position.y = 0.06 + Math.abs(Math.sin(t * 6 + i)) * 0.1 * cheer;
      });
      onTop.forEach((f, i) => {
        f.right.rotation.x = -2.6 + 0.4 * Math.sin(t * 5 + i);
        f.right.rotation.z = 0.3 * Math.sin(t * 6 + i);
        f.left.rotation.x = -1.8 * cheer;
      });
      void dt;
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------------ Reykjavík 1986

/** A hip roof `w` x `d`, `h` tall, its ridge `r` long along x, base at y = 0. */
function hipRoof(w: number, d: number, h: number, r: number, m: Mat): Mesh {
  const W = w / 2;
  const D = d / 2;
  const R = r / 2;
  const v = [
    -W, 0, D, W, 0, D, R, h, 0, -W, 0, D, R, h, 0, -R, h, 0, // front
    W, 0, -D, -W, 0, -D, -R, h, 0, W, 0, -D, -R, h, 0, R, h, 0, // back
    W, 0, D, W, 0, -D, R, h, 0, // right
    -W, 0, -D, -W, 0, D, -R, h, 0, // left
  ];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  geo.computeVertexNormals();
  const mat = (typeof m === 'string' ? plastic(m) : m).clone();
  (mat as MeshStandardMaterial).side = DoubleSide;
  return mesh(geo, mat);
}

/** A long black limousine facing +x, with a rear door on the left (-z) side that opens, and a pennant on the wing. */
function limo(pennant: () => Group) {
  const g = new Group();
  const body = plastic(INK);
  const len = 4.6;
  g.add(box(len, 0.55, 1.2, body, 0, 0.25, 0));
  const tint = new MeshStandardMaterial({ color: '#2a3340', roughness: 0.15, metalness: 0.2 });
  g.add(box(len * 0.52, 0.45, 1.12, tint, -0.25, 0.8, 0), box(len * 0.54, 0.08, 1.16, body, -0.25, 1.25, 0));
  for (const x of [-0.25 - len * 0.26, -0.25, -0.25 + len * 0.26]) g.add(box(0.08, 0.45, 1.16, body, x, 0.8, 0));
  g.add(box(0.06, 0.2, 1.0, '#A0A5A9', len / 2, 0.35, 0), box(0.06, 0.12, 0.2, glow('#ffe7a8'), len / 2 + 0.01, 0.6, 0.4), box(0.06, 0.12, 0.2, glow('#ffe7a8'), len / 2 + 0.01, 0.6, -0.4));
  const wheels: Mesh[] = [];
  for (const x of [-len * 0.32, len * 0.32]) for (const z of [-0.56, 0.56]) {
    const w = mesh(new CylinderGeometry(0.27, 0.27, 0.16, 14), plastic('#6C6E68'), x, 0.27, z);
    w.rotation.x = Math.PI / 2;
    g.add(w);
    wheels.push(w);
  }
  // The rear door, hinged at its front edge.
  const door = new Group();
  door.position.set(-0.25, 0, -0.61);
  door.add(box(1.0, 0.9, 0.06, body, -0.5, 0.35, 0), box(0.9, 0.38, 0.07, tint, -0.5, 0.82, 0));
  g.add(door);
  const pn = flagPole(pennant(), 0.45, '#d6d6d6');
  pn.position.set(len * 0.42, 0.8, 0.5);
  g.add(pn);
  return { group: solid(g, 'limo', -len / 2, len / 2, -0.62, 0.62, 0, 1.4), wheels, door };
}

function reykjavik(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9AA4AE', '#D6DADC', 50, 200);
  light(scene, '#dfe5ea', '#6a706a', 1.35, 1.0, [-20, 30, 30], '#eef2f6', 35);
  const land = baseplate(300, '#A0BCAC');
  land.position.z = 140; // the shore at z = -10
  scene.add(land);
  // The sea behind the house, rocks along the shore, Esja across the bay.
  const sea = water(400, '#6074A1', 0.18, 50, true);
  sea.mesh.position.set(0, -0.15, -210);
  scene.add(sea.mesh);
  scene.add(slab(400, 0.1, 0.4, '#A0BCAC', 0, -0.4, -10));
  for (let k = 0; k < 26; k++) scene.add(box(1 + (k % 3) * 0.6, 0.5 + (k % 4) * 0.2, 1.2, k % 2 ? '#6C6E68' : '#A0A5A9', -40 + k * 3.1, -0.1, -10.5 - (k % 3) * 0.6));
  scene.add(ridge(320, 20, 95, '#8a9098', 5), ridge(320, 9, 92, '#A0A5A9', 2).translateY(-0.5));
  // The drive in front.
  scene.add(slab(90, 2.6, 0.05, '#A0A5A9', 0, 0, 6));
  scene.add(slab(1.6, 1.8, 0.05, '#A0A5A9', 0, 0, 4.4));

  // Höfði: white weatherboard, two floors of windows, a hip roof with a chimney, the front door on a little porch.
  const house = new Group();
  const white = plastic('#FFFFFF');
  house.add(box(10.4, 0.5, 7.4, '#A0A5A9', 0, 0, 0));
  house.add(box(10, 5.4, 5.5, white, 0, 0.5, -0.75)); // the body, behind the vestibule
  house.add(box(4.4, 5.4, 1.5, white, -2.8, 0.5, 2.75), box(4.4, 5.4, 1.5, white, 2.8, 0.5, 2.75), box(1.2, 3.3, 1.5, white, 0, 2.6, 2.75));
  house.add(box(1.2, 0.1, 1.5, '#6C6E68', 0, 0.5, 2.75)); // vestibule floor
  // Weatherboard lines, broken round the door.
  for (let k = 0; k < 18; k++) {
    const y = 0.8 + k * 0.28;
    if (y < 2.75) house.add(box(4.4, 0.025, 0.03, '#A0A5A9', -2.8, y, 3.51), box(4.4, 0.025, 0.03, '#A0A5A9', 2.8, y, 3.51));
    else house.add(box(10.04, 0.025, 0.03, '#A0A5A9', 0, y, 3.51));
  }
  house.add(box(1.2, 2.1, 0.04, '#6C6E68', 0, 0.5, 2.02), box(1.2, 0.04, 1.5, '#A0A5A9', 0, 2.56, 2.75)); // the hall inside, in shadow
  house.add(box(10.4, 0.3, 7.4, white, 0, 5.9, 0));
  const glass = plastic(LEGO.sandBlue);
  const hw = new Panes();
  const frames = new Panes();
  for (const y of [1.3, 4.0]) {
    for (const x of [-4.2, -3.0, -1.8, 1.8, 3.0, 4.2]) {
      hw.add(x, y + 0.6, 3.52, 0.7, 1.1);
      frames.add(x, y + 0.6, 3.5, 0.86, 1.26);
    }
    for (const z of [-2.5, -0.5, 1.5]) for (const s of [-1, 1]) {
      hw.add(s * 5.02, y + 0.6, z, 0.7, 1.1, Math.PI / 2);
      frames.add(s * 5.0, y + 0.6, z, 0.86, 1.26, Math.PI / 2);
    }
  }
  hw.add(0, 4.6, 3.52, 0.7, 1.1);
  frames.add(0, 4.6, 3.5, 0.86, 1.26);
  // Glazing bars across each window.
  const bars = new Panes();
  for (const y of [1.3, 4.0]) for (const x of [-4.2, -3.0, -1.8, 1.8, 3.0, 4.2]) bars.add(x, y + 0.6, 3.56, 0.05, 1.1).add(x, y + 0.75, 3.56, 0.7, 0.05);
  bars.add(0, 4.6, 3.56, 0.05, 1.1).add(0, 4.75, 3.56, 0.7, 0.05);
  house.add(frames.build(white), hw.build(glass), bars.build(white));
  house.add(hipRoof(10.6, 7.6, 2.6, 4.4, '#6C6E68').translateY(6.2));
  house.add(box(0.6, 1.8, 0.6, white, 2.4, 7.2, -0.6));
  // Porch: posts, a little roof, steps.
  house.add(box(2.2, 0.12, 1.4, white, 0, 3.1, 4.2), box(0.12, 2.6, 0.12, white, -1.0, 0.5, 4.8), box(0.12, 2.6, 0.12, white, 1.0, 0.5, 4.8));
  house.add(box(1.8, 0.25, 0.5, '#A0A5A9', 0, 0, 4.25));
  const door = new Group();
  door.position.set(-0.6, 0.5, 3.45);
  door.add(box(1.2, 2.1, 0.08, '#6074A1', 0.6, 0, 0), mesh(new SphereGeometry(0.05, 8, 6), plastic('#F2CD37'), 1.05, 1.0, 0.06));
  house.add(door);
  scene.add(solid(house, 'house', -5.2, 5.2, -3.7, 3.7, 0, 9));
  // Iceland's flag on a pole by the house.
  const ice = new Group();
  ice.add(box(1.8, 1.2, 0.06, LEGO.sandBlue, 0.9, -0.6, 0), box(1.8, 0.3, 0.08, '#FFFFFF', 0.9, -0.6, 0), box(0.3, 1.2, 0.08, '#FFFFFF', 0.65, -0.6, 0), box(1.8, 0.14, 0.1, '#c8102e', 0.9, -0.6, 0), box(0.14, 1.2, 0.1, '#c8102e', 0.65, -0.6, 0));
  const pole = flagPole(ice, 7, '#d6d6d6');
  pole.position.set(-8, 0, 3);
  scene.add(solid(pole, 'pole', -0.2, 0.2, -0.2, 0.2, 0, 7));

  // Two agents by the porch, the press behind a rope across the drive.
  for (const x of [-2.2, 2.2]) person(scene, INK, null, INK, x, 0, 4.5, 0);
  const posts: number[] = [];
  for (let x = -4; x <= 8; x += 2) {
    posts.push(x);
    scene.add(round(0.06, 0.9, '#F2CD37', x, 0, 8.6, 8), round(0.18, 0.06, '#F2CD37', x, 0, 8.6));
  }
  scene.add(box(12, 0.06, 0.06, '#c8102e', 2, 0.82, 8.6));
  const press: ReturnType<typeof pressman>[] = [];
  for (let k = 0; k < 11; k++) press.push(pressman(scene, -3.5 + (k % 6) * 2.0 + Math.floor(k / 6) * 1.0, 0, 9.3 + Math.floor(k / 6) * 1.0, Math.PI, ['#AA7D55', '#6C6E68', '#6074A1', '#A0A5A9', INK][k % 5], k % 3 ? null : '#6C6E68'));
  // A TV camera on a tripod.
  const tv = new Group();
  for (let k = 0; k < 3; k++) tv.add(box(0.06, 1.6, 0.06, INK, Math.cos(k * 2.1) * 0.25, 0, Math.sin(k * 2.1) * 0.25));
  tv.add(box(0.4, 0.4, 0.8, '#A0A5A9', 0, 1.6, 0), round(0.12, 0.2, INK, 0, 0, 0).rotateX(Math.PI / 2).translateY(1.8).translateZ(-0.5));
  tv.position.set(8.5, 0, 10);
  tv.rotation.y = Math.PI + 0.6;
  scene.add(tv);

  // The leaders: Reagan in a dark blue suit, Gorbachev in a grey coat and hat.
  const reagan = person(scene, '#6074A1', null, '#6074A1', 0, 0, 0, 0);
  headwear(reagan, 'hair', '#5c3a21');
  const gorb = person(scene, '#6C6E68', null, INK, 0, 0, 0, 0);
  hat(gorb, 'fedora', INK);
  reagan.group.visible = gorb.group.visible = false;
  const L1 = limo(() => usFlag(0.5, 0.33));
  const L2 = limo(() => bands(['#c8102e'], 0.5, 0.33));
  scene.add(L1.group, L2.group);
  const STOP = 1.0; // car centre when stopped: its rear door by the path
  const m = meet(0, 4.0, 0, 1); // Reagan on the landing facing out, Gorbachev on the step
  const reaganKeys: Key[] = [[3.8, -0.75, 0, 5.0], [4.4, -0.2, 0, 4.7], [5.2, -0.1, 0.25, 4.25], [5.8, m.a[0], 0.5, m.a[1]], [11.8, m.a[0], 0.5, m.a[1]], [12.6, -0.1, 0.5, 2.3]];
  const gorbKeys: Key[] = [[9.2, -0.75, 0, 5.0], [9.7, -0.2, 0, 4.8], [10.3, m.b[0], 0.25, m.b[1]], [12.0, m.b[0], 0.25, m.b[1]], [12.5, 0.1, 0.5, 3.8], [13.2, 0.05, 0.5, 2.3]];
  const drive = (t: number, t0: number, tStop: number, tGo: number) => {
    // In from the west, decelerating to a stop; later away to the east.
    if (t < tStop) {
      const u = Math.max(0, Math.min(1, (t - t0) / (tStop - t0)));
      return STOP - 30 * (1 - u) * (1 - u);
    }
    const a = Math.max(0, t - tGo);
    return STOP + a * a * 4;
  };
  const rain = precip(scene, 900, 40, 18, 30, new Vector3(0, 0, 4), '#dfe6ee', 0.09, 9);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-14, 4, 17], [-5, 1.4, 5]],
    [3.4, [-6, 3.0, 13.5], [0, 1.4, 4.2]],
    [7.2, [6, 4.6, 16], [0, 2.6, 2]],
    [10.6, [3.4, 4.4, 10.6], [-0.1, 1.5, 4.0]],
    [13.5, [-3, 5, 15], [0, 3, 0]],
  ]);
  return {
    scene,
    camera,
    duration: 13.5,
    update(t, dt) {
      const x1 = drive(t, 0, 3.0, 5.0);
      const x2 = drive(t, 5.6, 8.6, 10.4);
      L1.group.position.set(x1, 0, 6);
      L2.group.position.set(x2, 0, 6);
      L1.group.visible = x1 < 40;
      L2.group.visible = x2 < 40;
      for (const w of L1.wheels) w.rotation.y = -(x1 + 29) / 0.27;
      for (const w of L2.wheels) w.rotation.y = -(x2 + 29) / 0.27;
      L1.door.rotation.y = -1.1 * smooth(3.2, 3.6, t) * (1 - smooth(4.4, 4.8, t));
      L2.door.rotation.y = -1.1 * smooth(8.8, 9.2, t) * (1 - smooth(10.2, 10.6, t));
      reagan.group.visible = t > 3.7 && t < 12.65;
      gorb.group.visible = t > 9.1 && t < 13.25;
      go(reagan, reaganKeys, t, dt, t < 11.8 ? 0 : Math.PI, 0);
      go(gorb, gorbKeys, t, dt, Math.PI, 1);
      if (t > 5.8 && t < 9.0) wave(reagan, smooth(5.9, 6.2, t) * (1 - smooth(6.8, 7.1, t)), t);
      if (t > 9.6 && t < 10.3) wave(gorb, smooth(9.6, 9.8, t) * (1 - smooth(10.0, 10.3, t)), t, 1);
      const hs = smooth(10.3, 10.6, t) * (1 - smooth(11.6, 11.9, t));
      if (t > 10.2) {
        shake(reagan, hs, t);
        shake(gorb, hs, t);
      }
      door.rotation.y = 1.4 * smooth(11.0, 11.6, t) * (1 - smooth(13.0, 13.5, t));
      flashes(press, t, (t > 3.8 && t < 7) || (t > 9 && t < 12.8) ? 1 : 0, (t > 10.2 && t < 11.9) ? 2.2 : 0.9);
      press.forEach((p, i) => {
        const tx = t < 9 ? (t < 5.8 ? x1 - 1 : 0) : 0;
        p.f.group.rotation.y = Math.atan2(tx - p.f.group.position.x, 4.5 - p.f.group.position.z) + Math.sin(i * 2) * 0.05;
      });
      rain(t, dt);
      sea.update(t);
      cam(camera, t);
    },
  };
}

// --------------------------------------------------------------- Moscow 1991

function kremlin(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#0f1a33', '#46506e', 40, 200);
  light(scene, '#5a6a96', '#40445a', 0.9, 0.35, [20, 40, 30], '#9fb0e0', 45);
  scene.add(baseplate(300, '#FFFFFF'));
  const red = plastic('#c8102e');
  // The Kremlin wall: red brick, swallowtail merlons, snow on the walkway.
  const wall = new Group();
  wall.add(box(90, 5, 2, red, 0, 0, 0), box(90, 0.12, 2.1, '#FFFFFF', 0, 5, 0));
  const merl = new Panes();
  for (let x = -44; x <= 44; x += 1.3) {
    if (Math.abs(x + 18) < 3.2) continue;
    merl.add(x - 0.2, 5.55, 0.8, 0.28, 0.9, 0, 0.4).add(x + 0.2, 5.55, 0.8, 0.28, 0.9, 0, 0.4).add(x, 5.2, 0.8, 0.7, 0.4, 0, 0.4);
  }
  wall.add(merl.build(red));
  wall.position.z = -10;
  scene.add(solid(wall, 'wall', -45, 45, -1, 1, 0, 6.2));
  // The Spasskaya Tower in the wall, its clock lit, a red star on the spire.
  const tower = new Group();
  tower.add(box(6, 10, 6, red, 0, 0, 0), box(2.2, 3.6, 0.1, INK, 0, 0, 3.02), mesh(new CylinderGeometry(1.1, 1.1, 0.1, 16, 1, false, -Math.PI / 2, Math.PI), plastic(INK), 0, 3.6, 3.02).rotateX(-Math.PI / 2));
  tower.add(box(6.4, 0.4, 6.4, '#FFFFFF', 0, 10, 0), box(5, 3, 5, red, 0, 10.4, 0));
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) tower.add(mesh(new ConeGeometry(0.35, 1.6, 8), plastic('#FFFFFF'), x, 11.6 + 0.2, z), round(0.1, 0.5, '#F2CD37', x, 12.5, z, 6));
  tower.add(box(4.4, 3.4, 4.4, red, 0, 13.4, 0), box(4.8, 0.3, 4.8, '#FFFFFF', 0, 16.8, 0));
  const faceMat = new MeshStandardMaterial({ color: '#1e2a55', emissive: '#2a3a7a', emissiveIntensity: 0.6, roughness: 0.4 });
  const goldGlow = new MeshStandardMaterial({ color: '#f5c542', emissive: '#c08a10', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 });
  const hands: Group[] = [];
  for (let k = 0; k < 4; k++) {
    const face = new Group();
    face.add(mesh(new CylinderGeometry(1.3, 1.3, 0.1, 28), faceMat).rotateX(Math.PI / 2), mesh(new TorusGeometry(1.3, 0.08, 6, 28), goldGlow));
    for (let h = 0; h < 12; h++) face.add(box(0.06, 0.2, 0.04, goldGlow, Math.sin((h * Math.PI) / 6) * 1.08, Math.cos((h * Math.PI) / 6) * 1.08 - 0.1, 0.06));
    const hourH = new Group();
    hourH.add(box(0.1, 0.65, 0.04, goldGlow, 0, 0, 0.08));
    const minH = new Group();
    minH.add(box(0.06, 1.0, 0.04, goldGlow, 0, 0, 0.1));
    face.add(hourH, minH);
    hands.push(hourH, minH);
    face.position.set(Math.sin((k * Math.PI) / 2) * 2.22, 15.1, Math.cos((k * Math.PI) / 2) * 2.22);
    face.rotation.y = (k * Math.PI) / 2;
    tower.add(face);
  }
  tower.add(round(1.8, 2.5, red, 0, 17.1, 0, 8));
  for (let k = 0; k < 8; k++) tower.add(round(0.1, 2.5, '#FFFFFF', Math.cos((k * Math.PI) / 4 + 0.39) * 1.85, 17.1, Math.sin((k * Math.PI) / 4 + 0.39) * 1.85, 6));
  tower.add(mesh(new ConeGeometry(1.95, 7, 8), plastic(LEGO.sandGreen), 0, 23.1, 0));
  const redGlow = new MeshStandardMaterial({ color: '#ff3a3a', emissive: '#ff1a1a', emissiveIntensity: 1.4, roughness: 0.3 });
  const starM = star(1.0, redGlow, 0.25);
  starM.position.set(0, 27.6, 0);
  tower.add(starM);
  tower.position.set(-18, 0, -10);
  scene.add(solid(tower, 'tower', -3.2, 3.2, -3.2, 3.2, 0, 28));
  const starLight = new PointLight('#ff4040', 30, 12, 1.5);
  starLight.position.set(-18, 27.6, -8);
  scene.add(starLight);
  // Lenin's Mausoleum in front of the wall.
  const maus = new Group();
  maus.add(box(9, 2, 6, red, 0, 0, 0), box(7, 1.2, 4.6, '#6C6E68', 0, 2, 0), box(5, 1, 3.4, red, 0, 3.2, 0), box(3, 1.4, 2, '#6C6E68', 0, 4.2, 0), box(1.6, 1.8, 0.1, INK, 0, 0, 3.02));
  maus.position.set(4, 0, -5);
  scene.add(solid(maus, 'mausoleum', -4.5, 4.5, -3, 3, 0, 5.6));
  // The Senate behind the wall: a long yellow front, white pilasters, the green dome with its flag.
  const senate = new Group();
  const yellow = plastic(LEGO.tan);
  senate.add(box(34, 8, 8, yellow, 0, 0, 0), box(34.6, 0.5, 8.6, '#FFFFFF', 0, 8, 0));
  const sw = new Panes();
  const lit = new Panes();
  for (let k = 0; k < 15; k++) for (const y of [2, 5.2]) (k % 3 === 1 || (k + Math.round(y)) % 4 === 0 ? lit : sw).add(-15.4 + k * 2.2, y, 4.02, 0.9, 1.6);
  senate.add(sw.build(plastic(LEGO.sandBlue)), lit.build(new MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffc860', emissiveIntensity: 0.9 })));
  for (let k = 0; k < 16; k++) senate.add(box(0.3, 8, 0.2, '#FFFFFF', -16.5 + k * 2.2, 0, 4.05));
  senate.add(round(3.3, 3, yellow, 0, 8.5, 0, 24));
  for (let k = 0; k < 16; k++) senate.add(round(0.14, 3, '#FFFFFF', Math.cos((k * Math.PI) / 8) * 3.35, 8.5, Math.sin((k * Math.PI) / 8) * 3.35, 6));
  const domeM = mesh(new SphereGeometry(3.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic(LEGO.sandGreen), 0, 11.5, 0);
  domeM.scale.y = 0.7;
  senate.add(domeM, round(0.5, 0.8, '#FFFFFF', 0, 13.7, 0, 12));
  const POLE_FOOT = 14.5;
  const POLE_TOP = 21.5;
  senate.add(round(0.08, POLE_TOP - POLE_FOOT, '#d6d6d6', 0, POLE_FOOT, 0, 8), mesh(new SphereGeometry(0.14, 10, 8), plastic('#F2CD37'), 0, POLE_TOP + 0.08, 0));
  const redFlag = sovietFlag(3, 2);
  const triFlag = bands(['#FFFFFF', LEGO.sandBlue, '#c8102e'], 3, 2);
  senate.add(redFlag, triFlag);
  senate.position.set(4, 0, -32);
  scene.add(solid(senate, 'senate', -17, 17, -4, 4, 0, 22));
  // The floodlight on the flag.
  const spot = new SpotLight('#fff2dc', 140, 70, 0.2, 0.5, 1.2);
  spot.position.set(4, 4, -12);
  spot.target.position.set(5.5, 19, -32);
  scene.add(spot, spot.target);
  const domeLight = new PointLight('#ffe8c0', 35, 14, 1.4);
  domeLight.position.set(4, 12, -26);
  scene.add(domeLight);
  // Lamp posts round the square.
  for (const x of [-10, 12, 22]) {
    const lp = new Group();
    lp.add(round(0.08, 4, INK, 0, 0, 0, 8), mesh(new SphereGeometry(0.3, 12, 8), glow('#ffe6b0'), 0, 4.2, 0));
    lp.position.set(x, 0, 4);
    scene.add(solid(lp, 'lamp', -0.2, 0.2, -0.2, 0.2, 0, 4.5));
    const pl = new PointLight('#ffd9a0', 25, 12, 1.4);
    pl.position.set(x, 4.2, 4);
    scene.add(pl);
  }
  // Snow drifts.
  for (let k = 0; k < 20; k++) {
    const d = mesh(new SphereGeometry(0.8 + (k % 3) * 0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#FFFFFF'), -30 + k * 3.3, 0, -8.4 + (k % 2) * 0.3);
    d.scale.set(1.5, 0.35, 0.8);
    scene.add(d);
  }

  // Onlookers in winter coats and fur hats, a few walking, some pointing up.
  const coats = [INK, '#6C6E68', '#AA7D55', '#6074A1', '#A0A5A9'];
  const people: { f: Fig; keys: Key[]; rest: number; point: boolean }[] = [];
  const spots: [number, number][] = [[-4, 3], [-2.8, 3.6], [-1, 5], [1.5, 6.5], [6, 4], [7.2, 4.6], [10, 2.5], [-7, 6], [14, 5], [3, 9]];
  spots.forEach(([x, z], i) => {
    const f = person(scene, coats[i % 5], null, INK, x, 0, z, 0);
    hat(f, 'fur', i % 2 ? '#5c3a21' : '#6C6E68');
    const walking = i === 7 || i === 8;
    const keys: Key[] = walking ? [[0, x, 0, z], [12, x + (i === 7 ? 5 : -6), 0, z - 1]] : [[0, x, 0, z]];
    people.push({ f, keys, rest: Math.atan2(5.5 - x, -32 - z), point: i % 3 === 0 });
  });
  const snow = precip(scene, 1400, 70, 30, 50, new Vector3(0, 0, -5), '#ffffff', 0.15, 1.4);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-3, 3.5, 22], [-12, 9, -10]],
    [4.5, [11, 4.5, 18], [4, 14.5, -30]],
    [9, [9, 7, 6], [4.5, 18.5, -32]],
    [12.5, [17, 5, 25], [-3, 9, -14]],
  ]);
  return {
    scene,
    camera,
    duration: 12.5,
    update(t, dt) {
      // Down comes the red flag; it is taken in, and the tricolour goes up.
      const down = smooth(0.6, 5.0, t);
      const upF = smooth(6.4, 10.6, t);
      const hiY = POLE_TOP - 0.25;
      const loY = 16.7;
      redFlag.position.set(0.08, hiY - (hiY - loY) * down, 0);
      redFlag.visible = t < 5.6;
      redFlag.scale.set(1 - 0.85 * smooth(5.0, 5.6, t), 1, 1);
      triFlag.position.set(0.08, loY + (hiY - loY) * upF, 0);
      triFlag.visible = t > 6.0;
      triFlag.scale.set(0.15 + 0.85 * smooth(6.0, 6.5, t), 1, 1);
      redFlag.rotation.y = Math.sin(t * 2.1) * 0.15;
      triFlag.rotation.y = Math.sin(t * 2.3 + 1) * 0.15;
      // The clock: about half past seven.
      const mins = 31 + t / 6;
      for (let k = 0; k < hands.length; k += 2) {
        hands[k].rotation.z = -((7 + mins / 60) / 12) * Math.PI * 2;
        hands[k + 1].rotation.z = -(mins / 60) * Math.PI * 2;
        hands[k].children[0].position.y = 0.3;
        hands[k + 1].children[0].position.y = 0.45;
      }
      starLight.intensity = 30 + Math.sin(t * 3) * 3;
      people.forEach((p, i) => {
        go(p.f, p.keys, t, dt, p.rest, i);
        if (p.point && p.keys.length === 1) {
          p.f.right.rotation.x = -2.3 * smooth(1 + i * 0.2, 1.5 + i * 0.2, t) * (1 - smooth(5 + i * 0.2, 5.5 + i * 0.2, t));
          p.f.left.rotation.x = -0.5 * smooth(9, 9.5, t);
        }
      });
      snow(t, dt);
      cam(camera, t);
    },
  };
}

export const SCENES: SceneDef[] = [
  { test: /^nixon goes to china$/i, build: nixonChina, caption: 'Beijing Capital Airport · 21 February 1972' },
  { test: /^the fall of saigon$/i, build: saigon, caption: 'A rooftop in Saigon · 29 April 1975' },
  { test: /^solidarity$/i, build: gdansk, caption: 'Gate No. 2, Lenin Shipyard, Gdańsk · August 1980' },
  { test: /^reykjav[ií]k$/i, build: reykjavik, caption: 'Höfði House, Reykjavík · 11 October 1986' },
  { test: /^the end of the soviet union$/i, build: kremlin, caption: 'The Kremlin, Moscow · 25 December 1991, 7:32 p.m.' },
];
