import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  FrontSide,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  type ColorRepresentation,
  type Material,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The kit the old landmarks are built with: a handful of PBR materials with
 * procedural textures (dressed stone, kawara tiles, plaster, timber, copper),
 * and a builder that bakes every piece into one merged mesh per material.
 * Each vertex carries its piece's life (built, destroyed, base height), so
 * the year is a single uniform: pieces rise from their base as their year
 * comes and sink - charring if they burned - when they go.
 */

export type Mat = 'stone' | 'plaster' | 'wood' | 'lacquer' | 'tile' | 'copper' | 'metal' | 'earth' | 'glow' | 'lantern';
export const MATS: Mat[] = ['stone', 'plaster', 'wood', 'lacquer', 'tile', 'copper', 'metal', 'earth', 'glow', 'lantern'];

/** A piece's life: built by `from` (rising over `rise` years before it), gone over `fall` years after `to`. burn: 1 chars as it goes, 2 also burns down with a burn moment (oldLandmarksLayer burn.moment, e.g. Tokyo's Meireki fire). */
export interface Life {
  from: number;
  to?: number | null;
  rise?: number;
  fall?: number;
  burn?: 0 | 1 | 2;
}

export const UNIT = 10;

// ---------------------------------------------------------------- random

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- textures

function canvasTex(px: number, metres: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = true): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  draw(g, px);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function noise(g: CanvasRenderingContext2D, s: number, n: number, a: number, r: () => number, size = 2): void {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${a})`;
    g.fillRect(r() * s, r() * s, size * (0.5 + r()), size * (0.5 + r()));
  }
}

/** Dressed granite and andesite blocks in rough courses (8 m square). */
function stoneTex(): Texture {
  const r = rng(7);
  return canvasTex(512, 8, (g, s) => {
    const pm = s / 8;
    g.fillStyle = '#4a4744';
    g.fillRect(0, 0, s, s);
    let y = 0;
    while (y < s) {
      const h = (0.5 + r() * 0.45) * pm;
      let x = -r() * pm;
      while (x < s) {
        const w = (0.8 + r() * 0.9) * pm;
        const l = 150 + r() * 70;
        const warm = r() * 14;
        g.fillStyle = `rgb(${l + warm},${l + warm * 0.6},${l - warm * 0.2})`;
        g.fillRect(x + 2, y + 2, w - 4, h - 4);
        // a lighter top edge, a darker foot: the stones read as blocks
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(x + 2, y + 2, w - 4, 3);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(x + 2, y + h - 6, w - 4, 4);
        x += w;
      }
      y += h;
    }
    noise(g, s, 9000, 0.08, r);
  });
}

/** Kawara: round-tile channels running down the slope (u across, v down; 2.4 m). */
function tileTex(): Texture {
  return canvasTex(256, 2.4, (g, s) => {
    const ch = s / 8;
    for (let x = 0; x < s; x++) {
      const p = (x % ch) / ch;
      const l = Math.round(70 + 150 * Math.pow(Math.sin(p * Math.PI), 0.7));
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.fillRect(x, 0, 1, s);
    }
    for (let y = 0; y < s; y += s / 8) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, y, s, 3);
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(0, y + 3, s, 2);
    }
  });
}

function plasterTex(): Texture {
  const r = rng(3);
  return canvasTex(256, 4, (g, s) => {
    g.fillStyle = '#f0f0f0';
    g.fillRect(0, 0, s, s);
    noise(g, s, 5000, 0.035, r, 3);
  });
}

function woodTex(): Texture {
  const r = rng(5);
  return canvasTex(256, 2, (g, s) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, s, s);
    const pw = s / 8;
    for (let i = 0; i < 8; i++) {
      const l = 175 + r() * 60;
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.fillRect(i * pw + 1, 0, pw - 2, s);
      for (let k = 0; k < 14; k++) {
        g.fillStyle = `rgba(60,60,60,${0.06 + r() * 0.08})`;
        g.fillRect(i * pw + r() * pw, 0, 1 + r() * 1.5, s);
      }
    }
  });
}

function copperTex(): Texture {
  const r = rng(11);
  return canvasTex(256, 3, (g, s) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const l = 150 + r() * 105;
      g.fillStyle = `rgba(${l},${l},${l},0.35)`;
      g.beginPath();
      g.arc(r() * s, r() * s, 2 + r() * 9, 0, 7);
      g.fill();
    }
    const seam = s / 6.5;
    for (let x = 0; x < s; x += seam) {
      g.fillStyle = 'rgba(40,40,40,0.5)';
      g.fillRect(x, 0, 2, s);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x + 2, 0, 2, s);
    }
  });
}

function earthTex(): Texture {
  const r = rng(13);
  return canvasTex(256, 6, (g, s) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, s, s);
    noise(g, s, 12000, 0.12, r, 2.5);
  });
}

// ---------------------------------------------------------------- materials

export interface Shared {
  uYear: { value: number };
  uBurn: { value: number };
}

const LIFE_DECL = /* glsl */ `
uniform float uYear;
uniform float uBurn;
attribute vec4 aLife;
attribute vec2 aFx;
`;
const LIFE_BODY = /* glsl */ `
float gUp = clamp((uYear - (aLife.x - aLife.w)) / aLife.w, 0.0, 1.0);
float gDn = clamp((uYear - aLife.y) / aFx.x, 0.0, 1.0);
if (aFx.y > 1.5 && uYear < aLife.y + 0.5) gDn = max(gDn, uBurn);
float gL = gUp * (1.0 - gDn);
gL = gL * gL * (3.0 - 2.0 * gL);
transformed.y = aLife.z + (transformed.y - aLife.z) * gL;
if (gL < 0.002) transformed = vec3(0.0);
`;

function lifePatch(m: Material, sh: Shared, colour: boolean): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.uYear = sh.uYear;
    s.uniforms.uBurn = sh.uBurn;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${LIFE_DECL}${colour ? 'varying float vChar;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIFE_BODY}${colour ? 'vChar = aFx.y > 0.5 ? gDn : 0.0;' : ''}`);
    if (colour)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vChar;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.1, smoothstep(0.0, 0.5, vChar));')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.26, 0.04) * 1.1 * smoothstep(0.02, 0.3, vChar) * (1.0 - smoothstep(0.5, 1.0, vChar));',
        );
  };
  m.customProgramCacheKey = () => `tokyo-old-${colour ? 'c' : 'd'}`;
}

export interface Mats {
  mats: Record<Mat, MeshStandardMaterial>;
  depth: MeshDepthMaterial;
  shared: Shared;
}

export function makeMats(): Mats {
  const shared: Shared = { uYear: { value: 0 }, uBurn: { value: 0 } };
  const stone = stoneTex();
  const tile = tileTex();
  const plaster = plasterTex();
  const wood = woodTex();
  const copper = copperTex();
  const earth = earthTex();
  const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ vertexColors: true, side: FrontSide, ...o });
  const mats: Record<Mat, MeshStandardMaterial> = {
    stone: std({ map: stone, bumpMap: stone, bumpScale: 3, roughness: 0.93 }),
    plaster: std({ map: plaster, roughness: 0.82 }),
    wood: std({ map: wood, bumpMap: wood, bumpScale: 0.6, roughness: 0.78 }),
    lacquer: std({ map: plaster, roughness: 0.42, emissive: new Color(0x9a2a14), emissiveIntensity: 0 }),
    tile: std({ map: tile, bumpMap: tile, bumpScale: 2, roughness: 0.62, metalness: 0 }),
    copper: std({ map: copper, roughness: 0.55, metalness: 0.3 }),
    metal: std({ roughness: 0.28, metalness: 0.95 }),
    earth: std({ map: earth, roughness: 1 }),
    glow: std({ roughness: 0.7, emissive: new Color(0xffc477), emissiveIntensity: 0 }),
    lantern: std({ map: plaster, roughness: 0.6, emissive: new Color(0xff4020), emissiveIntensity: 0 }),
  };
  for (const m of Object.values(mats)) lifePatch(m, shared, true);
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  lifePatch(depth, shared, false);
  return { mats, depth, shared };
}

// ---------------------------------------------------------------- builder

const tmpV = new Vector3();
const tmpN = new Vector3();

/** Bakes pieces (built in metres, placed by a transform stack) into merged per-material geometry. */
export class Kit {
  private bins = new Map<Mat, BufferGeometry[]>();
  private stack: Matrix4[] = [new Matrix4()];
  private life = [-1e5, 1e5, 0, 1];
  private fx = [0.3, 0];
  verts = 0;

  /** The transform: local metres to world units. */
  get m(): Matrix4 {
    return this.stack[this.stack.length - 1];
  }
  /** Place a model: its local origin (metres) at world (x, y, z), facing compass `heading` (its front is local -z). */
  place(x: number, y: number, z: number, heading = 0): void {
    this.stack = [new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY((-heading * Math.PI) / 180)).multiply(new Matrix4().makeScale(1 / UNIT, 1 / UNIT, 1 / UNIT))];
  }
  /** World units directly (for outlines in world coordinates). */
  world(): void {
    this.stack = [new Matrix4()];
  }
  push(m: Matrix4): void {
    this.stack.push(this.m.clone().multiply(m));
  }
  pop(): void {
    if (this.stack.length > 1) this.stack.pop();
  }
  /** What follows lives this life, rising from (and sinking to) world height baseY. */
  piece(l: Life, baseY: number): void {
    const rise = l.rise ?? 2;
    this.life = [l.from, l.to ?? 1e5, baseY, Math.max(0.05, rise)];
    this.fx = [l.fall ?? (l.burn ? 0.25 : 1), l.burn ?? 0];
  }

  /** Add geometry (local metres unless built for world()); uv in metres if keepUV, else projected from the world. */
  add(mat: Mat, g: BufferGeometry, color: ColorRepresentation, keepUV = false): void {
    let geo = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) keepUV = false;
    geo.applyMatrix4(this.m);
    const pos = geo.attributes.position as BufferAttribute;
    const nor = geo.attributes.normal as BufferAttribute;
    const n = pos.count;
    if (!keepUV) {
      const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        tmpV.fromBufferAttribute(pos, i).multiplyScalar(UNIT);
        tmpN.fromBufferAttribute(nor, i);
        const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
        if (ay > ax && ay > az) uv.set([tmpV.x, tmpV.z], i * 2);
        else if (ax > az) uv.set([tmpV.z, tmpV.y], i * 2);
        else uv.set([tmpV.x, tmpV.y], i * 2);
      }
      geo.setAttribute('uv', new BufferAttribute(uv, 2));
    }
    const c = new Color(color);
    const col = new Float32Array(n * 3);
    const life = new Float32Array(n * 4);
    const fx = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      col.set([c.r, c.g, c.b], i * 3);
      life.set(this.life, i * 4);
      fx.set(this.fx, i * 2);
    }
    geo.setAttribute('color', new BufferAttribute(col, 3));
    geo.setAttribute('aLife', new BufferAttribute(life, 4));
    geo.setAttribute('aFx', new BufferAttribute(fx, 2));
    let bin = this.bins.get(mat);
    if (!bin) this.bins.set(mat, (bin = []));
    bin.push(geo);
    this.verts += n;
  }

  /** Box w x h x d (metres), bottom centre at (x, y, z) of the current frame, turned by ry radians. */
  box(mat: Mat, color: ColorRepresentation, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): void {
    const g = new BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.add(mat, g, color);
  }
  cyl(mat: Mat, color: ColorRepresentation, rTop: number, rBot: number, h: number, x = 0, y = 0, z = 0, seg = 10): void {
    const g = new CylinderGeometry(rTop, rBot, h, seg, 1, false);
    g.translate(x, y + h / 2, z);
    this.add(mat, g, color);
  }
  /** A beam of section w x h from p to q (local metres). */
  beam(mat: Mat, color: ColorRepresentation, p: Vector3, q: Vector3, w: number, h: number): void {
    const len = p.distanceTo(q);
    if (len < 1e-4) return;
    const g = new BoxGeometry(w, h, len);
    const m = new Matrix4().lookAt(q, p, Math.abs(q.y - p.y) > 0.99 * len ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0));
    m.setPosition(p.clone().add(q).multiplyScalar(0.5));
    g.applyMatrix4(m);
    this.add(mat, g, color);
  }

  /** The merged meshes, one per material. */
  build(m: Mats, shadows: boolean): Mesh[] {
    const out: Mesh[] = [];
    for (const k of MATS) {
      const bin = this.bins.get(k);
      if (!bin?.length) continue;
      const geo = mergeGeometries(bin, false);
      for (const g of bin) g.dispose();
      if (!geo) continue;
      geo.computeBoundingSphere();
      const mesh = new Mesh(geo, m.mats[k]);
      mesh.customDepthMaterial = m.depth;
      mesh.castShadow = shadows && k !== 'glow';
      mesh.receiveShadow = shadows;
      mesh.frustumCulled = false;
      mesh.name = `old-${k}`;
      out.push(mesh);
    }
    this.bins.clear();
    return out;
  }
}

// ---------------------------------------------------------------- roofs

export interface RoofOpts {
  /** Wall footprint, metres (x by z). */
  w: number;
  d: number;
  /** Eave overhang beyond the walls. */
  over: number;
  /** Eave to ridge. */
  h: number;
  /** Corner upturn at the eaves. */
  sori?: number;
  /** Where the gable of an irimoya roof starts (0..1 up the slope); 1 = a plain hipped roof. */
  gable?: number;
  mat?: Mat;
  color?: ColorRepresentation;
  soffit?: ColorRepresentation;
  gableColor?: ColorRepresentation;
  ridgeColor?: ColorRepresentation;
  /** Ridge-end ornaments: 'shachi' gold dolphins, 'oni' tile ends, 'finial' a pagoda spire base. */
  ends?: 'shachi' | 'oni' | null;
  detail?: number;
  /** Roof base height in the local frame. */
  y?: number;
  hips?: boolean;
}

/** A curved Japanese roof: concave slopes, upturned corners, optional irimoya gable, eave fascia and soffit, ridges. */
export function roof(kit: Kit, o: RoofOpts): void {
  const swap = o.d > o.w;
  const y0 = o.y ?? 0;
  kit.push(new Matrix4().makeTranslation(0, y0, 0).multiply(new Matrix4().makeRotationY(swap ? Math.PI / 2 : 0)));
  const w = swap ? o.d : o.w;
  const d = swap ? o.w : o.d;
  const A = w / 2 + o.over;
  const B = d / 2 + o.over;
  const N = Math.max(2, Math.round(o.detail ?? 6));
  const K = Math.max(3, Math.round((o.detail ?? 6) * 1.1));
  const kg = Math.min(K, Math.round((o.gable ?? 1) * K));
  const gs = kg / K;
  const sori = o.sori ?? Math.min(1.4, o.over * 0.35);
  const H = o.h;
  const hx = (s: number) => A - Math.min(s, gs) * B;
  const hz = (s: number) => B * (1 - s);
  const yy = (s: number) => H * (0.3 * s + 0.7 * s * s);
  const lift = (s: number, c: number) => sori * c * c * c * (1 - s) * (1 - s);
  const RL = 4 * N + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const ringPt = (s: number, i: number, rx: number, rz: number, out: Vector3) => {
    const e = Math.floor(i / N) % 4;
    const t = (i % N) / N + (i === 4 * N ? 0 : 0);
    const cs = [
      [-rx, -rz],
      [rx, -rz],
      [rx, rz],
      [-rx, rz],
    ];
    const a = cs[e];
    const b = cs[(e + 1) % 4];
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    const c = Math.abs(2 * t - 1);
    // the corners also reach out a little in plan, as the eaves sweep up
    const push = 1 + 0.05 * c * c * c * (1 - s);
    return out.set(x * push, yy(s) + lift(s, c), z * push);
  };
  const rings: Vector3[][] = [];
  for (let k = 0; k <= K; k++) {
    const s = k / K;
    const ring: Vector3[] = [];
    for (let i = 0; i < RL; i++) ring.push(ringPt(s, i, hx(s), hz(s), new Vector3()));
    rings.push(ring);
  }
  // u: distance round the eave ring; v: distance up the slope
  const uAt: number[] = [0];
  for (let i = 1; i < RL; i++) uAt.push(uAt[i - 1] + rings[0][i].distanceTo(rings[0][i - 1]));
  const vAt: number[][] = [rings[0].map(() => 0)];
  for (let k = 1; k <= K; k++) vAt.push(rings[k].map((q, i) => vAt[k - 1][i] + q.distanceTo(rings[k - 1][i])));
  const idx: number[] = [];
  for (let k = 0; k <= K; k++)
    for (let i = 0; i < RL; i++) {
      const q = rings[k][i];
      pos.push(q.x, q.y, q.z);
      uv.push(uAt[i], vAt[k][i]);
    }
  for (let k = 0; k < K; k++)
    for (let i = 0; i < RL - 1; i++) {
      const e = Math.floor(i / N);
      if (k >= kg && e % 2 === 1) continue;
      const a = k * RL + i, b = a + 1, c = a + RL, dd = c + 1;
      idx.push(a, dd, b, a, c, dd);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  kit.add(o.mat ?? 'tile', g, o.color ?? 0x5d6268, true);

  // fascia and soffit: the eaves have thickness and a timber underside
  const th = Math.max(0.25, o.over * 0.12);
  const f: number[] = [];
  const wallRing: Vector3[] = [];
  for (let i = 0; i < RL; i++) wallRing.push(ringPt(1e-6, i, w / 2, d / 2, new Vector3()).setY(-th * 0.5));
  for (let i = 0; i < RL - 1; i++) {
    const a = rings[0][i], b = rings[0][i + 1];
    const a2 = a.clone().setY(a.y - th), b2 = b.clone().setY(b.y - th);
    f.push(a.x, a.y, a.z, b.x, b.y, b.z, b2.x, b2.y, b2.z, a.x, a.y, a.z, b2.x, b2.y, b2.z, a2.x, a2.y, a2.z);
  }
  const fg = new BufferGeometry();
  fg.setAttribute('position', new Float32BufferAttribute(f, 3));
  fg.computeVertexNormals();
  kit.add('wood', fg, o.soffit ?? 0x3b2f26);
  const so: number[] = [];
  for (let i = 0; i < RL - 1; i++) {
    const a = rings[0][i].clone(), b = rings[0][i + 1].clone();
    a.y -= th;
    b.y -= th;
    const c = wallRing[i + 1], e = wallRing[i];
    so.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, e.x, e.y, e.z);
  }
  const sg = new BufferGeometry();
  sg.setAttribute('position', new Float32BufferAttribute(so, 3));
  sg.computeVertexNormals();
  kit.add('wood', sg, o.soffit ?? 0x3b2f26);

  // the irimoya gables
  if (kg < K) {
    const gp: number[] = [];
    for (const e of [1, 3]) {
      for (let k = kg; k < K; k++) {
        const a = rings[k][e * N], b = rings[k][(e + 1) * N], c = rings[k + 1][(e + 1) * N], dd = rings[k + 1][e * N];
        gp.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, dd.x, dd.y, dd.z, c.x, c.y, c.z);
      }
    }
    const gg = new BufferGeometry();
    gg.setAttribute('position', new Float32BufferAttribute(gp, 3));
    gg.computeVertexNormals();
    kit.add('plaster', gg, o.gableColor ?? 0xeeeae2);
  }

  // ridges: the top ridge and the four hips/verges
  const rc = o.ridgeColor ?? new Color(o.color ?? 0x5d6268).multiplyScalar(0.7);
  const top = rings[K];
  const rx = hx(1);
  const rw = Math.max(0.35, Math.min(1.2, B * 0.08));
  if (rx > 0.3) {
    kit.box(o.mat ?? 'tile', rc, rx * 2 + rw, rw * 1.6, rw, 0, top[0].y - rw * 0.3, 0);
    if (o.ends === 'shachi') {
      for (const sx of [-1, 1]) {
        kit.box('metal', 0xd4a640, rw * 0.7, rw * 2.6, rw * 0.5, sx * (rx + rw * 0.2), top[0].y + rw, 0, 0);
        kit.box('metal', 0xd4a640, rw * 0.5, rw * 0.8, rw * 1.2, sx * (rx - rw * 0.3), top[0].y + rw * 3.2, 0, 0);
      }
    } else if (o.ends === 'oni') {
      for (const sx of [-1, 1]) kit.box(o.mat ?? 'tile', rc, rw * 0.8, rw * 2.2, rw * 1.6, sx * rx, top[0].y - rw * 0.3, 0);
    }
  }
  if (o.hips !== false) {
    for (let e = 0; e < 4; e++) {
      for (let k = 0; k < K; k++) {
        const a = rings[k][e * N], b = rings[k + 1][e * N];
        kit.beam(o.mat ?? 'tile', rc, a.clone().setY(a.y + rw * 0.25), b.clone().setY(b.y + rw * 0.25), rw * 0.7, rw * 0.7);
      }
    }
  }
  kit.pop();
}

/** Height of the roof surface's ridge above its base. */
export function roofTop(o: RoofOpts): number {
  return (o.y ?? 0) + o.h;
}

// ---------------------------------------------------------------- outlines

export type XZ = [number, number];

function signedArea(r: XZ[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

export interface WallOpts {
  /** World y of the foot and the top. */
  y0: number;
  y1: number;
  /** Batter: the foot stands this far (world units) outside the top. */
  batter: number;
  /** Width of the top (world units). */
  top: number;
  closed?: boolean;
  /** Fill the enclosed top as a plateau (closed rings only). */
  fill?: boolean;
  fillColor?: ColorRepresentation;
  /** Colour of the stone. */
  color?: ColorRepresentation;
  /** Which side is the outside, for open lines: 1 = left of the direction of travel, -1 = right. */
  side?: 1 | -1;
  /** Face material (an earthen bank: 'earth'). */
  mat?: Mat;
  /** Build in the current local frame (metres) rather than world units. */
  local?: boolean;
}

/**
 * Ishigaki: a dressed-stone wall along a world-space line, its face curving
 * from a sloping foot to a near-vertical top (the "fan" batter of Edo
 * Castle). Returns the top's inner line (for parapets on top).
 */
export function stoneWall(kit: Kit, line: XZ[], o: WallOpts): XZ[] {
  if (!o.local) kit.world();
  const closed = o.closed ?? true;
  const n = line.length;
  const out = closed ? (signedArea(line) > 0 ? 1 : -1) : (o.side ?? 1);
  // outward normals at each vertex (mitred)
  const nrm: XZ[] = [];
  for (let i = 0; i < n; i++) {
    const prev = closed ? line[(i - 1 + n) % n] : line[Math.max(0, i - 1)];
    const next = closed ? line[(i + 1) % n] : line[Math.min(n - 1, i + 1)];
    const cur = line[i];
    const e1 = norm2([cur[0] - prev[0], cur[1] - prev[1]]);
    const e2 = norm2([next[0] - cur[0], next[1] - cur[1]]);
    const n1: XZ = i === 0 && !closed ? [e2[1] * out, -e2[0] * out] : [e1[1] * out, -e1[0] * out];
    const n2: XZ = i === n - 1 && !closed ? n1 : [e2[1] * out, -e2[0] * out];
    let m = norm2([n1[0] + n2[0], n1[1] + n2[1]]);
    const dot = m[0] * n1[0] + m[1] * n1[1];
    const k = 1 / Math.max(0.5, dot);
    m = [m[0] * k, m[1] * k];
    nrm.push(m);
  }
  const P = 6;
  const pos: number[] = [];
  const at = (i: number, k: number): number[] => {
    const f = k / P;
    const y = o.y0 + (o.y1 - o.y0) * f;
    const off = o.batter * (1 - f) * (1 - f);
    const v = line[i % n];
    const m = nrm[i % n];
    return [v[0] + m[0] * off, y, v[1] + m[1] * off];
  };
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++)
    for (let k = 0; k < P; k++) {
      const a = at(i, k), b = at(i + 1, k), c = at(i + 1, k + 1), d = at(i, k + 1);
      if (out > 0) pos.push(...a, ...c, ...b, ...a, ...d, ...c);
      else pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  kit.add(o.mat ?? 'stone', g, o.color ?? 0xbdb6aa);
  // the top and the inner face
  const inner: XZ[] = line.map((v, i) => [v[0] - nrm[i][0] * o.top, v[1] - nrm[i][1] * o.top]);
  const tp: number[] = [];
  const ip: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = line[i], b = line[(i + 1) % n], c = inner[(i + 1) % n], d = inner[i];
    const y = o.y1;
    const t = [a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], a[0], y, a[1], c[0], y, c[1], d[0], y, d[1]];
    const w = o.fill ? [] : [d[0], y, d[1], c[0], y, c[1], c[0], o.y0, c[1], d[0], y, d[1], c[0], o.y0, c[1], d[0], o.y0, d[1]];
    tp.push(...(out > 0 ? flip(t) : t));
    ip.push(...(out > 0 ? flip(w) : w));
  }
  const tg = new BufferGeometry();
  tg.setAttribute('position', new Float32BufferAttribute(tp.concat(ip), 3));
  tg.computeVertexNormals();
  kit.add('earth', tg, o.fillColor ?? 0x8d8a6e);
  if (closed && o.fill) {
    const sh = new Shape(inner.map(([x, z]) => new Vector2(x, -z)));
    const fg = new ShapeGeometry(sh);
    fg.rotateX(-Math.PI / 2);
    fg.translate(0, o.y1, 0);
    kit.add('earth', fg, o.fillColor ?? 0x8d8a6e);
  }
  return inner;
}

/** Reverse the winding of a flat list of triangles (xyz triples). */
function flip(t: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < t.length; i += 9) out.push(...t.slice(i, i + 3), ...t.slice(i + 6, i + 9), ...t.slice(i + 3, i + 6));
  return out;
}

function norm2(v: XZ): XZ {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

/** The nearest point on a line or ring, and the direction of the line there (radians, atan2 of x over -z). */
export function nearestOn(line: XZ[], p: XZ, closed = true): { at: XZ; heading: number; dist: number } {
  let best = { at: line[0], heading: 0, dist: Infinity };
  const segs = closed ? line.length : line.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = line[i], b = line[(i + 1) % line.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    const q: XZ = [a[0] + dx * t, a[1] + dz * t];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < best.dist) best = { at: q, heading: (Math.atan2(dx, -dz) * 180) / Math.PI, dist: d };
  }
  return best;
}

/** Points every `step` world units along a line (with the heading there). */
export function along(line: XZ[], step: number, closed = true): { at: XZ; heading: number; len: number }[] {
  const out: { at: XZ; heading: number; len: number }[] = [];
  const segs = closed ? line.length : line.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = line[i], b = line[(i + 1) % line.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    const k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) {
      const t = (j + 0.5) / k;
      out.push({ at: [a[0] + dx * t, a[1] + dz * t], heading: (Math.atan2(dx, -dz) * 180) / Math.PI, len: L / k });
    }
  }
  return out;
}
