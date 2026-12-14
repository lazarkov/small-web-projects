import type { Reserved } from '../../city/config';
import { C, Sites, lathe, merlons, roof, type LL } from './landmarks-early-kit';

/**
 * Roman Londinium and the City's walls: the London Wall (c.190-225, its
 * bastions added c.350, heightened with battlements in the Middle Ages,
 * pulled down 1760-1766 but for the stretches that still stand), its seven
 * gates, the Cripplegate fort (c.120), the riverside wall (c.255-270), the
 * forum-basilica on Cornhill (c.90-120, the largest north of the Alps), the
 * amphitheatre under Guildhall Yard (c.70/120), the governor's palace, the
 * temple of Mithras on the Walbrook (c.240) and the timber bridge.
 */

/** The landward wall, from the river at the Tower clockwise to the Fleet at Blackfriars. */
export const WALL: LL[] = [
  [-0.07575, 51.5076],
  [-0.07566, 51.5079],
  [-0.07575, 51.5093],
  [-0.0759, 51.51],
  [-0.07613, 51.5112],
  [-0.0765, 51.5128],
  [-0.077, 51.5137], // Aldgate
  [-0.078, 51.5146],
  [-0.0795, 51.5155],
  [-0.081, 51.5161],
  [-0.0816, 51.5164], // Bishopsgate
  [-0.084, 51.5169],
  [-0.0865, 51.5172],
  [-0.089, 51.5176], // Moorgate
  [-0.0915, 51.5179],
  [-0.0929, 51.5183], // the fort's north-east corner
  [-0.0938, 51.5186], // Cripplegate
  [-0.095, 51.5189],
  [-0.0962, 51.519], // the fort's north-west corner
  [-0.09625, 51.5177],
  [-0.0962, 51.5165], // the fort's south-west corner
  [-0.0973, 51.5164], // Aldersgate
  [-0.099, 51.5162],
  [-0.1008, 51.5157], // Newgate
  [-0.1023, 51.515],
  [-0.1032, 51.514], // Ludgate
  [-0.1035, 51.5126],
  [-0.1038, 51.5112],
];
/** The late Roman riverside wall, west to east along Thames Street. */
const RIVER_WALL: LL[] = [
  [-0.1038, 51.5112],
  [-0.099, 51.5111],
  [-0.095, 51.5106],
  [-0.092, 51.5101],
  [-0.088, 51.5096],
  [-0.085, 51.5092],
  [-0.082, 51.509],
  [-0.079, 51.5084],
  [-0.077, 51.5078],
  [-0.07575, 51.5076],
];
/** The Cripplegate fort's inner (south and east) walls, which the city wall did not take in. */
const FORT_INNER: LL[] = [
  [-0.0962, 51.5165],
  [-0.0929, 51.5163],
  [-0.0929, 51.5183],
];
/** Gates: [index into WALL, name, pulled down]. */
const GATES: [number, string, number][] = [
  [6, 'Aldgate', 1761],
  [10, 'Bishopsgate', 1760],
  [13, 'Moorgate', 1762],
  [16, 'Cripplegate', 1760],
  [21, 'Aldersgate', 1761],
  [23, 'Newgate', 1767],
  [25, 'Ludgate', 1760],
];
/** Stretches of the wall that still stand: [from, to] as fractions along a WALL segment index. */
const FRAGMENTS: [number, number, number][] = [
  [2, 0.55, 1], // Tower Hill
  [4, 0, 0.45], // Cooper's Row
  [17, 0.2, 1], // the Barbican, by St Giles
  [19, 0, 1], // Noble Street (the fort's west wall)
];
const CENTRE: LL = [-0.0905, 51.5135];
const H = 6.2;
const T = 2.6;

export function buildRoman(s: Sites): void {
  const { k, lite } = s;
  const [cx, cz] = s.toXZ(CENTRE[0], CENTRE[1]);
  const xz = WALL.map(([lon, lat]) => s.toXZ(lon, lat));

  // One wall segment: Roman core with red tile bonding courses; the medieval heightening and battlements on the outer face.
  const segment = (a: [number, number], b: [number, number], life: { a: number; b: number; to: number | null; fall?: number }, o: { medieval?: boolean; h?: number; t?: number; bastion?: boolean; ruin?: boolean } = {}) => {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 10;
    if (L < 1) return;
    const heading = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
    s.atXZ(mx, mz, heading);
    // which local x side faces out of the city
    const hr = (heading * Math.PI) / 180;
    const rx = Math.cos(hr), rz = Math.sin(hr);
    const out = (mx - cx) * rx + (mz - cz) * rz > 0 ? 1 : -1;
    const h = o.h ?? H, t = o.t ?? T;
    s.life(life.a, life.b, { to: life.to, fall: life.fall ?? 20 });
    k.box('stone', o.ruin ? C.ragDark : C.roman, t, h, L + t * 0.8);
    if (!o.ruin) for (let y = 1.1; y < h - 0.5; y += 1.3) k.box('stone', C.romanTile, t + 0.12, 0.32, L + t * 0.8, 0, y);
    if (o.medieval) {
      s.life(1180, 1300, { to: life.to, fall: life.fall ?? 20 }, h);
      k.box('stone', C.rag, t * 0.55, 1.6, L + t * 0.5, out * t * 0.22, h);
      if (!lite) merlons(k, 'stone', C.rag, -L / 2, L / 2, out * (t / 2 - 0.35), h + 1.6, 0.7, 1.2, 2.6, Math.PI / 2);
    }
    if (o.bastion) {
      s.life(350, 375, { to: life.to, fall: life.fall ?? 20 });
      k.cyl('stone', C.rag, 4.2, 4.6, h + 1.4, out * (t / 2 + 2.2), 0, 0, lite ? 8 : 12);
      if (!lite) merlons(k, 'stone', C.rag, -3.2, 3.2, out * (t / 2 + 5.6), h + 1.4, 0.7, 1.1, 2.2, 0);
    }
  };

  // The landward wall, built c.190-225; pulled down 1760-66 (most of it within a few decades)
  for (let i = 0; i < xz.length - 1; i++) {
    const gate = GATES.find((g) => g[0] === i || g[0] === i + 1);
    // inside the Tower the wall gave way to Henry III's inner ward (c.1240)
    const to = i < 2 ? 1240 : gate ? gate[2] + 2 : 1764 + (i % 5) * 6;
    segment(xz[i], xz[i + 1], { a: 190, b: 225, to, fall: 15 }, { medieval: true, bastion: i > 0 && i < 15 && i % 2 === 0 });
  }
  // the stretches that are still there: a little lower and thinner (hidden inside the wall while it stood)
  for (const [i, f0, f1] of FRAGMENTS) {
    const a = xz[i], b = xz[i + 1];
    const p = (f: number): [number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    segment(p(f0), p(f1), { a: 190, b: 225, to: null }, { h: 4.8, t: 2.3, ruin: true });
  }
  // The riverside wall (c.255-270), which fell into the Thames in the Saxon and Norman centuries
  const rv = RIVER_WALL.map(([lon, lat]) => s.toXZ(lon, lat));
  for (let i = 0; i < rv.length - 1; i++) segment(rv[i], rv[i + 1], { a: 255, b: 270, to: 900 + i * 40, fall: 150 }, { h: 5 });
  // The Cripplegate fort (c.110-120): its inner walls went out of use once the city wall took in the other two sides
  const fi = FORT_INNER.map(([lon, lat]) => s.toXZ(lon, lat));
  for (let i = 0; i < fi.length - 1; i++) segment(fi[i], fi[i + 1], { a: 110, b: 120, to: 300, fall: 80 }, { h: 4.5, t: 1.4 });
  // the fort's own walls on the north and west sides, before the city wall (built on them) reached it
  for (const i of [15, 16, 17, 18, 19]) segment(xz[i], xz[i + 1], { a: 110, b: 120, to: 225, fall: 2 }, { h: 4.5, t: 1.5 });

  // Gates: a Roman twin-towered gate, then the medieval gatehouse until the 1760s
  for (const [i, , down] of GATES) {
    const a = xz[Math.max(0, i - 1)], b = xz[Math.min(xz.length - 1, i + 1)];
    const heading = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
    const [lon, lat] = WALL[i];
    s.at(lon, lat, heading);
    // Roman: two square towers either side of the road
    s.life(195, 225, { to: 1150, fall: 20 });
    for (const sz of [-1, 1]) k.box('stone', C.roman, 7, 9, 6, 0, 0, sz * 5.5);
    k.box('stone', C.roman, 6, 3, 5, 0, 6, 0);
    // medieval gatehouse: a block over the road with corner turrets and battlements
    s.life(1150, 1200, { to: down, fall: 1 });
    k.box('stone', C.rag, 13, 12, 16);
    k.box('stone', 0x2a2622, 13.2, 5, 4.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl('stone', C.rag, 2.6, 2.8, 15, sx * 6, 0, sz * 7.5, lite ? 8 : 10);
    if (!lite) {
      merlons(k, 'stone', C.rag, -6, 6, -7.6, 12, 0.7, 1.2, 2.4);
      merlons(k, 'stone', C.rag, -6, 6, 7.6, 12, 0.7, 1.2, 2.4);
    }
    roof(k, { w: 10, d: 13, h: 3, y: 12, mat: 'tile', col: C.lead });
  }

  // The forum-basilica (c.90-120; taken down c.300), Cornhill and Gracechurch Street
  s.at(-0.0849, 51.5127, 0);
  s.life(90, 120, { to: 300, fall: 25 });
  // basilica on the north side: a nave with aisles
  k.box('plaster', 0xe6dccb, 150, 24, 22, 0, 0, -59);
  roof(k, { w: 24, d: 152, h: 6, y: 24, z: -59, ry: Math.PI / 2, col: C.tileRed, endMat: 'plaster', endCol: 0xe6dccb });
  for (const sz of [-1, 1]) {
    k.box('plaster', 0xe0d5c2, 150, 14, 13, 0, 0, -59 + sz * 17.5);
    roof(k, { w: 13, d: 150, h: 3, y: 14, z: -59 + sz * 17.5, ry: Math.PI / 2, col: C.tileRed });
  }
  k.box('stone', C.roman, 160, 1.2, 54, 0, 0, -59);
  // the forum: ranges of shops round a courtyard, a portico inside
  for (const [x, z, w, d] of [
    [0, 76, 167, 12],
    [-77, 9, 12, 122],
    [77, 9, 12, 122],
  ] as const) {
    k.box('plaster', 0xe8dfcf, w, 9, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 3, y: 9, x, z, ry: Math.PI / 2, col: C.tileRed } : { w, d, h: 3, y: 9, x, z, col: C.tileRed });
  }
  k.box('stone', 0xb7ad97, 140, 0.4, 100, 0, 0, 14);
  if (!lite)
    for (let i = 0; i < 18; i++) {
      k.cyl('plaster', 0xeee6d6, 0.45, 0.5, 7, -68 + i * 8, 0, 68, 8);
      k.cyl('plaster', 0xeee6d6, 0.45, 0.5, 7, -68 + i * 8, 0, -30, 8);
    }

  // The amphitheatre (timber c.70, stone c.120; abandoned in the 4th century), under Guildhall Yard
  s.at(-0.0917, 51.5153, 0);
  s.life(70, 125, { to: 360, fall: 80 });
  lathe(k, 'stone', C.roman, [[53, 0], [53, 10.5], [50, 10.5], [31, 3.4], [31, 0]], lite ? 24 : 40, 0, 0, 0, 1, 0.8, false);
  k.box('earth', 0xb7a27e, 60, 0.15, 38);
  for (const sx of [-1, 1]) k.box('stone', 0x3a332c, 4.5, 3, 8, sx * 51, 0, 0);

  // The governor's palace (c.80-300), on the bank under Cannon Street station
  s.at(-0.0911, 51.5104, 0);
  s.life(80, 100, { to: 300, fall: 30 });
  k.box('plaster', 0xe7ddca, 44, 12, 18, 0, 0, 22);
  roof(k, { w: 18, d: 44, h: 4.5, y: 12, z: 22, ry: Math.PI / 2, col: C.tileRed });
  for (const [x, z, w, d] of [
    [0, -28, 80, 10],
    [-36, -4, 10, 40],
    [36, -4, 10, 40],
  ] as const) {
    k.box('plaster', 0xe7ddca, w, 8, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 2.6, y: 8, x, z, ry: Math.PI / 2, col: C.tileRed } : { w, d, h: 2.6, y: 8, x, z, col: C.tileRed });
  }

  // The temple of Mithras (c.240), on the east bank of the Walbrook; apse to the west
  s.at(-0.0904, 51.5124, 270);
  s.life(235, 245, { to: 350, fall: 30 });
  k.box('stone', C.roman, 8, 6.5, 18);
  roof(k, { w: 8.6, d: 18.6, h: 2.8, y: 6.5, col: C.tileRed, endMat: 'stone', endCol: C.roman });
  k.cyl('stone', C.roman, 4, 4, 6.5, 0, 0, -9, 10);

  // The Roman bridge: timber on piles, a little downstream of today's London Bridge (c.50; burned by Boudica, rebuilt c.85)
  s.at(-0.0869, 51.5081, 15);
  const L = 300;
  for (const [a, b, to, burn] of [
    [50, 55, 60.9, 1],
    [80, 90, 410, 0],
  ] as const) {
    s.life(a, b, { to, fall: burn ? 0.3 : 60, burn });
    k.box('wood', C.oak, 6.5, 0.6, L, 0, 4.2, 0);
    for (const sx of [-1, 1]) k.box('wood', C.timber, 0.25, 1.1, L, sx * 3.1, 4.8, 0);
    const n = lite ? 18 : 36;
    for (let i = 0; i <= n; i++) {
      const z = -L / 2 + (L * i) / n;
      for (const sx of [-1, 1]) k.cyl('wood', C.timber, 0.25, 0.3, 6.5, sx * 2.6, -2.3, z, 6);
      k.box('wood', C.timber, 6, 0.5, 0.5, 0, 3.7, z);
    }
  }
}

/** The Roman and walled-City ground the fabric keeps clear: the wall's line (until it came down), the forum, the amphitheatre. */
export function romanReserved(): Reserved[] {
  const out: Reserved[] = [];
  for (let i = 0; i < WALL.length - 1; i++) {
    const [a, b] = [WALL[i], WALL[i + 1]];
    const dm = Math.hypot((b[0] - a[0]) * 69400, (b[1] - a[1]) * 111200);
    const n = Math.max(1, Math.round(dm / 26));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 13, 190, 1765]);
    }
  }
  for (const [i, f0, f1] of FRAGMENTS) {
    const [a, b] = [WALL[i], WALL[i + 1]];
    const t = (f0 + f1) / 2;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 18, 1765, null]);
  }
  out.push([-0.0849, 51.5127, 95, 90, 300], [-0.0917, 51.5153, 55, 70, 400], [-0.0911, 51.5104, 45, 80, 300], [-0.0904, 51.5124, 12, 235, 350]);
  return out;
}
