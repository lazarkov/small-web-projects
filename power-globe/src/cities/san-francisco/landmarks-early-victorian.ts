import { Matrix4 } from 'three';

import { UNIT } from '../../city/layers/old-kit';
import { C, bulb, colonnade, cornice, dome, drum, gable, hip, merlons, spire, storeys, wallLoop, winLine, winRect, type WinOpts } from './landmarks-early-parts';
import { L, QF, QUAKE, SITES, type Site } from './landmarks-early-sites';

/**
 * The Gold Rush and Victorian city's landmarks, 1849-1900: the Montgomery
 * Block, Old St. Mary's, Telegraph Hill's signal station and observatory,
 * Alcatraz's lighthouse and citadel, the Mint, the Palace Hotel, Lotta's
 * Fountain, the old City Hall and its dome, the Ferry Building, the Mills
 * Building, Temple Emanu-El, the Nob Hill mansions, the Cliff House, the
 * Sutro Baths and the Conservatory of Flowers. What the 1906 fire destroyed
 * has `burn: 2` and `to: QUAKE`, so it burns down when the quake moment plays;
 * what it left as shells stands a little longer as plain walls.
 */

const R = Math.PI / 2;

/** Burned windows leave dark openings in a shell: recesses just behind the lit panes. */
const recess = (o: WinOpts): WinOpts => ({ ...o, mat: 'stone', color: 0x1e1c1b, off: -0.04 });

// ---------------------------------------------------------------- the Montgomery Block (1853-1959)

export function montgomeryBlock(s: Site, lite: boolean): void {
  const k = s.kit;
  s.at(SITES.montgomeryBlock, 261, 24).life(L(1853.95, 1.3, 1959.5, 0.4, 1));
  const w = 42, d = 37;
  k.box('stone', C.granite, w + 0.4, 6.5, d + 0.4, 0, -2, 0);
  k.box('plaster', C.stucco, w, 20.5, d, 0, -2, 0);
  cornice(k, 'plaster', C.cream, w, d, 17.8, 0.7, 0.9);
  k.box('earth', C.slateDark, w - 16, 0.4, d - 14, 0, 18.5, 0);
  winRect(k, w, d, storeys(4, 4.3, 0, 1.1), { w: 1.2, h: 2.3, bay: 3.2, margin: 2, lite });
  k.box('stone', 0x2a2522, 3.2, 4.2, 0.4, 0, 0, -d / 2 - 0.1);
}

// ---------------------------------------------------------------- Old St. Mary's (1854)

export function stMarys(s: Site, lite: boolean): void {
  const k = s.kit;
  const w = 23, d = 46, f = -d / 2;
  s.at(SITES.stMarys, 171, 24).life(L(1854.6, 1.5));
  k.box('stone', C.brick, w, 17, d, 0, -2, 0);
  for (const x of [-1, 1]) for (let z = f + 5; z < d / 2; z += 5.5) k.box('stone', C.brickDark, 1, 14, 1.4, x * (w / 2 + 0.45), -2, z);
  // the tower over the door, ninety feet to the top of its pinnacles
  k.box('stone', C.brick, 9, 28, 9, 0, -2, f - 2);
  merlons(k, 'stone', C.brickDark, [[-4.5, f - 6.5], [4.5, f - 6.5], [4.5, f + 2.5], [-4.5, f + 2.5]], 26, 1.5, 0.7, 1.1, 0.7);
  for (const [x, z] of [[-4.1, f - 6.1], [4.1, f - 6.1], [4.1, f + 2.1], [-4.1, f + 2.1]]) spire(k, 'stone', C.brickDark, 0.65, 4, x, 26, z, 4);
  k.box('plaster', C.white, 2.6, 2.6, 0.3, 0, 20.5, f - 6.6); // the clock
  k.box('wood', C.timberDark, 2.6, 4.8, 0.3, 0, 0, f - 6.6);
  k.box('stone', 0x2a2522, 1.4, 4.4, 0.3, 0, 13.5, f - 6.6);
  // the roof and the lit windows burned in 1906; the walls and the tower stood, and the church was rebuilt by 1909
  s.life(L(1854.95, 0.35, QUAKE, QF, 2), 15);
  gable(k, 'wood', C.slate, w + 1, d + 0.4, 7, 0, 15, 0.2);
  s.life(L(1854.6, 1.5, QUAKE, QF, 2));
  const win: WinOpts = { w: 1.6, h: 6.5, bay: 5.5, margin: 3, lite };
  winRect(k, w, d, [4], win, 0, 0, 'ew');
  k.box('glow', C.glass, 2, 6.5, 0.3, 0, 6.5, f - 6.65);
  s.life(L(1854.6, 1.5, 1909.4, 0.3));
  winRect(k, w, d, [4], recess(win), 0, 0, 'ew');
  s.life(L(1909.4, 1.4), 15);
  gable(k, 'wood', C.slate, w + 1, d + 0.4, 7, 0, 15, 0.2);
  s.life(L(1909.4, 0.4));
  winRect(k, w, d, [4], win, 0, 0, 'ew');
  k.box('glow', C.glass, 2, 6.5, 0.3, 0, 6.5, f - 6.65);
}

// ---------------------------------------------------------------- Telegraph Hill

export function telegraphHill(s: Site, lite: boolean): void {
  const k = s.kit;
  // The marine telegraph (1849): a lookout house and a semaphore mast that signalled ships coming through the Golden Gate
  s.at(SITES.telegraph, -9, 10).life(L(1849.7, 0.3, 1870.5, 0.5));
  k.box('wood', 0x9a8466, 8, 8.5, 6, 0, -2, 0);
  gable(k, 'wood', C.timberDark, 6.6, 8.6, 2.4, 0, 6.5, 0, R);
  drum(k, 'wood', C.timber, 0.28, 20, 6, -1, 0, 6, 0.16);
  k.box('wood', C.timberDark, 6, 0.4, 0.4, 6, 16.5, 0, 0.5);
  k.box('wood', C.timberDark, 6, 0.4, 0.4, 6, 12, 0, -0.5);
  if (!lite) winRect(k, 8, 6, [3.6], { w: 1, h: 1.4, bay: 3, lite });
  // The Telegraph Hill Observatory (1882): a wooden castle with a tower and an observation deck; it burned in 1903
  s.life(L(1882.5, 0.6, 1903.45, 0.08, 1));
  k.box('wood', C.cream, 22, 11, 14, 0, -2, 4);
  merlons(k, 'wood', C.cream, [[-11, -3], [11, -3], [11, 11], [-11, 11]], 9, 1.8, 0.9, 1, 0.5);
  k.box('wood', C.cream, 7, 24, 7, 0, -2, -1);
  merlons(k, 'wood', C.cream, [[-3.5, -4.5], [3.5, -4.5], [3.5, 2.5], [-3.5, 2.5]], 22, 1.4, 0.9, 0.9, 0.5);
  for (const [x, z] of [[-11, -3], [11, -3], [-11, 11], [11, 11]]) {
    drum(k, 'wood', C.cream, 1.8, 13, x, -2, z, 8);
    spire(k, 'wood', C.slate, 2.1, 3.6, x, 11, z, 8);
  }
  winRect(k, 22, 14, storeys(2, 4, 0, 1), { w: 1.1, h: 1.9, bay: 3, margin: 2.5, lite }, 0, 4);
  winRect(k, 7, 7, [18.5], { w: 1.4, h: 2, bay: 3, lite }, 0, -1);
}

// ---------------------------------------------------------------- Alcatraz

export function alcatraz(s: Site, lite: boolean): void {
  const k = s.kit;
  // (the island's height is the city's ground: CityConfig.ground)
  const min = 0;
  // The lighthouse (lit 1 June 1854), the first on the West Coast: a keeper's house with the tower through its roof
  s.at(SITES.alcatrazLight, 0, 6, min).life(L(1854.42, 0.8, 1909.8, 0.3));
  k.box('plaster', C.white, 11, 7, 6.5, 0, -1, 0);
  gable(k, 'wood', C.slate, 7.4, 11.6, 3, 0, 6, 0, R);
  drum(k, 'plaster', C.white, 1.7, 14, 0, -1, 0, 8, 1.5);
  drum(k, 'glow', 0xfff4d8, 1.3, 2, 0, 13, 0, 8);
  spire(k, 'metal', C.iron, 1.8, 1.6, 0, 15, 0, 8);
  winRect(k, 11, 6.5, [1], { w: 1, h: 1.6, bay: 3, lite }, 0, 0, 'ns');
  // The sally port (1857), the fort's guardhouse and gate, still standing
  s.at(SITES.alcatrazSallyPort, 41.5, 10, min * 0.4).life(L(1857.5, 0.8));
  k.box('stone', C.brick, 25, 9, 14, 0, -3, 0);
  merlons(k, 'stone', C.brickDark, [[-12.5, -7], [12.5, -7], [12.5, 7], [-12.5, 7]], 6, 2, 1, 1.2, 0.8);
  k.box('stone', 0x221e1c, 4, 4.6, 0.4, 0, -1, -7.1);
  winLine(k, [-12.5, -7], [12.5, -7], 0, 0, [1], { w: 1, h: 1.6, bay: 4.5, margin: 2, gap: 4, lite });
  // The citadel (1859): a moated, crenellated barracks on the island's top; razed to its basement in 1909 for the prison
  s.at(SITES.alcatrazCitadel, 49.8, 26, min).life(L(1859.5, 2, 1909.6, 0.6, 1));
  const w = 56, d = 26;
  k.box('earth', 0x5c5850, w + 8, 1, d + 8, 0, -3.5, 0);
  k.box('stone', C.brick, w, 15, d, 0, -4, 0);
  merlons(k, 'stone', C.brickDark, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 11, 2.2, 1.1, 1.3, 0.9);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.box('stone', C.brick, 6.5, 18, 6.5, (x * w) / 2, -4, (z * d) / 2);
    merlons(k, 'stone', C.brickDark, [[(x * w) / 2 - 3.25, (z * d) / 2 - 3.25], [(x * w) / 2 + 3.25, (z * d) / 2 - 3.25], [(x * w) / 2 + 3.25, (z * d) / 2 + 3.25], [(x * w) / 2 - 3.25, (z * d) / 2 + 3.25]], 14, 1.6, 0.9, 1, 0.8);
  }
  winRect(k, w, d, storeys(2, 4.6, 0.5, 0.9), { w: 1, h: 1.8, bay: 3.6, margin: 5, lite });
  k.box('wood', C.timberDark, 3.5, 0.4, 9, 0, 0.2, -d / 2 - 4.5); // the drawbridge
}

// ---------------------------------------------------------------- the Mint (1874)

export function mint(s: Site, lite: boolean): void {
  const k = s.kit;
  const w = 49, d = 66, f = -d / 2;
  s.at(SITES.mint, 45, 30).life(L(1874.85, 4));
  k.box('stone', 0xc4beb2, w + 1, 6, d + 1, 0, -2, 0);
  k.box('plaster', 0xd6d0c4, w, 18.5, d, 0, -2, 0);
  cornice(k, 'plaster', 0xe0dbd0, w, d, 16.5, 0.8, 1);
  k.box('plaster', 0xd6d0c4, w, 1.6, d, 0, 17.5, 0);
  k.box('earth', C.slateDark, w - 18, 0.5, d - 18, 0, 18.6, 0); // the light court's roof
  // the Doric portico on Fifth Street: six columns on a broad stair, a pediment
  k.box('stone', 0xc4beb2, 24, 4, 10, 0, -2, f - 5);
  for (let i = 0; i < 6; i++) drum(k, 'plaster', 0xe4dfd4, 0.85, 11, -10 + i * 4, 2, f - 7.5, lite ? 8 : 14);
  k.box('plaster', 0xe0dbd0, 24, 2, 7, 0, 13, f - 4.5);
  gable(k, 'plaster', 0xe0dbd0, 24, 7.4, 3.4, 0, 15, f - 4.5);
  const ys = [5, 10.8];
  winLine(k, [-w / 2, f], [w / 2, f], 0, 0, ys, { w: 1.4, h: 3, bay: 4.4, margin: 3, gap: 12, lite });
  winRect(k, w, d, ys, { w: 1.4, h: 3, bay: 4.4, margin: 3, lite }, 0, 0, 'sew');
  // the stack of the melting and refining rooms
  drum(k, 'stone', C.brick, 1.5, 36, 14, -2, d / 2 - 8, 10, 1.2);
}

// ---------------------------------------------------------------- the Palace Hotel (1875-1906) and Lotta's Fountain (1875)

export function palace(s: Site, lite: boolean): void {
  const k = s.kit;
  const w = 84, d = 105, H = 37;
  // The shell: the walls stood after the fire of 1906 until the ruin was cleared for the new Palace (1907)
  s.at(SITES.palace, 315, 40).life(L(1874.7, 2.3, 1907.6, 0.6, 1));
  const t = 1.4;
  k.box('plaster', C.cream, w, H + 3, t, 0, -3, -d / 2 + t / 2);
  k.box('plaster', C.cream, w, H + 3, t, 0, -3, d / 2 - t / 2);
  k.box('plaster', C.cream, t, H + 3, d - 2 * t, -w / 2 + t / 2, -3, 0);
  k.box('plaster', C.cream, t, H + 3, d - 2 * t, w / 2 - t / 2, -3, 0);
  k.box('stone', C.granite, w + 0.4, 4.4, d + 0.4, 0, -3, 0);
  const ys = storeys(7, 4.5, 4.4, 1);
  const bay = 6.4;
  const flat: WinOpts = { w: 1.5, h: 2.5, bay, margin: 4.4, lite };
  winRect(k, w, d, ys, recess(flat));
  // What burned: the roof and its glass court, the cornice, the bay windows that covered every front, the lit windows
  s.life(L(1875, 0.3, QUAKE, QF, 2), 4);
  cornice(k, 'plaster', C.white, w, d, H - 0.4, 1.2, 1.4);
  k.box('earth', C.slateDark, w - 1, 0.6, d - 1, 0, H + 0.9, 0);
  k.box('metal', C.pane, 26, 2.4, 50, 0, H + 1, 0);
  winRect(k, w, d, ys, flat);
  winRect(k, w, d, [0.7], { w: 4.2, h: 3, bay, margin: 4.4, lite });
  // bay windows: a column of bays every other bay, seven storeys high
  const sides: [[number, number], [number, number]][] = [
    [[-w / 2, -d / 2], [w / 2, -d / 2]],
    [[-w / 2, d / 2], [w / 2, d / 2]],
    [[-w / 2, -d / 2], [-w / 2, d / 2]],
    [[w / 2, -d / 2], [w / 2, d / 2]],
  ];
  for (const [a, b] of sides) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = uz, nz = -ux;
    if (mx * nx + mz * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const n = Math.floor((len - 8.8) / bay + 0.5);
    for (let i = 0; i < n; i += 2) {
      const tt = -(len - 8.8) / 2 + ((len - 8.8) / n) * (i + 0.5);
      const x = mx + ux * tt + nx * 0.8, z = mz + uz * tt + nz * 0.8;
      k.box('plaster', C.white, 3.4, H - 6, 1.6, x, 4.4, z, Math.atan2(-dz, dx));
      if (!lite) for (const y of ys) k.box('glow', C.glass, 2.2, 2.4, 0.3, x + nx * 0.75, y, z + nz * 0.75, Math.atan2(-dz, dx));
    }
  }
  // Lotta's Fountain (1875), Lotta Crabtree's gift: a cast-iron column with its lamps, at Market, Kearny and Geary
  if (lite) return;
  s.at(SITES.lotta, 45, 2).life(L(1875, 0.1));
  drum(k, 'metal', C.bronze, 1.7, 1.4, 0, -0.4, 0, 8, 1.4);
  drum(k, 'metal', C.bronze, 0.55, 5.6, 0, 1, 0, 8, 0.45);
  k.box('metal', C.bronze, 1.6, 0.5, 1.6, 0, 6.5, 0);
  for (const [x, z] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) k.box('glow', 0xfff0d0, 0.4, 0.6, 0.4, x, 7.0, z);
  drum(k, 'glow', 0xfff0d0, 0.3, 0.8, 0, 7, 0, 6);
}

// ---------------------------------------------------------------- the old City Hall (1872-1899, destroyed 1906)

export function cityHall(s: Site, lite: boolean): void {
  const k = s.kit;
  // Built over 27 years on the old Yerba Buena Cemetery, the triangle between Larkin, McAllister and City Hall Avenue
  s.at(SITES.hallDome, 0, 35);
  const A = s.offset(SITES.hallA), B = s.offset(SITES.hallB), Cc = s.offset(SITES.hallC);
  const cx = (A[0] + B[0] + Cc[0]) / 3, cz = (A[1] + B[1] + Cc[1]) / 3;
  const depth = 20, H = 24;
  const range = (a: [number, number], b: [number, number], from: number, rise: number, front: boolean) => {
    // the range stands inside the street line, `depth` deep
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    let nx = dz / len, nz = -dx / len;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - cx) * nx + (mz - cz) * nz > 0) {
      nx = -nx;
      nz = -nz;
    }
    const ry = Math.atan2(-dz, dx);
    const ix = mx + nx * (depth / 2 + 2), iz = mz + nz * (depth / 2 + 2);
    const L2 = len - depth * 1.2;
    s.life(L(from, rise, QUAKE, QF, 2));
    k.box('plaster', C.sandstone, L2, H + 3, depth, ix, -3, iz, ry);
    cornice(k, 'plaster', C.sandstone, L2, depth, H - 1, 0.8, 1.2, ix, iz, ry);
    k.box('earth', C.slate, L2 - 2, 3.5, depth - 6, ix, H, iz, ry);
    const ox = ix - nx * (depth / 2), oz = iz - nz * (depth / 2);
    const ua: [number, number] = [ox - (dx / len) * (L2 / 2), oz - (dz / len) * (L2 / 2)];
    const ub: [number, number] = [ox + (dx / len) * (L2 / 2), oz + (dz / len) * (L2 / 2)];
    const win: WinOpts = { w: 1.6, h: 2.8, bay: 4.6, margin: 3, lite, gap: front ? 20 : 0 };
    winLine(k, ua, ub, ix, iz, storeys(4, 5.4, 1, 1.2), win);
    if (front && !lite) colonnade(k, 'stone', C.cream, [ua[0] - nx * 2.2, ua[1] - nz * 2.2], [ub[0] - nx * 2.2, ub[1] - nz * 2.2], 6.4, 15, 0.7, 5.5, 10);
    // the walls' stumps the earthquake left, cleared with the dome in 1909
    s.life(L(from, rise, 1909.6, 0.5, 1));
    k.box('plaster', C.sandstone, L2, 9, depth - 1, ix, -3, iz, ry);
    winLine(k, ua, ub, ix, iz, [2.2], recess(win));
  };
  range(A, B, 1880, 8, false); // Larkin Street
  range(A, Cc, 1884, 9, false); // McAllister Street
  range(B, Cc, 1892, 8, true); // City Hall Avenue, the front, facing Marshall Square
  // the dome tower over the main entrance: a square base, a colonnaded drum, the dome, the lantern and the statue, 90 m up
  s.life(L(1895, 3.5, 1909.6, 0.5, 1));
  const hd = 34;
  k.box('plaster', C.sandstone, hd, 33, hd, 0, -3, 0);
  cornice(k, 'plaster', C.sandstone, hd, hd, 28.5, 1, 1.5);
  winRect(k, hd, hd, [2.5, 9, 15.5, 22], recess({ w: 2, h: 4, bay: 5.2, margin: 4, lite }));
  s.life(L(1895, 3.5, QUAKE, QF, 2));
  winRect(k, hd, hd, [2.5, 9, 15.5, 22], { w: 2, h: 4, bay: 5.2, margin: 4, lite }, 0, 0);
  s.life(L(1895.6, 0.4, QUAKE, QF, 2), 30);
  const seg = lite ? 12 : 20;
  drum(k, 'plaster', C.cream, 12.5, 26, 0, 30, 0, seg);
  if (!lite) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    drum(k, 'plaster', C.white, 0.6, 15, Math.cos(a) * 14, 33, Math.sin(a) * 14, 8);
  }
  drum(k, 'plaster', C.cream, 14.6, 1.6, 0, 48, 0, seg);
  dome(k, 'copper', 0x8f9a9c, 12.5, 17, 0, 56, 0, seg);
  drum(k, 'plaster', C.white, 3.6, 8, 0, 72, 0, 10);
  dome(k, 'copper', 0x8f9a9c, 3.8, 3.4, 0, 80, 0, 10);
  k.box('metal', C.gold, 1.1, 6.5, 1.1, 0, 83, 0);
  winRect(k, 7, 7, [74], { w: 1, h: 3, bay: 2.4, lite }, 0, 0);
  // the dome's steel frame, inside the masonry: all that stood after the earthquake, a famous skeleton until 1909
  s.life(L(1895.6, 0.4, 1909.6, 0.5, 1), 30);
  const ribs = lite ? 12 : 20;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const cs = Math.cos(a), sn = Math.sin(a);
    k.box('metal', C.iron, 0.5, 26, 0.5, cs * 12, 30, sn * 12, -a);
    let px = 12, py = 56;
    for (let j = 1; j <= 4; j++) {
      const t = (j / 4) * (Math.PI / 2);
      const qx = Math.cos(t) * 12, qy = 56 + Math.sin(t) * 16.5;
      const ln = Math.hypot(qx - px, qy - py);
      const mxr = (px + qx) / 2;
      k.push(new Matrix4().makeTranslation(cs * mxr, (py + qy) / 2, sn * mxr).multiply(new Matrix4().makeRotationY(-a)).multiply(new Matrix4().makeRotationZ(Math.atan2(qy - py, qx - px) - R)));
      k.box('metal', C.iron, 0.45, ln, 0.45, 0, -ln / 2, 0);
      k.pop();
      px = qx;
      py = qy;
    }
  }
  for (const y of [30, 43, 56]) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      k.box('metal', C.iron, 4.8, 0.45, 0.45, Math.cos(a) * 12, y, Math.sin(a) * 12, -a + R);
    }
  }
}

// ---------------------------------------------------------------- the Ferry Building (1898)

export function ferryBuilding(s: Site, lite: boolean): void {
  const k = s.kit;
  const w = 200, d = 46, f = -d / 2;
  s.at(SITES.ferry, 233.6, 20).life(L(1898, 2.2));
  k.box('plaster', C.sandstone, w - 34, 20, d, 0, -3, 0);
  k.box('stone', C.granite, w - 33, 4, d + 1, 0, -3, 0);
  cornice(k, 'plaster', C.cream, w - 34, d, 7.6, 0.3, 0.6);
  for (const x of [-1, 1]) {
    k.box('plaster', C.sandstone, 17, 22, d + 2, x * (w / 2 - 8.5), -3, 0);
    hip(k, 'wood', C.slate, 18, d + 3, 4, x * (w / 2 - 8.5), 19, 0);
  }
  cornice(k, 'plaster', C.cream, w - 34, d, 16, 0.6, 0.8);
  // the nave's long roof and its skylit clerestory
  gable(k, 'wood', C.slate, d + 1, w - 34, 6, 0, 17, 0, R);
  k.box('metal', C.pane, w - 46, 1.2, 4, 0, 22.4, 0);
  // the arcade of arched openings on the Embarcadero and the upper windows, lit at night
  const front: [number, number] = [-w / 2, f], end: [number, number] = [w / 2, f];
  winLine(k, front, end, 0, 0, [0.6], { w: 4.6, h: 6.2, bay: 7, margin: 4, gap: 9, lite });
  winLine(k, front, end, 0, 0, [9.4], { w: 3, h: 3.8, bay: 7, margin: 4, gap: 9, lite });
  winLine(k, [-w / 2, -f], [w / 2, -f], 0, 0, [1, 9.4], { w: 3, h: 4, bay: 7, margin: 4, lite });
  // the clock tower, after the Giralda in Seville: 75 m to the flagstaff, floodlit at night
  const tz = f + 3;
  k.box('plaster', 0xece4d2, 13.5, 49, 13.5, 0, -3, tz);
  cornice(k, 'plaster', C.cream, 13.5, 13.5, 45, 1, 1.2, 0, tz);
  for (const y of [8.5, 20, 32]) cornice(k, 'plaster', C.cream, 13.5, 13.5, y, 0.25, 0.5, 0, tz);
  // the shaft's tall slit windows and its corner piers
  winRect(k, 13.5, 13.5, [10.5, 22, 34], { w: 1, h: 7.5, bay: 3.4, margin: 3.4, lite }, 0, tz);
  for (const [x, z] of [[-6.4, -6.4], [6.4, -6.4], [6.4, 6.4], [-6.4, 6.4]]) k.box('plaster', C.cream, 1.4, 45, 1.4, x, -3, tz + z);
  k.box('plaster', 0xf2ecdf, 12, 8, 12, 0, 46, tz);
  for (const [x, z, ry] of [[0, tz - 6.15, 0], [0, tz + 6.15, 0], [6.15, tz, R], [-6.15, tz, R]] as const) {
    k.box('plaster', C.white, 6, 6, 0.3, x, 47, z, ry);
    k.box('metal', C.iron, 0.3, 2.6, 0.35, x, 50, z, ry);
  }
  k.box('plaster', 0xf2ecdf, 10, 9, 10, 0, 54, tz);
  winRect(k, 10, 10, [55.4], { w: 2.4, h: 5.6, bay: 3.3, margin: 0.6, lite }, 0, tz);
  for (const [x, z] of [[-5, -5], [5, -5], [5, 5], [-5, 5]]) drum(k, 'stone', C.white, 0.5, 9, x, 54, tz + z, 8);
  cornice(k, 'stone', C.cream, 10, 10, 63, 0.6, 0.8, 0, tz);
  k.box('plaster', 0xf2ecdf, 7.2, 6, 7.2, 0, 63.8, tz);
  winRect(k, 7.2, 7.2, [65], { w: 1.6, h: 3.6, bay: 2.4, margin: 0.5, lite }, 0, tz);
  dome(k, 'stone', C.cream, 3.8, 4.4, 0, 69.8, tz, 12);
  drum(k, 'stone', C.white, 1, 2, 0, 74, tz, 8);
  drum(k, 'metal', C.iron, 0.12, 6, 0, 76, tz, 4, 0.06);
}

// ---------------------------------------------------------------- the Mills Building (1892)

export function millsBuilding(s: Site, lite: boolean): void {
  const k = s.kit;
  s.at(SITES.mills, 261, 30).life(L(1892, 1.8));
  // ten storeys, white marble below and cream brick above, round a light court open to the east
  const ys = storeys(10, 4.4, 0.4, 1.1);
  const win: WinOpts = { w: 1.4, h: 2.4, bay: 3, margin: 1.6, lite };
  const block = (bx: number, bz: number, bw: number, bd: number, sides: string) => {
    k.box('plaster', C.cream, bw, 49, bd, bx, -2, bz);
    k.box('stone', 0xe2ddd2, bw + 0.3, 10, bd + 0.3, bx, -2, bz);
    cornice(k, 'plaster', C.cream, bw, bd, 45.4, 0.9, 1.2, bx, bz);
    k.box('earth', C.slateDark, bw - 1, 0.4, bd - 1, bx, 47, bz);
    winRect(k, bw, bd, ys, win, bx, bz, sides);
  };
  block(0, -19, 46, 22, 'new');
  block(-16, 11, 14, 38, 'esw');
  block(16, 11, 14, 38, 'nesw');
  // the Romanesque arch of the entrance on Montgomery Street
  k.box('stone', 0xe2ddd2, 9, 11, 1.4, 0, -2, -30.4);
  k.box('stone', 0x2a2522, 5.6, 8, 0.4, 0, 0, -31.2);
}

// ---------------------------------------------------------------- Temple Emanu-El (1866)

export function templeEmanuEl(s: Site, lite: boolean): void {
  const k = s.kit;
  const w = 28, d = 50, f = -d / 2;
  // the walls and the two towers: burned out in 1906, repaired, used until 1926
  s.at(SITES.temple, 171, 28).life(L(1865.8, 2, 1926.5, 0.5, 1));
  k.box('plaster', C.stucco, w - 10, 22, d, 0, -2, 0);
  k.box('plaster', C.stucco, w, 20, d - 10, 0, -2, 5);
  for (const x of [-1, 1]) {
    k.box('plaster', C.stucco, 9, 36, 9, x * 10, -2, f + 4.5);
    cornice(k, 'plaster', C.cream, 9, 9, 33, 0.5, 0.8, x * 10, f + 4.5);
  }
  k.box('stone', 0x2a2522, 4, 7, 0.4, 0, 0, f - 0.2);
  const win: WinOpts = { w: 1.8, h: 7, bay: 5.5, margin: 4, lite };
  winRect(k, w, d - 10, [4], recess(win), 0, 5, 'ew');
  // what the fire took: the roof, the windows and the bronze-capped octagons on the towers, 50 m up (165 feet)
  s.life(L(1867.8, 0.3, QUAKE, QF, 2), 20);
  gable(k, 'wood', C.slate, w + 1, d + 0.4, 8, 0, 20, 0.2);
  s.life(L(1865.8, 2, QUAKE, QF, 2));
  winRect(k, w, d - 10, [4], win, 0, 5, 'ew');
  k.box('glow', C.glass, 4, 7, 0.3, 0, 0, f - 0.35);
  k.push(new Matrix4().makeTranslation(0, 15.6, f - 0.25).multiply(new Matrix4().makeRotationX(R)));
  drum(k, 'glow', C.glass, 2.6, 0.3, 0, 0, 0, 12);
  k.pop();
  s.life(L(1867.8, 0.3, QUAKE, QF, 2), 34);
  for (const x of [-1, 1]) {
    drum(k, 'plaster', C.cream, 4, 6, x * 10, 34, f + 4.5, 8);
    bulb(k, 'copper', C.bronze, 4.3, 10, x * 10, 40, f + 4.5, lite ? 8 : 12);
    winRect(k, 8, 8, [35.4], { w: 1.2, h: 3, bay: 2.5, margin: 0.6, lite }, x * 10, f + 4.5);
  }
  // the roof put back after the fire
  s.life(L(1907.2, 0.8, 1926.5, 0.5, 1), 20);
  gable(k, 'wood', C.slate, w + 1, d + 0.4, 8, 0, 20, 0.2);
}

// ---------------------------------------------------------------- Nob Hill's mansions

export function nobHill(s: Site, lite: boolean): void {
  const k = s.kit;
  // James Flood's brownstone (1886), the only Nob Hill mansion the fire left standing (a shell; the Pacific-Union Club from 1911)
  s.at(SITES.flood, 171, 22).life(L(1886.5, 1.5));
  const fw = 30, fd = 38;
  k.box('stone', 0x7a5a44, fw, 19, fd, 0, -3, 0);
  cornice(k, 'stone', 0x6e503c, fw, fd, 15, 0.8, 1);
  merlons(k, 'stone', 0x6e503c, [[-fw / 2, -fd / 2], [fw / 2, -fd / 2], [fw / 2, fd / 2], [-fw / 2, fd / 2]], 16, 1.2, 0.4, 1, 0.4);
  for (let i = 0; i < 4; i++) drum(k, 'stone', 0x6e503c, 0.5, 7, -4.5 + i * 3, 0, -fd / 2 - 3, 8);
  k.box('stone', 0x6e503c, 12, 1, 4, 0, 7, -fd / 2 - 2.5);
  winRect(k, fw, fd, storeys(3, 4.6, 0.6, 1), { w: 1.3, h: 2.5, bay: 3.4, margin: 2, lite, gap: 2.5 });
  wallLoop(k, 'metal', C.bronze, [[-fw / 2 - 5, -fd / 2 - 6], [fw / 2 + 5, -fd / 2 - 6], [fw / 2 + 5, fd / 2 + 3], [-fw / 2 - 5, fd / 2 + 3]], 1.8, 0.2, 0);
  // Mark Hopkins's wooden Gothic house (1878), all gables, towers and spires; burned on 18 April 1906
  s.at(SITES.hopkins, -9, 22).life(L(1878.6, 1.8, QUAKE, QF, 2));
  const hw = 44, hd = 30;
  k.box('wood', 0xc9bfa8, hw, 17, hd, 0, -3, 0);
  gable(k, 'wood', C.slate, hd + 1.2, hw + 1, 9, 0, 14, 0, R);
  for (const x of [-13, 0, 13]) gable(k, 'wood', C.slate, 9, 10, 7, x, 14, -hd / 2 + 4);
  for (const x of [-1, 1]) {
    drum(k, 'wood', 0xc9bfa8, 3, 23, x * (hw / 2), -3, -hd / 2, 8);
    spire(k, 'wood', C.slate, 3.5, 10, x * (hw / 2), 20, -hd / 2, 8);
  }
  k.box('wood', 0xc9bfa8, 7, 26, 7, 6, -3, hd / 2 - 6);
  spire(k, 'wood', C.slate, 5, 11, 6, 23, hd / 2 - 6, 4);
  winRect(k, hw, hd, storeys(3, 4.4, 0.4, 1), { w: 1.2, h: 2.6, bay: 3.4, margin: 3, lite });
  // Leland Stanford's Italianate house (1876) next door; burned the same day
  s.at(SITES.stanford, -9, 20).life(L(1876.5, 1.5, QUAKE, QF, 2));
  const sw = 38, sd = 30;
  k.box('plaster', C.white, sw, 18, sd, 0, -3, 0);
  cornice(k, 'plaster', C.cream, sw, sd, 14.2, 1.2, 1);
  hip(k, 'wood', C.slate, sw, sd, 2.5, 0, 15.2, 0);
  k.box('plaster', C.white, 8, 6, 8, 0, 16, 0);
  hip(k, 'wood', C.slate, 9, 9, 2, 0, 22, 0);
  for (let i = 0; i < 4; i++) drum(k, 'plaster', C.white, 0.5, 6, -4.5 + i * 3, 0, -sd / 2 - 3, 8);
  k.box('plaster', C.white, 12, 1, 4, 0, 6, -sd / 2 - 2.5);
  winRect(k, sw, sd, storeys(3, 4.4, 0.4, 1), { w: 1.3, h: 2.6, bay: 3.6, margin: 2.4, lite, gap: 3 });
}

// ---------------------------------------------------------------- Lands End: the Cliff House and the Sutro Baths

export function landsEnd(s: Site, lite: boolean): void {
  const k = s.kit;
  // the rock the Cliff House stands on (if the city's ground is low here)
  s.at(SITES.cliffHouse, 262, 6);
  const g = s.y * UNIT;
  const yC = Math.max(g, 16);
  if (yC > g + 2) {
    s.life(L(1500, 0.1));
    drum(k, 'earth', C.rock, 28, yC - g + 3, 0, g - yC - 3, 0, 9, 22);
  }
  // The first Cliff House (1863): a long low roadhouse with a veranda; burned on Christmas night 1894
  s.at(SITES.cliffHouse, 262, 6, yC).life(L(1863.5, 0.6, 1894.98, 0.06, 1));
  k.box('wood', C.white, 34, 6, 11, 0, -1, 0);
  gable(k, 'wood', C.slate, 12.4, 34.6, 3, 0, 5, 0, R);
  k.box('wood', C.white, 34, 0.25, 3.2, 0, 3.4, -7);
  colonnade(k, 'wood', C.white, [-16.5, -8.4], [16.5, -8.4], 0, 3.4, 0.15, 3.3, 6);
  winLine(k, [-17, -5.5], [17, -5.5], 0, 0, [0.8], { w: 1.4, h: 2, bay: 3.3, lite });
  // Adolph Sutro's Cliff House (1896): an eight-storey Victorian chateau of turrets and spires; burned on 7 September 1907
  s.life(L(1896, 1.1, 1907.68, 0.06, 1));
  k.box('wood', C.cream, 36, 15, 16, 0, -1, 0);
  hip(k, 'wood', C.slate, 37, 17, 4, 0, 14, 0);
  k.box('wood', C.cream, 24, 10, 10, 0, 14, 0);
  hip(k, 'wood', C.slate, 25, 11, 4, 0, 24, 0);
  k.box('wood', C.cream, 9, 30, 9, 0, -1, 0);
  spire(k, 'wood', C.slate, 7, 14, 0, 29, 0, 4);
  for (const [x, z, h] of [[-18, -8, 22], [18, -8, 22], [-18, 8, 18], [18, 8, 18], [-9, -8, 26], [9, -8, 26]]) {
    drum(k, 'wood', C.cream, 2.6, h, x, -1, z, 8);
    spire(k, 'wood', C.slate, 3, 7, x, h - 1, z, 8);
  }
  winRect(k, 36, 16, storeys(3, 4.4, 0.4, 1), { w: 1.6, h: 2.6, bay: 3, margin: 3, lite });
  winRect(k, 24, 10, storeys(2, 4.4, 14.5, 1), { w: 1.6, h: 2.6, bay: 3, margin: 2, lite });
  winRect(k, 9, 9, storeys(2, 4, 24.5, 1), { w: 1.3, h: 2.4, bay: 2.6, margin: 1, lite });

  // The Sutro Baths (1896-1966): seven pools under a glass roof of iron and timber, down in the cove north of the Cliff House
  const sw = 140, sd = 70;
  s.at(SITES.sutroBaths, 252.8, 40).life(L(1896, 2, 1966.45, 0.1, 1));
  k.box('plaster', C.white, sw, 15, sd, 0, -2, 0);
  const nRoofs = 7;
  for (let i = 0; i < nRoofs; i++) {
    const x = -sw / 2 + (sw / nRoofs) * (i + 0.5);
    gable(k, 'glow', C.pane, sw / nRoofs, sd, 7, x, 13, 0);
    if (!lite) k.box('plaster', C.white, 0.6, 7.2, sd + 0.2, x + sw / nRoofs / 2, 13, 0);
  }
  winLine(k, [-sw / 2, -sd / 2], [sw / 2, -sd / 2], 0, 0, [2.5], { w: 3.4, h: 8, bay: 4.6, margin: 2, lite });
  winLine(k, [-sw / 2, -sd / 2], [-sw / 2, sd / 2], 0, 0, [2.5], { w: 3.4, h: 8, bay: 4.6, margin: 2, lite });
  winLine(k, [sw / 2, -sd / 2], [sw / 2, sd / 2], 0, 0, [2.5], { w: 3.4, h: 8, bay: 4.6, margin: 2, lite });
  // the entrance on Point Lobos Avenue, up the slope: a little classical temple front
  s.lift(0, sd / 2 + 6, 26, 12).life(L(1896, 2, 1966.45, 0.1, 1));
  k.box('plaster', C.white, 26, 14, 12, 0, -2, sd / 2 + 6);
  gable(k, 'plaster', C.white, 26, 12.4, 4, 0, 12, sd / 2 + 6, R);
  colonnade(k, 'plaster', C.white, [-11, sd / 2 + 12.6], [11, sd / 2 + 12.6], 0, 10, 0.5, 4.4, 8);
}

// ---------------------------------------------------------------- the Conservatory of Flowers (1879)

export function conservatory(s: Site, lite: boolean): void {
  const k = s.kit;
  s.at(SITES.conservatory, 171, 30).life(L(1879.3, 1.2));
  // white-painted timber and glass: the domed pavilion in the middle, two wings, a pavilion at each end
  k.box('plaster', C.white, 76, 1.2, 12, 0, -1, 0);
  const seg = lite ? 12 : 16;
  drum(k, 'glow', C.pane, 9, 8, 0, 0, 0, seg);
  drum(k, 'plaster', C.white, 9.4, 0.8, 0, 7.6, 0, seg);
  dome(k, 'glow', C.pane, 9, 7.5, 0, 8.4, 0, seg);
  drum(k, 'plaster', C.white, 2.4, 2.6, 0, 15.6, 0, 8);
  dome(k, 'plaster', C.white, 2.6, 2, 0, 18.2, 0, 8);
  if (!lite) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box('plaster', C.white, 0.35, 8, 0.35, Math.cos(a) * 9.05, 0, Math.sin(a) * 9.05);
  }
  for (const x of [-1, 1]) {
    k.box('glow', C.pane, 21, 5.5, 8, x * 19.5, 0, 0);
    gable(k, 'glow', C.pane, 8.6, 21, 3.4, x * 19.5, 5.5, 0, R);
    k.box('plaster', C.white, 21, 0.4, 8.6, x * 19.5, 5.4, 0);
    k.box('glow', C.pane, 9, 7, 13, x * 34, 0, 2.5);
    hip(k, 'glow', C.pane, 9.6, 13.6, 4, x * 34, 7, 2.5);
    k.box('plaster', C.white, 9.6, 0.4, 13.6, x * 34, 6.9, 2.5);
  }
  winRect(k, 76, 8, [1], { w: 1.6, h: 3, bay: 4, margin: 3, lite, gap: 10 }, 0, 0, 's');
}

