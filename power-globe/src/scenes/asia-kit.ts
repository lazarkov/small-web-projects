import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';

import { brick, figure, mesh, PLATE, plastic, softDot, STUD, studTexture } from './kit';

/**
 * Shared bricks for the India and China scenes (india-scenes.ts,
 * china-scenes.ts): light, boxes and slabs, walking minifigures, flags,
 * domes, curved roofs, camels, elephants, fireworks. Not a scene file itself.
 */

export function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2', reach = 40) {
  scene.add(new HemisphereLight(skyC, groundC, hemi));
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -reach;
  c.right = c.top = reach;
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

/** A big slab whose top is studded (floors, platforms, terraces), base at `y`. */
export function slab(w: number, d: number, h: number, color: string, x = 0, y = 0, z = 0): Mesh {
  const side = plastic(color);
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.35 });
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A dome (an onion if `onion`), radius `r`, its base at `y`, with a finial. */
export function dome(r: number, m: Mat, x = 0, y = 0, z = 0, onion = false, finial: Mat = '#F2CD37'): Group {
  const g = new Group();
  const geo = new SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  if (onion) {
    const p = geo.attributes.position as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i) / r; // 0 at the base, 1 at the top
      const bulge = 1 + 0.22 * Math.sin(yy * Math.PI * 0.9) - 0.55 * Math.max(0, yy - 0.7) / 0.3;
      p.setX(i, p.getX(i) * bulge);
      p.setZ(i, p.getZ(i) * bulge);
      p.setY(i, p.getY(i) * 1.35);
    }
    geo.computeVertexNormals();
  }
  g.add(mesh(geo, asMat(m)));
  const top = r * (onion ? 1.35 : 1);
  g.add(round(r * 0.05, r * 0.5, finial, 0, top - 0.02, 0, 8), mesh(new SphereGeometry(r * 0.08, 10, 8), asMat(finial), 0, top + r * 0.28));
  g.position.set(x, y, z);
  return g;
}

/** A Chinese hip roof: a tiled slab whose eaves curl up at the corners, `w` x `d`, base at y. */
export function curvedRoof(w: number, d: number, h: number, m: Mat, x = 0, y = 0, z = 0, ridge: Mat = '#3a3530'): Group {
  const g = new Group();
  const geo = new BoxGeometry(w, h, d, 12, 1, 8);
  const p = geo.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2);
    const v = p.getZ(i) / (d / 2);
    const top = p.getY(i) > 0;
    const edge = Math.max(Math.abs(u), Math.abs(v));
    // The top pinches toward a ridge; the eaves droop then lift at the corners.
    if (top) {
      p.setZ(i, p.getZ(i) * 0.12);
      p.setX(i, p.getX(i) * 0.78);
    }
    const corner = Math.pow(Math.abs(u * v), 2);
    p.setY(i, p.getY(i) + (top ? 0 : -h * 0.1 * (1 - edge)) + corner * h * 0.45);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, asMat(m), 0, h / 2, 0));
  g.add(box(w * 0.8, h * 0.18, h * 0.2, ridge, 0, h, 0));
  g.position.set(x, y, z);
  return g;
}

/** Many small panes (windows, tiles, lights) as one instanced mesh. */
export class Panes {
  private list: Matrix4[] = [];
  private q = new Quaternion();
  add(x: number, y: number, z: number, w: number, h: number, ry = 0, d = 0.06): this {
    this.q.setFromEuler(new Euler(0, ry, 0));
    this.list.push(new Matrix4().compose(new Vector3(x, y, z), this.q.clone(), new Vector3(w, h, d)));
    return this;
  }
  get count() {
    return this.list.length;
  }
  build(mat: Material): InstancedMesh {
    const inst = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, Math.max(1, this.list.length));
    this.list.forEach((m, k) => inst.setMatrixAt(k, m));
    inst.count = this.list.length;
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  }
}

/** Mark an object's footprint, for the dev-time no-clipping check (see nations-scenes.ts). Changes nothing on screen. */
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

/** Give a minifig hips: its two legs re-hung from pivots so they can swing. */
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

const LEG = 0.52;
/** Legs swing from the hips keyed to the distance covered, so feet don't skate. Returns the drop for the forward foot. */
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

/** Put a walker on a path (x, z at time t), facing the way it goes, back to `rest` when it stands. */
export function follow(f: Fig, path: (t: number) => [number, number], t: number, rest: number, y = 0, k = 0, arms = true): number {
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

export function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  solid(f.group, 'figure', -0.22, 0.22, -0.14, 0.14, 0, 1.7);
  return f;
}

/** Hair or a cap on a bare-headed minifig: `kind` 'hair', 'bun', 'turban', 'cap', 'topi' (a Gandhi cap), 'helmet', 'conical'. */
export function headwear(f: Fig, kind: 'hair' | 'bun' | 'turban' | 'cap' | 'topi' | 'helmet' | 'conical' | 'veil', color: string): void {
  const m = plastic(color);
  const g = f.group;
  if (kind === 'hair') g.add(mesh(new SphereGeometry(0.165, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.43, -0.01));
  if (kind === 'bun') g.add(mesh(new SphereGeometry(0.165, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.43, -0.01), mesh(new SphereGeometry(0.08, 10, 8), m, 0, 1.6, -0.1));
  if (kind === 'turban') {
    const t = mesh(new SphereGeometry(0.19, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.8), m, 0, 1.42, 0);
    t.scale.set(1, 0.9, 1);
    g.add(t);
  }
  if (kind === 'cap') g.add(round(0.165, 0.1, m, 0, 1.46, 0), box(0.2, 0.03, 0.14, m, 0, 1.47, 0.16));
  if (kind === 'topi') {
    const c = box(0.3, 0.12, 0.2, m, 0, 1.47, 0);
    g.add(c, box(0.04, 0.06, 0.2, m, 0, 1.58, 0));
  }
  if (kind === 'helmet') g.add(mesh(new SphereGeometry(0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.44, 0), round(0.22, 0.03, m, 0, 1.44, 0));
  if (kind === 'conical') g.add(mesh(new ConeGeometry(0.34, 0.22, 18), m, 0, 1.6, 0));
  if (kind === 'veil') g.add(mesh(new SphereGeometry(0.18, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.6), m, 0, 1.4, -0.01), box(0.36, 0.5, 0.06, m, 0, 1.0, -0.14));
}

/** A robe or long skirt over a minifig's legs (a sari, a scholar's gown, a dhoti). */
export function robe(f: Fig, color: string, long = true): void {
  const h = long ? 0.6 : 0.36;
  const geo = new CylinderGeometry(0.22, 0.27, h, 12);
  f.group.add(mesh(geo, plastic(color), 0, (long ? 0.02 : 0.26) + h / 2, 0));
}

/** A point at a minifig's hand, for things held there. */
export function handPoint(f: Fig, side: 'left' | 'right' = 'right'): Object3D {
  const o = new Object3D();
  o.position.set(side === 'right' ? 0.07 : -0.07, -0.4, 0.04);
  f[side].add(o);
  return o;
}

/** A flag of horizontal stripes, hoist at x = 0, top edge at y = 0. */
export function bands(colors: string[], w = 1.8, h = 1.2): Group {
  const g = new Group();
  const bh = h / colors.length;
  colors.forEach((c, k) => g.add(mesh(new BoxGeometry(w, bh, 0.06), plastic(c), w / 2, -bh * (k + 0.5))));
  return g;
}

/** A flag on a pole, the pole's foot at the group's origin; the flag is `children[2]`. */
export function flagPole(f: Group, h: number, poleColor = '#d6d6d6'): Group {
  const g = new Group();
  g.add(round(0.05, h, poleColor, 0, 0, 0, 8));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#f2cd37'), 0, h + 0.05));
  f.position.set(0.05, h - 0.05, 0);
  g.add(f);
  return g;
}

/** A brick tree: a trunk and stacked green bricks. */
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

/** A palm: a leaning trunk of round bricks and drooping frond plates. */
export function palm(height = 4, seed = 0): Group {
  const g = new Group();
  const lean = 0.12 * Math.sin(seed * 3.1);
  const n = Math.round(height / 0.4);
  for (let k = 0; k < n; k++) g.add(round(0.17 - k * 0.004, 0.38, k % 2 ? '#AA7D55' : '#8a5a32', lean * k * 0.4, k * 0.4, 0, 10));
  const top = new Group();
  top.position.set(lean * n * 0.4, n * 0.4, 0);
  for (let k = 0; k < 7; k++) {
    const p = new Group();
    p.rotation.y = (k / 7) * Math.PI * 2 + seed;
    const frond = box(0.3, 0.05, 1.7, k % 2 ? '#4b8a3c' : '#5a9a44', 0, 0, 0.85);
    frond.rotation.x = 0.45;
    p.add(frond);
    top.add(p);
  }
  g.add(top);
  return solid(g, 'palm', -0.4, 0.4, -0.4, 0.4, 0, height + 0.5);
}

/** A brick camel facing +z, with legs to walk, a head to nod, and a load on its hump. */
export function camel(coat = '#E4CD9E', load = '#FF698F') {
  const g = new Group();
  const c = plastic(coat);
  g.add(box(0.56, 0.55, 1.5, c, 0, 1.25, 0));
  g.add(mesh(new SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 1.78, -0.05));
  // Bales slung either side of the hump.
  g.add(box(0.32, 0.5, 0.7, load, -0.45, 1.25, -0.05), box(0.32, 0.5, 0.7, load, 0.45, 1.25, -0.05), box(1.2, 0.08, 0.5, '#AC78BA', 0, 2.05, -0.05));
  const neck = new Group();
  neck.position.set(0, 1.6, 0.72);
  const n = box(0.26, 0.9, 0.3, c, 0, 0, 0);
  n.rotation.x = 0.7;
  neck.add(n);
  const head = new Group();
  head.position.set(0, 0.68, 0.62);
  head.add(box(0.28, 0.28, 0.6, c, 0, -0.1, 0.15), box(0.06, 0.12, 0.08, c, -0.1, 0.18, -0.08), box(0.06, 0.12, 0.08, c, 0.1, 0.18, -0.08));
  neck.add(head);
  g.add(neck);
  const legs: Group[] = [];
  for (const [x, z] of [[-0.17, 0.55], [0.17, 0.55], [-0.17, -0.55], [0.17, -0.55]]) {
    const p = new Group();
    p.position.set(x, 1.3, z);
    p.add(box(0.15, 1.25, 0.17, c, 0, -1.3, 0), box(0.2, 0.08, 0.24, '#AA7D55', 0, -1.3, 0.02));
    g.add(p);
    legs.push(p);
  }
  solid(g, 'camel', -0.62, 0.62, -0.8, 1.6, 0, 2.4);
  return { group: g, legs, neck, head };
}

/** A camel's walk: pace (both legs on one side together), keyed to distance. */
export function amble(c: { legs: Group[]; neck: Group }, dist: number, k = 0, amp = 0.32): void {
  const a = Math.sin(dist * 2.4 + k) * amp;
  c.legs[0].rotation.x = a;
  c.legs[2].rotation.x = a;
  c.legs[1].rotation.x = -a;
  c.legs[3].rotation.x = -a;
  c.neck.rotation.x = Math.sin(dist * 4.8 + k) * 0.06;
}

/** A brick elephant facing +z, with a swinging trunk, ears that flap, and a howdah seat at `seat`. */
export function elephant(coat = '#A0A5A9', cloth = '#FF698F') {
  const g = new Group();
  const c = plastic(coat);
  g.add(box(1.3, 1.25, 2.1, c, 0, 1.1, 0));
  g.add(box(1.36, 0.5, 1.3, cloth, 0, 1.95, -0.1), box(1.4, 0.06, 1.34, '#F2CD37', 0, 1.95, -0.1));
  const head = new Group();
  head.position.set(0, 2.0, 1.1);
  head.add(box(1.0, 1.0, 0.8, c, 0, -0.55, 0.2));
  const ears = [-1, 1].map((s) => {
    const e = new Group();
    e.position.set(s * 0.5, -0.1, 0.1);
    e.add(box(0.08, 0.9, 0.7, c, s * 0.04, -0.6, -0.3));
    head.add(e);
    return e;
  });
  const trunk = new Group();
  trunk.position.set(0, -0.8, 0.55);
  let seg: Group = trunk;
  for (let k = 0; k < 4; k++) {
    const s = new Group();
    s.add(round(0.17 - k * 0.025, 0.36, c, 0, -0.36, 0, 10));
    if (k > 0) s.position.y = -0.34;
    seg.add(s);
    seg = s;
  }
  head.add(trunk);
  for (const x of [-0.3, 0.3]) head.add(mesh(new ConeGeometry(0.06, 0.45, 8), plastic('#FFFFFF'), x, -0.95, 0.55).rotateX(2.2));
  g.add(head);
  const legs: Group[] = [];
  for (const [x, z] of [[-0.42, 0.7], [0.42, 0.7], [-0.42, -0.7], [0.42, -0.7]]) {
    const p = new Group();
    p.position.set(x, 1.2, z);
    p.add(round(0.24, 1.2, c, 0, -1.2, 0, 12));
    g.add(p);
    legs.push(p);
  }
  g.add(box(0.08, 0.6, 0.08, c, 0, 1.4, -1.1).rotateX(-0.3));
  solid(g, 'elephant', -0.75, 0.75, -1.15, 2.0, 0, 3.0);
  return { group: g, legs, trunk, ears, seat: 2.01 };
}

/** Fireworks: particles burst out in a sphere, slow, droop and fade. */
export function fireworks(count: number, size = 0.45) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3).fill(-999);
  const col = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  const points = new Points(geo, new PointsMaterial({ size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }));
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

export const glow = (color: string, extra: object = {}) => new MeshBasicMaterial({ color, ...extra });
export const gold = () => new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.4 });

/** A camera path through keyframes [t, pos, target], eased between them. */
export function camPath(keys: [number, [number, number, number], [number, number, number]][]) {
  const p = new Vector3();
  const q = new Vector3();
  return (camera: { position: Vector3; lookAt: (v: Vector3) => void }, t: number) => {
    let k = 0;
    while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
    const [t0, p0, l0] = keys[k];
    const [t1, p1, l1] = keys[Math.min(k + 1, keys.length - 1)];
    const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
    const s = u * u * (3 - 2 * u);
    p.set(p0[0] + (p1[0] - p0[0]) * s, p0[1] + (p1[1] - p0[1]) * s, p0[2] + (p1[2] - p0[2]) * s);
    q.set(l0[0] + (l1[0] - l0[0]) * s, l0[1] + (l1[1] - l0[1]) * s, l0[2] + (l1[2] - l0[2]) * s);
    camera.position.copy(p);
    camera.lookAt(q);
  };
}
