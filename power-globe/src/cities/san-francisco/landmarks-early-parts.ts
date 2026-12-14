import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, SphereGeometry, Vector3, type ColorRepresentation } from 'three';

import type { Kit, Mat } from '../../city/layers/old-kit';

/**
 * Building blocks for San Francisco's nineteenth-century landmarks, built
 * with the old kit (src/city/layers/old-kit.ts) in metres around the current
 * frame (Kit.place): pitched, hipped and pyramid roofs, domes and spires,
 * extruded footprints, wall loops, rows of windows that light up at night
 * ('glow'), colonnades and crenellations. Everything is plain merged
 * geometry, so a whole landmark costs one draw call per material.
 */

export const C = {
  adobe: 0xe6dccb,
  adobeWarm: 0xd9c9ad,
  roofTile: 0xa65a3c,
  timber: 0x7d6249,
  timberDark: 0x5c4838,
  brick: 0x9a5741,
  brickDark: 0x7d4434,
  granite: 0xbab4a8,
  sandstone: 0xcfc6b2,
  stucco: 0xd8cfbd,
  cream: 0xe8e0cc,
  white: 0xf0ede4,
  slate: 0x4c5056,
  slateDark: 0x3a3d42,
  copper: 0x6f9a86,
  bronze: 0x7a6a4c,
  gold: 0xc9a24a,
  iron: 0x34383c,
  glass: 0x3a4650,
  pane: 0xbfd2d8,
  earth: 0x8f8064,
  rock: 0x7a7468,
  grass: 0x6f7a4c,
};

type V = [number, number, number];

/** Add a geometry built around the origin, moved to (x, y, z) and turned by ry (radians). */
export function addGeo(kit: Kit, mat: Mat, color: ColorRepresentation, g: BufferGeometry, x = 0, y = 0, z = 0, ry = 0): void {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  kit.add(mat, g, color);
  g.dispose();
}

/** Triangles (each [a, b, c]) wound so their faces look away from `centre`. */
function solid(tris: V[][], centre: V): BufferGeometry {
  const pos: number[] = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), m = new Vector3();
  for (const [p, q, r] of tris) {
    a.fromArray(p);
    b.fromArray(q);
    c.fromArray(r);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.set((p[0] + q[0] + r[0]) / 3 - centre[0], (p[1] + q[1] + r[1]) / 3 - centre[1], (p[2] + q[2] + r[2]) / 3 - centre[2]);
    if (n.dot(m) < 0) pos.push(...p, ...r, ...q);
    else pos.push(...p, ...q, ...r);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const quad = (a: V, b: V, c: V, d: V): V[][] => [
  [a, b, c],
  [a, c, d],
];

/** A pitched roof w (across, x) by d (along the ridge, z), h from eaves to ridge, gable ends filled; base at y. */
export function gable(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, h: number, x = 0, y = 0, z = 0, ry = 0, endColor?: ColorRepresentation): void {
  const W = w / 2, D = d / 2;
  const slopes = solid([...quad([-W, 0, -D], [0, h, -D], [0, h, D], [-W, 0, D]), ...quad([W, 0, -D], [0, h, -D], [0, h, D], [W, 0, D])], [0, -h, 0]);
  addGeo(kit, mat, color, slopes, x, y, z, ry);
  const ends = solid([[[-W, 0, -D], [W, 0, -D], [0, h, -D]], [[-W, 0, D], [W, 0, D], [0, h, D]]], [0, h / 3, 0]);
  addGeo(kit, endColor === undefined ? mat : 'plaster', endColor ?? color, ends, x, y, z, ry);
}

/** A hipped roof w by d, h high (a pyramid when w = d); base at y. */
export function hip(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, h: number, x = 0, y = 0, z = 0, ry = 0): void {
  const W = w / 2, D = d / 2;
  let tris: V[][];
  if (d >= w) {
    const r = D - W;
    tris = [[[-W, 0, -D], [W, 0, -D], [0, h, -r]], [[-W, 0, D], [W, 0, D], [0, h, r]], ...quad([W, 0, -D], [W, 0, D], [0, h, r], [0, h, -r]), ...quad([-W, 0, -D], [-W, 0, D], [0, h, r], [0, h, -r])];
  } else {
    const r = W - D;
    tris = [[[-W, 0, -D], [-W, 0, D], [-r, h, 0]], [[W, 0, -D], [W, 0, D], [r, h, 0]], ...quad([-W, 0, D], [W, 0, D], [r, h, 0], [-r, h, 0]), ...quad([-W, 0, -D], [W, 0, -D], [r, h, 0], [-r, h, 0])];
  }
  addGeo(kit, mat, color, solid(tris, [0, h / 4, 0]), x, y, z, ry);
}

/** A cone or a many-sided spire (seg 4 = a square spire, turned to the frame). */
export function spire(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 8): void {
  const g = new CylinderGeometry(0, r, h, seg, 1, true);
  if (seg === 4) g.rotateY(Math.PI / 4);
  g.translate(0, h / 2, 0);
  addGeo(kit, mat, color, g, x, y, z);
}

/** A cylinder (drum, column, chimney) from y to y + h. */
export function drum(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 12, rTop = r): void {
  const g = new CylinderGeometry(rTop, r, h, seg, 1, false);
  if (seg === 4 || seg === 8) g.rotateY(Math.PI / seg);
  g.translate(0, h / 2, 0);
  addGeo(kit, mat, color, g, x, y, z);
}

/** A dome: a half sphere of radius r on y, stretched to height h. */
export function dome(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 16): void {
  const g = new SphereGeometry(r, seg, Math.max(4, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, h / r, 1);
  addGeo(kit, mat, color, g, x, y, z);
}

/** An onion / bulb dome: a sphere squeezed into a point, from y. */
export function bulb(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, x = 0, y = 0, z = 0, seg = 12): void {
  const g = new SphereGeometry(r, seg, 6, 0, Math.PI * 2, Math.PI * 0.2, Math.PI * 0.8);
  g.scale(1, (h * 0.6) / r, 1);
  g.translate(0, h * 0.55, 0);
  addGeo(kit, mat, color, g, x, y, z);
  spire(kit, mat, color, r * 0.35, h * 0.45, x, y + h * 0.88, z, Math.min(seg, 8));
}

/** A footprint (local [x, z] points, any winding) extruded from y0 to y1. */
export function prism(kit: Kit, mat: Mat, color: ColorRepresentation, pts: [number, number][], y0: number, y1: number): void {
  const s = new Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const g = new ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  kit.add(mat, g, color);
  g.dispose();
}

/** Walls of thickness t and height h along a closed loop of local [x, z] points, from y. */
export function wallLoop(kit: Kit, mat: Mat, color: ColorRepresentation, pts: [number, number][], h: number, t: number, y = 0, closed = true): void {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    kit.box(mat, color, L + t, h, t, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(-dz, dx));
  }
}

/** Merlons (or posts, or balusters) every `step` along a loop, w x h x t each, standing on y. */
export function merlons(kit: Kit, mat: Mat, color: ColorRepresentation, pts: [number, number][], y: number, step: number, w: number, h: number, t: number, closed = true): void {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    const k = Math.max(1, Math.round(L / step));
    const ry = Math.atan2(-dz, dx);
    for (let j = 0; j < k; j++) {
      const f = (j + 0.5) / k;
      kit.box(mat, color, w, h, t, a[0] + dx * f, y, a[1] + dz * f, ry);
    }
  }
}

export interface WinOpts {
  /** Window width and height (m). */
  w: number;
  h: number;
  /** Bay spacing along the wall (m). */
  bay: number;
  /** Phones: one lit band per storey instead of single windows. */
  lite?: boolean;
  /** Leave this much plain wall at each end (m). */
  margin?: number;
  /** Skip windows within this distance of the wall's middle (a door, a portico). */
  gap?: number;
  color?: ColorRepresentation;
  mat?: Mat;
  /** How far the window's centre stands out from the wall line (m, default 0.05). */
  off?: number;
}

/**
 * Windows on a straight wall from a to b (local [x, z]), on each storey whose
 * sill heights are `ys`, standing just proud of the wall on the side away
 * from (cx, cz). 'glow' windows light up at night.
 */
export function winLine(kit: Kit, a: [number, number], b: [number, number], cx: number, cz: number, ys: number[], o: WinOpts): void {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  if (L < 0.5) return;
  const ux = dx / L, uz = dz / L;
  let nx = uz, nz = -ux;
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  if ((mx - cx) * nx + (mz - cz) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  const ry = Math.atan2(-dz, dx);
  const mat = o.mat ?? 'glow';
  const color = o.color ?? C.glass;
  const margin = o.margin ?? o.bay * 0.5;
  const off = o.off ?? 0.05;
  const usable = L - 2 * margin;
  if (usable < o.w) return;
  if (o.lite) {
    for (const y of ys) {
      if (o.gap) {
        const half = (usable - 2 * o.gap) / 2;
        if (half > o.w)
          for (const s of [-1, 1]) {
            const c = o.gap + half / 2;
            kit.box(mat, color, half, o.h, 0.3, mx + ux * s * c + nx * off, y, mz + uz * s * c + nz * off, ry);
          }
      } else kit.box(mat, color, usable, o.h, 0.3, mx + nx * off, y, mz + nz * off, ry);
    }
    return;
  }
  const k = Math.max(1, Math.floor(usable / o.bay + 0.5));
  for (let i = 0; i < k; i++) {
    const t = -usable / 2 + (usable / k) * (i + 0.5);
    if (o.gap && Math.abs(t) < o.gap) continue;
    const x = mx + ux * t + nx * off, z = mz + uz * t + nz * off;
    for (const y of ys) kit.box(mat, color, o.w, o.h, 0.3, x, y, z, ry);
  }
}

/** Windows round a w x d rectangle centred at (x, z). sides: which faces, of 'nesw' (n = -z). */
export function winRect(kit: Kit, w: number, d: number, ys: number[], o: WinOpts, x = 0, z = 0, sides = 'nesw'): void {
  const W = w / 2, D = d / 2;
  if (sides.includes('n')) winLine(kit, [x - W, z - D], [x + W, z - D], x, z, ys, o);
  if (sides.includes('s')) winLine(kit, [x - W, z + D], [x + W, z + D], x, z, ys, o);
  if (sides.includes('e')) winLine(kit, [x + W, z - D], [x + W, z + D], x, z, ys, o);
  if (sides.includes('w')) winLine(kit, [x - W, z - D], [x - W, z + D], x, z, ys, o);
}

/** Storey sill heights: n storeys of height h from y0, the sill `sill` above each floor. */
export const storeys = (n: number, h: number, y0 = 0, sill = 0.9): number[] => Array.from({ length: n }, (_, i) => y0 + i * h + sill);

/** A row of columns from a to b (local [x, z]), radius r, height h, every `step`, standing on y. */
export function colonnade(kit: Kit, mat: Mat, color: ColorRepresentation, a: [number, number], b: [number, number], y: number, h: number, r: number, step: number, seg = 8): void {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  const k = Math.max(1, Math.round(L / step));
  for (let i = 0; i <= k; i++) {
    const f = i / k;
    drum(kit, mat, color, r, h, a[0] + dx * f, y, a[1] + dz * f, seg);
  }
}

/** A cornice: a projecting band round the w x d body at height y (a ring, so the roof inside keeps its own colour). */
export function cornice(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, y: number, over = 0.6, h = 0.8, x = 0, z = 0, ry = 0): void {
  const b = over + 0.8;
  const c = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  for (const s of [-1, 1]) {
    const [ax, az] = at(0, s * (d / 2 + over - b / 2));
    kit.box(mat, color, w + 2 * over, h, b, ax, y, az, ry);
    const [bx, bz] = at(s * (w / 2 + over - b / 2), 0);
    kit.box(mat, color, b, h, d + 2 * over - 2 * b, bx, y, bz, ry);
  }
}

/** A flag on a pole top: stripes of colours (top to bottom), w x h, hanging out along +x from (x, y top, z). */
export function flag(kit: Kit, stripes: ColorRepresentation[], w: number, h: number, x: number, yTop: number, z: number, vertical = false): void {
  const n = stripes.length;
  stripes.forEach((c, i) => {
    if (vertical) kit.box('plaster', c, w / n, h, 0.08, x + (w / n) * (i + 0.5), yTop - h, z);
    else kit.box('plaster', c, w, h / n, 0.08, x + w / 2, yTop - (h / n) * (i + 1), z);
  });
}
