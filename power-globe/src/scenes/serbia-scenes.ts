import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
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
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

import { baseplate, brick, figure, mesh, PLATE, plastic, ridge, sky, smoke, smooth, softDot, STUD, studTexture } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * History of Serbia: Dušan crowned at Skopje, the armies drawn up at Kosovo,
 * the gathering at Orašac, Miloš under the oak at Takovo, the climb to
 * Kajmakčalan and the bulldozer at the Assembly in 2000 - all in toy bricks.
 */

// ------------------------------------------------------------------ helpers

function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
  scene.add(new HemisphereLight(skyC, groundC, hemi));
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

type Mat = Material | string;
const asMat = (m: Mat) => (typeof m === 'string' ? plastic(m) : m);

/** A plain box of plastic `w` x `h` x `d`, its base at `y`. */
function box(w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
  return mesh(new BoxGeometry(w, h, d), asMat(m), x, y + h / 2, z);
}

/** A round brick: a cylinder, its base at `y`. */
function round(r: number, h: number, m: Mat, x = 0, y = 0, z = 0, seg = 18): Mesh {
  return mesh(new CylinderGeometry(r, r, h, seg), asMat(m), x, y + h / 2, z);
}

/** A big slab whose top is studded, base at `y`. */
function slab(w: number, d: number, h: number, color: string, x = 0, y = 0, z = 0): Mesh {
  const side = plastic(color);
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.35 });
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Mark an object's footprint for the dev-time overlap check; changes nothing on screen. */
function solid<T extends Object3D>(o: T, name: string, x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 2): T {
  o.userData.solid = { name, box: [x0, x1, z0, z1, y0, y1] };
  return o;
}

type Fig = ReturnType<typeof figure>;

function turn(a: number, b: number, w: number): number {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * w;
}

/** A walker on a path: placed at `path(t)`, turned the way it goes, legs striding with the distance. */
function follow(f: Fig, path: (t: number) => [number, number], t: number, rest: number, y = 0, k = 0, arms = false): number {
  const [x, z] = path(t);
  const [px, pz] = path(t - 0.06);
  const v = Math.hypot(x - px, z - pz) / 0.06;
  const pace = Math.min(1, v / 0.5);
  f.group.rotation.y = v > 0.02 ? turn(rest, Math.atan2(x - px, z - pz), pace) : rest;
  const d = (f.group.userData.dist ?? 0) + Math.hypot(x - f.group.position.x, z - f.group.position.z) * (f.group.userData.placed ? 1 : 0);
  f.group.userData.dist = d;
  f.group.userData.placed = true;
  f.group.position.set(x, y + walk(f, d, k, 0.42 * pace, arms), z);
  return v;
}

function hips(f: Fig): Group[] {
  if (f.group.userData.legs) return f.group.userData.legs as Group[];
  const legs = f.group.children.slice(0, 2).map((leg) => {
    const p = new Group();
    p.position.set(leg.position.x, 0.52, 0);
    leg.position.set(0, -0.26, 0);
    f.group.add(p);
    p.add(leg);
    return p;
  });
  f.group.userData.legs = legs;
  return legs;
}

const LEG = 0.52;
function walk(f: Fig, dist: number, k = 0, amp = 0.42, arms = true): number {
  const [l, r] = hips(f);
  const step = 2 * LEG * Math.sin(0.42);
  const a = Math.sin((dist / step) * Math.PI + k) * amp;
  l.rotation.x = a;
  r.rotation.x = -a;
  if (arms) {
    f.left.rotation.x = -a * 0.9;
    f.right.rotation.x = a * 0.9;
  }
  const s = Math.abs(a);
  return LEG - (LEG * Math.cos(s) + 0.13 * Math.sin(s));
}

function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  solid(f.group, 'figure', -0.22, 0.22, -0.14, 0.14, 0, 1.7);
  return f;
}

/** A flag of horizontal stripes, hoist at x = 0, top edge at y = 0. */
function bands(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const bh = h / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(w, bh, 0.06), plastic(c), w / 2, -bh * (k + 0.5))));
  return g;
}

/** A plain banner with a white cross on it, hoist at x = 0, top edge at y = 0. */
function crossBanner(field: string, w = 1.4, h = 1.0, charge = '#FFFFFF'): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(w, h, 0.06), plastic(field), w / 2, -h / 2));
  g.add(mesh(new BoxGeometry(w * 0.14, h * 0.8, 0.08), plastic(charge), w / 2, -h / 2));
  g.add(mesh(new BoxGeometry(w * 0.6, h * 0.14, 0.08), plastic(charge), w / 2, -h * 0.42));
  return g;
}

/** A flag on a pole, the pole's foot at the group's origin. The flag is child 2. */
function flagPole(f: Group, h: number, poleColor = '#d6d6d6'): Group {
  const g = new Group();
  g.add(round(0.05, h, poleColor, 0, 0, 0, 8));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#f2cd37'), 0, h + 0.05));
  f.position.set(0.05, h - 0.05, 0);
  g.add(f);
  return g;
}

/** A pole held upright in a minifig's right hand (arm forward at about -0.5). */
function holdUpright(f: Fig, o: Object3D): void {
  o.position.set(0.07, -0.4, 0.05);
  o.rotation.x = 0.5;
  f.right.add(o);
  f.group.userData.held = o;
}

/** Keep what a minifig holds near upright however its arm swings (a flag lifted high, not levelled). */
function steady(f: Fig, k = 0.85): void {
  const o = f.group.userData.held as Object3D | undefined;
  if (o) o.rotation.x = -f.right.rotation.x * k;
}

/** A brick horse, facing +z, with a rider's seat at `seat`. */
function horse(coat: string, mane = '#3a3530', saddle = '#c8102e') {
  const g = new Group();
  const c = plastic(coat);
  const dark = plastic(mane);
  g.add(box(0.52, 0.6, 1.5, c, 0, 0.85));
  g.add(box(0.56, 0.06, 0.6, saddle, 0, 1.45, -0.05));
  const neck = box(0.36, 0.8, 0.4, c, 0, 0, 0);
  neck.position.set(0, 1.62, 0.7);
  neck.rotation.x = 0.55;
  g.add(neck);
  const head = new Group();
  head.position.set(0, 1.95, 0.95);
  head.add(box(0.3, 0.32, 0.66, c, 0, -0.16, 0.22));
  head.add(box(0.06, 0.16, 0.08, c, -0.09, 0.14, -0.04), box(0.06, 0.16, 0.08, c, 0.09, 0.14, -0.04));
  head.add(box(0.31, 0.12, 0.12, dark, 0, -0.18, 0.5));
  g.add(head);
  g.add(box(0.1, 0.5, 0.5, dark, 0, 1.4, 0.68).rotateX(0.55));
  const tail = box(0.14, 0.7, 0.14, dark, 0, -0.6, 0);
  const tailPivot = new Group();
  tailPivot.position.set(0, 1.35, -0.78);
  tailPivot.rotation.x = -0.35;
  tailPivot.add(tail);
  g.add(tailPivot);
  const legs: Group[] = [];
  for (const [x, z] of [[-0.15, 0.58], [0.15, 0.58], [-0.15, -0.58], [0.15, -0.58]]) {
    const p = new Group();
    p.position.set(x, 0.95, z);
    p.add(box(0.15, 0.8, 0.17, c, 0, -0.9, 0), box(0.17, 0.12, 0.19, dark, 0, -0.95, 0));
    g.add(p);
    legs.push(p);
  }
  solid(g, 'horse', -0.29, 0.29, -0.86, 1.5, 0, 2.2);
  return { group: g, legs, head, tail: tailPivot, seat: 1.48 - 0.58 };
}

/** A rider on a horse: the minifig's legs hidden in the horse's flanks. */
function mounted(parent: Object3D, coat: string, torso: string, hat: string | null, legs: string, saddle?: string) {
  const h = horse(coat, undefined, saddle);
  const r = figure(torso, hat, legs);
  r.group.position.y = h.seat;
  h.group.add(r.group);
  parent.add(h.group);
  return { ...h, rider: r };
}

/** Legs in a gait: `rate` strides per second-ish, `speed` 0 (standing) to 1 (full gallop). */
function gallop(h: { legs: Group[]; head: Group }, t: number, speed: number, k = 0, rate = 11) {
  const a = Math.sin(t * rate + k) * 0.7 * speed;
  h.legs[0].rotation.x = a;
  h.legs[1].rotation.x = -a * 0.8;
  h.legs[2].rotation.x = -a;
  h.legs[3].rotation.x = a * 0.8;
  h.head.rotation.x = Math.sin(t * rate + k) * 0.12 * speed;
}

/** A brick tree: a trunk and stacked green plates. */
function tree(height = 1, greens = ['#3e7a35', '#4b8a3c', '#5a9a44']): Group {
  const g = new Group();
  g.add(round(0.18, 1.2 * height, '#5c3a21'));
  greens.forEach((c, k) => {
    const n = 4 - k;
    const b = brick(n, n, 3, c);
    b.position.y = 1.1 * height + k * 3 * PLATE;
    g.add(b);
  });
  return solid(g, 'tree', -0.8, 0.8, -0.8, 0.8, 0, 3 * height);
}

/** A brick fir: stacked square plates narrowing upward, optionally snow-capped. */
function fir(h = 1, snow = false): Group {
  const g = new Group();
  g.add(round(0.16, 0.8 * h, '#5c3a21'));
  const n = 5;
  for (let k = 0; k < n; k++) {
    const s = n + 1 - k;
    const b = brick(s, s, 3, k % 2 ? '#A0BCAC' : '#4b7a45');
    b.position.y = 0.6 * h + k * 0.55 * h;
    g.add(b);
    if (snow && k % 2 === 0) {
      const c = brick(Math.max(1, s - 2), Math.max(1, s - 2), 1, '#FFFFFF');
      c.position.y = 0.6 * h + k * 0.55 * h + 3 * PLATE;
      g.add(c);
    }
  }
  return solid(g, 'fir', -1.2, 1.2, -1.2, 1.2, 0, 4 * h);
}

/** A pitched roof: a triangular prism along x, `w` long, `d` deep, `h` high, base at y. */
function roof(w: number, d: number, h: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
  const base = new CylinderGeometry(1, 1, w, 3);
  base.rotateX(-Math.PI / 2);
  base.rotateY(Math.PI / 2);
  base.translate(0, 0.5, 0);
  base.scale(1, h / 1.5, d / 1.732);
  const geo = base.toNonIndexed();
  geo.computeVertexNormals();
  return mesh(geo, asMat(m), x, y, z);
}

/** A half-sphere dome, its base at y. */
function dome(r: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
  return mesh(new SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), asMat(m), x, y, z);
}

/** Paper, petals or confetti: thin strips that flutter and tumble down. */
function tape(count: number, colors: string[]) {
  const inst = new InstancedMesh(new BoxGeometry(0.08, 0.2, 0.012), new MeshStandardMaterial({ roughness: 0.6, side: DoubleSide }), count);
  const c = new Color();
  for (let i = 0; i < count; i++) inst.setColorAt(i, c.set(colors[i % colors.length]));
  inst.frustumCulled = false;
  const p = Array.from({ length: count }, () => new Vector3(0, -999, 0));
  const v = Array.from({ length: count }, () => new Vector3());
  const spin = Array.from({ length: count }, () => new Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6));
  const life = new Float32Array(count).fill(-1);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const one = new Vector3(1, 1, 1);
  let next = 0;
  for (let i = 0; i < count; i++) inst.setMatrixAt(i, m.makeTranslation(0, -999, 0));
  return {
    mesh: inst,
    emit(at: Vector3, n: number, spread: Vector3, out: Vector3) {
      for (let k = 0; k < n; k++) {
        const i = next++ % count;
        p[i].set(at.x + (Math.random() - 0.5) * spread.x, at.y + (Math.random() - 0.5) * spread.y, at.z + (Math.random() - 0.5) * spread.z);
        v[i].set(out.x * (0.5 + Math.random()), out.y, out.z * (0.5 + Math.random()));
        life[i] = 0;
      }
    },
    update(t: number, dt: number, floor = 0.02) {
      for (let i = 0; i < count; i++) {
        if (life[i] < 0) continue;
        life[i] += dt;
        v[i].multiplyScalar(Math.exp(-2.5 * dt));
        p[i].x += (v[i].x + Math.sin(t * 3 + i) * 0.5) * dt;
        p[i].z += (v[i].z + Math.cos(t * 2.3 + i) * 0.4) * dt;
        p[i].y += (v[i].y - 1.1) * dt;
        if (p[i].y < floor) p[i].y = floor;
        e.set(spin[i].x * t, spin[i].y * t, spin[i].z * t);
        if (p[i].y <= floor) e.set(Math.PI / 2, spin[i].y, 0);
        inst.setMatrixAt(i, m.compose(p[i], q.setFromEuler(e), one));
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Falling snow in a box around the origin, `w` wide and deep, `h` high. */
function snowfall(count: number, w: number, h: number) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos.set([(Math.random() - 0.5) * w, Math.random() * h, (Math.random() - 0.5) * w], i * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const points = new Points(geo, new PointsMaterial({ color: '#ffffff', size: 0.16, map: softDot(), transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  return {
    points,
    update(t: number, dt: number) {
      for (let i = 0; i < count; i++) {
        let y = pos[i * 3 + 1] - dt * (0.9 + (i % 5) * 0.12);
        if (y < 0) y += h;
        pos[i * 3 + 1] = y;
        pos[i * 3] += Math.sin(t * 1.3 + i) * dt * 0.25;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

const glow = (color: string, extra: object = {}) => new MeshBasicMaterial({ color, ...extra });
const gold = () => new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.45 });

/** A crown: a gold band with points and pearls, a small cross on top; its base at the origin. */
function crown(): Group {
  const g = new Group();
  const m = gold();
  g.add(mesh(new CylinderGeometry(0.19, 0.18, 0.12, 18, 1, true), m, 0, 0.06));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.add(mesh(new ConeGeometry(0.04, 0.12, 6), m, Math.cos(a) * 0.18, 0.18, Math.sin(a) * 0.18));
  }
  g.add(mesh(new SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0.1));
  g.add(box(0.03, 0.14, 0.03, m, 0, 0.24), box(0.1, 0.03, 0.03, m, 0, 0.31));
  g.add(mesh(new SphereGeometry(0.035, 8, 6), plastic('#e23d3d'), 0, 0.07, 0.185));
  return g;
}

/** A long cloak hanging from a minifig's shoulders down its back. */
function cloak(f: Fig, color: string, long = 0.95): void {
  f.group.add(box(0.5, long, 0.05, color, 0, 1.13 - long, -0.15));
}

/** A tall robe over a figure's legs (clergy, royalty): a skirt from the hips to the ground. */
function robe(f: Fig, color: string): void {
  const g = new CylinderGeometry(0.22, 0.3, 0.62, 14);
  f.group.add(mesh(g, plastic(color), 0, 0.31, 0));
}

/** A sword at the hip, or a rifle on the shoulder, or a lance - simple sticks held in the hand. */
function stick(len: number, color: string, tip?: string): Group {
  const g = new Group();
  g.add(round(0.03, len, color, 0, 0, 0, 6));
  if (tip) g.add(mesh(new ConeGeometry(0.06, 0.24, 6), plastic(tip), 0, len + 0.1));
  return g;
}

// ------------------------------------------------------- Dušan crowned emperor

/** Skopje, Easter 1346: the procession out of the church, and the crown set on Dušan's head. */
function dusan(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 60, 240);
  light(scene, '#fff3dc', '#8a7a5a', 1.0, 2.2, [24, 40, 30]);
  scene.add(baseplate(220, '#E4CD9E'));
  // A paved square before the church.
  scene.add(slab(26, 16, 0.16, '#A0A5A9', 0, 0, -2));

  // The church: a cross-in-square of striped brick and stone, a high drum and dome, four small domes.
  const church = new Group();
  const W = 11;
  const D = 8;
  const H = 6.4;
  for (let k = 0; k < 16; k++) church.add(box(W, H / 16, D, k % 2 ? '#AA7D55' : '#E4CD9E', 0, (k * H) / 16, 0));
  // A taller central cross arm, its gable toward the square.
  for (let k = 0; k < 4; k++) church.add(box(4.2, 0.4, D + 0.6, k % 2 ? '#AA7D55' : '#E4CD9E', 0, H + k * 0.4, 0));
  church.add(roof(4.4, 0.01, 0.01, '#AA7D55', 0, H + 1.6, 0));
  church.add(round(2.0, 2.4, '#E4CD9E', 0, H + 1.6, 0, 20));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const win = box(0.35, 1.0, 0.1, '#3a3530', Math.cos(a) * 2.0, H + 2.1, Math.sin(a) * 2.0);
    win.rotation.y = -a + Math.PI / 2;
    church.add(win);
  }
  church.add(dome(2.1, '#6C6E68', 0, H + 4.0, 0));
  church.add(mesh(new CylinderGeometry(0.06, 0.06, 1.0, 8), gold(), 0, H + 6.5, 0));
  church.add(box(0.5, 0.08, 0.08, gold(), 0, H + 6.6, 0));
  for (const [x, z] of [[-4, -2.6], [4, -2.6], [-4, 2.6], [4, 2.6]]) {
    church.add(round(0.95, 1.2, '#E4CD9E', x, H, z, 16));
    church.add(dome(1.0, '#6C6E68', x, H + 1.2, z));
  }
  // Doorway and arched windows on the front.
  church.add(box(2.0, 3.0, 0.1, '#3a3530', 0, 0, D / 2 + 0.02));
  church.add(mesh(new CylinderGeometry(1.0, 1.0, 0.1, 20, 1, false, -Math.PI / 2, Math.PI), plastic('#3a3530'), 0, 3.0, D / 2 + 0.02).rotateX(-Math.PI / 2));
  for (const x of [-3.8, -2.2, 2.2, 3.8]) church.add(box(0.5, 1.3, 0.1, '#3a3530', x, 3.4, D / 2 + 0.02));
  church.position.set(0, 0.16, -12);
  scene.add(solid(church, 'church', -W / 2, W / 2, -D / 2, D / 2 + 0.2, 0, 12));
  // A bell tower to one side, and cypresses.
  const tower = new Group();
  for (let k = 0; k < 10; k++) tower.add(box(2, 0.9, 2, k % 2 ? '#AA7D55' : '#E4CD9E', 0, k * 0.9, 0));
  tower.add(box(1.0, 1.2, 2.04, '#3a3530', 0, 6.6, 0), box(2.04, 1.2, 1.0, '#3a3530', 0, 6.6, 0));
  tower.add(mesh(new ConeGeometry(1.5, 1.8, 4), plastic('#6C6E68'), 0, 9.9).rotateY(Math.PI / 4));
  const bell = mesh(new CylinderGeometry(0.2, 0.42, 0.6, 12), gold(), 0, 7.1);
  tower.add(bell);
  tower.position.set(10, 0.16, -10);
  scene.add(solid(tower, 'tower', -1, 1, -1, 1, 0, 11));
  for (const [x, z] of [[-9, -8], [-11, -5], [13, -5]]) {
    const c = new Group();
    c.add(round(0.15, 0.8, '#5c3a21'));
    for (let k = 0; k < 6; k++) c.add(brick(3 - Math.floor(k / 2), 3 - Math.floor(k / 2), 3, k % 2 ? '#4b7a45' : '#A0BCAC').translateY(0.7 + k * 0.48));
    c.position.set(x, 0.16, z);
    scene.add(solid(c, 'cypress', -0.6, 0.6, -0.6, 0.6, 0, 4));
  }

  // The dais, with a red carpet down to it from the church door.
  const daisH = 0.48;
  scene.add(slab(4.4, 3.2, daisH, '#FFFFFF', 0, 0.16, -5.2));
  scene.add(box(1.4, 0.04, 3.6, '#FF698F', 0, 0.16, -7.4));
  const top = 0.16 + daisH;
  const emperor = person(scene, '#FF698F', null, '#FF698F', 0, top, -5.6, 0);
  robe(emperor, '#FF698F');
  cloak(emperor, '#AC78BA', 1.0);
  emperor.group.add(box(0.5, 0.08, 0.3, gold(), 0, 1.0, 0.02));
  const patriarch = person(scene, '#FFFFFF', '#FFFFFF', '#FFFFFF', 1.1, top, -5.4, -Math.PI / 2 + 0.25);
  robe(patriarch, '#FFFFFF');
  patriarch.group.add(box(0.12, 0.6, 0.03, gold(), 0, 0.6, 0.16));
  const theCrown = crown();
  scene.add(theCrown);
  // The empress Jelena, crowned too, beside him.
  const empress = person(scene, '#AC78BA', '#f5c542', '#AC78BA', -1.2, top, -5.5, 0.25);
  robe(empress, '#AC78BA');

  // The procession of clergy coming out of the church door and round to the square's side.
  const priests: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 8; k++) {
    const f = person(scene, k % 3 === 0 ? '#f5c542' : '#FFFFFF', k % 2 ? '#2b2620' : '#FFFFFF', '#FFFFFF', 0, 0.16, -7.8, 0);
    robe(f, k % 3 === 0 ? '#f5c542' : '#FFFFFF');
    if (k % 2 === 0) {
      // A processional cross or censer.
      const c = stick(1.6, '#f5c542');
      c.add(box(0.36, 0.06, 0.06, gold(), 0, 1.4));
      holdUpright(f, c);
    } else f.right.add(mesh(new SphereGeometry(0.08, 8, 6), gold(), 0.07, -0.55, 0.05));
    priests.push({ f, k });
  }
  // Nobles in two lines with banners; a guard of honour.
  const nobles: { f: Fig; flag?: Group; k: number }[] = [];
  const torsoN = ['#6074A1', '#AA7D55', '#A0BCAC', '#FF698F', '#E4ADC8'];
  for (let k = 0; k < 12; k++) {
    const side = k < 6 ? -1 : 1;
    const x = side * (3.6 + (k % 6) * 1.25);
    const f = person(scene, torsoN[k % 5], k % 3 ? '#6C6E68' : '#AA7D55', '#3a3530', x, 0.16, -4.2 + ((k % 2) * 0.3), side * -0.25);
    cloak(f, k % 2 ? '#FF698F' : '#6074A1', 0.8);
    let flag: Group | undefined;
    if (k % 2 === 0) {
      const fp = flagPole(crossBanner(k % 4 ? '#FF698F' : '#f5c542', 1.0, 0.8, k % 4 ? '#FFFFFF' : '#FF698F'), 2.6, '#AA7D55');
      holdUpright(f, fp);
      flag = fp.children[2] as Group;
    }
    nobles.push({ f, flag, k });
  }
  // The people of Skopje, watching from the front of the square.
  const crowd: { f: Fig; k: number }[] = [];
  const torsoC = ['#E4CD9E', '#AA7D55', '#FFFFFF', '#6074A1', '#A0BCAC', '#FF698F', '#DFEEA5'];
  for (let k = 0; k < 36; k++) {
    const x = -9 + (k % 12) * 1.6 + Math.sin(k * 2.1) * 0.25;
    const z = 1.0 + Math.floor(k / 12) * 1.4 + Math.cos(k) * 0.2;
    const f = person(scene, torsoC[k % 7], k % 4 === 0 ? null : ['#AA7D55', '#FFFFFF', '#2b2620'][k % 3], '#5c3a21', x, 0.16, z, Math.PI + Math.sin(k) * 0.2);
    crowd.push({ f, k });
  }
  const petals = tape(220, ['#FF698F', '#FFFFFF', '#F2CD37', '#E4ADC8']);
  scene.add(petals.mesh);
  const incense = smoke(120, '#f4f1ea', 0.8);
  scene.add(incense.points);

  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  const head = new Vector3(0, top + 1.47, -5.6);
  let showered = false;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The clergy file out of the door, turn and stand in a line along the carpet's sides.
      for (const { f, k } of priests) {
        const start = k * 0.55;
        const side = k % 2 ? 1 : -1;
        const tx = side * (1.2 + Math.floor(k / 2) * 0.75);
        const tz = -7.2 + Math.floor(k / 2) * 0.0;
        const path = (u: number): [number, number] => {
          const a = smooth(start, start + 1.4, u);
          const b = smooth(start + 1.4, start + 3.0, u);
          return [tx * b, -8.4 + (tz + 8.4) * a];
        };
        f.group.visible = t > start - 0.1;
        follow(f, path, t, Math.PI * 0, 0.16, k);
        if (k % 2 === 1) f.right.rotation.x = -0.6 + 0.35 * Math.sin(t * 3 + k);
        else f.right.rotation.x = -0.5;
        if (k % 2 === 1 && Math.random() < 0.1) incense.emit(f.right.localToWorld(new Vector3(0.07, -0.55, 0.05)), 1, new Vector3(0, 0.5, 0), 0.05);
      }
      // The patriarch lifts the crown and sets it on the emperor's head.
      const lift = smooth(5.0, 6.4, t);
      const place = smooth(6.6, 8.2, t);
      patriarch.left.rotation.x = patriarch.right.rotation.x = -1.4 - 1.2 * lift + 0.9 * place;
      const held = new Vector3(0.75, top + 1.2 + 1.2 * lift, -5.45);
      theCrown.position.copy(held).lerp(head, place);
      theCrown.position.y += Math.sin(place * Math.PI) * 0.25;
      emperor.left.rotation.x = -0.25 * (1 - place);
      emperor.group.rotation.y = 0.15 * Math.sin(Math.max(0, t - 9) * 0.6);
      // Then the cheering: hats and arms up, petals thrown, banners dipped and raised, the bell swinging.
      const cheer = smooth(8.4, 9.0, t);
      for (const { f, k } of crowd) {
        const up = cheer * (0.6 + 0.4 * Math.sin(t * 5 + k));
        f.left.rotation.x = -2.6 * up - 0.1;
        f.right.rotation.x = -2.4 * up * (k % 3 ? 1 : 0.6) - 0.1;
        f.group.position.y = 0.16 + cheer * Math.abs(Math.sin(t * 6 + k)) * 0.08;
      }
      for (const { f, flag, k } of nobles) {
        if (flag) {
          flag.rotation.y = Math.sin(t * 2.2 + k) * 0.2;
          f.right.rotation.x = -0.5 - 1.0 * cheer * (0.5 + 0.5 * Math.sin(t * 3 + k));
        } else {
          f.right.rotation.x = -2.5 * cheer;
        }
        steady(f, 0.7);
        f.group.rotation.y = (k < 6 ? 0.25 : -0.25) + 0.3 * smooth(4.5, 5.5, t) * (k < 6 ? 1 : -1);
      }
      if (t > 8.6 && !showered) {
        showered = true;
        petals.emit(new Vector3(0, 5, -1), 200, new Vector3(14, 2, 6), new Vector3(0, 0.5, 0));
      }
      petals.update(t, dt, 0.2);
      incense.update(dt, 3);
      bell.rotation.z = cheer * 0.5 * Math.sin(t * 4);
      const c = smooth(0, 12, t);
      camera.position.set(9 - 10 * c, 5.5 + 1.2 * c, 17 - 4 * c);
      camera.lookAt(-0.5 + 0.5 * c, 3.4 - 0.6 * c, -6);
    },
  };
}

// ------------------------------------------------------- the Battle of Kosovo

/** Kosovo Polje, 15 June 1389, dawn: the two armies drawn up, the Serbian knights moving forward. */
function kosovo(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F8BB3D', 60, 220);
  light(scene, '#ffe8c4', '#6a7a52', 0.95, 2.3, [-40, 18, -10], '#ffd9a0');
  scene.add(baseplate(240, '#DFEEA5'));
  // Low hills around the plain, and poppies and grass tufts.
  for (const [x, z, s] of [[-30, -40, 14], [5, -48, 18], [36, -38, 12], [-40, 10, 10]]) {
    const hill = mesh(new SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0BCAC'), x, 0, z);
    hill.scale.y = 0.35;
    scene.add(hill);
  }
  const flowers = new InstancedMesh(new CylinderGeometry(0.07, 0.07, 0.08, 6), plastic('#FF698F'), 160);
  const m4 = new Matrix4();
  for (let i = 0; i < 160; i++) {
    const x = -24 + ((i * 37) % 48) + Math.sin(i) * 0.6;
    const z = -20 + ((i * 53) % 38) + Math.cos(i * 1.3) * 0.6;
    flowers.setMatrixAt(i, m4.makeTranslation(x, 0.05, z));
  }
  scene.add(flowers);

  // The Ottoman army, far side (z < 0), facing +z: infantry ranks with shields, cavalry on the flanks, tents behind.
  const ottoman: Fig[] = [];
  for (let k = 0; k < 36; k++) {
    const x = -10.5 + (k % 18) * 1.25;
    const z = -13 - Math.floor(k / 18) * 1.3;
    const f = person(scene, k % 2 ? '#FF698F' : '#A0BCAC', '#FFFFFF', '#6C6E68', x, 0, z, 0);
    f.group.add(mesh(new SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#FFFFFF'), 0, 1.5, 0));
    f.left.add(round(0.24, 0.05, '#F2CD37', -0.05, -0.38, 0.12, 14).rotateX(Math.PI / 2));
    holdUpright(f, stick(2.0, '#AA7D55', '#A0A5A9'));
    ottoman.push(f);
  }
  const otFlags: Group[] = [];
  for (const x of [-8, -2, 4, 10]) {
    const fp = flagPole(bands(['#FF698F'], 1.6, 1.0), 4, '#AA7D55');
    fp.position.set(x, 0, -16.5);
    fp.add(mesh(new TorusGeometry(0.22, 0.06, 6, 14, Math.PI * 1.4), plastic('#FFFFFF'), 0.85, 3.45, 0.05));
    scene.add(fp);
    otFlags.push(fp.children[2] as Group);
  }
  for (const x of [-12, -4, 4, 12]) {
    const tent = new Group();
    tent.add(round(1.6, 1.4, '#FFFFFF', 0, 0, 0, 12), mesh(new ConeGeometry(1.8, 1.6, 12), plastic('#FF698F'), 0, 2.2));
    tent.position.set(x, 0, -22);
    scene.add(solid(tent, 'tent', -1.8, 1.8, -1.8, 1.8, 0, 3));
  }
  const otCav: ReturnType<typeof mounted>[] = [];
  for (let k = 0; k < 8; k++) {
    const side = k < 4 ? -1 : 1;
    const h = mounted(scene, k % 2 ? '#AA7D55' : '#FFFFFF', '#A0BCAC', '#FFFFFF', '#6C6E68', '#A0BCAC');
    h.group.position.set(side * (14 + (k % 2) * 1.4), 0, -12 - Math.floor((k % 4) / 2) * 2.4);
    h.rider.right.add(stick(2.2, '#AA7D55', '#A0A5A9').translateY(-0.4).rotateX(0.5));
    otCav.push(h);
  }

  // The Serbian army, near side, facing -z: the armoured knights in front, foot behind, Lazar's banners.
  const knights: { h: ReturnType<typeof mounted>; x: number; z: number; k: number; flag?: Group }[] = [];
  for (let k = 0; k < 16; k++) {
    const x = -10.5 + (k % 8) * 3.0 + (Math.floor(k / 8) ? 1.5 : 0);
    const z = 6 + Math.floor(k / 8) * 2.8;
    const h = mounted(scene, ['#FFFFFF', '#AA7D55', '#6C6E68', '#E4CD9E'][k % 4], '#A0A5A9', '#A0A5A9', '#6C6E68', k % 2 ? '#FF698F' : '#6074A1');
    h.group.position.set(x, 0, z);
    h.group.rotation.y = Math.PI;
    // A horse's coloured caparison, the knight's visor and shield.
    h.group.add(box(0.6, 0.3, 1.2, k % 2 ? '#FF698F' : '#6074A1', 0, 0.75, -0.05));
    h.rider.group.add(box(0.26, 0.08, 0.04, '#3a3530', 0, 1.38, 0.15));
    h.rider.left.add(box(0.06, 0.5, 0.4, k % 2 ? '#FFFFFF' : '#FF698F', -0.1, -0.45, 0.1));
    let flag: Group | undefined;
    if (k % 3 === 0) {
      const fp = flagPole(crossBanner(k % 2 ? '#FF698F' : '#FFFFFF', 0.9, 0.65, k % 2 ? '#FFFFFF' : '#FF698F'), 3.2, '#AA7D55');
      holdUpright(h.rider, fp);
      flag = fp.children[2] as Group;
    } else holdUpright(h.rider, stick(3.0, '#AA7D55', '#A0A5A9'));
    knights.push({ h, x, z, k, flag });
  }
  const foot: { f: Fig; x: number; z: number; k: number }[] = [];
  for (let k = 0; k < 24; k++) {
    const x = -11 + (k % 12) * 2.0;
    const z = 12.5 + Math.floor(k / 12) * 1.3;
    const f = person(scene, k % 2 ? '#FF698F' : '#6074A1', '#A0A5A9', '#3a3530', x, 0, z, Math.PI);
    holdUpright(f, stick(2.2, '#AA7D55', '#A0A5A9'));
    foot.push({ f, x, z, k });
  }
  // Prince Lazar under his great banner, on a white horse, between knights and foot.
  const lazar = mounted(scene, '#FFFFFF', '#FF698F', '#f5c542', '#6C6E68', '#f5c542');
  lazar.group.position.set(0, 0, 11);
  lazar.group.rotation.y = Math.PI;
  cloak(lazar.rider, '#FF698F', 0.6);
  const great = flagPole(crossBanner('#FF698F', 1.6, 1.2), 4.5, '#AA7D55');
  great.position.set(1.0, 0, 11.4);
  scene.add(great);
  const greatFlag = great.children[2] as Group;

  const dust = smoke(500, '#E4CD9E', 1.1);
  scene.add(dust.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The knights walk, trot, then canter forward a dozen studs and draw up again - well short of the enemy line.
      for (const { h, x, z, k, flag } of knights) {
        const s0 = 2.0 + (k % 8) * 0.12;
        const adv = smooth(s0, s0 + 7.5, t);
        const zz = z - 9 * adv;
        const speed = Math.min(1, 1.6 * Math.sin(Math.PI * adv));
        h.group.position.set(x, Math.abs(Math.sin(t * 9 + k)) * 0.08 * speed, zz);
        gallop(h, t, speed, k, 9);
        if (flag) flag.rotation.y = Math.sin(t * 2.6 + k) * 0.25;
        if (speed > 0.3 && Math.random() < 0.18) dust.emit(new Vector3(x, 0.2, zz + 1.2), 2, new Vector3(0, 0.5, 0.8), 0.6);
      }
      for (const { f, x, z, k } of foot) {
        const adv = smooth(3.0, 11, t) * 3.0;
        follow(f, (u) => [x, z - smooth(3.0, 11, u) * 3.0], t, Math.PI, 0, k);
        f.right.rotation.x = -0.5;
        void adv;
      }
      lazar.group.position.z = 11 - 2.5 * smooth(2.5, 9, t);
      gallop(lazar, t, 0.4 * Math.sin(Math.PI * smooth(2.5, 9, t)), 0, 6);
      great.position.z = 11.4 - 2.5 * smooth(2.5, 9, t);
      greatFlag.rotation.y = Math.sin(t * 2) * 0.2;
      lazar.rider.right.rotation.x = -2.4 * smooth(1.0, 1.8, t) * (1 - smooth(9, 10, t)) - 0.3;
      // The Ottoman line holds; its flank cavalry wheel out a little; shields come up.
      ottoman.forEach((f, k) => {
        f.left.rotation.x = -0.9 * smooth(5, 6, t) - 0.2;
        f.group.position.y = 0;
        f.right.rotation.x = -0.5 + 0.05 * Math.sin(t * 2 + k);
      });
      otCav.forEach((h, k) => {
        const side = k < 4 ? -1 : 1;
        const a = smooth(4 + k * 0.2, 10, t);
        h.group.position.x = side * (14 + (k % 2) * 1.4 + 3 * a);
        h.group.rotation.y = side * 0.5 * Math.sin(Math.PI * a);
        gallop(h, t, 0.6 * Math.sin(Math.PI * a), k, 9);
      });
      otFlags.forEach((f, k) => (f.rotation.y = Math.sin(t * 2.3 + k) * 0.22));
      dust.update(dt, 4);
      const c = smooth(0, 12, t);
      camera.position.set(30 - 6 * c, 12 - 2 * c, 10 - 8 * c);
      camera.lookAt(-1, 1.2, -1.5 - 2 * c);
    },
  };
}

// ------------------------------------------------- the First Serbian Uprising

/** Orašac, February 1804: the notables gathered in a snowy wood choose Karađorđe to lead them. */
function orasac(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#A0A5A9', '#E8EDF2', 30, 140);
  light(scene, '#eef3ff', '#9aa2ac', 1.4, 1.2, [20, 30, 25], '#f2f4ff');
  scene.add(baseplate(200, '#FFFFFF'));
  // The wood: snowy firs all round the glade.
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + Math.sin(k * 3.1) * 0.1;
    const r = 11 + ((k * 7) % 5) * 1.3;
    if (Math.sin(a) > 0.55 && r < 15) continue; // keep the camera's side open
    const f = fir(0.9 + ((k * 3) % 4) * 0.15, true);
    f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 2);
    scene.add(f);
  }
  // A log to stand on, a campfire with its glow.
  const stump = round(0.55, 0.5, '#AA7D55', 0, 0, -2.6, 14);
  scene.add(solid(stump, 'stump', -0.55, 0.55, -0.55, 0.55, -0.25, 0.25));
  scene.add(round(0.45, 0.04, '#E4CD9E', 0, 0.5, -2.6, 14));
  const fire = new Group();
  for (let k = 0; k < 5; k++) fire.add(box(0.14, 0.14, 1.1, '#5c3a21', 0, 0.07, 0).rotateY((k / 5) * Math.PI));
  const flame = mesh(new ConeGeometry(0.35, 0.9, 8), glow('#F8BB3D'), 0, 0.6, 0);
  const flame2 = mesh(new ConeGeometry(0.2, 0.6, 8), glow('#FFF4C2'), 0, 0.5, 0);
  fire.add(flame, flame2);
  fire.position.set(2.6, 0, 0.6);
  scene.add(solid(fire, 'fire', -0.6, 0.6, -0.6, 0.6, 0, 1));
  const fireLight = new PointLight('#ffb46b', 6, 12, 1.6);
  fireLight.position.set(2.6, 1.2, 0.6);
  scene.add(fireLight);
  const fumes = smoke(120, '#d8d8d8', 1.0);
  scene.add(fumes.points);

  // Karađorđe, in a dark coat and fur cap, at first one among them.
  const kara = person(scene, '#3a3530', '#2b2620', '#5c3a21', 1.0, 0, -0.8, Math.PI);
  kara.group.add(box(0.48, 0.12, 0.27, '#FF698F', 0, 0.62, 0));
  const bearer = person(scene, '#FFFFFF', '#2b2620', '#AA7D55', -1.3, 0, -3.0, 0.3);
  const banner = flagPole(crossBanner('#FF698F', 1.4, 1.0), 3.0, '#AA7D55');
  holdUpright(bearer, banner);
  const bannerFlag = banner.children[2] as Group;
  banner.scale.setScalar(0.001);
  // The notables, priests and haiduks in a ring.
  const ring: { f: Fig; a: number; k: number }[] = [];
  const torsos = ['#AA7D55', '#E4CD9E', '#FFFFFF', '#6C6E68', '#5c3a21', '#6074A1'];
  for (let k = 0; k < 24; k++) {
    // An arc round the back and sides of the glade, open toward the fire and the onlooker.
    const a = Math.PI * 0.92 + (k / 23) * Math.PI * 1.16;
    const r = 3.6 + (k % 2) * 1.2;
    const x = Math.cos(a) * r * 1.25;
    const z = -3.4 + Math.sin(a) * r * 0.8;
    const ry = Math.atan2(0 - x, -2.6 - z);
    const priest = k % 7 === 3;
    const f = person(scene, priest ? '#2b2620' : torsos[k % 6], priest ? '#2b2620' : k % 3 ? '#2b2620' : '#AA7D55', priest ? '#2b2620' : '#5c3a21', x, 0, z, ry);
    if (priest) robe(f, '#2b2620');
    if (k % 4 === 1) holdUpright(f, stick(1.8, '#5c3a21', '#6C6E68'));
    ring.push({ f, a, k });
  }
  const snow = snowfall(500, 30, 14);
  scene.add(snow.points);
  const hats = tape(80, ['#2b2620', '#AA7D55']);
  scene.add(hats.mesh);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 400);
  let thrown = false;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      snow.update(t, dt);
      flame.scale.set(1 + 0.15 * Math.sin(t * 13), 1 + 0.25 * Math.sin(t * 9), 1);
      flame2.scale.y = 1 + 0.3 * Math.sin(t * 11 + 1);
      fireLight.intensity = 5 + Math.sin(t * 17) * 1.2;
      if (Math.random() < 0.3) fumes.emit(new Vector3(2.6, 1.1, 0.6), 1, new Vector3(0.2, 0.9, 0), 0.2);
      fumes.update(dt, 4);
      // They talk: heads turn, hands gesture. Then they turn to him, and he climbs onto the stump.
      const toHim = smooth(3.0, 4.2, t);
      for (const { f, k } of ring) {
        const x = f.group.position.x;
        const z = f.group.position.z;
        const at = Math.atan2(kara.group.position.x - x, kara.group.position.z - z);
        f.group.rotation.y = at + (1 - toHim) * 0.5 * Math.sin(t * 0.8 + k);
        f.left.rotation.x = -0.3 - (1 - toHim) * 0.5 * Math.max(0, Math.sin(t * 2.2 + k * 1.7));
        const cheer = smooth(8.0, 8.6, t);
        f.right.rotation.x = -2.6 * cheer * (0.7 + 0.3 * Math.sin(t * 5 + k)) - 0.2;
        f.left.rotation.x -= 2.2 * cheer;
        f.group.position.y = cheer * Math.abs(Math.sin(t * 6 + k)) * 0.1;
        steady(f, 0.8);
      }
      // Karađorđe walks to the stump, steps up and turns to face them all.
      const up = smooth(5.5, 5.9, t);
      follow(kara, (u) => [1.0 - smooth(4.3, 5.8, u), -0.8 - 1.8 * smooth(4.3, 5.8, u)], t, t < 5 ? Math.PI : 0, 0.54 * up, 0);
      kara.right.rotation.x = -2.8 * smooth(7.0, 7.6, t);
      // The banner goes up beside him.
      banner.scale.setScalar(Math.max(0.001, smooth(6.6, 7.4, t)));
      bearer.right.rotation.x = -0.5 - 1.6 * smooth(6.6, 7.4, t);
      steady(bearer, 1);
      bannerFlag.rotation.y = Math.sin(t * 2.4) * 0.25;
      if (t > 8.2 && !thrown) {
        thrown = true;
        hats.emit(new Vector3(0, 2.2, -1.8), 60, new Vector3(7, 0.4, 5), new Vector3(0, 5, 0));
      }
      hats.update(t, dt);
      const c = smooth(0, 12, t);
      camera.position.set(-3 + 6 * c, 4.2 - 0.6 * c, 12 - 3 * c);
      camera.lookAt(0, 1.6 + 0.4 * up, -3.0);
    },
  };
}

// ------------------------------------------------ the Second Serbian Uprising

/** Takovo, Palm Sunday 1815: Miloš Obrenović raises the banner under the oak by the wooden church. */
function takovo(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 220);
  light(scene, '#eaf2ff', '#6a7a52', 1.05, 2.1, [30, 45, 30]);
  scene.add(baseplate(220, '#DFEEA5'));
  for (const [x, z, s] of [[-35, -45, 16], [10, -55, 22], [40, -40, 14]]) {
    const hill = mesh(new SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0BCAC'), x, 0, z);
    hill.scale.y = 0.45;
    scene.add(hill);
  }
  // The great oak (the Takovo grm): a thick trunk, boughs and a broad crown of green bricks.
  const oak = new Group();
  oak.add(round(0.7, 4.4, '#5c3a21', 0, 0, 0, 14), round(0.95, 0.6, '#5c3a21', 0, 0, 0, 14));
  for (const [a, l] of [[0.5, 3], [2.4, 2.6], [4.1, 3.2]]) {
    const bough = box(0.5, 0.5, l, '#5c3a21', 0, 0, 0);
    bough.position.set(Math.cos(a) * l * 0.4, 3.9, Math.sin(a) * l * 0.4);
    bough.rotation.y = -a + Math.PI / 2;
    bough.rotation.x = -0.35;
    oak.add(bough);
  }
  const greens = ['#4b8a3c', '#A0BCAC', '#DFEEA5', '#5a9a44'];
  // A rounded crown: wide, loose courses low down, narrowing to the top.
  let n = 0;
  for (let layer = 0; layer < 6; layer++) {
    const count = layer === 5 ? 1 : 7 - layer;
    const r = layer === 5 ? 0 : 2.6 - layer * 0.45;
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2 + layer * 0.7;
      const size = 6 - Math.floor(layer / 2);
      const b = brick(size, size, 3, greens[n++ % 4]);
      b.position.set(Math.cos(a) * r, 3.9 + layer * 0.48, Math.sin(a) * r);
      b.rotation.y = a;
      oak.add(b);
    }
  }
  oak.position.set(-3.5, 0, -6.5);
  scene.add(solid(oak, 'oak', -1, 1, -1, 1, 0, 8));
  // The little wooden church behind, with its shingle roof and bell frame.
  const church = new Group();
  church.add(box(4.6, 2.8, 3.2, '#AA7D55', 0, 0, 0));
  for (let k = 0; k < 5; k++) church.add(box(4.62, 0.08, 3.22, '#5c3a21', 0, 0.5 + k * 0.5, 0));
  church.add(roof(5.2, 3.8, 2.0, '#6C6E68', 0, 2.8, 0));
  church.add(box(1.0, 1.7, 0.1, '#3a3530', 0, 0, 1.62));
  church.add(round(0.06, 1.0, '#f5c542', 0, 4.8, 0, 6), box(0.5, 0.06, 0.06, '#f5c542', 0, 5.5, 0));
  church.position.set(4.5, 0, -10);
  church.rotation.y = -0.3;
  scene.add(solid(church, 'church', -2.6, 2.6, -1.8, 1.8, 0, 5));
  for (const [x, z] of [[12, -8], [-12, -9], [14, -2], [-14, -3]]) scene.add(tree(1.2).translateX(x).translateZ(z));
  // A wattle fence and a tethered horse.
  for (let k = 0; k < 10; k++) scene.add(box(0.12, 0.9, 0.12, '#5c3a21', 8 + k * 0.7, 0, -4.5));
  scene.add(box(6.4, 0.1, 0.06, '#AA7D55', 11.15, 0.6, -4.5), box(6.4, 0.1, 0.06, '#AA7D55', 11.15, 0.3, -4.5));
  const steed = horse('#AA7D55', '#3a3530', '#FF698F');
  steed.group.position.set(10, 0, -3.0);
  steed.group.rotation.y = -Math.PI / 2 + 0.2;
  scene.add(steed.group);

  // Miloš under the oak, in his red jacket and turban-like cap, with the banner.
  const milos = person(scene, '#FF698F', '#2b2620', '#2b2620', -1.6, 0, -4.4, 0.2);
  milos.group.add(box(0.48, 0.12, 0.27, '#f5c542', 0, 0.62, 0));
  cloak(milos, '#6074A1', 0.7);
  const flag = flagPole(crossBanner('#FF698F', 1.6, 1.1), 3.0, '#AA7D55');
  holdUpright(milos, flag);
  const milosFlag = flag.children[2] as Group;
  // A priest beside him with a cross.
  const priest = person(scene, '#2b2620', '#2b2620', '#2b2620', -3.0, 0, -4.0, 0.3);
  robe(priest, '#2b2620');
  const pc = stick(1.5, '#f5c542');
  pc.add(box(0.36, 0.06, 0.06, gold(), 0, 1.3));
  holdUpright(priest, pc);
  // The crowd of villagers with palm (willow) branches, haiduks with long rifles.
  const crowd: { f: Fig; x: number; z: number; k: number }[] = [];
  const torsos = ['#FFFFFF', '#E4CD9E', '#AA7D55', '#6074A1', '#FFFFFF', '#A0BCAC'];
  for (let k = 0; k < 42; k++) {
    const row = Math.floor(k / 14);
    const x = -9 + (k % 14) * 1.35 + (row % 2) * 0.6 + Math.sin(k * 2.7) * 0.2;
    const z = 0.2 + row * 1.5 + Math.cos(k * 1.3) * 0.2;
    const f = person(scene, torsos[k % 6], k % 3 ? '#2b2620' : null, k % 2 ? '#FFFFFF' : '#5c3a21', x, 0, z, Math.atan2(-1.6 - x, -4.4 - z));
    if (k % 3 === 1) {
      // A willow branch for Palm Sunday.
      const br = stick(0.9, '#5c3a21');
      for (let j = 0; j < 4; j++) br.add(box(0.06, 0.3, 0.14, '#DFEEA5', (j % 2 ? 0.08 : -0.08), 0.5 + j * 0.15, 0));
      f.left.add(br.translateY(-0.4).rotateX(0.4));
    }
    if (k % 5 === 2) holdUpright(f, stick(1.9, '#5c3a21', '#6C6E68'));
    crowd.push({ f, x, z, k });
  }
  const leaves = tape(150, ['#DFEEA5', '#A0BCAC', '#FFFFFF']);
  scene.add(leaves.mesh);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  let thrown = false;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // Miloš steps forward from under the oak and lifts the banner high.
      follow(milos, (u) => [-1.6 + 0.8 * smooth(1.5, 3.2, u), -4.4 + 1.4 * smooth(1.5, 3.2, u)], t, 0.1, 0, 0);
      const raise = smooth(4.5, 5.6, t);
      milos.right.rotation.x = -0.5 - 1.9 * raise;
      steady(milos, 1);
      milos.left.rotation.x = -1.2 * smooth(3.5, 4.2, t) * (1 - raise) - 0.1;
      milosFlag.rotation.y = Math.sin(t * 2.6) * 0.3;
      priest.right.rotation.x = -0.5 - 0.6 * smooth(3.0, 3.8, t);
      // "Here I am, and here you are - war to the Turks!": the crowd answers.
      const cheer = smooth(5.8, 6.4, t);
      for (const { f, k } of crowd) {
        const up = cheer * (0.6 + 0.4 * Math.sin(t * 5 + k));
        f.right.rotation.x = k % 5 === 2 ? -0.5 - 1.4 * up : -2.6 * up - 0.15;
        f.left.rotation.x = -2.4 * up - 0.15;
        f.group.position.y = cheer * Math.abs(Math.sin(t * 6.5 + k)) * 0.1;
        steady(f, 0.8);
      }
      if (t > 6.2 && !thrown) {
        thrown = true;
        leaves.emit(new Vector3(-1, 2.5, 2.5), 140, new Vector3(16, 1, 5), new Vector3(0, 4, 0));
      }
      leaves.update(t, dt);
      steed.head.rotation.x = 0.3 + 0.2 * Math.sin(t * 1.7);
      steed.tail.rotation.z = Math.sin(t * 3) * 0.3;
      const c = smooth(0, 12, t);
      camera.position.set(6 - 9 * c, 6.5 + 0.5 * c, 11 - 1.5 * c);
      camera.lookAt(-1.5, 2.2, -4);
    },
  };
}

// ---------------------------------------------------------------- Kajmakčalan

/** September 1916: Serbian infantry climb the stepped slopes of Kajmakčalan to the chapel at its top. */
function kajmakcalan(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eaf2ff', '#7a7a6a', 1.0, 2.2, [30, 50, 35]);
  scene.add(baseplate(260, '#A0BCAC'));
  // The mountain: a stepped heightfield, terraces of studded plates, rock grey toward the top.
  const H = 9;
  const height = (x: number, z: number) => {
    const r2 = (x * x) / 160 + ((z + 6) * (z + 6)) / 110;
    const raw = H * Math.exp(-r2);
    return Math.max(0, Math.floor(raw / 0.48) * 0.48);
  };
  const terraces: number[] = [];
  for (let l = 1; l * 0.48 <= H; l++) terraces.push(l * 0.48);
  // Each terrace as a ring of bricks: for each grid cell whose height is >= the level, a column.
  const cell = 1.2;
  const cols: Matrix4[] = [];
  const colColors: string[] = [];
  for (let i = -20; i <= 20; i++) {
    for (let j = -22; j <= 12; j++) {
      const x = i * cell;
      const z = j * cell - 6;
      const h = height(x, z);
      if (h <= 0) continue;
      cols.push(new Matrix4().compose(new Vector3(x, h / 2, z), new Quaternion(), new Vector3(cell, h, cell)));
      colColors.push(h > 6.5 ? '#A0A5A9' : h > 3.5 ? '#6C6E68' : '#A0BCAC');
    }
  }
  const side = new MeshStandardMaterial({ roughness: 0.4 });
  const topMat = new MeshStandardMaterial({ roughness: 0.4, map: studTexture('#FFFFFF', 3) });
  const inst = new InstancedMesh(new BoxGeometry(1, 1, 1), [side, side, topMat, side, side, side], cols.length);
  const cc = new Color();
  cols.forEach((m, k) => {
    inst.setMatrixAt(k, m);
    inst.setColorAt(k, cc.set(colColors[k] === '#A0BCAC' ? '#A0BCAC' : colColors[k]));
  });
  inst.castShadow = inst.receiveShadow = true;
  scene.add(inst);
  const peak = height(0, -6);
  // The little chapel of St Elijah on the summit.
  const chapel = new Group();
  chapel.add(box(1.6, 1.3, 1.2, '#FFFFFF', 0, 0, 0), roof(1.8, 1.4, 0.8, '#FF698F', 0, 1.3, 0));
  chapel.add(box(0.5, 0.8, 0.06, '#3a3530', 0, 0, 0.61));
  chapel.add(box(0.06, 0.6, 0.06, '#f5c542', 0, 2.1, 0), box(0.3, 0.06, 0.06, '#f5c542', 0, 2.5, 0));
  chapel.position.set(-1.2, peak, -7.2);
  scene.add(solid(chapel, 'chapel', -0.9, 0.9, -0.7, 0.7, 0, 2.6));
  const summitFlag = flagPole(bands(['#FF698F', '#6074A1', '#FFFFFF'], 1.6, 1.05), 2.6);
  summitFlag.position.set(0.8, peak, -5.6);
  scene.add(summitFlag);
  const flagCloth = summitFlag.children[2] as Group;
  // Distant ridges of the Macedonian front.
  scene.add(ridge(300, 22, 90, '#A0A5A9', 2), ridge(300, 14, 70, '#A0BCAC', 5));
  // The infantry: three files climbing up the near slope on zig-zag paths.
  const soldiers: { f: Fig; path: (u: number) => [number, number]; k: number; delay: number }[] = [];
  const files = [
    [[-9, 12], [-4, 6], [-6, 1], [-2, -3], [-0.6, -5.4]],
    [[2, 13], [5, 7], [2, 2], [3, -2], [0.4, -4.8]],
    [[11, 9], [8, 4], [6, 0], [2.6, -3.4], [1.6, -5.0]],
  ];
  const along = (pts: number[][], s: number): [number, number] => {
    const seg = pts.length - 1;
    const p = Math.min(seg - 1e-6, s * seg);
    const i = Math.max(0, Math.floor(p));
    const f = p - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
  };
  for (let k = 0; k < 27; k++) {
    const file = files[k % 3];
    const n = Math.floor(k / 3);
    const delay = n * 0.07;
    // Each man a little further down the path than the one in front; below the start the path runs on downhill.
    const path = (u: number): [number, number] => along(file, smooth(0.5, 11, u) - delay);
    const f = person(scene, '#A0BCAC', '#A0BCAC', '#6C6E68', 0, 0, 0, Math.PI);
    f.group.add(box(0.4, 0.4, 0.18, '#AA7D55', 0, 0.72, -0.2));
    const rifle = stick(1.4, '#5c3a21', '#A0A5A9');
    f.right.add(rifle.translateY(-0.4).rotateX(0.6));
    if (n === 0 && k === 1) {
      const fp = flagPole(bands(['#FF698F', '#6074A1', '#FFFFFF'], 0.9, 0.6), 2.2, '#AA7D55');
      f.left.add(fp.translateY(-0.4).rotateX(0.5));
    }
    soldiers.push({ f, path, k, delay });
  }
  // Field guns at the foot, firing at the far slopes (shells burst well away from the climbing men).
  const guns: Group[] = [];
  for (const x of [-16, 16]) {
    const g = new Group();
    g.add(box(1.4, 0.2, 0.5, '#6C6E68', -0.3, 0.4, 0));
    for (const z of [-0.35, 0.35]) g.add(mesh(new TorusGeometry(0.36, 0.07, 6, 14), plastic('#5c3a21'), 0, 0.42, z));
    const barrel = mesh(new CylinderGeometry(0.08, 0.1, 1.5, 10), plastic('#3a3530'), 0.6, 0.9, 0);
    barrel.rotation.z = -Math.PI / 2 + 0.5;
    g.add(barrel);
    g.position.set(x, 0, 16);
    g.rotation.y = -Math.PI / 2;
    scene.add(solid(g, 'gun', -1, 1.4, -0.5, 0.5, 0, 1.2));
    for (const dx of [-1.2, 1.2]) person(scene, '#A0BCAC', '#A0BCAC', '#6C6E68', x + dx, 0, 17.3, Math.PI);
    guns.push(g);
  }
  const shellSmoke = smoke(400, '#E4E4E4', 2.4);
  const muzzle = smoke(80, '#ffffff', 1.2);
  scene.add(shellSmoke.points, muzzle.points);
  const bursts = [[-14, -16], [12, -18], [-18, -10], [16, -8], [-6, -22], [8, -24]];
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 13,
    update(t, dt) {
      for (const { f, path, k } of soldiers) {
        const [x, z] = path(t);
        const y = height(x, z);
        follow(f, path, t, Math.PI, y, k);
        f.group.position.y = y + (f.group.position.y - y);
        f.left.rotation.x = k === 1 ? -0.6 - 2.0 * smooth(10.5, 11.3, t) : -0.3 + 0.3 * Math.sin(t * 6 + k);
      }
      summitFlag.scale.y = Math.max(0.001, smooth(11.2, 12.2, t));
      flagCloth.rotation.y = Math.sin(t * 2.4) * 0.25;
      guns.forEach((g, k) => {
        const period = 2.6;
        const ph = (t + k * 1.3) % period;
        if (ph < dt) muzzle.emit(g.localToWorld(new Vector3(1.3, 1.5, 0)), 10, new Vector3(0, 0.6, -0.8), 0.3);
        g.position.z = 16 + 0.15 * Math.exp(-ph * 6);
      });
      bursts.forEach(([x, z], k) => {
        const ph = (t + k * 0.9) % 3.2;
        if (ph < dt && t < 10.5) shellSmoke.emit(new Vector3(x, height(x, z) + 0.4, z), 26, new Vector3(0, 1.4, 0), 1.6);
      });
      shellSmoke.update(dt, 5);
      muzzle.update(dt, 2);
      const c = smooth(0, 13, t);
      camera.position.set(-14 + 20 * c, 9 + 5 * c, 30 - 8 * c);
      camera.lookAt(0, 3 + 2.5 * c, -2 - 2 * c);
    },
  };
}

// --------------------------------------------------- the Bulldozer Revolution

/** A bulldozer facing -z: yellow body and cab on tracks, its blade in front. */
function bulldozer() {
  const g = new Group();
  const yellow = plastic('#F2CD37');
  const black = plastic('#3a3530');
  for (const x of [-1.05, 1.05]) {
    g.add(box(0.6, 0.7, 3.6, black, x, 0, 0));
    for (let k = 0; k < 5; k++) g.add(mesh(new CylinderGeometry(0.28, 0.28, 0.64, 12), plastic('#6C6E68'), x, 0.35, -1.4 + k * 0.7).rotateZ(Math.PI / 2));
  }
  g.add(box(1.6, 0.9, 3.2, yellow, 0, 0.6, 0.1));
  g.add(box(1.5, 1.2, 1.3, yellow, 0, 1.5, 0.9), box(1.4, 0.7, 1.32, plastic('#9FC3E9'), 0, 1.85, 0.9), box(1.6, 0.1, 1.4, yellow, 0, 2.7, 0.9));
  g.add(round(0.1, 0.9, black, 0.5, 1.5, -0.9, 8));
  // The blade, on arms.
  const blade = new Group();
  blade.add(box(3.0, 1.1, 0.2, yellow, 0, 0, 0), box(3.0, 0.12, 0.24, '#6C6E68', 0, 0, 0));
  for (const x of [-0.9, 0.9]) blade.add(box(0.16, 0.16, 1.3, yellow, x, 0.5, 0.7));
  blade.position.set(0, 0.15, -2.2);
  g.add(blade);
  const driver = figure('#6074A1', '#FFFFFF', '#3a3530');
  driver.group.position.set(0, 1.1, 0.8);
  driver.group.rotation.y = Math.PI;
  for (const m of driver.group.children.slice(0, 3)) m.visible = false;
  g.add(driver.group);
  solid(g, 'bulldozer', -1.5, 1.5, -2.4, 1.9, 0, 2.8);
  return { group: g, blade, driver };
}

/** Belgrade, 5 October 2000: the crowd before the Assembly, and the bulldozer rolling up through it. */
function bulldozerRevolution(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6F1E8', 60, 220);
  light(scene, '#eef3ff', '#7a7a7a', 1.0, 2.0, [-25, 40, 30]);
  scene.add(baseplate(220, '#6C6E68'));
  scene.add(slab(40, 30, 0.16, '#A0A5A9', 0, 0, 4));
  // The National Assembly: a long stone front, a columned portico up wide steps, a green copper dome.
  const hall = new Group();
  hall.add(box(30, 6, 7, '#E4CD9E', 0, 0, 0));
  hall.add(box(30.4, 0.5, 7.4, '#FFFFFF', 0, 6, 0));
  for (let k = 0; k < 3; k++) hall.add(box(10 - k * 1.2, 0.3, 2.4 - k * 0.6, '#FFFFFF', 0, k * 0.3, 4.6 - k * 0.3));
  for (let k = 0; k < 6; k++) hall.add(round(0.28, 5.0, '#FFFFFF', -3.75 + k * 1.5, 0.9, 4.2, 12));
  hall.add(box(9, 0.6, 1.4, '#FFFFFF', 0, 5.9, 4.2), roof(9.4, 1.6, 1.2, '#E4CD9E', 0, 6.5, 4.2));
  hall.add(box(8.4, 0.08, 0.1, '#3a3530', 0, 0.9, 3.55));
  const wins: Mesh[] = [];
  for (const x of [-13, -11, -9, -7, 7, 9, 11, 13]) for (const y of [1.5, 3.8]) {
    const w = box(0.9, 1.4, 0.1, '#6074A1', x, y, 3.52);
    hall.add(w);
    wins.push(w);
  }
  hall.add(round(3.2, 2.0, '#E4CD9E', 0, 6.5, -0.5, 24), round(3.4, 0.3, '#FFFFFF', 0, 8.5, -0.5, 24));
  hall.add(dome(3.2, '#ADC3C0', 0, 8.8, -0.5));
  hall.add(round(0.5, 1.2, '#ADC3C0', 0, 11.8, -0.5, 12));
  // Two bronze horse statues by the entrance.
  for (const x of [-7, 7]) {
    hall.add(box(1.6, 1.4, 1.6, '#FFFFFF', x, 0, 5));
    const h = horse('#6C6E68', '#6C6E68', '#6C6E68');
    h.group.position.set(x, 1.4, 5);
    h.legs[0].rotation.x = -0.9;
    h.legs[1].rotation.x = -0.7;
    h.group.rotation.x = -0.25;
    h.group.rotation.y = x < 0 ? 0.4 : -0.4;
    hall.add(h.group);
  }
  hall.position.set(0, 0.16, -8);
  scene.add(solid(hall, 'assembly', -15, 15, -3.5, 6, 0, 13));
  // Trees and lamp posts along the square's sides.
  for (const x of [-18, 18]) for (const z of [-2, 4, 10]) scene.add(tree(1.3).translateX(x).translateZ(z));

  // The crowd: hundreds of thousands, here a few hundred bricks' worth, leaving a lane for the bulldozer.
  const crowd: { f: Fig; k: number }[] = [];
  const torsos = ['#6074A1', '#FFFFFF', '#A0A5A9', '#3a3530', '#FF698F', '#E4CD9E', '#A0BCAC', '#AA7D55'];
  let k = 0;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 22; col++) {
      const x = -15 + col * 1.4 + (row % 2) * 0.7 + Math.sin(col * 3.1 + row) * 0.2;
      const z = -1.4 + row * 1.5 + Math.cos(col * 1.7 + row) * 0.2;
      if (Math.abs(x) < 2.6 && z > -0.2) continue;
      if (Math.abs(x) < 5.2 && z < 1.0) continue; // the steps
      const f = person(scene, torsos[k % 8], k % 4 === 0 ? '#3a3530' : null, k % 3 ? '#6074A1' : '#3a3530', x, 0.16, z, Math.PI + Math.sin(k) * 0.4);
      if (k % 7 === 3) {
        const fp = flagPole(bands(['#FF698F', '#6074A1', '#FFFFFF'], 1.0, 0.66), 2.0, '#d6d6d6');
        holdUpright(f, fp);
        f.group.userData.flag = fp.children[2];
      } else if (k % 11 === 5) {
        // A placard (blank but for a stripe: no words).
        const sign = new Group();
        sign.add(round(0.03, 1.4, '#AA7D55', 0, 0, 0, 6), box(0.9, 0.6, 0.04, '#FFFFFF', 0, 1.3, 0), box(0.7, 0.1, 0.05, '#FF698F', 0, 1.6, 0));
        holdUpright(f, sign);
      }
      crowd.push({ f, k });
      k++;
    }
  }
  // People up on the portico and steps, already in.
  for (let j = 0; j < 8; j++) {
    const f = person(scene, torsos[j % 8], null, '#6074A1', -3.4 + j * 0.95, 1.06, -3.4, 0);
    f.group.position.y = 0.16 + 0.9;
    crowd.push({ f, k: k++ });
  }
  const dozer = bulldozer();
  dozer.group.position.set(0, 0.16, 20);
  scene.add(dozer.group);
  const fumes = smoke(260, '#d0d0d0', 2.2);
  const exhaust = smoke(80, '#6C6E68', 0.8);
  scene.add(fumes.points, exhaust.points);
  const paper = tape(260, ['#FFFFFF', '#FF698F', '#6074A1']);
  scene.add(paper.mesh);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The bulldozer grinds up the lane, slowly, and stops short of the steps.
      const s = smooth(0.5, 10.5, t);
      const z = 20 - 13 * s;
      dozer.group.position.z = z;
      dozer.group.position.y = 0.16 + 0.02 * Math.sin(t * 25) * (s < 1 ? 1 : 0);
      dozer.blade.position.y = 0.15 + 0.5 * smooth(9.5, 11, t);
      if (Math.random() < 0.5) exhaust.emit(new Vector3(0.5, 2.6, z - 0.9), 1, new Vector3(0, 1.2, 0.3), 0.1);
      exhaust.update(dt, 2);
      // Smoke from the building's windows (paper and furniture set alight inside), drifting off.
      if (t > 6 && Math.random() < 0.3) fumes.emit(new Vector3(-11 + Math.random() * 4, 4.2, -4.3), 2, new Vector3(1.0, 1.2, 0.3), 0.8);
      if (t > 7.5 && Math.random() < 0.25) fumes.emit(new Vector3(9 + Math.random() * 3, 2.2, -4.3), 2, new Vector3(1.0, 1.2, 0.3), 0.8);
      fumes.update(dt, 5);
      if (t > 5 && Math.random() < 0.3) paper.emit(new Vector3(Math.random() < 0.5 ? -11 : 10, 4.5, -4.2), 4, new Vector3(2, 1, 0.3), new Vector3(0.5, 1, 2));
      paper.update(t, dt, 0.2);
      for (const { f, k: j } of crowd) {
        const jump = Math.max(0, Math.sin(t * 5.5 + j * 1.3));
        const near = Math.abs(f.group.position.x) < 4.5 && Math.abs(f.group.position.z - z) < 3 ? 1 : 0.5;
        f.left.rotation.x = -2.4 * (0.6 + 0.4 * Math.sin(t * 4 + j)) * near - 0.2;
        if (!f.group.userData.flag) f.right.rotation.x = -2.6 * (0.5 + 0.5 * Math.sin(t * 3.3 + j * 2)) - 0.1;
        else {
          f.right.rotation.x = -0.6 - 0.8 * (0.5 + 0.5 * Math.sin(t * 2.5 + j));
          (f.group.userData.flag as Group).rotation.y = Math.sin(t * 3 + j) * 0.3;
        }
        steady(f, 0.8);
        if (f.group.position.y < 0.5) f.group.position.y = 0.16 + jump * 0.12 * (j % 3 ? 1 : 0.4);
        // Those beside the lane turn to watch it pass.
        if (near === 1) f.group.rotation.y = turn(f.group.rotation.y, Math.atan2(-f.group.position.x, z - f.group.position.z), 0.05);
      }
      const c = smooth(0, 12, t);
      camera.position.set(13 - 6 * c, 10 - 2 * c, 30 - 6 * c);
      camera.lookAt(0, 3, 2 - 4 * c);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^dušan crowned emperor$/i, build: dusan, caption: 'Skopje · Easter, 16 April 1346' },
  { test: /^the battle of kosovo$/i, build: kosovo, caption: 'Kosovo Polje · dawn, 15 June 1389' },
  { test: /^the first serbian uprising$/i, build: orasac, caption: 'Orašac · February 1804' },
  { test: /^the second serbian uprising$/i, build: takovo, caption: 'Takovo · Palm Sunday, 23 April 1815' },
  { test: /^kajmakčalan$/i, build: kajmakcalan, caption: 'Kajmakčalan, the Salonika front · September 1916' },
  { test: /^the bulldozer revolution$/i, build: bulldozerRevolution, caption: 'The National Assembly, Belgrade · 5 October 2000' },
];

