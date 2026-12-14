import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, Vector2, Vector3, type ColorRepresentation } from 'three';

import { groundAt } from '../../city/ground';
import { UNIT, type Kit, type Mat } from '../../city/layers/old-kit';

/**
 * English building blocks for London's landmarks before 1900, on top of the
 * old kit (src/city/layers/old-kit.ts): pitched and hipped roofs, spires,
 * domes (lathes), battlements, rows of windows (lit at night), arch bridges
 * cut from one outline, slabs, scaffolds. All in local metres of the frame
 * a `Sites.at()` placed; everything is baked into the kit's merged meshes.
 *
 * Material roles in London (the layer re-skins some of the old kit's):
 *   stone    ragstone, granite, Roman walls, plain stone
 *   lacquer  floodlit stone: Portland and Caen stone of the great landmarks (lit at night from the 1930s)
 *   earth    brick (red Tudor, London stock, Victorian red)
 *   tile     slate and lead roofs; copper  lead and copper domes and spires
 *   plaster  render, whitewash, timber-framed infill; wood  timber, thatch
 *   metal    iron, steel, gilding; glow  windows (dark by day, lit at night); lantern  clock faces and lamps
 */

export type LL = [number, number];
export type C3 = ColorRepresentation;

export const C = {
  rag: 0xbab2a2,
  ragDark: 0x9c9586,
  roman: 0xc9bca2,
  romanTile: 0xa45a40,
  portland: 0xf0e9da,
  portlandOld: 0xdcd3bf,
  caen: 0xe8dec6,
  granite: 0xbcb7ae,
  brick: 0xa2513b,
  brickDark: 0x7d3d2e,
  stock: 0xb99f73,
  lead: 0x8a9096,
  slate: 0x575d66,
  tileRed: 0x9a5a42,
  timber: 0x4d3727,
  oak: 0x6e5238,
  plaster: 0xe9e0cb,
  thatch: 0xa48a57,
  gold: 0xd6a842,
  iron: 0x3a4a42,
  white: 0xf1eee6,
  win: 0x24272c,
  clock: 0xf2ecd8,
};

// ---------------------------------------------------------------- placing

/** Places sites and gives their pieces lives, with the ground under each site (hills) added. */
export class Sites {
  /** Ground at the current site, world units. */
  g = 0;
  constructor(
    public k: Kit,
    public toXZ: (lon: number, lat: number) => [number, number],
    public lite: boolean,
  ) {}
  /** Put the frame's origin at [lon, lat] on the ground; local -z faces compass `heading`. */
  at(lon: number, lat: number, heading = 0, dx = 0, dz = 0): this {
    const [x, z] = this.toXZ(lon, lat);
    const a = (heading * Math.PI) / 180;
    // dx, dz: an offset in metres in the site's own frame (x right, z back)
    const wx = x + (dx * Math.cos(a) - dz * Math.sin(a)) / UNIT;
    const wz = z + (dx * Math.sin(a) + dz * Math.cos(a)) / UNIT;
    return this.atXZ(wx, wz, heading);
  }
  /** The same at scene [x, z]. */
  atXZ(x: number, z: number, heading = 0): this {
    this.g = groundAt(x, z);
    this.k.place(x, this.g, z, heading);
    return this;
  }
  /** What follows rises from local height `base` (m) between years a and b, stands until `to`, then sinks over `fall` years. */
  life(a: number, b: number, o: { to?: number | null; fall?: number; burn?: 0 | 1 | 2 } = {}, base = 0): this {
    this.k.piece({ from: b, rise: Math.max(0.05, b - a), to: o.to ?? null, fall: o.fall, burn: o.burn }, this.g + base / UNIT);
    return this;
  }
}

// ---------------------------------------------------------------- geometry

const va = new Vector3(), vb = new Vector3(), vc = new Vector3(), vn = new Vector3(), vm = new Vector3();

/** Flat triangles (xyz triples), each turned to face away from the point c: for convex pieces. */
export function tris(k: Kit, mat: Mat, col: C3, t: number[], c: [number, number, number]): void {
  for (let i = 0; i < t.length; i += 9) {
    va.fromArray(t, i);
    vb.fromArray(t, i + 3);
    vc.fromArray(t, i + 6);
    vn.subVectors(vb, va).cross(vm.subVectors(vc, va));
    vm.set((va.x + vb.x + vc.x) / 3 - c[0], (va.y + vb.y + vc.y) / 3 - c[1], (va.z + vb.z + vc.z) / 3 - c[2]);
    if (vn.dot(vm) < 0) for (let j = 0; j < 3; j++) [t[i + 3 + j], t[i + 6 + j]] = [t[i + 6 + j], t[i + 3 + j]];
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(t, 3));
  g.computeVertexNormals();
  k.add(mat, g, col);
}

export interface RoofSpec {
  w: number;
  d: number;
  h: number;
  y: number;
  x?: number;
  z?: number;
  /** Turn about y, radians. */
  ry?: number;
  /** How far the ridge stops short of each end: 0 a gable, w/2 a full hip. */
  hip?: number;
  mat?: Mat;
  col?: C3;
  /** The gable ends' material (the wall's): default the roof's. */
  endMat?: Mat;
  endCol?: C3;
}

/** A pitched roof, ridge along local z: w across, d along, h eave to ridge. */
export function roof(k: Kit, o: RoofSpec): void {
  const { w, d, h, y } = o;
  const x = o.x ?? 0, z = o.z ?? 0;
  const hip = Math.min(o.hip ?? 0, d / 2);
  const mat = o.mat ?? 'tile', col = o.col ?? C.slate;
  if (o.ry) k.push(new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(o.ry)));
  const ox = o.ry ? 0 : x, oz = o.ry ? 0 : z;
  const E1 = [ox - w / 2, y, oz - d / 2], E2 = [ox + w / 2, y, oz - d / 2], E3 = [ox + w / 2, y, oz + d / 2], E4 = [ox - w / 2, y, oz + d / 2];
  const R1 = [ox, y + h, oz - d / 2 + hip], R2 = [ox, y + h, oz + d / 2 - hip];
  const c: [number, number, number] = [ox, y + h / 3, oz];
  tris(k, mat, col, [...E1, ...E4, ...R2, ...E1, ...R2, ...R1, ...E2, ...R1, ...R2, ...E2, ...R2, ...E3], c);
  const ends = [...E1, ...R1, ...E2, ...E4, ...E3, ...R2];
  tris(k, hip > 0 ? mat : (o.endMat ?? mat), hip > 0 ? col : (o.endCol ?? col), ends, c);
  if (o.ry) k.pop();
}

/** A spire or pyramid: `sides` flat faces (4 a pyramid aligned to the axes), r to a face. */
export function spire(k: Kit, mat: Mat, col: C3, r: number, h: number, x: number, y: number, z: number, sides = 8, rTop = 0): void {
  const f = 1 / Math.cos(Math.PI / sides);
  const g = new CylinderGeometry(rTop * f, r * f, h, sides, 1, false);
  g.rotateY(Math.PI / sides);
  g.translate(x, y + h / 2, z);
  k.add(mat, g, col);
}

/** A polygonal prism (an octagonal turret, a lantern): flat faces r out. */
export function prism(k: Kit, mat: Mat, col: C3, r: number, h: number, x: number, y: number, z: number, sides = 8): void {
  spire(k, mat, col, r, h, x, y, z, sides, r);
}

/**
 * A lathe: profile [r, y] from the bottom up on the outside (faces point to
 * the right of travel), turned `seg` times; sx, sz squash it to an ellipse.
 */
export function lathe(k: Kit, mat: Mat, col: C3, prof: [number, number][], seg: number, x = 0, y = 0, z = 0, sx = 1, sz = 1, smooth = true, a0 = 0, a1 = Math.PI * 2): void {
  const n = prof.length;
  const sn: [number, number][] = [];
  for (let i = 0; i < n - 1; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1];
    const l = Math.hypot(dr, dy) || 1;
    sn.push([dy / l, -dr / l]);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const pn = (i: number, s: number): [number, number] => {
    if (!smooth) return sn[s];
    const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)];
    const m: [number, number] = [a[0] + b[0], a[1] + b[1]];
    if (a[0] * b[0] + a[1] * b[1] < 0.75) return sn[s];
    const l = Math.hypot(m[0], m[1]) || 1;
    return [m[0] / l, m[1] / l];
  };
  for (let s = 0; s < n - 1; s++) {
    for (let j = 0; j < seg; j++) {
      const t0 = a0 + ((a1 - a0) * j) / seg, t1 = a0 + ((a1 - a0) * (j + 1)) / seg;
      const P = (i: number, t: number) => [x + prof[i][0] * Math.cos(t) * sx, y + prof[i][1], z + prof[i][0] * Math.sin(t) * sz];
      const N = (i: number, t: number) => {
        const q = pn(i, s);
        return [q[0] * Math.cos(t) / sx, q[1], q[0] * Math.sin(t) / sz];
      };
      const A = P(s, t0), B = P(s, t1), Cc = P(s + 1, t1), D = P(s + 1, t0);
      const nA = N(s, t0), nB = N(s, t1), nC = N(s + 1, t1), nD = N(s + 1, t0);
      // winding: the face normal must agree with the profile's normal
      va.fromArray(A); vb.fromArray(B); vc.fromArray(Cc);
      vn.subVectors(vb, va).cross(vm.subVectors(vc, va));
      if (vn.lengthSq() < 1e-10) {
        vb.fromArray(Cc);
        vc.fromArray(D);
        vn.subVectors(vb, va).cross(vm.subVectors(vc, va));
      }
      const ex = sn[s][0] * Math.cos((t0 + t1) / 2), ey = sn[s][1], ez = sn[s][0] * Math.sin((t0 + t1) / 2);
      const flip = vn.x * ex + vn.y * ey + vn.z * ez < 0;
      if (prof[s][0] < 1e-4 && prof[s + 1][0] < 1e-4) continue;
      const quad = flip ? [A, Cc, B, A, D, Cc] : [A, B, Cc, A, Cc, D];
      const qn = flip ? [nA, nC, nB, nA, nD, nC] : [nA, nB, nC, nA, nC, nD];
      for (const p of quad) pos.push(...p);
      for (const q of qn) {
        const l = Math.hypot(q[0], q[1], q[2]) || 1;
        nor.push(q[0] / l, q[1] / l, q[2] / l);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  k.add(mat, g, col);
}

/** A dome: radius r, rising h above y (an ellipsoid quarter), with an optional flat top ring rTop for a lantern. */
export function dome(k: Kit, mat: Mat, col: C3, r: number, h: number, x: number, y: number, z: number, seg = 24, rTop = 0): void {
  const prof: [number, number][] = [];
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (Math.PI / 2);
    const rr = r * Math.cos(t);
    if (rTop > 0 && rr < rTop) {
      prof.push([rTop, h * Math.sqrt(Math.max(0, 1 - (rTop / r) ** 2))]);
      break;
    }
    prof.push([i === N ? 0 : rr, h * Math.sin(t)]);
  }
  lathe(k, mat, col, prof, seg, x, y, z);
}

/** A slab: a flat ring (x, z local metres) extruded from y0 to y1. Convex or not. */
export function slab(k: Kit, mat: Mat, col: C3, ring: [number, number][], y0: number, y1: number): void {
  const sh = new Shape(ring.map(([x, z]) => new Vector2(x, -z)));
  const g = new ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  k.add(mat, g, col);
}

/** Battlements along local x from x0 to x1 at z, on a wall top at y. */
export function merlons(k: Kit, mat: Mat, col: C3, x0: number, x1: number, z: number, y: number, t = 0.7, mh = 1.1, step = 2.4, ry = 0): void {
  const L = x1 - x0;
  const n = Math.max(1, Math.floor(L / step));
  const s = L / n;
  if (ry) k.push(new Matrix4().makeRotationY(ry));
  for (let i = 0; i < n; i++) k.box(mat, col, s * 0.55, mh, t, x0 + s * (i + 0.5), y, z);
  if (ry) k.pop();
}

/** Battlements round a w x d rectangle's top. */
export function crenel(k: Kit, mat: Mat, col: C3, w: number, d: number, y: number, x = 0, z = 0, t = 0.7, mh = 1.1, step = 2.4): void {
  k.push(new Matrix4().makeTranslation(x, 0, z));
  merlons(k, mat, col, -w / 2, w / 2, -d / 2 + t / 2, y, t, mh, step);
  merlons(k, mat, col, -w / 2, w / 2, d / 2 - t / 2, y, t, mh, step);
  merlons(k, mat, col, -d / 2, d / 2, -w / 2 + t / 2, y, t, mh, step, Math.PI / 2);
  merlons(k, mat, col, -d / 2, d / 2, w / 2 - t / 2, y, t, mh, step, Math.PI / 2);
  k.pop();
}

/**
 * Rows of windows on the four faces of a w x d block (or only some faces):
 * glow-material panes standing just proud of the wall, dark by day and lit
 * at night. `sides`: which faces, in order front (-z), back (+z), left (-x), right (+x).
 */
export function windows(k: Kit, w: number, d: number, y0: number, rows: number, rowH: number, ww: number, wh: number, step: number, sides: [boolean, boolean, boolean, boolean] = [true, true, true, true], x = 0, z = 0, col: C3 = C.win): void {
  const face = (len: number, off: number, rot: number) => {
    const n = Math.max(1, Math.floor((len - step * 0.4) / step));
    const s = len / n;
    k.push(new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(rot)));
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) k.box('glow', col, ww, wh, 0.3, -len / 2 + s * (i + 0.5), y0 + r * rowH, -off - 0.05);
    k.pop();
  };
  if (sides[0]) face(w, d / 2, 0);
  if (sides[1]) face(w, d / 2, Math.PI);
  if (sides[2]) face(d, w / 2, -Math.PI / 2);
  if (sides[3]) face(d, w / 2, Math.PI / 2);
}

export interface BridgeSpec {
  /** Arch spans (m), along the bridge. */
  spans: number[];
  /** Pier widths between the arches (spans.length - 1), or one width for all. */
  piers: number[] | number;
  /** Abutment length at each end (m). */
  abut: number;
  /** Arch rise above the springing (per arch, or one). */
  rise: number[] | number;
  /** Springing height above the foot. */
  spring: number;
  /** Deck top and the piers' foot (local y). */
  deck: number;
  foot: number;
  /** Width across. */
  W: number;
  shape?: 'round' | 'point';
  mat?: Mat;
  col?: C3;
}

/** An arch bridge's body cut as one outline (deck, abutments, piers, arches) and extruded across; along local z, centred. Returns its length. */
export function archBridge(k: Kit, o: BridgeSpec): number {
  const n = o.spans.length;
  const pier = (i: number) => (Array.isArray(o.piers) ? o.piers[i] : o.piers);
  const rise = (i: number) => (Array.isArray(o.rise) ? o.rise[i] : o.rise);
  let L = 2 * o.abut;
  for (let i = 0; i < n; i++) L += o.spans[i] + (i < n - 1 ? pier(i) : 0);
  const pts: Vector2[] = [new Vector2(-L / 2, o.foot)];
  let u = -L / 2 + o.abut;
  pts.push(new Vector2(u, o.foot));
  for (let i = 0; i < n; i++) {
    const s = o.spans[i], r = rise(i);
    pts.push(new Vector2(u, o.foot + o.spring));
    const N = 10;
    for (let j = 1; j < N; j++) {
      const t = j / N;
      if (o.shape === 'point') {
        // two circle arcs meeting at a point (an equilateral arch, scaled to its rise)
        const left = t <= 0.5;
        const th = left ? Math.PI - (Math.PI / 3) * (t / 0.5) : (Math.PI / 3) * ((1 - t) / 0.5);
        const cu = left ? u + s : u;
        const pu = cu + s * Math.cos(th);
        const pv = (s * Math.sin(th) * r) / (0.866 * s);
        pts.push(new Vector2(pu, o.foot + o.spring + pv));
      } else {
        const th = Math.PI * t;
        pts.push(new Vector2(u + s / 2 - (s / 2) * Math.cos(th), o.foot + o.spring + r * Math.sin(th)));
      }
    }
    pts.push(new Vector2(u + s, o.foot + o.spring));
    pts.push(new Vector2(u + s, o.foot));
    u += s;
    if (i < n - 1) {
      u += pier(i);
      pts.push(new Vector2(u, o.foot));
    }
  }
  pts.push(new Vector2(L / 2, o.foot), new Vector2(L / 2, o.deck), new Vector2(-L / 2, o.deck));
  const g = new ExtrudeGeometry(new Shape(pts), { depth: o.W, bevelEnabled: false, curveSegments: 1 });
  g.rotateY(Math.PI / 2);
  g.translate(-o.W / 2, 0, 0);
  k.add(o.mat ?? 'stone', g, o.col ?? C.granite);
  return L;
}

/** Where along a bridge (local z, from -L/2) each pier's middle stands. */
export function pierCentres(spans: number[], piers: number[] | number, abut: number): { z: number; w: number }[] {
  const pier = (i: number) => (Array.isArray(piers) ? piers[i] : piers);
  let L = 2 * abut;
  for (let i = 0; i < spans.length; i++) L += spans[i] + (i < spans.length - 1 ? pier(i) : 0);
  const out: { z: number; w: number }[] = [];
  let u = -L / 2 + abut;
  for (let i = 0; i < spans.length - 1; i++) {
    u += spans[i];
    out.push({ z: u + pier(i) / 2, w: pier(i) });
    u += pier(i);
  }
  return out;
}

/** Timber scaffolding round a w x d footprint up to height h (give it the building's rising life, ending as it is done). */
export function scaffold(k: Kit, w: number, d: number, h: number, x = 0, z = 0, step = 4): void {
  const ox = w / 2 + 1.2, oz = d / 2 + 1.2;
  const nx = Math.max(1, Math.round((2 * ox) / step)), nz = Math.max(1, Math.round((2 * oz) / step));
  for (let i = 0; i <= nx; i++)
    for (const s of [-1, 1]) k.box('wood', C.oak, 0.25, h, 0.25, x - ox + (2 * ox * i) / nx, 0, z + s * oz);
  for (let i = 1; i < nz; i++)
    for (const s of [-1, 1]) k.box('wood', C.oak, 0.25, h, 0.25, x + s * ox, 0, z - oz + (2 * oz * i) / nz);
  for (let y = 3; y < h; y += 3.5) {
    for (const s of [-1, 1]) {
      k.box('wood', C.oak, 2 * ox, 0.2, 0.9, x, y, z + s * oz);
      k.box('wood', C.oak, 0.9, 0.2, 2 * oz, x + s * ox, y, z);
    }
  }
}

/** Points along a polyline every `step` (with the segment's compass heading): for walls, rows of houses. */
export function walk(pts: [number, number][], step: number): { x: number; z: number; heading: number; len: number }[] {
  const out: { x: number; z: number; heading: number; len: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / step));
    const heading = (Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI;
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading, len: L / n });
    }
  }
  return out;
}

// ---------------------------------------------------------------- churches and towers

export interface ChurchSpec {
  /** East end (local z, -z is east) and west end. */
  zE: number;
  zW: number;
  naveW: number;
  naveH: number;
  /** Aisle width each side (0: none) and wall height. */
  aisleW?: number;
  aisleH?: number;
  /** Crossing and transepts: z of the crossing's centre, overall length across, width. */
  crossZ?: number;
  transL?: number;
  transW?: number;
  apse?: boolean;
  mat?: Mat;
  col?: C3;
  roofMat?: Mat;
  roofCol?: C3;
  /** Gothic: buttresses (flying ones over aisles), pinnacles and tall windows. */
  gothic?: boolean;
  /** Bay spacing for buttresses and windows. */
  bay?: number;
  lite?: boolean;
  /** Pitch of the main roof: ridge height as a fraction of the nave's width. */
  pitch?: number;
}

/** A church's body: nave (and aisles), transepts, apse; buttresses, pinnacles and lit windows if gothic. */
export function church(k: Kit, o: ChurchSpec): void {
  const mat = o.mat ?? 'stone', col = o.col ?? C.rag;
  const rm = o.roofMat ?? 'tile', rc = o.roofCol ?? C.lead;
  const L = o.zW - o.zE, zc = (o.zW + o.zE) / 2;
  const aw = o.aisleW ?? 0, ah = o.aisleH ?? o.naveH * 0.5;
  const bay = o.bay ?? 6;
  const pitch = o.pitch ?? 0.5;
  k.box(mat, col, o.naveW, o.naveH, L, 0, 0, zc);
  roof(k, { w: o.naveW + 0.6, d: L + 0.4, h: o.naveW * pitch, y: o.naveH, z: zc, mat: rm, col: rc, endMat: mat, endCol: col });
  if (aw > 0)
    for (const sx of [-1, 1]) {
      k.box(mat, col, aw, ah, L - 2, sx * (o.naveW / 2 + aw / 2), 0, zc);
      // a lean-to roof against the clerestory
      tris(k, rm, rc, leanTo(sx * (o.naveW / 2), sx * (o.naveW / 2 + aw + 0.4), ah, ah + aw * 0.35, o.zE + 1, o.zW - 1), [sx * (o.naveW / 2 + aw), ah - 4, zc]);
    }
  if (o.transL && o.transW !== undefined) {
    const cz = o.crossZ ?? zc;
    k.box(mat, col, o.transL, o.naveH, o.transW, 0, 0, cz);
    roof(k, { w: o.transW + 0.6, d: o.transL + 0.4, h: o.transW * pitch, y: o.naveH, z: cz, ry: Math.PI / 2, mat: rm, col: rc, endMat: mat, endCol: col });
  }
  if (o.apse) {
    k.cyl(mat, col, o.naveW / 2, o.naveW / 2, o.naveH, 0, 0, o.zE, 12);
    spire(k, rm, rc, o.naveW / 2 + 0.3, o.naveW * pitch, 0, o.naveH, o.zE, 12);
  }
  if (!o.gothic) {
    // round-headed windows in the walls
    windows(k, o.naveW, L, o.naveH * 0.45, 1, 0, 1.6, o.naveH * 0.35, bay, [false, false, aw === 0, aw === 0], 0, zc);
    return;
  }
  // Gothic: tall windows in the aisles and the clerestory, buttresses with pinnacles, flying buttresses
  const n = Math.max(1, Math.floor((L - 4) / bay));
  const lite = o.lite;
  for (let i = 0; i <= n; i++) {
    const z = o.zE + 2 + ((L - 4) * i) / n;
    if (o.transL && Math.abs(z - (o.crossZ ?? zc)) < (o.transW ?? 0) / 2 + 1) continue;
    for (const sx of [-1, 1]) {
      const xo = sx * (o.naveW / 2 + aw);
      k.box(mat, col, 1.6, ah + 1.5, 1.4, xo + sx * 0.6, 0, z);
      if (!lite) spire(k, mat, col, 0.6, 2.8, xo + sx * 0.6, ah + 1.5, z, 4);
      if (aw > 0) k.beam(mat, col, new Vector3(xo + sx * 0.6, ah + 1.2, z), new Vector3(sx * (o.naveW / 2 + 0.3), o.naveH - 2, z), 0.7, 1);
      if (i < n) {
        const zm = z + (L - 4) / n / 2;
        k.box('glow', C.win, 0.3, ah * 0.6, bay * 0.45, xo + sx * 0.05, ah * 0.18, zm);
        k.box('glow', C.win, 0.3, (o.naveH - ah) * 0.55, bay * 0.45, sx * (o.naveW / 2 + 0.05), ah + 1.5, zm);
      }
    }
  }
}

/** A lean-to roof's triangles: from the wall at x0 (top yHi) down to the eave at x1 (yLo), along z0..z1. */
function leanTo(x0: number, x1: number, yLo: number, yHi: number, z0: number, z1: number): number[] {
  const a = [x0, yHi, z0], b = [x0, yHi, z1], c = [x1, yLo, z1], d = [x1, yLo, z0];
  return [...a, ...b, ...c, ...a, ...c, ...d];
}

export interface TowerSpec {
  w: number;
  h: number;
  x?: number;
  z?: number;
  y?: number;
  mat?: Mat;
  col?: C3;
  /** A spire above the tower (height), its material. */
  spire?: number;
  spireMat?: Mat;
  spireCol?: C3;
  spireSides?: number;
  /** Corner pinnacles (height) and battlements. */
  pinnacles?: number;
  battlements?: boolean;
  /** Belfry openings (lit at night), and a clock face per side at this height. */
  belfry?: boolean;
  clock?: number;
  lite?: boolean;
}

/** A square church or castle tower: buttressed corners, battlements, pinnacles, belfry openings, a spire. Returns its top. */
export function tower(k: Kit, o: TowerSpec): number {
  const x = o.x ?? 0, z = o.z ?? 0, y = o.y ?? 0;
  const mat = o.mat ?? 'stone', col = o.col ?? C.rag;
  const w = o.w, h = o.h;
  k.box(mat, col, w, h, w, x, y, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(mat, col, w * 0.16, h * 0.96, w * 0.16, x + sx * w * 0.47, y, z + sz * w * 0.47);
  if (o.belfry) windows(k, w, w, y + h * 0.78, 1, 0, w * 0.18, h * 0.13, w * 0.33, [true, true, true, true], x, z);
  if (o.clock) for (let i = 0; i < 4; i++) clockFace(k, w * 0.3, x, y + o.clock, z, w / 2 + 0.1, (i * Math.PI) / 2);
  if (o.battlements && !o.lite) crenel(k, mat, col, w + 0.4, w + 0.4, y + h, x, z, 0.6, 1.1, 2);
  if (o.pinnacles) for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(k, mat, col, w * 0.08, o.pinnacles, x + sx * w * 0.45, y + h, z + sz * w * 0.45, 4);
  let top = y + h;
  if (o.spire) {
    spire(k, o.spireMat ?? 'tile', o.spireCol ?? C.lead, w * 0.42, o.spire, x, top, z, o.spireSides ?? 8);
    top += o.spire;
  }
  return top;
}

/** A clock dial (lit at night) on a face `off` out from (x, z), turned ry about the vertical. */
export function clockFace(k: Kit, r: number, x: number, y: number, z: number, off: number, ry: number, mat: Mat = 'lantern', col: C3 = C.clock): void {
  const g = new CylinderGeometry(r, r, 0.3, 20);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, -off);
  g.rotateY(ry);
  g.translate(x, 0, z);
  k.add(mat, g, col);
}

export interface PorticoSpec {
  /** Columns: how many, from x0 to x1 at z, standing on y, their radius and height. */
  n: number;
  x0: number;
  x1: number;
  z: number;
  y: number;
  r: number;
  h: number;
  /** Depth back to the wall (the pediment's roof runs that deep), and the pediment's height (0: an entablature and balustrade only). */
  depth: number;
  ped: number;
  mat?: Mat;
  col?: C3;
  lite?: boolean;
}

/** A classical portico or colonnade: columns, entablature, pediment. */
export function portico(k: Kit, o: PorticoSpec): void {
  const mat = o.mat ?? 'lacquer', col = o.col ?? C.portland;
  const w = o.x1 - o.x0, cx = (o.x0 + o.x1) / 2;
  for (let i = 0; i < o.n; i++) {
    const x = o.n === 1 ? cx : o.x0 + (w * i) / (o.n - 1);
    k.cyl(mat, col, o.r * 0.88, o.r, o.h, x, o.y, o.z, o.lite ? 8 : 12);
  }
  const eh = o.r * 2.2;
  k.box(mat, col, w + o.r * 3, eh, o.depth + o.r * 2, cx, o.y + o.h, o.z + o.depth / 2);
  k.box(mat, col, w + o.r * 3, 0.6, o.depth + o.r * 2, cx, o.y - 0.6, o.z + o.depth / 2);
  if (o.ped > 0) roof(k, { w: w + o.r * 3.4, d: o.depth + o.r * 2.4, h: o.ped, y: o.y + o.h + eh, x: cx, z: o.z + o.depth / 2, mat: 'tile', col: C.lead, endMat: mat, endCol: col });
  else k.box(mat, col, w + o.r * 3, 1.1, 0.5, cx, o.y + o.h + eh, o.z - o.r);
}

/** A classical block: walls, a cornice and balustrade (or a low hipped roof), rows of windows. */
export function block(k: Kit, mat: Mat, col: C3, w: number, h: number, d: number, x = 0, z = 0, o: { floors?: number; roof?: 'flat' | 'hip' | 'mansard'; roofCol?: C3; win?: number; y?: number; lite?: boolean; ry?: number } = {}): void {
  const y = o.y ?? 0;
  const floors = o.floors ?? Math.max(1, Math.round(h / 4.5));
  if (o.ry) k.push(new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(o.ry)));
  const X = o.ry ? 0 : x, Z = o.ry ? 0 : z;
  k.box(mat, col, w, h, d, X, y, Z);
  k.box(mat, col, w + 0.8, 0.7, d + 0.8, X, y + h - 0.7, Z);
  if ((o.roof ?? 'hip') === 'flat') k.box(mat, col, w, 1, d, X, y + h, Z);
  else if (o.roof === 'mansard') {
    k.box('tile', o.roofCol ?? C.slate, w - 1.5, 3.2, d - 1.5, X, y + h, Z);
    roof(k, { w: Math.min(w, d) - 2, d: Math.max(w, d) - 2, h: 1.5, y: y + h + 3.2, x: X, z: Z, ry: w > d ? Math.PI / 2 : 0, hip: 2, col: o.roofCol ?? C.slate });
  } else roof(k, { w: Math.min(w, d) + 0.4, d: Math.max(w, d) + 0.4, h: Math.min(w, d) * 0.22, y: y + h, x: X, z: Z, ry: w > d ? Math.PI / 2 : 0, hip: Math.min(w, d) / 2, col: o.roofCol ?? C.slate });
  if (!o.lite || floors <= 2) windows(k, w, d, y + 1.6, floors, h / floors, 1.3, Math.min(2.6, (h / floors) * 0.5), o.win ?? 4, [true, true, true, true], X, Z);
  if (o.ry) k.pop();
}

/** A barrel vault (half cylinder, its ends closed) of radius r and length len along local x (or z), springing at y; sy squashes it. */
export function vault(k: Kit, mat: Mat, col: C3, r: number, len: number, x: number, y: number, z: number, along: 'x' | 'z' = 'x', sy = 1, seg = 14): void {
  const g = new CylinderGeometry(r, r, len, seg, 1, false, -Math.PI / 2, Math.PI);
  g.rotateX(-Math.PI / 2);
  g.scale(1, sy, 1);
  if (along === 'x') g.rotateY(Math.PI / 2);
  g.translate(x, y, z);
  k.add(mat, g, col);
}

/** A curve of beams through points (local metres): chains, ribs, cables. */
export function chain(k: Kit, mat: Mat, col: C3, pts: [number, number, number][], w: number, h = w): void {
  for (let i = 0; i < pts.length - 1; i++) k.beam(mat, col, new Vector3(...pts[i]), new Vector3(...pts[i + 1]), w, h);
}

/** A round window (a rose; glazed, lit at night) standing on a face, like clockFace. */
export function rose(k: Kit, r: number, x: number, y: number, z: number, off: number, ry: number): void {
  clockFace(k, r, x, y, z, off, ry, 'glow', C.win);
}
