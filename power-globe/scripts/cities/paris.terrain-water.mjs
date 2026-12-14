// node scripts/cities/paris.terrain-water.mjs - the water near Paris (land.json's holes and river lines within 20 km of the origin), simplified, in metres.
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL("../..", import.meta.url).pathname;
const land = JSON.parse(readFileSync(`${ROOT}/public/data/paris/land.json`, 'utf8'));
const O = [2.3488, 48.8534];
const KX = 111320 * Math.cos((O[1] * Math.PI) / 180), KZ = 110950;
const R = 20500;
const m = ([lon, lat]) => [(lon - O[0]) * KX, (O[1] - lat) * KZ]; // x east, z south
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let best = -1, bi = -1;
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; st.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const near = (pts) => pts.some(([x, z]) => Math.hypot(x, z) < R);
const polys = [];
for (const h of land.holes) {
  const p = h.map(m);
  if (!near(p)) continue;
  let fi = 0, fd = 0;
  p.forEach(([x, z], i) => { const d = Math.hypot(x - p[0][0], z - p[0][1]); if (d > fd) { fd = d; fi = i; } });
  const s = [...dp(p.slice(0, fi + 1), 25).slice(0, -1), ...dp([...p.slice(fi), p[0]], 25).slice(0, -1)];
  if (s.length >= 3) polys.push(s);
}
const lines = [];
for (const r of land.rivers) {
  const p = r.line.map(m);
  if (!near(p)) continue;
  lines.push([Math.round((r.width || 20) / 2), dp(p, 25)]);
}
const fmt = (pts) => pts.map(([x, z]) => `${Math.round(x)},${Math.round(z)}`).join(',');
let out = `/**
 * The water near Paris for the ground's valleys (terrain.ts): land.json's
 * water areas and river lines within 20 km of the origin, simplified to
 * 25 m, in metres from the origin (x east, z south). Generated from
 * public/data/paris/land.json (OpenStreetMap, ODbL); regenerate if the
 * land changes much: node scripts/cities/paris.terrain-water.mjs
 */

/** Water areas: flat [x, z, x, z, ...] rings. */
export const WATER_AREAS: number[][] = [
${polys.map((p) => `  [${fmt(p)}],`).join('\n')}
];

/** River lines: [half width m, flat [x, z, ...]]. */
export const WATER_LINES: [number, number[]][] = [
${lines.map(([w, p]) => `  [${w}, [${fmt(p)}]],`).join('\n')}
];
`;
writeFileSync(`${ROOT}/src/cities/paris/terrain-water.ts`, out);
console.log(polys.length, polys.reduce((a, p) => a + p.length, 0), lines.length, lines.reduce((a, l) => a + l[1].length, 0), out.length);
