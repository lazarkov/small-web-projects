import {
  BoxGeometry,
  CanvasTexture,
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
  Quaternion,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

import { baseplate, brick, figure, mesh, plastic, PLATE, sky, smoke, smooth, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The History of Italy in toy bricks: Brunelleschi's dome consecrated, the
 * Sistine ceiling unveiled, Galileo's moons of Jupiter, Garibaldi's Thousand
 * landing at Marsala, the little cars of the economic miracle, and Abebe
 * Bikila running barefoot to the Arch of Constantine.
 */

// ------------------------------------------------------------------ helpers

function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
  scene.add(new HemisphereLight(skyC, groundC, hemi));
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -45;
  c.right = c.top = 45;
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

/** A big slab whose top is studded (floors, platforms), base at `y`. */
function slab(w: number, d: number, h: number, color: string, x = 0, y = 0, z = 0): Mesh {
  const side = plastic(color);
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.35 });
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Terracotta: the red-orange of Florentine roof tiles and brick (LEGO Dark Orange). */
const terracotta = () => new MeshStandardMaterial({ color: '#A95500', roughness: 0.32 });
const glow = (color: string, extra: object = {}) => new MeshBasicMaterial({ color, ...extra });

/**
 * Mark an object's footprint, a box in its own frame, so a dev-time check can
 * make sure nothing walks or drives through anything else. Changes nothing on screen.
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

/** Give a minifig hips: its two legs re-hung from pivots so they can swing. */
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
 * A minifig walking (or running, with a bigger `amp`): legs swing from the
 * hips keyed to the distance covered so the feet don't skate. Returns how far
 * to lower the figure so the forward foot stays on the ground.
 */
function walk(f: Fig, dist: number, k = 0, amp = 0.42, arms = true): number {
  const [l, r] = hips(f);
  const step = 2 * LEG * Math.sin(Math.max(0.2, amp));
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

/** Put a walker on a path `(t) => [x, z]`, turned the way it goes (to `rest` when it stands). */
function follow(f: Fig, path: (t: number) => [number, number], t: number, rest: number, y = 0, k = 0, arms = false, amp = 0.42): number {
  const [x, z] = path(t);
  const [px, pz] = path(t - 0.06);
  const v = Math.hypot(x - px, z - pz) / 0.06;
  const pace = Math.min(1, v / 0.5);
  f.group.rotation.y = v > 0.02 ? turn(rest, Math.atan2(x - px, z - pz), pace) : rest;
  const d = (f.group.userData.dist ?? 0) + Math.hypot(x - f.group.position.x, z - f.group.position.z) * (f.group.userData.placed ? 1 : 0);
  f.group.userData.dist = d;
  f.group.userData.placed = true;
  f.group.position.set(x, y + walk(f, d, k, amp * pace, arms), z);
  return v;
}

function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  solid(f.group, 'figure', -0.22, 0.22, -0.14, 0.14, 0, 1.7);
  return f;
}

/** Something held in a minifig's hand (a flag, a torch, a pole). */
function inHand<T extends Object3D>(f: Fig, o: T, side: 'left' | 'right' = 'right'): T {
  o.position.set(side === 'right' ? 0.07 : -0.07, -0.4, 0.05);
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

/** A flag on a pole, the pole's foot at the group's origin; the flag is `children[2]`. */
function flagPole(f: Group, h: number, poleColor = '#d6d6d6'): Group {
  const g = new Group();
  g.add(round(0.05, h, poleColor, 0, 0, 0, 8));
  g.add(mesh(new SphereGeometry(0.09, 10, 8), plastic('#f2cd37'), 0, h + 0.05));
  f.position.set(0.05, h - 0.05, 0);
  g.add(f);
  return g;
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

/** An Italian stone pine: a tall bare trunk and a flat, wide umbrella crown. */
function stonePine(h = 5, crown = 2.6): Group {
  const g = new Group();
  const trunk = round(0.22, h, '#AA7D55', 0, 0, 0, 10);
  trunk.rotation.z = 0.05;
  g.add(trunk);
  const greens = ['#A0BCAC', '#4b8a3c', '#A0BCAC'];
  [1, 0.8, 0.5].forEach((s, k) => g.add(round(crown * s, 0.4, greens[k], 0, h - 0.2 + k * 0.36, 0, 14)));
  return solid(g, 'pine', -0.3, 0.3, -0.3, 0.3, 0, h + 1.2);
}

/** A cypress: a tall dark-green spire of stacked round bricks. */
function cypress(h = 4): Group {
  const g = new Group();
  g.add(round(0.12, 0.5, '#5c3a21', 0, 0, 0, 8));
  const n = Math.round(h / 0.5);
  for (let k = 0; k < n; k++) g.add(round(0.55 * (1 - (k / n) * 0.75), 0.5, k % 2 ? '#3e7a35' : '#4b8a3c', 0, 0.4 + k * 0.5, 0, 10));
  return solid(g, 'cypress', -0.6, 0.6, -0.6, 0.6, 0, h + 0.5);
}

/** Many small panes (windows) as one instanced mesh. */
class Panes {
  private list: Matrix4[] = [];
  private q = new Quaternion();
  add(x: number, y: number, z: number, w: number, h: number, ry = 0, d = 0.06): this {
    this.q.setFromEuler(new Euler(0, ry, 0));
    this.list.push(new Matrix4().compose(new Vector3(x, y, z), this.q.clone(), new Vector3(w, h, d)));
    return this;
  }
  build(mat: Material): InstancedMesh {
    const inst = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, Math.max(1, this.list.length));
    this.list.forEach((m, k) => inst.setMatrixAt(k, m));
    inst.count = this.list.length;
    return inst;
  }
}

/** A town house: walls, windows with shutters, a low tiled roof. Front face toward +z. */
function townHouse(w: number, h: number, d: number, wall: string, shutter = '#A0BCAC'): Group {
  const g = new Group();
  g.add(box(w, h, d, wall));
  g.add(roof(w + 0.3, d + 0.4, 0.9, terracotta(), 0, h, 0));
  const win = new Panes();
  const sh = new Panes();
  const cols = Math.max(1, Math.floor(w / 1.3));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < Math.floor((h - 0.6) / 1.5); j++) {
      const x = -w / 2 + (w / cols) * (i + 0.5);
      const y = 1.2 + j * 1.5;
      win.add(x, y, d / 2 + 0.02, 0.42, 0.7);
      sh.add(x - 0.32, y, d / 2 + 0.04, 0.2, 0.74).add(x + 0.32, y, d / 2 + 0.04, 0.2, 0.74);
    }
  }
  g.add(win.build(plastic('#3a3530')), sh.build(plastic(shutter)));
  return solid(g, 'house', -w / 2, w / 2, -d / 2, d / 2, 0, h + 1);
}

const SKIN_TORSOS = ['#3d5a80', '#8c2f2f', '#E4CD9E', '#4f6b3a', '#AA7D55', '#FFFFFF', '#AC78BA', '#6074A1', '#E4ADC8'];

// ---------------------------------------------------------- Brunelleschi's dome

/**
 * Florence, 25 March 1436: Pope Eugene IV walks to the consecration of the
 * cathedral along the raised, cloth-hung gangway the city built for him, the
 * crowd below, the bells of Giotto's tower ringing - and the camera rises to
 * Brunelleschi's finished dome, still waiting for its lantern.
 */
function brunelleschi(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eaf2ff', '#8a7a5a', 1.0, 2.2, [-30, 55, 35]);
  scene.add(baseplate(260, '#E4CD9E'));
  const white = plastic('#FFFFFF');
  const green = plastic('#A0BCAC');
  const pink = plastic('#E4ADC8');
  const tc = terracotta();

  // The cathedral: a nave of white marble banded in green and pink, its long axis along x,
  // the unfinished rough front at x = -8, the octagonal drum and dome over the crossing.
  const duomo = new Group();
  duomo.add(box(22, 9, 13, white, 3, 0, 0));
  for (const z of [-6.52, 6.52]) {
    for (let k = 0; k < 6; k++) duomo.add(box(2.4, 6, 0.06, k % 2 ? pink : green, -5.2 + k * 3.7, 1.5, z));
    duomo.add(box(22, 0.4, 0.1, green, 3, 8.2, z));
  }
  duomo.add(roof(22, 13.4, 3.2, tc, 3, 9, 0));
  // The rough brick front (its marble facade came only in 1887), with a door hung with cloth.
  duomo.add(box(0.6, 12, 13, '#AA7D55', -8.3, 0, 0));
  duomo.add(box(0.1, 3.6, 2.6, '#3a3530', -8.65, 0, 0), box(0.1, 0.4, 3.2, '#FF698F', -8.67, 3.6, 0));
  duomo.add(mesh(new CylinderGeometry(1.2, 1.2, 0.1, 20), plastic('#FFFFFF'), -8.66, 8.6, 0).rotateZ(Math.PI / 2));
  // Transepts and the drum.
  duomo.add(box(8, 8, 22, white, 20, 0, 0));
  duomo.add(roof(8.4, 22.4, 2.4, tc, 20, 8, 0).rotateY(Math.PI / 2));
  const drum = mesh(new CylinderGeometry(7.4, 7.4, 8, 8), white, 20, 12, 0);
  drum.rotation.y = Math.PI / 8;
  duomo.add(drum);
  duomo.add(mesh(new CylinderGeometry(7.6, 7.6, 0.4, 8), green, 20, 10.2, 0).rotateY(Math.PI / 8));
  duomo.add(mesh(new CylinderGeometry(7.6, 7.6, 0.4, 8), green, 20, 15.8, 0).rotateY(Math.PI / 8));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const ring = mesh(new TorusGeometry(0.9, 0.18, 6, 16), green, 20 + Math.cos(a) * 7.0, 13, Math.sin(a) * 7.0);
    ring.rotation.y = -a + Math.PI / 2;
    duomo.add(ring);
  }
  // The dome: courses of terracotta stepping in, on a pointed profile, with white marble ribs.
  const courses = 16;
  const R = 7.1;
  const H = 12;
  for (let i = 0; i < courses; i++) {
    const u = i / courses;
    const r = R * Math.pow(1 - Math.pow(u, 1.7), 0.62) + 0.9 * u;
    const course = mesh(new CylinderGeometry(r, r, H / courses + 0.01, 8), tc, 20, 16 + i * (H / courses) + H / courses / 2, 0);
    course.rotation.y = Math.PI / 8;
    duomo.add(course);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8 + Math.PI / 8;
      const rib = mesh(new BoxGeometry(0.5, H / courses + 0.02, 0.5), white, 20 + Math.cos(a) * r * 0.97, 16 + i * (H / courses) + H / courses / 2, Math.sin(a) * r * 0.97);
      rib.rotation.y = -a;
      duomo.add(rib);
    }
  }
  // The open eye at the top, where the lantern will go (begun in 1446): a white ring and a builders' crane.
  duomo.add(mesh(new CylinderGeometry(1.4, 1.4, 0.5, 8), white, 20, 28.2, 0).rotateY(Math.PI / 8));
  const crane = new Group();
  crane.position.set(20, 28.45, 0);
  crane.add(round(0.12, 2.6, '#5c3a21', 0, 0, 0, 8));
  const jib = new Group();
  jib.position.y = 2.5;
  jib.add(box(3.4, 0.18, 0.18, '#5c3a21', 1.2, 0, 0));
  const rope = round(0.025, 1.6, '#3a3530', 2.7, -1.6, 0, 6);
  const load = box(0.5, 0.4, 0.5, '#FFFFFF', 2.7, -2.0, 0);
  jib.add(rope, load);
  crane.add(jib);
  duomo.add(crane);
  const workers = [-1, 1].map((s) => person(duomo, '#AA7D55', '#E4CD9E', '#6C6E68', 20 + s * 0.9, 28.45, 0.9 * s, s > 0 ? 0 : Math.PI));
  scene.add(solid(duomo, 'cathedral', -8.6, 24, -11, 11, 0, 30));

  // Giotto's bell tower, to the right of the front, its bells swinging.
  const tower = new Group();
  tower.position.set(-4, 0, 11);
  for (let k = 0; k < 6; k++) {
    tower.add(box(3.6, 3.6, 3.6, white, 0, k * 3.6, 0));
    tower.add(box(3.7, 0.3, 3.7, k % 2 ? pink : green, 0, k * 3.6 + 3.3, 0));
  }
  tower.add(box(3.8, 0.4, 3.8, green, 0, 21.6, 0));
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) tower.add(box(0.6, 3.2, 0.6, white, x, 22, z));
  tower.add(box(4.0, 0.6, 4.0, white, 0, 25.2, 0));
  const bell = new Group();
  bell.position.set(0, 24.9, 0);
  bell.add(mesh(new CylinderGeometry(0.4, 0.85, 1.3, 14), plastic('#AA7D55'), 0, -0.9, 0));
  tower.add(bell);
  scene.add(solid(tower, 'bell tower', -1.9, 1.9, -1.9, 1.9, 0, 26));

  // The Baptistery across the square: a white octagon with a low pyramid roof.
  const bapt = new Group();
  bapt.position.set(-22, 0, -12);
  bapt.add(mesh(new CylinderGeometry(5, 5, 8, 8), white, 0, 4, 0).rotateY(Math.PI / 8));
  for (const y of [2.6, 5.4]) bapt.add(mesh(new CylinderGeometry(5.05, 5.05, 0.3, 8), green, 0, y, 0).rotateY(Math.PI / 8));
  bapt.add(mesh(new ConeGeometry(5.3, 2.4, 8), white, 0, 9.2, 0).rotateY(Math.PI / 8));
  scene.add(solid(bapt, 'baptistery', -5, 5, -5, 5, 0, 10));
  // Houses closing the square.
  const houseColors = ['#E4CD9E', '#F6D7B3', '#FFFFFF', '#DFEEA5', '#E4CD9E'];
  for (let k = 0; k < 7; k++) {
    const h = townHouse(5, 6 + (k % 3) * 1.2, 5, houseColors[k % 5]);
    h.position.set(-46 + k * 5.6, 0, 18);
    h.rotation.y = Math.PI;
    scene.add(h);
  }
  for (let k = 0; k < 5; k++) {
    const h = townHouse(5, 6.5 + (k % 2) * 1.4, 5, houseColors[(k + 2) % 5]);
    h.position.set(-50 + k * 5.6, 0, -24);
    scene.add(h);
  }

  // The gangway: planks on posts along z = 0, hung with blue cloth, ending at the cathedral door.
  const WALK_Y = 1.6;
  const gang = new Group();
  gang.add(slab(36, 2.6, 0.2, '#AA7D55', -27, WALK_Y - 0.2, 0));
  for (let x = -44; x <= -10; x += 3) for (const z of [-1.15, 1.15]) gang.add(round(0.12, WALK_Y - 0.2, '#5c3a21', x, 0, z, 8));
  for (const z of [-1.3, 1.3]) {
    gang.add(box(36, 0.08, 0.08, '#5c3a21', -27, WALK_Y + 0.85, z));
    for (let x = -44; x <= -10; x += 3) gang.add(round(0.05, 0.85, '#5c3a21', x, WALK_Y, z, 6));
    // Swags of cloth below the edge, alternating blue and white.
    for (let k = 0; k < 18; k++) gang.add(box(1.9, 0.5, 0.05, k % 2 ? '#FFFFFF' : '#6074A1', -44 + k * 2 + 1, WALK_Y - 0.75, z * 1.02));
  }
  scene.add(solid(gang, 'gangway', -45, -9, -1.3, 1.3, 0, WALK_Y));

  // The procession: crossbearer, clergy in white, cardinals in red, the pope under a canopy carried by four.
  const proc: { f: Fig; x0: number; z: number; k: number }[] = [];
  const mitre = (f: Fig, c: string) => f.group.add(mesh(new ConeGeometry(0.17, 0.42, 4), plastic(c), 0, 1.72, 0).rotateY(Math.PI / 4));
  const order: [string, string | null, number][] = [
    ['#FFFFFF', null, 0], ['#FFFFFF', null, 0.5], ['#FFFFFF', null, -0.5], ['#FF698F', '#FF698F', 0.5], ['#FF698F', '#FF698F', -0.5],
    ['#FF698F', '#FF698F', 0.5], ['#FF698F', '#FF698F', -0.5],
  ];
  order.forEach(([torso, hat, z], k) => {
    const x0 = -26 - Math.floor((k + 1) / 2) * 1.2;
    const f = person(scene, torso, hat, torso, x0, WALK_Y, z, Math.PI / 2);
    if (k === 0) inHand(f, mesh(new BoxGeometry(0.05, 0.7, 0.05), plastic('#f2cd37'), 0, 1.6, 0).add(mesh(new BoxGeometry(0.4, 0.06, 0.06), plastic('#f2cd37'), 0, 0.15, 0)));
    if (k === 0) inHand(f, round(0.03, 1.4, '#f2cd37', 0, 0, 0, 6));
    if (k > 0 && k < 3) mitre(f, '#FFFFFF');
    proc.push({ f, x0, z, k });
  });
  // The pope: white with a gold-trimmed red cope, a tall white mitre, under a gold canopy.
  const popeX0 = -32.4;
  const pope = person(scene, '#FFFFFF', null, '#FFFFFF', popeX0, WALK_Y, 0, Math.PI / 2);
  pope.group.add(box(0.5, 0.58, 0.3, '#FF698F', 0, 0.62, -0.02));
  mitre(pope, '#FFFFFF');
  pope.group.add(box(0.06, 0.4, 0.02, '#F2CD37', 0, 1.6, 0.16));
  proc.push({ f: pope, x0: popeX0, z: 0, k: 9 });
  const canopy = new Group();
  canopy.add(box(1.7, 0.08, 1.7, '#F2CD37', 0, 2.55, 0), box(1.75, 0.25, 0.04, '#FF698F', 0, 2.3, 0.86), box(1.75, 0.25, 0.04, '#FF698F', 0, 2.3, -0.86));
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) canopy.add(round(0.035, 2.4, '#F2CD37', x, 0.2, z, 6));
  scene.add(canopy);
  [[-0.8, -0.95], [0.8, -0.95], [-0.8, 0.95], [0.8, 0.95]].map(([dx, z], k) => {
    const f = person(scene, '#6074A1', '#2b2620', '#FFFFFF', popeX0 + dx, WALK_Y, z, Math.PI / 2);
    f.right.rotation.x = -1.2;
    proc.push({ f, x0: popeX0 + dx, z, k: 10 + k });
  });
  for (let k = 0; k < 4; k++) {
    const x0 = popeX0 - 1.8 - Math.floor(k / 2) * 1.2;
    const f = person(scene, k % 2 ? '#AC78BA' : '#FF698F', k % 2 ? '#AC78BA' : '#FF698F', '#3a3530', x0, WALK_Y, k % 2 ? 0.5 : -0.5, Math.PI / 2);
    proc.push({ f, x0, z: k % 2 ? 0.5 : -0.5, k: 20 + k });
  }

  // The crowd: Florentines on both sides of the gangway, and trumpeters at the door.
  const crowd: { f: Fig; k: number; rest: number }[] = [];
  for (let k = 0; k < 64; k++) {
    const side = k % 2 ? 1 : -1;
    const row = Math.floor(k / 2) % 3;
    const x = -42 + (Math.floor(k / 6) * 3.0) + Math.sin(k * 2.7) * 0.45 + row * 0.9;
    if (x > -11) continue;
    const z = side * (2.6 + row * 1.2 + Math.cos(k * 1.3) * 0.2);
    const rest = side > 0 ? Math.PI : 0;
    const hats = ['#FF698F', null, '#2b2620', '#6074A1', '#F2CD37'];
    const f = person(scene, SKIN_TORSOS[k % SKIN_TORSOS.length], hats[k % 5], k % 3 ? '#3a3530' : '#6074A1', x, 0, z, rest + Math.sin(k) * 0.4);
    crowd.push({ f, k, rest });
  }
  const trumpets = [-1.9, 1.9].map((z) => {
    const f = person(scene, '#FF698F', '#F2CD37', '#FFFFFF', -9.4, WALK_Y, z, -Math.PI / 2 + (z > 0 ? -0.5 : 0.5));
    const tr = mesh(new ConeGeometry(0.12, 1.0, 10), plastic('#F2CD37'), 0, 0, 0);
    tr.rotation.x = Math.PI / 2;
    tr.position.set(0, 1.35, 0.6);
    f.group.add(tr);
    f.right.rotation.x = f.left.rotation.x = -1.5;
    return f;
  });
  // Banners of the city - a red lily on white - on the gangway posts.
  const banners: Group[] = [];
  for (let x = -41; x <= -14; x += 9) {
    for (const z of [-1.35, 1.35]) {
      const flag = new Group();
      flag.add(box(1.1, 1.4, 0.05, '#FFFFFF', 0.55, -1.4, 0));
      flag.add(box(0.2, 0.7, 0.07, '#FF698F', 0.55, -1.05, 0), box(0.6, 0.18, 0.07, '#FF698F', 0.55, -0.85, 0));
      const pole = flagPole(flag, 3.0, '#5c3a21');
      pole.position.set(x, WALK_Y, z);
      pole.rotation.y = z > 0 ? 0 : Math.PI;
      scene.add(pole);
      banners.push(flag);
    }
  }
  for (const [x, z] of [[-48, 9], [-30, 12], [-14, -16], [-36, -16]]) scene.add(cypress(4.5).translateX(x).translateZ(z));

  const petals = spray(220, '#E4ADC8', 0.22);
  const incense = smoke(80, '#ffffff', 1.0);
  scene.add(petals.points, incense.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const SPEED = 0.62;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The procession walks east along the gangway and stops short of the door.
      for (const { f, x0, z, k } of proc) {
        const path = (u: number): [number, number] => [x0 + SPEED * Math.max(0, u - 0.4), z];
        follow(f, path, t, Math.PI / 2, WALK_Y, k, true);
        if (k === 9 || k >= 10) f.right.rotation.x = k === 9 ? -0.6 - 0.25 * Math.sin(t * 1.6) : -1.2;
      }
      const px = pope.group.position.x;
      canopy.position.set(px, WALK_Y, 0);
      for (const { f, k, rest } of crowd) {
        const near = 1 - smooth(4, 10, Math.abs(f.group.position.x - px));
        f.group.rotation.y = rest + Math.sin(k) * 0.4 * (1 - near) + (px - f.group.position.x) * 0.02;
        const wave = Math.max(near, 0.35);
        f.right.rotation.x = -2.6 * wave + 0.25 * Math.sin(t * 5 + k);
        f.left.rotation.x = k % 3 === 0 ? -2.4 * wave + 0.25 * Math.sin(t * 4.3 + k) : 0;
        f.group.position.y = Math.abs(Math.sin(t * 4 + k)) * 0.05 * near;
        if (Math.random() < 0.004 * near) petals.burst(new Vector3(f.group.position.x, 1.8, f.group.position.z * 0.6), 6, 3.5);
      }
      trumpets.forEach((f, k) => (f.group.rotation.x = Math.sin(t * 3 + k) * 0.04));
      banners.forEach((b, k) => (b.rotation.y = Math.sin(t * 2.2 + k * 1.3) * 0.25));
      bell.rotation.x = Math.sin(t * 2.4) * 0.6;
      jib.rotation.y = Math.sin(t * 0.3) * 0.5 - 0.3;
      load.position.y = -2.0 + 0.3 * Math.sin(t * 0.6);
      rope.position.y = load.position.y + 0.4;
      workers.forEach((w, k) => (w.right.rotation.x = -1.2 - 0.6 * Math.sin(t * 2 + k)));
      if (Math.random() < 0.25) incense.emit(new Vector3(proc[1].f.group.position.x + 0.4, WALK_Y + 1.3, 0.7), 1, new Vector3(0, 0.6, 0.1), 0.1);
      petals.update(dt, 0);
      incense.update(dt, 3);
      // Low beside the gangway, then rising and swinging round to the dome.
      const a = smooth(0, 5, t);
      const b = smooth(5, 12, t);
      const camPos = new Vector3(-40 + 10 * a, 3.4 + 1.2 * a, 9 - 1 * a).lerp(new Vector3(-24, 24, -30), b);
      const look = new Vector3(px + 2, WALK_Y + 1.4, 0).lerp(new Vector3(14, 18, 0), b);
      camera.position.copy(camPos);
      camera.lookAt(look);
    },
  };
}

// ------------------------------------------------------ the Sistine Chapel ceiling

/** A canvas texture drawn in code. */
function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A painted figure on the ceiling: a blocky body with a round head, its robe in `robe`. */
function paintFigure(g: CanvasRenderingContext2D, x: number, y: number, s: number, robe: string, lean = 0, reach = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(lean);
  g.fillStyle = robe;
  g.fillRect(-s * 0.35, -s * 0.2, s * 0.7, s * 1.1);
  g.fillStyle = '#e8b98a';
  g.beginPath();
  g.arc(0, -s * 0.45, s * 0.25, 0, Math.PI * 2);
  g.fill();
  g.fillRect(s * 0.3, -s * 0.12, s * 0.5 + reach, s * 0.14);
  g.restore();
}

/**
 * The ceiling as Michelangelo left it, in toy-like simplified paint: a
 * painted stone framework, nine stories down the middle from the Separation
 * of Light to Noah - the Creation of Adam among them - and prophets and sibyls
 * enthroned along the sides. `u` runs across the vault, `v` along it.
 */
function ceilingTexture(): CanvasTexture {
  return painted(1024, 2048, (g) => {
    g.fillStyle = '#efe2c4';
    g.fillRect(0, 0, 1024, 2048);
    // Lunette and spandrel band at each side, then the painted cornice.
    for (const x0 of [0, 824]) {
      g.fillStyle = '#d9c79f';
      g.fillRect(x0, 0, 200, 2048);
      for (let k = 0; k < 6; k++) {
        const y = 110 + k * 320;
        g.fillStyle = '#c9b27f';
        g.fillRect(x0 + 30, y, 140, 220);
        const robes = ['#5a7fb8', '#c0533f', '#6a9a5a', '#d9a03a', '#8a5ab0', '#3f8a8a'];
        paintFigure(g, x0 + 100, y + 120, 90, robes[(k + (x0 ? 3 : 0)) % 6], 0, -30);
      }
    }
    g.fillStyle = '#b89c66';
    g.fillRect(200, 0, 24, 2048);
    g.fillRect(800, 0, 24, 2048);
    // The nine stories, alternately large and small, framed by painted ribs.
    let y = 40;
    const sizes = [200, 240, 200, 240, 200, 240, 200, 240, 200];
    const scenes = ['#9fc3e9', '#c9d9ee', '#9fc3e9', '#e6d3b0', '#c9d9ee', '#9fc3e9', '#dfe8c8', '#9fc3e9', '#e6d3b0'];
    sizes.forEach((h, k) => {
      g.fillStyle = '#8a6d3b';
      g.fillRect(232, y - 10, 560, h + 20);
      g.fillStyle = scenes[k];
      g.fillRect(244, y, 536, h);
      if (k === 3) {
        // The Creation of Adam: Adam reclining on the left, God borne in a red cloak on the right, hands almost touching.
        g.fillStyle = '#7ea05a';
        g.fillRect(244, y + h - 60, 260, 60);
        paintFigure(g, 330, y + h - 70, 80, '#e8b98a', -1.2, 40);
        g.fillStyle = '#c0533f';
        g.beginPath();
        g.ellipse(640, y + 100, 130, 70, 0, 0, Math.PI * 2);
        g.fill();
        paintFigure(g, 600, y + 100, 80, '#f4f1ea', 1.4, 60);
        for (let c = 0; c < 4; c++) paintFigure(g, 660 + c * 22, y + 70 + (c % 2) * 40, 40, '#e8b98a');
      } else {
        const n = 1 + (k % 3);
        for (let c = 0; c < n; c++) paintFigure(g, 360 + c * 150 + (k % 2) * 40, y + h * 0.5, 70 + (k % 2) * 16, ['#c0533f', '#5a7fb8', '#d9a03a', '#f4f1ea'][(k + c) % 4], Math.sin(k + c) * 0.5, 20);
      }
      // The ignudi, seated at the corners of the small panels.
      if (h === 200) for (const x of [262, 762]) paintFigure(g, x, y + 40, 40, '#e8b98a');
      y += h + 26;
    });
  });
}

/**
 * The Sistine Chapel, 31 October 1512: the last of the scaffold still at the
 * altar end, Michelangelo climbing down it, and Pope Julius II and his
 * cardinals walking in beneath the finished ceiling.
 */
function sistine(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 80, 260);
  scene.add(new HemisphereLight('#fff3dc', '#8a6d4a', 1.6));
  const key = new DirectionalLight('#fff1d6', 0.6);
  key.position.set(-10, 30, 6);
  scene.add(key);
  const L = 40;
  const W = 14;
  const WALL = 11;
  // The floor: a studded cream plate with inlaid discs and bands of coloured marble.
  const floor = new Mesh(
    new BoxGeometry(L, 0.2, W),
    new MeshStandardMaterial({
      roughness: 0.4,
      map: painted(1024, 360, (g) => {
        g.fillStyle = '#efe6d6';
        g.fillRect(0, 0, 1024, 360);
        for (let k = 0; k < 10; k++) {
          const x = 50 + k * 102;
          g.fillStyle = k % 2 ? '#a0464a' : '#4f7a5a';
          g.beginPath();
          g.arc(x, 180, 36, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#d9c79f';
          g.lineWidth = 8;
          g.stroke();
        }
        g.fillStyle = '#6074A1';
        g.fillRect(0, 100, 1024, 10);
        g.fillRect(0, 250, 1024, 10);
      }),
    })
  );
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);
  // Walls: painted curtains low down, the fresco cycles of Moses and Christ above, high windows.
  const wallTex = painted(2048, 512, (g) => {
    g.fillStyle = '#e9dcc0';
    g.fillRect(0, 0, 2048, 512);
    for (let k = 0; k < 24; k++) {
      g.fillStyle = k % 2 ? '#d8c7a2' : '#cdb78d';
      g.fillRect(k * 86, 380, 80, 132);
    }
    const tones = ['#9fb7c9', '#c9a27a', '#a6b88a', '#c99a8a', '#b8a6c9', '#d9c07a'];
    for (let k = 0; k < 6; k++) {
      g.fillStyle = '#8a6d3b';
      g.fillRect(30 + k * 336, 170, 300, 190);
      g.fillStyle = tones[k];
      g.fillRect(40 + k * 336, 180, 280, 170);
      for (let c = 0; c < 5; c++) paintFigure(g, 80 + k * 336 + c * 52, 300, 46, ['#c0533f', '#5a7fb8', '#d9a03a', '#f4f1ea', '#6a9a5a'][(k + c) % 5]);
    }
  });
  const wallMat = new MeshStandardMaterial({ map: wallTex, roughness: 0.7 });
  for (const z of [-W / 2, W / 2]) {
    const wall = mesh(new BoxGeometry(L, WALL, 0.6), wallMat, 0, WALL / 2, z + Math.sign(z) * 0.3);
    wall.castShadow = false;
    scene.add(wall);
    // Windows high in the wall, glowing with daylight.
    for (let k = 0; k < 6; k++) scene.add(box(1.6, 3.2, 0.1, glow('#fff6d8'), -16.7 + k * 6.7, WALL - 0.4 - 0.1, z - Math.sign(z) * 0.02).translateY(-1.7 + 0.1));
  }
  // End walls: the altar wall with frescoes of the day (the Last Judgement came in 1536), and the entrance.
  const endTex = painted(512, 512, (g) => {
    g.fillStyle = '#e9dcc0';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#9fb7c9';
    g.fillRect(60, 60, 392, 260);
    for (let c = 0; c < 6; c++) paintFigure(g, 110 + c * 60, 230, 50, ['#c0533f', '#5a7fb8', '#d9a03a', '#f4f1ea'][c % 4]);
  });
  for (const x of [-L / 2, L / 2]) {
    const end = mesh(new BoxGeometry(0.6, WALL + 7, W + 1.2), new MeshStandardMaterial({ map: endTex, roughness: 0.7 }), x + Math.sign(x) * 0.3, (WALL + 7) / 2, 0);
    end.castShadow = false;
    scene.add(end);
  }
  // The vault: a half-cylinder along x, painted inside.
  const vaultGeo = new CylinderGeometry(W / 2, W / 2, L, 48, 1, true, -Math.PI / 2, Math.PI);
  const ceil = ceilingTexture();
  const vault = new Mesh(vaultGeo, new MeshStandardMaterial({ map: ceil, emissive: '#ffffff', emissiveMap: ceil, emissiveIntensity: 0.45, side: DoubleSide, roughness: 0.75 }));
  vault.rotation.z = Math.PI / 2;
  vault.rotation.x = -Math.PI / 2;
  vault.position.set(0, WALL, 0);
  vault.scale.set(1, 1, 0.62);
  scene.add(vault);
  scene.add(box(L, 0.4, 0.5, '#d9c79f', 0, WALL - 0.2, -W / 2 + 0.25), box(L, 0.4, 0.5, '#d9c79f', 0, WALL - 0.2, W / 2 - 0.25));

  // The marble screen across the chapel, with its gate; candelabra on top.
  const screenX = -6;
  for (const s of [-1, 1]) {
    const len = W / 2 - 1.6;
    scene.add(solid(box(0.5, 2.4, len, '#FFFFFF', screenX, 0, s * (1.6 + len / 2)), 'screen', -0.25, 0.25, -len / 2, len / 2, -1.2, 1.2));
    for (let k = 0; k < 3; k++) {
      const z = s * (2.2 + k * 1.8);
      scene.add(round(0.06, 0.6, '#F2CD37', screenX, 2.4, z, 8), box(0.1, 0.18, 0.1, glow('#ffd27a'), screenX, 3.0, z));
    }
  }
  // The altar at the far end, candles lit, and the singers' gallery on the right wall.
  scene.add(slab(3.6, 1.6, 1.2, '#FFFFFF', L / 2 - 2.2, 0, 0), box(3.4, 0.08, 1.5, '#FF698F', L / 2 - 2.2, 1.2, 0));
  for (const z of [-1.2, -0.4, 0.4, 1.2]) scene.add(round(0.05, 0.7, '#FFFFFF', L / 2 - 2.2, 1.28, z, 8), box(0.08, 0.14, 0.08, glow('#ffd27a'), L / 2 - 2.2, 2.0, z));
  scene.add(slab(4, 1.6, 0.4, '#E4CD9E', 3, 4.6, W / 2 - 0.8), box(4, 0.9, 0.12, '#E4CD9E', 3, 5.0, W / 2 - 1.6));
  const singers = [1.8, 2.6, 3.4, 4.2].map((x, k) => person(scene, k % 2 ? '#FFFFFF' : '#FF698F', null, '#3a3530', x, 5.0, W / 2 - 0.8, Math.PI));

  // The scaffold that is coming down: posts, a platform under the vault, a ladder.
  const scaf = new Group();
  const PLAT = 9.2;
  for (const x of [12, 17]) for (const z of [-3, 3]) scaf.add(round(0.12, PLAT, '#AA7D55', x, 0, z, 8));
  for (const y of [3, 6]) for (const z of [-3, 3]) scaf.add(box(5.2, 0.12, 0.12, '#AA7D55', 14.5, y, z));
  scaf.add(slab(5.6, 6.6, 0.2, '#AA7D55', 14.5, PLAT, 0));
  scaf.add(box(5.6, 0.1, 0.1, '#5c3a21', 14.5, PLAT + 1.0, -3.2), box(5.6, 0.1, 0.1, '#5c3a21', 14.5, PLAT + 1.0, 3.2));
  // Paint pots and brushes on the platform.
  for (const [x, z, c] of [[15.5, -1.5, '#c0533f'], [15.9, -1.0, '#5a7fb8'], [16.2, -1.7, '#d9a03a']] as [number, number, string][]) scaf.add(round(0.18, 0.3, c, x, PLAT + 0.2, z, 12));
  // The ladder, on the side of the scaffold toward the chapel.
  const LADDER_X = 11.45;
  for (const z of [-0.45, 0.45]) scaf.add(box(0.1, PLAT + 0.2, 0.1, '#5c3a21', LADDER_X, 0, z));
  for (let y = 0.4; y < PLAT; y += 0.5) scaf.add(box(0.08, 0.06, 0.9, '#5c3a21', LADDER_X, y, 0));
  scene.add(solid(scaf, 'scaffold', 11.3, 17.3, -3.3, 3.3, 0, PLAT + 1));
  // Michelangelo: dark working clothes, a felt cap, a brush up to the ceiling.
  const mich = person(scene, '#3a3530', '#6C6E68', '#5c3a21', 15.2, PLAT + 0.2, 0, -Math.PI / 2);
  inHand(mich, round(0.025, 0.6, '#AA7D55', 0, -0.3, 0, 6));
  // An assistant on the floor holding the ladder.
  const helper = person(scene, '#AA7D55', '#E4CD9E', '#6C6E68', LADDER_X - 0.9, 0, 0.9, Math.PI / 2 + 0.6);

  // The pope, his cardinals, the Swiss Guard at the screen.
  const procession: { f: Fig; x0: number; z: number; k: number }[] = [];
  const julius = person(scene, '#FFFFFF', null, '#FFFFFF', -12, 0, 0, Math.PI / 2);
  julius.group.add(box(0.5, 0.36, 0.3, '#FF698F', 0, 0.86, 0), box(0.24, 0.12, 0.05, '#FFFFFF', 0, 1.2, 0.15));
  julius.group.add(round(0.17, 0.12, '#FF698F', 0, 1.5, 0, 14)); // his red camauro cap
  procession.push({ f: julius, x0: -12, z: 0, k: 0 });
  for (let k = 0; k < 10; k++) {
    const x0 = -13.6 - Math.floor(k / 2) * 1.3;
    const z = k % 2 ? 0.7 : -0.7;
    const f = person(scene, '#FF698F', '#FF698F', '#FF698F', x0, 0, z, Math.PI / 2);
    procession.push({ f, x0, z, k: k + 1 });
  }
  [-1.2, 1.2].forEach((z) => {
    const g = person(scene, '#F2CD37', '#6074A1', '#6074A1', screenX - 0.9, 0, z * 1.6, z > 0 ? Math.PI + 0.3 : -0.3);
    g.group.add(box(0.12, 0.5, 0.25, '#6074A1', 0, 0.66, 0), box(0.5, 0.1, 0.27, '#FF698F', 0, 0.98, 0));
    const halberd = inHand(g, new Group());
    halberd.add(round(0.03, 2.6, '#5c3a21', 0, -0.3, 0, 6), box(0.04, 0.3, 0.3, '#A0A5A9', 0, 2.2, 0.1));
  });

  const dust = spray(120, '#f2e6c8', 0.08);
  scene.add(dust.points);
  const camera = new PerspectiveCamera(48, aspect, 0.1, 400);
  const PACE = 1.4;
  return {
    scene,
    camera,
    duration: 12.5,
    update(t, dt) {
      // Michelangelo touches up the corner, then climbs down (from 3.5 s) and walks to meet the pope.
      const down = smooth(3.5, 7.5, t);
      if (t < 2.4) {
        mich.group.position.set(15.2, PLAT + 0.2, 0);
        mich.group.rotation.y = -Math.PI / 2;
        mich.right.rotation.x = -2.9 + 0.15 * Math.sin(t * 6);
        mich.right.rotation.z = 0.2 * Math.sin(t * 3);
      } else if (t < 3.5) {
        const u = smooth(2.4, 3.5, t);
        mich.group.position.set(15.2 - (15.2 - (LADDER_X + 0.55)) * u, PLAT + 0.2 + walk(mich, u * 3.1, 0), 0);
        mich.group.rotation.y = turn(-Math.PI / 2, -Math.PI / 2, 1);
        mich.right.rotation.x = -0.4;
      } else if (t < 7.5) {
        // On the ladder, facing it, hand over hand.
        mich.group.rotation.y = Math.PI / 2;
        mich.group.position.set(LADDER_X + 0.4, PLAT + 0.2 - (PLAT + 0.2) * down, 0);
        const c = Math.sin(t * 7);
        mich.left.rotation.x = -2.2 + 0.4 * c;
        mich.right.rotation.x = -2.2 - 0.4 * c;
        const [l, r] = hips(mich);
        l.rotation.x = -0.5 + 0.4 * c;
        r.rotation.x = -0.5 - 0.4 * c;
      } else {
        const path = (u: number): [number, number] => {
          const s = smooth(7.6, 10.4, u);
          return [LADDER_X + 0.4 - s * 5.6, -1.6 * s];
        };
        follow(mich, path, t, -Math.PI / 2, 0, 0, true);
        if (t > 10.4) {
          mich.right.rotation.x = -0.8;
          mich.left.rotation.x = -2.4 * smooth(10.6, 11.2, t);
        }
      }
      helper.left.rotation.x = helper.right.rotation.x = -1.4;
      // The procession walks in through the screen gate and stops below the Creation of Adam.
      for (const { f, x0, z, k } of procession) {
        const path = (u: number): [number, number] => [x0 + Math.min(PACE * Math.max(0, u - 0.6), 13.5), z];
        follow(f, path, t, Math.PI / 2, 0, k, true);
        // Everyone looks up as they stop.
        if (k === 0 && t > 8.5) {
          f.right.rotation.x = -2.5 * smooth(8.5, 9.2, t);
          f.left.rotation.x = -1.2 * smooth(9.4, 10, t);
        }
      }
      singers.forEach((s, k) => (s.group.position.y = 5.0 + Math.abs(Math.sin(t * 3 + k)) * 0.03));
      if (Math.random() < 0.3) dust.burst(new Vector3(-12 + Math.random() * 20, WALL - 2, (Math.random() - 0.5) * 8), 1, 0.2);
      dust.update(dt * 0.15, 0);
      // From the floor looking up the chapel, rising along the vault, then down to the meeting.
      const a = smooth(0, 4, t);
      const b = smooth(4, 8.5, t);
      const c = smooth(8.5, 12.5, t);
      const pos = new Vector3(18, 1.8, -5.5).lerp(new Vector3(10, 5.5, -4.5), a).lerp(new Vector3(-12, 7.5, -3.5), b).lerp(new Vector3(10.5, 3.4, 5), c);
      const look = new Vector3(0, 6, 0).lerp(new Vector3(-6, 15, 0), a).lerp(new Vector3(10, 14, 0), b).lerp(new Vector3(3, 2.0, -0.8), c);
      camera.position.copy(pos);
      camera.lookAt(look);
    },
  };
}

// ------------------------------------------------------------ Galileo's telescope

/**
 * Padua, 7 January 1610: Galileo on the roof terrace with his telescope
 * pointed at Jupiter, an assistant holding the lamp - and, through the
 * eyepiece, the little stars in a line beside the planet that he found were
 * moons going round it.
 */
function galileo(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#0b1530', '#24365f', 60, 200);
  scene.add(new HemisphereLight('#6b7fb8', '#1c1a24', 0.7));
  const moonLight = new DirectionalLight('#c9d6ff', 0.8);
  moonLight.position.set(-30, 40, -20);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  scene.add(moonLight);
  scene.add(baseplate(240, '#6C6E68'));
  // Stars.
  const stars = new InstancedMesh(new SphereGeometry(0.18, 6, 4), glow('#ffffff', { fog: false }), 260);
  const m4 = new Matrix4();
  for (let k = 0; k < 260; k++) {
    const a = k * 2.399;
    const e = 0.15 + ((k * 0.618) % 1) * 1.2;
    const r = 150;
    m4.makeTranslation(Math.cos(a) * Math.cos(e) * r, 10 + Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    stars.setMatrixAt(k, m4);
  }
  scene.add(stars);
  // The Moon, and Jupiter rising in the east with its four moons.
  scene.add(mesh(new SphereGeometry(6, 24, 16), glow('#f4f1ea', { fog: false }), -70, 60, -110));
  const JUP = new Vector3(70, 34, -95);
  const jupTex = painted(256, 128, (g) => {
    const bands = ['#e8d8b8', '#c9a27a', '#efe2c4', '#b8865a', '#e8d8b8', '#d9b88a', '#efe2c4'];
    bands.forEach((c, k) => {
      g.fillStyle = c;
      g.fillRect(0, (k * 128) / bands.length, 256, 128 / bands.length + 1);
    });
  });
  const jupiter = new Mesh(new SphereGeometry(1.4, 32, 20), new MeshBasicMaterial({ map: jupTex, fog: false }));
  jupiter.position.copy(JUP);
  scene.add(jupiter);
  const moons = [0, 1, 2, 3].map(() => {
    const mm = new Mesh(new SphereGeometry(0.16, 10, 8), glow('#ffffff', { fog: false }));
    scene.add(mm);
    return mm;
  });
  // The line of Jupiter's moons on the sky, and its "up" direction, facing the terrace.
  const toJup = JUP.clone().normalize();
  const side = new Vector3().crossVectors(toJup, new Vector3(0, 1, 0)).normalize();

  // Padua's rooftops: tile roofs, chimneys, a few lit windows, the domes of the Basilica of St Anthony.
  const winOn = glow('#ffd27a');
  const houses = ['#E4CD9E', '#F6D7B3', '#E4CD9E', '#AA7D55', '#F6D7B3'];
  for (let k = 0; k < 18; k++) {
    const x = -28 + (k % 6) * 9.5 + Math.sin(k) * 1.2;
    const z = -10 - Math.floor(k / 6) * 9;
    if (Math.abs(x) < 6 && z > -12) continue;
    const h = townHouse(7, 6 + ((k * 5) % 4), 6, houses[k % 5]);
    h.position.set(x, 0, z);
    scene.add(h);
    if (k % 3 === 0) scene.add(box(0.5, 0.7, 0.08, winOn, x + 1.2, 2.2, z + 3.05));
    scene.add(box(0.5, 1.2, 0.5, '#AA7D55', x + 2, 6 + ((k * 5) % 4) + 0.2, z));
  }
  for (const [x, r] of [[-14, 3.2], [-8, 3.6], [-2, 3.2]] as [number, number][]) {
    scene.add(round(r + 0.4, 6, '#E4CD9E', x, 10, -46, 20), mesh(new SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0A5A9'), x, 16, -46));
  }
  for (const x of [-20, 4]) scene.add(round(1.2, 24, '#E4CD9E', x, 0, -44, 12), mesh(new ConeGeometry(1.4, 3, 12), plastic('#A0A5A9'), x, 25.5, -44));

  // Galileo's house, with the terrace (altana) on its roof.
  const TOP = 7;
  const house = townHouse(9, TOP, 8, '#F6D7B3');
  house.position.set(0, 0, 0);
  scene.add(house);
  scene.add(slab(6, 5, 0.3, '#AA7D55', 0.5, TOP + 0.9, 0.4));
  for (const [x, z] of [[-2.4, -1.9], [3.4, -1.9], [-2.4, 2.7], [3.4, 2.7]]) scene.add(round(0.1, 0.9, '#5c3a21', x, TOP, z, 8));
  for (const z of [-2.0, 2.8]) scene.add(box(6, 0.1, 0.1, '#5c3a21', 0.5, TOP + 2.1, z));
  const DECK = TOP + 1.2;
  // The telescope on its stand: a long leather-covered tube, pointed at Jupiter.
  const scope = new Group();
  scope.position.set(1.5, DECK + 1.3, 0.2);
  const tube = new Group();
  tube.add(mesh(new CylinderGeometry(0.09, 0.13, 2.4, 14), plastic('#AA7D55'), 0, 1.2, 0));
  tube.add(round(0.14, 0.12, '#F2CD37', 0, 2.36, 0, 14), round(0.1, 0.1, '#F2CD37', 0, -0.05, 0, 12));
  scope.add(tube);
  scope.add(round(0.05, 1.3, '#5c3a21', 0, -1.3, 0, 8));
  for (let k = 0; k < 3; k++) {
    const leg = round(0.04, 1.4, '#5c3a21', 0, 0, 0, 6);
    leg.position.set(Math.cos(k * 2.1) * 0.35, -1.3, Math.sin(k * 2.1) * 0.35);
    leg.rotation.set(Math.sin(k * 2.1) * 0.28, 0, -Math.cos(k * 2.1) * 0.28);
    scope.add(leg);
  }
  scene.add(scope);
  const aimDir = JUP.clone().sub(scope.position).normalize();
  tube.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), aimDir);
  const eyepiece = scope.position.clone().addScaledVector(aimDir, -0.05);
  // Galileo: dark scholar's gown, at the eyepiece; then at his table drawing what he saw.
  const gal = person(scene, '#3a3530', '#3a3530', '#3a3530', 0, DECK, 0, 0);
  gal.group.add(box(0.5, 0.45, 0.3, '#3a3530', 0, 0.18, 0));
  gal.group.add(box(0.26, 0.16, 0.05, '#E4CD9E', 0, 1.18, 0.14)); // his beard
  const table = new Group();
  table.position.set(-1.2, DECK, 1.6);
  table.add(box(1.2, 0.08, 0.8, '#AA7D55', 0, 0.8, 0));
  for (const [x, z] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) table.add(box(0.08, 0.8, 0.08, '#5c3a21', x, 0, z));
  table.add(box(0.5, 0.03, 0.36, '#FFFFFF', -0.1, 0.88, 0), round(0.04, 0.22, '#FFFFFF', 0.4, 0.88, -0.2, 8), box(0.06, 0.1, 0.06, glow('#ffd27a'), 0.4, 1.12, -0.2));
  scene.add(solid(table, 'table', -0.6, 0.6, -0.4, 0.4, 0, 1));
  const candle = new PointLight('#ffb766', 6, 8, 1.6);
  candle.position.set(-0.8, DECK + 1.3, 1.4);
  scene.add(candle);
  const assistant = person(scene, '#6074A1', '#2b2620', '#3a3530', -2.0, DECK, -0.8, Math.PI / 2);
  const lamp = inHand(assistant, new Group());
  lamp.add(box(0.2, 0.28, 0.2, glow('#ffd27a'), 0, -0.2, 0));
  const lampLight = new PointLight('#ffc27a', 5, 7, 1.6);
  lampLight.position.set(0, -0.2, 0);
  lamp.add(lampLight);
  // A cat on the next roof ridge.
  const cat = new Group();
  cat.add(box(0.5, 0.26, 0.22, '#3a3530', 0, 0.1, 0), box(0.24, 0.22, 0.22, '#3a3530', 0.3, 0.3, 0), box(0.06, 0.5, 0.06, '#3a3530', -0.28, 0.2, 0));
  cat.position.set(-9.5, 7.9 + 0.9, -10);
  scene.add(cat);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  let baseFov = 0;
  return {
    scene,
    camera,
    duration: 13,
    update(t) {
      if (!baseFov) baseFov = camera.fov;
      // Jupiter's moons: three east and west of it, a fourth coming round, each at its own pace.
      [1.0, 1.7, -2.4, -3.9].forEach((r0, k) => {
        const off = r0 * Math.cos(t * (0.12 - k * 0.02) + k) * 1.4 + (k === 3 ? 0 : 0);
        moons[k].position.copy(JUP).addScaledVector(side, off).addScaledVector(new Vector3(0, 1, 0), 0.05 * k - 0.07);
      });
      // Galileo at the eyepiece, then turning to the table to draw dots in his notebook, then back.
      const atTable = smooth(4.2, 5.0, t) * (1 - smooth(8.2, 9.0, t));
      const eyeSpot = eyepiece.clone().add(new Vector3(-0.45, 0, -0.1));
      const tableSpot = new Vector3(-1.2, DECK, 0.9);
      const at = new Vector3(eyeSpot.x, DECK, eyeSpot.z).lerp(tableSpot, atTable);
      if (!gal.group.userData.placed) gal.group.position.set(at.x, DECK, at.z);
      const prevD = gal.group.userData.dist ?? 0;
      const step = Math.hypot(at.x - gal.group.position.x, at.z - gal.group.position.z);
      gal.group.userData.dist = prevD + step;
      gal.group.userData.placed = true;
      gal.group.position.set(at.x, DECK + walk(gal, prevD + step, 0, 0.42 * Math.min(1, step / 0.02)), at.z);
      const faceScope = Math.atan2(aimDir.x, aimDir.z);
      gal.group.rotation.y = turn(faceScope, Math.PI, atTable);
      gal.right.rotation.x = atTable > 0.9 ? -1.1 + 0.15 * Math.sin(t * 9) : -1.6 * (1 - atTable);
      gal.left.rotation.x = atTable > 0.9 ? -0.8 : -1.8 * (1 - atTable);
      assistant.right.rotation.x = -1.3 + 0.05 * Math.sin(t * 2);
      assistant.group.rotation.y = Math.PI / 2 - 0.3 * Math.sin(t * 0.4);
      cat.rotation.y = Math.sin(t * 0.5) * 0.4;
      candle.intensity = 6 + Math.sin(t * 13) * 0.6 + Math.sin(t * 7.3) * 0.5;
      // Over the rooftops to the terrace, then - through the eyepiece - up to Jupiter and its moons.
      const a = smooth(0, 4.5, t);
      const b = smooth(9.2, 11.2, t);
      const pos = new Vector3(-16, 15, 22).lerp(new Vector3(-4.5, DECK + 2.6, 5.5), a);
      const look = new Vector3(0, DECK, 0).lerp(new Vector3(0.6, DECK + 1.4, 0.6), a);
      const scopeView = eyepiece.clone().addScaledVector(aimDir, 2.8).add(new Vector3(0, 0.08, 0));
      camera.position.copy(pos.lerp(scopeView, b));
      camera.lookAt(look.lerp(JUP, b));
      camera.fov = baseFov * (1 - 0.88 * smooth(10.2, 12.2, t));
      camera.updateProjectionMatrix();
    },
  };
}

// -------------------------------------------------------- Garibaldi and the Thousand

/**
 * A paddle steamer of 1860 (the Piemonte, the Lombardo), bow toward +x: a
 * black brick hull, paddle boxes amidships, a tall funnel, two masts with
 * furled sails. `wheels` turn; `funnelTop` is where the smoke comes out.
 */
function paddleSteamer(hullC = '#3a3530') {
  const g = new Group();
  const slices = 14;
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 2 * STUD;
    const bow = Math.max(0, (k - 9) / 4);
    for (let layer = 0; layer < 3; layer++) {
      const beam = Math.max(2, Math.round((layer === 0 ? 6 : layer === 1 ? 8 : 9) * (1 - 0.7 * bow * bow)));
      const top = layer === 2;
      const b = brick(2, beam, 3, top ? '#E4CD9E' : layer === 1 ? '#FFFFFF' : hullC, top);
      b.position.set(x, layer * 3 * PLATE, 0);
      g.add(b);
    }
  }
  const deck = 9 * PLATE;
  g.add(box(10.4, 0.08, 0.06, '#3a3530', -0.4, deck - 0.1, 1.82), box(10.4, 0.08, 0.06, '#3a3530', -0.4, deck - 0.1, -1.82));
  const wheels: Group[] = [];
  for (const s of [-1, 1]) {
    const drum = mesh(new CylinderGeometry(1.15, 1.15, 0.5, 18), plastic('#3a3530'), 0, deck - 0.3, s * 2.0);
    drum.rotation.x = Math.PI / 2;
    g.add(drum);
    const w = new Group();
    w.position.set(0, deck - 0.3, s * 2.27);
    for (let k = 0; k < 4; k++) w.add(box(0.12, 1.9, 0.06, '#AA7D55', 0, -0.95, 0).rotateZ((k * Math.PI) / 4));
    g.add(w);
    wheels.push(w);
  }
  g.add(round(0.32, 3.2, '#3a3530', 0.6, deck, 0, 14), round(0.34, 0.3, '#FF698F', 0.6, deck + 2.6, 0, 14));
  const funnelTop = new Object3D();
  funnelTop.position.set(0.6, deck + 3.3, 0);
  g.add(funnelTop);
  for (const [x, h] of [[3.2, 6], [-3.0, 5.2]] as [number, number][]) {
    g.add(round(0.1, h, '#5c3a21', x, deck, 0, 8));
    g.add(mesh(new CylinderGeometry(0.15, 0.15, 3, 10), plastic('#f4f1ea'), x, deck + h * 0.7, 0).rotateX(Math.PI / 2));
  }
  g.add(box(1.6, 0.9, 1.6, '#AA7D55', -3.8, deck, 0));
  return { group: solid(g, 'steamer', -5.8, 5.8, -2.3, 2.3, 0, 7), wheels, funnelTop, deck };
}

/** A rowing boat with seated men, bow toward +x; `oars` swing. */
function rowBoat(parent: Object3D, men: number, torso: string) {
  const g = new Group();
  for (let k = 0; k < 6; k++) {
    const bow = Math.max(0, (k - 3.5) / 2.5);
    const b = brick(2, Math.max(2, Math.round(5 * (1 - 0.6 * bow))), 2, '#AA7D55', false);
    b.position.set((k - 2.5) * 0.8, 0, 0);
    g.add(b);
  }
  const seated: Fig[] = [];
  for (let k = 0; k < men; k++) {
    const f = figure(torso, k === 0 ? '#2b2620' : null, '#6074A1');
    for (const c of f.group.children.slice(0, 2)) c.visible = false;
    f.group.position.set(-1.6 + k * 0.95, 0.02, 0);
    f.group.rotation.y = -Math.PI / 2;
    g.add(f.group);
    seated.push(f);
  }
  const oars: Group[] = [];
  for (const s of [-1, 1]) {
    const o = new Group();
    o.position.set(0.1, 0.42, s * 0.95);
    const shaft = box(0.06, 0.06, 2.0, '#5c3a21', 0, 0, s * 0.8);
    o.add(shaft, box(0.04, 0.2, 0.5, '#5c3a21', 0, 0, s * 1.85));
    g.add(o);
    oars.push(o);
  }
  parent.add(g);
  return { group: solid(g, 'boat', -2.4, 2.4, -1.1, 1.1, 0, 1.6), seated, oars };
}

/**
 * Marsala, 11 May 1860: the Piemonte and the Lombardo steam into the harbour
 * past two British warships at anchor; boats ferry the red shirts to the
 * quay, where Garibaldi waits and the column forms up to march into town.
 */
function thousand(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 80, 280);
  light(scene, '#eaf2ff', '#b89c66', 1.0, 2.2, [30, 50, 30]);
  const sea = water(260, '#36AEBF', 0.12, 90, true);
  sea.mesh.position.set(0, 0, 100);
  scene.add(sea.mesh);
  // The quay along z = -12, the town behind it.
  const QUAY = -12;
  const quay = slab(120, 30, 1.2, '#E4CD9E', 0, -0.2, QUAY - 15);
  scene.add(solid(quay, 'quay', -60, 60, -15, 15, -1, 1));
  scene.add(box(120, 1.05, 0.3, '#A0A5A9', 0, -0.2, QUAY + 0.15));
  for (const x of [-6, 10]) for (let k = 0; k < 3; k++) scene.add(box(2.4, 0.3, 0.5, '#A0A5A9', x, -0.6 + k * 0.4, QUAY + 1.2 - k * 0.45));
  const houses = ['#FFFFFF', '#F6D7B3', '#E4CD9E', '#FFFFFF', '#F6D7B3'];
  for (let k = 0; k < 12; k++) {
    const h = townHouse(5.4, 4 + (k % 3), 5, houses[k % 5], k % 2 ? '#A0BCAC' : '#6074A1');
    h.position.set(-36 + k * 6, 1, QUAY - 14);
    scene.add(h);
  }
  // The cathedral's dome over the roofs, and the wine warehouse of the English merchants on the quay.
  scene.add(round(3.6, 5, '#FFFFFF', 2, 1, QUAY - 24, 20), mesh(new SphereGeometry(3.4, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0A5A9'), 2, 6, QUAY - 24));
  scene.add(solid(box(14, 3.2, 5, '#E4CD9E', 30, 1, QUAY - 6), 'warehouse', -7, 7, -2.5, 2.5, -2, 2), roof(14.2, 5.4, 1.2, terracotta(), 30, 4.2, QUAY - 6));
  for (const x of [-40, -20, 44]) scene.add(stonePine(5, 2.2).translateX(x).translateY(1).translateZ(QUAY - 8));
  // Two British warships at anchor offshore, sails furled.
  for (const [x, z] of [[-36, 26], [-14, 34]]) {
    const ws = paddleSteamer('#6C6E68');
    ws.group.position.set(x, 0, z);
    ws.group.rotation.y = 0.4;
    scene.add(ws.group);
    const f = flagPole(tricolour(['#FFFFFF', '#FFFFFF'], 1.0, 0.6), 1.4);
    (f.children[2] as Group).add(box(0.4, 0.3, 0.07, '#FF698F', 0.2, -0.15, 0));
    f.position.set(-4.6, ws.deck + 0.9, 0);
    ws.group.add(f);
  }
  // The two steamers coming in, red shirts on deck.
  const ships = [
    { x0: 70, x1: 6, z: 2.6, at: 0 },
    { x0: 88, x1: 24, z: 2.6, at: 0.6 },
  ].map((s, k) => {
    const st = paddleSteamer();
    st.group.position.set(s.x0, 0.1, s.z);
    st.group.rotation.y = Math.PI; // bow toward -x
    scene.add(st.group);
    for (let i = 0; i < 8; i++) person(st.group, '#FF698F', i % 3 ? null : '#2b2620', '#6074A1', -4.2 + (i % 4) * 1.1 + (i > 3 ? 4.4 : 0), st.deck, i % 2 ? 1.1 : -1.1, k ? 0.3 : -0.3);
    const flag = flagPole(tricolour(['#4b8a3c', '#FFFFFF', '#FF698F'], 1.6, 1.0), 1.6);
    flag.position.set(-5.2, st.deck + 0.9, 0);
    st.group.add(flag);
    return { ...st, ...s, flag: flag.children[2] as Group };
  });
  // Boats already rowing in from the first steamer, men in red shirts.
  const boats = [
    { x: 2.5, z0: -3.0, start: 4.6 },
    { x: 8.6, z0: -3.0, start: 5.6 },
    { x: 20.5, z0: -3.0, start: 6.6 },
  ].map((b) => {
    const rb = rowBoat(scene, 4, '#FF698F');
    rb.group.rotation.y = Math.PI / 2; // bow toward -z, the quay
    rb.group.position.set(b.x, 0.05, b.z0);
    rb.group.visible = false;
    return { ...rb, ...b };
  });
  // Garibaldi on the quay: red shirt, grey poncho, a black hat, a sabre.
  const gari = person(scene, '#FF698F', '#3a3530', '#A0A5A9', -2, 1, QUAY - 1.4, 0.2);
  gari.group.add(box(0.56, 0.36, 0.34, '#A0A5A9', 0, 0.86, 0));
  gari.group.add(mesh(new CylinderGeometry(0.03, 0.03, 0.9, 6), plastic('#A0A5A9'), -0.24, 0.45, 0.05).rotateX(0.3));
  // The ones already landed form a column and march off along the quay toward the town gate.
  const column: { f: Fig; x0: number; z: number; k: number }[] = [];
  for (let k = 0; k < 18; k++) {
    const x0 = -4.5 - Math.floor(k / 2) * 1.0;
    const z = QUAY - 3.2 - (k % 2) * 0.8;
    const f = person(scene, '#FF698F', k % 4 ? null : '#2b2620', '#6074A1', x0, 1, z, -Math.PI / 2);
    inHand(f, round(0.03, 1.5, '#5c3a21', 0, -0.4, 0, 6)).rotation.x = 0.4;
    column.push({ f, x0, z, k });
  }
  const bearer = column[0].f;
  inHand(bearer, flagPole(tricolour(['#4b8a3c', '#FFFFFF', '#FF698F'], 1.3, 0.85), 2.6, '#5c3a21'), 'left');
  // People of Marsala watching from the quay.
  const town: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 22; k++) {
    const x = -16 + k * 1.7 + Math.sin(k * 2.1) * 0.3;
    if (x > -6.5 && x < 1.5) continue;
    const z = QUAY - 6.2 - (k % 2) * 1.1;
    const f = person(scene, SKIN_TORSOS[k % SKIN_TORSOS.length], k % 3 ? '#2b2620' : null, '#3a3530', x, 1, z, Math.PI * 0.05);
    town.push({ f, k });
  }
  const steam = smoke(320, '#6C6E68', 2.2);
  const wake = spray(200, '#ffffff', 0.18);
  scene.add(steam.points, wake.points);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  const v = new Vector3();
  return {
    scene,
    camera,
    duration: 13,
    update(t, dt) {
      sea.update(t);
      for (const s of ships) {
        // In at half speed, slowing to a stop off the quay.
        const u = smooth(s.at, s.at + 5.2, t);
        s.group.position.x = s.x0 + (s.x1 - s.x0) * u;
        s.group.position.y = 0.1 + sea.height(s.group.position.x, s.z, t) * 0.4;
        s.group.rotation.z = Math.sin(t * 0.9 + s.at) * 0.015;
        const speed = 1 - u;
        s.wheels.forEach((w) => (w.rotation.z += dt * 4 * speed));
        if (Math.random() < 0.5) steam.emit(s.funnelTop.getWorldPosition(v), 1, new Vector3(1.5, 1.4, -0.3), 0.3);
        if (speed > 0.15 && Math.random() < 0.5) wake.burst(new Vector3(s.group.position.x - 5, 0.3, s.z + (Math.random() < 0.5 ? -2 : 2)), 2, 1.6);
        s.flag.rotation.y = Math.sin(t * 2.3 + s.at) * 0.25;
      }
      for (const b of boats) {
        // Lowered once its steamer has stopped, rowed stern-on away from it, bow-first to the steps.
        b.group.visible = t > b.start - 0.2;
        const u = Math.min(1, Math.max(0, (t - b.start) / 5.5));
        const z = b.z0 + (QUAY + 2.7 - b.z0) * (1 - Math.pow(1 - u, 1.6));
        b.group.position.set(b.x, 0.05 + sea.height(b.x, z, t) * 0.5, z);
        const stroke = Math.sin(t * 4.2 + b.x);
        b.oars.forEach((o, k) => (o.rotation.y = (k ? -1 : 1) * stroke * 0.45 * (1 - smooth(0.85, 1, u))));
        b.seated.forEach((f, k) => {
          f.left.rotation.x = f.right.rotation.x = k ? -1.2 - stroke * 0.3 : -0.4;
          f.group.rotation.x = k ? stroke * 0.08 : 0;
        });
      }
      // The column steps off at 6 s, marching toward the town gate.
      for (const { f, x0, z, k } of column) {
        const path = (u: number): [number, number] => [x0 - 0.95 * Math.max(0, u - 6), z];
        follow(f, path, t, -Math.PI / 2, 1, k);
        if (f === bearer) f.left.rotation.x = -0.6;
        else f.right.rotation.x = -0.5;
      }
      // Garibaldi waves the boats in, then turns and points the way.
      gari.right.rotation.x = t < 6 ? -2.7 + 0.3 * Math.sin(t * 4) : -1.6;
      gari.group.rotation.y = t < 6 ? 0.2 : turn(0.2, -Math.PI / 2, smooth(6, 7, t));
      for (const { f, k } of town) {
        const keen = smooth(3, 5, t);
        f.right.rotation.x = k % 3 === 0 ? -2.6 * keen + 0.3 * Math.sin(t * 5 + k) : -0.2;
        f.group.position.y = 1 + Math.abs(Math.sin(t * 4 + k)) * 0.05 * keen;
      }
      steam.update(dt, 5);
      wake.update(dt, 0);
      // Low on the quay looking out to sea, then turning along the quay to the column.
      const a = smooth(0, 6, t);
      const b = smooth(6.5, 13, t);
      const pos = new Vector3(-14, 5, QUAY - 2.5).lerp(new Vector3(-6, 6, 14), a).lerp(new Vector3(6, 7, QUAY + 8), b);
      const look = new Vector3(30, 2, 6).lerp(new Vector3(10, 2, 0), a).lerp(new Vector3(-8, 1.8, QUAY - 3), b);
      camera.position.copy(pos);
      camera.lookAt(look);
    },
  };
}

// --------------------------------------------------------------- the economic miracle

/** A little round city car (the 1957 kind), facing +x; `wheels` to roll, a fold-back canvas roof. */
function cityCar(color: string) {
  const g = new Group();
  const body = plastic(color);
  const black = plastic('#3a3530');
  g.add(box(1.9, 0.5, 1.0, body, 0, 0.18, 0));
  const nose = mesh(new CylinderGeometry(0.5, 0.5, 1.0, 16, 1, false, 0, Math.PI), body, 0.95, 0.43, 0);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(0.5, 1, 0.5);
  g.add(nose);
  // The rounded cabin, its windows, and the rolled-back canvas roof.
  g.add(box(1.1, 0.42, 0.92, body, -0.15, 0.68, 0));
  g.add(box(0.06, 0.32, 0.8, plastic('#9FC3E9'), 0.42, 0.72, 0), box(1.0, 0.3, 0.94, plastic('#9FC3E9'), -0.15, 0.74, 0));
  // The canvas roof rolled right back, so the driver's head shows through the top.
  g.add(box(0.36, 0.14, 0.9, plastic('#3a3530'), -0.62, 1.04, 0), box(0.1, 0.06, 0.94, body, 0.4, 1.04, 0));
  for (const z of [-0.3, 0.3]) g.add(round(0.08, 0.04, glow('#fff6d8'), 0.97, 0.45, z, 10).rotateZ(Math.PI / 2));
  const wheels: Group[] = [];
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.5, 0.5]) {
      const w = new Group();
      w.position.set(x, 0.2, z);
      w.add(mesh(new CylinderGeometry(0.2, 0.2, 0.12, 12), black).rotateX(Math.PI / 2), box(0.22, 0.05, 0.13, '#A0A5A9', 0, 0, 0));
      g.add(w);
      wheels.push(w);
    }
  }
  return { group: solid(g, 'car', -1.0, 1.2, -0.56, 0.56, 0, 1.2), wheels };
}

/** A motor scooter facing +x, with its rider. */
function scooter(parent: Object3D, color: string, torso: string) {
  const g = new Group();
  const c = plastic(color);
  g.add(box(1.1, 0.34, 0.4, c, -0.1, 0.18, 0), box(0.16, 0.8, 0.3, c, 0.45, 0.2, 0), box(0.06, 0.06, 0.6, '#3a3530', 0.5, 1.02, 0));
  const wheels = [-0.45, 0.5].map((x) => {
    const w = round(0.18, 0.1, '#3a3530', x, 0.0, 0, 12);
    w.rotation.x = Math.PI / 2;
    w.position.y = 0.18;
    g.add(w);
    return w;
  });
  const rider = figure(torso, null, '#3a3530');
  rider.group.position.set(-0.25, 0.08, 0);
  rider.group.rotation.y = Math.PI / 2;
  const [l, r] = hips(rider);
  l.rotation.x = r.rotation.x = -1.3;
  rider.left.rotation.x = rider.right.rotation.x = -1.2;
  g.add(rider.group);
  parent.add(g);
  return { group: solid(g, 'scooter', -0.7, 0.7, -0.35, 0.35, 0, 1.8), wheels };
}

/**
 * A Roman piazza, summer 1957: the new little cars and scooters circling a
 * fountain, a traffic policeman on his podium, a family trying out the car
 * they have just bought, café tables, washing across the street.
 */
function miracle(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 240);
  light(scene, '#eaf2ff', '#b89c66', 1.05, 2.3, [25, 45, 30]);
  scene.add(baseplate(240, '#E4CD9E'));
  const RING = 8.5;
  // The roadway: a darker ring of cobbles round the fountain.
  const road = mesh(new CylinderGeometry(RING + 1.8, RING + 1.8, 0.04, 48), plastic('#A0A5A9'), 0, 0.02, 0);
  scene.add(road, mesh(new CylinderGeometry(RING - 1.8, RING - 1.8, 0.1, 40), plastic('#E4CD9E'), 0, 0.05, 0));
  // The fountain: a round basin, a stepped stone column, water jets.
  const fountain = new Group();
  fountain.add(round(3.2, 0.7, '#FFFFFF', 0, 0, 0, 28));
  const pool = round(2.95, 0.1, plastic('#36AEBF'), 0, 0.62, 0, 28);
  fountain.add(pool, round(0.9, 1.6, '#FFFFFF', 0, 0.7, 0, 16), round(1.4, 0.3, '#FFFFFF', 0, 2.3, 0, 16), round(0.4, 1.0, '#FFFFFF', 0, 2.6, 0, 12));
  scene.add(solid(fountain, 'fountain', -3.2, 3.2, -3.2, 3.2, 0, 3.6));
  const jets = spray(260, '#ADC3C0', 0.16);
  scene.add(jets.points);
  // Buildings round the square: ochre and pink palazzi, shutters, washing lines between.
  const colors = ['#F8BB3D', '#E4ADC8', '#F6D7B3', '#E4CD9E', '#FFFFFF', '#F8BB3D'];
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.85 + (k / 8) * Math.PI * 1.3;
    const h = townHouse(7, 8 + (k % 3) * 1.5, 5, colors[k % 6], k % 2 ? '#A0BCAC' : '#AA7D55');
    h.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
    h.rotation.y = -a - Math.PI / 2;
    scene.add(h);
  }
  const washing = new Group();
  for (let k = 0; k < 7; k++) washing.add(box(0.5, 0.6, 0.03, ['#FFFFFF', '#FF698F', '#9FC3E9', '#F2CD37'][k % 4], -3 + k * 1.0, 5.3, 0));
  washing.add(box(7.6, 0.03, 0.03, '#3a3530', 0, 5.9, 0));
  washing.position.set(-14, 0, -14);
  washing.rotation.y = Math.PI / 4;
  scene.add(washing);
  // The café: tables with sunshades, people at them.
  const cafe: Fig[] = [];
  for (let k = 0; k < 4; k++) {
    const x = 12 + (k % 2) * 2.6;
    const z = 8 + Math.floor(k / 2) * 2.8;
    scene.add(round(0.5, 0.06, '#FFFFFF', x, 0.75, z, 14), round(0.05, 0.75, '#6C6E68', x, 0, z, 8));
    scene.add(round(0.04, 2.3, '#FFFFFF', x, 0.8, z, 6), mesh(new ConeGeometry(1.3, 0.5, 12), plastic(k % 2 ? '#FF698F' : '#FFFFFF'), x, 3.3, z));
    for (const s of [-1, 1]) {
      const f = person(scene, SKIN_TORSOS[(k * 2 + (s > 0 ? 1 : 0)) % 9], s > 0 ? null : '#2b2620', '#3a3530', x + s * 0.8, 0, z, s > 0 ? -Math.PI / 2 : Math.PI / 2);
      const [l, r] = hips(f);
      l.rotation.x = r.rotation.x = -1.4;
      f.group.position.y = 0.05;
      f.group.add(box(0.5, 0.06, 0.5, '#AA7D55', 0, 0.46, -0.1));
      cafe.push(f);
    }
  }
  // The traffic policeman on his podium, in white helmet and gloves, at the edge of the ring.
  const podium = round(0.7, 0.6, '#FFFFFF', 0, 0, -RING - 3.4, 16);
  scene.add(podium);
  const vigile = person(scene, '#FFFFFF', '#FFFFFF', '#3a3530', 0, 0.6, -RING - 3.4, 0);
  // The cars and scooters going round, anticlockwise, evenly spaced so none closes on another.
  const carColors = ['#9FC3E9', '#FF698F', '#F2CD37', '#A0BCAC', '#FFFFFF', '#E4ADC8', '#F8BB3D'];
  const traffic: { g: Group; wheels: Object3D[]; a0: number; r: number; k: number; scooter: boolean }[] = [];
  for (let k = 0; k < 9; k++) {
    const sc = k % 3 === 2;
    if (sc) {
      const s = scooter(scene, carColors[(k + 3) % 7], SKIN_TORSOS[k % 9]);
      traffic.push({ g: s.group, wheels: s.wheels, a0: (k / 9) * Math.PI * 2, r: RING + 0.9, k, scooter: true });
    } else {
      const c = cityCar(carColors[k % 7]);
      const d = figure(SKIN_TORSOS[(k + 4) % 9], k % 2 ? '#2b2620' : null, '#3a3530');
      for (const m of d.group.children.slice(0, 3)) m.visible = false;
      d.group.position.set(-0.2, -0.32, -0.2);
      d.group.rotation.y = Math.PI / 2;
      d.left.rotation.x = d.right.rotation.x = -1.0;
      c.group.add(d.group);
      scene.add(c.group);
      traffic.push({ g: c.group, wheels: c.wheels, a0: (k / 9) * Math.PI * 2, r: RING - 0.4, k, scooter: false });
    }
  }
  // The new car, parked by the kerb: a family trying it out, the salesman with his hand on the roof.
  const newCar = cityCar('#FF698F');
  newCar.group.position.set(-6, 0, 13.6);
  newCar.group.rotation.y = 0.15;
  scene.add(newCar.group);
  newCar.group.add(box(0.7, 0.06, 0.06, '#FFFFFF', -0.15, 1.2, 0.0), box(0.06, 0.06, 0.7, '#FFFFFF', -0.15, 1.2, 0));
  const family = [
    person(scene, '#6074A1', '#2b2620', '#3a3530', -7.6, 0, 14.6, 0.9),
    person(scene, '#E4ADC8', null, '#FFFFFF', -6.6, 0, 15.1, 0.2),
    person(scene, '#F2CD37', null, '#6074A1', -5.6, 0, 15.2, -0.3),
    person(scene, '#3a3530', '#3a3530', '#3a3530', -4.4, 0, 14.4, -0.8),
  ];
  // Pedestrians strolling across the square's edge.
  const strollers = [0, 1, 2, 3, 4].map((k) => ({ f: person(scene, SKIN_TORSOS[(k + 2) % 9], k % 2 ? '#2b2620' : null, '#3a3530', 0, 0, 0), k }));
  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  const SPEED = 2.6;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      for (const tr of traffic) {
        const a = tr.a0 + (SPEED / tr.r) * t;
        tr.g.position.set(Math.cos(a) * tr.r, 0.04, -Math.sin(a) * tr.r);
        // Facing along the way it is going (anticlockwise seen from above).
        tr.g.rotation.y = a + Math.PI / 2;
        if (!tr.scooter) for (const w of tr.wheels) w.rotation.z = -(SPEED * t) / 0.2;
        tr.g.position.y = 0.04 + Math.abs(Math.sin(t * 9 + tr.k)) * 0.015;
      }
      if (Math.random() < 0.9) for (let k = 0; k < 2; k++) jets.burst(new Vector3(0, 3.6, 0), 2, 3.4);
      jets.update(dt, 0.7);
      // The vigile: one arm out to the traffic, the other waving it on.
      vigile.left.rotation.z = -1.5;
      vigile.right.rotation.x = -1.4 + 0.6 * Math.sin(t * 2.6);
      vigile.group.rotation.y = Math.sin(t * 0.6) * 0.8;
      for (const [k, f] of cafe.entries()) f.right.rotation.x = -0.6 - 0.5 * Math.max(0, Math.sin(t * 1.3 + k * 1.7));
      family[0].right.rotation.x = -1.2 - 0.3 * Math.sin(t * 2);
      family[1].left.rotation.x = family[1].right.rotation.x = -2.5 + 0.2 * Math.sin(t * 5);
      family[2].group.position.y = Math.abs(Math.sin(t * 6)) * 0.25;
      family[3].right.rotation.x = -2.0;
      for (const { f, k } of strollers) {
        const path = (u: number): [number, number] => {
          const a = 0.4 + k * 0.5 + u * 0.05 * (k % 2 ? 1 : -1);
          return [Math.cos(a) * 14.6, Math.sin(a) * 14.6];
        };
        follow(f, path, t, 0, 0, k);
      }
      const c = smooth(0, 12, t);
      const ang = 1.2 + c * 0.9;
      camera.position.set(Math.cos(ang) * 25, 7.5 - 2 * c, Math.sin(ang) * 25);
      camera.lookAt(0, 1.6, 0);
    },
  };
}

// ----------------------------------------------------------------- the Rome Olympics

/** A torch: a short stick with a flickering flame; returns the flame to animate. */
function torch(): { group: Group; flame: Mesh } {
  const g = new Group();
  g.add(round(0.05, 0.7, '#5c3a21', 0, 0, 0, 6));
  const flame = mesh(new ConeGeometry(0.1, 0.28, 8), glow('#ffb24a'), 0, 0.84, 0);
  g.add(flame);
  return { group: g, flame };
}

/**
 * Rome, 10 September 1960, night: the Olympic marathon's last miles along
 * the Appian Way, lined by soldiers holding torches; Abebe Bikila, barefoot,
 * pulls away from Rhadi Ben Abdesselam and breaks the tape at the Arch of
 * Constantine.
 */
function marathon(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#0b1530', '#2a3a66', 60, 200);
  scene.add(new HemisphereLight('#7d8fc8', '#1c1a24', 0.8));
  const moonL = new DirectionalLight('#c9d6ff', 0.7);
  moonL.position.set(-20, 40, 20);
  moonL.castShadow = true;
  moonL.shadow.mapSize.set(1024, 1024);
  const sc = moonL.shadow.camera;
  sc.left = sc.bottom = -40;
  sc.right = sc.top = 40;
  scene.add(moonL);
  scene.add(baseplate(240, '#6C6E68'));
  scene.add(mesh(new SphereGeometry(5, 24, 16), glow('#f4f1ea', { fog: false }), 60, 55, -120));
  // The road: old paving stones, along z toward the arch at z = -18.
  const FINISH = -14;
  scene.add(slab(5, 70, 0.12, '#A0A5A9', 0, 0, 12));
  // The Arch of Constantine: three arches, columns, the tall attic.
  const arch = new Group();
  arch.position.set(0, 0, -19);
  const stone = '#E4CD9E';
  for (const x of [-5.4, -2.6, 2.6, 5.4]) arch.add(box(1.4, 7, 3, stone, x, 0, 0));
  arch.add(box(12.2, 2.2, 3, stone, 0, 7, 0), box(12.6, 3.2, 3.2, stone, 0, 9.2, 0), box(12.8, 0.3, 3.4, '#A0A5A9', 0, 12.4, 0));
  arch.add(mesh(new CylinderGeometry(1.95, 1.95, 3, 20, 1, false, 0, Math.PI), plastic(stone), 0, 7, 0).rotateX(Math.PI / 2).rotateY(Math.PI / 2));
  for (const x of [-4, 4]) arch.add(box(1.4, 1.5, 3, stone, x, 4.8, 0));
  for (const x of [-6.2, -3.4, 3.4, 6.2]) arch.add(round(0.28, 7, '#FFFFFF', x * 0.98, 0, 1.6, 12));
  scene.add(solid(arch, 'arch', -6.4, 6.4, -1.6, 1.6, 0, 12));
  // Floodlit from below.
  for (const x of [-5, 5]) {
    const fl = new PointLight('#ffe2b0', 40, 18, 1.6);
    fl.position.set(x, 1, -14.5);
    scene.add(fl);
  }
  // The Colosseum's curve behind, a few arches lit.
  const col = new Group();
  for (let k = 0; k < 14; k++) {
    const a = -0.9 + k * 0.13;
    const x = -26 + Math.cos(a) * 18;
    const z = -40 + Math.sin(a) * 18;
    for (let lvl = 0; lvl < 3; lvl++) {
      const b = box(2.4, 3.4, 1.2, '#E4CD9E', 0, lvl * 3.6, 0);
      b.position.set(x, lvl * 3.6, z);
      b.rotation.y = -a + Math.PI / 2;
      col.add(b);
      if ((k + lvl) % 2 === 0) {
        const w = box(1.0, 1.8, 0.1, glow('#ffd27a'), 0, 0, 0);
        w.position.set(x + Math.cos(a) * 0.62, lvl * 3.6 + 0.8, z + Math.sin(a) * 0.62);
        w.rotation.y = -a + Math.PI / 2;
        col.add(w);
      }
    }
  }
  scene.add(col);
  for (const [x, z] of [[-9, 6], [9, 2], [-10, 20], [11, 18], [-12, -4], [12, 30], [-9, 34]]) scene.add(stonePine(5.5, 2.6).translateX(x).translateZ(z));
  // Soldiers lining the road, torches held high.
  const flames: Mesh[] = [];
  const flameLights: PointLight[] = [];
  for (let z = FINISH + 3; z <= 40; z += 3.2) {
    for (const s of [-1, 1]) {
      const f = person(scene, '#4f6b3a', '#4f6b3a', '#4f6b3a', s * 3.4, 0, z, -s * Math.PI / 2);
      f.right.rotation.x = -2.6;
      const tc = torch();
      inHand(f, tc.group).rotation.x = 2.6;
      tc.group.position.set(0.07, -0.42, 0.1);
      flames.push(tc.flame);
    }
    if (Math.round(z * 10) % 64 === 0 || z < FINISH + 4) {
      const pl = new PointLight('#ffa64a', 14, 9, 1.8);
      pl.position.set(0, 3, z);
      scene.add(pl);
      flameLights.push(pl);
    }
  }
  // The crowd behind the rope at the finish, with photographers.
  const crowd: { f: Fig; k: number }[] = [];
  for (let k = 0; k < 30; k++) {
    const s = k % 2 ? 1 : -1;
    const z = FINISH + 2.6 - Math.floor(k / 2) * 0.0 + (Math.floor(k / 2) % 5) * 1.0 - 3;
    const x = s * (5.0 + Math.floor(k / 10) * 0.9);
    const f = person(scene, SKIN_TORSOS[k % 9], k % 4 ? null : '#2b2620', '#3a3530', x, 0, z, -s * Math.PI / 2);
    crowd.push({ f, k });
  }
  for (const s of [-1, 1]) scene.add(box(0.05, 0.05, 6, '#FFFFFF', s * 4.4, 1.0, FINISH - 0.5), round(0.05, 1.0, '#FFFFFF', s * 4.4, 0, FINISH - 3.5, 6), round(0.05, 1.0, '#FFFFFF', s * 4.4, 0, FINISH + 2.5, 6));
  const flashes = crowd.filter((_, k) => k % 5 === 0).map(({ f }) => {
    const cam = box(0.24, 0.18, 0.16, '#3a3530', 0, 1.3, 0.25);
    const fl = box(0.12, 0.12, 0.04, glow('#ffffff'), 0, 1.42, 0.34);
    f.group.add(cam, fl);
    f.left.rotation.x = f.right.rotation.x = -1.5;
    return fl;
  });
  // The tape, held by two officials.
  const officials = [-1, 1].map((s) => person(scene, '#FFFFFF', '#3a3530', '#3a3530', s * 2.0, 0, FINISH, -s * Math.PI / 2));
  officials.forEach((o) => (o.right.rotation.x = -1.2));
  const tapeL = new Group();
  const tapeR = new Group();
  tapeL.position.set(-1.8, 1.0, FINISH);
  tapeR.position.set(1.8, 1.0, FINISH);
  tapeL.add(box(1.8, 0.06, 0.03, '#FFFFFF', 0.9, -0.03, 0));
  tapeR.add(box(1.8, 0.06, 0.03, '#FFFFFF', -0.9, -0.03, 0));
  scene.add(tapeL, tapeR);
  // The runners: Bikila in green with red shorts, number 11; Rhadi close behind.
  const bikila = person(scene, '#4b8a3c', null, '#FF698F', 0.2, 0, 22, Math.PI);
  bikila.group.add(box(0.26, 0.18, 0.02, '#FFFFFF', 0, 0.92, 0.13));
  const rhadi = person(scene, '#FF698F', null, '#FFFFFF', -0.9, 0, 25, Math.PI);
  rhadi.group.add(box(0.26, 0.18, 0.02, '#FFFFFF', 0, 0.92, 0.13));
  const lead = cityCar('#3a3530');
  scene.add(lead.group);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 400);
  const V1 = 3.3;
  const finishT = (22 - FINISH) / V1;
  return {
    scene,
    camera,
    duration: 13.5,
    update(t) {
      // Bikila runs at an even pace to the tape and slows to a jog after it; Rhadi falls back.
      const zB = t < finishT ? 22 - V1 * t : FINISH - 2.5 * smooth(finishT, finishT + 2.2, t) * 1.4;
      const zR = 25 - V1 * 0.92 * t;
      const runner = (f: Fig, z: number, k: number) => {
        const d = (f.group.userData.d ?? 0) + Math.abs(z - f.group.position.z);
        f.group.userData.d = d;
        f.group.position.z = z;
        f.group.position.y = walk(f, d, k, 0.75) + Math.abs(Math.sin(d * 2.6)) * 0.08;
        f.group.rotation.y = Math.PI;
      };
      runner(bikila, zB, 0);
      runner(rhadi, Math.max(zR, FINISH + 2.5), 1.3);
      if (t > finishT + 0.3) {
        bikila.left.rotation.x = bikila.right.rotation.x = -2.6 * smooth(finishT + 0.3, finishT + 1.2, t);
      }
      // The tape parts as he reaches it, the two ends swinging down.
      const cut = smooth(finishT - 0.05, finishT + 0.6, t);
      tapeL.rotation.z = -1.3 * cut;
      tapeR.rotation.z = 1.3 * cut;
      lead.group.position.set(0, 0, zB - 9);
      lead.group.rotation.y = Math.PI / 2;
      lead.group.visible = t < finishT - 1.2;
      flames.forEach((f, k) => {
        f.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * 11 + k * 1.7)), 1);
        f.rotation.z = Math.sin(t * 7 + k) * 0.15;
      });
      flameLights.forEach((l, k) => (l.intensity = 14 + 3 * Math.sin(t * 13 + k)));
      flashes.forEach((f, k) => (f.visible = t > finishT - 2 && Math.sin(t * 6 + k * 2.3) > 0.9));
      for (const { f, k } of crowd) {
        const cheer = smooth(finishT - 2, finishT, t);
        if (k % 5) f.right.rotation.x = -2.6 * cheer + 0.3 * Math.sin(t * 6 + k);
        f.group.position.y = Math.abs(Math.sin(t * 5 + k)) * 0.08 * cheer;
      }
      // In front of the runners, backing up the road; then aside to see the arch as he breaks the tape.
      const s = smooth(finishT - 2.5, finishT + 0.5, t);
      const run = new Vector3(2.2, 2.0, Math.max(zB, FINISH) - 6.5);
      const side = new Vector3(7.5, 3.0, FINISH + 12);
      camera.position.copy(run.lerp(side, s));
      camera.lookAt(new Vector3(0, 1.3, zB + 1).lerp(new Vector3(0, 2.6, FINISH - 1.5), s));
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^brunelleschi.s dome$/i, build: brunelleschi, caption: 'Piazza del Duomo, Florence · 25 March 1436' },
  { test: /^the sistine chapel ceiling$/i, build: sistine, caption: 'The Sistine Chapel, Rome · 31 October 1512' },
  { test: /^galileo.s telescope$/i, build: galileo, caption: 'Padua · the night of 7 January 1610' },
  { test: /^garibaldi and the thousand$/i, build: thousand, caption: 'The harbour of Marsala, Sicily · 11 May 1860' },
  { test: /^the economic miracle$/i, build: miracle, caption: 'A piazza in Rome · 1957' },
  { test: /^the rome olympics$/i, build: marathon, caption: 'The Appian Way and the Arch of Constantine, Rome · 10 September 1960' },
];
