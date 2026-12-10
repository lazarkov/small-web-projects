import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Fog,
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
  Scene,
  Shape,
  SphereGeometry,
  SpotLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

import { baseplate, brick, clamp01, figure, LEGO, mesh, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The early Cold War as toy bricks: Marshall aid unloaded in a European
 * harbour, the Marines going over the sea wall at Inchon, Sputnik's night
 * launch and its first orbits, the barbed wire across a Berlin street, and
 * the naval quarantine round Cuba. Machines, movement, light and smoke -
 * never the wounded or the dead.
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
const OLIVE = C.sandGreen;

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

const cyl = (r: number, h: number, color: string, seg = 16, r2 = r) => mesh(new CylinderGeometry(r, r2, h, seg), plastic(color));
function alongX<T extends Object3D>(o: T): T {
  o.rotation.z = -Math.PI / 2;
  return o;
}
function alongZ<T extends Object3D>(o: T): T {
  o.rotation.x = Math.PI / 2;
  return o;
}
const box = (w: number, h: number, d: number, color: string | Material) => mesh(new BoxGeometry(w, h, d), typeof color === 'string' ? plastic(color) : color);
const glass = () => new MeshStandardMaterial({ color: C.brightLightBlue, roughness: 0.1, transparent: true, opacity: 0.65 });
const glowMat = (color: string, opacity = 1) => new MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity });
const additive = (color: string, opacity: number) =>
  new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
const half = (r: number, color: string | Material) => mesh(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), typeof color === 'string' ? plastic(color) : color);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** A thin rod (a cable, a strut) from a to b. */
function rod(a: Vector3, b: Vector3, r: number, color: string | Material): Mesh {
  const d = b.clone().sub(a);
  const m = mesh(new CylinderGeometry(r, r, d.length(), 6), typeof color === 'string' ? plastic(color) : color);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
  return m;
}

/** A slope or a roof: a box, base at y = 0, its top pulled to the -X face (slope) or the centre line (ridge). */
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

/** A big studded slab (ground, quays), base at y = 0: a stud texture on top. */
function slab(w: number, d: number, h: number, color: string): Mesh {
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.4 });
  const side = plastic(color);
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.geometry.translate(0, h / 2, 0);
  m.castShadow = m.receiveShadow = true;
  return m;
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

/** The US star-in-a-disc, with its bars, as a printed tile facing +Z. */
function usMark(r: number): Group {
  const g = new Group();
  g.add(alongZ(cyl(r, 0.03, C.sandBlue, 24)));
  put(g, box(r * 3.2, r * 0.5, 0.02, C.white), 0, -r * 0.1, -0.005);
  put(g, box(r * 3.0, r * 0.18, 0.025, C.coral), 0, -r * 0.1, 0.0);
  put(g, star(r * 0.9, C.white), 0, 0, 0.012);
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
/** The Stars and Stripes (50 stars by 1962; shown as a field of white studs), from its top-left corner. */
function usFlag(w = 2.4): Group {
  const h = w * 0.55;
  const g = bands(Array.from({ length: 13 }, (_, k) => (k % 2 ? C.white : C.coral)), w, h, false);
  const cw = w * 0.4;
  const ch = (h * 7) / 13;
  put(g, box(cw, ch, 0.07, C.sandBlue), cw / 2, -ch / 2, 0.01);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) put(g, box(0.045, 0.045, 0.03, C.white), cw * (0.12 + i * 0.152), -ch * (0.15 + j * 0.23), 0.06);
  return g;
}
/** A plain red flag with a small gold star in the corner: the Soviet merchant ensign, simplified. */
function redFlag(w = 1.2): Group {
  const g = bands([C.coral], w, w * 0.5, true);
  put(g, star(w * 0.06, C.brightLightOrange), w * 0.16, -w * 0.12, 0.03);
  return g;
}

function flutter(flag: Object3D, t: number, k = 0, amount = 0.28): void {
  flag.rotation.y = Math.sin(t * 4.2 + k * 1.7) * amount + Math.sin(t * 7.3 + k) * amount * 0.3;
}

/** A sky that fades between two gradients. */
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
    const l = new PointLight(color, 0, 40, 1.5);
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

// ------------------------------------------------------- people and props

type Fig = ReturnType<typeof figure>;
type Hat = 'helmet' | 'stahl' | 'cap' | 'flatcap' | 'hair' | 'ushanka' | 'sailor' | 'fedora' | 'hardhat' | 'beret' | 'scarf';

/** Headgear on a minifigure's head (its top at y = 1.5). */
function hat(f: Fig, kind: Hat, color: string, band?: string): void {
  const g = f.group;
  const at = <T extends Object3D>(o: T, x: number, y: number, z: number) => put(g, o, x, y, z);
  switch (kind) {
    case 'helmet': // The American M1: a round dome with a short brim.
      at(cyl(0.21, 0.03, color, 20), 0, 1.47, 0);
      at(half(0.19, color), 0, 1.46, 0).scale.y = 0.85;
      if (band) at(cyl(0.192, 0.035, band, 18), 0, 1.5, 0);
      break;
    case 'stahl': // A deep dome with a flared skirt (the East German helmet was close kin).
      at(cyl(0.2, 0.12, color, 18, 0.235), 0, 1.45, 0);
      at(half(0.2, color), 0, 1.51, 0).scale.y = 0.62;
      break;
    case 'cap': // A peaked service cap.
      at(cyl(0.2, 0.08, color, 16, 0.16), 0, 1.56, 0);
      if (band) at(cyl(0.162, 0.04, band, 16), 0, 1.53, 0);
      at(box(0.24, 0.02, 0.12, C.darkBluishGray), 0, 1.51, 0.16).rotation.x = 0.2;
      break;
    case 'flatcap':
      at(half(0.17, color), 0, 1.47, -0.01).scale.y = 0.55;
      at(box(0.24, 0.02, 0.13, color), 0, 1.5, 0.16).rotation.x = 0.15;
      break;
    case 'hair': // Hair up, in a bun.
      at(half(0.16, color), 0, 1.4, -0.01).scale.y = 1.2;
      at(mesh(new SphereGeometry(0.08, 10, 8), plastic(color)), 0, 1.55, -0.1);
      break;
    case 'ushanka': // A fur hat with its ear flaps tied up.
      at(cyl(0.19, 0.2, color, 16, 0.2), 0, 1.58, 0);
      for (const s of [-1, 1]) at(box(0.05, 0.14, 0.18, color), s * 0.19, 1.48, 0);
      at(box(0.3, 0.08, 0.05, color), 0, 1.56, 0.18);
      break;
    case 'sailor': // The white "dixie cup".
      at(cyl(0.2, 0.06, color, 18, 0.18), 0, 1.53, 0);
      at(cyl(0.16, 0.1, color, 16), 0, 1.6, 0);
      break;
    case 'fedora':
      at(cyl(0.27, 0.02, color, 20), 0, 1.5, 0);
      at(cyl(0.15, 0.17, color, 16, 0.17), 0, 1.6, 0);
      at(cyl(0.172, 0.04, band ?? C.darkBluishGray, 16), 0, 1.54, 0);
      break;
    case 'hardhat':
      at(cyl(0.23, 0.02, color, 18), 0, 1.48, 0);
      at(half(0.18, color), 0, 1.48, 0).scale.y = 0.9;
      break;
    case 'beret':
      at(cyl(0.2, 0.06, color, 16, 0.16), 0.02, 1.53, 0);
      break;
    case 'scarf': // A headscarf, knotted under the chin.
      at(half(0.17, color), 0, 1.4, -0.01).scale.y = 1.15;
      at(box(0.1, 0.08, 0.06, color), 0, 1.22, 0.14);
      break;
  }
}

function person(torso: string, hatK: Hat | null, legs: string, hatC: string = C.darkBluishGray, o: { band?: string; skirt?: string } = {}): Fig {
  const f = figure(torso, null, legs);
  if (hatK) hat(f, hatK, hatC, o.band);
  if (o.skirt) put(f.group, cyl(0.2, 0.62, o.skirt, 14, 0.27), 0, 0.31, 0);
  return f;
}

/** Swing a minifigure's legs from the hips: a stride of `a` radians. */
function walk(f: Fig, a: number): void {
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
function rifle<T extends Fig>(f: T, color: string = C.mediumNougat): T {
  put(f.right, box(0.05, 0.85, 0.07, color), 0.07, -0.42, 0.06);
  return f;
}
function inHand<T extends Object3D>(f: Fig, o: T, side: 'left' | 'right' = 'right'): T {
  put(f[side], o, side === 'right' ? 0.07 : -0.07, -0.44, 0.08);
  return o;
}
/** Turn a figure (which faces +Z) to face along (dx, dz). */
function face(o: Object3D, dx: number, dz: number): void {
  o.rotation.y = Math.atan2(dx, dz);
}
/** A small hand flag on a stick. */
function handFlag(flag: Group): Group {
  const g = new Group();
  put(g, box(0.03, 0.55, 0.03, C.mediumNougat), 0, 0.1);
  put(g, flag, 0.02, 0.36);
  return g;
}

/** A spoked lorry wheel, axis along Z. */
function wheel(r: number): Group {
  const g = new Group();
  g.add(alongZ(cyl(r, 0.24, C.darkBluishGray, 16)));
  put(g, alongZ(cyl(r * 0.5, 0.26, C.lightBluishGray, 12)), 0, 0, 0);
  return g;
}

/**
 * A flatbed lorry of the late 1940s: a rounded cab and bonnet, an open
 * plank bed, four wheels. Nose toward +X. Bed top at `bed` in its frame.
 */
function lorry(color: string) {
  const g = new Group();
  const wheels: Group[] = [];
  for (const x of [1.5, -1.3]) for (const z of [-0.86, 0.86]) wheels.push(put(g, wheel(0.36), x, 0.36, z));
  put(g, brick(11, 4, 1, C.darkBluishGray, false), 0, 0.36);
  put(g, brick(3, 4, 6, color), 1.0, 0.52);
  put(g, brick(2, 4, 3, color), 1.9, 0.52);
  put(g, alongZ(cyl(0.36, 1.6, color, 16)), 1.9, 0.92).scale.x = 0.7;
  put(g, box(0.04, 0.4, 1.2, C.darkBluishGray), 2.31, 0.76);
  put(g, mesh(new BoxGeometry(0.04, 0.34, 1.3), glass()), 1.61, 1.2);
  for (const z of [-0.86, 0.86]) put(g, half(0.36, color), 1.5, 0.62, z).scale.set(1.2, 0.8, 0.6);
  put(g, brick(7, 5, 1, C.mediumNougat), -1.0, 0.52);
  for (const z of [-1, 1]) put(g, box(2.8, 0.14, 0.06, C.mediumNougat), -1.0, 0.75, z * 0.98);
  put(g, box(0.06, 0.3, 2.0, C.mediumNougat), -2.37, 0.83);
  const driver = person(C.sandBlue, 'flatcap', C.darkBluishGray, C.mediumNougat);
  driver.group.position.set(1.0, 0.62, 0.35);
  sit(driver);
  driver.group.position.y += 0.4;
  driver.group.rotation.y = Math.PI / 2;
  g.add(driver.group);
  return { group: g, wheels, bed: 0.68 };
}

/** A smoke pool that can emit from a point, wrapped so it can be added in one go. */
function puffs(scene: Scene, n: number, color: string, size: number) {
  const s = smoke(n, color, size);
  scene.add(s.points);
  return s;
}

// =========================================================== the freighter

/**
 * A cargo ship of the 1940s-60s in bricks, bow toward +X: a red boot-topping,
 * hull courses, a forecastle, the white superstructure and funnel aft, two
 * masts with booms, and two holds - one open (for the crane) if asked, or
 * deck cargo of long tarpaulined canisters.
 */
function freighter(hullC: string, o: { band?: string; openHold?: boolean; canisters?: boolean; flag?: 'su' | 'none' } = {}) {
  const g = new Group();
  const h = hull(56, 10, [{ plates: 2, color: C.coral }, { plates: 9, color: hullC }, { plates: 1, color: C.lightBluishGray }], 4, -0.32);
  g.add(h.group);
  const deck = h.top;
  // Bulwarks along the waist.
  for (const z of [-1, 1]) put(g, box(10.6, 0.3, 0.1, hullC), 0.6, deck + 0.15, z * 1.95);
  put(g, brick(6, 5, 3, hullC), 8.0, deck);
  // The superstructure aft: two decks, the bridge with its wings, the wheelhouse, the funnel.
  put(g, brick(12, 8, 8, C.white), -6.0, deck);
  put(g, box(4.82, 0.18, 3.22, C.darkBluishGray), -6.0, deck + 0.8, 0);
  put(g, brick(6, 9, 5, C.white), -4.8, deck + 1.28);
  put(g, box(2.42, 0.2, 3.62, C.darkBluishGray), -4.8, deck + 1.75, 0);
  put(g, brick(4, 5, 3, C.white), -5.2, deck + 2.08);
  const funnelX = -7.4;
  put(g, cyl(0.5, 2.2, C.darkBluishGray, 16), funnelX, deck + 1.28 + 1.1);
  put(g, cyl(0.505, 0.5, o.band ?? C.coral, 16), funnelX, deck + 1.28 + 1.4);
  put(g, cyl(0.52, 0.14, C.darkBluishGray, 16), funnelX, deck + 1.28 + 2.2);
  const funnel = new Vector3(funnelX, deck + 3.6, 0);
  // Masts and their booms.
  for (const x of [1.0, 6.4]) {
    put(g, cyl(0.12, 5.4, C.mediumNougat, 10), x, deck + 2.7);
    put(g, box(0.08, 0.08, 1.6, C.mediumNougat), x, deck + 4.6, 0);
    // The boom stowed up against the mast, leaning away from the hatch between them.
    const lean = x > 3 ? -0.3 : 0.3;
    const boom = put(g, cyl(0.07, 3.2, C.mediumNougat, 8), x - Math.sin(lean) * 1.6, deck + 0.3 + Math.cos(lean) * 1.6, 0.25);
    boom.rotation.z = lean;
  }
  // Holds: coamings round the hatches.
  const hold = (x: number, open: boolean) => {
    if (!open) {
      put(g, brick(6, 5, 2, C.darkBluishGray), x, deck);
      put(g, box(2.3, 0.04, 1.9, C.sandGreen), x, deck + 0.34, 0);
      return;
    }
    for (const z of [-1, 1]) put(g, brick(6, 1, 2, C.darkBluishGray, false), x, deck, z * 1.0);
    for (const s of [-1, 1]) put(g, brick(1, 4, 2, C.darkBluishGray, false), x + s * 1.0, deck, 0);
    put(g, box(1.6, 0.06, 1.6, C.darkBluishGray), x, deck - 0.53, 0);
  };
  hold(3.0, !!o.openHold);
  hold(-1.3, false);
  const canisters: Group[] = [];
  if (o.canisters) {
    // Long missile canisters on wooden cradles, tarpaulined, lashed on the hatch covers.
    for (const [x, z, len] of [[3.6, -0.55, 4.4], [3.6, 0.55, 4.4], [-1.6, -0.55, 3.6], [-1.6, 0.55, 3.6]] as [number, number, number][]) {
      const c = new Group();
      put(c, alongX(cyl(0.4, len, C.tan, 16)), 0, 0.72, 0);
      put(c, alongX(mesh(new SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic(C.tan))), len / 2, 0.72, 0);
      for (const dx of [-len * 0.35, 0, len * 0.35]) {
        put(c, box(0.3, 0.4, 0.9, C.mediumNougat), dx, 0.2, 0);
        put(c, alongZ(mesh(new TorusGeometry(0.41, 0.03, 6, 18), plastic(C.darkBluishGray))), dx, 0.72, 0);
      }
      put(g, c, x, deck + 0.32, z);
      canisters.push(c);
    }
  }
  // The ensign at the stern.
  if (o.flag !== 'none') {
    put(g, cyl(0.04, 1.8, C.darkBluishGray, 6), -10.2, deck + 0.9);
    const fl = put(g, o.flag === 'su' ? redFlag(1.2) : bands([C.coral], 1.0, 0.5, true), -10.15, deck + 1.75, 0);
    fl.rotation.y = Math.PI;
    return { group: g, deck, funnel, flag: fl, canisters };
  }
  return { group: g, deck, funnel, flag: null as Group | null, canisters };
}

// ======================================================= the Marshall Plan

/** A shield in white and blue with red stripes: the generic aid mark on the crates. */
function aidShield(r: number): Group {
  const g = new Group();
  const shape = (s: number) => {
    const sh = new Shape();
    sh.moveTo(-s, s);
    sh.lineTo(s, s);
    sh.lineTo(s, -0.1 * s);
    sh.quadraticCurveTo(s * 0.9, -0.8 * s, 0, -1.25 * s);
    sh.quadraticCurveTo(-s * 0.9, -0.8 * s, -s, -0.1 * s);
    sh.closePath();
    return sh;
  };
  put(g, mesh(new ExtrudeGeometry(shape(r), { depth: 0.015, bevelEnabled: false }), plastic(C.sandBlue)), 0, 0, 0);
  put(g, mesh(new ExtrudeGeometry(shape(r * 0.8), { depth: 0.015, bevelEnabled: false }), plastic(C.white)), 0, 0, 0.01);
  for (const x of [-0.4, 0, 0.4]) put(g, box(r * 0.22, r * 1.0, 0.012, C.coral), x * r, -0.35 * r, 0.026);
  put(g, box(r * 1.6, r * 0.42, 0.012, C.sandBlue), 0, 0.55 * r, 0.026);
  return g;
}

/** A crate of aid, a 2x2 brick, with the shield on all four sides. */
function aidCrate(): Group {
  const g = brick(2, 2, 3, C.mediumNougat);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const sh = aidShield(0.14);
    sh.position.set(Math.sin(a) * 0.401, 0.26, Math.cos(a) * 0.401);
    sh.rotation.y = a;
    g.add(sh);
  }
  return g;
}

/** A sling load: two crates side by side along Z and the sling up to the hook (1.45 above its base). */
function slingLoad(): { group: Group; sling: Group } {
  const g = new Group();
  for (const z of [-0.4, 0.4]) put(g, aidCrate(), 0, 0, z);
  const sling = new Group();
  const apex = new Vector3(0, 1.45, 0);
  for (const [x, z] of [[-0.36, -0.76], [0.36, -0.76], [-0.36, 0.76], [0.36, 0.76]]) sling.add(rod(new Vector3(x, 0.5, z), apex, 0.015, C.darkBluishGray));
  g.add(sling);
  sling.visible = false;
  return { group: g, sling };
}

/**
 * A dockside portal crane: four legs over the rails, a slewing cab with its
 * counterweight, a lattice jib out to a tip 4.2 from the pivot, and a cable
 * and hook. Its pivot is at the group's origin.
 */
function portalCrane() {
  const g = new Group();
  const O = C.brightLightOrange;
  for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) put(g, box(0.3, 3.2, 0.3, O), x, 1.6, z);
  for (const z of [-1.1, 1.1]) put(g, box(2.6, 0.3, 0.32, O), 0, 3.2, z);
  for (const x of [-1.1, 1.1]) put(g, box(0.32, 0.3, 2.6, O), x, 3.2, 0);
  for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) put(g, box(0.5, 0.25, 0.4, C.darkBluishGray), x, 0.12, z);
  put(g, cyl(1.0, 0.25, C.darkBluishGray, 20), 0, 3.47);
  const slew = put(g, new Group(), 0, 3.6, 0);
  put(slew, brick(5, 4, 8, O), -0.2, 0);
  put(slew, box(0.04, 0.5, 1.2, glass()), 0.81, 0.85, 0);
  put(slew, prism(2.1, 0.3, 1.7, C.darkBluishGray, 'ridge'), -0.2, 1.28).rotation.y = Math.PI / 2;
  put(slew, brick(3, 4, 6, C.darkBluishGray), -1.6, 0.2);
  // The jib: two chords and lacing, from the cab up to the tip.
  const root = new Vector3(0.6, 1.2, 0);
  const tip = new Vector3(4.2, 5.8, 0);
  for (const z of [-0.22, 0.22]) slew.add(rod(root.clone().setZ(z), tip.clone().setZ(z * 0.3), 0.07, O));
  for (let k = 0; k < 6; k++) {
    const a = root.clone().lerp(tip, k / 6);
    const b = root.clone().lerp(tip, (k + 1) / 6);
    slew.add(rod(a.clone().setZ(-0.2), b.clone().setZ(0.2), 0.025, O));
  }
  // The A-frame and its stays.
  const apex = new Vector3(-0.6, 3.4, 0);
  slew.add(rod(new Vector3(-0.2, 1.28, 0.3), apex, 0.06, O), rod(new Vector3(-0.2, 1.28, -0.3), apex, 0.06, O));
  slew.add(rod(apex, tip, 0.02, C.darkBluishGray), rod(apex, new Vector3(-1.6, 1.16, 0), 0.02, C.darkBluishGray));
  put(slew, alongZ(cyl(0.16, 0.3, C.darkBluishGray, 12)), tip.x, tip.y, 0);
  // Cable (unit length, hanging down) and hook.
  const cg = new CylinderGeometry(0.025, 0.025, 1, 6);
  cg.translate(0, -0.5, 0);
  const cable = put(slew, new Mesh(cg, plastic(C.darkBluishGray)), tip.x, tip.y, 0);
  const hook = new Group();
  put(hook, box(0.3, 0.2, 0.2, O), 0, 0.1, 0);
  put(hook, mesh(new TorusGeometry(0.1, 0.03, 6, 12, Math.PI * 1.4), plastic(C.darkBluishGray)), 0, -0.05, 0);
  return { group: g, slew, cable, hook, tipR: tip.x, tipY: 3.6 + tip.y };
}

/** A brick factory with a sawtooth roof, along X, front at +Z. */
function factory(w: number, d: number): Group {
  const g = new Group();
  put(g, brick(w, d, 12, C.coral, false), 0, 0);
  const H = 12 * PLATE;
  const n = Math.floor(w / 4);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * 4 * STUD;
    const r = put(g, prism(4 * STUD, 0.9, d * STUD, C.lightBluishGray), x, H);
    r.rotation.y = Math.PI;
    put(g, box(0.04, 0.7, d * STUD - 0.2, glass()), x - 2 * STUD + 0.03, H + 0.42, 0);
  }
  const win = new InstancedMesh(new BoxGeometry(0.5, 0.7, 0.04), plastic(C.darkBluishGray), n * 2);
  const m = new Matrix4();
  for (let k = 0; k < n * 2; k++) win.setMatrixAt(k, m.makeTranslation(-((w * STUD) / 2) + 0.8 + k * ((w * STUD - 1.6) / (n * 2 - 1)), 1.1, (d * STUD) / 2 + 0.01));
  g.add(win);
  put(g, box(1.2, 1.1, 0.05, C.mediumNougat), 0, 0.55, (d * STUD) / 2 + 0.02);
  return g;
}

/** A gabled town house, front at +Z. */
function townHouse(w: number, plates: number, wall: string, roof: string): Group {
  const g = new Group();
  g.add(brick(w, 6, plates, wall, false));
  const H = plates * PLATE;
  const rows = Math.max(1, Math.floor(H / 0.9));
  const cols = Math.max(1, Math.floor(w / 2));
  const inst = new InstancedMesh(new BoxGeometry(0.34, 0.46, 0.04), plastic(C.darkBluishGray), rows * cols);
  const m = new Matrix4();
  let k = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) inst.setMatrixAt(k++, m.makeTranslation((c - (cols - 1) / 2) * 0.8, 0.55 + r * 0.9, 1.21));
  g.add(inst);
  put(g, prism(w * STUD + 0.1, 1.0, 6 * STUD + 0.2, roof, 'ridge'), 0, H);
  return g;
}

/**
 * A European harbour, 1948: a freighter of aid lies alongside; the portal
 * crane swings sling loads of shield-marked crates out of her hold onto a
 * lorry, which drives off loaded; dockers pass sacks down a chain; a crowd
 * waves behind a rope, and over the town the new factory's chimney starts
 * to smoke.
 */
function marshallPlan(aspect: number): EventScene {
  const DUR = 13;
  const scene = new Scene();
  sky(scene, '#86B8E6', '#F3EEDF', 70, 260);
  light(scene, '#fff6e6', '#7a8a8a', 1.0, 2.1, [-30, 40, 30], '#fff0d6');
  const sea = water(320, '#4f8fa8', 0.07, 60, true);
  scene.add(sea.mesh);
  // The quay, the town and the hills behind.
  const QY = 1.2;
  put(scene, slab(120, 60, QY, C.lightBluishGray), 0, 0, -30);
  for (let x = -40; x <= 40; x += 2.4) put(scene, brick(6, 1, 1, C.darkBluishGray, false), x, QY, -0.2);
  for (const x of [-9, -5, 0.6, 6, 10]) put(scene, cyl(0.16, 0.3, C.darkBluishGray, 12), x, QY + 0.15, -0.5);
  // Rails along the quay for the crane, a road behind.
  for (const z of [-0.7, -2.9]) put(scene, box(60, 0.05, 0.1, C.darkBluishGray), 0, QY + 0.02, z);
  put(scene, box(80, 0.03, 4.4, C.darkBluishGray), 0, QY + 0.01, -8.2);
  const houses: [number, number, number, string, string][] = [
    [-30, -24, 14, C.tan, C.coral], [-24, -24, 18, C.lightNougat, C.mediumNougat], [-2, -23, 16, C.white, C.coral],
    [4, -24, 20, C.tan, C.darkBluishGray], [10, -23, 14, C.lightNougat, C.coral], [16, -24, 18, C.white, C.mediumNougat],
    [22, -23, 15, C.tan, C.coral], [28, -24, 19, C.lightNougat, C.darkBluishGray],
  ];
  for (const [x, z, p, wall, roof] of houses) put(scene, townHouse(12, p, wall, roof), x, QY, z);
  // A church tower among the roofs.
  const church = put(scene, new Group(), 1, QY, -30);
  put(church, brick(5, 5, 40, C.lightNougat, false), 0, 0);
  put(church, mesh(new ConeGeometry(1.4, 3.6, 4), plastic(C.sandGreen)), 0, 40 * PLATE + 1.8).rotation.y = Math.PI / 4;
  for (let k = 0; k < 5; k++) put(scene, brick(60, 10, 10, k % 2 ? C.sandGreen : C.yellowishGreen, false), -40 + k * 22, QY, -44 - (k % 2) * 6);
  // The new factory, its tall chimney with scaffolding still round its top.
  const fac = put(scene, factory(22, 12), -15, QY, -15);
  void fac;
  const chim = new Vector3(-8.6, QY, -13.2);
  for (let k = 0; k < 14; k++) put(scene, cyl(0.75 - k * 0.018, 0.8, k % 5 === 4 ? C.white : C.coral, 18), chim.x, chim.y + 0.4 + k * 0.8, chim.z);
  const chimTop = new Vector3(chim.x, chim.y + 14 * 0.8, chim.z);
  for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) put(scene, cyl(0.04, 3, C.mediumNougat, 6), chim.x + dx, chimTop.y - 1.5, chim.z + dz);
  for (const y of [-2.6, -1.2]) {
    put(scene, box(1.9, 0.06, 0.3, C.mediumNougat), chim.x, chimTop.y + y, chim.z + 0.9);
    put(scene, box(1.9, 0.06, 0.3, C.mediumNougat), chim.x, chimTop.y + y, chim.z - 0.9);
  }
  const mason = person(C.white, 'flatcap', C.darkBluishGray, C.lightBluishGray);
  put(scene, mason.group, chim.x + 0.45, chimTop.y - 1.2 + 0.03, chim.z + 0.95);
  // The freighter alongside, bow toward +X, her hold open under the crane.
  const ship = freighter(C.darkBluishGray, { band: C.brightLightOrange, openHold: true });
  put(scene, ship.group, 0, 0, 2.4);
  const holdX = 3.0;
  // Dockers: one on deck by the hatch, two by the lorry, a chain passing sacks ashore.
  const deckHand = person(C.sandBlue, 'flatcap', C.darkBluishGray, C.mediumNougat);
  put(scene, deckHand.group, 4.6, ship.deck, 3.5);
  face(deckHand.group, -1, -0.5);
  const crane = portalCrane();
  const P = new Vector3(3, QY, -1.8);
  put(scene, crane.group, P.x, P.y, P.z);
  scene.add(crane.hook);
  const truck = lorry(C.sandGreen);
  const TX = 2.0;
  const TZ = -6.0;
  put(scene, truck.group, TX, QY, TZ);
  truck.group.rotation.y = Math.PI;
  const parked = lorry(C.coral);
  put(scene, parked.group, -6.5, QY, -9.4);
  for (const dx of [-0.4, 0.4]) put(parked.group, aidCrate(), -1.0 + dx, parked.bed, 0.45);
  put(parked.group, aidCrate(), -1.4, parked.bed, -0.45);
  const guides = [new Vector3(1.6, QY, -4.4), new Vector3(4.4, QY, -4.5)].map((p, k) => {
    const f = person(k ? C.brightLightBlue : C.sandBlue, k ? 'cap' : 'flatcap', C.darkBluishGray, C.darkBluishGray);
    put(scene, f.group, p.x, p.y, p.z);
    face(f.group, 0.2 * (k ? -1 : 1), -1);
    return f;
  });
  // Three loads: one already hoisted, two waiting in the hold.
  const loads = [slingLoad(), slingLoad(), slingLoad()];
  const holdBase = [ship.deck - 0.5, ship.deck - 0.5 + 0.49, ship.deck - 0.5];
  loads.forEach((l, k) => {
    scene.add(l.group);
    l.group.position.set(holdX, holdBase[k], 2.4);
  });
  // The two loads in the hold stand one on the other (the third under the second).
  loads[1].group.position.y = holdBase[1];
  loads[2].group.position.y = holdBase[2];
  const slots = [Math.PI / 2 + 0.1, Math.PI / 2 - 0.1];
  const tipAt = (th: number, hookY: number) => new Vector3(P.x + crane.tipR * Math.cos(th), hookY, P.z - crane.tipR * Math.sin(th));
  // The sack chain on the quay: from the deck, down the line to a growing pile.
  const chainAt = [new Vector3(-1.6, ship.deck, 1.1), new Vector3(-1.6, QY, -1.0), new Vector3(-2.9, QY, -1.6), new Vector3(-4.2, QY, -1.6)];
  const chain = chainAt.map((p, k) => {
    const f = person([C.sandBlue, C.white, C.brightLightBlue, C.sandBlue][k], k % 2 ? 'cap' : 'flatcap', C.darkBluishGray, k % 2 ? C.sandBlue : C.mediumNougat);
    put(scene, f.group, p.x, p.y, p.z);
    return f;
  });
  const handOff = chainAt.map((p) => p.clone().add(new Vector3(0, 1.0, 0)));
  handOff.push(new Vector3(-5.6, QY + 0.1, -1.6));
  const sackGeo = new BoxGeometry(0.42, 0.22, 0.3);
  const sackMat = plastic(C.lightNougat);
  const sacks = Array.from({ length: 6 }, () => {
    const s = put(scene, new Mesh(sackGeo, sackMat), 0, -50, 0);
    s.castShadow = true;
    return s;
  });
  const pileN = 24;
  const pile = new InstancedMesh(sackGeo, sackMat, pileN);
  const pm = new Matrix4();
  for (let k = 0; k < pileN; k++) {
    const layer = Math.floor(k / 6);
    const i = k % 6;
    pm.makeTranslation(-5.9 + (i % 3) * 0.45 - layer * 0.05, QY + 0.11 + layer * 0.22, -1.85 + Math.floor(i / 3) * 0.32 + layer * 0.03);
    pile.setMatrixAt(k, pm);
  }
  pile.castShadow = true;
  scene.add(pile);
  // The crowd behind a rope at the end of the quay, waving little aid-shield flags.
  for (const [x, z] of [[7.8, -3.0], [7.8, -9.5]]) put(scene, cyl(0.07, 1.0, C.darkBluishGray, 8), x, QY + 0.5, z);
  put(scene, alongZ(cyl(0.025, 6.5, C.coral, 6)), 7.8, QY + 0.9, -6.25);
  const crowd: { f: Fig; k: number; wave: boolean }[] = [];
  const tints = [C.coral, C.sandBlue, C.tan, C.white, C.brightLightBlue, C.mediumLavender, C.yellowishGreen, C.mediumNougat];
  for (let k = 0; k < 16; k++) {
    const row = k % 3;
    const x = 8.6 + row * 0.9 + (k % 2) * 0.2;
    const z = -3.4 - (k / 16) * 5.8;
    const woman = k % 3 === 1;
    const f = person(tints[k % tints.length], woman ? 'hair' : k % 2 ? 'fedora' : 'flatcap', C.darkBluishGray, woman ? C.mediumNougat : C.darkBluishGray, woman ? { skirt: tints[(k + 3) % tints.length] } : {});
    put(scene, f.group, x, QY, z);
    face(f.group, -1, 0.35);
    const wave = k % 2 === 0;
    if (wave) {
      const fl = new Group();
      put(fl, aidShield(0.12), 0.18, -0.12, 0.02);
      put(fl, box(0.36, 0.26, 0.02, C.white), 0.18, -0.13, 0);
      inHand(f, handFlag(fl));
    }
    crowd.push({ f, k, wave });
  }
  // Children up front.
  for (const [x, z] of [[8.3, -4.6], [8.4, -7.2]]) {
    const c = person(C.yellowishGreen, 'hair', C.sandBlue, C.mediumNougat);
    c.group.scale.setScalar(0.8);
    put(scene, c.group, x, QY, z);
    face(c.group, -1, 0.3);
    crowd.push({ f: c, k: 20 + x, wave: false });
  }
  // A tug off the freighter's bow, a gull's-eye of steam.
  const tug = new Group();
  const th = hull(14, 5, [{ plates: 3, color: C.darkBluishGray }, { plates: 1, color: C.tan, studs: true }], 2, -0.2);
  tug.add(th.group);
  put(tug, brick(4, 4, 4, C.white), -0.3, th.top);
  put(tug, cyl(0.25, 1.0, C.coral, 12), -0.9, th.top + 1.1);
  put(scene, tug, 16, 0, 7.5).rotation.y = 0.5;
  const tugTop = new Vector3(-0.9, th.top + 1.6, 0);

  const chimSmoke = puffs(scene, 500, '#d8d4cc', 2.2);
  const shipSmoke = puffs(scene, 120, '#9a9a9a', 1.2);
  const truckSmoke = puffs(scene, 120, '#a0a0a0', 0.6);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  let pileCount = 6;
  pile.count = pileCount;
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      sea.update(t);
      ship.group.position.y = sea.height(0, 2.4, t) * 0.25;
      tug.position.y = sea.height(16, 7.5, t) * 0.5;
      tug.rotation.z = Math.sin(t * 1.3) * 0.03;
      // The crane: a cycle per load - slew to the hold, lower, hook on, hoist, slew to the lorry, lower, release.
      const PER = 5.8;
      const cyc = t + 3.0;
      const k = Math.min(2, Math.floor(cyc / PER));
      let p = cyc - k * PER;
      if (k === 2) p = Math.min(p, 3.4);
      const fromTh = k === 0 ? -Math.PI / 2 : slots[(k - 1) % 2];
      const toTh = slots[k % 2];
      const HIGH = 7.95;
      const grabY = holdBase[k] + 1.45;
      const dropY = QY + truck.bed + 1.45;
      let th: number;
      let hookY: number;
      let carry = false;
      if (p < 1.2) {
        th = lerp(fromTh, -Math.PI / 2, smooth(0, 1.2, p));
        hookY = k === 0 ? HIGH : lerp(dropY + 0.6, HIGH, smooth(0, 0.8, p));
      } else if (p < 2.4) {
        th = -Math.PI / 2;
        hookY = lerp(HIGH, grabY, smooth(1.2, 2.1, p));
      } else if (p < 3.4) {
        th = -Math.PI / 2;
        hookY = lerp(grabY, HIGH, smooth(2.4, 3.4, p));
        carry = true;
      } else if (p < 4.7) {
        th = lerp(-Math.PI / 2, toTh, smooth(3.4, 4.7, p));
        hookY = HIGH;
        carry = true;
      } else if (p < 5.5) {
        th = toTh;
        hookY = lerp(HIGH, dropY, smooth(4.7, 5.5, p));
        carry = true;
      } else {
        th = toTh;
        hookY = lerp(dropY, dropY + 0.6, smooth(5.5, 5.8, p));
      }
      // At the start the first load is already up and swinging out.
      if (k === 0 && p < 3.4) carry = true;
      crane.slew.rotation.y = th;
      const sw = carry ? Math.sin(t * 2.2) * 0.04 * (p > 3.4 && p < 4.9 ? 1 : 0.3) : 0;
      const tip = tipAt(th, hookY);
      crane.hook.position.set(tip.x + sw, hookY, tip.z);
      (crane.cable as Mesh).scale.y = crane.tipY + QY - hookY;
      for (const [i, l] of loads.entries()) {
        if (i < k || (i === k && !carry && p >= 5.5)) {
          // Landed on the lorry bed (the first two).
          if (i < 2) {
            const s = tipAt(slots[i % 2], 0);
            const local = new Vector3(s.x - TX, 0, s.z - TZ);
            if (l.group.parent !== truck.group) {
              truck.group.add(l.group);
              l.group.position.set(-local.x, truck.bed, -local.z);
              l.sling.visible = false;
            }
          }
        } else if (i === k && carry) {
          l.group.position.set(tip.x + sw, hookY - 1.45, tip.z);
          l.sling.visible = true;
        }
      }
      // The lorry, loaded, pulls away along the quay.
      const go = Math.max(0, t - 9.0);
      const tx = TX - 0.6 * go * go;
      truck.group.position.x = tx;
      for (const w of truck.wheels) w.rotation.z = (TX - tx) / 0.36;
      if (go > 0 && Math.random() < 0.4) truckSmoke.emit(new Vector3(tx + 2.4, QY + 0.4, TZ + 0.6), 1, new Vector3(0.3, 0.5, 0), 0.1);
      truckSmoke.update(dt, 2);
      // The guides wave the load down, then step back.
      for (const [i, f] of guides.entries()) {
        const landing = p > 4.4 && p < 5.7 && k < 2;
        f.right.rotation.x = landing ? -2.4 + Math.sin(t * 6 + i) * 0.3 : -0.3;
        f.left.rotation.x = landing ? -1.2 : 0;
      }
      deckHand.right.rotation.x = p > 1.8 && p < 2.8 ? -2.5 + Math.sin(t * 7) * 0.3 : -0.4;
      // The sack chain: one sack a second, hand to hand, onto the pile.
      const passT = 0.45;
      for (let s = 0; s < sacks.length; s++) sacks[s].position.y = -50;
      for (let n = 0; n < 40; n++) {
        const t0 = n * 0.9;
        const u = (t - t0) / passT;
        if (u < 0 || u >= handOff.length - 1) continue;
        const seg = Math.floor(u);
        const f = u - seg;
        const a = handOff[seg];
        const b = handOff[seg + 1];
        const s = sacks[n % sacks.length];
        s.position.copy(a).lerp(b, f);
        s.position.y += Math.sin(f * Math.PI) * 0.35;
        s.rotation.y = seg * 0.7;
      }
      const firstIn = (handOff.length - 1) * passT;
      const landed = t < firstIn ? 0 : Math.floor((t - firstIn) / 0.9) + 1;
      pileCount = Math.min(pileN, 6 + landed);
      pile.count = pileCount;
      for (const [i, f] of chain.entries()) {
        const a = handOff[i];
        const b = handOff[i + 1];
        const ph = ((t - i * passT) / 0.9) % 1;
        // Turned toward the man before to take it, then toward the next to pass it on.
        const prev = i ? handOff[i - 1] : a.clone().add(new Vector3(0, 0, 1));
        const turn = smooth(0.1, 0.5, ph);
        const dxA = prev.x - a.x;
        const dzA = prev.z - a.z;
        const dxB = b.x - a.x;
        const dzB = b.z - a.z;
        const ra = Math.atan2(dxA, dzA);
        let rb = Math.atan2(dxB, dzB);
        while (rb - ra > Math.PI) rb -= Math.PI * 2;
        while (rb - ra < -Math.PI) rb += Math.PI * 2;
        f.group.rotation.y = lerp(ra, rb, turn);
        f.left.rotation.x = f.right.rotation.x = -1.2 + Math.sin(ph * Math.PI * 2) * 0.25;
      }
      // The crowd waves.
      for (const { f, k: n, wave } of crowd) {
        if (wave) {
          f.right.rotation.x = -2.5 + Math.sin(t * 5 + n) * 0.35;
          f.right.rotation.z = Math.sin(t * 5 + n) * 0.2;
        } else f.left.rotation.x = n % 3 === 0 ? -2.7 + Math.sin(t * 4 + n) * 0.3 : -0.2;
      }
      // The chimney's first smoke.
      const fire = smooth(6.2, 10, t);
      if (fire > 0 && Math.random() < 0.15 + fire * 0.8) chimSmoke.emit(chimTop.clone().add(new Vector3(0, 0.2, 0)), 1 + Math.floor(fire * 2), new Vector3(0.9, 1.4 + fire, 0.2), 0.5);
      chimSmoke.update(dt, 7);
      mason.left.rotation.x = t > 7 ? -2.8 + Math.sin(t * 6) * 0.3 : -0.4;
      mason.right.rotation.x = t > 7 ? -2.8 - Math.sin(t * 6) * 0.3 : -0.4;
      ship.group.updateMatrixWorld();
      if (Math.random() < 0.15) shipSmoke.emit(ship.funnel.clone().applyMatrix4(ship.group.matrixWorld), 1, new Vector3(0.5, 0.6, 0), 0.3);
      if (Math.random() < 0.2) shipSmoke.emit(tugTop.clone().applyMatrix4(tug.matrixWorld), 1, new Vector3(0.4, 0.7, 0), 0.2);
      shipSmoke.update(dt, 4);
      // The camera: from the water off the bow, round to the factory chimney.
      const c = smooth(0, DUR, t);
      const c2 = smooth(6, 12.5, t);
      camera.position.set(lerp(15, 3, c), lerp(8.5, 10.5, c), lerp(17, 19, c));
      camera.lookAt(lerp(2, -6, c2), lerp(2.8, 5.5, c2), lerp(-2, -9, c2));
    },
  };
}

// ========================================================= the Korean War

/** An LCVP: a box hull, a bow ramp, a coxswain aft, six Marines, and two scaling ladders. Bow toward +X. */
function lcvp() {
  const g = new Group();
  const grey = C.sandGreen;
  put(g, brick(10, 5, 1, C.darkBluishGray), 0, 0);
  for (const z of [-0.8, 0.8]) put(g, brick(10, 1, 5, grey), 0, 0.16, z);
  put(g, brick(1, 5, 6, grey), -1.8, 0.16);
  put(g, box(0.4, 0.3, 0.6, C.darkBluishGray), -1.8, 1.27);
  const ramp = put(g, new Group(), 2.0, 0.16, 0);
  put(ramp, box(0.16, 0.9, 2.0, grey), -0.08, 0.45);
  const cox = person(OLIVE, 'helmet', OLIVE, OLIVE);
  put(g, cox.group, -1.25, 0.16, 0.3).rotation.y = Math.PI / 2;
  const troops = Array.from({ length: 6 }, (_, k) => {
    const f = rifle(person(OLIVE, 'helmet', OLIVE, C.sandGreen, { band: C.tan }));
    put(f.group, box(0.34, 0.34, 0.14, C.tan), 0, 0.92, -0.18);
    put(g, f.group, [1.2, 0.45, -0.3][k >> 1], 0.16, k % 2 ? 0.36 : -0.36).rotation.y = Math.PI / 2;
    return f;
  });
  const ladders = [-0.36, 0.36].map((z) => {
    const pivot = put(g, new Group(), 1.55, 0.16, z);
    return pivot;
  });
  return { group: g, ramp, troops, ladders, cox };
}

/** A scaling ladder of length L up its local +Y, rails across Z. */
function ladder(L: number): Group {
  const g = new Group();
  for (const z of [-0.2, 0.2]) put(g, box(0.06, L, 0.06, C.mediumNougat), 0, L / 2, z);
  for (let k = 0; k < Math.floor(L / 0.3); k++) put(g, box(0.05, 0.04, 0.4, C.mediumNougat), 0, 0.2 + k * 0.3, 0);
  return g;
}

/** A Korean town house: low walls, a tiled roof with upturned eaves. */
function hanok(w: number, color: string): Group {
  const g = new Group();
  put(g, brick(w, 5, 6, C.white, false), 0, 0);
  put(g, box(w * STUD * 0.7, 0.4, 0.04, C.mediumNougat), 0, 0.5, 1.01);
  put(g, prism(w * STUD + 0.5, 0.9, 5 * STUD + 0.6, color, 'ridge'), 0, 0.96);
  return g;
}

/** A stepped brick hill or mountain. */
function hill(w: number, d: number, steps: number, color: string, top?: string, plates = 6): Group {
  const g = new Group();
  for (let k = 0; k < steps; k++) {
    const f = 1 - k / steps;
    put(g, brick(Math.max(2, Math.round(w * f)), Math.max(2, Math.round(d * f)), plates, k >= steps - 1 && top ? top : color, false), 0, k * plates * PLATE);
  }
  return g;
}

/** A grey destroyer, bow toward +X, with turrets, bridge, two funnels and a hull number. */
function destroyer(grey: string = C.lightBluishGray) {
  const g = new Group();
  const dark = C.darkBluishGray;
  const h = hull(40, 8, [{ plates: 2, color: C.coral }, { plates: 5, color: grey }, { plates: 1, color: dark, studs: true }], 4, -0.32);
  g.add(h.group);
  const deck = h.top;
  const turrets: Group[] = [];
  turrets.push(put(g, gunTurret(2, 2, 3, 3, 1.2, 0.06, grey), 5.6, deck));
  put(g, brick(3, 3, 3, grey), 4.2, deck);
  turrets.push(put(g, gunTurret(2, 2, 3, 3, 1.2, 0.06, grey), 4.2, deck + 0.48));
  const aft = put(g, gunTurret(2, 2, 3, 3, 1.2, 0.06, grey), -5.8, deck);
  aft.rotation.y = Math.PI;
  turrets.push(aft);
  put(g, brick(4, 5, 7, grey), 2.6, deck);
  put(g, box(1.62, 0.14, 2.02, dark), 2.6, deck + 0.9, 0);
  put(g, brick(10, 4, 3, grey), -0.8, deck);
  const funnels: Vector3[] = [];
  for (const x of [0.6, -1.6]) {
    put(g, cyl(0.38, 1.6, grey, 14), x, deck + 1.2);
    put(g, cyl(0.4, 0.12, dark, 14), x, deck + 2.0);
    funnels.push(new Vector3(x, deck + 2.1, 0));
  }
  put(g, cyl(0.05, 3.4, dark, 6), 1.9, deck + 2.6);
  put(g, box(0.05, 0.05, 1.2, dark), 1.9, deck + 3.6);
  // A radar bedstead on the mast.
  put(g, box(0.1, 0.3, 1.0, dark), 1.9, deck + 4.1);
  // The hull number, white tiles under the bridge.
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) put(g, box(0.18, 0.4, 0.02, C.white), 5.4 + k * 0.28, deck - 0.45, s * (1.6 - 0.1 * k));
  put(g, cyl(0.04, 1.6, dark, 6), -7.6, deck + 0.8);
  const fl = put(g, usFlag(0.9), -7.6, deck + 1.55, 0);
  fl.rotation.y = Math.PI;
  return { group: g, turrets, deck, funnels, flag: fl };
}

/** A landing ship (LST), bow toward +X: a long grey hull, a bridge aft, bow doors. */
function lst() {
  const h = hull(56, 10, [{ plates: 2, color: C.coral }, { plates: 6, color: C.lightBluishGray }, { plates: 1, color: C.darkBluishGray, studs: true }], 4, -0.32);
  put(h.group, brick(6, 8, 9, C.lightBluishGray), -8.4, h.top);
  put(h.group, box(2.2, 0.16, 3.0, C.darkBluishGray), -8.0, h.top + 1.3);
  put(h.group, cyl(0.05, 2.6, C.darkBluishGray, 6), -8.4, h.top + 2.7);
  for (const z of [-1.2, 1.2]) put(h.group, brick(3, 2, 3, C.lightBluishGray), 4.0, h.top, z);
  return h.group;
}

/** A gull-winged carrier fighter of bricks, nose toward +X; rotation order YZX for aim(). */
function corsair() {
  const g = new Group();
  g.rotation.order = 'YZX';
  const B = C.sandBlue;
  put(g, brick(8, 2, 4, B), 0, 0, 0);
  put(g, brick(3, 1, 3, B), -2.2, 0.16, 0);
  put(g, alongX(cyl(0.38, 0.6, B, 16, 0.42)), 1.85, 0.32, 0);
  const hub = put(g, new Group(), 2.2, 0.32, 0);
  hub.add(alongX(mesh(new ConeGeometry(0.1, 0.24, 10), plastic(B))));
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const b = put(hub, box(0.04, 0.8, 0.12, C.darkBluishGray), -0.06, 0, 0);
    b.geometry.translate(0, 0.4, 0);
    b.rotation.x = a;
  }
  // The inverted gull wing: inner panels down, outer panels up.
  for (const s of [-1, 1]) {
    const inner = put(g, brick(4, 4, 1, B), 0.45, -0.02, s * 0.95);
    inner.rotation.x = s * 0.3;
    const outer = put(g, brick(4, 7, 1, B), 0.45, -0.25, s * 2.85);
    outer.rotation.x = -s * 0.12;
    const m = put(g, usMark(0.28), 0.45, -0.05, s * 2.8);
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.04;
  }
  put(g, brick(2, 6, 1, B), -2.7, 0.32, 0);
  put(g, brick(2, 1, 4, B, false), -2.7, 0.48, 0);
  put(g, mesh(new BoxGeometry(0.7, 0.32, 0.46), glass()), -0.6, 0.82, 0);
  for (const s of [-1, 1]) put(g, usMark(0.2), -1.3, 0.34, s * 0.41).rotation.y = s > 0 ? 0 : Math.PI;
  return { group: g, props: [hub] };
}

/**
 * Red Beach, Inchon, 15 September 1950, the evening high tide: the LCVPs
 * run in to the sea wall, the scaling ladders go up, and the Marines climb
 * over; LSTs follow them in, destroyers offshore fire on the hills, and
 * the shells burst high on the hilltops.
 */
function koreanWar(aspect: number): EventScene {
  const DUR = 12.5;
  const scene = new Scene();
  sky(scene, '#7a86a6', '#F2C49A', 70, 280);
  light(scene, '#ffe0c0', '#5a5a4a', 0.95, 2.0, [-25, 14, 60], '#ffc48a');
  const sea = water(360, '#4a7f98', 0.12, 60, true);
  scene.add(sea.mesh);
  // The sea wall at high tide, its face at z = 0; the town and the hills behind.
  const H = 2.56;
  put(scene, slab(200, 80, H, C.tan), 0, 0, -40.8);
  const stones = new InstancedMesh(new BoxGeometry(1.58, 0.47, 0.8), plastic(C.lightBluishGray), 6 * 110);
  const sm = new Matrix4();
  let si = 0;
  for (let r = 0; r < 6; r++) {
    const h = r === 5 ? 0.16 : 0.48;
    for (let i = 0; i < 110; i++) {
      const x = -88 + i * 1.6 + (r % 2) * 0.8;
      sm.makeScale(1, h / 0.48, 1);
      sm.setPosition(x, r === 5 ? 2.4 + 0.08 : r * 0.48 + 0.24, -0.4);
      stones.setMatrixAt(si++, sm);
    }
  }
  stones.castShadow = stones.receiveShadow = true;
  scene.add(stones);
  // The town: tiled roofs; a few trees.
  const roofs = [C.darkBluishGray, C.sandBlue, C.darkBluishGray, C.mediumNougat];
  for (let k = 0; k < 18; k++) {
    const x = -34 + k * 4.1 + Math.sin(k * 3.1) * 0.8;
    const z = -8 - (k % 3) * 3.6;
    if (Math.abs(x) < 12 && z > -9) continue;
    put(scene, hanok(6 + (k % 2) * 2, roofs[k % roofs.length]), x, H, z);
  }
  for (let k = 0; k < 14; k++) put(scene, hanok(6, roofs[(k + 1) % roofs.length]), -26 + k * 4.2, H, -17.5 - (k % 2) * 2);
  // Cemetery Hill and Observatory Hill.
  const hillA = put(scene, hill(40, 26, 6, C.sandGreen, C.yellowishGreen), -14, H, -30);
  const hillB = put(scene, hill(50, 30, 8, C.sandGreen, C.yellowishGreen), 14, H, -36);
  void hillA;
  void hillB;
  const hillTops = [new Vector3(-14, H + 5.8, -30), new Vector3(14, H + 7.7, -36)];
  // The boats: four abreast running in to the wall.
  const STOP = 2.33;
  const boats = [-7.5, -2.5, 2.5, 7.5].map((x, b) => {
    const l = lcvp();
    l.group.rotation.y = Math.PI / 2;
    scene.add(l.group);
    const lad = l.ladders.map((p) => put(p, ladder(2.82), 0, 0, 0));
    return { l, x, b, lad, z0: 21 + (b % 2) * 2.2, T: 2.6 + b * 0.25 };
  });
  // The ladder lean, so its top rests on the wall's edge.
  const PHI = Math.atan(0.78 / 2.69);
  // LSTs following them in; destroyers further out, firing at the hills.
  const lstZ = [26, 31];
  const lsts = [-18, -29].map((x, k) => {
    const s = lst();
    s.rotation.y = Math.PI / 2;
    put(scene, s, x, 0, lstZ[k]);
    return s;
  });
  const dds = [[-44, 14, 0.05], [-36, 34, -0.1], [-62, 26, 0.12]].map(([x, z, r]) => {
    const d = destroyer();
    put(scene, d.group, x, 0, z);
    d.group.rotation.y = r;
    for (const tu of d.turrets) tu.rotation.y = Math.PI / 2;
    return d;
  });
  const planes = [0, 1, 2].map(() => {
    const p = corsair();
    scene.add(p.group);
    return p;
  });
  const gunFlash = flashes(scene, 6, '#ffd27a', 0.7, 60);
  const hillDust = puffs(scene, 500, '#d8c8a8', 3.0);
  const gunSmoke = puffs(scene, 300, '#c8c8c8', 2.0);
  const haze = puffs(scene, 300, '#a09890', 5.0);
  const splash = spray(400, '#ffffff', 0.2);
  scene.add(splash.points);
  const bursts = flashes(scene, 4, '#ffb060', 0.9, 12);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  // Pre-warm the haze over the town.
  for (let k = 0; k < 12; k++) haze.emit(new Vector3(-30 + k * 5, H + 2 + Math.random() * 3, -14 - Math.random() * 10), 2, new Vector3(0.5, 0.3, 0), 3);
  const marines = boats.flatMap(({ l, b, x }) => l.troops.map((f, m) => ({ f, m, b, x, r: m >> 1, c: m & 1 })));
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      sea.update(t);
      for (const { l, x, b, lad, z0, T } of boats) {
        const u = clamp01(t / T);
        const z = STOP + (z0 - STOP) * (1 - u) * (1 - u);
        const bob = u < 1 ? 0.6 : 0.15;
        l.group.position.set(x, sea.height(x, z, t) * bob - 0.15, z);
        l.group.rotation.z = Math.sin(t * 1.4 + b) * (u < 1 ? 0.03 : 0.006);
        if (u < 0.95 && Math.random() < 0.4) splash.burst(new Vector3(x + (Math.random() - 0.5) * 1.6, 0.3, z - 2.1), 3, 2.4);
        // Upright on the run in; then tipped forward onto the wall.
        const tip = smooth(T + 0.1, T + 0.8, t);
        for (const p of lad) p.parent!.rotation.z = -PHI * tip;
      }
      // The Marines: forward to the ladder, up it, over the wall, and spread out inland.
      for (const { f, m, b, x, r, c } of marines) {
        const T = boats[b].T;
        const climb0 = T + 1.0 + r * 1.35 + c * 0.5;
        const walk0 = r === 0 ? T + 0.4 + c * 0.5 : climb0 - 0.9;
        const bt = boats[b].l;
        const lz = c ? 0.36 : -0.36;
        if (t < climb0) {
          // In the boat: shuffle up to the foot of the ladder.
          const xl0 = [1.2, 0.45, -0.3][r];
          const w = smooth(walk0, walk0 + 0.8, t);
          f.group.position.set(lerp(xl0, 1.33, w), 0.16, lz);
          const st = w > 0 && w < 1 ? Math.sin(t * 9 + m) * 0.4 : 0;
          walk(f, st);
          f.left.rotation.x = st;
          f.right.rotation.x = -0.6;
          continue;
        }
        if (f.group.parent === bt.group) {
          bt.group.remove(f.group);
          scene.add(f.group);
          f.group.rotation.y = Math.PI;
        }
        const wx = x + lz;
        const bY = bt.group.position.y + 0.16;
        const bZ = STOP - 1.55;
        const cl = (t - climb0) / 1.5;
        if (cl < 1) {
          const s = clamp01(cl);
          const fy = lerp(bY, H + 0.12, s);
          const fz = lerp(bZ, 0, s) + 0.22;
          f.group.position.set(wx, fy, fz);
          const st = Math.sin(t * 10 + m) * 0.5;
          walk(f, st * 0.6);
          f.left.rotation.x = -2.6 + st * 0.3;
          f.right.rotation.x = -2.6 - st * 0.3;
          continue;
        }
        // Over the top, then out to his place.
        const ov = clamp01((t - climb0 - 1.5) / 0.45);
        const tgt = [new Vector3(1.7, 0, -0.9), new Vector3(0.6, 0, -2.1), new Vector3(1.6, 0, -2.6)][r];
        const sgn = c ? 1 : -1;
        const end = new Vector3(x + sgn * tgt.x, H, tgt.z);
        const start = new Vector3(wx, H, -0.45);
        if (ov < 1) {
          f.group.position.set(wx, H + 0.12 + Math.sin(ov * Math.PI) * 0.12 - 0.12 * ov, lerp(0.22, -0.45, ov));
          walk(f, Math.sin(ov * Math.PI) * 0.6);
          f.left.rotation.x = f.right.rotation.x = -1.0;
          continue;
        }
        const run = (t - climb0 - 1.95) / (start.distanceTo(end) / 2.2);
        const ru = clamp01(run);
        f.group.position.copy(start).lerp(end, ru);
        const st = ru < 1 ? Math.sin(t * 11 + m) * 0.6 : 0;
        walk(f, st);
        f.left.rotation.x = ru < 1 ? st : -1.0;
        f.right.rotation.x = -1.3;
        if (ru < 1) face(f.group, end.x - start.x, end.z - start.z);
        else f.group.rotation.y = Math.PI + sgn * 0.3;
      }
      for (const [k, s] of lsts.entries()) {
        s.position.z = lstZ[k] - t * 0.45;
        s.position.y = sea.height(s.position.x, s.position.z, t) * 0.25;
      }
      // The destroyers' salvoes; the shells land high on the two hills.
      for (const [k, d] of dds.entries()) {
        d.group.position.y = sea.height(d.group.position.x, d.group.position.z, t) * 0.25;
        if (Math.floor((t + k * 0.7) / 1.8) !== Math.floor((t + k * 0.7 - dt) / 1.8)) {
          d.group.updateMatrixWorld();
          for (const tu of d.turrets.slice(0, 2)) {
            const at = new Vector3(2.2, 0.3, 0).applyMatrix4(tu.matrixWorld);
            gunFlash.fire(at, 1.2);
            gunSmoke.emit(at, 6, new Vector3(-0.4, 0.6, -0.8), 1.0);
          }
          const top = hillTops[k % 2];
          const hit = top.clone().add(new Vector3((Math.random() - 0.5) * 8, 0.3, (Math.random() - 0.5) * 4));
          hillDust.emit(hit, 12, new Vector3(0.3, 0.8, 0), 2.4);
          bursts.fire(hit, 1.4);
        }
        for (const f of d.funnels) if (Math.random() < 0.2) gunSmoke.emit(f.clone().applyMatrix4(d.group.matrixWorld), 1, new Vector3(0.6, 0.6, 0), 0.3);
      }
      if (Math.random() < 0.08) haze.emit(new Vector3(-30 + Math.random() * 60, H + 1.5, -14 - Math.random() * 12), 1, new Vector3(0.5, 0.3, 0), 3);
      for (const [k, p] of planes.entries()) {
        flyPath(p.group, (u) => new Vector3(-40 + u * 9 + k * 3, 16 + k * 1.2, 30 - k * 4 - u * 5), t, 0.3);
        for (const pr of p.props) pr.rotation.x += dt * 40;
      }
      gunFlash.update(dt);
      bursts.update(dt);
      hillDust.update(dt, 3.2);
      gunSmoke.update(dt, 4);
      haze.update(dt, 10);
      splash.update(dt, 0);
      // The camera: from behind the boats, closing on the wall.
      const d = smooth(0, 7, t);
      camera.position.set(lerp(24, -9, d), lerp(11, 5.2, d), lerp(30, 11.5, d));
      const l = smooth(0.5, 8, t);
      camera.lookAt(lerp(-14, 1, l), lerp(2, 2.8, l), lerp(4, -1.5, l));
    },
  };
}

// ================================================================ Sputnik

/** The R-7: a tapering core, four strap-on boosters with conical tops, nozzles, the nose fairing. */
function r7() {
  const g = new Group();
  const W = C.lightBluishGray;
  const L = C.white;
  // Core stage: round bricks stacked, banded.
  const core: [number, number, number, string][] = [
    [0.5, 0.5, 1.0, C.darkBluishGray], [0.52, 0.5, 2.4, W], [0.56, 0.52, 2.4, L], [0.6, 0.56, 2.0, W], [0.55, 0.6, 2.2, L], [0.5, 0.55, 0.9, W],
  ];
  let y = 0.4;
  for (const [rt, rb, h, col] of core) {
    put(g, cyl(rt, h, col, 20, rb), 0, y + h / 2);
    y += h;
  }
  // The truss to the upper stage, the upper stage, the fairing.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    put(g, box(0.05, 0.5, 0.05, C.darkBluishGray), Math.cos(a) * 0.45, y + 0.25, Math.sin(a) * 0.45).rotation.z = 0;
  }
  y += 0.5;
  put(g, cyl(0.5, 1.4, W, 20), 0, y + 0.7);
  y += 1.4;
  put(g, mesh(new ConeGeometry(0.5, 1.6, 20), plastic(L)), 0, y + 0.8);
  const height = y + 1.6;
  // Boosters at 45 degrees round the core, their tops tapering in to it.
  const boosters: Vector3[] = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const bx = Math.cos(a) * 0.95;
    const bz = Math.sin(a) * 0.95;
    const b = put(g, new Group(), bx, 0, bz);
    put(b, cyl(0.4, 0.5, C.darkBluishGray, 16, 0.42), 0, 0.6);
    put(b, cyl(0.42, 4.6, W, 16, 0.45), 0, 0.85 + 2.3);
    put(b, cyl(0.43, 0.3, L, 16), 0, 2.4);
    const cone = put(b, mesh(new ConeGeometry(0.42, 3.4, 16), plastic(L)), 0, 5.15 + 1.7);
    cone.position.x = -Math.cos(a) * 0.12;
    cone.position.z = -Math.sin(a) * 0.12;
    cone.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
    // The nozzles.
    for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) put(b, cyl(0.07, 0.3, C.darkBluishGray, 10, 0.12), dx, 0.22, dz);
    boosters.push(new Vector3(bx, 0, bz));
  }
  // Flames: additive cones under each engine, hidden until ignition.
  const flames: Mesh[] = [];
  for (const p of [new Vector3(0, 0.4, 0), ...boosters.map((v) => v.clone().setY(0.1))]) {
    const outer = put(g, new Mesh(new ConeGeometry(0.42, 3, 16, 1, true), additive('#ff9a3c', 0.6)), p.x, p.y - 1.5, p.z);
    outer.rotation.x = Math.PI;
    const inner = put(g, new Mesh(new ConeGeometry(0.22, 1.8, 12), additive('#fff2c0', 0.9)), p.x, p.y - 0.9, p.z);
    inner.rotation.x = Math.PI;
    outer.castShadow = inner.castShadow = false;
    outer.visible = inner.visible = false;
    flames.push(outer, inner);
  }
  return { group: g, flames, boosters, height };
}

/** A lattice service tower, base at y = 0, with platforms reaching toward +X. */
function serviceTower(h: number, reach: number): Group {
  const g = new Group();
  const R = C.coral;
  for (const x of [-0.4, 0.4]) for (const z of [-0.5, 0.5]) put(g, box(0.12, h, 0.12, R), x, h / 2, z);
  for (let y = 0.8; y < h; y += 1.2) {
    for (const z of [-0.5, 0.5]) {
      const d = put(g, box(0.05, 1.45, 0.05, R), 0, y + 0.0, z);
      d.rotation.z = ((Math.round(y / 1.2) % 2) * 2 - 1) * 0.6;
      put(g, box(0.86, 0.06, 0.06, R), 0, y + 0.6, z);
    }
  }
  for (const y of [3.2, 6.0, 8.8, 11.2]) {
    if (y > h) continue;
    const r = y < 8.6 ? reach : reach + 0.6;
    put(g, box(r, 0.1, 0.9, C.lightBluishGray), 0.4 + r / 2, y, 0);
    put(g, box(r, 0.4, 0.04, R), 0.4 + r / 2, y + 0.25, 0.45);
  }
  return g;
}

/** A floodlight mast: a lattice pole and a bank of lamps on top, aimed at `at`. */
function floodMast(scene: Scene, x: number, z: number, h: number, at: Vector3, power = 60) {
  const g = put(scene, new Group(), x, 0, z);
  put(g, cyl(0.12, h, C.darkBluishGray, 8), 0, h / 2);
  const head = put(g, new Group(), 0, h, 0);
  put(head, box(1.0, 0.6, 0.3, C.darkBluishGray), 0, 0, 0);
  for (const dx of [-0.25, 0.25]) for (const dy of [-0.13, 0.13]) put(head, box(0.2, 0.2, 0.05, glowMat('#fff2cc')), dx, dy, 0.16);
  head.lookAt(at);
  const spot = new SpotLight('#ffe8c0', power, 80, 0.45, 0.5, 1.2);
  spot.position.set(x, h, z);
  spot.target.position.copy(at);
  scene.add(spot, spot.target);
  return spot;
}

/** A LEGO Earth: an ocean of studs, brick-green continents, white ice. */
function legoEarth(r: number): Mesh {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f78b8';
  g.scale(2, 2);
  g.fillRect(0, 0, 1024, 512);
  const blob = (cx: number, cy: number, rx: number, ry: number, col: string, seed: number) => {
    g.fillStyle = col;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const w = 1 + 0.25 * Math.sin(a * 3 + seed) + 0.15 * Math.sin(a * 5 + seed * 2);
      const px = cx + Math.cos(a) * rx * w;
      const py = cy + Math.sin(a) * ry * w;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.fill();
  };
  // Rough continents in pixel blocks, like a mosaic.
  blob(560, 150, 150, 60, '#7fae5a', 1); // Eurasia
  blob(700, 190, 120, 60, '#7fae5a', 2);
  blob(540, 270, 60, 90, '#c9b07e', 3); // Africa
  blob(220, 160, 90, 60, '#7fae5a', 4); // North America
  blob(300, 330, 45, 80, '#7fae5a', 5); // South America
  blob(850, 350, 50, 30, '#c9b07e', 6); // Australia
  g.fillStyle = '#f4f6f8';
  g.fillRect(0, 0, 1024, 26);
  g.fillRect(0, 486, 1024, 26);
  // Studs.
  for (let y = 4; y < 512; y += 8) {
    for (let x = 4; x < 1024; x += 8) {
      const grad = g.createRadialGradient(x - 1, y - 1, 0.5, x, y, 3);
      grad.addColorStop(0, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(0,0,0,0.18)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, 2.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new Mesh(new SphereGeometry(r, 64, 40), new MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: '#0a1a30', emissiveIntensity: 0.4, fog: false }));
  return m;
}

/** Sputnik 1: a polished sphere with its seam, and four antennas swept back (toward -X). */
function sputnik() {
  const g = new Group();
  const metal = new MeshStandardMaterial({ color: '#f2f4f6', roughness: 0.2, metalness: 0.3, emissive: '#30343a', emissiveIntensity: 0.5, fog: false });
  g.add(new Mesh(new SphereGeometry(0.6, 32, 20), metal));
  const seam = new Mesh(new TorusGeometry(0.6, 0.025, 8, 32), metal);
  seam.rotation.y = Math.PI / 2;
  g.add(seam);
  const antMat = new MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.3, metalness: 0.4, fog: false });
  for (const [a, len] of [[0.6, 2.6], [-0.6, 2.6], [2.3, 2.9], [-2.3, 2.9]] as [number, number][]) {
    const base = new Vector3(-0.35, Math.sin(a) * 0.45, Math.cos(a) * 0.45);
    const dir = new Vector3(-Math.cos(0.6), Math.sin(a) * Math.sin(0.6), Math.cos(a) * Math.sin(0.6)).normalize();
    const antenna = rod(base, base.clone().addScaledVector(dir, len), 0.02, antMat);
    antenna.castShadow = false;
    g.add(antenna);
    const root = new Mesh(new CylinderGeometry(0.05, 0.05, 0.1, 8), metal);
    root.position.copy(base);
    g.add(root);
  }
  const beep = new Mesh(new SphereGeometry(0.09, 12, 8), glowMat('#ff5a3c'));
  beep.position.set(0.35, 0.45, 0);
  g.add(beep);
  const wave = new Mesh(new TorusGeometry(1, 0.015, 6, 48), additive('#ffb0a0', 0.6));
  return { group: g, beep, wave };
}

/**
 * Baikonur, the night of 4 October 1957: the R-7 under the floodlights,
 * the service towers lowered away, ignition, the four support arms falling
 * back as it lifts off and climbs on a column of fire; then, in orbit, the
 * little polished sphere with its four antennas sails over a LEGO Earth,
 * beeping.
 */
export function sputnikLaunch(aspect: number): EventScene {
  const DUR = 13;
  const CUT = 8.6;
  const scene = new Scene();
  sky(scene, '#070b22', '#28304e', 80, 340);
  const fog = scene.fog as Fog;
  const lit = light(scene, '#3a4470', '#1a1a20', 0.55, 0.45, [-30, 40, 20], '#9fb0e0');
  scene.add(baseplate(500, C.tan));
  // The pad: a concrete deck round the flame pit, the trench running away behind.
  const PY = 1.2;
  for (const [x, z, w, d] of [[-6.5, 0, 9, 22], [6.5, 0, 9, 22], [0, 7, 4, 8], [0, -7, 4, 8]] as [number, number, number, number][]) put(scene, slab(w, d, PY, C.lightBluishGray), x, 0, z);
  put(scene, box(4, 0.1, 6, C.darkBluishGray), 0, 0.05, 0);
  put(scene, box(4, 0.1, 30, C.darkBluishGray), 0, 0.05, -26);
  for (const s of [-1, 1]) put(scene, brick(2, 70, 4, C.lightBluishGray, false), s * 2.4, 0, -25);
  // Railway along the approach, as the rocket comes out lying down.
  for (const s of [-1, 1]) put(scene, box(0.1, 0.08, 80, C.darkBluishGray), s * 0.7, 0.05, 50);
  for (let k = 0; k < 50; k++) put(scene, box(2.0, 0.05, 0.25, C.mediumNougat), 0, 0.03, 12 + k * 1.6);
  // The rocket, hanging over the pit.
  const rk = r7();
  const RY = PY - 0.2;
  put(scene, rk.group, 0, RY, 0);
  // Four support arms gripping the waist, between the boosters.
  const arms = [0, 1, 2, 3].map((k) => {
    const a = (k * Math.PI) / 2;
    const pivot = put(scene, new Group(), Math.cos(a) * 2.3, PY, Math.sin(a) * 2.3);
    pivot.rotation.y = -a;
    const top = new Vector3(-1.55, 3.6, 0);
    pivot.add(rod(new Vector3(0, 0, 0), top, 0.09, C.coral));
    pivot.add(rod(new Vector3(0.3, 0, 0), top.clone().add(new Vector3(0.1, -0.4, 0)), 0.06, C.coral));
    put(pivot, box(0.3, 0.3, 0.3, C.darkBluishGray), top.x, top.y, 0);
    put(pivot, box(0.8, 0.5, 0.6, C.darkBluishGray), 0.4, 0.25, 0);
    return pivot;
  });
  // Service towers each side, lowered away before launch.
  const towers = [-1, 1].map((s) => {
    const pv = put(scene, new Group(), s * 3.6, PY, 0);
    const tw = put(pv, serviceTower(12, 1.6), 0, 0, 0);
    tw.rotation.y = s > 0 ? Math.PI : 0;
    return { pv, s };
  });
  // Floodlight masts round the pad.
  const target = new Vector3(0, 7, 0);
  floodMast(scene, -12, 10, 9, target, 70);
  floodMast(scene, 12, 9, 9, target, 70);
  floodMast(scene, -10, -12, 9, target, 50);
  floodMast(scene, 11, -11, 9, target, 50);
  // The watchers by the bunker, the bus that brought them.
  put(scene, brick(10, 6, 6, C.lightBluishGray), -9, 0, 18);
  put(scene, box(4.2, 0.3, 2.6, C.darkBluishGray), -9, 0.96, 18);
  const watchers = [[-7, 15.4], [-6, 15.8], [-5, 15.2], [-4.2, 16.0], [-8.3, 15.8], [-3.2, 15.4]].map(([x, z], k) => {
    const f = person(k % 2 ? C.darkBluishGray : C.sandGreen, k % 3 === 0 ? 'ushanka' : k % 3 === 1 ? 'cap' : 'fedora', C.darkBluishGray, k % 3 === 0 ? C.mediumNougat : C.darkBluishGray, { band: C.coral });
    put(scene, f.group, x, 0, z);
    face(f.group, -x * 0.2, -z);
    return f;
  });
  const bus = put(scene, new Group(), -14, 0, 22);
  put(bus, brick(14, 6, 9, C.sandBlue), 0, 0.4);
  for (const x of [-2, 2]) for (const z of [-1.2, 1.2]) put(bus, alongZ(cyl(0.4, 0.3, C.darkBluishGray, 12)), x, 0.4, z);
  for (let k = 0; k < 5; k++) put(bus, box(0.6, 0.4, 0.02, glowMat('#ffd890')), -2.2 + k * 1.1, 1.3, 1.22);
  bus.rotation.y = 0.4;
  // The flame and the light it throws.
  const flameLight = new PointLight('#ffb060', 0, 120, 1.2);
  scene.add(flameLight);
  const exhaust = puffs(scene, 1400, '#d8c8b4', 4.2);
  const trail = puffs(scene, 400, '#e8d8c4', 2.4);
  const sparks = spray(300, '#ffd080', 0.25, true);
  scene.add(sparks.points);

  // ---- In orbit: far off, out of sight of the ground.
  const SP = new Vector3(0, 3000, 0);
  const space = put(scene, new Group(), SP.x, SP.y, SP.z);
  space.visible = false;
  const ER = 30;
  // Poles along Z, so the orbit (in the XY plane) passes over the tropics.
  const tilt = put(space, new Group(), 0, 0, 0);
  tilt.rotation.set(Math.PI / 2 - 0.35, 0, 0.3);
  const earth = put(tilt, legoEarth(ER), 0, 0, 0);
  const atmo = put(space, new Mesh(new SphereGeometry(ER * 1.04, 48, 32), additive('#6fb0ff', 0.18)), 0, 0, 0);
  void atmo;
  const sp = sputnik();
  space.add(sp.group, sp.wave);
  const starN = 1500;
  const sPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const v = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(400);
    sPos.set([v.x, v.y, v.z], i * 3);
  }
  const stars = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(sPos, 3)), new PointsMaterial({ color: '#fff6dd', size: 1.8, sizeAttenuation: false, map: softDot(), transparent: true, depthWrite: false, fog: false }));
  space.add(stars);
  const sun = new DirectionalLight('#fff4e0', 0);
  sun.position.set(SP.x - 200, SP.y + 80, SP.z + 120);
  sun.target.position.copy(SP);
  scene.add(sun, sun.target);
  const beepLight = new PointLight('#ff6a4a', 0, 6, 1.5);
  sp.group.add(beepLight);
  beepLight.position.set(0.6, 0.6, 0);

  const camera = new PerspectiveCamera(45, aspect, 0.1, 900);
  let exposure = 1;
  return {
    scene,
    camera,
    duration: DUR,
    exposure: () => exposure,
    update(t, dt) {
      // The towers go down, slowly, well before ignition.
      const lower = smooth(0.8, 4.0, t);
      for (const { pv, s } of towers) pv.rotation.z = -s * 1.35 * lower;
      const IGN = 4.6;
      const LIFT = 5.6;
      const ign = smooth(IGN, IGN + 0.8, t);
      const up = Math.max(0, t - LIFT);
      const ry = 0.5 * 2.6 * up * up + 0.25 * up * up * up;
      rk.group.position.y = RY + ry;
      // A gentle pitch over once well up.
      rk.group.rotation.z = -0.12 * smooth(LIFT + 1.5, CUT, t);
      // The support arms fall back as soon as it rises.
      const fall = smooth(LIFT, LIFT + 0.9, t);
      for (const a of arms) a.rotation.z = -0.55 * fall;
      for (const [k, f] of rk.flames.entries()) {
        f.visible = t > IGN;
        const fl = (0.6 + 0.6 * ign) * (1 + 0.12 * Math.sin(t * 40 + k * 1.3));
        f.scale.set(1 + 0.3 * smooth(LIFT, LIFT + 2, t), fl * (1 + 1.2 * smooth(LIFT, LIFT + 2, t)), 1 + 0.3 * smooth(LIFT, LIFT + 2, t));
      }
      const baseY = rk.group.position.y + 0.1;
      flameLight.position.set(0, Math.max(1.5, baseY - 1.5), 0);
      flameLight.intensity = t > IGN ? (60 + 140 * ign) * (1 + 0.15 * Math.sin(t * 33)) * (1 - 0.6 * smooth(LIFT + 1.5, CUT, t)) : 0;
      if (t > IGN && t < CUT) {
        // Fire down the trench and out its far end; billows round the pad.
        exhaust.emit(new Vector3(0, 0.8, -14 - Math.random() * 3), 3, new Vector3((Math.random() - 0.5) * 1.5, 1.6, -4), 2.5);
        if (ry < 6) exhaust.emit(new Vector3((Math.random() - 0.5) * 3, PY + 0.4, (Math.random() - 0.5) * 3), 2, new Vector3((Math.random() - 0.5) * 6, 0.9, (Math.random() - 0.5) * 6), 1.0);
        if (ry > 0.5) trail.emit(new Vector3(0, baseY - 2.6, 0), 2, new Vector3((Math.random() - 0.5) * 0.4, -2, 0), 0.6);
        sparks.burst(new Vector3(0, Math.max(PY, baseY - 1.2), 0), 3, 4);
      }
      exhaust.update(dt, 7);
      trail.update(dt, 5);
      sparks.update(dt, 0.1);
      // The watchers lift their arms at lift-off.
      for (const [k, f] of watchers.entries()) {
        const cheer = smooth(LIFT + 0.3 + k * 0.1, LIFT + 0.8 + k * 0.1, t);
        f.right.rotation.x = -2.8 * cheer + Math.sin(t * 6 + k) * 0.2 * cheer;
        f.left.rotation.x = k % 2 ? -2.8 * cheer : -0.3;
      }
      // The camera, on the ground: in toward the pad, then tilting up after the rocket.
      if (t < CUT) {
        space.visible = false;
        sun.intensity = 0;
        lit.hemi.intensity = 0.55;
        lit.sun.intensity = 0.45;
        fog.near = 80;
        fog.far = 340;
        const c = smooth(0, LIFT, t);
        camera.up.set(0, 1, 0);
        camera.position.set(lerp(9, 6, c), lerp(4.5, 2.8, c), lerp(30, 22, c));
        const follow = rk.group.position.y + 7 - RY;
        camera.lookAt(0, lerp(6.5, Math.max(6.5, follow), smooth(LIFT, LIFT + 1, t)), 0);
        exposure = 1 - smooth(CUT - 0.35, CUT, t) * 0.97;
      } else {
        // In orbit.
        space.visible = true;
        sun.intensity = 2.6;
        lit.hemi.intensity = 0.15;
        lit.sun.intensity = 0;
        fog.near = 5000;
        fog.far = 6000;
        const s = t - CUT;
        const R = ER + 9;
        const a = 1.75 - s * 0.045;
        const rad = new Vector3(Math.cos(a), Math.sin(a), 0);
        const tan = new Vector3(Math.sin(a), -Math.cos(a), 0); // the direction of flight
        const pos = rad.clone().multiplyScalar(R);
        sp.group.position.copy(pos);
        // Antennas trail behind: its -X points back along the orbit.
        sp.group.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), tan);
        sp.group.rotateX(s * 0.3);
        earth.rotation.y = s * 0.04;
        const cpos = pos.clone().addScaledVector(rad, 1.6).addScaledVector(tan, -2.4 + s * 0.15).add(new Vector3(0, 0, 11 - s * 0.3));
        camera.position.copy(cpos).add(SP);
        camera.up.copy(rad);
        camera.lookAt(pos.clone().addScaledVector(tan, -0.9).addScaledVector(rad, -1.8).add(SP));
        camera.updateMatrixWorld();
        // The beep's ring faces the camera.
        sp.wave.position.copy(pos);
        sp.wave.quaternion.copy(camera.quaternion);
        // Beep... beep... beep.
        const ph = (s * 1.6) % 1;
        const on = ph < 0.35;
        (sp.beep.material as MeshBasicMaterial).color.set(on ? '#ff6a4a' : '#5a1a10');
        beepLight.intensity = on ? 2.5 : 0;
        sp.wave.scale.setScalar(0.7 + ph * 2.4);
        (sp.wave.material as MeshBasicMaterial).opacity = 0.7 * (1 - ph);
        exposure = 0.15 + 0.85 * smooth(CUT, CUT + 0.5, t);
      }
    },
  };
}

// ======================================================== the Berlin Wall

/** A Berlin tenement block along Z, its street front facing +X: rows of windows, some lit. */
function tenement(len: number, storeys: number, wall: string, litFrac: number, seed: number): Group {
  const g = new Group();
  const plates = storeys * 6 + 2;
  g.add(brick(8, len, plates, wall, false));
  const H = plates * PLATE;
  const cols = Math.floor(len / 2);
  const dark = new InstancedMesh(new BoxGeometry(0.04, 0.5, 0.34), plastic(C.darkBluishGray), storeys * cols);
  const lit = new InstancedMesh(new BoxGeometry(0.04, 0.5, 0.34), new MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb850', emissiveIntensity: 1.3 }), storeys * cols);
  const m = new Matrix4();
  let nd = 0;
  let nl = 0;
  for (let r = 0; r < storeys; r++) {
    for (let c = 0; c < cols; c++) {
      const z = (c - (cols - 1) / 2) * 0.8;
      m.makeTranslation((8 * STUD) / 2 + 0.01, 0.75 + r * 0.96, z);
      const rnd = Math.abs(Math.sin(seed * 13.1 + r * 7.7 + c * 3.3)) % 1;
      if (rnd < litFrac) lit.setMatrixAt(nl++, m);
      else dark.setMatrixAt(nd++, m);
    }
  }
  dark.count = nd;
  lit.count = nl;
  g.add(dark, lit);
  for (let r = 1; r < storeys; r++) put(g, box(0.08, 0.06, len * STUD, C.white), (8 * STUD) / 2 + 0.03, r * 0.96 + 0.32, 0);
  put(g, box(0.2, 0.2, len * STUD + 0.1, C.white), (8 * STUD) / 2 + 0.05, H - 0.1, 0);
  put(g, prism(8 * STUD, 0.9, len * STUD, C.darkBluishGray, 'ridge'), 0, H).rotation.y = 0;
  return g;
}

/** A street lamp with a warm glow. */
function streetLamp(scene: Scene, x: number, z: number, arm: number) {
  const g = put(scene, new Group(), x, 0, z);
  put(g, cyl(0.07, 4.0, C.darkBluishGray, 8), 0, 2.0);
  put(g, box(Math.abs(arm), 0.06, 0.06, C.darkBluishGray), arm / 2, 4.0, 0);
  put(g, box(0.4, 0.12, 0.3, glowMat('#ffd890')), arm, 3.92, 0);
  const l = new PointLight('#ffc070', 6, 12, 1.4);
  l.position.set(x + arm, 3.7, z);
  scene.add(l);
}

/**
 * A Berlin street, the night of 12-13 August 1961: under floodlights East
 * German workers unroll barbed wire across the street and lay a wall of
 * blocks behind it while soldiers stand guard facing west; on the western
 * side a crowd gathers to watch, and one of them waves across - to a woman
 * waving back from a balcony on the eastern side.
 */
function berlinWall(aspect: number): EventScene {
  const DUR = 12.5;
  const scene = new Scene();
  sky(scene, '#070a1c', '#232a44', 50, 200);
  const lit = light(scene, '#4a5888', '#20202a', 0.75, 0.4, [-20, 40, 30], '#a8b8e8');
  void lit;
  // The street (along Z), its pavements, the houses along both sides.
  scene.add(baseplate(300, C.darkBluishGray));
  for (const s of [-1, 1]) put(scene, slab(2.6, 120, 0.16, C.lightBluishGray), s * 5.5, 0, 0);
  for (const x of [-1.4, -0.6, 0.6, 1.4]) put(scene, box(0.08, 0.04, 120, C.lightBluishGray), x, 0.02, 0);
  const walls = [C.tan, C.lightNougat, C.mediumNougat, C.lightBluishGray, C.tan, C.lightNougat];
  for (let k = 0; k < 6; k++) {
    const zc = -40 + k * 14;
    for (const s of [-1, 1]) {
      const tb = tenement(32, 5, walls[(k + (s > 0 ? 2 : 0)) % walls.length], s > 0 ? (zc < 0 ? 0.18 : 0.4) : zc < 0 ? 0.12 : 0.45, k * 2 + (s > 0 ? 1 : 0));
      tb.rotation.y = s > 0 ? Math.PI : 0;
      put(scene, tb, s * 8.4, 0, zc);
    }
  }
  // A balcony on the eastern side, with a woman waving a white cloth.
  const bz = -6;
  put(scene, box(1.0, 0.12, 1.6, C.lightBluishGray), 6.3, 2.88, bz);
  put(scene, box(0.05, 0.5, 1.6, C.darkBluishGray), 5.82, 3.19, bz);
  const woman = person(C.coral, 'scarf', C.darkBluishGray, C.white, { skirt: C.sandBlue });
  put(scene, woman.group, 6.3, 2.94, bz);
  face(woman.group, -1, 0.3);
  inHand(woman, box(0.4, 0.35, 0.02, C.white)).position.y -= 0.1;
  // Street lamps.
  for (const [x, z, a] of [[-4.6, -12, 1.2], [4.6, -4, -1.2], [-4.6, 22, 1.2], [4.6, 14, -1.2]] as [number, number, number][]) streetLamp(scene, x, z, a);
  // The wire: wooden trestles across the street, the coil unrolled along them.
  const WZ = -0.6;
  const X0 = -6.7;
  const X1 = 6.7;
  for (let x = X0 + 0.4; x < X1; x += 2.2) {
    const tr = put(scene, new Group(), x, 0, WZ);
    for (const s of [-1, 1]) {
      const l = put(tr, box(0.06, 1.1, 0.06, C.mediumNougat), 0, 0.5, s * 0.25);
      l.rotation.x = s * 0.45;
    }
    put(tr, box(0.06, 0.06, 0.9, C.mediumNougat), 0, 0.85, 0).rotation.x = 0;
  }
  const loops = 90;
  const coil = new InstancedMesh(new TorusGeometry(0.32, 0.014, 4, 14), plastic(C.lightBluishGray), loops);
  const d = new Object3D();
  for (let i = 0; i < loops; i++) {
    d.position.set(X0 + (i * (X1 - X0)) / (loops - 1), 0.34, WZ + Math.sin(i * 1.3) * 0.03);
    d.rotation.set(0, Math.PI / 2 + (i % 2 ? 0.3 : -0.3), 0);
    d.updateMatrix();
    coil.setMatrixAt(i, d.matrix);
  }
  coil.castShadow = true;
  scene.add(coil);
  const reel = put(scene, new Group(), 0, 0, 0);
  put(reel, alongX(cyl(0.34, 0.5, C.lightBluishGray, 14)), 0, 0, 0);
  const unrollers = [0, 1].map((k) => {
    const f = person(C.sandBlue, k ? 'cap' : 'flatcap', C.sandBlue, C.darkBluishGray);
    scene.add(f.group);
    return f;
  });
  // The wall of blocks behind the wire: three masons, a pallet behind each.
  const BZ = -2.2;
  const BL = 0.8;
  const segs = [-4.2, 0, 4.2];
  const blockGeo = new BoxGeometry(BL - 0.02, 0.47, 0.4);
  const blockMat = plastic(C.lightBluishGray);
  // The first course is down already.
  for (let x = -6.2; x <= 6.2; x += BL) put(scene, new Mesh(blockGeo, blockMat), x, 0.24, BZ).castShadow = true;
  const masons = segs.map((cx, k) => {
    const f = person(k === 1 ? C.white : C.sandBlue, k === 1 ? 'hardhat' : 'flatcap', C.sandBlue, k === 1 ? C.white : C.darkBluishGray);
    scene.add(f.group);
    // The second course, five blocks, set half a block over the first.
    const slots: Vector3[] = [];
    for (let i = 0; i < 5; i++) slots.push(new Vector3(cx - 1.6 + i * BL + BL / 2 - 0.4, 0.24 + 0.48, BZ));
    const placed = slots.map((p) => {
      const b = put(scene, new Mesh(blockGeo, blockMat), p.x, p.y, p.z);
      b.castShadow = true;
      b.visible = false;
      return b;
    });
    // The pallet: ten blocks in two layers, taken from the top.
    put(scene, box(2.0, 0.12, 0.9, C.mediumNougat), cx, 0.06, -4.1);
    const stock = Array.from({ length: 10 }, (_, j) => {
      const b = put(scene, new Mesh(blockGeo, blockMat), cx - 0.4 + (j % 2) * 0.8, 0.36 + (j < 4 ? 0.48 : 0) + (j >= 4 ? 0 : 0), -4.1 + (j % 4 < 2 ? -0.2 : 0.2) * (j < 4 ? 1 : 0));
      b.castShadow = true;
      return b;
    });
    // Restack the pallet tidily: 2 x 2 on the bottom, then more on top.
    stock.forEach((b, j) => {
      const layer = Math.floor((9 - j) / 4);
      const i = (9 - j) % 4;
      b.position.set(cx - 0.4 + (i % 2) * 0.8, 0.36 + layer * 0.48, -4.1 + (i < 2 ? -0.21 : 0.21));
    });
    const held = put(scene, new Mesh(blockGeo, blockMat), 0, -10, 0);
    return { f, cx, slots, placed, stock, held, k };
  });
  // The soldiers on the line, facing west; an officer pacing.
  const soldiers = [-5.0, -1.8, 1.6, 4.8].map((x, k) => {
    const f = rifle(person(C.lightBluishGray, 'stahl', C.lightBluishGray, C.sandGreen), C.darkBluishGray);
    put(scene, f.group, x, 0, 0.75);
    f.right.rotation.x = -0.5;
    void k;
    return f;
  });
  const officer = person(C.lightBluishGray, 'cap', C.lightBluishGray, C.lightBluishGray, { band: C.coral });
  scene.add(officer.group);
  // An army lorry and two floodlights on the eastern side.
  const truck = lorry(C.sandGreen);
  put(scene, truck.group, -2.6, 0, -8.0);
  const lampAt = (x: number, y: number, z: number, aimAt: Vector3, power: number) => {
    const head = put(scene, new Group(), x, y, z);
    put(head, box(0.7, 0.6, 0.4, C.darkBluishGray), 0, 0, 0);
    put(head, alongZ(cyl(0.26, 0.05, C.white, 16)), 0, 0, 0.22).material = glowMat('#fff6dc');
    head.lookAt(aimAt);
    const sp = new SpotLight('#fff0d0', power, 40, 0.55, 0.5, 1.1);
    sp.position.set(x, y, z);
    sp.target.position.copy(aimAt);
    sp.castShadow = true;
    sp.shadow.mapSize.set(1024, 1024);
    scene.add(sp, sp.target);
    // The beam, as a faint cone of light.
    const dir = aimAt.clone().sub(new Vector3(x, y, z));
    const len = dir.length();
    const beam = new Mesh(new ConeGeometry(len * Math.tan(0.4), len, 24, 1, true), additive('#fff0c8', 0.06));
    beam.geometry.translate(0, -len / 2, 0);
    beam.position.set(x, y, z);
    beam.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), dir.normalize());
    beam.castShadow = false;
    scene.add(beam);
  };
  put(scene, cyl(0.06, 1.6, C.darkBluishGray, 6), -2.0, 1.5, -8.0);
  lampAt(-2.0, 2.4, -8.0, new Vector3(-0.5, 0, -1.2), 160);
  for (const s of [-1, 1]) put(scene, rod(new Vector3(4.6, 0, -5.2 + s * 0.4), new Vector3(4.6, 2.6, -5.2), 0.04, C.darkBluishGray), 0, 0, 0);
  put(scene, rod(new Vector3(5.0, 0, -5.2), new Vector3(4.6, 2.6, -5.2), 0.04, C.darkBluishGray), 0, 0, 0);
  lampAt(4.6, 2.8, -5.2, new Vector3(1.0, 0, -1.0), 140);
  // The western side: the crowd, two West Berlin policemen, the one who waves.
  const crowd: { f: Fig; k: number }[] = [];
  const tints = [C.sandBlue, C.mediumNougat, C.tan, C.white, C.coral, C.darkBluishGray, C.lavender, C.sandGreen];
  for (let k = 0; k < 18; k++) {
    const row = Math.floor(k / 6);
    const x = -5.4 + (k % 6) * 2.0 + (row % 2) * 0.9 + Math.sin(k * 2.3) * 0.25;
    const z = 4.2 + row * 1.2 + Math.cos(k * 1.7) * 0.2;
    const woman = k % 4 === 1;
    const f = person(tints[k % tints.length], woman ? 'hair' : k % 3 ? 'fedora' : 'flatcap', C.darkBluishGray, woman ? C.mediumNougat : C.darkBluishGray, woman ? { skirt: tints[(k + 2) % tints.length] } : {});
    put(scene, f.group, x, 0, z);
    face(f.group, -x * 0.08, -1);
    crowd.push({ f, k });
  }
  const waver = crowd[2].f;
  const police = [-3.6, 3.2].map((x) => {
    const f = person(C.sandGreen, 'cap', C.sandGreen, C.white, { band: C.white });
    put(scene, f.group, x, 0, 2.9);
    face(f.group, 0, -1);
    return f;
  });
  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      void dt;
      // The wire, unrolled from left to right by two men.
      const E = lerp(X0, X1, smooth(0.3, 10.5, t));
      coil.count = Math.max(1, Math.round(((E - X0) / (X1 - X0)) * (loops - 1)) + 1);
      reel.position.set(E + 0.45, 0.36, WZ);
      reel.rotation.x = -t * 4;
      const moving = t > 0.3 && t < 10.5;
      for (const [k, f] of unrollers.entries()) {
        f.group.position.set(E + 0.4 + k * 0.9, 0, -1.45);
        face(f.group, 1, 0);
        const st = moving ? Math.sin(t * 7 + k) * 0.45 : 0;
        walk(f, st);
        f.left.rotation.x = -1.0;
        f.right.rotation.x = k ? -0.4 + st : -1.0;
      }
      // The masons: turn to the pallet, take a block, turn back, set it in its place, step along.
      for (const m of masons) {
        const CYC = 1.85;
        const t0 = 0.6 + m.k * 0.3;
        const n = Math.floor((t - t0) / CYC);
        const ph = (t - t0) / CYC - n;
        const j = Math.max(0, Math.min(m.slots.length - 1, n));
        const done = n >= m.slots.length;
        for (let i = 0; i < m.placed.length; i++) m.placed[i].visible = i < n || (i === n && ph >= 0.8 && !done);
        for (let i = 0; i < m.stock.length; i++) m.stock[i].visible = i >= Math.max(0, n + (ph >= 0.25 ? 1 : 0));
        const slot = m.slots[j];
        const next = m.slots[Math.min(m.slots.length - 1, j + 1)];
        const mz = -3.05;
        let mx = slot.x;
        if (!done && n >= 0 && ph > 0.8) mx = lerp(slot.x, next.x, smooth(0.8, 1.0, ph));
        if (n < 0) mx = m.slots[0].x;
        if (done) mx = m.slots[m.slots.length - 1].x;
        m.f.group.position.set(mx, 0, mz);
        let rot = 0;
        if (!done && n >= 0) {
          if (ph < 0.25) rot = Math.PI * smooth(0, 0.25, ph);
          else if (ph < 0.5) rot = Math.PI * (1 - smooth(0.25, 0.5, ph));
        }
        m.f.group.rotation.y = rot;
        const arms = !done && n >= 0 ? (ph < 0.25 ? -0.6 - 0.6 * smooth(0, 0.25, ph) : ph < 0.8 ? -1.2 + 0.4 * smooth(0.5, 0.8, ph) : -0.4) : -0.2;
        m.f.left.rotation.x = m.f.right.rotation.x = arms;
        walk(m.f, ph > 0.8 && !done ? Math.sin(ph * 20) * 0.3 : 0);
        // The block in his hands, between pallet and wall.
        if (!done && n >= 0 && ph >= 0.25 && ph < 0.8) {
          const fwd = new Vector3(Math.sin(rot), 0, Math.cos(rot));
          const hands = new Vector3(mx, 0.95, mz).addScaledVector(fwd, 0.4);
          if (ph < 0.5) {
            const top = m.stock[Math.min(m.stock.length - 1, n)].position;
            m.held.position.copy(top).lerp(hands, smooth(0.25, 0.5, ph));
          } else m.held.position.copy(hands).lerp(slot, smooth(0.5, 0.8, ph));
          m.held.rotation.y = 0;
        } else m.held.position.y = -10;
      }
      // The officer walks the line behind his men.
      const ox = Math.sin(t * 0.35) * 4.5;
      officer.group.position.set(ox, 0, 1.75);
      face(officer.group, Math.cos(t * 0.35) >= 0 ? 1 : -1, 0);
      const ost = Math.sin(t * 6) * 0.4 * Math.abs(Math.cos(t * 0.35));
      walk(officer, ost);
      officer.left.rotation.x = ost;
      for (const [k, s] of soldiers.entries()) s.group.rotation.y = Math.sin(t * 0.4 + k * 2) * 0.15;
      // The crowd: some with hands to their mouths, the waver, the woman on the balcony waving back.
      for (const { f, k } of crowd) {
        if (f === waver) continue;
        f.right.rotation.x = k % 5 === 0 ? -1.9 : -0.2 + Math.sin(t * 0.8 + k) * 0.05;
        f.group.rotation.y = Math.PI + Math.sin(t * 0.5 + k) * 0.12;
      }
      waver.right.rotation.x = -2.9;
      waver.right.rotation.z = Math.sin(t * 7) * 0.45;
      const back = smooth(4.5, 5.5, t);
      woman.right.rotation.x = -2.8 * back;
      woman.right.rotation.z = Math.sin(t * 6) * 0.4 * back;
      for (const [k, p] of police.entries()) p.right.rotation.x = Math.sin(t * 0.6 + k) * 0.2 - 0.1;
      // The camera: in the western crowd, a little above it, drifting across.
      const c = smooth(0, DUR, t);
      camera.position.set(lerp(5, -3, c), lerp(8.6, 7.6, c), lerp(14.5, 13, c));
      camera.lookAt(lerp(-1, 1, c), 0.6, lerp(-2.4, -2.8, c));
    },
  };
}

// ================================================= the Cuban Missile Crisis

/** A twin-engined maritime patrol plane, nose toward +X; rotation order YZX for aim(). */
function patrolPlane() {
  const g = new Group();
  g.rotation.order = 'YZX';
  const B = C.lightBluishGray;
  put(g, brick(16, 3, 5, B), 0, 0, 0);
  put(g, box(6.4, 0.06, 1.2, C.white), 0, 0.82, 0);
  put(g, alongX(mesh(new SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass())), 3.2, 0.4, 0);
  put(g, mesh(new BoxGeometry(0.7, 0.3, 1.0), glass()), 2.4, 0.86, 0);
  put(g, alongX(cyl(0.12, 1.6, B, 10, 0.3)), -4.0, 0.5, 0);
  put(g, brick(5, 34, 1, B), 0.6, 0.6, 0);
  const props: Group[] = [];
  for (const z of [-2.2, 2.2]) {
    put(g, alongX(cyl(0.34, 2.0, B, 14)), 1.0, 0.45, z);
    const hub = put(g, new Group(), 2.05, 0.45, z);
    hub.add(alongX(mesh(new ConeGeometry(0.12, 0.25, 10), plastic(B))));
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const b = put(hub, box(0.04, 0.85, 0.12, C.darkBluishGray), 0, 0, 0);
      b.geometry.translate(0, 0.42, 0);
      b.rotation.x = a;
    }
    props.push(hub);
  }
  for (const z of [-4.6, 4.6]) put(g, alongX(cyl(0.2, 1.2, B, 12)), 0.8, 0.4, z);
  put(g, brick(3, 12, 1, B), -3.6, 0.7, 0);
  put(g, brick(3, 1, 10, B, false), -3.7, 0.86, 0);
  for (const s of [-1, 1]) {
    const m = put(g, usMark(0.36), 0.6, 0.78, s * 4.2);
    m.rotation.x = -Math.PI / 2;
    put(g, usMark(0.28), -1.8, 0.4, s * 0.61).rotation.y = s > 0 ? 0 : Math.PI;
  }
  return { group: g, props };
}

/**
 * The naval quarantine of Cuba, late October 1962: a line of grey US
 * destroyers steams across the sea lane; a Soviet freighter with missile
 * canisters on deck comes up toward it, slows, stops dead - and turns back;
 * a patrol plane circles overhead, a signal lamp blinks, the sky clears.
 */
function cubanMissileCrisis(aspect: number): EventScene {
  const DUR = 13;
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#8f99a8', '#cdd2d6'], ['#78ADE3', '#ECF2F4'], 80, 330);
  const lit = light(scene, '#e0e8f0', '#5a6a7a', 0.9, 1.3, [-30, 45, 25]);
  const sea = water(420, '#3f7f9a', 0.18, 70, true);
  scene.add(sea.mesh);
  // The destroyers in line ahead along X.
  const dds = [0, 1, 2, 3, 4].map((k) => {
    const d = destroyer();
    scene.add(d.group);
    return { d, k };
  });
  const ddX = (k: number, t: number) => -40 + k * 18 + t * 0.7;
  const DZ = 0;
  // The sailors at the rail of the nearest, and an officer with binoculars on the bridge wing.
  const near = dds[2].d;
  const sailors = [[-3.4, 1.2], [-2.6, 1.25], [-1.6, 1.25], [-0.2, 1.25], [0.8, 1.2]].map(([x, z], k) => {
    const f = person(C.brightLightBlue, 'sailor', C.sandBlue, C.white);
    put(near.group, f.group, x, near.deck, z);
    f.group.rotation.y = 0;
    void k;
    return f;
  });
  const officer = person(C.tan, 'cap', C.tan, C.white, { band: C.darkBluishGray });
  put(near.group, officer.group, 2.6, near.deck + 1.12, 1.2);
  officer.group.rotation.y = Math.PI;
  inHand(officer, alongX(cyl(0.05, 0.2, C.darkBluishGray, 8)), 'right');
  officer.right.rotation.x = -2.2;
  officer.left.rotation.x = -2.2;
  const lamp = put(near.group, new Group(), 3.2, near.deck + 1.3, 1.0);
  put(lamp, alongZ(cyl(0.16, 0.3, C.darkBluishGray, 12)), 0, 0, 0);
  const lampGlow = put(lamp, new Mesh(new SphereGeometry(0.2, 12, 8), glowMat('#ffffff')), 0, 0, -0.18);
  const lampLight = new PointLight('#ffffff', 0, 8, 1.5);
  lamp.add(lampLight);
  lampLight.position.set(0, 0, -0.5);
  // The freighter, canisters on deck.
  const ship = freighter(C.darkBluishGray, { band: C.coral, canisters: true, flag: 'su' });
  scene.add(ship.group);
  const crew = [[7.0, 0.5], [7.4, -0.5]].map(([x, z]) => {
    const f = person(C.white, 'flatcap', C.darkBluishGray, C.darkBluishGray);
    put(ship.group, f.group, x, ship.deck + 0.48, z);
    f.group.rotation.y = Math.PI / 2;
    return f;
  });
  // Her course: up the lane, a slow stop, then round in a wide turn and away.
  const FX = -4;
  const ZT = -32;
  const RT = 7;
  const L1 = 70;
  const path = (s: number) => {
    if (s < 0) return { p: new Vector3(FX, 0, ZT + s), h: new Vector3(0, 0, 1) };
    const turnLen = Math.PI * RT;
    if (s < turnLen) {
      const a = s / RT;
      return { p: new Vector3(FX + RT - RT * Math.cos(a), 0, ZT + RT * Math.sin(a)), h: new Vector3(Math.sin(a), 0, Math.cos(a)) };
    }
    return { p: new Vector3(FX + 2 * RT, 0, ZT - (s - turnLen)), h: new Vector3(0, 0, -1) };
  };
  // Speed by time, integrated in advance.
  const speed = (t: number) => {
    if (t < 4.6) return lerp(5.5, 0.25, smooth(0, 4.6, t));
    if (t < 6.6) return 0.25;
    return lerp(0.25, 5.2, smooth(6.6, 10.5, t));
  };
  const steps = 1400;
  const sTab = new Float32Array(steps + 1);
  for (let i = 1; i <= steps; i++) sTab[i] = sTab[i - 1] + speed(((i - 0.5) / steps) * 14) * (14 / steps);
  const sAt = (t: number) => {
    const u = clamp01(t / 14) * steps;
    const i = Math.min(steps - 1, Math.floor(u));
    return sTab[i] + (sTab[i + 1] - sTab[i]) * (u - i);
  };
  const S_STOP = sAt(5.6);
  void L1;
  const plane = patrolPlane();
  scene.add(plane.group);
  const shipSmoke = puffs(scene, 400, '#6a6a6a', 1.8);
  const bow = spray(500, '#ffffff', 0.22);
  scene.add(bow.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  // Morse: a blinking pattern while she comes on.
  const morse = '1110111010001110101110001'.split('').map(Number);
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      sea.update(t);
      const clear = smooth(7.5, 12.5, t);
      setSky(clear);
      lit.sun.intensity = 1.3 + 1.0 * clear;
      for (const { d, k } of dds) {
        const x = ddX(k, t);
        d.group.position.set(x, sea.height(x, DZ, t) * 0.3, DZ);
        d.group.rotation.z = Math.sin(t * 0.9 + k) * 0.02;
        d.group.rotation.x = Math.sin(t * 0.7 + k * 2) * 0.02;
        d.group.updateMatrixWorld();
        for (const f of d.funnels) if (Math.random() < 0.15) shipSmoke.emit(f.clone().applyMatrix4(d.group.matrixWorld), 1, new Vector3(-1.0, 0.7, 0), 0.25);
        if (Math.random() < 0.25) bow.burst(new Vector3(x + 7.6, 0.2, DZ + (Math.random() - 0.5) * 1.2), 2, 1.4);
      }
      // The freighter.
      const s = sAt(t) - S_STOP;
      const { p, h } = path(s);
      ship.group.position.set(p.x, sea.height(p.x, p.z, t) * 0.3, p.z);
      ship.group.rotation.y = Math.atan2(-h.z, h.x);
      ship.group.rotation.x = Math.sin(t * 0.8) * 0.025;
      ship.group.updateMatrixWorld();
      if (Math.random() < 0.3) shipSmoke.emit(ship.funnel.clone().applyMatrix4(ship.group.matrixWorld), 1, new Vector3(0.3, 0.9, 0), 0.3);
      const v = speed(t);
      if (v > 1 && Math.random() < 0.35 * (v / 5)) bow.burst(new Vector3(11, 0.3, (Math.random() - 0.5) * 1.6).applyMatrix4(ship.group.matrixWorld).setY(0.2), 3, 1.6);
      if (ship.flag) flutter(ship.flag, t, 1, 0.25);
      for (const [k, f] of crew.entries()) f.right.rotation.x = t > 4 && t < 7 ? -2.0 + Math.sin(t * 2 + k) * 0.1 : -0.2;
      // The signal lamp blinks while she comes on.
      const mi = Math.floor(t * 5) % morse.length;
      const on = t > 1 && t < 6.5 && morse[mi] === 1;
      (lampGlow.material as MeshBasicMaterial).color.set(on ? '#ffffff' : '#555555');
      lampLight.intensity = on ? 5 : 0;
      lamp.rotation.y = 0.0;
      // The sailors watch - and cheer once she turns away.
      const relief = smooth(8.6, 9.6, t);
      for (const [k, f] of sailors.entries()) {
        const up = relief * (k % 2 ? 1 : 0.8);
        f.right.rotation.x = -2.8 * up + Math.sin(t * 7 + k) * 0.3 * up;
        f.left.rotation.x = k % 2 ? -2.8 * up - Math.sin(t * 7 + k) * 0.3 * up : -0.2 * (1 - up);
      }
      officer.right.rotation.x = officer.left.rotation.x = lerp(-2.2, -0.3, smooth(9.5, 10.5, t));
      // The patrol plane, circling high over both.
      flyPath(plane.group, (u) => {
        const a = 2.3 + u * 0.32;
        return new Vector3(Math.cos(a) * 26, 13 + Math.sin(u * 0.6) * 0.5, -18 - Math.sin(a) * 18);
      }, t, 0.22);
      for (const pr of plane.props) pr.rotation.x += dt * 45;
      shipSmoke.update(dt, 4);
      bow.update(dt, 0);
      // The camera: aft of the nearest destroyer's line, watching her come on and turn away.
      const c = smooth(0, DUR, t);
      const f = smooth(5, 12, t);
      camera.position.set(lerp(-4, 9, c), lerp(11, 12.5, c), lerp(31, 32, c));
      camera.lookAt(lerp(-2, 5, f), lerp(2.5, 3.5, f), lerp(-12, -20, f));
    },
  };
}

export const SCENES: SceneDef[] = [
  { test: /^the marshall plan$/i, build: marshallPlan, caption: 'Marshall aid unloaded in a European harbour · 1948' },
  { test: /^the korean war$/i, build: koreanWar, caption: 'The Marines go over the sea wall at Inchon · 15 September 1950' },
  // Sputnik has no LEGO scene: its card flies the real globe animation instead (orbits.ts) -
  // Sputnik 1 launched from Baikonur, circling the Earth. `sputnikLaunch` is kept for reuse.
  { test: /^the berlin wall$/i, build: berlinWall, caption: 'The sector line through a Berlin street · night of 12–13 August 1961' },
  { test: /^the cuban missile crisis$/i, build: cubanMissileCrisis, caption: 'The naval quarantine of Cuba · October 1962' },
];
