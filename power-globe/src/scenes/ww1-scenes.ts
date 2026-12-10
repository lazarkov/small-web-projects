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
  DoubleSide,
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
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

import { baseplate, brick, clamp01, figure, LEGO, mesh, PLATE, plastic, ridge, sky, smoke, smooth, softDot, spray, STUD, studTexture, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The First World War as toy bricks: the motorcade on the Appel Quay, the
 * taxis of the Marne, the Christmas truce, the landing at Anzac Cove, the
 * battle fleets at Jutland, the whistle on the Somme, the Canadians on Vimy
 * Ridge, the doughboys landing in France, the tanks at Amiens, the railway
 * carriage at Compiègne and the signing in the Hall of Mirrors. Machines,
 * movement, smoke and flags - never the wounded or the dead.
 */

/** The palette, as colours `plastic()` snaps to the LEGO colour of the same name. */
const C = {
  ...LEGO,
  coral: '#c8102e',
  sandGreen: '#3a5a40',
  tan: '#c9b07e',
  sandBlue: '#1f3a6a',
  lightNougat: '#E4CD9E',
  mediumLavender: '#6a4a8a',
};
/** Uniforms: British and Dominion khaki, French blue (1914) and horizon blue, German field grey, American olive drab. */
const KHAKI = C.mediumNougat;
const FIELD_GREY = C.lightBluishGray;
const HORIZON = C.brightLightBlue;
const OLIVE = C.sandGreen;

const DUR = 9;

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
const glass = () => new MeshStandardMaterial({ color: C.brightLightBlue, roughness: 0.1, transparent: true, opacity: 0.6 });
const glowMat = (color: string) => new MeshBasicMaterial({ color, toneMapped: false });
const half = (r: number, color: string | Material) => mesh(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), typeof color === 'string' ? plastic(color) : color);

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

/** A big studded slab (ground, quays, decks), base at y = 0: a stud texture on top. */
function slab(w: number, d: number, h: number, color: string): Mesh {
  const top = new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.4 });
  const side = plastic(color);
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.geometry.translate(0, h / 2, 0);
  m.castShadow = m.receiveShadow = true;
  return m;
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

type Mark = 'gb' | 'fr' | 'de' | 'us';
/** WWI aircraft markings, as printed tiles facing +Z: roundels, and the German cross pattée. */
function insignia(kind: Mark, r: number): Group {
  if (kind === 'gb') return rings([C.sandBlue, C.white, C.coral], [r, r * 0.66, r * 0.33]);
  if (kind === 'fr') return rings([C.coral, C.white, C.sandBlue], [r, r * 0.66, r * 0.33]);
  if (kind === 'us') return rings([C.coral, C.sandBlue, C.white], [r, r * 0.66, r * 0.33]);
  const g = new Group();
  put(g, box(r * 2, r * 2, 0.02, C.white), 0, 0, 0);
  put(g, box(r * 1.7, r * 0.5, 0.03, C.darkBluishGray), 0, 0, 0.01);
  put(g, box(r * 0.5, r * 1.7, 0.03, C.darkBluishGray), 0, 0, 0.01);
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
/** The Stars and Stripes (48 stars), from its top-left corner, facing +Z. */
function usFlag(w = 2.4): Group {
  const h = w * 0.55;
  const g = bands(Array.from({ length: 13 }, (_, k) => (k % 2 ? C.white : C.coral)), w, h, false);
  const cw = w * 0.4;
  const ch = (h * 7) / 13;
  put(g, box(cw, ch, 0.07, C.sandBlue), cw / 2, -ch / 2, 0.01);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) put(g, box(0.045, 0.045, 0.03, C.white), cw * (0.12 + i * 0.152), -ch * (0.15 + j * 0.23), 0.06);
  return g;
}
/** The black-and-yellow Habsburg flag. */
const habsburg = (w = 1.2, h = 0.8) => bands([C.darkBluishGray, C.yellow], w, h, false);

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

/** A sky that fades between two gradients (night to dawn, day to dusk). */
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

/** Falling snow (or sleet) in a box round `at`; `rate` 0..1 thins it out. */
function snowfall(scene: Scene, n: number, w: number, h: number, d: number, at = new Vector3(), size = 0.2, speed = 1.6) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([at.x + (Math.random() - 0.5) * w, at.y + Math.random() * h, at.z + (Math.random() - 0.5) * d], i * 3);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const pts = new Points(geo, new PointsMaterial({ color: '#ffffff', size, map: softDot(), transparent: true, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return (t: number, dt: number) => {
    for (let i = 0; i < n; i++) {
      let y = pos[i * 3 + 1] - dt * speed;
      if (y < at.y) y = at.y + h;
      pos[i * 3 + 1] = y;
      pos[i * 3] += Math.sin(t + i) * dt * 0.3;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

/** Instanced grass or stubble over a rectangle. */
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

/** A brick tree with a round crown, in two colours (greens, or autumn shades). */
function leafyTree(scale = 1, crown: string = C.yellowishGreen, crown2: string = C.sandGreen): Group {
  const g = new Group();
  put(g, cyl(0.16 * scale, 1.4 * scale, C.mediumNougat, 10), 0, 0.7 * scale);
  put(g, brick(4, 4, 3, crown), 0, 1.3 * scale);
  put(g, brick(3, 3, 3, crown), 0, 1.3 * scale + 0.48);
  put(g, brick(4, 2, 3, crown2), 0, 1.3 * scale + 0.24, 0);
  put(g, brick(2, 4, 3, crown2), 0, 1.3 * scale + 0.24, 0);
  return g;
}
/** A brick pine. */
function pine(height = 1, snow = false): Group {
  const g = new Group();
  put(g, cyl(0.18, 1.0 * height, C.mediumNougat, 10), 0, 0.5 * height);
  for (let k = 0; k < 4; k++) {
    const n = 5 - k;
    put(g, brick(n, n, 3, C.sandGreen), 0, 0.9 * height + k * 3 * PLATE * 1.2);
    if (snow) put(g, brick(Math.max(1, n - 1), Math.max(1, n - 1), 1, C.white), 0.1, 0.9 * height + k * 3 * PLATE * 1.2 + 3 * PLATE);
  }
  return g;
}

/** A town house of bricks: walls, rows of windows front and back, a pitched roof. */
function house(w: number, d: number, plates: number, wall: string, roof: string, windows = true, winC: string = C.darkBluishGray): Group {
  const g = new Group();
  g.add(brick(w, d, plates, wall, false));
  const H = plates * PLATE;
  if (windows) {
    const rows = Math.max(1, Math.floor(H / 0.9));
    const cols = Math.max(1, Math.floor(w / 2));
    const inst = new InstancedMesh(new BoxGeometry(0.34, 0.5, 0.04), typeof winC === 'string' ? plastic(winC) : winC, rows * cols * 2);
    const m = new Matrix4();
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const s of [-1, 1]) inst.setMatrixAt(k++, m.makeTranslation((c - (cols - 1) / 2) * 0.8, 0.55 + r * 0.9, s * ((d * STUD) / 2 + 0.01)));
      }
    }
    g.add(inst);
  }
  put(g, prism(w * STUD + 0.1, Math.min(1.2, d * STUD * 0.45), d * STUD + 0.2, roof, 'ridge'), 0, H);
  return g;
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

interface Ship {
  group: Group;
  turrets: Group[];
  deck: number;
  /** Funnel tops, in the ship's frame. */
  funnels: Vector3[];
  /** A searchlight platform, in the ship's frame. */
  lamp: Vector3;
}

/**
 * A dreadnought of the Great War, bow toward +X: tripod foremast, two or
 * three funnels, five twin turrets, casemate guns, an ensign aft. The
 * British in light grey, the Germans in a darker grey.
 */
function dreadnought(grey: string, o: { funnels?: number; ensign?: 'uk' | 'de' | null } = {}): Ship {
  const g = new Group();
  const dark = C.darkBluishGray;
  const h = hull(60, 11, [{ plates: 2, color: C.coral }, { plates: 6, color: grey }, { plates: 1, color: C.tan, studs: true }], 4, -0.32);
  g.add(h.group);
  const deck = h.top;
  const turrets: Group[] = [];
  const tur = (x: number, y: number, back: boolean) => {
    const t = put(g, gunTurret(2, 4, 5, 3, 2.4, 0.1, grey), x, y);
    if (back) t.rotation.y = Math.PI;
    turrets.push(t);
  };
  tur(7.4, deck, false);
  put(g, brick(4, 4, 3, grey), 5.0, deck);
  tur(5.0, deck + 3 * PLATE, false);
  tur(-1.6, deck, true);
  put(g, brick(4, 4, 3, grey), -5.4, deck);
  tur(-5.4, deck + 3 * PLATE, true);
  tur(-7.9, deck, true);
  // Superstructure: bridge, funnels, the tripod and its top.
  put(g, brick(6, 7, 6, grey), 2.6, deck);
  put(g, brick(4, 5, 4, grey), 2.9, deck + 0.96);
  put(g, box(1.5, 0.14, 1.9, dark), 2.9, deck + 1.5);
  const funnels: Vector3[] = [];
  const n = o.funnels ?? 2;
  for (let k = 0; k < n; k++) {
    const x = 0.6 - k * 1.5;
    put(g, brick(6, 7, 3, grey), x, deck);
    put(g, cyl(0.5, 2.6, grey, 14), x, deck + 0.48 + 1.3).scale.set(1.3, 1, 0.8);
    put(g, cyl(0.52, 0.16, dark, 14), x, deck + 0.48 + 2.6).scale.set(1.3, 1, 0.8);
    funnels.push(new Vector3(x, deck + 3.2, 0));
  }
  for (const [dx, dz] of [[0.4, 0], [-0.3, 0.45], [-0.3, -0.45]]) {
    const leg = put(g, cyl(0.07, 5.2, grey, 8), 3.3 + dx * 0.5, deck + 1.5 + 2.6, dz * 0.5);
    leg.rotation.set(dz * 0.08, 0, -dx * 0.08);
  }
  put(g, brick(3, 3, 3, grey), 3.3, deck + 6.6);
  put(g, box(1.1, 0.14, 1.1, dark), 3.3, deck + 6.9);
  put(g, cyl(0.05, 2.4, dark, 6), 3.3, deck + 8.2);
  put(g, cyl(0.06, 4.2, grey, 6), -4.0, deck + 2.1);
  // Casemate guns along the sides.
  for (const x of [-3, -0.5, 2]) for (const s of [-1, 1]) put(g, alongX(cyl(0.05, 0.7, dark, 6)), x + 0.35, deck - 0.4, s * 2.18);
  if (o.ensign === 'uk') {
    const ens = bands([C.white], 1.0, 0.55, true);
    put(ens, box(1.0, 0.1, 0.07, C.coral), 0.5, -0.27, 0.01);
    put(ens, box(0.1, 0.55, 0.07, C.coral), 0.5, -0.27, 0.01);
    put(ens, box(0.4, 0.22, 0.08, C.sandBlue), 0.2, -0.11, 0.02);
    put(g, ens, -11.6, deck + 1.9);
  } else if (o.ensign === 'de') {
    const ens = bands([C.white], 1.0, 0.55, true);
    put(ens, box(1.0, 0.08, 0.07, C.darkBluishGray), 0.5, -0.27, 0.01);
    put(ens, box(0.08, 0.55, 0.07, C.darkBluishGray), 0.45, -0.27, 0.01);
    put(ens, box(0.36, 0.2, 0.08, C.darkBluishGray), 0.18, -0.1, 0.02);
    put(g, ens, -11.6, deck + 1.9);
  }
  put(g, cyl(0.04, 2.0, dark, 6), -11.6, deck + 1.0);
  return { group: g, turrets, deck, funnels, lamp: new Vector3(3.3, deck + 7.1, 0) };
}

// ------------------------------------------------------------- aircraft

interface Plane {
  group: Group;
  props: Group[];
}

/**
 * A brick biplane of 1917-18: a studded fuselage, two plate wings joined by
 * struts, a round rotary-engine cowl with a spinning two-blade propeller, the
 * pilot's head in leather, a tailplane and fin, wheels on a V undercarriage,
 * and roundels or crosses. Nose toward +X; rotation order YZX for `aim()`.
 */
function biplane(body: string, mark: Mark, o: { wing?: string; cowl?: string } = {}): Plane {
  const g = new Group();
  g.rotation.order = 'YZX';
  const wingC = o.wing ?? body;
  put(g, brick(7, 2, 3, body), 0.2, 0, 0);
  put(g, brick(4, 1, 2, body), -1.9, 0.12, 0);
  put(g, alongX(cyl(0.34, 0.45, o.cowl ?? C.lightBluishGray, 16, 0.38)), 1.75, 0.24, 0);
  const hub = new Group();
  hub.position.set(2.05, 0.24, 0);
  hub.add(alongX(mesh(new ConeGeometry(0.1, 0.2, 10), plastic(C.darkBluishGray))));
  const blade = brick(1, 5, 1, C.mediumNougat, false);
  blade.rotation.x = Math.PI / 2;
  blade.position.set(-0.04, 0, -PLATE / 2);
  hub.add(blade);
  g.add(hub);
  // Wings, the upper staggered forward; interplane and cabane struts.
  put(g, brick(3, 16, 1, wingC), 0.45, 0.0, 0);
  put(g, brick(3, 17, 1, wingC), 0.7, 1.05, 0);
  for (const z of [-2.6, 2.6]) for (const x of [0.15, 0.95]) put(g, box(0.05, 1.05, 0.05, C.darkBluishGray), x, 0.6, z);
  for (const z of [-0.35, 0.35]) put(g, box(0.05, 0.6, 0.05, C.darkBluishGray), 0.8, 0.78, z);
  // Tail.
  put(g, brick(2, 5, 1, wingC), -2.75, 0.3, 0);
  put(g, brick(2, 1, 4, body, false), -2.85, 0.42, 0);
  // Pilot: a yellow head in a leather helmet and goggles.
  put(g, cyl(0.14, 0.26, C.yellow, 14), -0.35, 0.62, 0);
  put(g, half(0.15, C.mediumNougat), -0.35, 0.72, 0);
  put(g, box(0.06, 0.06, 0.24, C.darkBluishGray), -0.23, 0.68, 0);
  put(g, box(0.4, 0.2, 0.5, glass()), 0.25, 0.6, 0);
  // Undercarriage.
  for (const z of [-0.45, 0.45]) {
    put(g, alongZ(cyl(0.2, 0.08, C.darkBluishGray, 12)), 0.75, -0.45, z);
    put(g, box(0.05, 0.45, 0.05, C.darkBluishGray), 0.75, -0.22, z * 0.8).rotation.x = z > 0 ? -0.3 : 0.3;
  }
  const wingMark = (x: number, y: number, z: number, r: number) => {
    const m = insignia(mark, r);
    m.rotation.x = -Math.PI / 2;
    put(g, m, x, y, z);
  };
  wingMark(0.7, 1.22, 2.3, 0.34);
  wingMark(0.7, 1.22, -2.3, 0.34);
  for (const s of [-1, 1]) {
    const m = put(g, insignia(mark, 0.2), -1.6, 0.3, s * 0.22);
    if (s < 0) m.rotation.y = Math.PI;
  }
  if (mark === 'gb' || mark === 'fr' || mark === 'us') {
    // Rudder stripes.
    const cols = mark === 'fr' ? [C.sandBlue, C.white, C.coral] : mark === 'us' ? [C.coral, C.white, C.sandBlue] : [C.sandBlue, C.white, C.coral];
    cols.forEach((c, k) => put(g, box(0.12, 0.5, 0.42, c), -3.2 + k * 0.13, 0.58, 0));
  }
  return { group: g, props: [hub] };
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
/** Sail along a path on the water: bow-first, heeling a little into the turn. */
function sailPath(g: Object3D, p: (t: number) => Vector3, t: number): void {
  const a = p(t);
  const b = p(t + 0.1);
  g.position.copy(a);
  g.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
}

// ------------------------------------------------------- people and props

type Fig = ReturnType<typeof figure>;
type Hat =
  | 'brodie' | 'adrian' | 'stahl' | 'pickel' | 'kepi' | 'cap' | 'campaign' | 'slouch' | 'fez' | 'bowler' | 'top'
  | 'plume' | 'lady' | 'feld' | 'flatcap' | 'beret' | 'hair' | 'shako' | 'kepiFr';

/** Headgear on a minifigure's head (its top at y = 1.5). */
function hat(f: Fig, kind: Hat, color: string, band?: string): void {
  // In its own group, so a hat can be knocked off (userData.hat).
  const g = new Group();
  f.group.add(g);
  if (kind !== 'hair') f.group.userData.hat = g;
  const at = <T extends Object3D>(o: T, x: number, y: number, z: number) => put(g, o, x, y, z);
  switch (kind) {
    case 'brodie': // The British (and American) steel helmet: a wide shallow dish.
      at(cyl(0.29, 0.03, color, 20), 0, 1.5, 0);
      at(half(0.17, color), 0, 1.5, 0).scale.y = 0.62;
      break;
    case 'adrian': // The French helmet: dome, crest, narrow brim.
      at(cyl(0.22, 0.025, color, 20), 0, 1.48, 0).scale.z = 1.2;
      at(half(0.17, color), 0, 1.48, 0).scale.y = 0.85;
      at(box(0.03, 0.07, 0.28, color), 0, 1.63, 0);
      break;
    case 'stahl': // The German steel helmet: a deep dome with a flared skirt.
      at(cyl(0.2, 0.14, color, 18, 0.235), 0, 1.45, 0);
      at(half(0.2, color), 0, 1.52, 0).scale.y = 0.72;
      break;
    case 'pickel': // The spiked helmet.
      at(half(0.17, color), 0, 1.47, 0);
      at(cyl(0.18, 0.03, color, 18), 0, 1.47, 0).scale.z = 1.25;
      at(mesh(new ConeGeometry(0.035, 0.16, 8), plastic(band ?? C.lightBluishGray)), 0, 1.71, 0);
      break;
    case 'kepi':
    case 'kepiFr': // A kepi: a tall tilted cylinder with a peak; the French red-topped.
      at(cyl(0.155, 0.2, color, 16, 0.165), 0, 1.6, -0.01).rotation.x = -0.15;
      at(cyl(0.155, 0.03, band ?? color, 16), 0, 1.7, -0.025);
      at(box(0.22, 0.02, 0.12, C.darkBluishGray), 0, 1.51, 0.17).rotation.x = 0.25;
      break;
    case 'cap': // A peaked service cap.
      at(cyl(0.2, 0.08, color, 16, 0.16), 0, 1.56, 0);
      if (band) at(cyl(0.162, 0.04, band, 16), 0, 1.53, 0);
      at(box(0.24, 0.02, 0.12, C.darkBluishGray), 0, 1.51, 0.16).rotation.x = 0.2;
      break;
    case 'feld': // The German field cap: a round pillbox with a red band.
      at(cyl(0.165, 0.1, color, 16), 0, 1.55, 0);
      at(cyl(0.168, 0.04, band ?? C.coral, 16), 0, 1.52, 0);
      break;
    case 'campaign': // The American campaign hat, with its Montana peak.
      at(cyl(0.3, 0.02, color, 20), 0, 1.5, 0);
      at(mesh(new ConeGeometry(0.17, 0.24, 4), plastic(color)), 0, 1.63, 0).rotation.y = Math.PI / 4;
      break;
    case 'slouch': // The Australian slouch hat, the left brim turned up.
      at(cyl(0.3, 0.02, color, 20), 0, 1.5, 0);
      at(cyl(0.16, 0.16, color, 16, 0.17), 0, 1.58, 0);
      at(box(0.02, 0.18, 0.3, color), -0.27, 1.58, 0).rotation.z = 0.2;
      if (band) at(cyl(0.172, 0.04, band, 16), 0, 1.53, 0);
      break;
    case 'fez':
      at(cyl(0.12, 0.16, color, 14, 0.15), 0, 1.58, 0);
      at(box(0.02, 0.12, 0.02, C.darkBluishGray), 0.1, 1.6, 0);
      break;
    case 'bowler':
      at(cyl(0.22, 0.02, color, 18), 0, 1.5, 0);
      at(half(0.16, color), 0, 1.5, 0).scale.y = 1.1;
      break;
    case 'top':
      at(cyl(0.22, 0.02, color, 18), 0, 1.5, 0);
      at(cyl(0.16, 0.3, color, 16), 0, 1.66, 0);
      if (band) at(cyl(0.162, 0.05, band, 16), 0, 1.54, 0);
      break;
    case 'plume': // A general's hat with a cascade of green feathers.
      at(cyl(0.17, 0.12, color, 16, 0.16), 0, 1.56, 0);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        at(mesh(new SphereGeometry(0.07, 8, 6), plastic(band ?? C.yellowishGreen)), Math.cos(a) * 0.1, 1.66 + (k % 2) * 0.04, Math.sin(a) * 0.1).scale.y = 1.6;
      }
      at(mesh(new SphereGeometry(0.08, 8, 6), plastic(band ?? C.yellowishGreen)), 0, 1.72, 0).scale.y = 1.6;
      break;
    case 'lady': // A wide summer hat, with flowers.
      at(cyl(0.32, 0.02, color, 22), 0, 1.51, 0);
      at(cyl(0.15, 0.1, color, 16, 0.16), 0, 1.57, 0);
      for (let k = 0; k < 4; k++) at(mesh(new SphereGeometry(0.045, 8, 6), plastic(band ?? C.coral)), Math.cos(k * 0.6) * 0.17, 1.56, Math.sin(k * 0.6) * 0.17);
      break;
    case 'flatcap':
      at(half(0.17, color), 0, 1.47, -0.01).scale.y = 0.55;
      at(box(0.24, 0.02, 0.13, color), 0, 1.5, 0.16).rotation.x = 0.15;
      break;
    case 'beret':
      at(cyl(0.2, 0.06, color, 16, 0.16), 0.02, 1.53, 0);
      break;
    case 'shako': // A band's shako, with a plume.
      at(cyl(0.16, 0.26, color, 16, 0.15), 0, 1.63, 0);
      at(cyl(0.04, 0.12, band ?? C.white, 8), 0, 1.82, 0.06);
      at(box(0.22, 0.02, 0.12, C.darkBluishGray), 0, 1.51, 0.16).rotation.x = 0.25;
      break;
    case 'hair': // Hair up, in a bun.
      at(half(0.16, color), 0, 1.4, -0.01).scale.y = 1.2;
      at(mesh(new SphereGeometry(0.08, 10, 8), plastic(color)), 0, 1.55, -0.1);
      break;
  }
}

/** A minifigure with headgear (or bare-headed), optionally in a long skirt or dress. */
function person(torso: string, hatK: Hat | null, legs: string, hatC: string = C.darkBluishGray, o: { band?: string; skirt?: string } = {}): Fig {
  const f = figure(torso, null, legs);
  if (hatK) hat(f, hatK, hatC, o.band);
  if (o.skirt) put(f.group, cyl(0.2, 0.62, o.skirt, 14, 0.27), 0, 0.31, 0);
  return f;
}

/**
 * Swing a minifigure's legs from the hips: a walking stride of `a` radians, in the same phase
 * as `f.left.rotation.x = a` - so each leg swings against the arm on its side.
 */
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
/** A rifle in the right hand (with a bayonet if asked). */
function rifle<T extends Fig>(f: T, bayonet = false): T {
  put(f.right, box(0.05, 0.85, 0.07, C.mediumNougat), 0.07, -0.42, 0.06);
  if (bayonet) put(f.right, box(0.02, 0.3, 0.04, C.lightBluishGray), 0.07, -1.0, 0.06);
  return f;
}
/** Rifle at the slope, on the shoulder: the right arm bent up, the rifle angled back. */
function slope(f: Fig): void {
  f.right.rotation.x = -0.5;
  const r = f.right.children[f.right.children.length - 1];
  if (r) r.rotation.x = 0;
}
function inHand<T extends Object3D>(f: Fig, o: T, side: 'left' | 'right' = 'right'): T {
  put(f[side], o, side === 'right' ? 0.07 : -0.07, -0.44, 0.08);
  return o;
}
/** A small hand flag on a stick. */
function handFlag(flag: Group): Group {
  const g = new Group();
  put(g, box(0.03, 0.55, 0.03, C.mediumNougat), 0, 0.1);
  put(g, flag, 0.02, 0.36);
  return g;
}
/** A backpack and a rolled blanket on a soldier's back. */
function pack(f: Fig, color: string): void {
  put(f.group, box(0.34, 0.34, 0.14, color), 0, 0.92, -0.18);
  put(f.group, alongX(cyl(0.07, 0.4, color, 8)), 0, 1.12, -0.2);
}

/** A row of sandbags along X, `courses` high and staggered. */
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
/** A coil of barbed wire along X on iron pickets. */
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
/** A trench ladder: two rails and rungs, leaning against the front wall (toward -Z). */
function ladder(h: number): Group {
  const g = new Group();
  for (const x of [-0.25, 0.25]) put(g, box(0.06, h, 0.06, C.mediumNougat), x, h / 2, 0);
  for (let k = 0; k < Math.floor(h / 0.3); k++) put(g, box(0.5, 0.04, 0.05, C.mediumNougat), 0, 0.2 + k * 0.3, 0);
  g.rotation.x = -0.25;
  return g;
}
/** A shell crater: a ring of earth bricks. */
function crater(r: number, color: string): Group {
  const g = new Group();
  const n = Math.max(6, Math.round((Math.PI * 2 * r) / 0.5));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    put(g, brick(1, 2, 2, color, false), Math.cos(a) * r, 0, Math.sin(a) * r).rotation.y = -a;
  }
  put(g, cyl(r * 0.9, 0.04, C.darkBluishGray, 18), 0, 0.02, 0);
  return g;
}

/** Ease from z0 to `stop` with constant deceleration. */
function arrive(z0: number, stop: number, v: number, t: number): number {
  const T = (2 * Math.abs(z0 - stop)) / Math.abs(v);
  const u = Math.min(1, Math.max(0, t / T));
  return z0 + (stop - z0) * (1 - (1 - u) * (1 - u));
}

/** A spoked motor-car wheel, axis along Z. */
function wheel(r: number, tyre: string = C.darkBluishGray, hubC: string = C.tan): Group {
  const g = new Group();
  g.add(mesh(new TorusGeometry(r * 0.82, r * 0.2, 8, 18), plastic(tyre)));
  for (let k = 0; k < 6; k++) put(g, box(0.03, r * 1.6, 0.03, hubC), 0, 0, 0).rotation.z = (k * Math.PI) / 6;
  put(g, alongZ(cyl(r * 0.2, 0.1, hubC, 10)), 0, 0, 0);
  return g;
}

// =============================================================== Sarajevo

/**
 * An open touring car of 1910: long bonnet, brass radiator, mudguards and
 * running boards, a front bench and a raised rear bench, the hood folded
 * back. Nose toward +X. Seats are in the car's frame.
 */
function touringCar(body: string, o: { pennants?: boolean } = {}) {
  const g = new Group();
  const wheels: Group[] = [];
  for (const x of [1.25, -1.15]) for (const z of [-0.78, 0.78]) wheels.push(put(g, wheel(0.36), x, 0.36, z));
  put(g, brick(10, 4, 1, C.darkBluishGray, false), 0, 0.36);
  // Bonnet and radiator.
  put(g, brick(4, 3, 3, body), 1.3, 0.52);
  put(g, box(0.1, 0.5, 1.12, C.brightLightOrange), 2.1, 0.78);
  for (const z of [-0.45, 0.45]) put(g, alongX(cyl(0.1, 0.14, C.brightLightOrange, 10)), 2.15, 0.85, z);
  // The body: front and rear tubs.
  put(g, brick(6, 4, 3, body), -0.8, 0.52);
  put(g, brick(1, 4, 3, body), 0.4, 0.82);
  put(g, brick(2, 4, 3, body), -1.6, 0.82);
  // Leather seats.
  put(g, box(0.5, 0.16, 1.4, C.mediumNougat), -0.1, 1.08);
  put(g, box(0.1, 0.4, 1.4, C.mediumNougat), -0.4, 1.2);
  put(g, box(0.6, 0.16, 1.4, C.mediumNougat), -1.1, 1.08);
  put(g, box(0.1, 0.5, 1.4, C.mediumNougat), -1.5, 1.45);
  // The folded hood behind, the windscreen, the wheel.
  put(g, alongZ(cyl(0.18, 1.5, C.darkBluishGray, 12)), -2.0, 1.4);
  put(g, mesh(new BoxGeometry(0.04, 0.4, 1.4), glass()), 0.48, 1.3);
  const sw = put(g, mesh(new TorusGeometry(0.13, 0.025, 6, 14), plastic(C.darkBluishGray)), 0.2, 1.25, 0.36);
  sw.rotation.y = Math.PI / 2;
  sw.rotation.x = 0.5;
  // Mudguards and running boards.
  for (const s of [-1, 1]) {
    put(g, box(3.0, 0.05, 0.36, C.darkBluishGray), 0.05, 0.62, s * 0.86);
    for (const x of [1.25, -1.15]) put(g, box(0.8, 0.05, 0.36, C.darkBluishGray), x, 0.78, s * 0.86);
  }
  // Headlamps.
  for (const z of [-0.5, 0.5]) put(g, alongX(cyl(0.1, 0.16, C.brightLightOrange, 10)), 1.95, 1.08, z);
  const flags: Group[] = [];
  if (o.pennants) {
    for (const z of [-0.6, 0.6]) {
      const fp = flagPole(habsburg(0.4, 0.26), 0.55, C.brightLightOrange);
      put(g, fp.group, 1.8, 0.84, z);
      flags.push(fp.flag);
    }
  }
  const seats = [new Vector3(-0.1, 1.08, 0.36), new Vector3(-0.1, 1.08, -0.36), new Vector3(-1.1, 1.08, 0.36), new Vector3(-1.1, 1.08, -0.36)];
  return { group: g, wheels, seats, flags };
}

/** Seat a figure in a vehicle seat (facing +X in the vehicle's frame). */
function seatIn(parent: Object3D, f: Fig, at: Vector3): Fig {
  f.group.position.copy(at);
  sit(f);
  f.group.position.y += 0.02;
  f.group.rotation.y = Math.PI / 2;
  parent.add(f.group);
  return f;
}

/** A town façade of the Austro-Hungarian quay: three or four storeys, cornices, tall windows, a balcony. */
function facade(w: number, plates: number, wall: string, trim: string, roof: string): Group {
  const g = new Group();
  g.add(house(w, 8, plates, wall, roof, true, C.sandBlue));
  const H = plates * PLATE;
  const front = (8 * STUD) / 2;
  for (let y = 1.0; y < H - 0.2; y += 0.9) put(g, box(w * STUD + 0.1, 0.08, 0.12, trim), 0, y, front + 0.02);
  put(g, box(w * STUD + 0.2, 0.16, 0.22, trim), 0, H - 0.1, front + 0.05);
  put(g, box(1.6, 0.06, 0.4, trim), 0, 1.92, front + 0.2);
  // Shop door and awning.
  put(g, box(0.5, 0.8, 0.04, C.mediumNougat), 0, 0.4, front + 0.02);
  return g;
}

/**
 * Sarajevo, 28 June 1914, 10:50 a.m. After the morning's failed bomb, the
 * motorcade drives back along the Appel Quay past the crowds and flags; the
 * lead car turns by mistake into Franz Joseph Street at Schiller's
 * delicatessen, by the Latin Bridge, and the Archduke's car follows, stops
 * and starts to back out. Gavrilo Princip steps off the corner, fires twice,
 * and the Archduke and Sophie slump down in the back seat; the crowd shrinks
 * back, hats fly, and gendarmes seize him. Shown as toys: a flash, a puff of
 * smoke, figures slumping - nothing more.
 */
const SARAJEVO_DUR = 12.5;
function sarajevo(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#7FB2E5', '#F4EEDF', 60, 230);
  light(scene, '#fff6e6', '#8a7a5a', 1.05, 2.0, [30, 45, 25], '#fff0d6');
  scene.add(baseplate(300, C.tan));
  // The corner: Franz Joseph Street leaves the quay between x = 18.8 and 23.2.
  const S0 = 18.8;
  const S1 = 23.2;
  // The river Miljacka and its stone embankment on the +Z side.
  const river = water(300, '#4f8fa8', 0.05, 40, true);
  river.mesh.scale.set(1, 1, 0.04);
  river.mesh.position.set(0, -0.3, 12);
  scene.add(river.mesh);
  put(scene, box(300, 0.9, 1.0, C.lightBluishGray), 0, -0.25, 6.9);
  put(scene, box(300, 0.9, 1.0, C.lightBluishGray), 0, -0.25, 17.4);
  // The quay: the road, the pavements (broken at the side street), the side street itself.
  put(scene, slab(300, 4.6, 0.08, C.darkBluishGray), 0, 0, 0);
  put(scene, slab(150 + S0, 2.0, 0.14, C.lightBluishGray), (S0 - 150) / 2, 0, -3.3);
  put(scene, slab(150 - S1, 2.0, 0.14, C.lightBluishGray), (S1 + 150) / 2, 0, -3.3);
  put(scene, slab(S1 - S0, 40, 0.08, C.darkBluishGray), (S0 + S1) / 2, 0, -2.3 - 20);
  put(scene, slab(300, 2.6, 0.14, C.lightBluishGray), 0, 0, 3.6);
  for (let x = -60; x <= 60; x += 1.2) put(scene, box(0.05, 0.6, 0.05, C.darkBluishGray), x, 0.44, 6.6);
  put(scene, box(120, 0.05, 0.05, C.darkBluishGray), 0, 0.72, 6.6);
  for (let x = -37; x <= 37; x += 8) {
    if (x > S0 - 3 && x < S1 + 5) continue; // none at the corner
    put(scene, cyl(0.06, 3.0, C.darkBluishGray, 8), x, 1.6, -2.2);
    put(scene, mesh(new ConeGeometry(0.22, 0.35, 6), plastic(C.darkBluishGray)), x, 3.2, -2.2);
  }
  // The Latin Bridge over the river.
  const bridge = put(scene, new Group(), 26, 0, 12.1);
  put(bridge, brick(8, 26, 2, C.lightNougat), 0, 0.6, 0);
  for (const z of [-3, 1.2]) put(bridge, brick(6, 3, 6, C.lightNougat, false), 0, -0.4, z);
  put(bridge, box(3.2, 0.3, 10.4, C.lightNougat), 0, 0.95, 0);
  for (const sd of [-1, 1]) put(bridge, box(0.2, 0.4, 10.4, C.white), sd * 1.5, 1.2, 0);
  // The façades along the quay, flags and rugs hung out; a gap for the side street.
  const walls = [C.lightNougat, C.white, C.tan, C.brightPink, C.yellowishGreen, C.lavender];
  const hangFlags: Group[] = [];
  for (let i = -8; i <= 8; i++) {
    if (i === 5) continue; // Franz Joseph Street
    const x = i * 4.2;
    const plates = 19 + (Math.abs(i * 7) % 3) * 4;
    put(scene, facade(10, plates, i === 6 ? C.white : walls[(i + 16) % walls.length], C.white, i % 2 ? C.coral : C.darkBluishGray), x, 0.14, -6.2);
    if (i === 6) continue;
    if (i % 2 === 0) {
      const fl = put(scene, new Group(), x - 0.8, 2.6, -4.55);
      put(fl, (i / 2) % 2 ? habsburg(0.6, 1.4) : bands([C.coral, C.yellow], 0.6, 1.4, false), 0, 0, 0);
      fl.rotation.x = 0.1;
      hangFlags.push(fl);
    } else put(scene, box(1.2, 0.9, 0.04, [C.coral, C.sandBlue, C.brightLightOrange][(i + 9) % 3]), x, 1.5, -4.4);
  }
  // Schiller's delicatessen on the corner: a striped awning, a sign, crates of fruit in the window.
  put(scene, box(3.6, 0.06, 1.0, C.coral), 25.2, 2.0, -4.15).rotation.x = 0.35;
  for (let k = 0; k < 4; k++) put(scene, box(0.45, 0.07, 1.02, C.white), 23.8 + k * 0.9, 2.02, -4.13).rotation.x = 0.35;
  put(scene, box(2.4, 0.4, 0.06, C.brightLightOrange), 25.2, 2.75, -4.55);
  put(scene, brick(3, 1, 2, C.mediumNougat), 26.3, 0.14, -4.4);
  for (let k = 0; k < 5; k++) put(scene, mesh(new SphereGeometry(0.09, 8, 6), plastic(k % 2 ? C.coral : C.yellow)), 25.95 + k * 0.17, 0.5, -4.35);
  // Houses down the side street.
  for (const z of [-11, -16, -21, -26]) for (const x of [S0 - 1.6, S1 + 1.6]) put(scene, house(8, 10, 16 + (Math.abs(z) % 3) * 3, walls[Math.abs(z + x | 0) % walls.length], C.coral, true, C.sandBlue), x, 0.08, z);
  for (const [d, h, c] of [[80, 18, '#7a9a6a'], [110, 26, '#8aa6a0']] as [number, number, string][]) scene.add(ridge(400, h, d, c, d));
  // The crowds on both pavements, kept off the corner (where the few by Schiller's stand).
  const coats = [C.darkBluishGray, C.white, C.mediumNougat, C.sandBlue, C.tan, C.lavender, C.coral, C.lightNougat];
  const hats: [Hat | null, string][] = [['fez', C.coral], ['bowler', C.darkBluishGray], ['lady', C.white], ['flatcap', C.mediumNougat], ['top', C.darkBluishGray], ['hair', C.mediumNougat], ['fez', C.coral], [null, C.white], ['lady', C.lightNougat]];
  const crowd: { f: Fig; k: number; face: number; home: Vector3 }[] = [];
  const addPerson = (k: number, x: number, z: number, face: number) => {
    const [hk, hc] = hats[k % hats.length];
    const woman = hk === 'lady' || hk === 'hair';
    const f = person(coats[k % coats.length], hk, C.darkBluishGray, hc, { skirt: woman ? coats[(k + 3) % coats.length] : undefined });
    f.group.position.set(x, 0.14, z);
    f.group.rotation.y = face;
    if (k % 5 === 0) inHand(f, handFlag(k % 10 ? habsburg(0.3, 0.2) : bands([C.coral, C.yellow], 0.3, 0.2, false)));
    scene.add(f.group);
    crowd.push({ f, k, face, home: f.group.position.clone() });
  };
  for (let k = 0; k < 70; k++) {
    const side = k % 2 ? 1 : -1;
    const n = Math.floor(k / 2);
    let x = -30 + n * 1.65 + Math.sin(k * 3.1) * 0.25;
    if (side < 0 && x > S0 - 1.6) continue; // the corner is set out by hand below
    if (side > 0 && x > S0 + 0.5) continue; // and the river side by the corner stays open for the view
    const toPost = (((x + 37) % 8) + 8) % 8;
    if (side < 0 && (toPost < 0.7 || toPost > 7.3)) x += toPost < 0.7 ? 0.8 - toPost : -(toPost - 7.2);
    const row = n % 3 === 0 ? 1 : 0;
    addPerson(k, x, side < 0 ? -2.75 - row * 0.75 : 3.0 + row * 0.75, side < 0 ? 0.15 : Math.PI - 0.15);
  }
  // By the corner: people at Schiller's and across the side street.
  for (const [k, x, z, r] of [[1, 25.3, -3.95, 0.2], [4, 26.4, -3.2, -0.2], [2, 27.4, -3.9, 0.1], [7, 24.6, -4.0, 0.4], [8, 28.6, -3.0, -0.3], [3, 17.6, -3.0, 0.5], [6, 16.8, -3.9, 0.3], [0, 29.8, -3.8, 0]] as number[][]) addPerson(k, x, z, r);
  // Gendarmes: two on the corner, one out on the quay road beyond it.
  const gendarmes = [[27.5, -2.6], [26.0, -4.1], [28.8, 0.4]].map(([x, z]) => {
    const g = person(C.sandBlue, 'kepi', C.sandBlue, C.sandBlue);
    g.group.position.set(x, 0.14, z);
    g.group.rotation.y = z < 0 ? 0.2 : Math.PI;
    scene.add(g.group);
    return { g, home: new Vector3(x, 0.14, z) };
  });
  // Gavrilo Princip: a slim young man in a dark suit and a flat cap, waiting by the delicatessen.
  const princip = person(C.darkBluishGray, 'flatcap', C.darkBluishGray, C.darkBluishGray);
  princip.group.scale.set(0.94, 1, 0.94);
  const P0 = new Vector3(24.4, 0.14, -3.3);
  const P1 = new Vector3(23.5, 0.14, -2.45);
  princip.group.position.copy(P0);
  princip.group.rotation.y = 0.3;
  const pistol = new Group();
  put(pistol, box(0.05, 0.24, 0.06, C.darkBluishGray), 0, -0.08, 0);
  put(pistol, box(0.05, 0.08, 0.14, C.darkBluishGray), 0, 0.02, -0.05);
  inHand(princip, pistol);
  pistol.visible = false;
  scene.add(princip.group);
  // The motorcade: the lead car, the Archduke's, one behind - all on one track: along the quay,
  // then a turn of radius 1.8 into the side street.
  const XC = 19.5;
  const ZQ = -0.6;
  const RT = 1.8;
  const track = (x0: number, s: number): [Vector3, number] => {
    const sTurn = XC - x0;
    if (s <= sTurn) return [new Vector3(x0 + s, 0, ZQ), 0];
    const arc = (Math.PI / 2) * RT;
    if (s <= sTurn + arc) {
      const phi = (s - sTurn) / RT;
      return [new Vector3(XC + RT * Math.sin(phi), 0, ZQ - RT + RT * Math.cos(phi)), phi];
    }
    return [new Vector3(XC + RT, 0, ZQ - RT - (s - sTurn - arc)), Math.PI / 2];
  };
  const V = 2.4;
  const X0 = XC - V * 3.2;
  const sTurnMain = XC - X0;
  const sStop = sTurnMain + (Math.PI / 2) * RT + 0.9;
  const sMain = (t: number) =>
    t < 3.2 ? V * t : t < 6.3 ? arrive(sTurnMain, sStop, V, t - 3.2) : sStop - 0.35 * smooth(6.8, 7.8, t);
  const sLead = (t: number) => V * t;
  const sThird = (t: number) => (t < 3.2 ? V * t : arrive(V * 3.2, V * 3.2 + 2.8, V, t - 3.2));
  const lead = touringCar(C.darkBluishGray);
  const main = touringCar(C.sandGreen, { pennants: true });
  const third = touringCar(C.darkBluishGray);
  for (const c of [lead, main, third]) scene.add(c.group);
  const archduke = seatIn(main.group, person(C.brightLightBlue, 'plume', C.darkBluishGray, C.darkBluishGray, { band: C.yellowishGreen }), main.seats[2]);
  const sophie = seatIn(main.group, person(C.white, 'lady', C.white, C.white, { band: C.coral }), main.seats[3]);
  inHand(sophie, mesh(new SphereGeometry(0.12, 10, 8), plastic(C.coral)), 'left');
  const driver = seatIn(main.group, person(C.darkBluishGray, 'cap', C.darkBluishGray), main.seats[0]);
  const potiorek = seatIn(main.group, person(C.brightLightBlue, 'plume', C.darkBluishGray, C.darkBluishGray, { band: C.white }), main.seats[1]);
  for (const f of [archduke, sophie]) {
    f.group.rotation.order = 'YXZ';
    f.group.userData.base = f.group.position.clone();
  }
  // Count Harrach, standing on the left running board, away from the corner.
  const harrach = person(C.brightLightBlue, 'cap', C.darkBluishGray, C.darkBluishGray, { band: C.coral });
  put(main.group, harrach.group, -0.4, 0.66, -1.0);
  harrach.group.rotation.y = Math.PI / 2;
  harrach.right.rotation.x = -1.0;
  const officials: Fig[] = [];
  for (const c of [lead, third]) {
    seatIn(c.group, person(C.darkBluishGray, 'cap', C.darkBluishGray), c.seats[0]).right.rotation.x = -1.2;
    for (const st of [1, 2, 3]) officials.push(seatIn(c.group, person(st === 1 ? C.darkBluishGray : C.brightLightBlue, st === 1 ? 'top' : 'cap', C.darkBluishGray, C.darkBluishGray, { band: C.coral }), c.seats[st]));
  }
  const flash = flashes(scene, 2, '#ffe6a8', 0.13, 10);
  const puff = smoke(60, '#e0e0e0', 0.5);
  scene.add(puff.points);
  const shots = [8.0, 8.4];
  const hip = new Vector3(0, 0.58, 0);
  const tmp = new Vector3();
  const yawOnly = new Object3D();
  // Lean a seated figure from the hips (pitch forward, roll sideways), its hips staying put, dropping a little.
  const slump = (f: Fig, pitch: number, roll: number, drop: number) => {
    const base = f.group.userData.base as Vector3;
    f.group.rotation.set(pitch, Math.PI / 2, roll);
    f.group.updateMatrix();
    yawOnly.rotation.set(0, Math.PI / 2, 0);
    yawOnly.updateMatrix();
    const a = hip.clone().applyQuaternion(yawOnly.quaternion);
    const b = hip.clone().applyQuaternion(f.group.quaternion);
    f.group.position.copy(base).add(a).sub(b);
    f.group.position.y -= drop;
  };
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const camA = new Vector3();
  const lookA = new Vector3();
  return {
    scene,
    camera,
    duration: SARAJEVO_DUR,
    update(t, dt) {
      river.update(t);
      const cars: [ReturnType<typeof touringCar>, number, number][] = [[lead, X0 + 6.5, sLead(t)], [main, X0, sMain(t)], [third, X0 - 6.5, sThird(t)]];
      for (const [c, x0, s] of cars) {
        const [pos, head] = track(x0, s);
        c.group.position.set(pos.x, 0.08 + Math.sin(t * 9 + x0) * 0.006, pos.z);
        c.group.rotation.y = head;
        for (const w of c.wheels) w.rotation.z = -(s / 0.36);
        for (const [k, f] of c.flags.entries()) flutter(f, t * 1.6, k, 0.4);
      }
      for (const [k, f] of officials.entries()) f.right.rotation.x = -0.4 + Math.sin(t * 2 + k) * 0.2;
      const hit = smooth(8.45, 9.3, t);
      // Before: the Archduke salutes, Sophie smiles at the crowd; Potiorek shouts that it's the wrong way.
      archduke.right.rotation.x = (-2.5 + Math.sin(t * 1.2) * 0.1) * (1 - hit) - 0.3 * hit;
      archduke.right.rotation.z = -0.4 * (1 - hit);
      archduke.left.rotation.x = -0.3;
      sophie.right.rotation.x = (-1.6 + Math.sin(t * 4) * 0.3) * (1 - hit) - 0.2 * hit;
      sophie.left.rotation.x = -0.6 * (1 - hit) - 0.2;
      // After: they slump down together in the back seat.
      slump(archduke, 0.45 * hit, -0.15 * hit, 0.3 * hit);
      slump(sophie, 0.2 * hit, 0.5 * hit, 0.32 * hit);
      archduke.group.rotation.y = Math.PI / 2 + Math.sin(t * 0.6) * 0.3 * (1 - smooth(5, 6, t));
      potiorek.right.rotation.x = t > 4.6 && t < 6.6 ? -2.6 + Math.sin(t * 9) * 0.25 : -1.2;
      driver.right.rotation.x = driver.left.rotation.x = -1.2 + (t > 6.7 && t < 7.9 ? Math.sin(t * 5) * 0.2 : 0);
      harrach.group.rotation.y = Math.PI / 2 - 0.9 * smooth(8.1, 8.5, t);
      // Princip: waiting, then a step out off the kerb, the pistol up, two shots.
      const step = smooth(6.7, 7.4, t);
      princip.group.position.lerpVectors(P0, P1, step);
      main.group.updateMatrixWorld();
      archduke.group.getWorldPosition(tmp);
      const aimYaw = Math.atan2(tmp.x - princip.group.position.x, tmp.z - princip.group.position.z);
      princip.group.rotation.y = 0.3 + (aimYaw - 0.3) * smooth(6.9, 7.5, t);
      walk(princip, t > 6.7 && t < 7.4 ? Math.sin(t * 12) * 0.35 : 0);
      pistol.visible = t > 7.2;
      const raise = smooth(7.3, 7.8, t);
      let kick = 0;
      for (const s of shots) if (t > s) kick = Math.max(kick, Math.max(0, 1 - (t - s) / 0.15));
      princip.right.rotation.x = -1.5 * raise - 0.35 * kick;
      for (const s of shots) {
        if (t >= s && t - dt < s) {
          princip.group.updateMatrixWorld();
          const muzzle = new Vector3(0.07, -0.72, 0.08).applyMatrix4(princip.right.matrixWorld);
          flash.fire(muzzle, 1);
          puff.emit(muzzle, 8, new Vector3(0, 0.25, 0), 0.08);
        }
      }
      flash.update(dt);
      puff.update(dt, 2.5);
      // The crowd: waving as the cars pass; at the shots, those near shrink back, and hats fly.
      const x = track(X0, sMain(t))[0].x;
      const fright = smooth(8.05, 8.5, t);
      for (const { f, k, face, home } of crowd) {
        const dx = home.x - x;
        const near = Math.max(0, 1 - Math.abs(dx) / 9) * (1 - fright);
        const toP = home.clone().sub(P1).setY(0);
        const close = Math.max(0, 1 - toP.length() / 7);
        const away = toP.normalize().multiplyScalar(0.45 * close * fright);
        f.group.position.set(home.x + away.x, home.y, Math.max(-4.35, Math.min(4.3, home.z + away.z)));
        f.right.rotation.x = -0.3 - 2.4 * near + Math.sin(t * 8 + k) * 0.35 * near - 2.9 * close * fright;
        f.left.rotation.x = (k % 3 ? -0.2 : -2.0 * near) - 2.8 * close * fright;
        const look = Math.atan2(P1.x - home.x, P1.z - home.z);
        f.group.rotation.y = fright > 0 && close > 0 ? face + (look - face) * fright : face + (face > 1 ? 1 : -1) * Math.max(-0.8, Math.min(0.8, dx * 0.12));
        const h = f.group.userData.hat as Group | undefined;
        if (h && close > 0.4) {
          const u = Math.max(0, t - 8.1 - (k % 4) * 0.05);
          const air = Math.min(u, 0.9);
          h.position.set(0, Math.max(-1.45, 3.4 * air - 4.9 * air * air), -air * 0.4);
          h.rotation.x = air * 4;
        }
      }
      // The gendarmes rush in and seize him; the three walk him away along the pavement.
      const seize = [new Vector3(0.62, 0, -0.3), new Vector3(0.15, 0, -0.78), new Vector3(-0.05, 0, 0.66)];
      const haul = smooth(10.2, 12.2, t) * 1.3;
      for (const [k, { g, home }] of gendarmes.entries()) {
        const go = smooth(8.5 + k * 0.15, 9.5 + k * 0.15, t);
        const target = P1.clone().add(seize[k]);
        g.group.position.lerpVectors(home, target, go);
        g.group.position.x += haul;
        const d = P1.clone().setY(0).sub(g.group.position.clone().setY(0));
        if (go > 0) g.group.rotation.y = Math.atan2(d.x + haul, d.z);
        const moving = (go > 0 && go < 1) || (t > 10.2 && t < 12.2);
        walk(g, moving ? Math.sin(t * 13 + k) * 0.5 : 0);
        g.left.rotation.x = g.right.rotation.x = go > 0.8 ? -1.3 : moving ? Math.sin(t * 13 + k) * 0.5 : 0;
      }
      if (t > 9.4) {
        princip.right.rotation.x = -1.5 * (1 - smooth(9.4, 9.8, t));
        princip.group.position.x += haul;
        princip.group.rotation.x = -0.12 * smooth(9.4, 9.7, t);
        walk(princip, t > 10.2 && t < 12.2 ? Math.sin(t * 13 + 2) * 0.35 : 0);
      }
      for (const [k, fl] of hangFlags.entries()) fl.rotation.y = Math.sin(t * 1.5 + k) * 0.12;
      // The camera: along with the car, then over to the corner and Princip waiting, then the moment.
      const carPos = track(X0, sMain(t))[0];
      camA.set(carPos.x + 9 - 3 * smooth(0, 3, t), 5.0, 10.5);
      lookA.set(carPos.x + 1.5, 1.0, -1.6);
      const toCorner = smooth(2.6, 5.0, t);
      camA.lerp(new Vector3(27.6, 2.5, 1.6), toCorner);
      lookA.lerp(new Vector3(23.9, 1.3, -3.2), toCorner);
      const wide = smooth(6.4, 8.0, t);
      camA.lerp(new Vector3(26.6, 4.3, 6.6), wide);
      lookA.lerp(new Vector3(22.6, 1.1, -2.2), wide);
      camera.position.copy(camA);
      camera.lookAt(lookA);
    },
  };
}

// ======================================================= the First Marne

/**
 * A Renault AG1 taxi of Paris: the coal-scuttle bonnet with the radiator
 * behind it, the open driver's seat, a closed cabin with windows and a roof
 * rack, big spoked wheels, oil headlamps. Nose toward +X.
 */
function taxi(body: string) {
  const g = new Group();
  const wheels: Group[] = [];
  for (const x of [1.0, -1.1]) for (const z of [-0.74, 0.74]) wheels.push(put(g, wheel(0.38), x, 0.38, z));
  put(g, brick(9, 4, 1, C.darkBluishGray, false), 0, 0.38);
  put(g, prism(0.9, 0.55, 1.2, body), 1.55, 0.54).rotation.y = Math.PI; // the bonnet slopes down to the nose
  put(g, box(0.12, 0.7, 1.3, C.darkBluishGray), 1.05, 0.9);
  // The driver's open seat and his windscreen.
  put(g, box(0.5, 0.3, 1.4, body), 0.65, 0.69);
  put(g, box(0.4, 0.12, 1.3, C.mediumNougat), 0.55, 0.9);
  put(g, mesh(new BoxGeometry(0.04, 0.45, 1.3), glass()), 1.05, 1.47);
  // The cabin: a solid lower half, corner pillars, windows, the roof and its rack.
  put(g, brick(5, 4, 3, body), -0.75, 0.54);
  for (const x of [0.15, -1.65]) for (const z of [-0.72, 0.72]) put(g, box(0.1, 0.62, 0.1, body), x, 1.33, z);
  for (const z of [-0.74, 0.74]) put(g, mesh(new BoxGeometry(1.7, 0.5, 0.03), glass()), -0.75, 1.3, z);
  put(g, mesh(new BoxGeometry(0.03, 0.5, 1.4), glass()), -1.68, 1.3, 0);
  put(g, brick(5, 4, 1, C.darkBluishGray), -0.75, 1.64);
  for (const z of [-0.65, 0.65]) put(g, box(2.0, 0.05, 0.05, C.darkBluishGray), -0.75, 1.92, z);
  // Mudguards; lamps that glow at dusk.
  for (const s of [-1, 1]) for (const x of [1.0, -1.1]) put(g, box(0.85, 0.05, 0.36, C.darkBluishGray), x, 0.84, s * 0.74);
  const lampM = glowMat('#ffe2a0');
  for (const z of [-0.55, 0.55]) put(g, alongX(mesh(new CylinderGeometry(0.09, 0.09, 0.16, 10), lampM)), 1.2, 1.15, z);
  put(g, box(0.18, 0.08, 0.3, C.coral), 1.0, 1.75); // the taximeter flag
  const seats = [new Vector3(0.55, 0.92, 0.32), new Vector3(0.55, 0.92, -0.32), new Vector3(-0.35, 0.86, 0.36), new Vector3(-0.35, 0.86, -0.36), new Vector3(-1.2, 0.86, 0.36), new Vector3(-1.2, 0.86, -0.36)];
  return { group: g, wheels, seats };
}

/** The Eiffel Tower, in bricks: four tapering legs, the platforms, the spire. */
function eiffel(): Group {
  const g = new Group();
  const c = C.mediumNougat;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = put(g, box(1.0, 9, 1.0, c), sx * 2.6, 4.2, sz * 2.6);
    leg.rotation.set(sz * 0.28, 0, -sx * 0.28);
  }
  put(g, brick(14, 14, 3, c), 0, 7.5);
  put(g, box(3.2, 9, 3.2, c), 0, 12.5).scale.set(1, 1, 1);
  put(g, brick(9, 9, 2, c), 0, 16.8);
  put(g, mesh(new CylinderGeometry(0.3, 1.5, 12, 4), plastic(c)), 0, 23, 0).rotation.y = Math.PI / 4;
  put(g, cyl(0.1, 3, c, 6), 0, 30.5);
  return g;
}

/**
 * The taxis of the Marne, 7 September 1914: a column of Paris taxis, lamps
 * lit, rolls out along a road of plane trees toward the front at dusk, each
 * carrying five soldiers; men waiting their turn wave them on; the Eiffel
 * Tower behind, the glow of the guns ahead.
 */
function firstMarne(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#3a4878', '#F2A868'], ['#1d2550', '#B07A90'], 50, 200);
  const lit = light(scene, '#8090c0', '#5a4a3a', 0.9, 1.6, [-60, 10, 18], '#ffb070');
  scene.add(baseplate(320, C.sandGreen));
  // The road, its verges; the stubble fields either side.
  put(scene, slab(300, 3.8, 0.1, C.tan), 0, 0, 0);
  scene.add(stalks(1400, 120, 30, C.tan, 0.35, new Vector3(0, 0, -20)));
  // Plane trees along both sides.
  for (let x = -46; x <= 46; x += 4.2) {
    for (const z of [-3.2, 3.2]) {
      const tx = x + (z > 0 ? 2.1 : 0);
      // None where the waiting company, the officer and the café people stand.
      if (z > 0 && ((tx > -15.6 && tx < -2.2) || (tx > 3 && tx < 9.6))) continue;
      put(scene, leafyTree(2.4, C.sandGreen, C.yellowishGreen), tx, 0, z);
    }
  }
  // Paris behind, at dusk.
  put(scene, eiffel(), -110, 0, -30);
  for (let k = 0; k < 8; k++) put(scene, house(8, 6, 14 + (k % 3) * 6, C.lightNougat, C.darkBluishGray, true, C.brightLightOrange), -66 - (k % 3) * 6, 0, -30 + k * 7);
  // A roadside café at a crossroads, its windows lit, the owner and her daughter out to wave.
  const cafe = put(scene, house(10, 7, 15, C.white, C.coral, true, C.brightLightOrange), 6, 0, 8.2);
  cafe.rotation.y = Math.PI;
  put(scene, box(3.6, 0.06, 1.2, C.coral), 6, 1.8, 6.6).rotation.x = 0.3; // awning
  for (const x of [4.2, 7.6]) {
    put(scene, cyl(0.3, 0.05, C.white, 12), x, 0.75, 5.9);
    put(scene, cyl(0.04, 0.72, C.darkBluishGray, 6), x, 0.38, 5.9);
  }
  const cafeLight = new PointLight('#ffc070', 6, 10, 1.5);
  cafeLight.position.set(6, 2.4, 5.5);
  scene.add(cafeLight);
  // A milestone.
  put(scene, brick(2, 1, 4, C.white), -4, 0.1, 2.4);
  put(scene, half(0.4, C.coral), -4, 0.74, 2.4).scale.z = 0.5;
  // The men waiting their turn: a company in blue coats and red trousers, packs on, rifles grounded.
  const waiting: Fig[] = [];
  for (let k = 0; k < 16; k++) {
    const f = rifle(person(C.sandBlue, 'kepiFr', C.coral, C.sandBlue, { band: C.coral }), true);
    pack(f, C.mediumNougat);
    const row = k % 2;
    f.group.position.set(-14 + Math.floor(k / 2) * 0.95, 0.1, 2.35 + row * 0.75);
    f.group.rotation.y = Math.PI + 0.3;
    scene.add(f.group);
    waiting.push(f);
  }
  const officer = person(C.sandBlue, 'kepiFr', C.coral, C.sandBlue, { band: C.coral });
  officer.group.position.set(-3.0, 0.1, 1.75);
  officer.group.rotation.y = Math.PI - 0.6;
  const lantern = inHand(officer, new Group(), 'left');
  put(lantern, box(0.16, 0.22, 0.16, glowMat('#ffd890')), 0, -0.1, 0);
  const lanternLight = new PointLight('#ffcf80', 3, 6, 1.5);
  officer.left.add(lanternLight);
  lanternLight.position.set(-0.07, -0.6, 0.1);
  scene.add(officer.group);
  const cafeFolk = [[5.0, 5.6, C.white, 'hair'], [6.9, 5.7, C.coral, 'hair'], [8.4, 5.5, C.darkBluishGray, 'flatcap']].map(([x, z, c, h]) => {
    const f = person(c as string, h as Hat, C.darkBluishGray, C.mediumNougat, { skirt: h === 'hair' ? C.darkBluishGray : undefined });
    f.group.position.set(x as number, 0, z as number);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  // The column of taxis.
  const cabs = Array.from({ length: 8 }, (_, k) => {
    const c = taxi(k % 3 === 1 ? C.coral : C.sandBlue);
    scene.add(c.group);
    seatIn(c.group, person(C.darkBluishGray, 'flatcap', C.darkBluishGray, C.darkBluishGray), c.seats[0]).right.rotation.x = -1.2;
    const riders = [1, 2, 3, 4, 5].map((s) => seatIn(c.group, person(C.sandBlue, 'kepiFr', C.coral, C.sandBlue, { band: C.coral }), c.seats[s]));
    return { c, k, riders, light: k === 1 ? new PointLight('#ffe2a0', 4, 9, 1.5) : null };
  });
  for (const { c, light: l } of cabs) if (l) {
    l.position.set(2.2, 1.0, 0);
    c.group.add(l);
  }
  const dust = smoke(300, '#c9b08a', 1.6);
  scene.add(dust.points);
  const guns = flashes(scene, 6, '#ffb060', 0.4, 0);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cabX = (k: number, t: number) => -10 - k * 5.2 + t * 3.0;
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      const dusk = smooth(0, DUR, t);
      setSky(dusk);
      lit.sun.intensity = 1.6 - 0.9 * dusk;
      lit.hemi.intensity = 0.9 - 0.3 * dusk;
      for (const { c, k, riders } of cabs) {
        const x = cabX(k, t);
        c.group.position.set(x, 0.1 + Math.abs(Math.sin(t * 7 + k)) * 0.02, -0.75);
        for (const w of c.wheels) w.rotation.z = -x / 0.38;
        for (const [i, r] of riders.entries()) r.right.rotation.x = i === 0 && k % 2 ? -2.6 + Math.sin(t * 8 + k) * 0.3 : -0.4;
        if (Math.random() < 0.25) dust.emit(new Vector3(x - 1.8, 0.3, -0.75), 1, new Vector3(-1.2, 0.3, 0), 0.6);
      }
      dust.update(dt, 3);
      // The guns on the horizon to the east.
      if (Math.random() < 0.06) guns.fire(new Vector3(140, 1 + Math.random() * 1.5, -60 + Math.random() * 80), 1 + Math.random());
      guns.update(dt);
      // The waiting men wave their kepis at the passing cabs; the officer swings his lantern on.
      for (const [k, f] of waiting.entries()) {
        f.left.rotation.x = k % 3 ? -0.2 : -2.6 + Math.sin(t * 7 + k) * 0.35;
        f.group.rotation.y = Math.PI + 0.3 - 0.3 * Math.sin(t * 0.6 + k);
      }
      officer.left.rotation.x = -1.2 + Math.sin(t * 2.4) * 0.6;
      officer.right.rotation.x = -1.8 + Math.sin(t * 2.4 + 1) * 0.3;
      officer.right.rotation.z = 0.5;
      for (const [k, f] of cafeFolk.entries()) f.right.rotation.x = -2.6 + Math.sin(t * 6 + k) * 0.35;
      const c = smooth(0, DUR, t);
      camera.position.set(-16 + 12 * c, 3.0 + 1.0 * c, 13 - 1.5 * c);
      camera.lookAt(-4 + 14 * c, 1.4, -1.5);
    },
  };
}

// =================================================== the Christmas truce

/**
 * The Western Front on Christmas 1914: two trench lines in the snow, the
 * German parapet lined with candles and little trees; the men climb out,
 * meet in no man's land, shake hands and swap gifts, and a football gets
 * kicked about under the moon.
 */
function christmasTruce(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#141c38', '#3a4670', 40, 160);
  light(scene, '#a8b6e8', '#5a5a6a', 1.45, 1.3, [-25, 40, 30], '#d0dcff');
  const snowC = C.white;
  // The ground: no man's land between two trenches, the earth behind each.
  const G = 0.9;
  for (const [z0, z1] of [[-7, 7], [8.4, 30], [-30, -8.4]]) put(scene, slab(140, z1 - z0, G, snowC), 0, 0, (z0 + z1) / 2);
  for (const z of [7.7, -7.7]) put(scene, slab(140, 1.4, 0.1, C.mediumNougat), 0, 0, z);
  // Parapets of sandbags, snow on top; ladders; duckboards.
  for (const s of [1, -1]) {
    const bags = put(scene, sandbags(140, 2, C.tan), 0, G, s * 7.15);
    void bags;
    put(scene, box(140, 0.06, 0.4, snowC), 0, G + 0.46, s * 7.15);
    put(scene, slab(140, 0.6, 0.08, C.mediumNougat), 0, 0.1, s * 7.9);
  }
  // Craters, stakes and wire pulled aside in no man's land.
  for (const [x, z, r] of [[-12.5, 2.6, 1.1], [12.5, -2.6, 1.3], [16, 3, 0.9], [-17, -3, 1.2]]) put(scene, crater(r, C.white), x, G, z);
  for (const [x, z, l] of [[-15.5, 4.6, 6], [14.5, 4.4, 6], [-15.5, -4.6, 6], [14.5, -4.8, 6]]) put(scene, wire(l), x, G, z);
  // A shattered tree or two, and a ruined farm far off.
  for (const [x, z] of [[-22, -12], [20, -14], [26, 12]]) {
    put(scene, cyl(0.2, 3, C.mediumNougat, 8), x, G + 1.5, z);
    put(scene, box(1.4, 0.12, 0.12, C.mediumNougat), x + 0.4, G + 2.4, z).rotation.z = 0.6;
  }
  put(scene, house(10, 8, 9, C.lightBluishGray, C.white, false), 4, G, -24);
  // The German parapet: little Christmas trees with candles, paper lanterns.
  const flameM = glowMat('#ffd890');
  const candles: Mesh[] = [];
  for (let k = 0; k < 9; k++) {
    const x = -20 + k * 5;
    const tr = put(scene, new Group(), x, G + 0.46, -7.15);
    for (let i = 0; i < 3; i++) put(tr, brick(3 - i, 3 - i, 2, C.sandGreen), 0, i * 0.3);
    put(tr, cyl(0.06, 0.15, C.yellow, 6), 0, 0.95);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + k;
      candles.push(put(tr, mesh(new SphereGeometry(0.05, 6, 6), flameM), Math.cos(a) * 0.38, 0.4, Math.sin(a) * 0.38));
    }
    if (k % 2 === 0) {
      const l = new PointLight('#ffcc80', 4, 7, 1.5);
      l.position.set(0, 0.7, 0.6);
      tr.add(l);
    }
  }
  // Candles along the British parapet too.
  for (let k = 0; k < 14; k++) candles.push(put(scene, mesh(new SphereGeometry(0.05, 6, 6), flameM), -24 + k * 3.7, G + 0.56, 7.15));
  // Men still in each trench, looking over.
  const watchers: Fig[] = [];
  for (let k = 0; k < 14; k++) {
    const brit = k % 2 === 0;
    const f = brit ? person(KHAKI, 'cap', KHAKI, KHAKI) : person(FIELD_GREY, 'feld', FIELD_GREY, FIELD_GREY, { band: C.coral });
    const s = brit ? 1 : -1;
    // (The British ones off to the sides, clear of the camera's view down into their trench.)
    f.group.position.set(brit ? (k < 7 ? -16 - k : 12 + k - 7) : -15 + Math.floor(k / 2) * 4.6 + 2.2, 0.1, s * 7.8);
    f.group.rotation.y = brit ? Math.PI : 0;
    f.left.rotation.x = f.right.rotation.x = -0.9;
    scene.add(f.group);
    watchers.push(f);
  }
  // The meetings in no man's land: pairs walking out to shake hands and swap gifts.
  const pairs = [[-9.4, 0.0], [-6.8, 0.5], [-4.3, -0.3], [7.4, 0.4], [9.9, -0.2]].map(([x, zc], k) => {
    const brit = rifle(person(KHAKI, 'cap', KHAKI, KHAKI));
    brit.right.children[brit.right.children.length - 1].visible = false;
    const ger = person(FIELD_GREY, k % 2 ? 'pickel' : 'feld', FIELD_GREY, k % 2 ? C.mediumNougat : FIELD_GREY, { band: C.coral });
    scene.add(brit.group, ger.group);
    const gift = put(scene, box(0.22, 0.16, 0.18, k % 2 ? C.coral : C.brightLightOrange), 0, -10, 0);
    return { brit, ger, x, zc, k, gift };
  });
  // The football, and four men kicking it about.
  const players = [[0.2, 2.4], [-1.6, -0.2], [3.4, 0.4], [1.6, -1.6]].map(([x, z], k) => {
    const f = k % 2 ? person(FIELD_GREY, 'feld', FIELD_GREY, FIELD_GREY, { band: C.coral }) : person(KHAKI, k ? null : 'cap', KHAKI, C.mediumNougat);
    f.group.position.set(x, G, z);
    scene.add(f.group);
    return f;
  });
  const ball = put(scene, mesh(new SphereGeometry(0.19, 14, 10), plastic(C.white)), 0, 0, 0);
  // A soldier with a mouth-organ and another with a lantern, singing.
  const singers = [[2, -4.0, 0.3], [4.6, -4.4, -0.3]].map(([x, z, r], k) => {
    const f = person(FIELD_GREY, 'feld', FIELD_GREY, FIELD_GREY, { band: C.coral });
    f.group.position.set(x, G, z);
    f.group.rotation.y = r;
    if (k) {
      const lt = inHand(f, new Group());
      put(lt, box(0.16, 0.22, 0.16, flameM), 0, -0.1, 0);
      const l = new PointLight('#ffcc80', 3, 6, 1.5);
      l.position.set(0.07, -0.6, 0.1);
      f.right.add(l);
    } else inHand(f, box(0.2, 0.06, 0.06, C.lightBluishGray));
    scene.add(f.group);
    return f;
  });
  const falling = snowfall(scene, 700, 60, 14, 30, new Vector3(0, 0, 0), 0.14, 0.8);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  // The ball's flight: a kick from one player to the next every 1.3 s, an arc and a bounce.
  const order = [0, 1, 2, 3, 0, 2, 1, 3];
  const feet = (k: number) => players[k].group.position.clone().add(new Vector3(0, 0.17, 0));
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      falling(t, dt);
      for (const [i, cnd] of candles.entries()) cnd.scale.setScalar(0.8 + 0.3 * Math.sin(t * 13 + i * 2.1));
      for (const [k, f] of watchers.entries()) f.group.position.y = 0.1 + Math.max(0, Math.sin(t * 0.8 + k)) * 0.15;
      for (const { brit, ger, x, zc, k, gift } of pairs) {
        // Out over the parapets, across the snow, to meet in the middle.
        const go = Math.max(0, t - 0.3 - k * 0.35);
        const bz = Math.max(zc + 0.45, 6.4 - go * 1.6);
        const gz = Math.min(zc - 0.45, -6.4 + go * 1.6);
        const bWalking = bz > zc + 0.46;
        const gWalking = gz < zc - 0.46;
        brit.group.position.set(x, G, bz);
        ger.group.position.set(x + 0.1, G, gz);
        brit.group.rotation.y = Math.PI;
        ger.group.rotation.y = 0;
        walk(brit, bWalking ? Math.sin(t * 7 + k) * 0.5 : 0);
        walk(ger, gWalking ? Math.sin(t * 7 + k + 1) * 0.5 : 0);
        const met = !bWalking && !gWalking;
        const shake = met ? Math.sin(t * 9) * 0.12 : 0;
        brit.right.rotation.x = met ? -1.3 + shake : bWalking ? -Math.sin(t * 7 + k) * 0.5 : 0;
        ger.right.rotation.x = met ? -1.3 - shake : gWalking ? -Math.sin(t * 7 + k + 1) * 0.5 : 0;
        brit.left.rotation.x = bWalking ? Math.sin(t * 7 + k) * 0.5 : met ? -0.8 : 0;
        ger.left.rotation.x = met ? -0.9 : 0;
        // The gift passes from one to the other.
        if (met) {
          ger.group.updateMatrixWorld();
          gift.position.copy(new Vector3(-0.28, 0.72, 0.38).applyMatrix4(ger.group.matrixWorld));
        } else gift.position.y = -10;
      }
      // The football.
      const leg = 1.25;
      const tb = Math.max(0, t || 0);
      const i = Math.floor(tb / leg);
      const u = (tb % leg) / leg;
      const from = feet(order[i % order.length]);
      const to = feet(order[(i + 1) % order.length]);
      const p = from.clone().lerp(to, u);
      p.y += u < 0.7 ? Math.sin((u / 0.7) * Math.PI) * 1.4 : Math.sin(((u - 0.7) / 0.3) * Math.PI) * 0.25;
      ball.position.copy(p);
      ball.rotation.x += dt * 8;
      for (const [k, f] of players.entries()) {
        // Face the ball; the kicker swings a leg as it leaves him.
        const d = ball.position.clone().sub(f.group.position);
        f.group.rotation.y = Math.atan2(d.x, d.z);
        const kicking = order[i % order.length] === k && u < 0.25 ? Math.sin((u / 0.25) * Math.PI) : 0;
        const legs = f.group.children.slice(0, 2);
        legs[1].rotation.x = -1.0 * kicking;
        f.left.rotation.x = 0.5 * kicking - 0.2;
        f.right.rotation.x = -0.6 * kicking;
      }
      for (const [k, f] of singers.entries()) {
        f.right.rotation.x = k ? -1.2 + Math.sin(t * 2) * 0.15 : -2.2;
        f.left.rotation.x = k ? -0.2 : -2.2;
        f.group.position.y = G + Math.abs(Math.sin(t * 3 + k)) * 0.04;
      }
      const c = smooth(0, DUR, t);
      camera.position.set(-9 + 8 * c, 3.4 - 0.4 * c, 10.5 - 2.5 * c);
      camera.lookAt(-3 + 4 * c, 1.5, -2);
    },
  };
}

// ============================================================= Gallipoli

/** A ship's whaler, bow toward +X: a brick hull, thwarts, oars that pull; soldiers seated, two sailors rowing. */
function whaler(troop: () => Fig) {
  const g = new Group();
  const h = hull(10, 4, [{ plates: 3, color: C.white }, { plates: 1, color: C.mediumNougat, studs: false }], 2, -0.25);
  g.add(h.group);
  const troops: Fig[] = [];
  for (let k = 0; k < 6; k++) {
    const f = troop();
    f.group.position.set(1.0 - Math.floor(k / 2) * 0.75, h.top - 0.05, k % 2 ? 0.3 : -0.3);
    sit(f);
    f.group.rotation.y = Math.PI / 2;
    g.add(f.group);
    troops.push(f);
  }
  const oars: Group[] = [];
  const rowers: Fig[] = [];
  for (const s of [-1, 1]) {
    const r = person(C.white, 'cap', C.sandBlue, C.white);
    r.group.position.set(-1.35, h.top - 0.05, s * 0.3);
    sit(r);
    r.group.rotation.y = -Math.PI / 2; // rowers face aft
    g.add(r.group);
    rowers.push(r);
    const oar = put(g, new Group(), -1.35, h.top + 0.2, s * 0.78);
    put(oar, box(0.05, 0.05, 2.0, C.mediumNougat), 0, 0, s * 0.8);
    put(oar, box(0.25, 0.03, 0.4, C.mediumNougat), 0, 0, s * 1.8);
    oars.push(oar);
  }
  return { group: g, troops, oars, rowers, top: h.top };
}

/** A steam pinnace, bow toward +X: a grey hull, a funnel, a coxswain at the wheel. */
function pinnace() {
  const g = new Group();
  const h = hull(12, 4, [{ plates: 3, color: C.darkBluishGray }, { plates: 1, color: C.tan, studs: true }], 2, -0.25);
  g.add(h.group);
  put(g, brick(3, 3, 3, C.white), -0.4, h.top);
  put(g, cyl(0.2, 1.1, C.tan, 12), 0.6, h.top + 0.55);
  put(g, cyl(0.22, 0.12, C.darkBluishGray, 12), 0.6, h.top + 1.12);
  const cox = person(C.white, 'cap', C.sandBlue, C.white);
  put(g, cox.group, -1.6, h.top, 0).rotation.y = Math.PI / 2;
  return { group: g, funnel: new Vector3(0.6, h.top + 1.2, 0) };
}

/**
 * Anzac Cove, dawn on 25 April 1915: steam pinnaces tow strings of boats in
 * toward the narrow beach under the cliffs, cast them off, and the boats are
 * rowed the last stretch; the Australians and New Zealanders jump out, cross
 * the sand and start up the scrubby ridges; warships lie offshore.
 */
function gallipoli(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#56628e', '#E8A888'], ['#8FB4DC', '#FBE3C4'], 60, 260);
  const lit = light(scene, '#c8d0f0', '#6a5a4a', 0.8, 0.8, [10, 12, 80], '#ffc890');
  const sea = water(360, '#3f7f9a', 0.12, 60, true);
  scene.add(sea.mesh);
  // The beach and the cliffs: terraces of sandy bricks, scrub on the ledges, the Sphinx on top.
  put(scene, slab(200, 6, 0.3, C.tan), 0, -0.1, -3);
  const STEP = 1.1;
  const RISE = 1.15;
  const ledge = (z: number) => (z > -6 ? 0.2 : 0.2 + Math.min(9, Math.floor((-6 - z) / STEP) + 1) * RISE);
  for (let k = 0; k < 9; k++) {
    const front = -6 - k * STEP;
    // In stretches, the outer ones stepped a little in and out, so the cliff reads as crags, not stripes.
    for (let sgi = -4; sgi <= 4; sgi++) {
      const jz = sgi === 0 ? 0 : Math.sin(sgi * 2.7 + k * 1.9) * 0.45;
      const jh = sgi === 0 ? 0 : Math.max(0, Math.sin(sgi * 1.3 + k * 2.3)) * 0.5;
      put(scene, slab(25, 40, 0.2 + (k + 1) * RISE + jh, k < 3 ? C.tan : k < 6 ? C.mediumNougat : C.sandGreen), sgi * 25, 0, front - 20 + jz);
    }
    for (let i = 0; i < 16; i++) {
      const x = -60 + ((i * 37 + k * 13) % 120);
      if (Math.abs(x) < 13 && k < 7) continue; // the gully the men climb, clear of scrub and rock
      // Scrub, and crags of rock standing proud of the terraces.
      if (i % 3 === 0) put(scene, brick(3 + (i % 4), 2, 3 + ((i + k) % 3) * 3, k < 4 ? C.lightNougat : C.tan), x, ledge(front - 0.6), front - 1.0);
      else put(scene, brick(2, 1 + (i % 2), 2, i % 2 ? C.sandGreen : C.yellowishGreen), x, ledge(front - 0.6), front - 0.7);
    }
  }
  const sphinx = put(scene, new Group(), 16, ledge(-15.5), -16.5);
  put(sphinx, brick(4, 4, 18, C.tan, false), 0, 0);
  put(sphinx, brick(3, 3, 10, C.lightNougat), 0.2, 2.88);
  // Stores already ashore: crates and a flag on the sand.
  // Offshore: battleships and a transport, firing on the heights.
  const ships = [[-27, 25, 0.0], [-36, 70, 0.0], [6, 84, 0.0]].map(([x, z, r]) => {
    const s = dreadnought(C.lightBluishGray, { funnels: 2, ensign: 'uk' });
    s.group.position.set(x, 0, z);
    s.group.rotation.y = r;
    for (const tu of s.turrets) tu.rotation.y = tu.rotation.y ? Math.PI / 2 + 0.4 : Math.PI / 2 - 0.4;
    scene.add(s.group);
    return s;
  });
  const transport = hull(56, 10, [{ plates: 2, color: C.coral }, { plates: 8, color: C.darkBluishGray }, { plates: 1, color: C.tan, studs: true }], 4, -0.32);
  put(transport.group, brick(10, 8, 9, C.white), 0, transport.top);
  put(transport.group, cyl(0.6, 3, C.darkBluishGray, 12), -1, transport.top + 3);
  put(scene, transport.group, -14, 0, 100);
  // The boats, cast off from their tows, rowed the last stretch: six abreast, alternate ones a
  // length astern so that neighbouring oars, pulling together, never meet.
  const troop = () => {
    const f = rifle(person(KHAKI, 'slouch', KHAKI, KHAKI, { band: C.mediumNougat }));
    pack(f, C.tan);
    return f;
  };
  const boats = [-10, -6, -2, 2, 6, 10].map((x, k) => {
    const w = whaler(troop);
    w.group.rotation.y = Math.PI / 2;
    scene.add(w.group);
    return { w, x, k, z0: 12 + (k % 2) * 2.4 };
  });
  // The steam pinnaces that towed them in, heading back out to the ships for the next wave.
  const pinnaces = [-11, -4, 3, 10].map((x, k) => {
    const p = pinnace();
    scene.add(p.group);
    return { p, x, k };
  });
  const gunFlash = flashes(scene, 6, '#ffd27a', 0.9, 60);
  const fumes = smoke(600, '#5a5c60', 1.6);
  const dust = smoke(300, '#c9b08a', 3.0);
  const splash = spray(500, '#ffffff', 0.2);
  const pinSmoke = smoke(240, '#8a8c90', 0.8);
  scene.add(fumes.points, dust.points, splash.points, pinSmoke.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      const dawn = smooth(0, DUR * 0.8, t);
      setSky(dawn);
      lit.sun.intensity = 0.8 + 1.2 * dawn;
      lit.hemi.intensity = 0.8 + 0.3 * dawn;
      sea.update(t);
      for (const [k, s] of ships.entries()) {
        s.group.position.y = sea.height(s.group.position.x, s.group.position.z, t) * 0.3;
        if (Math.floor((t + k * 0.9) / 2.6) !== Math.floor((t + k * 0.9 - dt) / 2.6)) {
          s.group.updateMatrixWorld();
          for (const tu of s.turrets.slice(0, 2)) {
            const at = new Vector3(3.6, 0.3, 0).applyMatrix4(tu.matrixWorld);
            gunFlash.fire(at, 1.3);
            fumes.emit(at, 6, new Vector3(0.4, 0.6, -0.8), 1.0);
          }
          // The shells land high on the ridges, far above the beach.
          dust.emit(new Vector3(-30 + Math.random() * 60, 9.5, -24 - Math.random() * 6), 10, new Vector3(0.4, 1.4, 0), 2.4);
        }
        for (const f of s.funnels) if (Math.random() < 0.3) fumes.emit(f.clone().applyMatrix4(s.group.matrixWorld), 1, new Vector3(-0.8, 0.8, 0), 0.3);
      }
      gunFlash.update(dt);
      for (const { p, x, k } of pinnaces) {
        sailPath(p.group, (u) => new Vector3(x + Math.sin(u * 0.3 + k) * 0.8, 0, 21 + k * 1.5 + u * 2.6), t);
        p.group.position.y = sea.height(p.group.position.x, p.group.position.z, t) * 0.5 - 0.1;
        p.group.updateMatrixWorld();
        if (Math.random() < 0.3) pinSmoke.emit(p.funnel.clone().applyMatrix4(p.group.matrixWorld), 1, new Vector3(0, 0.7, 0.4), 0.15);
        if (Math.random() < 0.3) splash.burst(new Vector3(0, 0.1, 0).add(p.group.position).add(new Vector3(0, 0, -2.4)), 2, 1.4);
      }
      for (const { w, x, k, z0 } of boats) {
        // Rowed in, easing as they ground on the sand (bows at the waterline).
        const stop = 1.3;
        const v = 5.5;
        const z = arrive(z0, stop, v, t);
        const grounded = (2 * (z0 - stop)) / v;
        w.group.position.set(x, sea.height(x, z, t) * 0.5 - 0.05, z);
        w.group.rotation.z = Math.sin(t * 1.5 + k) * 0.03;
        const rowing = t < grounded - 0.2;
        for (const [sd, oar] of w.oars.entries()) {
          const a = rowing ? Math.sin(t * 5) : 0;
          // Once aground the oars are shipped: swung in to lie along the gunwales.
          const ship = smooth(grounded - 0.2, grounded + 0.4, t);
          oar.rotation.y = (sd ? -1 : 1) * (a * 0.5 * (1 - ship) - 1.45 * ship);
          oar.rotation.x = (sd ? -1 : 1) * (0.15 + 0.12 * Math.cos(t * 5)) * (1 - ship);
          w.rowers[sd].left.rotation.x = w.rowers[sd].right.rotation.x = -1.4 + a * 0.4;
        }
        if (rowing && Math.random() < 0.25) splash.burst(new Vector3(x, 0.2, z - 1.8), 2, 1.6);
        // Over the bow once grounded, across the sand and up the gully.
        const out = t - (grounded + 0.1);
        for (const [j, f] of w.troops.entries()) {
          const go = out - j * 0.2;
          if (go <= 0) continue;
          if (f.group.parent === w.group) {
            w.group.remove(f.group);
            scene.add(f.group);
            for (const leg of f.group.children.slice(0, 2)) {
              leg.rotation.x = 0;
              leg.position.set(leg.position.x, 0.26, 0);
            }
            f.group.rotation.y = Math.PI;
          }
          const sx = x + (j % 2 ? 0.3 : -0.3);
          const fz = z - (1.0 - Math.floor(j / 2) * 0.75) - go * 2.0;
          const yA = ledge(fz);
          const yB = ledge(fz - 0.3);
          const y = fz > -0.2 ? Math.max(0.2, sea.height(sx, fz, t) * 0.4 - 0.2) : yA + (yB - yA) * clamp01((((-6 - fz) % STEP) + STEP) % STEP / 0.3 - (STEP - 0.3) / 0.3);
          const aboard = fz > z - 2.0;
          f.group.position.set(sx, aboard ? w.group.position.y + w.top - 0.05 : y, fz);
          const stride = Math.sin(go * 9 + j) * 0.6;
          walk(f, stride);
          f.left.rotation.x = stride;
          f.right.rotation.x = -1.0;
        }
      }
      pinSmoke.update(dt, 3);
      fumes.update(dt, 5);
      dust.update(dt, 4);
      splash.update(dt, 0);
      const c = smooth(0, DUR, t);
      const d = smooth(0, 6.5, t);
      camera.position.set(-6 + 4 * d, 9 - 3.5 * d, 40 - 21 * d);
      const pan = smooth(0.5, 4.5, t);
      camera.lookAt(-11 + 13 * pan, 2 + 1.6 * c, 8 - 13 * pan);
    },
  };
}

// =============================================================== Jutland

/**
 * The North Sea off Jutland, 31 May 1916: the British battle line steams
 * through the haze and turns in succession toward the High Seas Fleet; both
 * lines fire, shells throw up columns of water between them, destroyers dash
 * ahead, funnel smoke streams astern; as the light goes, searchlights sweep.
 */
function jutland(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#3E4870', '#D0A07A'], ['#262E58', '#8A6A78'], 70, 300);
  const lit = light(scene, '#b8c0e0', '#4a5a6a', 1.1, 1.5, [-50, 30, 60], '#ffd0a0');
  const sea = water(500, LEGO.sandBlue, 0.2, 70, true);
  scene.add(sea.mesh);
  // The track of the British line: straight, then a turn in succession to port.
  const R = 60;
  const sT = 40;
  const track = (s: number): Vector3 => {
    if (s < sT) return new Vector3(-40 + s, 0, 0);
    const phi = Math.min(0.75, (s - sT) / R);
    const p = new Vector3(-40 + sT + R * Math.sin(phi), 0, -R + R * Math.cos(phi));
    const extra = Math.max(0, s - sT - 0.75 * R);
    return p.add(new Vector3(Math.cos(0.75), 0, -Math.sin(0.75)).multiplyScalar(extra));
  };
  const V = 4.0;
  const british = Array.from({ length: 5 }, (_, k) => {
    const s = dreadnought(C.lightBluishGray, { funnels: k % 2 ? 3 : 2, ensign: 'uk' });
    for (const tu of s.turrets) tu.rotation.y = tu.rotation.y ? Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25;
    scene.add(s.group);
    return { s, k };
  });
  const germans = Array.from({ length: 4 }, (_, k) => {
    const s = dreadnought(C.darkBluishGray, { funnels: 2, ensign: 'de' });
    for (const tu of s.turrets) tu.rotation.y = tu.rotation.y ? -Math.PI / 2 - 0.25 : -Math.PI / 2 + 0.25;
    s.group.scale.setScalar(0.95);
    scene.add(s.group);
    // Searchlight beams, for the dusk.
    const beam = new Mesh(
      new ConeGeometry(2.5, 60, 20, 1, true),
      new MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })
    );
    beam.geometry.translate(0, -30, 0);
    const pivot = new Group();
    pivot.position.copy(s.lamp);
    pivot.add(beam);
    s.group.add(pivot);
    return { s, k, pivot, beam };
  });
  // Destroyers dashing out ahead, between the lines.
  const destroyers = Array.from({ length: 3 }, (_, k) => {
    const h = hull(30, 6, [{ plates: 2, color: C.coral }, { plates: 4, color: C.lightBluishGray }, { plates: 1, color: C.darkBluishGray, studs: true }], 2, -0.3);
    put(h.group, brick(3, 4, 6, C.lightBluishGray), 2.8, h.top);
    for (const x of [0.6, -0.6, -1.8]) put(h.group, cyl(0.3, 1.6, C.lightBluishGray, 10), x, h.top + 0.8);
    scene.add(h.group);
    return { g: h.group, k, funnels: [0.6, -0.6, -1.8].map((x) => new Vector3(x, h.top + 1.7, 0)) };
  });
  const fumes = smoke(1400, '#3a3c40', 3.0);
  const gunSmoke = smoke(600, '#d8d8d8', 3.0);
  const columns = spray(1500, '#ffffff', 0.5);
  const guns = flashes(scene, 10, '#ffd27a', 0.8, 80);
  scene.add(fumes.points, gunSmoke.points, columns.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  const tmp = new Vector3();
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      const dusk = smooth(0, DUR, t);
      setSky(dusk);
      lit.sun.intensity = 1.5 - 0.6 * dusk;
      lit.hemi.intensity = 1.1 - 0.3 * dusk;
      sea.update(t);
      const lead = 26 + V * t;
      for (const { s, k } of british) {
        const sp = lead - k * 30;
        sailPath(s.group, (u) => track(lead - k * 30 + V * (u - t)), t);
        s.group.position.y = sea.height(s.group.position.x, s.group.position.z, t) * 0.25;
        s.group.rotation.x = Math.sin(t * 0.8 + k) * 0.015;
        s.group.updateMatrixWorld();
        for (const f of s.funnels) if (Math.random() < 0.18) fumes.emit(tmp.copy(f).applyMatrix4(s.group.matrixWorld), 1, new Vector3(-1.5, 1.0, 0.3), 0.5);
        if (Math.floor((t + k * 0.7) / 2.2) !== Math.floor((t + k * 0.7 - dt) / 2.2)) {
          for (const tu of s.turrets.slice(0, 3)) {
            const at = new Vector3(3.4, 0.3, 0).applyMatrix4(tu.matrixWorld);
            guns.fire(at, 1.2);
            gunSmoke.emit(at, 5, new Vector3(0.4, 0.5, -1.0), 1.2);
          }
        }
        void sp;
      }
      for (const { s, k, pivot, beam } of germans) {
        const gx = -30 + k * 32 + V * 0.9 * t;
        s.group.position.set(gx, sea.height(gx, -95, t) * 0.25, -95 + k * 4);
        s.group.rotation.y = 0.12;
        s.group.updateMatrixWorld();
        for (const f of s.funnels) if (Math.random() < 0.12) fumes.emit(tmp.copy(f).multiplyScalar(0.95).applyMatrix4(s.group.matrixWorld), 1, new Vector3(-1.5, 1.0, 0.3), 0.5);
        if (Math.floor((t + k * 0.9 + 1.1) / 2.4) !== Math.floor((t + k * 0.9 + 1.1 - dt) / 2.4)) {
          for (const tu of s.turrets.slice(0, 3)) guns.fire(new Vector3(3.4, 0.3, 0).applyMatrix4(tu.matrixWorld), 1.2);
          // Their salvo falls short or over - columns of water well clear of the British ships.
          const target = british[(k + Math.floor(t)) % british.length].s.group.position;
          for (let i = 0; i < 3; i++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            columns.burst(new Vector3(target.x + (Math.random() - 0.5) * 16, 0.2, target.z + side * (8 + Math.random() * 8)), 60, 9);
          }
        }
        pivot.rotation.set(0, 0, 0);
        pivot.rotation.x = -1.35 + Math.sin(t * 0.7 + k) * 0.1;
        pivot.rotation.y = Math.sin(t * 0.5 + k * 1.3) * 0.6;
        (beam.material as MeshBasicMaterial).opacity = 0.18 * smooth(0, 2.5, t);
      }
      for (const d of destroyers) {
        const p = (u: number) => new Vector3(-60 + d.k * 12 + u * 9, 0, -30 - d.k * 7 - Math.sin(u * 0.4 + d.k) * 3);
        sailPath(d.g, p, t);
        d.g.position.y = sea.height(d.g.position.x, d.g.position.z, t) * 0.3;
        d.g.updateMatrixWorld();
        for (const f of d.funnels) if (Math.random() < 0.35) fumes.emit(tmp.copy(f).applyMatrix4(d.g.matrixWorld), 1, new Vector3(-1.5, 0.8, 0), 0.3);
        if (Math.random() < 0.5) columns.burst(new Vector3(4.6, 0.1, 0).applyMatrix4(d.g.matrixWorld), 3, 2);
      }
      fumes.update(dt, 5);
      gunSmoke.update(dt, 4);
      columns.update(dt, 0);
      guns.update(dt);
      const c = smooth(0, DUR, t);
      const lp = track(lead - 45);
      camera.position.set(lp.x - 34 + 10 * c, 13 - 2 * c, lp.z + 40 - 6 * c);
      camera.lookAt(lp.x + 14, 2, lp.z - 30);
    },
  };
}

// ============================================================= the Somme

/**
 * The British line on the Somme, 7:30 a.m. on 1 July 1916: the barrage lifts
 * onto the far ridge, a mine goes up in a great column of earth, the officer
 * blows his whistle, and the men climb the ladders out of the trench and walk
 * forward in lines, through the gaps in the wire, into the morning mist.
 */
function somme(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FBCD8', '#E8E2D4', 14, 95);
  light(scene, '#eef0f4', '#6a6050', 1.1, 1.7, [20, 25, 60], '#fff0d8');
  const G = 1.4;
  const earth = C.mediumNougat;
  // No man's land and the ground behind; the trench between, its floor duckboarded.
  put(scene, slab(160, 120, G, C.yellowishGreen), 0, 0, -1.2 - 60);
  put(scene, slab(160, 40, G, C.yellowishGreen), 0, 0, 1.6 + 20);
  put(scene, slab(160, 2.8, 0.05, earth), 0, 0, 0.2);
  put(scene, slab(160, 0.7, 0.1, C.tan), 0, 0.05, 0.3);
  put(scene, box(160, G, 0.1, earth), 0, G / 2, -1.15);
  put(scene, sandbags(160, 2, C.tan), 0, G, -1.0);
  put(scene, sandbags(160, 1, C.tan), 0, G, 1.75);
  // Shell-churned ground with craters, scattered stakes; wire belts with gaps cut for each ladder lane.
  const lanes = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5];
  for (const [x, z, r] of [[-11, -14, 1.2], [3, -18, 1.4], [12, -12, 1.0], [-3, -24, 1.6], [9, -26, 1.3], [-14, -22, 1.1]]) put(scene, crater(r, earth), x, G, z);
  const gaps = [...lanes, 0].sort((a, b) => a - b); // the ladder lanes, and a gap for the officer
  for (let k = 0; k < gaps.length + 1; k++) {
    const a = k === 0 ? -20 : gaps[k - 1] + 0.9;
    const b = k === gaps.length ? 20 : gaps[k] - 0.9;
    if (b - a > 0.4) put(scene, wire(b - a), (a + b) / 2, G, -7);
  }
  scene.add(stalks(380, 60, 40, C.sandGreen, 0.3, new Vector3(0, G, -24), (x, z) => lanes.some((l) => Math.abs(x - l) < 1) && z > -30));
  // The far ridge, under the barrage; a village's ruins on it.
  const r1 = ridge(300, 7, 70, '#9a9a7a', 5);
  r1.position.y = G;
  scene.add(r1);
  // The men: in the trench by their ladders, the officer with his whistle in the middle.
  for (const x of lanes) put(scene, ladder(G + 0.4), x, 0.05, -0.85);
  const men: { f: Fig; lane: number; k: number; start: number; x: number; z0: number }[] = [];
  for (const [li, x] of lanes.entries()) {
    for (let k = 0; k < 4; k++) {
      const f = rifle(person(KHAKI, 'brodie', KHAKI, C.sandGreen), true);
      pack(f, C.tan);
      // Waiting in file behind the ladder, along the trench.
      const z0 = -0.35 + (k % 2) * 0.45;
      f.group.position.set(x + (k === 0 ? 0 : k * 0.68 - 0.1), 0.1, z0);
      f.group.rotation.y = Math.PI;
      f.right.rotation.x = -0.6;
      scene.add(f.group);
      men.push({ f, lane: li, k, start: 2.1 + li * 0.12 + k * 1.15 + (li % 2) * 0.3, x, z0 });
    }
  }
  const officer = person(KHAKI, 'cap', KHAKI, C.mediumNougat, { band: C.tan });
  officer.group.position.set(0, 0.1, -0.4);
  officer.group.rotation.y = Math.PI;
  const whistle = inHand(officer, box(0.06, 0.12, 0.06, C.lightBluishGray));
  void whistle;
  scene.add(officer.group);
  // Behind the trench: a signaller with his flags, a stretcher of stores, a Lewis gun on the parados.
  const barrage = smoke(900, '#8a8478', 4.0);
  const mine = smoke(500, '#6a5a44', 6.0);
  const puff = smoke(30, '#ffffff', 0.4);
  scene.add(barrage.points, mine.points, puff.points);
  const bangs = flashes(scene, 8, '#ffe0a0', 0.35, 0);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 400);
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      // The barrage, lifting from the near trenches to the ridge as the men go over.
      const bz = -36 - 10 * smooth(0.5, 3, t);
      if (Math.random() < 0.5) {
        const at = new Vector3(-40 + Math.random() * 80, G + 0.5, bz - Math.random() * 6);
        barrage.emit(at, 4, new Vector3(0.3, 1.6, 0), 3);
        if (Math.random() < 0.3) bangs.fire(at.clone().setY(G + 1), 1);
      }
      barrage.update(dt, 5);
      bangs.update(dt);
      // The Hawthorn Ridge mine, away on the left at 7:20.
      if (t > 0.6 && t < 1.8) mine.emit(new Vector3(-34, G, -46), 14, new Vector3(0, 10 * (1.8 - t), 0), 4);
      mine.update(dt, 9);
      // The officer checks his watch, raises the whistle, blows it, then goes up the ladder first.
      const blow = smooth(1.2, 1.6, t);
      officer.right.rotation.x = -2.0 * blow - 0.3 * (1 - blow);
      officer.left.rotation.x = t < 1.2 ? -1.4 : -0.2;
      if (t > 1.6 && t < 2.2 && Math.random() < 0.6) puff.emit(new Vector3(0.12, 1.45, -0.7), 1, new Vector3(0, 0.3, -0.4), 0.05);
      puff.update(dt, 0.6);
      const og = Math.max(0, t - 1.9);
      const oz = -0.4 - Math.min(og, 0.9) * 1.0 - Math.max(0, og - 0.9) * 1.1;
      officer.group.position.set(og > 0 ? 0 : 0, 0.1 + G * smooth(1.9, 2.8, t), oz);
      walk(officer, og > 0.9 ? Math.sin(og * 7) * 0.45 : 0);
      if (og > 0.9) officer.left.rotation.x = -2.4; // waving them on
      // The men follow: to the ladder, up it, over the sandbags and away at a steady walk.
      for (const m of men) {
        const go = t - m.start;
        const f = m.f;
        if (go <= 0) {
          f.right.rotation.x = -0.6;
          continue;
        }
        const toLadder = Math.min(1, go / 0.5);
        const lx = m.x + (f.group.position.x - m.x) * (1 - toLadder);
        const climb = smooth(0.5, 1.4, go);
        const walkOn = Math.max(0, go - 1.4);
        const z = m.z0 + (-0.75 - m.z0) * toLadder - climb * 0.75 - walkOn * 1.05;
        f.group.position.set(lx + (walkOn > 0 ? Math.sin(m.lane * 3 + m.k) * 0.25 * smooth(0, 3, walkOn) : 0), 0.1 + (G - 0.1) * climb, z);
        f.group.rotation.x = climb > 0 && climb < 1 ? -0.3 : 0;
        const stride = walkOn > 0 ? Math.sin(walkOn * 7 + m.k) * 0.45 : climb > 0 && climb < 1 ? Math.sin(go * 12) * 0.4 : 0;
        walk(f, stride);
        f.left.rotation.x = climb > 0 && climb < 1 ? -2.6 : -0.9;
        f.right.rotation.x = -1.0;
      }
      const c = smooth(0, DUR, t);
      camera.position.set(4.2 - 3 * c, 2.7 + 2.8 * smooth(1.5, 7, t), 3.2 + 1.5 * c);
      camera.lookAt(-0.5, 1.4 + 0.4 * c, -12);
    },
  };
}

// =========================================================== Vimy Ridge

/**
 * Vimy Ridge, 5:30 a.m. on Easter Monday 1917: in sleet and half-light the
 * Canadian Corps climbs the long slope in waves, close behind a creeping
 * barrage - a wall of shell-bursts that steps up the ridge ahead of them.
 */
function vimyRidge(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#283050', '#6A7088'], ['#6A7898', '#C8C8D0'], 20, 120);
  const lit = light(scene, '#a0a8c8', '#4a4038', 0.7, 0.5, [-20, 30, 40], '#e8e0ff');
  // The slope: terraces of mud and snow rising to the crest at z = -26.
  const step = 1.6;
  const rise = 0.32;
  const ledge = (z: number) => (z > 0 ? 0 : Math.min(16, Math.floor(-z / step) + 1) * rise);
  put(scene, slab(200, 60, 0.0001 + rise * 0, C.mediumNougat), 0, 0, 30);
  for (let k = 0; k < 16; k++) put(scene, slab(200, 60, (k + 1) * rise, k % 3 === 2 ? C.white : C.mediumNougat), 0, 0, -k * step - 30);
  // Craters, wire and stakes on the slope; the pillbox on the crest.
  for (const [x, z, r] of [[-8, -6, 1.1], [6, -9, 1.3], [-3, -14, 1.0], [10, -16, 1.2], [-12, -18, 1.4], [2, -22, 1.1]]) put(scene, crater(r, C.darkBluishGray), x, ledge(z), z);
  for (const [x, z, l] of [[-12, -4.8, 7], [11, -4.8, 7], [-6, -12.6, 6], [12, -12.6, 6]]) put(scene, wire(l), x, ledge(z), z);
  const pill = put(scene, new Group(), -4, ledge(-27), -27.5);
  put(pill, brick(8, 5, 6, C.lightBluishGray), 0, 0);
  put(pill, box(2, 0.2, 0.06, C.darkBluishGray), 0, 0.7, 1.02);
  // The waves of Canadians.
  const waves: { f: Fig; x: number; z0: number; k: number; t0: number }[] = [];
  for (let w = 0; w < 3; w++) {
    for (let i = 0; i < 10; i++) {
      const f = rifle(person(KHAKI, 'brodie', KHAKI, KHAKI), true);
      pack(f, C.tan);
      f.group.rotation.y = Math.PI;
      scene.add(f.group);
      waves.push({ f, x: -13.5 + i * 3 + (w % 2) * 1.5 + Math.sin(i * 7 + w) * 0.3, z0: 3.5 + w * 4.2, k: i + w * 10, t0: w * 0.6 });
    }
  }
  // An officer with his pistol up, and a piper? No - a Lewis-gun pair, and a signaller with a flag.
  const officer = person(KHAKI, 'brodie', KHAKI, KHAKI);
  officer.group.rotation.y = Math.PI;
  inHand(officer, box(0.05, 0.2, 0.08, C.darkBluishGray));
  scene.add(officer.group);
  const lewis = [0, 1].map(() => {
    const f = person(KHAKI, 'brodie', KHAKI, KHAKI);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  put(lewis[0].group, box(0.12, 0.14, 1.0, C.darkBluishGray), 0.28, 1.15, -0.05); // the Lewis gun on his shoulder
  const barrage = smoke(1600, '#7a7468', 3.4);
  const earthC = smoke(400, '#5a4a38', 2.0);
  scene.add(barrage.points, earthC.points);
  const bangs = flashes(scene, 10, '#ffe0a0', 0.3, 30);
  const sleet = snowfall(scene, 900, 70, 16, 50, new Vector3(0, 0, -6), 0.12, 4.5);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 300);
  const V = 0.95;
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      const day = smooth(0, DUR, t);
      setSky(day);
      lit.sun.intensity = 0.5 + 0.9 * day;
      lit.hemi.intensity = 0.7 + 0.4 * day;
      sleet(t, dt);
      // The barrage line, a steady march up the slope ahead of the first wave.
      const bz = -4.5 - t * V;
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.55) {
          const x = -22 + Math.random() * 44;
          const z = bz - Math.random() * 2.5;
          const at = new Vector3(x, ledge(z) + 0.3, z);
          barrage.emit(at, 3, new Vector3(0.5, 1.4, -0.3), 1.6);
          if (Math.random() < 0.35) {
            bangs.fire(at.clone().setY(at.y + 0.5), 0.8);
            earthC.emit(at, 4, new Vector3(0, 3, 0), 0.6);
          }
        }
      }
      barrage.update(dt, 4.5);
      earthC.update(dt, 1.2);
      bangs.update(dt);
      for (const w of waves) {
        const go = Math.max(0, t - w.t0);
        const z = w.z0 - go * V;
        // Stepping up each terrace: a small lift over the riser.
        const yA = ledge(z);
        const yB = ledge(z - 0.25);
        const y = yA + (yB - yA) * smooth(0, 0.25, ((-z) % step) - (step - 0.25));
        w.f.group.position.set(w.x, y, z);
        const stride = Math.sin(go * 6.5 + w.k) * 0.42;
        walk(w.f, stride);
        w.f.left.rotation.x = stride;
        w.f.right.rotation.x = -1.0;
      }
      const oz = 1.6 - t * V;
      officer.group.position.set(1.2, ledge(oz), oz);
      walk(officer, Math.sin(t * 6.5) * 0.42);
      officer.right.rotation.x = -2.3 + Math.sin(t * 3) * 0.2;
      officer.left.rotation.x = -Math.sin(t * 6.5) * 0.42;
      for (const [k, f] of lewis.entries()) {
        const z = 5.2 - t * V - k * 0.9;
        f.group.position.set(-4.4 + k * 0.2, ledge(z), z);
        walk(f, Math.sin(t * 6.5 + k * 2) * 0.42);
        f.right.rotation.x = -0.9;
      }
      const c = smooth(0, DUR, t);
      camera.position.set(-9 + 6 * c, 3.4 + 1.6 * c, 14 - 8 * c);
      camera.lookAt(1, 1.4 + 2.2 * c, -6 - 6 * c);
    },
  };
}

// ================================================= America enters the war

/** A troopship in dazzle paint, bow toward +X: zigzag patches of grey, white and blue, two funnels, masts and a gangway port. */
function dazzleShip() {
  const g = new Group();
  const cols = [C.white, C.darkBluishGray, C.brightLightBlue, C.sandBlue];
  const slice = 4;
  const n = 16;
  const bowN = 5;
  let y = -0.32;
  for (let layer = 0; layer < 6; layer++) {
    const plates = layer === 0 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * slice * STUD;
      const bow = Math.max(0, (k - (n - 1 - bowN)) / bowN);
      const b = Math.max(2, Math.round(12 * (k === 0 ? 0.85 : 1) * (1 - 0.78 * bow * bow)));
      const c = layer === 0 ? C.coral : cols[(Math.floor((k + layer * 1.5) / 2) + (k % 3 === 0 ? 1 : 0)) % cols.length];
      put(g, brick(slice, b, plates, c, layer === 5), x, y, 0);
    }
    y += plates * PLATE;
  }
  const deck = y;
  put(g, brick(18, 9, 9, C.white), -1, deck);
  put(g, brick(12, 8, 6, C.white), -0.4, deck + 1.44);
  for (const x of [1.4, -2.4]) {
    put(g, cyl(0.7, 3.4, C.darkBluishGray, 14), x, deck + 2.4 + 1.7);
    put(g, cyl(0.72, 0.4, C.darkBluishGray, 14), x, deck + 2.4 + 3.2);
  }
  for (const x of [9, -10]) put(g, cyl(0.08, 9, C.mediumNougat, 8), x, deck + 4.5);
  return { group: g, deck, funnels: [new Vector3(1.4, deck + 5.9, 0), new Vector3(-2.4, deck + 5.9, 0)] };
}

/**
 * The first Americans land in France, June 1917: a troopship in dazzle
 * paint lies at the quay at Saint-Nazaire; doughboys in campaign hats come
 * down the gangway and form up, while a column marches off along the quay
 * behind its band and the Stars and Stripes, and the town turns out to cheer.
 */
function americaArrives(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#7FB0E0', '#F2F0E6', 60, 240);
  light(scene, '#fff6e8', '#6a7a8a', 1.1, 2.0, [-30, 45, 30]);
  const sea = water(300, LEGO.sandBlue, 0.06, 50, true);
  sea.mesh.position.set(0, -0.2, 130);
  scene.add(sea.mesh);
  const Q = 0.6;
  put(scene, slab(240, 60, Q, C.lightBluishGray), 0, -0.2, -28);
  put(scene, box(240, 0.2, 0.3, C.white), 0, Q - 0.1, 1.9);
  // Bollards, a crane, warehouses, bunting.
  for (let x = -30; x <= 30; x += 6) put(scene, cyl(0.18, 0.4, C.darkBluishGray, 10), x, Q + 0.0, 1.5);
  const crane = put(scene, new Group(), 17, Q - 0.2, -1.4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(crane, box(0.2, 4, 0.2, C.coral), x, 2, z);
  put(crane, brick(6, 6, 4, C.coral), 0, 4);
  const jib = put(crane, new Group(), 0, 4.8, 0);
  put(jib, box(9, 0.3, 0.3, C.coral), 3.2, 0.4, 0).rotation.z = 0.35;
  for (let k = 0; k < 6; k++) put(scene, house(12, 10, 18, [C.tan, C.lightNougat, C.white][k % 3], C.darkBluishGray, true), -40 + k * 12.6, Q - 0.2, -15);
  // Bunting: little flags strung between poles above the crowd.
  const bunting = new Group();
  scene.add(bunting);
  for (let k = 0; k < 60; k++) {
    const x = -28 + k * 0.9;
    const yy = Q + 3.8 - Math.sin(((k % 10) / 10) * Math.PI) * 0.5;
    put(bunting, mesh(new ConeGeometry(0.15, 0.32, 3), plastic([C.coral, C.white, C.sandBlue][k % 3])), x, yy, -6.2).rotation.z = Math.PI;
  }
  for (let x = -28; x <= 26; x += 9) put(scene, cyl(0.06, 4, C.white, 8), x, Q - 0.2 + 2, -6.2);
  // The ship at the quay, and her gangway.
  const ship = dazzleShip();
  ship.group.position.set(2, 0, 8.4);
  scene.add(ship.group);
  // The gangway, from the quay's edge up to the ship's deck.
  const gx = -7.0; // aft of the superstructure
  const G0 = new Vector3(gx, 0.42, 1.4);
  const G1 = new Vector3(gx, ship.deck + 0.02, 6.6);
  const gLen = G0.distanceTo(G1);
  const gTilt = -Math.atan2(G1.y - G0.y, G1.z - G0.z);
  const gMid = G0.clone().lerp(G1, 0.5);
  put(scene, box(0.9, 0.08, gLen, C.mediumNougat), gMid.x, gMid.y - 0.04, gMid.z).rotation.x = gTilt;
  for (const sd of [-1, 1]) put(scene, box(0.04, 0.04, gLen, C.white), gx + sd * 0.45, gMid.y + 0.6, gMid.z).rotation.x = gTilt;
  for (const sd of [-1, 1]) for (const z of [G0.z + 0.2, G1.z - 0.2]) put(scene, box(0.04, 0.6, 0.04, C.white), gx + sd * 0.45, G0.y + ((z - G0.z) / (G1.z - G0.z)) * (G1.y - G0.y) + 0.3, z);
  // The band at the head of the column, then the colour party, then the infantry in fours.
  const band: { f: Fig; dx: number; dz: number; kind: number }[] = [];
  const brass = plastic(C.brightLightOrange);
  for (let k = 0; k < 8; k++) {
    const f = person(OLIVE, 'campaign', OLIVE, C.mediumNougat);
    const kind = k % 4;
    if (kind === 0) put(f.group, alongZ(mesh(new TorusGeometry(0.28, 0.07, 8, 16), brass)), 0, 1.05, 0.2).rotation.y = Math.PI / 2;
    else if (kind === 1) {
      put(f.group, alongX(cyl(0.26, 0.3, C.white, 16)), 0, 0.75, 0.3);
      put(f.group, alongX(cyl(0.27, 0.04, C.coral, 16)), 0.15, 0.75, 0.3);
    } else put(f.right, alongZ(mesh(new ConeGeometry(0.07, 0.5, 10, 1, true), brass)), 0.07, -0.44, 0.3);
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    band.push({ f, dx: -Math.floor(k / 4) * 1.0, dz: ((k % 4) - 1.5) * 0.7, kind });
  }
  const colours = [usFlag(1.2), tricolour(1.2, 0.8)].map((fl, k) => {
    const f = person(OLIVE, 'campaign', OLIVE, C.mediumNougat);
    const fp = flagPole(fl, 2.4, C.mediumNougat);
    put(f.right, fp.group, 0.07, -0.44, 0.08);
    f.right.rotation.x = -0.9;
    fp.group.rotation.x = 0.9;
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    return { f, flag: fp.flag, dz: k ? 0.6 : -0.6 };
  });
  const column: { f: Fig; dx: number; dz: number; k: number }[] = [];
  for (let k = 0; k < 24; k++) {
    const f = rifle(person(OLIVE, 'campaign', OLIVE, C.mediumNougat));
    pack(f, C.tan);
    slope(f);
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    column.push({ f, dx: -3.4 - Math.floor(k / 4) * 1.0, dz: ((k % 4) - 1.5) * 0.7, k });
  }
  // Men coming down the gangway, forming up in a rank along the quay.
  const landing = Array.from({ length: 9 }, (_, k) => {
    const f = rifle(person(OLIVE, 'campaign', OLIVE, C.mediumNougat));
    pack(f, C.tan);
    slope(f);
    scene.add(f.group);
    return { f, k };
  });
  // The crowd behind the rope: townspeople, sailors, children on shoulders.
  const crowd: { f: Fig; k: number }[] = [];
  const coats = [C.darkBluishGray, C.white, C.lavender, C.tan, C.sandBlue, C.coral, C.mediumNougat];
  for (let k = 0; k < 48; k++) {
    const kind = k % 6;
    const hk: Hat | null = kind === 0 ? 'beret' : kind === 1 ? 'lady' : kind === 2 ? 'bowler' : kind === 3 ? 'hair' : kind === 4 ? 'flatcap' : null;
    const woman = kind === 1 || kind === 3;
    const f = person(kind === 0 ? C.white : coats[k % coats.length], hk, C.darkBluishGray, kind === 0 ? C.sandBlue : C.mediumNougat, { skirt: woman ? coats[(k + 2) % coats.length] : undefined });
    if (kind === 0) put(f.group, mesh(new SphereGeometry(0.05, 8, 6), plastic(C.coral)), 0.02, 1.6, 0);
    if (k % 7 === 3) f.group.scale.setScalar(0.72); // children
    f.group.position.set(-26 + Math.floor(k / 2) * 2.1 + (k % 2) * 0.9, Q - 0.2, -4.6 - (k % 2) * 0.8);
    f.group.rotation.y = 0.2 * Math.sin(k);
    if (k % 4 === 1) inHand(f, handFlag(k % 8 === 1 ? usFlag(0.36) : tricolour(0.36, 0.24)));
    scene.add(f.group);
    crowd.push({ f, k });
  }
  for (let x = -27; x <= 27; x += 3) put(scene, cyl(0.04, 0.9, C.brightLightOrange, 6), x, Q - 0.2 + 0.45, -3.9);
  put(scene, box(56, 0.03, 0.03, C.coral), 0, Q - 0.2 + 0.85, -3.9);
  const fumes = smoke(200, '#6a6c70', 2.0);
  scene.add(fumes.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const QY = Q - 0.2;
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      sea.update(t);
      ship.group.updateMatrixWorld();
      for (const f of ship.funnels) if (Math.random() < 0.3) fumes.emit(f.clone().applyMatrix4(ship.group.matrixWorld), 1, new Vector3(-0.6, 0.9, 0), 0.4);
      fumes.update(dt, 5);
      const headX = -14 + t * 1.1;
      const step = (k: number) => Math.sin(t * 7 + k * Math.PI);
      for (const { f, dx, dz, kind } of band) {
        f.group.position.set(headX + dx, QY, -1.7 + dz);
        walk(f, step(0) * 0.4);
        if (kind === 1) {
          f.right.rotation.x = -1.2 + Math.max(0, Math.sin(t * 14)) * 0.5;
          f.left.rotation.x = -1.2 + Math.max(0, Math.sin(t * 14 + 2)) * 0.5;
        } else if (kind === 0) f.left.rotation.x = f.right.rotation.x = -1.3;
        else f.right.rotation.x = -1.4 + Math.sin(t * 3) * 0.05;
      }
      for (const [k, cp] of colours.entries()) {
        cp.f.group.position.set(headX - 2.2, QY, -1.7 + cp.dz);
        walk(cp.f, step(0) * 0.4);
        flutter(cp.flag, t, k, 0.35);
      }
      for (const { f, dx, dz } of column) {
        f.group.position.set(headX + dx, QY, -1.7 + dz);
        walk(f, step(0) * 0.4);
        f.left.rotation.x = -step(0) * 0.4;
      }
      // Across the deck, down the gangway one by one, then along the quay into a rank at its edge, watching the parade.
      for (const { f, k } of landing) {
        const go = t - k * 0.8;
        const deckRun = 0.6;
        const L = deckRun + gLen;
        const s0 = go * 1.2;
        f.group.visible = go > 0;
        if (go <= 0) continue;
        if (s0 < L) {
          const u = Math.max(0, (s0 - deckRun) / gLen);
          const z = s0 < deckRun ? 7.4 - s0 * (0.8 / deckRun) : G1.z + (G0.z - G1.z) * u;
          const y = s0 < deckRun ? ship.deck : G1.y + (G0.y - G1.y) * u;
          f.group.position.set(gx, y, z);
          f.group.rotation.y = Math.PI;
          walk(f, Math.sin(go * 7) * 0.35);
        } else {
          const place = 1.4 + k * 0.85;
          const along = Math.min((s0 - L), place);
          f.group.position.set(gx + along, QY, 1.0);
          f.group.rotation.y = along < place ? Math.PI / 2 : Math.PI;
          walk(f, along < place ? Math.sin(go * 7) * 0.35 : 0);
        }
      }
      for (const { f, k } of crowd) {
        const near = Math.max(0, 1 - Math.abs(f.group.position.x - headX + 3) / 10);
        f.right.rotation.x = -0.4 - 2.3 * near + Math.sin(t * 8 + k) * 0.3 * near;
        f.left.rotation.x = k % 3 ? -0.2 : -2.4 * near;
      }
      const c = smooth(0, DUR, t);
      // From ahead of the column, between the quay and the ship's side, looking back along the quay.
      camera.position.set(15 - 5 * c, 4.4 - 0.6 * c, 4.4);
      camera.lookAt(headX - 3, 1.3, -1.2);
    },
  };
}

// ================================================================= Amiens

/**
 * A Mark V tank, rhomboid of 1918, bow toward +X: the tall track frames on
 * each side with their tread links running round, the hull between, side
 * sponsons with guns, the cab and its exhaust, unditching rails on top.
 */
function markV(color: string) {
  const g = new Group();
  const shape = new Shape();
  const P: [number, number][] = [[-2.1, 0.55], [-1.6, 0], [1.4, 0], [2.3, 1.15], [1.7, 1.75], [-1.9, 1.75]];
  shape.moveTo(...P[0]);
  for (const p of P.slice(1)) shape.lineTo(...p);
  shape.closePath();
  const geo = new ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: false });
  const links: InstancedMesh[] = [];
  // The perimeter, as a sequence of points, for the tread links to travel round.
  const per: [number, number][] = [...P, P[0]];
  const segs = per.slice(0, -1).map((p, i) => Math.hypot(per[i + 1][0] - p[0], per[i + 1][1] - p[1]));
  const total = segs.reduce((a, b) => a + b, 0);
  const N = 44;
  for (const s of [-1, 1]) {
    const side = mesh(geo, plastic(color), 0, 0, s > 0 ? 0.55 : -1.1);
    g.add(side);
    const inst = new InstancedMesh(new BoxGeometry(0.22, 0.08, 0.6), plastic(C.darkBluishGray), N);
    inst.position.z = s > 0 ? 0.83 : -0.83;
    inst.castShadow = true;
    g.add(inst);
    links.push(inst);
  }
  const at = (d: number): [number, number, number] => {
    d = ((d % total) + total) % total;
    for (let i = 0; i < segs.length; i++) {
      if (d <= segs[i]) {
        const u = d / segs[i];
        const a = per[i];
        const b = per[i + 1];
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])];
      }
      d -= segs[i];
    }
    return [P[0][0], P[0][1], 0];
  };
  const m = new Matrix4();
  const o = new Object3D();
  const roll = (dist: number) => {
    for (const inst of links) {
      for (let i = 0; i < N; i++) {
        // The links travel backward along the top, forward... the track runs so the tank goes +X.
        const [x, y, a] = at((i / N) * total - dist);
        o.position.set(x, y, 0);
        o.rotation.set(0, 0, a);
        o.updateMatrix();
        m.copy(o.matrix);
        inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  };
  roll(0);
  // The hull between the frames, the cab, sponsons and guns, exhaust, rails.
  put(g, brick(9, 4, 7, color), 0, 0.35);
  put(g, brick(4, 4, 3, color), 0.9, 1.47);
  put(g, box(0.5, 0.12, 1.2, C.darkBluishGray), 1.5, 1.7);
  for (const s of [-1, 1]) {
    put(g, brick(3, 1, 4, color), 0.1, 0.55, s * 1.3);
    put(g, alongX(cyl(0.07, 0.9, C.darkBluishGray, 8)), 0.9, 0.85, s * 1.35);
  }
  for (const s of [-1, 1]) put(g, box(3.4, 0.1, 0.1, C.mediumNougat), -0.4, 1.95, s * 0.6);
  put(g, box(0.35, 0.35, 1.3, C.mediumNougat), -1.2, 2.12);
  put(g, cyl(0.07, 0.6, C.darkBluishGray, 8), -0.8, 2.0, 0);
  return { group: g, roll, exhaust: new Vector3(-0.8, 2.35, 0) };
}

/**
 * Amiens, 4:20 a.m. on 8 August 1918: out of the morning fog the tanks roll
 * forward across the harvest fields, the Australian and Canadian infantry
 * walking with them, the barrage ahead and the biplanes of the RAF overhead.
 */
function amiens(aspect: number): EventScene {
  const scene = new Scene();
  const setSky = fadingSky(scene, ['#9AA4B0', '#C8C4BC'], ['#B8CCE0', '#EDE6D6'], 14, 100);
  const lit = light(scene, '#e0e4ea', '#6a6448', 0.9, 0.9, [40, 20, -30], '#ffe8c8');
  scene.add(baseplate(320, C.yellowishGreen));
  scene.add(stalks(3200, 90, 70, LEGO.yellow, 0.32, new Vector3(0, 0, -15), (x) => [-12, -4, 4, 12].some((l) => Math.abs(x - l) < 2.2)));
  for (const [x, z] of [[-26, -30], [22, -36], [30, -10], [-30, -6]]) put(scene, leafyTree(1.2), x, 0, z);
  put(scene, house(10, 8, 12, C.lightNougat, C.coral, true), -18, 0, -48);
  const tanks = [-12, -4, 4, 12].map((x, k) => {
    const tk = markV(k % 2 ? C.sandGreen : C.mediumNougat);
    tk.group.rotation.y = Math.PI / 2;
    scene.add(tk.group);
    return { tk, x, k, z0: 4 - (k % 2) * 3 };
  });
  // Infantry walking behind and beside each tank, rifles at the port.
  const inf: { f: Fig; x: number; z0: number; k: number }[] = [];
  for (const [k, tx] of [-12, -4, 4, 12].entries()) {
    for (let i = 0; i < 5; i++) {
      const aus = k < 2;
      const f = rifle(person(KHAKI, aus && i % 2 ? 'slouch' : 'brodie', KHAKI, KHAKI, { band: C.mediumNougat }), true);
      pack(f, C.tan);
      f.group.rotation.y = Math.PI;
      scene.add(f.group);
      inf.push({ f, x: tx - 1.6 + (i % 3) * 1.6 + (i > 2 ? 0.8 : 0), z0: tanks[k].z0 + 4.2 + Math.floor(i / 3) * 1.6, k: i + k * 5 });
    }
  }
  const planes = Array.from({ length: 3 }, (_, k) => {
    const p = biplane(k === 1 ? C.mediumNougat : C.sandGreen, 'gb', { wing: C.sandGreen });
    p.group.scale.setScalar(1.2);
    scene.add(p.group);
    return { p, k };
  });
  const exhaust = smoke(400, '#7a7a7a', 0.8);
  const barrage = smoke(900, '#8a8478', 3.6);
  const bangs = flashes(scene, 8, '#ffe0a0', 0.35, 0);
  scene.add(exhaust.points, barrage.points);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 400);
  const V = 1.1;
  return {
    scene,
    camera,
    duration: DUR,
    update(t, dt) {
      const clear = smooth(1, DUR, t);
      setSky(clear);
      lit.sun.intensity = 0.9 + 1.0 * clear;
      (scene.fog as Fog).far = 100 + 60 * clear;
      for (const { tk, x, k, z0 } of tanks) {
        const z = z0 - t * V;
        tk.group.position.set(x, 0, z);
        // A slow pitch over the furrows.
        tk.group.rotation.z = Math.sin(t * 1.3 + k) * 0.025;
        tk.roll(t * V);
        tk.group.updateMatrixWorld();
        if (Math.random() < 0.25) exhaust.emit(tk.exhaust.clone().applyMatrix4(tk.group.matrixWorld), 1, new Vector3(0.3, 0.9, 0.5), 0.1);
      }
      exhaust.update(dt, 2);
      for (const m of inf) {
        const z = m.z0 - t * V;
        m.f.group.position.set(m.x, 0, z);
        const stride = Math.sin(t * 6.8 + m.k) * 0.42;
        walk(m.f, stride);
        m.f.left.rotation.x = -1.1;
        m.f.right.rotation.x = -1.0;
      }
      if (Math.random() < 0.5) {
        const at = new Vector3(-40 + Math.random() * 80, 0.4, -34 - t * V - Math.random() * 6);
        barrage.emit(at, 4, new Vector3(0.3, 1.6, 0), 3);
        if (Math.random() < 0.3) bangs.fire(at.clone().setY(1), 1);
      }
      barrage.update(dt, 5);
      bangs.update(dt);
      // The biplanes come over low from behind, in a loose vic, and bank away to the right.
      for (const { p, k } of planes) {
        // Down the field from behind, then a level turn to the right round a common centre.
        const R = 28 - 9.5 * k;
        const path = (u: number) => {
          const s = u - k * 0.2;
          const y = 10 + k * 1.8;
          if (s < 4.5) return new Vector3(20 - R, y, 40.5 - s * 9);
          const phi = ((s - 4.5) * 9) / 26;
          return new Vector3(20 - R * Math.cos(phi), y, -R * Math.sin(phi));
        };
        flyPath(p.group, path, t, 0.5);
        for (const pr of p.props) pr.rotation.x += dt * 45;
      }
      const c = smooth(0, DUR, t);
      camera.position.set(-17 + 6 * c, 5.5 + 1.2 * c, 15 - 5 * c - t * V * 0.5);
      camera.lookAt(-1, 2.2 + 1.6 * c, -9 - t * V);
    },
  };
}

// ========================================================= the Armistice

/** A wall clock facing +Z: a white face in a dark rim, twelve marks, and two hands to turn. */
function wallClock(r: number) {
  const g = new Group();
  put(g, alongZ(cyl(r * 1.12, 0.06, C.mediumNougat, 28)), 0, 0, 0);
  put(g, alongZ(cyl(r, 0.07, C.white, 28)), 0, 0, 0.01);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    put(g, box(k % 3 ? 0.03 : 0.05, r * 0.16, 0.02, C.darkBluishGray), Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, 0.05).rotation.z = -a;
  }
  const hand = (len: number, w: number) => {
    const p = put(g, new Group(), 0, 0, 0.07);
    put(p, box(w, len, 0.02, C.darkBluishGray), 0, len / 2 - 0.02, 0);
    return p;
  };
  const hour = hand(r * 0.5, 0.06);
  const minute = hand(r * 0.78, 0.04);
  put(g, alongZ(cyl(0.04, 0.04, C.brightLightOrange, 10)), 0, 0, 0.09);
  return {
    group: g,
    /** Show a time, in minutes after midnight. */
    set(min: number) {
      minute.rotation.z = -((min % 60) / 60) * Math.PI * 2;
      hour.rotation.z = -(((min / 60) % 12) / 12) * Math.PI * 2;
    },
  };
}

/** A chair facing +Z: seat, back, legs. */
function chair(color: string = C.mediumNougat, seatC: string = C.coral): Group {
  const g = new Group();
  put(g, box(0.5, 0.06, 0.5, seatC), 0, 0.46, 0);
  put(g, box(0.5, 0.6, 0.06, color), 0, 0.78, -0.24);
  for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) put(g, box(0.05, 0.46, 0.05, color), x, 0.23, z);
  return g;
}

/** Seat a figure on a chair at (x, y, z), facing ry: hips on the seat, legs forward. */
function seatOn(scene: Object3D, f: Fig, x: number, y: number, z: number, ry: number): Fig {
  f.group.position.set(x, y + 0.5, z);
  sit(f);
  f.group.position.y -= 0.1;
  f.group.rotation.y = ry;
  scene.add(f.group);
  return f;
}

/**
 * The forest of Compiègne, 11 November 1918: Marshal Foch's railway carriage
 * in its clearing, cut away so we can see in - the delegates at the green
 * table, the Germans signing, the paper passing across to Foch - while the
 * clock on the wall runs on from the signing at 5:10 to eleven o'clock, when
 * the bugler outside sounds the ceasefire and the guard throws up their caps.
 */
function armistice(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#A8B4C4', '#E2DCD0', 26, 140);
  light(scene, '#eef0f6', '#6a5a40', 1.1, 1.4, [-20, 30, 35], '#fff0dc');
  scene.add(baseplate(260, C.mediumNougat));
  // Autumn woods round the clearing.
  const crowns: [string, string][] = [[C.brightLightOrange, C.tan], [C.tan, C.mediumNougat], [C.yellow, C.brightLightOrange], [C.mediumNougat, C.tan]];
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2 + Math.sin(k) * 0.1;
    const r = 15 + (k % 3) * 4 + Math.sin(k * 3.3) * 1.5;
    const x = Math.cos(a) * r * 1.4;
    const z = Math.sin(a) * r - 4;
    if (z > 8 && Math.abs(x) < 12) continue; // the camera's side stays open
    if ((Math.abs(z) < 3.4 || Math.abs(z + 5.5) < 3) && Math.abs(x) < 43) continue; // and the two lines of rail
    const [c1, c2] = crowns[k % 4];
    put(scene, k % 5 === 0 ? pine(1.6) : leafyTree(2.0, c1, c2), x, 0, z).scale.setScalar(1.7);
  }
  // Fallen leaves on the clearing, clear of the line.
  for (const [col, seed] of [[C.brightLightOrange, 1], [C.tan, 2], [C.yellow, 3]] as [string, number][]) {
    const leaves = new InstancedMesh(new BoxGeometry(0.22, 0.03, 0.18), plastic(col), 260);
    const o = new Object3D();
    for (let i = 0; i < 260; i++) {
      const a = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
      const b = Math.sin(i * 39.3468 + seed * 11.135) * 24634.6345;
      const x = ((a - Math.floor(a)) - 0.5) * 50;
      let z = ((b - Math.floor(b)) - 0.5) * 30;
      if (Math.abs(z) < 1.6) z += z < 0 ? -1.6 : 1.6;
      o.position.set(x, 0.02, z);
      o.rotation.set(0, i, 0);
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
    }
    leaves.receiveShadow = true;
    scene.add(leaves);
  }
  // Two lines of rail, gravel, sleepers.
  for (const tz of [0, -5.5]) {
    put(scene, slab(80, 2.6, 0.12, C.lightBluishGray), 0, 0, tz);
    for (let x = -40; x <= 40; x += 0.8) put(scene, box(0.24, 0.08, 2.2, C.mediumNougat), x, 0.14, tz);
    for (const s of [-0.72, 0.72]) put(scene, box(80, 0.12, 0.1, C.darkBluishGray), 0, 0.24, tz + s);
  }
  // The carriage: bogies and frame, then the body - the side toward us cut away above the dado.
  const car = put(scene, new Group(), 0, 0, 0);
  for (const x of [-4.4, 4.4]) {
    put(car, brick(6, 5, 2, C.darkBluishGray), x, 0.3);
    for (const dx of [-0.7, 0.7]) for (const s of [-0.75, 0.75]) put(car, alongZ(cyl(0.38, 0.1, C.darkBluishGray, 14)), x + dx, 0.4, s);
  }
  put(car, brick(33, 7, 2, C.darkBluishGray, false), 0, 0.62);
  const F = 0.94; // floor
  put(car, slab(13.0, 2.7, 0.08, C.tan), 0, F - 0.08, 0);
  const teak = C.mediumNougat;
  const WH = 2.3;
  // Far wall with its windows glowing a little; end walls; the near dado, pillars and cornice.
  put(car, brick(33, 1, 3, teak, false), 0, F, -1.25);
  const winM = new MeshStandardMaterial({ color: '#f6e8c8', emissive: '#d8c090', emissiveIntensity: 0.5, roughness: 0.2 });
  for (let k = 0; k < 9; k++) {
    const x = -5.6 + k * 1.4;
    put(car, box(0.32, WH - 0.48, 0.4, teak), x - 0.7, F + 0.48 + (WH - 0.48) / 2, -1.25);
    if (k !== 2) put(car, box(1.0, 0.9, 0.04, winM), x, F + 1.35, -1.27);
    else put(car, box(1.08, WH - 0.48, 0.38, teak), x, F + 0.48 + (WH - 0.48) / 2, -1.25); // the panel with the clock
  }
  put(car, box(0.32, WH - 0.48, 0.4, teak), 6.4, F + 0.48 + (WH - 0.48) / 2, -1.25);
  for (let k = 0; k < 9; k++) {
    const x = -5.6 + k * 1.4;
    put(car, box(1.08, 0.36, 0.38, teak), x, F + WH - 0.36 - 0.02 + 0.18 - 0.18, -1.25);
    put(car, box(1.08, 0.24, 0.38, teak), x, F + 0.48 + 0.12 + 0.05, -1.25);
  }
  for (const x of [-6.45, 6.45]) put(car, box(0.16, WH, 2.7, teak), x, F + WH / 2, 0);
  put(car, brick(33, 1, 3, teak, false), 0, F, 1.25);
  put(car, box(13.2, 0.04, 0.03, C.brightLightOrange), 0, F + 0.3, 1.42);
  for (const x of [-6.2, -3.1, 0, 3.1, 6.2]) put(car, box(0.14, WH, 0.14, teak), x, F + WH / 2, 1.25);
  put(car, box(13.2, 0.22, 0.4, teak), 0, F + WH - 0.11, 1.25);
  // The roof, a low arch.
  const roof = put(car, alongX(mesh(new CylinderGeometry(1.6, 1.6, 13.4, 20, 1, false, -Math.PI / 2, Math.PI), plastic(C.darkBluishGray))), 0, F + WH, 0);
  roof.rotation.set(0, 0, Math.PI / 2);
  roof.scale.set(0.28, 1, 1);
  // The table in green baize, papers, ink, lamps; the chairs.
  put(car, box(5.2, 0.08, 1.1, C.sandGreen), 0, F + 0.78, 0);
  for (const x of [-2.4, 2.4]) for (const z of [-0.4, 0.4]) put(car, box(0.08, 0.76, 0.08, C.mediumNougat), x, F + 0.38, z);
  for (const [x, z] of [[-1.4, -0.2], [0.2, 0.25], [1.5, -0.25], [-0.3, -0.25]]) put(car, box(0.42, 0.02, 0.3, C.white), x, F + 0.83, z);
  put(car, box(0.16, 0.1, 0.12, C.darkBluishGray), 0.6, F + 0.87, 0);
  const lampM = glowMat('#ffe0a0');
  for (const x of [-1.6, 1.6]) {
    put(car, cyl(0.03, 0.4, C.brightLightOrange, 8), x, F + 1.02, 0);
    put(car, mesh(new ConeGeometry(0.16, 0.16, 12, 1, true), lampM), x, F + 1.24, 0);
  }
  const lamp = new PointLight('#ffd8a0', 5, 8, 1.5);
  lamp.position.set(0, F + 1.9, 0.2);
  car.add(lamp);
  const clock = wallClock(0.36);
  put(car, clock.group, -2.8, F + 1.35, -1.04);
  // The Allies along the far side, facing us; the Germans with their backs to us.
  const people: Record<string, Fig> = {};
  const seat = (name: string, f: Fig, x: number, far: boolean) => {
    put(car, chair(C.mediumNougat, C.coral), x, F, far ? -0.85 : 0.85).rotation.y = far ? 0 : Math.PI;
    people[name] = seatOn(car, f, x, F, far ? -0.82 : 0.82, far ? 0 : Math.PI);
    people[name].left.rotation.x = people[name].right.rotation.x = -1.2;
  };
  seat('foch', person(HORIZON, 'kepiFr', C.sandBlue, C.sandBlue, { band: C.brightLightOrange }), -0.4, true);
  seat('weygand', person(HORIZON, 'kepiFr', C.sandBlue, C.sandBlue, { band: C.brightLightOrange }), -1.4, true);
  seat('wemyss', person(C.sandBlue, 'cap', C.sandBlue, C.sandBlue, { band: C.brightLightOrange }), 0.7, true);
  seat('hope', person(C.sandBlue, 'cap', C.sandBlue, C.sandBlue, { band: C.brightLightOrange }), 1.7, true);
  seat('erzberger', person(C.darkBluishGray, null, C.darkBluishGray), -0.3, false);
  seat('oberndorff', person(C.darkBluishGray, null, C.darkBluishGray), 0.7, false);
  seat('winterfeldt', person(FIELD_GREY, 'cap', FIELD_GREY, FIELD_GREY, { band: C.coral }), -1.3, false);
  seat('vanselow', person(C.sandBlue, 'cap', C.sandBlue, C.sandBlue, { band: C.white }), 1.7, false);
  const pen = inHand(people.erzberger, box(0.02, 0.14, 0.02, C.darkBluishGray));
  void pen;
  inHand(people.foch, box(0.02, 0.14, 0.02, C.darkBluishGray));
  const sheet = put(car, box(0.42, 0.02, 0.3, C.white), -0.3, F + 0.83, 0.3);
  // Outside: the French guard along the line, a bugler, an officer; a staff car.
  const guard: { f: Fig; cap: Group; k: number }[] = [];
  for (let k = 0; k < 9; k++) {
    const f = rifle(person(HORIZON, null, HORIZON, C.sandBlue));
    const cap = put(f.group, new Group(), 0, 0, 0);
    put(cap, cyl(0.155, 0.2, HORIZON, 16, 0.165), 0, 1.6, 0);
    put(cap, cyl(0.155, 0.03, C.coral, 16), 0, 1.7, 0);
    f.group.position.set(-9 + k * 2.4 + (k > 3 ? 1.2 : 0), 0, 2.6 + (k % 2) * 0.4);
    if (k === 4) continue;
    f.group.rotation.y = Math.PI + (k < 4 ? -0.3 : 0.3);
    scene.add(f.group);
    guard.push({ f, cap, k });
  }
  const bugler = person(HORIZON, 'adrian', HORIZON, C.sandBlue);
  bugler.group.position.set(8.8, 0, 3.4);
  bugler.group.rotation.y = -0.9;
  const bugle = inHand(bugler, new Group());
  put(bugle, alongZ(mesh(new ConeGeometry(0.08, 0.36, 12, 1, true), plastic(C.brightLightOrange))), 0, -0.05, 0.1);
  scene.add(bugler.group);
  const staff = touringCar(C.darkBluishGray);
  staff.group.position.set(-11, 0, 6.2);
  staff.group.rotation.y = 0.35;
  scene.add(staff.group);
  seatIn(staff.group, person(HORIZON, 'kepiFr', C.sandBlue, C.sandBlue, { band: C.coral }), staff.seats[0]);
  const mist = smoke(200, '#ffffff', 5);
  (mist.points.material as PointsMaterial).opacity = 0.18;
  scene.add(mist.points);
  for (let k = 0; k < 60; k++) mist.emit(new Vector3(-30 + Math.random() * 60, 0.6 + Math.random(), -24 + Math.random() * 14), 1, new Vector3(0.2, 0, 0), 4);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 300);
  return {
    scene,
    camera,
    duration: DUR,
    exposure: () => 1.05,
    update(t, dt) {
      mist.update(dt * 0.15, 400);
      // The clock: from 5:10 when they sign, on to eleven o'clock.
      const minutes = 5 * 60 + 10 + 350 * smooth(0.3, 5.0, t);
      clock.set(minutes);
      // Erzberger signs; the sheet is passed across; Foch signs.
      const e = people.erzberger;
      const writing = t > 0.6 && t < 2.0;
      e.right.rotation.x = writing ? -1.0 + Math.sin(t * 14) * 0.08 : -1.2;
      e.right.rotation.z = writing ? Math.sin(t * 9) * 0.08 : 0;
      const pass = smooth(2.1, 2.8, t);
      sheet.position.set(-0.3 - 0.1 * pass, F + 0.83 + Math.sin(pass * Math.PI) * 0.05, 0.3 - 0.6 * pass);
      const f = people.foch;
      const fw = t > 3.0 && t < 4.3;
      f.right.rotation.x = fw ? -1.0 + Math.sin(t * 14) * 0.08 : -1.2;
      people.weygand.group.rotation.y = 0.35 * smooth(2.7, 3.2, t);
      people.wemyss.left.rotation.x = -1.2 - 0.3 * Math.sin(t * 0.7);
      // Eleven o'clock: the bugle, and the caps go up.
      const eleven = t - 5.1;
      bugler.right.rotation.x = eleven > 0 ? -1.75 : -0.2;
      bugler.right.rotation.z = eleven > 0 ? 0.35 : 0;
      for (const { f: g, cap, k } of guard) {
        const u = eleven - k * 0.06;
        if (u <= 0) continue;
        const air = Math.min(u, 1.2);
        cap.position.set(0, Math.max(0, 4.6 * air - 4.9 * air * air), 0);
        cap.rotation.x = air * 6;
        g.right.rotation.x = -2.8 + Math.sin(t * 9 + k) * 0.3;
        g.left.rotation.x = -2.6;
        g.group.position.y = Math.abs(Math.sin(u * 7)) * 0.12;
      }
      const c = smooth(0, DUR, t);
      const out = smooth(4.6, 6.8, t);
      camera.position.set(-3.5 + 3.5 * c, 3.0 + 0.8 * out, 9.4 - 2.6 * smooth(0, 4.2, t) + 5.2 * out);
      camera.lookAt(-0.6 + 1.6 * out, F + 1.0 + 0.2 * out, -0.4 + 1.4 * out);
    },
  };
}

// ============================================== the Treaty of Versailles

/**
 * The Hall of Mirrors, 28 June 1919: the Allied delegates at their horseshoe
 * of tables under the chandeliers, Clemenceau, Wilson and Lloyd George in the
 * middle; the two German delegates come up to the little table and sign; the
 * hall rises, and the crowd at the back applauds.
 */
function treatyOfVersailles(aspect: number): EventScene {
  const scene = new Scene();
  scene.background = new Color('#E1D5ED');
  scene.add(new HemisphereLight('#fff6e8', '#c9a070', 1.3));
  const sun = new DirectionalLight('#fff1d8', 1.4);
  sun.position.set(22, 16, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 80 });
  scene.add(sun, sun.target);
  const W = 11;
  const Z0 = 13;
  const Z1 = -17;
  const len = Z0 - Z1;
  const zc = (Z0 + Z1) / 2;
  put(scene, slab(W, len, 0.16, C.tan), 0, 0, zc);
  const gold = new MeshStandardMaterial({ color: '#E8B84A', roughness: 0.3, metalness: 0.6 });
  const mirror = new MeshStandardMaterial({ color: '#ADC3C0', roughness: 0.05, metalness: 0.4, emissive: '#7a9aa2', emissiveIntensity: 0.4 });
  const pane = new MeshStandardMaterial({ color: '#dcecfa', emissive: '#bcd8f0', emissiveIntensity: 0.7, roughness: 0.2 });
  const H = 6.6;
  for (const side of [-1, 1]) {
    put(scene, box(0.4, H, len, C.white), side * (W / 2 + 0.2), H / 2, zc);
    for (let k = 0; k < 9; k++) {
      const z = Z0 - 2.0 - k * 3.1;
      const x = side * (W / 2 - 0.02);
      const m = side < 0 ? mirror : pane;
      put(scene, box(0.06, 3.6, 1.8, m), x, 2.6, z);
      const arch = put(scene, mesh(new CylinderGeometry(0.9, 0.9, 0.06, 20, 1, false, 0, Math.PI), m), x, 4.4, z);
      arch.rotation.z = Math.PI / 2;
      put(scene, box(0.08, 3.6, 0.08, gold), x, 2.6, z);
      put(scene, box(0.2, 5.6, 0.5, C.brightPink), side * (W / 2 - 0.1), 2.8, z - 1.55);
      put(scene, box(0.26, 0.35, 0.62, gold), side * (W / 2 - 0.13), 5.6, z - 1.55);
    }
    put(scene, box(0.5, 0.4, len, gold), side * (W / 2 - 0.15), H - 0.2, zc);
  }
  put(scene, box(W + 0.8, H + 3, 0.4, C.white), 0, (H + 3) / 2, Z1 - 0.2);
  put(scene, box(4, 4.4, 0.06, mirror), 0, 3.0, Z1 + 0.02);
  const vault = new Mesh(new CylinderGeometry(W / 2, W / 2, len, 24, 1, true, Math.PI / 2, Math.PI), new MeshStandardMaterial({ color: '#E1D5ED', side: DoubleSide, roughness: 0.6, emissive: '#b8a8cc', emissiveIntensity: 0.4 }));
  vault.rotation.x = Math.PI / 2;
  vault.position.set(0, H, zc);
  vault.scale.set(1, 1, 0.5);
  scene.add(vault);
  for (let k = 0; k < 8; k++) put(scene, box(2.6, 0.06, 1.8, [C.brightLightBlue, C.brightLightOrange, C.brightPink][k % 3]), 0, H + W / 4 - 0.1, Z0 - 2.5 - k * 3.4);
  // Chandeliers of gilt and candle flames.
  const flameM = glowMat('#ffe7a8');
  for (let k = 0; k < 5; k++) {
    const z = Z0 - 3 - k * 6;
    const ch = put(scene, new Group(), 0, 5.6, z);
    put(ch, mesh(new TorusGeometry(0.75, 0.05, 6, 24), gold), 0, 0, 0).rotation.x = Math.PI / 2;
    put(ch, mesh(new SphereGeometry(0.22, 12, 10), gold), 0, 0.1, 0);
    put(ch, cyl(0.03, 2.4, C.brightLightOrange, 6), 0, 1.3, 0);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      put(ch, box(0.07, 0.14, 0.07, flameM), Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75);
    }
    if (k % 2 === 0) {
      const l = new PointLight('#ffd9a0', 5, 12, 1.5);
      l.position.set(0, 5.2, z);
      scene.add(l);
    }
  }
  // The horseshoe of tables in green baize; the delegates seated round its outside.
  const TZ = -6.5;
  const baize = C.sandGreen;
  const table = (w: number, d: number, x: number, z: number) => {
    put(scene, box(w, 0.08, d, baize), x, 0.16 + 0.78, z);
    put(scene, box(w - 0.1, 0.7, d - 0.1, baize), x, 0.16 + 0.4, z);
  };
  table(8.6, 1.0, 0, TZ);
  table(1.0, 5.6, -3.8, TZ + 3.3);
  table(1.0, 5.6, 3.8, TZ + 3.3);
  const suits = [C.darkBluishGray, C.darkBluishGray, C.sandBlue, HORIZON, C.darkBluishGray, KHAKI, C.darkBluishGray];
  const delegates: Fig[] = [];
  for (let k = 0; k < 9; k++) {
    const x = -3.6 + k * 0.9;
    put(scene, chair(C.brightLightOrange, C.coral), x, 0.16, TZ - 0.85);
    const f = seatOn(scene, person(suits[k % suits.length], null, C.darkBluishGray), x, 0.16, TZ - 0.82, 0);
    f.left.rotation.x = f.right.rotation.x = -1.1;
    delegates.push(f);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const z = TZ + 1.4 + k * 1.0;
      put(scene, chair(C.brightLightOrange, C.coral), side * 4.65, 0.16, z).rotation.y = -side * Math.PI / 2;
      const f = seatOn(scene, person(suits[(k + (side > 0 ? 3 : 0)) % suits.length], null, C.darkBluishGray), side * 4.62, 0.16, z, -side * Math.PI / 2);
      f.left.rotation.x = f.right.rotation.x = -1.1;
      delegates.push(f);
    }
  }
  // Clemenceau (grey gloves), Wilson, Lloyd George: the middle three of the top table.
  hat(delegates[4], 'hair', C.white);
  put(delegates[4].left, box(0.1, 0.1, 0.1, C.lightBluishGray), -0.07, -0.42, 0.04);
  put(delegates[4].right, box(0.1, 0.1, 0.1, C.lightBluishGray), 0.07, -0.42, 0.04);
  hat(delegates[3], 'hair', C.darkBluishGray);
  hat(delegates[5], 'hair', C.white);
  // The little signing table, the treaty and an inkstand.
  put(scene, box(1.6, 0.06, 0.9, C.mediumNougat), 0, 0.16 + 0.76, TZ + 3.0);
  for (const x of [-0.7, 0.7]) for (const z of [-0.35, 0.35]) put(scene, box(0.06, 0.76, 0.06, gold), x, 0.16 + 0.38, TZ + 3.0 + z);
  const treaty = put(scene, box(0.5, 0.08, 0.36, C.coral), 0, 0.16 + 0.83, TZ + 3.0);
  const pagesOpen = put(scene, box(0.46, 0.02, 0.34, C.white), 0, 0.16 + 0.88, TZ + 3.0);
  put(scene, box(0.2, 0.12, 0.14, gold), 0.55, 0.16 + 0.85, TZ + 3.0);
  void treaty;
  // The two German delegates, Müller and Bell, escorted up the hall.
  const germans = [0, 1].map(() => {
    const f = person(C.darkBluishGray, null, C.darkBluishGray);
    put(f.right, box(0.02, 0.14, 0.02, C.darkBluishGray), 0.07, -0.45, 0.1).visible = true;
    scene.add(f.group);
    return f;
  });
  const ushers = [0, 1].map(() => {
    const f = person(C.darkBluishGray, null, C.darkBluishGray);
    put(f.group, box(0.48, 0.06, 0.26, C.brightLightOrange), 0, 1.13, 0); // a chain of office
    scene.add(f.group);
    return f;
  });
  // The Garde républicaine lining the way, and the crowd of guests and press at the back.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const f = rifle(person(C.sandBlue, 'adrian', C.white, C.brightLightOrange));
      put(f.group, cyl(0.04, 0.3, C.coral, 8), 0, 1.75, -0.05);
      f.group.position.set(side * 2.0, 0.16, 1.4 + k * 1.6);
      f.group.rotation.y = -side * Math.PI / 2;
      scene.add(f.group);
    }
  }
  const crowd: { f: Fig; k: number }[] = [];
  const coats = [C.darkBluishGray, C.sandBlue, HORIZON, KHAKI, C.white, C.lavender, C.darkBluishGray];
  for (let k = 0; k < 40; k++) {
    const woman = k % 5 === 2;
    const hk: Hat | null = woman ? 'lady' : k % 4 === 0 ? 'top' : k % 7 === 3 ? 'kepiFr' : null;
    const f = person(coats[k % coats.length], hk, C.darkBluishGray, woman ? C.white : C.darkBluishGray, { band: C.coral, skirt: woman ? C.lavender : undefined });
    const row = Math.floor(k / 10);
    // Either side of the aisle the Germans came up.
    const side = k % 2 ? 1 : -1;
    f.group.position.set(side * (2.3 + (Math.floor(k / 2) % 5) * 0.68 + (row % 2) * 0.2), 0.16, 8.4 + row * 0.9);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    crowd.push({ f, k });
  }
  // Press cameras on tripods.
  for (const x of [-4.2, 4.2]) {
    const cam = put(scene, new Group(), x, 0.16, 7.2);
    for (const a of [0, 2.1, 4.2]) put(cam, box(0.04, 1.3, 0.04, C.mediumNougat), Math.cos(a) * 0.2, 0.62, Math.sin(a) * 0.2).rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    put(cam, box(0.36, 0.3, 0.4, C.darkBluishGray), 0, 1.4, 0);
    put(cam, alongZ(cyl(0.08, 0.2, C.darkBluishGray, 10)), 0, 1.4, -0.28);
    cam.rotation.y = x < 0 ? 0.5 : -0.5;
  }
  const camera = new PerspectiveCamera(42, aspect, 0.1, 200);
  return {
    scene,
    camera,
    duration: DUR,
    exposure: () => 1.05,
    update(t) {
      // Up the hall between the guards, to the table: one sits to sign while the other waits, then they change.
      for (const [k, g] of germans.entries()) {
        const x = k ? 0.55 : -0.55;
        const z = arrive(6.4 + k * 0.2, TZ + 3.75, 2.4, t);
        g.group.position.set(x * (z > TZ + 4.2 ? 1 : 1), 0.16, z);
        g.group.rotation.y = Math.PI;
        const moving = z > TZ + 3.8;
        walk(g, moving ? Math.sin(t * 7 + k * Math.PI) * 0.4 : 0);
        const signing = (k === 0 && t > 3.2 && t < 4.6) || (k === 1 && t > 4.8 && t < 6.0);
        g.right.rotation.x = signing ? -1.3 + Math.sin(t * 14) * 0.07 : moving ? -Math.sin(t * 7 + k * Math.PI) * 0.4 : 0;
        g.group.rotation.x = signing ? 0.25 : 0;
      }
      for (const [k, u] of ushers.entries()) {
        const z = arrive(7.6, TZ + 5.2, 2.4, t);
        u.group.position.set(k ? 1.0 : -1.0, 0.16, z);
        u.group.rotation.y = Math.PI;
        walk(u, z > TZ + 5.25 ? Math.sin(t * 7 + k * Math.PI) * 0.4 : 0);
      }
      pagesOpen.position.y = 0.16 + 0.88;
      // After the signing, the hall rises and applauds.
      const done = smooth(6.0, 6.6, t);
      for (const [k, f] of delegates.entries()) {
        f.left.rotation.x = -1.1 - (done ? 0.5 * done + Math.max(0, Math.sin(t * 16 + k)) * 0.3 * done : 0);
        f.right.rotation.x = -1.1 - (done ? 0.5 * done + Math.max(0, Math.sin(t * 16 + k + 1)) * 0.3 * done : 0);
        f.left.rotation.z = 0.3 * done;
        f.right.rotation.z = -0.3 * done;
      }
      const lead = delegates[4];
      lead.right.rotation.x = t < 3 ? -1.6 + Math.sin(t * 2) * 0.2 : lead.right.rotation.x;
      for (const { f, k } of crowd) {
        const clap = done * (0.5 + Math.max(0, Math.sin(t * 15 + k)) * 0.35);
        f.left.rotation.x = -0.2 - clap * 2;
        f.right.rotation.x = -0.2 - clap * 2;
        f.left.rotation.z = 0.3 * done;
        f.right.rotation.z = -0.3 * done;
        f.group.position.y = 0.16 + (k % 3 === 0 ? Math.abs(Math.sin(t * 6 + k)) * 0.06 * done : 0);
      }
      const c = smooth(0, DUR, t);
      camera.position.set(-3.2 + 2.4 * c, 4.6 - 1.4 * c, 12.0 - 6.0 * c);
      camera.lookAt(0.2 * c, 1.0, TZ + 2.0);
    },
  };
}

// ================================================================== SCENES

export const SCENES: SceneDef[] = [
  { test: /^sarajevo$/i, build: sarajevo, caption: 'Franz Joseph Street, Sarajevo · 28 June 1914, 10:50 a.m.' },
  { test: /^the first marne$/i, build: firstMarne, caption: 'The taxis of the Marne leave Paris · 7 September 1914, dusk' },
  { test: /^the christmas truce$/i, build: christmasTruce, caption: 'No man’s land near Ploegsteert, Belgium · Christmas 1914' },
  { test: /^gallipoli$/i, build: gallipoli, caption: 'Anzac Cove, Gallipoli · 25 April 1915, dawn' },
  { test: /^jutland$/i, build: jutland, caption: 'The battle fleets off Jutland, the North Sea · 31 May 1916, evening' },
  { test: /^the somme$/i, build: somme, caption: 'The British line on the Somme · 1 July 1916, 7:30 a.m.' },
  { test: /^vimy ridge$/i, build: vimyRidge, caption: 'The Canadian Corps at Vimy Ridge · 9 April 1917, 5:30 a.m.' },
  { test: /^america enters the war$/i, build: americaArrives, caption: 'The first Americans land at Saint-Nazaire, France · June 1917' },
  { test: /^amiens$/i, build: amiens, caption: 'Amiens · 8 August 1918, 4:20 a.m.' },
  { test: /^the armistice$/i, build: armistice, caption: 'The railway carriage in the forest of Compiègne · 11 November 1918' },
  { test: /^the treaty of versailles$/i, build: treatyOfVersailles, caption: 'The Hall of Mirrors, Versailles · 28 June 1919' },
];
