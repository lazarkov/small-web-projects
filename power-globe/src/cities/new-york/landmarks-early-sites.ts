import { CylinderGeometry, Matrix4 } from 'three';

import { toXZ } from '../../city/geo';
import { groundAt } from '../../city/ground';
import { stoneWall, type Kit, type Life, type XZ } from '../../city/layers/old-kit';
import { C, buttresses, colonnade, dome, gable, lancets, pierced, portico, pyramid, spire, steppedGable, v3, windowRows } from './landmarks-early-parts';

/**
 * Manhattan's landmarks before 1900, at their true places and sizes (the
 * positions and axes from OpenStreetMap footprints where the building
 * stands; from old maps where it is gone). Each model is in metres around
 * its footprint's centre, its front facing local -z; `heading` is the
 * compass bearing of the front.
 */

export type LL = [number, number];

export const EARLY_SITES = {
  fortAmsterdam: [-74.01376, 40.70404] as LL,
  windmill: [-74.0151, 40.7052] as LL,
  stadtHuys: [-74.01105, 40.70388] as LL,
  fraunces: [-74.01132, 40.70337] as LL,
  wallWest: [-74.0138, 40.7084] as LL,
  wallLandGate: [-74.01175, 40.70748] as LL,
  wallEast: [-74.0074, 40.70555] as LL,
  trinity: [-74.012188, 40.708083] as LL,
  stPauls: [-74.009216, 40.711336] as LL,
  federalHall: [-74.010319, 40.707236] as LL,
  cityHall: [-74.006025, 40.712744] as LL,
  tweed: [-74.005528, 40.71341] as LL,
  merchants: [-74.00918, 40.7063] as LL,
  fultonMarket: [-74.003177, 40.706743] as LL,
  stPatricks: [-73.97605, 40.758468] as LL,
  reservoir: [-73.98225, 40.7533] as LL,
  crystalPalace: [-73.98373, 40.75391] as LL,
  latting: [-73.98308, 40.75481] as LL,
  grandCentralDepot: [-73.9777, 40.75206] as LL,
  washingtonArch: [-73.997088, 40.73122] as LL,
};

/** Place a model at [lon, lat] facing `heading`; returns its base height (world units). */
export function at(kit: Kit, ll: LL, heading: number, ground = true): number {
  const [x, z] = toXZ(ll[0], ll[1]);
  const y = ground ? groundAt(x, z) : 0;
  kit.place(x, y, z, heading);
  return y;
}

/** What follows lives `l`, rising from `hm` metres above the model's base y0. */
export function life(kit: Kit, l: Life, y0: number, hm = 0): void {
  kit.piece(l, y0 + hm / 10);
}

// ---------------------------------------------------------------- New Amsterdam

/** Fort Amsterdam (1625-26, Fort James 1664, Fort George; levelled 1790): an earthen four-bastioned fort with the church of St Nicholas (1642) and the governor's house inside, both burned in 1741; then Government House (1790-1815) on its site. */
export function fortAmsterdam(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.fortAmsterdam, 20);
  const a = 30, b = 10, f = 8, p = 14;
  life(kit, { from: 1626.3, rise: 1.2, to: 1790.4, fall: 1 }, y0);
  // the curtain ramparts round the square, and a solid earthen bastion at each corner
  const sq: XZ[] = [
    [-a, -a],
    [a, -a],
    [a, a],
    [-a, a],
  ];
  stoneWall(kit, sq, { y0: -1, y1: 6, batter: 2.2, top: 5, closed: true, mat: 'earth', color: C.sod, fillColor: 0x77804f, local: true });
  for (const [sx, sz] of [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    const c = (u: number, v: number): XZ => [sx * u, sz * v];
    stoneWall(kit, [c(a - b, a - b), c(a - b, a + f), c(a + p, a + p), c(a + f, a - b)], { y0: -1, y1: 6, batter: 2.2, top: 3, closed: true, fill: true, mat: 'earth', color: C.sod, fillColor: 0x77804f, local: true });
  }
  // the gate towards the Bowling Green
  pierced(kit, 'stone', C.graniteGrey, 9, 8, 7.5, [{ x: 0, y: 0, w: 3.6, h: 5 }], 0, 0, -a + 1.5);
  gable(kit, 'tile', C.shingle, 9.5, 8, 2.4, 8, 0, -a + 1.5);
  // the flagstaff on the south-west bastion
  kit.cyl('wood', C.timber, 0.12, 0.22, 24, -(a + p - 6), 6, a + p - 6, 6);
  // the barracks along the west curtain
  kit.box('stone', C.brick, 6, 5, 28, -a + 8, 0, 4);
  gable(kit, 'tile', C.shingle, 6.4, 28, 3, 5, -a + 8, 4);

  // St Nicholas, the stone church in the fort (1642), twin-roofed, burned 1741
  life(kit, { from: 1642.6, rise: 1, to: 1741.21, fall: 0.15, burn: 1 }, y0);
  kit.push(new Matrix4().makeTranslation(10, 0, 4));
  kit.box('stone', C.graniteGrey, 16, 8, 22);
  for (const dx of [-4, 4]) gable(kit, 'wood', C.shingle, 8.2, 22.4, 6.5, 8, dx, 0);
  kit.box('wood', C.timber, 3.2, 5, 3.2, 0, 14, -6);
  spire(kit, 'wood', C.shingle, 2.4, 6, 19, 0, -6, 4);
  windowRows(kit, 16, 22, 2, 1, 6, 4.5, 1.2, 3.6);
  kit.pop();
  // the governor's house, brick, burned 1741
  life(kit, { from: 1643, rise: 1, to: 1741.21, fall: 0.15, burn: 1 }, y0);
  kit.push(new Matrix4().makeTranslation(-9, 0, -10));
  kit.box('stone', C.brick, 18, 8, 10);
  gable(kit, 'tile', C.shingle, 10.4, 18.4, 5, 8, 0, 0, Math.PI / 2);
  windowRows(kit, 18, 10, 1, 2, 3.8, 3.2, 1, 2);
  kit.pop();

  // Government House (1790), built for the President on the levelled fort; a customs house, demolished 1815
  life(kit, { from: 1791.2, rise: 1.2, to: 1815.5, fall: 0.5 }, y0);
  kit.box('stone', C.brick, 30, 13, 20, 0, 0, 0);
  pyramid(kit, 'tile', C.slate, 31, 21, 5, 13);
  kit.box('stone', C.whitePaint, 31, 0.8, 21, 0, 12.6, 0);
  portico(kit, { mat: 'plaster', color: C.whitePaint, n: 4, w: 13, d: 4, h: 9, z: -12, steps: 1.5 });
  windowRows(kit, 30, 20, 1.5, 2, 5.2, 3.6, 1.1, 2.6);
  if (!lite) windmill(kit);
}

/** The West India Company's windmill by the fort, on the Hudson shore (Castello Plan, 1660). */
function windmill(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.windmill, 250);
  life(kit, { from: 1628.5, rise: 0.8, to: 1700.5, fall: 0.6 }, y0);
  kit.cyl('wood', C.timberGrey, 2.6, 3.8, 11, 0, 0, 0, 8);
  kit.box('stone', C.graniteGrey, 8.5, 1.2, 8.5);
  gable(kit, 'tile', C.shingle, 5.2, 5.6, 2.6, 11);
  const hub = v3(0, 12, -3.1);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const tip = v3(Math.cos(a) * 11, 12 + Math.sin(a) * 11, -3.1);
    kit.beam('wood', C.timber, hub, tip, 0.35, 0.35);
    // the sail lattice, set to one side of the whip
    const off = v3(-Math.sin(a) * 1.1, Math.cos(a) * 1.1, 0);
    kit.beam('wood', 0xb9ab8e, hub.clone().add(tip.clone().sub(hub).multiplyScalar(0.22)).add(off), tip.clone().add(off), 0.08, 1.9);
  }
}

/** The Stadt Huys (City Tavern 1642, City Hall 1653-1699) on the East River shore at Pearl Street. */
export function stadtHuys(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.stadtHuys, 145);
  life(kit, { from: 1642.5, rise: 1, to: 1699.6, fall: 0.5 }, y0);
  kit.box('stone', C.graniteGrey, 19, 12, 14);
  for (const sx of [-1, 1]) {
    kit.push(new Matrix4().makeRotationY(Math.PI / 2));
    steppedGable(kit, 'stone', C.graniteGrey, 14, 7, 12, sx * -9.2, 6, 0.6);
    kit.pop();
  }
  gable(kit, 'tile', C.shingle, 14.2, 18.4, 7, 12, 0, 0, Math.PI / 2);
  kit.box('wood', C.timber, 2.4, 3, 2.4, 0, 18, 0);
  spire(kit, 'copper', C.copperDark, 1.8, 3.5, 21, 0, 0, 8);
  windowRows(kit, 19, 14, 0.8, 3, 3.7, 3.2, 1.1, 2.1);
  kit.box('wood', C.timber, 2.2, 3, 0.4, 0, 0, -7.1);
}

/** Fraunces Tavern (1719 as a merchant's house; the tavern from 1762), Pearl and Broad Streets. */
export function fraunces(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.fraunces, 145);
  life(kit, { from: 1719.6, rise: 1 }, y0);
  kit.box('stone', C.brick, 16, 13, 15);
  pyramid(kit, 'tile', C.slate, 16.6, 15.6, 4.5, 13);
  kit.box('plaster', C.whitePaint, 16.6, 0.6, 15.6, 0, 12.7, 0);
  for (const dx of [-5, 5]) kit.box('stone', C.brickDark, 1.4, 3, 1.4, dx, 15, 0);
  windowRows(kit, 16, 15, 0.6, 4, 3.1, 3.2, 1, 1.9);
}

/** The Wall Street palisade (1653-1699): plank wall and earthen rampart from the Hudson to the East River, the Land Gate at Broadway, the Water Gate at Pearl Street. */
export function wallStreet(kit: Kit, lite: boolean): void {
  const line: LL[] = [EARLY_SITES.wallWest, EARLY_SITES.wallLandGate, EARLY_SITES.wallEast];
  const L: Life = { from: 1653.4, rise: 0.4, to: 1699.5, fall: 0.4 };
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = toXZ(...line[i]);
    const [bx, bz] = toXZ(...line[i + 1]);
    const len = Math.hypot(bx - ax, bz - az) * 10;
    const heading = (Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI;
    // along local -z: the wall runs from a (z = +len/2) to b (z = -len/2)
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const y0 = groundAt(mx, mz);
    kit.place(mx, y0, mz, heading);
    life(kit, L, y0);
    kit.box('wood', 0x7b6a55, 0.45, 3.8, len);
    // the rampart on the town's (south) side
    kit.push(new Matrix4().makeTranslation(-2.4, 0, 0));
    gable(kit, 'earth', C.earth, 4.4, len, 1.7, 0);
    kit.pop();
    if (!lite) for (let s = -len / 2 + 0.8; s < len / 2; s += 1.6) pyramid(kit, 'wood', 0x7b6a55, 0.5, 1.6, 0.6, 3.8, 0, s);
    // a bastion (a blockhouse) at the far end of each run
    kit.box('wood', C.timber, 7, 5, 7, 4.2, 0, -len / 2 + 6);
    pyramid(kit, 'tile', C.shingle, 7.6, 7.6, 2.6, 5, 4.2, -len / 2 + 6);
  }
  // the gates
  for (const [ll, w] of [
    [EARLY_SITES.wallLandGate, 5],
    [EARLY_SITES.wallEast, 4],
  ] as [LL, number][]) {
    const y0 = at(kit, ll, 120);
    life(kit, L, y0);
    for (const sx of [-1, 1]) kit.box('wood', C.timber, 1.1, 5.2, 1.1, (sx * w) / 2, 0, 0);
    kit.box('wood', C.timber, w + 1.6, 0.9, 1.2, 0, 5.2, 0);
  }
}

// ---------------------------------------------------------------- churches

/** A Georgian church: a w x d body with a tower and steeple at its front. */
function georgianChurch(kit: Kit, o: { w: number; d: number; wall: number; tower: number; towerH: number; spireH: number; stone: number; roof: number }): void {
  kit.box('stone', o.stone, o.w, o.wall, o.d);
  gable(kit, 'tile', o.roof, o.w + 0.6, o.d + 0.4, o.w * 0.33, o.wall);
  windowRows(kit, o.w, o.d, 2.5, 2, o.wall * 0.42, 4.2, 1.5, o.wall * 0.3, 12);
  const tz = -o.d / 2 - o.tower / 2 + 1;
  kit.box('stone', o.stone, o.tower, o.towerH, o.tower, 0, 0, tz);
  kit.box('plaster', C.whitePaint, o.tower * 0.75, 5, o.tower * 0.75, 0, o.towerH, tz);
  kit.cyl('plaster', C.whitePaint, o.tower * 0.32, o.tower * 0.38, 4, 0, o.towerH + 5, tz, 8);
  spire(kit, 'tile', o.roof, o.tower * 0.32, o.spireH, o.towerH + 9, 0, tz);
}

/** Trinity Church: the first (1698, burned in the fire of 1776), the second (1790, pulled down 1839) and Upjohn's Gothic church (1846) with its 86 m spire - the city's tallest structure until 1890. */
export function trinity(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.trinity, 121.2);
  life(kit, { from: 1698.3, rise: 1.5, to: 1776.73, fall: 0.15, burn: 2 }, y0);
  georgianChurch(kit, { w: 22, d: 45, wall: 11, tower: 7.5, towerH: 26, spireH: 18, stone: C.graniteGrey, roof: C.shingle });
  life(kit, { from: 1790.2, rise: 2, to: 1839.4, fall: 0.6 }, y0);
  georgianChurch(kit, { w: 22, d: 45, wall: 12, tower: 8, towerH: 30, spireH: 22, stone: C.graniteGrey, roof: C.slate });

  // Upjohn's church (1839-1846): brownstone, nave and aisles, chancel, the west tower and spire facing Wall Street
  life(kit, { from: 1846.4, rise: 6.5 }, y0);
  const S = C.brownstone;
  const nd = 42, nz = 4;
  kit.box('stone', S, 12, 18, nd, 0, 0, nz);
  gable(kit, 'tile', C.slate, 12.6, nd + 0.4, 7, 18, 0, nz);
  for (const sx of [-1, 1]) {
    kit.box('stone', S, 6.4, 10, nd, sx * 9.2, 0, nz);
    gable(kit, 'tile', C.slate, 6.8, nd, 1.6, 10, sx * 9.2, nz);
  }
  kit.box('stone', S, 11, 15, 8, 0, 0, nz + nd / 2 + 4);
  gable(kit, 'tile', C.slate, 11.4, 8.2, 5.5, 15, 0, nz + nd / 2 + 4);
  buttresses(kit, 'stone', S, 24.8, nd, 10, 6, 1, 1.4);
  lancets(kit, 24.8, nd, 2.5, 5.5, 6, 2);
  lancets(kit, 12, nd, 11.5, 4, 6, 1.6);
  // the tower: four stages and corner pinnacles, then the octagonal spire
  const tz = nz - nd / 2 - 5;
  kit.box('stone', S, 10.5, 44, 10.5, 0, 0, tz);
  for (const y of [12, 24, 34]) kit.box('stone', S, 11.3, 0.8, 11.3, 0, y, tz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('stone', S, 1.6, 44, 1.6, sx * 5, 0, tz + sz * 5);
    spire(kit, 'stone', S, 1.1, 6, 44, sx * 5, tz + sz * 5, 4);
  }
  kit.box('glow', C.window, 2.6, 7, 10.8, 0, 34.5, tz);
  kit.box('glow', C.window, 10.8, 7, 2.6, 0, 34.5, tz);
  kit.box('glow', C.window, 3.4, 8, 0.4, 0, 1, tz - 5.3);
  spire(kit, 'stone', S, 4.6, 42, 44, 0, tz, 8);
  kit.cyl('copper', C.gold, 0.05, 0.12, 2, 0, 86, tz, 4);
  if (!lite) lancets(kit, 11, 8, 3, 4, 3, 1.4);
}

/** St Paul's Chapel (1764-66; its steeple 1794): Georgian, schist with brownstone trim, the portico on Broadway and the tower on the churchyard's west side. */
export function stPauls(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.stPauls, 122.9);
  life(kit, { from: 1766.8, rise: 2.5 }, y0);
  const S = 0x8d7f70;
  kit.box('stone', S, 21, 13, 31, 0, 0, 0);
  gable(kit, 'tile', C.slate, 21.6, 31.4, 6.5, 13);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('stone', C.brownstone, 1.2, 13, 1.2, sx * 10.2, 0, sz * 15.2);
  windowRows(kit, 21, 31, 2, 2, 5, 4.4, 1.6, 3.2, 12);
  // the Broadway portico, St Paul in its pediment
  portico(kit, { mat: 'stone', color: C.brownstone, n: 4, w: 13, d: 5, h: 10, z: -18, steps: 1 });
  // the tower
  kit.box('stone', S, 8.5, 21, 8.5, 0, 0, 19.5);
  life(kit, { from: 1796, rise: 2 }, y0, 21);
  kit.box('plaster', C.whitePaint, 6.6, 7, 6.6, 0, 21, 19.5);
  colonnade(kit, 'plaster', C.whitePaint, 2, 5.2, 0.35, 6, 21.4, 19.5 - 3.6);
  kit.box('glow', C.window, 1.6, 4, 6.8, 0, 22.5, 19.5);
  kit.cyl('plaster', C.whitePaint, 2.6, 3, 7, 0, 28, 19.5, 8);
  kit.cyl('plaster', C.whitePaint, 1.8, 2.1, 6, 0, 35, 19.5, 8);
  spire(kit, 'tile', C.slate, 1.7, 22, 41, 0, 19.5, 8);
  kit.cyl('copper', C.gold, 0.05, 0.1, 2.5, 0, 63, 19.5, 4);
}

/** St Patrick's Cathedral (1858-1879; spires 1888), Fifth Avenue: marble Gothic Revival, twin 100 m spires. */
export function stPatricks(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.stPatricks, 298.5);
  const M = 0xdcd6c8;
  life(kit, { from: 1879.4, rise: 21 }, y0);
  const nd = 84, nz = 4;
  // the clerestory nave, the aisles, the transept and the apse
  kit.box('plaster', M, 15, 32, nd, 0, 0, nz);
  gable(kit, 'tile', C.slate, 15.6, nd + 0.4, 9.5, 32, 0, nz);
  for (const sx of [-1, 1]) {
    kit.box('plaster', M, 8, 19, nd - 6, sx * 11.5, 0, nz - 3);
    gable(kit, 'tile', C.slate, 8.4, nd - 6, 3, 19, sx * 11.5, nz - 3);
  }
  kit.box('plaster', M, 46, 32, 18, 0, 0, 20);
  gable(kit, 'tile', C.slate, 46.4, 18.6, 9.5, 32, 0, 20, Math.PI / 2);
  kit.cyl('plaster', M, 8.5, 8.5, 30, 0, 0, nz + nd / 2 - 3, 8);
  buttresses(kit, 'plaster', M, 31, nd - 12, 24, 7.5, 1.4, 2.2);
  if (!lite) for (let z = -32; z <= 36; z += 7.5) for (const sx of [-1, 1]) {
    // flying buttresses from the aisle piers to the clerestory
    kit.beam('plaster', M, v3(sx * 16.6, 22, z + nz), v3(sx * 7.8, 28, z + nz), 1, 1);
    spire(kit, 'plaster', M, 0.9, 5, 21, sx * 16.6, z + nz, 4);
  }
  lancets(kit, 31, nd - 12, 3, 9, 7.5, 2.4);
  lancets(kit, 15, nd - 12, 21, 7, 7.5, 2.2);
  // the west front between the towers: the great portal and rose window
  const fz = nz - nd / 2;
  kit.box('plaster', M, 13, 33, 2, 0, 0, fz - 0.5);
  gable(kit, 'plaster', M, 13, 2, 11, 33, 0, fz - 0.5);
  for (const sx of [-1, 1]) spire(kit, 'plaster', M, 0.9, 8, 33, sx * 6.2, fz - 0.5, 4);
  pierced(kit, 'plaster', M, 10, 16, 2, [{ x: 0, y: 0.5, w: 6, h: 14, top: 'pointed' }], 0, 0, fz - 2);
  kit.box('glow', C.window, 6, 13, 0.4, 0, 0.5, fz - 1.6);
  {
    const g = new CylinderGeometry(3.6, 3.6, 0.5, 16);
    g.rotateX(Math.PI / 2);
    g.translate(0, 25, fz - 1.6);
    kit.add('glow', g, C.window);
  }
  // the towers (to 1879) and their spires (1885-1888)
  for (const sx of [-1, 1]) {
    const x = sx * 11.5, z = fz + 3;
    life(kit, { from: 1879.4, rise: 21 }, y0);
    kit.box('plaster', M, 10, 50, 10, x, 0, z);
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) kit.box('plaster', M, 1.8, 52, 1.8, x + cx * 4.8, 0, z + cz * 4.8);
    kit.box('glow', C.window, 2.2, 12, 10.4, x, 34, z);
    kit.box('glow', C.window, 10.4, 12, 2.2, x, 34, z);
    life(kit, { from: 1888.6, rise: 3 }, y0, 50);
    kit.cyl('plaster', M, 4.6, 5, 10, x, 50, z, 8);
    kit.box('glow', C.window, 1.6, 6, 9.6, x, 52, z);
    spire(kit, 'plaster', M, 4.4, 40.6, 60, x, z, 8);
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) spire(kit, 'plaster', M, 1.2, 9, 52, x + cx * 4.8, z + cz * 4.8, 4);
  }
}

// ---------------------------------------------------------------- the civic city

/** City Hall of 1700 on Wall Street, remodelled by L'Enfant as Federal Hall (1788): Washington's inauguration, 30 April 1789. Demolished 1812. Then the Custom House (1833-1842, today's Federal Hall National Memorial), its statue of Washington from 1883. */
export function federalHall(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.federalHall, 216.5);
  life(kit, { from: 1700.4, rise: 1.4, to: 1812.5, fall: 0.5 }, y0);
  kit.box('stone', C.brick, 28, 13, 22, 0, 0, 2);
  pyramid(kit, 'tile', C.slate, 28.8, 22.8, 5, 13, 0, 2);
  pierced(kit, 'stone', C.limestone, 28, 6, 1.2, [-10, -5, 0, 5, 10].map((x) => ({ x, y: 0, w: 3.4, h: 5 })), 0, 0, -9.5);
  colonnade(kit, 'plaster', C.whitePaint, 4, 11, 0.45, 6.5, 6, -9.6);
  kit.box('plaster', C.whitePaint, 14, 1, 2.6, 0, 12.5, -9.6);
  gable(kit, 'plaster', C.whitePaint, 14, 2.6, 2.6, 13.5, 0, -9.6);
  kit.box('plaster', C.whitePaint, 4, 3, 4, 0, 18, 2);
  kit.cyl('plaster', C.whitePaint, 1.6, 1.8, 3, 0, 21, 2, 8);
  dome(kit, 'copper', C.copperDark, 1.7, 24, 0, 2, 1, 8);
  windowRows(kit, 28, 22, 6.5, 1, 6.5, 3.6, 1.2, 3.4, 14);

  // the Custom House: a Doric temple of Westchester marble
  life(kit, { from: 1842.2, rise: 7 }, y0);
  const M = C.marble;
  kit.box('stone', M, 27, 4.4, 58, 0, 0, 0);
  kit.box('plaster', M, 23, 14, 36, 0, 4.4, 0);
  for (const sz of [-1, 1]) {
    portico(kit, { mat: 'plaster', color: M, n: 8, w: 26, d: 8, h: 10.5, z: sz * 23, y: 4.4, r: 0.85, pediment: false });
  }
  gable(kit, 'plaster', M, 26.6, 54, 4.2, 4.4 + 10.5 + 1.7);
  windowRows(kit, 23, 36, 6, 2, 5, 5, 1.4, 3, 12);
  // the steps down to Wall Street, and Washington's statue (1883)
  for (let i = 0; i < 6; i++) kit.box('stone', M, 22, 4.4 - i * 0.72, 1.1, 0, 0, -29.5 - i * 1.05 + 1);
  life(kit, { from: 1883.9, rise: 0.4 }, y0);
  kit.box('stone', C.graniteGrey, 3, 3.2, 3, 0, 0, -33);
  kit.cyl('copper', 0x4f5a50, 0.55, 0.75, 4, 0, 3.2, -33, 8);
}

/** City Hall (1803-1812): Mangin and McComb's French-Federal palace - marble front, wings, portico and the cupola with Justice. */
export function cityHall(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.cityHall, 213.5);
  life(kit, { from: 1812.6, rise: 9 }, y0);
  const M = C.marble;
  kit.box('plaster', M, 40, 16, 26, 0, 0, 0);
  for (const sx of [-1, 1]) {
    kit.box('plaster', M, 13, 16, 34, sx * 26.5, 0, 0);
    kit.box('plaster', M, 13.6, 1.4, 34.6, sx * 26.5, 16, 0);
  }
  kit.box('plaster', M, 40.6, 1.6, 26.6, 0, 16, 0);
  kit.box('plaster', M, 24, 3.4, 16, 0, 16, 0);
  kit.box('tile', C.slate, 66, 0.5, 33, 0, 17.4, 0);
  // the two-storey portico at the head of the steps
  for (let i = 0; i < 3; i++) kit.box('stone', M, 24 - i * 1.4, 0.55, 6.5 - i * 0.6, 0, i * 0.55, -15.5 + i * 0.3);
  colonnade(kit, 'plaster', M, 8, 20, 0.5, 7, 1.65, -14.5);
  kit.box('plaster', M, 21.4, 1.2, 3, 0, 8.65, -14.5);
  colonnade(kit, 'plaster', M, 8, 20, 0.45, 5.6, 9.85, -14.5);
  kit.box('plaster', M, 21.4, 0.9, 3, 0, 15.45, -14.5);
  windowRows(kit, 40, 26, 2, 2, 7.2, 3.6, 1.4, 4.2, 13);
  if (!lite)
    for (const sx of [-1, 1]) {
      kit.push(new Matrix4().makeTranslation(sx * 26.5, 0, 0));
      windowRows(kit, 13, 34, 2, 2, 7.2, 3.6, 1.4, 4.2, sx < 0 ? 5 : 9);
      kit.pop();
    }
  // the cupola: a clock drum, dome, lantern and Justice
  kit.box('plaster', M, 8, 4, 8, 0, 19.4, 0);
  kit.cyl('plaster', M, 3.4, 3.6, 5, 0, 23.4, 0, 12);
  kit.cyl('glow', C.window, 1.2, 1.2, 0.3, 0, 26, -3.6, 12);
  dome(kit, 'copper', C.copper, 3.5, 28.4, 0, 0, 0.9, 12);
  kit.cyl('plaster', M, 1, 1.1, 3, 0, 31.4, 0, 8);
  kit.cyl('copper', C.gold, 0.35, 0.5, 2.6, 0, 34.4, 0, 6);
}

/** The Tweed Courthouse (1861-1881): the Italianate marble courthouse behind City Hall, its portico on Chambers Street. */
export function tweed(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.tweed, 31.2);
  life(kit, { from: 1873, rise: 12 }, y0);
  const M = 0xe2ddd2;
  kit.box('stone', M, 70, 6, 42);
  kit.box('plaster', M, 66, 15, 38, 0, 6);
  kit.box('plaster', M, 67, 1.4, 39, 0, 21);
  kit.box('tile', C.slate, 30, 3, 20, 0, 22.4);
  kit.cyl('plaster', M, 7, 7.5, 3, 0, 22.4, 0, 12);
  for (let i = 0; i < 6; i++) kit.box('stone', M, 22, 6 - i, 1.4, 0, 0, -21.5 - i * 1.4);
  portico(kit, { mat: 'plaster', color: M, n: 6, w: 20, d: 7, h: 12, z: -23, y: 6, r: 0.75 });
  windowRows(kit, 66, 38, 7, 3, 4.6, 4.4, 1.3, 2.8);
}

/** The Merchants' Exchange (1827) on Wall Street with its dome, burned in the Great Fire of 1835; then Rogers' granite Exchange (1836-1842) with its twelve Ionic columns - today's 55 Wall Street. */
export function merchants(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.merchants, 28);
  life(kit, { from: 1827.3, rise: 1.8, to: 1835.96, fall: 0.12, burn: 1 }, y0);
  kit.box('plaster', C.marble, 35, 17, 40, 0, 0, 2);
  kit.box('stone', C.marble, 35.4, 4, 40.4, 0, 0, 2);
  portico(kit, { mat: 'plaster', color: C.marble, n: 4, w: 12, d: 4, h: 11, z: -19.5, y: 4, r: 0.6, pediment: false });
  kit.cyl('plaster', C.marble, 7, 7.2, 4, 0, 17, 4, 16);
  dome(kit, 'copper', C.lead, 7, 21, 0, 4, 0.55, 16);
  kit.cyl('plaster', C.marble, 2.4, 2.4, 6, 0, 24.6, 4, 8);
  dome(kit, 'copper', C.lead, 2.5, 30.6, 0, 4, 1.2, 8);
  windowRows(kit, 35, 40, 4.5, 3, 4.1, 3.6, 1.2, 2.5);

  life(kit, { from: 1842.0, rise: 6 }, y0);
  const G = 0xb9b3a8;
  kit.box('stone', G, 60, 23, 44, 0, 0, 3);
  kit.box('stone', G, 60.6, 1.6, 44.6, 0, 23, 3);
  kit.box('stone', G, 58, 4, 4, 0, 0, -21);
  colonnade(kit, 'stone', G, 12, 56, 0.9, 10.5, 4, -21);
  kit.box('stone', G, 58.6, 2, 4.4, 0, 14.5, -21);
  dome(kit, 'copper', C.lead, 12, 24.6, 0, 6, 0.45, 16);
  windowRows(kit, 60, 44, 16.5, 1, 6, 4.4, 1.4, 3.4, 14);
  windowRows(kit, 54, 40, 5, 2, 5, 4.6, 1.4, 3, 1);
}

/** Fulton Market: the market of 1822 on the East River at Fulton Street, rebuilt in 1883 in red brick (demolished 1948). */
export function fultonMarket(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.fultonMarket, 145.7);
  life(kit, { from: 1822.2, rise: 0.8, to: 1882.4, fall: 0.4 }, y0);
  const W = 62, D = 50;
  for (const [w, d, x, z, r] of [
    [W, 9, 0, -D / 2 + 4.5, 0],
    [W, 9, 0, D / 2 - 4.5, 0],
    [9, D - 18, -W / 2 + 4.5, 0, 1],
    [9, D - 18, W / 2 - 4.5, 0, 1],
  ] as const) {
    kit.box('stone', C.brick, w, 8, d, x, 0, z);
    gable(kit, 'tile', C.shingle, r ? w + 0.6 : d + 0.6, r ? d : w, 3.4, 8, x, z, r ? 0 : Math.PI / 2);
  }
  kit.box('wood', C.timberGrey, 34, 5, 22, 0, 0, 0);
  gable(kit, 'tile', C.shingle, 22.4, 34.4, 4, 5, 0, 0, Math.PI / 2);
  windowRows(kit, W, D, 1, 2, 3.8, 4, 2, 2.4, 3);

  life(kit, { from: 1883.7, rise: 1.2, to: 1948.5, fall: 0.8 }, y0);
  kit.box('stone', C.brick, W, 12, D);
  kit.box('stone', C.limestone, W + 0.6, 1, D + 0.6, 0, 11.5);
  pyramid(kit, 'tile', C.slate, W - 2, D - 2, 5, 12.5, 0, 0, 0.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.box('stone', C.brick, 7, 17, 7, sx * (W / 2 - 3.5), 0, sz * (D / 2 - 3.5));
    pyramid(kit, 'tile', C.slate, 7.6, 7.6, 5, 17, sx * (W / 2 - 3.5), sz * (D / 2 - 3.5));
  }
  kit.box('stone', C.brick, 8, 22, 8, 0, 0, -D / 2 + 4);
  pyramid(kit, 'copper', C.copper, 8.6, 8.6, 6, 22, 0, -D / 2 + 4);
  windowRows(kit, W, D, 1.5, 2, 5, 4.4, 2, 3);
}

// ---------------------------------------------------------------- uptown

/** The Croton Distributing Reservoir (1842-1899) at Fifth Avenue and 42nd Street: Egyptian-style granite walls with a promenade on top, two basins of Croton water. */
export function reservoir(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.reservoir, 29);
  life(kit, { from: 1842.5, rise: 3, to: 1899.6, fall: 1 }, y0);
  const a = 64;
  const ring: XZ[] = [
    [-a, -a],
    [a, -a],
    [a, a],
    [-a, a],
  ];
  stoneWall(kit, ring, { y0: 0, y1: 15, batter: 4.5, top: 6, closed: true, color: 0xa9a294, fillColor: 0x8e8a80, local: true });
  // the cornice, the basins' water and the wall between them
  for (const [w, d, x, z] of [
    [2 * a + 1.6, 1.6, 0, -a],
    [2 * a + 1.6, 1.6, 0, a],
    [1.6, 2 * a, -a, 0],
    [1.6, 2 * a, a, 0],
  ] as const) kit.box('stone', 0xb4ad9e, w, 1.4, d, x, 14.6, z);
  kit.box('plaster', C.water, 2 * a - 12, 0.3, 2 * a - 12, 0, 13, 0);
  kit.box('stone', 0xa9a294, 5, 13.6, 2 * a - 12, 0, 0, 0);
  // the Egyptian gate pylons on Fifth Avenue
  for (const sz of [-1, 1]) {
    kit.box('stone', 0xb4ad9e, 7, 19, 9, a + 1, 0, sz * 8);
    kit.box('stone', 0xb4ad9e, 8.2, 1.6, 10.2, a + 1, 19, sz * 8);
  }
}

/** The New York Crystal Palace (1853, burned 5 October 1858) in Reservoir Square, today's Bryant Park: an iron-and-glass Greek cross with a 30 m dome. */
export function crystalPalace(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.crystalPalace, 29);
  life(kit, { from: 1853.5, rise: 0.8, to: 1858.76, fall: 0.12, burn: 1 }, y0);
  const G = C.glass;
  // the octagon of one-storey galleries filling the cross's corners
  {
    const g = new CylinderGeometry(58, 58, 7.5, 8, 1);
    g.rotateY(Math.PI / 8);
    g.translate(0, 3.75, 0);
    kit.add('plaster', g, G);
  }
  for (const r of [0, 1]) {
    const ry = (r * Math.PI) / 2;
    kit.push(new Matrix4().makeRotationY(ry));
    kit.box('plaster', G, 111, 14, 45);
    kit.box('plaster', C.whitePaint, 111.4, 0.8, 45.4, 0, 14);
    // the vaulted nave along the arm, closed by fan-light ends
    const v = new CylinderGeometry(7, 7, 111.2, 14, 1, false);
    v.rotateZ(Math.PI / 2);
    v.translate(0, 14.8, 0);
    kit.add('plaster', v, G);
    if (!lite) for (let x = -52; x <= 52; x += 8) for (const sz of [-1, 1]) kit.box('plaster', C.whitePaint, 0.5, 14, 0.5, x, 0, sz * 22.6);
    // the octagonal towers at the arms' ends
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.cyl('plaster', C.whitePaint, 1.8, 2.1, 23, sx * 55.5, 0, sz * 22.5, 8);
    kit.pop();
  }
  kit.cyl('plaster', G, 15, 15, 7, 0, 14, 0, 16);
  dome(kit, 'plaster', G, 15, 21, 0, 0, 0.95, 16);
  if (!lite) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.beam('plaster', C.whitePaint, v3(Math.cos(a) * 15.1, 21, Math.sin(a) * 15.1), v3(Math.cos(a) * 1.5, 35, Math.sin(a) * 1.5), 0.4, 0.4);
  }
  kit.cyl('plaster', C.whitePaint, 1.8, 2, 3, 0, 35, 0, 8);
  kit.cyl('wood', C.timber, 0.08, 0.12, 8, 0, 38, 0, 4);
}

/** The Latting Observatory (1853, burned 1856): a 96 m timber-and-iron tower on 42nd Street, the city's tallest structure in its day. */
export function latting(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.latting, 29);
  life(kit, { from: 1853.6, rise: 0.8, to: 1856.66, fall: 0.12, burn: 1 }, y0);
  const H = 92;
  const rAt = (y: number) => 11.5 - (y / H) * 8;
  const pt = (i: number, y: number) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return v3(Math.cos(a) * rAt(y), y, Math.sin(a) * rAt(y));
  };
  for (let i = 0; i < 8; i++) kit.beam('wood', C.timber, pt(i, 0), pt(i, H), 0.8, 0.8);
  for (let y = 12; y <= H; y += 12) for (let i = 0; i < 8; i++) {
    kit.beam('wood', C.timber, pt(i, y), pt(i + 1, y), 0.5, 0.5);
    kit.beam('plaster', C.iron, pt(i, y - 12), pt(i + 1, y), 0.18, 0.18);
  }
  kit.cyl('wood', C.timberGrey, 2.4, 3.2, H - 4, 0, 0, 0, 8);
  kit.box('wood', C.timberGrey, 12, 12, 12);
  pyramid(kit, 'tile', C.shingle, 13, 13, 3, 12);
  for (const y of [32, 62, 88]) kit.cyl('wood', C.timberGrey, rAt(y) + 0.6, rAt(y) + 0.6, 1, 0, y, 0, 8);
  kit.cyl('wood', C.timberGrey, 3.2, 3.6, 4, 0, H, 0, 8);
  dome(kit, 'wood', C.shingle, 3.3, H + 4, 0, 0, 0.8, 8);
  kit.cyl('wood', C.timber, 0.06, 0.1, 6, 0, H + 6.6, 0, 4);
}

/** Grand Central Depot (1871): Vanderbilt's Second Empire head-house on 42nd Street and its 61 m iron train shed; rebuilt from 1903, demolished 1910-13 for Grand Central Terminal. */
export function grandCentralDepot(kit: Kit, lite: boolean): void {
  const y0 = at(kit, EARLY_SITES.grandCentralDepot, 209);
  // (gone by 1904 here, as Grand Central Terminal - the modern landmarks - rises on the site from 1903.5)
  life(kit, { from: 1871.8, rise: 2, to: 1903.3, fall: 0.8 }, y0);
  const B = 0x9a5440;
  kit.box('stone', B, 100, 18, 24, 0, 0, 0);
  kit.box('stone', C.limestone, 100.6, 1, 24.6, 0, 17.5, 0);
  pyramid(kit, 'tile', C.slate, 100, 24, 6, 18.4, 0, 0, 0.75);
  for (const x of [-46, 0, 46]) {
    kit.box('stone', B, 14, 24, 26, x, 0, 0);
    pyramid(kit, 'tile', C.slate, 14.6, 26.6, 8, 24, x, 0, 0.45);
    kit.cyl('plaster', C.iron, 0.3, 0.3, 3, x, 33, 0, 6);
  }
  windowRows(kit, 100, 24, 1.5, 4, 4.2, 4, 1.4, 2.6, 7);
  // the train shed behind: brick side walls and the arched iron-and-glass roof
  const L = 199, z0 = 12 + L / 2;
  for (const sx of [-1, 1]) kit.box('stone', B, 2, 9, L, sx * 30, 0, z0);
  const roofG = new CylinderGeometry(30.5, 30.5, L, lite ? 10 : 18, 1, true, Math.PI / 2, Math.PI);
  roofG.rotateX(Math.PI / 2);
  roofG.scale(1, 0.74, 1);
  roofG.translate(0, 8, z0);
  kit.add('tile', roofG, 0x707678);
  if (!lite) for (let z = 20; z < 12 + L; z += 15) {
    const rib = new CylinderGeometry(30.9, 30.9, 0.8, 18, 1, true, Math.PI / 2, Math.PI);
    rib.rotateX(Math.PI / 2);
    rib.scale(1, 0.74, 1);
    rib.translate(0, 8, z);
    kit.add('stone', rib, 0x5c4a3c);
  }
  // the glazed north end
  kit.box('plaster', C.glass, 60, 9, 0.6, 0, 0, 12 + L);
}

/** The Washington Square Arch (marble, 1890-92) at the foot of Fifth Avenue. */
export function washingtonArch(kit: Kit): void {
  const y0 = at(kit, EARLY_SITES.washingtonArch, 32.5);
  life(kit, { from: 1892.3, rise: 2 }, y0);
  const M = 0xeae6dc;
  pierced(kit, 'plaster', M, 19.8, 18.6, 7, [{ x: 0, y: 0, w: 9.2, h: 14.6 }]);
  kit.box('plaster', M, 20.6, 1.6, 7.8, 0, 17.4);
  kit.box('plaster', M, 19.8, 4, 7, 0, 19);
  kit.box('plaster', M, 20.4, 0.6, 7.6, 0, 22.9);
}

/** Ground the Manhattan sites hold: [lon, lat, radius m, from, to | null]. */
export const RESERVED_SITES: [number, number, number, number, number | null][] = [
  [...EARLY_SITES.fortAmsterdam, 60, 1625, 1815.5],
  [...EARLY_SITES.stadtHuys, 14, 1642, 1699.6],
  [...EARLY_SITES.fraunces, 11, 1719, null],
  [...EARLY_SITES.trinity, 36, 1696, null],
  [...EARLY_SITES.stPauls, 26, 1764, null],
  [...EARLY_SITES.federalHall, 30, 1699, null],
  [...EARLY_SITES.cityHall, 40, 1803, null],
  [...EARLY_SITES.tweed, 42, 1861, null],
  [...EARLY_SITES.merchants, 36, 1825, null],
  [...EARLY_SITES.fultonMarket, 40, 1821, 1948.5],
  [...EARLY_SITES.stPatricks, 58, 1858, null],
  [...EARLY_SITES.reservoir, 92, 1839, 1899.6],
  [...EARLY_SITES.crystalPalace, 72, 1852.8, 1858.8],
  [...EARLY_SITES.latting, 14, 1853, 1856.7],
  [...EARLY_SITES.washingtonArch, 13, 1889, null],
  [...EARLY_SITES.grandCentralDepot, 40, 1869, 1904.1],
  [-73.97713, 40.75284, 40, 1869, 1904.1],
  [-73.9766, 40.7535, 40, 1869, 1904.1],
];
