import { BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, SphereGeometry, Vector3, type ColorRepresentation } from 'three';

import type { Kit, Mat, XZ } from '../../city/layers/old-kit';
import { groundAt } from '../../city/ground';

/**
 * The European pieces Paris's old landmarks are built from, on the old kit
 * (src/city/layers/old-kit.ts): pitched, hipped and mansard roofs, spires,
 * domes and drums, colonnades, arcades and arched blocks, flying
 * buttresses, round towers, rows of windows and rose windows, walls that
 * follow the ground, stone bridges. Everything is built in metres in the
 * kit's current frame (Kit.place / sub()), bottom-centred, and baked into the
 * layer's few merged meshes.
 *
 * Materials, as Paris uses the kit's ten:
 *   FLOOD ('lacquer')  limestone that is floodlit at night (restyled by the layer: stone texture, warm light)
 *   'stone'            plain masonry (walls, forts, ruins) - never floodlit
 *   SLATE ('copper')   slate, lead and zinc roofs (the seamed sheet texture)
 *   'tile'             Roman and medieval clay tiles (the channel texture)
 *   'metal'            gilding, bronze, cast iron
 *   'glow'             glass: windows and rose windows, lit at night
 *   'plaster', 'wood', 'earth' as they are
 */

export const FLOOD: Mat = 'lacquer';
export const SLATE: Mat = 'copper';

/** Colours (vertex colours multiply the materials' textures). */
export const P = {
  lime: 0xe3d8bf,
  limeWarm: 0xdccaa6,
  limeOld: 0xc9bc9f,
  limeDark: 0xa89a80,
  white: 0xf4f1e8,
  slate: 0x59606b,
  lead: 0x7a8088,
  zinc: 0x8e959c,
  verdigris: 0x6fa08c,
  gold: 0xd9b25a,
  bronze: 0x5c4a36,
  iron: 0x3f4448,
  brick: 0xa85a42,
  glass: 0x2b323c,
  dark: 0x2a2724,
  timber: 0x6b4c34,
  plaster: 0xe8dfca,
  terracotta: 0xb0623f,
  roman: 0xd4c19c,
  earth: 0x8d8366,
  grass: 0x6c7a45,
  ruin: 0x4a423a,
  granite: 0xc79a86,
};

export type V3 = [number, number, number];

// ------------------------------------------------------------ raw triangles

function geo(pos: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Turn each triangle to face away from c (convex solids), or along dir(centroid) when given. */
function orient(pos: number[], c: V3 | ((m: V3) => V3)): number[] {
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2];
    const bx = pos[i + 3], by = pos[i + 4], bz = pos[i + 5];
    const cx = pos[i + 6], cy = pos[i + 7], cz = pos[i + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const m: V3 = [(ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3];
    const d: V3 = typeof c === 'function' ? c(m) : [m[0] - c[0], m[1] - c[1], m[2] - c[2]];
    if (nx * d[0] + ny * d[1] + nz * d[2] < 0) {
      pos[i + 3] = cx; pos[i + 4] = cy; pos[i + 5] = cz;
      pos[i + 6] = bx; pos[i + 7] = by; pos[i + 8] = bz;
    }
  }
  return pos;
}

function quad(out: number[], a: V3, b: V3, c: V3, d: V3): void {
  out.push(...a, ...b, ...c, ...a, ...c, ...d);
}

/** Triangles (flat xyz list) that face away from c. */
export function solid(kit: Kit, mat: Mat, col: ColorRepresentation, pos: number[], c: V3 | ((m: V3) => V3)): void {
  if (pos.length) kit.add(mat, geo(orient(pos, c)), col);
}

/** What follows in a sub-frame: (x, y, z) metres, turned ry radians. */
export function sub(kit: Kit, x: number, y: number, z: number, ry: number, fn: () => void): void {
  kit.push(new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(ry)));
  fn();
  kit.pop();
}

// ------------------------------------------------------------ roofs

/**
 * A pitched roof over w (across x) by d (along z), ridge h above its foot y,
 * along z. hip 0..1: how far the ends slope in (0: gable ends, drawn in
 * endMat; 1: a pyramid when square).
 */
export function roof(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, d: number, h: number, x = 0, y = 0, z = 0, hip = 0, endMat: Mat = FLOOD, endCol: ColorRepresentation = P.lime): void {
  const hw = w / 2, hd = d / 2;
  const hz = Math.min(hd, hip * hw);
  const a: V3 = [x - hw, y, z - hd], b: V3 = [x + hw, y, z - hd], c: V3 = [x + hw, y, z + hd], e: V3 = [x - hw, y, z + hd];
  const r0: V3 = [x, y + h, z - hd + hz], r1: V3 = [x, y + h, z + hd - hz];
  const s: number[] = [];
  quad(s, a, r0, r1, e);
  quad(s, b, c, r1, r0);
  const ends: number[] = [];
  (hz > 0.01 ? s : ends).push(...a, ...b, ...r0, ...c, ...e, ...r1);
  const ctr: V3 = [x, y + h * 0.3, z];
  solid(kit, mat, col, s, ctr);
  solid(kit, endMat, endCol, ends, ctr);
}

/** A frustum: w0 x d0 at y up to w1 x d1 at y + h (the steep lower slope of a mansard; lid on top). */
export function frustum(kit: Kit, mat: Mat, col: ColorRepresentation, w0: number, d0: number, w1: number, d1: number, h: number, x = 0, y = 0, z = 0, lid = true): void {
  const A = (w: number, d: number, yy: number): V3[] => [
    [x - w / 2, yy, z - d / 2],
    [x + w / 2, yy, z - d / 2],
    [x + w / 2, yy, z + d / 2],
    [x - w / 2, yy, z + d / 2],
  ];
  const lo = A(w0, d0, y), hi = A(w1, d1, y + h);
  const s: number[] = [];
  for (let i = 0; i < 4; i++) quad(s, lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]);
  if (lid) quad(s, hi[0], hi[1], hi[2], hi[3]);
  solid(kit, mat, col, s, [x, y + h * 0.4, z]);
}

/** A mansard: a steep lower slope (hLow, drawn in by inset) and a low hipped top (hTop). */
export function mansard(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, d: number, hLow: number, hTop: number, inset: number, x = 0, y = 0, z = 0): void {
  frustum(kit, mat, col, w, d, w - inset * 2, d - inset * 2, hLow, x, y, z, hTop <= 0);
  if (hTop > 0) {
    const ww = w - inset * 2, dd = d - inset * 2;
    if (ww >= dd) sub(kit, x, 0, z, Math.PI / 2, () => roof(kit, mat, col, dd, ww, hTop, 0, y + hLow, 0, 1));
    else roof(kit, mat, col, ww, dd, hTop, x, y + hLow, z, 1);
  }
}

/** A hipped roof over a rectangle whatever its proportions (ridge along the longer side). */
export function hipRoof(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, d: number, h: number, x = 0, y = 0, z = 0): void {
  if (w > d) sub(kit, x, 0, z, Math.PI / 2, () => roof(kit, mat, col, d, w, h, 0, y, 0, 1));
  else roof(kit, mat, col, w, d, h, x, y, z, 1);
}

/** A gabled roof with the ridge along the longer side. */
export function gableRoof(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, d: number, h: number, x = 0, y = 0, z = 0, endMat: Mat = FLOOD, endCol: ColorRepresentation = P.lime): void {
  if (w > d) sub(kit, x, 0, z, Math.PI / 2, () => roof(kit, mat, col, d, w, h, 0, y, 0, 0, endMat, endCol));
  else roof(kit, mat, col, w, d, h, x, y, z, 0, endMat, endCol);
}

/** A spire or conical roof: radius r at y, point at y + h; `sides` 4 a pyramid, 8 an octagonal spire. */
export function spire(kit: Kit, mat: Mat, col: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, sides = 8): void {
  const g = new CylinderGeometry(0, r, h, sides, 1, true, sides === 4 ? Math.PI / 4 : 0);
  g.translate(x, y + h / 2, z);
  kit.add(mat, g, col);
}

/** A cylinder (drum, column, round tower), optionally open-ended and over an arc a0..a0+arc (radians). */
export function drum(kit: Kit, mat: Mat, col: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 16, rTop = r, arc = Math.PI * 2, a0 = 0): void {
  const g = new CylinderGeometry(rTop, r, h, seg, 1, arc < Math.PI * 2 - 0.01, a0, arc);
  g.translate(x, y + h / 2, z);
  kit.add(mat, g, col);
}

/** A dome: radius r, rising h (h > r: an egg, as Sacré-Cœur's), base at y; over an arc for a half-dome. */
export function dome(kit: Kit, mat: Mat, col: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 20, arc = Math.PI * 2, a0 = 0): void {
  const g = new SphereGeometry(r, seg, Math.max(5, Math.round(seg / 3)), a0, arc, 0, Math.PI / 2);
  g.scale(1, h / r, 1);
  g.translate(x, y, z);
  kit.add(mat, g, col);
}

// ------------------------------------------------------------ walls, openings, windows

/** A box with its bottom centre at (x, y, z). */
export function box(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): void {
  kit.box(mat, col, w, h, d, x, y, z, ry);
}

/** Columns along x from x0 to x1 at z (n of them), radius r, height h from y. */
export function colonnade(kit: Kit, mat: Mat, col: ColorRepresentation, n: number, x0: number, x1: number, z: number, y: number, h: number, r: number, seg = 8): void {
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
    drum(kit, mat, col, r, h, x, y, z, seg, r * 0.88);
  }
}

/** Columns round a circle (a drum's peristyle). */
export function ring(kit: Kit, mat: Mat, col: ColorRepresentation, n: number, R: number, y: number, h: number, r: number, x = 0, z = 0): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    drum(kit, mat, col, r, h, x + Math.cos(a) * R, y, z + Math.sin(a) * R, 6, r * 0.9);
  }
}

export interface Opening {
  /** Centre along the wall (x). */
  at: number;
  span: number;
  /** Springing height and the arch's rise (rise = span / 2: round). */
  spring: number;
  rise: number;
}

/**
 * A wall or block L long (x) by D deep (z) by H tall, with arched openings
 * right through it along z (a triumphal arch, a bridge's arches seen from
 * the side, an arcade). Built in slices.
 */
export function arched(kit: Kit, mat: Mat, col: ColorRepresentation, L: number, D: number, H: number, open: Opening[], x = 0, y = 0, z = 0, slices = 8, soffit: ColorRepresentation = col): void {
  const os = [...open].sort((a, b) => a.at - b.at);
  let cur = -L / 2;
  const solidTo = (to: number) => {
    if (to - cur > 0.01) box(kit, mat, col, to - cur, H, D, x + (cur + to) / 2, y, z);
    cur = to;
  };
  for (const o of os) {
    const a0 = o.at - o.span / 2, a1 = o.at + o.span / 2;
    solidTo(a0);
    for (let i = 0; i < slices; i++) {
      const u0 = a0 + (o.span * i) / slices, u1 = a0 + (o.span * (i + 1)) / slices;
      const um = ((u0 + u1) / 2 - o.at) / (o.span / 2);
      const top = o.spring + o.rise * Math.sqrt(Math.max(0, 1 - um * um));
      if (H - top > 0.01) box(kit, mat, i === 0 || i === slices - 1 ? col : soffit, u1 - u0 + 0.01, H - top, D, x + (u0 + u1) / 2, y + top, z);
    }
    cur = a1;
  }
  solidTo(L / 2);
}

export interface Face {
  /** The face's plane: along x at z = at (axis 'x'), or along z at x = at (axis 'z'). */
  axis: 'x' | 'z';
  at: number;
  /** Which way it faces: +1 toward +z (axis x) / +x (axis z), -1 the other way. */
  dir: 1 | -1;
  from: number;
  to: number;
}

export interface WinOpts {
  /** Bottom of the first row, row pitch, rows. */
  y0: number;
  pitch: number;
  rows: number;
  /** Bay width and the window's width and height. */
  bay: number;
  w: number;
  h: number;
  /** Pointed (Gothic lancets) or round-headed tops. */
  top?: 'flat' | 'point' | 'round';
  color?: ColorRepresentation;
  mat?: Mat;
  /** Skip bays where this returns true (a door, a pavilion). */
  skip?: (i: number, row: number) => boolean;
}

/** Rows of windows on a face (one geometry): glass, lit at night. */
export function windows(kit: Kit, f: Face, o: WinOpts): void {
  const pos: number[] = [];
  const L = f.to - f.from;
  const n = Math.max(1, Math.floor(L / o.bay));
  const pad = (L - n * o.bay) / 2;
  const off = 0.12 * f.dir;
  const P3 = (u: number, y: number): V3 => (f.axis === 'x' ? [u, y, f.at + off] : [f.at + off, y, u]);
  for (let r = 0; r < o.rows; r++) {
    const y = o.y0 + r * o.pitch;
    for (let i = 0; i < n; i++) {
      if (o.skip?.(i, r)) continue;
      const c = f.from + pad + (i + 0.5) * o.bay;
      const u0 = c - o.w / 2, u1 = c + o.w / 2;
      const yTop = o.top && o.top !== 'flat' ? y + o.h - o.w * 0.5 : y + o.h;
      quad(pos, P3(u0, y), P3(u1, y), P3(u1, yTop), P3(u0, yTop));
      if (o.top === 'point') pos.push(...P3(u0, yTop), ...P3(u1, yTop), ...P3(c, y + o.h));
      else if (o.top === 'round') {
        const k = 4;
        for (let j = 0; j < k; j++) {
          const t0 = (Math.PI * j) / k, t1 = (Math.PI * (j + 1)) / k;
          pos.push(...P3(c, yTop), ...P3(c + Math.cos(t0) * o.w * 0.5, yTop + Math.sin(t0) * o.w * 0.5), ...P3(c + Math.cos(t1) * o.w * 0.5, yTop + Math.sin(t1) * o.w * 0.5));
        }
      }
    }
  }
  const d: V3 = f.axis === 'x' ? [0, 0, f.dir] : [f.dir, 0, 0];
  solid(kit, o.mat ?? 'glow', o.color ?? P.glass, pos, () => d);
}

/** Windows on all four faces of a w x d block centred at the origin. */
export function windows4(kit: Kit, w: number, d: number, o: WinOpts, x = 0, z = 0): void {
  windows(kit, { axis: 'x', at: z + d / 2, dir: 1, from: x - w / 2, to: x + w / 2 }, o);
  windows(kit, { axis: 'x', at: z - d / 2, dir: -1, from: x - w / 2, to: x + w / 2 }, o);
  windows(kit, { axis: 'z', at: x + w / 2, dir: 1, from: z - d / 2, to: z + d / 2 }, o);
  windows(kit, { axis: 'z', at: x - w / 2, dir: -1, from: z - d / 2, to: z + d / 2 }, o);
}

/** A round (rose) window of radius r centred at c, facing horizontal direction (nx, nz). */
export function rose(kit: Kit, r: number, c: V3, nx: number, nz: number, color: ColorRepresentation = P.glass): void {
  const g = new CircleGeometry(r, 18);
  g.rotateY(Math.atan2(nx, nz));
  g.translate(c[0] + nx * 0.15, c[1], c[2] + nz * 0.15);
  kit.add('glow', g, color);
}

/** A dark recess on a face (a portal, a deep arch): a thin dark panel just proud of the face. */
export function recess(kit: Kit, f: Face, c: number, w: number, y: number, h: number, round = true, color: ColorRepresentation = P.dark): void {
  windows(kit, { ...f, from: c - w / 2, to: c + w / 2 }, { y0: y, pitch: 0, rows: 1, bay: w, w, h, top: round ? 'round' : 'flat', color, mat: 'stone' });
}

/** A flying buttress from p (the pier's top) to q (the clerestory wall): an arched strut and its pier. */
export function flyer(kit: Kit, mat: Mat, col: ColorRepresentation, p: V3, q: V3, w: number): void {
  const a = new Vector3(...p), b = new Vector3(...q);
  const m = a.clone().lerp(b, 0.5);
  m.y -= a.distanceTo(b) * 0.08;
  kit.beam(mat, col, a, m, w, 1.2);
  kit.beam(mat, col, m, b, w, 1.2);
}

/** A round tower: radius r, wall h, with a conical roof (roofH > 0) or a flat crenellated top. */
export function roundTower(kit: Kit, mat: Mat, col: ColorRepresentation, r: number, h: number, x: number, y: number, z: number, roofH: number, roofCol: ColorRepresentation = P.slate, seg = 12, roofMat: Mat = SLATE): void {
  drum(kit, mat, col, r, h, x, y, z, seg);
  if (roofH > 0) spire(kit, roofMat, roofCol, r * 1.08, roofH, x, y + h, z, seg);
  else drum(kit, mat, col, r * 1.06, 1.2, x, y + h - 1.2, z, seg);
}

// ------------------------------------------------------------ walls along the ground (world frame)

export interface LineWall {
  /** Wall height and thickness, metres. */
  h: number;
  thick: number;
  mat?: Mat;
  color?: ColorRepresentation;
  top?: ColorRepresentation;
  /** Batter: the foot this many metres wider each side than the top. */
  batter?: number;
  /** Below the ground (metres) so it never floats on a slope. */
  foot?: number;
  closed?: boolean;
  /** Longest straight piece (world units) before the ground is sampled again. */
  step?: number;
}

/**
 * A wall along a world-space line (scene units), standing on the ground
 * (groundAt) wherever it runs. Call after kit.world().
 */
export function lineWall(kit: Kit, line: XZ[], o: LineWall): void {
  const pts = densify(line, o.step ?? 3, !!o.closed);
  const n = pts.length;
  const segs = o.closed ? n : n - 1;
  const t = o.thick / 20, b = (o.batter ?? 0) / 10, H = o.h / 10, F = (o.foot ?? 2) / 10;
  const faces: number[] = [];
  const tops: number[] = [];
  const nrm = (i: number): XZ => {
    const p = pts[(i - 1 + n) % n], q = pts[(i + 1) % n];
    const a = o.closed || i > 0 ? p : pts[i], c = o.closed || i < n - 1 ? q : pts[i];
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  };
  const N = pts.map((_, i) => nrm(i));
  const G = pts.map(([x, z]) => groundAt(x, z));
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    const na = N[i], nb = N[j];
    const ga = G[i], gb = G[j];
    for (const s of [1, -1]) {
      const A0: V3 = [ax + na[0] * s * (t + b), ga - F, az + na[1] * s * (t + b)];
      const B0: V3 = [bx + nb[0] * s * (t + b), gb - F, bz + nb[1] * s * (t + b)];
      const A1: V3 = [ax + na[0] * s * t, ga + H, az + na[1] * s * t];
      const B1: V3 = [bx + nb[0] * s * t, gb + H, bz + nb[1] * s * t];
      const f: number[] = [];
      quad(f, A0, B0, B1, A1);
      const out: V3 = [na[0] * s, 0, na[1] * s];
      faces.push(...orient(f, () => out));
    }
    const a1: V3 = [ax + na[0] * t, ga + H, az + na[1] * t], a2: V3 = [ax - na[0] * t, ga + H, az - na[1] * t];
    const b1: V3 = [bx + nb[0] * t, gb + H, bz + nb[1] * t], b2: V3 = [bx - nb[0] * t, gb + H, bz - nb[1] * t];
    const tp: number[] = [];
    quad(tp, a1, b1, b2, a2);
    tops.push(...orient(tp, () => [0, 1, 0]));
  }
  kit.add(o.mat ?? 'stone', geo(faces), o.color ?? P.limeOld);
  kit.add(o.mat ?? 'stone', geo(tops), o.top ?? o.color ?? P.limeOld);
}

/** Points every `step` along a line (keeping its corners). */
export function densify(line: XZ[], step: number, closed: boolean): XZ[] {
  const out: XZ[] = [];
  const segs = closed ? line.length : line.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = line[i], b = line[(i + 1) % line.length];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed) out.push(line[line.length - 1]);
  return out;
}

/** Points spaced `step` apart along a line, with the line's direction there (radians: atan2(dx, dz)). */
export function every(line: XZ[], step: number, closed: boolean, phase = 0.5): { at: XZ; dir: number }[] {
  const out: { at: XZ; dir: number }[] = [];
  const segs = closed ? line.length : line.length - 1;
  let carry = step * phase;
  for (let i = 0; i < segs; i++) {
    const a = line[i], b = line[(i + 1) % line.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = carry;
    while (s < L) {
      const f = s / L;
      out.push({ at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: Math.atan2(b[0] - a[0], b[1] - a[1]) });
      s += step;
    }
    carry = s - L;
  }
  return out;
}

// ------------------------------------------------------------ bridges

export interface BridgeOpts {
  /** Length (along z) and width, metres. */
  L: number;
  W: number;
  /** Arches: count, and the share of the length the piers take. */
  arches: number;
  pier?: number;
  /** Deck height at the ends and the middle; the water's foot. */
  yEnd: number;
  yMid: number;
  yFoot: number;
  /** Arch shape: the crown this far under the deck. */
  crown?: number;
  mat?: Mat;
  color?: ColorRepresentation;
  /** Pont Neuf's half-moon balconies over the piers. */
  lunes?: boolean;
  /** Iron arches (Pont des Arts): thin ribs and a timber deck. */
  iron?: boolean;
}

/** A stone (or iron) arch bridge along local z, built in slices. */
export function bridge(kit: Kit, o: BridgeOpts): void {
  const mat = o.mat ?? FLOOD, col = o.color ?? P.limeOld;
  const N = o.arches;
  const pierW = (o.L * (o.pier ?? 0.16)) / (N + 1);
  const span = (o.L - pierW * (N - 1)) / N;
  const deck = (z: number) => o.yEnd + (o.yMid - o.yEnd) * (1 - (2 * z / o.L) ** 2);
  const crownGap = o.crown ?? 1.2;
  if (o.iron) {
    for (let i = 0; i < N - 1; i++) {
      const z = -o.L / 2 + span * (i + 1) + pierW * (i + 0.5);
      box(kit, 'stone', P.limeOld, o.W + 1, deck(z) - 0.6 - o.yFoot, pierW, 0, o.yFoot, z);
    }
    const S = 10;
    for (let i = 0; i < N; i++) {
      const z0 = -o.L / 2 + i * (span + pierW);
      for (const x of [-o.W / 2 + 0.6, -o.W / 6, o.W / 6, o.W / 2 - 0.6])
        for (let k = 0; k < S; k++) {
          const u0 = k / S, u1 = (k + 1) / S;
          const y = (u: number) => deck(z0 + u * span) - 0.6 - (deck(z0 + u * span) - 0.6 - (o.yFoot + 1.6)) * (1 - Math.sin(Math.PI * u) ** 0.7);
          kit.beam('metal', P.iron, new Vector3(x, y(u0), z0 + u0 * span), new Vector3(x, y(u1), z0 + u1 * span), 0.35, 0.5);
        }
    }
    for (let k = 0; k < 24; k++) {
      const z0 = -o.L / 2 + (o.L * k) / 24, z1 = z0 + o.L / 24;
      box(kit, 'wood', 0x7c6a58, o.W, 0.35, z1 - z0 + 0.02, 0, deck((z0 + z1) / 2) - 0.35, (z0 + z1) / 2);
      for (const s of [-1, 1]) box(kit, 'metal', P.iron, 0.12, 1.1, z1 - z0, (s * o.W) / 2, deck((z0 + z1) / 2), (z0 + z1) / 2);
    }
    return;
  }
  const slices = 6;
  for (let i = 0; i < N; i++) {
    const z0 = -o.L / 2 + i * (span + pierW);
    for (let k = 0; k < slices; k++) {
      const u0 = k / slices, u1 = (k + 1) / slices, um = (u0 + u1) / 2;
      const zm = z0 + um * span;
      const d = deck(zm);
      const crown = d - crownGap;
      const rise = Math.max(1, crown - (o.yFoot + 1));
      const xx = 2 * um - 1;
      const under = o.yFoot + 1 + rise * Math.sqrt(Math.max(0, 1 - xx * xx));
      box(kit, mat, col, o.W, d - under, span / slices + 0.02, 0, under, zm);
    }
    if (i < N - 1) {
      const z = z0 + span + pierW / 2;
      box(kit, mat, col, o.W, deck(z) - o.yFoot, pierW, 0, o.yFoot, z);
      // cutwaters both sides, up to the springing
      for (const s of [-1, 1]) {
        const g = new CylinderGeometry(pierW * 0.7, pierW * 0.7, 2.4 - o.yFoot, 3, 1, false, s > 0 ? 0 : Math.PI, Math.PI);
        g.translate(s * (o.W / 2), o.yFoot + (2.4 - o.yFoot) / 2, z);
        kit.add(mat, g, col);
        if (o.lunes) drum(kit, mat, col, pierW * 0.75, 1.1, s * (o.W / 2 + pierW * 0.3), deck(z) - 0.2, z, 10, pierW * 0.75, Math.PI, s > 0 ? 0 : Math.PI);
      }
    }
  }
  // abutments, the cornice and the parapets
  for (const e of [-1, 1]) box(kit, mat, col, o.W + 1, o.yEnd - o.yFoot, 6, 0, o.yFoot, e * (o.L / 2 + 3));
  const K = 14;
  for (let k = 0; k < K; k++) {
    const z0 = -o.L / 2 + (o.L * k) / K, z1 = z0 + o.L / K, zm = (z0 + z1) / 2;
    const d = deck(zm);
    box(kit, mat, col, o.W + 0.8, 0.6, z1 - z0 + 0.02, 0, d - 0.9, zm);
    box(kit, 'stone', 0x77716a, o.W - 1, 0.05, z1 - z0 + 0.02, 0, d, zm);
    for (const s of [-1, 1]) box(kit, mat, col, 0.5, 1.0, z1 - z0 + 0.02, (s * (o.W - 0.5)) / 2, d, zm);
  }
}

/** A row of narrow tall houses along local z from z0 to z1 at x, fronts facing dir (+1: +x). */
export function houseRow(kit: Kit, x: number, z0: number, z1: number, y: number, dir: 1 | -1, depth: number, r: () => number, lite: boolean): void {
  let z = z0;
  const fronts = [0xe3d6bd, 0xd9c7a5, 0xcdb894, 0xe9dfc9, 0xc8b08a, 0xd6c3a4];
  while (z < z1 - 3) {
    const w = Math.min(z1 - z, 5 + r() * 3);
    const h = 11 + r() * 7;
    const cx = x + (dir * depth) / 2, cz = z + w / 2;
    box(kit, 'plaster', fronts[Math.floor(r() * fronts.length)], depth, h, w - 0.15, cx, y, cz);
    roof(kit, r() < 0.7 ? SLATE : 'tile', r() < 0.7 ? P.slate : P.terracotta, w - 0.15, depth + 0.6, 4 + r() * 2.5, cx, y + h, cz, 0, 'plaster', 0xd8c8a8);
    if (!lite)
      for (const f of [0, 1]) {
        const at = f ? x + dir * depth : x;
        windows(kit, { axis: 'z', at, dir: (f ? dir : -dir) as 1 | -1, from: z, to: z + w }, { y0: y + 3.5, pitch: 3.2, rows: Math.floor((h - 4) / 3.2), bay: w / 2, w: 0.9, h: 1.7 });
      }
    z += w;
  }
}

/**
 * A barrel vault along z (a station's train shed, the Galerie des machines):
 * span w, rising `rise` above y, length len, its section an ellipse; the
 * curved roof only (seen from outside and above).
 */
export function vault(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, rise: number, len: number, x = 0, y = 0, z = 0, seg = 12): void {
  const pos: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a0 = Math.PI * (i / seg), a1 = Math.PI * ((i + 1) / seg);
    const p = (a: number, zz: number): V3 => [x + (Math.cos(a) * w) / 2, y + Math.sin(a) * rise, zz];
    quad(pos, p(a0, z - len / 2), p(a1, z - len / 2), p(a1, z + len / 2), p(a0, z + len / 2));
  }
  solid(kit, mat, col, pos, [x, y, z]);
}

/** A half-disc gable (a shed's glazed end) of span w and rise at z, facing dir along z. */
export function lunette(kit: Kit, mat: Mat, col: ColorRepresentation, w: number, rise: number, x: number, y: number, z: number, dir: 1 | -1, seg = 10): void {
  const pos: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a0 = Math.PI * (i / seg), a1 = Math.PI * ((i + 1) / seg);
    pos.push(x, y, z, x + (Math.cos(a0) * w) / 2, y + Math.sin(a0) * rise, z, x + (Math.cos(a1) * w) / 2, y + Math.sin(a1) * rise, z);
  }
  solid(kit, mat, col, pos, () => [0, 0, dir]);
}

/** An elliptical bowl (an amphitheatre's seating): from the arena's edge (a0 x b0 at y0) up and out to (a1 x b1 at y1), facing up and in. */
export function bowl(kit: Kit, mat: Mat, col: ColorRepresentation, a0: number, b0: number, y0: number, a1: number, b1: number, y1: number, seg = 28): void {
  const pos: number[] = [];
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
    const P = (a: number, b: number, yy: number, t: number): V3 => [Math.cos(t) * a, yy, Math.sin(t) * b];
    quad(pos, P(a0, b0, y0, t0), P(a0, b0, y0, t1), P(a1, b1, y1, t1), P(a1, b1, y1, t0));
  }
  solid(kit, mat, col, pos, (m) => [-m[0], 40, -m[2]]);
}
