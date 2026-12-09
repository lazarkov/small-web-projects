import {
  AdditiveBlending,
  NormalBlending,
  InstancedMesh,
  Matrix4,
  RepeatWrapping,
  TorusGeometry,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  SRGBColorSpace,
  Vector3,
  type ColorRepresentation,
  type Material,
} from 'three';

/**
 * Building blocks for the event scenes: sky, water, ground, figures, ships,
 * smoke and spray. Everything is made in code - no outside images - in a
 * simple, low-poly style that reads as an illustration, not a photograph.
 */

export const std = (color: ColorRepresentation, roughness = 0.8, metalness = 0, extra: object = {}) =>
  new MeshStandardMaterial({ color, roughness, metalness, flatShading: true, ...extra });

export function mesh(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A vertical gradient sky as the scene background, with fog to match the horizon. */
export function sky(scene: Scene, top: string, horizon: string, fogNear = 40, fogFar = 220): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(1, horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  scene.background = tex;
  scene.fog = new Fog(new Color(horizon), fogNear, fogFar);
  return tex;
}

/** Animated water: a plane whose vertices rise and fall in a few travelling swells. */
export function water(size: number, color: string, swell = 0.25, segments = 80, studs = false) {
  const geo = new PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const base = Float32Array.from(geo.attributes.position.array);
  // Studded, like a blue baseplate, for the brick scenes.
  const mat = studs
    ? new MeshStandardMaterial({ map: studTexture(color, size / STUD), roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92 })
    : std(color, 0.35, 0.1, { flatShading: true });
  const m = new Mesh(geo, mat);
  m.receiveShadow = true;
  const height = (x: number, z: number, t: number) =>
    swell * (Math.sin(x * 0.18 + t * 0.9) * 0.6 + Math.sin(z * 0.23 - t * 0.7) * 0.5 + Math.sin((x + z) * 0.41 + t * 1.6) * 0.2);
  return {
    mesh: m,
    height,
    update(t: number) {
      const pos = geo.attributes.position as BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        pos.setY(i, height(x, z, t));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** Rolling ground: dunes, plains, desert. */
export function ground(size: number, color: string, roll = 1, segments = 60, seed = 1): Mesh {
  const geo = new PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, roll * (Math.sin(x * 0.05 + seed) * Math.cos(z * 0.07 + seed * 2) + 0.4 * Math.sin(x * 0.13 + z * 0.09)));
  }
  geo.computeVertexNormals();
  const m = new Mesh(geo, std(color, 0.95));
  m.receiveShadow = true;
  return m;
}

/** A far ridge of mountains or hills, as a jagged band on the horizon. */
export function ridge(width: number, height: number, distance: number, color: string, seed = 3): Mesh {
  const n = 40;
  const verts: number[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = -width / 2 + (width * k) / n;
    const x1 = x0 + width / n;
    const h = (k2: number) => height * (0.45 + 0.35 * Math.sin(k2 * 0.7 + seed) + 0.2 * Math.sin(k2 * 2.3 + seed * 3));
    verts.push(x0, 0, 0, x1, 0, 0, x1, h(k + 1), 0, x0, 0, 0, x1, h(k + 1), 0, x0, h(k), 0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const m = new Mesh(geo, std(color, 1, 0, { side: DoubleSide, fog: true }));
  m.position.z = -distance;
  return m;
}

// ------------------------------------------------------- toy bricks

/**
 * The brick palette: standard LEGO colours (names and values from
 * Rebrickable's colour list), the pastel end of the range kept simple.
 */
export const LEGO = {
  white: '#FFFFFF',
  tan: '#E4CD9E',
  lightNougat: '#F6D7B3',
  mediumNougat: '#AA7D55',
  lightBluishGray: '#A0A5A9',
  darkBluishGray: '#6C6E68',
  brightLightBlue: '#9FC3E9',
  mediumAzure: '#36AEBF',
  lightAqua: '#ADC3C0',
  yellowishGreen: '#DFEEA5',
  sandGreen: '#A0BCAC',
  lavender: '#E1D5ED',
  mediumLavender: '#AC78BA',
  brightPink: '#E4ADC8',
  coral: '#FF698F',
  brightLightOrange: '#F8BB3D',
  sandBlue: '#6074A1',
  yellow: '#F2CD37', // minifigure skin
} as const;

const hsl = { h: 0, s: 0, l: 0 };
/**
 * Any colour, as the palette colour of its family: reds become Coral, wood
 * Medium Nougat, greens Yellowish or Sand Green, blues Bright Light Blue,
 * Medium Azure or Sand Blue, greys Light or Dark Bluish Gray, and so on - so
 * every brick in the scenes comes from the same small pastel set.
 */
const PALETTE = new Set<string>(Object.values(LEGO).map((c) => c.toLowerCase()));
export function pastel(color: ColorRepresentation): string {
  // A palette colour is already right: Medium Lavender stays Medium Lavender.
  const hex = `#${new Color(color).getHexString(SRGBColorSpace)}`;
  if (PALETTE.has(hex)) return hex.toUpperCase();
  new Color(color).getHSL(hsl, SRGBColorSpace);
  const { s, l } = hsl;
  const h = hsl.h * 360;
  if (s < 0.14 || (l < 0.2 && s < 0.35)) return l > 0.82 ? LEGO.white : l > 0.45 ? LEGO.lightBluishGray : LEGO.darkBluishGray;
  if (h < 14 || h >= 345) return LEGO.coral;
  if (h >= 300) return LEGO.brightPink;
  if (h < 45) {
    // Very light warm colours are Light Nougat, before any test for orange.
    if (l > 0.76) return LEGO.lightNougat;
    if (s > 0.6 && l > 0.45) return LEGO.brightLightOrange;
    return l > 0.55 ? LEGO.tan : LEGO.mediumNougat;
  }
  if (h < 68) return s > 0.55 && l > 0.45 ? LEGO.yellow : l > 0.5 ? LEGO.tan : LEGO.mediumNougat;
  if (h < 170) return l > 0.45 ? LEGO.yellowishGreen : LEGO.sandGreen;
  if (h < 200) return l > 0.6 ? LEGO.lightAqua : LEGO.mediumAzure;
  if (h < 245) return l > 0.55 ? LEGO.brightLightBlue : l > 0.3 ? LEGO.mediumAzure : LEGO.sandBlue;
  return l > 0.6 ? LEGO.lavender : LEGO.mediumLavender;
}

/** Glossy ABS plastic, like a toy brick, in the palette colour nearest the one asked for. */
export const plastic = (color: ColorRepresentation) => new MeshStandardMaterial({ color: pastel(color), roughness: 0.32, metalness: 0 });

/** Brick units: one stud pitch, one plate's height (a brick is three plates). */
export const STUD = 0.4;
export const PLATE = 0.16;

const studGeo = new CylinderGeometry(STUD * 0.3, STUD * 0.3, PLATE * 0.45, 14);

/**
 * A brick or plate `w` x `d` studs, `plates` plates tall, studs on top,
 * centred on x/z with its base at y = 0.
 */
export function brick(w: number, d: number, plates: number, color: ColorRepresentation, studs = true): Group {
  const g = new Group();
  const mat = plastic(color);
  const h = plates * PLATE;
  g.add(mesh(new BoxGeometry(w * STUD - 0.01, h, d * STUD - 0.01), mat, 0, h / 2));
  if (studs && w * d <= 400) {
    const inst = new InstancedMesh(studGeo, mat, w * d);
    const m = new Matrix4();
    let k = 0;
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < d; j++) {
        m.makeTranslation((i - (w - 1) / 2) * STUD, h + PLATE * 0.22, (j - (d - 1) / 2) * STUD);
        inst.setMatrixAt(k++, m);
      }
    }
    inst.castShadow = true;
    g.add(inst);
  }
  return g;
}

/** A repeating texture of studs: baseplates, studded water. */
export function studTexture(color: string, repeatX: number, repeatY = repeatX): CanvasTexture {
  color = pastel(color);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 64, 64);
  const grad = g.createRadialGradient(28, 28, 2, 32, 32, 20);
  grad.addColorStop(0, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(32, 32, 19, 0, Math.PI * 2);
  g.fill();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

/** A baseplate ground: a big flat plate with a stud texture. */
export function baseplate(size: number, color: string): Mesh {
  const tex = studTexture(color, size / STUD);
  const geo = new PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const m = new Mesh(geo, new MeshStandardMaterial({ map: tex, roughness: 0.4 }));
  m.receiveShadow = true;
  return m;
}

/** Studs on top of any box: `w` x `d` studs at height `y`, centred on x/z. */
export function studsOn(w: number, d: number, y: number, mat: Material): InstancedMesh {
  const inst = new InstancedMesh(studGeo, mat, w * d);
  const m = new Matrix4();
  let k = 0;
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      m.makeTranslation((i - (w - 1) / 2) * STUD, y + PLATE * 0.22, (j - (d - 1) / 2) * STUD);
      inst.setMatrixAt(k++, m);
    }
  }
  return inst;
}

/**
 * A brick-built sailing ship (Mayflower, the tea ships): the hull stacked from
 * bricks, narrowing to the bow and at the keel, a red stripe, a studded tan
 * deck, a raised stern castle, masts of round 1x1 bricks, plate yards, and
 * plate sails (set) or round bricks along the yards (furled). Bow toward +X.
 */
export function brickShip(opts: { sails: 'set' | 'furled'; hull?: string }) {
  const g = new Group();
  const hull = opts.hull ?? '#7a4a28';
  const slices = 18; // 2 studs each: 36 studs, ~14.4 units long
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 2 * STUD;
    const bow = Math.max(0, (k - 11) / 6); // 0 aft, 1 at the bow
    for (let layer = 0; layer < 4; layer++) {
      const beam = Math.max(2, Math.round((layer === 0 ? 7 : layer === 1 ? 9 : 11) * (1 - 0.75 * bow * bow)));
      const top = layer === 3;
      const color = layer === 2 ? '#7a1f1a' : top ? '#b08a5a' : hull;
      const b = brick(2, beam, 3, color, top);
      b.position.set(x, 0.4 + layer * 3 * PLATE, 0);
      g.add(b);
    }
    if (k < 4) {
      // The stern castle: two more courses aft.
      for (let layer = 4; layer < 6; layer++) {
        const b = brick(2, 9, 3, layer === 5 ? '#b08a5a' : hull, layer === 5);
        b.position.set(x, 0.4 + layer * 3 * PLATE, 0);
        g.add(b);
      }
    }
  }
  const deck = 0.4 + 4 * 3 * PLATE;
  const bowsprit = mesh(new CylinderGeometry(0.1, 0.14, 4.6, 10), plastic('#5c3a21'), 8.4, deck + 0.7);
  bowsprit.rotation.z = -Math.PI / 2 + 0.35;
  g.add(bowsprit);
  const sails: Mesh[] = [];
  const rig: number[] = [];
  const mastMat = plastic('#5c3a21');
  const white = plastic('#f4f1ea');
  for (const [x, h] of [[4.0, 10], [-0.6, 12], [-4.6, 8.5]] as [number, number][]) {
    g.add(mesh(new CylinderGeometry(0.15, 0.15, h, 12), mastMat, x, deck + h / 2));
    for (const [y, w] of [[0.45, 16], [0.78, 12]] as [number, number][]) {
      const yard = brick(1, w, 1, '#5c3a21', false);
      yard.position.set(x, deck + h * y, 0);
      g.add(yard);
      if (opts.sails === 'set') {
        const sail = mesh(new BoxGeometry(0.08, h * 0.3, w * STUD * 0.92), white, x + 0.12, deck + h * y - h * 0.16);
        sails.push(sail);
        g.add(sail);
      } else {
        const furled = mesh(new CylinderGeometry(0.17, 0.17, w * STUD * 0.85, 12), white, x, deck + h * y - 0.16);
        furled.rotation.x = Math.PI / 2;
        g.add(furled);
      }
      rig.push(x, deck + h * y, 0, x - 0.8, deck, 2.1, x, deck + h * y, 0, x - 0.8, deck, -2.1);
    }
    rig.push(x, deck + h, 0, x + (x > 0 ? 5.6 : 4.4), deck + 0.8, 0);
  }
  const rigGeo = new BufferGeometry();
  rigGeo.setAttribute('position', new Float32BufferAttribute(rig, 3));
  g.add(new LineSegments(rigGeo, new LineBasicMaterial({ color: '#1e1a16', transparent: true, opacity: 0.75 })));
  return { group: g, sails, deck };
}

/**
 * A minifigure: yellow head with its stud, a torso that tapers to the
 * shoulders, arms with C-shaped hands, hips and legs. `left` and `right` are
 * the shoulder pivots, for posing (radians, forward). About 1.6 units tall.
 */
export function figure(torso: string, hat: string | null = '#2b2620', legs = '#3a3530') {
  const g = new Group();
  const yellow = plastic('#f5c518');
  const torsoMat = plastic(torso);
  const legMat = plastic(legs);
  // Legs and hips.
  for (const x of [-0.11, 0.11]) g.add(mesh(new BoxGeometry(0.2, 0.52, 0.26), legMat, x, 0.26));
  g.add(mesh(new BoxGeometry(0.44, 0.12, 0.26), legMat, 0, 0.58));
  // Torso: wider at the hips than the shoulders.
  const tg = new BoxGeometry(0.46, 0.5, 0.24);
  const tp = tg.attributes.position as BufferAttribute;
  for (let i = 0; i < tp.count; i++) if (tp.getY(i) > 0) tp.setX(i, tp.getX(i) * 0.74);
  tg.computeVertexNormals();
  g.add(mesh(tg, torsoMat, 0, 0.89));
  // Neck, head and its stud.
  g.add(mesh(new CylinderGeometry(0.07, 0.07, 0.06, 10), yellow, 0, 1.17));
  g.add(mesh(new CylinderGeometry(0.15, 0.15, 0.3, 18), yellow, 0, 1.35));
  if (hat) g.add(mesh(new CylinderGeometry(0.2, 0.22, 0.1, 18), plastic(hat), 0, 1.53), mesh(new CylinderGeometry(0.15, 0.16, 0.14, 18), plastic(hat), 0, 1.62));
  else g.add(mesh(new CylinderGeometry(0.075, 0.075, 0.06, 12), yellow, 0, 1.53));
  // Arms from the shoulders, each ending in a yellow C-shaped hand.
  const arm = (side: number) => {
    const pivot = new Group();
    pivot.position.set(side * 0.21, 1.08, 0);
    const a = mesh(new CylinderGeometry(0.06, 0.07, 0.36, 10), torsoMat, side * 0.04, -0.17);
    a.rotation.z = side * 0.12;
    pivot.add(a);
    const hand = mesh(new TorusGeometry(0.055, 0.025, 6, 12, Math.PI * 1.5), yellow, side * 0.07, -0.38, 0.02);
    hand.rotation.y = Math.PI / 2;
    pivot.add(hand);
    g.add(pivot);
    return pivot;
  };
  const left = arm(-1);
  const right = arm(1);
  // So a click can find the minifigure it hit, and make it wave (src/scenes/env.ts).
  g.userData.fig = { left, right };
  return { group: g, left, right };
}

/** A soft round dot, so particles read as puffs and droplets rather than squares. */
let dotTexture: CanvasTexture | null = null;
export function softDot(): CanvasTexture {
  if (dotTexture) return dotTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  dotTexture = new CanvasTexture(c);
  return dotTexture;
}

/** Puffs of smoke or steam: particles that rise, spread and fade. */
export function smoke(count: number, color: string, size = 1.2) {
  const geo = new BufferGeometry();
  // Unused puffs wait far below the scene, not in a heap at its centre.
  const pos = new Float32Array(count * 3).fill(-999);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const mat = new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  const life = new Float32Array(count).map(() => -1);
  const vel: Vector3[] = Array.from({ length: count }, () => new Vector3());
  let next = 0;
  return {
    points,
    /** Emit `n` puffs from `at`, drifting with `drift`. */
    emit(at: Vector3, n: number, drift: Vector3, spread = 0.3) {
      for (let k = 0; k < n; k++) {
        const i = next++ % count;
        pos.set([at.x + (Math.random() - 0.5) * spread, at.y, at.z + (Math.random() - 0.5) * spread], i * 3);
        vel[i].set(drift.x + (Math.random() - 0.5) * 0.4, drift.y * (0.7 + Math.random() * 0.6), drift.z + (Math.random() - 0.5) * 0.4);
        life[i] = 0;
      }
    },
    update(dt: number, maxLife = 4) {
      for (let i = 0; i < count; i++) {
        if (life[i] < 0) continue;
        life[i] += dt;
        if (life[i] > maxLife) {
          life[i] = -1;
          pos.set([0, -999, 0], i * 3);
          continue;
        }
        pos[i * 3] += vel[i].x * dt;
        pos[i * 3 + 1] += vel[i].y * dt;
        pos[i * 3 + 2] += vel[i].z * dt;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** A burst of spray or sparks, falling under gravity. */
export function spray(count: number, color: string, size = 0.12, additive = false) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3).fill(-999);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const points = new Points(
    geo,
    new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity: 0.95, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending })
  );
  points.frustumCulled = false;
  const vel: Vector3[] = Array.from({ length: count }, () => new Vector3());
  const alive = new Uint8Array(count);
  let next = 0;
  return {
    points,
    burst(at: Vector3, n: number, speed = 3) {
      for (let k = 0; k < n; k++) {
        const i = next++ % count;
        pos.set([at.x, at.y, at.z], i * 3);
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.6);
        vel[i].set(Math.cos(a) * s * 0.5, s, Math.sin(a) * s * 0.5);
        alive[i] = 1;
      }
    },
    update(dt: number, floor = 0) {
      for (let i = 0; i < count; i++) {
        if (!alive[i]) continue;
        vel[i].y -= 9.8 * dt;
        pos[i * 3] += vel[i].x * dt;
        pos[i * 3 + 1] += vel[i].y * dt;
        pos[i * 3 + 2] += vel[i].z * dt;
        if (pos[i * 3 + 1] < floor) {
          alive[i] = 0;
          pos[i * 3 + 1] = -999;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * An 18th-century merchant ship (Mayflower, the tea ships): a tapered hull,
 * three masts with yards, sails set or furled, and rigging. Bow toward +X.
 */
export function ship(opts: { sails: 'set' | 'furled'; hull?: string }) {
  const g = new Group();
  const wood = std(opts.hull ?? '#5b3b22', 0.85);
  const dark = std('#2f2014', 0.9);
  const canvas = std('#e4dcc6', 0.95, 0, { side: DoubleSide });
  // Hull: a box tapered to the bow and narrower at the keel.
  const hullGeo = new BoxGeometry(14, 2.6, 4.2, 10, 2, 2);
  const p = hullGeo.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const bow = Math.max(0, (x - 3) / 4); // 0 aft of x=3, 1 at the bow
    const keel = y < 0 ? 0.55 : 1;
    p.setZ(i, p.getZ(i) * keel * (1 - 0.85 * bow * bow));
    if (x < -5.5 && y > 0) p.setY(i, y + 1.1); // raised stern castle
    if (x > 5 && y > 0) p.setY(i, y + 0.5); // forecastle
  }
  hullGeo.computeVertexNormals();
  g.add(mesh(hullGeo, wood, 0, 1.3));
  g.add(mesh(new BoxGeometry(12, 0.12, 3.6), std('#8a6a45'), -0.4, 2.62)); // deck
  g.add(mesh(new BoxGeometry(14.2, 0.3, 0.1), dark, 0, 2.2, 2.1)); // wale
  g.add(mesh(new BoxGeometry(14.2, 0.3, 0.1), dark, 0, 2.2, -2.1));
  const bowsprit = mesh(new CylinderGeometry(0.1, 0.14, 5, 8), wood, 8.6, 3.4);
  bowsprit.rotation.z = -Math.PI / 2 + 0.35;
  g.add(bowsprit);
  const sails: Mesh[] = [];
  const rig: number[] = [];
  for (const [x, h] of [[4.2, 11], [-0.5, 13], [-4.8, 9]] as [number, number][]) {
    g.add(mesh(new CylinderGeometry(0.11, 0.17, h, 8), wood, x, 2.6 + h / 2));
    for (const [y, w] of [[0.45, 6.5], [0.78, 4.6]] as [number, number][]) {
      const yard = mesh(new CylinderGeometry(0.07, 0.07, w, 6), wood, x, 2.6 + h * y);
      yard.rotation.x = Math.PI / 2;
      g.add(yard);
      if (opts.sails === 'set') {
        // A square sail bellied forward by the wind.
        const sg = new PlaneGeometry(w * 0.92, h * 0.3, 6, 4);
        const sp = sg.attributes.position as BufferAttribute;
        for (let i = 0; i < sp.count; i++) {
          const u = sp.getX(i) / (w * 0.46);
          const v = sp.getY(i) / (h * 0.15);
          sp.setZ(i, 0.6 * (1 - u * u) * (1 - 0.3 * v * v));
        }
        sg.computeVertexNormals();
        const s = mesh(sg, canvas, x + 0.25, 2.6 + h * y - h * 0.16);
        s.rotation.y = Math.PI / 2;
        sails.push(s);
        g.add(s);
      } else {
        const furled = mesh(new CylinderGeometry(0.16, 0.16, w * 0.85, 6), canvas, x, 2.6 + h * y - 0.18);
        furled.rotation.x = Math.PI / 2;
        g.add(furled);
      }
      // Shrouds down to the rails.
      rig.push(x, 2.6 + h * y, 0, x - 0.8, 2.5, 2.0, x, 2.6 + h * y, 0, x - 0.8, 2.5, -2.0);
    }
    rig.push(x, 2.6 + h, 0, x + (x > 0 ? 6 : 4.5), 3.4, 0); // stays forward
  }
  const rigGeo = new BufferGeometry();
  rigGeo.setAttribute('position', new Float32BufferAttribute(rig, 3));
  // Each pair of points is one rope.
  g.add(new LineSegments(rigGeo, new LineBasicMaterial({ color: '#2a2018', transparent: true, opacity: 0.8 })));
  return { group: g, sails };
}

/** Free a scene's GPU resources. */
export function dispose(scene: Scene): void {
  scene.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mat = m.material as Material | Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
  (scene.background as CanvasTexture | null)?.dispose?.();
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
