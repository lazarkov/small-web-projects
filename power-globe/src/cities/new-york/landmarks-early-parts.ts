import { CylinderGeometry, ExtrudeGeometry, LatheGeometry, Path, Shape, SphereGeometry, Vector2, Vector3, type ColorRepresentation } from 'three';

import type { Kit, Mat } from '../../city/layers/old-kit';

/**
 * Building blocks for New York's landmarks before 1900, in metres around
 * the model's own origin (the centre of its footprint at ground level, the
 * front facing local -z, local +x to the front's right): gable and hipped
 * roofs, spires, domes, columns and porticoes, walls pierced with arches,
 * window rows that light at night. Everything goes through the old kit
 * (src/city/layers/old-kit.ts), so it bakes into one mesh per material.
 */

export const C = {
  brownstone: 0x7d5546,
  sandstone: 0x9b5f4a,
  granite: 0xbdb3a2,
  graniteGrey: 0x9e9a92,
  marble: 0xe8e4da,
  limestone: 0xd4c9b2,
  brick: 0x8a4632,
  brickDark: 0x6e3a2c,
  stucco: 0xe4d9c4,
  slate: 0x4a5058,
  shingle: 0x5a4e44,
  copper: 0x6fa893,
  copperDark: 0x55806e,
  lead: 0x8a9096,
  timber: 0x5a4632,
  timberGrey: 0x7d7262,
  whitePaint: 0xece8df,
  earth: 0x7c7656,
  sod: 0x6a7348,
  iron: 0x3c3e40,
  window: 0x23272c,
  glass: 0xb4c6cc,
  gold: 0xd8ad4a,
  tan: 0xb3a27f,
  water: 0x3e5e66,
};

/** Set by the layer at build: on phones the window rows are thinned out. */
export const QUALITY = { lite: false };

export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A gable roof (or a pediment): w across (x), d along the ridge (z), rising h above y; `over` eaves overhang on the sides. */
export function gable(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, h: number, y = 0, x = 0, z = 0, ry = 0, over = 0): void {
  const s = new Shape();
  s.moveTo(-w / 2 - over, -over * (h / (w / 2)));
  s.lineTo(w / 2 + over, -over * (h / (w / 2)));
  s.lineTo(0, h);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -d / 2);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  kit.add(mat, g, color);
}

/** A four-sided pyramid (or hipped, if w != d) roof, w x d at its foot, h high. */
export function pyramid(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, h: number, y = 0, x = 0, z = 0, top = 0): void {
  const g = new CylinderGeometry(top, 1, h, 4, 1, false);
  g.rotateY(Math.PI / 4);
  g.scale(w / Math.SQRT2, 1, d / Math.SQRT2);
  g.translate(x, y + h / 2, z);
  kit.add(mat, g, color);
}

/** A spire: an n-sided cone of radius r at its foot, h high. */
export function spire(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, y = 0, x = 0, z = 0, seg = 8): void {
  const g = new CylinderGeometry(r * 0.03, r, h, seg, 1, false);
  if (seg === 8) g.rotateY(Math.PI / 8);
  g.translate(x, y + h / 2, z);
  kit.add(mat, g, color);
}

/** A dome of radius r on y (hs scales its height: 1 a half sphere). */
export function dome(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, y = 0, x = 0, z = 0, hs = 1, seg = 16): void {
  const g = new SphereGeometry(r, seg, Math.max(4, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, hs, 1);
  g.translate(x, y, z);
  kit.add(mat, g, color);
}

/** A round solid of revolution: profile [radius, y] from the bottom up. sx/sz squash it. */
export function lathe(kit: Kit, mat: Mat, color: ColorRepresentation, profile: [number, number][], x = 0, y = 0, z = 0, seg = 12, sx = 1, sz = 1): void {
  const g = new LatheGeometry(
    profile.map(([r, yy]) => new Vector2(Math.max(0.001, r), yy)),
    seg,
  );
  g.scale(sx, 1, sz);
  g.translate(x, y, z);
  kit.add(mat, g, color);
}

/** A column with a square base and capital. */
export function column(kit: Kit, mat: Mat, color: ColorRepresentation, r: number, h: number, x: number, y: number, z: number, seg = 8): void {
  kit.box(mat, color, r * 2.6, h * 0.04, r * 2.6, x, y, z);
  kit.cyl(mat, color, r * 0.88, r, h * 0.9, x, y + h * 0.04, z, seg);
  kit.box(mat, color, r * 2.5, h * 0.06, r * 2.5, x, y + h * 0.94, z);
}

/** A row of n columns across width w (centres), at depth z. */
export function colonnade(kit: Kit, mat: Mat, color: ColorRepresentation, n: number, w: number, r: number, h: number, y: number, z: number, x0 = 0): void {
  for (let i = 0; i < n; i++) column(kit, mat, color, r, h, x0 + (n === 1 ? 0 : -w / 2 + (w * i) / (n - 1)), y, z);
}

/**
 * A temple front: n columns across w on a stylobate, an entablature and a
 * pediment, standing at depth z (its back against the body behind).
 */
export function portico(
  kit: Kit,
  o: { mat: Mat; color: ColorRepresentation; n: number; w: number; d: number; h: number; z: number; y?: number; r?: number; pediment?: boolean; steps?: number },
): number {
  const y = o.y ?? 0;
  const r = o.r ?? Math.min(0.9, o.w / o.n / 5);
  const steps = o.steps ?? 0;
  if (steps > 0) for (let i = 0; i < 3; i++) kit.box(o.mat, o.color, o.w + 2.4 - i * 0.8, steps / 3, o.d + 1.6 - i * 0.6, 0, y + (steps * i) / 3, o.z - 0.6 + i * 0.2);
  const top = y + steps;
  colonnade(kit, o.mat, o.color, o.n, o.w - r * 2.4, r, o.h, top, o.z - o.d / 2 + r * 1.4);
  const eh = Math.max(1.2, o.h * 0.16);
  kit.box(o.mat, o.color, o.w + 0.4, eh, o.d, 0, top + o.h, o.z);
  if (o.pediment !== false) gable(kit, o.mat, o.color, o.w + 0.4, o.d, Math.max(1.5, o.w * 0.2), top + o.h + eh, 0, o.z);
  return top + o.h + eh;
}

export interface Hole {
  /** Centre across, bottom, width, height of the opening (to the crown of an arch). */
  x: number;
  y: number;
  w: number;
  h: number;
  top?: 'round' | 'pointed' | 'flat';
}

/**
 * A wall slab w wide (x), h high (y), t thick (z), pierced by openings -
 * gates, arcades, the Brooklyn Bridge's pointed arches - centred at (x, y, z).
 */
export function pierced(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, h: number, t: number, holes: Hole[], x = 0, y = 0, z = 0, ry = 0, curve = 8): void {
  const s = new Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  for (const o of holes) {
    const p = new Path();
    const l = o.x - o.w / 2, r = o.x + o.w / 2;
    const top = o.top ?? 'round';
    const spring = top === 'flat' ? o.y + o.h : top === 'round' ? o.y + o.h - o.w / 2 : o.y + o.h - o.w * 0.866;
    p.moveTo(l, o.y);
    p.lineTo(l, spring);
    if (top === 'round') p.absarc(o.x, spring, o.w / 2, Math.PI, 0, true);
    else if (top === 'pointed') {
      // an equilateral arch: two arcs struck from the opposite springing points
      const R = o.w;
      for (let i = 1; i <= curve; i++) {
        const a = Math.PI - (i / curve) * (Math.PI / 3);
        p.lineTo(r + R * Math.cos(a), spring + R * Math.sin(a));
      }
      for (let i = 1; i <= curve; i++) {
        const a = Math.PI / 3 - (i / curve) * (Math.PI / 3);
        p.lineTo(l + R * Math.cos(a), spring + R * Math.sin(a));
      }
    } else p.lineTo(r, spring);
    p.lineTo(r, o.y);
    p.closePath();
    s.holes.push(p);
  }
  const g = new ExtrudeGeometry(s, { depth: t, bevelEnabled: false, steps: 1, curveSegments: curve });
  g.translate(0, 0, -t / 2);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  kit.add(mat, g, color);
}

/**
 * Window rows on the four faces of a w x d body: `rows` storeys from y, each
 * `fh` high, a window every `every` metres. They are the 'glow' material,
 * dark by day and lit at night.
 */
export function windowRows(kit: Kit, w: number, d: number, y: number, rows: number, fh: number, every: number, ww = 1.2, wh = fh * 0.55, faces = 15): void {
  const sides: [number, number, number, number][] = [
    // face length, offset, axis (0: along x on z = off), bit
    [w, -d / 2, 0, 1],
    [w, d / 2, 0, 2],
    [d, -w / 2, 1, 4],
    [d, w / 2, 1, 8],
  ];
  if (QUALITY.lite) every *= 2;
  for (const [len, off, axis, bit] of sides) {
    if (!(faces & bit)) continue;
    const n = Math.max(1, Math.floor(len / every));
    for (let r = 0; r < rows; r++) {
      const yy = y + r * fh + (fh - wh) * 0.5;
      for (let i = 0; i < n; i++) {
        const t = -len / 2 + (len / n) * (i + 0.5);
        if (axis === 0) kit.box('glow', C.window, ww, wh, 0.3, t, yy, off);
        else kit.box('glow', C.window, 0.3, wh, ww, off, yy, t);
      }
    }
  }
}

/** Pointed (lancet) windows down both long sides of a nave, d long at x = +-w/2. */
export function lancets(kit: Kit, w: number, d: number, y: number, h: number, every: number, ww = 1.6): void {
  const n = Math.max(1, Math.floor(d / every));
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + (d / n) * (i + 0.5);
    for (const s of [-1, 1]) {
      kit.box('glow', C.window, 0.3, h, ww, (s * w) / 2, y, z);
      kit.box('glow', C.window, 0.3, ww * 0.5, ww * 0.6, (s * w) / 2, y + h, z);
    }
  }
}

/** Buttresses: small stepped piers every `every` metres down both long sides. */
export function buttresses(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, d: number, h: number, every: number, t = 1.2, depth = 1.6): void {
  const n = Math.max(1, Math.round(d / every));
  for (let i = 0; i <= n; i++) {
    const z = -d / 2 + (d / n) * i;
    for (const s of [-1, 1]) {
      kit.box(mat, color, depth, h * 0.6, t, s * (w / 2 + depth / 2 - 0.1), 0, z);
      kit.box(mat, color, depth * 0.6, h * 0.4, t, s * (w / 2 + depth * 0.3 - 0.1), h * 0.6, z);
    }
  }
}

/** A stepped (Dutch crow-stepped) gable end: a w-wide wall rising h above y in `steps` steps, t thick, at depth z. */
export function steppedGable(kit: Kit, mat: Mat, color: ColorRepresentation, w: number, h: number, y: number, z: number, steps = 5, t = 0.6): void {
  for (let i = 0; i < steps; i++) {
    const ww = w * (1 - i / steps);
    kit.box(mat, color, ww, h / steps, t, 0, y + (h * i) / steps, z);
  }
}

/** Battlements along the top of a wall run (x from x0 to x1 at z). */
export function crenels(kit: Kit, mat: Mat, color: ColorRepresentation, x0: number, x1: number, y: number, z: number, every = 2.4, h = 1.2, t = 0.8): void {
  const n = Math.max(1, Math.floor(Math.abs(x1 - x0) / every));
  for (let i = 0; i < n; i++) kit.box(mat, color, every * 0.5, h, t, x0 + ((x1 - x0) * (i + 0.5)) / n, y, z);
}
