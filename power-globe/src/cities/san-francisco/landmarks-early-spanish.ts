import { C, colonnade, drum, flag, gable, hip, merlons, prism, spire, wallLoop, winLine, winRect } from './landmarks-early-parts';
import { L, SITES, type Site } from './landmarks-early-sites';

/**
 * Spanish and Mexican San Francisco, 1776-1848, and its forts: Mission
 * Dolores (the first chapel of 1776, the adobe church of 1791 that still
 * stands, its convento, and the brick Gothic church of 1876 beside it); the
 * Presidio from its palisade of 1776 to the adobe quadrangle and the
 * Comandancia that lives on as the Officers' Club; the Castillo de San
 * Joaquín on its bluff (1794), cut down in 1853 for Fort Point (1853-61);
 * and Yerba Buena's first house (1835) and custom house on the plaza, where
 * the Mexican flag gives way to the Stars and Stripes on 9 July 1846.
 * Models are in metres around each site's origin, the front facing local -z.
 */

const R = Math.PI / 2;

// ---------------------------------------------------------------- Mission Dolores

export function missionDolores(s: Site, lite: boolean): void {
  const k = s.kit;
  // The first chapel, of logs and tule thatch, by the lagoon (June 1776)
  s.at(SITES.missionFirst, 90, 10).life(L(1776, 0.15, 1791.6, 1));
  k.box('wood', C.timber, 6, 3.4, 15, 0, -1, 0);
  gable(k, 'earth', 0x8a7552, 7.4, 16.2, 2.8, 0, 2.4, 0);
  k.box('wood', C.timberDark, 1.6, 2.4, 0.3, 0, 0, -7.6);
  wallLoop(k, 'wood', C.timberDark, [[-14, -14], [14, -14], [14, 14], [-14, 14]], 1.6, 0.25, 0);

  // The church (built 1782-1791, dedicated 2 August 1791): adobe walls 1.2 m thick, a tiled roof, the frontispiece on Dolores Street
  const W = 10.5, D = 41.5, F = -D / 2;
  s.at(SITES.missionChurch, 87.5, 22).life(L(1791.6, 4));
  k.box('plaster', C.adobe, W, 12, D, 0, -3, 0);
  gable(k, 'tile', C.roofTile, W + 1.4, D + 0.4, 3.4, 0, 9, 0.4);
  k.box('wood', C.timberDark, W + 1.5, 0.35, D + 0.5, 0, 8.8, 0.4); // eaves
  // buttressed side walls (the 1918 work kept their look) and small high windows
  for (const x of [-1, 1]) for (let z = F + 6; z < D / 2 - 2; z += 7) k.box('plaster', C.adobeWarm, 1.2, 7, 1.6, x * (W / 2 + 0.5), -2, z);
  winRect(k, W, D, [5.2], { w: 0.9, h: 1.4, bay: 7, margin: 4, lite }, 0, 0, 'ew');
  // frontispiece: two tiers of four engaged columns, the balcony with its three bells, a stepped top
  k.box('plaster', 0xf6f0e4, W + 1.2, 13.4, 1.4, 0, -3, F - 0.5);
  k.box('plaster', 0xf6f0e4, 5, 1.2, 1.4, 0, 10.4, F - 0.5);
  for (const x of [-4.4, -1.7, 1.7, 4.4]) {
    drum(k, 'plaster', C.adobeWarm, 0.42, 6.4, x, 0, F - 1.4, 8);
    drum(k, 'plaster', C.adobeWarm, 0.32, 4.0, x * 0.92, 7.0, F - 1.35, 8);
  }
  k.box('plaster', C.adobeWarm, W + 1.6, 0.45, 2.2, 0, 6.4, F - 0.9);
  k.box('wood', C.timberDark, 6.4, 0.25, 1.4, 0, 6.85, F - 2.0); // balcony
  for (const x of [-2.2, 0, 2.2]) {
    k.box('wood', C.timberDark, 1.2, 1.9, 0.3, x, 7.6, F - 1.25); // the bell openings
    drum(k, 'metal', C.bronze, 0.45, 0.8, x, 8.0, F - 1.0, 8, 0.25);
  }
  k.box('wood', C.timber, 2.3, 4.2, 0.4, 0, 0, F - 1.25); // the door
  k.box('plaster', C.adobeWarm, W + 1.6, 0.4, 1.8, 0, 10.1, F - 0.7);

  // The convento along Dolores Street, south of the church, with its corridor, and the quadrangle behind (1790s-1850s)
  const x0 = W / 2, x1 = 66, zf = F;
  s.lift((x0 + x1) / 2, zf + 4.5, x1 - x0, 9).life(L(1798, 6, 1855, 8));
  k.box('plaster', C.adobe, x1 - x0, 5.5, 9, (x0 + x1) / 2, -2, zf + 4.5);
  gable(k, 'tile', C.roofTile, 10.4, x1 - x0, 2.4, (x0 + x1) / 2, 3.5, zf + 4.5, R);
  k.box('tile', C.roofTile, x1 - x0, 0.3, 3.2, (x0 + x1) / 2, 3.3, zf - 1.4);
  if (!lite) colonnade(k, 'wood', C.timber, [x0 + 2, zf - 2.6], [x1 - 1, zf - 2.6], 0, 3.3, 0.18, 3.2, 6);
  winLine(k, [x0, zf], [x1, zf], (x0 + x1) / 2, 0, [0.4], { w: 1.2, h: 2.2, bay: 5, lite });
  // the quadrangle's south and west ranges
  s.lift(x1 - 4.5, zf + 33, 9, 48).life(L(1798, 6, 1855, 8));
  k.box('plaster', C.adobeWarm, 9, 4.8, 48, x1 - 4.5, -2, zf + 9 + 24);
  gable(k, 'tile', C.roofTile, 10.2, 48, 2.2, x1 - 4.5, 2.8, zf + 9 + 24);
  k.box('plaster', C.adobeWarm, x1 - x0 - 9, 4.8, 8, (x0 + x1 - 9) / 2, -2, zf + 57 - 4);
  gable(k, 'tile', C.roofTile, 9.2, x1 - x0 - 9, 2.2, (x0 + x1 - 9) / 2, 2.8, zf + 53, R);

  // The brick Gothic church of 1876 beside the old mission, wrecked in 1906, pulled down in 1913 for the basilica
  s.at(SITES.missionGothic, 87.5, 24).life(L(1876.3, 2, 1913.5, 0.8, 1));
  const gw = 19, gd = 44, gf = -gd / 2;
  k.box('stone', C.brick, gw, 17, gd, 0, -3, 0);
  gable(k, 'wood', C.slate, gw + 1, gd + 0.4, 7.5, 0, 14, 0);
  for (const x of [-1, 1]) for (let z = gf + 5; z < gd / 2; z += 5.5) k.box('stone', C.brickDark, 1, 13, 1.3, x * (gw / 2 + 0.4), -2, z);
  winRect(k, gw, gd, [3.5], { w: 1.6, h: 6.5, bay: 5.5, margin: 3, lite }, 0, 0, 'ew');
  k.box('stone', C.brick, 7.5, 30, 7.5, 0, -3, gf - 1.5);
  merlons(k, 'stone', C.brickDark, [[-3.75, gf - 5.25], [3.75, gf - 5.25], [3.75, gf + 2.25], [-3.75, gf + 2.25]], 27, 1.6, 0.8, 1.2, 0.8);
  spire(k, 'wood', C.slate, 4.6, 16, 0, 27, gf - 1.5, 8);
  for (const [x, z] of [[-3.4, gf - 4.9], [3.4, gf - 4.9], [3.4, gf + 1.9], [-3.4, gf + 1.9]]) spire(k, 'stone', C.brickDark, 0.6, 4, x, 27, z, 4);
  k.box('glow', C.glass, 2.2, 7, 0.3, 0, 7, gf - 5.3);
  k.box('wood', C.timberDark, 2.8, 4.6, 0.3, 0, 0, gf - 5.3);
}

// ---------------------------------------------------------------- the Presidio

export function presidio(s: Site, lite: boolean): void {
  const k = s.kit;
  s.at(SITES.presidio, -5, 50);
  // The first presidio (17 September 1776): a palisade of logs and thatched huts round a square
  s.life(L(1776, 0.12, 1793.5, 2));
  const P = 46;
  const corners: [number, number][] = [[-P, -P], [P, -P], [P, P], [-P, P]];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    s.lift((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[1] === b[1] ? 2 * P : 1, a[1] === b[1] ? 1 : 2 * P).life(L(1776, 0.12, 1793.5, 2));
    wallLoop(k, 'wood', C.timberDark, [a, b], 4.2 + 3, 0.45, -3.6, false);
  }
  const huts: [number, number, number][] = [[-30, -38, 0], [-12, -38, 0], [12, -38, 0], [30, -38, 0], [-38, -10, R], [-38, 14, R], [38, -10, R], [38, 14, R], [-20, 38, 0], [20, 38, 0]];
  for (const [x, z, ry] of lite ? huts.slice(0, 5) : huts) {
    s.lift(x, z, ry ? 5 : 12, ry ? 12 : 5).life(L(1776, 0.12, 1793.5, 2));
    k.box('wood', C.timber, 12, 3.6, 5, x, -0.6, z, ry);
    if (ry) gable(k, 'earth', 0x8a7552, 6.2, 13, 2.4, x, 3, z);
    else gable(k, 'earth', 0x8a7552, 6.2, 13, 2.4, x, 3, z, R);
  }
  // the flagstaff in the square, from the founding on
  s.lift(0, 0, 2, 2).life(L(1776, 0.12));
  drum(k, 'wood', C.timber, 0.2, 22, 0, -0.5, 0, 6, 0.12);

  // The adobe quadrangle (1792 on), the chapel in the north range; it was falling to ruin by the 1840s
  s.life(L(1795, 3, 1850, 15, 0));
  const Q = 50, d = 8, h = 4.8;
  const range = (x: number, z: number, len: number, along: boolean) => {
    // in lengths of about 25 m, each on its own ground
    const n = Math.max(1, Math.round(len / 25));
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (len / n) * (i + 0.5);
      const sx = along ? x : x + t, sz = along ? z + t : z, sl = len / n;
      s.lift(sx, sz, along ? d : sl, along ? sl : d).life(L(1795, 3, 1850, 15, 0));
      k.box('plaster', C.adobe, along ? d : sl, h + 4, along ? sl : d, sx, -4, sz);
      gable(k, 'tile', C.roofTile, d + 1.6, sl + 0.05, 2.2, sx, h, sz, along ? 0 : R);
      // doors and windows on the plaza side
      const xi = along ? x - Math.sign(x) * d / 2 : sx, zi = along ? sz : z - Math.sign(z) * d / 2;
      winLine(k, along ? [xi, zi - sl / 2] : [xi - sl / 2, zi], along ? [xi, zi + sl / 2] : [xi + sl / 2, zi], along ? 2 * xi : xi, along ? zi : 2 * zi, [0], { w: 1.3, h: 2.3, bay: 6, lite, mat: 'wood', color: C.timberDark });
    }
  };
  range(0, -Q + d / 2, 2 * Q, false);
  range(Q - d / 2, -Q / 2 - 2, Q - 4, true);
  range(Q - d / 2, Q / 2 + 2, Q - 4, true);
  range(-Q + d / 2, 0, 2 * Q - 2 * d, true);
  // the chapel and its bell wall
  s.lift(0, -Q + 11, 9, 22).life(L(1795, 3, 1850, 15, 0));
  k.box('plaster', C.adobe, 9, 9, 22, 0, -1, -Q + 11);
  gable(k, 'tile', C.roofTile, 10.4, 22.4, 3, 0, 8, -Q + 11);
  k.box('plaster', C.adobeWarm, 9.4, 11.5, 1, 0, -1, -Q + 22.3);
  k.box('plaster', C.adobeWarm, 3.6, 2.2, 1, 0, 10.5, -Q + 22.3);
  drum(k, 'metal', C.bronze, 0.4, 0.8, 0, 10.9, -Q + 22.9, 8, 0.22);

  // The Comandancia on the south side (about 1810): kept by the US Army, today the Officers' Club
    const [ox, oz] = s.offset([-122.45912, 37.79755]);
  s.lift(ox, oz, 42, 10).life(L(1815, 3));
  k.box('plaster', C.adobe, 42, 3, 10, ox, -4, oz);
  k.box('plaster', C.adobe, 42, 6.4, 10, ox, -1, oz);
  gable(k, 'tile', C.roofTile, 12.4, 42.4, 2.6, ox, 5.4, oz, R);
  k.box('tile', C.roofTile, 42, 0.25, 3.4, ox, 3.6, oz - 6.6);
  colonnade(k, 'wood', C.timber, [ox - 20, oz - 7.8], [ox + 20, oz - 7.8], -0.5, 4.1, 0.2, 3.3, 6);
  winLine(k, [ox - 21, oz - 5], [ox + 21, oz - 5], ox, oz, [0.6], { w: 1.2, h: 2.2, bay: 4.2, lite });
}

// ---------------------------------------------------------------- the Golden Gate: Castillo de San Joaquín and Fort Point

export function goldenGateForts(s: Site, lite: boolean): void {
  const k = s.kit;
  // The Cantil Blanco: the white bluff at the narrows, blasted down to near sea level in 1853 for Fort Point
  s.at(SITES.castillo, 0, 30).life(L(1500, 0.1, 1853.6, 0.9));
  const bluff: [number, number][] = [[-30, -24], [-8, -34], [16, -30], [34, -12], [36, 14], [30, 40], [-26, 40], [-38, 10]];
  const shrink = (k2: number, dz: number) => bluff.map(([x, z]) => [x * k2, z * k2 + dz] as [number, number]);
  prism(k, 'earth', 0xd2c7ad, bluff, -3, 21);
  prism(k, 'earth', 0xc7bb9f, shrink(0.9, 2), 21, 22);
  prism(k, 'earth', C.grass, shrink(0.82, 3), 22, 24);
  // the bluff runs back into the headland
  prism(k, 'earth', 0xc7bb9f, [[-28, 36], [28, 36], [34, 110], [-34, 110]], -3, 18);
  prism(k, 'earth', C.grass, [[-26, 38], [26, 38], [30, 108], [-30, 108]], 18, 19.5);
  // the castillo (1794): a horseshoe of adobe and brick parapets facing the strait, its guns and a small barracks
  s.life(L(1794.9, 1.2, 1853.45, 0.4), 24);
  const horse: [number, number][] = [[-18, 10], [-18, -4], [-13, -13], [0, -17], [13, -13], [18, -4], [18, 10]];
  wallLoop(k, 'plaster', C.adobeWarm, horse, 3, 2.6, 24, false);
  merlons(k, 'plaster', C.adobeWarm, horse, 27, 3.4, 2, 1, 2.6, false);
  for (const [x, z, a] of [[-12, -10, -0.6], [-5, -14, -0.2], [5, -14, 0.2], [12, -10, 0.6], [16, -2, 1.1], [-16, -2, -1.1]]) k.box('metal', C.iron, 0.6, 0.6, 2.8, x, 25.4, z, a);
  k.box('plaster', C.adobe, 16, 3.6, 6, 0, 24, 6);
  gable(k, 'tile', C.roofTile, 7.2, 16.4, 1.8, 0, 27.6, 6, R);
  drum(k, 'wood', C.timber, 0.15, 12, 0, 24, -2, 6, 0.1);

  // Fort Point (1853-1861): a brick casemated fort of three gun tiers and a barbette, its gorge the barracks
  s.at(SITES.castillo, -15, 30).life(L(1861.1, 7.4));
  const out: [number, number][] = [[-36, -27], [36, -27], [30, 27], [-30, 27]];
  const inn: [number, number][] = [[-26, -17], [26, -17], [21.5, 15], [-21.5, 15]];
  prism(k, 'stone', C.granite, out, -3, 0.8);
  wallLoop(k, 'stone', C.brick, out, 14.6, 1.4, 0.6);
  // the casemates between the outer wall and the parade, roofed by the barbette tier
  for (let i = 0; i < 4; i++) {
    const a = out[i], b = out[(i + 1) % 4], c = inn[(i + 1) % 4], e = inn[i];
    prism(k, 'stone', C.brickDark, [a, b, c, e], 0.6, i === 2 ? 15 : 14.2);
  }
  wallLoop(k, 'stone', C.brickDark, out, 1.5, 1.1, 15.2);
  // embrasures on the three water fronts, the barracks windows on the gorge (lit at night)
  const emb = { w: 1.1, h: 1.6, bay: 4.4, margin: 4, lite, mat: 'stone' as const, color: 0x2b2420 };
  for (let i = 0; i < 4; i++) {
    const a = out[i], b = out[(i + 1) % 4];
    if (i === 2) winLine(k, a, b, 0, 0, [1.8, 6.4, 11], { w: 1.1, h: 1.9, bay: 3.4, margin: 4, lite });
    else winLine(k, a, b, 0, 0, [1.8, 6.2, 10.6], emb);
  }
  // windows on the parade side of the casemates
  for (let i = 0; i < 4; i++) {
    const a = inn[i], b = inn[(i + 1) % 4];
    winLine(k, a, b, (a[0] + b[0]) - 0, (a[1] + b[1]) - 0, [1.6, 6, 10.4], { w: 1, h: 1.8, bay: 3.6, margin: 3, lite });
  }
  // stair towers at the gorge corners
  for (const x of [-1, 1]) k.box('stone', C.brick, 6, 4.2, 6, x * 26.5, 15, 23.5);
  // the lighthouse on the barbette (1864)
  s.life(L(1864.4, 0.3), 15.5);
  drum(k, 'metal', C.iron, 1.1, 6.5, -27, 15.5, -20, 6, 0.8);
  drum(k, 'glow', 0xfff4d8, 0.9, 1.5, -27, 22, -20, 8);
  spire(k, 'metal', C.iron, 1.3, 1.4, -27, 23.5, -20, 8);
}

// ---------------------------------------------------------------- Yerba Buena

export function yerbaBuena(s: Site, lite: boolean): void {
  const k = s.kit;
  // William Richardson's house (1835): first a tent and a plank shanty, the start of Yerba Buena; gone in the fires of 1851
  s.at(SITES.richardson, 81, 8).life(L(1835, 0.2, 1851.34, 0.08, 1));
  k.box('wood', 0x8a6d50, 9, 4.6, 5.5, 0, -1, 0);
  gable(k, 'wood', C.timberDark, 6.4, 9.6, 2, 0, 3.6, 0, R);
  k.box('wood', C.timberDark, 1.1, 2.1, 0.3, 0, 0, -2.8);
  if (!lite) k.box('glow', C.glass, 0.9, 0.9, 0.3, 2.6, 1.2, -2.8);

  // The custom house (1844-45): an adobe of a storey and a half with a veranda, on the north-west corner of the plaza
  s.at(SITES.customHouse, 171, 12).life(L(1844.6, 0.6, 1851.345, 0.08, 1));
  k.box('plaster', C.adobe, 22, 7, 10, 0, -2, 0);
  hip(k, 'tile', C.roofTile, 23.6, 11.6, 3.2, 0, 5, 0);
  k.box('tile', C.roofTile, 22, 0.25, 3, 0, 3.4, -6.4);
  colonnade(k, 'wood', C.timber, [-10.5, -7.6], [10.5, -7.6], 0, 3.4, 0.16, 3.5, 6);
  winLine(k, [-11, -5], [11, -5], 0, 0, [0.2], { w: 1.1, h: 2.2, bay: 3.6, lite });
  // the flagstaff in front
  drum(k, 'wood', C.cream, 0.2, 22, 0, 0, -15, 6, 0.1);
  k.box('wood', C.cream, 5, 0.18, 0.18, 0, 16, -15);
  // the Mexican flag (vertical green, white and red), lowered on 9 July 1846 (the slider moves in whole years) ...
  s.life(L(1844.7, 0.3, 1845.95, 0.04), 18);
  flag(k, [0x1f6b3a, 0xf3f1ea, 0xb0302a], 5.4, 3.2, 0.2, 21.6, -15, true);
  // ... and the Stars and Stripes raised in its place by Captain Montgomery's men
  s.life(L(1846, 0.05, 1851.345, 0.04), 18);
  flag(k, [0xb22234, 0xf3f1ea, 0xb22234, 0xf3f1ea, 0xb22234, 0xf3f1ea, 0xb22234, 0xf3f1ea, 0xb22234, 0xf3f1ea, 0xb22234, 0xf3f1ea, 0xb22234], 6, 3.4, 0.2, 21.6, -15);
  k.box('plaster', 0x2a3a6e, 2.5, 1.85, 0.12, 1.45, 19.75, -15);
}

