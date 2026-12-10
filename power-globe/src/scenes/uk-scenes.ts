import {
  AdditiveBlending,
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
  LineBasicMaterial,
  LineSegments,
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

import { baseplate, brick, figure, mesh, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studTexture, studsOn, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The United Kingdom in toy bricks: Magna Carta at Runnymede, the Globe,
 * the Great Fire of London, the Rocket at Rainhill, the Crystal Palace and
 * the 1953 coronation. The helpers at the top (lights, bricks, walkers,
 * horses, crowds) are shared with germany-scenes.ts.
 */

// ------------------------------------------------------------------ helpers
// (After src/scenes/nations-scenes.ts, whose helpers are not exported.)

export function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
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

export type Mat = Material | string;
export const asMat = (m: Mat) => (typeof m === 'string' ? plastic(m) : m);

/** A plain box of plastic `w` x `h` x `d`, its base at `y`. */
export function box(w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
  return mesh(new BoxGeometry(w, h, d), asMat(m), x, y + h / 2, z);
}

/** A round brick: a cylinder, its base at `y`. */
export function round(r: number, h: number, m: Mat, x = 0, y = 0, z = 0, seg = 18): Mesh {
  return mesh(new CylinderGeometry(r, r, h, seg), asMat(m), x, y + h / 2, z);
}

/** A big slab whose top is studded (ridges, floors, platforms), base at `y`. */
export function slab(w: number, d: number, h: number, color: string, x = 0, y = 0, z = 0): Mesh {
  const side = plastic(color);
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.35 });
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export const UP = new Vector3(0, 1, 0);
/** Stretch a unit-tall mesh (a rod, a pipe) between two points. */
export function span(m: Object3D, a: Vector3, b: Vector3): void {
  const d = b.clone().sub(a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, d.length(), 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}

/** Many small panes (windows, graffiti, lights) as one instanced mesh. */
export class Panes {
  private list: Matrix4[] = [];
  private q = new Quaternion();
  add(x: number, y: number, z: number, w: number, h: number, ry = 0, d = 0.06): this {
    this.q.setFromEuler(new Euler(0, ry, 0));
    this.list.push(new Matrix4().compose(new Vector3(x, y, z), this.q.clone(), new Vector3(w, h, d)));
    return this;
  }
  /** A grid of panes on a face: starting at (x, y, z), `cols` along the face direction `ry`. */
  grid(x: number, y: number, z: number, ry: number, cols: number, rows: number, dx: number, dy: number, w: number, h: number): this {
    const ux = Math.cos(ry);
    const uz = -Math.sin(ry);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) this.add(x + ux * i * dx, y + j * dy, z + uz * i * dx, w, h, ry);
    return this;
  }
  get count() {
    return this.list.length;
  }
  build(mat: Material): InstancedMesh {
    const inst = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, Math.max(1, this.list.length));
    this.list.forEach((m, k) => inst.setMatrixAt(k, m));
    inst.count = this.list.length;
    return inst;
  }
}

/**
 * Mark an object's footprint, a box in its own frame ([x0, x1] x [z0, z1],
 * heights y0..y1), so a dev-time check can make sure nothing in a scene walks,
 * rides or drives through anything else. It changes nothing on screen.
 */
export function solid<T extends Object3D>(o: T, name: string, x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 2): T {
  o.userData.solid = { name, box: [x0, x1, z0, z1, y0, y1] };
  return o;
}

export type Fig = ReturnType<typeof figure>;

/** Ease from angle `a` toward `b` by `w`, the short way round. */
export function turn(a: number, b: number, w: number): number {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * w;
}

/**
 * Put a walker on a path: at `path(t)`, turned the way it is going (back to
 * `rest` when it stands), legs striding with the distance `dist(t)` covered.
 */
export function follow(f: Fig, path: (t: number) => [number, number], t: number, rest: number, y = 0, k = 0, arms = false): number {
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

/**
 * Give a minifig hips: its two legs re-hung from pivots so they can swing.
 * Returns the pivots (also kept on the group, for `walk`).
 */
export function hips(f: Fig): Group[] {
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

export const LEG = 0.52;
/**
 * A minifig walking: legs swing from the hips, arms swing opposite, keyed to
 * the distance it has covered so its feet don't skate. `amp` is the swing
 * (0 standing still). Returns how far to lower the figure so the forward foot
 * stays on the ground.
 */
export function walk(f: Fig, dist: number, k = 0, amp = 0.42, arms = true): number {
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

export function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  solid(f.group, 'figure', -0.22, 0.22, -0.14, 0.14, 0, 1.7);
  return f;
}

/** A point at a minifig's right hand, for things held there. */
export function handPoint(f: Fig, side: 'left' | 'right' = 'right'): Object3D {
  const o = new Object3D();
  o.position.set(side === 'right' ? 0.07 : -0.07, -0.4, 0.04);
  f[side].add(o);
  return o;
}

/** A flag of vertical stripes (tricolours), hoist at x = 0, top edge at y = 0. */
export function tricolour(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const sw = w / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(sw, h, 0.06), plastic(c), sw * (k + 0.5), -h / 2)));
  return g;
}

/** A flag of horizontal stripes, hoist at x = 0, top edge at y = 0. */
export function bands(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const bh = h / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(w, bh, 0.06), plastic(c), w / 2, -bh * (k + 0.5))));
  return g;
}

/** A flag on a pole, the pole's foot at the group's origin. */
export function flagPole(f: Group, h: number, poleColor = '#d6d6d6'): Group {
  const g = new Group();
  g.add(round(0.05, h, poleColor, 0, 0, 0, 8));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#f2cd37'), 0, h + 0.05));
  f.position.set(0.05, h - 0.05, 0);
  g.add(f);
  return g;
}

/** A brick horse, facing +z, with a rider's seat at `seat`. Legs swing for a gallop. */
export function horse(coat: string, mane = '#3a3530', saddle = '#c8102e') {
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
  return { group: g, legs, head, seat: 1.48 - 0.58 };
}

/** A rider on a horse: the minifig's legs hidden in the horse's flanks. */
export function mounted(parent: Object3D, coat: string, torso: string, hat: string | null, legs: string, saddle?: string) {
  const h = horse(coat, undefined, saddle);
  const r = figure(torso, hat, legs);
  r.group.position.y = h.seat;
  h.group.add(r.group);
  parent.add(h.group);
  return { ...h, rider: r };
}

export function gallop(h: { legs: Group[]; head: Group }, t: number, speed: number, k = 0) {
  const a = Math.sin(t * 11 + k) * 0.7 * speed;
  h.legs[0].rotation.x = a;
  h.legs[1].rotation.x = -a * 0.8;
  h.legs[2].rotation.x = -a;
  h.legs[3].rotation.x = a * 0.8;
  h.head.rotation.x = Math.sin(t * 11 + k) * 0.12 * speed;
}

/** A brick tree. */
export function tree(height = 1, greens = ['#3e7a35', '#4b8a3c', '#5a9a44']): Group {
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

/** A pitched roof: a triangular prism along x, `w` long, `d` deep, `h` high, base at y. */
export function roof(w: number, d: number, h: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
  const base = new CylinderGeometry(1, 1, w, 3);
  base.rotateX(-Math.PI / 2); // apex up, axis along z
  base.rotateY(Math.PI / 2); // axis along x
  base.translate(0, 0.5, 0);
  base.scale(1, h / 1.5, d / 1.732);
  const geo = base.toNonIndexed();
  geo.computeVertexNormals();
  return mesh(geo, asMat(m), x, y, z);
}

/** Fireworks: particles burst out in a sphere, slow, droop and fade. */
export function fireworks(count: number, size = 0.45) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3).fill(-999);
  const col = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  const points = new Points(
    geo,
    new PointsMaterial({ size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false })
  );
  points.frustumCulled = false;
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count).fill(-1);
  const c = new Color();
  const v = new Vector3();
  let next = 0;
  const MAX = 2.4;
  return {
    points,
    burst(at: Vector3, n: number, color: string, speed = 6) {
      c.set(color);
      for (let k = 0; k < n; k++) {
        const i = next++ % count;
        v.randomDirection().multiplyScalar(speed * (0.8 + Math.random() * 0.2));
        pos.set([at.x, at.y, at.z], i * 3);
        vel.set([v.x, v.y, v.z], i * 3);
        base.set([c.r, c.g, c.b], i * 3);
        life[i] = 0;
      }
    },
    update(dt: number) {
      const drag = Math.exp(-1.6 * dt);
      for (let i = 0; i < count; i++) {
        if (life[i] < 0) continue;
        life[i] += dt;
        if (life[i] > MAX) {
          life[i] = -1;
          pos[i * 3 + 1] = -999;
          continue;
        }
        vel[i * 3] *= drag;
        vel[i * 3 + 1] = vel[i * 3 + 1] * drag - 1.6 * dt;
        vel[i * 3 + 2] *= drag;
        for (let a = 0; a < 3; a++) pos[i * 3 + a] += vel[i * 3 + a] * dt;
        const f = Math.pow(1 - life[i] / MAX, 1.5) * (0.75 + 0.25 * Math.sin(life[i] * 40 + i));
        for (let a = 0; a < 3; a++) col[i * 3 + a] = base[i * 3 + a] * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

/** Ticker tape and paper: thin strips that flutter and tumble down. */
export function tape(count: number, colors: string[]) {
  const inst = new InstancedMesh(new BoxGeometry(0.06, 0.34, 0.012), new MeshStandardMaterial({ roughness: 0.6, side: DoubleSide }), count);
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
  const hide = () => {
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, m.makeTranslation(0, -999, 0));
  };
  hide();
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
    update(t: number, dt: number) {
      for (let i = 0; i < count; i++) {
        if (life[i] < 0) continue;
        life[i] += dt;
        v[i].multiplyScalar(Math.exp(-2.5 * dt));
        p[i].x += (v[i].x + Math.sin(t * 3 + i) * 0.5) * dt;
        p[i].z += (v[i].z + Math.cos(t * 2.3 + i) * 0.4) * dt;
        p[i].y += (v[i].y - 1.1) * dt;
        if (p[i].y < 0.02) p[i].y = 0.02;
        e.set(spin[i].x * t, spin[i].y * t, spin[i].z * t);
        if (p[i].y <= 0.02) e.set(Math.PI / 2, spin[i].y, 0);
        inst.setMatrixAt(i, m.compose(p[i], q.setFromEuler(e), one));
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}

export const glow = (color: string, extra: object = {}) => new MeshBasicMaterial({ color, ...extra });
export const gold = () => new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.5 });

// ------------------------------------------------------- props and crowd life

/** A barrel: a round brick with two dark hoops, its base at `y`. */
export function barrel(parent: Object3D, x: number, y: number, z: number, r = 0.36, h = 0.85, wood: Mat = '#AA7D55'): void {
  const hoop = plastic('#6C6E68');
  parent.add(solid(round(r, h, wood, x, y, z, 14), 'barrel', -r, r, -r, r, -h / 2, h / 2), round(r + 0.025, 0.07, hoop, x, y + h * 0.2, z, 14), round(r + 0.025, 0.07, hoop, x, y + h * 0.72, z, 14));
}

/** A spoked wheel, its axle along z, centred on the group's origin. */
export function spokedWheel(r: number, color: string, spokes = 6): Group {
  const g = new Group();
  const m = plastic(color);
  g.add(mesh(new TorusGeometry(r - 0.05, 0.06, 6, 18), m));
  for (let k = 0; k < spokes / 2; k++) g.add(mesh(new BoxGeometry(0.06, r * 2 - 0.1, 0.06), m).rotateZ((k * Math.PI * 2) / spokes));
  g.add(mesh(new CylinderGeometry(0.09, 0.09, 0.16, 10), plastic('#6C6E68')).rotateX(Math.PI / 2));
  return g;
}

/** A two-wheeled wooden cart, its bed along z and its shafts forward (+z) for a horse at z = 2.9. */
export function cart(bed = '#AA7D55') {
  const g = new Group();
  g.add(brick(4, 6, 2, bed).translateY(0.55));
  g.add(box(0.1, 0.4, 2.4, bed, -0.78, 0.87, 0), box(0.1, 0.4, 2.4, bed, 0.78, 0.87, 0), box(1.6, 0.4, 0.1, bed, 0, 0.87, -1.18));
  for (const x of [-0.45, 0.45]) g.add(box(0.08, 0.08, 1.9, '#5c3a21', x, 0.66, 2.1));
  const wheels = [-0.92, 0.92].map((x) => {
    const w = spokedWheel(0.55, '#5c3a21');
    w.position.set(x, 0.55, -0.2);
    w.rotation.y = Math.PI / 2;
    g.add(w);
    return w;
  });
  solid(g, 'cart', -1.0, 1.0, -1.25, 3.05, 0, 1.6);
  return { group: g, wheels, bed: 0.87 };
}

/** A field gun on its carriage, the barrel toward +x; `muzzle` sits at the barrel's mouth. */
export function fieldGun(wood = '#AA7D55', bronze = '#6C6E68') {
  const g = new Group();
  g.add(box(1.5, 0.22, 0.5, wood, -0.35, 0.35, 0).rotateZ(-0.18));
  for (const z of [-0.36, 0.36]) {
    const w = spokedWheel(0.42, '#5c3a21');
    w.position.set(0.15, 0.42, z);
    g.add(w);
  }
  const barrel = mesh(new CylinderGeometry(0.11, 0.17, 1.4, 12), plastic(bronze), 0.55, 0.78, 0);
  barrel.rotation.z = -Math.PI / 2 + 0.06;
  g.add(barrel, round(0.19, 0.12, bronze, -0.15, 0.72, 0).rotateZ(Math.PI / 2));
  const muzzle = new Object3D();
  muzzle.position.set(1.3, 0.82, 0);
  g.add(muzzle);
  solid(g, 'gun', -1.1, 1.4, -0.48, 0.48, 0, 1.1);
  return { group: g, muzzle };
}

/** A street lamp on a post, `h` tall; the lantern's material is returned so it can light up. */
export function lampPost(h = 3.2, lantern: Material = glow('#ffe7a8'), post = '#3a3a3c'): Group {
  const g = new Group();
  g.add(round(0.16, 0.3, post, 0, 0, 0, 10), round(0.06, h, post, 0, 0, 0, 8));
  g.add(box(0.34, 0.46, 0.34, lantern, 0, h, 0), box(0.4, 0.06, 0.4, post, 0, h + 0.46, 0));
  g.add(mesh(new ConeGeometry(0.28, 0.3, 4), plastic(post), 0, h + 0.67).rotateY(Math.PI / 4));
  return solid(g, 'lamp post', -0.18, 0.18, -0.18, 0.18, 0, h + 0.8);
}

/** A brick dog, facing +z; its tail and head are returned to animate. */
export function dog(coat = '#E4CD9E', patch = '#AA7D55') {
  const g = new Group();
  const c = plastic(coat);
  g.add(box(0.3, 0.26, 0.7, c, 0, 0.26, 0));
  for (const [x, z] of [[-0.1, 0.25], [0.1, 0.25], [-0.1, -0.25], [0.1, -0.25]]) g.add(box(0.09, 0.26, 0.09, c, x, 0, z));
  const head = new Group();
  head.position.set(0, 0.5, 0.36);
  head.add(box(0.26, 0.24, 0.26, c, 0, -0.08, 0), box(0.16, 0.12, 0.16, patch, 0, -0.08, 0.18), box(0.06, 0.12, 0.08, patch, -0.1, 0.12, -0.04), box(0.06, 0.12, 0.08, patch, 0.1, 0.12, -0.04));
  g.add(head);
  const tail = new Group();
  tail.position.set(0, 0.48, -0.35);
  tail.add(box(0.06, 0.3, 0.06, patch, 0, 0, 0));
  tail.rotation.x = -0.6;
  g.add(tail);
  solid(g, 'dog', -0.16, 0.16, -0.4, 0.55, 0, 0.7);
  return { group: g, head, tail };
}

/** A driver at the wheel of a `car`: seated (legs out of sight under the dash), facing forward, head under the roof. */
export function driverIn(c: Group, f: Fig, y: number): void {
  for (const m of f.group.children.slice(0, 3)) m.visible = false;
  f.group.position.set(-0.4, y, 0);
  f.group.rotation.y = Math.PI / 2;
  c.add(f.group);
}

/** Roll a car's wheels for the distance it has driven forward. */
export function roll(c: Group, dist: number): void {
  for (const w of c.userData.wheels as Group[]) w.rotation.z = -dist / 0.24;
}

/** A small boxy car facing +x (a Model T, a Trabant), with headlamps that can glow. */
export function car(color: string, opts: { len?: number; tall?: number; lamps?: Material; tail?: Material } = {}) {
  const len = opts.len ?? 2.4;
  const tall = opts.tall ?? 0.55;
  const g = new Group();
  const black = plastic('#3a3530');
  const body = plastic(color);
  g.add(box(len, 0.1, 1.1, black, 0, 0.3, 0));
  g.add(box(len * 0.42, 0.42, 0.9, body, len * 0.26, 0.4, 0));
  g.add(box(len * 0.55, 0.45, 1.0, body, -len * 0.2, 0.4, 0));
  g.add(box(len * 0.5, tall, 0.96, plastic('#9FC3E9'), -len * 0.2, 0.85, 0), box(len * 0.55, 0.09, 1.02, body, -len * 0.2, 0.85 + tall, 0));
  for (const x of [-len * 0.46, len * 0.04]) g.add(box(0.08, tall, 1.0, body, x, 0.85, 0));
  // Wheels with a light hub cross, so they can be seen to turn.
  const wheels: Group[] = [];
  const hub = plastic('#A0A5A9');
  for (const x of [-len * 0.32, len * 0.32]) {
    for (const z of [-0.5, 0.5]) {
      const w = new Group();
      w.position.set(x, 0.24, z);
      w.add(mesh(new CylinderGeometry(0.24, 0.24, 0.14, 12), black).rotateX(Math.PI / 2));
      w.add(box(0.36, 0.06, 0.16, hub, 0, -0.03, 0), box(0.06, 0.36, 0.16, hub, 0, -0.18, 0));
      g.add(w);
      wheels.push(w);
    }
  }
  g.userData.wheels = wheels;
  const lamps = opts.lamps ?? glow('#ffe7a8');
  for (const z of [-0.32, 0.32]) g.add(box(0.06, 0.14, 0.18, lamps, len * 0.48, 0.6, z));
  if (opts.tail) for (const z of [-0.36, 0.36]) g.add(box(0.06, 0.1, 0.14, opts.tail, -len * 0.48, 0.55, z));
  return solid(g, 'car', -len / 2, len / 2, -0.56, 0.56, 0, 1.5);
}


// ------------------------------------------------------- more shared helpers

/** A night sky: a glowing LEGO moon (a studded disc) and stars. */
export function nightSky(scene: Scene, top: string, horizon: string, moonAt = new Vector3(-40, 42, -110), fogNear = 50, fogFar = 240): void {
  sky(scene, top, horizon, fogNear, fogFar);
  // Added straight to the scene, so the sky layer (env.ts) sees there is a moon already.
  const moon = mesh(new SphereGeometry(3.2, 20, 14), glow('#f4eed8', { fog: false }));
  moon.position.copy(moonAt);
  moon.castShadow = moon.receiveShadow = false;
  scene.add(moon);
  const n = 260;
  const sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) sp.set([(Math.random() - 0.5) * 380, 28 + Math.random() * 90, moonAt.z - 10 - Math.random() * 30], i * 3);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(sp, 3));
  scene.add(new Points(geo, new PointsMaterial({ color: '#ffffff', size: 0.7, map: softDot(), transparent: true, depthWrite: false, fog: false })));
}

/** Hair for a bare-headed minifig: a cap with a fall at the back (long) or a short crop. */
export function hair(f: Fig, color: string, long = false): Fig {
  const m = plastic(color);
  f.group.add(mesh(new CylinderGeometry(0.17, 0.17, 0.12, 18), m, 0, 1.5, -0.005));
  f.group.add(mesh(new BoxGeometry(0.34, long ? 0.42 : 0.18, 0.1), m, 0, long ? 1.3 : 1.4, -0.12));
  return f;
}

/** A skirt or long coat over a minifig's legs (it hides the stride, so use it on figures that stand). */
export function skirt(f: Fig, color: string, h = 0.6): Fig {
  f.group.add(mesh(new CylinderGeometry(0.2, 0.3, h, 14), plastic(color), 0, 0.64 - h / 2 + 0.02, 0));
  return f;
}

const TORSOS = ['#6074A1', '#AA7D55', '#FF698F', '#DFEEA5', '#36AEBF', '#E4CD9E', '#AC78BA', '#F8BB3D', '#A0BCAC', '#FFFFFF', '#9FC3E9', '#E4ADC8'];
const LEGS = ['#3a3530', '#6074A1', '#6C6E68', '#AA7D55', '#E4CD9E'];
const HATS: (string | null)[] = [null, '#3a3530', '#AA7D55', null, '#6C6E68', null, '#E4CD9E'];

/**
 * A crowd: up to `n` minifigs scattered in the rectangle [x0, x1] x [z0, z1]
 * (not inside `avoid`), at least `gap` apart, each facing `face(x, z)`.
 * Clothes from `torsos` (cycled with a little randomness).
 */
export function crowd(
  parent: Object3D,
  n: number,
  rect: [number, number, number, number],
  face: (x: number, z: number) => number,
  o: { torsos?: string[]; legs?: string[]; hats?: (string | null)[]; gap?: number; avoid?: (x: number, z: number) => boolean; y?: number; seed?: number; women?: number } = {}
): Fig[] {
  const out: Fig[] = [];
  const pts: [number, number][] = [];
  const gap = o.gap ?? 0.62;
  let s = o.seed ?? 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const torsos = o.torsos ?? TORSOS;
  const legs = o.legs ?? LEGS;
  const hats = o.hats ?? HATS;
  for (let tries = 0; tries < n * 30 && out.length < n; tries++) {
    const x = rect[0] + (rect[1] - rect[0]) * rnd();
    const z = rect[2] + (rect[3] - rect[2]) * rnd();
    if (o.avoid?.(x, z)) continue;
    if (pts.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) continue;
    pts.push([x, z]);
    const k = out.length;
    const woman = rnd() < (o.women ?? 0.4);
    const f = person(parent, torsos[(k * 5 + Math.floor(rnd() * 3)) % torsos.length], woman ? null : hats[Math.floor(rnd() * hats.length)], legs[Math.floor(rnd() * legs.length)], x, o.y ?? 0, z, face(x, z) + (rnd() - 0.5) * 0.5);
    if (woman) hair(f, ['#5c3a21', '#3a3530', '#F8BB3D', '#AA7D55'][Math.floor(rnd() * 4)], true);
    f.group.userData.k = k;
    out.push(f);
  }
  return out;
}

/** Arms up and waving (cheering) by `amt` 0..1, each figure on its own beat. */
export function cheer(f: Fig, t: number, amt: number, k = 0): void {
  const w = Math.sin(t * 7 + k * 1.7);
  f.right.rotation.x = -0.1 - amt * (2.6 + 0.25 * w);
  f.left.rotation.x = -0.1 - amt * (k % 2 ? 2.4 - 0.25 * w : 0.3);
  f.right.rotation.z = amt * 0.15 * w;
}

/**
 * A camera that moves through keyframes [time, position, look-at] with eased
 * blends between them.
 */
export function camKeys(camera: PerspectiveCamera, keys: [number, [number, number, number], [number, number, number]][], t: number): void {
  let k = 0;
  while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
  const [t0, p0, l0] = keys[k];
  const [t1, p1, l1] = keys[Math.min(k + 1, keys.length - 1)];
  const u = t1 > t0 ? smooth(t0, t1, t) : 1;
  camera.position.set(p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u);
  camera.lookAt(l0[0] + (l1[0] - l0[0]) * u, l0[1] + (l1[1] - l0[1]) * u, l0[2] + (l1[2] - l0[2]) * u);
}

/** A flag that waves: a row of thin plates rippling from the hoist. Hoist at x = 0, top at y = 0. */
export function wavingFlag(colors: string[], w = 1.6, h = 1.0, horizontal = true) {
  const g = new Group();
  const n = 8;
  const strips: Group[] = [];
  let parent: Object3D = g;
  for (let i = 0; i < n; i++) {
    const s = new Group();
    s.position.x = i === 0 ? 0 : w / n;
    const sw = w / n;
    if (horizontal) {
      const bh = h / colors.length;
      colors.forEach((c, k) => s.add(mesh(new BoxGeometry(sw + 0.01, bh, 0.05), plastic(c), sw / 2, -bh * (k + 0.5))));
    } else {
      const c = colors[Math.min(colors.length - 1, Math.floor((i / n) * colors.length))];
      s.add(mesh(new BoxGeometry(sw + 0.01, h, 0.05), plastic(c), sw / 2, -h / 2));
    }
    parent.add(s);
    strips.push(s);
    parent = s;
  }
  return {
    group: g,
    update(t: number, k = 0, amt = 0.18) {
      strips.forEach((s, i) => (s.rotation.y = i === 0 ? 0 : amt * Math.sin(t * 4 + k - i * 0.8)));
    },
  };
}

/** A union flag, roughly: blue field, white and red crosses (saltires as diagonals). Hoist at x = 0, top at y = 0. */
export function unionFlag(w = 1.8, h = 0.9): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(w, h, 0.05), plastic('#6074A1'), w / 2, -h / 2));
  const d = Math.hypot(w, h);
  const a = Math.atan2(h, w);
  for (const s of [1, -1]) {
    const wd = mesh(new BoxGeometry(d, h * 0.2, 0.06), plastic('#FFFFFF'), w / 2, -h / 2);
    wd.rotation.z = s * a;
    const rd = mesh(new BoxGeometry(d, h * 0.07, 0.07), plastic('#FF698F'), w / 2, -h / 2);
    rd.rotation.z = s * a;
    g.add(wd, rd);
  }
  g.add(mesh(new BoxGeometry(w, h * 0.33, 0.08), plastic('#FFFFFF'), w / 2, -h / 2), mesh(new BoxGeometry(w * 0.18, h, 0.08), plastic('#FFFFFF'), w / 2, -h / 2));
  g.add(mesh(new BoxGeometry(w, h * 0.2, 0.09), plastic('#FF698F'), w / 2, -h / 2), mesh(new BoxGeometry(w * 0.11, h, 0.09), plastic('#FF698F'), w / 2, -h / 2));
  return g;
}

// ======================================================= the scenes

// ------------------------------------------------------------ local helpers

/** Sit a minifig down: legs forward from the hips, the seat's top at `seatTop` (in its parent). */
function sitDown(f: Fig, seatTop: number): Fig {
  const [l, r] = hips(f);
  l.rotation.x = r.rotation.x = -Math.PI / 2;
  f.group.position.y = seatTop + 0.13 - 0.52;
  return f;
}

/** A crown on a minifig's head: a gold band with points and a red cap. */
function crown(f: Fig, cap = '#FF698F'): Fig {
  const g = gold();
  f.group.add(mesh(new CylinderGeometry(0.17, 0.16, 0.1, 18), g, 0, 1.55));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    f.group.add(mesh(new BoxGeometry(0.05, 0.09, 0.05), g, Math.sin(a) * 0.15, 1.64, Math.cos(a) * 0.15));
  }
  f.group.add(mesh(new SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(cap), 0, 1.58));
  return f;
}

/** Something held in front in both hands (a scroll, a book): arms forward, the thing between them. */
function holdOut(f: Fig, o: Object3D, lift = 0.9): Object3D {
  f.left.rotation.x = f.right.rotation.x = -lift;
  o.position.set(0, 1.08 - 0.38 * Math.cos(lift), 0.38 * Math.sin(lift) + 0.08);
  f.group.add(o);
  return o;
}

/** A pole with a small square banner (heraldry), its foot at the origin. */
function banner(colors: string[], h = 3, w = 0.8): { group: Group; flag: ReturnType<typeof wavingFlag> } {
  const g = new Group();
  g.add(round(0.04, h, '#5c3a21', 0, 0, 0, 8));
  const flag = wavingFlag(colors, w, w * 0.9, false);
  flag.group.position.set(0.04, h - 0.05, 0);
  g.add(flag.group);
  return { group: g, flag };
}

/** A conical camp tent in two colours of stripes, its base at the origin. */
function campTent(r: number, h: number, a: string, b: string): Group {
  const g = new Group();
  const n = 8;
  for (let k = 0; k < n; k++) {
    const seg = mesh(new ConeGeometry(r, h, n, 1, true, (k / n) * Math.PI * 2, (Math.PI * 2) / n), plastic(k % 2 ? a : b), 0, h / 2);
    (seg.material as MeshStandardMaterial).side = DoubleSide;
    g.add(seg);
  }
  g.add(round(0.05, 0.5, '#5c3a21', 0, h - 0.1, 0, 6), mesh(new SphereGeometry(0.09, 8, 6), gold(), 0, h + 0.42));
  return solid(g, 'tent', -r, r, -r, r, 0, h);
}

/** A rowing boat, bow toward +x, with `n` rowers whose oars sweep; `row(t)` animates them. */
function rowingBoat(hullC: string, n: number, cargo = true) {
  const g = new Group();
  const len = 1.6 + n * 0.9;
  g.add(box(len, 0.45, 1.3, hullC, 0, 0, 0), box(len - 0.3, 0.06, 1.1, '#E4CD9E', 0, 0.42, 0));
  g.add(mesh(new ConeGeometry(0.65, 0.9, 4), plastic(hullC), len / 2 + 0.4, 0.22, 0).rotateZ(-Math.PI / 2).rotateY(Math.PI / 4));
  const oars: Group[] = [];
  const rowers: Fig[] = [];
  for (let k = 0; k < n; k++) {
    const f = figure(['#AA7D55', '#6074A1', '#A0BCAC', '#E4CD9E'][k % 4], k % 2 ? null : '#5c3a21', '#3a3530');
    f.group.rotation.y = -Math.PI / 2; // facing the stern, as rowers do
    sitDown(f, 0.48);
    f.group.position.x = len / 2 - 1.0 - k * 0.9;
    g.add(f.group);
    rowers.push(f);
    for (const s of [-1, 1]) {
      const oar = new Group();
      oar.position.set(f.group.position.x, 0.6, s * 0.62);
      const shaft = box(0.06, 0.06, 1.6, '#AA7D55', 0, 0, s * 0.8);
      oar.add(shaft, box(0.08, 0.04, 0.4, '#AA7D55', 0, -0.02, s * 1.6));
      oar.rotation.x = s * 0.35;
      g.add(oar);
      oars.push(oar);
    }
  }
  if (cargo) for (const [x, z] of [[-len / 2 + 0.5, -0.25], [-len / 2 + 0.5, 0.25]]) g.add(brick(2, 2, 3, '#AA7D55').translateX(x).translateZ(z).translateY(0.45));
  return {
    group: g,
    len,
    row(t: number) {
      const a = Math.sin(t * 3.2);
      oars.forEach((o) => (o.rotation.y = 0.45 * a));
      rowers.forEach((f) => (f.left.rotation.x = f.right.rotation.x = -1.2 - 0.35 * a));
    },
  };
}

// ------------------------------------------------------------ Magna Carta

/** Runnymede, 15 June 1215: the barons bring the charter to King John's pavilion, and he seals it. */
function magnaCarta(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 240);
  light(scene, '#eef4ff', '#6a7a52', 1.05, 2.2, [30, 45, 30]);
  scene.add(baseplate(240, '#A0BCAC'));
  const meadow = baseplate(40, '#DFEEA5');
  meadow.position.set(0, 0.01, 2);
  scene.add(meadow);
  // The Thames behind the meadow, a boat rowing up it.
  const river = water(120, '#36AEBF', 0.05, 60, false);
  river.mesh.scale.z = 0.12;
  river.mesh.position.set(0, 0.1, -26);
  scene.add(river.mesh);
  for (let k = 0; k < 14; k++) scene.add(tree(1.3 + (k % 3) * 0.3).translateX(-40 + k * 6.2 + Math.sin(k) * 1.5).translateZ(-37 - (k % 2) * 2.5));

  // The king's pavilion: four posts, a striped canopy and valance, the table and his chair.
  const pav = new Group();
  for (const [x, z] of [[-4.4, -3.3], [4.4, -3.3], [-4.4, 2.3], [4.4, 2.3]]) {
    pav.add(round(0.12, 3.4, '#AA7D55', x, 0, z, 10));
    scene.add(solid(new Object3D(), 'tent post', -0.15, 0.15, -0.15, 0.15, 0, 3.4).translateX(x).translateZ(z - 0.5));
  }
  for (let k = 0; k < 9; k++) pav.add(roof(1.0, 6.4, 1.8, k % 2 ? '#FF698F' : '#FFFFFF', -4 + k, 3.4, -0.5));
  for (const z of [-3.3, 2.3]) for (let k = 0; k < 9; k++) pav.add(box(1.0, 0.45, 0.06, k % 2 ? '#F2CD37' : '#FF698F', -4 + k, 2.95, z));
  pav.add(brick(2, 2, 2, '#F2CD37').translateY(5.2));
  pav.add(slab(9.4, 4.2, 0.16, '#FF698F', 0, 0, -1.1));
  pav.position.z = -0.5;
  scene.add(pav);
  const royal = banner(['#FF698F', '#F2CD37', '#FF698F'], 2.2, 1.0);
  royal.group.position.set(0, 5.4, -1.0);
  scene.add(royal.group);
  const table = new Group();
  table.add(brick(10, 4, 2, '#A0BCAC'), box(0.2, 0.9, 1.4, '#AA7D55', -1.7, -0.9, 0), box(0.2, 0.9, 1.4, '#AA7D55', 1.7, -0.9, 0));
  table.position.set(0, 1.06, -0.6);
  scene.add(solid(table, 'table', -2.0, 2.0, -0.8, 0.8, -1.06, 0.4));
  const TABLE_TOP = 1.06 + 2 * PLATE + 0.05;
  // The charter laid on the table (shown once it is put down), the seal pressed into wax beside it.
  const sheet = () => {
    const g = new Group();
    g.add(box(0.9, 0.02, 0.6, '#F6D7B3', 0, 0, 0));
    for (let k = 0; k < 6; k++) g.add(box(0.7, 0.025, 0.03, '#AA7D55', 0, 0, -0.2 + k * 0.08));
    return g;
  };
  const charter = sheet();
  charter.position.set(0.2, TABLE_TOP, -0.35);
  charter.visible = false;
  scene.add(charter);
  const wax = round(0.13, 0.04, '#FF698F', 0.75, TABLE_TOP, -0.35, 16);
  wax.visible = false;
  scene.add(wax);
  // The throne and King John.
  const throne = new Group();
  throne.add(brick(3, 3, 3, '#AA7D55'), box(1.2, 1.7, 0.2, '#AA7D55', 0, 0.48, -0.55), box(0.9, 0.5, 0.06, '#FF698F', 0, 1.3, -0.44));
  throne.position.set(0, 0.16, -2.2);
  scene.add(solid(throne, 'throne', -0.6, 0.6, -0.7, 0.6, 0, 2.2));
  const john = person(scene, '#FF698F', null, '#F2CD37', 0, 0, -2.0, 0);
  crown(john);
  sitDown(john, 0.16 + 3 * PLATE);
  john.group.add(box(0.5, 0.5, 0.06, '#F2CD37', 0, 0.68, 0.14)); // lions on his surcoat, roughly
  const matrix = round(0.1, 0.16, '#F2CD37', 0.07, -0.48, 0.04, 12);
  john.right.add(matrix);
  // Archbishop Langton, a chancellor with a candle, and the king's men behind.
  const langton = person(scene, '#FFFFFF', null, '#FFFFFF', -2.2, 0.16, -1.9, 0.35);
  langton.group.add(box(0.26, 0.36, 0.2, '#FFFFFF', 0, 1.6, 0), box(0.06, 0.34, 0.21, '#F2CD37', 0, 1.6, 0));
  skirt(langton, '#AC78BA', 0.6);
  langton.left.add(round(0.03, 1.5, '#F2CD37', -0.07, -1.0, 0.05, 6));
  const clerkB = person(scene, '#6C6E68', null, '#6C6E68', 1.9, 0.16, -1.7, -0.4);
  skirt(clerkB, '#6C6E68');
  clerkB.right.rotation.x = -0.9;
  clerkB.right.add(round(0.05, 0.25, '#FFFFFF', 0.07, -0.42, 0.06, 8), mesh(new SphereGeometry(0.05, 8, 6), glow('#ffd27a'), 0.07, -0.13, 0.06));
  const guards = [person(scene, '#FF698F', '#A0A5A9', '#6C6E68', -3.4, 0.16, -2.6, 0.2), person(scene, '#FF698F', '#A0A5A9', '#6C6E68', 3.4, 0.16, -2.6, -0.2)];
  for (const g of guards) g.right.add(round(0.03, 2.6, '#5c3a21', 0.07, -0.2, 0.05, 6), mesh(new ConeGeometry(0.08, 0.3, 4), plastic('#A0A5A9'), 0.07, 1.25, 0.05));

  // The barons in their surcoats, in an arc in front of the table.
  const coats: [string, string][] = [['#6074A1', '#F2CD37'], ['#FFFFFF', '#FF698F'], ['#F2CD37', '#6074A1'], ['#A0BCAC', '#FFFFFF'], ['#FF698F', '#FFFFFF'], ['#3a3530', '#F2CD37'], ['#36AEBF', '#FF698F'], ['#F8BB3D', '#3a3530'], ['#AC78BA', '#F2CD37'], ['#FFFFFF', '#6074A1']];
  const barons: Fig[] = coats.map(([a, b], k) => {
    const ang = -0.85 + (1.7 * k) / (coats.length - 1);
    const x = 5.2 * Math.sin(ang);
    const z = 5.2 * Math.cos(ang) - 0.6;
    const f = person(scene, a, k % 3 === 0 ? '#A0A5A9' : null, '#6C6E68', x, 0, z, Math.PI + ang);
    if (k % 3 !== 0) hair(f, ['#5c3a21', '#3a3530', '#AA7D55'][k % 3]);
    f.group.add(box(0.36, 0.1, 0.25, b, 0, 0.98, 0), box(0.1, 0.4, 0.25, b, 0, 0.72, 0)); // a cross on the surcoat
    return f;
  });
  // The clerk who brings the charter from the barons' side.
  const clerk = person(scene, '#AA7D55', null, '#AA7D55', -8, 0, 1.6, Math.PI / 2);
  hair(clerk, '#5c3a21');
  const carried = sheet();
  carried.rotation.x = -0.4;
  holdOut(clerk, carried, 0.9);
  // Knights on horseback with their banners, and the barons' camp of tents behind.
  const knights = [
    { at: [-9.5, -4.5], coat: '#6074A1', flag: ['#6074A1', '#F2CD37'] },
    { at: [-11.5, -2.5], coat: '#FFFFFF', flag: ['#FFFFFF', '#FF698F'] },
    { at: [9.5, -4.0], coat: '#F2CD37', flag: ['#F2CD37', '#3a3530'] },
    { at: [11.6, -2.0], coat: '#36AEBF', flag: ['#36AEBF', '#FFFFFF'] },
  ].map(({ at, coat, flag }, k) => {
    const m = mounted(scene, ['#AA7D55', '#FFFFFF', '#3a3530', '#E4CD9E'][k], coat, '#A0A5A9', '#6C6E68', coat);
    m.group.position.set(at[0], 0, at[1]);
    m.group.rotation.y = at[0] < 0 ? 0.9 : -0.9;
    const b = banner(flag, 3.2, 0.7);
    b.group.position.set(0.07, -1.2, 0.05);
    m.rider.right.add(b.group);
    m.rider.right.rotation.x = -0.25;
    return { ...m, flag: b.flag };
  });
  for (const [x, z, a, b] of [[-14, -9, '#FFFFFF', '#6074A1'], [-9, -11, '#F2CD37', '#FF698F'], [-3, -12, '#FFFFFF', '#FF698F'], [4, -11.5, '#A0BCAC', '#FFFFFF'], [10, -10, '#FFFFFF', '#F2CD37'], [15, -8, '#FF698F', '#FFFFFF']] as [number, number, string, string][]) {
    scene.add(campTent(1.6, 2.6, a, b).translateX(x).translateZ(z));
  }
  // Squires and pages watching, a dog, and the boat on the river.
  const watchers = crowd(scene, 12, [-13, 13, 6.5, 10], (x, z) => Math.atan2(-x, -z), { torsos: ['#AA7D55', '#A0BCAC', '#E4CD9E', '#6074A1', '#DFEEA5'], hats: [null, '#AA7D55', '#5c3a21'], seed: 11, avoid: (x) => Math.abs(x) < 2.5 });
  const hound = dog('#FFFFFF', '#AA7D55');
  hound.group.position.set(3.0, 0, 5.4);
  hound.group.rotation.y = -2.4;
  scene.add(hound.group);
  const boat = rowingBoat('#AA7D55', 3);
  scene.add(boat.group);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const D = 12;
  return {
    scene,
    camera,
    duration: D,
    update(t) {
      river.update(t);
      boat.group.position.set(-30 + 3.2 * t, 0.1, -26);
      boat.row(t);
      royal.flag.update(t, 0, 0.22);
      // The clerk walks the charter to the table, puts it down and steps back to wait.
      const clerkPath = (s: number): [number, number] => {
        const u = smooth(0.6, 5.0, s);
        const back = smooth(6.0, 7.2, s);
        return [-8 + 7.5 * u - 0.9 * back, 1.6 - 0.85 * u + 0.6 * back];
      };
      follow(clerk, clerkPath, t, t < 5.6 ? Math.PI / 2 : Math.PI, 0, 0, false);
      const down = t > 5.3;
      carried.visible = !down;
      charter.visible = down;
      if (down) clerk.left.rotation.x = clerk.right.rotation.x = -0.2;
      // The king leans to the charter and presses the seal into the wax.
      const reach = smooth(6.2, 7.0, t) * (1 - smooth(8.2, 8.8, t));
      john.right.rotation.x = -1.1 * reach - 0.2;
      john.right.rotation.z = -0.35 * reach;
      john.group.rotation.x = 0.12 * reach;
      const press = smooth(7.0, 7.4, t);
      wax.visible = press > 0.2;
      wax.scale.set(0.6 + 0.4 * press, 1, 0.6 + 0.4 * press);
      langton.group.rotation.y = 0.35 + 0.25 * smooth(5.4, 6.2, t);
      // The barons cheer; the knights lift their banners; the dog wags.
      barons.forEach((f, k) => cheer(f, t, smooth(7.6 + (k % 4) * 0.12, 8.2 + (k % 4) * 0.12, t), k));
      knights.forEach((m, k) => {
        m.flag.update(t, k, 0.25);
        m.head.rotation.x = 0.1 * Math.sin(t * 1.4 + k);
        m.rider.right.rotation.x = -0.25 - 0.9 * smooth(7.8, 8.4, t);
        gallop(m, t * 0.25 + k, 0.08);
      });
      watchers.forEach((f, k) => cheer(f, t, 0.7 * smooth(7.9, 8.5, t), k));
      hound.tail.rotation.z = Math.sin(t * 12) * 0.6;
      camKeys(camera, [
        [0, [9, 5.5, 17], [0, 1.6, -0.5]],
        [4.5, [4, 3.6, 8.5], [-1, 1.4, -0.5]],
        [7.4, [1.4, 3.0, 4.6], [0.3, 1.2, -0.8]],
        [D, [-6, 7.5, 15], [0, 1.4, -2]],
      ], t);
    },
  };
}

// ------------------------------------------------------------ the Globe

/** Bankside, 1599: a play at the Globe - the yard full of groundlings, the galleries full, the flag flying. */
function globeTheatre(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 240);
  light(scene, '#eef4ff', '#7a6a4a', 1.1, 2.1, [25, 50, 30]);
  scene.add(baseplate(240, '#A0BCAC'));
  scene.add(round(5.6, 0.04, '#E4CD9E', 0, 0, 0, 40));
  const N = 20;
  const R = 7.2; // outer wall
  const r = 5.0; // gallery front
  const STORY = 1.6;
  const H = STORY * 3;
  const plaster = plastic('#FFFFFF');
  const oak = plastic('#5c3a21');
  const thatch = plastic('#E4CD9E');
  const STAGE = -Math.PI / 2; // the stage faces the yard from the -z side
  const seg = (k: number) => (k / N) * Math.PI * 2;
  for (let k = 0; k < N; k++) {
    const a = seg(k) + Math.PI / N;
    const g = new Group();
    g.rotation.y = -a;
    // Outer wall: plaster between oak posts and rails.
    const w = 2 * R * Math.sin(Math.PI / N) + 0.06;
    g.add(box(0.25, H, w, plaster, R, 0, 0));
    g.add(box(0.28, H, 0.14, oak, R, 0, w / 2 - 0.07));
    for (let s = 0; s <= 3; s++) g.add(box(0.28, 0.14, w, oak, R, Math.min(H - 0.14, s * STORY), 0));
    g.add(box(0.28, STORY - 0.14, 0.1, oak, R, 0.14, 0).rotateX(0.5));
    // Gallery floors, front posts and rails.
    const wf = 2 * ((R + r) / 2) * Math.sin(Math.PI / N) + 0.25;
    for (let s = 1; s < 3; s++) g.add(box(R - r, 0.16, wf, '#AA7D55', (R + r) / 2, s * STORY - 0.16, 0));
    const wr = 2 * r * Math.sin(Math.PI / N);
    const nearStage = Math.abs(Math.atan2(Math.sin(a - STAGE), Math.cos(a - STAGE))) < 0.62;
    if (!nearStage) g.add(box(0.16, H, 0.16, oak, r, 0, wr / 2));
    if (!nearStage) for (let s = 0; s < 3; s++) g.add(box(0.1, 0.5, wr, '#AA7D55', r, s * STORY + 0.02, 0), box(0.14, 0.08, wr, oak, r, s * STORY + 0.55, 0));
    // Thatch, sloping down to the yard.
    const th = box(R - r + 1.0, 0.3, wf + 0.12, thatch, 0, 0, 0);
    th.position.set((R + r) / 2 + 0.2, H + 0.45, 0);
    th.rotation.z = 0.32;
    g.add(th);
    scene.add(g);
  }
  // The stage: a raised platform out into the yard, two painted pillars holding up the heavens.
  const stage = new Group();
  stage.add(slab(5.6, 3.4, 1.2, '#AA7D55', 0, 0, 0));
  for (const x of [-2.2, 2.2]) stage.add(round(0.16, 4.4, '#FF698F', x, 1.2, 1.2, 14), round(0.24, 0.3, '#F2CD37', x, 5.5, 1.2, 14));
  stage.add(box(6.0, 0.3, 3.6, '#6074A1', 0, 5.6, -0.2), box(6.2, 0.4, 0.1, '#F2CD37', 0, 5.5, 1.6));
  stage.add(roof(6.0, 3.6, 1.0, thatch, 0, 5.9, -0.2));
  // The tiring-house front behind the stage: two doors and a curtained discovery space, the musicians' gallery above.
  stage.add(box(6.0, 4.4, 0.2, '#FF698F', 0, 1.2, -1.7));
  for (const x of [-1.9, 1.9]) stage.add(box(0.9, 1.6, 0.06, '#5c3a21', x, 1.2, -1.58));
  stage.add(box(1.8, 1.6, 0.06, '#AC78BA', 0, 1.2, -1.58), box(6.0, 0.12, 0.5, '#F2CD37', 0, 3.0, -1.5));
  stage.position.set(0, 0, -r + 1.4);
  scene.add(solid(stage, 'stage', -2.8, 2.8, -1.7, 1.7, 0, 5));
  // The hut over the heavens, its flag up for a performance, and the trumpeter.
  const hut = new Group();
  hut.add(box(2.4, 1.6, 1.8, '#FFFFFF', 0, 0, 0), roof(2.6, 2.0, 0.9, thatch, 0, 1.6, 0), round(0.05, 2.6, '#5c3a21', 0, 2.3, 0, 8));
  hut.position.set(0, H + 0.3, -R + 0.5);
  scene.add(hut);
  const flag = wavingFlag(['#FFFFFF', '#FF698F', '#FFFFFF'], 1.3, 0.8, true);
  flag.group.position.set(0, H + 0.3 + 4.85, -R + 0.5);
  scene.add(flag.group);
  const trumpeter = person(scene, '#FF698F', '#3a3530', '#3a3530', 1.75, H + 0.55, -R + 0.6, 0.6);
  const trumpet = mesh(new ConeGeometry(0.09, 0.55, 10, 1, true), gold(), 0.07, -0.65, 0.12);
  trumpet.rotation.x = Math.PI;
  trumpeter.right.add(trumpet);

  // The players: a Caesar in a white toga and laurel, Brutus, Cassius and a soothsayer.
  const ST = 1.2;
  const sz = -r + 1.4;
  const caesar = person(scene, '#FFFFFF', null, '#FFFFFF', 0, ST, sz + 0.4, 0);
  skirt(caesar, '#FFFFFF', 0.55);
  caesar.group.add(mesh(new TorusGeometry(0.16, 0.035, 6, 16), plastic('#DFEEA5'), 0, 1.5, 0).rotateX(Math.PI / 2));
  caesar.group.add(box(0.12, 0.5, 0.26, '#AC78BA', 0.12, 0.7, 0).rotateZ(0.5));
  const brutus = person(scene, '#6074A1', null, '#6C6E68', -1.6, ST, sz + 0.9, 0.5);
  hair(brutus, '#3a3530');
  const cassius = person(scene, '#AA7D55', null, '#3a3530', 1.7, ST, sz + 1.0, -0.6);
  hair(cassius, '#5c3a21');
  const seer = person(scene, '#6C6E68', '#6C6E68', '#6C6E68', -2.4, ST, sz - 0.6, 0.3);
  skirt(seer, '#6C6E68');
  seer.left.add(round(0.03, 1.4, '#5c3a21', -0.07, -0.95, 0.05, 6));
  // Musicians in the gallery above the stage.
  const band = [-1.6, -0.5, 0.6, 1.7].map((x, k) => {
    const f = person(scene, ['#AC78BA', '#36AEBF', '#F8BB3D', '#A0BCAC'][k], k % 2 ? '#3a3530' : null, '#3a3530', x, 3.12, sz - 1.35, 0);
    if (k === 1) f.right.add(round(0.03, 0.6, '#AA7D55', 0.07, -0.6, 0.12, 6).rotateX(1.2));
    if (k === 2) f.left.add(mesh(new SphereGeometry(0.16, 10, 8), plastic('#AA7D55'), -0.05, -0.45, 0.15));
    return f;
  });
  // The groundlings in the yard, and the gallery audience.
  // Clear of the walls and stage, and of the orange-seller's way through the yard.
  const lane = (x: number, z: number) => {
    const u = Math.max(0, Math.min(1, ((x - 3.6) * -2.0 + (z - 1.0) * 2.6) / (2.0 * 2.0 + 2.6 * 2.6)));
    return Math.hypot(x - (3.6 - 2.0 * u), z - (1.0 + 2.6 * u)) < 0.7;
  };
  const yardOk = (x: number, z: number) => Math.hypot(x, z) > r - 0.5 || (z < sz + 2.0 && Math.abs(x) < 3.0) || lane(x, z);
  const groundlings = crowd(scene, 46, [-r, r, -r, r], (x, z) => Math.atan2(-x, sz + 0.5 - z), { avoid: yardOk, gap: 0.6, seed: 5 });
  const galleryFolk: Fig[] = [];
  for (let k = 0; k < N; k++) {
    const a = seg(k) + Math.PI / N;
    if (Math.abs(((a - (Math.PI * 2 + STAGE)) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.9) continue;
    for (let s = 0; s < 3; s++) {
      if ((k + s) % 3 === 2) continue;
      const rr = r + 0.6 + ((k * 7 + s) % 3) * 0.35;
      const x = rr * Math.cos(a);
      const z = rr * Math.sin(a);
      const f = person(scene, ['#AC78BA', '#6074A1', '#FF698F', '#F8BB3D', '#36AEBF', '#DFEEA5', '#FFFFFF'][(k + s * 3) % 7], (k + s) % 2 ? '#3a3530' : null, '#3a3530', x, s * STORY, z, Math.atan2(-x, -z));
      if ((k + s) % 2 === 0) hair(f, ['#F8BB3D', '#5c3a21', '#3a3530'][k % 3], k % 4 === 0);
      galleryFolk.push(f);
    }
  }
  // An orange-seller working through the yard.
  const seller = person(scene, '#F8BB3D', null, '#AA7D55', 3.6, 0, 1.0, 0);
  hair(seller, '#AA7D55', true);
  seller.left.rotation.x = -0.9;
  const basket = new Group();
  basket.add(round(0.28, 0.2, '#AA7D55', 0, 0, 0, 12));
  for (let k = 0; k < 5; k++) basket.add(mesh(new SphereGeometry(0.08, 8, 6), plastic('#F8BB3D'), Math.cos(k) * 0.14, 0.22, Math.sin(k) * 0.14));
  basket.position.set(-0.07, -0.45, 0.2);
  seller.left.add(basket);
  // Bankside beyond the walls: the Thames, houses and a church tower.
  const river = water(140, '#36AEBF', 0.05, 50, false);
  river.mesh.scale.z = 0.14;
  river.mesh.position.set(0, 0.1, -26);
  scene.add(river.mesh);
  for (let k = 0; k < 9; k++) {
    const hx = -24 + k * 6;
    if (Math.abs(hx) < 10) continue;
    const h = new Group();
    h.add(box(3.4, 3.0, 3.0, '#FFFFFF', 0, 0, 0), roof(3.6, 3.2, 1.5, '#AA7D55', 0, 3.0, 0));
    for (const x of [-1.2, 0, 1.2]) h.add(box(0.14, 3.0, 0.06, '#5c3a21', x, 0, 1.52));
    h.position.set(hx, 0, -12 - (k % 2) * 3);
    scene.add(h);
  }
  const tower = new Group();
  tower.add(box(2.6, 9, 2.6, '#A0A5A9', 0, 0, 0), studsOn(6, 6, 9, plastic('#A0A5A9')));
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) tower.add(mesh(new ConeGeometry(0.3, 1.2, 4), plastic('#6C6E68'), x, 9.6, z));
  tower.position.set(16, 0, -34);
  scene.add(tower);
  for (const [x, z] of [[-14, 9], [13, 10], [-11, -6], [12, -5]]) scene.add(tree(1.3).translateX(x).translateZ(z));

  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 12;
  return {
    scene,
    camera,
    duration: D,
    update(t) {
      river.update(t);
      flag.update(t, 0, 0.2);
      // The trumpet sounds the start, then the players take the stage.
      const blow = smooth(0.4, 0.9, t) * (1 - smooth(3.0, 3.4, t));
      trumpeter.right.rotation.x = -1.5 * blow - 0.1;
      trumpeter.right.rotation.z = -0.3 * blow;
      // Caesar strides down to the front of the stage and declaims; the conspirators circle.
      const fwd = smooth(2.5, 5.0, t);
      follow(caesar, (s) => [0, sz + 0.4 + 0.9 * smooth(2.5, 5.0, s)], t, 0, ST, 0, true);
      caesar.right.rotation.x = -0.4 - 1.6 * smooth(5.0, 5.6, t) + 0.25 * Math.sin(t * 2.2) * fwd;
      caesar.left.rotation.x = -0.6 * fwd;
      follow(brutus, (s) => [-1.4 + 0.25 * Math.sin(s * 0.6), sz + 0.9 + 0.3 * smooth(4, 7, s)], t, 0.5, ST, 0, true);
      follow(cassius, (s) => [1.7 - 0.5 * smooth(6, 9, s), sz + 1.0 - 0.2 * smooth(6, 9, s)], t, -0.6, ST, 0, true);
      brutus.right.rotation.x = -1.2 * smooth(7, 7.6, t) + 0.2 * Math.sin(t * 3);
      cassius.left.rotation.x = -1.0 * smooth(6.6, 7.2, t);
      seer.right.rotation.x = -2.4 * smooth(8.0, 8.6, t);
      seer.group.rotation.y = 0.3 + 0.4 * smooth(7.6, 8.4, t);
      band.forEach((f, k) => {
        f.right.rotation.x = -0.9 - 0.25 * Math.sin(t * 6 + k);
        f.left.rotation.x = -0.9 - 0.2 * Math.sin(t * 6 + k + 1);
      });
      // The crowd: shifting, pointing, cheering at the end.
      const cheerAmt = smooth(10.0, 10.6, t);
      groundlings.forEach((f, k) => {
        if (cheerAmt > 0) cheer(f, t, cheerAmt, k);
        else f.right.rotation.x = k % 5 === 0 ? -1.2 * smooth(5.2, 5.8, t) * (1 - smooth(7.5, 8, t)) : -0.05 * Math.sin(t * 2 + k);
        f.group.position.y = 0.04 * Math.max(0, Math.sin(t * 3 + k)) * cheerAmt;
      });
      galleryFolk.forEach((f, k) => cheer(f, t, cheerAmt * (k % 2), k));
      follow(seller, (s) => [3.6 - 2.0 * smooth(1, 9, s), 1.0 + 2.6 * smooth(1, 9, s)], t, -0.6, 0, 0, false);
      camKeys(camera, [
        [0, [10, 13, 20], [0, 3, -1]],
        [4.0, [5.5, 9.5, 9.0], [0, 2.5, -2]],
        [6.0, [2.6, 6.8, 4.0], [0, 2.4, -2.6]],
        [7.5, [1.8, 3.8, 3.4], [0, 2.4, -2.8]],
        [D, [-2.5, 4.4, 3.0], [0.2, 2.6, -3.2]],
      ], t);
    },
  };
}


// ------------------------------------------------------------ the Great Fire of London

/** A jettied timber-framed London house, its front (gable to the street) toward +z, its base at y = 0. */
function tudorHouse(w: number, d: number, plaster: string, windowMat: Material): Group {
  const g = new Group();
  const oak = plastic('#5c3a21');
  g.add(box(w, 1.8, d, plaster, 0, 0, 0));
  g.add(box(w, 1.7, d + 0.4, plaster, 0, 1.8, 0.2));
  g.add(box(w + 0.04, 0.14, d + 0.44, oak, 0, 1.75, 0.2), box(w + 0.04, 0.14, d + 0.44, oak, 0, 3.45, 0.2));
  for (const x of [-w / 2 + 0.08, 0, w / 2 - 0.08]) g.add(box(0.14, 1.8, 0.06, oak, x, 0, d / 2 + 0.01), box(0.14, 1.7, 0.06, oak, x, 1.8, d / 2 + 0.41));
  g.add(box(0.1, 1.7, 0.06, oak, -w / 4, 1.8, d / 2 + 0.42).rotateZ(0.45), box(0.1, 1.7, 0.06, oak, w / 4, 1.8, d / 2 + 0.42).rotateZ(-0.45));
  const r = roof(d + 0.9, w + 0.2, 1.7, '#AA7D55', 0, 3.5, 0.2);
  r.rotation.y = Math.PI / 2;
  g.add(r);
  // Windows and the door.
  for (const x of [-w / 4, w / 4]) g.add(box(0.6, 0.5, 0.05, windowMat, x, 2.4, d / 2 + 0.43));
  g.add(box(0.6, 0.5, 0.05, windowMat, w / 4, 0.8, d / 2 + 0.03), box(0.7, 1.3, 0.05, '#5c3a21', -w / 4, 0, d / 2 + 0.03));
  return g;
}

/** A tongue of fire: three glowing cones that flicker; `update(t)` animates it. */
function flame(scale = 1) {
  const g = new Group();
  const parts = ([['#ff7a3c', 0.55, 1.6, 0], ['#ffb35a', 0.4, 1.2, 0.2], ['#ffe7a8', 0.22, 0.7, 0.1]] as [string, number, number, number][]).map(([c, r, h, x]) => {
    const m = mesh(new ConeGeometry(r * scale, h * scale, 7), glow(c), x * scale, (h * scale) / 2, 0);
    m.castShadow = false;
    g.add(m);
    return m;
  });
  return {
    group: g,
    update(t: number, k: number) {
      parts.forEach((m, i) => {
        const f = 0.75 + 0.3 * Math.sin(t * (9 + i * 3) + k * 1.7) * Math.sin(t * 4.3 + k + i);
        m.scale.set(1 + 0.1 * Math.sin(t * 7 + k), f, 1);
        m.position.y = (m.geometry as ConeGeometry).parameters.height * f * 0.5;
      });
      g.rotation.y = Math.sin(t * 1.3 + k) * 0.3;
    },
  };
}

/** London, 2 September 1666: the fire spreads along the riverside; a bucket chain from the Thames, and a house pulled down for a firebreak. */
function greatFire(aspect: number): EventScene {
  const scene = new Scene();
  nightSky(scene, '#1e2246', '#b3542e', new Vector3(-2, 28, -120), 50, 230);
  scene.add(new HemisphereLight('#8090c0', '#3a2a20', 0.75));
  const moon = new DirectionalLight('#c9d6ff', 0.55);
  moon.position.set(-30, 40, 20);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 200 });
  scene.add(moon, moon.target);
  scene.add(baseplate(240, '#6C6E68'));
  // The quay of grey setts, its river wall, the Thames.
  scene.add(slab(60, 9, 0.2, '#A0A5A9', 0, 0, 4.5));
  scene.add(box(60, 1.4, 0.6, '#6C6E68', 0, -1.2, 9.3));
  const river = water(160, '#6074A1', 0.08, 70, false);
  river.mesh.position.set(0, -0.5, 9.6 + 80);
  scene.add(river.mesh);
  // River stairs down to the water, where the chain starts.
  for (let k = 0; k < 4; k++) scene.add(box(1.4, 0.2, 0.5, '#A0A5A9', 8, -0.2 - k * 0.2, 9.5 + k * 0.5));

  // The riverside houses: those to the east burning, the one at x = 0 to come down.
  const darkWin = plastic('#3a3530');
  const fireWin = glow('#ffb35a');
  const plasters = ['#FFFFFF', '#E4CD9E', '#F6D7B3', '#FFFFFF', '#E4CD9E'];
  const flames: ReturnType<typeof flame>[] = [];
  const W = 3.0;
  let firebreak: Group | null = null;
  for (let k = -5; k <= 5; k++) {
    const x = k * (W + 0.25);
    const burning = k >= 2;
    const h = tudorHouse(W, 3, plasters[(k + 5) % plasters.length], burning ? fireWin : darkWin);
    if (k === 0) {
      // It tips about its front edge: hang it from a pivot there.
      const pivot = new Group();
      pivot.position.set(x, 0.2, -1.0);
      h.position.set(0, 0, -1.5);
      pivot.add(h);
      scene.add(pivot);
      firebreak = pivot;
    } else {
      h.position.set(x, 0.2, -2.5);
      scene.add(solid(h, 'house', -W / 2, W / 2, -1.5, 1.9, 0, 5.2));
    }
    if (burning) {
      for (const [fx, fy, fz, s] of [[-0.6, 4.4, -0.4, 1.2], [0.7, 4.8, 0.6, 1.0], [0, 3.6, 1.9, 0.7]] as [number, number, number, number][]) {
        const f = flame(s * (k === 2 ? 0.7 : 1));
        f.group.position.set(x + fx, fy + 0.2, -2.5 + fz);
        scene.add(f.group);
        flames.push(f);
      }
    }
  }
  // The back row and the city behind, more of it alight.
  for (let k = -6; k <= 7; k++) {
    const x = k * 3.4 + 1.2;
    const h = tudorHouse(3.0, 3, plasters[(k + 6) % 5], k >= 1 ? fireWin : darkWin);
    h.position.set(x, 0.2, -8.5);
    h.scale.setScalar(1.08);
    scene.add(h);
    if (k >= 1 && k % 2 === 1) {
      const f = flame(1.6);
      f.group.position.set(x, 5.2, -8.5);
      scene.add(f.group);
      flames.push(f);
    }
  }
  // Old St Paul's on its hill: the long nave and the square tower, lit by the fire.
  const pauls = new Group();
  pauls.add(box(22, 6, 5, '#A0A5A9', 0, 0, 0), roof(22, 5.2, 2.4, '#6C6E68', 0, 6, 0), box(5.4, 14, 5.4, '#A0A5A9', 4, 0, 0));
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) pauls.add(mesh(new ConeGeometry(0.35, 1.6, 4), plastic('#6C6E68'), 4 + x * 1.2, 14.8, z * 1.2));
  pauls.position.set(-22, 0, -26);
  scene.add(pauls);
  const fireLights = [new Vector3(9, 5, 0), new Vector3(15, 6, -3), new Vector3(10, 7, -9)].map((p) => {
    const l = new PointLight('#ff8a3c', 40, 26, 1.4);
    l.position.copy(p);
    scene.add(l);
    return l;
  });
  const sparks = spray(500, '#ffd27a', 0.16, true);
  const plume = smoke(500, '#4a3f3a', 3.2);
  const dust = smoke(200, '#A0A5A9', 1.6);
  scene.add(sparks.points, plume.points, dust.points);

  // The bucket chain, from the river stairs to the burning house at x = 7.
  const CX = 7.6;
  const chain: Fig[] = [];
  for (let k = 0; k < 8; k++) {
    const f = person(scene, ['#AA7D55', '#6074A1', '#A0BCAC', '#E4CD9E', '#FF698F', '#6C6E68'][k % 6], k % 3 ? '#3a3530' : null, '#3a3530', CX + (k % 2 ? 0.35 : -0.35), 0.2, 8.6 - k * 0.95, k % 2 ? -Math.PI / 2 : Math.PI / 2);
    if (k % 3 === 0) hair(f, '#5c3a21');
    chain.push(f);
  }
  const bucketM = plastic('#AA7D55');
  const buckets = Array.from({ length: 8 }, () => {
    const b = new Group();
    b.add(round(0.17, 0.3, bucketM, 0, 0, 0, 10), mesh(new TorusGeometry(0.14, 0.02, 4, 10, Math.PI), plastic('#6C6E68'), 0, 0.3, 0));
    scene.add(b);
    return b;
  });
  const throwWater = spray(300, '#9FC3E9', 0.14);
  scene.add(throwWater.points);

  // The firebreak crew with their ropes and hooks, a man of the Trained Bands directing them.
  const crew = [0, 1, 2].map((k) => person(scene, ['#6074A1', '#AA7D55', '#A0BCAC'][k], k === 1 ? null : '#3a3530', '#3a3530', -0.5 + k * 0.5, 0.2, 5.4 + k * 0.7, Math.PI));
  const ropeGeo = new BufferGeometry();
  const ropePos = new Float32Array(3 * 2 * 3);
  ropeGeo.setAttribute('position', new BufferAttribute(ropePos, 3));
  const ropes = new LineSegments(ropeGeo, new LineBasicMaterial({ color: '#E4CD9E' }));
  ropes.frustumCulled = false;
  scene.add(ropes);
  const captain = person(scene, '#FF698F', '#3a3530', '#FFFFFF', -4.0, 0.2, 5.2, 2.6);
  captain.group.add(round(0.24, 0.06, '#3a3530', 0, 1.62, 0, 16));
  // Families carrying what they can along the quay, westward away from the fire.
  const flee = [0, 1, 2, 3, 4].map((k) => {
    const f = person(scene, ['#E4ADC8', '#AA7D55', '#9FC3E9', '#DFEEA5', '#F8BB3D'][k], k % 2 ? '#3a3530' : null, '#3a3530', 4 - k * 1.1, 0.2, 2.2 + (k % 2) * 0.6, -Math.PI / 2);
    if (k % 2 === 0) hair(f, ['#5c3a21', '#F8BB3D', '#3a3530'][k % 3], true);
    f.left.add(brick(2, 2, 3, ['#E4CD9E', '#FFFFFF', '#AA7D55'][k % 3]).translateY(-0.6).translateZ(0.1));
    return f;
  });
  // Boats on the Thames laden with goods, rowing upriver.
  const boats = [rowingBoat('#AA7D55', 2), rowingBoat('#5c3a21', 3), rowingBoat('#AA7D55', 2)];
  boats.forEach((b) => scene.add(b.group));

  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 12.5;
  const FALL0 = 7.4;
  let tilt = 0;
  let w = 0;
  let landed = false;
  const hook = new Vector3();
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      river.update(t);
      flames.forEach((f, k) => f.update(t, k));
      fireLights.forEach((l, k) => (l.intensity = 34 + 10 * Math.sin(t * 11 + k * 2) * Math.sin(t * 3.7 + k)));
      (fireWin as MeshBasicMaterial).color.setRGB(1, 0.62 + 0.12 * Math.sin(t * 13), 0.3);
      if (Math.random() < 0.9) plume.emit(new Vector3(9 + Math.random() * 10, 6.5, -2 - Math.random() * 8), 1, new Vector3(-0.6, 2.2, -0.3), 1.5);
      if (Math.random() < 0.5) sparks.burst(new Vector3(8 + Math.random() * 10, 5.5, -2 - Math.random() * 7), 3, 3.2);
      plume.update(dt, 6);
      sparks.update(dt, 0);
      // The chain: buckets go hand to hand up from the river, and are thrown at the fire.
      const S = 1.5;
      buckets.forEach((b, i) => {
        const s = (t * S + i * 1.0) % 8;
        const k = Math.floor(s);
        const u = s - k;
        const z = 8.6 - s * 0.95;
        b.position.set(CX, 0.2 + 0.95 + 0.2 * Math.sin(u * Math.PI), z);
        if (s > 7.7 && Math.random() < 0.5) throwWater.burst(new Vector3(CX, 1.6, 1.4), 6, 2.6);
      });
      chain.forEach((f, k) => {
        const a = Math.sin(t * S * Math.PI + k * Math.PI);
        f.left.rotation.x = f.right.rotation.x = -0.9 - 0.3 * a;
        f.group.rotation.y = (k % 2 ? -Math.PI / 2 : Math.PI / 2) + 0.4 * a;
      });
      throwWater.update(dt, 0.2);
      // The firebreak: they heave on the ropes, the house leans, they let go, it falls.
      const heave = smooth(2.0, FALL0, t);
      if (t < FALL0) tilt = 0.32 * heave * heave + 0.02 * Math.sin(t * 6) * heave;
      else {
        // Then gravity: an angular acceleration that grows as it leans, a thud and a small bounce.
        w += (3.2 * Math.sin(tilt) + 0.4) * dt;
        tilt += w * dt;
        if (tilt > 1.47) {
          tilt = 1.47;
          if (!landed) {
            landed = true;
            for (let k = 0; k < 30; k++) dust.emit(new Vector3(-1.4 + Math.random() * 2.8, 0.4, 0 + Math.random() * 5), 1, new Vector3(0, 0.9, 0.3), 1.2);
          }
          w = -w * 0.15;
        }
      }
      if (firebreak) firebreak.rotation.x = tilt;
      dust.update(dt, 3);
      hook.set(0, 0.2 + 3.4 * Math.cos(tilt), -1.0 + 3.4 * Math.sin(tilt));
      const letGo = t > FALL0 - 0.2;
      crew.forEach((f, k) => {
        // They walk back as the house leans toward them, then hurry back once they let go.
        const back = 0.6 * heave + 0.9 * smooth(FALL0 - 0.2, FALL0 + 0.9, t);
        follow(f, (s) => [-0.5 + k * 0.5, 5.4 + k * 0.7 + 0.6 * smooth(2.0, FALL0, s) + 0.9 * smooth(FALL0 - 0.2, FALL0 + 0.9, s)], t, Math.PI, 0.2, k, letGo);
        if (!letGo) {
          f.group.rotation.y = Math.PI;
          f.left.rotation.x = f.right.rotation.x = -1.2 - 0.15 * Math.sin(t * 6 + k);
          f.group.rotation.x = -0.12 * heave;
        } else f.group.rotation.x = 0;
        const hand = new Vector3(-0.5 + k * 0.5, 0.2 + 1.0, 5.4 + k * 0.7 + back - 0.3);
        ropePos.set([hook.x + (k - 1) * 0.5, hook.y, hook.z, hand.x, hand.y, hand.z], k * 6);
      });
      ropes.visible = !letGo;
      ropeGeo.attributes.position.needsUpdate = true;
      captain.right.rotation.x = -2.2 * smooth(1.0, 1.5, t) * (1 - smooth(FALL0, FALL0 + 0.5, t)) - 0.2;
      captain.right.rotation.z = 0.3 * Math.sin(t * 3);
      // The families walk west along the quay; the boats row upriver.
      flee.forEach((f, k) => follow(f, (s) => [4 - k * 1.1 - 1.4 * Math.max(0, s - k * 0.3), 2.2 + (k % 2) * 0.6], t, -Math.PI / 2, 0.2, k, false));
      boats.forEach((b, k) => {
        b.group.position.set(-26 + 22 * k * 0.6 + 2.4 * t, -0.4, 12 + k * 3);
        b.row(t + k);
      });
      camKeys(camera, [
        [0, [-4, 6.5, 22], [3, 3, -2]],
        [5.5, [-6, 3.6, 13], [1, 2.2, 0]],
        [9, [-7.5, 4.2, 14], [1, 1.6, 1.5]],
        [D, [-2, 9, 24], [4, 3, -3]],
      ], t);
    },
  };
}


// ------------------------------------------------------------ Stephenson's Rocket

/** The Rocket, facing +x: yellow boiler, white chimney, angled cylinders driving the big front wheels; its tender behind. */
function rocketEngine() {
  const g = new Group();
  const iron = plastic('#6C6E68');
  const wood = plastic('#AA7D55');
  // Frame and footplate.
  g.add(box(3.4, 0.22, 1.3, '#5c3a21', 0, 0.55, 0), box(0.9, 0.12, 1.5, wood, -1.85, 0.72, 0));
  // Boiler, firebox and chimney.
  const boiler = mesh(new CylinderGeometry(0.55, 0.55, 2.7, 20), plastic('#F2CD37'), 0.15, 1.45, 0);
  boiler.rotation.z = Math.PI / 2;
  g.add(boiler);
  for (const x of [-0.9, 0.15, 1.2]) g.add(mesh(new CylinderGeometry(0.57, 0.57, 0.08, 20), plastic('#3a3530'), x, 1.45, 0).rotateZ(Math.PI / 2));
  g.add(box(0.8, 1.3, 1.05, '#AA7D55', -1.45, 0.75, 0), box(0.82, 0.08, 1.07, '#F2CD37', -1.45, 2.05, 0));
  g.add(round(0.2, 3.0, '#FFFFFF', 1.25, 1.75, 0, 16), round(0.27, 0.16, '#FFFFFF', 1.25, 4.7, 0, 16));
  // The two cylinders, slanting down at the sides to the driving wheels.
  for (const z of [-0.66, 0.66]) {
    const c = mesh(new CylinderGeometry(0.15, 0.15, 1.0, 12), plastic('#3a3530'));
    span(c, new Vector3(-0.9, 2.0, z), new Vector3(-0.1, 1.45, z));
    g.add(c);
  }
  // Wheels: big yellow-spoked drivers in front, small carrying wheels behind.
  const drivers = [-0.72, 0.72].map((z) => {
    const w = spokedWheel(0.78, '#F2CD37', 12);
    w.position.set(0.75, 0.78, z);
    g.add(w);
    return w;
  });
  const trailers = [-0.66, 0.66].map((z) => {
    const w = spokedWheel(0.42, '#F2CD37', 8);
    w.position.set(-1.15, 0.42, z);
    g.add(w);
    return w;
  });
  const rods = [-0.8, 0.8].map(() => {
    const r = mesh(new CylinderGeometry(0.05, 0.05, 1, 8), iron);
    g.add(r);
    return r;
  });
  // The tender: a flat wagon with its water cask and coal.
  const tender = new Group();
  tender.add(box(2.2, 0.2, 1.4, '#5c3a21', 0, 0.5, 0), box(2.2, 0.35, 0.08, wood, 0, 0.7, 0.68), box(2.2, 0.35, 0.08, wood, 0, 0.7, -0.68));
  const cask = mesh(new CylinderGeometry(0.45, 0.45, 1.3, 16), wood, 0.25, 1.2, 0);
  cask.rotation.z = Math.PI / 2;
  tender.add(cask, round(0.47, 0.06, iron, 0.0, 1.2, 0, 16).rotateZ(Math.PI / 2), round(0.47, 0.06, iron, 0.5, 1.2, 0, 16).rotateZ(Math.PI / 2));
  for (let k = 0; k < 6; k++) tender.add(box(0.22, 0.2, 0.22, '#3a3530', -0.85 + (k % 3) * 0.24, 0.72 + Math.floor(k / 3) * 0.16, -0.2 + (k % 2) * 0.35));
  const tw = [-0.7, 0.7].flatMap((x) => [-0.66, 0.66].map((z) => {
    const w = spokedWheel(0.36, '#5c3a21', 6);
    w.position.set(x, 0.36, z);
    tender.add(w);
    return w;
  }));
  tender.position.x = -3.5;
  g.add(tender);
  g.add(box(1.0, 0.06, 0.06, iron, -2.5, 0.6, 0));
  // The driver on the footplate, the fireman on the tender.
  const driver = figure('#3a3a3c', '#3a3530', '#3a3530');
  driver.group.position.set(-1.95, 0.78, 0.25);
  driver.group.rotation.y = Math.PI / 2;
  g.add(driver.group);
  const fireman = figure('#FFFFFF', null, '#6074A1');
  fireman.group.position.set(-3.0, 0.7, -0.3);
  fireman.group.rotation.y = Math.PI / 2;
  g.add(fireman.group);
  solid(g, 'locomotive', -4.7, 1.6, -0.9, 0.9, 0, 4.9);
  return {
    group: g,
    driver,
    fireman,
    chimneyTop: new Vector3(1.25, 4.9, 0),
    /** Turn the wheels and the rods for the distance run. */
    run(dist: number) {
      const a = -dist / 0.78;
      for (const w of drivers) w.rotation.z = a;
      for (const w of trailers) w.rotation.z = -dist / 0.42;
      for (const w of tw) w.rotation.z = -dist / 0.36;
      rods.forEach((r, k) => {
        const z = k ? 0.8 : -0.8;
        const ph = a + (k ? Math.PI / 2 : 0);
        span(r, new Vector3(-0.15, 1.5, z), new Vector3(0.75 + 0.38 * Math.cos(ph), 0.78 + 0.38 * Math.sin(ph), z));
      });
    },
  };
}

/** Rainhill, October 1829: the Rocket at full steam past the grandstand at the Liverpool and Manchester's trials. */
function rocket(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eef4ff', '#6a7a52', 1.05, 2.2, [20, 45, 35]);
  scene.add(baseplate(300, '#A0BCAC'));
  // The line: ballast, stone sleeper blocks and two iron rails.
  scene.add(slab(170, 2.6, 0.1, '#E4CD9E', 0, 0, 0));
  const blocks = new Panes();
  for (let k = -85; k <= 85; k++) for (const z of [-0.6, 0.6]) blocks.add(k, 0.16, z, 0.45, 0.12, 0, 0.45);
  scene.add(blocks.build(plastic('#A0A5A9')));
  for (const z of [-0.6, 0.6]) scene.add(box(170, 0.1, 0.1, '#6C6E68', 0, 0.22, z));
  // A siding with the other entrant waiting on it.
  scene.add(slab(30, 2.2, 0.1, '#E4CD9E', 14, 0, -3.2));
  for (const z of [-2.6, -3.8]) scene.add(box(30, 0.1, 0.1, '#6C6E68', 14, 0.12, z));
  const rival = new Group();
  rival.add(box(2.6, 0.2, 1.2, '#5c3a21', 0, 0.45, 0), box(1.4, 1.2, 1.0, '#6074A1', -0.4, 0.65, 0), mesh(new CylinderGeometry(0.4, 0.4, 1.4, 16), plastic('#AA7D55'), 0.6, 1.2, 0).rotateZ(Math.PI / 2), round(0.12, 2.4, '#3a3530', 1.0, 1.4, 0, 12));
  for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) rival.add(spokedWheel(0.4, '#6074A1', 6).translateX(x).translateY(0.4).translateZ(z));
  rival.position.set(10, 0, -3.2);
  scene.add(solid(rival, 'second engine', -1.3, 1.3, -0.7, 0.7, 0, 3.8));
  // Fences each side of the line.
  for (const z of [-5.0, 3.4]) {
    const posts = new Panes();
    for (let k = -40; k <= 40; k++) posts.add(k * 1.5, 0.45, z, 0.12, 0.9, 0, 0.12);
    scene.add(posts.build(plastic('#FFFFFF')), box(120, 0.08, 0.06, '#FFFFFF', 0, 0.8, z), box(120, 0.08, 0.06, '#FFFFFF', 0, 0.45, z));
  }
  // The grandstand: three tiers under a roof on posts, flags flying, full of spectators in their best.
  const stand = new Group();
  for (let k = 0; k < 3; k++) stand.add(slab(26, 1.4, 0.5 + k * 0.5, '#AA7D55', 0, 0, -k * 1.4));
  stand.add(box(26.4, 4.0, 0.2, '#FFFFFF', 0, 0, -3.6));
  for (let k = 0; k < 8; k++) stand.add(round(0.09, 4.4, '#FFFFFF', -12.8 + k * 3.66, 0, 0.6, 8));
  stand.add(box(27, 0.2, 5.0, '#FF698F', 0, 4.4, -1.4), box(27, 0.4, 0.08, '#FFFFFF', 0, 4.15, 1.05));
  const flags: Group[] = [];
  for (const x of [-11, 0, 11]) {
    stand.add(round(0.05, 2.2, '#FFFFFF', x, 4.6, -1.4, 8));
    const f = unionFlag(1.4, 0.7);
    f.position.set(x + 0.05, 6.75, -1.4);
    stand.add(f);
    flags.push(f);
  }
  stand.position.set(-4, 0, -7.0);
  scene.add(stand);
  const fans: Fig[] = [];
  for (let k = 0; k < 3; k++) {
    fans.push(...crowd(stand, 24, [-12.5, 12.5, -k * 1.4 - 0.5, -k * 1.4 + 0.5], () => 0, { y: 0.5 + k * 0.5, gap: 0.75, seed: 3 + k, women: 0.45, hats: ['#3a3530', '#3a3530', '#6C6E68', null] }));
  }
  // People at the fence, a gentleman on horseback, a carriage, and the judges with their watch.
  const railers = crowd(scene, 36, [-30, 62, -6.6, -5.4], () => 0, { seed: 21, gap: 0.7, avoid: (x) => x > -18 && x < 10 });
  const judges = [-1.2, 0, 1.2].map((x, k) => person(scene, ['#3a3a3c', '#6074A1', '#AA7D55'][k], '#3a3530', '#3a3530', 14 + x, 0, 4.6, Math.PI));
  judges[1].right.add(round(0.09, 0.04, gold(), 0.07, -0.45, 0.08, 12).rotateX(Math.PI / 2));
  const starter = person(scene, '#FF698F', '#3a3530', '#FFFFFF', -21, 0, 4.2, Math.PI);
  const startFlag = wavingFlag(['#FFFFFF', '#FF698F'], 0.6, 0.45, true);
  startFlag.group.position.set(0.07, -1.0, 0.1);
  startFlag.group.rotation.x = Math.PI / 2;
  starter.right.add(round(0.025, 0.9, '#5c3a21', 0.07, -0.95, 0.06, 6), startFlag.group);
  const rider = mounted(scene, '#3a3530', '#6074A1', '#3a3530', '#3a3530');
  rider.group.position.set(24, 0, 6.5);
  rider.group.rotation.y = -1.9;
  const coach = cart('#6074A1');
  coach.group.position.set(-30, 0, 7);
  coach.group.rotation.y = 1.2;
  scene.add(coach.group);
  const coachHorse = horse('#E4CD9E', '#AA7D55', '#3a3530');
  coachHorse.group.position.z = 2.9;
  coach.group.add(coachHorse.group);
  for (const [x, z] of [[-40, -16], [-22, -18], [-6, -20], [12, -17], [30, -19], [46, -15], [36, 14], [-44, 12]]) scene.add(tree(1.5).translateX(x).translateZ(z));

  const loco = rocketEngine();
  scene.add(loco.group);
  const puffs = smoke(700, '#F4F4F4', 1.6);
  const steam = smoke(200, '#FFFFFF', 0.8);
  scene.add(puffs.points, steam.points);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 12;
  const V = 6.0;
  const T0 = 0.9;
  const T1 = 4.2;
  const dist = (t: number) => (t < T0 ? 0 : t < T1 ? (V * (t - T0) ** 2) / (2 * (T1 - T0)) : (V * (T1 - T0)) / 2 + V * (t - T1));
  let lastBeat = 0;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      const s = dist(t);
      const v = t < T0 ? 0 : t < T1 ? (V * (t - T0)) / (T1 - T0) : V;
      const x0 = -24;
      loco.group.position.set(x0 + s, 0.22, 0);
      loco.run(s);
      // Four beats a turn of the wheels; a puff each beat, left behind as it runs.
      const beat = Math.floor(s / ((2 * Math.PI * 0.78) / 4));
      const top = loco.chimneyTop.clone().add(loco.group.position);
      if (beat !== lastBeat) {
        lastBeat = beat;
        puffs.emit(top, 8, new Vector3(-0.15 * v, 0.8 + 0.8 * (1 - v / V), 0.3), 0.35);
      }
      if (t < T0 + 0.5 && Math.random() < 0.3) puffs.emit(top, 1, new Vector3(0.1, 1.0, 0.2), 0.2);
      if (Math.random() < 0.3 * (1 - v / V + 0.2)) steam.emit(loco.group.position.clone().add(new Vector3(-0.1, 1.0, 0.9)), 1, new Vector3(-0.3 * v, 0.5, 0.6), 0.2);
      puffs.update(dt, 4);
      steam.update(dt, 1.5);
      loco.fireman.right.rotation.x = -0.6 - 0.7 * (0.5 + 0.5 * Math.sin(t * 4));
      loco.fireman.group.rotation.y = Math.PI / 2 + 0.6 * Math.sin(t * 2);
      loco.driver.right.rotation.x = -1.1;
      loco.driver.left.rotation.x = -2.4 * smooth(T1, T1 + 0.4, t) * (1 - smooth(T1 + 2.0, T1 + 2.4, t));
      // The starter drops his flag; the crowd cheers and waves its hats as the engine passes.
      starter.right.rotation.x = -2.8 * (1 - smooth(T0 - 0.3, T0, t));
      startFlag.update(t);
      flags.forEach((f, k) => (f.rotation.y = 0.2 * Math.sin(t * 2 + k)));
      const lx = x0 + s;
      fans.forEach((f, k) => {
        const wx = f.group.position.x - 4;
        cheer(f, t, smooth(-4, 2, lx - wx) * (0.6 + 0.4 * (k % 2)), k);
      });
      railers.forEach((f, k) => cheer(f, t, smooth(-5, 1, lx - f.group.position.x), k));
      judges.forEach((f, k) => (f.group.rotation.y = Math.PI + Math.atan2(lx - f.group.position.x, 5) * 0.6 * (k === 1 ? 0 : 1)));
      judges[1].right.rotation.x = -1.3;
      rider.head.rotation.x = 0.15 * Math.sin(t * 1.5);
      coachHorse.head.rotation.x = 0.12 * Math.sin(t * 1.2);
      gallop(rider, t * 0.3, 0.1);
      const c = smooth(0, D, t);
      camera.position.set(lx + 8 - 13 * c, 2.6 + 1.6 * c, 9.5 - 0.6 * c);
      camera.lookAt(lx + 0.4 - 1.0 * c, 2.3, -0.5);
    },
  };
}


// ------------------------------------------------------------ the Great Exhibition

/** A great elm: a thick trunk and a crown of green brick clusters, about 9 tall. */
function elm(): Group {
  const g = new Group();
  g.add(round(0.35, 5.2, '#5c3a21', 0, 0, 0, 12));
  for (const [x, y, z, n] of [[0, 5.0, 0, 8], [-1.2, 6.0, 0.6, 6], [1.1, 6.4, -0.5, 6], [0.2, 7.4, 0.3, 5], [-0.6, 4.4, -1.1, 4], [1.0, 4.6, 1.0, 4]] as [number, number, number, number][]) {
    const b = brick(n, n, 6, ['#A0BCAC', '#DFEEA5', '#A0BCAC'][n % 3]);
    b.position.set(x, y, z);
    g.add(b);
  }
  return solid(g, 'elm', -2.0, 2.0, -2.0, 2.0, 0, 9.5);
}

/** Hyde Park, 1 May 1851: inside the Crystal Palace on opening day - the nave, the crystal fountain, the elms under the transept, the Queen on her dais. */
function greatExhibition(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 240);
  light(scene, '#ffffff', '#c9b28a', 1.35, 1.7, [18, 50, 22]);
  scene.add(baseplate(240, '#A0BCAC'));
  const L = 30; // the nave runs x = -L..L
  const NZ = 4.5; // nave half-width
  const WZ = 8; // outer walls
  const TX = 6; // transept half-width
  const RY = 8; // roof height
  scene.add(slab(L * 2, WZ * 2, 0.16, '#E4CD9E', 0, 0, 0));
  const glass = new MeshStandardMaterial({ color: '#cfe6f7', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide });
  const frame = plastic('#FFFFFF');
  const blue = plastic('#36AEBF');
  const pane = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = mesh(new BoxGeometry(w, h, d), glass, x, y, z);
    m.castShadow = false;
    scene.add(m);
  };
  // Outer glass walls and the roof, with their white glazing bars.
  const bars = new Panes();
  for (const z of [-WZ, WZ]) {
    pane(L * 2, RY, 0.05, 0, RY / 2, z);
    for (let k = -L; k <= L; k += 2) bars.add(k, RY / 2, z, 0.1, RY, 0, 0.1);
    for (let y = 2; y <= RY; y += 2) bars.add(0, y, z, L * 2, 0.1, 0, 0.1);
  }
  for (const x of [-L, L]) pane(0.05, RY, WZ * 2, x, RY / 2, 0);
  for (const s of [-1, 1]) {
    pane(L - TX, 0.05, WZ * 2, s * (L + TX) / 2, RY, 0);
    for (let k = TX; k <= L; k += 2) bars.add(s * k, RY, 0, 0.1, 0.1, 0, WZ * 2);
  }
  scene.add(bars.build(frame));
  // The transept's glass barrel vault, with its arched ribs.
  const vault = new Mesh(new CylinderGeometry(TX, TX, WZ * 2, 32, 1, true, Math.PI / 2, Math.PI), glass);
  vault.rotation.x = Math.PI / 2;
  vault.position.set(0, RY, 0);
  scene.add(vault);
  for (let z = -WZ; z <= WZ; z += 2) scene.add(mesh(new TorusGeometry(TX, 0.07, 6, 32, Math.PI), frame, 0, RY, z));
  // Columns and galleries down both sides of the nave (not in the transept), banners hung from the rails.
  const cols = new Panes();
  const caps = new Panes();
  const rails = new Panes();
  const bannerColors = [['#FF698F', '#FFFFFF'], ['#6074A1', '#FFFFFF'], ['#F2CD37', '#FF698F'], ['#A0BCAC', '#FFFFFF'], ['#FFFFFF', '#6074A1'], ['#F8BB3D', '#3a3530']];
  let bk = 0;
  for (const s of [-1, 1]) {
    for (let x = TX; x <= L; x += 2.4) {
      for (const sx of [-1, 1]) {
        const cx = sx * x;
        cols.add(cx, RY / 2, s * NZ, 0.24, RY, 0, 0.24);
        caps.add(cx, 4.0, s * NZ, 0.4, 0.2, 0, 0.4);
        scene.add(solid(new Object3D(), 'column', -0.15, 0.15, -0.15, 0.15, 0, RY).translateX(cx).translateZ(s * NZ));
        if (x < L - 1) {
          const [a, b] = bannerColors[bk++ % bannerColors.length];
          const bn = new Group();
          bn.add(box(1.1, 1.7, 0.05, a, 0, -1.7, 0), box(1.1, 0.4, 0.06, b, 0, -1.0, 0), box(0.06, 0.06, 1.3, '#F2CD37', 0, 0, 0).rotateY(Math.PI / 2));
          bn.position.set(cx + sx * 1.2, 3.95, s * (NZ + 0.05));
          scene.add(bn);
        }
      }
    }
    for (const sx of [-1, 1]) {
      const g = slab(L - TX, WZ - NZ, 0.2, '#AA7D55', sx * (L + TX) / 2, 3.8, s * (NZ + WZ) / 2);
      scene.add(g);
      rails.add(sx * (L + TX) / 2, 4.55, s * NZ, L - TX, 0.08, 0, 0.1);
      for (let x = TX; x < L; x += 0.5) rails.add(sx * x, 4.25, s * NZ, 0.05, 0.5, 0, 0.05);
    }
  }
  scene.add(cols.build(blue), caps.build(frame), rails.build(plastic('#FF698F')));
  // The elms under the transept, left standing when the palace was built around them.
  for (const [x, z] of [[-3.3, 5.6], [3.3, 5.6]]) scene.add(elm().translateX(x).translateZ(z));
  // Osler's crystal fountain: pink glass tiers rising from a basin, water playing from the top.
  const crystal = new MeshStandardMaterial({ color: '#E4ADC8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.6, emissive: '#c77a9a', emissiveIntensity: 0.2 });
  const fountain = new Group();
  fountain.add(round(2.0, 0.5, '#A0A5A9', 0, 0, 0, 32), round(1.85, 0.04, new MeshStandardMaterial({ color: '#36AEBF', roughness: 0.1 }), 0, 0.48, 0, 32));
  for (const [r, h, y] of [[0.35, 2.0, 0.5], [1.1, 0.25, 2.5], [0.22, 1.5, 2.75], [0.7, 0.2, 4.25], [0.14, 1.2, 4.45], [0.4, 0.16, 5.65], [0.06, 0.9, 5.8]] as [number, number, number][]) {
    fountain.add(mesh(new CylinderGeometry(r, r * (h < 0.3 ? 0.6 : 1), h, 20), crystal, 0, y + h / 2, 0));
  }
  scene.add(solid(fountain, 'fountain', -2.0, 2.0, -2.0, 2.0, 0, 6.7));
  const jets = spray(600, '#cfe6f7', 0.13);
  scene.add(jets.points);
  // The Queen's dais under a blue and gold canopy at the north end of the transept.
  const dais = new Group();
  dais.add(slab(5, 3, 0.5, '#FF698F', 0, 0, 0));
  for (const x of [-2.2, 2.2]) dais.add(round(0.08, 3.6, '#F2CD37', x, 0.5, 1.2, 8));
  dais.add(box(5.0, 0.3, 3.2, '#6074A1', 0, 4.1, 0), box(5.1, 0.35, 0.08, '#F2CD37', 0, 3.85, 1.6), mesh(new SphereGeometry(0.4, 12, 8), gold(), 0, 4.6, 0));
  dais.add(box(1.0, 1.6, 0.3, '#F2CD37', 0, 0.5, -0.9));
  dais.position.set(0, 0.16, -6.2);
  scene.add(solid(dais, 'dais', -2.5, 2.5, -1.5, 1.5, 0, 4.4));
  const DY = 0.16 + 0.5;
  const queen = person(scene, '#FFFFFF', null, '#FFFFFF', 0, DY, -6.3, 0.6);
  skirt(queen, '#E4ADC8', 0.62);
  crown(queen, '#FFFFFF');
  queen.group.add(box(0.08, 0.5, 0.25, '#6074A1', 0.1, 0.75, 0.01).rotateZ(0.5));
  const albert = person(scene, '#3a3a3c', null, '#3a3530', 1.1, DY, -6.0, 0.3);
  hair(albert, '#5c3a21');
  const scroll = box(0.5, 0.04, 0.35, '#F6D7B3', 0, 0, 0);
  holdOut(albert, scroll, 0.8);
  const court = [[-1.2, -6.0, '#AC78BA'], [-1.9, -5.6, '#E4ADC8'], [1.9, -5.6, '#FF698F']].map(([x, z, c], k) => {
    const f = person(scene, c as string, k === 2 ? '#3a3530' : null, '#3a3530', x as number, DY, z as number, 0);
    if (k < 2) skirt(hair(f, '#5c3a21', true), c as string, 0.6);
    return f;
  });
  // Exhibits down the middle of the nave: a locomotive, a statue on horseback, the Koh-i-Noor in its gilded cage.
  const engine = rocketEngine();
  engine.group.position.set(-15, 0.16 + 0.4, 0);
  scene.add(slab(7, 2.2, 0.4, '#A0A5A9', -16, 0.16, 0), engine.group);
  const statue = new Group();
  statue.add(slab(2.2, 3, 1.6, '#FFFFFF', 0, 0, 0));
  const rider = mounted(statue, '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF');
  rider.group.position.y = 1.6;
  rider.legs[0].rotation.x = -0.9;
  rider.rider.right.rotation.x = -2.6;
  statue.position.set(12, 0.16, 0);
  scene.add(solid(statue, 'statue', -1.1, 1.1, -1.5, 1.5, 0, 4.2));
  const cage = new Group();
  cage.add(round(0.8, 1.0, '#FF698F', 0, 0, 0, 16), mesh(new ConeGeometry(0.85, 1.0, 12, 1, true), gold(), 0, 2.5, 0));
  for (let k = 0; k < 12; k++) cage.add(round(0.03, 1.5, gold(), Math.cos((k / 12) * Math.PI * 2) * 0.8, 1.0, Math.sin((k / 12) * Math.PI * 2) * 0.8, 6));
  const gem = mesh(new SphereGeometry(0.16, 8, 6), glow('#ffffff'), 0, 1.2, 0);
  cage.add(gem);
  cage.position.set(20, 0.16, 0);
  scene.add(solid(cage, 'cage', -0.85, 0.85, -0.85, 0.85, 0, 3));
  const textiles = new Group();
  for (let k = 0; k < 5; k++) textiles.add(box(0.8, 1.6 - k * 0.15, 0.8, ['#AC78BA', '#F8BB3D', '#FF698F', '#36AEBF', '#DFEEA5'][k], -1.8 + k * 0.9, 0, 0));
  textiles.position.set(-24, 0.16, 0);
  scene.add(solid(textiles, 'textiles', -2.3, 2.3, -0.5, 0.5, 0, 1.6));

  // Visitors: two streams strolling up and down the nave, others standing to look, more along the galleries.
  const Y0 = 0.16;
  const strollers: { f: Fig; lane: number; x0: number; v: number }[] = [];
  for (let k = 0; k < 18; k++) {
    const lane = k % 2 ? 2.7 : -2.7;
    const woman = k % 3 !== 0;
    const f = person(scene, woman ? ['#E4ADC8', '#9FC3E9', '#DFEEA5', '#F8BB3D', '#E1D5ED', '#FFFFFF'][k % 6] : ['#3a3a3c', '#6074A1', '#AA7D55'][k % 3], woman ? null : '#2b2620', '#3a3530', 0, Y0, lane);
    if (woman) skirt(hair(f, ['#5c3a21', '#F8BB3D', '#AA7D55'][k % 3], true), ['#E4ADC8', '#9FC3E9', '#AC78BA', '#F8BB3D'][k % 4], 0.6);
    strollers.push({ f, lane, x0: (lane > 0 ? 27 : -27) - (lane > 0 ? 1 : -1) * Math.floor(k / 2) * 3.0, v: (lane > 0 ? -1 : 1) * (0.75 + 0.1 * (k % 3)) });
  }
  const standOk = (x: number) => Math.abs(x) < TX + 0.4 || [...Array(26).keys()].some((i) => Math.abs(x - (TX + i * 2.4)) < 0.45 || Math.abs(x + TX + i * 2.4) < 0.45);
  const lookers = [
    ...crowd(scene, 16, [-28, 28, 3.6, 4.1], () => Math.PI, { y: Y0, gap: 0.8, seed: 31, women: 0.55, avoid: standOk, hats: ['#2b2620', '#2b2620', null] }),
    ...crowd(scene, 16, [-28, 28, -4.1, -3.6], () => 0, { y: Y0, gap: 0.8, seed: 37, women: 0.55, avoid: standOk, hats: ['#2b2620', '#2b2620', null] }),
  ];
  const upstairs = [
    ...crowd(scene, 14, [-28, 28, 4.85, 5.2], () => Math.PI, { y: 4.0, gap: 0.9, seed: 41, avoid: (x) => Math.abs(x) < TX + 0.5 }),
    ...crowd(scene, 14, [-28, 28, -5.2, -4.85], () => 0, { y: 4.0, gap: 0.9, seed: 43, avoid: (x) => Math.abs(x) < TX + 0.5 }),
  ];
  // Around the fountain, a few who stopped to watch the water, and a policeman.
  const watchers = [0.6, 1.4, 2.3, 3.5, 4.4, 5.3].map((a, k) => {
    const f = person(scene, ['#9FC3E9', '#3a3a3c', '#E4ADC8', '#AA7D55', '#DFEEA5', '#6074A1'][k], k % 2 ? '#2b2620' : null, '#3a3530', Math.cos(a) * 2.35, Y0, Math.sin(a) * 2.35 * 0.0 + Math.sin(a) * 2.35, Math.atan2(-Math.cos(a), -Math.sin(a)));
    if (k % 2 === 0) skirt(hair(f, '#5c3a21', true), '#E4ADC8', 0.6);
    return f;
  });
  const bobby = person(scene, '#6074A1', '#6074A1', '#6074A1', 4.6, Y0, 3.6, -2.4);
  bobby.group.add(round(0.12, 0.2, '#6074A1', 0, 1.68, 0, 12));

  const camera = new PerspectiveCamera(46, aspect, 0.1, 500);
  const D = 12;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      // The fountain plays.
      jets.burst(new Vector3(0, 6.7, 0), 10, 2.2);
      jets.burst(new Vector3(0, 4.5, 0), 4, 1.6);
      jets.update(dt, 0.6);
      gem.scale.setScalar(1 + 0.15 * Math.sin(t * 5));
      strollers.forEach(({ f, lane, x0, v }, k) => follow(f, (s) => [x0 + v * s, lane + 0.15 * Math.sin(s * 0.5 + k)], t, v > 0 ? Math.PI / 2 : -Math.PI / 2, Y0, k, true));
      lookers.forEach((f, k) => {
        f.group.rotation.y = (f.group.position.z > 0 ? Math.PI : 0) + 0.5 * Math.sin(t * 0.4 + k);
        f.right.rotation.x = k % 4 === 0 ? -1.4 * (0.5 + 0.5 * Math.sin(t * 0.8 + k)) : 0;
      });
      upstairs.forEach((f, k) => {
        f.group.rotation.y = (f.group.position.z > 0 ? Math.PI : 0) + 0.3 * Math.sin(t * 0.5 + k);
        f.left.rotation.x = f.right.rotation.x = -0.8;
      });
      watchers.forEach((f, k) => (f.right.rotation.x = k % 3 === 1 ? -1.6 * smooth(2 + k, 3 + k, t) : -0.1));
      // The Queen rises to her people at the opening; Albert reads the address.
      queen.right.rotation.x = -2.0 * smooth(7.5, 8.2, t) - 0.1;
      queen.right.rotation.z = 0.2 * Math.sin(t * 4) * smooth(7.5, 8.2, t);
      albert.group.rotation.y = 0.3 + 0.15 * Math.sin(t * 0.7);
      court.forEach((f, k) => (f.group.rotation.y = 0.4 + 0.2 * Math.sin(t * 0.6 + k)));
      bobby.group.rotation.y = -2.4 + 0.4 * Math.sin(t * 0.5);
      camKeys(camera, [
        [0, [27, 2.8, 1.2], [0, 3.6, 0]],
        [5.0, [13, 2.6, 1.0], [0, 3.4, -1]],
        [9.0, [8.0, 5.2, 1.6], [0, 3.6, -4.5]],
        [D, [7.5, 6.6, 0.4], [-1, 4.8, -2]],
      ], t);
    },
  };
}

/**
 * In a tour the card moves on 11 s after it opens (src/tour.ts), so each scene
 * is timed over about 12 s and played a little faster, to finish in ten.
 */
export function paced(build: (aspect: number) => EventScene, seconds = 10): (aspect: number) => EventScene {
  return (aspect) => {
    const ev = build(aspect);
    const k = ev.duration / seconds;
    const update = ev.update.bind(ev);
    return { ...ev, duration: seconds, update: (t, dt) => update(t * k, dt * k) };
  };
}


// ------------------------------------------------------------ the Coronation

/** The Gold State Coach, facing +x: a gilded body on big red-and-gold wheels, a crown on its roof, the Queen inside. */
function stateCoach() {
  const g = new Group();
  const gilt = gold();
  const red = plastic('#FF698F');
  // Undercarriage: the perch, axles and wheels.
  g.add(box(4.0, 0.16, 0.3, gilt, 0, 0.75, 0));
  const wheels: Group[] = [];
  for (const [x, r] of [[-1.4, 0.95], [1.5, 0.7]] as [number, number][]) {
    for (const z of [-1.0, 1.0]) {
      const w = spokedWheel(r, '#FF698F', 12);
      w.position.set(x, r, z);
      w.add(mesh(new TorusGeometry(r - 0.05, 0.05, 6, 24), gilt));
      g.add(w);
      wheels.push(w);
    }
    g.add(box(0.12, 0.12, 2.0, gilt, x, r - 0.06, 0));
  }
  // The body, hung between the wheels: gilded panels, windows, a rounded roof and the crown held up by cherubs.
  const body = new Group();
  body.add(box(2.4, 1.3, 1.5, gilt, 0, 0, 0));
  body.add(mesh(new CylinderGeometry(0.75, 0.75, 2.4, 20, 1, false, 0, Math.PI), gilt, 0, 1.3, 0).rotateZ(Math.PI / 2).rotateX(Math.PI / 2));
  for (const z of [-0.76, 0.76]) {
    body.add(box(1.0, 0.7, 0.04, new MeshStandardMaterial({ color: '#cfe6f7', roughness: 0.05, transparent: true, opacity: 0.45 }), 0, 0.45, z));
    body.add(box(0.5, 0.5, 0.05, red, -0.85, 0.25, z), box(0.5, 0.5, 0.05, red, 0.85, 0.25, z));
  }
  body.add(round(0.25, 0.18, gilt, 0, 2.0, 0, 14), round(0.2, 0.3, red, 0, 2.15, 0, 14), mesh(new SphereGeometry(0.1, 8, 6), gilt, 0, 2.5, 0));
  for (const x of [-0.9, 0.9]) body.add(mesh(new SphereGeometry(0.16, 10, 8), gilt, x, 1.95, 0));
  body.position.set(0.05, 1.15, 0);
  g.add(body);
  const queen = figure('#FFFFFF', null, '#FFFFFF');
  queen.group.position.set(0, 0.0, -0.2);
  crown(queen, '#AC78BA');
  body.add(queen.group);
  // The coachman's box is empty - the coach is drawn by postilions - but footmen walk alongside.
  solid(g, 'coach', -2.2, 2.2, -1.1, 1.1, 0, 3.8);
  return { group: g, wheels, body, queen };
}

/** London, 2 June 1953: the Gold State Coach drawn by eight greys down the Mall in the rain, guardsmen lining the route, crowds waving flags. */
function coronation(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#b8c4d6', '#eef0f4', 50, 200);
  light(scene, '#eef2fa', '#7a7a70', 1.25, 1.5, [20, 45, 30], '#f4f6ff');
  scene.add(baseplate(260, '#A0BCAC'));
  // The Mall: the road, the pavements and the barriers.
  scene.add(slab(160, 6.4, 0.08, '#E4ADC8', 0, 0, 0));
  for (const s of [-1, 1]) {
    scene.add(slab(160, 4.0, 0.14, '#A0A5A9', 0, 0, s * 5.2));
    const posts = new Panes();
    for (let k = -50; k <= 50; k++) posts.add(k * 1.6, 0.5, s * 3.7, 0.08, 1.0, 0, 0.08);
    scene.add(posts.build(plastic('#FFFFFF')), box(160, 0.08, 0.06, '#FFFFFF', 0, 0.95, s * 3.7));
  }
  // The Palace at the end of the Mall, the Memorial before it.
  const palace = new Group();
  palace.add(box(40, 9, 4, '#E4CD9E', 0, 0, 0), box(41, 0.6, 4.4, '#FFFFFF', 0, 9, 0), box(10, 2.4, 4.2, '#E4CD9E', 0, 9.6, 0));
  const win = new Panes();
  for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) win.add(-17 + i * 2, 1.8 + j * 2.6, 2.02, 0.8, 1.4);
  palace.add(win.build(plastic('#6C6E68')), box(6, 0.3, 1.2, '#FFFFFF', 0, 5.4, 2.4));
  palace.add(round(0.06, 4, '#FFFFFF', 0, 12, 0, 8));
  palace.position.set(0, 0, 0);
  palace.rotation.y = -Math.PI / 2;
  palace.position.x = 72;
  scene.add(palace);
  const royalStd = wavingFlag(['#F2CD37', '#FF698F', '#6074A1', '#FF698F'], 2.4, 1.5, false);
  royalStd.group.position.set(72, 15.9, 0.0);
  royalStd.group.rotation.y = -Math.PI / 2;
  scene.add(royalStd.group);
  const memorial = new Group();
  memorial.add(round(3.4, 1.0, '#FFFFFF', 0, 0, 0, 24), round(1.4, 5, '#FFFFFF', 0, 1, 0, 16), mesh(new SphereGeometry(0.8, 12, 8), gold(), 0, 6.6, 0));
  memorial.position.set(58, 0, 0);
  scene.add(memorial);
  // Plane trees and flagpoles along both sides.
  const flags: Group[] = [];
  for (const s of [-1, 1]) {
    for (let k = -8; k <= 8; k++) scene.add(tree(1.5, ['#A0BCAC', '#DFEEA5', '#A0BCAC']).translateX(k * 6 + 3).translateZ(s * 9.6));
    for (let k = -6; k <= 6; k++) {
      const x = k * 8;
      scene.add(round(0.06, 6.5, '#FFFFFF', x, 0, s * 7.8, 8));
      const f = unionFlag(1.6, 0.85);
      f.position.set(x + 0.06, 6.4, s * 7.8);
      scene.add(f);
      flags.push(f);
    }
  }
  // Guardsmen lining the route in scarlet and bearskins, facing the road.
  const guards: Fig[] = [];
  for (const s of [-1, 1]) {
    for (let k = -14; k <= 14; k++) {
      const f = person(scene, '#FF698F', null, '#3a3530', k * 3 + (s > 0 ? 0 : 1.5), 0.08, s * 3.25, s > 0 ? Math.PI : 0);
      f.group.add(round(0.2, 0.55, '#3a3530', 0, 1.42, 0, 14));
      f.left.add(round(0.03, 1.3, '#5c3a21', -0.07, -0.25, 0.08, 6));
      f.left.rotation.x = -0.15;
      guards.push(f);
    }
  }
  // The crowds behind the barriers, many with umbrellas up, waving flags.
  const crowds = [
    ...crowd(scene, 70, [-40, 40, 4.1, 6.4], () => Math.PI, { y: 0.14, gap: 0.66, seed: 51 }),
    ...crowd(scene, 70, [-40, 40, -6.4, -4.1], () => 0, { y: 0.14, gap: 0.66, seed: 53 }),
  ];
  const umbrellas: Group[] = [];
  const held: [number, number][] = [];
  crowds.forEach((f, k) => {
    const { x, z } = f.group.position;
    // No umbrellas right under the camera's path, where they would fill the picture.
    const underCamera = z > 0 && x > -16 && x < 8;
    if (k % 3 === 0 && !underCamera && !held.some(([a, b]) => Math.hypot(a - x, b - z) < 1.3)) {
      held.push([x, z]);
      const u = new Group();
      u.add(round(0.025, 2.2, '#3a3530', 0, 0, 0, 6), mesh(new ConeGeometry(0.6, 0.35, 8, 1, true), plastic(['#3a3530', '#6074A1', '#FF698F', '#3a3530', '#F2CD37'][k % 5]), 0, 2.2, 0));
      (u.children[1] as Mesh).material = Object.assign((u.children[1] as Mesh).material as MeshStandardMaterial, { side: DoubleSide });
      u.position.set(0.21, 0.9, 0.15);
      f.group.add(u);
      umbrellas.push(u);
      f.right.rotation.x = -0.6;
      f.group.userData.umbrella = true;
    } else if (k % 2 === 0) {
      const fl = unionFlag(0.34, 0.2);
      fl.position.set(0.07, -0.42, 0.05);
      fl.rotation.y = Math.PI / 2;
      f.right.add(round(0.015, 0.5, '#FFFFFF', 0.07, -0.65, 0.05, 6), fl.translateY(0.25));
    }
  });

  // The procession: Life Guards ahead, eight greys with their postilions, the coach and its footmen, the Blues behind.
  const proc = new Group();
  scene.add(proc);
  const cavalry: ReturnType<typeof mounted>[] = [];
  const troop = (x0: number, coat: string, plume: string, coatH: string) => {
    for (let r = 0; r < 2; r++) {
      for (const z of [-1.1, 0, 1.1]) {
        const m = mounted(proc, coatH, coat, null, '#FFFFFF', '#3a3530');
        m.group.position.set(x0 - r * 2.8, 0.08, z);
        m.group.rotation.y = Math.PI / 2;
        m.rider.group.add(round(0.18, 0.2, '#A0A5A9', 0, 1.5, 0, 14), mesh(new ConeGeometry(0.1, 0.4, 8), plastic(plume), 0, 1.88, 0));
        m.rider.right.add(round(0.025, 1.2, '#A0A5A9', 0.07, -0.1, 0.06, 6));
        m.rider.right.rotation.x = -0.4;
        cavalry.push(m);
      }
    }
  };
  troop(19.5, '#FF698F', '#FFFFFF', '#3a3530');
  const greys: ReturnType<typeof horse>[] = [];
  const postilions: Fig[] = [];
  for (let p = 0; p < 4; p++) {
    for (const z of [-0.42, 0.42]) {
      const h = horse('#E4E4E4', '#A0A5A9', '#FF698F');
      h.group.position.set(3.9 + p * 2.65, 0.08, z);
      h.group.rotation.y = Math.PI / 2;
      proc.add(h.group);
      greys.push(h);
      if (z > 0) {
        const f = figure('#FF698F', '#3a3530', '#FFFFFF');
        f.group.position.y = h.seat;
        f.group.add(box(0.48, 0.1, 0.26, '#F2CD37', 0, 0.98, 0));
        h.group.add(f.group);
        postilions.push(f);
      }
    }
  }
  // Traces from the coach to the leading pair.
  proc.add(box(10.8, 0.05, 0.05, '#3a3530', 7.6, 1.1, -0.42), box(10.8, 0.05, 0.05, '#3a3530', 7.6, 1.1, 0.42));
  const coach = stateCoach();
  coach.group.position.y = 0.08;
  proc.add(coach.group);
  const footmen: Fig[] = [];
  for (const [x, z] of [[1.6, -1.55], [-1.0, -1.55], [1.6, 1.55], [-1.0, 1.55], [3.5, -1.5], [3.5, 1.5]]) {
    const f = figure('#FF698F', '#3a3530', '#FFFFFF');
    f.group.position.set(x, 0.08, z);
    f.group.rotation.y = Math.PI / 2;
    f.group.add(box(0.48, 0.12, 0.26, '#F2CD37', 0, 0.75, 0));
    proc.add(f.group);
    footmen.push(f);
  }
  for (const [x, z] of [[-4.0, -1.0], [-4.0, 1.0], [-5.5, -1.0], [-5.5, 1.0]]) {
    const f = figure('#FF698F', '#3a3530', '#FF698F');
    f.group.position.set(x, 0.08, z);
    f.group.rotation.y = Math.PI / 2;
    f.group.add(box(0.5, 0.5, 0.26, '#F2CD37', 0, 0.68, 0), round(0.24, 0.05, '#3a3530', 0, 1.62, 0, 14));
    f.right.add(round(0.03, 2.0, '#5c3a21', 0.07, -0.5, 0.06, 6));
    proc.add(f.group);
    footmen.push(f);
  }
  troop(-8.5, '#6074A1', '#FF698F', '#3a3530');

  // Rain: streaks falling over the route.
  const N = 900;
  const rp = new Float32Array(N * 6);
  const drops = Array.from({ length: N }, () => new Vector3((Math.random() - 0.5) * 70, Math.random() * 20, (Math.random() - 0.5) * 26));
  const rainGeo = new BufferGeometry();
  rainGeo.setAttribute('position', new BufferAttribute(rp, 3));
  const rain = new LineSegments(rainGeo, new LineBasicMaterial({ color: '#dfe8f2', transparent: true, opacity: 0.55 }));
  rain.frustumCulled = false;
  scene.add(rain);

  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 12;
  const V = 1.35;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      const px = -14 + V * t;
      proc.position.x = px;
      const d = V * t;
      for (const w of coach.wheels) w.rotation.z = -d / (w.position.y > 0.8 ? 0.95 : 0.7);
      coach.body.rotation.z = 0.02 * Math.sin(t * 3.1);
      coach.body.rotation.x = 0.015 * Math.sin(t * 2.3);
      coach.queen.right.rotation.x = -1.6 - 0.2 * Math.sin(t * 2.5);
      coach.queen.right.rotation.z = 0.25 * Math.sin(t * 2.5);
      greys.forEach((h, k) => gallop(h, t * 0.42 + k * 0.7, 0.45));
      cavalry.forEach((m, k) => {
        gallop(m, t * 0.42 + k * 0.9, 0.45);
        m.head.rotation.x = 0.1 + 0.08 * Math.sin(t * 3 + k);
      });
      postilions.forEach((f, k) => (f.group.position.y = 0.92 + 0.03 * Math.abs(Math.sin(t * 4.6 + k))));
      footmen.forEach((f, k) => {
        const h = walk(f, d, k * 0.5, 0.36, true);
        f.group.position.y = 0.08 + h;
      });
      royalStd.update(t, 0, 0.15);
      flags.forEach((f, k) => (f.rotation.y = 0.18 * Math.sin(t * 2.2 + k)));
      // The crowd cheers as the coach comes by; the guards present arms.
      crowds.forEach((f, k) => {
        const near = smooth(-10, -2, px - f.group.position.x) * (1 - smooth(8, 14, px - f.group.position.x));
        if (f.group.userData.umbrella) {
          f.left.rotation.x = -2.4 * near - 0.1 + 0.2 * Math.sin(t * 6 + k) * near;
        } else cheer(f, t, 0.3 + 0.7 * near, k);
      });
      guards.forEach((f) => {
        const near = smooth(-6, -1, px - f.group.position.x) * (1 - smooth(6, 10, px - f.group.position.x));
        f.left.rotation.x = -0.15 - 0.9 * near;
      });
      // The rain falls and slants a little in the wind.
      const c0 = camera.position;
      for (let i = 0; i < N; i++) {
        const p = drops[i];
        p.y -= 14 * dt;
        p.x -= 1.5 * dt;
        if (p.y < 0) {
          p.y += 20;
          p.x = c0.x + (Math.random() - 0.5) * 70;
          p.z = (Math.random() - 0.5) * 26;
        }
        rp.set([p.x, p.y, p.z, p.x + 0.05, p.y + 0.45, p.z], i * 6);
      }
      rainGeo.attributes.position.needsUpdate = true;
      camKeys(camera, [
        [0, [-3, 4.0, 7.8], [8, 1.6, 0]],
        [5, [-6, 3.9, 7.3], [-8, 2.0, 0]],
        [8.5, [1, 4.2, 7.1], [-3, 2.0, 0]],
        [D, [6, 13, 18], [34, 2, 0]],
      ], t);
    },
  };
}

//@@SCENES@@

export const SCENES: SceneDef[] = [
  { test: /^magna carta$/i, build: paced(magnaCarta), caption: 'Runnymede, by the Thames · 15 June 1215' },
  { test: /^the globe theatre$/i, build: paced(globeTheatre), caption: 'The Globe, Bankside, London · 1599' },
  { test: /^stephenson.s rocket$/i, build: paced(rocket), caption: 'The Rainhill Trials, Lancashire · October 1829' },
  { test: /^the great exhibition$/i, build: paced(greatExhibition), caption: 'The Crystal Palace, Hyde Park · 1 May 1851' },
  { test: /^the coronation of elizabeth ii$/i, build: paced(coronation), caption: 'The Mall, London · 2 June 1953' },
  { test: /^the great fire of london$/i, build: paced(greatFire), caption: 'By the Thames, near Pudding Lane · 2 September 1666' },
];
