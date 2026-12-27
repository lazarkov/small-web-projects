import { Color } from 'three';

import { RC, type CityMap } from '../map';
import { hash1, ringArea } from '../util';
import { SURF, type ChunkAt, type GeoBuilder } from './geo-builder';
import { addGlint, addLight } from './lighting';

/** Local frame from lon/lat (the same projection scripts/build-map.mjs uses). */
const LX = (lon: number) => (lon - 139.70055) * 111320 * Math.cos((35.6595 * Math.PI) / 180);
const LZ = (lat: number) => -(lat - 35.6595) * 110950;

const P109 = { x: LX(139.6988), z: LZ(35.6593) };
const HACHIKO = { x: LX(139.7005), z: LZ(35.659) };
const TORII = { x: LX(139.7016), z: LZ(35.67) };

export interface LandmarkStyle { wall?: Color; roof?: Color; surf?: number; bare?: boolean; }

/** The Scramble Crossing: the junction nearest the origin. */
export function scrambleNode(map: CityMap, degree: Uint8Array): { x: number; z: number; v: number } | null {
  const V = map.verts;
  let best = -1, bd = Infinity;
  for (let v = 0; v < degree.length; v++) {
    if (degree[v] < 3) continue;
    const d = Math.hypot(V[v * 2], V[v * 2 + 1]);
    if (d < bd) { bd = d; best = v; }
  }
  return best < 0 ? null : { x: V[best * 2], z: V[best * 2 + 1], v: best };
}

let cache: { map: CityMap; i109: number; iQ: number } | null = null;
function find(map: CityMap): { i109: number; iQ: number } {
  if (cache && cache.map === map) return cache;
  // 109: the many-cornered (rounded) tall building at the Dogenzaka / Bunkamura-dori fork.
  let i109 = -1, best = 0;
  map.buildings.forEach((b, i) => {
    const d = Math.hypot(b.cx - P109.x, b.cz - (P109.z - 20));
    if (d > 50 || b.h < 20) return;
    const sc = b.ring.length / 2 - d * 0.1;
    if (sc > best) { best = sc; i109 = i; }
  });
  let iQ = map.buildings.findIndex((b) => /q-?front/i.test(b.name ?? ''));
  if (iQ < 0) {
    let bd = 90;
    map.buildings.forEach((b, i) => { if (b.cx < 0 && b.cz < 0 && b.h > 25) { const d = Math.hypot(b.cx, b.cz); if (d < bd) { bd = d; iQ = i; } } });
  }
  cache = { map, i109, iQ };
  return cache;
}

/** Wall/roof overrides the city applies to landmark buildings. */
export function landmarkStyles(map: CityMap): Map<number, LandmarkStyle> {
  const { i109, iQ } = find(map);
  const m = new Map<number, LandmarkStyle>();
  if (i109 >= 0) m.set(i109, { wall: new Color('#c3c7cc'), roof: new Color('#9c9ea1'), surf: SURF.metal, bare: true });
  if (iQ >= 0) m.set(iQ, { wall: new Color('#46505a'), surf: SURF.glass, bare: true });
  return m;
}

/** The edge of building i whose outward normal points most at (tx, tz). */
function facingEdge(map: CityMap, i: number, tx: number, tz: number, minLen = 5) {
  const b = map.buildings[i], r = b.ring, n = r.length / 2;
  const ccw = ringArea(r) > 0;
  let best: { ax: number; az: number; dx: number; dz: number; nx: number; nz: number; len: number; dot: number } | null = null;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const ax = r[k * 2], az = r[k * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < minLen) continue;
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    const nx = ccw ? dz : -dz, nz = ccw ? -dx : dx;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const tl = Math.hypot(tx - mx, tz - mz) || 1;
    const dot = (nx * (tx - mx) + nz * (tz - mz)) / tl + len * 0.004;
    if (!best || dot > best.dot) best = { ax, az, dx, dz, nx, nz, len, dot };
  }
  return best;
}

/** A video screen on the wall of building i facing (tx, tz). */
function screenOn(map: CityMap, chunk: ChunkAt, i: number, tx: number, tz: number, maxW: number, y0: number, seed: number): void {
  const b = map.buildings[i];
  const e = facingEdge(map, i, tx, tz);
  if (!e || e.dot < 0.3) return;
  const w = Math.min(e.len * 0.85, maxW);
  const y1 = Math.min(b.h - 1.5, y0 + w * 0.6);
  if (y1 - y0 < 3) return;
  const t = e.len / 2;
  const g = chunk(b.cx, b.cz).solid;
  const cx = e.ax + e.dx * t, cz = e.az + e.dz * t;
  const ang = Math.atan2(e.dz, e.dx);
  // A dark frame box standing proud of the wall, the screen on its face.
  g.box(cx + e.nx * 0.25, cz + e.nz * 0.25, y0 - 0.4, y1 + 0.4, w / 2 + 0.4, 0.25, ang, new Color('#2b2d31'));
  g.panel(cx + e.nx * 0.52, cz + e.nz * 0.52, y0, y1, w, e.nx, e.nz, new Color('#ffffff'), SURF.screen + seed * 0.98);
  // The giant screens light the crossing: a wide wash on the street in front, and their reflection.
  const glow = new Color(seed < 0.5 ? '#8fd8ff' : '#ff9ad8');
  for (const o of [-0.3, 0.3]) addLight(cx + e.dx * w * o + e.nx * (w * 0.5 + 4), cz + e.dz * w * o + e.nz * (w * 0.5 + 4), w * 0.75 + 6, glow, 0.45);
  addGlint(cx + e.nx * 0.6, cz + e.nz * 0.6, (y0 + y1) / 2, w * Math.abs(e.nz) + 2, glow, 1.2);
}

/** Shibuya 109, Hachiko, the Scramble's giant screens and Meiji Jingu's great torii, merged into the chunks. */
export function buildLandmarks(map: CityMap, degree: Uint8Array, chunk: ChunkAt): void {
  const { i109, iQ } = find(map);
  const scr = scrambleNode(map, degree) ?? { x: 0, z: 0, v: -1 };

  // ---------------------------------------------------------------- Shibuya 109
  if (i109 >= 0) {
    const b = map.buildings[i109], r = b.ring;
    // The cylinder stands at the wedge's tip, the corner pointing at the station.
    let tip = 0, td = Infinity;
    for (let k = 0; k < r.length / 2; k++) { const d = Math.hypot(r[k * 2] - scr.x, r[k * 2 + 1] - scr.z); if (d < td) { td = d; tip = k; } }
    const tx = r[tip * 2], tz = r[tip * 2 + 1];
    const ix = b.cx - tx, iz = b.cz - tz, il = Math.hypot(ix, iz) || 1;
    const cx = tx + (ix / il) * 6.5, cz = tz + (iz / il) * 6.5;
    const g = chunk(b.cx, b.cz).solid;
    const top = b.h + 9;
    g.cyl(cx, cz, 0, top, 7.5, 20, new Color('#c9ccd0'), SURF.metal + 0.5);
    g.cyl(cx, cz, top - 0.01, top + 0.6, 7.9, 20, new Color('#8d9096'), SURF.plain, new Color('#9a9da2'));
    // The vertical "SHIBUYA109" sign facing the crossing.
    const fx = -ix / il, fz = -iz / il;
    g.box(cx + fx * 8.0, cz + fz * 8.0, 6, top - 1, 0.8, 1.6, Math.atan2(fz, fx), new Color('#ff3a6e'), SURF.neon + 0.37);
  }

  // ---------------------------------------------------------------- Scramble screens
  if (iQ >= 0) screenOn(map, chunk, iQ, scr.x, scr.z, 30, 9, 0.11);
  // One building on each of the other corners (not the station side) gets a big screen too.
  const quads: [number, number][] = [[1, -1], [-1, 1], [1, 1]];
  for (const [qx, qz] of quads) {
    let bi = -1, bd = 120;
    map.buildings.forEach((b, i) => {
      if (i === iQ || i === i109 || b.h < 15) return;
      const dx = b.cx - scr.x, dz = b.cz - scr.z;
      if (Math.sign(dx) !== qx || Math.sign(dz) !== qz) return;
      const d = Math.hypot(dx, dz);
      if (d < bd && d > 15) { bd = d; bi = i; }
    });
    if (bi >= 0) screenOn(map, chunk, bi, scr.x, scr.z, 16, 8, hash1(bi));
  }

  // ---------------------------------------------------------------- Hachiko
  {
    const g = chunk(HACHIKO.x, HACHIKO.z).solid;
    const { x, z } = HACHIKO;
    const granite = new Color('#8e8b85'), bronze = new Color('#5e5a40');
    g.box(x, z, 0, 0.25, 1.4, 1.0, 0, new Color('#77746f'));
    g.box(x, z, 0.25, 1.7, 1.05, 0.6, 0, granite);
    // The dog, sitting, facing east: haunches, chest, head, ears.
    g.box(x - 0.35, z, 1.7, 2.15, 0.35, 0.3, 0, bronze);
    g.box(x + 0.15, z, 1.7, 2.55, 0.25, 0.24, 0, bronze);
    g.box(x + 0.32, z, 2.45, 2.85, 0.22, 0.17, 0, bronze);
    g.box(x + 0.5, z, 2.5, 2.7, 0.14, 0.1, 0, bronze);
    for (const s of [-1, 1]) g.box(x + 0.24, z + s * 0.11, 2.85, 3.0, 0.06, 0.05, 0, bronze);
  }

  // ---------------------------------------------------------------- Meiji Jingu's great torii
  {
    const V = map.verts;
    let dirx = 1, dirz = 0, bd = 45;
    let px = TORII.x, pz = TORII.z;
    for (const rd of map.roads) {
      if (rd.elevated || (rd.cls !== RC.foot && rd.cls !== RC.service && rd.cls !== RC.minor)) continue;
      for (let i = 0; i + 1 < rd.v.length; i++) {
        const ax = V[rd.v[i] * 2], az = V[rd.v[i] * 2 + 1], bx = V[rd.v[i + 1] * 2], bz = V[rd.v[i + 1] * 2 + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((TORII.x - ax) * dx + (TORII.z - az) * dz) / l2));
        const qx = ax + dx * t, qz = az + dz * t;
        const d = Math.hypot(TORII.x - qx, TORII.z - qz);
        if (d < bd) { bd = d; const l = Math.sqrt(l2); dirx = dx / l; dirz = dz / l; px = qx; pz = qz; }
      }
    }
    torii(chunk(px, pz).solid, px, pz, Math.atan2(dirz, dirx) + Math.PI / 2, 12, new Color('#76695a'));
  }
}

/** A torii across a path; `ang` is the direction of the beams. */
export function torii(g: GeoBuilder, x: number, z: number, ang: number, h: number, col: Color): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const span = h * 0.75;
  const dark = col.clone().multiplyScalar(0.75);
  for (const s of [-1, 1]) {
    const px = x + ca * s * span / 2, pz = z + sa * s * span / 2;
    g.cyl(px, pz, 0, h - 0.6, h * 0.05, 10, col, SURF.plain, undefined, h * 0.045);
    g.box(px, pz, 0, 0.6, h * 0.07, h * 0.07, ang, dark);
  }
  // Nuki (tie beam), kasagi (top beam) and its dark cap.
  g.box(x, z, h * 0.74, h * 0.8, span / 2 + h * 0.08, h * 0.035, ang, col);
  g.box(x, z, h - 0.75, h - 0.2, span / 2 + h * 0.2, h * 0.055, ang, col);
  g.box(x, z, h - 0.2, h, span / 2 + h * 0.24, h * 0.065, ang, dark);
}
