import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  Vector3,
} from 'three';

import { baseplate, brick, brickShip, figure, LEGO, mesh, PLATE, plastic, sky, smoke, smooth, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The Netherlands in toy bricks: the boats that relieved Leiden over the
 * flooded fields, the East India Company's ships at Amsterdam, a tulip
 * auction on the eve of the crash, the Canadians rolling into a Dutch town in
 * May 1945, and the Oosterschelde barrier lowering its gates.
 */

const C = { ...LEGO };

// ================================================================ helpers

function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2'): DirectionalLight {
  scene.add(new HemisphereLight(skyC, groundC, hemi));
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -50;
  c.right = c.top = 50;
  c.far = 300;
  scene.add(d, d.target);
  return d;
}

function put<T extends Object3D>(parent: Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

const cyl = (r: number, h: number, color: string, seg = 16, r2 = r) => mesh(new CylinderGeometry(r, r2, h, seg), plastic(color));
function alongX<T extends Object3D>(o: T): T {
  o.rotation.z = -Math.PI / 2;
  return o;
}
function alongZ<T extends Object3D>(o: T): T {
  o.rotation.x = Math.PI / 2;
  return o;
}
const box = (w: number, h: number, d: number, color: string) => mesh(new BoxGeometry(w, h, d), plastic(color));
/** A box standing on y = 0 of its parent spot. */
const block = (w: number, h: number, d: number, color: string) => {
  const m = box(w, h, d, color);
  m.geometry.translate(0, h / 2, 0);
  return m;
};
const glass = () => new MeshStandardMaterial({ color: C.brightLightBlue, roughness: 0.1, transparent: true, opacity: 0.7 });

/** A slope or a roof: a box, base at y = 0, its top pulled back to the -X face (slope) or the centre line along X (ridge). */
function prism(lx: number, h: number, wz: number, color: string, mode: 'ridge' | 'slope' = 'slope'): Mesh {
  const geo = new BoxGeometry(lx, h, wz);
  geo.translate(0, h / 2, 0);
  const p = geo.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < h / 2) continue;
    if (mode === 'ridge') p.setZ(i, 0);
    else if (p.getX(i) > 0) p.setX(i, -lx / 2);
  }
  geo.computeVertexNormals();
  return mesh(geo, plastic(color));
}

/** A big slab with a studded top (quays, dykes, islands), its base at y = 0. */
function slab(w: number, d: number, h: number, color: string): Mesh {
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.4 });
  const side = plastic(color);
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.geometry.translate(0, h / 2, 0);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A flag of stripes hung from its top-left corner, facing +Z. */
function bands(colors: string[], w: number, h: number, vertical = false): Group {
  const g = new Group();
  const n = colors.length;
  colors.forEach((c, k) => {
    if (vertical) put(g, box(w / n, h, 0.05, c), (k + 0.5) * (w / n), -h / 2, 0);
    else put(g, box(w, h / n, 0.05, c), w / 2, -(k + 0.5) * (h / n), 0);
  });
  return g;
}
/** The Prince's flag of the Revolt and the Republic: orange, white, blue. */
const princeFlag = (w = 1.2, h = 0.8) => bands([C.brightLightOrange, C.white, C.sandBlue], w, h);
/** The later Dutch flag: red, white, blue. */
const dutchFlag = (w = 1.2, h = 0.8) => bands(['#c8102e', C.white, C.sandBlue], w, h);

function flagPole(flag: Group, h = 3, color: string = C.lightBluishGray): { group: Group; flag: Group } {
  const g = new Group();
  put(g, cyl(0.05, h, color, 8), 0, h / 2);
  put(g, cyl(0.08, 0.08, C.brightLightOrange, 8), 0, h + 0.04);
  put(g, flag, 0.05, h - 0.02, 0);
  return { group: g, flag };
}
function flutter(flag: Object3D, t: number, k = 0, amount = 0.28): void {
  flag.rotation.y = Math.sin(t * 4.2 + k * 1.7) * amount + Math.sin(t * 7.3 + k) * amount * 0.3;
}

type Fig = ReturnType<typeof figure>;

function person(parent: Object3D, torso: string, hat: string | null, legs: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = figure(torso, hat, legs);
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  return f;
}

/** Swing a minifigure's legs from the hips by `a` radians (a stride). */
function stride(f: Fig, a: number): void {
  f.group.children.slice(0, 2).forEach((leg, i) => {
    const s = i ? a : -a;
    leg.rotation.x = s;
    leg.position.y = 0.52 - 0.26 * Math.cos(s);
    leg.position.z = -0.26 * Math.sin(s);
  });
}
/** Seat a minifigure (legs forward). */
function sit(f: Fig): void {
  for (const leg of f.group.children.slice(0, 2)) {
    leg.rotation.x = -Math.PI / 2;
    leg.position.set(leg.position.x, 0.5, 0.2);
  }
  f.group.position.y -= 0.4;
}

function inHand<T extends Object3D>(f: Fig, o: T, side: 'left' | 'right' = 'right'): T {
  put(f[side], o, side === 'right' ? 0.07 : -0.07, -0.44, 0.08);
  return o;
}

/** A broad-brimmed hat and a white ruff: a Golden Age burgher. */
function burgher(f: Fig, brim = '#3a3530'): Fig {
  put(f.group, cyl(0.3, 0.04, brim, 18), 0, 1.53);
  put(f.group, cyl(0.17, 0.05, C.white, 16, 0.2), 0, 1.15);
  return f;
}

/** A brick tree with a round green crown. */
function leafyTree(scale = 1, greens: [string, string] = [C.yellowishGreen, C.sandGreen]): Group {
  const g = new Group();
  put(g, cyl(0.16, 1.4 * scale, C.mediumNougat, 10), 0, 0.7 * scale);
  put(g, brick(4, 4, 3, greens[0]), 0, 1.3 * scale);
  put(g, brick(3, 3, 3, greens[0]), 0, 1.3 * scale + 0.48);
  put(g, brick(4, 2, 3, greens[1]), 0, 1.3 * scale + 0.24, 0);
  return g;
}

/**
 * A Dutch gabled house, its facade facing +Z: brick walls, rows of
 * white-framed windows, a stepped gable in front of a steep roof whose ridge
 * runs back from the street, and (optionally) a hoist beam at the top.
 */
function gableHouse(w: number, d: number, plates: number, wall: string, roof: string = C.darkBluishGray, o: { steps?: number; hoist?: boolean; door?: string } = {}): Group {
  const g = new Group();
  const W = w * STUD;
  const D = d * STUD;
  const H = plates * PLATE;
  g.add(brick(w, d, plates, wall, false));
  // Windows: dark panes in white frames, on the facade.
  const rows = Math.max(1, Math.floor((H - 0.6) / 1.1));
  const cols = Math.max(1, Math.floor(W / 0.95));
  const frames = new InstancedMesh(new BoxGeometry(0.5, 0.72, 0.05), plastic(C.white), rows * cols);
  const panes = new InstancedMesh(new BoxGeometry(0.36, 0.56, 0.05), plastic(C.sandBlue), rows * cols);
  const m = new Matrix4();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * (W / cols);
      const y = 1.25 + r * 1.1;
      frames.setMatrixAt(k, m.makeTranslation(x, y, D / 2 + 0.02));
      panes.setMatrixAt(k++, m.makeTranslation(x, y, D / 2 + 0.04));
    }
  }
  g.add(frames, panes);
  put(g, block(0.6, 0.95, 0.06, o.door ?? C.sandGreen), W / 2 - 0.55, 0, D / 2 + 0.02);
  // The roof, its ridge front to back, and the stepped gable in front of it.
  const gh = Math.min(W * 0.75, 3.2);
  const r = prism(D - 0.1, gh, W, roof, 'ridge');
  r.rotation.y = Math.PI / 2;
  put(g, r, 0, H, -0.05);
  const steps = o.steps ?? 4;
  for (let i = 0; i < steps; i++) {
    const sw = W * (1 - i / steps) - (i ? 0.1 : 0);
    put(g, block(sw, gh / steps, 0.3, wall), 0, H + (i * gh) / steps, D / 2 - 0.15);
    put(g, block(sw + 0.08, 0.08, 0.36, C.white), 0, H + ((i + 1) * gh) / steps - 0.04, D / 2 - 0.15);
  }
  // A window in the gable, and the hoist beam above it.
  put(g, block(0.42, 0.6, 0.05, C.white), 0, H + 0.4, D / 2 + 0.01);
  if (o.hoist) put(g, box(0.16, 0.16, 0.9, C.mediumNougat), 0, H + gh - 0.3, D / 2 + 0.3);
  return g;
}

/** A Dutch windmill: a tapered tower, a cap, and four lattice sails on the front (+Z). */
function windmill(tower: string = C.darkBluishGray, h = 7): { group: Group; sails: Group } {
  const g = new Group();
  put(g, cyl(1.25, h, tower, 8, 1.8), 0, h / 2);
  put(g, cyl(2.4, 0.16, C.mediumNougat, 8), 0, h * 0.35); // the stage, a gallery round the tower
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    put(g, box(0.06, 0.6, 0.06, C.mediumNougat), Math.cos(a) * 2.3, h * 0.35 + 0.38, Math.sin(a) * 2.3);
  }
  put(g, block(0.6, 1.0, 0.06, C.sandGreen), 0, 0, 1.76);
  put(g, block(0.4, 0.5, 0.06, C.white), 0, h * 0.6, 1.5);
  const cap = prism(2.6, 1.4, 2.6, C.mediumNougat, 'ridge');
  cap.rotation.y = Math.PI / 2;
  put(g, cap, 0, h, 0);
  const sails = new Group();
  sails.position.set(0, h + 0.4, 1.6);
  put(sails, alongZ(cyl(0.2, 0.6, C.mediumNougat, 10)), 0, 0, 0);
  for (let k = 0; k < 4; k++) {
    const arm = new Group();
    arm.rotation.z = (k * Math.PI) / 2;
    put(arm, box(0.16, 5.6, 0.12, C.mediumNougat), 0, 2.8, 0.2);
    put(arm, box(0.9, 4.4, 0.04, C.white), 0.55, 3.3, 0.24);
    for (let j = 0; j < 6; j++) put(arm, box(1.0, 0.06, 0.08, C.mediumNougat), 0.5, 1.3 + j * 0.8, 0.27);
    sails.add(arm);
  }
  g.add(sails);
  return { group: g, sails };
}

/** A hull stacked from bricks, narrowing to the bow (+X). */
function hull(len: number, beam: number, layers: { plates: number; color: string; studs?: boolean }[], slice = 4, y0 = 0) {
  const g = new Group();
  const n = Math.round(len / slice);
  const bowN = Math.max(2, Math.round(n * 0.3));
  let y = y0;
  for (const layer of layers) {
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * slice * STUD;
      const bow = Math.max(0, (k - (n - 1 - bowN)) / bowN);
      const stern = k === 0 ? 0.8 : 1;
      const b = Math.max(2, Math.round(beam * stern * (1 - 0.78 * bow * bow)));
      put(g, brick(slice, b, layer.plates, layer.color, layer.studs ?? false), x, y, 0);
    }
    y += layer.plates * PLATE;
  }
  return { group: g, top: y };
}

/** Ease out: from a at u = 0 to b at u = 1, decelerating, no sudden stop. */
const easeOut = (a: number, b: number, t: number, T: number) => {
  const u = Math.min(1, Math.max(0, t / T));
  return a + (b - a) * (1 - (1 - u) * (1 - u));
};

// ---------------------------------------------------------- 1945 hardware

function star(r: number, color: string): Mesh {
  const s = new Shape();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.42 : r;
    if (k) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return mesh(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), plastic(color));
}
function rings(colors: string[], radii: number[]): Group {
  const g = new Group();
  colors.forEach((c, k) => {
    const d = alongZ(cyl(radii[k], 0.03, c, 24));
    d.position.z = k * 0.012;
    g.add(d);
  });
  return g;
}
/** The Allied white star (on the Canadians' vehicles), or RAF roundels. */
function mark(kind: 'star' | 'raf', r: number): Group {
  if (kind === 'raf') return rings([C.sandBlue, C.white, '#c8102e'], [r, r * 0.66, r * 0.36]);
  const g = rings([C.white], [r]);
  put(g, star(r * 0.85, C.white), 0, 0, 0.03);
  put(g, rings([C.sandGreen], [r * 0.86]), 0, 0, 0.015);
  return g;
}

const OLIVE = '#4f6b3a';

/** A Sherman: tracks, a fender plate, the hull with its glacis, a round turret and gun. Nose toward +X. */
function sherman(commander: string | null = OLIVE): { group: Group; turret: Group } {
  const g = new Group();
  const L = 10 * STUD;
  const W = 6 * STUD;
  for (const s of [-1, 1]) {
    put(g, box(L + 0.2, 0.55, 0.5, C.darkBluishGray), 0, 0.28, s * (W / 2 - 0.25));
    for (let k = 0; k < 5; k++) put(g, alongZ(cyl(0.2, 0.06, C.lightBluishGray, 12)), -L / 2 + 0.35 + (k * (L - 0.7)) / 4, 0.27, s * (W / 2 + 0.01));
  }
  put(g, brick(11, 6, 1, OLIVE), 0, 0.55, 0);
  const hullY = 0.55 + PLATE;
  put(g, brick(7, 4, 4, OLIVE), -0.4, hullY, 0);
  const top = hullY + 4 * PLATE;
  put(g, prism(0.9, 4 * PLATE, 4 * STUD, OLIVE), -0.4 + 1.4 + 0.45, hullY, 0);
  const turret = new Group();
  turret.position.set(-0.2, top, 0);
  g.add(turret);
  put(turret, cyl(0.8, 0.62, OLIVE, 12, 0.9), 0, 0.31);
  put(turret, alongX(cyl(0.3, 0.3, OLIVE, 12)), 0.85, 0.32);
  put(turret, alongX(cyl(0.07, 1.6, C.darkBluishGray, 10)), 0.95 + 0.8, 0.31);
  put(turret, cyl(0.22, 0.1, C.darkBluishGray, 12), -0.2, 0.67, 0.2);
  put(turret, cyl(0.025, 1.8, C.darkBluishGray, 6), -0.6, 1.5, -0.4);
  if (commander) {
    const f = figure(commander, OLIVE, commander);
    f.group.position.set(-0.2, 0.62 - 0.95, 0.2);
    turret.add(f.group);
    turret.userData.commander = f;
  }
  for (const s of [-1, 1]) {
    const m = mark('star', 0.26);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    put(turret, m, 0, 0.32, s * 0.88);
  }
  return { group: g, turret };
}

/** A three-ton lorry with a canvas tilt; nose toward +X; `seats` in the back. */
function lorry(): { group: Group; wheels: Mesh[]; seats: Vector3[] } {
  const g = new Group();
  const wheels: Mesh[] = [];
  for (const x of [1.4, -0.7, -1.5]) for (const z of [-0.86, 0.86]) wheels.push(put(g, alongZ(cyl(0.36, 0.26, C.darkBluishGray, 14)), x, 0.36, z));
  put(g, brick(11, 4, 1, C.darkBluishGray, false), 0, 0.36);
  put(g, brick(3, 4, 6, OLIVE), 1.0, 0.52);
  put(g, brick(2, 4, 3, OLIVE), 1.9, 0.52);
  put(g, mesh(new BoxGeometry(0.04, 0.34, 1.3), glass()), 1.61, 1.2);
  put(g, brick(7, 5, 2, OLIVE, false), -0.95, 0.52);
  // An open back (the tilt rolled forward) so the soldiers riding in it can wave.
  put(g, block(0.1, 0.5, 1.9, OLIVE), -2.35, 0.84);
  for (const z of [-0.95, 0.95]) put(g, block(2.7, 0.4, 0.08, OLIVE), -0.95, 0.84, z);
  put(g, alongZ(cyl(0.25, 1.9, C.tan, 12)), -0.1, 1.45, 0);
  for (const s of [-1, 1]) {
    const m = mark('star', 0.2);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    put(g, m, 1.0, 1.05, s * 0.82);
  }
  const seats = [new Vector3(-0.6, 0.84, 0.45), new Vector3(-0.6, 0.84, -0.45), new Vector3(-1.6, 0.84, 0.45), new Vector3(-1.6, 0.84, -0.45)];
  return { group: g, wheels, seats };
}

/** A Jeep; nose toward +X. */
function jeep(): { group: Group; wheels: Mesh[]; seats: Vector3[] } {
  const g = new Group();
  const wheels: Mesh[] = [];
  for (const x of [-1.0, 1.0]) for (const z of [-0.86, 0.86]) wheels.push(put(g, alongZ(cyl(0.3, 0.24, C.darkBluishGray, 14)), x, 0.3, z));
  put(g, brick(8, 4, 2, OLIVE, false), 0, 0.3);
  put(g, brick(3, 4, 2, OLIVE), 1.0, 0.62);
  put(g, mesh(new BoxGeometry(0.04, 0.42, 1.4), glass()), 0.42, 1.15);
  for (const x of [-0.25, -1.05]) put(g, box(0.12, 0.42, 1.36, C.darkBluishGray), x, 0.83);
  const m = mark('star', 0.22);
  m.rotation.x = -Math.PI / 2;
  put(g, m, 1.0, 0.98, 0);
  const seats = [new Vector3(-0.05, 0.62, 0.38), new Vector3(-0.05, 0.62, -0.38), new Vector3(-0.85, 0.62, 0.38), new Vector3(-0.85, 0.62, -0.38)];
  return { group: g, wheels, seats };
}

function ride(parent: Object3D, f: Fig, at: Vector3): Fig {
  f.group.position.copy(at);
  sit(f);
  f.group.rotation.y = Math.PI / 2;
  parent.add(f.group);
  return f;
}

/** A four-engined bomber (a Lancaster): nose toward +X, span along Z, YZX rotation for `aim`. */
function bomber(): { group: Group; props: Group[]; bay: Object3D } {
  const g = new Group();
  g.rotation.order = 'YZX';
  const props: Group[] = [];
  const body = '#3a3a3c';
  const L = 14 * STUD;
  const H = 5 * PLATE;
  put(g, brick(14, 3, 5, body), 0, 0, 0);
  put(g, brick(5, 2, 4, body), -L / 2 - 0.9, 0.16, 0);
  put(g, alongX(mesh(new SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass())), L / 2, H / 2, 0);
  put(g, mesh(new BoxGeometry(0.8, 0.32, 0.9), glass()), L / 2 - 0.9, H + 0.05, 0);
  put(g, brick(5, 30, 1, body), 0.7, 0.3, 0);
  for (const z of [-1.9, 1.9, -3.9, 3.9]) {
    put(g, alongX(cyl(0.32, 1.5, body, 14)), 1.6, 0.5, z);
    const hub = new Group();
    hub.position.set(2.45, 0.5, z);
    hub.add(alongX(mesh(new ConeGeometry(0.15, 0.32, 12), plastic(C.lightBluishGray))));
    const b1 = brick(1, 4, 1, C.darkBluishGray, false);
    b1.position.set(-0.08, -PLATE / 2, 0);
    const b2 = brick(1, 4, 1, C.darkBluishGray, false);
    b2.rotation.x = Math.PI / 2;
    b2.position.set(-0.08, 0, -PLATE / 2);
    hub.add(b1, b2);
    props.push(hub);
    g.add(hub);
  }
  put(g, brick(3, 11, 1, body), -L / 2 - 1.5, 0.48, 0);
  for (const z of [-2.1, 2.1]) put(g, brick(2, 1, 6, body, false), -L / 2 - 1.5, 0.64, z);
  for (const z of [4.6, -4.6]) {
    const m = mark('raf', 0.45);
    m.rotation.x = -Math.PI / 2;
    put(g, m, 0.7, 0.48, z);
  }
  for (const s of [-1, 1]) {
    const m = rings([C.brightLightOrange, C.sandBlue, C.white, '#c8102e'], [0.34, 0.28, 0.19, 0.1]);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    put(g, m, -1.9, H * 0.5, s * 0.61);
  }
  const bay = new Object3D();
  bay.position.set(0, -0.1, 0);
  g.add(bay);
  return { group: g, props, bay };
}

function aim(g: Object3D, v: Vector3, bank = 0): void {
  g.rotation.set(bank, Math.atan2(-v.z, v.x), Math.atan2(v.y, Math.hypot(v.x, v.z)));
}
/** Fly along p(t): placed, pointed along its velocity, banked by its rate of turn. */
function flyPath(g: Object3D, p: (t: number) => Vector3, t: number, bankK = 0.6): void {
  const a = p(t);
  const b = p(t + 0.06);
  const c = p(t + 0.12);
  const v1 = b.clone().sub(a);
  const v2 = c.clone().sub(b);
  const turn = Math.atan2(v1.x * v2.z - v1.z * v2.x, v1.x * v2.x + v1.z * v2.z);
  g.position.copy(a);
  aim(g, v1, Math.max(-1.1, Math.min(1.1, -turn * bankK * 30)));
}

// =========================================================== 1. Leiden, 1574

/** 3 October 1574: the rebel fleet sails over the flooded fields to the walls of Leiden with bread and herring. */
function leiden(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 230);
  light(scene, '#eaf2ff', '#6a7a52', 1.05, 2.0, [-30, 45, 35], '#fff0d8');
  // Drowned polders: a green baseplate under a sheet of studded floodwater.
  scene.add(baseplate(240, C.yellowishGreen));
  const flood = water(200, '#36AEBF', 0.1, 90, true);
  flood.mesh.position.y = 0.35;
  scene.add(flood.mesh);
  // What still shows above the flood: treetops, a farm roof, fence posts, a haystack.
  for (const [x, z, s] of [[12, 8, 1.1], [15, 2, 1.0], [-11, 14, 1.2], [13, 18, 0.9], [-9, 22, 1.1], [18, 12, 1.0], [11, -3, 0.8], [-24, 6, 1.0]] as [number, number, number][]) put(scene, leafyTree(s), x, -0.9, z);
  put(scene, prism(4.2, 1.6, 3.2, C.mediumNougat, 'ridge'), 16, 0.1, 6.5);
  put(scene, block(0.5, 1.2, 0.5, C.darkBluishGray), 17, 0.5, 6.0);
  for (let k = 0; k < 9; k++) put(scene, block(0.14, 0.7, 0.14, C.mediumNougat), 9.8 + (k % 3) * 0.1, 0, 4 + k * 2.2);
  put(scene, cyl(0.9, 1.4, C.tan, 12, 1.2), -10, 0.0, 9);
  put(scene, mesh(new ConeGeometry(0.95, 0.9, 12), plastic(C.tan)), -10, 1.85, 9);
  // A dyke on the left, still dry, with its windmill and people waving from it.
  put(scene, slab(7, 160, 1.0, C.sandGreen), -18.5, 0, -10);
  const mill = windmill(C.darkBluishGray, 7);
  put(scene, mill.group, -18.5, 1.0, -1);
  for (const z of [-24, -16, 12, 22]) put(scene, leafyTree(1.0), -19.5, 1.0, z);
  const dykeFolk = [6, 7.4, 9, 16.5, 18].map((z, k) => person(scene, [C.tan, C.sandBlue, C.white, C.mediumNougat, C.lavender][k], k % 2 ? null : '#3a3530', C.darkBluishGray, -16.4, 1.0, z, Math.PI / 2 + 0.3));

  // Leiden: its wall, two round towers and the gate, a quay in front, rooftops and a church tower behind.
  const wallC = C.mediumNougat;
  put(scene, block(30, 3.4, 1.8, wallC), 0, 0, -12.2);
  for (let k = 0; k < 19; k++) put(scene, brick(2, 1, 3, wallC), -14.4 + k * 1.6, 3.4, -11.5);
  for (const x of [-8.5, 8.5]) {
    put(scene, cyl(2.0, 5.6, wallC, 20), x, 2.8, -11.8);
    put(scene, mesh(new ConeGeometry(2.3, 2.2, 20), plastic(C.darkBluishGray)), x, 6.7, -11.8);
  }
  put(scene, block(5.2, 6.0, 2.6, C.tan), 0, 0, -12.2);
  put(scene, block(2.2, 2.6, 0.1, '#3a3530'), 0, 0.6, -10.85);
  put(scene, prism(5.4, 1.8, 2.8, C.darkBluishGray, 'ridge'), 0, 6.0, -12.2);
  const gateFlag = flagPole(princeFlag(1.4, 0.9), 2.4, C.mediumNougat);
  put(scene, gateFlag.group, 0, 7.6, -12.2);
  put(scene, slab(12, 2.6, 0.75, C.lightBluishGray), 0, 0, -10.0);
  const roofs = [C.white, C.tan, C.mediumNougat, C.lightNougat, C.tan, C.white];
  for (let k = 0; k < 9; k++) put(scene, gableHouse(7, 8, 34 + (k % 3) * 6, roofs[k % 6], C.darkBluishGray, { steps: 4 }), -16 + k * 4, 0, -17 - (k % 2) * 2.5);
  put(scene, block(3, 13, 3, C.tan), 5.5, 0, -22);
  put(scene, mesh(new ConeGeometry(1.9, 4.5, 4), plastic(C.darkBluishGray)), 5.5, 15.2, -22).rotation.y = Math.PI / 4;
  // Leideners on the wall walk and on the quay, thin from the siege, cheering.
  const coats = [C.white, C.tan, C.sandBlue, C.mediumNougat, C.lavender, C.lightBluishGray, C.brightLightOrange];
  const onWall: Fig[] = [];
  for (const x of [-13.5, -12, -11, -5.5, -4.4, -3.3, 3.4, 4.5, 5.6, 11, 12.2, 13.4]) onWall.push(person(scene, coats[onWall.length % 7], onWall.length % 3 ? '#3a3530' : null, C.darkBluishGray, x + Math.sin(x) * 0.15, 3.4, -12.6, 0));
  const onQuay: Fig[] = [];
  for (const x of [-5.2, -4.0, -2.9, -1.4, 1.4, 2.8, 4.0, 5.2]) onQuay.push(person(scene, coats[(onQuay.length + 3) % 7], onQuay.length % 2 ? C.white : null, C.darkBluishGray, x, 0.75, -9.9, 0));

  // The relief fleet: flat-bottomed barges under sail and pole, the Prince's flag at the masthead.
  const lanes = [
    { x: -5.6, z0: 30, stop: -5.4, T: 8.2 },
    { x: -1.6, z0: 24, stop: -4.85, T: 7.4 },
    { x: 2.4, z0: 34, stop: -4.85, T: 9.0 },
    { x: 6.6, z0: 40, stop: -5.4, T: 10.2 },
  ];
  const boats = lanes.map((lane, i) => {
    const g = new Group();
    const h = hull(14, 5, [{ plates: 3, color: i % 2 ? C.mediumNougat : '#8a5a32' }, { plates: 1, color: C.tan, studs: true }], 2, -0.3);
    g.add(h.group);
    const top = h.top;
    put(g, cyl(0.07, 5.2, C.mediumNougat, 8), 0.3, top + 2.6);
    // The square sail hangs from its yard; it is brailed up as the boat comes alongside.
    const sail = put(g, new Group(), 0.38, top + 4.5, 0);
    put(sail, box(0.06, 2.4, 2.3, C.white), 0, -1.2, 0);
    put(g, box(0.1, 0.1, 2.5, C.mediumNougat), 0.3, top + 4.5);
    const fl = flagPole(princeFlag(0.8, 0.5), 0.6, C.mediumNougat);
    put(g, fl.group, 0.3, top + 5.1);
    fl.flag.rotation.y = -Math.PI / 2;
    // Crew: a man at the bow with the bread, two with baskets of herring, a poler at the stern.
    const bow = person(g, [C.sandBlue, '#8c2f2f', C.tan, C.sandGreen][i], C.darkBluishGray, C.tan, 1.8, top, 0, Math.PI / 2);
    const loaf = inHand(bow, alongZ(cyl(0.14, 0.42, C.tan, 10)));
    const mid = [0.5, -0.5].map((z, j) => {
      const f = person(g, [C.white, C.mediumNougat][j], j ? '#3a3530' : null, C.sandBlue, -0.9, top, z, Math.PI / 2);
      const basket = put(g, cyl(0.28, 0.32, C.mediumNougat, 12, 0.22), -0.4, top, z * 1.6);
      for (let q = 0; q < 3; q++) put(basket, alongX(cyl(0.05, 0.36, C.lightBluishGray, 6)), 0, 0.34, (q - 1) * 0.12);
      return f;
    });
    const poler = person(g, C.lightBluishGray, '#3a3530', C.darkBluishGray, -2.2, top, 0, Math.PI / 2);
    const pole = put(poler.right, cyl(0.03, 3.6, C.mediumNougat, 6), 0.07, -0.4, 0.05);
    pole.rotation.x = 0.5;
    g.rotation.y = Math.PI / 2; // bow (+X) toward the city (-Z)
    scene.add(g);
    return { g, lane, bow, loaf, mid, poler, fl: fl.flag, top, sail };
  });
  // Bread handed up to the quay: a loaf flying from the boatmen to two of the Leideners.
  const given = [1, 2].map((b, k) => ({ boat: boats[b], to: onQuay[k ? 5 : 2], at: 10.0 + k * 0.6, fly: put(scene, alongZ(cyl(0.14, 0.42, C.tan, 10)), 0, -99, 0), held: inHand(onQuay[k ? 5 : 2], alongZ(cyl(0.14, 0.42, C.tan, 10))) }));
  for (const gv of given) gv.held.visible = false;
  const chimney = smoke(120, '#f2f2f2', 1.4);
  scene.add(chimney.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const a = new Vector3();
  const b = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      flood.update(t);
      mill.sails.rotation.z = -t * 0.9;
      for (const [i, bt] of boats.entries()) {
        const z = easeOut(bt.lane.z0, bt.lane.stop, t, bt.lane.T);
        const y = flood.height(bt.lane.x, z, t) + 0.35;
        bt.g.position.set(bt.lane.x, y + 0.3, z);
        bt.sail.scale.y = 1 - 0.88 * smooth(bt.lane.T - 1.6, bt.lane.T + 0.2, t);
        bt.g.rotation.z = Math.sin(t * 1.3 + i) * 0.02;
        flutter(bt.fl, t, i, 0.3);
        const moving = t < bt.lane.T;
        // The poler pushes: lean in, stroke, recover.
        const ph = (t * 0.9 + i * 0.3) % 1;
        bt.poler.right.rotation.x = moving ? -0.6 - 0.6 * Math.sin(ph * Math.PI * 2) : -0.3;
        bt.poler.left.rotation.x = bt.poler.right.rotation.x;
        const arrived = smooth(bt.lane.T - 0.5, bt.lane.T + 0.3, t);
        bt.bow.right.rotation.x = -0.4 - 2.2 * arrived + Math.sin(t * 5 + i) * 0.15 * arrived;
        bt.bow.left.rotation.x = -2.4 * arrived * (0.6 + 0.4 * Math.sin(t * 6 + i));
        for (const [j, f] of bt.mid.entries()) f.right.rotation.x = -0.3 - 2.3 * arrived * (0.5 + 0.5 * Math.sin(t * 7 + j + i));
      }
      for (const gv of given) {
        const u = (t - gv.at) / 0.7;
        gv.boat.loaf.visible = u < 0;
        gv.held.visible = u >= 1;
        gv.fly.visible = u >= 0 && u < 1;
        if (gv.fly.visible) {
          gv.boat.loaf.getWorldPosition(a);
          gv.held.getWorldPosition(b);
          gv.fly.position.lerpVectors(a, b, u);
          gv.fly.position.y += Math.sin(u * Math.PI) * 1.6;
          gv.fly.rotation.y = u * 3;
        }
      }
      // The town cheers as the sails come close; the two with bread hold it high.
      const near = smooth(4, 7, t);
      for (const [k, f] of onWall.entries()) {
        const w = Math.sin(t * 7 + k * 1.3);
        f.right.rotation.x = -0.2 - 2.5 * near - w * 0.3 * near;
        f.left.rotation.x = k % 2 ? -0.2 - 2.3 * near + w * 0.3 * near : -0.2;
        f.group.position.y = 3.4 + Math.max(0, Math.sin(t * 6 + k)) * 0.12 * near;
      }
      for (const [k, f] of onQuay.entries()) {
        const reach = smooth(8.5, 9.5, t);
        if (k === 2 || k === 5) {
          const got = smooth(10.6 + (k === 5 ? 0.6 : 0), 11.2 + (k === 5 ? 0.6 : 0), t);
          f.right.rotation.x = -1.4 * reach - 1.4 * got;
          f.left.rotation.x = -1.2 * reach * (1 - got) - 2.4 * got;
        } else {
          f.right.rotation.x = -0.3 - 2.3 * near + Math.sin(t * 8 + k) * 0.3 * near;
          f.left.rotation.x = -0.3 - 1.0 * reach;
        }
      }
      for (const [k, f] of dykeFolk.entries()) f.right.rotation.x = -2.6 + Math.sin(t * 6 + k) * 0.4;
      flutter(gateFlag.flag, t, 7, 0.35);
      if (Math.random() < 0.25) chimney.emit(new Vector3(-12 + Math.floor(Math.random() * 5) * 8, 8.5, -18), 1, new Vector3(0.6, 1.0, 0), 0.3);
      chimney.update(dt, 5);
      const c = smooth(0, 12, t);
      camera.position.set(13 - 18 * c, 7.5 - 2.6 * c, 40 - 30 * c);
      camera.lookAt(1 - 2 * c, 2.2 + 0.6 * c, -6 - 4 * c);
    },
  };
}

// ======================================================= 2. Amsterdam, 1602

/** Amsterdam, 1602: East Indiamen at the quay, a crane swinging cargo ashore, another ship sailing out for the Indies. */
function eastIndiaCompany(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eef4ff', '#7a7a6a', 1.05, 2.0, [25, 45, 40]);
  const harbour = water(220, '#36AEBF', 0.12, 90, true);
  scene.add(harbour.mesh);
  scene.add(baseplate(300, C.lightBluishGray).translateY(-1.5));
  // The quay, and the merchants' warehouses along it: tall, gabled, with hoist beams.
  put(scene, slab(90, 11, 1.6, C.lightBluishGray), 0, -0.6, -5.5);
  const walls = [C.mediumNougat, C.tan, '#6b3a22', C.lightNougat, C.mediumNougat, C.white, '#6b3a22', C.tan];
  for (let k = 0; k < 13; k++) put(scene, gableHouse(9, 8, 30 + ((k * 5) % 3) * 6, walls[k % 8], C.darkBluishGray, { steps: 3 + (k % 3), hoist: true, door: k % 2 ? C.sandGreen : '#3a3530' }), -38 + k * 6.2, 1.0, -9.4);
  // A church tower behind the roofs (the Oude Kerk), bollards and barrel stacks on the quay.
  put(scene, block(3.4, 16, 3.4, C.tan), -4, 1.0, -17);
  put(scene, mesh(new ConeGeometry(2.0, 5, 8), plastic(C.darkBluishGray)), -4, 19.5, -17);
  for (let k = 0; k < 12; k++) put(scene, cyl(0.2, 0.45, C.darkBluishGray, 10), -33 + k * 6, 1.22, -0.6);
  const barrel = (x: number, y: number, z: number) => {
    put(scene, cyl(0.36, 0.85, C.mediumNougat, 14), x, y + 0.425, z);
    put(scene, cyl(0.38, 0.06, C.darkBluishGray, 14), x, y + 0.2, z);
    put(scene, cyl(0.38, 0.06, C.darkBluishGray, 14), x, y + 0.65, z);
  };
  for (const [x, y] of [[-12, 1], [-11.2, 1], [-10.4, 1], [-11.6, 1.85], [-10.8, 1.85], [-20, 1], [-19.2, 1]] as [number, number][]) barrel(x, y, -1.6);
  for (const x of [11.5, 12.4]) put(scene, brick(2, 2, 3, C.tan), x, 1.0, -1.8);

  // The East Indiamen at the quay: sails furled, the Prince's flag at the mainmast.
  const ships = [[-6, 3.8], [19, 3.8]].map(([x, z], k) => {
    const s = brickShip({ sails: 'furled', hull: k ? '#6b3a22' : '#7a4a28' });
    s.group.position.set(x, -0.55, z);
    scene.add(s.group);
    const fl = flagPole(princeFlag(1.6, 1.0), 0.8, C.mediumNougat);
    put(s.group, fl.group, -0.6, s.deck + 12);
    // Sailors on deck.
    const crew = [[2.5, 0.8], [-2.2, -0.9], [-3.0, 1.0]].map(([cx, cz], j) => person(s.group, [C.white, C.sandBlue, '#8c2f2f'][j], j === 1 ? '#8c2f2f' : null, C.sandBlue, cx, s.deck, cz, j ? 0 : Math.PI));
    return { s, fl: fl.flag, crew };
  });
  // A gangway from the first ship to the quay.
  const plank = put(scene, box(1.0, 0.1, 2.2, C.mediumNougat), -9.5, 1.42, 0.9);
  plank.rotation.x = -0.26;
  // The crane on the quay: a timber post, a turning jib, its rope and a bale of cargo.
  const craneX = 2.6;
  const craneZ = -1.6;
  put(scene, brick(4, 4, 3, C.lightBluishGray), craneX, 1.0, craneZ);
  put(scene, cyl(0.35, 7.6, C.mediumNougat, 10), craneX, 1.48 + 3.8, craneZ);
  const jib = new Group();
  jib.position.set(craneX, 8.9, craneZ);
  scene.add(jib);
  const JIB = 5.7;
  put(jib, box(0.3, 0.3, JIB + 0.6, C.mediumNougat), 0, 0, JIB / 2 - 0.3);
  const brace = put(jib, box(0.16, 0.16, 3.2, C.mediumNougat), 0, -1.0, 1.4);
  brace.rotation.x = 0.62;
  put(jib, cyl(0.16, 0.3, C.darkBluishGray, 10), 0, -0.2, JIB).rotation.z = Math.PI / 2;
  const ropeGeo = new BufferGeometry();
  ropeGeo.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3));
  const rope = new LineSegments(ropeGeo, new LineBasicMaterial({ color: '#2a2018' }));
  scene.add(rope);
  const load = new Group();
  put(load, brick(2, 2, 3, C.tan), 0, 0, 0);
  put(load, box(0.84, 0.05, 0.84, C.mediumNougat), 0, 0.5, 0);
  scene.add(load);
  // The deck spot under the jib, and the quay spot it swings to.
  const angle0 = Math.atan2(0.0 - craneX, 3.8 - craneZ);
  const angle1 = Math.atan2(5.6, 0.4);
  const deckY = ships[0].s.deck - 0.55;
  // The workers at the crane, and the merchants walking the quay.
  const craneHands = [[-0.6, 1.0], [0.7, 1.1]].map(([dx, dz], k) => person(scene, [C.white, C.tan][k], '#3a3530', C.mediumNougat, craneX + dx * 1.6, 1.0, craneZ + dz - 2.3, 0));
  const walkers = Array.from({ length: 10 }, (_, k) => {
    const dir = k % 2 ? 1 : -1;
    const merchant = k % 3 !== 2;
    const f = person(scene, merchant ? '#2b2620' : [C.white, C.tan, C.sandBlue][k % 3], merchant ? null : '#3a3530', merchant ? '#2b2620' : C.darkBluishGray, 0, 1.0, 0, 0);
    if (merchant) burgher(f);
    else put(f.group, cyl(0.3, 0.75, C.mediumNougat, 12), 0, 1.95, 0).rotation.x = Math.PI / 2; // a barrel on the shoulder
    if (!merchant) f.left.rotation.x = f.right.rotation.x = -2.9;
    if (merchant && k % 4 === 0) inHand(f, block(0.3, 0.4, 0.06, C.white), 'left');
    return { f, dir, x0: -34 + ((k * 11.3) % 60), z: dir > 0 ? -4.0 : -5.4, speed: 1.1 + (k % 3) * 0.15, merchant };
  });
  // Two merchants at a desk by the warehouses, counting in a ledger.
  put(scene, block(1.6, 0.85, 0.8, C.mediumNougat), -16, 1.0, -6.6);
  put(scene, block(0.6, 0.05, 0.45, C.white), -16, 1.85, -6.6);
  const clerks = [-16.9, -15.1].map((x, k) => burgher(person(scene, '#2b2620', null, '#2b2620', x, 1.0, -6.6, k ? -Math.PI / 2 : Math.PI / 2)));

  // Outward bound: a ship under all sail, standing out into the IJ.
  const out = brickShip({ sails: 'set' });
  scene.add(out.group);
  const outFlag = flagPole(princeFlag(1.6, 1.0), 0.8, C.mediumNougat);
  put(out.group, outFlag.group, -0.6, out.deck + 12);
  const outCrew = [[3, 0.9], [-1.8, -1], [-4.2, 0.6]].map(([x, z], j) => person(out.group, [C.white, C.sandBlue, '#8c2f2f'][j], j ? null : '#8c2f2f', C.sandBlue, x, out.deck, z, Math.PI * 0.5 + j));
  // A rowing boat crossing between them.
  const dinghy = new Group();
  dinghy.add(hull(8, 3, [{ plates: 2, color: C.mediumNougat }, { plates: 1, color: C.tan, studs: true }], 2, -0.2).group);
  const rower = person(dinghy, C.white, '#3a3530', C.sandBlue, -0.2, 0.28, 0, -Math.PI / 2);
  sit(rower);
  const oars = [-1, 1].map((s) => {
    const o = new Group();
    o.position.set(0, 0.6, s * 0.55);
    put(o, box(1.8, 0.05, 0.08, C.mediumNougat), 0, 0, s * 0.9).rotation.y = Math.PI / 2;
    dinghy.add(o);
    return o;
  });
  scene.add(dinghy);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const tip = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      harbour.update(t);
      for (const [k, { s, fl, crew }] of ships.entries()) {
        s.group.position.y = -0.55 + harbour.height(s.group.position.x, 3.8, t) * 0.4;
        s.group.rotation.x = Math.sin(t * 0.8 + k) * 0.01;
        flutter(fl, t, k, 0.3);
        crew.forEach((f, j) => (f.right.rotation.x = -0.6 - 0.5 * Math.sin(t * 2 + j + k)));
      }
      // The crane: lift (1-4 s), swing ashore (4-7.5 s), lower onto the quay (7.5-9.5 s), then swing back empty.
      const swing = smooth(4, 7.5, t) - smooth(10, 12, t);
      jib.rotation.y = angle0 + (angle1 - angle0) * swing;
      tip.set(Math.sin(jib.rotation.y) * JIB, 0, Math.cos(jib.rotation.y) * JIB).add(jib.position);
      const lifted = smooth(1, 4, t);
      const lowered = smooth(7.5, 9.5, t);
      const quayY = 1.0;
      let y = deckY + (7.0 - deckY) * lifted;
      if (t > 7.5) y = 7.0 + (quayY - 7.0) * lowered;
      const onQuay = t >= 9.5;
      if (!onQuay) load.position.set(tip.x, y, tip.z);
      const ropeTop = tip.clone().setY(8.7);
      const ropeEnd = onQuay ? ropeTop.clone().setY(8.7 - (7.7 - 7.7 * smooth(9.5, 11, t))) : load.position.clone().setY(load.position.y + 0.55);
      const rp = ropeGeo.attributes.position as BufferAttribute;
      rp.setXYZ(0, ropeTop.x, ropeTop.y, ropeTop.z);
      rp.setXYZ(1, ropeEnd.x, ropeEnd.y, ropeEnd.z);
      rp.needsUpdate = true;
      craneHands.forEach((f, k) => {
        f.right.rotation.x = -1.6 + Math.sin(t * 4 + k * 2) * 0.5;
        f.left.rotation.x = -1.6 - Math.sin(t * 4 + k * 2) * 0.5;
      });
      for (const w of walkers) {
        let x = w.x0 + w.dir * w.speed * t;
        // Each walker steers round the crane's base on its lane: the lanes are clear of it already.
        x = ((((x + 40) % 80) + 80) % 80) - 40;
        w.f.group.position.set(x, 1.0, w.z);
        w.f.group.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        const d = w.speed * t;
        stride(w.f, Math.sin(d * 3.2) * 0.45);
        if (w.merchant) {
          w.f.right.rotation.x = -Math.sin(d * 3.2) * 0.35;
          if (w.f.left.children.length < 3) w.f.left.rotation.x = Math.sin(d * 3.2) * 0.35;
        }
      }
      clerks[0].right.rotation.x = -1.0 - 0.2 * Math.sin(t * 3);
      clerks[1].right.rotation.x = -1.2 - 0.6 * Math.max(0, Math.sin(t * 1.7));
      // The outbound ship gathers way, bow first, across the harbour.
      const ox = -30 + 1.6 * t + 0.12 * t * t;
      out.group.position.set(ox, -0.55 + harbour.height(ox, 20, t) * 0.5, 20);
      out.group.rotation.x = Math.sin(t * 1.1) * 0.025;
      for (const s of out.sails) s.scale.z = 1 + 0.03 * Math.sin(t * 2.5);
      flutter(outFlag.flag, t, 3, 0.35);
      outCrew.forEach((f, j) => (f.right.rotation.x = -2.5 + Math.sin(t * 5 + j) * 0.3));
      // The rowing boat: oars sweep, it moves bow first (+X in its frame).
      const dx = 18 - 0.9 * t;
      dinghy.position.set(dx, harbour.height(dx, 10, t) * 0.8 - 0.05, 10);
      dinghy.rotation.y = Math.PI;
      const stroke = Math.sin(t * 3.2);
      oars.forEach((o, s) => {
        o.rotation.y = (s ? -1 : 1) * stroke * 0.5;
        o.rotation.x = (s ? 1 : -1) * (0.15 + 0.12 * Math.cos(t * 3.2));
      });
      rower.left.rotation.x = rower.right.rotation.x = -1.4 + stroke * 0.5;
      void dt;
      const c = smooth(0, 12, t);
      camera.position.set(-26 + 36 * c, 16 - 3 * c, 50 - 2 * c);
      camera.lookAt(-10 + 16 * c, 3, 2 - 2 * c);
    },
  };
}

// ======================================================== 3. Haarlem, 1637

/** Haarlem, 1636-37: tulip fields and a windmill; bulbs auctioned outside a tavern as prices climb - then crash. */
function tulipMania(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 240);
  light(scene, '#eef4ff', '#6a8a52', 1.1, 2.0, [30, 45, 30]);
  scene.add(baseplate(260, C.yellowishGreen));
  // Tulip fields in bands of colour, divided by ditches.
  const colours = ['#c8102e', C.yellow, C.brightPink, C.white, C.brightLightOrange, C.mediumLavender, '#c8102e', C.yellow];
  const N = 4200;
  const stems = new InstancedMesh(new BoxGeometry(0.06, 0.5, 0.06), plastic(C.sandGreen), N);
  const heads = new InstancedMesh(new CylinderGeometry(0.13, 0.08, 0.2, 6), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }), N);
  const m = new Matrix4();
  const col = new Color();
  let k = 0;
  for (let band = 0; band < 8 && k < N; band++) {
    const z0 = -24 + band * 3.2;
    for (let i = 0; i < 110 && k < N; i++) {
      for (let j = 0; j < 5 && k < N; j++) {
        const x = 4 + i * 0.4;
        const z = z0 + j * 0.5;
        stems.setMatrixAt(k, m.makeTranslation(x, 0.25, z));
        heads.setMatrixAt(k, m.makeTranslation(x, 0.58, z));
        heads.setColorAt(k, col.set(colours[band]).convertSRGBToLinear());
        k++;
      }
    }
  }
  for (let band = 0; band < 5 && k < N; band++) {
    const x0 = -40 + band * 3.2;
    for (let i = 0; i < 40 && k < N; i++) {
      for (let j = 0; j < 5 && k < N; j++) {
        const x = x0 + j * 0.5;
        const z = -36 + i * 0.4;
        stems.setMatrixAt(k, m.makeTranslation(x, 0.25, z));
        heads.setMatrixAt(k, m.makeTranslation(x, 0.58, z));
        heads.setColorAt(k, col.set(colours[(band + 3) % 8]).convertSRGBToLinear());
        k++;
      }
    }
  }
  stems.count = heads.count = k;
  scene.add(stems, heads);
  for (let band = 0; band < 9; band++) put(scene, box(44, 0.04, 0.5, C.mediumAzure), 4 + 22 - 0.2, 0.02, -24.6 + band * 3.2);
  const mill = windmill(C.darkBluishGray, 8);
  put(scene, mill.group, 24, 0, -31);
  const mill2 = windmill(C.mediumNougat, 6.5);
  put(scene, mill2.group, -30, 0, -44);
  // Haarlem's skyline: the great church of St Bavo over the roofs.
  put(scene, block(14, 9, 5, C.tan), -6, 0, -48);
  put(scene, prism(14, 4, 5, C.darkBluishGray, 'ridge'), -6, 9, -48);
  put(scene, block(3, 15, 3, C.tan), -6, 0, -44.5);
  put(scene, mesh(new ConeGeometry(1.4, 4.5, 8), plastic(C.brightLightBlue)), -6, 17.2, -44.5);
  // Farmhands working the rows.
  const hands = [[10, -21.4], [18, -18.2], [26, -15], [14, -11.8]].map(([x, z], i) => {
    const f = person(scene, [C.white, C.tan, C.sandBlue, C.mediumNougat][i], '#AA7D55', C.darkBluishGray, x, 0, z, Math.PI / 2);
    put(f.group, cyl(0.28, 0.3, C.mediumNougat, 12, 0.22), 0.35, 0.55, 0.15);
    return { f, x, z };
  });

  // The tavern, where the bulbs are auctioned: a gabled inn with a painted tulip sign.
  const inn = gableHouse(12, 10, 30, C.mediumNougat, C.darkBluishGray, { steps: 4 });
  put(scene, inn, -6, 0, -7);
  const sign = new Group();
  put(sign, box(0.08, 0.08, 1.4, '#3a3530'), 0, 0, 0.7);
  const board = put(sign, box(1.1, 1.0, 0.06, C.white), 0, -0.6, 1.3);
  put(board, box(0.06, 0.5, 0.03, C.sandGreen), 0, -0.1, 0.04);
  put(board, box(0.3, 0.3, 0.03, '#c8102e'), 0, 0.2, 0.05);
  put(board, box(0.08, 0.3, 0.04, C.white), 0, 0.2, 0.07);
  put(scene, sign, -3.9, 4.2, -5.1);
  // The auction table, the auctioneer with a bulb held up, a potted 'Semper Augustus' and the price board.
  put(scene, block(3.4, 0.12, 1.4, C.mediumNougat), -5, 0.85, -2.4);
  for (const [x, z] of [[-6.5, -1.9], [-3.5, -1.9], [-6.5, -2.9], [-3.5, -2.9]]) put(scene, block(0.12, 0.85, 0.12, C.mediumNougat), x, 0, z);
  put(scene, cyl(0.25, 0.35, C.mediumNougat, 12, 0.18), -6.2, 0.97, -2.4);
  put(scene, box(0.05, 0.5, 0.05, C.sandGreen), -6.2, 1.55, -2.4);
  const bloom = put(scene, cyl(0.17, 0.3, C.white, 8, 0.1), -6.2, 1.9, -2.4);
  for (let q = 0; q < 4; q++) put(bloom, box(0.04, 0.31, 0.35, '#c8102e'), 0, 0, 0).rotation.y = (q * Math.PI) / 4;
  const coins: Mesh[] = [];
  for (let q = 0; q < 8; q++) coins.push(put(scene, cyl(0.12, 0.05, '#f2cd37', 12), -4.0 + (q % 2) * 0.3, 0.99 + Math.floor(q / 2) * 0.06, -2.2));
  put(scene, block(0.5, 0.06, 0.4, C.white), -4.9, 0.97, -2.6);
  const auctioneer = burgher(person(scene, '#2b2620', null, '#2b2620', -5, 0, -3.5, 0), '#6b3a22');
  const bulb = inHand(auctioneer, mesh(new SphereGeometry(0.13, 10, 8), plastic(C.mediumNougat)));
  bulb.scale.y = 1.25;
  // The board: guilder prices climbing as bars, then tumbling.
  const boardG = new Group();
  put(boardG, block(0.12, 3.4, 0.12, C.mediumNougat), -1.3, 0, 0);
  put(boardG, block(0.12, 3.4, 0.12, C.mediumNougat), 1.3, 0, 0);
  put(boardG, block(2.8, 2.2, 0.08, '#3a3530'), 0, 1.1, 0.08);
  const bars = Array.from({ length: 6 }, (_, q) => {
    const b = put(boardG, block(0.3, 1, 0.06, C.brightLightOrange), -1.0 + q * 0.4, 1.25, 0.16);
    b.scale.y = 0.05;
    return b;
  });
  const arrow = put(boardG, mesh(new ConeGeometry(0.35, 0.6, 3), plastic('#c8102e')), 0.9, 2.6, 0.22);
  arrow.rotation.z = Math.PI;
  arrow.visible = false;
  put(scene, boardG, -1.2, 0, -3.0).rotation.y = -0.35;
  // The bidders: florists, weavers, burghers - in a ring before the table.
  const coatsB = ['#2b2620', '#6b3a22', C.sandBlue, '#2b2620', C.sandGreen, '#8c2f2f', '#2b2620', C.tan, C.mediumLavender, '#2b2620'];
  const bidders = Array.from({ length: 10 }, (_, q) => {
    const a = -1.1 + (q / 9) * 2.2;
    const r = q % 2 ? 3.6 : 2.6;
    const x = -5 + Math.sin(a) * r;
    const z = -2.4 + Math.cos(a) * r;
    const f = person(scene, coatsB[q], q % 3 === 1 ? C.darkBluishGray : null, coatsB[q] === '#2b2620' ? '#2b2620' : C.darkBluishGray, x, 0, z, Math.PI + a);
    if (q % 3 !== 1) burgher(f);
    // The bidding slip, held up with each bid.
    f.group.userData.slip = inHand(f, block(0.34, 0.26, 0.04, C.white));
    return { f, x, z, a, q };
  });
  // Benches with drinkers, and a tankard or two.
  put(scene, block(2.6, 0.45, 0.5, C.mediumNougat), -10.8, 0, -4.2);
  const drinkers = [-11.6, -10.0].map((x, q) => {
    const f = person(scene, [C.white, C.tan][q], '#3a3530', C.darkBluishGray, x, 0.45, -4.0, 0);
    sit(f);
    f.group.position.y += 0.06;
    inHand(f, cyl(0.08, 0.2, C.lightBluishGray, 8));
    return f;
  });
  // A handcart of bulb sacks, and potted tulips on a plank by the door.
  const hc = new Group();
  put(hc, brick(4, 3, 2, C.mediumNougat), 0, 0.5);
  for (const z of [-0.7, 0.7]) put(hc, alongZ(cyl(0.45, 0.1, '#5c3a21', 12)), -0.2, 0.45, z);
  put(hc, box(1.6, 0.08, 0.08, '#5c3a21'), 1.5, 0.75, 0.3).rotation.z = 0.25;
  put(hc, box(1.6, 0.08, 0.08, '#5c3a21'), 1.5, 0.75, -0.3).rotation.z = 0.25;
  for (const [x, z] of [[-0.35, -0.3], [0.35, 0.2], [0, -0.1]]) put(hc, mesh(new SphereGeometry(0.32, 10, 8), plastic(C.tan)), x, 1.05, z);
  put(scene, hc, -11.5, 0, 0.5).rotation.y = 0.6;
  put(scene, block(3, 0.1, 0.6, C.mediumNougat), -1.6, 0.6, -5.6);
  for (const x of [-1.6, -0.6, 0.4]) put(scene, block(0.12, 0.6, 0.5, C.mediumNougat), x, 0, -5.6);
  ['#c8102e', C.yellow, C.brightPink, C.white, C.mediumLavender].forEach((c, q) => {
    const x = -2.8 + q * 0.6;
    put(scene, cyl(0.16, 0.25, C.mediumNougat, 10, 0.12), x, 0.82, -5.6);
    put(scene, box(0.04, 0.35, 0.04, C.sandGreen), x, 1.12, -5.6);
    put(scene, cyl(0.12, 0.2, c, 8, 0.07), x, 1.38, -5.6);
  });
  // The promissory notes, thrown in the air at the crash.
  const notes = spray(200, '#ffffff', 0.28);
  scene.add(notes.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  let thrown = false;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      mill.sails.rotation.z = -t * 0.8;
      mill2.sails.rotation.z = -t * 0.7 - 1;
      for (const [i, h] of hands.entries()) {
        const d = Math.sin(t * 0.3 + i) * 3;
        h.f.group.position.x = h.x + d;
        h.f.group.rotation.y = Math.cos(t * 0.3 + i) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        stride(h.f, Math.sin(d * 3.2) * 0.4);
      }
      // Prices climb in steps to 8 s, then fall away.
      const crash = smooth(8, 9, t);
      bars.forEach((b, q) => {
        const rise = smooth(1 + q * 1.0, 1.8 + q * 1.0, t) * (0.3 + q * 0.35);
        b.scale.y = Math.max(0.05, rise * (1 - crash * (0.88 - q * 0.02)));
      });
      arrow.visible = t > 8.4;
      // The auctioneer holds the bulb high and calls the bids, then lowers it.
      auctioneer.right.rotation.x = -2.6 * smooth(0.5, 1.2, t) * (1 - 0.7 * crash) + Math.sin(t * 3) * 0.1;
      auctioneer.left.rotation.x = -0.8 - 0.8 * Math.max(0, Math.sin(t * 4)) * (1 - crash);
      bulb.visible = true;
      for (const { f, q } of bidders) {
        // A bid: a hand shoots up, one bidder after another; after the crash, hands thrown up, then dropped.
        const ph = (t + q * 0.53) % 2.4;
        const bid = t < 8 && t > 0.8 ? smooth(0, 0.25, ph) * (1 - smooth(0.9, 1.2, ph)) : 0;
        const despair = crash * (1 - 0.4 * smooth(11.2, 12, t));
        f.right.rotation.x = -0.2 - 2.9 * bid - 2.8 * despair;
        f.left.rotation.x = -0.2 - 2.6 * despair - (q % 3 === 0 ? 0.6 * (1 - crash) : 0);
        f.left.rotation.z = -0.4 * despair;
        f.right.rotation.z = 0.75 * bid + 0.4 * despair;
        (f.group.userData.slip as Mesh).visible = bid > 0.3;
        f.group.position.y = despair * Math.max(0, Math.sin(t * 9 + q)) * 0.08;
        // Two of the ruined walk away from the table.
        if (q === 0 || q === 9) {
          const b = bidders[q];
          const gone = Math.max(0, t - 9.6) * 0.9;
          f.group.position.x = b.x + Math.sin(b.a) * gone;
          f.group.position.z = b.z + Math.cos(b.a) * gone;
          f.group.rotation.y = gone > 0 ? b.a : Math.PI + b.a;
          if (gone > 0) {
            stride(f, Math.sin(gone * 3.2) * 0.4);
            f.right.rotation.x = f.left.rotation.x = -0.1;
            f.left.rotation.z = f.right.rotation.z = 0;
          }
        }
      }
      if (t > 8.2 && !thrown) {
        thrown = true;
        notes.burst(new Vector3(-5, 1.9, -0.2), 90, 4.4);
        notes.burst(new Vector3(-3.5, 1.9, 0.4), 70, 4.0);
      }
      notes.update(dt * 0.32, 0.05);
      for (const [q, c] of coins.entries()) c.visible = q < 2 + Math.floor(6 * smooth(1, 7.5, t)) * (1 - crash) + (crash > 0.5 ? 0 : 0);
      drinkers.forEach((f, q) => (f.right.rotation.x = -0.6 - 1.4 * Math.max(0, Math.sin(t * 1.1 + q * 2))));
      const c = smooth(0, 12, t);
      const a = 0.55 - 0.9 * c;
      camera.position.set(-5 + Math.sin(a) * 15, 5.6 - 1.2 * c, -2 + Math.cos(a) * 15);
      camera.lookAt(-4.2, 1.8 + 0.4 * (1 - c), -3);
    },
  };
}

// ============================================================ 4. May 1945

/** 5 May 1945: Canadian tanks and lorries roll into a Dutch town; orange crowds, flags, food-drop bombers overhead. */
function liberation(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 80, 280);
  light(scene, '#eef4ff', '#8a8a7a', 1.1, 2.0, [30, 50, 25]);
  scene.add(baseplate(320, C.lightBluishGray));
  // The street (cobbles) along Z, a pavement on the left, a canal and quay on the right.
  put(scene, slab(7, 120, 0.1, C.darkBluishGray), 0, 0, -30);
  put(scene, slab(4, 120, 0.25, C.tan), -5.5, 0, -30);
  put(scene, slab(3.6, 120, 0.25, C.tan), 5.3, 0, -30);
  const canal = water(120, '#36AEBF', 0.04, 40, true);
  canal.mesh.scale.set(0.05, 1, 1);
  canal.mesh.position.set(10, -0.1, -30);
  scene.add(canal.mesh);
  for (const x of [7.15, 12.85]) put(scene, block(0.3, 0.35, 120, C.mediumNougat), x, -0.1, -30);
  put(scene, slab(5, 120, 0.25, C.tan), 15.5, 0, -30);
  // Brick houses, gabled, along both sides; a gap on the left for the little square.
  const walls = [C.mediumNougat, '#6b3a22', C.tan, C.mediumNougat, C.lightNougat, '#6b3a22'];
  const windowFlags: { fl: Group; k: number }[] = [];
  for (let k = 0; k < 13; k++) {
    const z = 14 - k * 5.4;
    if (z < 11 && z > 1) continue;
    const h = gableHouse(13, 9, 38 + (k % 3) * 6, walls[k % 6], k % 2 ? C.darkBluishGray : C.lightBluishGray, { steps: 3 + (k % 2) });
    h.rotation.y = Math.PI / 2;
    put(scene, h, -9.3, 0.25, z);
    if (k % 2 === 0) {
      const fl = dutchFlag(1.4, 0.9);
      fl.rotation.y = Math.PI / 2;
      fl.rotation.x = 0.0;
      fl.rotation.z = -0.25;
      put(scene, fl, -7.4, 4.6, z + 1.5);
      windowFlags.push({ fl, k });
    }
  }
  for (let k = 0; k < 12; k++) {
    const z = 12 - k * 5.4;
    const h = gableHouse(13, 9, 38 + ((k + 1) % 3) * 6, walls[(k + 3) % 6], k % 2 ? C.lightBluishGray : C.darkBluishGray, { steps: 3 + ((k + 1) % 2) });
    h.rotation.y = -Math.PI / 2;
    put(scene, h, 19.8, 0.25, z);
    if (k % 2) {
      const fl = dutchFlag(1.4, 0.9);
      fl.rotation.y = -Math.PI / 2;
      fl.rotation.z = 0.25;
      put(scene, fl, 17.9, 4.6, z - 1.5);
      windowFlags.push({ fl, k: k + 20 });
    }
  }
  // Lime trees along the canal, and a church closing the view at the end of the street.
  for (let k = 0; k < 10; k++) put(scene, leafyTree(1.3), 6.4, 0.25, 12 - k * 6.4);
  put(scene, block(10, 9, 6, C.tan), 2, 0, -78);
  put(scene, prism(10, 4, 6, C.darkBluishGray, 'ridge'), 2, 9, -78);
  put(scene, block(3.4, 18, 3.4, '#6b3a22'), 2, 0, -73);
  put(scene, mesh(new ConeGeometry(2, 6, 8), plastic(C.darkBluishGray)), 2, 21, -73);
  // Bunting across the street: orange pennants on a line.
  const bunting: Mesh[] = [];
  for (const z of [6, -8, -22]) {
    const line = put(scene, box(0.03, 0.03, 13.5, C.white), 0, 5.4, z);
    line.rotation.y = Math.PI / 2;
    for (let q = 0; q < 16; q++) {
      const p = put(scene, mesh(new ConeGeometry(0.22, 0.5, 3), plastic(q % 3 === 1 ? C.white : C.brightLightOrange)), -6.4 + q * 0.85, 5.1, z);
      p.rotation.x = Math.PI;
      bunting.push(p);
    }
  }

  // The crowds: in orange, waving flags, on the pavement and the quay.
  const coats = [C.brightLightOrange, C.white, C.brightLightOrange, C.sandBlue, C.brightLightOrange, C.lavender, '#c8102e', C.tan];
  const crowd: { f: Fig; k: number; flag: Group | null }[] = [];
  for (let k = 0; k < 44; k++) {
    const left = k % 2 === 0;
    const row = (k >> 1) % 2;
    const z = 16 - (k >> 2) * 3.6 + row * 1.2;
    if (left && z < 11.5 && z > 0.5) continue;
    const x = left ? -4.2 - row * 1.3 : 4.3 + row * 1.2;
    const f = person(scene, coats[k % coats.length], k % 3 === 0 ? C.brightLightOrange : k % 3 === 1 ? null : '#3a3530', k % 4 ? C.sandBlue : C.tan, x, 0.25, z, left ? Math.PI / 2 : -Math.PI / 2);
    let flag: Group | null = null;
    if (k % 3 === 2) {
      flag = new Group();
      put(flag, box(0.03, 0.6, 0.03, C.mediumNougat), 0, -0.1);
      put(flag, dutchFlag(0.48, 0.32), 0.02, 0.18);
      inHand(f, flag);
    }
    crowd.push({ f, k, flag });
  }
  // The square on the left: a parked Sherman, children up on it, more climbing.
  const parked = sherman(OLIVE);
  put(scene, parked.group, -6.2, 0.25, 6.2);
  parked.turret.rotation.y = 0.4;
  const onTank = [0.45, -0.45].map((z, i) => {
    const f = figure([C.brightLightOrange, C.white][i], i ? C.brightLightOrange : null, C.sandBlue);
    f.group.scale.setScalar(0.8);
    f.group.position.set(-1.6, 1.42, z);
    sit(f);
    f.group.rotation.y = i ? Math.PI : 0;
    parked.group.add(f.group);
    return f;
  });
  const climbers = [0, 1].map((i) => {
    const f = figure([C.yellow, C.brightPink][i], null, C.sandBlue);
    f.group.scale.setScalar(0.75);
    parked.group.add(f.group);
    return { f, i };
  });
  const squareFolk = [[-8.4, 9.6], [-5.0, 9.8], [-3.9, 3.0], [-8.6, 2.6]].map(([x, z], i) => person(scene, [C.brightLightOrange, C.white, C.sandBlue, C.brightLightOrange][i], i % 2 ? null : C.brightLightOrange, C.sandBlue, x, 0.25, z, Math.atan2(-6.2 - x, 6.2 - z)));
  const soldier = person(scene, OLIVE, OLIVE, OLIVE, -3.9, 0.25, 7.3, -Math.PI / 2 + 0.4);

  // The column: a Jeep, two Shermans and two lorries, coming slowly up the street.
  const lead = jeep();
  const leadCrew = lead.seats.map((p, i) => ride(lead.group, figure(OLIVE, i === 0 ? OLIVE : i === 1 ? '#8c2f2f' : OLIVE, OLIVE), p));
  const tanks = [0, 1].map(() => sherman(OLIVE));
  const lorries = [0, 1].map(() => {
    const l = lorry();
    const riders = l.seats.map((p) => ride(l.group, figure(OLIVE, OLIVE, OLIVE), p));
    riders.forEach((f, i) => (f.group.rotation.y = i % 2 ? Math.PI : 0));
    return { l, riders };
  });
  const column: { g: Group; z0: number; wheels?: Mesh[]; r: number }[] = [
    { g: lead.group, z0: -12, wheels: lead.wheels, r: 0.3 },
    { g: tanks[0].group, z0: -19, r: 0 },
    { g: lorries[0].l.group, z0: -27, wheels: lorries[0].l.wheels, r: 0.36 },
    { g: tanks[1].group, z0: -35, r: 0 },
    { g: lorries[1].l.group, z0: -43, wheels: lorries[1].l.wheels, r: 0.36 },
  ];
  for (const c of column) {
    c.g.rotation.y = -Math.PI / 2; // nose (+X) toward the camera (+Z)
    scene.add(c.g);
  }
  // Dutch children and a girl with flowers running alongside the column on the street edge are left out:
  // the street is the column's. Overhead, the Lancasters of the food drops.
  const planes = [0, 1, 2].map(() => bomber());
  for (const p of planes) scene.add(p.group);
  const sacks = Array.from({ length: 30 }, () => put(scene, box(0.5, 0.35, 0.35, C.white), 0, -99, 0));
  const sackT = sacks.map((_, i) => 6.3 + Math.floor(i / 10) * 0.6 + (i % 10) * 0.15);
  const sackFrom = sacks.map(() => new Vector3());
  const camera = new PerspectiveCamera(44, aspect, 0.1, 700);
  const SPEED = 1.35;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      canal.update(t);
      for (const c of column) {
        const z = c.z0 + SPEED * t;
        c.g.position.set(0, 0.1 + (c.wheels ? 0 : Math.abs(Math.sin(t * 7 + c.z0)) * 0.015), z);
        if (c.wheels) for (const w of c.wheels) w.rotation.y = -(SPEED * t) / c.r;
      }
      for (const [i, f] of leadCrew.entries()) f.right.rotation.x = i === 1 ? -2.6 + Math.sin(t * 5) * 0.3 : i > 1 ? -2.4 + Math.sin(t * 6 + i) * 0.4 : -1.2;
      for (const tk of tanks) {
        const cmd = tk.turret.userData.commander as Fig;
        cmd.right.rotation.x = -2.6 + Math.sin(t * 6) * 0.35;
      }
      for (const { riders } of lorries) riders.forEach((f, i) => (f.right.rotation.x = -2.5 + Math.sin(t * 7 + i * 1.3) * 0.4));
      for (const { f, k, flag } of crowd) {
        const w = Math.sin(t * 8 + k * 1.7);
        f.right.rotation.x = -2.6 + w * 0.4;
        f.left.rotation.x = k % 3 === 0 ? -2.4 - w * 0.3 : -0.3;
        f.group.position.y = 0.25 + Math.max(0, Math.sin(t * 6 + k)) * 0.12;
        if (flag) flag.rotation.z = Math.sin(t * 8 + k) * 0.3;
      }
      for (const { fl, k } of windowFlags) flutter(fl, t, k, 0.15);
      bunting.forEach((p, q) => (p.rotation.z = Math.sin(t * 3 + q * 0.7) * 0.15));
      // The children on the tank wave; two more climb up its near side.
      onTank.forEach((f, i) => {
        f.right.rotation.x = -2.6 + Math.sin(t * 7 + i * 2) * 0.4;
        f.left.rotation.x = -2.2 - Math.sin(t * 7 + i) * 0.3;
      });
      for (const { f, i } of climbers) {
        const s = Math.max(0, t - 1.5 - i * 3.2);
        // Walk up to the track (local z = 2.0 -> 1.35), step up on the track guard, then onto the fender.
        const walkIn = smooth(0, 1.2, s);
        const up1 = smooth(1.4, 1.9, s);
        const up2 = smooth(2.1, 2.6, s);
        const x = i ? 0.9 : -0.6;
        f.group.position.set(x, 0.25 * 0 + 0.55 * up1 + 0.16 * up2, 2.6 - 0.9 * walkIn - 0.55 * up2);
        f.group.rotation.y = Math.PI;
        stride(f, walkIn < 1 ? Math.sin(s * 9) * 0.4 : 0);
        f.right.rotation.x = up2 > 0.9 ? -2.6 + Math.sin(t * 7 + i) * 0.4 : -1.6 * up1;
        f.left.rotation.x = up2 > 0.9 ? -0.3 : -1.6 * up1;
        f.group.visible = t > 1.2 + i * 3.2;
      }
      squareFolk.forEach((f, i) => (f.right.rotation.x = -2.5 + Math.sin(t * 6 + i) * 0.4));
      soldier.right.rotation.x = -1.2 - 0.6 * Math.max(0, Math.sin(t * 1.4));
      // The food drop: three Lancasters low over the rooftops, sacks tumbling from their bays far beyond the church.
      planes.forEach((p, i) => {
        const path = (u: number) => new Vector3(-70 + 15 * u - i * 9, 20 - i * 1.2 - 0.2 * u, -52 + i * 6);
        flyPath(p.group, path, t);
        for (const pr of p.props) pr.rotation.x = t * 40;
      });
      sacks.forEach((s, i) => {
        const p = planes[Math.floor(i / 10)];
        const u = t - sackT[i];
        if (u < 0) return;
        if (u < dt + 0.001 || s.position.y < -50) p.bay.getWorldPosition(sackFrom[i]);
        s.position.set(sackFrom[i].x + u * 13, sackFrom[i].y - 4.9 * u * u, sackFrom[i].z);
        s.rotation.set(u * 3, u * 2, 0);
        if (s.position.y < 0) s.position.y = -99;
      });
      const c = smooth(0, 12, t);
      camera.position.set(2.5 - 1.5 * c, 4.2 + 1.2 * c, 22 - 4 * c);
      camera.lookAt(-0.5, 4.5 + 2.0 * smooth(3, 7, t) - 1.2 * smooth(8, 11, t), -40);
    },
  };
}

// ========================================================= 5. The Delta Works

/** 4 October 1986: the Oosterschelde storm surge barrier closes its gates against a grey sea, a crowd on the island. */
function deltaWorks(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#8fa3b5', '#e6eaee', 70, 300);
  light(scene, '#e8eef5', '#6a7068', 1.2, 1.5, [-20, 40, 40], '#f4f4f0');
  const sea = water(260, '#36AEBF', 0.35, 110, true);
  scene.add(sea.mesh);
  scene.add(baseplate(320, C.tan).translateY(-3));
  // The barrier: concrete piers, the road deck on top, beams over the openings, and steel gates.
  const PIERS = 17;
  const SP = 4.6;
  const x0 = -36;
  const concrete = C.lightBluishGray;
  for (let k = 0; k < PIERS; k++) {
    const x = x0 + k * SP;
    put(scene, block(1.4, 11, 3.2, concrete), x, -2.5, 0);
    put(scene, block(1.6, 0.6, 4.6, concrete), x, -2.5, 0);
    // A machine house on top of every other pier.
    if (k % 2 === 0) put(scene, block(1.4, 1.1, 1.6, C.white), x, 9.3, -1.2);
  }
  put(scene, slab(PIERS * SP + 4, 3.0, 0.8, C.darkBluishGray), x0 + ((PIERS - 1) * SP) / 2, 8.5, 0.4);
  for (const z of [-1.2, 1.85]) put(scene, block(PIERS * SP + 4, 0.35, 0.12, C.white), x0 + ((PIERS - 1) * SP) / 2, 9.3, z);
  const gates: { g: Group; x: number; k: number; ram: Mesh }[] = [];
  for (let k = 0; k < PIERS - 1; k++) {
    const x = x0 + k * SP + SP / 2;
    put(scene, block(SP - 1.4, 1.0, 1.6, concrete), x, 3.4, 0.6);
    const g = new Group();
    put(g, block(SP - 1.5, 4.6, 0.4, C.darkBluishGray), 0, 0, 0);
    for (let j = 0; j < 4; j++) put(g, block(SP - 1.5, 0.12, 0.5, C.lightBluishGray), 0, 0.5 + j * 1.15, 0.05);
    put(scene, g, x, 2.6, -0.6);
    const ram = put(scene, cyl(0.12, 1, C.brightLightOrange, 10), x, 0, -0.6);
    gates.push({ g, x, k, ram });
  }
  // Neeltje Jans, the island at its end: the pavilion, flags, the crowd and the queen at the lectern.
  put(scene, slab(30, 34, 3.6, C.tan), -54, -2.5, 2);
  put(scene, slab(30, 30, 0.2, C.yellowishGreen), -55, 1.1, 2);
  // The road ramps up from the island onto the barrier's deck.
  put(scene, prism(9, 8.0, 3.0, C.darkBluishGray), -42.5, 1.3, 0.4).rotation.y = Math.PI;
  const tentG = new Group();
  put(tentG, block(8, 3.2, 4, C.white), 0, 0, 0);
  put(tentG, prism(8.2, 1.4, 4.2, C.white, 'ridge'), 0, 3.2, 0);
  put(tentG, block(8.1, 0.3, 4.1, C.sandBlue), 0, 2.9, 0);
  put(scene, tentG, -58, 1.3, -6);
  put(scene, slab(4, 2.4, 0.3, '#c8102e'), -50, 1.3, -1.5);
  put(scene, block(0.7, 1.1, 0.5, C.mediumNougat), -50, 1.6, -1.2);
  const queen = person(scene, C.mediumLavender, C.mediumLavender, C.mediumLavender, -50, 1.6, -2.0, Math.PI / 2 - 0.3);
  put(queen.group, cyl(0.28, 0.04, C.mediumLavender, 16), 0, 1.53);
  const aides = [[-51.4, -2.4], [-51.0, -0.4]].map(([x, z]) => person(scene, '#2b2620', null, '#2b2620', x, 1.6, z, Math.PI / 2));
  const flags = [4, 6.5, 9, 11.5].map((z) => {
    const fp = flagPole(dutchFlag(1.5, 1.0), 5, C.white);
    put(scene, fp.group, -53.6, 1.3, z);
    return fp.flag;
  });
  const crowd: Fig[] = [];
  for (let k = 0; k < 30; k++) {
    const row = k % 3;
    const z = 2.4 + Math.floor(k / 3) * 1.15;
    const x = -48.5 - row * 1.3;
    crowd.push(person(scene, [C.sandBlue, C.white, C.brightLightOrange, C.tan, '#c8102e', C.lavender][k % 6], k % 4 === 0 ? C.darkBluishGray : null, C.darkBluishGray, x, 1.3, z, Math.PI / 2 + 0.25));
  }
  // Ships outside the barrier: a coaster bow first along it, a tug the other way.
  const coaster = new Group();
  coaster.add(hull(28, 8, [{ plates: 3, color: '#c8102e' }, { plates: 3, color: C.sandBlue }, { plates: 1, color: C.lightBluishGray, studs: true }], 4, -0.6).group);
  put(coaster, brick(4, 7, 9, C.white), -4.4, 0.52, 0);
  put(coaster, block(1.66, 0.3, 2.86, C.sandBlue), -4.4, 1.5, 0);
  put(coaster, brick(5, 8, 1, C.white), -4.4, 1.96, 0);
  put(coaster, cyl(0.4, 1.4, C.brightLightOrange, 12), -4.6, 2.82, 0);
  for (const x of [-1.5, 1.5]) put(coaster, brick(5, 6, 3, C.sandGreen), x, 0.52, 0);
  scene.add(coaster);
  const tug = new Group();
  tug.add(hull(14, 5, [{ plates: 3, color: C.darkBluishGray }, { plates: 1, color: C.brightLightOrange, studs: true }], 2, -0.5).group);
  put(tug, brick(4, 4, 6, C.white), 0, 0.14, 0);
  put(tug, cyl(0.3, 1, C.brightLightOrange, 10), -0.4, 1.6, 0);
  scene.add(tug);
  const wake = smoke(220, '#ffffff', 1.1);
  const foam = spray(300, '#ffffff', 0.35);
  scene.add(wake.points, foam.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 13,
    update(t, dt) {
      sea.update(t);
      // The queen presses the button at 3 s; the gates go down one after another.
      queen.right.rotation.x = -1.0 * smooth(2.3, 3.0, t) * (1 - smooth(3.6, 4.2, t)) - 0.2;
      for (const gt of gates) {
        const at = 3.4 + gt.k * 0.42;
        const down = smooth(at, at + 2.2, t);
        const y = 2.6 - 3.8 * down;
        gt.g.position.y = y;
        // The hydraulic ram from the beam down to the gate's top.
        const top = 8.5;
        const end = y + 4.6;
        gt.ram.position.y = (top + end) / 2;
        gt.ram.scale.y = Math.max(0.05, top - end);
        if (down > 0.05 && down < 0.95 && Math.random() < 0.3) foam.burst(new Vector3(gt.x + (Math.random() - 0.5) * 2.6, 0.3, 0.2), 3, 2.0);
      }
      // Waves slap the piers on the seaward side.
      if (Math.random() < 0.4) foam.burst(new Vector3(x0 + Math.floor(Math.random() * PIERS) * SP, 0.2, 2.6), 6, 2.6);
      foam.update(dt, -0.2);
      const xc = -22 + 3.2 * t;
      coaster.position.set(xc, sea.height(xc, 16, t) * 0.6 + 0.6, 16);
      coaster.rotation.x = Math.sin(t * 0.9) * 0.03;
      const xt = 36 - 4.0 * t;
      tug.position.set(xt, sea.height(xt, 26, t) * 0.8 + 0.4, 26);
      tug.rotation.y = Math.PI;
      tug.rotation.x = Math.sin(t * 1.4) * 0.05;
      if (Math.random() < 0.6) {
        wake.emit(new Vector3(xc - 5.8, 0.4, 16 + (Math.random() - 0.5) * 2.5), 1, new Vector3(-0.8, 0.1, 0), 0.4);
        wake.emit(new Vector3(xt + 2.9, 0.4, 26 + (Math.random() - 0.5) * 1.5), 1, new Vector3(0.8, 0.1, 0), 0.3);
      }
      wake.update(dt, 2.5);
      flags.forEach((f, i) => flutter(f, t, i, 0.35));
      const clap = smooth(10, 10.5, t);
      crowd.forEach((f, k) => {
        const w = Math.sin(t * 12 + k);
        f.right.rotation.x = -0.2 - (1.3 + w * 0.25) * clap - (k % 5 === 0 ? 1.4 * (1 - clap) * smooth(3, 4, t) : 0);
        f.left.rotation.x = -0.2 - (1.3 - w * 0.25) * clap;
      });
      aides.forEach((f, i) => (f.right.rotation.x = -1.3 * clap + Math.sin(t * 12 + i) * 0.2 * clap));
      const c = smooth(0, 13, t);
      const c2 = smooth(0, 9, t);
      camera.position.set(-40 + 46 * c2, 8 + 5 * c2, 26 + 30 * c2 - 2 * c);
      camera.lookAt(-49 + 43 * c2, 2.2 + 0.3 * c2, 2 - 2 * c2);
    },
  };
}

// ------------------------------------------------------------------- registry

export const SCENES: SceneDef[] = [
  { test: /^the relief of leiden$/i, build: leiden, caption: 'The relief of Leiden · 3 October 1574' },
  { test: /^the dutch east india company$/i, build: eastIndiaCompany, caption: 'The harbour of Amsterdam · 1602' },
  { test: /^tulip mania$/i, build: tulipMania, caption: 'Haarlem · 1636–1637' },
  { test: /^the liberation of the netherlands$/i, build: liberation, caption: 'A Dutch town, liberated · May 1945' },
  { test: /^the delta works$/i, build: deltaWorks, caption: 'The Oosterschelde barrier, Zeeland · 4 October 1986' },
];

