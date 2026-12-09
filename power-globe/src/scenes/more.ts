import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Mesh,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

import { baseplate, brick, brickShip, figure, LEGO, mesh, pastel, PLATE, plastic, sky, smoke, smooth, spray, STUD, water } from './kit';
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
export function kneel(f: ReturnType<typeof figure>): void {
  // Shortened legs hang from the hips, and the figure drops so they meet the ground.
  f.group.children.slice(0, 2).forEach((leg) => {
    leg.scale.y = 0.45;
    leg.rotation.x = 0;
    leg.position.set(leg.position.x, 0.52 - 0.26 * 0.45, 0);
  });
  f.group.position.y -= 0.52 * 0.55;
}

// ------------------------------------------------- toys shared by the U.S. scenes
// (exported for early.ts and modern.ts as well)

export type Fig = ReturnType<typeof figure>;

/** A minifig placed at x/y/z facing `ry` (0 faces +Z), added to `parent`. */
export function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  f.group.userData.ry = ry;
  f.group.userData.phase = (x * 1.7 + z * 2.3) % 6.28;
  parent.add(f.group);
  return f;
}

/** The angle a figure at (x, z) turns to face (tx, tz). */
export const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/** Idle life for bystanders: a slow look round, arms shifting a little. */
export function idle(figs: Fig[], t: number, look = 0.35) {
  for (const f of figs) {
    const p = f.group.userData.phase ?? 0;
    f.group.rotation.y = (f.group.userData.ry ?? 0) + look * Math.sin(t * 0.7 + p) * Math.sin(t * 0.31 + p * 2);
    f.left.rotation.x = -0.12 + 0.1 * Math.sin(t * 1.3 + p);
    f.right.rotation.x = -0.12 + 0.1 * Math.sin(t * 1.1 + p * 1.5);
  }
}

/** A hand raised and waving (`on` 0..1); `both` for a cheer. */
export function wave(f: Fig, t: number, on: number, both = false) {
  const p = f.group.userData.phase ?? 0;
  f.right.rotation.x = -2.7 * on;
  f.right.rotation.z = on * 0.35 * Math.sin(t * 9 + p);
  if (both) {
    f.left.rotation.x = -2.7 * on;
    f.left.rotation.z = -on * 0.35 * Math.sin(t * 9 + p + 1);
  }
}

/** Legs swinging from the hips (not about their middles), `amp` 0 to stand still. */
export function legs(f: Fig, t: number, speed = 11, amp = 0.6) {
  const s = Math.sin(t * speed + (f.group.userData.phase ?? 0)) * amp;
  [-s * 0.7, s * 0.7].forEach((a, k) => {
    const leg = f.group.children[k];
    leg.rotation.x = a;
    leg.position.y = 0.52 - 0.26 * Math.cos(a);
    leg.position.z = -0.26 * Math.sin(a);
  });
  return s;
}

/** Walking: arms and legs swing. */
export function stride(f: Fig, t: number, speed = 11, amp = 0.6) {
  const s = legs(f, t, speed, amp);
  f.left.rotation.x = s;
  f.right.rotation.x = -s;
}

/** Arms pulling on a pair of oars, in time with `row` at the same speed. */
export function pull(f: Fig, t: number, speed = 4) {
  f.left.rotation.x = f.right.rotation.x = -1.2 - 0.5 * Math.sin(t * speed);
}

/** A tool for a minifig's right hand: shovel, pick, axe, musket, oar, pole or torch. */
export function tool(f: Fig, kind: 'shovel' | 'pick' | 'axe' | 'musket' | 'pole' | 'maul', color = '#5c3a21'): Mesh {
  const long = kind === 'musket' || kind === 'pole';
  const shaft = mesh(new CylinderGeometry(0.03, 0.03, long ? 1.5 : 1.0, 6), plastic(color), 0.07, -0.38, 0.12) as Mesh;
  shaft.rotation.x = long ? 0.12 : Math.PI / 2; // long arms carried upright, tools held out
  const steel = plastic('#6C6E68');
  const end = long ? 0.75 : 0.5;
  if (kind === 'shovel') shaft.add(mesh(new BoxGeometry(0.22, 0.28, 0.03), steel, 0, end + 0.1, 0));
  if (kind === 'pick') shaft.add(mesh(new BoxGeometry(0.6, 0.06, 0.06), steel, 0, end, 0));
  if (kind === 'axe') shaft.add(mesh(new BoxGeometry(0.2, 0.16, 0.04), steel, 0.08, end - 0.05, 0));
  if (kind === 'maul') shaft.add(mesh(new BoxGeometry(0.34, 0.16, 0.16), steel, 0, end, 0));
  if (kind === 'musket') shaft.add(mesh(new CylinderGeometry(0.02, 0.02, 0.6, 6), steel, 0, end, 0));
  f.right.add(shaft);
  return shaft;
}

/** A barrel: a round 2x2 brick, two bands, a stud on top. */
export function barrel(color = '#AA7D55'): Group {
  const g = new Group();
  const mat = plastic(color);
  g.add(mesh(new CylinderGeometry(0.34, 0.34, 0.66, 14), mat, 0, 0.33));
  const band = plastic('#6C6E68');
  for (const y of [0.14, 0.52]) g.add(mesh(new CylinderGeometry(0.355, 0.355, 0.06, 14), band, 0, y));
  g.add(mesh(new CylinderGeometry(0.13, 0.13, 0.07, 10), mat, 0, 0.7));
  return g;
}

/** A crate: a studded brick with a darker lid plate. */
export function crate(w = 2, d = 2, color = '#AA7D55'): Group {
  const g = brick(w, d, 3, color);
  return g;
}

/** A brick tree for the U.S. scenes (exported alias of the local one). */
export const brickTree = (height = 1, pine = false) => tree(height, pine);

/** A ridge tent of white canvas, its door toward +Z. */
export function tent(color = '#f2ede0', w = 1.8, l = 2.2): Group {
  const g = new Group();
  const cloth = mesh(new CylinderGeometry(w * 0.58, w * 0.58, l, 3), plastic(color), 0, w * 0.29);
  cloth.rotation.x = Math.PI / 2;
  cloth.rotation.y = Math.PI;
  g.add(cloth);
  g.add(mesh(new BoxGeometry(0.3, 0.5, 0.04), plastic('#6C6E68'), 0, 0.25, l / 2 + 0.01));
  return g;
}

/** A lamp post with a glowing lantern on top. */
export function lampPost(h = 2.4, glow = '#ffd48a'): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.06, 0.08, h, 8), plastic('#3a3530'), 0, h / 2));
  g.add(mesh(new BoxGeometry(0.3, 0.36, 0.3), new MeshBasicMaterial({ color: glow }), 0, h + 0.18));
  g.add(mesh(new ConeGeometry(0.26, 0.22, 4), plastic('#3a3530'), 0, h + 0.47).rotateY(Math.PI / 4));
  return g;
}

/** A wooden cart or wagon on four wheels; `cover` adds a canvas bonnet. Long axis along X. */
export function wagon(color = '#AA7D55', cover = false): { group: Group; wheels: Mesh[] } {
  const g = new Group();
  const bed = brick(6, 3, 3, color);
  bed.position.y = 0.42;
  g.add(bed);
  const wheels: Mesh[] = [];
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.68, 0.68]) {
      const w = mesh(new CylinderGeometry(0.38, 0.38, 0.1, 14), plastic('#5c3a21'), x, 0.38, z) as Mesh;
      w.rotation.x = Math.PI / 2;
      w.add(mesh(new CylinderGeometry(0.12, 0.12, 0.14, 8), plastic('#6C6E68')));
      g.add(w);
      wheels.push(w);
    }
  }
  if (cover) {
    const bonnet = mesh(new CylinderGeometry(0.62, 0.62, 2.3, 14, 1, true, -Math.PI / 2, Math.PI), new MeshStandardMaterial({ color: pastel('#f2ede0'), roughness: 0.5, side: DoubleSide }), 0, 0.9);
    bonnet.rotation.z = Math.PI / 2;
    bonnet.rotation.y = Math.PI / 2;
    g.add(bonnet);
  }
  // The tongue, to the front (+X).
  g.add(mesh(new BoxGeometry(1.2, 0.08, 0.08), plastic('#5c3a21'), 1.8, 0.45));
  return { group: g, wheels };
}

/** A four-legged brick animal facing +Z: body, legs on pivots, head on a neck pivot, tail. */
function beast(o: { w: number; h: number; l: number; legH: number; color: string; legColor?: string }) {
  const g = new Group();
  const mat = plastic(o.color);
  const legMat = plastic(o.legColor ?? o.color);
  g.add(mesh(new BoxGeometry(o.w, o.h, o.l), mat, 0, o.legH + o.h / 2));
  const legs: Group[] = [];
  const lw = Math.min(0.2, o.w * 0.3);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const p = new Group();
    p.position.set(sx * (o.w / 2 - lw / 2), o.legH, sz * (o.l / 2 - lw / 2 - 0.02));
    p.add(mesh(new BoxGeometry(lw, o.legH, lw), legMat, 0, -o.legH / 2));
    g.add(p);
    legs.push(p);
  }
  const head = new Group();
  head.position.set(0, o.legH + o.h * 0.8, o.l / 2);
  g.add(head);
  const tail = new Group();
  tail.position.set(0, o.legH + o.h * 0.9, -o.l / 2);
  g.add(tail);
  return { group: g, mat, legs, head, tail };
}

const eyes = (g: Object3D, x: number, y: number, z: number) => {
  const dark = plastic('#2b2620');
  g.add(mesh(new BoxGeometry(0.05, 0.06, 0.05), dark, x, y, z), mesh(new BoxGeometry(0.05, 0.06, 0.05), dark, -x, y, z));
};

/** A horse, facing +Z, back at about 1.4. */
export function horse(color = '#AA7D55', mane = '#3a3530') {
  const b = beast({ w: 0.55, h: 0.6, l: 1.5, legH: 0.8, color });
  b.head.position.set(0, 1.3, 0.62);
  const neck = mesh(new BoxGeometry(0.3, 0.8, 0.36), b.mat, 0, 0.3, 0.06);
  neck.rotation.x = 0.45;
  b.head.add(neck);
  b.head.add(mesh(new BoxGeometry(0.3, 0.3, 0.62), b.mat, 0, 0.62, 0.4));
  b.head.add(mesh(new BoxGeometry(0.1, 0.6, 0.12), plastic(mane), 0, 0.42, -0.12).rotateX(0.45));
  for (const s of [-1, 1]) b.head.add(mesh(new ConeGeometry(0.05, 0.16, 6), b.mat, s * 0.09, 0.84, 0.22));
  eyes(b.head, 0.16, 0.68, 0.46);
  b.tail.add(mesh(new BoxGeometry(0.1, 0.7, 0.12), plastic(mane), 0, -0.3, -0.08));
  b.tail.rotation.x = 0.35;
  return b;
}

/** A cow or ox, facing +Z. */
export function cow(color = '#ffffff', patch = '#3a3530') {
  const b = beast({ w: 0.78, h: 0.7, l: 1.5, legH: 0.55, color });
  b.group.add(mesh(new BoxGeometry(0.8, 0.3, 0.5), plastic(patch), 0, 1.0, -0.2));
  b.head.position.set(0, 0.95, 0.85);
  b.head.add(mesh(new BoxGeometry(0.48, 0.46, 0.46), b.mat));
  b.head.add(mesh(new BoxGeometry(0.4, 0.2, 0.1), plastic('#E4ADC8'), 0, -0.12, 0.26));
  for (const s of [-1, 1]) b.head.add(mesh(new ConeGeometry(0.05, 0.26, 6), plastic('#F6D7B3'), s * 0.26, 0.28, 0).rotateZ(-s * 0.8));
  eyes(b.head, 0.16, 0.08, 0.24);
  b.tail.add(mesh(new BoxGeometry(0.06, 0.6, 0.06), b.mat, 0, -0.3, -0.04));
  return b;
}

/** A dog, facing +Z. */
export function dog(color = '#AA7D55') {
  const b = beast({ w: 0.3, h: 0.3, l: 0.7, legH: 0.3, color });
  b.head.position.set(0, 0.62, 0.38);
  b.head.add(mesh(new BoxGeometry(0.28, 0.26, 0.28), b.mat));
  b.head.add(mesh(new BoxGeometry(0.16, 0.12, 0.18), b.mat, 0, -0.05, 0.2));
  b.head.add(mesh(new BoxGeometry(0.06, 0.05, 0.05), plastic('#2b2620'), 0, -0.01, 0.3));
  for (const s of [-1, 1]) b.head.add(mesh(new BoxGeometry(0.06, 0.16, 0.08), plastic('#5c3a21'), s * 0.15, 0.04, -0.04));
  eyes(b.head, 0.07, 0.05, 0.14);
  b.tail.add(mesh(new BoxGeometry(0.06, 0.06, 0.3), b.mat, 0, 0, -0.14));
  b.tail.rotation.x = -0.6;
  return b;
}

/** Swish a tail and nod a head: idle life for any beast. */
export function graze(b: { head: Group; tail: Group }, t: number, phase = 0, nod = 0.15) {
  b.tail.rotation.z = 0.35 * Math.sin(t * 3 + phase);
  b.head.rotation.x = nod * Math.sin(t * 0.9 + phase) + nod;
}

/** Trotting legs. */
export function trot(legs: Group[], t: number, speed = 10, amp = 0.5) {
  legs.forEach((l, k) => (l.rotation.x = Math.sin(t * speed + (k === 0 || k === 3 ? 0 : Math.PI)) * amp));
}

/**
 * A cloth flag on a pole that ripples: a canvas-printed plane whose vertices
 * wave. `draw` paints the flag onto a 128x80 canvas.
 */
export function clothFlag(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 2.4, h = 1.5, pole = 0) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 80;
  draw(c.getContext('2d')!, 128, 80);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  const geo = new PlaneGeometry(w, h, 12, 4);
  geo.translate(w / 2, -h / 2, 0);
  const pos = geo.attributes.position as BufferAttribute;
  const base = Float32Array.from(pos.array as Float32Array);
  const cloth = new Mesh(geo, new MeshStandardMaterial({ map: tex, roughness: 0.55, side: DoubleSide }));
  const group = new Group();
  if (pole > 0) group.add(mesh(new CylinderGeometry(0.05, 0.05, pole, 8), plastic('#ffffff'), 0, pole / 2));
  cloth.position.y = pole;
  group.add(cloth);
  return {
    group,
    update(t: number, strength = 1) {
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        pos.setZ(i, Math.sin(x * 2.6 - t * 6) * 0.14 * strength * (x / w) + Math.sin(x * 1.3 - t * 3.1) * 0.05 * (x / w));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** Painters for clothFlag, all in palette colours. */
export const FLAGS = {
  /** The Stars and Stripes, with `rows` x `cols` stars. */
  stars: (rows = 4, cols = 6, ring = false) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    for (let k = 0; k < 13; k++) {
      g.fillStyle = k % 2 ? LEGO.white : LEGO.coral;
      g.fillRect(0, (k * h) / 13, w, h / 13 + 1);
    }
    g.fillStyle = LEGO.sandBlue;
    const cw = w * 0.42;
    const ch = (h * 7) / 13;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = LEGO.white;
    if (ring) {
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * Math.PI * 2;
        g.beginPath();
        g.arc(cw / 2 + Math.cos(a) * ch * 0.32, ch / 2 + Math.sin(a) * ch * 0.32, 2.2, 0, Math.PI * 2);
        g.fill();
      }
      return;
    }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        g.beginPath();
        g.arc(((i + 0.5) * cw) / cols, ((j + 0.5) * ch) / rows, 1.8, 0, Math.PI * 2);
        g.fill();
      }
  },
  /** St George's cross. */
  george: () => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = LEGO.white;
    g.fillRect(0, 0, w, h);
    g.fillStyle = LEGO.coral;
    g.fillRect(0, h * 0.4, w, h * 0.2);
    g.fillRect(w * 0.43, 0, w * 0.14, h);
  },
  /** A plain flag. */
  plain: (color: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = pastel(color);
    g.fillRect(0, 0, w, h);
  },
};

/** A small rowing boat of bricks, bow toward +X, with oars that can pull. */
export function rowboat(color = '#AA7D55'): { group: Group; oars: Group[]; seat: number } {
  const g = new Group();
  for (let k = 0; k < 6; k++) {
    const beam = k === 5 ? 2 : k === 0 ? 3 : 4;
    const b = brick(2, beam, 2, color, false);
    b.position.set((k - 2.5) * 0.8, 0, 0);
    g.add(b);
  }
  const inner = brick(10, 2, 1, '#5c3a21', false);
  inner.position.y = 0.16;
  g.add(inner);
  const oars = [-1, 1].map((s) => {
    const p = new Group();
    p.position.set(0, 0.36, s * 0.78);
    const oar = mesh(new CylinderGeometry(0.03, 0.03, 1.8, 6), plastic('#F6D7B3'), 0, 0, s * 0.8);
    oar.rotation.x = Math.PI / 2;
    oar.add(mesh(new BoxGeometry(0.14, 0.36, 0.02), plastic('#F6D7B3'), 0, s * 0.85, 0));
    p.add(oar);
    g.add(p);
    return p;
  });
  return { group: g, oars, seat: 0.32 };
}

/**
 * Pull on the oars: both blades dip in together and sweep aft (the drive),
 * then lift clear and swing forward again (the recovery).
 */
export function row(oars: Group[], t: number, speed = 4) {
  oars.forEach((p, k) => {
    const s = k ? 1 : -1;
    p.rotation.y = Math.sin(t * speed) * 0.5 * s;
    p.rotation.x = s * (0.25 - 0.2 * Math.cos(t * speed));
  });
}

/** A campfire: crossed logs and a flickering flame; smoke is up to the caller. */
export function campfire(): { group: Group; flame: Mesh; light: PointLight } {
  const g = new Group();
  for (const r of [0, Math.PI / 2]) g.add(mesh(new BoxGeometry(0.8, 0.14, 0.14), plastic('#5c3a21'), 0, 0.08).rotateY(r + 0.4));
  const flame = mesh(new ConeGeometry(0.2, 0.55, 8), new MeshBasicMaterial({ color: '#F8BB3D' }), 0, 0.42) as Mesh;
  g.add(flame);
  const l = new PointLight('#ffb45a', 6, 8, 1.6);
  l.position.y = 0.8;
  g.add(l);
  return { group: g, flame, light: l };
}

/** A pile of firewood or a woodpile of round logs, along X. */
export function logPile(n = 6, len = 1.6): Group {
  const g = new Group();
  const mat = plastic('#AA7D55');
  let k = 0;
  for (let row = 0; k < n; row++) {
    for (let i = 0; i < 3 - row && k < n; i++, k++) {
      const log = mesh(new CylinderGeometry(0.16, 0.16, len, 8), mat, 0, 0.16 + row * 0.28, (i - (2 - row) / 2) * 0.33);
      log.rotation.z = Math.PI / 2;
      g.add(log);
    }
  }
  return g;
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
  // Inside the fort: canvas tents, the camp fire, stores landed from the ships.
  for (const [x, z, r] of [[-2.5, -16, 0.2], [1.2, -17.5, -0.3], [-0.6, -20, 0.1]] as [number, number, number][]) {
    const tn = tent();
    tn.position.set(x, 0.25, z);
    tn.rotation.y = r;
    scene.add(tn);
  }
  const fire = campfire();
  fire.group.position.set(2.6, 0.25, -14.6);
  scene.add(fire.group);
  const fireSmoke = smoke(120, '#d8d8d8', 1.1);
  scene.add(fireSmoke.points);
  const stores = new Group();
  for (let k = 0; k < 5; k++) {
    const b = barrel(k % 2 ? '#AA7D55' : '#E4CD9E');
    b.position.set(-11 + k * 0.75, 0.25, -9 + (k % 2) * 0.6);
    stores.add(b);
  }
  for (let k = 0; k < 4; k++) {
    const c = crate(2, 2, k % 2 ? '#AA7D55' : '#E4CD9E');
    c.position.set(10 + (k % 2) * 0.85, 0.25 + Math.floor(k / 2) * 0.48, -9.4);
    stores.add(c);
  }
  const pile = logPile(6, 2.2);
  pile.position.set(-9.5, 0.25, -12.5);
  pile.rotation.y = 0.5;
  stores.add(pile);
  scene.add(stores);
  // St George's cross over the fort.
  const fortFlag = clothFlag(FLAGS.george(), 1.8, 1.1, 5.5);
  fortFlag.group.position.set(-1.5, 0.25, -18.2); // between the tents, clear of their canvas
  scene.add(fortFlag.group);
  // Woodcutters at the treeline, each at a trunk (clear of its branches), axes swinging.
  const cutters = [[-16.7, -28], [-10, -30], [10.9, -26]].map(([tx, tz], k) => {
    const x = tx;
    const z = tz + 1.35;
    const f = person(scene, ['#4f6b3a', '#7a4b2a', '#3d5a80'][k], '#2b2620', '#3a3530', x, 0.25, z, facing(x, z, tx, tz));
    tool(f, 'axe');
    return f;
  });
  // Settlers carrying stores up from the landing to the store pile and going
  // back for more - each in his own lane along the shore, so none collide.
  const carriers = [0, 1, 2].map((k) => {
    const f = person(scene, ['#8c2f2f', '#5a4a6b', '#7a4b2a'][k], k === 1 ? null : '#2b2620', '#3a3530', -2.5, 0.25, -8.35 - k * 0.5, -Math.PI / 2);
    const load = crate(1, 1, '#E4CD9E'); // a box of stores, in both hands, clear of his face
    load.position.set(0, 1.0, 0.4);
    f.group.add(load);
    return { f, load, lane: -8.35 - k * 0.5, phase: k * 0.31 };
  });
  const watchers = [
    person(scene, '#24305e', '#2b2620', '#3a3530', -12.5, 0.25, -10.2, 0.6),
    person(scene, '#5a4a6b', '#2b2620', '#3a3530', -13.3, 0.25, -11.0, 0.9),
    person(scene, '#3d5a80', null, '#6C6E68', 12.4, 0.25, -10.5, -0.7),
  ];
  const pig = cow('#E4ADC8', '#E4ADC8');
  pig.group.scale.setScalar(0.55);
  pig.group.position.set(7.4, 0.25, -9.0); // clear of the builders along the wall
  scene.add(pig.group);
  const hound = dog('#AA7D55');
  hound.group.position.set(-5, 0.25, -10.4); // trotting between the two rows of builders
  scene.add(hound.group);
  // A longboat pulling between the flagship and the shore.
  const boat = rowboat('#AA7D55');
  // Its course, from clear of the flagship's side (oars and all) to the landing.
  const BOAT_FROM = [-8, -0.5];
  const BOAT_TO = [-3.5, -5.4];
  boat.group.rotation.y = Math.atan2(-(BOAT_TO[1] - BOAT_FROM[1]), BOAT_TO[0] - BOAT_FROM[0]); // bow along the course
  scene.add(boat.group);
  const rowers = [-0.4, 0.5].map((x) => {
    const f = figure(x < 0 ? '#3d5a80' : '#7a4b2a', '#2b2620');
    f.group.children[0].visible = f.group.children[1].visible = false; // seated, legs in the boat
    f.group.position.set(x, boat.seat - 0.52, 0); // hips on the thwart
    f.group.rotation.y = -Math.PI / 2;
    boat.group.add(f.group);
    return f;
  });
  const cargo = barrel('#E4CD9E');
  cargo.position.set(1.4, 0.3, 0);
  boat.group.add(cargo);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
      river.update(t);
      fortFlag.update(t);
      fire.flame.scale.set(1 + 0.15 * Math.sin(t * 17), 1 + 0.25 * Math.sin(t * 13), 1 + 0.15 * Math.cos(t * 15));
      fire.light.intensity = 5 + Math.sin(t * 19) * 1.2;
      if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) fireSmoke.emit(new Vector3(2.6, 1.0, -14.6), 1, new Vector3(0.3, 1.1, 0.1), 0.2);
      fireSmoke.update(dt, 4);
      for (const [k, f] of cutters.entries()) f.right.rotation.x = -1.6 + 1.1 * Math.sin(t * 5 + k * 2);
      for (const c of carriers) {
        // From the landing (x -2.5) along the shore to the stores (x -6.9) with
        // a crate, set it down, and walk back empty-handed for the next.
        const u = (t * 0.11 + c.phase) % 1;
        const back = u > 0.5;
        const v = back ? 1 - (u - 0.5) * 2 : u * 2;
        c.f.group.position.set(-2.5 - v * 4.4, 0.25, c.lane);
        c.f.group.rotation.y = back ? Math.PI / 2 : -Math.PI / 2;
        c.load.visible = !back;
        if (back) stride(c.f, t, 9, 0.5);
        else {
          legs(c.f, t, 9, 0.5);
          c.f.left.rotation.x = c.f.right.rotation.x = -1.4;
        }
      }
      idle(watchers, t);
      wave(watchers[2], t, smooth(3, 3.4, t) - smooth(5, 5.4, t));
      graze(pig, t, 1, 0.3);
      graze(hound, t * 2, 0, 0.1);
      // The dog trots to and fro, turning round at each end, legs going as fast as he does.
      const hv = Math.cos(t * 0.8);
      hound.group.position.x = -4.5 + Math.sin(t * 0.8) * 1.1;
      hound.group.rotation.y = (Math.PI / 2) * (2 * smooth(-0.25, 0.25, hv) - 1);
      trot(hound.legs, t, 14, 0.5 * Math.min(1, Math.abs(hv) * 2));
      // The longboat rows in from beside the Susan Constant, bow first, to the landing.
      const b = smooth(0, 7, t);
      const bx = BOAT_FROM[0] + (BOAT_TO[0] - BOAT_FROM[0]) * b;
      const bz = BOAT_FROM[1] + (BOAT_TO[1] - BOAT_FROM[1]) * b;
      boat.group.position.set(bx, river.height(bx, bz, t) * 0.5 + 0.05, bz);
      boat.group.rotation.z = Math.sin(t * 1.6) * 0.04;
      row(boat.oars, t, 3.5);
      for (const f of rowers) pull(f, t, 3.5);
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
  // Bunting along the front of the platform.
  ['#FF698F', '#FFFFFF', '#6074A1', '#FF698F', '#FFFFFF', '#6074A1', '#FF698F', '#FFFFFF'].forEach((c, k) => {
    const b = mesh(new ConeGeometry(0.22, 0.4, 3), plastic(c), -1.4 + k * 0.4, 0.24, 1.25);
    b.rotation.z = Math.PI;
    scene.add(b);
  });
  // A drummer beside the platform, and the militia drawn up along the side.
  const drummer = person(scene, '#6074A1', '#2b2620', '#FFFFFF', -2.6, 0, 1.4, 0.4);
  const drum = mesh(new CylinderGeometry(0.26, 0.26, 0.34, 14), plastic('#FF698F'), 0, 0.72, 0.26);
  drum.add(mesh(new CylinderGeometry(0.27, 0.27, 0.04, 14), plastic('#FFFFFF'), 0, 0.17));
  drummer.group.add(drum);
  const militia = Array.from({ length: 6 }, (_, k) => {
    const f = person(scene, k % 2 ? '#6074A1' : '#AA7D55', '#2b2620', '#E4CD9E', 4.2 + k * 0.85, 0, 1.6 - k * 0.3, -0.35);
    tool(f, 'musket');
    f.right.rotation.x = -0.25;
    return f;
  });
  // More onlookers at the edges of the square: families, children on shoulders' height, a hound.
  const onlookers = [
    [-10.5, 6, 0.6], [-11.2, 7.4, 0.8], [-10, 9.2, 0.5], [10.5, 6.5, -0.7], [11.3, 8, -0.8], [9.6, 9.5, -0.5],
    [-8.5, 10.4, 0.2], [8.2, 11, -0.2], [-3, 11.2, 0], [2.8, 11.4, 0],
  ].map(([x, z, r], k) => {
    const f = person(scene, ['#E4ADC8', '#AC78BA', '#A0BCAC', '#F6D7B3', '#9FC3E9'][k % 5], k % 2 ? '#F6D7B3' : null, ['#AA7D55', '#6074A1', '#FFFFFF'][k % 3], x, 0, z, Math.PI + r);
    if (k % 3 === 2) f.group.scale.setScalar(0.72); // children
    return f;
  });
  const hound = dog('#F6D7B3');
  hound.group.position.set(-5.5, 0, 9.6);
  hound.group.rotation.y = Math.PI * 0.8;
  scene.add(hound.group);
  // Trees and lamp posts round the square, and a carriage drawn up at the corner.
  for (const [x, z] of [[-15, -1], [-15, 5], [-15, 11], [15, -1], [15, 5], [15, 11]]) {
    const tr = brickTree(1.3);
    tr.position.set(x, 0, z);
    scene.add(tr);
  }
  for (const [x, z] of [[-12.5, 2], [12.5, 2], [-12.5, 12], [12.5, 12]]) {
    const lp = lampPost(2.6);
    lp.position.set(x, 0, z);
    scene.add(lp);
  }
  const carriage = wagon('#2b2620');
  carriage.group.add(mesh(new BoxGeometry(1.6, 0.9, 1.1), plastic('#2b2620'), -0.2, 1.3), mesh(new BoxGeometry(1.7, 0.08, 1.2), plastic('#6C6E68'), -0.2, 1.8));
  carriage.group.position.set(12.6, 0, 8.6);
  carriage.group.rotation.y = Math.PI / 2;
  scene.add(carriage.group);
  const mare = horse('#FFFFFF', '#AA7D55');
  mare.group.position.set(12.6, 0, 6.2);
  mare.group.rotation.y = Math.PI;
  scene.add(mare.group);
  const coachman = person(scene, '#2b2620', '#2b2620', '#3a3530', 0, 1.0, 0.9, 0);
  carriage.group.remove(coachman.group);
  coachman.group.position.set(0.92, 0.9, 0); // on the bed, in front of the coach body
  coachman.group.rotation.y = Math.PI / 2;
  carriage.group.add(coachman.group);
  // A cloth flag on the State House roof.
  const roofFlag = clothFlag(FLAGS.stars(0, 0, true), 1.6, 1.0, 2.2);
  roofFlag.group.position.set(7, 27 * PLATE, -5);
  scene.add(roofFlag.group);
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
        // Before the cheer, heads turn to neighbours; after it, everyone bobs.
        f.group.rotation.y = Math.PI + 0.3 * Math.sin(t * 0.8 + k * 1.9) * Math.sin(t * 0.37 + k) * (1 - up);
        f.group.position.y = 0.12 * up * Math.max(0, Math.sin(t * 9 + k * 1.3));
      }
      const cheer = smooth(4.0, 4.4, t);
      idle(onlookers, t);
      for (const [k, f] of onlookers.entries()) if (k % 2 === 0) wave(f, t, cheer, k % 4 === 0);
      for (const f of militia) f.left.rotation.x = -0.1 - 2.6 * cheer * (f.group.userData.phase > 3 ? 1 : 0);
      // The drummer beats the long roll before the reading, then for the cheer.
      const beat = (1 - smooth(0.4, 0.8, t)) + smooth(4.0, 4.3, t);
      drummer.left.rotation.x = -1.0 - 0.5 * beat * Math.max(0, Math.sin(t * 22));
      drummer.right.rotation.x = -1.0 - 0.5 * beat * Math.max(0, Math.sin(t * 22 + Math.PI));
      graze(mare, t, 0.5);
      graze(hound, t * 1.5, 1, 0.1);
      hound.tail.rotation.y = Math.sin(t * 14) * 0.6 * (0.3 + cheer);
      roofFlag.update(t);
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
    return { f, x0: 16 + k * 2, kneeled: false, home: 4 + k * 2.2, last: 16 + k * 2 };
  });
  const tents = Array.from({ length: 5 }, (_, k) => {
    const tent = mesh(new ConeGeometry(1.2, 1.5, 4), plastic('#f2ede0'), 6 + k * 3.4, 0.75, -6 - (k % 2) * 2);
    tent.rotation.y = Math.PI / 4;
    tent.scale.setScalar(0.001);
    scene.add(tent);
    return tent;
  });
  // Marshall's crew at the mill: one sawing planks, one carrying them, a woodpile.
  const sawyer = person(scene, '#AA7D55', '#3a3026', '#6074A1', -2.05, 0, -1.4, Math.PI / 2); // just clear of the plank's end
  const plank = mesh(new BoxGeometry(2.2, 0.12, 0.5), plastic('#E4CD9E'), -0.6, 0.75, -1.4);
  scene.add(plank, (() => {
    const horseBench = brick(1, 2, 4, '#5c3a21', false);
    horseBench.position.set(-0.6, 0, -1.4);
    return horseBench;
  })());
  const saw = mesh(new BoxGeometry(0.6, 0.18, 0.03), plastic('#A0A5A9'), 0.07, -0.42, 0.2);
  sawyer.right.add(saw);
  // He carries sawn planks on his shoulder from the sawhorse to a stack, out
  // in the open (not under the mill, whose floor is at head height).
  const carrier = person(scene, '#4f6b3a', null, '#3a3530', -1.6, 0, -3.2, Math.PI / 2);
  const carried = mesh(new BoxGeometry(0.12, 0.12, 2.0), plastic('#E4CD9E'), 0, 1.25, 0.1);
  carried.rotation.y = Math.PI / 2;
  carrier.group.add(carried);
  carrier.left.rotation.x = carrier.right.rotation.x = -2.9;
  const stack = new Group();
  for (let k = 0; k < 3; k++) stack.add(mesh(new BoxGeometry(0.5, 0.12, 2.0), plastic('#E4CD9E'), 0, 0.06 + k * 0.12));
  stack.position.set(2.5, 0, -3.4);
  scene.add(stack);
  const wood = logPile(6, 2.4);
  wood.rotation.y = Math.PI / 2;
  wood.position.set(-2.6, 0, -4.4); // beside the mill, not under it
  scene.add(wood);
  // A sluice box downstream, and men working it with shovels and a pick.
  const sluice = new Group();
  const trough = brick(12, 2, 2, '#AA7D55', false);
  sluice.add(trough);
  // Water running down it, and the wooden riffles that catch the gold.
  sluice.add(mesh(new BoxGeometry(12 * STUD - 0.2, 0.04, 0.5), plastic('#9FC3E9'), 0, 2 * PLATE + 0.01));
  for (let k = 0; k < 6; k++) sluice.add(mesh(new BoxGeometry(0.06, 0.08, 0.6), plastic('#5c3a21'), -2 + k * 0.8, 2 * PLATE + 0.04));
  for (const x of [-2, 0, 2]) {
    const leg = brick(1, 1, 3, '#5c3a21', false);
    leg.position.set(x, -0.48, 0);
    sluice.add(leg);
  }
  sluice.position.set(5.5, 0.48, -2.6);
  sluice.rotation.z = -0.06;
  scene.add(sluice);
  const diggers = [[4, -3.6, 0], [7.2, -3.7, 1], [9.4, -2.2, 2]].map(([x, z, k]) => {
    const f = person(scene, ['#FF698F', '#6074A1', '#A0BCAC'][k], '#3a3026', '#6074A1', x, 0, z, facing(x, z, x, -2.6));
    tool(f, k === 2 ? 'pick' : 'shovel');
    return f;
  });
  // The camp: a covered wagon with its oxen, a fire, barrels and a pack mule coming in.
  // (Parked behind the tents, its team yoked either side of the tongue.)
  const prairie = wagon('#AA7D55', true);
  const WR = 0.2;
  prairie.group.position.set(17, 0, -10.5);
  prairie.group.rotation.y = WR;
  scene.add(prairie.group);
  const oxen = [0, 1].map((k) => {
    const o = cow(k ? '#AA7D55' : '#F6D7B3', k ? '#5c3a21' : '#AA7D55');
    const side = k ? -0.48 : 0.48;
    o.group.position.set(17 + 2.25 * Math.cos(WR) + side * Math.sin(WR), 0, -10.5 - 2.25 * Math.sin(WR) + side * Math.cos(WR));
    o.group.rotation.y = WR + Math.PI / 2; // facing along the tongue
    scene.add(o.group);
    return o;
  });
  const fire = campfire();
  fire.group.position.set(12.4, 0, -4.6);
  scene.add(fire.group);
  const campSmoke = smoke(120, '#d8d8d8', 1.0);
  scene.add(campSmoke.points);
  for (let k = 0; k < 4; k++) {
    const b = barrel(k % 2 ? '#AA7D55' : '#E4CD9E');
    b.position.set(14.6 + (k % 2) * 0.75, 0, -5.6 - Math.floor(k / 2) * 0.7);
    scene.add(b);
  }
  const box = crate(2, 2, '#E4CD9E');
  box.position.set(16, 0, -5.4);
  scene.add(box);
  const cook = person(scene, '#8c2f2f', '#3a3026', '#3a3530', 13.2, 0, -3.8, facing(13.2, -3.8, 12.4, -4.6));
  const kettle = mesh(new CylinderGeometry(0.2, 0.16, 0.3, 10), plastic('#3a3530'), 0.07, -0.5, 0.15);
  cook.right.add(kettle);
  const mule = horse('#6C6E68', '#2b2620');
  mule.group.scale.setScalar(0.8);
  mule.head.scale.set(1, 1, 0.85);
  for (const s of [-1, 1]) mule.group.add(mesh(new BoxGeometry(0.2, 0.42, 0.7), plastic('#E4CD9E'), s * 0.38, 1.1, 0));
  scene.add(mule.group);
  const muleteer = person(scene, '#AC78BA', '#3a3026', '#6074A1', 0, 0, 0, -Math.PI / 2);
  const pup = dog('#3a3530');
  scene.add(pup.group);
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
        const x = p.x0 + (p.home - p.x0) * walk;
        // Legs step in proportion to how fast he is going: no sliding.
        const speed = dt > 0 ? Math.abs(x - p.last) / dt : 0;
        p.last = x;
        p.f.group.position.x = x;
        p.f.group.rotation.y = walk < 1 ? -Math.PI / 2 : 0;
        if (walk >= 1) {
          if (!p.kneeled) {
            p.kneeled = true;
            kneel(p.f);
          }
          p.f.left.rotation.x = -0.2;
          p.f.right.rotation.x = -0.9 + Math.sin(t * 9 + p.home) * 0.15;
        } else {
          p.f.left.rotation.x = legs(p.f, t, 11, Math.min(0.7, speed * 0.16));
          p.f.right.rotation.x = -0.6;
        }
      }
      tents.forEach((tent, k) => tent.scale.setScalar(Math.max(0.001, smooth(4.6 + k * 0.35, 5.2 + k * 0.35, t))));
      // The mill crew at work.
      sawyer.right.rotation.x = -1.1 + 0.35 * Math.sin(t * 9);
      saw.position.z = 0.2 + 0.12 * Math.sin(t * 9);
      // Out to the stack with a plank on his shoulders, back for the next without.
      const cu = (t * 0.16) % 1;
      const out = cu < 0.5;
      carrier.group.position.set(-1.6 + (out ? cu * 2 : 2 - cu * 2) * 3.4, 0, -3.2);
      carrier.group.rotation.y = out ? Math.PI / 2 : -Math.PI / 2;
      carried.visible = out;
      if (out) {
        legs(carrier, t, 10, 0.5);
        carrier.left.rotation.x = carrier.right.rotation.x = -2.9;
      } else stride(carrier, t, 10, 0.5);
      for (const [k, f] of diggers.entries()) f.right.rotation.x = k === 2 ? -1.6 + 1.2 * Math.sin(t * 5) : -0.9 + 0.5 * Math.sin(t * 4 + k * 2);
      // Camp life.
      fire.flame.scale.set(1 + 0.15 * Math.sin(t * 17), 1 + 0.25 * Math.sin(t * 13), 1);
      fire.light.intensity = 5 + Math.sin(t * 19);
      if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) campSmoke.emit(new Vector3(12.4, 0.8, -4.6), 1, new Vector3(0.4, 1.1, 0), 0.2);
      campSmoke.update(dt, 4);
      cook.right.rotation.x = -0.9 + 0.1 * Math.sin(t * 3);
      for (const [k, o] of oxen.entries()) graze(o, t, k * 2, 0.25);
      // The pack mule and its man walk in behind the prospectors, a dog running ahead.
      const mw = smooth(2.4, 6.4, t);
      const mx = 19 - 8 * mw;
      mule.group.position.set(mx + 1.6, 0, 6.0);
      mule.group.rotation.y = -Math.PI / 2;
      muleteer.group.position.set(mx, 0, 6.3);
      if (mw > 0 && mw < 1) {
        trot(mule.legs, t, 9, 0.4);
        stride(muleteer, t, 11, 0.6);
      } else {
        trot(mule.legs, 0, 0, 0);
        idle([muleteer], t);
      }
      graze(mule, t, 1, 0.1);
      pup.group.position.set(mx - 2.2, 0, 6.9); // trotting steadily ahead, never backwards
      pup.group.rotation.y = -Math.PI / 2;
      trot(pup.legs, t, 16, mw > 0 && mw < 1 ? 0.6 : 0);
      pup.tail.rotation.y = Math.sin(t * 15) * 0.6;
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
  // Cummings Point: a sand spit with a mortar battery, in view, firing in turn with the others.
  const spit = baseplate(9, '#E4CD9E');
  spit.position.set(-13.4, 0.22, -6.6);
  scene.add(spit);
  const mortar = new Group();
  mortar.add(brick(3, 3, 2, '#6C6E68'));
  const tube = mesh(new CylinderGeometry(0.3, 0.38, 0.9, 12), plastic('#2b2620'), 0, 0.7, 0.15);
  tube.rotation.x = 0.6;
  mortar.add(tube);
  mortar.position.set(-13, 0.25, -6);
  mortar.lookAt(0, 0.25, -14);
  scene.add(mortar);
  guns.push(mortar);
  // Sandbag-and-timber breastwork in front of it, and its crew.
  for (let k = 0; k < 5; k++) {
    const bag = brick(2, 1, 2, k % 2 ? '#E4CD9E' : '#AA7D55');
    bag.position.set(-12.8 + k * 0.5, 0.25 + (k % 2) * 0.32, -7.6 + k * 0.25);
    bag.rotation.y = -0.5;
    scene.add(bag);
  }
  const crew = [[-14, -5], [-13.8, -4], [-12.3, -4.6], [-15.2, -6.2]].map(([x, z], k) => {
    const f = person(scene, '#A0A5A9', '#A0A5A9', '#6C6E68', x, 0.25, z, facing(x, z, 0, -14));
    if (k === 0) tool(f, 'pole');
    return f;
  });
  const officer = person(scene, '#A0A5A9', '#6074A1', '#6C6E68', -15.8, 0.25, -4.2, facing(-15.8, -4.2, 0, -14));
  // Their camp behind: tents, powder kegs, a camp fire.
  for (const [x, z, r] of [[-16.4, -8.6, 0.4], [-14.2, -9.6, 0.6], [-23.2, -12.2, 0.2], [-27, -11.5, 0.5]] as [number, number, number][]) {
    const tn = tent('#F6D7B3');
    tn.position.set(x, 0.25, z);
    tn.rotation.y = r;
    scene.add(tn);
  }
  for (let k = 0; k < 4; k++) {
    const b = barrel('#5c3a21');
    b.position.set(-16.6 + (k % 2) * 0.72, 0.25, -5.6 - Math.floor(k / 2) * 0.7);
    scene.add(b);
  }
  const fire = campfire();
  fire.group.position.set(-11.8, 0.25, -9.4);
  scene.add(fire.group);
  // On Sumter, the garrison at the parapet of the wall facing us, by the flag.
  // (Standing between the barbette guns, which sit at x = -3.15, -1.35, 0.45, 2.25, 4.05.)
  const garrison = [-2.25, -0.45, 1.35, 3.15].map((x) => person(fort, '#6074A1', '#6074A1', '#6074A1', x, 0.25 + wallH, apothem - 0.3, 0));
  for (const f of garrison) f.group.scale.setScalar(0.6);
  // A pilot boat rowing clear across the harbour.
  const boat = rowboat('#FFFFFF');
  scene.add(boat.group);
  const oarsmen = [-0.4, 0.5].map((x) => {
    const f = figure('#3a3530', '#2b2620');
    f.group.children[0].visible = f.group.children[1].visible = false; // seated, legs in the boat
    f.group.position.set(x, boat.seat - 0.52, 0); // hips on the thwart
    f.group.rotation.y = -Math.PI / 2;
    boat.group.add(f.group);
    return f;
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
      // Each report: the mortar crew turn from the blast; the rammer works between shots.
      const recoil = flashes[3].intensity / 60;
      for (const [k, f] of crew.entries()) {
        if (k === 0) f.right.rotation.x = -1.0 + 0.6 * Math.sin(t * 4);
        else {
          f.left.rotation.x = f.right.rotation.x = -2.4 * recoil;
          f.group.rotation.y = (f.group.userData.ry ?? 0) + 0.6 * recoil;
        }
      }
      tube.position.z = 0.15 - 0.15 * recoil;
      wave(officer, t, smooth(3.2, 3.4, t) - smooth(3.6, 3.9, t));
      fire.flame.scale.y = 1 + 0.25 * Math.sin(t * 13);
      idle(garrison, t, 0.5);
      // The boat pulls away across the near water.
      boat.group.position.set(-7 + t * 0.9, harbor.height(-7 + t * 0.9, -1, t) * 0.6, -1);
      boat.group.rotation.z = Math.sin(t * 1.4) * 0.05;
      row(boat.oars, t, 3.6);
      for (const f of oarsmen) pull(f, t, 3.6);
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

