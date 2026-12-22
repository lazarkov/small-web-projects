/**
 * The edge of the playable district. The district is a clean rectangle (map.extent) laid over the real
 * city around it:
 *  - outside, the surrounding streets, railways and buildings (map.scenery) are drawn hazed and dimmed,
 *    on their own ground, so the city visibly carries on but reads as out of bounds;
 *  - along the border runs a Japanese construction hoarding (white panels, blue bands, amber lamps);
 *  - wherever a street crosses it (map.gates) the hoarding opens onto a road-closed barricade:
 *    red-and-white boards, cones and a no-entry sign, the closed road continuing beyond.
 * The collision grid already ends at the rectangle, so nothing walks or drives past it.
 */
import { Color } from 'three';

import { RC, type CityMap, type Gate } from '../map';
import { PAL } from '../palette';
import { hash1, ringArea } from '../util';
import { polygon, ribbon } from './city';
import { GMAT, SURF, type ChunkAt } from './geo-builder';

const HAZE = new Color(PAL.beyond);
/** A colour pushed into the haze: how everything out of bounds is drawn. */
export const hazed = (c: Color) => c.clone().lerp(HAZE, 0.5).multiplyScalar(0.8);

const C = (h: string) => new Color(h);
const PANEL = C('#eef0f2'), BAND = C('#2f6fc8'), POST = C('#b9bec6'), LAMP = C('#ffb02e');
const RED = C('#e0283a'), WHITE = C('#f6f4ee'), CONE = C('#ff6a1a'), SIGN = C('#ffd23a'), SIGN_RED = C('#d81e2c'), POLE = C('#8a8e96');
const PED = [C('#ffd23a'), C('#1b1b20')];

export function buildBorder(map: CityMap, chunk: ChunkAt): void {
  const [X0, Z0, X1, Z1] = map.extent;
  scenery(map, chunk, X0, Z0, X1, Z1);

  // ---- The hoarding, side by side, with gaps where streets cross.
  const sides: { gates: Gate[]; along: (g: Gate) => number; at: (t: number, inset: number) => [number, number]; len: number; ang: number; n: [number, number] }[] = [
    { gates: [], along: (g) => g.z - Z0, at: (t, i) => [X1 - i, Z0 + t], len: Z1 - Z0, ang: Math.PI / 2, n: [1, 0] }, // east
    { gates: [], along: (g) => g.z - Z0, at: (t, i) => [X0 + i, Z0 + t], len: Z1 - Z0, ang: Math.PI / 2, n: [-1, 0] }, // west
    { gates: [], along: (g) => g.x - X0, at: (t, i) => [X0 + t, Z1 - i], len: X1 - X0, ang: 0, n: [0, 1] }, // south
    { gates: [], along: (g) => g.x - X0, at: (t, i) => [X0 + t, Z0 + i], len: X1 - X0, ang: 0, n: [0, -1] }, // north
  ];
  for (const g of map.gates) {
    const k = g.nx > 0.5 ? 0 : g.nx < -0.5 ? 1 : g.nz > 0.5 ? 2 : 3;
    sides[k].gates.push(g);
  }
  const INSET = 0.4;
  for (const sd of sides) {
    // Gaps: drivable streets get a barricade; footpaths a pedestrian barrier in the gap.
    const gaps = sd.gates.map((g) => {
      const t = sd.along(g), half = g.w / 2 + (g.cls <= RC.service ? 0.8 : 0.3);
      return [t - half, t + half] as [number, number];
    }).sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const gp of gaps) {
      const last = merged[merged.length - 1];
      if (last && gp[0] <= last[1] + 1.5) last[1] = Math.max(last[1], gp[1]);
      else merged.push([gp[0], gp[1]]);
    }
    let t = 0;
    for (const [a, b] of [...merged, [sd.len, sd.len + 1] as [number, number]]) {
      hoarding(chunk, sd, t, Math.max(t, Math.min(sd.len, a)), INSET);
      t = Math.max(t, b);
    }
    for (const g of sd.gates) barricade(chunk, g, sd.ang);
  }
}

/** One run of hoarding along a side, t0..t1 metres, split into short boxes so each lands in its chunk. */
function hoarding(chunk: ChunkAt, sd: { at: (t: number, inset: number) => [number, number]; ang: number; n: [number, number] }, t0: number, t1: number, inset: number): void {
  const STEP = 12;
  for (let a = t0; a < t1 - 0.05; a += STEP) {
    const b = Math.min(t1, a + STEP), m = (a + b) / 2, hx = (b - a) / 2;
    const [cx, cz] = sd.at(m, inset);
    const g = chunk(cx, cz).solid;
    g.box(cx, cz, 0, 3, hx, 0.1, sd.ang, PANEL, SURF.plain, POST);
    // Blue bands top and bottom, a hair proud of the panels on both faces.
    g.box(cx, cz, 0.05, 0.4, hx, 0.13, sd.ang, BAND);
    g.box(cx, cz, 2.7, 2.95, hx, 0.13, sd.ang, BAND);
    // Posts every 3 m, an amber lamp on every fourth.
    for (let p = Math.ceil(a / 3) * 3; p <= b; p += 3) {
      const [px, pz] = sd.at(p, inset);
      g.box(px, pz, 0, 3.15, 0.09, 0.16, sd.ang, POST);
      if (Math.round(p / 3) % 4 === 0) g.box(px, pz, 3.15, 3.35, 0.12, 0.12, sd.ang, LAMP, SURF.glow);
    }
  }
}

/** A road-closed barricade where a street meets the border. */
function barricade(chunk: ChunkAt, gt: Gate, ang: number): void {
  const tx = -gt.nz, tz = gt.nx; // across the road
  const at = (along: number, inward: number): [number, number] => [gt.x + tx * along - gt.nx * inward, gt.z + tz * along - gt.nz * inward];
  const half = gt.w / 2 + (gt.cls <= RC.service ? 0.6 : 0.2);
  const g = chunk(gt.x, gt.z).solid;
  if (gt.cls > RC.service) {
    // Footpath: a low yellow-and-black barrier right across.
    const n = Math.max(1, Math.round((half * 2) / 0.8));
    for (let k = 0; k < n; k++) {
      const [cx, cz] = at(-half + (k + 0.5) * (half * 2) / n, 0.6);
      g.box(cx, cz, 0.6, 0.85, half / n, 0.05, ang, PED[k % 2]);
    }
    for (const s of [-half, half]) { const [px, pz] = at(s, 0.6); g.box(px, pz, 0, 0.9, 0.05, 0.05, ang, POLE); }
    return;
  }
  // Red-and-white boards on A-frame legs, right across.
  const n = Math.max(2, Math.round((half * 2) / 0.9));
  for (let k = 0; k < n; k++) {
    const [cx, cz] = at(-half + (k + 0.5) * (half * 2) / n, 0.9);
    g.box(cx, cz, 0.55, 0.95, half / n, 0.12, ang, k % 2 ? WHITE : RED);
  }
  for (let k = 0; k <= n; k += 2) {
    const [lx, lz] = at(-half + k * (half * 2) / n, 0.9);
    g.box(lx, lz, 0, 0.95, 0.05, 0.25, ang, POLE);
  }
  // Yellow-and-black hatching painted across the road in front of the boards.
  const gr = chunk(gt.x, gt.z).ground;
  gr.gmat = GMAT.paint;
  const cells = Math.max(2, Math.round((half * 2) / 0.9));
  for (let k = 0; k < cells; k++) {
    const a0 = -half + (k * half * 2) / cells, a1 = -half + ((k + 1) * half * 2) / cells;
    const p = [at(a0, 1.2), at(a1, 1.2), at(a1, 2.0), at(a0, 2.0)];
    gr.flat4(p.map((q) => q[0]), p.map((q) => q[1]), 0.045, PED[k % 2]);
  }
  // Amber blinkers on the ends.
  for (const s of [-half, half]) { const [lx, lz] = at(s, 0.9); g.box(lx, lz, 0.95, 1.2, 0.1, 0.1, ang, LAMP, SURF.glow); }
  // Cones in front.
  const cones = Math.max(2, Math.min(6, Math.round(half / 1.4)));
  for (let k = 0; k < cones; k++) {
    const [cx, cz] = at(-half + 0.6 + (k * (half * 2 - 1.2)) / Math.max(1, cones - 1), 2.6);
    g.cyl(cx, cz, 0, 0.72, 0.24, 6, CONE, SURF.plain, CONE, 0.05);
    g.cyl(cx, cz, 0.34, 0.46, 0.155, 6, WHITE, SURF.plain, WHITE, 0.125, false);
  }
  // No-entry sign on a post at one kerb: yellow board, red bar.
  const [sx, sz] = at(half - 0.5, 1.4);
  g.box(sx, sz, 0, 2.0, 0.05, 0.05, ang, POLE);
  g.box(sx, sz, 1.4, 2.25, 0.55, 0.06, ang, SIGN);
  g.box(sx, sz, 1.72, 1.92, 0.4, 0.08, ang, SIGN_RED);
}

/** The surrounding city: ground, streets, railways and blocks, all hazed. */
function scenery(map: CityMap, chunk: ChunkAt, X0: number, Z0: number, X1: number, Z1: number): void {
  const S = map.scenery;
  if (!S.buildings.length && !S.roads.length) return;
  // Ground ring around the district, out to the scenery's reach.
  let sx0 = X0, sz0 = Z0, sx1 = X1, sz1 = Z1;
  for (const b of S.buildings) { sx0 = Math.min(sx0, b.cx); sz0 = Math.min(sz0, b.cz); sx1 = Math.max(sx1, b.cx); sz1 = Math.max(sz1, b.cz); }
  const ground = hazed(C(PAL.ground));
  const quad = (x0: number, z0: number, x1: number, z1: number) => {
    // In 200 m tiles so the chunks can cull them.
    for (let x = x0; x < x1; x += 200) for (let z = z0; z < z1; z += 200) {
      const xa = Math.min(x1, x + 200), za = Math.min(z1, z + 200);
      const g = chunk((x + xa) / 2, (z + za) / 2).ground;
      g.gmat = GMAT.paving;
      g.flat4([x, xa, xa, x], [z, z, za, za], -0.02, ground);
    }
  };
  quad(sx0, sz0, sx1, Z0); quad(sx0, Z1, sx1, sz1); quad(sx0, Z0, X0, Z1); quad(X1, Z0, sx1, Z1);
  // Streets and railways.
  const road = hazed(C(PAL.road)), minor = hazed(C(PAL.roadMinor)), bed = hazed(C(PAL.railBed));
  for (const r of S.roads) {
    const g = chunk(r.pts[0], r.pts[1]).ground;
    g.gmat = GMAT.asphalt;
    ribbon(g, r.pts, r.w, 0.012, r.cls <= RC.tertiary ? road : minor, r.w >= 5);
  }
  for (const p of S.rail) {
    const g = chunk(p[0], p[1]).ground;
    g.gmat = GMAT.gravel;
    ribbon(g, p, 4, 0.018, bed, false);
  }
  // Blocks: plain walls (windows from the shader) and flat roofs, colours pushed into the haze.
  const walls = PAL.buildings.map((h) => hazed(C(h))), roofs = PAL.roofs.map((h) => hazed(C(h)));
  S.buildings.forEach((b, bi) => {
    const r = b.ring, n = r.length / 2;
    const s = hash1(bi * 13 + 7);
    const base = walls[Math.floor(s * walls.length)], roof = roofs[Math.floor(hash1(bi * 29 + 3) * roofs.length)];
    const g = chunk(b.cx, b.cz).solid;
    const ccw = ringArea(r) > 0;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      g.wall(ax, az, bx, bz, 0, b.h + 0.9, ccw ? dz : -dz, ccw ? -dx : dx, base, u, u + len, b.h, SURF.wall + s * 0.98);
      u += len;
    }
    polygon(g, r, b.h, roof, SURF.roof + s * 0.98);
  });
}
