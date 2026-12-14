import { Matrix4 } from 'three';

import { toXZ } from '../../city/geo';
import { groundAt } from '../../city/ground';
import { stoneWall, type Kit, type XZ } from '../../city/layers/old-kit';
import { C, dome, gable, lathe, pierced, portico, pyramid, spire, v3, windowRows } from './landmarks-early-parts';
import { at, life, type LL } from './landmarks-early-sites';

/**
 * The harbour's landmarks before 1900 and the bridges: the Brooklyn Bridge
 * (1869-1883), the Statue of Liberty on Fort Wood (1886), Castle Clinton
 * and Castle William (1811), Fort Jay, the Ellis Island stations (1892,
 * 1900), Brooklyn's Borough Hall (1848) and the High Bridge (1848).
 * Metres around each model's origin, its front facing local -z.
 */

export const HARBOUR_SITES = {
  /** Midway between the towers' OSM pylons. */
  brooklynBridge: [-73.996345, 40.705686] as LL,
  liberty: [-74.044587, 40.689327] as LL,
  castleClinton: [-74.01677, 40.70346] as LL,
  castleWilliams: [-74.01944, 40.69389] as LL,
  fortJay: [-74.015915, 40.691431] as LL,
  ellis: [-74.039455, 40.699122] as LL,
  boroughHall: [-73.990298, 40.692788] as LL,
  highBridge: [-73.93014, 40.842316] as LL,
  highBridgeTower: [-73.932621, 40.842537] as LL,
};

/** Fort Jay's outline (OpenStreetMap): the star fort of 1798, rebuilt 1806-09, on Governors Island. */
const FORT_JAY: LL[] = [
  [-74.015071, 40.690672], [-74.015113, 40.691311], [-74.014893, 40.691862], [-74.014967, 40.692027], [-74.015097, 40.692061],
  [-74.015575, 40.69204], [-74.015758, 40.692284], [-74.015911, 40.692313], [-74.016195, 40.692091], [-74.016679, 40.6922],
  [-74.016832, 40.692173], [-74.016918, 40.692042], [-74.016863, 40.691508], [-74.01699, 40.691445], [-74.016885, 40.691356],
  [-74.017106, 40.690849], [-74.017082, 40.690729], [-74.016959, 40.690654], [-74.016201, 40.690689], [-74.016119, 40.690596],
  [-74.016001, 40.690674], [-74.015337, 40.690519], [-74.015202, 40.690526], [-74.015091, 40.690605],
];

// ---------------------------------------------------------------- the Brooklyn Bridge

/** Main span 486 m between the towers, side spans 283 m to the anchorages, then the approaches. */
const HALF = 243;
const SIDE = 283;
const ANCHOR = 39;
const APPROACH_B = 296;
const APPROACH_M = 476;

/** The roadway's height above the water (metres) at s along the bridge (local z; Brooklyn at -s). */
function deckY(s: number): number {
  const a = Math.abs(s);
  if (a <= HALF) return 36 + 5 * (1 - (s / HALF) ** 2);
  if (a <= HALF + SIDE) return 36 - 9 * ((a - HALF) / SIDE);
  if (a <= HALF + SIDE + ANCHOR) return 27 - (a - HALF - SIDE) / ANCHOR;
  const len = s < 0 ? APPROACH_B : APPROACH_M;
  return Math.max(3, 26 - 23 * ((a - HALF - SIDE - ANCHOR) / len));
}

/** The main cables' height at s (metres). */
function cableY(s: number): number {
  const a = Math.abs(s);
  if (a <= HALF) return 82 - 37 * (1 - (s / HALF) ** 2);
  const t = Math.min(1, (a - HALF) / SIDE);
  return 82 + (28 - 82) * t - 7 * 4 * t * (1 - t);
}

/** The year the deck reached s: out from both towers 1880-1882, the approaches meanwhile. */
function deckYear(s: number): number {
  const a = Math.abs(s);
  if (a <= HALF) return 1880.1 + ((HALF - a) / HALF) * 2.5;
  if (a <= HALF + SIDE) return 1880.2 + ((a - HALF) / SIDE) * 1.6;
  return 1879.4 + ((a - HALF - SIDE) / 480) * 2.4;
}

export function brooklynBridge(kit: Kit, lite: boolean): void {
  const [x, z] = toXZ(...HARBOUR_SITES.brooklynBridge);
  kit.place(x, 0, z, 136.3);
  const G = 0xb9ae99;
  const TAN = C.tan;
  const CABLES = [-13, -6.5, 6.5, 13];

  // the towers: granite and limestone, two pointed arches each, 84 m above the water
  for (const [s, from] of [
    [-HALF, 1875.5],
    [HALF, 1876.6],
  ] as const) {
    kit.piece({ from, rise: 5.4 }, -0.3);
    kit.box('stone', G, 48, 4, 23, 0, -3, s);
    kit.box('stone', G, 45, 33, 19.6, 0, 1, s);
    pierced(kit, 'stone', G, 43, 77, 18, [-10.6, 10.6].map((cx) => ({ x: cx, y: 36, w: 10.3, h: 35.5, top: 'pointed' as const })), 0, 0, s);
    for (const px of [-20.5, -5.6, 5.6, 20.5]) for (const sz of [-1, 1]) kit.box('stone', G, 2, 44, 1, px, 33, s + sz * 9.4);
    kit.box('stone', G, 45.5, 1.6, 20.6, 0, 76.2, s);
    kit.box('stone', G, 43, 5.4, 18, 0, 77.8, s);
    for (const cx of CABLES) kit.box('stone', G, 3, 1.6, 7, cx, 83.2, s);
  }
  // the anchorages and the approach viaducts' masonry arches
  for (const sg of [-1, 1]) {
    const s0 = sg * (HALF + SIDE + ANCHOR / 2);
    kit.piece({ from: 1876.4, rise: 3 }, 0);
    kit.box('stone', G, 36, 27, ANCHOR, 0, 0, s0);
    kit.box('stone', G, 37, 1.4, ANCHOR + 1, 0, 25.4, s0);
    const len = sg < 0 ? APPROACH_B : APPROACH_M;
    const bay = lite ? 40 : 24;
    for (let d = 0; d + bay <= len; d += bay) {
      const s = sg * (HALF + SIDE + ANCHOR + d + bay / 2);
      const h = deckY(s) - 0.6;
      kit.piece({ from: deckYear(s), rise: 0.8 }, 0);
      if (h > 9) pierced(kit, 'stone', G, bay, h, 26, [{ x: 0, y: 0, w: bay * 0.62, h: Math.min(h - 3, bay * 0.62 * 0.5 + h * 0.45) }], 0, 0, s, Math.PI / 2);
      else kit.box('stone', G, 26, h, bay, 0, 0, s);
    }
  }
  // the deck: roadways, the stiffening trusses, the promenade
  const step = lite ? 24 : 12;
  const ends = [-(HALF + SIDE + ANCHOR + APPROACH_B), HALF + SIDE + ANCHOR + APPROACH_M];
  for (let s = ends[0]; s < ends[1]; s += step) {
    const s1 = Math.min(ends[1], s + step);
    const sm = (s + s1) / 2;
    const a = Math.abs(sm);
    if (Math.abs(a - HALF) < 9.5) continue;
    const y0 = deckY(s), y1 = deckY(s1);
    kit.piece({ from: deckYear(sm), rise: 0.35 }, (Math.min(y0, y1) - 5) / 10);
    kit.beam('earth', 0x57534c, v3(0, y0, s), v3(0, y1, s1), 26, 0.7);
    kit.beam('wood', 0x8a7558, v3(0, y0 + 4.2, s), v3(0, y1 + 4.2, s1), 5, 0.35);
    if (a < HALF + SIDE) {
      for (const sx of [-1, 1]) {
        kit.beam('plaster', TAN, v3(sx * 13, y0 + 1, s), v3(sx * 13, y1 + 1, s1), 0.4, 4.6);
        kit.beam('plaster', TAN, v3(sx * 13, y0 - 2.4, s), v3(sx * 13, y1 - 2.4, s1), 0.5, 0.8);
      }
      for (const sx of [-1, 1]) kit.beam('plaster', TAN, v3(sx * 3.2, y0 + 1, s), v3(sx * 3.2, y1 + 1, s1), 0.3, 3);
    }
  }
  // the four main cables (spun 1877-78): they come down from the tower tops as they are spun
  const seg = lite ? 18 : 40;
  kit.piece({ from: 1878.8, rise: 1.3 }, 8.3);
  for (const cx of CABLES) {
    const pts: number[] = [];
    for (let i = 0; i <= seg; i++) pts.push(-HALF + (2 * HALF * i) / seg);
    for (const sg of [-1, 1]) for (let i = 1; i <= seg / 2; i++) pts.push(sg * (HALF + (SIDE * i) / (seg / 2)));
    pts.sort((p, q) => p - q);
    for (let i = 0; i < pts.length - 1; i++) {
      if (Math.sign(pts[i]) !== Math.sign(pts[i + 1]) && Math.abs(pts[i]) > HALF && Math.abs(pts[i + 1]) > HALF) continue;
      if (Math.abs(pts[i]) === HALF && Math.abs(pts[i + 1]) === HALF) continue;
      kit.beam('plaster', TAN, v3(cx, cableY(pts[i]), pts[i]), v3(cx, cableY(pts[i + 1]), pts[i + 1]), 0.6, 0.6);
    }
  }
  // suspenders, hung as the deck goes out, and the diagonal stays from the tower tops - the bridge's web
  const every = lite ? 19 : 7.6;
  for (let s = -(HALF + SIDE) + every; s < HALF + SIDE; s += every) {
    const a = Math.abs(s);
    if (Math.abs(a - HALF) < 10) continue;
    const top = cableY(s);
    kit.piece({ from: deckYear(s) + 0.1, rise: 0.3 }, top / 10);
    for (const cx of CABLES) kit.beam('plaster', TAN, v3(cx, top, s), v3(cx, deckY(s) + 1, s), 0.18, 0.18);
  }
  const stays = lite ? 4 : 10;
  for (const ts of [-HALF, HALF])
    for (const dir of [-1, 1])
      for (let k = 1; k <= stays; k++) {
        const s = ts + dir * k * 14;
        kit.piece({ from: deckYear(s) + 0.15, rise: 0.3 }, 7.8);
        for (const cx of CABLES) kit.beam('plaster', TAN, v3(cx, 78, ts + dir * 9), v3(cx, deckY(s) + 1, s), 0.2, 0.2);
      }
  // the lamps, lit from the opening night (24 May 1883)
  {
    kit.piece({ from: 1883.39, rise: 0.05 }, 3);
    for (let s = ends[0] + 30; s < ends[1] - 20; s += lite ? 60 : 30) {
      if (Math.abs(Math.abs(s) - HALF) < 12) continue;
      for (const sx of [-1, 1]) kit.box('glow', 0xd9d2b8, 1.3, 1.3, 1.3, sx * 12.4, deckY(s) + 5.6, s);
    }
    for (const s of [-HALF, HALF]) for (const sx of [-10.6, 10.6]) kit.box('glow', 0xd9d2b8, 1, 1, 1, sx, 66, s);
  }
}

// ---------------------------------------------------------------- the Statue of Liberty

/** Fort Wood's eleven-pointed star (1808-11), the pedestal (1884-86) and Bartholdi's statue, dedicated 28 October 1886: 93 m from the ground to the torch. */
export function liberty(kit: Kit, lite: boolean): void {
  const y0 = at(kit, HARBOUR_SITES.liberty, 135);
  const star: XZ[] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const r = i % 2 ? 33 : 47.5;
    star.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  life(kit, { from: 1811, rise: 3 }, y0);
  stoneWall(kit, star, { y0: -1, y1: 9, batter: 1.4, top: 9, closed: true, fill: true, color: 0xa79f90, fillColor: 0x8f8b80, local: true });

  // the concrete foundation and Hunt's granite pedestal
  life(kit, { from: 1884.5, rise: 1 }, y0, 9);
  pyramid(kit, 'stone', 0xa8a399, 28, 28, 11, 9, 0, 0, 20 / 28);
  const P = 0xcbbcaa;
  life(kit, { from: 1886.35, rise: 1.6 }, y0, 20);
  kit.box('stone', P, 19.6, 4, 19.6, 0, 20, 0);
  kit.box('stone', P, 17, 15, 17, 0, 24, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('stone', P, 3, 15, 3, sx * 8, 24, sz * 8);
  for (const [x, z, r] of [[0, -8.55, 0], [0, 8.55, 0], [-8.55, 0, 1], [8.55, 0, 1]] as const) for (const d of [-3, -1, 1, 3]) kit.box('stone', 0x3a3530, r ? 0.3 : 1.4, 5.5, r ? 1.4 : 0.3, x + (r ? 0 : d), 29.5, z + (r ? d : 0));
  kit.box('stone', P, 19, 2, 19, 0, 39, 0);
  kit.box('stone', P, 16, 4.4, 16, 0, 41, 0);
  kit.box('stone', P, 16.8, 1.6, 16.8, 0, 45.4, 0);

  // the statue: copper on Eiffel's iron frame, green by 1906
  life(kit, { from: 1886.8, rise: 0.4 }, y0, 47);
  const Cu = 0x73a892;
  const B = 47;
  const seg = lite ? 10 : 16;
  lathe(kit, 'copper', Cu, [[5.4, 0], [5.7, 0.8], [5.3, 4], [4.7, 10], [4.2, 15], [3.9, 18], [4.3, 21], [4.7, 24], [4.5, 26.4], [3.3, 27.6], [1.6, 28.2], [1.3, 28.9]], 0, B, 0, seg, 1, 0.74);
  lathe(kit, 'copper', Cu, [[0.01, 28.6], [1.5, 29], [2.2, 30.2], [2.4, 31.2], [2.2, 32.4], [1.5, 33.4], [0.01, 33.9]], 0, B, -0.2, seg, 1, 0.92);
  // the draped hem falling forward, the left foot
  kit.box('copper', Cu, 7, 1.6, 2.2, 0.4, B, -3.6);
  // the raised right arm and the torch
  kit.beam('copper', Cu, v3(3.2, B + 24.2, 0), v3(4.3, B + 32, 0.5), 3.2, 3.2);
  kit.beam('copper', Cu, v3(4.1, B + 30, 0.4), v3(4.8, B + 39.6, 1), 2, 2);
  kit.cyl('copper', Cu, 0.7, 0.55, 2.3, 4.8, B + 39.5, 1, 8);
  kit.cyl('copper', C.gold, 1.7, 0.75, 1.6, 4.8, B + 41.8, 1, 10);
  kit.cyl('copper', C.gold, 2.1, 2.1, 0.3, 4.8, B + 42.9, 1, 12);
  spire(kit, 'glow', 0xe0b050, 1.05, 2.7, B + 43.4, 4.8, 1, 8);
  // the left arm and the tablet (JULY IV MDCCLXXVI)
  kit.beam('copper', Cu, v3(-4, B + 25.5, 0), v3(-5, B + 19.5, -1.4), 1.8, 1.8);
  kit.push(new Matrix4().makeTranslation(-5.1, B + 16.6, -1.5).multiply(new Matrix4().makeRotationY(0.35)).multiply(new Matrix4().makeRotationZ(-0.12)));
  kit.box('copper', 0x6e9f8a, 1, 7.2, 4.1);
  kit.pop();
  // the crown's seven rays
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.25;
    const d = v3(Math.sin(a), 0.5, -Math.cos(a)).normalize();
    const o = v3(0, B + 32.6, -0.2);
    kit.beam('copper', Cu, o.clone().addScaledVector(d, 2), o.clone().addScaledVector(d, 5.2), 0.45, 0.45);
  }
  kit.cyl('copper', Cu, 2.5, 2.5, 0.9, 0, B + 32, -0.2, seg);
}

// ---------------------------------------------------------------- forts

/** A horseshoe casemate fort: an R-radius stone ring closed by a straight gorge at z = -g, `tiers` rows of gun ports. */
function castle(kit: Kit, R: number, g: number, h: number, tiers: number, color: number, depth: number): void {
  const pg = Math.acos(-g / R);
  const n = 28;
  const chord = 2 * R * Math.sin(pg / n) * 1.04;
  for (let i = 0; i < n; i++) {
    const p = -pg + (2 * pg * (i + 0.5)) / n;
    // a thick ring of casemates, the terreplein on top
    kit.box('stone', color, chord, h + 1, depth, Math.sin(p) * (R - depth / 2), -1, Math.cos(p) * (R - depth / 2), p);
    kit.box('earth', 0x8a8474, chord, 0.3, depth - 1.6, Math.sin(p) * (R - depth / 2), h, Math.cos(p) * (R - depth / 2), p);
    kit.box('stone', color, chord, 1.1, 1, Math.sin(p) * (R - 0.5), h, Math.cos(p) * (R - 0.5), p);
    if (i === 0 || i === n - 1) continue;
    for (let t = 0; t < tiers; t++) {
      kit.box('stone', 0x2e2a28, 1.3, 1.5, 0.4, Math.sin(p) * (R + 0.15), 1.6 + t * (h / tiers), Math.cos(p) * (R + 0.15), p);
      kit.box('glow', C.window, 1.2, 1.6, 0.4, Math.sin(p) * (R - depth - 0.1), 1.4 + t * (h / tiers), Math.cos(p) * (R - depth - 0.1), p);
    }
  }
  // the gorge: a lower range closing the horseshoe
  const gw = 2 * R * Math.sin(pg);
  kit.box('stone', color, gw * 0.98, h * 0.8, 6, 0, -1, -g + 3);
  kit.box('earth', 0x8a8474, gw * 0.96, 0.3, 5, 0, h * 0.8 - 1, -g + 3);
}

/** Castle Clinton (West Battery, 1808-11) off the Battery; Castle Garden with its roof (1845), the immigrant depot, the Aquarium's upper storey (1896-1941). */
export function castleClinton(kit: Kit): void {
  const y0 = at(kit, HARBOUR_SITES.castleClinton, 50);
  const S = 0x9a5f4c;
  life(kit, { from: 1811, rise: 3 }, y0);
  castle(kit, 29, 18, 8.5, 1, S, 8);
  pierced(kit, 'stone', S, 12, 9.5, 3, [{ x: 0, y: 0, w: 4, h: 6 }], 0, 0, -18);
  life(kit, { from: 1845.6, rise: 0.8, to: 1896.2, fall: 0.4 }, y0, 8.5);
  kit.cyl('tile', 0x6a6f74, 7, 28.5, 6, 0, 8.5, 0, 24);
  kit.cyl('wood', C.whitePaint, 6, 6, 2.6, 0, 14.5, 0, 16);
  dome(kit, 'tile', 0x6a6f74, 6.2, 17.1, 0, 0, 0.45, 16);
  life(kit, { from: 1896.8, rise: 0.8, to: 1941.5, fall: 0.5 }, y0, 8.5);
  kit.cyl('plaster', C.stucco, 28.6, 28.6, 6, 0, 8.5, 0, 28);
  for (let i = 0; i < 24; i++) {
    const p = (i / 24) * Math.PI * 2;
    kit.box('glow', C.window, 1.6, 2.6, 0.4, Math.sin(p) * 28.7, 10.2, Math.cos(p) * 28.7, p);
  }
  kit.cyl('tile', C.slate, 8, 29.4, 5, 0, 14.5, 0, 24);
  kit.cyl('plaster', C.stucco, 7, 7, 3, 0, 19.5, 0, 16);
}

/** Castle William (1807-11) on Governors Island's north-west point: three tiers of casemates. */
export function castleWilliams(kit: Kit): void {
  const y0 = at(kit, HARBOUR_SITES.castleWilliams, 135);
  life(kit, { from: 1811.2, rise: 4 }, y0);
  castle(kit, 32, 14, 12, 3, 0x9c614c, 11);
  pierced(kit, 'stone', 0x9c614c, 14, 12.5, 3, [{ x: 0, y: 0, w: 4.4, h: 6.5 }], 0, 0, -14);
}

/** Fort Jay (Fort Columbus, 1798; rebuilt 1806-09) and its barracks (1830s). */
export function fortJay(kit: Kit): void {
  const ring = FORT_JAY.map(([lon, lat]) => toXZ(lon, lat));
  kit.place(0, 0, 0);
  kit.piece({ from: 1798.5, rise: 3 }, -0.1);
  stoneWall(kit, ring, { y0: -0.1, y1: 0.8, batter: 0.5, top: 1.3, closed: true, color: 0x9c8f7c, fillColor: C.sod });
  const y0 = at(kit, HARBOUR_SITES.fortJay, 17);
  life(kit, { from: 1836, rise: 2 }, y0);
  for (const [w, d, x, z, r] of [
    [52, 11, 0, -40, 0],
    [52, 11, 0, 42, 0],
    [11, 44, -38, 1, 1],
    [11, 44, 38, 1, 1],
  ] as const) {
    kit.box('stone', C.brick, w, 10, d, x, 0, z);
    gable(kit, 'tile', C.slate, r ? w + 0.6 : d + 0.6, r ? d + 0.4 : w + 0.4, 4, 10, x, z, r ? 0 : Math.PI / 2);
    windowRows(kit, w, d, 1, 2, 4.4, 4, 1.2, 2.4);
  }
}

// ---------------------------------------------------------------- Ellis Island, Brooklyn, the High Bridge

/** Ellis Island: the pine immigration station (1 January 1892, burned 15 June 1897), then the brick-and-limestone main building (17 December 1900). */
export function ellis(kit: Kit): void {
  const y0 = at(kit, HARBOUR_SITES.ellis, 224.3);
  life(kit, { from: 1892, rise: 1.4, to: 1897.45, fall: 0.12, burn: 1 }, y0);
  const P = 0x9a9a8e;
  kit.box('wood', P, 110, 13, 44);
  gable(kit, 'tile', C.slate, 44.6, 110.6, 8, 13, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('wood', P, 9, 24, 9, sx * 52, 0, sz * 20);
    pyramid(kit, 'tile', C.slate, 9.6, 9.6, 7, 24, sx * 52, sz * 20);
  }
  windowRows(kit, 110, 44, 1, 3, 4, 4.4, 1.3, 2.4);

  life(kit, { from: 1900.96, rise: 2.4 }, y0);
  const B = 0x9b4d38;
  const L = C.limestone;
  kit.box('stone', B, 50, 22, 32);
  kit.box('stone', L, 50.6, 1.2, 32.6, 0, 21);
  pyramid(kit, 'tile', C.slate, 49, 31, 6, 22.2, 0, 0, 0.55);
  for (const sx of [-1, 1]) {
    kit.box('stone', B, 28, 18, 22, sx * 39, 0, 0);
    pyramid(kit, 'tile', C.slate, 28.4, 22.4, 5, 18, sx * 39, 0, 0.4);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('stone', L, 6, 31, 6, sx * 23, 0, sz * 14);
    dome(kit, 'copper', C.copper, 3.3, 31, sx * 23, sz * 14, 1.3, 10);
    kit.cyl('copper', C.copper, 0.8, 1, 3.4, sx * 23, 35.2, sz * 14, 8);
  }
  for (const dx of [-12, 0, 12]) kit.box('glow', C.window, 7.4, 10, 0.4, dx, 8, -16.1);
  windowRows(kit, 50, 32, 1.4, 1, 4.6, 4, 1.4, 3, 2);
  windowRows(kit, 104, 22, 1.4, 3, 5, 4, 1.3, 2.8, 3);
}

/** Brooklyn City Hall (1848; Borough Hall from 1898): Greek Revival marble, its portico above a flight of steps, the cupola. */
export function boroughHall(kit: Kit): void {
  const y0 = at(kit, HARBOUR_SITES.boroughHall, 5);
  life(kit, { from: 1848.6, rise: 4 }, y0);
  const M = 0xe4dfd3;
  kit.box('stone', M, 50, 5, 36);
  kit.box('plaster', M, 48, 13, 34, 0, 5);
  kit.box('plaster', M, 48.6, 1.2, 34.6, 0, 18);
  portico(kit, { mat: 'plaster', color: M, n: 6, w: 22, d: 8, h: 11, z: -21, y: 0, r: 0.75, steps: 5 });
  windowRows(kit, 48, 34, 6.5, 2, 5.6, 4, 1.3, 3.2);
  kit.box('plaster', M, 10, 4, 10, 0, 19.2);
  kit.cyl('plaster', M, 4, 4.3, 6, 0, 23.2, 0, 12);
  dome(kit, 'copper', C.copperDark, 4.2, 29.2, 0, 0, 1, 12);
  kit.cyl('plaster', M, 1.4, 1.5, 4, 0, 33.4, 0, 8);
  kit.cyl('copper', C.gold, 0.1, 0.3, 4, 0, 37.4, 0, 6);
}

/** The High Bridge (1839-48), carrying the Croton Aqueduct over the Harlem River on stone arches; the river arches gave way to one steel arch in 1927-28. */
export function highBridge(kit: Kit, lite: boolean): void {
  const [cx, cz] = toXZ(...HARBOUR_SITES.highBridge);
  const hd = 96.8;
  kit.place(cx, 0, cz, hd);
  const sh = Math.sin((hd * Math.PI) / 180), ch = Math.cos((hd * Math.PI) / 180);
  const ground = (s: number) => groundAt(cx - (s * sh) / 10, cz + (s * ch) / 10) * 10;
  const G = 0xa8a090;
  const N = 15, bay = 23.8, L = N * bay, top = 42;
  for (let i = 0; i < N; i++) {
    const s = -L / 2 + bay * (i + 0.5);
    const river = i >= 5 && i <= 9;
    const gy = Math.max(0, ground(s));
    const h = top - 3 - gy;
    kit.piece(river ? { from: 1848.5, rise: 6, to: 1927.6, fall: 0.6 } : { from: 1848.5, rise: 6 }, gy / 10);
    if (h > 8) pierced(kit, 'stone', G, bay, h, 7, [{ x: 0, y: 0, w: bay * 0.7, h: h - 4 }], 0, gy, s, Math.PI / 2);
    else if (h > 0) kit.box('stone', G, 7, h, bay, 0, gy, s);
    kit.box('stone', G, 7.6, 3, bay, 0, top - 3, s);
    kit.box('stone', G, 0.6, 1.2, bay, -3.5, top, s);
    kit.box('stone', G, 0.6, 1.2, bay, 3.5, top, s);
  }
  // the steel arch (1928) over the river
  const a0 = -L / 2 + bay * 5, a1 = -L / 2 + bay * 10, am = (a0 + a1) / 2, ah = (a1 - a0) / 2;
  kit.piece({ from: 1928.4, rise: 0.8 }, 0);
  const rib = (s: number) => 6 + 30 * (1 - ((s - am) / ah) ** 2);
  const n = lite ? 10 : 20;
  for (const x of [-2.6, 2.6])
    for (let i = 0; i < n; i++) {
      const s0 = a0 + ((a1 - a0) * i) / n, s1 = a0 + ((a1 - a0) * (i + 1)) / n;
      kit.beam('plaster', C.iron, v3(x, rib(s0), s0), v3(x, rib(s1), s1), 1.2, 2.2);
      if (i) kit.beam('plaster', C.iron, v3(x, rib(s0), s0), v3(x, top - 2, s0), 0.5, 0.5);
    }
  kit.box('plaster', C.iron, 7.4, 2.4, a1 - a0, 0, top - 3, am);
  for (const x of [-3.5, 3.5]) kit.box('plaster', C.iron, 0.3, 1.2, a1 - a0, x, top - 0.6, am);
}

/** The High Bridge Water Tower (1866-72): an octagonal granite tower 61 m tall above the bridge's Manhattan end. */
export function highBridgeTower(kit: Kit): void {
  const y0 = at(kit, HARBOUR_SITES.highBridgeTower, 0);
  life(kit, { from: 1872, rise: 5 }, y0);
  const G = 0xa49c8c;
  kit.cyl('stone', G, 6.4, 7.2, 3, 0, 0, 0, 8);
  kit.cyl('stone', G, 5.4, 5.8, 42, 0, 3, 0, 8);
  for (const y of [15, 29]) kit.cyl('stone', G, 6, 6, 1, 0, y, 0, 8);
  kit.cyl('stone', G, 6.3, 6, 2, 0, 45, 0, 8);
  kit.cyl('stone', G, 4.8, 4.8, 6, 0, 47, 0, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.box('glow', C.window, 1.4, 3.6, 0.3, Math.sin(a) * 4.75, 48, Math.cos(a) * 4.75, a);
  }
  spire(kit, 'copper', C.copperDark, 5.4, 8, 53, 0, 0, 8);
}

/** Ground the harbour sites hold: [lon, lat, radius m, from, to | null]. */
export const RESERVED_HARBOUR: [number, number, number, number, number | null][] = [
  [...HARBOUR_SITES.liberty, 52, 1808, null],
  [...HARBOUR_SITES.castleClinton, 34, 1808, null],
  [...HARBOUR_SITES.castleWilliams, 36, 1807, null],
  [...HARBOUR_SITES.fortJay, 105, 1798, null],
  [...HARBOUR_SITES.ellis, 62, 1890.5, null],
  [...HARBOUR_SITES.boroughHall, 32, 1836, null],
  [...HARBOUR_SITES.highBridgeTower, 10, 1866, null],
  // the Brooklyn Bridge's anchorages (OSM abutments)
  [-74.000932, 40.709295, 32, 1869, null],
  [-73.991658, 40.702055, 32, 1869, null],
];

