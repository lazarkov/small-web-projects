import { BoxGeometry, BufferGeometry, CylinderGeometry, Color, Float32BufferAttribute, Matrix4, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { XZ } from './transport-path';

/**
 * Geometry for the transport layer: a mesher that sweeps a cross-section
 * along a line (ballast beds, viaducts, expressway decks, runways - all into
 * one merged geometry), and a small model kit for the vehicles (boxes,
 * cylinders, lofted hulls and noses, vertex-coloured, with parts that light
 * up at night).
 */

/** One face of a cross-section: from a to b in (lateral offset, height), its outward normal, its kind and how its v runs. */
export interface ProfileSeg {
  a: [number, number];
  b: [number, number];
  n: [number, number];
  kind: number;
  /** 'off': v is the lateral offset (decks, beds); 'y': v is the height (walls). */
  v: 'off' | 'y';
  /** The a end's height is absolute (a wall down to the ground), not relative to the line. */
  absA?: boolean;
}

export class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  kind: number[] = [];
  years: number[] = [];

  /**
   * Sweep a profile along a line. pts are scene x/z, frac the fraction along
   * the whole line at each point (for drawing it out as it is built), u0 the
   * distance at the first point.
   */
  sweep(pts: XZ[], frac: number[], profile: ProfileSeg[], opened: number, closed: number, y0: number | number[] = 0, u0 = 0, vShift = 0): void {
    const n = pts.length;
    if (n < 2) return;
    // Left vectors (mitred) and distances along.
    const lx: number[] = [];
    const lz: number[] = [];
    const ms: number[] = [];
    const us: number[] = [u0];
    for (let i = 0; i < n; i++) {
      const p = pts[Math.max(0, i - 1)];
      const q = pts[Math.min(n - 1, i + 1)];
      const a = i > 0 ? norm(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) : null;
      const b = i < n - 1 ? norm(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) : null;
      let d = norm(q[0] - p[0], q[1] - p[1]);
      let m = 1;
      if (a && b) {
        d = norm(a[0] + b[0], a[1] + b[1]);
        const c = a[0] * d[0] + a[1] * d[1];
        m = 1 / Math.max(0.5, c);
      }
      lx.push(d[1]);
      lz.push(-d[0]);
      ms.push(m);
      if (i) us.push(us[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const Y = (i: number) => (typeof y0 === 'number' ? y0 : y0[i]);
    const P = (i: number, off: number, y: number, abs = false): [number, number, number] => [pts[i][0] + lx[i] * off * ms[i], abs ? y : Y(i) + y, pts[i][1] + lz[i] * off * ms[i]];
    for (const seg of profile) {
      for (let i = 0; i < n - 1; i++) {
        const A0 = P(i, seg.a[0], seg.a[1], seg.absA);
        const B0 = P(i, seg.b[0], seg.b[1]);
        const A1 = P(i + 1, seg.a[0], seg.a[1], seg.absA);
        const B1 = P(i + 1, seg.b[0], seg.b[1]);
        const N0: [number, number, number] = [lx[i] * seg.n[0], seg.n[1], lz[i] * seg.n[0]];
        const N1: [number, number, number] = [lx[i + 1] * seg.n[0], seg.n[1], lz[i + 1] * seg.n[0]];
        const v = (q: [number, number, number], end: number) => (seg.v === 'off' ? end + vShift : q[1]);
        const V = [
          { p: A0, n: N0, u: us[i], v: v(A0, seg.a[0]), f: frac[i] },
          { p: B0, n: N0, u: us[i], v: v(B0, seg.b[0]), f: frac[i] },
          { p: A1, n: N1, u: us[i + 1], v: v(A1, seg.a[0]), f: frac[i + 1] },
          { p: B1, n: N1, u: us[i + 1], v: v(B1, seg.b[0]), f: frac[i + 1] },
        ];
        this.tri(V[0], V[2], V[1], seg.kind, opened, closed);
        this.tri(V[1], V[2], V[3], seg.kind, opened, closed);
      }
    }
  }

  private tri(a: V, b: V, c: V, kind: number, opened: number, closed: number): void {
    // Wind each triangle to face along its intended normal.
    const e1 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
    const e2 = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]];
    const gx = e1[1] * e2[2] - e1[2] * e2[1];
    const gy = e1[2] * e2[0] - e1[0] * e2[2];
    const gz = e1[0] * e2[1] - e1[1] * e2[0];
    const flip = gx * a.n[0] + gy * a.n[1] + gz * a.n[2] < 0;
    for (const v of flip ? [a, c, b] : [a, b, c]) {
      this.pos.push(v.p[0], v.p[1], v.p[2]);
      this.nor.push(v.n[0], v.n[1], v.n[2]);
      this.uv.push(v.u, v.v);
      this.kind.push(kind);
      this.years.push(opened, closed, v.f);
    }
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aUV', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aKind', new Float32BufferAttribute(this.kind, 1));
    g.setAttribute('aYears', new Float32BufferAttribute(this.years, 3));
    g.computeBoundingSphere();
    return g;
  }
}

interface V {
  p: [number, number, number];
  n: [number, number, number];
  u: number;
  v: number;
  f: number;
}

function norm(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

// --- Cross-sections -------------------------------------------------------

/** A ballast bed on the ground: a low trapezoid, the track pattern on top. */
export function bedProfile(half: number, h: number, kind: number): ProfileSeg[] {
  return [
    { a: [-half, h], b: [half, h], n: [0, 1], kind, v: 'off' },
    { a: [half, h], b: [half + h * 1.6, 0], n: [0.5, 0.85], kind: 4, v: 'off' },
    { a: [-half - h * 1.6, 0], b: [-half, h], n: [-0.5, 0.85], kind: 4, v: 'off' },
  ];
}

/** A deck on piers: top (kind), parapets, sides and soffit in concrete - or brick walls down to the ground. */
export function deckProfile(half: number, top: number, thick: number, kind: number, parapet: number, brick = false): ProfileSeg[] {
  const bot = top - thick;
  const segs: ProfileSeg[] = [{ a: [-half, top], b: [half, top], n: [0, 1], kind, v: 'off' }];
  if (brick) {
    segs.push(
      { a: [half, 0], b: [half, top + parapet], n: [1, 0], kind: 8, v: 'y', absA: true },
      { a: [-half, 0], b: [-half, top + parapet], n: [-1, 0], kind: 8, v: 'y', absA: true },
    );
  } else {
    segs.push(
      { a: [half, bot], b: [half, top + parapet], n: [1, 0], kind: 3, v: 'y' },
      { a: [-half, bot], b: [-half, top + parapet], n: [-1, 0], kind: 3, v: 'y' },
      { a: [-half, bot], b: [half, bot], n: [0, -1], kind: 3, v: 'off' },
    );
  }
  if (parapet > 0) {
    const w = 0.04;
    segs.push(
      { a: [half - w, top + parapet], b: [half, top + parapet], n: [0, 1], kind: 3, v: 'off' },
      { a: [-half, top + parapet], b: [-half + w, top + parapet], n: [0, 1], kind: 3, v: 'off' },
      { a: [half - w, top], b: [half - w, top + parapet], n: [-1, 0], kind: 3, v: 'y' },
      { a: [-half + w, top], b: [-half + w, top + parapet], n: [1, 0], kind: 3, v: 'y' },
    );
  }
  return segs;
}

/** A flat strip just above the ground (tram streets, runways). */
export function flatProfile(half: number, y: number, kind: number): ProfileSeg[] {
  return [{ a: [-half, y], b: [half, y], n: [0, 1], kind, v: 'off' }];
}

/** The monorail's concrete beam. */
export function beamProfile(top: number): ProfileSeg[] {
  const h = 0.08;
  const bot = top - 0.16;
  return [
    { a: [-h, top], b: [h, top], n: [0, 1], kind: 7, v: 'off' },
    { a: [h, bot], b: [h, top], n: [1, 0], kind: 7, v: 'y' },
    { a: [-h, bot], b: [-h, top], n: [-1, 0], kind: 7, v: 'y' },
    { a: [-h, bot], b: [h, bot], n: [0, -1], kind: 3, v: 'off' },
  ];
}

/** A pier: two columns and a cap beam, unit size (x along -0.5..0.5, y 0..1, z across -0.5..0.5). */
export function pierGeometry(): BufferGeometry {
  const parts = [
    new BoxGeometry(1, 0.88, 0.26).translate(0, 0.44, -0.37),
    new BoxGeometry(1, 0.88, 0.26).translate(0, 0.44, 0.37),
    new BoxGeometry(1.1, 0.12, 1).translate(0, 0.94, 0),
  ];
  for (const p of parts) p.deleteAttribute('uv');
  return mergeGeometries(parts)!;
}

// --- Model kit ----------------------------------------------------------------

/** Accumulates coloured parts into one geometry (position, normal, color, aLit). */
export class Kit {
  private parts: BufferGeometry[] = [];
  private readonly m = new Matrix4();

  /** Add any geometry in one colour. */
  geom(g: BufferGeometry, color: string | number, lit = 0): this {
    const gi = g.index ? g.toNonIndexed() : g;
    gi.deleteAttribute('uv');
    const n = gi.getAttribute('position').count;
    const c = new Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    gi.setAttribute('color', new Float32BufferAttribute(col, 3));
    gi.setAttribute('aLit', new Float32BufferAttribute(new Float32Array(n).fill(lit), 1));
    this.parts.push(gi);
    return this;
  }

  /** A box centred at (x, y, z), size (sx, sy, sz), turned ry about y. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | number, lit = 0, ry = 0, rz = 0): this {
    const g = new BoxGeometry(sx, sy, sz);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    return this.geom(g.translate(x, y, z), color, lit);
  }

  /** A cylinder along an axis ('x' | 'y' | 'z'), centred at (x, y, z). */
  cyl(x: number, y: number, z: number, r: number, len: number, axis: 'x' | 'y' | 'z', color: string | number, seg = 10, lit = 0, r2 = r): this {
    const g = new CylinderGeometry(r2, r, len, seg, 1);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.geom(g.translate(x, y, z), color, lit);
  }

  sphere(x: number, y: number, z: number, r: number, color: string | number, lit = 0, sx = 1, sy = 1, sz = 1): this {
    const g = new SphereGeometry(r, 10, 6);
    g.applyMatrix4(this.m.makeScale(sx, sy, sz));
    return this.geom(g.translate(x, y, z), color, lit);
  }

  /** A lofted solid along x: sections at xs, each a closed ring of (z, y) points (same count). */
  loft(xs: number[], rings: [number, number][][], color: string | number, lit = 0, caps = true): this {
    const pos: number[] = [];
    const k = rings[0].length;
    const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let s = 0; s < xs.length - 1; s++) {
      for (let j = 0; j < k; j++) {
        const j2 = (j + 1) % k;
        const p = (si: number, ji: number) => [xs[si], rings[si][ji][1], rings[si][ji][0]];
        quad(p(s, j), p(s + 1, j), p(s + 1, j2), p(s, j2));
      }
    }
    if (caps) {
      for (const [si, flip] of [[0, true], [xs.length - 1, false]] as [number, boolean][]) {
        const r = rings[si];
        let cz = 0;
        let cy = 0;
        for (const q of r) {
          cz += q[0] / k;
          cy += q[1] / k;
        }
        for (let j = 0; j < k; j++) {
          const j2 = (j + 1) % k;
          const a = [xs[si], cy, cz];
          const b = [xs[si], r[j][1], r[j][0]];
          const c = [xs[si], r[j2][1], r[j2][0]];
          if (flip) pos.push(...a, ...b, ...c);
          else pos.push(...a, ...c, ...b);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    // Orient faces outward from the loft's axis, then flat normals.
    fixOutward(g);
    g.computeVertexNormals();
    return this.geom(g, color, lit);
  }

  /** Apply a transform to everything added so far. */
  transform(m: Matrix4): this {
    for (const p of this.parts) p.applyMatrix4(m);
    return this;
  }

  build(): BufferGeometry {
    const g = mergeGeometries(this.parts)!;
    g.computeBoundingSphere();
    return g;
  }
}

/** Make every triangle face away from the centroid of the mesh's x-axis line (convex-ish lofts). */
function fixOutward(g: BufferGeometry): void {
  const p = g.getAttribute('position').array as Float32Array;
  let cy = 0;
  let cz = 0;
  const n = p.length / 3;
  for (let i = 0; i < n; i++) {
    cy += p[i * 3 + 1] / n;
    cz += p[i * 3 + 2] / n;
  }
  let cxMin = Infinity;
  let cxMax = -Infinity;
  for (let i = 0; i < n; i++) {
    cxMin = Math.min(cxMin, p[i * 3]);
    cxMax = Math.max(cxMax, p[i * 3]);
  }
  const cx = (cxMin + cxMax) / 2;
  for (let t = 0; t < n; t += 3) {
    const a = t * 3;
    const b = a + 3;
    const c = a + 6;
    const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const nx = e1[1] * e2[2] - e1[2] * e2[1];
    const ny = e1[2] * e2[0] - e1[0] * e2[2];
    const nz = e1[0] * e2[1] - e1[1] * e2[0];
    const mx = (p[a] + p[b] + p[c]) / 3;
    const my = (p[a + 1] + p[b + 1] + p[c + 1]) / 3;
    const mz = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
    // Outward: radial from the axis for side faces, along x for the caps.
    const isCap = Math.abs(nx) > Math.hypot(ny, nz) * 2;
    const ox = isCap ? mx - cx : 0;
    const dot = nx * ox + ny * (isCap ? 0 : my - cy) + nz * (isCap ? 0 : mz - cz);
    if (dot < 0) {
      for (let k = 0; k < 3; k++) {
        const tmp = p[b + k];
        p[b + k] = p[c + k];
        p[c + k] = tmp;
      }
    }
  }
}
