import { ExtrudeGeometry, Matrix4, Path, Shape, SphereGeometry, BufferGeometry, Float32BufferAttribute, Vector3, type ColorRepresentation as Col } from 'three';

import type { Kit, Mat } from '../../city/layers/old-kit';

/**
 * Building blocks for Los Angeles before 1900 - adobes, mission churches,
 * Italianate and Romanesque blocks - each in metres in the kit's current
 * frame (a model's origin is the centre of its footprint at ground level,
 * its front facing local -z). Everything is baked by the old-kit into one
 * mesh per material, so pieces are plain boxes, prisms and extrusions.
 */

export const LA = {
  adobe: 0xe9e0cd, // whitewashed adobe
  adobeRaw: 0xb79a77,
  stucco: 0xdccbaa, // the Italianate blocks' stucco, painted like stone
  ochre: 0xcdb083,
  brick: 0x9c5038,
  brickDark: 0x7d3f2d,
  sandstone: 0x9e4f3a,
  sandLight: 0xc28a6a,
  trim: 0xe8e1d2,
  timber: 0x5b4130,
  timberDark: 0x3a2a20,
  tile: 0xa65a3f, // terracotta
  tileDark: 0x8a4934,
  brea: 0x4a423b, // tar roofs
  slate: 0x4a4b52,
  iron: 0x2b2d30,
  glass: 0x3b3d40,
  earth: 0x9a8462,
  bronze: 0x6b5a3a,
  white: 0xf4f1ea,
};

export type V2 = [number, number];

// ---------------------------------------------------------------- solids

/** Convex solid from triangles: each triangle is turned to face away from the solid's centre. */
export function solid(kit: Kit, mat: Mat, col: Col, tris: Vector3[][]): void {
  const c = new Vector3();
  let n = 0;
  for (const t of tris) for (const v of t) (c.add(v), n++);
  c.multiplyScalar(1 / Math.max(1, n));
  const pos: number[] = [];
  const e1 = new Vector3(), e2 = new Vector3(), nn = new Vector3(), m = new Vector3();
  for (const [a, b, d] of tris) {
    e1.subVectors(b, a);
    e2.subVectors(d, a);
    nn.crossVectors(e1, e2);
    m.copy(a).add(b).add(d).multiplyScalar(1 / 3).sub(c);
    if (nn.dot(m) >= 0) pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    else pos.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  kit.add(mat, g, col);
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A hipped roof over w x d (plus overhang o) from y, h high; w === d (or ridge 0) makes a pyramid. */
export function hip(kit: Kit, mat: Mat, col: Col, w: number, d: number, h: number, y: number, o = 0.4, x = 0, z = 0): void {
  const A = w / 2 + o, B = d / 2 + o;
  const e = [v(x - A, y, z - B), v(x + A, y, z - B), v(x + A, y, z + B), v(x - A, y, z + B)];
  const t = y + h;
  if (Math.abs(A - B) < 0.01) {
    const p = v(x, t, z);
    solid(kit, mat, col, [[e[0], e[1], p], [e[1], e[2], p], [e[2], e[3], p], [e[3], e[0], p], [e[0], e[1], e[2]], [e[0], e[2], e[3]]]);
    return;
  }
  const along = B > A;
  const r = along ? B - A : A - B;
  const r0 = along ? v(x, t, z - r) : v(x - r, t, z);
  const r1 = along ? v(x, t, z + r) : v(x + r, t, z);
  const tris: Vector3[][] = along
    ? [[e[0], e[3], r1], [e[0], r1, r0], [e[1], e[2], r1], [e[1], r1, r0], [e[0], e[1], r0], [e[3], e[2], r1]]
    : [[e[0], e[1], r1], [e[0], r1, r0], [e[3], e[2], r1], [e[3], r1, r0], [e[0], e[3], r0], [e[1], e[2], r1]];
  tris.push([e[0], e[1], e[2]], [e[0], e[2], e[3]]);
  solid(kit, mat, col, tris);
}

/** A mansard: a w x d frustum from y, h high, its top inset by `inset`, flat-topped. */
export function mansard(kit: Kit, mat: Mat, col: Col, w: number, d: number, h: number, y: number, inset: number, x = 0, z = 0): void {
  const A = w / 2, B = d / 2, a = A - inset, b = B - inset;
  const lo = [v(x - A, y, z - B), v(x + A, y, z - B), v(x + A, y, z + B), v(x - A, y, z + B)];
  const hi = [v(x - a, y + h, z - b), v(x + a, y + h, z - b), v(x + a, y + h, z + b), v(x - a, y + h, z + b)];
  const tris: Vector3[][] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    tris.push([lo[i], lo[j], hi[j]], [lo[i], hi[j], hi[i]]);
  }
  tris.push([hi[0], hi[1], hi[2]], [hi[0], hi[2], hi[3]], [lo[0], lo[1], lo[2]], [lo[0], lo[2], lo[3]]);
  solid(kit, mat, col, tris);
}

/** A gabled roof over w x d (ridge along z, or along x if `acrossX`), plus overhang o, eaves at y, h to the ridge. */
export function gable(kit: Kit, mat: Mat, col: Col, w: number, d: number, h: number, y: number, o = 0.4, acrossX = false, x = 0, z = 0): void {
  const A = (acrossX ? d : w) / 2 + o;
  const B = (acrossX ? w : d) / 2 + o;
  const P = (s: number, yy: number, t: number) => (acrossX ? v(x + t, yy, z + s) : v(x + s, yy, z + t));
  const a0 = P(-A, y, -B), a1 = P(-A, y, B), b0 = P(A, y, -B), b1 = P(A, y, B), r0 = P(0, y + h, -B), r1 = P(0, y + h, B);
  solid(kit, mat, col, [[a0, a1, r1], [a0, r1, r0], [b0, b1, r1], [b0, r1, r0], [a0, b0, r0], [a1, b1, r1], [a0, b0, b1], [a0, b1, a1]]);
}

/** The wall's gable ends under a gable(): triangles of wall from y to the roof's underside. */
export function gableEnds(kit: Kit, mat: Mat, col: Col, w: number, d: number, h: number, y: number, o = 0.4, acrossX = false): void {
  const A = (acrossX ? d : w) / 2;
  const hh = h * (A / (A + o));
  const s = acrossX ? d : w;
  const t = 0.3;
  for (const side of [-1, 1]) {
    const z = side * ((acrossX ? w : d) / 2 - t / 2);
    kit.push(new Matrix4().makeRotationY(acrossX ? Math.PI / 2 : 0));
    plate(kit, mat, col, [[-s / 2, y], [s / 2, y], [0, y + hh]], t, z);
    kit.pop();
  }
}

/** A flat plate: a polygon in local x-y (with optional arched holes), t thick, centred on z. */
export function plate(kit: Kit, mat: Mat, col: Col, outline: V2[], t: number, z = 0, holes: Arch[] = []): void {
  const sh = new Shape();
  sh.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) sh.lineTo(outline[i][0], outline[i][1]);
  sh.closePath();
  for (const h of holes) sh.holes.push(archPath(h));
  const g = new ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, z - t / 2);
  kit.add(mat, g, col);
}

/** An opening: centre x, sill y, width w, height h (to the crown of its round arch, or flat if `flat`). */
export interface Arch {
  x: number;
  y: number;
  w: number;
  h: number;
  flat?: boolean;
}

function archPath(a: Arch): Path {
  const p = new Path();
  const r = a.w / 2;
  const spring = a.flat ? a.y + a.h : a.y + a.h - r;
  // holes wind clockwise
  p.moveTo(a.x - r, a.y);
  p.lineTo(a.x - r, spring);
  if (a.flat) p.lineTo(a.x + r, spring);
  else p.absarc(a.x, spring, r, Math.PI, 0, true);
  p.lineTo(a.x + r, a.y);
  p.lineTo(a.x - r, a.y);
  return p;
}

/** A wall along x from -w/2 to w/2, h high, t thick, at z, pierced by arches; dark recesses behind them if `backed`. */
export function archWall(kit: Kit, mat: Mat, col: Col, w: number, h: number, t: number, z: number, arches: Arch[], backed: Col | null = null): void {
  plate(kit, mat, col, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], t, z, arches);
  if (backed !== null) for (const a of arches) kit.box('wood', backed, a.w, a.h, 0.1, a.x, a.y, z + t / 2 + 0.6);
}

/** A row of n round-arched openings, centred, each w wide and h high from sill y, at a pitch. */
export function arcade(n: number, pitch: number, y: number, w: number, h: number, flat = false): Arch[] {
  const out: Arch[] = [];
  for (let i = 0; i < n; i++) out.push({ x: (i - (n - 1) / 2) * pitch, y, w, h, flat });
  return out;
}

/** A hemispherical dome, radius r, its base at y. */
export function dome(kit: Kit, mat: Mat, col: Col, r: number, y: number, seg = 12, x = 0, z = 0, squash = 1): void {
  const g = new SphereGeometry(r, seg, Math.max(3, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, squash, 1);
  g.translate(x, y, z);
  kit.add(mat, g, col);
}

// ---------------------------------------------------------------- facades

export interface PaneOpts {
  /** Window width and height (m). */
  ww: number;
  wh: number;
  /** Centre-to-centre spacing along each face. */
  pitch: number;
  /** Sill heights of the storeys. */
  ys: number[];
  /** Which faces: front (-z), back (+z), left (-x), right (+x). Default all. */
  faces?: ('f' | 'b' | 'l' | 'r')[];
  /** A hood or lintel above each window (Italianate), in this material and colour. */
  hood?: [Mat, Col];
  /** Leave this much plain wall at each end of a face. */
  margin?: number;
}

/** Windows on the faces of a w x d body centred at (x, z): dark glazed panes that light up at night (the 'glow' material). */
export function panes(kit: Kit, w: number, d: number, o: PaneOpts, x = 0, z = 0): void {
  const faces = o.faces ?? ['f', 'b', 'l', 'r'];
  const m = o.margin ?? o.pitch * 0.4;
  const t = 0.18;
  for (const f of faces) {
    const len = f === 'f' || f === 'b' ? w : d;
    const n = Math.max(1, Math.floor((len - 2 * m) / o.pitch) + 1);
    const span = (n - 1) * o.pitch;
    for (let i = 0; i < n; i++) {
      const s = -span / 2 + i * o.pitch;
      for (const y of o.ys) {
        if (f === 'f' || f === 'b') {
          const zz = z + (f === 'f' ? -d / 2 : d / 2);
          kit.box('glow', LA.glass, o.ww, o.wh, t, x + s, y, zz);
          if (o.hood) kit.box(o.hood[0], o.hood[1], o.ww + 0.5, 0.35, t + 0.25, x + s, y + o.wh, zz);
        } else {
          const xx = x + (f === 'l' ? -w / 2 : w / 2);
          kit.box('glow', LA.glass, t, o.wh, o.ww, xx, y, z + s);
          if (o.hood) kit.box(o.hood[0], o.hood[1], t + 0.25, 0.35, o.ww + 0.5, xx, y + o.wh, z + s);
        }
      }
    }
  }
}

/** A cornice: a projecting band round a w x d body at y. */
export function cornice(kit: Kit, mat: Mat, col: Col, w: number, d: number, y: number, h = 0.8, out = 0.5, x = 0, z = 0): void {
  kit.box(mat, col, w + 2 * out, h, d + 2 * out, x, y, z);
}

/** A string course or belt: a thin band round the body. */
export function band(kit: Kit, mat: Mat, col: Col, w: number, d: number, y: number, h = 0.3, out = 0.12, x = 0, z = 0): void {
  kit.box(mat, col, w + 2 * out, h, d + 2 * out, x, y, z);
}

/** A covered veranda (corredor) along a face: posts, a beam and a lean-to roof, `len` long, `depth` deep, at the face z0 (outward -z). */
export function corredor(kit: Kit, len: number, depth: number, h: number, z0: number, posts: number, roofCol: Col = LA.tile, roofMat: Mat = 'tile', postCol: Col = LA.timber): void {
  const zf = z0 - depth;
  for (let i = 0; i < posts; i++) {
    const x = -len / 2 + 0.3 + ((len - 0.6) * i) / Math.max(1, posts - 1);
    kit.box('wood', postCol, 0.28, h, 0.28, x, 0, zf + 0.2);
  }
  kit.box('wood', postCol, len, 0.3, 0.3, 0, h, zf + 0.2);
  // the lean-to: a sloping slab from the wall down to the posts
  kit.push(new Matrix4().makeTranslation(0, h + 0.15, (z0 + zf) / 2).multiply(new Matrix4().makeRotationX(-Math.atan2(0.8, depth))));
  kit.box(roofMat, roofCol, len + 0.4, 0.14, Math.hypot(depth + 0.4, 0.8), 0, 0, 0);
  kit.pop();
  kit.box('earth', 0xb8a88a, len, 0.15, depth, 0, 0, (z0 + zf) / 2);
}

/** A flat roof slab with a low parapet (adobe and commercial blocks). */
export function flatRoof(kit: Kit, w: number, d: number, y: number, col: Col = LA.brea, parapet = 0, wallMat: Mat = 'plaster', wallCol: Col = LA.adobe): void {
  kit.box('earth', col, w - 0.2, 0.25, d - 0.2, 0, y - 0.1, 0);
  if (parapet > 0) {
    const t = 0.35;
    kit.box(wallMat, wallCol, w, parapet, t, 0, y, -d / 2 + t / 2);
    kit.box(wallMat, wallCol, w, parapet, t, 0, y, d / 2 - t / 2);
    kit.box(wallMat, wallCol, t, parapet, d - 2 * t, -w / 2 + t / 2, y, 0);
    kit.box(wallMat, wallCol, t, parapet, d - 2 * t, w / 2 - t / 2, y, 0);
  }
}

/** A door: a dark panel standing just proud of the front (-z) face at x. */
export function door(kit: Kit, x: number, zFace: number, w: number, h: number, col: Col = LA.timberDark, arched = false): void {
  kit.box('wood', col, w, arched ? h - w / 2 : h, 0.22, x, 0, zFace);
  if (arched) {
    kit.push(new Matrix4().makeTranslation(x, h - w / 2, zFace));
    plate(kit, 'wood', col, half(w / 2, 6), 0.22, 0);
    kit.pop();
  }
}

/** The upper half of a circle as a polygon (for arched door heads). */
function half(r: number, n: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (Math.PI * i) / n;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** A plain box body w x d from y0 to y1 with a plinth: the shell most blocks start from. */
export function body(kit: Kit, mat: Mat, col: Col, w: number, d: number, h: number, plinth: [Mat, Col, number] | null = null, x = 0, z = 0): void {
  kit.box(mat, col, w, h, d, x, 0, z);
  if (plinth) kit.box(plinth[0], plinth[1], w + 0.2, plinth[2], d + 0.2, x, 0, z);
}

/** A bell hung in an opening. */
export function bell(kit: Kit, x: number, y: number, z: number, r = 0.45): void {
  kit.cyl('metal', LA.bronze, r * 0.45, r, r * 1.4, x, y, z, 8);
  kit.box('wood', LA.timberDark, r * 2.6, 0.15, 0.2, x, y + r * 1.4, z);
}
