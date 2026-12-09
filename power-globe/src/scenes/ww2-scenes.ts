import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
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
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';

import { baseplate, brick, figure, LEGO, mesh, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * World War II as toy bricks: Dunkirk's little ships, the Battle of Britain,
 * Pearl Harbor, Midway, El Alamein, Kursk, D-Day, the liberation of Paris,
 * the Bulge, the flag on Suribachi and the surrender in Tokyo Bay. Machines,
 * movement, smoke, splashes and flags - never the wounded or the dead.
 */

/**
 * The palette, as colours that `plastic()` snaps to the LEGO colour of the
 * same name (some palette values themselves snap to a neighbour: Coral to
 * Bright Pink, Sand Green to Yellowish Green...).
 */
const C = {
  ...LEGO,
  coral: '#c8102e',
  sandGreen: '#3a5a40',
  tan: '#c9b07e',
  sandBlue: '#1f3a6a',
  lightNougat: '#E4CD9E',
  mediumLavender: '#6a4a8a',
};

/** A stepped brick hill or mountain. */
function hill(w: number, d: number, steps: number, color: string, top?: string, plates = 6): Group {
  const g = new Group();
  for (let k = 0; k < steps; k++) {
    const f = 1 - k / steps;
    put(g, brick(Math.max(2, Math.round(w * f)), Math.max(2, Math.round(d * f)), plates, k >= steps - 1 && top ? top : color), 0, k * plates * PLATE);
  }
  return g;
}

// ================================================================ helpers

function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
  const h = new HemisphereLight(skyC, groundC, hemi);
  scene.add(h);
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -45;
  c.right = c.top = 45;
  c.far = 300;
  scene.add(d, d.target);
  return { hemi: h, sun: d };
}

function put<T extends Object3D>(parent: Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

/** A round brick or plate, axis up. */
const cyl = (r: number, h: number, color: string, seg = 16, r2 = r) => mesh(new CylinderGeometry(r, r2, h, seg), plastic(color));
/** Lay a cylinder along +X (a barrel, a boiler, a fuselage). */
function alongX<T extends Object3D>(o: T): T {
  o.rotation.z = -Math.PI / 2;
  return o;
}
function alongZ<T extends Object3D>(o: T): T {
  o.rotation.x = Math.PI / 2;
  return o;
}
const box = (w: number, h: number, d: number, color: string) => mesh(new BoxGeometry(w, h, d), plastic(color));
const glass = () => new MeshStandardMaterial({ color: C.brightLightBlue, roughness: 0.1, transparent: true, opacity: 0.7 });

/**
 * A slope brick or a roof: a box, base at y = 0, whose top edge is pulled
 * back to the -X face (a slope facing +X) or to the centre line (a ridge).
 */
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

/** A big studded slab (islands, roads, decks) - too big for brick()'s studs, so a stud texture on top. */
function slab(w: number, d: number, h: number, color: string): Mesh {
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.4 });
  const side = plastic(color);
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.y = h / 2;
  m.castShadow = m.receiveShadow = true;
  const g = new Group();
  g.add(m);
  return m as unknown as Mesh;
}

/** A five-pointed star, flat in the XY plane, facing +Z. */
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

/** Concentric round tiles, facing +Z. */
function rings(colors: string[], radii: number[]): Group {
  const g = new Group();
  colors.forEach((c, k) => {
    const d = alongZ(cyl(radii[k], 0.03, c, 24));
    d.position.z = k * 0.012;
    g.add(d);
  });
  return g;
}

type Mark = 'raf' | 'raf-side' | 'us' | 'jp' | 'de' | 'su' | 'fr';
/** National markings, as printed tiles facing +Z. */
function insignia(kind: Mark, r: number): Group {
  if (kind === 'raf') return rings([C.sandBlue, C.white, C.coral], [r, r * 0.66, r * 0.36]);
  if (kind === 'raf-side') return rings([C.brightLightOrange, C.sandBlue, C.white, C.coral], [r, r * 0.82, r * 0.56, r * 0.3]);
  if (kind === 'jp') return rings([C.white, C.coral], [r, r * 0.82]);
  if (kind === 'fr') return rings([C.sandBlue, C.white, C.coral], [r, r * 0.66, r * 0.33]);
  const g = new Group();
  if (kind === 'us') {
    g.add(rings([C.sandBlue], [r]));
    put(g, star(r * 0.92, C.white), 0, 0, 0.01);
  } else if (kind === 'su') {
    g.add(star(r, C.coral));
  } else {
    // A plain cross, white edged.
    g.add(box(r * 2, r * 0.62, 0.03, C.white), box(r * 0.62, r * 2, 0.03, C.white));
    g.add(put(new Group(), box(r * 1.7, r * 0.32, 0.03, C.darkBluishGray), 0, 0, 0.012));
    g.add(put(new Group(), box(r * 0.32, r * 1.7, 0.03, C.darkBluishGray), 0, 0, 0.012));
  }
  return g;
}

/** A flag of plates in stripes, hung from its top-left corner, facing +Z. */
function bands(colors: string[], w: number, h: number, vertical: boolean): Group {
  const g = new Group();
  const n = colors.length;
  colors.forEach((c, k) => {
    if (vertical) put(g, box(w / n, h, 0.05, c), (k + 0.5) * (w / n), -h / 2, 0);
    else put(g, box(w, h / n, 0.05, c), w / 2, -(k + 0.5) * (h / n), 0);
  });
  return g;
}
const tricolour = (w = 1.5, h = 1) => bands([C.sandBlue, C.white, C.coral], w, h, true);
/** The Stars and Stripes (48 stars then), facing +Z, from its top-left corner. */
function usFlag(w = 2.4): Group {
  const h = w * 0.55;
  const stripes = Array.from({ length: 13 }, (_, k) => (k % 2 ? C.white : C.coral));
  const g = bands(stripes, w, h, false);
  const cw = w * 0.4;
  const ch = (h * 7) / 13;
  put(g, box(cw, ch, 0.07, C.sandBlue), cw / 2, -ch / 2, 0.01);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) put(g, box(0.045, 0.045, 0.03, C.white), cw * (0.12 + i * 0.152), -ch * (0.15 + j * 0.23), 0.06);
  return g;
}

/** A minifigure soldier: torso, helmet, legs; arms hanging. */
function soldier(torso: string, helmet: string | null, legs = torso) {
  return figure(torso, helmet, legs);
}

/** A brick pine, optionally snow-capped. */
function pine(height = 1, snow = false): Group {
  const g = new Group();
  put(g, cyl(0.18, 1.0 * height, C.mediumNougat, 10), 0, 0.5 * height);
  const greens = [C.sandGreen, C.sandGreen, C.sandGreen, C.sandGreen];
  greens.forEach((c, k) => {
    const n = 5 - k;
    put(g, brick(n, n, 3, c), 0, 0.9 * height + k * 3 * PLATE * 1.2);
    if (snow) put(g, brick(Math.max(1, n - 1), Math.max(1, n - 1), 1, C.white), 0.1, 0.9 * height + k * 3 * PLATE * 1.2 + 3 * PLATE);
  });
  return g;
}

/** A brick tree with a round green crown. */
function leafyTree(scale = 1): Group {
  const g = new Group();
  put(g, cyl(0.16, 1.4 * scale, C.mediumNougat, 10), 0, 0.7 * scale);
  put(g, brick(4, 4, 3, C.yellowishGreen), 0, 1.3 * scale);
  put(g, brick(3, 3, 3, C.yellowishGreen), 0, 1.3 * scale + 0.48);
  put(g, brick(4, 2, 3, C.sandGreen), 0, 1.3 * scale + 0.24, 0);
  return g;
}

/** A town house of bricks: walls, rows of windows, a pitched roof. */
function house(w: number, d: number, plates: number, wall: string, roof: string, windows = true): Group {
  const g = new Group();
  g.add(brick(w, d, plates, wall, false));
  const H = plates * PLATE;
  if (windows) {
    // Windows front and back, as one instanced mesh.
    const rows = Math.max(1, Math.floor(H / 0.9));
    const cols = Math.max(1, Math.floor(w / 2));
    const inst = new InstancedMesh(new BoxGeometry(0.34, 0.44, 0.04), plastic(C.darkBluishGray), rows * cols * 2);
    const m = new Matrix4();
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const s of [-1, 1]) inst.setMatrixAt(k++, m.makeTranslation((c - (cols - 1) / 2) * 0.8, 0.5 + r * 0.9, s * ((d * STUD) / 2 + 0.01)));
      }
    }
    g.add(inst);
  }
  put(g, prism(w * STUD + 0.1, Math.min(1.2, d * STUD * 0.45), d * STUD + 0.2, roof, 'ridge'), 0, H);
  return g;
}

// ---------------------------------------------------------------- aircraft

interface Plane {
  group: Group;
  props: Group[];
}

/**
 * A brick aeroplane: a studded fuselage brick, plate wings and tailplane, a
 * fin, a glass canopy, round engine cowls with spinning plate propellers,
 * and national markings on wings and fuselage. Nose toward +X, span along Z.
 * Its rotation order is YZX, so `aim()` can set yaw, pitch and bank.
 */
function plane(
  kind: 'fighter' | 'bomber' | 'transport',
  body: string,
  mark: Mark,
  o: { wing?: string; nose?: string; engines?: number; stripes?: boolean; glassNose?: boolean; under?: string } = {}
): Plane {
  const g = new Group();
  g.rotation.order = 'YZX';
  const props: Group[] = [];
  const wingC = o.wing ?? body;
  const propeller = (x: number, y: number, z: number, r: number) => {
    const hub = new Group();
    hub.position.set(x, y, z);
    hub.add(alongX(mesh(new ConeGeometry(r * 0.2, 0.32, 12), plastic(o.nose ?? C.lightBluishGray))));
    const n = Math.max(3, Math.round((r * 2) / STUD));
    const blade = brick(1, n, 1, C.darkBluishGray, false);
    blade.position.set(-0.08, -PLATE / 2, 0);
    hub.add(blade);
    const blade2 = brick(1, n, 1, C.darkBluishGray, false);
    blade2.rotation.x = Math.PI / 2;
    blade2.position.set(-0.08, 0, -PLATE / 2);
    hub.add(blade2);
    props.push(hub);
    g.add(hub);
  };
  const wingMark = (x: number, y: number, z: number, r: number) => {
    const m = insignia(mark, r);
    m.rotation.x = -Math.PI / 2;
    put(g, m, x, y, z);
  };
  const sideMark = (x: number, y: number, z: number, r: number) => {
    const kind2: Mark = mark === 'raf' ? 'raf-side' : mark;
    put(g, insignia(kind2, r), x, y, z);
    const m2 = put(g, insignia(kind2, r), x, y, -z);
    m2.rotation.y = Math.PI;
  };
  if (kind === 'fighter') {
    put(g, brick(8, 2, 4, body), 0, 0, 0);
    if (o.under) put(g, box(3.2, 0.06, 0.8, o.under), 0, -0.03, 0);
    put(g, brick(3, 1, 3, body), -2.2, 0.16, 0);
    put(g, alongX(cyl(0.36, 0.5, o.nose ?? body, 16, 0.4)), 1.85, 0.32, 0);
    propeller(2.15, 0.32, 0, 0.8);
    put(g, brick(4, 14, 1, wingC), 0.45, 0.04, 0);
    // Rounded wing tips.
    for (const z of [-2.8, 2.8]) put(g, cyl(0.8, 0.16, wingC, 16), 0.45, 0.12, z).scale.set(1, 1, 0.45);
    put(g, brick(2, 6, 1, wingC), -2.7, 0.32, 0);
    put(g, brick(2, 1, 4, body, false), -2.7, 0.48, 0);
    const canopy = mesh(new BoxGeometry(0.8, 0.34, 0.5), glass(), 0.15, 0.82, 0);
    g.add(canopy);
    wingMark(0.45, 0.22, 2.0, 0.34);
    wingMark(0.45, 0.22, -2.0, 0.34);
    sideMark(-1.0, 0.34, 0.41, 0.24);
    if (o.stripes) for (let k = 0; k < 5; k++) put(g, box(0.14, 0.68, 0.84, k % 2 ? C.darkBluishGray : C.white), -1.45 + k * 0.14, 0.32, 0).position.y = 0.32;
  } else {
    const len = kind === 'bomber' ? 14 : 14;
    const L = len * STUD;
    const hgt = kind === 'transport' ? 6 : 5;
    put(g, brick(len, 3, hgt, body), 0, 0, 0);
    if (o.under) put(g, box(L, 0.06, 1.2, o.under), 0, -0.03, 0);
    put(g, brick(5, 2, hgt - 1, body), -L / 2 - 0.9, 0.16, 0);
    const H = hgt * PLATE;
    if (o.glassNose) {
      put(g, alongX(mesh(new SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass())), L / 2, H / 2, 0);
    } else {
      put(g, alongX(cyl(0.58, 0.5, body, 16)), L / 2 + 0.25, H / 2, 0);
      put(g, alongX(mesh(new SphereGeometry(0.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(body))), L / 2 + 0.5, H / 2, 0);
      put(g, mesh(new BoxGeometry(0.7, 0.3, 1.0), glass()), L / 2 - 0.1, H + 0.05, 0);
    }
    if (kind === 'transport') {
      // A row of cabin windows down each side.
      for (let k = 0; k < 6; k++) for (const z of [-0.61, 0.61]) put(g, box(0.28, 0.24, 0.03, C.darkBluishGray), -1.8 + k * 0.6, H * 0.62, z);
    }
    const span = kind === 'transport' ? 32 : 30;
    const wingY = kind === 'transport' ? 0.04 : 0.3;
    put(g, brick(5, span, 1, wingC), 0.7, wingY, 0);
    const n = o.engines ?? 2;
    const zs = n === 2 ? [-2.3, 2.3] : [-1.9, 1.9, -3.9, 3.9];
    for (const z of zs) {
      put(g, alongX(cyl(0.32, 1.5, o.nose ?? body, 14)), 1.6, wingY + 0.2, z);
      propeller(2.45, wingY + 0.2, z, 0.75);
    }
    put(g, brick(3, 11, 1, wingC), -L / 2 - 1.5, 0.48, 0);
    put(g, brick(3, 1, kind === 'transport' ? 8 : 6, body, false), -L / 2 - 1.5, 0.64, 0);
    wingMark(0.7, wingY + 0.18, 4.6, 0.45);
    wingMark(0.7, wingY + 0.18, -4.6, 0.45);
    sideMark(-1.9, H * 0.5, 0.61, 0.32);
    if (o.stripes) for (let k = 0; k < 5; k++) put(g, box(0.2, H + 0.04, 1.24, k % 2 ? C.darkBluishGray : C.white), -2.9 + k * 0.2, -0.02, 0);
  }
  return { group: g, props };
}

/** Point a YZX-ordered object along a velocity, with a bank. */
function aim(g: Object3D, v: Vector3, bank = 0): void {
  g.rotation.set(bank, Math.atan2(-v.z, v.x), Math.atan2(v.y, Math.hypot(v.x, v.z)));
}
/** Fly along a path p(t): place, aim and (by turn rate) bank. */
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

// -------------------------------------------------------------------- tanks

interface Tank {
  group: Group;
  turret: Group;
  gun: Group;
  /** Muzzle, in the gun's frame. */
  muzzle: Vector3;
}

/**
 * A brick tank: tracks with grey road wheels, a studded fender plate, the
 * hull with a sloped glacis, a turret with its hatch and a commander peeking
 * out, the gun, and markings. Nose toward +X.
 */
function tank(kind: 'sherman' | 't34' | 'tiger' | 'crusader', o: { color?: string; commander?: string; mark?: Mark } = {}): Tank {
  const commander = o.commander ?? null;
  const color = o.color;
  const g = new Group();
  const spec = {
    sherman: { len: 10, w: 6, hull: 4, col: C.sandGreen, bl: 1.6, mark: 'us' as Mark },
    t34: { len: 10, w: 6, hull: 3, col: C.sandGreen, bl: 2.1, mark: 'su' as Mark },
    tiger: { len: 12, w: 7, hull: 4, col: C.tan, bl: 2.8, mark: 'de' as Mark },
    crusader: { len: 12, w: 6, hull: 3, col: C.tan, bl: 1.5, mark: 'raf' as Mark },
  }[kind];
  const col = color ?? spec.col;
  const L = spec.len * STUD;
  const W = spec.w * STUD;
  // Tracks and wheels.
  for (const s of [-1, 1]) {
    put(g, box(L + 0.2, 0.55, 0.5, C.darkBluishGray), 0, 0.28, s * (W / 2 - 0.25));
    const n = kind === 'tiger' ? 6 : 5;
    for (let k = 0; k < n; k++) {
      put(g, alongZ(cyl(kind === 'tiger' ? 0.25 : 0.2, 0.06, C.lightBluishGray, 12)), -L / 2 + 0.35 + (k * (L - 0.7)) / (n - 1), 0.27, s * (W / 2 + 0.01));
    }
  }
  put(g, brick(spec.len + 1, spec.w, 1, col), 0, 0.55, 0);
  const hullY = 0.55 + PLATE;
  const hullL = spec.len - 3;
  put(g, brick(hullL, spec.w - 2, spec.hull, col), -0.4, hullY, 0);
  const hullTop = hullY + spec.hull * PLATE;
  put(g, prism(0.9, spec.hull * PLATE, (spec.w - 2) * STUD, col), -0.4 + (hullL * STUD) / 2 + 0.45, hullY, 0);
  // Engine deck grille and exhausts at the back.
  put(g, box(0.8, 0.04, (spec.w - 3) * STUD, C.darkBluishGray), -0.4 - (hullL * STUD) / 2 + 0.6, hullTop + 0.09, 0); // resting on the studs
  // The turret.
  const turret = new Group();
  turret.position.set(kind === 't34' ? 0.3 : -0.2, hullTop, 0);
  g.add(turret);
  let th = 0.6;
  let tf = 0.8;
  if (kind === 'sherman') {
    put(turret, cyl(0.8, 0.62, col, 12, 0.9), 0, 0.31);
    put(turret, alongX(cyl(0.3, 0.3, col, 12)), 0.85, 0.32);
    th = 0.62;
    tf = 0.95;
  } else if (kind === 't34') {
    put(turret, cyl(0.72, 0.55, col, 6, 0.85), 0, 0.28);
    th = 0.55;
    tf = 0.75;
  } else if (kind === 'tiger') {
    put(turret, brick(5, 5, 4, col), 0, 0);
    put(turret, box(0.3, 0.5, 0.9, col), 1.1, 0.35);
    th = 0.64;
    tf = 1.2;
  } else {
    put(turret, brick(4, 4, 3, col), 0, 0);
    put(turret, prism(0.4, 0.48, 1.6, col), 1.0, 0);
    th = 0.48;
    tf = 1.1;
  }
  put(turret, cyl(0.22, 0.1, C.darkBluishGray, 12), -0.2, th + 0.05, 0.2);
  if (commander) {
    const f = figure(commander, C.darkBluishGray, commander);
    f.group.position.set(-0.2, th - 0.95, 0.2);
    f.left.rotation.x = -0.4;
    turret.add(f.group);
  }
  // Antenna.
  put(turret, cyl(0.025, 1.8, C.darkBluishGray, 6), -0.6, th + 0.9, -0.4);
  const gun = new Group();
  gun.position.set(tf, th * 0.5, 0);
  put(gun, alongX(cyl(0.07, spec.bl, C.darkBluishGray, 10)), spec.bl / 2, 0);
  if (kind === 'tiger' || kind === 't34') put(gun, alongX(cyl(0.12, 0.22, C.darkBluishGray, 10)), spec.bl, 0);
  turret.add(gun);
  // Markings on the turret sides (the Tiger's on the hull).
  for (const s of [-1, 1]) {
    if (kind === 'crusader') {
      // The 8th Army's white-red-white recognition flash.
      const flash = bands([C.white, C.coral, C.white], 0.9, 0.3, true);
      flash.rotation.y = s > 0 ? 0 : Math.PI;
      put(g, flash, s > 0 ? -1.2 : -0.3, hullY + 0.38, s * ((spec.w - 2) * STUD * 0.5 + 0.02));
      continue;
    }
    const m = insignia(o.mark ?? spec.mark, kind === 'tiger' ? 0.22 : 0.25);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    if (kind === 'tiger') put(g, m, -1.2, hullY + 0.32, s * ((spec.w - 2) * STUD * 0.5 + 0.02));
    else if (kind === 'sherman') put(turret, m, 0, 0.32, s * 0.86);
    else put(turret, m, 0, 0.28, s * 0.82);
  }
  return { group: g, turret, gun, muzzle: new Vector3(spec.bl + 0.15, 0, 0) };
}

// --------------------------------------------------------------------- ships

/** A hull of bricks, in slices that narrow to a pointed bow at +X. */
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

/** A gun turret: a studded brick, a sloped face, and barrels toward +X. */
function gunTurret(barrels: number, w: number, d: number, plates: number, blen: number, r: number, color: string): Group {
  const g = new Group();
  g.add(brick(w, d, plates, color));
  const h = plates * PLATE;
  put(g, prism(0.4, h, d * STUD, color), (w * STUD) / 2 + 0.2, 0);
  for (let b = 0; b < barrels; b++) put(g, alongX(cyl(r, blen, color, 10)), (w * STUD) / 2 + blen / 2, h * 0.45, (b - (barrels - 1) / 2) * (r * 3.2));
  return g;
}

interface Ship {
  group: Group;
  turrets: Group[];
  /** Height of the main deck. */
  deck: number;
  /** Funnel tops, in the ship's frame. */
  funnels: Vector3[];
}

/**
 * A grey warship of bricks, bow toward +X: a red boot-topping, grey hull
 * courses, a studded deck, turrets, bridge, funnels and masts - or, for a
 * carrier, a smooth flight deck with its island.
 */
function warship(kind: 'battleship' | 'destroyer' | 'carrier', o: { hull?: string; deck?: string; jp?: boolean; flag?: 'us' | 'jp' | 'uk' } = {}): Ship {
  const g = new Group();
  const grey = o.hull ?? C.lightBluishGray;
  const dark = C.darkBluishGray;
  const turrets: Group[] = [];
  const funnels: Vector3[] = [];
  const windows = (parent: Group, x: number, y: number, w: number, d: number) => {
    put(parent, box(w + 0.02, 0.14, d + 0.02, dark), x, y, 0);
  };
  let deck: number;
  if (kind === 'carrier') {
    const len = 72;
    const beam = 12;
    const h = hull(len, beam, [{ plates: 2, color: C.coral }, { plates: 8, color: grey }], 4, -0.32);
    g.add(h.group);
    put(g, brick(len - 10, beam - 2, 5, dark, false), -1.2, h.top, 0); // the hangar deck, open sides
    for (let k = 0; k < 10; k++) for (const z of [-1, 1]) put(g, box(0.2, 0.8, 0.2, grey), -12 + k * 2.6, h.top + 0.4, z * ((beam - 2) * STUD * 0.5 + 0.05));
    const deckY = h.top + 5 * PLATE;
    const deckC = o.deck ?? (o.jp ? C.tan : C.darkBluishGray);
    put(g, brick(len + 4, beam + 6, 1, deckC, false), -0.6, deckY);
    deck = deckY + PLATE;
    // Deck markings: the centre line, and the bow tiles.
    put(g, box(len * STUD, 0.02, 0.08, C.white), -0.6, deck + 0.01, 0);
    for (let k = 0; k < 6; k++) put(g, box(0.08, 0.02, 2.6, C.white), -12 + k * 4.4, deck + 0.01, 0);
    if (o.jp) put(g, cyl(1.0, 0.03, C.coral, 24), 11, deck + 0.02, 0);
    else {
      // The hull number at the bow.
      put(g, box(1.8, 0.02, 0.9, C.white), 12.5, deck + 0.01, 0);
      put(g, box(1.6, 0.03, 0.7, C.darkBluishGray), 12.5, deck + 0.02, 0);
    }
    // The island, starboard for the Americans, port for Akagi.
    const side = o.jp ? -1 : 1;
    const island = new Group();
    island.position.set(o.jp ? 3 : 1.5, deck, side * ((beam + 6) * STUD * 0.5 - 0.6));
    g.add(island);
    put(island, brick(8, 3, 8, grey), 0, 0);
    put(island, brick(5, 3, 4, grey), 0.6, 8 * PLATE);
    windows(island, 0.6, 8 * PLATE + 0.35, 2.0, 1.2);
    put(island, cyl(0.42, 1.4, grey, 14), -1.0, 8 * PLATE + 0.7);
    put(island, cyl(0.44, 0.12, dark, 14), -1.0, 8 * PLATE + 1.42);
    funnels.push(new Vector3(island.position.x - 1.0, deck + 8 * PLATE + 1.5, island.position.z));
    put(island, cyl(0.06, 3.0, dark, 6), 1.2, 12 * PLATE + 1.5);
    put(island, box(0.06, 0.06, 1.4, dark), 1.2, 12 * PLATE + 2.5);
    const fl = o.jp ? bands([C.white], 0.8, 0.55, true) : usFlag(0.9);
    if (o.jp) put(fl, cyl(0.16, 0.03, C.coral, 16).rotateX(Math.PI / 2), 0.4, -0.27, 0.04);
    put(island, fl, 1.2, 12 * PLATE + 2.9, 0);
  } else if (kind === 'battleship') {
    const h = hull(64, 12, [{ plates: 2, color: C.coral }, { plates: 6, color: grey }, { plates: 1, color: o.deck ?? C.tan, studs: true }], 4, -0.32);
    g.add(h.group);
    deck = h.top;
    const t1 = put(g, gunTurret(3, 5, 6, 3, 2.6, 0.1, grey), 7.6, deck);
    const barb = put(g, brick(5, 5, 3, grey), 4.9, deck);
    barb.scale.set(1, 1, 1);
    const t2 = put(g, gunTurret(3, 5, 6, 3, 2.6, 0.1, grey), 4.9, deck + 3 * PLATE);
    const t3 = put(g, gunTurret(3, 5, 6, 3, 2.6, 0.1, grey), -8.0, deck);
    t3.rotation.y = Math.PI;
    turrets.push(t1, t2, t3);
    put(g, brick(14, 8, 6, grey), 0.2, deck);
    put(g, brick(7, 6, 6, grey), 1.6, deck + 0.96);
    put(g, brick(5, 5, 4, grey), 2.4, deck + 1.92);
    windows(g, 2.4, deck + 2.3, 2.0, 2.0);
    put(g, cyl(0.7, 2.4, grey, 14), -1.4, deck + 2.1);
    put(g, cyl(0.72, 0.14, dark, 14), -1.4, deck + 3.3);
    funnels.push(new Vector3(-1.4, deck + 3.4, 0));
    // The tripod foremast and its fighting top.
    for (const [dx, dz] of [[0.4, 0], [-0.3, 0.45], [-0.3, -0.45]]) {
      const leg = put(g, cyl(0.07, 5.0, grey, 8), 3.2 + dx * 0.5, deck + 2.6 + 2.5, dz * 0.5);
      leg.rotation.set(dz * 0.08, 0, -dx * 0.08);
    }
    put(g, brick(3, 3, 3, grey), 3.2, deck + 7.4);
    windows(g, 3.2, deck + 7.65, 1.0, 1.0);
    put(g, cyl(0.05, 2.0, dark, 6), -3.4, deck + 3.0); // mainmast
    // Secondary guns along the sides.
    for (const x of [-2.6, 0.2, 2.6]) {
      for (const s of [-1, 1]) {
        const sg = put(g, gunTurret(2, 2, 2, 2, 1.0, 0.05, grey), x, deck, s * 1.9);
        sg.rotation.y = -s * Math.PI / 2;
      }
    }
    if (o.flag === 'us') put(g, usFlag(1.1), -12.4, deck + 1.9);
    put(g, cyl(0.04, 1.6, dark, 6), -12.4, deck + 1.1);
  } else {
    const h = hull(40, 8, [{ plates: 2, color: C.coral }, { plates: 5, color: grey }, { plates: 1, color: dark, studs: true }], 4, -0.32);
    g.add(h.group);
    deck = h.top;
    const t1 = put(g, gunTurret(1, 2, 3, 3, 1.2, 0.07, grey), 5.6, deck);
    put(g, brick(3, 3, 3, grey), 4.2, deck);
    const t2 = put(g, gunTurret(1, 2, 3, 3, 1.2, 0.07, grey), 4.2, deck + 0.48);
    const t3 = put(g, gunTurret(1, 2, 3, 3, 1.2, 0.07, grey), -5.8, deck);
    t3.rotation.y = Math.PI;
    turrets.push(t1, t2, t3);
    put(g, brick(4, 5, 7, grey), 2.6, deck);
    windows(g, 2.6, deck + 0.9, 1.6, 2.0);
    put(g, brick(10, 4, 3, grey), -0.8, deck);
    for (const x of [0.6, -1.6]) {
      put(g, cyl(0.38, 1.6, grey, 14), x, deck + 1.2);
      put(g, cyl(0.4, 0.12, dark, 14), x, deck + 2.0);
      funnels.push(new Vector3(x, deck + 2.1, 0));
    }
    put(g, cyl(0.05, 3.4, dark, 6), 1.9, deck + 2.6);
    put(g, box(0.05, 0.05, 1.2, dark), 1.9, deck + 3.6);
    if (o.flag === 'uk') {
      // The White Ensign at the stern.
      const ens = bands([C.white], 1.0, 0.55, true);
      put(ens, box(1.0, 0.1, 0.07, C.coral), 0.5, -0.27, 0.01);
      put(ens, box(0.1, 0.55, 0.07, C.coral), 0.5, -0.27, 0.01);
      put(ens, box(0.4, 0.22, 0.08, C.sandBlue), 0.2, -0.11, 0.02);
      put(g, ens, -7.9, deck + 1.6);
      put(g, cyl(0.04, 1.6, dark, 6), -7.9, deck + 0.8);
    }
  }
  return { group: g, turrets, deck, funnels };
}

/**
 * One of the little ships: a fishing boat, a motor yacht, a sailing yacht or
 * a lifeboat, in bricks. Bow toward +X. `seats` are positions in the boat's
 * frame for soldiers to sit.
 */
function littleShip(kind: 'fishing' | 'motor' | 'sail' | 'lifeboat', hullC: string): { group: Group; seats: Vector3[] } {
  const g = new Group();
  const len = kind === 'lifeboat' ? 10 : 14;
  const beam = kind === 'lifeboat' ? 4 : 5;
  const h = hull(len, beam, [{ plates: 3, color: hullC }, { plates: 1, color: kind === 'lifeboat' ? C.white : C.tan, studs: true }], 2, -0.2);
  g.add(h.group);
  const top = h.top;
  const seats: Vector3[] = [];
  if (kind === 'fishing') {
    put(g, house(3, 3, 6, C.white, C.coral, false), -1.0, top);
    put(g, box(1.0, 0.25, 0.03, C.brightLightBlue), -1.0, top + 0.7, 0.62);
    put(g, cyl(0.06, 3.2, C.mediumNougat, 8), 1.0, top + 1.6);
    put(g, prism(0.9, 1.4, 0.04, C.coral), 0.6, top + 0.6).rotation.y = Math.PI;
    seats.push(new Vector3(1.6, top, 0.3), new Vector3(1.9, top, -0.3), new Vector3(0.3, top, 0.45));
  } else if (kind === 'motor') {
    put(g, brick(5, 4, 3, C.white), -0.4, top);
    put(g, brick(4, 4, 1, C.mediumNougat), -0.2, top + 0.48);
    put(g, mesh(new BoxGeometry(0.6, 0.3, 1.3), glass()), 0.5, top + 0.72);
    put(g, cyl(0.14, 0.5, C.coral, 12), -0.9, top + 0.9);
    seats.push(new Vector3(1.7, top, 0.3), new Vector3(1.9, top, -0.3), new Vector3(-2.0, top, 0.3), new Vector3(-2.2, top, -0.3));
  } else if (kind === 'sail') {
    put(g, cyl(0.06, 5.0, C.white, 8), 0.4, top + 2.5);
    const sail = new Shape();
    sail.moveTo(0, 0);
    sail.lineTo(-2.4, 0);
    sail.lineTo(0, 4.4);
    sail.closePath();
    put(g, mesh(new ExtrudeGeometry(sail, { depth: 0.04, bevelEnabled: false }), plastic(C.white)), 0.32, top + 0.5, 0.0);
    put(g, brick(3, 3, 2, C.mediumNougat), -1.3, top);
    seats.push(new Vector3(1.7, top, 0), new Vector3(-0.4, top, 0.4), new Vector3(-0.4, top, -0.4));
  } else {
    seats.push(new Vector3(1.0, top, 0.3), new Vector3(0.2, top, -0.3), new Vector3(-0.6, top, 0.3));
  }
  // The red ensign of the little ships.
  const ens = bands([C.coral], 0.6, 0.35, true);
  put(ens, box(0.24, 0.14, 0.07, C.sandBlue), 0.12, -0.07, 0.01);
  put(g, ens, -len * STUD * 0.5, top + 1.1);
  put(g, cyl(0.03, 1.1, C.mediumNougat, 6), -len * STUD * 0.5, top + 0.55);
  return { group: g, seats };
}

/** Seat a minifigure (legs forward, arms down) in a boat or a foxhole. */
function sit(f: ReturnType<typeof figure>): void {
  const legs = f.group.children.slice(0, 2);
  for (const leg of legs) {
    leg.rotation.x = -Math.PI / 2;
    leg.position.set(leg.position.x, 0.5, 0.2);
  }
  f.group.position.y -= 0.4;
}

/** A barrage balloon: a fat silver body, three fins, and its cable. */
function balloon(cable: number): Group {
  const g = new Group();
  const body = put(g, alongX(mesh(new SphereGeometry(1, 18, 12), plastic(C.lightBluishGray))), 0, 0);
  body.scale.set(0.9, 2.2, 0.9);
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    const fin = put(g, box(1.1, 0.06, 0.9, C.lightBluishGray), -1.9, Math.cos(a) * 0.55, Math.sin(a) * 0.55);
    fin.rotation.x = a + Math.PI / 2;
  }
  const lg = new BufferGeometry();
  lg.setAttribute('position', new Float32BufferAttribute([0, -0.9, 0, 0, -cable, 0], 3));
  g.add(new LineSegments(lg, new LineBasicMaterial({ color: '#5a5c60' })));
  return g;
}

/** A sky that fades between two gradients (night to dawn, cloud to clear). */
function fadingSky(scene: Scene, a: [string, string], b: [string, string], fogNear: number, fogFar: number) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  scene.background = tex;
  const fog = new Fog(new Color(a[1]), fogNear, fogFar);
  scene.fog = fog;
  const ca = a.map((x) => new Color(x));
  const cb = b.map((x) => new Color(x));
  const top = new Color();
  const hor = new Color();
  let last = -1;
  const set = (u: number) => {
    if (Math.abs(u - last) < 0.004) return;
    last = u;
    top.copy(ca[0]).lerp(cb[0], u);
    hor.copy(ca[1]).lerp(cb[1], u);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + top.getHexString());
    grad.addColorStop(1, '#' + hor.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    tex.needsUpdate = true;
    fog.color.copy(hor);
  };
  set(0);
  return set;
}

/** Muzzle flashes: a pool of bright little spheres and point lights. */
function flashes(scene: Scene, n: number, color = '#ffd27a', size = 0.35, lightPower = 30) {
  const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, fog: false, toneMapped: false });
  const pool = Array.from({ length: n }, () => {
    const m = new Mesh(new SphereGeometry(size, 10, 8), mat);
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  const lights = Array.from({ length: Math.min(3, n) }, () => {
    const l = new PointLight(color, 0, 30, 1.5);
    scene.add(l);
    return l;
  });
  let next = 0;
  return {
    fire(at: Vector3, scale = 1) {
      const p = pool[next % n];
      const l = lights[next % lights.length];
      next++;
      p.m.position.copy(at);
      p.m.scale.setScalar(scale);
      p.m.visible = true;
      p.life = 0.12;
      l.position.copy(at);
      l.intensity = lightPower * scale;
    },
    update(dt: number) {
      for (const p of pool) {
        if (!p.m.visible) continue;
        p.life -= dt;
        p.m.scale.multiplyScalar(1 + dt * 3);
        if (p.life <= 0) p.m.visible = false;
      }
      for (const l of lights) l.intensity *= 0.82;
    },
  };
}

/** Instanced wheat stalks or grass over a rectangle. */
function stalks(n: number, w: number, d: number, color: string, h = 0.5, at = new Vector3(), avoid?: (x: number, z: number) => boolean): InstancedMesh {
  const geo = new BoxGeometry(0.08, h, 0.08);
  geo.translate(0, h / 2, 0);
  const inst = new InstancedMesh(geo, plastic(color), n);
  const m = new Matrix4();
  let k = 0;
  let tries = 0;
  while (k < n && tries < n * 4) {
    tries++;
    const x = at.x + (Math.random() - 0.5) * w;
    const z = at.z + (Math.random() - 0.5) * d;
    if (avoid?.(x, z)) continue;
    m.makeTranslation(x, at.y, z);
    inst.setMatrixAt(k++, m);
  }
  inst.count = k;
  inst.receiveShadow = true;
  return inst;
}

// ------------------------------------------------------- props and people

type Fig = ReturnType<typeof figure>;

/** Run in from z0 at speed v and ease off to a stop at `stop` (constant deceleration, no sudden halt). */
function arrive(z0: number, stop: number, v: number, t: number): number {
  const T = (2 * Math.abs(z0 - stop)) / Math.abs(v);
  const u = Math.min(1, t / T);
  return z0 + (stop - z0) * (1 - (1 - u) * (1 - u));
}

/**
 * Swing a minifigure's legs from the hips: a walking stride of `a` radians, in the same phase
 * as `f.left.rotation.x = a` - so each leg swings against the arm on its side, as in a real gait.
 */
function walk(f: Fig, a: number): void {
  f.group.children.slice(0, 2).forEach((leg, i) => {
    const s = i ? a : -a;
    leg.rotation.x = s;
    leg.position.y = 0.52 - 0.26 * Math.cos(s);
    leg.position.z = -0.26 * Math.sin(s);
  });
}

/** A rifle in a minifigure's right hand, along the forearm. */
function rifle<T extends Fig>(f: T, color: string = C.mediumNougat): T {
  put(f.right, box(0.05, 0.8, 0.07, color), 0.07, -0.42, 0.06);
  return f;
}

/** A minifigure soldier with a rifle, at a spot, facing `ry`. */
function trooper(parent: Object3D, torso: string, helmet: string | null, x: number, y: number, z: number, ry = 0, legs = torso): Fig {
  const f = rifle(soldier(torso, helmet, legs));
  f.group.position.set(x, y, z);
  f.group.rotation.y = ry;
  parent.add(f.group);
  return f;
}

/** Something held in a minifigure's hand (a lamp, a camera, a paddle): added to the arm's pivot. */
function inHand<T extends Object3D>(f: Fig, o: T, side: 'left' | 'right' = 'right'): T {
  put(f[side], o, side === 'right' ? 0.07 : -0.07, -0.44, 0.08);
  return o;
}

/** A small hand flag on a stick (semaphore, a signal paddle, a little tricolour). */
function handFlag(colors: string[], w = 0.36, h = 0.3): Group {
  const g = new Group();
  put(g, box(0.03, 0.5, 0.03, C.mediumNougat), 0, -0.1);
  put(g, bands(colors, w, h, true), 0.02, -0.33);
  return g;
}

/** A row of sandbags (1x2 tiles) along X, `courses` high and staggered. */
function sandbags(len: number, courses = 2, color: string = C.tan): InstancedMesh {
  const per = Math.max(1, Math.round(len / 0.6));
  const inst = new InstancedMesh(new BoxGeometry(0.56, 0.22, 0.36), plastic(color), per * courses);
  const m = new Matrix4();
  let k = 0;
  for (let c = 0; c < courses; c++) for (let i = 0; i < per - (c % 2); i++) inst.setMatrixAt(k++, m.makeTranslation(-len / 2 + 0.3 + i * 0.6 + (c % 2) * 0.3, 0.11 + c * 0.22, 0));
  inst.count = k;
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

/** A ring of sandbags round a gun pit, with a gap (radians) facing +X if `gap` > 0. */
function sandbagRing(r: number, courses = 2, color: string = C.tan, gap = 0): InstancedMesh {
  const per = Math.max(6, Math.round((Math.PI * 2 * r) / 0.6));
  const inst = new InstancedMesh(new BoxGeometry(0.56, 0.22, 0.36), plastic(color), per * courses);
  const d = new Object3D();
  let k = 0;
  for (let c = 0; c < courses; c++) {
    for (let i = 0; i < per; i++) {
      const a = ((i + (c % 2) * 0.5) / per) * Math.PI * 2;
      if (gap && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gap / 2) continue;
      d.position.set(Math.cos(a) * r, 0.11 + c * 0.22, Math.sin(a) * r);
      d.rotation.set(0, -a + Math.PI / 2, 0);
      d.updateMatrix();
      inst.setMatrixAt(k++, d.matrix);
    }
  }
  inst.count = k;
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

/** A coil of barbed wire along X on little iron pickets. */
function wire(len: number): Group {
  const g = new Group();
  const n = Math.max(2, Math.round(len / 0.16));
  const coil = new InstancedMesh(new TorusGeometry(0.3, 0.016, 4, 14), plastic(C.darkBluishGray), n);
  const d = new Object3D();
  for (let i = 0; i < n; i++) {
    d.position.set(-len / 2 + (i * len) / (n - 1), 0.3, Math.sin(i * 1.3) * 0.03);
    d.rotation.set(0, Math.PI / 2 + (i % 2 ? 0.3 : -0.3), 0);
    d.updateMatrix();
    coil.setMatrixAt(i, d.matrix);
  }
  g.add(coil);
  const np = Math.max(2, Math.round(len / 1.6));
  const posts = new InstancedMesh(new BoxGeometry(0.05, 0.8, 0.05), plastic(C.darkBluishGray), np);
  for (let i = 0; i < np; i++) posts.setMatrixAt(i, new Matrix4().makeTranslation(-len / 2 + (i * len) / (np - 1), 0.4, 0));
  g.add(posts);
  return g;
}

/** A little stack of supply crates (2x2 and 2x3 bricks). */
function crates(n: number, color: string = C.mediumNougat, alt: string = C.sandGreen): Group {
  const g = new Group();
  const spots: [number, number, number][] = [[0, 0, 0], [0.82, 0, 0.1], [0.4, 0.48, 0.05], [-0.1, 0, 0.85], [0.75, 0, 0.9], [0.3, 0.48, 0.9]];
  for (let k = 0; k < Math.min(n, spots.length); k++) {
    const [x, y, z] = spots[k];
    const b = put(g, brick(2, k % 3 === 1 ? 3 : 2, 3, k % 2 ? alt : color), x, y, z);
    b.rotation.y = (k % 2) * 0.12;
  }
  return g;
}

/** A pole with a flag at its top; the flag is returned too, to flutter. */
function flagPole(flag: Group, h = 3, color: string = C.lightBluishGray): { group: Group; flag: Group } {
  const g = new Group();
  put(g, cyl(0.05, h, color, 8), 0, h / 2);
  put(g, cyl(0.08, 0.08, C.brightLightOrange, 8), 0, h + 0.04);
  put(g, flag, 0.05, h - 0.02, 0);
  return { group: g, flag };
}

/** Flutter a flag hung from its hoist: a little yaw and droop, by `k`'s phase. */
function flutter(flag: Object3D, t: number, k = 0, amount = 0.28): void {
  flag.rotation.y = Math.sin(t * 4.2 + k * 1.7) * amount + Math.sin(t * 7.3 + k) * amount * 0.3;
}

/** A Jeep: a studded body, a bonnet, a fold-down windscreen, four wheels and a spare. Nose toward +X. */
function jeep(color: string = C.sandGreen, mark: Mark | null = 'us'): { group: Group; wheels: Mesh[]; seats: Vector3[] } {
  const g = new Group();
  const wheels: Mesh[] = [];
  for (const x of [-1.0, 1.0]) for (const z of [-0.86, 0.86]) wheels.push(put(g, alongZ(cyl(0.3, 0.24, C.darkBluishGray, 14)), x, 0.3, z));
  put(g, brick(8, 4, 2, color, false), 0, 0.3);
  put(g, brick(3, 4, 2, color), 1.0, 0.62);
  put(g, box(0.04, 0.26, 1.0, C.darkBluishGray), 1.62, 0.78);
  for (const z of [-0.86, 0.86]) put(g, box(0.9, 0.06, 0.3, color), 1.0, 0.66, z); // mudguards
  put(g, mesh(new BoxGeometry(0.04, 0.42, 1.4), glass()), 0.42, 1.15);
  put(g, box(0.06, 0.06, 1.5, color), 0.42, 1.38);
  for (const x of [-0.25, -1.05]) put(g, box(0.12, 0.42, 1.36, C.darkBluishGray), x, 0.83);
  put(g, alongX(cyl(0.28, 0.2, C.darkBluishGray, 14)), -1.72, 0.85);
  const wheel = put(g, mesh(new TorusGeometry(0.15, 0.025, 6, 14), plastic(C.darkBluishGray)), 0.25, 1.02, 0.38);
  wheel.rotation.y = Math.PI / 2;
  wheel.rotation.x = 0.5;
  if (mark) for (const s of [-1, 1]) {
    const m = insignia(mark, 0.2);
    m.rotation.y = s > 0 ? 0 : Math.PI;
    put(g, m, 1.0, 0.78, s * 0.81);
  }
  const seats = [new Vector3(-0.05, 0.62, 0.38), new Vector3(-0.05, 0.62, -0.38), new Vector3(-0.85, 0.62, 0.38), new Vector3(-0.85, 0.62, -0.38)];
  return { group: g, wheels, seats };
}

/** Seat a minifigure in a vehicle seat (facing +X in the vehicle's frame), legs forward. */
function seat(parent: Object3D, f: Fig, at: Vector3): Fig {
  f.group.position.copy(at);
  sit(f);
  f.group.rotation.y = Math.PI / 2;
  parent.add(f.group);
  return f;
}

/** A three-ton lorry: cab and bonnet, a canvas tilt over the back, six wheels. Nose toward +X. */
function truck(color: string = C.sandGreen, tilt: string = C.tan): { group: Group; wheels: Mesh[] } {
  const g = new Group();
  const wheels: Mesh[] = [];
  for (const x of [1.4, -0.7, -1.5]) for (const z of [-0.86, 0.86]) wheels.push(put(g, alongZ(cyl(0.36, 0.26, C.darkBluishGray, 14)), x, 0.36, z));
  put(g, brick(11, 4, 1, C.darkBluishGray, false), 0, 0.36);
  put(g, brick(3, 4, 6, color), 1.0, 0.52);
  put(g, brick(2, 4, 3, color), 1.9, 0.52);
  put(g, box(0.04, 0.4, 1.2, C.darkBluishGray), 2.31, 0.76);
  put(g, mesh(new BoxGeometry(0.04, 0.34, 1.3), glass()), 1.61, 1.2);
  put(g, brick(7, 5, 2, color, false), -0.95, 0.52);
  put(g, box(2.7, 0.9, 1.9, tilt), -0.95, 1.29);
  const roof = put(g, alongX(cyl(0.95, 2.7, tilt, 16)), -0.95, 1.74);
  roof.scale.x = 0.38;
  return { group: g, wheels };
}

/** A ridge tent with its door flap, ridge along X. */
function tent(color: string = C.sandGreen, lx = 2.4, wz = 2.0): Group {
  const g = new Group();
  put(g, prism(lx, 1.3, wz, color, 'ridge'), 0, 0);
  put(g, prism(0.04, 0.9, wz * 0.4, C.darkBluishGray, 'ridge'), lx / 2 + 0.01, 0);
  return g;
}

/** A field radio: a green box with dials and a whip aerial. */
function radioSet(): Group {
  const g = new Group();
  put(g, brick(2, 1, 3, C.sandGreen), 0, 0);
  put(g, box(0.5, 0.18, 0.03, C.darkBluishGray), 0, 0.3, 0.21);
  for (const x of [-0.2, 0.2]) put(g, cyl(0.05, 0.04, C.white, 8).rotateX(Math.PI / 2), x, 0.12, 0.22);
  put(g, cyl(0.015, 1.4, C.darkBluishGray, 5), -0.3, 1.18);
  return g;
}

/** A small open boat (a launch, an LCVP or a whaler) of bricks, bow toward +X, with a coxswain aft. */
function launch(hullC: string, crew: string, cap: string | null = C.white): { group: Group; crew: Fig[] } {
  const g = new Group();
  const h = hull(8, 4, [{ plates: 3, color: hullC }, { plates: 1, color: C.tan, studs: true }], 2, -0.2);
  g.add(h.group);
  put(g, brick(2, 3, 3, C.white), -0.3, h.top);
  put(g, mesh(new BoxGeometry(0.04, 0.3, 1.0), glass()), 0.12, h.top + 0.62);
  const people: Fig[] = [];
  for (const [x, z] of [[-1.1, 0], [0.9, 0.3]]) {
    const f = soldier(crew, cap, crew);
    f.group.position.set(x, h.top, z);
    f.group.rotation.y = Math.PI / 2;
    g.add(f.group);
    people.push(f);
  }
  return { group: g, crew: people };
}

// ================================================================== Dunkirk

/**
 * The little ships at Dunkirk: soldiers queue on the sand and wade out to
 * fishing boats, yachts and lifeboats; more file along the East Mole onto a
 * destroyer; the town burns behind under a long plume of smoke.
 */
function dunkirk(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, C.lightNougat, 60, 240);
  light(scene, '#eaf2ff', '#8a7a5a', 1.05, 2.0, [30, 50, 30]);
  const sea = water(300, C.mediumAzure, 0.12, 60, true);
  scene.add(sea.mesh);
  const beach = baseplate(200, C.tan);
  beach.position.set(0, 0.3, -102);
  scene.add(beach);
  // Dunes and the town behind.
  for (let k = 0; k < 14; k++) put(scene, brick(8 + (k % 3) * 4, 6, 3 + (k % 2) * 3, C.tan), -40 + k * 6, 0.1, -16 - (k % 3) * 1.5);
  const town = [C.white, C.lightNougat, C.tan, C.lightBluishGray];
  for (let k = 0; k < 18; k++) {
    const hh = house(5 + (k % 3), 6, 12 + ((k * 7) % 4) * 6, town[k % 4], k % 3 ? C.coral : C.darkBluishGray);
    put(scene, hh, -34 + k * 4.2, 0.1, -24 - (k % 2) * 3);
  }
  // A church tower.
  put(scene, brick(4, 4, 36, C.lightBluishGray, false), 1.9, 0.1, -28);
  put(scene, mesh(new ConeGeometry(1.2, 2.6, 4), plastic(C.darkBluishGray)), 1.9, 0.1 + 36 * PLATE + 1.3, -28).rotation.y = Math.PI / 4;
  const plume = smoke(700, '#6c6e72', 5.0);
  scene.add(plume.points);
  // The East Mole: a long stone pier with a plank walk, out into the sea.
  put(scene, brick(4, 80, 6, C.lightBluishGray, false), 12, -0.2, 12);
  put(scene, brick(3, 80, 1, C.mediumNougat), 12, 0.76, 12);
  for (let k = 0; k < 9; k++) put(scene, cyl(0.12, 0.9, C.darkBluishGray, 8), 13.0, 1.2, -2 + k * 3.4);
  const destroyer = warship('destroyer', { flag: 'uk' });
  destroyer.group.rotation.y = -Math.PI / 2;
  destroyer.group.position.set(9.5, 0, 16);
  scene.add(destroyer.group);
  const funnelSmoke = smoke(200, '#a0a5a9', 1.4);
  scene.add(funnelSmoke.points);
  // Soldiers in khaki and tin hats.
  const khaki = C.mediumNougat;
  const helmet = C.sandGreen;
  const mole = Array.from({ length: 9 }, (_, k) => {
    const f = soldier(khaki, helmet);
    f.group.position.set(12, 0.92, -2 + k * 1.5);
    scene.add(f.group);
    return f;
  });
  // Queues on the sand, walking down into the water.
  const queues: { f: ReturnType<typeof figure>; x: number; z0: number }[] = [];
  for (const [qi, x] of [-15, -10.5, -6, -1.5].entries()) {
    for (let k = 0; k < 7; k++) {
      const f = soldier(khaki, helmet);
      const z0 = -9 + k * 1.25 + (qi % 2) * 0.4;
      f.group.position.set(x + Math.sin(k * 2 + qi) * 0.15, 0.1, z0);
      scene.add(f.group);
      queues.push({ f, x, z0 });
    }
  }
  // The little ships: coming in empty, going out laden.
  const kinds: ['fishing' | 'motor' | 'sail' | 'lifeboat', string][] = [
    ['fishing', C.sandBlue],
    ['motor', C.white],
    ['sail', C.mediumAzure],
    ['lifeboat', C.brightLightOrange],
    ['fishing', C.coral],
    ['motor', C.sandGreen],
  ];
  const boats = kinds.map(([kind, colr], k) => {
    const b = littleShip(kind, colr);
    const out = k % 2 === 0;
    // Lanes far enough apart that no two hulls (or a whaler's oars) can meet.
    const x = [-14.6, -8.6, -4.0, -18, -6.3, 2.5][k];
    if (out) {
      for (const s of b.seats) {
        const f = soldier(khaki, helmet);
        f.group.position.copy(s);
        sit(f);
        f.group.rotation.y = Math.PI / 2;
        b.group.add(f.group);
      }
    }
    b.group.rotation.y = out ? -Math.PI / 2 : Math.PI / 2;
    scene.add(b.group);
    return { b, out, x, z0: out ? 3 + k * 0.6 : 22 - k * 1.5, speed: out ? 1.3 + k * 0.1 : -1.4 - k * 0.1, stop: 6 };
  });
  // Ships waiting offshore.
  for (const [x, z] of [[-30, 60], [10, 70], [36, 55]]) {
    const s = warship('destroyer');
    s.group.position.set(x, 0, z);
    s.group.rotation.y = 0.3;
    scene.add(s.group);
  }
  // The lorry jetty: army lorries driven into the sea nose to tail, planks laid along their tops.
  for (let k = 0; k < 3; k++) {
    const tr = truck(C.sandGreen, C.tan);
    tr.group.rotation.y = -Math.PI / 2;
    put(scene, tr.group, 5.6, -0.45, -0.8 + k * 4.7); // nose to tail, not into each other
  }
  put(scene, brick(3, 35, 1, C.mediumNougat), 5.6, 1.66, 3.9);
  const jetty = Array.from({ length: 4 }, (_, k) => trooper(scene, khaki, helmet, 5.6, 1.82, -2.5 + k * 2.6));
  // A naval beach-master with semaphore flags, waving the next files down.
  const beachMaster = soldier(C.sandBlue, C.white, C.sandBlue);
  beachMaster.group.position.set(-8.2, 0.3, -3.2);
  beachMaster.group.rotation.y = 0.5;
  scene.add(beachMaster.group);
  inHand(beachMaster, handFlag([C.coral, C.yellow]));
  inHand(beachMaster, handFlag([C.coral, C.yellow]), 'left');
  // Men waiting their turn in the dunes, kit and crates and a sandbag wall by the mole.
  for (let k = 0; k < 6; k++) {
    const f = soldier(khaki, k % 3 ? helmet : null);
    f.group.position.set(-13 + k * 3.1 + (k % 2) * 0.6, 0.3, -12.2 - (k % 2) * 0.8);
    f.group.rotation.y = Math.sin(k * 3) * 0.6;
    sit(f);
    f.left.rotation.x = -0.5;
    scene.add(f.group);
  }
  for (const [x, z] of [[-17, -11.5], [-5.2, -13.6], [3.5, -11.2]]) put(scene, crates(4 + (x > 0 ? 2 : 0), C.mediumNougat, C.sandGreen), x, 0.3, z);
  put(scene, sandbags(4.4, 3), 8.8, 0.3, -3.6);
  // Sailors on the destroyer's deck, waving the files aboard.
  const sailors = [[-3.4, -1.1], [-4.4, -1.0], [-1.5, -1.25], [0.4, -1.25]].map(([x, z]) => {
    const f = soldier(C.sandBlue, C.white, C.sandBlue);
    f.group.position.set(x, destroyer.deck, z);
    f.group.rotation.y = Math.PI;
    destroyer.group.add(f.group);
    return f;
  });
  // Two whalers under oars: a sailor rows, the soldiers sit with their rifles.
  const whalers = [[-11.5, 1.5, 0.9], [-1.0, 12, -0.8]].map(([x, z0, v]) => {
    const b = littleShip('lifeboat', C.white);
    const oars: Group[] = [];
    b.seats.forEach((s, i) => {
      const f = soldier(i === 1 ? C.sandBlue : khaki, i === 1 ? C.white : helmet);
      f.group.position.copy(s);
      sit(f);
      f.group.rotation.y = i === 1 ? -Math.PI / 2 : Math.PI / 2;
      if (i === 1) f.left.rotation.x = f.right.rotation.x = -1.2;
      b.group.add(f.group);
    });
    for (const side of [-1, 1]) {
      const p = put(b.group, new Group(), b.seats[1].x, b.seats[1].y + 0.4, side * 0.78);
      put(p, box(0.06, 0.06, 1.0, C.mediumNougat), 0, 0, side * 0.45);
      oars.push(p);
    }
    b.group.rotation.y = v > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(b.group);
    return { b, oars, x, z0, v };
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      sea.update(t);
      for (const p of [new Vector3(-20, 3, -26), new Vector3(-4, 3, -27), new Vector3(14, 3, -25)]) {
        if (Math.random() < 0.6) plume.emit(p, 1, new Vector3(2.2, 2.6, 0.4), 2.5);
      }
      plume.update(dt, 9);
      for (const f of destroyer.funnels) {
        if (Math.random() < 0.3) {
          const w = f.clone().applyMatrix4(destroyer.group.matrixWorld);
          funnelSmoke.emit(w, 1, new Vector3(0.8, 1.6, 0), 0.2);
        }
      }
      funnelSmoke.update(dt, 3);
      destroyer.group.position.y = sea.height(9.5, 16, t) * 0.4;
      for (const [k, { b, out, x, z0, speed, stop }] of boats.entries()) {
        // Out, under way; in, easing off to wait at the head of a queue.
        const z = out ? z0 + speed * t : arrive(z0, stop, speed, t);
        b.group.position.set(x, sea.height(x, z, t) * 0.6 + 0.05, z);
        b.group.rotation.z = Math.sin(t * 1.5 + k) * 0.04;
      }
      // The queues shuffle forward, off the sand (y 0.3) and down into the sea.
      for (const [k, q] of queues.entries()) {
        const z = q.z0 + smooth(0, 7.5, t) * 2.2;
        const depth = Math.max(0, Math.min(1.05, (z + 2) * 0.32));
        q.f.group.position.z = z;
        q.f.group.position.y = 0.3 - depth;
        const stride = Math.sin(t * 5 + k) * 0.35;
        q.f.left.rotation.x = stride;
        q.f.right.rotation.x = depth > 0.6 ? -2.6 : -stride; // rifles held up out of the water
        walk(q.f, stride * (depth > 0.6 ? 0.5 : 0.8));
      }
      for (const [k, f] of mole.entries()) {
        f.group.position.z = -2 + k * 1.5 + t * 0.6;
        f.left.rotation.x = Math.sin(t * 7 + k) * 0.4;
        f.right.rotation.x = -Math.sin(t * 7 + k) * 0.4;
        walk(f, Math.sin(t * 7 + k) * 0.4);
      }
      // Files along the lorry jetty, out to the boats.
      for (const [k, f] of jetty.entries()) {
        f.group.position.z = -2.5 + k * 2.6 + t * 0.6; // nose to tail along the planks, never off the end
        walk(f, Math.sin(t * 6 + k * 2) * 0.45);
        f.left.rotation.x = Math.sin(t * 6 + k * 2) * 0.35;
        f.right.rotation.x = -0.4;
      }
      // Semaphore: the arms snap between letters.
      const letter = Math.floor(t * 1.6) % 4;
      beachMaster.right.rotation.set(-[2.6, 1.6, 3.0, 2.2][letter], 0, 0);
      beachMaster.left.rotation.set(-[1.6, 2.8, 0.8, 2.2][letter], 0, 0);
      for (const [k, f] of sailors.entries()) {
        f.right.rotation.x = -2.6 + Math.sin(t * 8 + k * 2) * 0.35;
        f.left.rotation.x = k % 2 ? -0.3 : -1.0;
      }
      for (const [k, w] of whalers.entries()) {
        const z = w.v < 0 ? arrive(w.z0, 4, w.v, t) : w.z0 + w.v * t;
        w.b.group.position.set(w.x, sea.height(w.x, z, t) * 0.6 + 0.05, z);
        w.b.group.rotation.z = Math.sin(t * 1.7 + k * 2) * 0.05;
        const pull = t * 3.2 + k;
        w.oars.forEach((o, i) => {
          const side = i ? 1 : -1;
          o.rotation.set(side * (0.35 + 0.18 * Math.cos(pull)), Math.sin(pull) * 0.5, 0);
        });
      }
      const c = smooth(0, 7.5, t);
      camera.position.set(-20 + 10 * c, 8.5 - 1.5 * c, 30 - 4 * c);
      camera.lookAt(-3 + 5 * c, 1.5, -2);
    },
  };
}

// ==================================================== the Battle of Britain

/** Spitfires and Hurricanes climb to meet a bomber formation over the Thames, St Paul's below. */
function battleOfBritain(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6F9FD8', C.white, 80, 300);
  light(scene, '#eaf2ff', '#6a7a52', 1.1, 2.1, [-30, 60, 40]);
  scene.add(baseplate(320, C.yellowishGreen));
  // The Thames.
  const river = water(300, C.mediumAzure, 0.03, 30, true);
  river.mesh.scale.set(1, 1, 0.034);
  river.mesh.position.set(0, 0.05, -4);
  scene.add(river.mesh);
  // The City: blocks of houses either side.
  const walls = [C.white, C.lightNougat, C.tan, C.lightBluishGray];
  for (let i = -9; i <= 9; i++) {
    for (const row of [-2, -1, 1, 2, 3]) {
      if (row < 0 && Math.abs(i) < 1) continue;
      const z = row > 0 ? -4 - row * 5.5 - 2 : -4 - row * 5.5 + 2;
      if (row >= 1 && row <= 2 && Math.abs(i) <= 1) continue; // room for St Paul's
      if (row === 1 && i === -3) continue; // a little square, with a gun pit
      const hh = house(6 + (Math.abs(i * 7 + row) % 3) * 2, 6, 9 + (Math.abs(i * 13 + row * 5) % 4) * 4, walls[(i + row + 20) % 4], (i + row) % 2 ? C.coral : C.darkBluishGray);
      put(scene, hh, i * 4.2, 0, z); // at most 10 studs wide on a 4.2 pitch: terraced, not overlapping
    }
  }
  // St Paul's: the nave, the drum and its colonnade, the dome, lantern and cross.
  const sp = new Group();
  sp.position.set(0, 0, -14); // its transept clear of the Embankment road
  scene.add(sp);
  put(sp, brick(20, 8, 9, C.white), 0, 0);
  put(sp, brick(8, 16, 9, C.white), 0, 0);
  put(sp, cyl(2.2, 1.0, C.white, 24), 0, 1.44 + 0.5);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    put(sp, cyl(0.1, 1.2, C.white, 8), Math.cos(a) * 2.1, 2.94 + 0.6, Math.sin(a) * 2.1);
  }
  put(sp, cyl(2.25, 0.16, C.white, 24), 0, 4.22);
  put(sp, cyl(1.7, 0.6, C.white, 24), 0, 4.6);
  put(sp, mesh(new SphereGeometry(1.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic(C.lightBluishGray)), 0, 4.9);
  put(sp, cyl(0.35, 0.9, C.white, 12), 0, 7.0);
  put(sp, mesh(new SphereGeometry(0.2, 10, 8), plastic(C.brightLightOrange)), 0, 7.6);
  put(sp, box(0.06, 0.6, 0.06, C.brightLightOrange), 0, 8.0);
  put(sp, box(0.3, 0.06, 0.06, C.brightLightOrange), 0, 8.05);
  for (const z of [-1.2, 1.2]) {
    put(sp, brick(3, 3, 14, C.white), 4.6, 0, z);
    put(sp, mesh(new ConeGeometry(0.6, 1.2, 8), plastic(C.lightBluishGray)), 4.6, 2.24 + 0.6, z);
  }
  // Tower Bridge, downstream.
  for (const x of [26, 32]) {
    put(scene, brick(3, 4, 22, C.tan), x, 0, -4);
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.6, 0.6]) put(scene, mesh(new ConeGeometry(0.3, 0.8, 4), plastic(C.sandBlue)), x + dx, 3.52 + 0.4, -4 + dz);
  }
  put(scene, brick(14, 2, 2, C.sandBlue), 29, 2.8, -4);
  put(scene, brick(14, 3, 1, C.lightBluishGray), 29, 0.6, -4);
  // The Embankment along the river, and a street between the rows: buses, taxis, Londoners looking up.
  put(scene, box(300, 0.04, 1.2, C.lightBluishGray), 0, 0.02, -9.7);
  put(scene, box(300, 0.04, 2.6, C.darkBluishGray), 0, 0.02, 6.25);
  const traffic = [
    [-30, -9.7, 2.2, 1], [-6, -9.7, 2.2, 0], [12, -9.7, 2.2, 1], [4, 5.7, -2.6, 1], [20, 6.8, 2.0, 0],
  ].map(([x0, z, v, isBus]) => {
    const g = new Group();
    for (const x of [-0.9, 0.9]) for (const s of [-1, 1]) put(g, alongZ(cyl(0.2, 0.12, C.darkBluishGray, 12)), isBus ? x : x * 0.6, 0.2, s * (isBus ? 0.55 : 0.4));
    if (isBus) {
      put(g, brick(7, 3, 4, C.coral, false), 0, 0.2);
      put(g, brick(7, 3, 3, C.coral), 0, 0.84);
      for (const y of [0.62, 1.12]) put(g, box(2.62, 0.16, 1.22, C.darkBluishGray), 0.05, y);
      put(g, box(0.5, 0.1, 1.22, C.white), 0, 1.0);
    } else {
      put(g, brick(4, 2, 2, C.darkBluishGray, false), 0, 0.2);
      put(g, brick(2, 2, 2, C.darkBluishGray), -0.1, 0.52);
      put(g, box(0.62, 0.16, 0.82, C.lightBluishGray), -0.1, 0.66);
    }
    if (v < 0) g.rotation.y = Math.PI;
    scene.add(g);
    return { g, x0, z, v };
  });
  const coatsLdn = [C.mediumNougat, C.darkBluishGray, C.sandBlue, C.tan, C.lavender, C.white];
  const londoners = Array.from({ length: 12 }, (_, k) => {
    const f = figure(coatsLdn[k % coatsLdn.length], k % 3 ? C.darkBluishGray : k % 2 ? C.mediumNougat : null, k % 2 ? C.darkBluishGray : C.sandBlue);
    // On the south bank, between the river wall and the houses, out of the traffic.
    f.group.position.set(-24 + k * 4.0 + Math.sin(k) * 0.5, 0.04, 1.55 + (k % 2) * 0.3);
    f.group.rotation.y = 0.9 + Math.sin(k * 2.3) * 0.5;
    scene.add(f.group);
    return f;
  });
  // An anti-aircraft gun in a sandbagged pit on the square, its crew in tin hats.
  const pit = new Group();
  pit.position.set(-12.8, 0, -12.3); // in the square, its sandbags clear of the road and the houses
  scene.add(pit);
  pit.add(sandbagRing(1.6, 3));
  put(pit, cyl(0.5, 0.35, C.sandGreen, 12), 0, 0.18);
  const aa = put(pit, new Group(), 0, 0.6, 0);
  put(aa, box(0.6, 0.5, 0.6, C.sandGreen), 0, 0);
  const aaBarrel = put(aa, new Group(), 0, 0.1, 0);
  aaBarrel.rotation.z = 0.95;
  put(aaBarrel, alongX(cyl(0.08, 2.4, C.sandGreen, 10)), 1.2, 0);
  aa.rotation.y = -0.15;
  const aaCrew = [[-0.7, 0.6], [0.6, -0.8], [-0.6, -0.7]].map(([x, z], k) => {
    const f = soldier(C.mediumNougat, C.sandGreen);
    f.group.position.set(x, 0, z);
    f.group.rotation.y = Math.atan2(-x, -z) + (k ? 0 : 0.4);
    pit.add(f.group);
    return f;
  });
  put(pit, crates(3, C.sandGreen, C.mediumNougat), -0.4, 0, -2.6); // outside the ring, behind
  // On the river: a tug with lighters in tow, and a Thames sailing barge with its red-brown sails.
  const river2 = new Group();
  scene.add(river2);
  const tug = hull(10, 4, [{ plates: 3, color: C.darkBluishGray }, { plates: 1, color: C.tan, studs: true }], 2, -0.2);
  river2.add(tug.group);
  put(river2, brick(3, 3, 4, C.white), -0.3, tug.top);
  put(river2, cyl(0.25, 0.9, C.coral, 12), -1.0, tug.top + 0.45);
  put(river2, cyl(0.26, 0.15, C.darkBluishGray, 12), -1.0, tug.top + 0.95);
  for (let k = 0; k < 2; k++) {
    const l = hull(12, 5, [{ plates: 3, color: C.mediumNougat }], 2, -0.2);
    put(l.group, brick(9, 4, 2, C.tan), 0, l.top);
    put(river2, l.group, -6 - k * 5.4, 0);
  }
  const barge = hull(14, 5, [{ plates: 3, color: C.darkBluishGray }, { plates: 1, color: C.mediumNougat, studs: true }], 2, -0.2);
  put(barge.group, cyl(0.07, 4.4, C.mediumNougat, 8), 0.6, barge.top + 2.2);
  const bsail = new Shape();
  bsail.moveTo(0, 0);
  bsail.lineTo(-2.6, 0);
  bsail.lineTo(-1.6, 3.6);
  bsail.lineTo(0, 4.0);
  bsail.closePath();
  put(barge.group, mesh(new ExtrudeGeometry(bsail, { depth: 0.04, bevelEnabled: false }), plastic(C.mediumNougat)), 0.5, barge.top + 0.4);
  scene.add(barge.group);
  const tugSmoke = smoke(80, '#6c6e72', 0.9);
  scene.add(tugSmoke.points);
  const aaFlash = flashes(scene, 2, '#ffd27a', 0.3, 20);
  // Barrage balloons over the city.
  const balloons = [[-14, 14, -18], [-4, 16, -24], [8, 15, -20], [18, 13, -14], [-22, 12, -10], [12, 17, -30]].map(([x, y, z]) => {
    const b = balloon(y);
    b.position.set(x, y, z);
    b.rotation.y = 0.4;
    scene.add(b);
    return { b, y };
  });
  // The bombers, in their formation; the fighters climbing.
  const bombers = Array.from({ length: 7 }, (_, k) => {
    const p = plane('bomber', C.sandGreen, 'de', { glassNose: true, under: C.lightAqua });
    p.group.scale.setScalar(0.8);
    scene.add(p.group);
    // Rows a plane-length apart, wingtips of a row well clear of each other.
    const row = [0, 1, 1, 2, 2, 3, 3][k];
    const side = [0, -1, 1, -2, 2, -1, 1][k];
    return { p, off: new Vector3(row * 7.5, row * 0.8, side * 6) };
  });
  const fighters = Array.from({ length: 6 }, (_, k) => {
    const spit = k % 3 !== 2;
    const p = plane('fighter', spit ? C.sandGreen : C.mediumNougat, 'raf', { wing: spit ? C.sandGreen : C.sandGreen, nose: spit ? C.sandGreen : C.mediumNougat, under: C.lightAqua });
    p.group.scale.setScalar(1.25);
    scene.add(p.group);
    return { p, k };
  });
  const trails = smoke(5000, '#ffffff', 0.55);
  trails.points.material.opacity = 0.85;
  const flak = smoke(200, '#6c6e72', 2.4);
  scene.add(trails.points, flak.points);
  const tip = new Vector3();
  // Two vics of three in a climbing turn over the city, under the bombers: the wingmen
  // fly the leader's path a little behind and six to either side, so wingtips never meet.
  // (The circle keeps them clear of the balloons and their cables; banked wingtips stay under the bombers.)
  const leadPath = (u: number) => {
    const a = 2.5 - 0.6 * u;
    const y = 8.5 + 6.5 * smooth(-2.6, 7.6, u);
    return new Vector3(2 + Math.cos(a) * 16, y, 9 + Math.sin(a) * 16);
  };
  const fighterPath = (k: number) => (t: number) => {
    const g = Math.floor(k / 3);
    const i = k % 3;
    const u = t - g * 2.0 - (i ? 0.55 : 0);
    const p = leadPath(u);
    if (!i) return p;
    const v = leadPath(u + 0.05).sub(p).setY(0).normalize();
    return p.add(new Vector3(-v.z, 0.4, v.x).multiplyScalar(i === 1 ? 6 : -6).setY(0.4));
  };
  const camera = new PerspectiveCamera(42, aspect, 0.1, 800);
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      river.update(t);
      for (const [k, { b, y }] of balloons.entries()) b.position.y = y + Math.sin(t * 0.8 + k) * 0.3;
      for (const { g, x0, z, v } of traffic) g.position.set((((x0 + v * t + 40) % 80) + 80) % 80 - 40, 0.02, z);
      for (const [k, f] of londoners.entries()) {
        f.right.rotation.x = -2.5 + Math.sin(t * 2 + k) * 0.2; // pointing up at the dogfight
        f.left.rotation.x = k % 3 ? -0.2 : -2.9 + Math.sin(t * 7 + k) * 0.3;
        f.group.rotation.y = 0.9 + Math.sin(k * 2.3) * 0.5 + Math.sin(t * 0.5 + k) * 0.2;
      }
      // The gun follows the bombers and fires every so often; the crew hand up shells.
      const aBeat = t % 1.6;
      aaBarrel.position.x = -0.18 * Math.max(0, 1 - aBeat * 5);
      if (t > 1 && aBeat < dt) {
        pit.updateMatrixWorld();
        aaFlash.fire(new Vector3(2.4, 0, 0).applyMatrix4(aaBarrel.matrixWorld), 1.2);
      }
      aaFlash.update(dt);
      for (const [k, f] of aaCrew.entries()) f.right.rotation.x = f.left.rotation.x = -1.2 - Math.max(0, Math.sin(t * 4 + k * 2)) * 0.8;
      river2.position.set(-8 + t * 1.3, river.height(-8 + t * 1.3, -2.5, t) + 0.05, -3.6);
      barge.group.position.set(16 - t * 0.9, river.height(16 - t, -6, t) + 0.05, -6.9);
      barge.group.rotation.y = Math.PI;
      if (Math.random() < 0.35) tugSmoke.emit(new Vector3(river2.position.x - 1.0, 2.2, -3.6), 1, new Vector3(-0.6, 1.2, 0), 0.1);
      tugSmoke.update(dt, 3);
      const lead = new Vector3(34 - 6.2 * t, 19, -6 + t * 0.6);
      for (const { p, off } of bombers) {
        p.group.position.copy(lead).add(off);
        aim(p.group, new Vector3(-1, 0, 0.1), 0);
        for (const pr of p.props) pr.rotation.x += dt * 30;
      }
      if (t > 1.5 && Math.random() < 0.08) flak.emit(lead.clone().add(new Vector3(Math.random() * 10 - 2, 2 + Math.random() * 3, Math.random() * 12 - 6)), 3, new Vector3(0, 0.2, 0), 0.6);
      flak.update(dt, 4);
      for (const { p, k } of fighters) {
        flyPath(p.group, fighterPath(k), t, 0.5);
        for (const pr of p.props) pr.rotation.x += dt * 40;
        p.group.updateMatrixWorld();
        if (p.group.position.y > 12.5) for (const z of [-2.9, 2.9]) {
          tip.set(0.4, 0.1, z).applyMatrix4(p.group.matrixWorld);
          trails.emit(tip, 1, new Vector3(0, 0, 0), 0.02);
        }
      }
      trails.update(dt, 7.5);
      const c = smooth(0, 7.5, t);
      camera.position.set(-32 + 10 * c, 21 + 2 * c, 38 - 4 * c);
      camera.lookAt(2 + 4 * c, 12 + 1 * c, -6);
    },
  };
}

// ============================================================ Pearl Harbor

/** Battleship Row, 7:55 a.m.: planes overhead, splashes and smoke along the moored ships. */
function pearlHarbor(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, '#F2F6FA', 80, 300);
  light(scene, '#eef4ff', '#5a6a3a', 1.05, 2.0, [40, 40, 50], '#fff0d8');
  const harbor = water(320, C.mediumAzure, 0.08, 60, true);
  scene.add(harbor.mesh);
  // Ford Island, with its hangars and palms.
  const island = slab(70, 18, 0.5, C.yellowishGreen);
  island.position.set(0, 0.25 - 0.25, -18);
  scene.add(island);
  for (const x of [-18, -10, 6, 14]) {
    put(scene, brick(12, 8, 6, C.lightBluishGray, false), x, 0.5, -20);
    put(scene, alongX(mesh(new CylinderGeometry(1.6, 1.6, 4.8, 16, 1, false, 0, Math.PI), plastic(C.lightBluishGray))), x, 1.46, -20).rotation.set(0, 0, -Math.PI / 2);
  }
  put(scene, brick(3, 3, 24, C.white), -2, 0.5, -16);
  put(scene, brick(4, 4, 3, C.coral), -2, 0.5 + 24 * PLATE, -16);
  for (let k = 0; k < 14; k++) {
    const palm = new Group();
    put(palm, cyl(0.14, 2.6, C.mediumNougat, 8), 0, 1.3);
    for (let a = 0; a < 5; a++) {
      const leaf = put(palm, box(1.4, 0.08, 0.4, C.yellowishGreen), Math.cos((a * 2 * Math.PI) / 5) * 0.6, 2.6, Math.sin((a * 2 * Math.PI) / 5) * 0.6);
      leaf.rotation.y = (-a * 2 * Math.PI) / 5;
      leaf.rotation.z = -0.35;
    }
    put(scene, palm, -32 + k * 4.7, 0.5, -11.5 - (k % 2) * 1.5);
  }
  // The hills of Oahu behind, on the far shore.
  const oahu = baseplate(500, C.yellowishGreen);
  oahu.position.set(0, 0.2, -310);
  scene.add(oahu);
  for (let k = 0; k < 12; k++) put(scene, hill(40 + (k % 3) * 12, 26, 4 + (k % 3), k % 2 ? C.sandGreen : C.yellowishGreen, C.sandGreen), -100 + k * 18, 0, -80 - (k % 3) * 10);
  // Battleship Row: pairs moored along the island.
  // (The outboard ship of each pair far enough out that the two ships' side guns can't meet.)
  const ships = [
    [-20, -6.6], [-20, 0.3], [6, -6.6], [6, 0.3], [32, -6.6],
  ].map(([x, z]) => {
    const s = warship('battleship', { flag: 'us' });
    s.group.position.set(x, 0, z);
    s.group.rotation.y = Math.PI; // bows toward the harbor entrance
    scene.add(s.group);
    return s;
  });
  // Sailors in whites on every deck: some run to the guns, some point up at the planes.
  const crews = ships.flatMap((s, si) =>
    [[-4.4, 1.0], [-5.4, -0.9], [9.4, 1.3]].map(([x, z], k) => {
      const f = soldier(C.white, C.white, C.white);
      f.group.position.set(x, s.deck, z);
      f.group.rotation.y = k === 2 ? -Math.PI / 2 : k ? Math.PI / 2 : -Math.PI / 2;
      s.group.add(f.group);
      return { f, x, k: si * 3 + k, run: k < 2 };
    })
  );
  // Ford Island: parked planes on the apron, a fuel truck, a jeep, and the ground crew.
  for (const [k, x] of [-28, -23.2, -18.4].entries()) {
    const p = plane('fighter', C.lightBluishGray, 'us', { wing: C.lightBluishGray, nose: C.darkBluishGray });
    p.group.scale.setScalar(0.75);
    p.group.position.set(x, 0.7, -15.7 + (k % 2) * 0.4);
    p.group.rotation.set(0, -Math.PI / 2, 0.12);
    scene.add(p.group);
  }
  const fuel = truck(C.coral, C.coral);
  fuel.group.rotation.y = 0.3;
  put(scene, fuel.group, 9.5, 0.5, -15.0);
  const jp1 = jeep(C.sandGreen, 'us');
  jp1.group.rotation.y = -0.4;
  put(scene, jp1.group, 2.5, 0.5, -13.8);
  const ground = [[-25.6, -13.2], [-20.8, -12.9], [1.8, -12.4], [12.5, -13.0], [-13, -12.6]].map(([x, z], k) => {
    const f = soldier(k % 2 ? C.white : C.lightBluishGray, k % 2 ? C.white : C.sandBlue, C.sandBlue);
    f.group.position.set(x, 0.5, z);
    f.group.rotation.y = 0.4 + k;
    scene.add(f.group);
    return f;
  });
  // Motor launches crossing the harbour, sailors aboard.
  const launches = [[-34, 5.2, 2.2], [24, 8.2, -1.8]].map(([x0, z, v]) => {
    const l = launch(C.lightBluishGray, C.white);
    l.group.rotation.y = v > 0 ? 0 : Math.PI;
    scene.add(l.group);
    return { l, x0, z, v };
  });
  const launchWake = smoke(160, '#ffffff', 0.9);
  scene.add(launchWake.points);
  const planes = Array.from({ length: 9 }, (_, k) => {
    const p = plane('fighter', k % 3 ? C.lightBluishGray : C.sandGreen, 'jp', { wing: k % 3 ? C.lightBluishGray : C.sandGreen, nose: C.darkBluishGray });
    scene.add(p.group);
    return p;
  });
  const splash = spray(1500, '#ffffff', 0.45);
  const mist = smoke(500, '#ffffff', 2.6);
  scene.add(mist.points);
  const fire = spray(300, '#ffb35a', 0.3, true);
  const plume = smoke(900, '#6c6e72', 4.2);
  scene.add(splash.points, fire.points, plume.points);
  const boom = flashes(scene, 6, '#ff9a40', 0.5, 50);
  // Splashes in the water beside or between the moored pairs; fires on the ships themselves.
  const hits = [1.6, 2.4, 3.1, 3.6, 4.2, 4.9, 5.5, 6.1].map((at, k) => ({ at, x: -26 + ((k * 13) % 60), z: k % 2 ? 0.3 : -6.6, wz: k % 2 ? 4.1 : -3.15, done: false, fire: k === 2 || k === 5 }));
  const burning: Vector3[] = [];
  const camera = new PerspectiveCamera(40, aspect, 0.1, 800);
  return {
    scene,
    camera,
    duration: 7.5,
    exposure: () => 1.05,
    update(t, dt) {
      harbor.update(t);
      for (const [k, s] of ships.entries()) s.group.position.y = harbor.height(s.group.position.x, s.group.position.z, t) * 0.3 + Math.sin(t + k) * 0.01;
      for (const { f, x, k, run } of crews) {
        if (run) {
          const u = (t * 0.9 + k * 0.37) % 2;
          f.group.position.x = x + (u < 1 ? u : 2 - u) * 1.6 - 0.8;
          f.group.rotation.y = u < 1 ? Math.PI / 2 : -Math.PI / 2;
          walk(f, Math.sin(t * 10 + k) * 0.55);
          f.left.rotation.x = Math.sin(t * 10 + k) * 0.6;
          f.right.rotation.x = -Math.sin(t * 10 + k) * 0.6;
        } else f.right.rotation.x = -2.7 + Math.sin(t * 3 + k) * 0.15;
      }
      for (const [k, f] of ground.entries()) {
        f.right.rotation.x = -2.6 + Math.sin(t * 2.5 + k) * 0.2;
        f.left.rotation.x = k % 2 ? -0.3 : -1.6;
      }
      for (const [k, { l, x0, z, v }] of launches.entries()) {
        const x = x0 + v * t;
        l.group.position.set(x, harbor.height(x, z, t) * 0.6 + 0.05, z);
        l.group.rotation.z = Math.sin(t * 2 + k) * 0.05;
        if (Math.random() < 0.5) launchWake.emit(new Vector3(x - Math.sign(v) * 1.7, 0.2, z), 1, new Vector3(-v * 0.3, 0.15, 0), 0.6);
        l.crew[1].right.rotation.x = -2.6 + Math.sin(t * 6 + k) * 0.3;
      }
      launchWake.update(dt, 2);
      // Three waves, each a vic: wingmen behind and well out to either side, high over the masts.
      const head = new Vector3(12, 0, 6).normalize();
      const side = new Vector3(-head.z, 0, head.x);
      for (const [k, p] of planes.entries()) {
        const wave = Math.floor(k / 3);
        const lane = k % 3;
        const back = lane ? 4.5 : 0;
        const across = lane === 0 ? 0 : lane === 1 ? 6.5 : -6.5;
        flyPath(
          p.group,
          (u) => {
            const v = u - wave * 1.7;
            return new Vector3(-46 + v * 12, 14 + wave * 1.5 + (lane ? 0.6 : 0) + Math.sin(u * 0.8 + wave) * 0.4, -34 + v * 6 + wave * 4)
              .addScaledVector(head, -back)
              .addScaledVector(side, across);
          },
          t,
          0.4
        );
        for (const pr of p.props) pr.rotation.x += dt * 40;
      }
      for (const h of hits) {
        if (t > h.at && !h.done) {
          h.done = true;
          const at = new Vector3(h.x, 0.3, h.wz);
          splash.burst(at, 220, 9);
          mist.emit(at, 14, new Vector3(0, 3.2, 0), 1.2);
          splash.burst(at.clone().add(new Vector3(1.2, 0, 0)), 120, 6);
          if (h.fire) {
            boom.fire(new Vector3(h.x, 2.2, h.z), 1.3);
            fire.burst(new Vector3(h.x, 2.2, h.z), 60, 4);
            burning.push(new Vector3(h.x, 2.6, h.z));
          }
        }
      }
      for (const b of burning) if (Math.random() < 0.5) plume.emit(b, 1, new Vector3(-1.2, 3.0, 0.4), 1.2);
      splash.update(dt, 0);
      mist.update(dt, 1.6);
      fire.update(dt, 0);
      plume.update(dt, 6);
      boom.update(dt);
      const c = smooth(0, 7.5, t);
      camera.position.set(-30 + 18 * c, 11 + 1 * c, 36 - 3 * c);
      camera.lookAt(-6 + 10 * c, 4, -6);
    },
  };
}

// ======================================================== the Battle of Midway

/** 4 June 1942: Dauntlesses dive on a Japanese carrier, which burns; the Enterprise steams on, planes on deck. */
function midway(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6F9FD8', C.white, 80, 320);
  light(scene, '#eaf2ff', '#3a5a7a', 1.1, 2.1, [30, 60, 40]);
  const sea = water(360, '#2f5f9a', 0.3, 70, true);
  scene.add(sea.mesh);
  const us = warship('carrier');
  us.group.position.set(-6, 0, 8);
  us.group.rotation.y = 0.15;
  const usHead = new Vector3(Math.cos(0.15), 0, -Math.sin(0.15));
  scene.add(us.group);
  // Planes ranged on the Enterprise's deck, props turning.
  const parked = Array.from({ length: 6 }, (_, k) => {
    const p = plane('fighter', C.sandBlue, 'us', { wing: C.sandBlue, under: C.lightBluishGray });
    p.group.scale.setScalar(0.55);
    // Two abreast, wingtips clear of each other, resting tail-down with the props clear of the deck.
    p.group.position.set(-11 + (k >> 1) * 3.2, us.deck + 0.18, (k % 2 ? 1 : -1) * 1.8);
    p.group.rotation.z = 0.08;
    us.group.add(p.group);
    return p;
  });
  // Deck crew, standing clear of the planes, the island and the handlers' and the cart's lanes.
  for (const [k, [x, z]] of [[-2.4, 2.0], [-0.9, 1.9], [3.8, 1.4], [-2.0, -0.6], [9.0, -1.6]].entries()) {
    const f = soldier([C.brightLightOrange, C.coral, C.white, C.sandBlue, C.brightLightOrange][k], [C.brightLightOrange, C.coral, C.white, C.sandBlue, C.yellow][k], C.sandBlue);
    f.group.position.set(x, us.deck, z);
    f.group.rotation.y = -Math.PI / 2;
    us.group.add(f.group);
  }
  // The Landing Signal Officer aft with his paddles; plane handlers in their coloured jerseys;
  // ordnancemen wheeling a bomb cart out to the planes; officers with binoculars on the island.
  const lso = soldier(C.white, C.white, C.sandBlue);
  lso.group.position.set(-15.4, us.deck, -2.6);
  lso.group.rotation.y = -Math.PI / 2;
  us.group.add(lso.group);
  inHand(lso, handFlag([C.brightLightOrange], 0.4, 0.4));
  inHand(lso, handFlag([C.brightLightOrange], 0.4, 0.4), 'left');
  const handlers = [C.sandBlue, C.brightLightOrange, C.coral, C.yellowishGreen].map((c, k) => {
    const f = soldier(c, c, C.sandBlue);
    us.group.add(f.group);
    return { f, z: [0.6, -0.6, 2.6, -3.2][k], x0: [-1, 4, 7.4, -2.5][k] };
  });
  const cart = new Group();
  put(cart, brick(4, 2, 1, C.darkBluishGray), 0, 0.2);
  for (const x of [-0.5, 0.5]) for (const z of [-0.45, 0.45]) put(cart, alongZ(cyl(0.14, 0.08, C.darkBluishGray, 10)), x, 0.14, z);
  const bombOnCart = put(cart, mesh(new SphereGeometry(0.22, 10, 8), plastic(C.sandGreen)), 0, 0.62);
  bombOnCart.scale.set(2.6, 1, 1);
  us.group.add(cart);
  const ordnance = [-0.5, 0.5].map((z) => {
    const f = soldier(C.coral, C.coral, C.sandBlue);
    us.group.add(f.group);
    return { f, z };
  });
  put(us.group, crates(5, C.sandGreen, C.lightBluishGray), 5.2, us.deck, 2.0);
  for (const [x, z] of [[6.4, 1.6], [6.9, 1.9], [6.6, 2.4]]) put(us.group, cyl(0.2, 0.55, C.coral, 12), x, us.deck + 0.28, z);
  for (const [x, z] of [[2.1, 2.7], [1.5, 3.2]]) {
    const f = soldier(C.tan, C.tan, C.tan);
    f.group.position.set(x, us.deck + 1.92, z);
    f.group.rotation.y = Math.PI / 2 + 0.6;
    f.left.rotation.x = f.right.rotation.x = -1.6;
    us.group.add(f.group);
  }
  // A string of signal flags from the island's mast down to the deck.
  const hoist: Group[] = [];
  const hoistColors = [C.coral, C.yellow, C.sandBlue, C.white, C.brightLightOrange, C.coral, C.white, C.sandBlue];
  {
    const a = new Vector3(2.7, us.deck + 4.9, 3.0);
    const b = new Vector3(10, us.deck + 0.2, 3.4);
    const lg = new BufferGeometry();
    lg.setAttribute('position', new Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z], 3));
    us.group.add(new LineSegments(lg, new LineBasicMaterial({ color: '#3a3c40' })));
    hoistColors.forEach((c, k) => {
      const p = a.clone().lerp(b, (k + 0.6) / (hoistColors.length + 0.6));
      const f = put(us.group, new Group(), p.x, p.y, p.z);
      put(f, bands(k % 3 === 1 ? [c, C.sandBlue] : [c], 0.5, 0.42, false), 0, 0, 0);
      hoist.push(f);
    });
  }
  // Destroyers of the screen.
  const screen = [[-2, -24, 0.05], [62, -42, -0.1]].map(([x, z, r]) => {
    const d = warship('destroyer');
    d.group.position.set(x, 0, z);
    d.group.rotation.y = r;
    scene.add(d.group);
    return d;
  });
  const jp = warship('carrier', { jp: true });
  jp.group.position.set(27, 0, -30);
  jp.group.rotation.y = -0.6;
  scene.add(jp.group);
  // A second American carrier on the horizon.
  const yorktown = warship('carrier');
  yorktown.group.position.set(-60, 0, -70);
  yorktown.group.rotation.y = 0.2;
  scene.add(yorktown.group);
  // The Dauntlesses: in level, in echelon, they roll in one after another, dive nose-first
  // on the carrier, release, and pull out low over her deck. Each flies the same shape of
  // path, worked back from where its bomb must land, so the dive line runs through the aim.
  const jpBase = new Vector3(27, 0, -30);
  const jpYaw = jp.group.rotation.y;
  const jpHead = new Vector3(Math.cos(jpYaw), 0, -Math.sin(jpYaw));
  const jpAt = (t: number) => jpBase.clone().addScaledVector(jpHead, 0.3 * t);
  /** A point in the carrier's frame, on her deck, at time t, in the world. */
  const jpLocal = (t: number, lx: number, lz: number) => {
    const c = jpAt(t);
    return new Vector3(c.x + lx * Math.cos(jpYaw) + lz * Math.sin(jpYaw), jp.deck, c.z - lx * Math.sin(jpYaw) + lz * Math.cos(jpYaw));
  };
  const SPEED = 13;
  const DIVE = 1.15; // about 66 degrees nose-down
  const R1 = 5; // radius of the push-over
  const R2 = 8; // radius of the pull-out
  const CLIMB = 0.35;
  const HR = 11; // release height above the deck
  const BOMB_T = 0.6;
  const LEVEL = 26; // altitude of the approach
  const cs = Math.cos(DIVE);
  const sn = Math.sin(DIVE);
  const Ld = (LEVEL - jp.deck - HR - R1 * (1 - cs)) / sn;
  const l0 = -Ld - R1 * DIVE;
  /** Distance flown past the release point -> along-track s and height h (from the release point), and pitch. */
  const profile = (l: number) => {
    if (l >= 0) {
      const th = Math.min(CLIMB, -DIVE + l / R2);
      const extra = Math.max(0, l - R2 * (DIVE + CLIMB));
      const s = R2 * sn + R2 * Math.sin(th) + extra * Math.cos(CLIMB);
      const h = R2 * cs - R2 * Math.cos(th) + extra * Math.sin(CLIMB);
      return { s, h, pitch: th };
    }
    if (l >= -Ld) return { s: l * cs, h: -l * sn, pitch: -DIVE };
    const c1x = -Ld * cs - R1 * sn;
    const c1h = Ld * sn - R1 * cs;
    if (l >= l0) {
      const th = (-Ld - l) / R1 - DIVE;
      return { s: c1x - R1 * Math.sin(th), h: c1h + R1 * Math.cos(th), pitch: th };
    }
    return { s: c1x + (l - l0), h: c1h + R1, pitch: 0 };
  };
  const approach = new Vector3(0.85, 0, 0.5).normalize();
  const yaw = Math.atan2(-approach.z, approach.x);
  // Aim points on (and, for the near miss, beside) the carrier, in her own frame.
  const aims: [number, number][] = [[-6, 0], [4, 7.5], [6, 0.5], [-3, 0.5]];
  const divers = aims.map(([lx, lz], k) => {
    const p = plane('fighter', C.sandBlue, 'us', { wing: C.sandBlue, under: C.lightBluishGray });
    p.group.scale.setScalar(1.2);
    scene.add(p.group);
    const release = 2.3 + k * 1.2;
    const aim = jpLocal(release + BOMB_T, lx, lz);
    const rel = aim.clone().addScaledVector(approach, -HR / Math.tan(DIVE));
    rel.y += HR;
    return { p, k, release, aim, rel, lx, lz };
  });
  const diverAt = (d: (typeof divers)[number], t: number) => {
    const l = SPEED * (t - d.release);
    const q = profile(l);
    const pos = d.rel.clone().addScaledVector(approach, q.s);
    pos.y += q.h;
    // A wing-over as each one rolls in, wings level again once the dive is steady.
    const roll = Math.max(0, Math.min(1, (l - (l0 - 6)) / (6 + R1 * DIVE)));
    return { pos, pitch: q.pitch, bank: 1.25 * Math.sin(Math.PI * roll) };
  };
  const bombs = divers.map(() => {
    const m = put(scene, mesh(new SphereGeometry(0.22, 10, 8), plastic(C.darkBluishGray)), 0, -50, 0);
    m.scale.set(1.8, 1, 1);
    m.visible = false;
    return { m, done: false };
  });
  const splash = spray(900, '#ffffff', 0.35);
  const fire = spray(400, '#ffb35a', 0.3, true);
  const plume = smoke(1600, '#5a5c60', 6);
  const wake = smoke(300, '#ffffff', 1.4);
  scene.add(splash.points, fire.points, plume.points, wake.points);
  const boom = flashes(scene, 4, '#ffc46a', 0.8, 120);
  const burning: Mesh[] = [];
  const flameMat = new MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0.95 });
  const fpos = new Vector3();
  const camera = new PerspectiveCamera(40, aspect, 0.1, 900);
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      sea.update(t);
      // Both carriers steam ahead along their headings.
      us.group.position.set(-6 + usHead.x * 0.4 * t, sea.height(-6, 8, t) * 0.25, 8 + usHead.z * 0.4 * t);
      us.group.rotation.x = Math.sin(t * 0.8) * 0.01;
      const jc = jpAt(t);
      jp.group.position.set(jc.x, sea.height(27, -30, t) * 0.25, jc.z);
      for (const p of parked) for (const pr of p.props) pr.rotation.x += dt * 35;
      // Paddles out, then together - the LSO's signals; the deck crew go about their work.
      const sig = Math.sin(t * 2.2);
      lso.right.rotation.set(-1.6, 0, -0.9 - 0.5 * sig);
      lso.left.rotation.set(-1.6, 0, 0.9 + 0.5 * sig);
      for (const [k, { f, z, x0 }] of handlers.entries()) {
        const u = (t * 0.25 + k * 0.3) % 2;
        const fwd = u < 1;
        f.group.position.set(x0 + (fwd ? u : 2 - u) * 3.5, us.deck, z);
        f.group.rotation.y = fwd ? Math.PI / 2 : -Math.PI / 2;
        walk(f, Math.sin(t * 8 + k) * 0.5);
        f.left.rotation.x = Math.sin(t * 8 + k) * 0.5;
        f.right.rotation.x = k === 2 ? -2.7 + Math.sin(t * 9) * 0.3 : -Math.sin(t * 8 + k) * 0.5;
      }
      const cx = 4.5 - smooth(0, 7.5, t) * 6;
      cart.position.set(cx, us.deck, -2.0);
      for (const [k, { f, z }] of ordnance.entries()) {
        f.group.position.set(cx + 1.25, us.deck, -2.0 + z);
        f.group.rotation.y = -Math.PI / 2;
        f.left.rotation.x = f.right.rotation.x = -1.3;
        walk(f, Math.sin(t * 7 + k * Math.PI) * 0.4);
      }
      for (const [k, f] of hoist.entries()) flutter(f, t, k, 0.35);
      for (const [k, d] of screen.entries()) {
        d.group.position.y = sea.height(d.group.position.x, d.group.position.z, t) * 0.3;
        const r = d.group.rotation.y;
        d.group.position.x += dt * 0.6 * Math.cos(r);
        d.group.position.z -= dt * 0.6 * Math.sin(r);
        if (Math.random() < 0.4) wake.emit(new Vector3(d.group.position.x + 7.5 * Math.cos(r), 0.2, d.group.position.z - 7.5 * Math.sin(r) + 1.6 * (k ? 1 : -1)), 1, new Vector3(-0.6, 0.1, 0), 1);
      }
      if (Math.random() < 0.5) wake.emit(us.group.position.clone().addScaledVector(usHead, 14).add(new Vector3(0, 0.2, 2.5)), 1, new Vector3(-1, 0.1, 0.6), 1.5);
      wake.update(dt, 2.5);
      for (const d of divers) {
        const { p, k } = d;
        // Nose along the flight path: the path's own pitch, the approach heading, the roll-in bank.
        const a = diverAt(d, t);
        p.group.position.copy(a.pos);
        p.group.rotation.set(a.bank, yaw, a.pitch);
        for (const pr of p.props) pr.rotation.x += dt * 40;
        const b = bombs[k];
        const u = t - d.release;
        if (u >= 0 && u < BOMB_T && !b.done) {
          // The bomb runs on down the dive line to its aim point (out of sight while still under the plane).
          b.m.visible = u > 0.12 && u < BOMB_T * 0.95;
          b.m.position.lerpVectors(d.rel, d.aim, u / BOMB_T);
          b.m.lookAt(d.aim);
          b.m.rotateY(Math.PI / 2);
        } else if (u >= BOMB_T && !b.done) {
          b.done = true;
          b.m.visible = false;
          const hit = k !== 1; // one near miss, a column of water
          if (hit) {
            const at = d.aim.clone().setY(jp.deck + 0.6);
            boom.fire(at, 1.4);
            fire.burst(at, 90, 6);
            // Flames that stay on the deck, flickering.
            const flame = new Mesh(new ConeGeometry(0.7, 1.8, 8), flameMat);
            flame.position.set(d.lx, jp.deck + 0.9, d.lz);
            jp.group.add(flame);
            burning.push(flame);
          } else splash.burst(d.aim.clone().setY(0.3), 220, 9);
        }
      }
      for (const [k, f] of burning.entries()) {
        f.scale.set(1, 0.8 + 0.4 * Math.sin(t * 17 + k * 3), 1);
        f.getWorldPosition(fpos);
        plume.emit(fpos.setY(fpos.y + 0.6), 2, new Vector3(1.5, 3.6, 0.6), 1.6);
      }
      splash.update(dt, 0);
      fire.update(dt, 0);
      plume.update(dt, 7);
      boom.update(dt);
      const c = smooth(0, 7.5, t);
      camera.position.set(-24 + 6 * c, 9 + 1 * c, 26 - 2 * c);
      camera.lookAt(14 + 3 * c, 11 - 3 * c, -20);
    },
  };
}

// ============================================================== El Alamein

/** A 25-pounder field gun: trail, wheels, shield and barrel, pointing +X, raised. */
function fieldGun(color: string): { group: Group; barrel: Group } {
  const g = new Group();
  put(g, brick(5, 1, 1, color, false), -0.9, 0.1, 0).rotation.z = 0.15;
  for (const z of [-0.5, 0.5]) put(g, alongZ(cyl(0.38, 0.14, C.darkBluishGray, 14)), 0, 0.38, z);
  put(g, alongZ(cyl(0.16, 0.16, C.lightBluishGray, 10)), 0, 0.38, 0.58);
  put(g, alongZ(cyl(0.16, 0.16, C.lightBluishGray, 10)), 0, 0.38, -0.58);
  put(g, brick(1, 3, 4, color, false), 0.25, 0.3, 0);
  const barrel = new Group();
  barrel.position.set(0.1, 0.62, 0);
  barrel.rotation.z = 0.35;
  put(barrel, alongX(cyl(0.07, 1.5, C.darkBluishGray, 10)), 0.75, 0);
  put(barrel, box(0.5, 0.2, 0.24, color), 0.1, 0);
  g.add(barrel);
  return { group: g, barrel };
}

/** 23 October 1942: the barrage at night, and Allied tanks through the minefield lanes as dawn comes up. */
function alamein(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#26325a', '#6074A1'], ['#6074A1', '#FF698F'], 40, 210);
  const lit = light(scene, '#8a9ac8', '#4a3a2a', 0.8, 0.3, [-60, 22, 10], '#ffb98a');
  scene.add(baseplate(320, C.tan));
  // Low dunes and scrub, clear of the lanes, the gun pits, the lorries and the post.
  const keepClear = [[-14, -26], [-11, -30], [13, -28], [16, -24], [-17, -6], [-20, -10], [18, -12], [-15.5, -3.5], [10, -2], [-7.4, 3.4]];
  for (let k = 0; k < 26; k++) {
    const x = ((k * 37) % 60) - 30;
    if (Math.abs(Math.abs(x) - 4.5) < 4) continue;
    const zz = -50 + ((k * 23) % 64);
    if (keepClear.some(([cx, cz]) => Math.abs(cx - x) < 6.5 && Math.abs(cz - zz) < 4.5)) continue;
    put(scene, brick(4 + (k % 3) * 3, 3 + (k % 2) * 2, 1 + (k % 3), C.tan), x, 0, -50 + ((k * 23) % 64));
    if (k % 3 === 0) put(scene, brick(1, 1, 2, C.sandGreen), x + 1.5, 0, -48 + ((k * 23) % 64));
  }
  // The minefield lanes: white tape along each side, lamps on posts every few yards.
  const lanes = [-4.5, 4.5];
  const posts = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 0.6, 6), plastic(C.darkBluishGray), 140);
  const lampMat = new MeshBasicMaterial({ color: '#ff8a20', fog: false, toneMapped: false });
  const lamps = new InstancedMesh(new SphereGeometry(0.1, 8, 6), lampMat, 140);
  const m4 = new Matrix4();
  let n = 0;
  for (const x of lanes) {
    for (const s of [-1, 1]) {
      put(scene, box(0.08, 0.04, 80, C.white), x + s * 2.1, 0.03, -26);
      for (let z = -64; z <= 14 && n < 140; z += 2.4) {
        posts.setMatrixAt(n, m4.makeTranslation(x + s * 2.2, 0.3, z));
        lamps.setMatrixAt(n++, m4.makeTranslation(x + s * 2.2, 0.66, z));
      }
    }
  }
  posts.count = lamps.count = n;
  scene.add(posts, lamps);
  // A few lamps in green at the gaps' mouths.
  for (const x of lanes) for (const s of [-1, 1]) put(scene, new Mesh(new SphereGeometry(0.16, 8, 6), new MeshBasicMaterial({ color: '#9fe39a', fog: false })), x + s * 2.2, 0.68, 14.4);
  // Shermans and Crusaders, nose to tail down the lanes.
  const order: ('sherman' | 'crusader')[][] = [
    ['crusader', 'sherman', 'crusader', 'sherman'],
    ['sherman', 'crusader', 'sherman', 'crusader'],
  ];
  const tanks = lanes.flatMap((x, li) =>
    order[li].map((kind, k) => {
      const tk = tank(kind, { commander: C.tan, color: kind === 'sherman' ? C.tan : C.lightNougat });
      tk.group.rotation.y = -Math.PI / 2;
      scene.add(tk.group);
      return { tk, x, z0: -8 - k * 8 - li * 3 };
    })
  );
  const dust = smoke(600, '#d9c79f', 2.2);
  scene.add(dust.points);
  // 25-pounders in their pits, firing over the lanes.
  const guns = [[-14, -26], [-11, -30], [13, -28], [16, -24]].map(([x, z]) => {
    const fg = fieldGun(C.tan);
    fg.group.rotation.y = -Math.PI / 2;
    fg.group.position.set(x, 0, z);
    scene.add(fg.group);
    for (const dx of [-1.0, 1.0]) {
      const f = soldier(C.tan, C.sandGreen);
      f.group.position.set(x + dx, 0, z - 0.8);
      scene.add(f.group);
    }
    put(scene, brick(6, 1, 2, C.tan), x, 0, z + 1.6);
    return fg;
  });
  // The line of guns on the horizon: a barrage of flashes.
  const flash = flashes(scene, 16, '#ffb060', 0.5, 25);
  // Searchlights pointed at the sky, to guide the way.
  const beamMat = new MeshBasicMaterial({ color: '#eef4ff', transparent: true, opacity: 0.12, depthWrite: false, side: DoubleSide, fog: false });
  const beams = [[-34, -60, 0.35], [30, -70, -0.3], [-8, -90, 0.12]].map(([x, z, tilt]) => {
    const b = new Mesh(new CylinderGeometry(2.6, 0.3, 90, 16, 1, true), beamMat);
    b.geometry.translate(0, 45, 0);
    b.position.set(x, 0, z);
    b.rotation.z = tilt;
    b.rotation.x = 0.25;
    scene.add(b);
    return b;
  });
  // Pennants on the tanks' aerials.
  const pennants = tanks.map(({ tk }, k) => put(tk.turret, bands([k % 2 ? C.coral : C.white, k % 2 ? C.white : C.coral], 0.42, 0.2, false), -0.58, 2.2, -0.4));
  // Sappers ahead of the armour, sweeping the lanes with mine detectors.
  // (Far enough ahead, and the tanks slow enough, that the armour never closes on them.)
  const sappers = [[-4.5, 3.0], [-4.5, 0.6], [4.5, 2.0], [4.5, -0.6]].map(([x, z0], k) => {
    const f = soldier(C.tan, C.sandGreen);
    const det = new Group();
    put(det, box(0.03, 1.0, 0.03, C.darkBluishGray), 0, -0.4);
    put(det, cyl(0.2, 0.04, C.darkBluishGray, 14), 0, -0.9);
    inHand(f, det);
    f.group.position.set(x + (k % 2 ? 0.7 : -0.7), 0, z0);
    scene.add(f.group);
    return { f, x: x + (k % 2 ? 0.7 : -0.7), z0, det };
  });
  // A military policeman at the lane's edge, swinging a lamp to wave the tanks on.
  const mp = soldier(C.tan, C.coral);
  mp.group.position.set(-7.4, 0, 3.4);
  mp.group.rotation.y = 0.9;
  scene.add(mp.group);
  inHand(mp, new Mesh(new SphereGeometry(0.12, 10, 8), lampMat));
  // The tracks were signposted - Sun, Moon, Star, Hat, Bottle, Boat; two of the boards here.
  const sign = put(scene, new Group(), 0, 0, -3);
  put(sign, box(0.1, 1.8, 0.1, C.mediumNougat), 0, 0.9);
  for (const s2 of [-1, 1]) {
    put(sign, box(0.9, 0.55, 0.05, C.white), s2 * 0.5, 1.45 - (s2 > 0 ? 0.6 : 0), 0.06);
    if (s2 < 0) put(sign, cyl(0.18, 0.03, C.yellow, 16).rotateX(Math.PI / 2), -0.5, 1.45, 0.1);
    else put(sign, star(0.2, C.coral), 0.5, 0.85, 0.1);
  }
  // An observation post behind sandbags: an officer with binoculars, a signaller on the radio.
  const op = put(scene, new Group(), 10, 0, -2);
  put(op, sandbags(3.2, 3), 0, 0, -0.6);
  const officer = soldier(C.tan, null);
  put(officer.group, box(0.42, 0.06, 0.06, C.coral), 0, 1.5, 0); // the red cap band
  officer.group.rotation.y = Math.PI;
  officer.left.rotation.x = officer.right.rotation.x = -2.0;
  officer.left.rotation.z = 0.35;
  officer.right.rotation.z = -0.35;
  put(officer.group, alongZ(cyl(0.06, 0.18, C.darkBluishGray, 8)), -0.07, 1.36, -0.2);
  put(officer.group, alongZ(cyl(0.06, 0.18, C.darkBluishGray, 8)), 0.07, 1.36, -0.2);
  put(op, officer.group, -0.6, 0, 0.1);
  put(op, radioSet(), 0.8, 0, 0.1);
  const signaller = soldier(C.tan, C.sandGreen);
  signaller.group.position.set(0.8, 0, 0.95); // his legs clear of the set
  sit(signaller);
  signaller.group.rotation.y = Math.PI;
  signaller.right.rotation.x = -1.2;
  op.add(signaller.group);
  // Lorries in leaguer, jerrycans and shell boxes by the guns.
  for (const [x, z, r] of [[-17, -6, 0.4], [-20, -10, 0.2], [18, -12, -0.5]]) {
    const tr = truck(C.tan, C.lightNougat);
    tr.group.rotation.y = r;
    put(scene, tr.group, x, 0, z);
  }
  for (const [x, z] of [[-14, -26], [-11, -30], [13, -28], [16, -24]]) put(scene, crates(4, C.sandGreen, C.tan), x - 2.8, 0, z - 1.0); // beside each pit, clear of its crew
  put(scene, crates(6, C.sandGreen, C.lightBluishGray), -15.5, 0, -3.5);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  let dawn = 0;
  return {
    scene,
    camera,
    duration: 7.5,
    exposure: () => 1.45 - 0.35 * dawn,
    update(t, dt) {
      dawn = smooth(2.2, 7.0, t);
      setSky(dawn);
      lit.hemi.intensity = 0.65 + 0.6 * dawn;
      lit.sun.intensity = 0.2 + 1.6 * dawn;
      lampMat.color.setRGB(1.0, 0.3 + 0.1 * dawn, 0.04 + 0.04 * dawn);
      beamMat.opacity = 0.12 * (1 - dawn);
      for (const [k, b] of beams.entries()) b.rotation.z += Math.sin(t * 0.7 + k) * 0.0015;
      // The barrage: flashes along the horizon, thinning as the light comes.
      if (Math.random() < 0.7 - 0.45 * dawn) flash.fire(new Vector3(-70 + Math.random() * 140, 1 + Math.random(), -110 - Math.random() * 30), 4);
      for (const [k, fg] of guns.entries()) {
        const beat = (t + k * 0.55) % 1.8;
        fg.barrel.position.x = 0.1 - 0.25 * Math.max(0, 1 - beat * 5);
        if (beat < dt) {
          const at = new Vector3(1.9, 0.75, 0).applyMatrix4(fg.group.matrixWorld);
          flash.fire(at, 1.2);
          dust.emit(at, 4, new Vector3(0, 0.8, 1.2), 0.5);
        }
      }
      flash.update(dt);
      for (const [k, { tk, x, z0 }] of tanks.entries()) {
        const z = z0 + t * 1.4;
        tk.group.position.set(x, Math.abs(Math.sin(t * 8 + k)) * 0.03, z);
        if (Math.random() < 0.35) dust.emit(new Vector3(x + (Math.random() - 0.5) * 2, 0.3, z - 2.2), 1, new Vector3(0, 0.6, -0.8), 1.2);
      }
      dust.update(dt, 3.5);
      for (const [k, p] of pennants.entries()) flutter(p, t, k, 0.4);
      for (const [k, { f, x, z0, det }] of sappers.entries()) {
        f.group.position.set(x, 0, z0 + t * 0.9);
        walk(f, Math.sin(t * 5 + k) * 0.3);
        f.right.rotation.set(-0.7, Math.sin(t * 2.4 + k) * 0.6, 0); // the sweep, side to side
        det.rotation.x = 0.5;
        f.left.rotation.x = Math.sin(t * 5 + k) * 0.3;
      }
      mp.right.rotation.x = -1.8 + Math.sin(t * 3.4) * 0.7;
      mp.left.rotation.x = -0.2;
      signaller.left.rotation.x = -1.6 + Math.sin(t * 1.3) * 0.1;
      const c = smooth(0, 7.5, t);
      camera.position.set(7 - 4 * c, 2.6 + 0.6 * c, 16 - 3 * c);
      camera.lookAt(-1 + c, 1.4 + 0.6 * c, -12);
    },
  };
}

// =================================================================== Kursk

/** July 1943: T-34s charge across the wheat at the Tigers; Sturmoviks overhead, dust and gun flashes. */
function kursk(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, C.white, 70, 260);
  light(scene, '#eaf2ff', '#7a6a3a', 1.05, 2.1, [-30, 55, 35]);
  scene.add(baseplate(320, C.yellowishGreen));
  const field = baseplate(70, C.tan);
  field.position.y = 0.02;
  scene.add(field);
  scene.add(stalks(10000, 68, 44, C.brightLightOrange, 0.34, new Vector3(0, 0.02, 2)));
  for (let k = 0; k < 22; k++) put(scene, leafyTree(1.3 + (k % 3) * 0.3), -80 + k * 7.5 + Math.sin(k * 5) * 2, 0, -48 - (k % 3) * 3);
  // Birches, a village of log houses, a road of tan plates behind.
  for (let k = 0; k < 16; k++) {
    const b = new Group();
    put(b, cyl(0.15, 2.4, C.white, 8), 0, 1.2);
    put(b, box(0.32, 0.08, 0.32, C.darkBluishGray), 0, 0.8 + (k % 3) * 0.4);
    put(b, brick(3, 3, 3, C.yellowishGreen), 0, 2.2);
    put(b, brick(2, 2, 3, C.yellowishGreen), 0, 2.68);
    put(scene, b, -44 + k * 5.8 + Math.sin(k * 3) * 1.4, 0, -28 - (k % 3) * 2);
  }
  for (let k = 0; k < 5; k++) put(scene, house(6, 5, 9, C.mediumNougat, C.tan, false), 10 + k * 5.4, 0, -36 - (k % 2) * 2);
  // T-34s from the left, Tigers from the right.
  const t34s = Array.from({ length: 5 }, (_, k) => {
    const tk = tank('t34', { commander: k === 0 ? C.sandGreen : undefined });
    scene.add(tk.group);
    tk.group.scale.setScalar(1.25);
    return { tk, x0: -14 - (k % 2) * 3, z: -9 + k * 4.2, v: 1.3 + (k % 3) * 0.12, beat: 1.6 + k * 0.23 };
  });
  const tigers = Array.from({ length: 3 }, (_, k) => {
    const tk = tank('tiger', { commander: k === 1 ? C.lightBluishGray : undefined });
    tk.group.rotation.y = Math.PI;
    scene.add(tk.group);
    tk.group.scale.setScalar(1.25);
    return { tk, x0: 12 + (k % 2) * 2, z: -7 + k * 6, v: -0.6, beat: 2.1 + k * 0.4 };
  });
  // Infantry riding on the T-34s' engine decks, and more following on foot; a red banner on the leader.
  for (const [k, { tk }] of t34s.entries()) {
    if (k === 0) continue;
    for (const [x, z] of [[-1.3, 0.5], [-1.95, -0.5]]) {
      const f = soldier(C.sandGreen, k % 2 ? C.sandGreen : null);
      f.group.position.set(x, 1.31, z); // on the engine deck, above its grille
      sit(f);
      f.group.rotation.y = Math.PI / 2 + (z > 0 ? 0.6 : -0.6);
      f.right.rotation.x = -0.8;
      tk.group.add(f.group);
    }
  }
  const banner = flagPole(bands([C.coral], 0.9, 0.6, true), 1.5, C.darkBluishGray);
  put(t34s[0].tk.turret, banner.group, -0.45, 0.55, -0.35);
  const following = Array.from({ length: 8 }, (_, k) => {
    const a = t34s[k % 4];
    const f = trooper(scene, C.sandGreen, C.sandGreen, 0, 0.02, 0, Math.PI / 2);
    return { f, a, dx: -4.4 - Math.floor(k / 4) * 1.3, dz: (k % 2 ? 0.7 : -0.7) + Math.floor(k / 4) * 0.3 };
  });
  // A dug-in anti-tank gun behind sandbags and wire, a trench line, haystacks; lorries on the road.
  const pit = put(scene, new Group(), -10, 0.02, -14.2);
  pit.add(sandbagRing(1.7, 2, C.tan, 1.4));
  const atg = fieldGun(C.sandGreen);
  atg.barrel.rotation.z = 0.05;
  pit.add(atg.group);
  const atCrew = [[-0.9, 0.7], [-1.0, -0.7], [0.2, 1.0]].map(([x, z], k) => {
    const f = soldier(C.sandGreen, C.sandGreen);
    f.group.position.set(x, 0, z);
    f.group.rotation.y = Math.PI / 2 + (k - 1) * 0.3;
    pit.add(f.group);
    return f;
  });
  put(pit, crates(3, C.sandGreen, C.mediumNougat), -3.4, 0, -0.3); // behind the ring, clear of the crew
  put(scene, wire(7), -9.5, 0.02, -11.9);
  put(scene, sandbags(14, 2, C.mediumNougat), -24, 0.02, -15.4);
  for (let k = 0; k < 4; k++) {
    const f = soldier(C.sandGreen, C.sandGreen);
    f.group.position.set(-28 + k * 2.6, -0.3, -16.2);
    f.group.rotation.y = Math.PI / 2;
    f.right.rotation.x = -0.6 - (k % 2) * 1.6;
    scene.add(f.group);
  }
  for (const [x, z] of [[2, -19], [9, -21], [-5, -22]]) {
    put(scene, cyl(1.1, 1.0, C.brightLightOrange, 12, 1.3), x, 0.52, z);
    put(scene, mesh(new ConeGeometry(1.1, 0.9, 12), plastic(C.brightLightOrange)), x, 1.47, z);
  }
  const lorries = [-30, -14].map((x0) => {
    const tr = truck(C.sandGreen, C.sandGreen);
    scene.add(tr.group);
    return { g: tr.group, x0 };
  });
  const all = [...t34s, ...tigers];
  const flash = flashes(scene, 10, '#ffd27a', 0.3, 30);
  const dust = smoke(900, '#d9c79f', 2.4);
  const dirt = spray(600, '#AA7D55', 0.2);
  scene.add(dust.points, dirt.points);
  const planes = Array.from({ length: 3 }, () => {
    const p = plane('fighter', C.sandGreen, 'su', { wing: C.sandGreen, under: C.lightAqua });
    p.group.scale.setScalar(1.1);
    scene.add(p.group);
    return p;
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  const tmp = new Vector3();
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      for (const [k, a] of all.entries()) {
        const x = a.x0 + a.v * t;
        a.tk.group.position.set(x, Math.abs(Math.sin(t * 9 + k)) * 0.025, a.z);
        a.tk.group.updateMatrixWorld();
        // Turn the turret on the nearest of the other side.
        const foes = a.v > 0 ? tigers : t34s;
        let best = foes[0];
        for (const f of foes) if (Math.abs(f.z - a.z) < Math.abs(best.z - a.z)) best = f;
        const dx = best.tk.group.position.x - x;
        const dz = best.z - a.z;
        const yaw = Math.atan2(-dz, dx) - a.tk.group.rotation.y;
        a.tk.turret.rotation.y = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        const phase = (t + k * 0.37) % a.beat;
        a.tk.gun.position.x = (a.tk.gun.userData.x0 ??= a.tk.gun.position.x) - 0.25 * Math.max(0, 1 - phase * 5);
        if (t > 0.8 && phase < dt) {
          a.tk.gun.updateMatrixWorld();
          tmp.copy(a.tk.muzzle).applyMatrix4(a.tk.gun.matrixWorld);
          flash.fire(tmp.clone(), 1);
          dust.emit(tmp, 4, new Vector3(0, 0.6, 0), 0.4);
          // The shot falls short in the wheat: a spray of earth, a puff of dust.
          const miss = best.tk.group.position.clone().lerp(new Vector3(x, 0, a.z), 0.25 + Math.random() * 0.2);
          miss.z += (Math.random() - 0.5) * 4;
          dirt.burst(miss.setY(0.2), 50, 5);
          dust.emit(miss, 6, new Vector3(0.3, 1.0, 0), 1.2);
        }
        if (Math.random() < 0.3) dust.emit(new Vector3(x - Math.sign(a.v) * 2.2, 0.4, a.z + (Math.random() - 0.5) * 2), 1, new Vector3(-Math.sign(a.v) * 0.6, 0.6, 0), 1);
      }
      flash.update(dt);
      dust.update(dt, 4);
      dirt.update(dt, 0);
      flutter(banner.flag, t, 0, 0.4);
      for (const [k, { f, a, dx, dz }] of following.entries()) {
        const p = a.tk.group.position;
        f.group.position.set(p.x + dx, 0.02, a.z + dz);
        walk(f, Math.sin(t * 7 + k) * 0.45);
        f.left.rotation.x = Math.sin(t * 7 + k) * 0.4;
        f.right.rotation.x = -0.5;
      }
      for (const [k, f] of atCrew.entries()) f.left.rotation.x = -0.6 - Math.max(0, Math.sin(t * 2.5 + k * 2)) * 1.0;
      for (const { g, x0 } of lorries) {
        g.position.set(x0 + t * 2.2, Math.abs(Math.sin(t * 9 + x0)) * 0.03, -34); // the road, clear of the birches
        if (Math.random() < 0.3) dust.emit(new Vector3(g.position.x - 2.4, 0.3, -34), 1, new Vector3(-0.5, 0.5, 0), 0.8);
      }
      // A vic of Sturmoviks, wingmen behind and well out to either side.
      for (const [k, p] of planes.entries()) {
        const back = k ? 5.5 : 0;
        const across = k === 0 ? 0 : k === 1 ? -6.5 : 6.5;
        flyPath(p.group, (u) => new Vector3(-40 + u * 12 - back, 5.8 + (k ? 0.6 : 0) + Math.sin(u * 0.6) * 0.5, -26 + u * 0.8 + across), t, 0.4);
        for (const pr of p.props) pr.rotation.x += dt * 40;
      }
      const c = smooth(0, 7.5, t);
      camera.position.set(-5 + 7 * c, 11 - 1.5 * c, 23 - 2 * c);
      camera.lookAt(0 + 1 * c, 0.8 + 0.6 * c, -2);
    },
  };
}

// =================================================================== D-Day

/** A Higgins boat (LCVP): open grey hull, a bow ramp that drops, a coxswain aft. Bow toward +X. */
function higgins(): { group: Group; ramp: Group; troops: ReturnType<typeof figure>[] } {
  const g = new Group();
  const grey = C.lightBluishGray;
  put(g, brick(10, 5, 1, C.darkBluishGray), 0, 0);
  for (const z of [-0.8, 0.8]) {
    put(g, brick(10, 1, 5, grey), 0, 0.16, z);
    put(g, box(3.6, 0.12, 0.03, C.sandBlue), -0.1, 0.6, z * 1.27);
  }
  put(g, brick(1, 5, 6, grey), -1.8, 0.16);
  put(g, box(0.4, 0.3, 0.6, C.darkBluishGray), -1.8, 1.27);
  const ramp = new Group();
  ramp.position.set(2.0, 0.16, 0);
  put(ramp, box(0.16, 0.9, 2.0, grey), -0.08, 0.45);
  g.add(ramp);
  const cox = soldier(C.sandBlue, C.lightBluishGray);
  cox.group.position.set(-1.25, 0.16, 0.3);
  cox.group.rotation.y = Math.PI / 2; // facing the bow, like everyone aboard
  g.add(cox.group);
  const troops = Array.from({ length: 6 }, (_, k) => {
    const f = soldier(C.sandGreen, C.sandGreen);
    f.group.position.set(1.2 - (k >> 1) * 0.75, 0.16, k % 2 ? 0.32 : -0.32);
    f.group.rotation.y = Math.PI / 2; // facing the ramp they will go down
    g.add(f.group);
    return f;
  });
  return { group: g, ramp, troops };
}

/** A Czech hedgehog: three crossed steel beams. */
function hedgehog(): Group {
  const g = new Group();
  const mat = plastic(C.darkBluishGray);
  const geo = new BoxGeometry(1.5, 0.14, 0.14);
  const a = put(g, new Mesh(geo, mat), 0, 0.5);
  a.rotation.z = 0.7;
  const b = put(g, new Mesh(geo, mat), 0, 0.5);
  b.rotation.set(0, Math.PI / 2, 0.7);
  const c = put(g, new Mesh(geo, mat), 0, 0.5);
  c.rotation.set(0, Math.PI / 4, -0.7);
  for (const m of [a, b, c]) m.castShadow = true;
  return g;
}

/** Omaha Beach, 6 June 1944: the ramps go down, the troops wade ashore past the obstacles; the battleships fire from offshore. */
function dDay(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, C.lightAqua, 60, 260);
  light(scene, '#e6eef6', '#6a6a52', 1.05, 1.8, [-40, 45, 30]);
  const sea = water(320, '#4f8fa8', 0.14, 60, true);
  scene.add(sea.mesh);
  const beach = baseplate(200, C.tan);
  beach.position.set(0, 0.2, -104);
  scene.add(beach);
  // The bluffs behind, green on top, with concrete bunkers.
  for (let k = 0; k < 4; k++) put(scene, brick(400, 14 - k * 3, 9, k >= 2 ? C.yellowishGreen : C.tan, false), 0, 0.2 + k * 1.44, -22 - k * 1.2);
  const shell = smoke(400, '#8a8d91', 3.2);
  scene.add(shell.points);
  // Obstacles along the tide line.
  const lanes = [-12, -5, 2, 9];
  for (let k = 0; k < 22; k++) {
    const h = hedgehog();
    let x = -30 + k * 2.9 + Math.sin(k * 7) * 0.8;
    // Not in the lanes the boats come in by and the troops wade up.
    for (const l of lanes) if (Math.abs(x - l) < 1.5) x = l + Math.sign(x - l || 1) * 1.5;
    const z = -1 + (k % 3) * 2.2;
    put(scene, h, x, z < 0 ? 0.2 : -0.1, z);
    h.rotation.y = k;
  }
  // The landing craft coming in.
  const boats = lanes.map((x, k) => {
    const b = higgins();
    b.group.rotation.y = Math.PI / 2; // bow toward the beach (-Z)
    scene.add(b.group);
    return { b, x, z0: 26 + k * 2.5, stop: 6.5 + (k % 2) * 0.8, ashore: [] as { f: ReturnType<typeof figure>; z: number; x: number }[] };
  });
  // Offshore: a battleship firing, destroyers, balloons over the transports.
  const bb = warship('battleship', { flag: 'us' });
  bb.group.position.set(8, 0, 46);
  bb.group.rotation.y = Math.PI;
  for (const tu of bb.turrets) tu.rotation.y = tu.rotation.y === Math.PI ? -Math.PI / 2 - 0.3 : -Math.PI / 2 + 0.3;
  scene.add(bb.group);
  for (const [x, z] of [[-46, 50], [-12, 74], [34, 62]]) {
    const s = warship('destroyer');
    s.group.position.set(x, 0, z);
    s.group.rotation.y = Math.PI + 0.2;
    scene.add(s.group);
  }
  const balloons = [[-22, 11, 40], [-4, 13, 50], [24, 12, 36], [-38, 11, 56]].map(([x, y, z]) => {
    const b = balloon(y);
    b.position.set(x, y, z);
    b.rotation.y = Math.PI / 2;
    scene.add(b);
    return { b, y };
  });
  // The second wave, still running in; a DUKW swimming ashore with supplies.
  // (Starting inshore of the battleship, so none runs in through her.)
  const wave2 = [[-17, 46], [14, 40], [-2.5, 40]].map(([x, z0], k) => {
    const b = higgins();
    b.group.rotation.y = Math.PI / 2;
    scene.add(b.group);
    for (const [i, f] of b.troops.entries()) f.right.rotation.x = -0.4 - (i % 2) * 0.3;
    return { b, x, z0, stop: [21, 25, 29][k] };
  });
  const dukw = truck(C.sandGreen, C.sandGreen);
  // An open DUKW: no canvas tilt and no closed cab over the cargo and the driver.
  const [cab, , , screenGlass, , tilt, roof] = dukw.group.children.slice(7);
  dukw.group.remove(cab, screenGlass, tilt, roof);
  put(dukw.group, mesh(new BoxGeometry(0.04, 0.34, 1.3), glass()), 1.45, 0.75);
  put(dukw.group, brick(12, 5, 3, C.sandGreen, false), 0, -0.1);
  put(dukw.group, crates(5, C.mediumNougat, C.sandGreen), -1.3, 0.85, -0.4);
  const dDriver = soldier(C.sandGreen, C.sandGreen);
  dukw.group.add(seat(new Group(), dDriver, new Vector3(0.75, 0.52, 0.35)).group);
  dukw.group.rotation.y = Math.PI / 2;
  scene.add(dukw.group);
  // Lane-marker flags along the waterline; the naval beach party: a beach-master and his signaller.
  const markers = [[-15, C.coral], [-8.6, C.yellow], [-1.2, C.yellowishGreen], [5.5, C.coral], [12, C.yellow]].map(([x, c]) => {
    const fp = flagPole(bands([c as string], 0.7, 0.5, true), 2.2, C.mediumNougat);
    put(scene, fp.group, x as number, -0.1, 0.4);
    return fp.flag;
  });
  const bMaster = soldier(C.sandBlue, C.lightBluishGray, C.sandBlue);
  bMaster.group.position.set(-7.6, -0.05, 1.6); // his flags clear of the lane marker's
  bMaster.group.rotation.y = Math.PI;
  scene.add(bMaster.group);
  inHand(bMaster, handFlag([C.coral, C.yellow]));
  inHand(bMaster, handFlag([C.coral, C.yellow]), 'left');
  const bSig = soldier(C.sandGreen, C.sandGreen);
  bSig.group.position.set(-9.1, -0.05, 1.4);
  bSig.group.rotation.y = Math.PI - 0.4;
  put(bSig.group, radioSet(), 0, 0.62, -0.3).scale.setScalar(0.7);
  bSig.right.rotation.x = -2.6;
  scene.add(bSig.group);
  // LSTs offshore under their balloons; a destroyer come close in, firing at the bluffs.
  for (const [x, z] of [[-20, 60], [24, 72]]) {
    const lst = hull(56, 10, [{ plates: 2, color: C.coral }, { plates: 6, color: C.lightBluishGray }, { plates: 1, color: C.darkBluishGray, studs: true }], 4, -0.32);
    put(lst.group, brick(6, 8, 9, C.lightBluishGray), -8.4, lst.top);
    put(lst.group, box(2.2, 0.16, 3.0, C.darkBluishGray), -8.0, lst.top + 1.3);
    lst.group.rotation.y = Math.PI + 0.25;
    put(scene, lst.group, x, 0, z);
    const bl = balloon(9);
    put(scene, bl, x - 6, 10, z + 2).rotation.y = Math.PI / 2;
  }
  const closeIn = warship('destroyer', { flag: 'uk' });
  closeIn.group.position.set(-28, 0, 28);
  closeIn.group.rotation.y = Math.PI * 0.08;
  for (const tu of closeIn.turrets) tu.rotation.y += -Math.PI / 2;
  scene.add(closeIn.group);
  const muzzle = flashes(scene, 6, '#ffd27a', 0.7, 60);
  const gunSmoke = smoke(300, '#d6d6d6', 3.4);
  const spray1 = spray(500, '#ffffff', 0.28);
  scene.add(gunSmoke.points, spray1.points);
  const planes = Array.from({ length: 4 }, () => {
    const p = plane('fighter', C.lightBluishGray, 'us', { wing: C.lightBluishGray, stripes: true });
    scene.add(p.group);
    return p;
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 800);
  return {
    scene,
    camera,
    duration: 8,
    update(t, dt) {
      sea.update(t);
      for (const [k, { b, y }] of balloons.entries()) b.position.y = y + Math.sin(t * 0.7 + k) * 0.3;
      bb.group.position.y = sea.height(8, 46, t) * 0.3;
      // A broadside every two seconds.
      if (Math.floor(t / 2.1) !== Math.floor((t - dt) / 2.1)) {
        bb.group.updateMatrixWorld();
        for (const tu of bb.turrets) {
          const at = new Vector3(3.8, 0.3, 0).applyMatrix4(tu.matrixWorld);
          muzzle.fire(at, 1.5);
          gunSmoke.emit(at, 8, new Vector3(0.6, 0.6, -1.2), 1.2);
        }
      }
      // Shells landing on the bluff tops - dust, not people.
      if (Math.random() < 0.03) shell.emit(new Vector3(-30 + Math.random() * 60, 4.6, -22 - Math.random() * 4), 10, new Vector3(0.6, 1.6, 0), 2.2);
      shell.update(dt, 4);
      gunSmoke.update(dt, 4);
      muzzle.update(dt);
      for (const [k, bt] of boats.entries()) {
        const run = smooth(0, 2.4 + k * 0.2, t);
        const z = bt.z0 + (bt.stop - bt.z0) * run;
        bt.b.group.position.set(bt.x, sea.height(bt.x, z, t) * 0.6 - 0.15, z);
        bt.b.group.rotation.z = Math.sin(t * 1.4 + k) * 0.03;
        if (run < 0.98 && Math.random() < 0.4) spray1.burst(new Vector3(bt.x + (Math.random() - 0.5) * 1.6, 0.3, z - 2.1), 3, 2.5);
        const drop = smooth(2.5 + k * 0.2, 3.0 + k * 0.2, t);
        bt.b.ramp.rotation.z = -1.45 * drop;
        // The troops step off and wade in, rifles held high.
        for (const [i, f] of bt.b.troops.entries()) {
          const go = Math.max(0, t - (3.0 + k * 0.2 + i * 0.22));
          if (go <= 0) continue;
          const lx = 1.2 - (i >> 1) * 0.75 + go * 1.8;
          f.group.position.x = lx;
          const wz = bt.b.group.position.z - lx; // this soldier's z on the beach
          const depth = wz < -4 ? -0.2 : Math.max(0, Math.min(0.8, wz * 0.12 + 0.3));
          // Along the top of the lowered ramp (2.0 to 2.9 along the boat), then a step down off
          // its end into the water once clear of it.
          // (The lowered ramp's top runs from 0.33 at the hinge to 0.44 at its end, in the boat's frame.)
          const clamp = (v: number) => Math.max(0, Math.min(1, v));
          const onRamp = 0.16 + 0.17 * clamp((lx - 1.7) / 0.25) + 0.11 * clamp((lx - 1.95) / 0.92);
          const down = clamp((lx - 3.3) / 0.45);
          f.group.position.y = onRamp + (-depth - bt.b.group.position.y - onRamp) * down;
          const stride = Math.sin(go * 8 + i) * 0.5;
          walk(f, stride * 0.8);
          f.left.rotation.x = stride;
          f.right.rotation.x = -2.5;
        }
      }
      // Line abreast, wingtips well apart, threaded between the barrage balloons and their cables.
      for (const [k, p] of planes.entries()) {
        flyPath(p.group, (u) => new Vector3(0.6 + k * 6.27, 12 + (k % 2) * 1.5, 70 - u * 13 - k * 2.5), t, 0.3);
        for (const pr of p.props) pr.rotation.x += dt * 40;
      }
      for (const [k, w] of wave2.entries()) {
        const z = w.z0 + (w.stop - w.z0) * smooth(0, 8, t);
        w.b.group.position.set(w.x, sea.height(w.x, z, t) * 0.6 - 0.15, z);
        w.b.group.rotation.z = Math.sin(t * 1.3 + k * 2) * 0.035;
        if (Math.random() < 0.3) spray1.burst(new Vector3(w.x + (Math.random() - 0.5) * 1.6, 0.3, z - 2.1), 3, 2.2);
      }
      const dz = 30 - 20 * smooth(0, 8, t);
      dukw.group.position.set(-1.6, sea.height(-1.6, dz, t) * 0.6 - 0.5, dz);
      dukw.group.rotation.z = Math.sin(t * 1.6) * 0.03;
      if (Math.random() < 0.3) spray1.burst(new Vector3(-1.6, 0.3, dz - 2.5), 3, 2);
      for (const [k, f] of markers.entries()) flutter(f, t, k, 0.35);
      const letter = Math.floor(t * 1.5) % 3;
      bMaster.right.rotation.x = -[2.8, 1.6, 2.2][letter];
      bMaster.left.rotation.x = -[1.6, 2.8, 2.2][letter];
      bSig.left.rotation.x = -1.2 + Math.sin(t * 2) * 0.1;
      if (Math.floor((t + 0.7) / 1.5) !== Math.floor((t + 0.7 - dt) / 1.5)) {
        closeIn.group.updateMatrixWorld();
        const at = new Vector3(1.8, 0.3, 0).applyMatrix4(closeIn.turrets[t % 3 < 1.5 ? 0 : 1].matrixWorld);
        muzzle.fire(at, 1.0);
        gunSmoke.emit(at, 5, new Vector3(0.6, 0.5, -1), 0.8);
      }
      closeIn.group.position.y = sea.height(-28, 28, t) * 0.3;
      spray1.update(dt, 0);
      const c = smooth(0, 8, t);
      camera.position.set(-12 + 6 * c, 7.5 - 1 * c, -17 + 2 * c);
      camera.lookAt(0 + 2 * c, 1.6, 14);
    },
  };
}

// ==================================================== the liberation of Paris

/** The Arc de Triomphe: a brick arch, cornice, attic and a great tricolour hanging in the vault. */
function arcDeTriomphe(): Group {
  const g = new Group();
  const stone = C.lightNougat;
  const s = new Shape();
  s.moveTo(-5, 0);
  s.lineTo(5, 0);
  s.lineTo(5, 8.6);
  s.lineTo(-5, 8.6);
  s.closePath();
  const hole = new Shape();
  hole.moveTo(-1.8, 0.6);
  hole.lineTo(1.8, 0.6);
  hole.lineTo(1.8, 4.8);
  hole.absarc(0, 4.8, 1.8, 0, Math.PI, false);
  hole.lineTo(-1.8, 0.6);
  s.holes.push(hole);
  const body = mesh(new ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: false }), plastic(stone), 0, 0, -2.2);
  g.add(body);
  put(g, box(3.6, 0.6, 4.4, C.lightBluishGray), 0, 0.3); // the floor through the arch
  put(g, brick(27, 12, 2, C.white), 0, 8.6);
  put(g, brick(25, 11, 6, stone), 0, 8.92);
  put(g, brick(26, 12, 1, C.white), 0, 9.88);
  // Reliefs on the piers and the frieze.
  for (const x of [-3.4, 3.4]) {
    put(g, box(1.6, 2.4, 0.06, C.white), x, 3.6, 2.22);
    put(g, box(1.6, 2.4, 0.06, C.white), x, 3.6, -2.22);
  }
  put(g, box(10, 0.4, 0.06, C.tan), 0, 7.8, 2.22);
  // The tricolour, hung in the arch on liberation day.
  const flag = tricolour(2.8, 3.6);
  put(g, flag, -1.4, 6.4, 0);
  return g;
}

/** 25-26 August 1944: tanks and troops roll up the Champs-Élysées to the Arc; Paris cheers, flags and confetti. */
function paris(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, C.white, 70, 260);
  light(scene, '#eef4ff', '#8a8a7a', 1.1, 2.0, [30, 55, 30]);
  scene.add(baseplate(320, C.lightBluishGray));
  for (const s of [-1, 1]) {
    // Wide pavements, out to the house fronts: the crowd, trees, lamps and the café all stand on them.
    const pave = slab(6.4, 120, 0.12, C.white);
    pave.position.set(s * 11.2, 0.06, -30);
    scene.add(pave);
  }
  const arc = arcDeTriomphe();
  arc.position.set(0, 0, -62);
  scene.add(arc);
  // Plane trees along both pavements, and Haussmann blocks behind.
  for (let k = 0; k < 12; k++) for (const s of [-1, 1]) put(scene, leafyTree(1.1), s * 11, 0.12, 16 - k * 6.5);
  const walls = [C.white, C.lightNougat, C.white, C.tan];
  const windowFlags: { fl: Group; base: number }[] = [];
  for (let k = 0; k < 9; k++) {
    for (const s of [-1, 1]) {
      const b = house(20, 8, 36, walls[(k + (s > 0 ? 1 : 0)) % 4], C.lightBluishGray);
      b.rotation.y = (s * Math.PI) / 2;
      put(scene, b, s * 16, 0, 12 - k * 9);
      // Balconies, and a tricolour from a window.
      for (const y of [2.4, 4.0]) put(scene, box(0.2, 0.1, 8.2, C.darkBluishGray), s * 14.35, y, 12 - k * 9);
      const fl = tricolour(1.2, 0.9);
      fl.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      fl.rotation.z = -0.2;
      put(scene, fl, s * 14.2, 3.6, 12 - k * 9 + (s > 0 ? 1.5 : -1.5));
      windowFlags.push({ fl, base: fl.rotation.y });
    }
  }
  // Parisians out on the balconies, waving; children in front of the crowd.
  const balcony: Fig[] = [];
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) {
      put(scene, box(0.9, 0.1, 3.4, C.darkBluishGray), s * 13.95, 3.95, 12 - k * 9 - s * 1.6);
      for (const dz of [-0.7, 0.7]) {
        const i = balcony.length;
        const f = figure([C.white, C.coral, C.brightLightBlue, C.lavender, C.brightLightOrange][i % 5], i % 3 ? null : C.mediumNougat, C.sandBlue);
        f.group.position.set(s * 13.95, 4.0, 12 - k * 9 - s * 1.6 + dz);
        f.group.rotation.y = -s * Math.PI / 2;
        if (i % 3 === 1) inHand(f, handFlag([C.sandBlue, C.white, C.coral], 0.45, 0.3));
        scene.add(f.group);
        balcony.push(f);
      }
    }
  }
  const kids = Array.from({ length: 6 }, (_, k) => {
    const s = k % 2 ? 1 : -1;
    const f = figure([C.yellow, C.brightPink, C.white][k % 3], k % 2 ? null : C.coral, C.sandBlue);
    f.group.scale.setScalar(0.72);
    f.group.position.set(s * 8.2, 0.12, 12 - k * 3.1);
    f.group.rotation.y = -s * Math.PI / 2;
    scene.add(f.group);
    return f;
  });
  // A café terrace: tables under striped parasols, a waiter, people raising a glass.
  for (const [k, z] of [15.6, 11.2].entries()) {
    put(scene, cyl(0.45, 0.06, C.white, 14), 12.9, 1.0, z);
    put(scene, cyl(0.05, 0.9, C.darkBluishGray, 6), 12.9, 0.55, z);
    put(scene, cyl(0.05, 2.2, C.white, 6), 12.9, 1.2, z);
    put(scene, mesh(new ConeGeometry(1.2, 0.5, 8), plastic(k ? C.coral : C.sandGreen)), 12.9, 2.5, z);
    put(scene, mesh(new ConeGeometry(1.22, 0.5, 8, 1, true, 0, Math.PI / 4), plastic(C.white)), 12.9, 2.51, z);
  }
  const cafe = [[12.2, 15.2, 0.6], [13.6, 15.9, -2.4], [12.3, 11.6, 0.9], [13.6, 10.7, 3.6], [12.6, 13.4, -1.4]].map(([x, z, r], k) => {
    const f = figure(k === 4 ? C.white : [C.lavender, C.tan, C.brightLightBlue, C.coral][k], k === 4 ? null : k % 2 ? C.darkBluishGray : null, k === 4 ? C.darkBluishGray : C.sandBlue);
    f.group.position.set(x, 0.12, z);
    f.group.rotation.y = r;
    const cup = put(f.right, cyl(0.06, 0.14, k === 4 ? C.white : C.brightLightOrange, 8), 0.07, -0.46, 0.1);
    if (k === 4) put(f.right, cyl(0.24, 0.03, C.lightBluishGray, 12), 0.07, -0.54, 0.1).position.y = cup.position.y - 0.08;
    scene.add(f.group);
    return f;
  });
  // Street lamps along the pavements.
  const lampN = 22;
  const lampPoles = new InstancedMesh(new CylinderGeometry(0.06, 0.09, 3.4, 8), plastic(C.darkBluishGray), lampN);
  const lampHeads = new InstancedMesh(new BoxGeometry(0.34, 0.44, 0.34), plastic(C.lightNougat), lampN);
  for (let k = 0; k < lampN; k++) {
    const s = k % 2 ? 1 : -1;
    const z = 12.75 - (k >> 1) * 6.5;
    lampPoles.setMatrixAt(k, new Matrix4().makeTranslation(s * 10.6, 1.82, z));
    lampHeads.setMatrixAt(k, new Matrix4().makeTranslation(s * 10.6, 3.7, z));
  }
  lampPoles.castShadow = true;
  scene.add(lampPoles, lampHeads);
  // The crowd on both pavements, cheering.
  const coats = [C.coral, C.brightLightBlue, C.white, C.brightLightOrange, C.lavender, C.yellowishGreen, C.sandBlue, C.brightPink];
  const crowd = Array.from({ length: 44 }, (_, k) => {
    const s = k % 2 ? 1 : -1;
    const row = (k >> 1) % 2;
    const f = figure(coats[k % coats.length], k % 3 === 0 ? null : k % 3 === 1 ? C.mediumNougat : C.darkBluishGray, k % 4 ? C.sandBlue : C.tan);
    f.group.position.set(s * (8.75 + row * 1.1), 0.12, 14 - (k >> 2) * 2.4 + row * 0.6);
    f.group.rotation.y = -s * Math.PI / 2;
    if (k % 5 === 0) {
      const small = tricolour(0.5, 0.34);
      small.position.set(0, -0.4, 0.1);
      f.right.add(small);
    }
    scene.add(f.group);
    return f;
  });
  // The parade: Shermans of the 2nd Armoured Division and the infantry.
  const tanks = [-3, 3, -3, 3].map((x, k) => {
    const tk = tank('sherman', { commander: C.sandGreen, mark: 'fr' });
    tk.group.rotation.y = Math.PI / 2; // toward the Arc (-Z)
    scene.add(tk.group);
    const fl = tricolour(0.6, 0.4);
    put(tk.turret, cyl(0.025, 1.0, C.darkBluishGray, 6), -0.5, 1.1, 0.4);
    put(tk.turret, fl, -0.5, 1.6, 0.4);
    // FFI fighters and Parisians who climbed aboard, waving.
    const riders = [0.5, -0.5].map((z, i) => {
      const f = figure(i ? C.white : C.lightNougat, i ? C.darkBluishGray : null, C.sandBlue);
      put(f.group, box(0.08, 0.1, 0.25, C.white), z > 0 ? -0.24 : 0.24, 0.95, 0); // the FFI armband
      f.group.position.set(-1.55, 1.47, z); // on the engine deck, above its grille
      sit(f);
      f.group.rotation.y = z > 0 ? 0 : Math.PI;
      tk.group.add(f.group);
      return f;
    });
    return { tk, x, z0: 2 - k * 5, riders, fl };
  });
  // General Leclerc's jeep at the head of the column, a tricolour at its back.
  const lead = jeep(C.sandGreen, 'fr');
  lead.group.rotation.y = Math.PI / 2;
  scene.add(lead.group);
  const leadCrew = lead.seats.map((p, i) => seat(lead.group, figure(i === 1 ? C.tan : i > 1 ? C.white : C.sandGreen, i === 1 ? C.coral : i > 1 ? null : C.sandGreen, i > 1 ? C.sandBlue : C.tan), p));
  const leadFlag = flagPole(tricolour(0.9, 0.6), 1.8, C.darkBluishGray);
  put(lead.group, leadFlag.group, -1.55, 0.62, -0.6);
  const marchers = Array.from({ length: 12 }, (_, k) => {
    const f = soldier(C.sandGreen, C.sandGreen);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return { f, x: -1.4 + (k % 3) * 1.4, z0: 9 - Math.floor(k / 3) * 1.4 };
  });
  const confetti = [C.white, '#ff7a9a', '#7a9ad8', '#ffe27a', '#9fe39a'].map((c) => {
    const sp = spray(400, c, 0.3);
    scene.add(sp.points);
    return sp;
  });
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      const roll = t * 1.6;
      for (const [k, { tk, x, z0, riders, fl }] of tanks.entries()) {
        tk.group.position.set(x, 0.02 + Math.abs(Math.sin(t * 7 + k)) * 0.02, z0 - roll);
        for (const [i, f] of riders.entries()) {
          f.right.rotation.x = -2.7 + Math.sin(t * 8 + k * 2 + i) * 0.4;
          f.left.rotation.x = i ? -0.4 : -1.2;
        }
        flutter(fl, t, k, 0.3);
      }
      lead.group.position.set(-1.2, 0.02, -18 - roll);
      for (const w of lead.wheels) w.rotation.y = -roll / 0.3;
      leadCrew[1].right.rotation.x = -2.6 + Math.sin(t * 5) * 0.3;
      for (const [i, f] of leadCrew.entries()) if (i > 1) f.right.rotation.x = -2.5 + Math.sin(t * 7 + i) * 0.35;
      flutter(leadFlag.flag, t, 5, 0.4);
      for (const [k, { fl, base }] of windowFlags.entries()) fl.rotation.y = base + Math.sin(t * 3 + k * 1.3) * 0.18;
      for (const [k, f] of balcony.entries()) {
        f.right.rotation.x = -2.6 + Math.sin(t * 7 + k * 1.9) * 0.4;
        f.left.rotation.x = k % 2 ? -2.3 - Math.sin(t * 7 + k) * 0.3 : -0.2;
      }
      for (const [k, f] of kids.entries()) {
        f.group.position.y = 0.12 + Math.max(0, Math.sin(t * 7 + k * 2)) * 0.25;
        f.right.rotation.x = f.left.rotation.x = -2.8 + Math.sin(t * 9 + k) * 0.3;
      }
      for (const [k, f] of cafe.entries()) if (k < 4) f.right.rotation.x = -1.2 - Math.max(0, Math.sin(t * 1.5 + k * 1.6)) * 1.4;
      for (const [k, { f, x, z0 }] of marchers.entries()) {
        f.group.position.set(x, 0.02, z0 - roll * 0.95);
        const st = Math.sin(t * 8 + (k % 2) * Math.PI) * 0.5;
        f.left.rotation.x = st;
        f.right.rotation.x = -st;
        walk(f, st * 0.7);
      }
      for (const [k, f] of crowd.entries()) {
        const wave = Math.sin(t * 9 + k * 1.7);
        f.right.rotation.x = -2.6 + wave * 0.35;
        f.left.rotation.x = k % 3 ? -2.4 - wave * 0.3 : -0.3;
        f.group.position.y = 0.12 + Math.max(0, Math.sin(t * 6 + k)) * 0.12;
      }
      if (Math.random() < 0.5) {
        const sp = confetti[Math.floor(Math.random() * confetti.length)];
        const s = Math.random() < 0.5 ? -1 : 1;
        sp.burst(new Vector3(s * (4 + Math.random() * 4), 4 + Math.random() * 2, 12 - Math.random() * 30 - t * 1.2), 18, 4.5);
      }
      for (const sp of confetti) sp.update(dt * 0.45, 0.1);
      const c = smooth(0, 7.5, t);
      camera.position.set(4.5 - 3 * c, 5.2 - 0.6 * c, 22 - 10 * c);
      camera.lookAt(0, 4.2, -40);
    },
  };
}

// ==================================================== the Battle of the Bulge

/** Bastogne, December 1944: paratroopers dug in among snowy pines; the sky clears and C-47s drop supplies. */
function bulge(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#A0A5A9', '#E1D5ED'], ['#9FC3E9', '#FFFFFF'], 40, 220);
  const lit = light(scene, '#e4ecf4', '#9aa0a8', 0.9, 0.6, [-30, 45, 30]);
  scene.add(baseplate(320, C.white));
  // The forest: snow-capped pines.
  for (let k = 0; k < 34; k++) {
    const x = ((k * 53) % 80) - 40 + Math.sin(k) * 2;
    const z = -6 - ((k * 31) % 26) - (k % 3) * 1.5;
    if (Math.abs(x) < 4 && z > -12) continue;
    put(scene, pine(1.1 + (k % 4) * 0.25, true), x, 0, z);
  }
  for (const [x, z] of [[-18, 6], [-22, 2], [20, 4], [24, 8], [16, -1]]) put(scene, pine(1.2, true), x, 0, z);
  // Bastogne beyond: houses with snowy roofs, the church spire.
  for (let k = 0; k < 7; k++) put(scene, house(5 + (k % 2) * 2, 5, 9 + (k % 3) * 3, [C.lightBluishGray, C.white, C.tan][k % 3], C.white), -10 + k * 4.8, 0, -44 - (k % 2) * 3);
  put(scene, brick(3, 3, 30, C.lightBluishGray, false), 6.6, 0, -48);
  put(scene, mesh(new ConeGeometry(1.0, 2.4, 4), plastic(C.darkBluishGray)), 6.6, 4.8 + 1.2, -48).rotation.y = Math.PI / 4;
  // Foxholes along the treeline: a ring of earth and snow bricks, men inside.
  const troopers: ReturnType<typeof figure>[] = [];
  for (const [x, z] of [[-9, 1.5], [-3, 3], [3.5, 2], [9.5, 3]]) {
    const hole = new Group();
    for (const [dx, dz, w, d] of [[0, -1.0, 6, 1], [0, 1.0, 6, 1], [-1.0, 0, 1, 4], [1.0, 0, 1, 4]] as number[][]) {
      put(hole, brick(w, d, 2, C.mediumNougat), dx, 0, dz);
      put(hole, brick(w, d, 1, C.white), dx, 0.32, dz);
    }
    put(scene, hole, x, 0, z);
    for (const dx of [-0.4, 0.4]) {
      const f = soldier(C.sandGreen, C.sandGreen);
      f.group.position.set(x + dx, -0.55, z);
      f.group.rotation.y = Math.PI + dx;
      scene.add(f.group);
      troopers.push(f);
    }
  }
  // Two whitewashed Shermans in the trees.
  for (const [x, z, r] of [[-15, -3, 0.5], [14, -5, 2.6]]) {
    const tk = tank('sherman', { color: C.white, commander: C.sandGreen });
    tk.group.position.set(x, 0, z);
    tk.group.rotation.y = r;
    scene.add(tk.group);
  }
  // Wire out in front of the holes; crates and kit between them.
  for (const x of [-8, 7]) put(scene, wire(11), x, 0, -0.9);
  put(scene, crates(5, C.sandGreen, C.mediumNougat), 0.2, 0, 1.0);
  put(scene, brick(2, 2, 1, C.white), 0.6, 0.96, 1.05); // snow on the top crate
  // A jeep pulled up under the trees, its radio operator in the back; a command tent.
  const jp = jeep(C.sandGreen, 'us');
  put(jp.group, brick(4, 4, 1, C.white), 1.0, 0.94); // snow on the bonnet
  jp.group.rotation.y = 0.25;
  put(scene, jp.group, -6.4, 0, -3.4);
  const radioMan = seat(jp.group, soldier(C.sandGreen, C.sandGreen), jp.seats[2]);
  put(jp.group, radioSet(), -0.85, 0.62, -0.35);
  const jDriver = seat(jp.group, soldier(C.sandGreen, C.sandGreen), jp.seats[0]);
  jDriver.left.rotation.x = jDriver.right.rotation.x = -1.2;
  const tnt = tent(C.sandGreen);
  put(tnt, prism(2.5, 0.2, 2.1, C.white, 'ridge'), 0, 1.15).scale.set(1, 1, 0.25);
  tnt.rotation.y = 0.3;
  put(scene, tnt, -10.6, 0, -4.6);
  // A field kitchen steaming away, the cook ladling; a campfire, men warming their hands.
  const kitchen = put(scene, new Group(), 6.6, 0, -3.6);
  put(kitchen, brick(5, 3, 6, C.sandGreen), 0, 0.3);
  for (const z of [-0.65, 0.65]) put(kitchen, alongZ(cyl(0.3, 0.14, C.darkBluishGray, 12)), 0, 0.3, z);
  for (const x of [-0.5, 0.5]) put(kitchen, cyl(0.28, 0.2, C.lightBluishGray, 12), x, 1.38);
  put(kitchen, cyl(0.08, 1.0, C.darkBluishGray, 8), 0.85, 1.7);
  const cook = soldier(C.white, C.white, C.sandGreen);
  cook.group.position.set(-0.2, 0, 1.0);
  cook.group.rotation.y = Math.PI;
  kitchen.add(cook.group);
  const queue = [[-1.4, 0.9, 2.2], [-2.4, 0.9, 1.9]].map(([x, z, r]) => { // clear of the path along the treeline
    const f = soldier(C.sandGreen, C.sandGreen);
    f.group.position.set(x, 0, z);
    f.group.rotation.y = r;
    f.right.rotation.x = -1.2;
    put(f.right, cyl(0.14, 0.06, C.lightBluishGray, 10), 0.07, -0.46, 0.1);
    kitchen.add(f.group);
    return f;
  });
  const fireAt = new Vector3(-2.2, 0, -2.4);
  for (let k = 0; k < 5; k++) put(scene, alongX(cyl(0.07, 0.7, C.mediumNougat, 6)), fireAt.x, 0.07, fireAt.z).rotation.y = (k * Math.PI) / 5;
  const flameMat = new MeshBasicMaterial({ color: '#ffa040', transparent: true, opacity: 0.9, toneMapped: false });
  const flame = put(scene, new Mesh(new ConeGeometry(0.22, 0.6, 8), flameMat), fireAt.x, 0.35, fireAt.z);
  const fireLight = new PointLight('#ffa050', 4, 6, 1.5);
  fireLight.position.set(fireAt.x, 0.8, fireAt.z);
  scene.add(fireLight);
  const warmers = [0.5, 2.4, 4.2].map((a, k) => {
    const f = soldier(C.sandGreen, k === 1 ? null : C.sandGreen);
    f.group.position.set(fireAt.x + Math.cos(a) * 0.95, 0, fireAt.z + Math.sin(a) * 0.95);
    f.group.rotation.y = -a - Math.PI / 2;
    if (k !== 1) sit(f);
    scene.add(f.group);
    return f;
  });
  const steam = smoke(160, '#ffffff', 0.9);
  scene.add(steam.points);
  // Two troopers trudging along the treeline with a supply bundle between them.
  const bundle = brick(2, 2, 3, C.mediumNougat);
  scene.add(bundle);
  const carriers = [0, 1].map(() => trooper(scene, C.sandGreen, C.sandGreen, 0, 0, 0, -Math.PI / 2));
  // Snow falling, then easing as the sky clears.
  const snowN = 900;
  const snowPos = new Float32Array(snowN * 3);
  for (let i = 0; i < snowN; i++) snowPos.set([(Math.random() - 0.5) * 60, Math.random() * 18, -20 + Math.random() * 40], i * 3);
  const snowGeo = new BufferGeometry();
  snowGeo.setAttribute('position', new BufferAttribute(snowPos, 3));
  const pts = new Points(snowGeo, new PointsMaterial({ color: '#ffffff', size: 0.2, map: softDot(), transparent: true, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  // The C-47s and their parachutes.
  const c47s = Array.from({ length: 3 }, (_, k) => {
    const p = plane('transport', C.sandGreen, 'us', { under: C.lightBluishGray });
    p.group.scale.setScalar(1.1);
    scene.add(p.group);
    // In echelon, each a full plane-length behind the one ahead.
    return { p, off: new Vector3(-k * 10, k * 0.6, k ? (k % 2 ? 6 : -6) : 0) };
  });
  const canopyColors = [C.coral, C.yellow, C.brightLightBlue, C.white, C.brightLightOrange, C.yellowishGreen];
  const chutes = Array.from({ length: 14 }, (_, k) => {
    const g = new Group();
    const canopy = put(g, mesh(new SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(canopyColors[k % canopyColors.length])), 0, 1.6);
    canopy.scale.y = 0.6;
    put(g, brick(2, 2, 3, C.mediumNougat), 0, 0);
    const lg = new BufferGeometry();
    const v: number[] = [];
    for (let a = 0; a < 6; a++) v.push(0, 0.48, 0, Math.cos((a * Math.PI) / 3) * 0.85, 1.62, Math.sin((a * Math.PI) / 3) * 0.85);
    lg.setAttribute('position', new Float32BufferAttribute(v, 3));
    g.add(new LineSegments(lg, new LineBasicMaterial({ color: '#5a5c60' })));
    g.visible = false;
    scene.add(g);
    // Each plane's bundles go out 0.45 s apart, so their canopies never meet.
    return { g, at: 3.0 + Math.floor(k / 3) * 0.45 + (k % 3) * 0.15, plane: k % 3, from: new Vector3(), dropped: false, canopy, top: 0 };
  });
  const lead = (t: number) => new Vector3(-50 + t * 12, 15.5, -30 + t * 0.5);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  let clear = 0;
  return {
    scene,
    camera,
    duration: 8,
    exposure: () => 1.1,
    update(t, dt) {
      clear = smooth(1.6, 3.6, t);
      setSky(clear);
      lit.sun.intensity = 0.5 + 1.6 * clear;
      lit.hemi.intensity = 0.95 + 0.2 * clear;
      // Snow drifting down, thinning out.
      const p = snowGeo.attributes.position as BufferAttribute;
      for (let i = 0; i < snowN; i++) {
        let y = p.getY(i) - dt * 1.6;
        if (y < 0) y = clear > 0.6 && Math.random() < clear ? -50 : 18;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.3);
      }
      p.needsUpdate = true;
      for (const { p: pl, off } of c47s) {
        const pos = lead(t - 1.8).add(off);
        pl.group.position.copy(pos);
        aim(pl.group, new Vector3(12, 0, 0.5), 0);
        for (const pr of pl.props) pr.rotation.x += dt * 35;
      }
      for (const [k, ch] of chutes.entries()) {
        if (t < ch.at) continue;
        if (!ch.dropped) {
          ch.dropped = true;
          // Out of the cargo door, below the fuselage; shown once it has fallen clear of the plane.
          ch.from.copy(c47s[ch.plane].p.group.position).add(new Vector3(-2.6, -0.3, 0));
          ch.top = c47s[ch.plane].p.group.position.y - 0.2;
        }
        const u = t - ch.at;
        const open = smooth(0, 0.45, u);
        ch.canopy.scale.set(0.2 + 0.8 * open, 0.15 + 0.45 * open, 0.2 + 0.8 * open);
        ch.g.position.set(ch.from.x + u * (6 - 4.5 * open), Math.max(0.0, ch.from.y - u * 4.5 * (1 - open) - u * 2.2 * open), ch.from.z + u * 0.8);
        ch.g.rotation.z = Math.sin(t * 2 + k) * 0.15 * open;
        ch.g.visible = ch.g.position.y + 1.6 + 0.6 * ch.canopy.scale.y < ch.top;
        if (ch.g.position.y <= 0.0) ch.canopy.scale.y = Math.max(0.05, ch.canopy.scale.y * 0.9);
      }
      flame.scale.set(1, 0.8 + 0.35 * Math.sin(t * 19) + 0.15 * Math.sin(t * 31), 1);
      fireLight.intensity = 3.5 + Math.sin(t * 23) * 0.8;
      if (Math.random() < 0.35) steam.emit(new Vector3(7.45, 2.25, -3.6), 1, new Vector3(0.2, 0.8, 0), 0.1);
      if (Math.random() < 0.25) steam.emit(new Vector3(fireAt.x, 0.7, fireAt.z), 1, new Vector3(0.1, 0.7, 0), 0.15);
      steam.update(dt, 3);
      cook.right.rotation.x = -1.3 + Math.sin(t * 3) * 0.4;
      for (const [k, f] of queue.entries()) f.left.rotation.x = Math.sin(t * 1.5 + k) * 0.15;
      for (const [k, f] of warmers.entries()) f.left.rotation.x = f.right.rotation.x = -1.3 + Math.sin(t * 1.2 + k) * 0.12;
      radioMan.right.rotation.x = -2.0;
      const cx = 11 - t * 1.35; // they stop short of the men round the fire
      for (const [k, f] of carriers.entries()) {
        f.group.position.set(cx + k * 1.4, 0, -2.0 + k * 0.15);
        walk(f, Math.sin(t * 6 + k * Math.PI) * 0.4);
        f.left.rotation.x = -0.6;
        f.left.rotation.z = k ? 0.3 : -0.3;
      }
      bundle.position.set(cx + 0.7, 0.35, -1.95);
      // The men look up as the planes come over, and wave.
      for (const [k, f] of troopers.entries()) {
        const up = smooth(3.4 + (k % 4) * 0.2, 4.0 + (k % 4) * 0.2, t);
        f.right.rotation.x = -2.8 * up + Math.sin(t * 9 + k) * 0.3 * up;
        f.left.rotation.x = k % 2 ? -2.6 * up : -0.4;
      }
      const c = smooth(0, 8, t);
      camera.position.set(-6 + 5 * c, 4.2 + 1.6 * c, 19 - 1 * c);
      camera.lookAt(0 + 2 * c, 2.6 + 2.6 * smooth(2.5, 5.5, t), -10);
    },
  };
}

// ================================================================= Iwo Jima

/** Mount Suribachi, 23 February 1945: six Marines raise the flag; the fleet lies offshore. */
function iwoJima(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, C.brightLightBlue, C.white, 70, 300);
  light(scene, '#eef4ff', '#5a5a5a', 1.1, 2.1, [30, 50, 40]);
  const sea = water(360, C.mediumAzure, 0.15, 60, true);
  scene.add(sea.mesh);
  // The mountain: round plates of black volcanic rock, stepping up to a flat summit.
  const mt = new Group();
  const studGeo = new CylinderGeometry(STUD * 0.3, STUD * 0.3, PLATE * 0.45, 10);
  for (let k = 0; k < 12; k++) {
    const r = 26 - k * 1.9;
    const col = k % 4 === 1 ? C.mediumNougat : C.darkBluishGray;
    const y = -0.3 + k * 0.64;
    put(mt, cyl(r, 0.64, col, 32), 0, y + 0.32);
    // Studs on the exposed ring of each round plate (all of the top one).
    const inner = k === 11 ? 0 : r - 1.9;
    const pts: number[] = [];
    for (let x = -r; x <= r; x += STUD) for (let z = -r; z <= r; z += STUD) {
      const d = Math.hypot(x, z);
      if (d < r - 0.25 && d >= inner) pts.push(x, z);
    }
    const inst = new InstancedMesh(studGeo, plastic(col), pts.length / 2);
    const m4 = new Matrix4();
    for (let i = 0; i < pts.length / 2; i++) inst.setMatrixAt(i, m4.makeTranslation(pts[i * 2], y + 0.64 + PLATE * 0.22, pts[i * 2 + 1]));
    mt.add(inst);
  }
  const top = -0.3 + 12 * 0.64;
  // Rocks and scrub on the summit.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    put(mt, brick(2 + (k % 2), 2, 2 + (k % 3), k % 4 ? C.darkBluishGray : C.mediumNougat), Math.cos(a) * 4.6, top, Math.sin(a) * 4.6);
  }
  scene.add(mt);
  mt.position.set(0, 0, 0);
  // The fleet offshore.
  for (const [x, z, r, kind] of [[-40, -50, 0.3, 'battleship'], [10, -70, -0.2, 'destroyer'], [48, -46, 0.5, 'destroyer'], [-70, -30, 1.0, 'destroyer'], [34, -90, 0.1, 'battleship']] as [number, number, number, 'battleship' | 'destroyer'][]) {
    const s = warship(kind, { flag: 'us' });
    s.group.position.set(x, 0, z);
    s.group.rotation.y = r;
    scene.add(s.group);
  }
  // The pole, its flag, and six Marines pushing it up.
  const pole = new Group();
  pole.position.set(0, top, 0);
  scene.add(pole);
  put(pole, cyl(0.07, 6.0, C.lightBluishGray, 8), 0, 3.0);
  const flag = usFlag(2.4);
  put(pole, flag, 0.06, 5.9, 0);
  const marines = Array.from({ length: 6 }, () => {
    const f = soldier(C.sandGreen, C.sandGreen);
    scene.add(f.group);
    return f;
  });
  // The photographer up on sandbags and rocks, camera raised; Marines on watch; a radioman; men resting.
  const face = (f: Fig, x: number, z: number, tx = 0, tz = 0) => {
    f.group.position.set(x, top, z);
    f.group.rotation.y = Math.atan2(tx - x, tz - z);
    scene.add(f.group);
    return f;
  };
  put(scene, sandbags(1.4, 2, C.mediumNougat), 2.7, top, -2.9).rotation.y = 0.7;
  const photog = face(soldier(C.sandGreen, null), 2.7, -2.9, 0.4, 0);
  photog.group.position.y = top + 0.44;
  photog.left.rotation.x = photog.right.rotation.x = -1.5;
  photog.left.rotation.z = 0.3;
  photog.right.rotation.z = -0.3;
  put(photog.group, box(0.36, 0.26, 0.22, C.darkBluishGray), 0, 1.38, 0.24);
  put(photog.group, alongZ(cyl(0.07, 0.14, C.darkBluishGray, 10)), 0, 1.38, 0.4);
  const guards = [[-3.6, 1.4, -8, 6], [3.7, 1.2, 8, 6]].map(([x, z, tx, tz]) => {
    const f = rifle(face(soldier(C.sandGreen, C.sandGreen), x, z, tx, tz));
    f.right.rotation.x = -0.5;
    return f;
  });
  const radioman = face(soldier(C.sandGreen, C.sandGreen), -2.9, -1.6, 0, 0);
  put(radioman.group, radioSet(), 0, 0.62, -0.3).scale.setScalar(0.7);
  const cheer = [[1.4, -3.1], [-1.0, -3.6]].map(([x, z]) => face(soldier(C.sandGreen, C.sandGreen), x, z, 0, 0));
  // Two men resting, sat on rocks (one on a rock of the summit ring, one on his own).
  for (const [x, z] of [[-4.6, 0.0], [4.4, -1.1]]) {
    const f = face(soldier(C.sandGreen, C.sandGreen), x, z, x * 2, 4);
    f.group.position.y = top + 0.3;
    sit(f);
    f.right.rotation.x = -0.9;
  }
  put(scene, brick(2, 2, 2, C.darkBluishGray), 4.4, top, -1.25);
  // Landing craft running in to the beaches far below.
  const craft = [[-36, -44, 1.6], [10, -52, -1.4], [40, -38, 1.2]].map(([x0, z, v]) => {
    const l = launch(C.sandGreen, C.sandGreen, C.sandGreen);
    l.group.scale.setScalar(1.4);
    l.group.rotation.y = v > 0 ? 0 : Math.PI;
    scene.add(l.group);
    return { l, x0, z, v };
  });
  const wakes = smoke(200, '#ffffff', 1.4);
  scene.add(wakes.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 800);
  return {
    scene,
    camera,
    duration: 7.5,
    update(t, dt) {
      sea.update(t);
      for (const [k, { l, x0, z, v }] of craft.entries()) {
        const x = x0 + v * t;
        l.group.position.set(x, sea.height(x, z, t) * 0.6 + 0.05, z);
        l.group.rotation.z = Math.sin(t * 1.8 + k) * 0.04;
        if (Math.random() < 0.5) wakes.emit(new Vector3(x - Math.sign(v) * 2.4, 0.3, z), 1, new Vector3(-v * 0.3, 0.2, 0), 0.8);
      }
      wakes.update(dt, 2.5);
      const raised = smooth(5.6, 6.4, t);
      for (const [k, f] of cheer.entries()) {
        f.right.rotation.x = -0.3 - 2.5 * raised + Math.sin(t * 8 + k) * 0.3 * raised;
        f.left.rotation.x = -0.3 - 2.3 * raised * (k ? 1 : 0.2);
      }
      for (const [k, f] of guards.entries()) f.group.rotation.y += Math.sin(t * 0.7 + k * 2) * 0.004;
      radioman.right.rotation.x = -2.0;
      radioman.left.rotation.x = -0.4 + Math.sin(t * 1.4) * 0.1;
      // The pole swings up from its slant (the famous moment), and settles.
      const lift = smooth(0.8, 6.4, t);
      const tilt = -1.05 + 0.92 * lift;
      pole.rotation.z = tilt; // leaning toward +X
      flag.rotation.y = Math.sin(t * 3) * 0.25 * (0.4 + lift);
      flag.rotation.x = 0;
      // The Marines walk the pole up hand over hand: two files, one either side of the shaft
      // (it passes between them), under it, facing the base, closing on it as it rises. Each
      // reaches for the nearest point of the pole; the same-side spacing (0.9) leaves room for
      // a man's reach without touching the one ahead.
      const phi = -tilt; // the pole's lean from vertical, toward +X
      const dx = Math.sin(phi);
      const dy = Math.cos(phi);
      const lean = 0.18;
      for (const [k, f] of marines.entries()) {
        const x = 1.05 - 0.6 * lift + k * 0.45;
        f.group.rotation.order = 'YXZ';
        f.group.position.set(x, top, k % 2 ? 0.34 : -0.34);
        f.group.rotation.set(lean, -Math.PI / 2, 0); // facing -X, toward the base
        // Shoulder (in the pole's plane), the nearest point of the pole, and the arm toward it.
        const sx = x - Math.sin(lean) * 1.08;
        const sy = Math.cos(lean) * 1.08;
        const along = Math.max(0, sx * dx + sy * dy);
        const qx = along * dx - sx;
        const qy = along * dy - sy;
        // From the body's own down axis, forward positive (the lean tips that axis back).
        const reach = Math.atan2(-qx, -qy) + lean;
        const arm = Math.max(0.3, Math.min(3.0, reach));
        f.right.rotation.x = -arm - (k % 3) * 0.05;
        f.left.rotation.x = -arm + 0.08;
      }
      const c = smooth(0, 7.5, t);
      const a = -0.35 + 0.6 * c;
      camera.position.set(Math.sin(a) * 13, top + 2.6 - 0.4 * c, Math.cos(a) * 13);
      camera.lookAt(0.6, top + 2.3, 0);
    },
  };
}

// ========================================================== Japan surrenders

/** Tokyo Bay, 2 September 1945: the signing on the Missouri's deck; the great guns, a mass flyover, Fuji far off. */
function japanSurrenders(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#E1D5ED', 150, 700);
  light(scene, '#eef0f6', '#6a6a6a', 1.15, 1.7, [40, 50, 30]);
  const bay = water(600, C.mediumAzure, 0.06, 60, true);
  scene.add(bay.mesh);
  // Mount Fuji, far across the bay: round plates rising to the snowy cone.
  const fuji = new Group();
  for (let k = 0; k < 10; k++) put(fuji, cyl(64 - k * 6.2, 3.4, k >= 7 ? C.white : C.lavender, 32), 0, k * 3.4 + 1.7);
  fuji.position.set(-175, 0, -330);
  scene.add(fuji);
  // Other ships of the fleet at anchor.
  for (const [x, z, r, kind] of [[-50, -40, 0.4, 'battleship'], [-20, -90, -0.3, 'destroyer'], [-90, -20, 0.9, 'destroyer'], [-110, -120, 0.1, 'battleship'], [20, -60, 0.6, 'destroyer']] as [number, number, number, 'battleship' | 'destroyer'][]) {
    const s = warship(kind, { flag: 'us' });
    s.group.position.set(x, 0, z);
    s.group.rotation.y = r;
    scene.add(s.group);
  }
  // The Missouri: a stretch of her teak deck on grey sides, Turret No. 2, the superstructure.
  const ship = new Group();
  scene.add(ship);
  const deckY = 2.2;
  put(ship, brick(90, 40, 13, C.lightBluishGray, false), 0, -0.9);
  const deck = slab(36, 16, 0.16, C.tan);
  deck.position.set(0, deckY - 0.08, 0);
  ship.add(deck);
  for (let k = 0; k < 23; k++) put(ship, cyl(0.04, 0.8, C.lightBluishGray, 6), -17.6 + k * 1.6, deckY + 0.4, 7.9);
  put(ship, box(36, 0.05, 0.05, C.lightBluishGray), 0, deckY + 0.78, 7.9);
  put(ship, box(36, 0.05, 0.05, C.lightBluishGray), 0, deckY + 0.45, 7.9);
  // Turret No. 2 on its barbette, the three 16-inch guns out over the deck.
  put(ship, cyl(2.6, 0.64, C.lightBluishGray, 24), 6, deckY + 0.32, -6);
  const turret = gunTurret(3, 14, 10, 10, 9, 0.3, C.lightBluishGray);
  turret.position.set(6, deckY + 0.64, -6);
  turret.rotation.y = 2.8;
  ship.add(turret);
  // The superstructure: decks of grey bricks, windows, the mast and the flag.
  put(ship, brick(16, 10, 24, C.lightBluishGray, false), -7, deckY, -6);
  put(ship, brick(10, 8, 12, C.lightBluishGray, false), -7.5, deckY + 3.84, -6.4);
  put(ship, brick(6, 6, 9, C.lightBluishGray, false), -7.5, deckY + 5.76, -6.6);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) put(ship, box(0.5, 0.36, 0.04, C.darkBluishGray), -9.6 + k * 0.85, deckY + 1.3 + r * 1.3, -3.98);
  put(ship, box(1.9, 0.3, 0.04, C.darkBluishGray), -7.5, deckY + 6.6, -5.38);
  put(ship, cyl(0.08, 7, C.darkBluishGray, 6), -7.5, deckY + 7.2 + 3.5, -6.6);
  put(ship, box(3.0, 0.08, 0.08, C.darkBluishGray), -7.5, deckY + 12.6, -6.6);
  const bigFlag = put(ship, usFlag(1.8), -7.45, deckY + 14.6, -6.6);
  // Dressed overall: a string of signal flags from the yard down to the bow.
  const dressing: Group[] = [];
  {
    const a = new Vector3(-6.0, deckY + 12.6, -6.6);
    const b = new Vector3(17.5, deckY + 0.3, -6.0);
    const lg = new BufferGeometry();
    lg.setAttribute('position', new Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z], 3));
    ship.add(new LineSegments(lg, new LineBasicMaterial({ color: '#3a3c40' })));
    const cols = [C.coral, C.yellow, C.sandBlue, C.white, C.brightLightOrange, C.yellowishGreen];
    for (let k = 0; k < 14; k++) {
      const p = a.clone().lerp(b, (k + 0.7) / 14.5);
      const f = put(ship, new Group(), p.x, p.y, p.z);
      put(f, bands(k % 4 === 2 ? [cols[k % 6], C.white] : [cols[k % 6]], 0.55, 0.45, k % 2 === 0), -0.27, 0, 0);
      dressing.push(f);
    }
  }
  // More sailors up on the 02 level.
  for (const [x, z] of [[-8.2, -5.7], [-7.5, -5.7], [-6.8, -5.7], [-6.9, -7.2]]) {
    const f = figure(C.white, C.white, C.white);
    f.group.position.set(x, deckY + 7.2, z); // all four on the 02 level, shoulder room, clear of the mast
    ship.add(f.group);
  }
  // Sailors perched along the 16-inch barrels for a view, as they did that morning.
  const perched: Fig[] = [];
  for (let b = 0; b < 3; b++) {
    for (const x of [4.6, 6.6, 8.6]) {
      const f = figure(C.white, C.white, C.white);
      f.group.position.set(x + b * 0.3, 1.02, (b - 1) * 0.96);
      sit(f);
      f.group.rotation.y = b === 0 ? Math.PI : 0;
      turret.add(f.group);
      perched.push(f);
    }
  }
  // The press: photographers and a newsreel cameraman on a stand, tripods trained on the table.
  const stand = put(ship, new Group(), 4.4, deckY, 0.8);
  put(stand, brick(5, 6, 3, C.lightBluishGray), 0, 0);
  const press = [-0.7, 0, 0.7].map((z, k) => {
    const f = figure(k === 1 ? C.tan : C.white, k === 1 ? null : C.white, k === 1 ? C.tan : C.white);
    f.group.position.set(0.3, 0.48, z);
    f.group.rotation.y = -Math.PI / 2;
    stand.add(f.group);
    f.left.rotation.x = f.right.rotation.x = -1.5;
    return f;
  });
  for (const z of [-0.35, 0.35]) {
    const tri = put(stand, new Group(), -0.5, 0.48, z);
    for (let k = 0; k < 3; k++) {
      const leg = put(tri, box(0.03, 1.2, 0.03, C.darkBluishGray), Math.cos(k * 2.1) * 0.15, 0.58, Math.sin(k * 2.1) * 0.15);
      leg.rotation.set(Math.sin(k * 2.1) * 0.25, 0, -Math.cos(k * 2.1) * 0.25);
    }
    put(tri, box(0.42, 0.3, 0.24, C.darkBluishGray), 0, 1.3);
    put(tri, alongX(cyl(0.08, 0.2, C.darkBluishGray, 10)), -0.28, 1.3);
    put(tri, alongZ(cyl(0.16, 0.06, C.darkBluishGray, 12)), 0.05, 1.56, -0.05);
    put(tri, alongZ(cyl(0.16, 0.06, C.darkBluishGray, 12)), 0.05, 1.56, 0.2);
  }
  // Sailors in whites crowding the superstructure and the turret, watching.
  for (let k = 0; k < 8; k++) {
    const f = figure(C.white, C.white, C.white);
    f.group.position.set(-10.0 + k * 0.8, deckY + 3.84, -4.4);
    ship.add(f.group);
  }
  for (let k = 0; k < 7; k++) {
    const f = figure(C.white, C.white, C.white);
    f.group.position.set(4.0 + (k % 4) * 1.0, deckY + 0.64 + 1.6, -6.6 + Math.floor(k / 4) * 1.2);
    f.group.rotation.y = -0.4;
    ship.add(f.group);
  }
  // The table with its green baize cloth, the two documents, a chair.
  put(ship, brick(7, 3, 5, C.mediumNougat, false), 0, deckY);
  put(ship, box(3.0, 0.06, 1.4, C.sandGreen), 0, deckY + 0.82);
  put(ship, box(3.0, 0.4, 0.04, C.sandGreen), 0, deckY + 0.62, 0.7);
  for (const x of [-0.6, 0.6]) put(ship, box(0.5, 0.02, 0.7, C.white), x, deckY + 0.86, 0.05);
  put(ship, brick(2, 2, 3, C.mediumNougat), 0.6, deckY, 1.3);
  // The Allied officers in khaki, rows behind the table, facing it.
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 10; k++) {
      const navy = r === 0 && k % 4 === 1;
      const c = navy ? C.white : C.tan;
      const f = figure(c, c, c);
      f.group.position.set(-4.6 + k * 0.95, deckY, -1.7 - r * 0.9);
      ship.add(f.group);
    }
  }
  // MacArthur at the microphone.
  const mac = figure(C.tan, C.tan, C.tan);
  mac.group.position.set(-2.3, deckY, -0.4);
  mac.group.rotation.y = 0.5;
  ship.add(mac.group);
  put(ship, cyl(0.03, 1.4, C.darkBluishGray, 6), -1.9, deckY + 0.7, 0.05);
  put(ship, cyl(0.08, 0.14, C.darkBluishGray, 8), -1.9, deckY + 1.45, 0.05);
  // The Japanese delegation facing the table: the foreign minister signs first.
  const delegation: ReturnType<typeof figure>[] = [];
  for (let k = 0; k < 11; k++) {
    const civil = k === 0 || k % 4 === 2;
    const f = figure(civil ? C.darkBluishGray : C.tan, civil ? C.darkBluishGray : C.sandGreen, civil ? C.lightBluishGray : C.tan);
    const row = k < 2 ? 0 : 1 + Math.floor((k - 2) / 3);
    const col = k < 2 ? k * 1.1 - 0.1 : ((k - 2) % 3) - 1;
    f.group.position.set(col * 0.95, deckY, 2.0 + row * 0.9);
    f.group.rotation.y = Math.PI;
    ship.add(f.group);
    delegation.push(f);
  }
  const signer = delegation[0];
  // The flyover: Hellcats and Corsairs in vees, the silver bombers above.
  const dir = new Vector3(-1, 0, 1).normalize();
  const lat = new Vector3(1, 0, 1).normalize();
  const flights = Array.from({ length: 12 }, (_, k) => {
    const big = k >= 9;
    const p = big ? plane('bomber', C.lightBluishGray, 'us', { engines: 4 }) : plane('fighter', C.sandBlue, 'us', { wing: C.sandBlue, under: C.lightBluishGray });
    p.group.scale.setScalar(big ? 1.5 : 1.0);
    scene.add(p.group);
    // Vees in trail, a plane-length and more between them; wingmen back and well out, wingtips clear.
    const vee = big ? 0 : Math.floor(k / 3);
    const i = big ? k - 9 : k % 3;
    const back = big ? Math.abs(i - 1) * 14 + 10 : Math.abs(i - 1) * 5 + vee * 12;
    const off = dir.clone().multiplyScalar(-back).addScaledVector(lat, (i - 1) * (big ? 14 : 6.5) + (big ? 0 : (vee - 1) * 3)).add(new Vector3(0, big ? 9 : vee * 1.2, 0));
    return { p, off };
  });
  const camera = new PerspectiveCamera(42, aspect, 0.1, 1200);
  return {
    scene,
    camera,
    duration: 8,
    update(t, dt) {
      bay.update(t);
      // Shigemitsu bends to the documents and signs.
      const bend = smooth(0.6, 1.1, t) - smooth(3.4, 3.9, t);
      signer.group.position.z = 2.0 - 0.6 * smooth(0.2, 0.7, t);
      signer.right.rotation.x = -1.3 * bend + Math.sin(t * 14) * 0.1 * bend;
      mac.right.rotation.x = -0.5 * smooth(4.0, 4.6, t);
      flutter(bigFlag, t, 0, 0.3);
      for (const [k, f] of dressing.entries()) flutter(f, t, k, 0.35);
      for (const [k, f] of perched.entries()) {
        const cheer = smooth(4.2 + (k % 3) * 0.2, 4.8 + (k % 3) * 0.2, t);
        f.right.rotation.x = -0.4 - 2.3 * cheer + Math.sin(t * 6 + k) * 0.25 * cheer;
        f.left.rotation.x = -0.6;
      }
      for (const [k, f] of press.entries()) if (k !== 1) f.right.rotation.x = -1.5 - Math.max(0, Math.sin(t * 2.2 + k * 2)) * 0.25;
      // Then the flyover across the bay.
      const lead = new Vector3(30, 18, -74).addScaledVector(dir, (t - 2.2) * 15);
      for (const { p, off } of flights) {
        p.group.position.copy(lead).add(off);
        aim(p.group, dir, 0);
        for (const pr of p.props) pr.rotation.x += dt * 40;
      }
      const c = smooth(0, 8, t);
      const up = smooth(3.4, 6.4, t);
      camera.position.set(9.5 - 2 * c, deckY + 3.8 + 1.2 * c, 9.5 + 0.5 * c);
      camera.lookAt(-1 - 2 * up, deckY + 0.6 + 6 * up, -1 - 5 * up);
    },
  };
}

export const SCENES: SceneDef[] = [
  { test: /^dunkirk$/i, build: dunkirk, caption: 'Dunkirk · 26 May – 4 June 1940' },
  { test: /^the battle of britain$/i, build: battleOfBritain, caption: 'The skies over London · summer 1940' },
  { test: /^pearl harbor$/i, build: pearlHarbor, caption: 'Battleship Row, Pearl Harbor · 7 December 1941, 7:55 a.m.' },
  { test: /^the battle of midway$/i, build: midway, caption: 'Off Midway Atoll, the Pacific · 4 June 1942' },
  { test: /^el alamein$/i, build: alamein, caption: 'El Alamein, Egypt · 23 October – 4 November 1942' },
  { test: /^kursk$/i, build: kursk, caption: 'The Kursk salient, Russia · July 1943' },
  { test: /^d-day$/i, build: dDay, caption: 'Omaha Beach, Normandy · 6 June 1944' },
  { test: /^the liberation of paris$/i, build: paris, caption: 'The Champs-Élysées, Paris · 25–26 August 1944' },
  { test: /^the battle of the bulge$/i, build: bulge, caption: 'Bastogne, the Ardennes · December 1944' },
  { test: /^iwo jima$/i, build: iwoJima, caption: 'Mount Suribachi, Iwo Jima · 23 February 1945' },
  { test: /^japan surrenders$/i, build: japanSurrenders, caption: 'USS Missouri, Tokyo Bay · 2 September 1945' },
];
