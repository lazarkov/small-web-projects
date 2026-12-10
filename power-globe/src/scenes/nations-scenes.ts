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

import { baseplate, brick, figure, mesh, pastel, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studTexture, studsOn, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * Power of Nations: Watt's engine, the Bastille, Waterloo, the Kaiser
 * proclaimed at Versailles, the Wall Street Crash, the Berlin Wall coming
 * down and Shanghai's skyline lighting up - all in toy bricks.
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

/** A big slab whose top is studded (ridges, floors, platforms), base at `y`. */
function slab(w: number, d: number, h: number, color: string, x = 0, y = 0, z = 0): Mesh {
  const side = plastic(color);
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.35 });
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const UP = new Vector3(0, 1, 0);
/** Stretch a unit-tall mesh (a rod, a pipe) between two points. */
function span(m: Object3D, a: Vector3, b: Vector3): void {
  const d = b.clone().sub(a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, d.length(), 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}

/** Many small panes (windows, graffiti, lights) as one instanced mesh. */
class Panes {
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
function solid<T extends Object3D>(o: T, name: string, x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 2): T {
  o.userData.solid = { name, box: [x0, x1, z0, z1, y0, y1] };
  return o;
}

type Fig = ReturnType<typeof figure>;

/** Ease from angle `a` toward `b` by `w`, the short way round. */
function turn(a: number, b: number, w: number): number {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * w;
}

/**
 * Put a walker on a path: at `path(t)`, turned the way it is going (back to
 * `rest` when it stands), legs striding with the distance `dist(t)` covered.
 */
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

/**
 * Give a minifig hips: its two legs re-hung from pivots so they can swing.
 * Returns the pivots (also kept on the group, for `walk`).
 */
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
/**
 * A minifig walking: legs swing from the hips, arms swing opposite, keyed to
 * the distance it has covered so its feet don't skate. `amp` is the swing
 * (0 standing still). Returns how far to lower the figure so the forward foot
 * stays on the ground.
 */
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

/** A point at a minifig's right hand, for things held there. */
function handPoint(f: Fig, side: 'left' | 'right' = 'right'): Object3D {
  const o = new Object3D();
  o.position.set(side === 'right' ? 0.07 : -0.07, -0.4, 0.04);
  f[side].add(o);
  return o;
}

/** A flag of vertical stripes (tricolours), hoist at x = 0, top edge at y = 0. */
function tricolour(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const sw = w / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(sw, h, 0.06), plastic(c), sw * (k + 0.5), -h / 2)));
  return g;
}

/** A flag of horizontal stripes, hoist at x = 0, top edge at y = 0. */
function bands(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const bh = h / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(w, bh, 0.06), plastic(c), w / 2, -bh * (k + 0.5))));
  return g;
}

/** A flag on a pole, the pole's foot at the group's origin. */
function flagPole(f: Group, h: number, poleColor = '#d6d6d6'): Group {
  const g = new Group();
  g.add(round(0.05, h, poleColor, 0, 0, 0, 8));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#f2cd37'), 0, h + 0.05));
  f.position.set(0.05, h - 0.05, 0);
  g.add(f);
  return g;
}

/** A brick horse, facing +z, with a rider's seat at `seat`. Legs swing for a gallop. */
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
  return { group: g, legs, head, seat: 1.48 - 0.58 };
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

function gallop(h: { legs: Group[]; head: Group }, t: number, speed: number, k = 0) {
  const a = Math.sin(t * 11 + k) * 0.7 * speed;
  h.legs[0].rotation.x = a;
  h.legs[1].rotation.x = -a * 0.8;
  h.legs[2].rotation.x = -a;
  h.legs[3].rotation.x = a * 0.8;
  h.head.rotation.x = Math.sin(t * 11 + k) * 0.12 * speed;
}

/** A brick tree. */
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

/** A pitched roof: a triangular prism along x, `w` long, `d` deep, `h` high, base at y. */
function roof(w: number, d: number, h: number, m: Mat, x = 0, y = 0, z = 0): Mesh {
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
function fireworks(count: number, size = 0.45) {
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
function tape(count: number, colors: string[]) {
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

const glow = (color: string, extra: object = {}) => new MeshBasicMaterial({ color, ...extra });
const gold = () => new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.5 });

// ------------------------------------------------------- props and crowd life

/** A barrel: a round brick with two dark hoops, its base at `y`. */
function barrel(parent: Object3D, x: number, y: number, z: number, r = 0.36, h = 0.85, wood: Mat = '#AA7D55'): void {
  const hoop = plastic('#6C6E68');
  parent.add(solid(round(r, h, wood, x, y, z, 14), 'barrel', -r, r, -r, r, -h / 2, h / 2), round(r + 0.025, 0.07, hoop, x, y + h * 0.2, z, 14), round(r + 0.025, 0.07, hoop, x, y + h * 0.72, z, 14));
}

/** A spoked wheel, its axle along z, centred on the group's origin. */
function spokedWheel(r: number, color: string, spokes = 6): Group {
  const g = new Group();
  const m = plastic(color);
  g.add(mesh(new TorusGeometry(r - 0.05, 0.06, 6, 18), m));
  for (let k = 0; k < spokes / 2; k++) g.add(mesh(new BoxGeometry(0.06, r * 2 - 0.1, 0.06), m).rotateZ((k * Math.PI * 2) / spokes));
  g.add(mesh(new CylinderGeometry(0.09, 0.09, 0.16, 10), plastic('#6C6E68')).rotateX(Math.PI / 2));
  return g;
}

/** A two-wheeled wooden cart, its bed along z and its shafts forward (+z) for a horse at z = 2.9. */
function cart(bed = '#AA7D55') {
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
function fieldGun(wood = '#AA7D55', bronze = '#6C6E68') {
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
function lampPost(h = 3.2, lantern: Material = glow('#ffe7a8'), post = '#3a3a3c'): Group {
  const g = new Group();
  g.add(round(0.16, 0.3, post, 0, 0, 0, 10), round(0.06, h, post, 0, 0, 0, 8));
  g.add(box(0.34, 0.46, 0.34, lantern, 0, h, 0), box(0.4, 0.06, 0.4, post, 0, h + 0.46, 0));
  g.add(mesh(new ConeGeometry(0.28, 0.3, 4), plastic(post), 0, h + 0.67).rotateY(Math.PI / 4));
  return solid(g, 'lamp post', -0.18, 0.18, -0.18, 0.18, 0, h + 0.8);
}

/** A brick dog, facing +z; its tail and head are returned to animate. */
function dog(coat = '#E4CD9E', patch = '#AA7D55') {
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
function driverIn(c: Group, f: Fig, y: number): void {
  for (const m of f.group.children.slice(0, 3)) m.visible = false;
  f.group.position.set(-0.4, y, 0);
  f.group.rotation.y = Math.PI / 2;
  c.add(f.group);
}

/** Roll a car's wheels for the distance it has driven forward. */
function roll(c: Group, dist: number): void {
  for (const w of c.userData.wheels as Group[]) w.rotation.z = -dist / 0.24;
}

/** A small boxy car facing +x (a Model T, a Trabant), with headlamps that can glow. */
function car(color: string, opts: { len?: number; tall?: number; lamps?: Material; tail?: Material } = {}) {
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

// ------------------------------------------------------- Watt's steam engine

/** Glasgow, 1769: Watt's beam engine with its separate condenser, rocking and turning its flywheel. */
function wattEngine(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#E4CD9E', 50, 200);
  light(scene, '#eef4ff', '#7a6a4a', 1.05, 2.1, [25, 45, 35]);
  scene.add(baseplate(200, '#A0BCAC'));
  const yard = baseplate(34, '#E4CD9E');
  yard.position.set(-2, 0.01, 0);
  scene.add(yard);
  const dark = plastic('#6C6E68');
  const iron = plastic('#A0A5A9');
  const wood = plastic('#AA7D55');

  // The engine house behind: red brick, arched windows, a slate roof.
  const house = new Group();
  house.add(box(28, 7.2, 0.8, '#E4CD9E', 0, 0, 0));
  house.add(studsOn(70, 2, 7.2, plastic('#E4CD9E')));
  for (let k = 0; k < 6; k++) house.add(box(0.8, 7.2, 0.3, '#AA7D55', -10 + k * 4, 0, 0.4));
  const panes = new Panes();
  const frames = new Panes();
  for (let k = 0; k < 7; k++) {
    const x = -12 + k * 4;
    frames.add(x, 3.6, 0.42, 1.5, 2.6);
    panes.add(x, 3.5, 0.46, 1.2, 2.2);
    for (let j = 0; j < 3; j++) frames.add(x, 2.7 + j * 0.75, 0.5, 1.2, 0.06);
  }
  house.add(frames.build(plastic('#ffffff')), panes.build(plastic('#6074A1')));
  house.add(roof(29, 5, 2.4, '#6C6E68', 0, 7.2, -2));
  house.add(box(28.2, 0.3, 0.9, '#E4CD9E', 0, 7.0, 0));
  house.position.set(0, 0, -6);
  scene.add(solid(house, 'engine house', -14, 14, -0.4, 0.6, 0, 7.2));
  // The chimney stack and its smoke.
  const stack = new Group();
  stack.add(box(1.6, 13, 1.6, '#c0533f', 0, 0, 0), box(2.0, 0.5, 2.0, '#E4CD9E', 0, 13, 0), studsOn(5, 5, 13.5, plastic('#E4CD9E')));
  for (let k = 1; k < 6; k++) stack.add(box(1.66, 0.12, 1.66, '#a3392a', 0, k * 2.2, 0));
  stack.position.set(-13, 0, -3.2);
  scene.add(solid(stack, 'chimney', -0.8, 0.8, -0.8, 0.8, 0, 13));

  // The boiler: a round wagon boiler on a brick furnace, the fire glowing in its door.
  const boiler = new Group();
  boiler.add(brick(10, 7, 6, '#c0533f'));
  const shell = mesh(new CylinderGeometry(1.1, 1.1, 3.8, 20), iron, 0, 2.05);
  shell.rotation.z = Math.PI / 2;
  boiler.add(shell);
  for (const x of [-1.6, -0.5, 0.6, 1.7]) {
    const band = mesh(new CylinderGeometry(1.14, 1.14, 0.12, 20), dark, x, 2.05);
    band.rotation.z = Math.PI / 2;
    boiler.add(band);
  }
  boiler.add(round(0.45, 0.6, iron, 0.4, 3.0), round(0.5, 0.12, dark, 0.4, 3.6), round(0.12, 0.5, '#f2cd37', -1.2, 3.0));
  const fire = mesh(new BoxGeometry(1.2, 0.7, 0.06), glow('#ffb35a'), 0, 0.45, 1.42);
  boiler.add(box(1.5, 0.95, 0.05, dark, 0, 0.1, 1.4), fire);
  const fireLight = new PointLight('#ff9a3c', 6, 8, 1.5);
  fireLight.position.set(0, 0.6, 2.2);
  boiler.add(fireLight);
  boiler.position.set(-9.6, 0, -1.6);
  scene.add(solid(boiler, 'boiler', -2.0, 2.0, -1.4, 1.45, 0, 3.6));
  // Coal by the furnace door, glowing coals on the shovel.
  const coalMat = plastic('#3a3530');
  for (let k = 0; k < 14; k++) scene.add(box(0.3, 0.24, 0.3, coalMat, -10.6 + (k % 5) * 0.32 + Math.sin(k) * 0.1, Math.floor(k / 5) * 0.2, 0.8 + (k % 3) * 0.3));
  scene.add(solid(new Object3D(), 'coal heap', -10.85, -9.05, 0.6, 1.6, 0, 0.6));

  // The plinth, the lever wall and the beam.
  scene.add(slab(13.2, 4, 0.48, '#A0A5A9', 0.2, 0, 0));
  const pillar = brick(4, 5, 36, '#A0A5A9');
  pillar.position.set(0, 0.48, -0.4);
  scene.add(pillar);
  for (let k = 1; k < 6; k++) scene.add(box(1.64, 0.1, 2.04, '#E4CD9E', 0, 0.48 + k * 1.0, -0.4));
  const PIVOT = 6.75;
  const L = 4.4;
  scene.add(box(1.0, 0.3, 0.9, dark, 0, 6.24, 0));
  const beam = new Group();
  beam.position.set(0, PIVOT, 0);
  beam.add(box(L * 2 + 0.6, 0.6, 0.7, wood, 0, -0.3, 0));
  beam.add(studsOn(23, 2, 0.3, wood));
  for (const x of [-L, -L / 2, 0, L / 2, L]) beam.add(box(0.2, 0.66, 0.76, dark, x, -0.33, 0));
  beam.add(round(0.2, 1.0, '#f2cd37', 0, -0.5, 0).rotateX(Math.PI / 2));
  scene.add(beam);

  // The cylinder, its piston rod, and the separate condenser in a cold-water cistern.
  const CYL = -L;
  scene.add(solid(new Object3D(), 'cylinder', -1, 1, -1, 1, 0.48, 4.1).translateX(CYL), solid(new Object3D(), 'lever wall', -0.8, 0.8, -1.4, 0.6, 0.48, 6.5));
  scene.add(round(0.9, 3.4, dark, CYL, 0.48), round(1.0, 0.18, iron, CYL, 0.48), round(1.0, 0.18, iron, CYL, 3.75), round(0.4, 0.22, iron, CYL, 3.88));
  const valve = round(0.18, 0.5, '#f2cd37', CYL + 0.95, 2.6);
  scene.add(valve);
  const pistonRod = mesh(new CylinderGeometry(0.1, 0.1, 1, 10), iron);
  scene.add(pistonRod);
  const cistern = new Group();
  cistern.add(box(2.2, 1.4, 2.0, wood, 0, 0, 0));
  const cold = mesh(new BoxGeometry(2.0, 0.05, 1.8), new MeshStandardMaterial({ color: '#36AEBF', roughness: 0.15 }), 0, 1.36);
  cistern.add(cold, round(0.38, 1.9, '#6C6E68', 0, 0.2, 0), round(0.45, 0.12, iron, 0, 2.1, 0));
  cistern.position.set(-6.9, 0, 1.4);
  scene.add(solid(cistern, 'cistern', -1.1, 1.1, -1.0, 1.0, 0, 2.2));
  const pipe = (a: Vector3, b: Vector3, r = 0.13, m: Material = iron) => {
    const p = mesh(new CylinderGeometry(r, r, 1, 10), m);
    span(p, a, b);
    scene.add(p);
  };
  pipe(new Vector3(CYL - 0.8, 0.9, 0.3), new Vector3(-6.9, 0.9, 1.4)); // to the condenser
  pipe(new Vector3(-9.2, 3.1, -1.6), new Vector3(-7.4, 4.6, -1.0)); // steam from the boiler
  pipe(new Vector3(-7.4, 4.6, -1.0), new Vector3(CYL, 4.6, -0.2));
  pipe(new Vector3(CYL, 4.6, -0.2), new Vector3(CYL, 3.9, -0.2));
  // The air pump, worked from the beam too.
  const pumpRod = mesh(new CylinderGeometry(0.07, 0.07, 1, 8), iron);
  scene.add(pumpRod, round(0.3, 1.4, '#6C6E68', -L / 2, 0.48, 0.9));

  // The flywheel on the far side, turned by a connecting rod and crank.
  const FW = new Vector3(L + 0.4, 3.15, 1.25);
  const wheel = new Group();
  wheel.position.copy(FW);
  const R = 2.3;
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const seg = box(0.78, 0.36, 0.36, dark, 0, -0.18, 0);
    const holder = new Group();
    holder.rotation.z = a;
    seg.position.y = R - 0.18;
    holder.add(seg);
    wheel.add(holder);
  }
  for (let k = 0; k < 6; k++) {
    const spoke = box(0.16, R, 0.16, iron, 0, 0, 0);
    const holder = new Group();
    holder.rotation.z = (k / 6) * Math.PI * 2;
    holder.add(spoke);
    wheel.add(holder);
  }
  wheel.add(round(0.35, 0.5, '#f2cd37', 0, -0.25, 0).rotateX(Math.PI / 2));
  scene.add(wheel);
  scene.add(solid(new Object3D(), 'flywheel', -R, R, -0.2, 0.2, -R, R).translateX(FW.x).translateY(FW.y).translateZ(FW.z));
  scene.add(brick(2, 2, 16, '#E4CD9E').translateX(FW.x).translateZ(-0.3).translateY(0.48));
  const axle = mesh(new CylinderGeometry(0.12, 0.12, 1.8, 10), iron, FW.x, FW.y, 0.5);
  axle.rotation.x = Math.PI / 2;
  scene.add(axle);
  const conRod = mesh(new CylinderGeometry(0.12, 0.12, 1, 10), wood);
  scene.add(conRod);
  const crankPin = round(0.14, 0.3, '#f2cd37', 0, 0, 0);
  scene.add(crankPin);

  // The water it lifts: a pump spout pouring into a trough.
  scene.add(round(0.2, 2.2, iron, 9.0, 0, -1.6), box(0.9, 0.2, 0.2, iron, 9.45, 2.0, -1.6));
  const trough = new Group();
  trough.add(box(1.4, 0.6, 3.0, wood, 0, 0, 0), mesh(new BoxGeometry(1.2, 0.05, 2.8), cold.material as Material, 0, 0.56));
  trough.position.set(9.9, 0, -1.2);
  scene.add(solid(trough, 'trough', -0.7, 0.7, -1.5, 1.5, 0, 0.6));
  const gush = spray(300, '#9FC3E9', 0.16);
  scene.add(gush.points);

  // James Watt with his drawing, the stoker, and an engineman with an oil can.
  const watt = person(scene, '#3a3a3c', '#2b2620', '#3a3530', -2.0, 0, 3.2, 0.3);
  watt.left.add(box(0.5, 0.6, 0.03, '#f2ead6', 0.0, -0.75, 0.25));
  watt.left.rotation.x = -0.9;
  const stoker = person(scene, '#8c2f2f', null, '#5c3a21', -8.6, 0, 1.6, -2.4);
  const shovel = new Group();
  shovel.add(box(0.06, 0.9, 0.06, wood, 0, -0.9, 0), box(0.3, 0.05, 0.36, iron, 0, -0.95, 0.12));
  stoker.right.add(shovel);
  const oiler = person(scene, '#3d5a80', '#5c3a21', '#3a3530', 2.6, 0.48, 1.72, 0.6);
  oiler.right.add(round(0.1, 0.22, '#f2cd37', 0.07, -0.55, 0.08));
  oiler.right.rotation.x = -1.0;
  // Tools on a bench: spanners, a hammer, a lamp.
  const bench = new Group();
  bench.add(brick(8, 3, 2, '#AA7D55'), box(0.3, 0.9, 1.0, wood, -1.3, -0.9), box(0.3, 0.9, 1.0, wood, 1.3, -0.9));
  bench.add(box(0.7, 0.06, 0.12, iron, -0.6, 0.4, 0.2), box(0.5, 0.06, 0.12, iron, -0.4, 0.4, -0.2), box(0.16, 0.16, 0.6, '#6C6E68', 0.6, 0.4, 0));
  bench.add(round(0.15, 0.3, '#f2cd37', 1.2, 0.36, 0));
  bench.position.set(8.6, 0.9, 3.0);
  bench.rotation.y = -0.4;
  scene.add(solid(bench, 'bench', -1.6, 1.6, -0.6, 0.6, -0.9, 0.8));
  for (const [x, z] of [[11.5, 2.5], [12.5, 1.4], [7.5, -3.8]]) scene.add(solid(round(0.5, 1.1, '#AA7D55', x, 0, z), 'barrel', -0.5, 0.5, -0.5, 0.5, -0.55, 0.55), round(0.52, 0.1, '#6C6E68', x, 0.25, z), round(0.52, 0.1, '#6C6E68', x, 0.8, z));
  for (const [x, z] of [[15.6, -7.4], [-16, -4], [17, 2]]) scene.add(tree(1.3).translateX(x).translateZ(z));

  // The life of the works around the engine.
  // A labourer wheels a barrow of coal up to the furnace.
  const barrow = new Group();
  barrow.add(box(0.9, 0.42, 1.1, wood, 0, 0.34, 0), box(0.8, 0.14, 1.0, coalMat, 0, 0.76, 0));
  for (const x of [-0.32, 0.32]) barrow.add(box(0.07, 0.07, 1.2, '#5c3a21', x, 0.52, -1.05), box(0.08, 0.34, 0.08, '#5c3a21', x, 0, -0.35));
  const barrowWheel = spokedWheel(0.3, '#5c3a21', 4);
  barrowWheel.position.set(0, 0.3, 0.65);
  barrowWheel.rotation.y = Math.PI / 2;
  barrow.add(barrowWheel);
  const barrowMan = figure('#AA7D55', null, '#5c3a21');
  barrowMan.group.position.z = -1.75;
  barrowMan.left.rotation.x = barrowMan.right.rotation.x = -0.75;
  barrow.add(barrowMan.group);
  scene.add(solid(barrow, 'barrow', -0.48, 0.48, -2.0, 0.95, 0, 1.7));
  // A woman bringing water in two pails on a yoke.
  const carrier = person(scene, '#E4ADC8', '#FFFFFF', '#AA7D55', 11, 0, 6.2, -Math.PI / 2);
  solid(carrier.group, 'water carrier', -0.92, 0.92, -0.22, 0.22, 0, 1.7);
  carrier.group.add(box(1.5, 0.08, 0.08, wood, 0, 1.12, 0));
  for (const x of [-0.7, 0.7]) carrier.group.add(round(0.2, 0.34, iron, x, 0.42, 0, 12), box(0.02, 0.4, 0.02, dark, x, 0.76, 0));
  // Dr Roebuck, Watt's backer, in his tall hat with a cane, and two apprentices at the flywheel.
  const roebuck = person(scene, '#AA7D55', '#3a3530', '#3a3530', -0.4, 0, 4.1, -1.98);
  roebuck.group.add(round(0.15, 0.3, '#3a3530', 0, 1.62, 0, 16));
  roebuck.left.add(box(0.04, 1.0, 0.04, '#5c3a21', -0.07, -0.85, 0.06));
  roebuck.left.rotation.x = -0.2;
  const apprentices = [person(scene, '#36AEBF', null, '#AA7D55', 3.2, 0, 4.9, Math.PI - 0.5), person(scene, '#DFEEA5', '#AA7D55', '#3a3530', 4.2, 0, 4.6, Math.PI - 0.2)];
  // The carter with a load of barrels, his horse waiting behind the engine.
  const wagon = cart();
  wagon.group.position.set(9.5, 0, -4.2);
  wagon.group.rotation.y = Math.PI / 2;
  scene.add(wagon.group);
  for (const z of [-0.6, 0.4]) barrel(wagon.group, -0.35, wagon.bed, z, 0.32, 0.76);
  barrel(wagon.group, 0.35, wagon.bed, -0.1, 0.32, 0.76);
  const carthorse = horse('#AA7D55', '#3a3530', '#6C6E68');
  carthorse.group.position.z = 2.9;
  wagon.group.add(carthorse.group);
  const carter = person(scene, '#6074A1', '#5c3a21', '#3a3530', 11.2, 0, -2.4, -0.5);
  // Crates and a lantern by the engine house, a dog by Watt, hens pecking in the yard.
  for (const [x, z, s] of [[-5.4, -4.4, 0], [-4.6, -4.5, 0], [-5.0, -4.4, 1]]) scene.add(solid(brick(2, 2, 5, '#E4CD9E'), 'crate', -0.4, 0.4, -0.4, 0.4, 0, 0.8).translateX(x).translateZ(z).translateY(s * 0.8));
  scene.add(round(0.06, 0.5, dark, 6.0, 4.4, -5.45), box(0.3, 0.4, 0.3, glow('#ffd27a'), 6.0, 4.0, -5.3));
  const hound = dog();
  hound.group.position.set(-3.1, 0, 4.6);
  hound.group.rotation.y = 0.9;
  scene.add(hound.group);
  const hens: Group[] = [];
  for (const [x, z, r] of [[-6, 5.0, 0.4], [-5.1, 5.6, 2.2], [-6.7, 5.9, -1.3]]) {
    const h = new Group();
    h.add(box(0.3, 0.26, 0.4, '#FFFFFF', 0, 0.14, 0), box(0.04, 0.14, 0.04, '#F8BB3D', -0.06, 0, 0), box(0.04, 0.14, 0.04, '#F8BB3D', 0.06, 0, 0), box(0.12, 0.16, 0.08, '#FFFFFF', 0, 0.34, -0.2));
    const head = new Group();
    head.position.set(0, 0.42, 0.16);
    head.add(box(0.16, 0.18, 0.16, '#FFFFFF', 0, 0, 0), box(0.06, 0.06, 0.1, '#F8BB3D', 0, 0.06, 0.12), box(0.04, 0.08, 0.1, '#FF698F', 0, 0.18, 0));
    h.add(head);
    h.position.set(x, 0, z);
    h.rotation.y = r;
    scene.add(solid(h, 'hen', -0.16, 0.16, -0.25, 0.3, 0, 0.6));
    hens.push(head);
  }

  const puffs = smoke(500, '#f4f4f4', 1.1);
  const soot = smoke(300, '#8a8580', 2.2);
  scene.add(puffs.points, soot.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  let phase = -Math.PI / 2;
  let lastStroke = 0;
  const a = new Vector3();
  const b = new Vector3();
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      const speed = 3.0 * smooth(0.6, 3.0, t);
      phase += speed * dt;
      const theta = 0.21 * Math.sin(phase);
      beam.rotation.z = theta;
      wheel.rotation.z = phase;
      // Beam ends (Watt's parallel motion keeps the piston rod upright).
      const leftY = PIVOT - L * Math.sin(theta);
      const rightY = PIVOT + L * Math.sin(theta);
      span(pistonRod, a.set(CYL, 3.6, 0), b.set(CYL, leftY - 0.3, 0));
      span(pumpRod, a.set(-L / 2, 1.8, 0.9), b.set(-L / 2, PIVOT - (L / 2) * Math.sin(theta) - 0.3, 0.4));
      const pin = a.set(FW.x + 0.95 * Math.cos(phase), FW.y + 0.95 * Math.sin(phase), 0.85);
      crankPin.position.copy(pin).setY(pin.y - 0.15);
      crankPin.rotation.x = Math.PI / 2;
      span(conRod, b.set(L, rightY - 0.3, 0.35), pin.clone());
      // Steam at each stroke, smoke from the stack, the fire flickering.
      if (speed > 0.5 && Math.floor(phase / Math.PI) !== lastStroke) {
        lastStroke = Math.floor(phase / Math.PI);
        puffs.emit(new Vector3(CYL + 1.0, 3.2, 0), 10, new Vector3(0.6, 1.4, 0.6), 0.4);
      }
      if (Math.random() < 0.15) puffs.emit(new Vector3(-9.2, 3.8, -1.6), 1, new Vector3(0.2, 1.0, 0.1), 0.2);
      if (Math.random() < 0.5) soot.emit(new Vector3(-13, 13.6, -3.2), 1, new Vector3(1.2, 1.3, 0.2), 0.6);
      const flick = 0.75 + 0.25 * Math.sin(t * 17) * Math.sin(t * 7.3);
      (fire.material as MeshBasicMaterial).color.setRGB(1, 0.55 + 0.25 * flick, 0.2);
      fireLight.intensity = 5 + 4 * flick;
      // The stoker shovels; the water comes once the engine is going.
      stoker.right.rotation.x = -0.6 - 0.7 * (0.5 + 0.5 * Math.sin(t * 3.5));
      stoker.left.rotation.x = stoker.right.rotation.x + 0.2;
      if (t > 3.2) gush.burst(new Vector3(9.85, 1.95, -1.6), Math.round(3 * Math.max(0, Math.sin(phase)) + 1), 0.8);
      watt.right.rotation.x = -1.6 * smooth(3.4, 4.0, t) * (1 - smooth(5.8, 6.4, t));
      // The barrow comes up to the coal heap and stops; the pails come across the yard.
      // He pushes it, walking, and slows to a stop.
      const go = smooth(0, 5.5, t);
      const run = Math.hypot(5.6, 1.7) * go;
      const pace = Math.min(1, (run - Math.hypot(5.6, 1.7) * smooth(0, 5.5, t - 0.1)) / 0.1);
      barrow.position.set(-17.5 + 5.6 * go, 0, 4.6 - 1.7 * go);
      barrow.rotation.y = Math.atan2(5.6, -1.7);
      barrowWheel.rotation.z = run / 0.3;
      barrowMan.group.position.y = walk(barrowMan, run, 0, 0.42 * pace, false);
      // She walks steadily across the yard, the yoke on her shoulders.
      carrier.group.position.x = 11 - 1.6 * t;
      carrier.group.position.y = walk(carrier, 1.6 * t, 0, 0.4, false);
      carrier.left.rotation.x = carrier.right.rotation.x = -0.3;
      roebuck.right.rotation.x = -0.9 - 0.4 * Math.sin(t * 2.4);
      roebuck.group.rotation.y = -1.98 + 0.15 * Math.sin(t * 0.9);
      apprentices[0].right.rotation.x = -1.5 * smooth(2.0, 2.6, t) + 0.15 * Math.sin(t * 3);
      apprentices[1].group.rotation.y = Math.PI - 0.2 + 0.25 * Math.sin(t * 1.3);
      carthorse.head.rotation.x = 0.15 + 0.12 * Math.sin(t * 1.7);
      carthorse.legs[0].rotation.x = Math.max(0, Math.sin(t * 2.1)) * -0.4;
      carter.right.rotation.x = -2.6 * smooth(4.2, 4.6, t) * (1 - smooth(6.0, 6.4, t)) + 0.25 * Math.sin(t * 9) * smooth(4.2, 4.6, t);
      hound.tail.rotation.z = Math.sin(t * 12) * 0.6;
      hound.head.rotation.y = 0.3 * Math.sin(t * 0.8);
      hens.forEach((h, k) => (h.rotation.x = Math.max(0, Math.sin(t * 3 + k * 2)) * 0.9));
      puffs.update(dt, 2.5);
      soot.update(dt, 5);
      gush.update(dt, 0.55);
      const c = smooth(0, 7.5, t);
      camera.position.set(8 - 10 * c, 6.4 + 1.0 * c, 21 - 2 * c);
      camera.lookAt(-0.8 - 1.0 * c, 4.4, -0.5);
    },
  };
}

// ------------------------------------------------------- the French Revolution

/** Paris, 14 July 1789: the crowd at the Bastille, the drawbridge coming down. */
function bastille(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 240);
  light(scene, '#eaf2ff', '#6a7a52', 1.05, 2.1, [30, 50, 40]);
  scene.add(baseplate(220, '#E4CD9E'));
  const stone = plastic('#A0A5A9');
  const stoneDark = plastic('#6C6E68');
  // The moat, and the fortress behind it.
  const moat = water(60, '#36AEBF', 0.03, 30, true);
  moat.mesh.scale.set(1, 1, 0.06);
  moat.mesh.position.set(0, 0.05, -7.4);
  scene.add(moat.mesh, solid(new Object3D(), 'moat', -30, 30, -9.4, -5.4, 0, 0.4));
  for (const z of [-5.6, -9.2]) scene.add(box(60, 0.4, 0.4, stoneDark, 0, 0, z));
  const fort = new Group();
  fort.add(box(26, 7, 3, stone, 0, 0, 0));
  for (let k = 0; k < 32; k++) if (k % 2 === 0) fort.add(brick(2, 7, 3, '#A0A5A9').translateX(-12.4 + k * 0.8).translateY(7));
  const slits = new Panes();
  for (const x of [-7.2, -5.5, 5.5, 7.2]) slits.add(x, 4.6, 1.52, 0.2, 0.8);
  const towerXs = [-12, -4.4, 4.4, 12];
  for (const x of towerXs) {
    fort.add(round(1.9, 8.4, stone, x, 0, 0.8, 24));
    fort.add(round(2.05, 0.4, stoneDark, x, 8.4, 0.8, 24));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      if (k % 2) continue;
      const m = box(0.7, 0.6, 0.4, stone, x + Math.cos(a) * 1.85, 8.8, 0.8 + Math.sin(a) * 1.85);
      m.rotation.y = -a + Math.PI / 2;
      fort.add(m);
    }
    for (const y of [2.2, 4.4, 6.4]) slits.add(x + (Math.abs(x) > 6 ? 0 : 0), y, 2.72, 0.2, 0.8);
    for (let j = 1; j < 4; j++) fort.add(round(1.92, 0.08, stoneDark, x, j * 2.1, 0.8, 24));
  }
  fort.add(slits.build(plastic('#3a3530')));
  // Cannon on the towers.
  for (const x of [-4.4, 4.4]) {
    const gun = mesh(new CylinderGeometry(0.15, 0.2, 1.4, 12), stoneDark, x, 9.2, 2.6);
    gun.rotation.x = Math.PI / 2 - 0.15;
    fort.add(gun);
  }
  // The gate: an arch in a gatehouse, with the drawbridge.
  fort.add(box(4.4, 5.4, 0.6, '#E4CD9E', 0, 0, 1.4));
  fort.add(box(2.6, 3.2, 0.1, '#3a3530', 0, 0.4, 1.72));
  fort.add(mesh(new CylinderGeometry(1.3, 1.3, 0.1, 20, 1, false, -Math.PI / 2, Math.PI), plastic('#3a3530'), 0, 3.6, 1.72).rotateX(-Math.PI / 2));
  fort.position.set(0, 0, -11.4);
  scene.add(solid(fort, 'fortress', -14, 14, -1.5, 2.0, 0, 6.9));
  const bridge = new Group();
  bridge.position.set(0, 0.42, -9.6);
  const planks = new Group();
  for (let k = 0; k < 7; k++) planks.add(box(2.6, 0.16, 0.5, k % 2 ? '#AA7D55' : '#8a5a32', 0, 0, 0.25 + k * 0.52));
  planks.add(studsOn(6, 9, 0.16, plastic('#AA7D55')).translateZ(1.8));
  bridge.add(planks);
  scene.add(bridge);
  const chainL = mesh(new CylinderGeometry(0.04, 0.04, 1, 6), stoneDark);
  const chainR = mesh(new CylinderGeometry(0.04, 0.04, 1, 6), stoneDark);
  scene.add(chainL, chainR);

  // Paris around it: tall houses with grey mansard roofs and chimneys.
  const houseColors = ['#E4CD9E', '#FFFFFF', '#E4CD9E', '#E4ADC8', '#DFEEA5'];
  const winMat = plastic('#6074A1');
  const win = new Panes();
  for (let k = 0; k < 10; k++) {
    const side = k < 5 ? -1 : 1;
    const x = side * (16 + (k % 5) * 3.3);
    const h = 5 + ((k * 7) % 3) * 1.2;
    const z = -10 - (k % 2) * 1.5;
    scene.add(solid(box(3.2, h, 4, houseColors[k % 5], x, 0, z), 'house', -1.6, 1.6, -2, 2, -h / 2, h / 2));
    scene.add(roof(3.3, 4.1, 1.6, '#6C6E68', x, h, z));
    scene.add(box(0.4, 1.4, 0.4, '#c0533f', x + 0.8, h + 0.2, z));
    win.grid(x - 0.9, 1.4, z + 2.02, 0, 3, Math.floor(h / 1.6), 0.9, 1.5, 0.5, 0.8);
  }
  scene.add(win.build(winMat));

  // The crowd: tricolour cockades, red caps, pikes and flags.
  const torsos = ['#3d5a80', '#8c2f2f', '#E4CD9E', '#4f6b3a', '#AA7D55', '#FFFFFF', '#AC78BA'];
  const hats = ['#2b2620', '#FF698F', null, '#2b2620', '#FF698F'];
  const crowd: { f: Fig; x: number; z: number; k: number }[] = [];
  const blue = plastic('#24305e');
  const white = plastic('#ffffff');
  const red = plastic('#e23d3d');
  for (let k = 0; k < 40; k++) {
    const x = -10 + (k % 10) * 2.1 + Math.sin(k * 3.1) * 0.5;
    const z = -3.2 + Math.floor(k / 10) * 1.9 + Math.cos(k * 1.7) * 0.4;
    const hat = hats[k % 5];
    const f = person(scene, torsos[k % 7], hat, k % 3 ? '#3a3530' : '#5c3a21', x, 0, z, Math.PI + Math.sin(k) * 0.3);
    if (hat) {
      // The cockade: blue, white and red rings on the front of the hat.
      f.group.add(mesh(new CylinderGeometry(0.1, 0.1, 0.03, 12), blue, 0, 1.58, 0.2).rotateX(Math.PI / 2));
      f.group.add(mesh(new CylinderGeometry(0.065, 0.065, 0.04, 12), white, 0, 1.58, 0.205).rotateX(Math.PI / 2));
      f.group.add(mesh(new CylinderGeometry(0.035, 0.035, 0.05, 10), red, 0, 1.58, 0.21).rotateX(Math.PI / 2));
    }
    if (k % 6 === 2) {
      const fl = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 1.2, 0.8), 2.4, '#8a5a32');
      fl.position.set(0.07, -0.4, 0.05);
      fl.rotation.x = 0.5;
      f.right.add(fl);
    } else if (k % 5 === 1) {
      const pike = new Group();
      pike.add(round(0.035, 2.4, '#8a5a32', 0, 0, 0, 6), mesh(new ConeGeometry(0.07, 0.3, 8), plastic('#A0A5A9'), 0, 2.5));
      pike.position.set(0.07, -0.4, 0.05);
      pike.rotation.x = 0.5;
      f.right.add(pike);
    }
    crowd.push({ f, x, z, k });
  }
  // The tricolour that goes up over the gate.
  const victory = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 2.4, 1.6), 3.4);
  victory.position.set(0, 7.0, -10.2);
  scene.add(victory);
  const victoryFlag = victory.children[2] as Group;

  // More Parisians pressing in from the side streets.
  const sideCrowd: { f: Fig; x: number; z: number; k: number }[] = [];
  for (let k = 0; k < 16; k++) {
    const side = k < 8 ? -1 : 1;
    const x = side * (9.9 + (k % 2) * 1.7 + Math.sin(k * 2.3) * 0.3);
    const z = -4.0 + Math.floor((k % 8) / 2) * 1.8 + Math.cos(k) * 0.3;
    const hat = hats[(k + 2) % 5];
    const f = person(scene, torsos[(k + 3) % 7], hat, k % 2 ? '#3a3530' : '#AA7D55', x, 0, z, Math.PI - side * 0.5);
    if (k % 4 === 3) {
      const pike = new Group();
      pike.add(round(0.035, 2.4, '#8a5a32', 0, 0, 0, 6), mesh(new ConeGeometry(0.07, 0.3, 8), plastic('#A0A5A9'), 0, 2.5));
      pike.position.set(0.07, -0.4, 0.05);
      pike.rotation.x = 0.5;
      f.right.add(pike);
    }
    sideCrowd.push({ f, x, z, k });
  }
  // The cannon the crowd brought from the Invalides, with their gunners; a drummer beating the advance.
  const gunners: Fig[] = [];
  const crowdGuns = [[5.5, 4.5], [-4.5, 5.0]].map(([x, z]) => {
    const g = fieldGun('#AA7D55', '#6C6E68');
    g.group.position.set(x, 0, z);
    g.group.rotation.y = Math.PI / 2;
    scene.add(g.group);
    const a = person(scene, '#8c2f2f', '#FF698F', '#3a3530', x + 0.9, 0, z + 0.7, Math.PI);
    a.right.add(round(0.03, 1.8, '#8a5a32', 0.07, -1.2, 0.05, 6));
    const b = person(scene, '#3d5a80', '#2b2620', '#FFFFFF', x - 0.9, 0, z + 0.5, Math.PI + 0.4);
    gunners.push(a, b);
    return g;
  });
  const drummer = person(scene, '#3d5a80', '#2b2620', '#FFFFFF', 3.0, 0, 4.9, Math.PI + 0.2);
  solid(drummer.group, 'drummer', -0.3, 0.3, -0.14, 0.62, 0, 1.7);
  drummer.group.add(round(0.28, 0.34, '#FFFFFF', 0, 0.62, 0.32, 16), round(0.29, 0.06, '#e23d3d', 0, 0.6, 0.32, 16), round(0.29, 0.06, '#e23d3d', 0, 0.92, 0.32, 16));
  for (const arm of [drummer.left, drummer.right]) arm.add(round(0.025, 0.5, '#AA7D55', 0, -0.62, 0.15, 6).rotateX(0.9));
  // A cart of powder barrels, its horse stamping.
  const powderCart = cart('#8a5a32');
  powderCart.group.position.set(-7.5, 0, 4.2);
  powderCart.group.rotation.y = -Math.PI / 2;
  scene.add(powderCart.group);
  for (const z of [-0.6, 0.3]) barrel(powderCart.group, -0.35, powderCart.bed, z, 0.32, 0.76);
  barrel(powderCart.group, 0.38, powderCart.bed, -0.15, 0.32, 0.76);
  const cartHorse = horse('#FFFFFF', '#A0A5A9', '#e23d3d');
  cartHorse.group.position.z = 2.9;
  powderCart.group.add(cartHorse.group);
  // Paris lanterns, plane trees, and tricolours hung from the windows.
  for (const x of [-9, 9]) scene.add(lampPost(3.4, plastic('#ADC3C0'), '#3a3a3c').translateX(x).translateZ(5.6));
  for (const x of [-14, 14]) scene.add(tree(1.2, ['#4f8a3c', '#A0BCAC', '#DFEEA5']).translateX(x).translateZ(-4.4));
  const windowFlags: Group[] = [];
  for (const k of [0, 2, 4, 5, 7, 9]) {
    const side = k < 5 ? -1 : 1;
    const fp = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 0.9, 0.6), 1.3, '#8a5a32');
    fp.position.set(side * (16 + (k % 5) * 3.3) - side * 0.6, 2.9, -10 - (k % 2) * 1.5 + 2.02);
    fp.rotation.x = 0.9;
    scene.add(fp);
    windowFlags.push(fp.children[2] as Group);
  }
  // The garrison's Invalides on the battlements: at the end, a white cloth and hands up.
  const defenders = [-6.8, -8.4, 7.6, 9.2].map((x) => person(fort, '#3d5a80', '#2b2620', '#FFFFFF', x, 7, 0.9, 0));
  const truce = box(0.5, 0.36, 0.03, '#FFFFFF', 0.07, -0.85, 0.3);
  truce.visible = false;
  defenders[2].right.add(truce, round(0.025, 0.7, '#8a5a32', 0.07, -1.0, 0.05, 6));

  const hatsUp = spray(150, '#FF698F', 0.3);
  const powder = smoke(300, '#f2f2f2', 2.0);
  scene.add(hatsUp.points, powder.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  let cheered = false;
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      moat.update(t);
      const down = smooth(2.2, 3.8, t);
      bridge.rotation.x = -Math.PI / 2 * (1 - down) * 0.98;
      // Chains from the gatehouse to the bridge's end.
      const tip = new Vector3(0, 0, 3.6).applyEuler(bridge.rotation).add(bridge.position);
      span(chainL, new Vector3(-1.3, 4.6, -9.7), tip.clone().setX(-1.25));
      span(chainR, new Vector3(1.3, 4.6, -9.7), tip.clone().setX(1.25));
      const surge = smooth(3.6, 6.0, t);
      for (const { f, x, z, k } of crowd) {
        // They close in on the gate, rank behind rank, and the first three cross the bridge.
        const rest = Math.PI + Math.sin(k) * 0.3;
        if (k === 4 || k === 5 || k === 15) {
          const lane = k === 4 ? -0.6 : 0.6;
          const end = k === 15 ? -7.6 : -8.9;
          const path = (u: number): [number, number] => [x + (lane - x) * smooth(3.6, 4.6, u), z + (end - z) * smooth(3.8, 7.0, u)];
          follow(f, path, t, rest, path(t)[1] < -5.15 ? 0.58 : 0, k);
        } else {
          const row = Math.floor(k / 10);
          const fx = x * 0.65;
          const fz = -4.75 + row * 1.2 + Math.cos(k * 1.7) * 0.12;
          const path = (u: number): [number, number] => {
            const s = smooth(3.6, 6.0, u);
            return [x + (fx - x) * s, z + (fz - z) * s];
          };
          follow(f, path, t, rest, 0, k);
          if (surge >= 1 || t < 3.6) f.group.position.y = Math.abs(Math.sin(t * 6 + k)) * 0.06 * smooth(3.0, 3.6, t);
        }
        const up = 0.6 + 0.4 * Math.sin(t * 4 + k);
        f.left.rotation.x = -2.6 * smooth(3.0, 3.6, t) * up - 0.2;
        if (k % 6 !== 2 && k % 5 !== 1) f.right.rotation.x = -2.6 * smooth(3.0, 3.6, t) * (1 - up * 0.3) - 0.2;
        else f.right.rotation.x = -0.5 - 0.15 * Math.sin(t * 3 + k);
      }
      if (t > 4.8 && !cheered) {
        cheered = true;
        hatsUp.burst(new Vector3(-3, 1.8, -2), 70, 6);
        hatsUp.burst(new Vector3(3, 1.8, -1), 70, 6);
      }
      victory.scale.y = Math.max(0.001, smooth(4.6, 5.6, t));
      victoryFlag.rotation.y = Math.sin(t * 2.4) * 0.2;
      if (t < 2.6 && Math.random() < 0.12) powder.emit(new Vector3(Math.random() < 0.5 ? -4.4 : 4.4, 9.3, -8.1), 6, new Vector3(0.3, 0.7, 1.0), 0.5);
      for (const { f, x, z, k } of sideCrowd) {
        const path = (u: number): [number, number] => [x * (1 - 0.1 * smooth(3.6, 6.0, u)), z - smooth(3.6, 6.0, u) * 0.7];
        follow(f, path, t, Math.PI - Math.sign(x) * 0.5, 0, k);
        if (surge >= 1 || t < 3.6) f.group.position.y = Math.abs(Math.sin(t * 6 + k)) * 0.06 * smooth(3.0, 3.6, t);
        const up = smooth(3.0, 3.6, t) * (0.6 + 0.4 * Math.sin(t * 4 + k));
        f.left.rotation.x = -2.6 * up - 0.2;
        if (k % 4 !== 3) f.right.rotation.x = -2.4 * up - 0.2;
        else f.right.rotation.x = -0.5 - 0.15 * Math.sin(t * 3 + k);
      }
      // The guns' crews: one rams, one stands by; each gun fires a blank puff at the gate early on.
      gunners.forEach((g, k) => {
        if (k % 2 === 0) g.right.rotation.x = -1.2 - 0.5 * Math.sin(t * 3 + k);
        else g.right.rotation.x = -2.7 * smooth(4.8, 5.2, t) - 0.4 * (1 - smooth(4.8, 5.2, t));
      });
      crowdGuns.forEach((g, k) => {
        const at = 1.0 + k * 0.9;
        if (t > at && t - dt <= at) powder.emit(g.muzzle.getWorldPosition(new Vector3()), 14, new Vector3(0, 0.6, -1.4), 0.5);
      });
      drummer.left.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 14));
      drummer.right.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 14 + Math.PI));
      cartHorse.head.rotation.x = 0.1 + 0.15 * Math.sin(t * 2.2);
      cartHorse.legs[1].rotation.x = -0.5 * Math.max(0, Math.sin(t * 3));
      windowFlags.forEach((f, k) => (f.rotation.y = Math.sin(t * 2.6 + k * 1.7) * 0.25));
      const giveUp = smooth(4.3, 4.8, t);
      defenders.forEach((d, k) => {
        if (k === 2) {
          truce.visible = t > 4.3;
          d.right.rotation.x = -2.9 * giveUp;
          d.right.rotation.z = giveUp * 0.4 * Math.sin(t * 7);
        } else {
          d.left.rotation.x = d.right.rotation.x = -2.9 * giveUp;
          d.group.rotation.y = (1 - giveUp) * 0.3 * Math.sin(t * 1.5 + k);
        }
      });
      hatsUp.update(dt, 0);
      powder.update(dt, 4);
      const c = smooth(0, 7.5, t);
      camera.position.set(10 - 16 * c, 5 + 1.5 * c, 15 - 1.5 * c);
      camera.lookAt(-1 + 2 * c, 3.2, -6);
    },
  };
}

// ------------------------------------------------------------------- Waterloo

/** 18 June 1815: redcoat squares on the ridge, the cuirassiers charging up at them. */
function waterloo(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 50, 220);
  light(scene, '#eef4ff', '#5a7a3a', 1.05, 2.0, [-25, 50, 40]);
  scene.add(baseplate(260, '#A0BCAC'));
  // The ridge of Mont-Saint-Jean on the left, a hillock on the right.
  scene.add(slab(27, 40, 0.48, '#DFEEA5', -16.5, 0, -4), slab(24, 40, 0.48, '#DFEEA5', -18, 0.48, -4), slab(17, 40, 0.48, '#DFEEA5', -21.5, 0.96, -4));
  scene.add(slab(10, 10, 0.48, '#DFEEA5', 17, 0, -6), slab(7, 7, 0.48, '#DFEEA5', 17.5, 0.48, -6.5));
  const RIDGE = 0.96; // the squares' shelf; Wellington stands one step higher
  // Wheat fields and a hedge.
  for (const [x, z, w, d] of [[6, -14, 8, 5], [26, -2, 6, 8], [-6, -20, 8, 4]]) {
    scene.add(slab(w, d, 0.16, '#F8BB3D', x, 0, z));
    for (let r = 0; r < Math.floor(d / 0.8); r++) scene.add(slab(w - 0.4, 0.3, 0.16, '#F2CD37', x, 0.16, z - d / 2 + 0.5 + r * 0.8));
  }
  for (const [x, z] of [[24, -14], [27, -9], [-26, 8], [-24, 12], [22, 10], [14, -18], [-15, -16], [30, 4]]) scene.add(tree(1.1 + Math.abs(Math.sin(x)) * 0.5).translateX(x).translateZ(z).translateY(x < -3 ? 1.44 : 0));
  // A sunken lane along the ridge, and hedges.
  scene.add(slab(2, 40, 0.06, '#E4CD9E', -2, 0, -4));
  for (const [x, z, n] of [[5.0, -11, 7], [12, 8, 8]] as [number, number, number][]) {
    for (let i = 0; i < n; i++) scene.add(brick(2, 2, 3 + (i % 2) * 3, i % 3 ? '#4f8a3c' : '#DFEEA5').translateX(x + i * 0.8).translateZ(z));
    scene.add(solid(new Object3D(), 'hedge', x - 0.4, x + n * 0.8 - 0.4, z - 0.4, z + 0.4, 0, 1.0));
  }
  for (let k = 0; k < 14; k++) scene.add(tree(0.9 + (k % 3) * 0.3).translateX(-6 + (k % 7) * 1.6).translateZ(-16 - Math.floor(k / 7) * 1.7));

  // The farm: whitewashed walls, coral tile roofs, a walled yard and a gate.
  const farm = new Group();
  farm.add(box(4.4, 2.0, 2.4, '#FFFFFF', 0, 0, 0), roof(4.5, 2.5, 1.2, '#FF698F', 0, 2.0, 0));
  farm.add(box(2.4, 1.6, 2.0, '#E4CD9E', 3.6, 0, 1.2), roof(2.5, 2.1, 1.0, '#FF698F', 3.6, 1.6, 1.2));
  farm.add(box(1.2, 3.4, 1.2, '#FFFFFF', -2.8, 0, 1.0), mesh(new ConeGeometry(0.9, 1.2, 4), plastic('#FF698F'), -2.8, 4.0, 1.0).rotateY(Math.PI / 4));
  for (const [x, z, w, d] of [[0.4, 3.2, 9, 0.4], [0.4, -2.0, 9, 0.4], [-4.1, 0.6, 0.4, 5.6], [4.9, 0.6, 0.4, 5.6]]) farm.add(box(w, 0.9, d, '#E4CD9E', x, 0, z));
  farm.add(box(1.4, 1.2, 0.5, '#AA7D55', 0.4, 0, 3.2));
  const farmWin = new Panes().grid(-1.6, 0.9, 1.22, 0, 4, 1, 1.0, 1, 0.4, 0.5).grid(2.9, 0.7, 2.22, 0, 2, 1, 1.2, 1, 0.4, 0.5);
  farm.add(farmWin.build(plastic('#6074A1')));
  farm.position.set(-1, 0, -9);
  farm.rotation.y = 0.15;
  scene.add(solid(farm, 'farm', -4.3, 5.1, -2.2, 3.45, 0, 4.6));

  // Two British squares: redcoats facing out, muskets levelled; colours in the middle.
  const squares: Fig[] = [];
  const muzzles: Object3D[] = [];
  const musket = () => {
    const g = new Group();
    g.add(box(0.06, 1.3, 0.08, '#8a5a32', 0, -0.95, 0), box(0.04, 0.5, 0.05, '#A0A5A9', 0, -1.7, 0));
    return g;
  };
  const unionFlags: Group[] = [];
  const sqCentres = [new Vector3(-9.5, RIDGE, -5), new Vector3(-10.5, RIDGE, 2)];
  for (const c of sqCentres) {
    const half = 1.6;
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < 3; i++) {
        const along = -half + 0.8 + i * 1.0;
        const a = (side * Math.PI) / 2;
        const ox = Math.cos(a) * half - Math.sin(a) * along;
        const oz = Math.sin(a) * half + Math.cos(a) * along;
        // Facing outward from the square.
        const f = person(scene, '#c8102e', '#2b2620', '#ffffff', c.x + ox, c.y, c.z + oz, Math.PI / 2 - a);
        const m = musket();
        f.right.add(m);
        f.left.rotation.x = -1.2;
        const mz = new Object3D();
        mz.position.set(0, -1.95, 0);
        m.add(mz);
        muzzles.push(mz);
        squares.push(f);
      }
    }
    // A simplified Union flag: blue, a white cross and a red one on it.
    const union = new Group();
    union.add(box(1.4, 0.9, 0.05, '#24305e', 0.7, -0.9, 0), box(1.4, 0.26, 0.07, '#ffffff', 0.7, -0.58, 0), box(0.26, 0.9, 0.07, '#ffffff', 0.7, -0.9, 0));
    union.add(box(1.4, 0.13, 0.09, '#c8102e', 0.7, -0.515, 0), box(0.13, 0.9, 0.09, '#c8102e', 0.7, -0.9, 0));
    for (const r of [0.57, -0.57]) union.add(box(1.6, 0.1, 0.06, '#ffffff', 0.7, -0.5, 0).rotateZ(r));
    const colours = flagPole(union, 3.0, '#8a5a32');
    unionFlags.push(union);
    colours.position.copy(c);
    scene.add(colours);
    person(scene, '#c8102e', '#2b2620', '#ffffff', c.x + 0.3, c.y, c.z + 0.3, Math.PI / 2);
  }
  // British guns on the ridge's edge.
  const guns: Group[] = [];
  for (const z of [-10, -12.5]) {
    const g = new Group();
    g.add(box(0.8, 0.5, 1.1, '#AA7D55', 0, 0.3, 0));
    for (const s of [-0.5, 0.5]) g.add(mesh(new CylinderGeometry(0.4, 0.4, 0.1, 14), plastic('#8a5a32'), s, 0.4, 0).rotateZ(Math.PI / 2));
    const barrel = mesh(new CylinderGeometry(0.12, 0.17, 1.4, 12), plastic('#6C6E68'), 0.5, 0.8, 0);
    barrel.rotation.z = -Math.PI / 2 + 0.1;
    g.add(barrel);
    g.position.set(-7, RIDGE, z);
    scene.add(solid(g, 'gun', -0.5, 1.25, -0.56, 0.56, 0, 1.0));
    guns.push(g);
  }

  // Wellington on the ridge, Napoleon on his hillock across the field.
  const wellington = mounted(scene, '#8a5a32', '#24305e', '#2b2620', '#ffffff', '#24305e');
  wellington.group.position.set(-15, 1.44, -1.5);
  wellington.group.rotation.y = Math.PI / 2;
  wellington.rider.right.rotation.x = -1.6;
  wellington.rider.right.add(round(0.05, 0.4, '#f2cd37', 0.07, -0.65, 0.05));
  const aide = mounted(scene, '#3a3530', '#c8102e', '#2b2620', '#ffffff');
  aide.group.position.set(-16.5, 1.44, -3.2);
  aide.group.rotation.y = Math.PI / 2 - 0.3;
  const napoleon = mounted(scene, '#FFFFFF', '#A0A5A9', '#2b2620', '#ffffff', '#24305e');
  napoleon.group.position.set(17, 0.96, -6);
  napoleon.group.rotation.y = -Math.PI / 2 - 0.3;
  napoleon.rider.right.rotation.x = -0.6;
  const marshal = mounted(scene, '#8a5a32', '#24305e', '#2b2620', '#ffffff', '#c8102e');
  marshal.group.position.set(18.5, 0.96, -4.2);
  marshal.group.rotation.y = -Math.PI / 2;
  const eagle = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 1.4, 1.0), 3.2, '#8a5a32');
  eagle.position.set(19.0, 0.96, -7.4);
  scene.add(eagle);
  // The French guns, below Napoleon.
  const fguns: Group[] = [];
  for (const z of [-12, -10]) {
    const g = guns[0].clone();
    g.position.set(12, 0, z);
    g.rotation.y = Math.PI;
    scene.add(g);
    fguns.push(g);
  }

  // The cuirassiers: steel breastplates and helmets with black horsehair crests.
  const coats = ['#3a3530', '#8a5a32', '#AA7D55', '#3a3530', '#FFFFFF', '#8a5a32', '#3a3530', '#AA7D55', '#8a5a32'];
  const cav = coats.map((coat, k) => {
    const m = mounted(scene, coat, '#A0A5A9', '#E4E4E4', '#ffffff', '#24305e');
    m.rider.group.add(box(0.06, 0.18, 0.4, '#3a3530', 0, 1.66, -0.05));
    m.rider.right.add(box(0.05, 0.9, 0.04, '#E4E4E4', 0.07, -0.8, 0.05));
    m.group.rotation.y = -Math.PI / 2;
    // Three files, three ranks deep; each rank rides in the track of the one ahead.
    return { m, file: k % 3, rank: Math.floor(k / 3), k };
  });
  // Each file's track, by distance s from where it reins in (s < 0 coming up the
  // slope): the outer files then wheel off along the faces of the squares, out
  // of reach of their bayonets; the middle file halts.
  const FILE_Z = [-0.6, 1.4, 3.4];
  const HALT = [-2.0, -3.6, -2.0];
  const TURN = 2.4;
  const track = (file: number, s: number): [number, number, number] => {
    const z0 = FILE_Z[file];
    if (s <= 0 || file === 1) return [HALT[file] - Math.min(s, 0), z0, -Math.PI / 2];
    const side = file === 0 ? -1 : 1;
    const arc = (TURN * Math.PI) / 2;
    if (s < arc) {
      const a = s / TURN;
      return [HALT[file] - TURN * Math.sin(a), z0 + side * TURN * (1 - Math.cos(a)), Math.atan2(-Math.cos(a), side * Math.sin(a))];
    }
    return [HALT[file] - TURN, z0 + side * (TURN + s - arc), side > 0 ? 0 : Math.PI];
  };
  const START = [12, 12.4, 12.2];
  const WHEEL = [(TURN * Math.PI) / 2, 0, 5.5];
  const RANK = 3.3;
  const ridden = (file: number, rank: number, t: number) => -(START[file] - HALT[file]) * (1 - smooth(0.2, 4.6, t)) + WHEEL[file] * smooth(4.4, 7.6, t) - RANK * rank;
  // The ground: the ridge rises in two steps toward the squares.
  const ground = (x: number) => 0.48 * smooth(-2.8, -3.2, x) + 0.48 * smooth(-5.8, -6.2, x);
  const standard = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 1.0, 0.7), 2.0, '#8a5a32');
  standard.position.set(0.07, -0.4, 0.05);
  standard.rotation.x = Math.PI;
  cav[4].m.rider.right.add(standard);

  // A French infantry column coming on behind the horsemen, drummer and officer in front.
  const column: { f: Fig; file: number; rank: number }[] = [];
  for (let k = 0; k < 16; k++) {
    const file = k % 4;
    const rank = Math.floor(k / 4);
    const f = person(scene, '#24305e', '#2b2620', '#ffffff', 25, 0, 3.0 + file * 0.8, -Math.PI / 2);
    f.group.add(box(0.06, 0.16, 0.06, '#e23d3d', 0, 1.69, 0.12), box(0.42, 0.12, 0.25, '#FFFFFF', 0, 0.62, 0.01));
    if (k === 6) {
      const fl = flagPole(tricolour(['#24305e', '#ffffff', '#e23d3d'], 1.0, 0.7), 2.2, '#8a5a32');
      fl.position.set(0.07, -0.4, 0.05);
      fl.rotation.x = 0.4;
      f.right.add(fl);
    } else {
      const m = musket();
      m.rotation.x = Math.PI;
      m.position.y = -0.45;
      f.right.add(m);
    }
    column.push({ f, file, rank });
  }
  const colFlag = (column[6].f.right.children[column[6].f.right.children.length - 1] as Group).children[2] as Group;
  const drummerBoy = person(scene, '#24305e', '#2b2620', '#ffffff', 25, 0, 4.2, -Math.PI / 2);
  drummerBoy.group.add(round(0.26, 0.32, '#FFFFFF', 0, 0.62, 0.3, 16), round(0.27, 0.06, '#24305e', 0, 0.6, 0.3, 16), round(0.27, 0.06, '#24305e', 0, 0.9, 0.3, 16));
  const officer = person(scene, '#24305e', '#2b2620', '#ffffff', 25, 0, 2.3, -Math.PI / 2);
  officer.right.add(box(0.05, 0.9, 0.04, '#E4E4E4', 0.07, -0.8, 0.05));
  // Gun crews at the guns on both sides: a rammer and a man with the linstock.
  const crews: Fig[] = [];
  for (const g of guns) {
    for (const s of [-1, 1]) {
      const f = person(scene, '#c8102e', '#2b2620', '#ffffff', g.position.x - 0.8, RIDGE, g.position.z + s * 0.85, Math.PI / 2);
      if (s < 0) f.right.add(round(0.03, 1.8, '#8a5a32', 0.07, -1.2, 0.05, 6));
      crews.push(f);
    }
  }
  for (const [x, z] of [[12.9, -11.0], [12.9, -13.1]]) {
    const f = person(scene, '#24305e', '#2b2620', '#ffffff', x, 0, z, -Math.PI / 2);
    if (z < -12) f.right.add(round(0.03, 1.8, '#8a5a32', 0.07, -1.2, 0.05, 6));
    crews.push(f);
  }
  // An ammunition wagon behind the ridge; haystacks in the wheat; a windmill turning far off.
  const ammo = cart('#4f6b3a');
  ammo.group.position.set(-19.5, 1.44, -7);
  ammo.group.rotation.y = Math.PI / 2;
  scene.add(ammo.group);
  ammo.group.add(box(1.4, 0.6, 2.2, '#4f6b3a', 0, ammo.bed, 0), box(1.5, 0.12, 2.3, '#AA7D55', 0, ammo.bed + 0.6, 0));
  const ammoHorse = horse('#8a5a32', '#3a3530', '#4f6b3a');
  ammoHorse.group.position.z = 2.9;
  ammo.group.add(ammoHorse.group);
  person(scene, '#c8102e', '#2b2620', '#ffffff', -17.8, 1.44, -5.55, 0.4).right.rotation.x = -0.6;
  for (const [x, z] of [[4, -13.6], [7.5, -15.6], [8.6, -14.0], [25, -4], [27.5, 0.5]]) {
    scene.add(solid(new Object3D(), 'haystack', -0.7, 0.7, -0.7, 0.7, 0, 1.7).translateX(x).translateZ(z));
    scene.add(round(0.7, 0.5, '#F8BB3D', x, 0.32, z, 12), mesh(new ConeGeometry(0.7, 0.9, 12), plastic('#F2CD37'), x, 1.27, z));
  }
  const mill = new Group();
  mill.add(round(1.3, 2.2, '#FFFFFF', 0, 0, 0, 16), round(1.12, 2.0, '#FFFFFF', 0, 2.2, 0, 16), round(0.95, 1.6, '#E4CD9E', 0, 4.2, 0, 16));
  mill.add(mesh(new ConeGeometry(1.15, 1.4, 16), plastic('#FF698F'), 0, 6.5), box(0.6, 1.0, 0.1, '#AA7D55', 0, 0, 1.3));
  const sails = new Group();
  sails.position.set(0, 5.6, 1.15);
  for (let k = 0; k < 4; k++) {
    const blade = new Group();
    blade.rotation.z = (k * Math.PI) / 2;
    blade.add(box(0.12, 3.4, 0.08, '#8a5a32', 0, 0, 0), box(0.6, 2.6, 0.04, '#E4CD9E', 0.36, 0.7, 0.03));
    sails.add(blade);
  }
  sails.add(round(0.2, 0.3, '#3a3530', 0, -0.15, 0, 10).rotateX(Math.PI / 2));
  mill.add(sails);
  solid(mill, 'windmill', -1.3, 1.3, -1.3, 1.4, 0, 7);
  mill.position.set(29, 0, -21);
  mill.rotation.y = -0.4;
  scene.add(mill);

  const powder = smoke(700, '#ffffff', 2.4);
  scene.add(powder.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  const volleys = [3.6, 4.6, 5.6];
  let fired = 0;
  const w = new Vector3();
  return {
    scene,
    camera,
    duration: 8,
    update(t, dt) {
      // The charge comes up the slope, slows at the squares and wheels about them.
      for (const { m, file, rank, k } of cav) {
        const s = ridden(file, rank, t);
        const [x, z, yaw] = track(file, s);
        const speed = (s - ridden(file, rank, t - 0.05)) / 0.05;
        const pace = Math.min(1, speed / 3);
        // Legs keyed to the ground covered; a stamp and toss of the head once reined in.
        const stride = s * 2.6 + k;
        m.group.position.set(x, ground(x) + Math.abs(Math.sin(stride)) * 0.08 * pace, z);
        m.group.rotation.y = yaw;
        gallop(m, stride / 11, Math.max(pace, 0.15 * smooth(4.0, 4.8, t)), 0);
        if (pace < 0.1) m.legs[0].rotation.x = -0.5 * Math.max(0, Math.sin(t * 3 + k));
        m.rider.right.rotation.x = -2.4 + 0.3 * Math.sin(t * 5 + k);
      }
      // The squares level their muskets as the horsemen close in, and fire.
      const aim = smooth(2.8, 3.4, t);
      for (const f of squares) {
        f.right.rotation.x = -0.2 - 1.3 * aim;
        f.left.rotation.x = -1.2 - 0.3 * aim;
      }
      if (fired < volleys.length && t > volleys[fired]) {
        fired++;
        muzzles.forEach((mz, k) => {
          if ((k + fired) % 2) return;
          mz.getWorldPosition(w);
          powder.emit(w.clone(), 2, new Vector3(0.3, 0.5, 0.3), 0.3);
        });
      }
      // Cannon smoke from both sides through the scene.
      for (const g of [...guns, ...fguns]) {
        if (Math.random() < 0.03) powder.emit(g.position.clone().add(new Vector3(g.rotation.y ? -1.25 : 1.25, 0.88, 0)), 10, new Vector3(g.rotation.y ? -0.8 : 0.8, 0.5, 0.2), 0.6);
      }
      for (const [k, h] of [wellington, aide, napoleon, marshal].entries()) h.head.rotation.x = Math.sin(t * 1.5 + k) * 0.1;
      wellington.rider.right.rotation.x = -1.6 + 0.1 * Math.sin(t * 2);
      // The column marches on to the drum.
      const front = 11.0 - 0.58 * t;
      const hill = (x: number) => 0.48 * smooth(11.85, 12.15, x) + 0.48 * smooth(13.85, 14.15, x);
      for (const { f, file, rank } of column) {
        const x = front + rank * 1.0;
        // In step: every man on the same foot.
        f.group.position.set(x, hill(x) + walk(f, 0.58 * t, 0, 0.42, false), -8.6 + file * 0.8);
        f.left.rotation.x = Math.sin(((0.58 * t) / (2 * LEG * Math.sin(0.42))) * Math.PI) * 0.4;
        f.right.rotation.x = -0.25;
      }
      colFlag.rotation.y = Math.sin(t * 2.5) * 0.25;
      drummerBoy.group.position.set(front - 1.4, hill(front - 1.4) + walk(drummerBoy, 0.58 * t, 0, 0.42, false), -7.4);
      drummerBoy.left.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 12));
      drummerBoy.right.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(t * 12 + Math.PI));
      officer.group.position.set(front - 1.5, hill(front - 1.5) + walk(officer, 0.58 * t, 1, 0.42, false), -5.6);
      officer.left.rotation.x = -Math.sin(((0.58 * t) / (2 * LEG * Math.sin(0.42))) * Math.PI + 1) * 0.4;
      officer.right.rotation.x = -2.5 + 0.25 * Math.sin(t * 3);
      crews.forEach((f, k) => {
        f.right.rotation.x = k % 2 === 0 ? -1.1 - 0.5 * Math.sin(t * 2.6 + k) : -0.6 - 0.2 * Math.sin(t * 1.7 + k);
        f.left.rotation.x = -0.5 - 0.2 * Math.sin(t * 2.6 + k);
      });
      unionFlags.forEach((f, k) => (f.rotation.y = Math.sin(t * 2.2 + k * 2) * 0.22));
      (eagle.children[2] as Group).rotation.y = Math.sin(t * 2.0 + 1) * 0.2;
      (standard.children[2] as Group).rotation.y = Math.sin(t * 3.0) * 0.3;
      sails.rotation.z = -t * 0.9;
      ammoHorse.head.rotation.x = 0.1 + 0.12 * Math.sin(t * 1.9);
      powder.update(dt, 5);
      const c = smooth(0, 8, t);
      // Ride along with the charge, then settle on the squares and Wellington.
      const lookX = 14 - 18 * smooth(0.2, 4.6, t) - 1 - 3 * smooth(4, 8, t);
      camera.position.set(lookX + 2, 5.8 - 0.4 * c, 14.5 - 1.5 * c);
      camera.lookAt(lookX, 1.4, -2.5);
    },
  };
}

// ---------------------------------------------------------- German unification

/** Versailles, 18 January 1871: Wilhelm I proclaimed German Emperor in the Hall of Mirrors. */
function hallOfMirrors(aspect: number): EventScene {
  const scene = new Scene();
  scene.background = new Color('#E1D5ED');
  scene.add(new HemisphereLight('#fff6e8', '#c9a070', 1.4));
  const sun = new DirectionalLight('#fff1d8', 1.6);
  sun.position.set(20, 18, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 80 });
  scene.add(sun, sun.target);
  const W = 10;
  const Z0 = 10;
  const Z1 = -16;
  const len = Z0 - Z1;
  const zc = (Z0 + Z1) / 2;
  // The parquet, with a red carpet up the middle to the dais.
  scene.add(slab(W, len, 0.16, '#E4CD9E', 0, 0, zc));
  scene.add(slab(2.4, len - 4, 0.08, '#FF698F', 0, 0.16, zc + 2));
  const goldM = gold();
  const mirrorM = new MeshStandardMaterial({ color: '#ADC3C0', roughness: 0.08, metalness: 0.3, emissive: '#6a8a92', emissiveIntensity: 0.35 });
  const windowM = glow('#cfe3f7');
  const pink = plastic('#E4ADC8');
  // Walls: arched mirrors on the left, the garden windows facing them on the right.
  const H = 6.4;
  for (const side of [-1, 1]) {
    scene.add(box(0.4, H, len, '#FFFFFF', side * (W / 2 + 0.2), 0, zc), solid(new Object3D(), 'wall', -0.1, 0.1, -len / 2, len / 2, 0, H).translateX(side * (W / 2 - 0.1)).translateZ(zc));
    for (let k = 0; k < 8; k++) {
      const z = Z0 - 2.4 - k * 2.9;
      const x = side * (W / 2 - 0.02);
      const pane = side < 0 ? mirrorM : windowM;
      scene.add(box(0.06, 3.6, 1.7, pane, x, 0.8, z));
      const arch = mesh(new CylinderGeometry(0.85, 0.85, 0.06, 20, 1, false, 0, Math.PI), pane, x, 4.4, z);
      arch.rotation.z = Math.PI / 2;
      scene.add(arch);
      // Gold frame and mullions.
      scene.add(box(0.08, 0.1, 1.9, goldM, x, 0.75, z), box(0.08, 3.6, 0.08, goldM, x, 0.8, z), box(0.08, 0.08, 1.7, goldM, x, 2.6, z));
      // Pink marble pilasters with gilded capitals between the arches.
      const pz = z - 1.45;
      scene.add(box(0.2, 5.4, 0.5, pink, side * (W / 2 - 0.1), 0, pz), box(0.26, 0.35, 0.62, goldM, side * (W / 2 - 0.13), 5.4, pz));
    }
    scene.add(box(0.5, 0.4, len, goldM, side * (W / 2 - 0.15), H - 0.4, zc));
  }
  // The end wall behind the dais.
  scene.add(box(W + 0.8, H + 3, 0.4, '#FFFFFF', 0, 0, Z1 - 0.2));
  scene.add(box(3.6, 4.4, 0.06, mirrorM, 0, 0.8, Z1 + 0.02), box(3.9, 0.2, 0.1, goldM, 0, 5.2, Z1 + 0.02));
  // The vaulted ceiling: a half cylinder, gold ribs, painted panels.
  const vault = new Mesh(new CylinderGeometry(W / 2, W / 2, len, 24, 1, true, Math.PI / 2, Math.PI), new MeshStandardMaterial({ color: '#E1D5ED', side: DoubleSide, roughness: 0.6, emissive: '#b8a8cc', emissiveIntensity: 0.45 }));
  vault.rotation.x = Math.PI / 2;
  vault.position.set(0, H, zc);
  vault.scale.set(1, 1, 0.55);
  scene.add(vault);
  for (let k = 0; k < 9; k++) {
    const rib = mesh(new TorusGeometry(W / 2 - 0.05, 0.08, 6, 24, Math.PI), goldM, 0, H, Z0 - 1 - k * 3);
    rib.scale.set(1, 0.55, 1);
    scene.add(rib);
  }
  for (let k = 0; k < 8; k++) {
    const p = mesh(new BoxGeometry(2.6, 0.06, 1.8), plastic(['#9FC3E9', '#F8BB3D', '#E4ADC8'][k % 3]), 0, H + W / 2 * 0.55 - 0.08, Z0 - 2.5 - k * 3);
    scene.add(p);
  }
  // Chandeliers: gold rings of candles with crystal drops.
  const flames = new Panes();
  const crystals = new Panes();
  const candleLights: PointLight[] = [];
  for (let k = 0; k < 5; k++) {
    const z = Z0 - 3 - k * 5;
    const ch = new Group();
    ch.position.set(0, 5.6, z);
    ch.add(mesh(new TorusGeometry(0.75, 0.05, 6, 24), goldM).rotateX(Math.PI / 2), mesh(new TorusGeometry(0.45, 0.05, 6, 20), goldM, 0, 0.35).rotateX(Math.PI / 2));
    ch.add(mesh(new SphereGeometry(0.22, 12, 10), goldM, 0, 0.1), round(0.03, 2.4, goldM, 0, 0.2));
    scene.add(ch);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      flames.add(Math.cos(a) * 0.75, 5.75, z + Math.sin(a) * 0.75, 0.08, 0.16);
      crystals.add(Math.cos(a + 0.3) * 0.65, 5.45, z + Math.sin(a + 0.3) * 0.65, 0.07, 0.2);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      flames.add(Math.cos(a) * 0.45, 6.08, z + Math.sin(a) * 0.45, 0.08, 0.16);
    }
    if (k % 2 === 0) {
      const l = new PointLight('#ffd9a0', 6, 12, 1.5);
      l.position.set(0, 5.3, z);
      scene.add(l);
      candleLights.push(l);
    }
  }
  const flameM = glow('#ffe7a8');
  scene.add(flames.build(flameM), crystals.build(new MeshStandardMaterial({ color: '#E1D5ED', roughness: 0.05, emissive: '#bfb0d8', emissiveIntensity: 0.4 })));

  // The dais: steps, the Kaiser, the Crown Prince, the Grand Duke; standards behind.
  const DZ = Z1 + 3;
  scene.add(slab(6.4, 3.2, 0.32, '#FF698F', 0, 0, DZ - 0.6), slab(5.2, 2.4, 0.32, '#FF698F', 0, 0.32, DZ - 1.0));
  const DY = 0.64;
  const spike = (f: Fig, color = '#f2cd37') => f.group.add(mesh(new ConeGeometry(0.05, 0.22, 8), plastic(color), 0, 1.79));
  const kaiser = person(scene, '#24305e', '#2b2620', '#2b2620', 0, DY, DZ - 1.0, 0);
  spike(kaiser);
  kaiser.group.add(box(0.06, 0.44, 0.02, '#F8BB3D', 0.08, 0.68, 0.125).rotateZ(0.5));
  const prince = person(scene, '#24305e', '#ffffff', '#2b2620', -1.3, DY, DZ - 1.2, 0.2);
  spike(prince);
  const duke = person(scene, '#24305e', '#2b2620', '#2b2620', 1.4, DY, DZ - 1.2, -0.25);
  spike(duke);
  // Bismarck, in his white cuirassier's tunic, with the proclamation.
  const bismarck = person(scene, '#FFFFFF', '#ffffff', '#ffffff', -1.0, 0.32, DZ + 0.72, 0.35);
  spike(bismarck);
  bismarck.left.add(box(0.45, 0.6, 0.03, '#f2ead6', -0.05, -0.62, 0.25));
  bismarck.left.rotation.x = -1.1;
  const standards = [['#3a3530', '#ffffff', '#c8102e'], ['#24305e', '#ffffff', '#24305e'], ['#F2CD37', '#c8102e', '#F2CD37'], ['#4f6b3a', '#ffffff', '#4f6b3a'], ['#3a3530', '#ffffff', '#c8102e']];
  const flags: Group[] = [];
  standards.forEach((cols, k) => {
    const fp = flagPole(bands(cols, 1.1, 0.9), 3.6, '#f2cd37');
    fp.position.set(-2.6 + k * 1.3, DY, DZ - 2.0 + Math.abs(k - 2) * 0.1);
    solid(fp, 'standard', -0.08, 0.08, -0.08, 0.08, 0, 3.6);
    fp.rotation.z = (k - 2) * 0.1;
    scene.add(fp);
    flags.push(fp.children[2] as Group);
  });

  // The officers, in rows either side of the carpet, swords ready.
  const uniforms = ['#24305e', '#3d5a80', '#24305e', '#FFFFFF', '#8c2f2f', '#24305e', '#4f6b3a'];
  const officers: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 36; k++) {
    const side = k % 2 ? 1 : -1;
    const n = Math.floor(k / 2);
    const col = n % 3;
    const row = Math.floor(n / 3);
    const x = side * (1.7 + col * 0.95);
    const z = DZ + 3.0 + row * 1.25;
    const f = person(scene, uniforms[k % 7], '#3a3a3c', k % 5 ? '#2b2620' : '#ffffff', x, 0.16, z, Math.PI + side * (0.35 + col * 0.06));
    spike(f, k % 3 ? '#f2cd37' : '#A0A5A9');
    f.right.add(box(0.05, 0.9, 0.03, '#E4E4E4', 0.07, -1.25, 0.05), box(0.18, 0.04, 0.06, '#f2cd37', 0.07, -0.42, 0.05));
    f.right.rotation.x = -0.5;
    officers.push({ f, k });
  }
  // More officers along the walls, spiked helmets in hand, to raise at the cheer.
  const wallOfficers: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const side = k % 2 ? 1 : -1;
    const z = -12.5 + Math.floor(k / 2) * 1.5;
    const f = person(scene, uniforms[(k + 2) % 7], null, k % 3 ? '#2b2620' : '#ffffff', side * 4.35, 0.16, z, Math.PI + side * 0.8);
    const helmet = new Group();
    helmet.add(mesh(new SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#3a3530')), mesh(new ConeGeometry(0.04, 0.18, 8), plastic('#f2cd37'), 0, 0.24));
    helmet.position.set(0.07, -0.5, 0.05);
    f.right.add(helmet);
    wallOfficers.push({ f, k });
  }
  // Anton von Werner at his easel, sketching the scene for the painting.
  const werner = person(scene, '#6C6E68', '#3a3530', '#3a3530', 4.3, 0.16, -4.9, Math.PI + 0.5);
  werner.right.add(box(0.03, 0.3, 0.03, '#AA7D55', 0.07, -0.55, 0.05));
  werner.left.add(box(0.36, 0.03, 0.26, '#FFFFFF', -0.07, -0.42, 0.12));
  werner.left.rotation.x = -0.9;
  const easel = new Group();
  for (const x of [-0.35, 0.35]) easel.add(box(0.06, 1.7, 0.06, '#AA7D55', x, 0, 0).rotateZ(x * -0.15));
  easel.add(box(0.06, 1.6, 0.06, '#AA7D55', 0, 0, 0.35).rotateX(-0.3));
  easel.add(box(0.95, 0.72, 0.04, '#FFFFFF', 0, 0.85, -0.02), box(1.0, 0.06, 0.12, '#AA7D55', 0, 0.82, -0.02));
  for (const [x, y, w, h, c] of [[0, 1.08, 0.8, 0.25, '#E1D5ED'], [0, 0.93, 0.8, 0.08, '#FF698F'], [-0.2, 1.0, 0.06, 0.14, '#24305e'], [0.05, 1.0, 0.06, 0.16, '#24305e'], [0.25, 1.02, 0.06, 0.14, '#24305e'], [0.3, 1.18, 0.1, 0.06, '#F2CD37']] as [number, number, number, number, string][]) {
    easel.add(box(w, h, 0.01, c, x, y - h / 2, -0.045));
  }
  easel.position.set(3.92, 0.16, -5.6);
  easel.rotation.y = Math.PI + 0.5;
  scene.add(solid(easel, 'easel', -0.5, 0.5, -0.1, 0.45, 0, 1.7));
  // Trumpeters and a drummer for the fanfare.
  const band: Fig[] = [];
  for (const [x, z] of [[-3.7, -1.0], [-3.7, -2.0], [-2.8, -0.4]]) {
    const f = person(scene, '#FFFFFF', '#3a3530', '#24305e', x, 0.16, z, Math.PI + 0.2);
    spike(f);
    f.right.add(mesh(new ConeGeometry(0.11, 0.55, 12, 1, true), goldM, 0.07, -0.66, 0.04), round(0.025, 0.3, goldM, 0.07, -0.5, 0.04, 6));
    band.push(f);
  }
  const kettle = person(scene, '#FFFFFF', '#3a3530', '#24305e', -2.8, 0.16, -1.5, Math.PI + 0.2);
  solid(kettle.group, 'kettledrummer', -0.3, 0.3, -0.14, 0.62, 0, 1.7);
  spike(kettle);
  kettle.group.add(mesh(new SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), goldM, 0, 0.95, 0.32), round(0.3, 0.04, '#FFFFFF', 0, 0.93, 0.32, 16));
  // Orange trees in white tubs from the Orangerie, and gilded torchères.
  for (const side of [-1, 1]) {
    for (const z of side < 0 ? [3.6, -2.8] : [3.6]) {
      const tub = new Group();
      tub.add(box(0.8, 0.7, 0.8, '#FFFFFF', 0, 0, 0), box(0.86, 0.08, 0.86, goldM, 0, 0.62, 0), round(0.07, 0.6, '#5c3a21', 0, 0.7, 0, 8));
      tub.add(brick(3, 3, 3, '#4b8a3c').translateY(1.2), brick(2, 2, 3, '#5a9a44').translateY(1.68));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + z;
        tub.add(mesh(new SphereGeometry(0.09, 8, 6), plastic('#F8BB3D'), Math.cos(a) * 0.62, 1.42 + (i % 2) * 0.25, Math.sin(a) * 0.62));
      }
      tub.position.set(side * 4.05, 0.16, z);
      scene.add(solid(tub, 'orange tree', -0.62, 0.62, -0.62, 0.62, 0, 2.2));
    }
    const torch = new Group();
    torch.add(box(0.5, 0.3, 0.5, goldM, 0, 0, 0), round(0.08, 2.6, goldM, 0, 0.3, 0, 10), round(0.3, 0.06, goldM, 0, 2.9, 0, 14));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      torch.add(round(0.03, 0.2, '#FFFFFF', Math.cos(a) * 0.2, 2.96, Math.sin(a) * 0.2, 6), box(0.06, 0.12, 0.06, flameM, Math.cos(a) * 0.2, 3.16, Math.sin(a) * 0.2));
    }
    torch.position.set(side * 4.3, 0.16, 0.4);
    scene.add(solid(torch, 'torchere', -0.3, 0.3, -0.3, 0.3, 0, 3.2));
  }

  const camera = new PerspectiveCamera(42, aspect, 0.1, 200);
  return {
    scene,
    camera,
    duration: 7.5,
    exposure: () => 1.05,
    update(t) {
      // The Grand Duke calls for the cheer; the swords and helmets go up.
      duke.right.rotation.x = -2.9 * smooth(2.6, 3.1, t);
      bismarck.right.rotation.x = -0.4 * Math.sin(t * 2) - 0.3;
      kaiser.group.rotation.y = 0.2 * Math.sin(t * 0.8);
      for (const { f, k } of officers) {
        const up = smooth(3.2 + (k % 6) * 0.08, 3.7 + (k % 6) * 0.08, t);
        f.right.rotation.x = -0.5 - 2.5 * up - 0.12 * up * Math.sin(t * 6 + k);
        f.left.rotation.x = -2.7 * up * (k % 3 === 0 ? 1 : 0);
      }
      flags.forEach((f, k) => (f.rotation.y = Math.sin(t * 1.2 + k) * 0.15));
      for (const { f, k } of wallOfficers) {
        const up = smooth(3.3 + (k % 4) * 0.1, 3.8 + (k % 4) * 0.1, t);
        f.right.rotation.x = -0.4 - 2.5 * up - 0.15 * up * Math.sin(t * 6 + k);
      }
      werner.right.rotation.x = -1.2 + 0.15 * Math.sin(t * 5);
      werner.right.rotation.z = 0.12 * Math.sin(t * 3.1);
      werner.group.rotation.y = Math.PI + 0.5 + 0.25 * smooth(2.8, 3.2, t) * (1 - smooth(5.0, 5.6, t));
      const fanfare = smooth(2.6, 3.0, t) * (1 - smooth(5.6, 6.0, t));
      band.forEach((f, k) => {
        f.right.rotation.x = -0.3 - 1.25 * fanfare + 0.05 * Math.sin(t * 9 + k) * fanfare;
        f.left.rotation.x = -0.3 - 1.0 * fanfare;
      });
      kettle.left.rotation.x = -0.8 - 0.3 * Math.max(0, Math.sin(t * 13)) * smooth(2.4, 2.6, t);
      kettle.right.rotation.x = -0.8 - 0.3 * Math.max(0, Math.sin(t * 13 + Math.PI)) * smooth(2.4, 2.6, t);
      // The candles flicker.
      const flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 5.7);
      flameM.color.setRGB(1, 0.86 + 0.08 * flick, 0.55 + 0.1 * flick);
      candleLights.forEach((l, k) => (l.intensity = 5.4 + 1.2 * Math.sin(t * 9 + k * 2) * Math.sin(t * 3.3 + k)));
      const c = smooth(0, 7.5, t);
      camera.position.set(3.6 - 1.4 * c, 3.5 - 0.3 * c, 7 - 7.5 * c);
      camera.lookAt(-0.6 + 0.6 * c, 2.0, DZ - 1);
    },
  };
}

// ------------------------------------------------------------ Wall Street Crash

/** New York, October 1929: the crowd outside the Stock Exchange as prices fall. */
function wallStreet(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#A0A5A9', '#E1D5ED', 50, 200);
  light(scene, '#eef0f6', '#6a6a6a', 1.15, 1.8, [-20, 50, 30]);
  scene.add(baseplate(200, '#6C6E68'));
  scene.add(slab(40, 4, 0.16, '#A0A5A9', 0, 0, -6.4), slab(40, 3, 0.16, '#A0A5A9', 0, 0, 8.5));
  const white = plastic('#FFFFFF');
  // The Exchange: podium, six columns, a glass screen behind, the pediment and its flag.
  const nyse = new Group();
  nyse.add(slab(15.2, 4.4, 1.6, '#FFFFFF', 0, 0, 0));
  nyse.add(box(14.6, 7.6, 2.6, '#E4CD9E', 0, 1.6, -0.9));
  const glass = new Panes();
  for (let i = 0; i < 5; i++) {
    const x = -4.8 + i * 2.4;
    glass.add(x, 5.0, 0.45, 1.8, 5.6);
  }
  nyse.add(glass.build(plastic('#9FC3E9')));
  const mull = new Panes();
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) mull.add(-4.8 + i * 2.4, 2.6 + j * 1.2, 0.5, 1.8, 0.07);
  for (let i = 0; i < 5; i++) mull.add(-4.8 + i * 2.4, 5.0, 0.5, 0.07, 5.6);
  nyse.add(mull.build(white));
  for (let k = 0; k < 6; k++) {
    const x = -6 + k * 2.4;
    nyse.add(round(0.6, 0.3, white, x, 1.6, 1.5), round(0.5, 6.5, white, x, 1.9, 1.5, 16), box(1.3, 0.4, 1.3, white, x, 8.4, 1.5));
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      nyse.add(box(0.06, 6.5, 0.06, '#E4E4E4', x + Math.cos(a) * 0.5, 1.9, 1.5 + Math.sin(a) * 0.5));
    }
  }
  nyse.add(box(15.2, 1.2, 3.4, white, 0, 8.8, 0.3));
  nyse.add(studsOn(38, 2, 10.0, white).translateZ(1.6));
  // The pediment, stepped like a brick triangle, with figures in its frieze.
  for (let k = 0; k < 6; k++) nyse.add(box(15.2 - k * 2.6, 0.36, 0.8, white, 0, 10.0 + k * 0.36, 1.4));
  for (let k = 0; k < 7; k++) nyse.add(box(0.4, 0.6 - Math.abs(k - 3) * 0.08, 0.1, '#E4CD9E', -3 + k, 10.4, 1.85));
  nyse.add(box(15.2, 2.6, 2.4, '#E4CD9E', 0, 10.0, -1.4));
  const usFlag = bands(['#c8102e', '#ffffff', '#c8102e', '#ffffff', '#c8102e', '#ffffff', '#c8102e'], 3.0, 1.8);
  usFlag.add(box(1.3, 0.98, 0.08, '#24305e', 0.65, -0.98, 0));
  const usPole = flagPole(usFlag, 3.2);
  usPole.position.set(0, 12.2, 1.2);
  nyse.add(usPole);
  nyse.position.set(0, 0, -9.6);
  scene.add(nyse);
  // Steps up to it.
  // Steps up to it: three risers from the pavement to the podium.
  for (let k = 0; k < 3; k++) scene.add(slab(15.2, 0.5, 1.08 - 0.36 * k, '#FFFFFF', 0, 0.16, -7.15 + k * 0.5));

  // Towers of the Financial District around it, windows in rows.
  const towers: [number, number, number, number, string][] = [
    [-12.5, -10, 6, 16, '#E4CD9E'], [12.5, -10, 6, 18, '#C8B48A'], [-19, -9, 6, 12, '#FFFFFF'], [19, -9, 5, 14, '#A0A5A9'],
    [-6, -22, 7, 26, '#C8B48A'], [5, -24, 6, 30, '#E4CD9E'], [14, -20, 5, 22, '#FFFFFF'], [-15, -20, 6, 20, '#A0A5A9'],
  ];
  const tw = new Panes();
  for (const [x, z, w, h, c] of towers) {
    scene.add(box(w, h, 5, c, x, 0, z), box(w + 0.3, 0.3, 5.3, '#A0A5A9', x, h, z));
    scene.add(box(w * 0.6, 2.2, 3, c, x, h + 0.3, z), box(w * 0.3, 1.4, 1.6, '#A0BCAC', x, h + 2.5, z));
    const cols = Math.floor(w / 0.8);
    tw.grid(x - (cols - 1) * 0.4, 1.4, z + 2.52, 0, cols, Math.floor((h - 1) / 1.1), 0.8, 1.1, 0.4, 0.6);
    if (Math.abs(x) > 10) tw.grid(x + (x < 0 ? w / 2 + 0.02 : -w / 2 - 0.02), 1.4, z + 2.0, Math.PI / 2, 5, Math.floor((h - 1) / 1.1), 0.8, 1.1, 0.4, 0.6);
  }
  // The Bank of Manhattan Trust: a green pyramid spire.
  scene.add(mesh(new ConeGeometry(2.4, 6, 4), plastic('#A0BCAC'), 5, 32.6 + 3, -24).rotateY(Math.PI / 4), round(0.08, 3, '#d6d6d6', 5, 38.5, -24));
  scene.add(tw.build(plastic('#6074A1')));

  // The big board: the Dow, climbing all summer, then the fall.
  const board = new Group();
  board.add(box(6.2, 3.6, 0.3, '#A0BCAC', 0, 0, 0), box(6.5, 0.3, 0.5, '#AA7D55', 0, -0.15, 0.05));
  for (const x of [-2.8, 2.8]) board.add(box(0.25, 3.4, 0.25, '#AA7D55', x, -3.4, -0.1));
  const grid = new Panes();
  for (let j = 0; j < 5; j++) grid.add(0, 0.5 + j * 0.65, 0.17, 5.6, 0.03);
  for (let i = 0; i < 7; i++) grid.add(-2.7 + i * 0.9, 1.8, 0.17, 0.03, 2.8);
  board.add(grid.build(plastic('#DFEEA5')));
  const pts = [2.0, 2.2, 2.1, 2.5, 2.4, 2.75, 2.9, 2.8, 3.05, 2.95, 2.7, 2.2, 1.6, 1.25, 0.9, 0.7, 0.55];
  const segs: Mesh[] = [];
  const upM = plastic('#FFFFFF');
  const downM = plastic('#FF698F');
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new Vector3(-2.7 + (i * 5.4) / (pts.length - 1), pts[i], 0.2);
    const b = new Vector3(-2.7 + ((i + 1) * 5.4) / (pts.length - 1), pts[i + 1], 0.2);
    const m = mesh(new CylinderGeometry(0.06, 0.06, 1, 8), i >= 9 ? downM : upM);
    span(m, a, b);
    m.visible = false;
    board.add(m);
    segs.push(m);
  }
  const arrow = new Group();
  arrow.add(box(0.3, 0.8, 0.1, downM, 0, 0, 0), mesh(new ConeGeometry(0.4, 0.5, 4), downM, 0, -0.2).rotateZ(Math.PI));
  arrow.position.set(2.6, 0.2, 0.3);
  board.add(arrow);
  board.position.set(-7.5, 3.4, -4.0);
  board.rotation.y = 0.35;
  scene.add(board);
  for (const x of [-2.8, 2.8]) scene.add(solid(new Object3D(), 'board leg', -0.15, 0.15, -0.15, 0.15, 0, 3.4).translateX(-7.5 + x * Math.cos(0.35) - 0.1 * Math.sin(0.35)).translateZ(-4.0 - x * Math.sin(0.35) - 0.1 * Math.cos(0.35)));
  const boardMan = person(scene, '#FFFFFF', null, '#3a3530', -8.0, 0.16, -5.3, 0.3);

  // Brokers on the steps, the crowd filling Broad Street.
  const coats = ['#3a3a3c', '#6074A1', '#AC78BA', '#AA7D55', '#A0BCAC', '#24305e', '#A0A5A9', '#C8B48A'];
  const hats = ['#2b2620', '#6C6E68', '#5c3a21', '#2b2620'];
  // They hurry in from both ends of the street, each rank along its own line,
  // those going furthest in setting off first, so no one walks through anyone.
  const crowd: { f: Fig; from: Vector3; to: Vector3; k: number; paper: boolean; delay: number }[] = [];
  for (let k = 0; k < 36; k++) {
    const to = new Vector3(-6 + (k % 9) * 1.5 + Math.sin(k * 2.3) * 0.4, 0, -3.9 + Math.floor(k / 9) * 1.7 + Math.cos(k) * 0.3);
    const from = to.clone().add(new Vector3((to.x < 0 ? -1 : 1) * 6.5, 0, 0));
    const f = person(scene, coats[k % 8], hats[k % 4], k % 2 ? '#3a3530' : '#6C6E68', from.x, 0, from.z, Math.PI);
    const paper = k % 4 === 1;
    if (paper) f.right.add(box(0.4, 0.5, 0.03, '#FFFFFF', 0.06, -0.62, 0.2));
    crowd.push({ f, from, to, k, paper, delay: (Math.abs(to.x) / 1.5) * 0.16 });
  }
  // Brokers on the top step.
  for (let k = 0; k < 6; k++) {
    const f = person(scene, '#3a3a3c', '#2b2620', '#3a3530', -4.5 + k * 1.8, 1.24, -7.15, k % 2 ? 0.3 : -0.3);
    crowd.push({ f, from: f.group.position.clone(), to: f.group.position.clone(), k: k + 50, paper: true, delay: 0 });
    f.right.add(box(0.4, 0.5, 0.03, '#FFFFFF', 0.06, -0.62, 0.2));
  }
  // A policeman keeping order.
  const cop = person(scene, '#24305e', '#24305e', '#24305e', 5.6, 0.16, -5.6, -0.4);
  cop.group.add(box(0.36, 0.04, 0.2, '#24305e', 0, 1.6, 0.15));
  // More of the crowd on the far pavement, either side of the steps.
  const pavement: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const side = k % 2 ? 1 : -1;
    const x = side * (9.0 + Math.floor(k / 2) * 1.1 + Math.sin(k * 1.9) * 0.3);
    const f = person(scene, coats[(k + 3) % 8], hats[(k + 1) % 4], k % 3 ? '#3a3530' : '#6C6E68', x, 0.16, -5.2 + Math.cos(k * 2.2) * 0.5, Math.PI + side * 0.5 + Math.sin(k) * 0.3);
    if (k % 3 === 0) f.right.add(box(0.4, 0.5, 0.03, '#FFFFFF', 0.06, -0.62, 0.2));
    pavement.push({ f, k });
  }
  // A newsboy crying the extra, a bundle of papers at his feet.
  const newsboy = person(scene, '#AA7D55', '#6C6E68', '#3a3530', 7.3, 0.16, -5.35, -0.5);
  newsboy.group.add(box(0.5, 0.05, 0.24, '#6C6E68', 0, 1.55, 0.12));
  newsboy.right.add(box(0.5, 0.36, 0.03, '#FFFFFF', 0.06, -0.6, 0.22), box(0.42, 0.06, 0.035, '#3a3530', 0.06, -0.5, 0.235));
  newsboy.left.add(box(0.36, 0.2, 0.46, '#FFFFFF', -0.06, -0.48, 0.05));
  newsboy.left.rotation.x = -0.25;
  for (let k = 0; k < 4; k++) scene.add(box(0.6, 0.12, 0.42, k % 2 ? '#FFFFFF' : '#E4CD9E', 8.0, 0.16 + k * 0.12, -6.0).rotateY(k * 0.25));
  scene.add(solid(new Object3D(), 'papers', -0.4, 0.4, -0.4, 0.4, 0.16, 0.7).translateX(8.0).translateZ(-6.0));
  // A newsstand, a hydrant, street lamps.
  const stand = new Group();
  stand.add(box(1.8, 1.2, 1.0, '#A0BCAC', 0, 0, 0), box(2.0, 0.12, 1.4, '#FF698F', 0, 2.2, 0.15), box(0.08, 1.0, 0.08, '#6C6E68', -0.9, 1.2, 0.75), box(0.08, 1.0, 0.08, '#6C6E68', 0.9, 1.2, 0.75));
  for (let k = 0; k < 5; k++) stand.add(box(0.28, 0.36, 0.04, k % 2 ? '#FFFFFF' : '#E4CD9E', -0.64 + k * 0.32, 1.25, 0.52).rotateX(-0.3));
  stand.position.set(10.8, 0.16, -6.3);
  scene.add(solid(stand, 'newsstand', -1.0, 1.0, -0.55, 0.85, 0, 2.4));
  person(scene, '#6074A1', '#2b2620', '#3a3530', 10.8, 0.16, -7.2, 0);
  scene.add(solid(new Object3D(), 'hydrant', -0.2, 0.2, -0.2, 0.36, 0.16, 0.8).translateX(7.6).translateZ(-4.7));
  scene.add(round(0.16, 0.5, '#FF698F', 7.6, 0.16, -4.7, 12), round(0.2, 0.1, '#FF698F', 7.6, 0.66, -4.7, 12), round(0.07, 0.3, '#FF698F', 7.6, 0.4, -4.7, 8).rotateX(Math.PI / 2));
  for (const x of [-12.6, 8.5]) scene.add(lampPost(4.2, plastic('#FFFFFF'), '#3a3a3c').translateX(x).translateY(0.16).translateZ(-4.8));
  // Model Ts: parked at the kerb, and two more coming down the street.
  const carColors = ['#3a3530', '#24305e', '#4f6b3a', '#6C6E68', '#5c3a21'];
  // Parked along the far kerb, clear of the lanes and of the crowd.
  for (const [k, [x, ry]] of ([[-15.9, 0], [13.2, Math.PI], [16.4, Math.PI]] as [number, number][]).entries()) {
    const c = car(carColors[k % 5], { len: 2.4, tall: 0.5 });
    c.position.set(x, 0, 6.4);
    c.rotation.y = ry;
    scene.add(c);
  }
  const movers = [
    { g: car('#24305e', { len: 2.4, tall: 0.5 }), x0: -32, x1: -9.0, z: 3.2, dir: 1 },
    { g: car('#AA7D55', { len: 2.4, tall: 0.5 }), x0: 32, x1: 9.0, z: 4.8, dir: -1 },
  ];
  for (const m of movers) {
    m.g.rotation.y = m.dir > 0 ? 0 : Math.PI;
    driverIn(m.g, figure('#3a3a3c', '#2b2620', '#3a3530'), -0.4);
    scene.add(m.g);
  }

  const ticker = tape(500, ['#FFFFFF', '#E4CD9E', '#FFFFFF', '#E1D5ED']);
  scene.add(ticker.mesh);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 8,
    update(t, dt) {
      const drawn = smooth(0.6, 5.4, t) * segs.length;
      segs.forEach((s, i) => (s.visible = i < drawn));
      arrow.visible = t > 5.4;
      arrow.position.y = 0.4 + 0.15 * Math.sin(t * 6);
      boardMan.right.rotation.x = -2.2 + 0.3 * Math.sin(t * 3);
      const crash = smooth(3.4, 4.2, t);
      for (const { f, from, to, k, paper, delay } of crowd) {
        const path = (u: number): [number, number] => {
          const s = smooth(delay, delay + 3.6, u);
          return [from.x + (to.x - from.x) * s, from.z + (to.z - from.z) * s];
        };
        follow(f, path, t, Math.PI - to.x * 0.04, from.y, k);
        // When the board turns, hands go to heads.
        const worry = crash * (0.85 + 0.15 * Math.sin(t * 5 + k));
        f.left.rotation.x = -2.9 * worry;
        if (!paper) f.right.rotation.x = -2.9 * worry * (k % 3 ? 1 : 0.4);
        else f.right.rotation.x = -1.2 - 0.6 * Math.sin(t * 6 + k) * crash;
        f.left.rotation.z = 0.25 * worry;
        f.right.rotation.z = -0.25 * worry;
      }
      cop.right.rotation.x = -1.4 * crash;
      for (const { f, k } of pavement) {
        const worry = crash * (0.85 + 0.15 * Math.sin(t * 5 + k));
        f.left.rotation.x = -2.9 * worry;
        f.right.rotation.x = k % 3 === 0 ? -1.2 - 0.5 * Math.sin(t * 6 + k) * crash : -2.6 * worry;
        f.group.position.y = 0.16 + Math.max(0, Math.sin(t * 4 + k)) * 0.05 * (1 - crash);
      }
      newsboy.right.rotation.x = -2.7 + 0.35 * Math.sin(t * 7);
      newsboy.group.position.y = Math.max(0, Math.sin(t * 7)) * 0.08;
      newsboy.group.rotation.y = -0.5 + 0.3 * Math.sin(t * 1.3);
      // The cars come down the street and pull up at the crowd.
      for (const m of movers) {
        const u = smooth(0, 5.5, t);
        m.g.position.set(m.x0 + (m.x1 - m.x0) * u, Math.abs(Math.sin(t * 13)) * 0.02 * (1 - u), m.z);
        roll(m.g, Math.abs(m.x1 - m.x0) * u);
      }
      // Ticker tape spilling from the windows.
      if (Math.random() < 0.8) {
        const x = [-12.5, 12.5, -19, 19][Math.floor(Math.random() * 4)];
        ticker.emit(new Vector3(x + (x < 0 ? 3.1 : -3.1), 6 + Math.random() * 8, -8), 2, new Vector3(0.2, 1, 3), new Vector3(x < 0 ? 2.5 : -2.5, 0, 1));
      }
      if (t > 3.6 && Math.random() < 0.9) ticker.emit(new Vector3((Math.random() - 0.5) * 10, 10, -6.6), 2, new Vector3(1, 1, 0.5), new Vector3(0, 0, 1.6));
      ticker.update(t, dt);
      usPole.children[2].rotation.y = Math.sin(t * 2) * 0.2;
      const c = smooth(0, 8, t);
      camera.position.set(6 - 9 * c, 4 + 1.6 * c, 17 - 3 * c);
      camera.lookAt(-1 - 1 * c, 4.4, -6);
    },
  };
}

// ------------------------------------------------------ the fall of the Berlin Wall

/** 9 November 1989: Berliners on the Wall at the Brandenburg Gate, a section giving way. */
function berlinWall(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#3f4c78', '#6074A1', 40, 200);
  scene.add(new HemisphereLight('#9fb0e0', '#3a3a4a', 1.0));
  const moon = new DirectionalLight('#c9d6ff', 0.9);
  moon.position.set(-20, 40, 30);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 200 });
  scene.add(moon, moon.target);
  scene.add(mesh(new SphereGeometry(1.6, 16, 12), glow('#f4eed8', { fog: false }), -30, 34, -80));
  // Stars.
  const starGeo = new BufferGeometry();
  const sp = new Float32Array(600);
  for (let i = 0; i < 200; i++) sp.set([(Math.random() - 0.5) * 300, 30 + Math.random() * 70, -90 - Math.random() * 20], i * 3);
  starGeo.setAttribute('position', new BufferAttribute(sp, 3));
  scene.add(new Points(starGeo, new PointsMaterial({ color: '#ffffff', size: 0.5, map: softDot(), transparent: true, fog: false })));
  scene.add(baseplate(220, '#6C6E68'));
  scene.add(slab(30, 12, 0.16, '#A0A5A9', 0, 0, -10));

  // The Brandenburg Gate, floodlit: twelve columns, the entablature, the attic and the Quadriga.
  const sand = plastic('#E4CD9E');
  const gate = new Group();
  gate.add(slab(14.4, 4.4, 0.4, '#E4CD9E', 0, 0, 0));
  for (let k = 0; k < 6; k++) {
    const x = -6 + k * 2.4;
    for (const z of [1.5, -1.5]) gate.add(round(0.42, 0.25, sand, x, 0.4, z), round(0.36, 5.4, sand, x, 0.65, z, 16), box(0.9, 0.3, 0.9, sand, x, 6.05, z));
    if (k === 0 || k === 5) gate.add(box(1.6, 5.7, 2.4, '#E4CD9E', x + (k ? 0.4 : -0.4), 0.4, 0));
  }
  for (const x of [-3.6, 3.6]) gate.add(box(0.8, 5.65, 2.4, '#E4CD9E', x, 0.4, 0));
  gate.add(box(14.6, 1.2, 4.2, sand, 0, 6.35, 0), studsOn(36, 2, 7.55, sand).translateZ(1.6));
  const trig = new Panes();
  for (let k = 0; k < 18; k++) trig.add(-6.8 + k * 0.8, 6.95, 2.12, 0.2, 0.5);
  gate.add(trig.build(plastic('#E4CD9E')));
  gate.add(box(8, 1.0, 3.2, sand, 0, 7.55, 0), box(5, 0.7, 2.6, sand, 0, 8.55, 0));
  // The Quadriga: four horses and the chariot, in green copper.
  const verd = '#A0BCAC';
  const quad = new Group();
  for (let k = 0; k < 4; k++) {
    const h = horse(verd, verd, verd);
    h.group.position.set(-1.05 + k * 0.7, 0, 0.3);
    h.legs[0].rotation.x = -0.8;
    h.legs[1].rotation.x = -0.6;
    h.head.rotation.x = -0.3;
    quad.add(h.group);
  }
  quad.add(box(1.4, 0.9, 0.8, verd, 0, 0.3, -0.9));
  const victoria = figure(verd, null, verd);
  victoria.group.position.set(0, 0.9, -0.9);
  victoria.right.rotation.x = -2.9;
  victoria.right.add(round(0.04, 1.4, verd, 0.07, -1.6, 0.04, 6), mesh(new TorusGeometry(0.2, 0.04, 6, 14), plastic(verd), 0.07, -1.75, 0.04));
  quad.add(victoria.group);
  quad.scale.setScalar(0.8);
  quad.position.y = 9.25;
  gate.add(quad);
  gate.position.set(0, 0, -11);
  scene.add(gate);
  for (const x of [-1.2, 1.2]) for (const z of [1.5, -1.5]) scene.add(solid(new Object3D(), 'gate column', -0.42, 0.42, -0.42, 0.42, 0.4, 6).translateX(x).translateZ(-11 + z));
  for (const x of [-5, 0, 5]) {
    const l = new PointLight('#ffd49a', 24, 18, 1.4);
    l.position.set(x, 2.5, -6.5);
    scene.add(l);
  }
  // Street lamps.
  for (const x of [-12, 12]) {
    scene.add(round(0.1, 4.5, '#3a3a3c', x, 0, 2), mesh(new SphereGeometry(0.3, 12, 10), glow('#ffe7a8'), x, 4.7, 2));
    const l = new PointLight('#ffd49a', 8, 12, 1.5);
    l.position.set(x, 4.5, 2);
    scene.add(l);
  }

  // The Wall: L-shaped slabs with a round top, graffiti all over the west face.
  const SEG = 1.2;
  const WH = 3.0;
  const wallMat = plastic('#E4E4E4');
  const graffiti = new Panes();
  const gColors: string[] = [];
  const palette = ['#FF698F', '#F8BB3D', '#36AEBF', '#DFEEA5', '#AC78BA', '#E4ADC8', '#9FC3E9', '#F2CD37'];
  const segs: Group[] = [];
  for (let k = -12; k <= 12; k++) {
    const g = new Group();
    g.add(box(SEG - 0.04, WH, 0.36, wallMat, 0, 0, -0.18));
    // The foot of the L stays put even where the slab above it topples.
    scene.add(box(SEG - 0.04, 0.3, 1.2, wallMat, k * SEG, 0, -5.0));
    if (k !== 0 && k !== 1) scene.add(solid(new Object3D(), 'the Wall', -SEG / 2, SEG / 2, -1.2, 0, 0, WH + 0.45).translateX(k * SEG).translateZ(-4.4));
    const top = mesh(new CylinderGeometry(0.3, 0.3, SEG - 0.02, 14), wallMat, 0, WH + 0.15, -0.18);
    top.rotation.z = Math.PI / 2;
    g.add(top);
    g.position.set(k * SEG, 0, -4.4);
    if (k === 0 || k === 1) {
      // The pivot of a section that tips: at the foot of its west face.
      const pivot = new Group();
      pivot.position.set(k * SEG, 0, -4.4);
      g.position.set(0, 0, 0);
      pivot.add(g);
      scene.add(pivot);
      segs.push(pivot);
    } else scene.add(g);
    for (let p = 0; p < 7; p++) {
      const x = (Math.sin(k * 7.1 + p * 3.3) * 0.36) + (k === 0 || k === 1 ? 0 : k * SEG);
      const y = 0.3 + ((k * 13 + p * 7) % 10) * 0.25;
      const w = 0.2 + ((k + p) % 4) * 0.16;
      const h = 0.2 + ((k * 3 + p) % 4) * 0.12;
      if (k === 0 || k === 1) {
        g.add(box(w, h, 0.02, palette[(k * 5 + p * 3 + 64) % 8], x, y, 0.01));
      } else {
        graffiti.add(x, y + h / 2, -4.39, w, h, 0, 0.02);
        gColors.push(palette[(k * 5 + p * 3 + 64) % 8]);
      }
    }
  }
  const gMesh = graffiti.build(new MeshStandardMaterial({ roughness: 0.4 }));
  const gc = new Color();
  gColors.forEach((c, i) => gMesh.setColorAt(i, gc.set(c)));
  scene.add(gMesh);

  // People on top of the Wall, waving; others chipping at it with hammers.
  const jackets = ['#3d5a80', '#FF698F', '#DFEEA5', '#AC78BA', '#F8BB3D', '#6C6E68', '#36AEBF', '#FFFFFF', '#8c2f2f'];
  const onTop: Fig[] = [];
  for (const [k, x] of [-11, -8.6, -6.1, -3.7, 3.6, 5.8, 8.3, 10.5].entries()) onTop.push(person(scene, jackets[k % 9], k % 3 ? null : '#FF698F', k % 2 ? '#3d5a80' : '#3a3530', x, WH + 0.45, -4.55, 0.2 * Math.sin(k)));
  const chips = spray(400, '#E4E4E4', 0.14);
  scene.add(chips.points);
  const choppers: { f: Fig; at: Vector3 }[] = [];
  for (const [k, x] of [-7.2, -5, 4.8, 7.1].entries()) {
    const f = person(scene, jackets[(k + 3) % 9], null, '#3a3530', x, 0, -3.5, Math.PI);
    f.right.add(box(0.06, 0.6, 0.06, '#8a5a32', 0.07, -0.65, 0.05), box(0.14, 0.14, 0.3, '#6C6E68', 0.07, -0.95, 0.05));
    choppers.push({ f, at: new Vector3(x + 0.1, 1.4, -4.3) });
  }
  // The crowd on the west side, cheering, some with sparklers; East Berliners waiting to come through.
  const crowd: { f: Fig; k: number; hand: Object3D | null; x: number; z: number }[] = [];
  for (let k = 0; k < 30; k++) {
    let x = -9 + (k % 10) * 2 + Math.sin(k * 2.7) * 0.5;
    if (Math.abs(x - 0.6) < 1.4) x += x < 0.6 ? -1.0 : 1.0; // leave a way through
    const z = -0.6 + Math.floor(k / 10) * 1.8 + Math.cos(k * 1.3) * 0.4;
    const f = person(scene, jackets[k % 9], k % 4 === 0 ? '#3a3a3c' : null, k % 3 ? '#3d5a80' : '#3a3530', x, 0, z, Math.PI + Math.sin(k) * 0.4);
    crowd.push({ f, k, hand: k % 3 === 0 ? handPoint(f) : null, x, z });
  }
  const easterners: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 8; k++) {
    const f = person(scene, jackets[(k + 5) % 9], k % 3 ? null : '#6C6E68', '#3a3530', -0.15 + (k % 4) * 0.52, 0.16, -6.4 - Math.floor(k / 4) * 1.0, 0);
    easterners.push({ f, k });
  }
  // More Berliners up on the Wall, and one climbing a ladder to join them.
  for (const [k, x] of [-9.8, -7.3, -4.9, -2.4, 2.6, 4.7, 7.1, 9.4].entries()) onTop.push(person(scene, jackets[(k + 4) % 9], k % 4 === 1 ? '#F2CD37' : null, k % 2 ? '#3a3530' : '#3d5a80', x, WH + 0.45, -4.62, -0.2 * Math.sin(k)));
  const ladder = new Group();
  for (const x of [-0.3, 0.3]) ladder.add(box(0.08, 3.6, 0.08, '#AA7D55', x, 0, 0));
  for (let k = 0; k < 8; k++) ladder.add(box(0.6, 0.06, 0.06, '#AA7D55', 0, 0.3 + k * 0.44, 0));
  // Leaning on the Wall, its top against the rounded coping.
  const LEAN = 0.505;
  const ladderFoot = new Vector3(-1.6, 0, -4.24 + 3.6 * Math.sin(LEAN));
  ladder.position.copy(ladderFoot);
  ladder.rotation.x = -LEAN;
  scene.add(solid(ladder, 'ladder', -0.36, 0.36, -0.1, 0.1, 0, 3.6));
  const climber = person(scene, '#F8BB3D', null, '#3d5a80', -1.6, 0, ladderFoot.z + 0.3, Math.PI);
  delete climber.group.userData.solid; // on the ladder, checked by hand
  hips(climber);
  // A border guard's watchtower beyond the Wall, its searchlight sweeping; guards standing by.
  const tower = new Group();
  tower.add(box(1.0, 6, 1.0, '#E4E4E4', 0, 0, 0), round(1.0, 1.3, '#E4E4E4', 0, 6, 0, 8), round(1.1, 0.16, '#6C6E68', 0, 7.3, 0, 8));
  const towerWin = new Panes();
  for (let k = 0; k < 8; k++) towerWin.add(Math.sin((k / 8) * Math.PI * 2) * 0.97, 6.75, Math.cos((k / 8) * Math.PI * 2) * 0.97, 0.5, 0.5, (k / 8) * Math.PI * 2);
  tower.add(towerWin.build(glow('#ffe7a8')));
  const lamp = new Group();
  lamp.position.set(0, 7.75, 0);
  lamp.rotation.order = 'YXZ';
  lamp.rotation.x = 0.42;
  lamp.add(round(0.25, 0.4, '#6C6E68', 0, -0.2, 0, 12).rotateX(Math.PI / 2));
  const beamGeo = new CylinderGeometry(0.2, 1.1, 11, 16, 1, true).translate(0, -5.5, 0).rotateX(-Math.PI / 2);
  lamp.add(new Mesh(beamGeo, new MeshBasicMaterial({ color: '#fff4c8', transparent: true, opacity: 0.09, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })));
  tower.add(lamp);
  tower.position.set(-12, 0.16, -8.4);
  scene.add(tower);
  const guards = [[-3.2, -7.4, 0.3], [3.4, -7.2, -0.3], [4.4, -7.8, -0.5]].map(([x, z, r]) => {
    const f = person(scene, '#A0BCAC', '#6C6E68', '#6C6E68', x, 0.16, z, r);
    f.group.add(box(0.5, 0.05, 0.5, '#6C6E68', 0, 1.62, 0));
    return f;
  });
  // A Trabant chugging through the gate behind the walkers, headlamps on.
  const trabi = car('#ADC3C0', { len: 2.2, tall: 0.48, lamps: glow('#fff2c0'), tail: glow('#FF698F') });
  trabi.rotation.y = -Math.PI / 2;
  scene.add(trabi);
  driverIn(trabi, figure('#6C6E68', null, '#3a3530'), -0.32);
  const exhaust = smoke(120, '#A0A5A9', 0.8);
  scene.add(exhaust.points);
  // A TV crew filming it all: a camera on a tripod, a light, a reporter with a microphone.
  const crew = new Group();
  for (const a of [0, 2.1, 4.2]) crew.add(box(0.06, 1.3, 0.06, '#3a3a3c', Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25).rotateX(Math.cos(a) * 0.2).rotateZ(-Math.sin(a) * 0.2));
  crew.add(box(0.4, 0.4, 0.8, '#3a3a3c', 0, 1.3, 0), round(0.12, 0.3, '#6C6E68', 0, 1.42, -0.5, 10).rotateX(Math.PI / 2), box(0.5, 0.36, 0.06, glow('#fffbe6'), 0.5, 2.1, 0.1));
  crew.add(round(0.03, 2.1, '#3a3a3c', 0.5, 0, 0.1, 6));
  crew.position.set(5.6, 0, 5.0);
  crew.rotation.y = -0.2;
  scene.add(crew);
  const cameraman = person(scene, '#6C6E68', null, '#3a3530', 5.7, 0, 5.75, Math.PI - 0.2);
  cameraman.left.rotation.x = cameraman.right.rotation.x = -1.3;
  const reporter = person(scene, '#E4ADC8', null, '#3a3530', 4.6, 0, 3.9, 0.5);
  reporter.right.add(round(0.03, 0.28, '#3a3a3c', 0.07, -0.55, 0.05, 6), mesh(new SphereGeometry(0.07, 8, 6), plastic('#3a3a3c'), 0.07, -0.72, 0.05));
  // Two holding up the black-red-gold, and three spraying sparkling wine.
  const bannerA = person(scene, '#36AEBF', null, '#3d5a80', -3.6, 0, 4.4, 0);
  const bannerB = person(scene, '#FF698F', '#3a3a3c', '#3a3530', -1.4, 0, 4.4, 0);
  const banner = bands(['#3a3530', '#c8102e', '#F2CD37'], 2.2, 0.9);
  banner.position.set(-3.6, 2.25, 4.62);
  scene.add(banner);
  const bottles: { f: Fig; tip: Object3D; k: number }[] = [];
  for (const [k, [x, z]] of [[-6.2, 3.9], [2.2, 4.4], [7.6, 2.8]].entries()) {
    const f = person(scene, jackets[(k + 2) % 9], null, '#3d5a80', x, 0, z, Math.PI + 0.3 * (k - 1));
    const b = new Group();
    b.add(round(0.08, 0.3, '#4f8a3c', 0, -0.62, 0.05, 10), round(0.035, 0.14, '#4f8a3c', 0, -0.76, 0.05, 8));
    const tip = new Object3D();
    tip.position.set(0, -0.82, 0.05);
    b.add(tip);
    b.rotation.x = Math.PI;
    b.position.set(0.07, -0.72, 0);
    f.right.add(b);
    bottles.push({ f, tip, k });
  }
  const fizz = spray(300, '#fffbe6', 0.1);
  scene.add(fizz.points);

  const sparkles = spray(1200, '#ffe27a', 0.12, true);
  const fw = fireworks(2600, 0.5);
  scene.add(sparkles.points, fw.points);
  const shows: [number, number, number, number, string][] = [
    [1.0, -8, 13, -18, '#FF698F'], [1.8, 7, 14, -20, '#F8BB3D'], [2.6, 0, 15, -22, '#9FC3E9'], [3.3, -12, 12, -16, '#DFEEA5'], [4.2, 10, 13, -18, '#E4ADC8'],
    [4.6, -3, 14, -20, '#F2CD37'], [5.2, 5, 15, -22, '#AC78BA'], [5.7, -9, 13, -18, '#36AEBF'], [6.2, 2, 12, -16, '#FF698F'], [6.8, -5, 14, -20, '#ffffff'],
  ];
  let shown = 0;
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  const w = new Vector3();
  const lastChop = [0, 0, 0, 0];
  return {
    scene,
    camera,
    duration: 8,
    exposure: () => 1.3,
    update(t, dt) {
      // Two sections tip forward and settle; the East Berliners walk through the gap.
      const fall = smooth(3.4, 4.3, t);
      // They come down almost flat, resting on their rounded tops.
      segs[0].rotation.x = fall * fall * 1.53;
      segs[1].rotation.x = smooth(3.55, 4.45, t) ** 2 * 1.53;
      if (t > 4.2 && t < 4.3) chips.burst(new Vector3(0.6, 0.3, -1.2), 60, 4);
      // Over the Wall's foot, across the fallen slabs and down onto the west side.
      const tread = (z: number) => (z < -5.7 ? 0.16 : z < -4.46 ? 0.3 : z < -1.6 ? 0.36 + 0.04 * (z + 4.4) : z < -0.9 ? 0.62 : 0);
      for (const { f, k } of easterners) {
        const go = smooth(4.4 + k * 0.12, 7.6, t);
        const z = -6.4 - Math.floor(k / 4) * 1.0 + go * 7.4;
        f.group.position.z = z;
        f.group.position.y = tread(z) + walk(f, go * 7.4, k, go > 0 && go < 1 ? 0.42 : 0, false);
        f.left.rotation.x = -2.8 * smooth(4.4, 4.8, t) * (k % 2);
        f.right.rotation.x = -2.8 * smooth(4.4, 4.8, t);
      }
      for (const [k, f] of onTop.entries()) {
        const wave = Math.sin(t * 5 + k * 1.3);
        f.left.rotation.x = -2.8 - 0.3 * wave;
        f.right.rotation.x = -2.6 + 0.3 * wave;
        f.group.position.y = WH + 0.45 + Math.max(0, Math.sin(t * 6 + k)) * 0.12;
      }
      for (const [k, { f, at }] of choppers.entries()) {
        const s = Math.sin(t * 7 + k * 1.7);
        f.right.rotation.x = -1.4 - 1.0 * s;
        if (s < -0.95 && t - lastChop[k] > 0.4) {
          lastChop[k] = t;
          chips.burst(at, 10, 2.4);
        }
      }
      for (const { f, k, hand } of crowd) {
        const cheer = 0.55 + 0.45 * smooth(3.6, 4.3, t);
        f.left.rotation.x = -2.8 * cheer * (0.8 + 0.2 * Math.sin(t * 6 + k));
        f.right.rotation.x = hand ? -2.4 + 0.3 * Math.sin(t * 4 + k) : -2.8 * cheer * (0.8 + 0.2 * Math.cos(t * 6 + k));
        f.group.position.y = Math.max(0, Math.sin(t * 7 + k * 1.1)) * 0.15 * cheer;
        if (hand) {
          hand.getWorldPosition(w);
          sparkles.burst(w.clone().add(new Vector3(0, 0.1, 0)), 2, 1.0);
        }
      }
      while (shown < shows.length && t > shows[shown][0]) {
        const [, x, y, z, c] = shows[shown++];
        fw.burst(new Vector3(x, y, z), 240, c, 6.5);
      }
      // The climber goes up the ladder and onto the Wall.
      // The climber goes up the ladder a rung at a time, hand over hand, and steps onto the Wall.
      const q = Math.max(0, Math.min(7, (t - 0.4) / 0.45));
      const rung = Math.floor(q);
      const up = q < 7 ? smooth(0.15, 0.85, q - rung) : 0;
      const along = Math.max(0, 0.36 + 0.44 * (rung + up - 1));
      const over = smooth(3.6, 4.1, t);
      const lean = -0.32 * (1 - over);
      const nz = Math.cos(LEAN) * 0.17;
      const onLadder = new Vector3(-1.6, ladderFoot.y + along * Math.cos(LEAN) + Math.sin(LEAN) * 0.17 * Math.min(1, along / 0.36), ladderFoot.z - along * Math.sin(LEAN) + nz);
      const onWall = new Vector3(-1.6, WH + 0.45, -4.58);
      climber.group.position.lerpVectors(onLadder, onWall, over);
      climber.group.position.y += Math.sin(over * Math.PI) * 0.35;
      climber.group.rotation.set(lean, Math.PI, 0);
      const [cl, cr] = hips(climber);
      const climbing = t > 0.4 && q < 7 ? 1 : 0;
      cl.rotation.x = -0.9 * climbing * Math.max(0, Math.sin((q * Math.PI) / 1));
      cr.rotation.x = -0.9 * climbing * Math.max(0, -Math.sin((q * Math.PI) / 1));
      climber.left.rotation.x = -2.5 - 0.35 * climbing * Math.sin(q * Math.PI);
      climber.right.rotation.x = -2.5 + 0.35 * climbing * Math.sin(q * Math.PI);
      if (over >= 1) {
        climber.left.rotation.x = -2.8 - 0.3 * Math.sin(t * 5);
        climber.right.rotation.x = -2.6 + 0.3 * Math.sin(t * 5);
      }
      lamp.rotation.y = 0.5 + 0.9 * Math.sin(t * 0.6);
      guards.forEach((g, k) => {
        g.group.rotation.y = [0.3, -0.3, -0.5][k] + 0.2 * Math.sin(t * 0.7 + k);
        if (k === 1) g.right.rotation.x = -2.6 * smooth(5.2, 5.6, t) + 0.3 * Math.sin(t * 6) * smooth(5.2, 5.6, t);
      });
      // The Trabant chugs up through the gate, onto its paving, and stops short of the walkers.
      const drive = smooth(4.8, 8, t);
      const tz = -15 + 5.6 * drive;
      trabi.position.set(0, 0.16 + 0.24 * smooth(-14.6, -13.8, tz) + Math.abs(Math.sin(t * 15)) * 0.02, tz);
      roll(trabi, 5.6 * drive);
      if (Math.random() < 0.4) exhaust.emit(new Vector3(-0.3, 0.45, trabi.position.z - 1.2), 1, new Vector3(0, 0.5, -0.4), 0.15);
      exhaust.update(dt, 2);
      reporter.right.rotation.x = -1.2 + 0.1 * Math.sin(t * 4);
      reporter.left.rotation.x = -0.4 - 0.5 * Math.max(0, Math.sin(t * 2.2));
      cameraman.group.rotation.y = Math.PI - 0.2 + 0.1 * Math.sin(t * 0.5);
      const lift = 0.06 * Math.max(0, Math.sin(t * 6));
      for (const f of [bannerA, bannerB]) {
        f.left.rotation.x = f.right.rotation.x = -2.9;
        f.group.position.y = lift;
      }
      banner.position.y = 2.25 + lift;
      banner.rotation.x = 0.05 * Math.sin(t * 3);
      for (const { f, tip, k } of bottles) {
        const pop = smooth(4.2 + k * 0.3, 4.5 + k * 0.3, t);
        f.right.rotation.x = -1.6 - 1.0 * pop + 0.2 * Math.sin(t * 6 + k) * pop;
        f.left.rotation.x = -2.6 * pop;
        if (pop > 0.9) fizz.burst(tip.getWorldPosition(w).clone(), 3, 2.2);
      }
      fizz.update(dt, 0);
      chips.update(dt, 0);
      sparkles.update(dt, 0);
      fw.update(dt);
      const c = smooth(0, 8, t);
      camera.position.set(7 - 11 * c, 3.6 + 1.6 * c, 13 - 2 * c);
      camera.lookAt(-0.5 + 1 * c, 4.4 + 1.2 * c, -6);
    },
  };
}

// --------------------------------------------- Shanghai: the second-largest economy

/** Shanghai, 2010: dusk over the Huangpu, Pudong's towers lighting up across from the Bund. */
function shanghai(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6074A1', '#E4ADC8', 60, 260);
  scene.add(new HemisphereLight('#c9b8e8', '#4a4a6a', 1.1));
  const sun = new DirectionalLight('#ffc9a0', 1.3);
  sun.position.set(-40, 20, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 300 });
  scene.add(sun, sun.target);
  const river = water(300, '#6074A1', 0.08, 60, true);
  scene.add(river.mesh);
  // The river runs away from us; the Bund on the left bank, Pudong on the right.
  scene.add(slab(60, 120, 0.5, '#A0A5A9', -38, 0, -30), slab(80, 120, 0.5, '#A0BCAC', 45, 0, -30));
  scene.add(slab(2.4, 60, 0.16, '#E4CD9E', -9.2, 0.5, 0));

  // Window lights, in groups that come on one after another.
  const N = 6;
  const lit = Array.from({ length: N }, () => new Panes());
  const off = new Color('#4a5578');
  const on = new Color('#ffe08a');
  const litMats = Array.from({ length: N }, () => glow('#4a5578'));
  const towerFace = (x: number, z: number, w: number, d: number, h: number, group: number, rowH = 0.7) => {
    const cols = Math.max(1, Math.floor(w / 0.6));
    const colsD = Math.max(1, Math.floor(d / 0.6));
    const rows = Math.floor((h - 1) / rowH);
    lit[group].grid(x - ((cols - 1) * 0.6) / 2, 1.0, z + d / 2 + 0.02, 0, cols, rows, 0.6, rowH, 0.32, 0.4);
    lit[group].grid(x - w / 2 - 0.02, 1.0, z - ((colsD - 1) * 0.6) / 2, Math.PI / 2, colsD, rows, -0.6, rowH, 0.32, 0.4);
  };

  // Pudong: generic towers first.
  const glassC = ['#9FC3E9', '#A0A5A9', '#ADC3C0', '#6074A1', '#E1D5ED', '#FFFFFF'];
  const blocks: [number, number, number, number, number][] = [
    [11, 2, 3, 3, 5], [15, -3, 3, 3, 7], [21, -6, 4, 3, 10], [24, -14, 3, 3, 18], [16, -30, 4, 4, 16], [26, -26, 4, 3, 13],
    [10, -36, 3, 3, 20], [30, -36, 4, 4, 15], [8, -24, 2.5, 2.5, 10], [22, -42, 4, 4, 22], [32, -18, 3, 3, 11], [4, -40, 3, 3, 14],
  ];
  blocks.forEach(([x, z, w, d, h], k) => {
    scene.add(box(w, h, d, glassC[k % 6], x, 0.5, z), studsOn(Math.round(w / STUD), Math.round(d / STUD), h + 0.5, plastic(glassC[k % 6])).translateX(x).translateZ(z));
    if (k % 3 === 0) scene.add(box(w * 0.6, 1.4, d * 0.6, '#A0A5A9', x, h + 0.5, z));
    towerFace(x, z, w, d, h, Math.min(N - 1, Math.floor((k / blocks.length) * N)));
  });

  // Fill both banks with towers back to the horizon, so the skyline has no
  // gaps: lower by the river, taller behind, the landmarks left clear.
  {
    const keepClear: [number, number, number][] = [[9, -8, 4.6], [15.5, -15, 3.2], [21, -21, 3.2], [17, -27, 3.2], ...blocks.map(([x, z, w]) => [x, z, w * 0.9] as [number, number, number])];
    const hash = (i: number) => Math.abs((Math.sin(i * 91.345 + 7.1) * 43758.5453) % 1);
    const spots: [number, number, number, number, string, number][] = [];
    // Pudong (right bank).
    let k = 0;
    for (let gx = 9.5; gx <= 48; gx += 3.3) {
      for (let gz = 10; gz >= -78; gz -= 3.3, k++) {
        const x = gx + (hash(k) - 0.5) * 0.6;
        const z = gz + (hash(k + 3) - 0.5) * 0.6;
        if (keepClear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 1.4)) continue;
        const w = 2.2 + hash(k + 5) * 0.8;
        const h = x < 14 ? 3 + hash(k + 9) * 6 : 6 + hash(k + 9) * (z < -40 ? 22 : 15);
        spots.push([x, z, w, h, glassC[k % 6], Math.min(N - 1, Math.floor(hash(k + 11) * N))]);
      }
    }
    // Puxi, behind the Bund (left bank): older, lower blocks, then towers further back.
    for (let gx = -19; gx >= -58; gx -= 3.4) {
      for (let gz = 12; gz >= -78; gz -= 3.4, k++) {
        const x = gx + (hash(k) - 0.5) * 0.6;
        const z = gz + (hash(k + 3) - 0.5) * 0.6;
        const w = 2.4 + hash(k + 5) * 0.7;
        const h = x > -30 ? 4 + hash(k + 9) * 5 : 6 + hash(k + 9) * 14;
        spots.push([x, z, w, h, ['#E4CD9E', '#FFFFFF', '#A0A5A9', '#E1D5ED', '#ADC3C0', '#9FC3E9'][k % 6], Math.min(N - 1, Math.floor(hash(k + 11) * N))]);
      }
    }
    const fillGeo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const fill = new InstancedMesh(fillGeo, new MeshStandardMaterial({ roughness: 0.35 }), spots.length);
    const roofGeo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const roofs = new InstancedMesh(roofGeo, plastic('#A0A5A9'), spots.length);
    const m = new Matrix4();
    const col = new Color();
    spots.forEach(([x, z, w, h, c, group], i) => {
      fill.setMatrixAt(i, m.compose(new Vector3(x, 0.5, z), new Quaternion(), new Vector3(w, h, w)));
      fill.setColorAt(i, col.set(c));
      // A plant-room cap on top, a little narrower: reads as a brick tower.
      roofs.setMatrixAt(i, m.compose(new Vector3(x, 0.5 + h, z), new Quaternion(), new Vector3(w * 0.6, 0.5 + (i % 3) * 0.4, w * 0.6)));
      // Windows on the face toward us, joining the evening wave of lights.
      const cols = Math.max(1, Math.floor(w / 0.6));
      lit[group].grid(x - ((cols - 1) * 0.6) / 2, 1.0, z + w / 2 + 0.02, 0, cols, Math.floor((h - 1) / 0.8), 0.6, 0.8, 0.3, 0.38);
    });
    fill.castShadow = fill.receiveShadow = true;
    scene.add(fill, roofs);
  }

  // A riverside park along Pudong's bank.
  scene.add(slab(3, 80, 0.16, '#DFEEA5', 7, 0.5, -10));
  // (No tree where the Pearl Tower's riverside leg comes down.)
  for (let k = 0; k < 14; k++) if (k !== 8) scene.add(tree(0.8, ['#A0BCAC', '#DFEEA5', '#E4ADC8']).translateX(7 + (k % 2) * 0.8).translateY(0.66).translateZ(26 - k * 4.2));

  // The Oriental Pearl Tower: three columns, legs, pink spheres and a spire.
  const pearl = new Group();
  const pearlPink = new MeshStandardMaterial({ color: '#E4ADC8', roughness: 0.25, emissive: '#FF698F', emissiveIntensity: 0.0 });
  const grey = plastic('#E4E4E4');
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    pearl.add(round(0.45, 22, grey, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 12));
    const leg = mesh(new CylinderGeometry(0.25, 0.3, 1, 10), grey);
    span(leg, new Vector3(Math.cos(a + 1) * 3.2, 0, Math.sin(a + 1) * 3.2), new Vector3(Math.cos(a + 1) * 0.6, 7, Math.sin(a + 1) * 0.6));
    pearl.add(leg);
  }
  pearl.add(mesh(new SphereGeometry(3.0, 24, 18), pearlPink, 0, 8.5));
  pearl.add(mesh(new SphereGeometry(2.0, 22, 16), pearlPink, 0, 20.5));
  for (const y of [13, 14.5, 16, 24.5]) pearl.add(mesh(new SphereGeometry(0.75, 14, 10), pearlPink, 0, y));
  pearl.add(round(0.4, 4, grey, 0, 22, 0), mesh(new SphereGeometry(0.9, 16, 12), pearlPink, 0, 26.2), round(0.25, 3, grey, 0, 27, 0), round(0.1, 4, grey, 0, 30, 0));
  const pearlBands: Mesh[] = [];
  for (const [y, r] of [[8.5, 3.03], [20.5, 2.03], [26.2, 0.92]]) {
    const band = mesh(new TorusGeometry(r, 0.09, 6, 32), glow('#4a5578'), 0, y);
    band.rotation.x = Math.PI / 2;
    pearl.add(band);
    pearlBands.push(band);
  }
  pearl.position.set(9, 0.5, -8);
  scene.add(pearl);
  const pearlGlow = new PointLight('#ff8fc0', 0, 30, 1.2);
  pearlGlow.position.set(6, 12, -3);
  scene.add(pearlGlow);

  // Jin Mao: a pagoda of setbacks, crowned with a spire.
  const jin = new Group();
  let y = 0;
  for (let k = 0; k < 13; k++) {
    const w = 3.4 - k * 0.2;
    const h = 2.1 - k * 0.07;
    jin.add(box(w, h, w, k % 2 ? '#A0A5A9' : '#6C6E68', 0, y, 0), box(w + 0.2, 0.12, w + 0.2, '#E4E4E4', 0, y + h - 0.12, 0));
    lit[3].grid(15.5 - (w - 0.6) / 2, 0.5 + y + 0.5, -15 + w / 2 + 0.02, 0, Math.floor(w / 0.5), 2, 0.5, h / 2.4, 0.26, 0.32);
    y += h;
  }
  const jinCrown = mesh(new ConeGeometry(0.9, 3.0, 4), new MeshStandardMaterial({ color: '#E4E4E4', emissive: '#f5c542', emissiveIntensity: 0 }), 0, y + 1.5);
  jinCrown.rotation.y = Math.PI / 4;
  jin.add(jinCrown, round(0.08, 3, '#E4E4E4', 0, y + 2.6, 0));
  jin.position.set(15.5, 0.5, -15);
  scene.add(jin);

  // The Shanghai World Financial Center: tapering, with its "bottle opener" at the top.
  const swfc = new Group();
  const tg = new BoxGeometry(3.4, 28, 3.4, 1, 8, 1);
  const tp = tg.attributes.position as BufferAttribute;
  for (let i = 0; i < tp.count; i++) {
    const u = (tp.getY(i) + 14) / 28;
    tp.setX(i, tp.getX(i) * (1 - 0.12 * u));
    tp.setZ(i, tp.getZ(i) * (1 - 0.65 * u));
  }
  tg.computeVertexNormals();
  const glassM = plastic('#9FC3E9');
  swfc.add(mesh(tg, glassM, 0, 14));
  // The trapezoid opening: two thin legs and the top bar.
  swfc.add(box(0.55, 3.2, 1.15, glassM, -1.22, 28, 0), box(0.55, 3.2, 1.15, glassM, 1.22, 28, 0), box(3.0, 0.6, 1.15, glassM, 0, 31.2, 0));
  swfc.add(box(3.0, 0.12, 1.2, '#FFFFFF', 0, 28, 0), box(3.06, 0.12, 1.2, '#FFFFFF', 0, 31.8, 0));
  swfc.position.set(21, 0.5, -21);
  scene.add(swfc);
  for (let r = 0; r < 34; r++) {
    const yy = 1.2 + r * 0.8;
    const ww = 3.4 * (1 - 0.12 * (yy / 28));
    lit[4].grid(21 - ww / 2 + 0.3, yy + 0.5, -21 + 1.7 * (1 - 0.65 * (yy / 28)) + 0.05, 0, Math.floor(ww / 0.45), 1, 0.45, 1, 0.22, 0.3);
  }
  // The Shanghai Tower going up beside them: a core, and a crane on top.
  const core = new Group();
  core.add(box(3.4, 7, 3.4, '#A0A5A9', 0, 0, 0), box(4.0, 0.3, 4.0, '#6C6E68', 0, 7, 0));
  core.add(box(0.3, 4.5, 0.3, '#F2CD37', 0.8, 7.3, 0.8));
  const jib = new Group();
  jib.position.set(0.8, 11.8, 0.8);
  jib.add(box(6, 0.3, 0.3, '#F2CD37', 1.6, 0, 0), box(0.6, 0.6, 0.6, '#6C6E68', -1.4, -0.3, 0));
  core.add(jib);
  core.add(mesh(new SphereGeometry(0.12, 8, 6), glow('#FF698F'), 0.8, 12.3, 0.8));
  core.position.set(17, 0.5, -27);
  scene.add(core);

  // The Bund: stone banks and hotels along the left bank, with domes and a clock tower.
  const bund: [number, number, number, string][] = [
    [8, 6, 5, '#E4CD9E'], [2, 7, 4, '#FFFFFF'], [-4, 9, 4.6, '#E4CD9E'], [-10, 6, 5, '#E4CD9E'], [-16, 7, 5, '#FFFFFF'], [-22, 5, 4, '#E4CD9E'], [-28, 8, 5, '#E4CD9E'],
  ];
  const bundLit = new Panes();
  for (const [k, [z, h, w, c]] of bund.entries()) {
    const x = -13;
    scene.add(box(4.4, h, w, c, x, 0.5, z), box(4.6, 0.3, w + 0.2, '#A0A5A9', x, 0.5 + h, z));
    // Columns on the river front.
    for (let i = 0; i < 4; i++) scene.add(round(0.16, 2.0, '#FFFFFF', x + 2.3, 2.0, z - w / 2 + 0.6 + i * ((w - 1.2) / 3), 10));
    bundLit.grid(x + 2.22, 1.2, z + w / 2 - 0.5, Math.PI / 2, Math.floor(w / 0.7), Math.floor((h - 1) / 0.9), 0.7, 0.9, 0.34, 0.48);
    if (k === 3) scene.add(box(1.6, 4, 1.6, c, x + 1, 0.5 + h, z), box(1.65, 0.8, 1.65, '#FFFFFF', x + 1, 3.0 + h, z), mesh(new ConeGeometry(0.9, 1.4, 4), plastic('#6C6E68'), x + 1, 5.2 + h, z).rotateY(Math.PI / 4));
    if (k === 4) scene.add(mesh(new ConeGeometry(1.6, 2.6, 4), plastic('#A0BCAC'), x, 0.5 + h + 1.6, z).rotateY(Math.PI / 4));
    if (k === 1 || k === 6) scene.add(mesh(new SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0BCAC'), x, 0.8 + h, z));
  }
  const bundLitMesh = bundLit.build(glow('#4a5578'));
  scene.add(bundLitMesh);
  // The promenade: lamps, a railing and people watching the view.
  const lamps: Mesh[] = [];
  for (let k = 0; k < 7; k++) {
    const z = 10 - k * 5;
    scene.add(solid(round(0.07, 2.2, '#3a3a3c', -9.9, 0.66, z, 8), 'lamp post', -0.08, 0.08, -0.08, 0.08, -1.1, 1.4));
    const l = mesh(new SphereGeometry(0.22, 10, 8), glow('#4a5578'), -9.9, 3.0, z);
    scene.add(l);
    lamps.push(l);
  }
  scene.add(solid(box(0.12, 0.6, 60, '#FFFFFF', -8.1, 0.66, 0), 'railing', -0.06, 0.06, -30, 30, -0.3, 0.3));
  // The promenade keeps to the right: one lane walking upriver, one down, all
  // at the same easy pace so no one walks through anyone; a few stand by the lamps.
  const LANE = { down: -9.45, up: -8.95, still: -10.15 };
  const PACE = 0.48;
  const walkers: { f: Fig; z0: number; k: number }[] = [];
  const jackets = ['#FF698F', '#3d5a80', '#FFFFFF', '#F8BB3D', '#AC78BA', '#36AEBF', '#DFEEA5', '#6C6E68'];
  for (let k = 0; k < 12; k++) {
    const z0 = 12 - k * 2.6;
    const x = k % 3 === 0 ? LANE.still : k % 2 ? LANE.down : LANE.up;
    const f = person(scene, jackets[k % 8], k % 4 === 0 ? '#F2CD37' : null, k % 2 ? '#3d5a80' : '#3a3530', x, 0.66, z0, k % 3 === 0 ? Math.PI / 2 : k % 2 ? Math.PI : 0);
    walkers.push({ f, z0, k });
  }

  // Boats on the Huangpu: a cruiser strung with lights, a barge, a ferry.
  const boats: { g: Group; z0: number; v: number; x: number }[] = [];
  const bulbs: Mesh[] = [];
  /** A pointed bow on the +z end of a hull `w` wide whose end is at `z`. */
  const bow = (w: number, z: number, h: number, color: string) => {
    const r = w / Math.sqrt(3);
    return mesh(new CylinderGeometry(r, r, h, 3), plastic(color), 0, -0.2 + h / 2, z + r / 2);
  };
  const mkBoat = (len: number, hull: string, deck: string, lights: boolean) => {
    const g = new Group();
    g.add(box(1.6, 0.6, len, hull, 0, -0.2, 0), bow(1.6, len / 2, 0.6, hull), box(1.3, 0.7, len * 0.55, deck, 0, 0.4, 0), box(1.4, 0.12, len * 0.6, '#FF698F', 0, 1.1, 0));
    const pane = new Panes().grid(0.67, 0.55, -len * 0.22, Math.PI / 2, Math.floor(len * 0.8), 1, -0.5, 1, 0.24, 0.3);
    const pm = pane.build(glow('#4a5578'));
    g.add(pm);
    bulbs.push(pm);
    if (lights) {
      for (let i = 0; i < 8; i++) {
        const b = mesh(new SphereGeometry(0.08, 6, 6), glow('#4a5578'), 0.7, 1.4, -len / 2 + (i * len) / 7);
        g.add(b);
        bulbs.push(b);
      }
    }
    scene.add(solid(g, 'boat', -0.8, 0.8, -len / 2, len / 2 + 0.92, -0.2, 1.3));
    return g;
  };
  boats.push({ g: mkBoat(4.5, '#FFFFFF', '#E4ADC8', true), z0: 4, v: -1.4, x: -3 });
  boats.push({ g: mkBoat(6, '#AA7D55', '#E4CD9E', false), z0: -26, v: 0.9, x: 1.5 });
  boats.push({ g: mkBoat(3.6, '#F8BB3D', '#FFFFFF', true), z0: -6, v: -0.7, x: -0.5 });

  // Container barges working up and down the river, a ferry crossing it.
  const boxColors = ['#FF698F', '#36AEBF', '#F8BB3D', '#A0BCAC', '#6074A1', '#E4ADC8'];
  for (const [k, [x, z0, v]] of ([[3.4, -40, 0.8], [-5.6, -10, -0.55]] as [number, number, number][]).entries()) {
    // Built bow to +z, the wheelhouse aft; turned to face the way it goes.
    const g = new Group();
    g.add(box(2.0, 0.6, 7.6, '#6C6E68', 0, -0.25, 0), bow(2.0, 3.8, 0.6, '#6C6E68'), box(1.6, 1.0, 1.2, '#FFFFFF', 0, 0.35, -3.0), box(1.0, 0.3, 0.9, '#A0A5A9', 0, 1.35, -3.0));
    for (let i = 0; i < 4; i++) for (const cx of [-0.42, 0.42]) for (let j = 0; j < 1 + ((i + k) % 2); j++) g.add(box(0.8, 0.56, 1.1, boxColors[(i * 3 + j + k + (cx > 0 ? 1 : 0)) % 6], cx, 0.35 + j * 0.58, -1.6 + i * 1.2));
    scene.add(solid(g, 'barge', -1.0, 1.0, -3.8, 4.95, -0.25, 1.7));
    boats.push({ g, z0, v, x });
  }
  for (const b of boats) b.g.rotation.y = b.v < 0 ? Math.PI : 0;
  const ferry = mkBoat(3.0, '#36AEBF', '#FFFFFF', true);
  ferry.rotation.y = Math.PI / 2;

  // A cable-stayed bridge downriver, its traffic streaming across.
  const BZ = -52;
  scene.add(box(56, 0.45, 2.6, '#FFFFFF', 0, 3.6, BZ), box(56, 0.3, 0.12, '#FF698F', 0, 4.05, BZ + 1.25), box(56, 0.3, 0.12, '#FF698F', 0, 4.05, BZ - 1.25));
  const stays: number[] = [];
  for (const x of [-6, 3]) {
    for (const s of [-1, 1]) scene.add(box(0.5, 10.5, 0.5, '#E4E4E4', x, 0.2, BZ + s * 1.1));
    scene.add(box(0.5, 0.5, 2.7, '#E4E4E4', x, 10.3, BZ));
    for (let k = 1; k <= 5; k++) for (const d of [-1, 1]) for (const s of [-1, 1]) stays.push(x, 10.2, BZ + s * 1.1, x + d * k * 1.7, 4.1, BZ + s * 1.2);
  }
  const stayGeo = new BufferGeometry();
  stayGeo.setAttribute('position', new BufferAttribute(new Float32Array(stays), 3));
  scene.add(new LineSegments(stayGeo, new LineBasicMaterial({ color: '#E4E4E4', transparent: true, opacity: 0.8 })));
  const NC = 36;
  const carBodies = new InstancedMesh(new BoxGeometry(0.9, 0.34, 0.46).translate(0, 0.17, 0), new MeshStandardMaterial({ roughness: 0.35 }), NC);
  const headM = glow('#4a5578');
  const tailM = glow('#4a5578');
  const heads = new InstancedMesh(new BoxGeometry(0.04, 0.1, 0.38), headM, NC);
  const tails = new InstancedMesh(new BoxGeometry(0.04, 0.1, 0.38), tailM, NC);
  const cc = new Color();
  const carCols = ['#FFFFFF', '#A0A5A9', '#FF698F', '#9FC3E9', '#3a3530', '#F2CD37'];
  for (let i = 0; i < NC; i++) carBodies.setColorAt(i, cc.set(pastel(carCols[i % 6])));
  for (const m of [carBodies, heads, tails]) m.frustumCulled = false;
  scene.add(carBodies, heads, tails);
  const carM = new Matrix4();

  // The Expo 2010 China Pavilion: the red "Crown of the East" on its four piers.
  const expo = new Group();
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) expo.add(box(1.0, 4, 1.0, '#c8102e', x, 0, z));
  for (let k = 0; k < 5; k++) {
    const w = 3.6 + k * 0.7;
    expo.add(box(w, 0.56, w, '#c8102e', 0, 4 + k * 0.6, 0), box(w + 0.06, 0.05, w + 0.06, '#3a3530', 0, 4.56 + k * 0.6, 0));
  }
  expo.add(studsOn(16, 16, 7.0, plastic('#c8102e')));
  expo.position.set(11.2, 0.5, 14.5);
  expo.scale.setScalar(0.62);
  scene.add(expo);

  // Tower cranes on the construction tops, their warning lamps blinking.
  const cranes: { jib: Group; lamp: Mesh; k: number }[] = [];
  for (const [k, [x, y, z, h]] of ([[24, 18.5, -14, 4], [10, 20.5, -36, 4.5], [26, 13.5, -26, 3.5]] as [number, number, number, number][]).entries()) {
    const g = new Group();
    g.position.set(x, y, z);
    g.add(box(0.4, h, 0.4, '#F2CD37', 0, 0, 0));
    const jibG = new Group();
    jibG.position.y = h;
    jibG.add(box(7, 0.3, 0.3, '#F2CD37', 2.0, 0, 0), box(0.8, 0.7, 0.7, '#6C6E68', -1.7, -0.35, 0), box(0.5, 0.5, 0.5, '#FFFFFF', 0.1, -0.55, 0.42), box(0.14, 1.2, 0.14, '#F2CD37', 0, 0.3, 0));
    jibG.add(box(0.03, 2.4, 0.03, '#3a3a3c', 4.2, -2.4, 0), box(0.3, 0.3, 0.3, '#3a3a3c', 4.2, -2.7, 0));
    const lampM = mesh(new SphereGeometry(0.13, 8, 6), glow('#FF698F'), 5.5, 0.3, 0);
    jibG.add(lampM);
    jibG.rotation.y = k * 2.1;
    g.add(jibG);
    scene.add(g);
    cranes.push({ jib: jibG, lamp: lampM, k });
  }

  // Rooftop screens by the river, cycling colours after dark.
  const signs: MeshBasicMaterial[] = [];
  for (const [x, z, , d, h] of blocks.slice(0, 3)) {
    const m = glow('#4a5578');
    signs.push(m);
    const s = new Group();
    s.add(box(0.12, 0.6, 0.12, '#6C6E68', -1, 0, 0), box(0.12, 0.6, 0.12, '#6C6E68', 1, 0, 0), box(2.6, 1.4, 0.1, m, 0, 0.6, 0));
    s.position.set(x, h + 0.5, z + d / 2 - 0.3);
    s.rotation.y = -0.3;
    scene.add(s);
  }
  const neon = ['#FF698F', '#36AEBF', '#F2CD37', '#AC78BA', '#DFEEA5'].map((c) => new Color(c));

  // The national flag over the Bund.
  const cnFlag = bands(['#c8102e'], 1.4, 0.92);
  cnFlag.add(box(0.22, 0.22, 0.08, '#F2CD37', 0.3, -0.3, 0), box(0.08, 0.08, 0.08, '#F2CD37', 0.6, -0.16, 0), box(0.08, 0.08, 0.08, '#F2CD37', 0.62, -0.42, 0));
  const cnPole = flagPole(cnFlag, 2.6);
  cnPole.position.set(-13, 6.8, 8);
  scene.add(cnPole);

  // More strollers on the promenade, and tourists photographing Pudong.
  const strollers: { f: Fig; z0: number; k: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const z0 = 13 - k * 3.4 - 1.3 + (k % 2 ? 0 : 1.0);
    const f = person(scene, jackets[(k + 3) % 8], k % 5 === 2 ? '#FFFFFF' : null, k % 2 ? '#3a3530' : '#6074A1', k % 2 ? LANE.down : LANE.up, 0.66, z0, k % 2 ? Math.PI : 0);
    strollers.push({ f, z0, k });
  }
  const tourists: { f: Fig; flash: Mesh; k: number }[] = [];
  for (const [k, z] of [7.4, 1.6, -4.2, -10.0].entries()) {
    const f = person(scene, jackets[(k + 5) % 8], k % 2 ? '#F2CD37' : null, '#3d5a80', -8.55, 0.66, z, Math.PI / 2);
    f.right.add(box(0.2, 0.14, 0.12, '#3a3530', 0.07, -0.45, 0.1));
    f.right.rotation.x = f.left.rotation.x = -1.5;
    const flash = mesh(new SphereGeometry(0.14, 8, 6), glow('#FFFFFF'), 0.07, -0.47, 0.2);
    flash.visible = false;
    f.right.add(flash);
    tourists.push({ f, flash, k });
  }

  lit.forEach((p, k) => scene.add(p.build(litMats[k])));
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const pinkC = new Color('#ff7fb8');
  return {
    scene,
    camera,
    duration: 8,
    exposure: () => 1.15,
    update(t) {
      river.update(t);
      // Lights come on in a wave, tower by tower; the Pearl glows pink.
      litMats.forEach((m, k) => m.color.copy(off).lerp(on, smooth(2.0 + k * 0.45, 2.6 + k * 0.45, t)));
      const night = smooth(1.6, 6.0, t);
      pearlPink.emissiveIntensity = 0.45 * smooth(3.0, 4.0, t) * (0.9 + 0.1 * Math.sin(t * 4));
      pearlGlow.intensity = 30 * smooth(3.0, 4.0, t);
      pearlBands.forEach((b, k) => (b.material as MeshBasicMaterial).color.copy(off).lerp(pinkC, smooth(2.8 + k * 0.3, 3.3 + k * 0.3, t)));
      (jinCrown.material as MeshStandardMaterial).emissiveIntensity = 0.8 * smooth(4.0, 4.6, t);
      (bundLitMesh.material as MeshBasicMaterial).color.copy(off).lerp(on, smooth(1.6, 2.4, t));
      lamps.forEach((l, k) => (l.material as MeshBasicMaterial).color.copy(off).lerp(on, smooth(1.2 + k * 0.1, 1.6 + k * 0.1, t)));
      bulbs.forEach((b) => ((b.material as MeshBasicMaterial).color.copy(off).lerp(on, smooth(2.2, 2.8, t))));
      sun.intensity = 1.3 * (1 - 0.6 * night);
      for (const b of boats) {
        // Bow first along its lane, a gentle roll.
        const z = b.z0 + b.v * t;
        b.g.position.set(b.x, river.height(b.x, z, t) * 0.5 + 0.1, z);
        b.g.rotation.z = Math.sin(t * 1.3 + b.z0) * 0.02;
      }
      for (const { f, z0, k } of walkers) {
        if (k % 3 === 0) continue;
        f.group.position.z = z0 + (k % 2 ? -1 : 1) * PACE * t;
        f.group.position.y = 0.66 + walk(f, PACE * t, k);
      }
      jib.rotation.y = 0.4 * Math.sin(t * 0.4);
      // The bridge traffic: two streams, headlamps and tail lights after dusk.
      // Each lane at one steady speed, cars evenly spaced, so none drives through another.
      for (let i = 0; i < NC; i++) {
        const dir = i % 2 ? 1 : -1;
        const x = (((((Math.floor(i / 2) * 56) / (NC / 2) + t * (dir > 0 ? 3.6 : 3.2)) % 56) + 56) % 56) * dir - dir * 28;
        const z = BZ + (dir > 0 ? 0.55 : -0.55);
        carBodies.setMatrixAt(i, carM.makeTranslation(x, 3.83, z));
        heads.setMatrixAt(i, carM.makeTranslation(x + dir * 0.46, 4.05, z));
        tails.setMatrixAt(i, carM.makeTranslation(x - dir * 0.46, 4.05, z));
      }
      carBodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
      headM.color.copy(off).lerp(on, smooth(1.8, 2.6, t));
      tailM.color.copy(off).lerp(pinkC, smooth(1.8, 2.6, t));
      for (const { jib: j, lamp: l, k } of cranes) {
        j.rotation.y = k * 2.1 + 0.5 * Math.sin(t * 0.35 + k);
        l.visible = Math.sin(t * 4 + k * 2) > 0;
      }
      // The ferry crosses bow first and is still short of the far bank at the end.
      ferry.position.set(-6 + 1.1 * t, river.height(-6 + 1.1 * t, 12, t) * 0.5 + 0.1, 12);
      signs.forEach((m, k) => m.color.copy(off).lerp(neon[(((Math.floor(t * 1.4) + k * 2) % neon.length) + neon.length) % neon.length], smooth(2.4, 3.0, t)));
      cnPole.children[2].rotation.y = Math.sin(t * 2.6) * 0.25;
      for (const { f, z0, k } of strollers) {
        f.group.position.z = z0 + (k % 2 ? -1 : 1) * PACE * t;
        f.group.position.y = 0.66 + walk(f, PACE * t, k + 1);
      }
      for (const { flash, k } of tourists) flash.visible = Math.sin(t * 2.3 + k * 1.9) > 0.97;
      const c = smooth(0, 8, t);
      camera.position.set(-4 + 3 * c, 8 + 1.5 * c, 46 - 6 * c);
      camera.lookAt(8 + 1 * c, 13 + 0.5 * c, -14);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^watt.s steam engine$/i, build: wattEngine, caption: 'Glasgow · 1769' },
  { test: /^french revolution$/i, build: bastille, caption: 'The Bastille, Paris · 14 July 1789' },
  { test: /^waterloo$/i, build: waterloo, caption: 'Waterloo · 18 June 1815' },
  { test: /^german unification$/i, build: hallOfMirrors, caption: 'The Hall of Mirrors, Versailles · 18 January 1871' },
  { test: /^wall street crash$/i, build: wallStreet, caption: 'The New York Stock Exchange · October 1929' },
  { test: /^(the )?fall of the berlin wall$/i, build: berlinWall, caption: 'The Brandenburg Gate, Berlin · 9 November 1989' },
  { test: /^china becomes the second-largest economy$/i, build: shanghai, caption: 'Pudong, Shanghai · 2010' },
];
