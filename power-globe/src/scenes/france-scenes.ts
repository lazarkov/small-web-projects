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

import { baseplate, brick, figure, mesh, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The history of France in toy bricks: Joan of Arc riding into Orléans,
 * Louis XIV's Versailles, the sun of Austerlitz, the Eiffel Tower going up,
 * the lorries of the Voie Sacrée at Verdun and May 1968.
 *
 * The helpers at the top (lights, boxes, walking minifigures, horses, flags,
 * crowds) are exported for the Spanish and Portuguese scenes too.
 */

// ------------------------------------------------------------------ helpers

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

// ------------------------------------------------- ships of the age of sail

/** A triangular plate: a lateen sail, a pennant. Double-sided, in the x-y plane. */
export function triangle(a: [number, number], b: [number, number], c: [number, number], m: Mat): Mesh {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([...a, 0, ...b, 0, ...c, 0]), 3));
  geo.computeVertexNormals();
  const mat = asMat(m).clone();
  (mat as MeshStandardMaterial).side = DoubleSide;
  return mesh(geo, mat);
}

/** A red cross on a sail (the Order of Christ, the crusade cross), on both faces of a sail facing `axis`. */
function sailCross(parent: Object3D, x: number, y: number, size: number, axis: 'x' | 'z', color = '#c8102e'): void {
  for (const s of [-1, 1]) {
    const off = s * 0.1;
    const arm = size * 0.22;
    if (axis === 'x') {
      parent.add(box(0.02, size, arm, color, x + off, y - size / 2, 0), box(0.02, arm, size, color, x + off, y - arm / 2, 0));
    } else {
      parent.add(box(arm, size, 0.02, color, x, y - size / 2, off), box(size, arm, 0.02, color, x, y - arm / 2, off));
    }
  }
}

/**
 * A brick-built caravel or nau of the 15th-16th centuries, bow toward +x:
 * a short, deep hull of stacked bricks, a high stern castle, and masts rigged
 * from bow to stern as `rig` lists them - 'square' sails across the ship,
 * 'lateen' triangles along it - each with a red cross. `len` is in 2-stud
 * slices (12 is a caravel, 16 a nau). Returns the sails, to belly in the wind.
 */
export function caravel(opts: { rig: ('square' | 'lateen')[]; len?: number; hull?: string; cross?: boolean; flag?: string[] }) {
  const g = new Group();
  const slices = opts.len ?? 12;
  const hull = opts.hull ?? '#7a4a28';
  const half = ((slices - 1) / 2) * 2 * STUD;
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 2 * STUD;
    const bow = Math.max(0, (k - slices * 0.62) / (slices * 0.38));
    for (let layer = 0; layer < 4; layer++) {
      const beam = Math.max(2, Math.round((layer === 0 ? 6 : layer === 1 ? 8 : 10) * (1 - 0.7 * bow * bow)));
      const top = layer === 3;
      const color = layer === 2 ? '#F2CD37' : top ? '#b08a5a' : hull;
      const b = brick(2, beam, 3, color, top);
      b.position.set(x, 0.3 + layer * 3 * PLATE, 0);
      g.add(b);
    }
    const aft = k < Math.round(slices * 0.25);
    if (aft || k >= slices - 2) {
      // The stern castle aft, a small forecastle at the bow.
      const courses = aft ? 2 : 1;
      for (let layer = 4; layer < 4 + courses; layer++) {
        const beam = Math.max(2, Math.round(10 * (1 - 0.7 * bow * bow)));
        const b = brick(2, beam, 3, layer === 3 + courses ? '#b08a5a' : hull, layer === 3 + courses);
        b.position.set(x, 0.3 + layer * 3 * PLATE, 0);
        g.add(b);
      }
    }
  }
  const deck = 0.3 + 4 * 3 * PLATE;
  const wood = plastic('#5c3a21');
  const canvas = plastic('#f4f1ea');
  const bowsprit = mesh(new CylinderGeometry(0.08, 0.12, 3.2, 10), wood, half + 1.2, deck + 0.9);
  bowsprit.rotation.z = -Math.PI / 2 + 0.4;
  g.add(bowsprit);
  const sails: Mesh[] = [];
  const n = opts.rig.length;
  const rig: number[] = [];
  opts.rig.forEach((kind, i) => {
    // Masts spaced from forward to aft; the mainmast (second, or the only one) tallest.
    const x = n === 1 ? 0 : half * 0.55 - (i * (half * 1.45)) / (n - 1);
    const main = n === 1 || i === (n > 2 ? 1 : 0);
    const h = main ? 8 : 6.4;
    g.add(mesh(new CylinderGeometry(0.12, 0.14, h, 10), wood, x, deck + h / 2));
    if (kind === 'square') {
      for (const [y, w] of (main ? [[0.5, 11], [0.82, 7]] : [[0.52, 9]]) as [number, number][]) {
        const yard = brick(1, w, 1, '#5c3a21', false);
        yard.position.set(x, deck + h * y, 0);
        g.add(yard);
        const sh = h * (main && y < 0.6 ? 0.34 : 0.26);
        const sail = mesh(new BoxGeometry(0.08, sh, w * STUD * 0.92), canvas, x + 0.12, deck + h * y - sh / 2);
        sail.userData.square = true;
        g.add(sail);
        sails.push(sail);
        if (opts.cross !== false && y < 0.6) sailCross(g, x + 0.12, deck + h * y - sh * 0.15, sh * 0.62, 'x');
        rig.push(x, deck + h * y, 0, x - 0.6, deck, 1.8, x, deck + h * y, 0, x - 0.6, deck, -1.8);
      }
    } else {
      // A long yard slung from the masthead, low forward and high aft, and a triangle of canvas under it.
      const L = h * (n > 1 && i === n - 1 ? 0.85 : 1.15);
      const fx = x + L * 0.42;
      const fy = deck + h * 0.35;
      const ax = x - L * 0.5;
      const ay = deck + h * 1.02;
      const yard = mesh(new CylinderGeometry(0.06, 0.06, 1, 8), wood);
      span(yard, new Vector3(fx, fy, 0.18), new Vector3(ax, ay, 0.18));
      g.add(yard);
      const sail = triangle([fx, fy], [ax, ay], [x - 0.5, deck + 0.7], canvas);
      sail.position.z = 0.1;
      g.add(sail);
      sails.push(sail);
      if (opts.cross !== false) {
        const cx = x - L * 0.08;
        const cy = deck + h * 0.68;
        const s = h * 0.24;
        for (const zz of [0.03, 0.17]) g.add(box(s * 0.22, s, 0.02, '#c8102e', cx, cy - s / 2, zz), box(s, s * 0.22, 0.02, '#c8102e', cx, cy - s * 0.11, zz));
      }
    }
    rig.push(x, deck + h, 0, x + (i === 0 ? half + 2.2 - x : 3.5), deck + (i === 0 ? 1.4 : 2.2), 0);
  });
  if (opts.flag) {
    const f = flagPole(bands(opts.flag, 1.0, 0.6), 1.6, '#5c3a21');
    f.position.set(-half + 0.2, deck + 6 * PLATE, 0);
    g.add(f);
  }
  const rigGeo = new BufferGeometry();
  rigGeo.setAttribute('position', new BufferAttribute(new Float32Array(rig), 3));
  g.add(new LineSegments(rigGeo, new LineBasicMaterial({ color: '#1e1a16', transparent: true, opacity: 0.75 })));
  solid(g, 'ship', -half - 0.6, half + 2.6, -2.1, 2.1, 0, 10);
  return { group: g, sails, deck, length: half * 2 + 2.5 };
}

/**
 * Ride a ship (or a boat) on the swell at (x, z), heading `yaw` (0 = bow
 * toward +x): heaving with the water and pitching and rolling with its slope.
 * A `caravel()` hull's keel is 0.3 above its origin: a `sink` near 1 sets it in the water.
 */
export function ride(o: Object3D, sea: ReturnType<typeof water>, x: number, z: number, t: number, yaw = 0, sink = 0.25, len = 6): void {
  const h = (dx: number, dz: number) => sea.height(x + dx, z + dz, t);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const fore = h(c * len * 0.5, -s * len * 0.5) - h(-c * len * 0.5, s * len * 0.5);
  const side = h(s * 1.5, c * 1.5) - h(-s * 1.5, -c * 1.5);
  o.position.set(x, h(0, 0) - sink, z);
  o.rotation.set(0, yaw, 0);
  o.rotateZ(Math.atan2(fore, len) * 0.9);
  o.rotateX(-Math.atan2(side, 3) * 0.9);
}

/** Belly square sails in the wind: a slow breathing thickness (at most ~1.9x, so the crosses stay clear). */
export function breathe(sails: Mesh[], t: number, amount = 1): void {
  sails.forEach((s, k) => {
    if (s.userData.square) s.scale.x = 1 + amount * (0.75 + 0.15 * Math.sin(t * 1.3 + k));
  });
}

/** Spots for a crowd: a jittered grid of `n` places in a rectangle, at least `gap` apart. */
export function spots(n: number, x0: number, x1: number, z0: number, z1: number, seed = 1, gap = 0.62): [number, number][] {
  const out: [number, number][] = [];
  let k = 0;
  const rand = () => {
    const v = Math.sin(seed * 127.1 + k++ * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  let tries = 0;
  while (out.length < n && tries < n * 60) {
    tries++;
    const x = x0 + rand() * (x1 - x0);
    const z = z0 + rand() * (z1 - z0);
    if (out.every(([a, b]) => Math.hypot(a - x, b - z) >= gap)) out.push([x, z]);
  }
  return out;
}

/** Arms up and down in a cheer, `k` a per-figure phase; `on` 0..1 how much. */
export function cheer(f: Fig, t: number, k: number, on = 1): void {
  f.right.rotation.x = -(0.2 + on * (2.4 + 0.35 * Math.sin(t * 7 + k)));
  f.left.rotation.x = -(0.2 + on * (k % 3 === 0 ? 2.3 + 0.35 * Math.sin(t * 7 + k + 1.3) : 0.3));
}

// ------------------------------------------------------- Joan of Arc at Orléans

/** A half-timbered town house, its front toward +z (or -z with ry = PI), base at y = 0. */
export function timberHouse(w: number, d: number, h: number, wall: string, beam = '#5c3a21', roofC = '#6C6E68', lit?: Material): Group {
  const g = new Group();
  g.add(box(w, h, d, wall, 0, 0, 0));
  // Oak framing on the front: posts, rails, braces.
  const b = plastic(beam);
  for (let i = 0; i <= Math.round(w / 1.1); i++) g.add(box(0.12, h, 0.06, b, -w / 2 + 0.06 + (i * (w - 0.12)) / Math.round(w / 1.1), 0, d / 2 + 0.02));
  for (const y of [0, h * 0.48, h - 0.12]) g.add(box(w, 0.12, 0.07, b, 0, y, d / 2 + 0.03));
  for (let i = 0; i < Math.round(w / 1.1); i++) {
    const x = -w / 2 + ((i + 0.5) * w) / Math.round(w / 1.1);
    g.add(box(0.08, h * 0.5, 0.05, b, x, h * 0.48, d / 2 + 0.035).rotateZ(i % 2 ? 0.5 : -0.5));
  }
  g.add(roof(w + 0.2, d + 0.3, h * 0.55, roofC, 0, h, 0));
  g.add(box(0.36, 0.9, 0.36, '#AA7D55', w * 0.25, h + h * 0.25, -d * 0.15));
  const win = new Panes();
  win.grid(-w / 2 + 0.55, 0.75, d / 2 + 0.05, 0, Math.max(1, Math.floor(w / 1.1)), 1, 1.1, 1, 0.38, 0.55);
  win.grid(-w / 2 + 0.55, h * 0.48 + 0.55, d / 2 + 0.05, 0, Math.max(1, Math.floor(w / 1.1)), 1, 1.1, 1, 0.38, 0.55);
  g.add(win.build(lit ?? plastic('#3a3530')));
  return solid(g, 'house', -w / 2, w / 2, -d / 2, d / 2 + 0.1, 0, h + h * 0.55);
}

/** A torch held up in a minifig's hand; returns the flame, to flicker. */
function torchIn(f: Fig, flame: Material): Mesh {
  const g = new Group();
  g.add(round(0.035, 0.7, '#5c3a21', 0, 0, 0, 6));
  const fl = mesh(new ConeGeometry(0.12, 0.42, 8), flame, 0, 0.92);
  g.add(fl, mesh(new SphereGeometry(0.12, 8, 6), flame, 0, 0.76), round(0.07, 0.1, '#3a3530', 0, 0.64, 0, 8));
  g.position.set(0.07, -0.42, 0.05);
  g.rotation.x = 1.2;
  f.right.add(g);
  f.right.rotation.x = -1.2;
  return fl;
}

function joanOrleans(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#141a33', '#3b3a5a', 30, 150);
  scene.add(new HemisphereLight('#4a5a8a', '#2a2420', 0.65));
  const moon = new DirectionalLight('#9fb4e6', 0.6);
  moon.position.set(-20, 40, -30);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 });
  scene.add(moon, moon.target);
  scene.add(baseplate(200, '#6C6E68'));
  // The street, cobbled, from the gate to us.
  scene.add(slab(6.4, 40, 0.08, '#A0A5A9', 0, 0, -6));
  const flame = glow('#ff8a1e', { toneMapped: false });
  const lit = glow('#f8bb3d');

  // The town wall across the street with the Porte de Bourgogne: two round towers and an arch.
  const stone = '#A0A5A9';
  const wall = new Group();
  for (const side of [-1, 1]) {
    wall.add(box(20, 6, 1.6, stone, side * 12.8, 0, 0));
    for (let k = 0; k < 12; k++) wall.add(brick(2, 4, 3, stone).translateX(side * (6.4 + k * 1.6)).translateY(6));
    wall.add(round(2.0, 8.5, stone, side * 4, 0, 0.3, 22), mesh(new ConeGeometry(2.4, 2.6, 22), plastic('#6074A1'), side * 4, 9.8, 0.3));
    for (const y of [3, 6]) wall.add(box(0.18, 0.8, 0.1, '#3a3530', side * 4, y, 2.32));
  }
  // Over the gate: the gatehouse floor and its lit window.
  wall.add(box(5.6, 2.8, 1.6, stone, 0, 5.4, 0), box(0.8, 0.9, 0.1, lit, 0, 6.3, 0.82), box(4.2, 0.3, 0.1, '#6C6E68', 0, 5.4, 0.82));
  for (let k = 0; k < 4; k++) wall.add(brick(2, 4, 3, stone).translateX(-1.8 + k * 1.2).translateY(8.2));
  wall.position.set(0, 0, -14);
  scene.add(wall);
  solid(wall, 'town wall', -24, -2, -0.8, 0.8, 0, 6);
  // The cathedral's towers beyond the wall.
  const cath = new Group();
  for (const x of [-2.2, 2.2]) cath.add(box(3, 16, 3, '#E4CD9E', x, 0, 0), brick(8, 8, 3, '#E4CD9E').translateX(x).translateY(16));
  cath.add(box(7.4, 11, 6, '#E4CD9E', 0, 0, -4), roof(7.6, 6.4, 3, '#6074A1', 0, 11, -4).rotateY(Math.PI / 2));
  cath.add(new Panes().grid(-2.8, 9, 1.52, 0, 2, 2, 4.4, 3, 0.6, 1.6).build(lit));
  cath.position.set(7, 0, -32);
  scene.add(cath);

  // Houses either side, lamplit.
  const walls = ['#E4CD9E', '#FFFFFF', '#F6D7B3', '#E4CD9E', '#FFFFFF'];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const w = 3.4;
      const h = 4.4 + ((k + (side > 0 ? 1 : 0)) % 3) * 0.7;
      const hs = timberHouse(w, 3.4, h, walls[(k + (side > 0 ? 2 : 0)) % 5], '#5c3a21', k % 2 ? '#6C6E68' : '#AA7D55', lit);
      hs.rotation.y = -side * Math.PI / 2;
      hs.position.set(side * 6.2, 0, -11 + k * 3.6);
      scene.add(hs);
    }
  }

  // The crowd along both sides, torches up; children at the front.
  const torsos = ['#3d5a80', '#8c2f2f', '#E4CD9E', '#4f6b3a', '#AA7D55', '#AC78BA', '#6074A1'];
  const hats = ['#5c3a21', null, '#FFFFFF', '#3a3530', null, '#FF698F'];
  const crowd: { f: Fig; z: number; k: number; torch?: Mesh }[] = [];
  const flames: Mesh[] = [];
  let k = 0;
  for (const side of [-1, 1]) {
    for (const [x, z] of spots(26, 2.7, 4.2, -12.4, 5.5, side > 0 ? 3 : 7, 0.66)) {
      const f = person(scene, torsos[k % 7], hats[k % 6], k % 3 ? '#3a3530' : '#5c3a21', side * x, 0.08, z, -side * Math.PI / 2 + Math.sin(k) * 0.4);
      const item: { f: Fig; z: number; k: number; torch?: Mesh } = { f, z, k };
      if (k % 3 === 0) {
        item.torch = torchIn(f, flame);
        flames.push(item.torch);
      }
      crowd.push(item);
      k++;
    }
  }
  // A few torchlights for the street.
  const torchLights: PointLight[] = [];
  for (const [x, z] of [[-3.3, -9], [3.3, -5], [-3.3, -1], [3.3, 3], [0, -13]]) {
    const l = new PointLight('#ffb35a', 9, 11, 1.6);
    l.position.set(x, 2.6, z);
    scene.add(l);
    torchLights.push(l);
  }

  // The relief column: Joan in white armour with her banner, the Bastard of Orléans beside her, knights and men-at-arms.
  const armour = '#E4E4E4';
  const joan = mounted(scene, '#FFFFFF', armour, null, armour, '#24305e');
  joan.rider.group.add(box(0.34, 0.12, 0.3, '#AA7D55', 0, 1.56, 0)); // short cropped hair
  const banner = new Group();
  banner.add(round(0.04, 3.2, '#AA7D55', 0, 0, 0, 8));
  const cloth = new Group();
  cloth.position.set(0.05, 3.1, 0);
  cloth.add(box(1.3, 0.9, 0.04, '#FFFFFF', 0.65, -0.45, 0));
  for (const [x, y] of [[0.3, -0.25], [0.65, -0.55], [1.0, -0.25]]) cloth.add(box(0.14, 0.18, 0.06, '#F2CD37', x, y, 0));
  banner.add(cloth);
  banner.position.set(0.07, -0.42, 0.05);
  banner.rotation.x = 1.25;
  joan.rider.right.add(banner);
  joan.rider.right.rotation.x = -1.25;
  const dunois = mounted(scene, '#5c3a21', '#c8102e', '#3a3530', '#3a3530', '#F2CD37');
  const knights = [0, 1, 2, 3].map((i) => {
    const m = mounted(scene, ['#AA7D55', '#3a3530', '#E4CD9E', '#6C6E68'][i], ['#24305e', '#A0A5A9', '#4f6b3a', '#A0A5A9'][i], '#A0A5A9', '#6C6E68', '#c8102e');
    const lance = new Group();
    lance.add(round(0.04, 3.0, '#AA7D55', 0, 0, 0, 6), mesh(new ConeGeometry(0.06, 0.25, 6), plastic('#E4E4E4'), 0, 3.1));
    lance.add(triangle([0.05, 2.9], [0.75, 2.75], [0.05, 2.55], i % 2 ? '#24305e' : '#FFFFFF'));
    lance.position.set(0.07, -0.42, 0.05);
    lance.rotation.x = 1.3;
    m.rider.right.add(lance);
    m.rider.right.rotation.x = -1.3;
    return m;
  });
  const foot = [0, 1, 2, 3, 4, 5].map((i) => {
    const f = person(scene, i % 2 ? '#24305e' : '#A0A5A9', '#A0A5A9', '#3a3530', 0, 0.08, -30);
    const pike = new Group();
    pike.add(round(0.03, 2.6, '#AA7D55', 0, 0, 0, 6), mesh(new ConeGeometry(0.05, 0.25, 6), plastic('#E4E4E4'), 0, 2.7));
    pike.position.set(0.07, -0.42, 0.05);
    pike.rotation.x = 1.3;
    f.right.add(pike);
    if (i % 3 === 1) {
      const t = torchIn(f, flame);
      flames.push(t);
      f.left.rotation.x = -0.2;
    }
    return f;
  });
  // A supply cart, the reason for the convoy: food for the besieged town.
  const wagon = cart('#AA7D55');
  for (const [x, z] of [[-0.4, -0.5], [0.4, -0.5], [0, 0.4]]) wagon.group.add(round(0.32, 0.7, '#E4CD9E', x, wagon.bed, z, 12));
  const wagonHorse = horse('#AA7D55');
  scene.add(wagon.group, wagonHorse.group);

  const camera = new PerspectiveCamera(44, aspect, 0.1, 300);
  const D = 10;
  // Where along the street (z) the column's head is at time t: through the gate at a walk, slowing as the crowd closes in.
  const head = (t: number) => -16.5 + 1.85 * t - 0.05 * t * t;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      void dt;
      const z0 = head(t);
      const place = (m: ReturnType<typeof mounted>, x: number, z: number, k: number) => {
        m.group.position.set(x, 0.08 + Math.abs(Math.sin(t * 3.4 + k)) * 0.04, z);
        m.group.rotation.y = 0;
        gallop(m, t * 0.32 + k, 0.45, k);
      };
      place(joan, -0.15, z0, 0);
      place(dunois, 1.55, z0 - 1.6, 1.3);
      knights.forEach((m, i) => place(m, i % 2 ? 1.3 : -1.3, z0 - 4.0 - Math.floor(i / 2) * 2.7, 2 + i));
      // Men-at-arms on foot in step behind, then the cart.
      foot.forEach((f, i) => {
        const z = z0 - 9.6 - Math.floor(i / 3) * 1.1;
        f.group.position.set(-1.1 + (i % 3) * 1.1, 0.08 + walk(f, 1.45 * t, 0, 0.38, false), z);
        f.group.rotation.y = 0;
      });
      const cz = z0 - 14.5;
      wagonHorse.group.position.set(0, 0.08, cz + 2.9);
      gallop(wagonHorse, t * 0.32, 0.4);
      wagon.group.position.set(0, 0.08, cz);
      wagon.wheels.forEach((w) => (w.rotation.x = (1.45 * t) / 0.55));
      // The banner streams; Joan turns to the crowd and lifts it.
      cloth.rotation.y = Math.sin(t * 2.2) * 0.25;
      joan.rider.group.rotation.y = 0.5 * Math.sin(t * 0.7) * smooth(5, 6, t);
      joan.rider.left.rotation.x = -0.6 - 1.2 * smooth(7, 8, t);
      dunois.rider.right.rotation.x = -0.4 - 0.2 * Math.sin(t * 1.3);
      // The crowd cheers as she draws level; torches wave.
      for (const { f, z, k, torch } of crowd) {
        const near = 1 - smooth(1.5, 6, Math.abs(z - z0));
        const on = Math.max(near, 0.25 * smooth(2, 4, t));
        if (torch) {
          f.right.rotation.x = -1.2 - 0.6 * on - 0.15 * Math.sin(t * 6 + k) * on;
          f.left.rotation.x = -2.2 * on * (k % 2);
        } else cheer(f, t, k, on);
        f.group.position.y = 0.08 + Math.max(0, Math.sin(t * 8 + k)) * 0.08 * near;
      }
      const flick = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 6.3);
      flames.forEach((fl, i) => (fl.scale.y = 0.8 + 0.4 * Math.abs(Math.sin(t * 9 + i))));
      flame.color.setRGB(1, 0.42 + 0.12 * flick, 0.08);
      torchLights.forEach((l, i) => (l.intensity = 8 + 2 * Math.sin(t * 11 + i * 2) * Math.sin(t * 4.1 + i)));
      // The camera, low in the street, eases back before the column and rises.
      const c = smooth(0, D, t);
      const near = smooth(4.5, D, t);
      camera.position.set(1.4 + 0.6 * near - 0.3 * c, 4.4 - 0.5 * near, 10 + (z0 + 7.2 - 10) * near);
      camera.lookAt(-0.1, 2.3 + 0.2 * near, Math.max(z0, -12) - 1.5 + 0.5 * near);
    },
  };
}

// ---------------------------------------------------------------- Versailles

/** A full-bottomed periwig of the 1680s on a minifig: curls to the shoulders. */
export function wig(f: Fig, color = '#5c3a21'): void {
  f.group.add(box(0.44, 0.44, 0.2, color, 0, 1.02, -0.1), round(0.2, 0.22, color, 0, 1.42, -0.02, 16));
  for (const x of [-0.19, 0.19]) f.group.add(box(0.12, 0.42, 0.24, color, x, 1.0, 0.02));
}

/** A court lady: a wide skirt over the legs and a tall lace fontange. */
export function lady(parent: Object3D, gown: string, x: number, z: number, ry = 0, hair = '#3a3530'): Fig {
  const f = person(parent, gown, null, gown, x, 0, z, ry);
  f.group.add(mesh(new CylinderGeometry(0.22, 0.42, 0.72, 16), plastic(gown), 0, 0.36));
  f.group.add(round(0.17, 0.12, hair, 0, 1.45, -0.02, 14), box(0.26, 0.32, 0.05, '#FFFFFF', 0, 1.5, 0.08));
  return f;
}

function versailles(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#7fb0e6', '#fff4e0', 60, 260);
  light(scene, '#fff6e8', '#b0a070', 1.15, 2.2, [30, 40, 35]);
  scene.add(baseplate(260, '#A0BCAC'));
  const goldM = gold();
  // The terrace and the gravel walks.
  scene.add(slab(60, 14, 0.16, '#E4CD9E', 0, 0, -14), slab(4, 40, 0.16, '#E4CD9E', 0, 0, 8));
  for (const z of [4, 14]) scene.add(slab(40, 2.4, 0.16, '#E4CD9E', 0, 0, z));
  // Lawns and clipped box-hedge parterres between the walks.
  for (const [x, z] of [[-8, 9], [8, 9], [-8, 19], [8, 19]]) {
    scene.add(slab(10, 7, 0.24, '#DFEEA5', x, 0, z));
    for (const dx of [-3, 0, 3]) scene.add(slab(0.6, 5.4, 0.48, '#4b8a3c', x + dx, 0, z), slab(2.2, 0.6, 0.48, '#4b8a3c', x + dx * 0.6, 0, z));
  }
  // Clipped yews, cones on round tubs, along the walks.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const yew = new Group();
      yew.add(round(0.34, 0.3, '#FFFFFF', 0, 0, 0, 12), mesh(new ConeGeometry(0.4, 1.6, 12), plastic('#3e7a35'), 0, 1.1), mesh(new SphereGeometry(0.15, 8, 6), plastic('#3e7a35'), 0, 2.0));
      yew.position.set(side * 3.2, 0.16, [6.5, 9, 11.5, 16.5, 19, 21.5][k]);
      scene.add(solid(yew, 'yew', -0.4, 0.4, -0.4, 0.4, 0, 2.1));
    }
  }

  // The palace's garden front: two storeys of tall arched windows over a rusticated base, a balustrade and trophies on the roofline.
  const P = new Group();
  const PZ = -22;
  const stone = '#F6D7B3';
  for (const [x, w, d] of [[0, 22, 4], [-18, 14, 3], [18, 14, 3]] as [number, number, number][]) {
    const z = x === 0 ? 1.6 : 0;
    P.add(box(w, 3.2, d, '#E4CD9E', x, 0, z), box(w, 5.4, d, stone, x, 3.2, z), box(w + 0.3, 0.3, d + 0.3, '#FFFFFF', x, 3.2, z), box(w + 0.3, 0.5, d + 0.3, '#FFFFFF', x, 8.6, z));
    // Balustrade and urns.
    for (let i = 0; i < w / 0.8; i++) P.add(box(0.14, 0.6, 0.14, '#FFFFFF', x - w / 2 + 0.4 + i * 0.8, 9.1, z + d / 2 - 0.1));
    P.add(box(w, 0.12, 0.3, '#FFFFFF', x, 9.7, z + d / 2 - 0.1));
    for (let i = 0; i < w / 3; i++) P.add(mesh(new SphereGeometry(0.28, 10, 8), goldM, x - w / 2 + 1.5 + i * 3, 10.1, z + d / 2 - 0.1));
  }
  const wins = new Panes();
  const arch: [number, number][] = [];
  for (let i = 0; i < 46; i++) {
    const x = -24.5 + i * 1.07;
    const z = Math.abs(x) < 11 ? 3.62 : 1.52;
    wins.add(x, 4.9, z, 0.62, 2.6);
    wins.add(x, 1.7, z, 0.55, 1.6);
    arch.push([x, z]);
  }
  P.add(wins.build(new MeshStandardMaterial({ color: '#9FC3E9', roughness: 0.1, metalness: 0.2, emissive: '#7fa8d8', emissiveIntensity: 0.25 })));
  // The Hall of Mirrors' centre: paired columns and statues.
  for (let i = 0; i < 8; i++) {
    const x = -7 + i * 2;
    P.add(round(0.2, 5.0, '#FFFFFF', x - 0.25, 3.5, 3.9, 12), round(0.2, 5.0, '#FFFFFF', x + 0.25, 3.5, 3.9, 12), box(0.9, 0.5, 0.5, '#FFFFFF', x, 8.6, 3.9));
    P.add(round(0.16, 0.9, '#E4E4E4', x, 9.9, 3.5, 10));
  }
  P.position.z = PZ;
  scene.add(solid(P, 'palace', -25, 25, -2, 5.6, 0, 10));
  // Steps down from the terrace.
  for (let i = 0; i < 3; i++) scene.add(slab(10 - i * 0.6, 0.6, 0.16 * (3 - i), '#FFFFFF', 0, 0, -15.6 - i * 0.6));

  // The parterre d'eau: two great basins with bronze figures and jets.
  const sprays: { s: ReturnType<typeof spray>; at: Vector3[] }[] = [];
  for (const side of [-1, 1]) {
    const x = side * 9;
    const z = -13;
    scene.add(slab(11, 6.6, 0.4, '#FFFFFF', x, 0, z));
    const pool = water(10, '#36AEBF', 0.02, 20, true);
    pool.mesh.scale.set(1, 1, 0.58);
    pool.mesh.position.set(x, 0.42, z);
    scene.add(pool.mesh);
    solid(new Object3D(), 'basin', x - 5.5, x + 5.5, z - 3.3, z + 3.3, 0, 0.6);
    const at: Vector3[] = [];
    for (const [dx, dz] of [[-3, 0], [0, 0], [3, 0]]) {
      scene.add(round(0.35, 0.6, '#AA7D55', x + dx, 0.4, z + dz, 12), mesh(new SphereGeometry(0.3, 10, 8), goldM, x + dx, 1.25, z + dz));
      at.push(new Vector3(x + dx, 1.5, z + dz));
    }
    const s = spray(1400, '#e8f6ff', 0.32);
    scene.add(s.points);
    sprays.push({ s, at });
  }

  // The court: courtiers lining the central walk, ready to bow.
  const silks = ['#AC78BA', '#E4ADC8', '#36AEBF', '#F8BB3D', '#FF698F', '#9FC3E9', '#FFFFFF', '#A0BCAC'];
  const wigs = ['#5c3a21', '#3a3530', '#E4CD9E', '#AA7D55'];
  const line: { f: Fig; z: number; k: number; side: number }[] = [];
  for (let k = 0; k < 18; k++) {
    const side = k % 2 ? 1 : -1;
    const z = -6 + Math.floor(k / 2) * 1.6;
    const x = side * 2.4;
    const ry = -side * Math.PI / 2;
    let f: Fig;
    if (k % 3 === 1) f = lady(scene, silks[(k + 3) % 8], x, z, ry);
    else {
      f = person(scene, silks[k % 8], null, k % 4 ? '#FFFFFF' : silks[(k + 2) % 8], x, 0.16, z, ry);
      wig(f, wigs[k % 4]);
      if (k % 4 === 0) f.group.add(round(0.32, 0.05, '#3a3530', 0, 1.6, 0, 16), round(0.18, 0.16, '#3a3530', 0, 1.64, 0, 16), box(0.06, 0.32, 0.06, '#FFFFFF', 0.18, 1.8, 0).rotateZ(-0.4));
    }
    f.group.position.y = 0.16;
    line.push({ f, z, k, side });
  }

  // The Sun King and his train: blue velvet, gold, a red-heeled stride and a cane; pages, a captain of the guard, ladies.
  const king = person(scene, '#24305e', null, '#24305e', 0, 0.16, -15);
  wig(king, '#3a3530');
  king.group.add(round(0.34, 0.05, '#3a3530', 0, 1.62, 0, 16), round(0.19, 0.18, '#3a3530', 0, 1.66, 0, 16));
  king.group.add(box(0.1, 0.4, 0.04, '#FFFFFF', 0.24, 1.82, 0).rotateZ(-0.5), box(0.08, 0.5, 0.03, '#F2CD37', -0.06, 0.65, 0.125).rotateZ(-0.6));
  for (const x of [-0.11, 0.11]) king.group.add(box(0.2, 0.06, 0.28, '#c8102e', x, 0.0, 0.01));
  king.right.add(box(0.04, 1.0, 0.04, '#F2CD37', 0.07, -0.85, 0.05));
  const train: { f: Fig; dx: number; dz: number }[] = [];
  const pushTrain = (f: Fig, dx: number, dz: number) => train.push({ f, dx, dz });
  const page1 = person(scene, '#c8102e', null, '#FFFFFF', 0, 0.16, -30);
  wig(page1, '#E4CD9E');
  pushTrain(page1, -0.75, -1.3);
  const page2 = person(scene, '#c8102e', null, '#FFFFFF', 0, 0.16, -30);
  wig(page2, '#AA7D55');
  pushTrain(page2, 0.75, -1.3);
  const captain = person(scene, '#24305e', '#3a3530', '#c8102e', 0, 0.16, -30);
  captain.right.add(round(0.03, 2.4, '#AA7D55', 0.07, -0.42, 0.05, 6).rotateX(1.3));
  captain.right.rotation.x = -1.3;
  pushTrain(captain, -0.8, -2.7);
  for (let i = 0; i < 2; i++) {
    const l = lady(scene, ['#AC78BA', '#E4ADC8'][i], 0, -30);
    l.group.position.y = 0.16;
    pushTrain(l, i ? 0.8 : -0.1, -2.7 - i * 0.2);
  }

  // A sedan chair carried along a cross walk, and strollers; a gardener with orange trees in tubs.
  const chair = new Group();
  chair.add(box(1.0, 1.5, 0.9, '#c8102e', 0, 0.6, 0), box(1.1, 0.12, 1.0, goldM, 0, 2.1, 0), box(0.6, 0.6, 0.05, '#9FC3E9', 0, 1.3, 0.46));
  for (const z of [-0.36, 0.36]) chair.add(box(3.4, 0.08, 0.08, '#5c3a21', 0, 1.2, z));
  scene.add(chair);
  const porters = [0, 1].map(() => person(scene, '#6074A1', '#3a3530', '#3a3530', 0, 0.16, -40));
  const strollers: { f: Fig; x0: number; z: number; v: number; k: number }[] = [];
  for (let k = 0; k < 8; k++) {
    const f = k % 2 ? lady(scene, silks[(k + 1) % 8], 0, 0) : person(scene, silks[(k + 5) % 8], null, '#FFFFFF', 0, 0, 0);
    if (k % 2 === 0) wig(f, wigs[k % 4]);
    // Arm in arm in pairs, on the right-hand cross walks (the sedan chair has the left).
    const pair = Math.floor(k / 2);
    strollers.push({ f, x0: 6.5 + (pair % 2) * 5.5, z: (pair < 2 ? 14 : 4) + (k % 2 ? 0.35 : -0.35), v: 0.5, k: pair * 1.7 });
  }
  for (const [x, z] of [[-5.2, -9.8], [5.2, -9.8], [-12, -9.8], [12, -9.8], [-16, -16], [16, -16]]) {
    const tub = new Group();
    tub.add(box(0.8, 0.7, 0.8, '#FFFFFF', 0, 0, 0), box(0.86, 0.08, 0.86, goldM, 0, 0.62, 0), round(0.07, 0.6, '#5c3a21', 0, 0.7, 0, 8));
    tub.add(brick(3, 3, 3, '#4b8a3c').translateY(1.2), brick(2, 2, 3, '#5a9a44').translateY(1.68));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + x;
      tub.add(mesh(new SphereGeometry(0.09, 8, 6), plastic('#F8BB3D'), Math.cos(a) * 0.62, 1.42 + (i % 2) * 0.25, Math.sin(a) * 0.62));
    }
    tub.position.set(x, 0.16, z);
    scene.add(solid(tub, 'orange tree', -0.62, 0.62, -0.62, 0.62, 0, 2.2));
  }
  // Musicians on the terrace: violins of the King's Twenty-Four.
  const band: Fig[] = [];
  for (let i = 0; i < 4; i++) {
    const f = person(scene, '#24305e', null, '#c8102e', -6.8 + i * 0.9, 0.16, -17.6, 0.25);
    wig(f, wigs[(i + 1) % 4]);
    f.left.add(box(0.14, 0.42, 0.06, '#AA7D55', -0.07, -0.42, 0.12));
    f.left.rotation.x = -1.6;
    f.right.add(box(0.02, 0.5, 0.02, '#E4CD9E', 0.07, -0.42, 0.1).rotateZ(1.2));
    f.right.rotation.x = -1.3;
    band.push(f);
  }

  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  const D = 10;
  const kingZ = (t: number) => -15 + 15.5 * smooth(0.6, D, t);
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      // The king comes down the steps and along the walk, his train behind.
      const kz = kingZ(t);
      const kPath = (tt: number): [number, number] => [0, kingZ(tt)];
      follow(king, kPath, t, 0, 0.16);
      king.right.rotation.x = -0.4 + 0.25 * Math.sin(t * 2);
      for (const { f, dx, dz } of train) follow(f, (tt) => [dx, kingZ(tt) + dz], t, 0, 0.16, dx * 3);
      // Courtiers bow as he passes, and rise again.
      for (const { f, z, k, side } of line) {
        const b = smooth(-1.6, -0.2, kz - z) * (1 - smooth(1.6, 3.2, kz - z));
        f.group.rotation.set(0, -side * Math.PI / 2, 0);
        f.group.rotateX(0.38 * b);
        f.right.rotation.x = -0.9 * b - (k % 4 === 0 ? 0 : 0.05);
      }
      // Strollers along the cross walks, turning at the ends.
      for (const { f, x0, z, v, k } of strollers) {
        const path = (tt: number): [number, number] => {
          return [x0 + Math.sin((tt * v) / 1.5 + k) * 1.5, z];
        };
        follow(f, path, t, Math.PI / 2, 0.16, k);
      }
      // The sedan chair crosses behind them.
      const cx = -18 + 1.3 * t;
      porters.forEach((p, i) => follow(p, (tt) => [-18 + 1.3 * tt + (i ? 1.45 : -1.45), 14], t, Math.PI / 2, 0.16, i * 1.6));
      porters.forEach((p) => {
        p.left.rotation.x = -0.4;
        p.right.rotation.x = -0.4;
      });
      chair.position.set(cx, 0.16 + Math.abs(Math.sin(t * 5)) * 0.03, 14);
      band.forEach((f, i) => (f.right.rotation.z = 0.4 * Math.sin(t * 6 + i)));
      // Fountains: jets rising and falling back into the basins.
      for (const { s, at } of sprays) {
        for (const a of at) s.burst(a, 9, 5);
        s.update(dt, 0.45);
      }
      // The camera glides in over the garden toward the king.
      const c = smooth(0, D, t);
      camera.position.set(-6 + 6.6 * c, 10 - 6.6 * c, 26 - 17 * c);
      camera.lookAt(0.3 * c, 3.5 - 1.8 * c, -12 + 11 * c);
    },
  };
}

// ---------------------------------------------------------------- Austerlitz

/** A bicorne worn sideways, Napoleon's way (or fore-and-aft, `turned`), on a minifig's head. */
export function bicorne(f: Fig, color = '#2b2620', turned = false): void {
  const h = new Group();
  h.add(box(0.62, 0.22, 0.22, color, 0, 0, 0), mesh(new CylinderGeometry(0.17, 0.17, 0.12, 14), plastic(color), 0, 0.06));
  h.add(mesh(new CylinderGeometry(0.05, 0.05, 0.03, 10), plastic('#c8102e'), 0.18, 0.13, 0.12).rotateX(Math.PI / 2));
  h.position.y = 1.5;
  if (turned) h.rotation.y = Math.PI / 2;
  f.group.add(h);
}

/** An imperial eagle on its pole over a tricolour (the 1804 colours), for a bearer's hand. */
function eagleStandard(goldM: Material): { group: Group; cloth: Group } {
  const g = new Group();
  g.add(round(0.035, 3.0, '#24305e', 0, 0, 0, 8), box(0.24, 0.08, 0.1, goldM, 0, 3.0, 0));
  g.add(mesh(new SphereGeometry(0.1, 10, 8), goldM, 0, 3.18), box(0.4, 0.14, 0.05, goldM, 0, 3.22, 0), mesh(new ConeGeometry(0.06, 0.12, 6), goldM, 0, 3.32));
  const cloth = tricolour(['#24305e', '#FFFFFF', '#c8102e'], 1.1, 0.85);
  cloth.position.set(0.04, 2.95, 0);
  g.add(cloth);
  return { group: g, cloth };
}

function austerlitz(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#8fb3df', '#ffd9a8', 40, 200);
  const sunLight = light(scene, '#e8eefc', '#6a7a52', 0.95, 2.1, [30, 12, -60], '#ffd8a0');
  void sunLight;
  scene.add(baseplate(260, '#A0BCAC'));
  const goldM = gold();
  // The low winter sun over the heights: a glowing disc in the haze.
  const sun = new Group();
  sun.add(mesh(new CylinderGeometry(4, 4, 0.4, 32), glow('#ffc76a', { fog: false, toneMapped: false })).rotateX(Math.PI / 2));
  sun.position.set(26, 12, -130);
  scene.add(sun);

  // The Pratzen heights: terraces of studded plates rising away from us, frost-pale green.
  const step = 0.48;
  const terraces = [-6, -8.5, -11, -13.5, -16];
  terraces.forEach((z, i) => scene.add(slab(90, 60, step, i % 2 ? '#DFEEA5' : '#A0BCAC', 0, i * step, z - 30)));
  const ground = (z: number) => terraces.reduce((h, tz) => h + step * smooth(tz + 0.35, tz - 0.35, z), 0);
  // Villages in the valley: Telnitz and Sokolnitz, white walls and red roofs, a church tower.
  for (const [x, z] of [[18, -6], [22, -9], [16, -11], [-24, -8], [-20, -11]]) {
    const hs = new Group();
    hs.add(box(2.4, 1.6, 2, '#FFFFFF', 0, 0, 0), roof(2.5, 2.1, 1, '#FF698F', 0, 1.6, 0));
    hs.position.set(x, ground(z), z);
    hs.rotation.y = x * 0.1;
    scene.add(solid(hs, 'cottage', -1.25, 1.25, -1.05, 1.05, 0, 2.6));
  }
  const church = new Group();
  church.add(box(1.4, 4.4, 1.4, '#FFFFFF', 0, 0, 0), mesh(new ConeGeometry(0.9, 1.6, 4), plastic('#6C6E68'), 0, 5.2).rotateY(Math.PI / 4));
  church.position.set(20, 0, -13);
  scene.add(solid(church, 'church', -0.7, 0.7, -0.7, 0.7, 0, 6));
  for (let k = 0; k < 18; k++) {
    const x = -34 + (k % 9) * 8 + Math.sin(k * 2.1) * 2;
    const z = -26 - Math.floor(k / 9) * 6 + Math.cos(k) * 1.5;
    if (Math.abs(x) < 6) continue;
    scene.add(tree(0.9 + (k % 3) * 0.25, ['#6a7a52', '#7a8a5a', '#8a9a62']).translateX(x).translateZ(z).translateY(ground(z)));
  }

  // The allied line on the crest: white-coated Austrians, green Russians, their colours and guns.
  const allies: Fig[] = [];
  for (let k = 0; k < 26; k++) {
    const x = -15 + k * 1.15;
    const z = -19.5 - (k % 2) * 0.8;
    const f = person(scene, k < 13 ? '#FFFFFF' : '#4f6b3a', '#3a3530', k < 13 ? '#FFFFFF' : '#FFFFFF', x, ground(z), z, 0);
    f.right.add(box(0.05, 1.2, 0.06, '#8a5a32', 0.07, -0.95, 0.05));
    allies.push(f);
  }
  const allyFlags: Group[] = [];
  for (const [x, cols] of [[-9, ['#F2CD37', '#F2CD37', '#3a3530']], [6, ['#FFFFFF', '#24305e', '#c8102e']]] as [number, string[]][]) {
    const fl = bands(cols, 1.2, 0.8);
    const fp = flagPole(fl, 2.8, '#8a5a32');
    fp.position.set(x, ground(-21.5), -21.5);
    scene.add(fp);
    allyFlags.push(fl);
  }
  const allyGuns = [-13, -3, 9].map((x) => {
    const g = fieldGun('#AA7D55', '#6C6E68');
    g.group.rotation.y = -Math.PI / 2; // barrel toward +z, down the slope
    g.group.position.set(x, ground(-17.8), -17.8);
    scene.add(g.group);
    return g;
  });

  // Napoleon on his hill with his marshals; the Guard's grenadiers behind.
  const HX = -9;
  const HZ = 8;
  scene.add(slab(9, 7, 0.48, '#DFEEA5', HX, 0, HZ), slab(6, 5, 0.48, '#A0BCAC', HX, 0.48, HZ));
  const HY = 0.96;
  const napoleon = mounted(scene, '#A0A5A9', '#6C6E68', null, '#FFFFFF', '#c8102e');
  bicorne(napoleon.rider);
  napoleon.group.position.set(HX + 0.6, HY, HZ - 0.6);
  napoleon.group.rotation.y = Math.PI + 0.25;
  const glass = box(0.08, 0.36, 0.08, '#3a3530', 0.07, -0.55, 0.06);
  napoleon.rider.right.add(glass);
  const marshals = ([[-1.6, 0.6], [2.2, 0.9]] as [number, number][]).map(([dx, dz]) => {
    const m = mounted(scene, dx < 0 ? '#5c3a21' : '#3a3530', '#24305e', null, '#FFFFFF', '#F2CD37');
    bicorne(m.rider, '#2b2620', true);
    m.rider.group.add(box(0.06, 0.3, 0.06, '#FFFFFF', 0, 1.7, 0));
    m.rider.group.add(box(0.46, 0.06, 0.25, goldM, 0, 1.12, 0));
    m.group.position.set(HX + dx, HY, HZ + dz);
    m.group.rotation.y = Math.PI + 0.2;
    return m;
  });
  const guard: Fig[] = [];
  for (let k = 0; k < 8; k++) {
    const f = person(scene, '#24305e', null, '#FFFFFF', HX - 3 + (k % 4) * 0.9, HY - 0.48 * (k >= 4 ? 1 : 0), HZ + 2.0 + Math.floor(k / 4) * 1.0 - 0.3, Math.PI + 0.25);
    f.group.add(round(0.2, 0.5, '#2b2620', 0, 1.45, 0, 14)); // bearskin
    f.right.add(box(0.05, 1.3, 0.06, '#8a5a32', 0.07, -0.95, 0.05));
    guard.push(f);
  }
  guard.forEach((f) => (f.group.position.y = HY));

  // The columns going up the slope: blue coats, white crossbelts, muskets shouldered; drummers and an eagle.
  type Man = { f: Fig; x: number; z: number; k: number };
  const columns: Man[][] = [];
  const eagles: { f: Fig; cloth: Group; x: number; z: number }[] = [];
  const drummers: Man[] = [];
  for (const [cx, cz] of [[0, 2], [6, 4], [12, 1.5]]) {
    const col: Man[] = [];
    for (let r = 0; r < 5; r++) {
      for (let i = 0; i < 4; i++) {
        const f = person(scene, '#24305e', '#2b2620', '#FFFFFF', 0, 0, 0, Math.PI);
        f.group.add(box(0.06, 0.5, 0.02, '#FFFFFF', 0.08, 0.88, -0.13).rotateZ(0.5), box(0.06, 0.5, 0.02, '#FFFFFF', -0.08, 0.88, -0.13).rotateZ(-0.5));
        f.right.add(box(0.05, 1.3, 0.06, '#8a5a32', 0.07, -0.7, 0.05).rotateX(-0.25));
        f.right.rotation.x = -0.3;
        col.push({ f, x: cx - 1.35 + i * 0.9, z: cz + r * 0.95, k: r * 4 + i });
      }
    }
    const bearer = person(scene, '#24305e', '#2b2620', '#FFFFFF', 0, 0, 0, Math.PI);
    const std = eagleStandard(goldM);
    std.group.position.set(0.07, -0.42, 0.05);
    std.group.rotation.x = 1.25;
    bearer.right.add(std.group);
    bearer.right.rotation.x = -1.25;
    eagles.push({ f: bearer, cloth: std.cloth, x: cx, z: cz - 1.3 });
    const drummer = person(scene, '#24305e', '#2b2620', '#FFFFFF', 0, 0, 0, Math.PI);
    drummer.group.add(round(0.2, 0.3, '#F8BB3D', 0, 0.62, -0.28, 14).rotateX(0.3));
    drummers.push({ f: drummer, x: cx + 1.9, z: cz - 0.6, k: 0 });
    columns.push(col);
  }
  // A French battery firing over the columns' heads.
  const guns = [-14, -12].map((x, i) => {
    const g = fieldGun('#AA7D55', '#6C6E68');
    g.group.rotation.y = Math.PI / 2; // barrel toward -z, up at the heights
    g.group.position.set(x, 0, 2 + i * 0.4);
    scene.add(g.group);
    return g;
  });
  const crews = guns.map((g) => person(scene, '#24305e', '#2b2620', '#FFFFFF', g.group.position.x + 0.9, 0, g.group.position.z + 1.6, Math.PI));

  // The fog in the valley: soft puffs, lit by the low sun, thinning as the morning goes.
  const n = 520;
  const fogPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = -26 + Math.random() * 30;
    fogPos.set([-40 + Math.random() * 80, ground(z) + 0.3 + Math.random() * 1.4, z], i * 3);
  }
  const fogMat = new PointsMaterial({ color: '#fff4e6', size: 7, map: softDot(), transparent: true, opacity: 0.55, depthWrite: false });
  const fog = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(fogPos, 3)), fogMat);
  fog.frustumCulled = false;
  scene.add(fog);
  const powder = smoke(500, '#ffffff', 2.2);
  scene.add(powder.points);
  const flash = spray(80, '#ffd27a', 0.3, true);
  scene.add(flash.points);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const D = 10;
  const shots = [1.8, 3.0, 4.5, 5.8, 7.2, 8.5];
  let fired = 0;
  const v = new Vector3();
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      // The columns climb toward the heights in step to the drums.
      const adv = 1.15 * t;
      const stepW = 2 * LEG * Math.sin(0.42);
      for (const col of columns) {
        for (const { f, x, z } of col) {
          const zz = z - adv;
          f.group.position.set(x, ground(zz) + walk(f, adv, 0, 0.42, false), zz);
          f.left.rotation.x = Math.sin((adv / stepW) * Math.PI) * 0.35;
        }
      }
      for (const { f, cloth, x, z } of eagles) {
        const zz = z - adv;
        f.group.position.set(x, ground(zz) + walk(f, adv, 0, 0.42, false), zz);
        cloth.rotation.y = Math.sin(t * 2.4 + x) * 0.25;
      }
      for (const { f, x, z } of drummers) {
        const zz = z - adv;
        f.group.position.set(x, ground(zz) + walk(f, adv, 0, 0.42, false), zz);
        f.left.rotation.x = -0.9 - 0.4 * Math.max(0, Math.sin(t * 12));
        f.right.rotation.x = -0.9 - 0.4 * Math.max(0, Math.sin(t * 12 + Math.PI));
      }
      // Napoleon watches through his glass, then points: the signal.
      const point = smooth(3.6, 4.4, t);
      napoleon.rider.right.rotation.x = -1.6 * (1 - point) - 1.9 * point;
      napoleon.rider.right.rotation.z = 0.25 * point;
      glass.visible = point < 0.5;
      napoleon.rider.left.rotation.x = -0.6;
      napoleon.head.rotation.x = 0.1 * Math.sin(t * 1.3);
      marshals.forEach((m, i) => {
        m.head.rotation.x = 0.1 * Math.sin(t * 1.7 + i);
        m.rider.right.rotation.x = -2.6 * smooth(4.4 + i * 0.3, 5.0 + i * 0.3, t) + 0.2 * Math.sin(t * 5) * smooth(4.4, 5.4, t);
      });
      // Guns fire in turn; puffs of smoke roll forward and up.
      if (fired < shots.length && t > shots[fired]) {
        const g = fired % 2 ? guns[fired % 2] : allyGuns[fired % 3];
        g.muzzle.getWorldPosition(v);
        powder.emit(v.clone(), 18, new Vector3(0, 0.6, g === guns[fired % 2] ? -0.8 : 0.8), 0.6);
        flash.burst(v.clone(), 30, 2.2);
        g.group.position.x += 0; // the carriage stands; the barrel kicks
        fired++;
      }
      crews.forEach((f, i) => (f.right.rotation.x = -0.8 - 0.5 * Math.max(0, Math.sin(t * 2 + i))));
      allies.forEach((f, i) => (f.right.rotation.x = -0.15 - 0.05 * Math.sin(t + i)));
      allyFlags.forEach((f, i) => (f.rotation.y = Math.sin(t * 1.8 + i) * 0.2));
      powder.update(dt, 6);
      flash.update(dt, 0);
      // The fog thins and the sun comes through.
      fogMat.opacity = 0.55 - 0.35 * smooth(1, D, t);
      fog.position.x = 0.4 * t;
      fog.position.y = 0.15 * t;
      // From over the Emperor's shoulder, then up and along the columns toward the heights.
      const a = smooth(3.2, 8.6, t);
      const lerp = (p: number, q: number) => p + (q - p) * a;
      camera.position.set(lerp(-3.4, HX + 15), lerp(3.2, 8.6) + 0.2 * Math.sin(t * 0.5), lerp(1.6 - 0.2 * t, HZ + 4));
      camera.lookAt(lerp(-8.6, 6), lerp(2.4, 1.6), lerp(7.6, -13 - 0.4 * t));
    },
  };
}

// ------------------------------------------------------------ the Eiffel Tower

/** A top hat for a minifig of the 1880s. */
export function topHat(f: Fig, color = '#2b2620'): void {
  f.group.add(round(0.24, 0.04, color, 0, 1.5, 0, 16), round(0.16, 0.36, color, 0, 1.52, 0, 16));
}

function eiffel(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#8fbbe8', '#fff0dc', 70, 320);
  light(scene, '#f4f8ff', '#7a8a5a', 1.1, 2.2, [-30, 50, 30]);
  scene.add(baseplate(320, '#A0BCAC'));
  // The Champ de Mars: lawns and gravel, the Seine behind, the Trocadéro across it.
  scene.add(slab(70, 70, 0.08, '#E4CD9E', 0, 0, 8));
  for (const [x, z] of [[-13, 14], [13, 14], [-13, 30], [13, 30]]) scene.add(slab(16, 10, 0.16, '#DFEEA5', x, 0, z));
  const seine = water(200, '#36AEBF', 0.06, 60, true);
  seine.mesh.scale.set(1, 1, 0.09);
  seine.mesh.position.set(0, 0.02, -22);
  scene.add(seine.mesh);
  scene.add(slab(10, 9, 0.5, '#A0A5A9', 0, 0, -22)); // the Pont d'Iéna
  const troca = new Group();
  troca.add(box(30, 4, 5, '#E4CD9E', 0, 0, 0), mesh(new CylinderGeometry(4.5, 4.5, 7, 24, 1, false, 0, Math.PI), plastic('#E4CD9E'), 0, 3.5, 2.5).rotateY(Math.PI));
  for (const x of [-6, 6]) troca.add(box(1.6, 13, 1.6, '#E4CD9E', x, 0, 0), mesh(new ConeGeometry(1.2, 2, 4), plastic('#6074A1'), x, 14, 0).rotateY(Math.PI / 4));
  troca.position.set(0, 0, -40);
  scene.add(troca);

  // The tower: four lattice legs rising and curving in, platforms at 57 m and 115 m, the shaft to 300 m.
  const w = (y: number) => 0.4 + 5.85 * Math.exp(-y / 7.5);
  const leg = (y: number) => Math.min(w(y), 2.1 - y * 0.06);
  const P2 = 11.5;
  const rods: { a: Vector3; b: Vector3; top: number }[] = [];
  const rod = (a: Vector3, b: Vector3) => rods.push({ a, b, top: Math.max(a.y, b.y) });
  // The corners of a leg's square section at height y (or of the single shaft above the second platform).
  const corners = (y: number, sx: number, sz: number): Vector3[] => {
    if (y >= P2) {
      const h = w(y);
      return [new Vector3(-h, y, -h), new Vector3(h, y, -h), new Vector3(h, y, h), new Vector3(-h, y, h)];
    }
    const c = w(y) - leg(y) / 2;
    const s = leg(y) / 2;
    const cx = sx * c;
    const cz = sz * c;
    return [new Vector3(cx - s, y, cz - s), new Vector3(cx + s, y, cz - s), new Vector3(cx + s, y, cz + s), new Vector3(cx - s, y, cz + s)];
  };
  const ys: number[] = [];
  for (let y = 0; y < P2 - 0.01; y += 0.82) ys.push(y);
  ys.push(P2);
  for (let y = P2 + 1.0; y < 27.6; y += 1.0) ys.push(y);
  ys.push(27.6);
  const legsAt: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < ys.length - 1; i++) {
    const y0 = ys[i];
    const y1 = ys[i + 1];
    const sets = y0 >= P2 ? [[0, 0]] : legsAt;
    for (const [sx, sz] of sets) {
      const lo = corners(y0, sx, sz);
      const hi = corners(y1 >= P2 && y0 < P2 ? P2 - 0.001 : y1, sx, sz);
      for (let k = 0; k < 4; k++) {
        rod(lo[k], hi[k]);
        rod(hi[k], hi[(k + 1) % 4]);
        rod(lo[k], hi[(k + 1) % 4]);
        rod(lo[(k + 1) % 4], hi[k]);
      }
    }
  }
  rods.sort((p, q) => p.top - q.top);
  const iron = plastic('#AA7D55');
  const lattice = new InstancedMesh(new BoxGeometry(1, 1, 1), iron, rods.length);
  const m4 = new Matrix4();
  const q = new Quaternion();
  rods.forEach(({ a, b }, k) => {
    const d = b.clone().sub(a);
    q.setFromUnitVectors(UP, d.clone().normalize());
    m4.compose(a.clone().addScaledVector(d, 0.5), q, new Vector3(0.09, d.length(), 0.09));
    lattice.setMatrixAt(k, m4);
  });
  lattice.castShadow = true;
  lattice.frustumCulled = false;
  lattice.count = 0;
  scene.add(lattice);
  // The great arches between the legs, the platforms with their galleries, the lantern and flag at the top.
  const arches = new Group();
  for (let k = 0; k < 4; k++) {
    const a = mesh(new TorusGeometry(3.1, 0.12, 6, 28, Math.PI), iron, 0, 2.3, 0);
    const g = new Group();
    g.add(a);
    g.rotation.y = (k * Math.PI) / 2;
    a.position.z = w(3) - 0.2;
    a.scale.set(1, 0.9, 1);
    arches.add(g);
  }
  arches.visible = false;
  scene.add(arches);
  const plat1 = new Group();
  const h1 = w(5.7);
  plat1.add(box(h1 * 2 + 0.6, 0.45, h1 * 2 + 0.6, '#AA7D55', 0, 5.5, 0));
  for (let k = 0; k < 4; k++) plat1.add(new Group().add(box(h1 * 2 + 0.6, 0.5, 0.06, '#6C6E68', 0, 5.95, h1 + 0.27)).rotateY((k * Math.PI) / 2));
  plat1.add(box(h1 * 1.6, 1.0, h1 * 1.6, '#E4CD9E', 0, 5.95, 0), roof(h1 * 1.6, h1 * 1.6, 0.6, '#6C6E68', 0, 6.95, 0));
  const plat2 = new Group();
  const h2 = w(P2);
  plat2.add(box(h2 * 2 + 0.5, 0.35, h2 * 2 + 0.5, '#AA7D55', 0, P2 - 0.2, 0));
  for (let k = 0; k < 4; k++) plat2.add(new Group().add(box(h2 * 2 + 0.5, 0.45, 0.06, '#6C6E68', 0, P2 + 0.15, h2 + 0.22)).rotateY((k * Math.PI) / 2));
  const top = new Group();
  top.add(box(1.4, 0.6, 1.4, '#AA7D55', 0, 27.6, 0), box(1.0, 0.8, 1.0, '#E4CD9E', 0, 28.2, 0), mesh(new SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron, 0, 29.0), round(0.06, 1.0, '#6C6E68', 0, 29.3));
  const flag = tricolour(['#24305e', '#FFFFFF', '#c8102e'], 1.6, 1.0);
  const flagPoleG = new Group();
  flagPoleG.add(round(0.04, 1.6, '#6C6E68', 0, 0, 0, 6));
  flag.position.set(0.04, 1.55, 0);
  flagPoleG.add(flag);
  flagPoleG.position.y = 30.2;
  top.add(flagPoleG);
  for (const g of [plat1, plat2, top]) {
    g.visible = false;
    scene.add(g);
  }
  // Timber scaffolds under the leaning legs until the first platform joins them, and a creeper crane on each leg.
  const scaffolds = new Group();
  for (const [sx, sz] of legsAt) {
    const c = w(4.2) - leg(4.2) / 2 + 0.2;
    const s = new Group();
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) s.add(box(0.14, 4.0, 0.14, '#E4CD9E', dx, 0, dz));
    for (const y of [1.2, 2.6, 3.9]) s.add(box(1.4, 0.1, 1.4, '#E4CD9E', 0, y, 0));
    s.position.set(sx * c * 0.92, 0, sz * c * 0.92);
    scaffolds.add(s);
  }
  scene.add(scaffolds);
  const cranes = legsAt.map(() => {
    const c = new Group();
    c.add(box(0.5, 0.5, 0.5, '#F2CD37', 0, 0, 0), box(0.08, 0.08, 1.6, '#6C6E68', 0, 0.55, 0.6), box(0.03, 0.7, 0.03, '#3a3530', 0, -0.1, 1.35));
    scene.add(c);
    return c;
  });

  // On the ground: carters bringing girders, riveters' forges, Parisians watching.
  const carts = [0, 1].map((i) => {
    const c = cart('#AA7D55');
    for (let k = 0; k < 3; k++) c.group.add(box(0.2, 0.2, 2.6, '#AA7D55', -0.4 + k * 0.4, c.bed, 0.2));
    const h = horse(i ? '#3a3530' : '#AA7D55');
    const driver = person(scene, '#6074A1', '#3a3530', '#3a3530', 0, 0, 0);
    scene.add(c.group, h.group);
    return { c, h, driver, x0: i ? 30 : -34, v: i ? -1.6 : 1.7, z: i ? 13.2 : 11 };
  });
  const forge = glow('#ff7a1a', { toneMapped: false });
  const workers: Fig[] = [];
  for (const [x, z, ry] of [[-8.4, 3.6, 2.4], [-3.6, 8.2, 0.3], [8.4, -3.8, -0.9], [3.8, 8.2, -0.4], [-8.6, -3.4, 0.8], [8.6, 3.4, 2.2]]) {
    const f = person(scene, '#6074A1', '#3a3530', '#3a3530', x, 0.08, z, ry);
    f.right.add(box(0.06, 0.5, 0.06, '#6C6E68', 0.07, -0.5, 0.15));
    workers.push(f);
    const br = new Group();
    br.add(round(0.28, 0.5, '#3a3530', 0, 0, 0, 10), round(0.22, 0.12, forge, 0, 0.5, 0, 10));
    br.position.set(x + Math.sin(ry) * 0.7, 0.08, z + Math.cos(ry) * 0.7);
    scene.add(solid(br, 'forge', -0.3, 0.3, -0.3, 0.3, 0, 0.7));
  }
  const crowd: { f: Fig; k: number }[] = [];
  const outfits = ['#2b2620', '#6074A1', '#AC78BA', '#E4ADC8', '#3a3530', '#A0BCAC', '#FFFFFF'];
  spots(30, -14, 14, 15.5, 19, 5, 0.7).forEach(([x, z], k) => {
    let f: Fig;
    if (k % 3 === 1) {
      f = person(scene, outfits[k % 7], null, outfits[k % 7], x, 0.08, z, Math.PI + Math.sin(k) * 0.3);
      f.group.add(mesh(new CylinderGeometry(0.2, 0.36, 0.7, 14), plastic(outfits[k % 7]), 0, 0.35));
      f.group.add(round(0.24, 0.05, '#E4ADC8', 0, 1.5, 0, 14), mesh(new SphereGeometry(0.1, 8, 6), plastic('#FF698F'), 0.1, 1.6, 0));
      if (k % 2) {
        const parasol = new Group();
        parasol.add(round(0.02, 1.0, '#3a3530', 0, 0, 0, 6), mesh(new ConeGeometry(0.5, 0.25, 12), plastic('#FFFFFF'), 0, 1.05));
        parasol.position.set(0.07, -0.42, 0.05);
        parasol.rotation.x = 1.3;
        f.right.add(parasol);
        f.right.rotation.x = -1.3;
      }
    } else {
      f = person(scene, outfits[(k + 3) % 7], null, '#3a3530', x, 0.08, z, Math.PI + Math.sin(k) * 0.3);
      if (k % 3 === 0) topHat(f);
      else f.group.add(round(0.2, 0.05, '#E4CD9E', 0, 1.5, 0, 14), round(0.15, 0.12, '#E4CD9E', 0, 1.53, 0, 14));
    }
    crowd.push({ f, k });
  });
  // Eiffel himself, top hat and plans, with his engineers.
  const gustave = person(scene, '#2b2620', null, '#2b2620', -3.0, 0.08, 13.6, Math.PI - 0.3);
  topHat(gustave);
  gustave.left.add(box(0.5, 0.04, 0.36, '#9FC3E9', -0.07, -0.42, 0.18));
  gustave.left.rotation.x = -1.1;
  const engineers = [[-2.0, 14.0], [-3.9, 14.2]].map(([x, z]) => {
    const f = person(scene, '#3a3530', null, '#3a3530', x, 0.08, z, Math.PI - 0.2);
    topHat(f, '#3a3530');
    return f;
  });
  const sparks = spray(300, '#ffb24a', 0.14, true);
  scene.add(sparks.points);
  const fw = fireworks(700, 0.6);
  scene.add(fw.points);

  const camera = new PerspectiveCamera(46, aspect, 0.1, 500);
  const D = 10;
  // How high the iron has risen: legs, a pause while the first platform joins them, the second stage, the shaft.
  const built = (t: number) => {
    if (t < 0.3) return 0;
    if (t < 2.6) return 5.7 * smooth(0.3, 2.6, t);
    if (t < 3.0) return 5.7;
    if (t < 4.7) return 5.7 + (P2 - 5.7) * smooth(3.0, 4.7, t);
    if (t < 5.0) return P2;
    return P2 + (27.6 - P2) * smooth(5.0, 7.6, t);
  };
  const v = new Vector3();
  let shots = 0;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      const hb = built(t);
      let n = 0;
      while (n < rods.length && rods[n].top <= hb + 0.02) n++;
      lattice.count = n;
      arches.visible = t > 2.75;
      plat1.visible = t > 2.65;
      plat2.visible = t > 4.75;
      top.visible = t > 7.6;
      flagPoleG.visible = t > 7.9;
      flagPoleG.scale.y = smooth(7.9, 8.4, t);
      flag.rotation.y = Math.sin(t * 2.6) * 0.25;
      scaffolds.visible = t < 2.9;
      // The creeper cranes ride up the legs with the work.
      cranes.forEach((c, i) => {
        const [sx, sz] = legsAt[i];
        const y = Math.min(hb, P2 - 0.6) + 0.4;
        const r = w(y) - leg(y) / 2;
        c.position.set(sx * r * (hb < P2 ? 1 : 0.7), y, sz * r * (hb < P2 ? 1 : 0.7));
        c.rotation.y = Math.atan2(sx, sz) + Math.PI;
        c.visible = hb > 0.4 && t < 7.6 && (hb < P2 || i === 0);
        if (hb >= P2 && i === 0) c.position.set(0, hb + 0.35, 0);
      });
      // Rivet sparks at the working edge.
      if (t > 0.4 && t < 7.6 && Math.random() < 0.5) {
        const [sx, sz] = legsAt[Math.floor(Math.random() * 4)];
        const r = hb >= P2 ? 0 : w(hb) - leg(hb) / 2;
        sparks.burst(new Vector3(sx * r + (Math.random() - 0.5), hb, sz * r + (Math.random() - 0.5)), 6, 1.6);
      }
      sparks.update(dt, 0);
      // Carts with girders up and down the gravel in front.
      for (const { c, h, driver, x0, v: sp, z } of carts) {
        const x = x0 + sp * t;
        const yaw = sp > 0 ? Math.PI / 2 : -Math.PI / 2;
        c.group.position.set(x, 0.08, z);
        c.group.rotation.y = yaw;
        h.group.position.set(x + Math.sign(sp) * 2.9, 0.08, z);
        h.group.rotation.y = yaw;
        gallop(h, t * 0.35, 0.45, x0);
        c.wheels.forEach((wh) => (wh.rotation.x = (Math.abs(sp) * t) / 0.55));
        follow(driver, (tt) => [x0 + sp * tt + Math.sign(sp) * 2.9, z + 1.0], t, yaw, 0.08);
      }
      workers.forEach((f, i) => (f.right.rotation.x = -0.6 - 0.9 * Math.max(0, Math.sin(t * 7 + i * 1.7))));
      forge.color.setRGB(1, 0.42 + 0.1 * Math.sin(t * 13), 0.1);
      // At the top, the flag goes up: Eiffel lifts his hat, the crowd cheers, and the first fireworks.
      const done = smooth(8.0, 8.6, t);
      for (const { f, k } of crowd) cheer(f, t, k, done * (k % 3 === 1 && k % 2 ? 0.4 : 1));
      gustave.right.rotation.x = -2.6 * done;
      engineers.forEach((f, i) => cheer(f, t, i, done));
      if (t > 8.4 && shots < 5 && t > 8.4 + shots * 0.3) {
        shots++;
        v.set(-8 + shots * 4, 22 + (shots % 2) * 4, -6);
        fw.burst(v, 120, ['#FFFFFF', '#9FC3E9', '#FF698F', '#F8BB3D', '#FFFFFF'][shots - 1], 5);
      }
      fw.update(dt);
      seine.update(t);
      // A slow turn around the Champ de Mars, rising with the tower.
      const a = -0.35 + 0.55 * smooth(0, D, t);
      const r = 38 + 8 * smooth(4, D, t);
      const eyeY = 5 + 0.3 * hb;
      camera.position.set(Math.sin(a) * r, eyeY, Math.cos(a) * r);
      camera.lookAt(0, 3 + 0.42 * hb, 0);
    },
  };
}

// -------------------------------------------------- Verdun: the Voie Sacrée

/** The Adrian helmet of 1915 on a minifig: a round crown, a crest and a brim. */
export function adrian(f: Fig, color = '#6074A1'): void {
  f.group.add(mesh(new SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(color), 0, 1.5), round(0.24, 0.03, color, 0, 1.49, 0, 16), box(0.04, 0.06, 0.3, color, 0, 1.68, 0));
}

/** A 1916 army lorry, bonnet toward +x: an open-sided cab, a canvas tilt over the bed, solid tyres. */
function lorry(body = '#6C6E68', tilt = '#A0BCAC') {
  const g = new Group();
  const black = plastic('#3a3530');
  g.add(box(6.0, 0.24, 1.5, black, 0, 0.55, 0));
  g.add(box(1.2, 0.9, 1.2, body, 2.4, 0.79, 0), box(0.1, 0.8, 1.15, '#6C6E68', 3.02, 0.84, 0));
  g.add(box(1.1, 0.12, 1.7, body, 1.35, 2.2, 0), box(0.1, 1.4, 0.1, body, 1.85, 0.8, 0.8), box(0.1, 1.4, 0.1, body, 1.85, 0.8, -0.8), box(0.9, 0.5, 1.6, body, 1.35, 0.79, 0));
  g.add(box(3.6, 0.5, 2.0, body, -1.2, 0.79, 0));
  // The canvas tilt: straight sides and a rounded top, open at the back.
  const cv = plastic(tilt);
  g.add(box(3.5, 1.3, 0.06, cv, -1.25, 1.04, 0.97), box(3.5, 1.3, 0.06, cv, -1.25, 1.04, -0.97), box(0.06, 1.3, 1.96, cv, 0.5, 1.04, 0));
  const top = mesh(new CylinderGeometry(1.0, 1.0, 3.5, 18), cv, -1.25, 2.34, 0);
  top.rotation.z = Math.PI / 2;
  top.scale.set(0.36, 1, 1);
  g.add(top);
  const wheels: Group[] = [];
  for (const [x, z] of [[2.2, 0.85], [2.2, -0.85], [-1.9, 0.85], [-1.9, -0.85]]) {
    const w = new Group();
    w.position.set(x, 0.5, z);
    w.add(mesh(new CylinderGeometry(0.5, 0.5, 0.26, 14), black).rotateX(Math.PI / 2));
    w.add(box(0.7, 0.08, 0.28, '#A0A5A9', 0, -0.04, 0), box(0.08, 0.7, 0.28, '#A0A5A9', 0, -0.35, 0));
    g.add(w);
    wheels.push(w);
  }
  solid(g, 'lorry', -3.05, 3.1, -1.0, 1.0, 0, 2.4);
  return { group: g, wheels };
}

function voieSacree(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9aa6b8', '#e6e2da', 40, 200);
  light(scene, '#dfe6f0', '#6a5a48', 1.25, 1.3, [20, 40, 30], '#f2eee6');
  scene.add(baseplate(300, '#AA7D55'));
  // Fields under old snow either side, the road between, gravel heaps along it.
  for (const side of [-1, 1]) scene.add(slab(240, 40, 0.16, side < 0 ? '#E4CD9E' : '#A0BCAC', 0, 0, side * 24));
  for (let k = 0; k < 14; k++) scene.add(slab(4 + (k % 3) * 2, 3, 0.2, '#FFFFFF', -70 + k * 11, 0.16, (k % 2 ? 1 : -1) * (12 + (k % 4) * 5)));
  scene.add(slab(240, 6.4, 0.12, '#6C6E68', 0, 0, 0), slab(240, 0.4, 0.16, '#A0A5A9', 0, 0, 3.4), slab(240, 0.4, 0.16, '#A0A5A9', 0, 0, -3.4));
  const heaps: Vector3[] = [];
  for (let k = 0; k < 10; k++) {
    const x = -40 + k * 9;
    const z = k % 2 ? 4.6 : -4.6;
    scene.add(solid(mesh(new ConeGeometry(0.9, 0.8, 10), plastic('#A0A5A9'), x, 0.5, z), 'gravel', -0.9, 0.9, -0.9, 0.9, -0.4, 0.4));
    heaps.push(new Vector3(x, 0, z));
  }
  // Poplars and telegraph poles along the road, a milestone, a battered farm.
  for (let k = 0; k < 22; k++) {
    const x = -80 + k * 8;
    const z = k % 2 ? 8.6 : -7.6;
    const p = new Group();
    p.add(round(0.16, 1.6, '#5c3a21'), mesh(new CylinderGeometry(0.3, 0.75, 4.6, 10), plastic(k % 3 ? '#6a7a52' : '#7a8a5a'), 0, 3.9));
    p.position.set(x, 0.16, z);
    scene.add(solid(p, 'poplar', -0.75, 0.75, -0.75, 0.75, 0, 6.2));
  }
  for (let k = 0; k < 12; k++) {
    const x = -60 + k * 11;
    scene.add(round(0.08, 4.2, '#5c3a21', x, 0.16, -5.8, 8), box(1.2, 0.08, 0.08, '#5c3a21', x, 4.0, -5.8));
  }
  const stone = new Group();
  stone.add(box(0.6, 0.9, 0.3, '#FFFFFF', 0, 0, 0), mesh(new CylinderGeometry(0.3, 0.3, 0.3, 14, 1, false, 0, Math.PI), plastic('#c8102e'), 0, 0.9, 0).rotateX(Math.PI / 2).rotateZ(Math.PI / 2));
  stone.position.set(6, 0.16, -3.9);
  scene.add(solid(stone, 'milestone', -0.3, 0.3, -0.15, 0.15, 0, 1.2));
  const farm = new Group();
  farm.add(box(4, 2.2, 3, '#E4CD9E', 0, 0, 0), roof(4.1, 3.1, 1.2, '#FF698F', 0, 2.2, 0), box(1.4, 1.2, 0.1, '#3a3530', 0.6, 0.6, 1.52));
  farm.position.set(-14, 0.16, 14);
  scene.add(farm);
  // The front on the horizon: smoke and the flicker of guns.
  const front = smoke(400, '#8a8a8a', 9);
  scene.add(front.points);
  const flashes = [0, 1, 2, 3].map((i) => {
    const l = mesh(new SphereGeometry(1.4, 10, 8), glow('#ffd27a', { transparent: true, opacity: 0, fog: false }), 120 + i * 12, 2, -40 + i * 26);
    scene.add(l);
    return l;
  });

  // The convoy: one lorry every few seconds, day and night - up full, back empty.
  const up = Array.from({ length: 12 }, (_, k) => ({ l: lorry(k % 3 ? '#6C6E68' : '#A0A5A9', k % 2 ? '#A0BCAC' : '#E4CD9E'), x0: -62 + k * 9.0 }));
  const down = Array.from({ length: 9 }, (_, k) => ({ l: lorry('#6C6E68', '#E4CD9E'), x0: 50 - k * 11.5 }));
  const riders: Fig[] = [];
  for (const { l } of up) {
    // Soldiers seated in the back, helmets showing, under the tilt.
    for (const [x, z] of [[-0.6, -0.55], [-1.5, 0.55], [-2.3, -0.55]]) {
      const f = figure('#9FC3E9', null, '#9FC3E9');
      adrian(f);
      for (const m of f.group.children.slice(0, 3)) m.visible = false;
      f.group.position.set(x, 0.5, z);
      f.group.rotation.y = z > 0 ? Math.PI : 0;
      l.group.add(f.group);
      riders.push(f);
    }
    const driver = figure('#9FC3E9', null, '#9FC3E9');
    adrian(driver);
    for (const m of driver.group.children.slice(0, 3)) m.visible = false;
    driver.group.position.set(1.3, 0.62, 0.3);
    driver.group.rotation.y = Math.PI / 2;
    l.group.add(driver.group);
  }
  for (const { l } of down) {
    const driver = figure('#9FC3E9', null, '#9FC3E9');
    adrian(driver);
    for (const m of driver.group.children.slice(0, 3)) m.visible = false;
    driver.group.position.set(1.3, 0.62, -0.3);
    driver.group.rotation.y = Math.PI / 2;
    l.group.add(driver.group);
  }
  for (const { l } of [...up, ...down]) scene.add(l.group);
  // A battalion marching up on the verge, rifles slung; territorials shovelling gravel under the wheels.
  const column: { f: Fig; x: number; z: number }[] = [];
  for (let r = 0; r < 9; r++) {
    for (let i = 0; i < 2; i++) {
      const f = person(scene, '#9FC3E9', null, '#9FC3E9', 0, 0.16, 0, Math.PI / 2);
      adrian(f);
      f.group.add(box(0.36, 0.4, 0.16, '#AA7D55', 0, 0.75, -0.21));
      f.right.add(box(0.05, 1.2, 0.06, '#5c3a21', 0.07, -0.7, 0.05).rotateX(-0.3));
      column.push({ f, x: -20 - r * 1.0, z: 5.9 + (i ? 0.85 : 0) });
    }
  }
  const shovellers: { f: Fig; k: number }[] = [];
  heaps.forEach((h, k) => {
    if (k % 2 === 0 || Math.abs(h.x) > 30) return;
    const f = person(scene, '#9FC3E9', '#9FC3E9', '#9FC3E9', h.x + 1.4, 0.16, h.z - Math.sign(h.z) * 0.6, h.z > 0 ? Math.PI : 0);
    f.right.add(box(0.05, 1.0, 0.05, '#AA7D55', 0.07, -0.6, 0.1), box(0.25, 0.04, 0.3, '#6C6E68', 0.07, -1.1, 0.2));
    shovellers.push({ f, k });
  });
  // A gendarme waves the traffic on at the milestone.
  const gendarme = person(scene, '#24305e', '#24305e', '#24305e', 6.0, 0.16, -4.9, Math.PI);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const D = 10;
  const V = 2.4;
  return {
    scene,
    camera,
    duration: D,
    update(t, dt) {
      for (const { l, x0 } of up) {
        const x = x0 + V * t;
        l.group.position.set(x, 0.12 + Math.abs(Math.sin(t * 9 + x0)) * 0.03, -1.6);
        l.wheels.forEach((w) => (w.rotation.z = -(V * t) / 0.5));
      }
      for (const { l, x0 } of down) {
        const x = x0 - V * 1.1 * t;
        l.group.position.set(x, 0.12 + Math.abs(Math.sin(t * 9 + x0)) * 0.03, 1.6);
        l.group.rotation.y = Math.PI;
        l.wheels.forEach((w) => (w.rotation.z = -(V * 1.1 * t) / 0.5));
      }
      riders.forEach((f, i) => (f.group.rotation.x = 0.04 * Math.sin(t * 6 + i)));
      const adv = 0.9 * t;
      for (const { f, x, z } of column) {
        f.group.position.set(x + adv, 0.16 + walk(f, adv, 0, 0.4, false), z);
        f.left.rotation.x = Math.sin((adv / (2 * LEG * Math.sin(0.42))) * Math.PI) * 0.35;
        f.right.rotation.x = -0.2;
      }
      for (const { f, k } of shovellers) {
        const s = Math.sin(t * 2.6 + k);
        f.right.rotation.x = -0.6 - 0.7 * s;
        f.left.rotation.x = -0.8 - 0.5 * s;
        f.group.rotation.y = (f.group.position.z > 0 ? Math.PI : 0) + 0.5 * s;
      }
      gendarme.right.rotation.x = -1.6 - 0.2 * Math.sin(t * 3);
      gendarme.right.rotation.z = 0.6 * Math.sin(t * 2.2);
      if (Math.random() < 0.15) front.emit(new Vector3(110 + Math.random() * 30, 1, -50 + Math.random() * 100), 2, new Vector3(0, 1.2, 0), 6);
      front.update(dt, 10);
      flashes.forEach((f, i) => {
        const ph = (t * 0.7 + i * 0.37) % 1;
        (f.material as MeshBasicMaterial).opacity = ph < 0.08 ? 0.8 * (1 - ph / 0.08) : 0;
      });
      // Riding alongside one lorry, then up over the road to see the line of them, nose to tail toward the front.
      const c = smooth(0, D, t);
      const a = smooth(3.5, D, t);
      const lead = up[5].x0 + V * t;
      camera.position.set(lead - 6 + 4 * a, 2.5 + 8.6 * a, -5.0 - 7.5 * a);
      camera.lookAt(lead + 4 + 14 * a, 1.3 + 0.4 * c, 0.5 + 1 * a);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^joan of arc$/i, build: joanOrleans, caption: 'Joan of Arc enters Orléans · 29 April 1429' },
  { test: /^austerlitz$/i, build: austerlitz, caption: 'The Pratzen Heights, Austerlitz · 2 December 1805' },
  { test: /^the eiffel tower$/i, build: eiffel, caption: 'The Champ de Mars, Paris · 1887–1889' },
  { test: /^verdun$/i, build: voieSacree, caption: 'The Voie Sacrée, Bar-le-Duc to Verdun · 1916' },
  { test: /^versailles$/i, build: versailles, caption: 'The gardens of Versailles · 1682' },
];
