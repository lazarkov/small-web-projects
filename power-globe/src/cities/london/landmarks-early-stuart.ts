import { Matrix4, Vector3 } from 'three';

import type { Reserved } from '../../city/config';
import {
  C,
  Sites,
  archBridge,
  block,
  church,
  clockFace,
  crenel,
  dome,
  lathe,
  pierCentres,
  portico,
  prism,
  roof,
  scaffold,
  slab,
  spire,
  tower,
  windows,
} from './landmarks-early-kit';
import { PARISH } from './landmarks-early-medieval';

/**
 * Tudor, Stuart and Georgian London (c.1530-1800): Wren's St Paul's
 * (1675-1710), the Monument (1671-77) and his City churches with their
 * steeples, the Globe and the Rose on Bankside, the Royal Exchanges,
 * Whitehall Palace (burned 1698) with the Holbein Gate and the Banqueting
 * House, Horse Guards, St James's and Kensington palaces, Buckingham House,
 * St Martin-in-the-Fields, Greenwich (the Queen's House, the Royal
 * Observatory, the Royal Hospital), the Mansion House, Soane's Bank of
 * England, Somerset House, and the stone bridges at Westminster (1750) and
 * Blackfriars (1769).
 */

const P = C.portland;

function stPauls(s: Sites): void {
  const { k, lite } = s;
  // the dome over the crossing; the axis 84 degrees (local -z east, +z to the west front on Ludgate Hill)
  const at = () => s.at(-0.09831, 51.51379, 84);
  at();
  const body = (zE: number, zW: number, w: number) => {
    // two storeys of Portland stone: the lower order, the upper screen walls hiding the buttresses
    const L = zW - zE, zc = (zE + zW) / 2;
    k.box('lacquer', P, w, 15, L, 0, 0, zc);
    k.box('lacquer', P, w + 0.8, 1.2, L + 0.8, 0, 14, zc);
    k.box('lacquer', P, w, 12, L, 0, 15.2, zc);
    k.box('lacquer', P, w + 0.8, 1.4, L + 0.8, 0, 26.4, zc);
    if (!lite) windows(k, w, L, 4.5, 2, 15, 2, 5, 6.5, [false, false, true, true], 0, zc);
    roof(k, { w: w - 10, d: L - 2, h: 5, y: 27.8, z: zc, col: C.lead });
  };
  // the choir and apse (1675-1690)
  s.life(1675, 1690);
  body(-60, -18, 37);
  k.cyl('lacquer', P, 12, 12, 27, 0, 0, -60, 16);
  dome(k, 'copper', C.lead, 12.2, 5, 0, 27, -60, 16);
  // the transepts with their semicircular porticoes, and the nave (1680-1697)
  s.life(1680, 1697);
  k.push(new Matrix4().makeRotationY(Math.PI / 2));
  body(-38, -18, 36);
  body(18, 38, 36);
  k.pop();
  for (const sx of [-1, 1]) {
    lathe(k, 'lacquer', P, [[7, 0], [7, 15]], lite ? 8 : 12, sx * 38, 0, 0, 1, 1, false, sx > 0 ? -Math.PI / 2 : Math.PI / 2, sx > 0 ? Math.PI / 2 : (Math.PI * 3) / 2);
    if (!lite) for (let i = 0; i < 6; i++) {
      const a = (sx > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * (i + 0.5)) / 6;
      k.cyl('lacquer', P, 0.65, 0.75, 13, sx * 38 + Math.cos(a) * 8, 0.6, Math.sin(a) * 8, 10);
    }
  }
  body(-18, 18, 37);
  s.life(1685, 1697);
  body(18, 80, 37);
  // the west front (1700-1708): a two-storey portico of paired columns, the pediment, the towers (1705-08)
  s.life(1700, 1706);
  portico(k, { n: 12, x0: -16, x1: 16, z: 88, y: 3, r: 0.8, h: 13, depth: -8, ped: 0, lite });
  portico(k, { n: 8, x0: -11, x1: 11, z: 88, y: 19, r: 0.7, h: 11, depth: -8, ped: 7, lite });
  k.box('lacquer', P, 40, 3, 12, 0, 0, 86);
  s.life(1705, 1708, {}, 27);
  for (const sx of [-1, 1]) {
    const x = sx * 19.5;
    k.box('lacquer', P, 10, 9, 10, x, 27, 77);
    prism(k, 'lacquer', P, 4.6, 12, x, 36, 77, 12);
    if (!lite) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.cyl('lacquer', P, 0.45, 0.5, 10, x + Math.cos(a) * 5.6, 36.5, 77 + Math.sin(a) * 5.6, 8);
    }
    dome(k, 'copper', C.lead, 4.5, 6, x, 48, 77, 12, 1.2);
    k.cyl('lacquer', P, 1.4, 1.6, 6, x, 53, 77, 8);
    spire(k, 'metal', C.gold, 0.9, 6, x, 59, 77, 8);
    if (sx < 0) for (let i = 0; i < 2; i++) clockFace(k, 2.2, x, 32, 77, 5.15, i === 0 ? 0 : -Math.PI / 2);
  }
  // the dome (1697-1708): drum and peristyle, stone gallery, attic, the lead-covered dome, the lantern, the ball and cross (1708-10)
  s.life(1697, 1703, {}, 27);
  k.cyl('lacquer', P, 18.5, 18.5, 4, 0, 27, 0, 32);
  k.cyl('lacquer', P, 16.6, 16.6, 22, 0, 31, 0, 32);
  for (let i = 0; i < (lite ? 16 : 32); i++) {
    const a = (i / (lite ? 16 : 32)) * Math.PI * 2;
    k.cyl('lacquer', P, 0.75, 0.85, 15, Math.cos(a) * 19.4, 32, Math.sin(a) * 19.4, lite ? 6 : 10);
  }
  lathe(k, 'lacquer', P, [[20.6, 47], [20.6, 50], [16.6, 50]], 32, 0, 0, 0, 1, 1, false);
  s.life(1703, 1705, {}, 50);
  k.cyl('lacquer', P, 15.8, 15.8, 12, 0, 50, 0, 32);
  k.cyl('lacquer', P, 16.4, 16.4, 1, 0, 61.5, 0, 32);
  s.life(1705, 1708, {}, 62);
  dome(k, 'copper', 0x8c949a, 15.6, 21, 0, 62, 0, lite ? 24 : 40, 3.6);
  for (let i = 0; i < (lite ? 0 : 32); i++) {
    const a = (i / 32) * Math.PI * 2;
    k.push(new Matrix4().makeRotationY(-a));
    // the dome's ribs
    for (let j = 0; j < 6; j++) {
      const t0 = (j / 6) * 1.35, t1 = ((j + 1) / 6) * 1.35;
      const p0 = [Math.cos(t0) * 15.75, 62 + Math.sin(t0) * 21.1], p1 = [Math.cos(t1) * 15.75, 62 + Math.sin(t1) * 21.1];
      k.beam('copper', 0x7f878d, new Vector3(p0[0], p0[1], 0), new Vector3(p1[0], p1[1], 0), 0.35, 0.3);
    }
    k.pop();
  }
  s.life(1706, 1708, {}, 82);
  k.cyl('lacquer', P, 4.2, 4.2, 2, 0, 82, 0, 16);
  k.cyl('lacquer', P, 3.2, 3.4, 10, 0, 84, 0, 12);
  dome(k, 'lacquer', P, 3.4, 3.5, 0, 94, 0, 12, 0.9);
  s.life(1708, 1710, {}, 97);
  k.cyl('lacquer', P, 1, 1.2, 4, 0, 97, 0, 8);
  dome(k, 'metal', C.gold, 1.6, 1.6, 0, 101.4, 0, 12);
  k.cyl('metal', C.gold, 1.5, 1.5, 0.1, 0, 101.4, 0, 12);
  k.box('metal', C.gold, 0.5, 8.5, 0.5, 0, 102.5, 0);
  k.box('metal', C.gold, 3.6, 0.5, 0.5, 0, 108, 0);
  // scaffolds round the rising work
  s.life(1675, 1697.3, { to: 1697.6, fall: 0.2 });
  if (!lite) scaffold(k, 37, 140, 30, 0, 10);
  s.life(1697, 1708.3, { to: 1708.6, fall: 0.2 }, 27);
  if (!lite) scaffold(k, 34, 34, 60, 0, 0);
}

function monument(s: Sites): void {
  const { k, lite } = s;
  // Wren and Hooke's column for the Great Fire (1671-77), 202 ft from the spot where the fire began: pedestal, fluted Doric shaft, the gilded urn of fire
  s.at(-0.08596, 51.51013, 0);
  s.life(1671, 1677);
  k.box('lacquer', P, 8.4, 1.2, 8.4);
  k.box('lacquer', P, 6.5, 11, 6.5, 0, 1.2);
  k.box('lacquer', P, 7.2, 1, 7.2, 0, 11.4);
  k.cyl('lacquer', P, 2.25, 2.45, 36.6, 0, 12.4, 0, lite ? 12 : 24);
  k.box('lacquer', P, 5.8, 1.6, 5.8, 0, 49);
  k.box('metal', C.iron, 6.4, 1, 6.4, 0, 50.6);
  k.cyl('lacquer', P, 1.6, 1.8, 4.6, 0, 50.6, 0, 12);
  k.cyl('metal', C.gold, 1.3, 1, 2, 0, 55.2, 0, 12);
  spire(k, 'metal', C.gold, 1.3, 4.4, 0, 57.2, 0, 10);
  s.life(1671, 1677.2, { to: 1677.4, fall: 0.2 });
  if (!lite) scaffold(k, 7, 7, 58, 0, 0, 2.5);
}

/** Wren's steeples: [style, tower width, tower height, steeple height]. */
type Steeple = 'bow' | 'bride' | 'magnus' | 'ludgate' | 'gothic' | 'plain' | 'vedast' | 'dome';
const WREN: [string, Steeple, number, number, number, number, number?][] = [
  // name (PARISH site), style, tower w, tower h, total height, built, steeple finished
  ['St Mary-le-Bow', 'bow', 10, 32, 68, 1680],
  ['St Bride', 'bride', 9, 36, 69, 1675, 1703],
  ['St Magnus the Martyr', 'magnus', 8, 30, 56, 1687, 1706],
  ['St Lawrence Jewry', 'plain', 7.5, 30, 40, 1687],
  ['St Michael Cornhill', 'gothic', 8, 40, 40, 1672, 1722],
  ['St Dunstan-in-the-East', 'gothic', 8, 38, 56, 1671, 1701],
  ['St Martin Ludgate', 'ludgate', 7, 24, 51, 1686],
  ['St Vedast', 'vedast', 7, 28, 49, 1673, 1712],
  ['St Stephen Walbrook', 'dome', 6.5, 24, 40, 1680, 1717],
];

function steeple(s: Sites, st: Steeple, w: number, th: number, H: number, z: number): void {
  const { k, lite } = s;
  const top = tower(k, { w, h: th, z, mat: 'lacquer', col: P, belfry: true, battlements: st === 'gothic', pinnacles: st === 'gothic' ? (H > th ? 4 : 5) : 0, lite });
  const rest = H - top;
  if (st === 'gothic') {
    if (rest > 2) spire(k, 'lacquer', P, 1.2, rest, 0, top, z, 8);
    return;
  }
  if (st === 'plain') {
    spire(k, 'copper', C.lead, w * 0.25, rest, 0, top, z, 8);
    return;
  }
  if (st === 'bride') {
    // the "wedding cake": four diminishing octagonal stages and an obelisk
    let y = top, r = w * 0.42;
    for (let i = 0; i < 4; i++) {
      const h = rest * 0.17;
      prism(k, 'lacquer', P, r, h, 0, y, z, 8);
      if (!lite) windows(k, r * 1.4, r * 1.4, y + h * 0.2, 1, 0, r * 0.4, h * 0.55, r * 0.7, [true, true, true, true], 0, z);
      y += h;
      r *= 0.8;
    }
    spire(k, 'lacquer', P, r, H - y, 0, y, z, 8);
    return;
  }
  if (st === 'bow') {
    // a colonnaded drum, the "bows" (flying buttresses), a small temple and an obelisk with the dragon
    k.cyl('lacquer', P, w * 0.42, w * 0.42, rest * 0.25, 0, top, z, 12);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      k.box('lacquer', P, 0.8, rest * 0.2, 0.8, Math.cos(a) * w * 0.48, top, z + Math.sin(a) * w * 0.48);
    }
    k.cyl('lacquer', P, w * 0.25, w * 0.3, rest * 0.2, 0, top + rest * 0.25, z, 12);
    spire(k, 'lacquer', P, w * 0.16, rest * 0.55, 0, top + rest * 0.45, z, 8);
    return;
  }
  if (st === 'magnus' || st === 'vedast') {
    prism(k, 'lacquer', P, w * 0.38, rest * 0.3, 0, top, z, 8);
    dome(k, 'copper', C.lead, w * 0.38, rest * 0.18, 0, top + rest * 0.3, z, 12, 0.6);
    spire(k, st === 'magnus' ? 'copper' : 'lacquer', st === 'magnus' ? C.lead : P, w * 0.15, rest * 0.52, 0, top + rest * 0.48, z, 8);
    return;
  }
  if (st === 'ludgate') {
    // a lead ogee dome with a balcony, then a slender lead spire
    dome(k, 'copper', C.lead, w * 0.45, rest * 0.25, 0, top, z, 12, 0.8);
    k.box('metal', C.iron, w * 0.5, 0.3, w * 0.5, 0, top + rest * 0.25, z);
    spire(k, 'copper', C.lead, w * 0.12, rest * 0.75, 0, top + rest * 0.25, z, 8);
    return;
  }
  // 'dome': a small lantern and spire on the tower
  prism(k, 'lacquer', P, w * 0.3, rest * 0.4, 0, top, z, 8);
  spire(k, 'lacquer', P, w * 0.18, rest * 0.6, 0, top + rest * 0.4, z, 8);
}

function wrenChurches(s: Sites): void {
  const { k, lite } = s;
  for (const [name, st, w, th, H, built, done] of WREN) {
    const site = PARISH.find((p) => p[0] === name);
    if (!site) continue;
    const [, lon, lat, hd, len, wd] = site;
    s.at(lon, lat, hd);
    s.life(1670, built);
    // the body: Portland stone or brick with stone dressings, round-headed windows, a low lead roof
    const brick = name === 'St Bride' || name === 'St Vedast' ? false : name.length % 2 === 0;
    church(k, { zE: -len / 2, zW: len / 2 - w, naveW: wd * 0.9, naveH: 13, mat: brick ? 'earth' : 'lacquer', col: brick ? C.brick : P, roofCol: C.lead, pitch: 0.18 });
    if (st === 'dome') {
      // St Stephen Walbrook: the dome Wren tried out for St Paul's
      k.cyl('lacquer', P, 6.5, 6.5, 3, 0, 13, -2, 16);
      dome(k, 'copper', C.lead, 6.6, 6, 0, 16, -2, 16, 1);
      k.cyl('lacquer', P, 1, 1, 3, 0, 21.8, -2, 8);
    }
    s.life(done ? done - 6 : built - 4, done ?? built);
    steeple(s, st, w, th, H, len / 2 - w / 2);
  }
  // Christ Church Greyfriars (1677-87, steeple 1704) on the old friars' choir; burned out on 29 December 1940, its tower and walls left
  s.at(-0.0995, 51.5157, 88);
  s.life(1677, 1687, { to: 1940.99, fall: 0.1, burn: 1 });
  church(k, { zE: -18, zW: 18, naveW: 25, naveH: 14, mat: 'lacquer', col: P, roofCol: C.lead, pitch: 0.15 });
  s.life(1940.99, 1941, {});
  for (const sx of [-1, 1]) k.box('lacquer', 0x8a8274, 1, 8, 36, sx * 12.3, 0, 0);
  s.life(1700, 1704);
  steeple(s, 'magnus', 8, 30, 49, 22);
  void lite;
}

function theatres(s: Sites): void {
  const { k, lite } = s;
  const seg = lite ? 12 : 20;
  // the Rose (1587, a fourteen-sided playhouse; gone by 1606)
  s.at(-0.0938, 51.50755, 0);
  s.life(1586.8, 1587.3, { to: 1606, fall: 1 });
  lathe(k, 'plaster', C.plaster, [[11, 0], [11, 8.5], [8, 8.5], [8, 0]], 14, 0, 0, 0, 1, 1, false);
  lathe(k, 'wood', C.thatch, [[11.6, 8.5], [9.6, 10.6], [7.6, 8.5]], 14, 0, 0, 0, 1, 1, false);
  // the Globe (1599): twenty sides, three galleries round an open yard, thatched; burned 29 June 1613, rebuilt with a tiled roof (1614), pulled down 1644
  s.at(-0.09435, 51.50695, 200);
  const globe = (a: number, b: number, to: number, fall: number, burn: 0 | 1, thatch: boolean) => {
    s.life(a, b, { to, fall, burn });
    lathe(k, 'plaster', C.plaster, [[15, 0], [15, 10], [11, 10], [11, 0]], seg, 0, 0, 0, 1, 1, false);
    if (!lite) for (let i = 0; i < 20; i++) {
      const t = (i / 20) * Math.PI * 2;
      k.box('wood', C.timber, 0.35, 10, 0.35, Math.cos(t) * 15.05, 0, Math.sin(t) * 15.05);
    }
    for (const y of [3.4, 6.7]) lathe(k, 'wood', C.timber, [[15.2, y], [15.2, y + 0.4]], seg, 0, 0, 0, 1, 1, false);
    lathe(k, thatch ? 'wood' : 'tile', thatch ? C.thatch : C.tileRed, [[15.8, 10], [13.2, 12.6], [10.6, 10]], seg, 0, 0, 0, 1, 1, false);
    // the stage and its roof (the "heavens") on two posts, the tiring house
    k.box('wood', C.oak, 13, 1.5, 8, 0, 0, -8);
    for (const sx of [-1, 1]) k.cyl('wood', 0x8a3b2a, 0.35, 0.35, 8.5, sx * 4.5, 1.5, -6, 8);
    roof(k, { w: 11, d: 8, h: 2.4, y: 10, z: -9, col: thatch ? C.thatch : C.tileRed, mat: thatch ? 'wood' : 'tile' });
    k.box('wood', 0xd0c4a8, 1, 2.2, 1, 0, 12.4, -9);
  };
  globe(1599.1, 1599.45, 1613.49, 0.05, 1, true);
  globe(1613.6, 1614.45, 1644.3, 1, 0, false);
}

function royalExchange(s: Sites): void {
  const { k, lite } = s;
  // the portico faces west over Bank junction (axis 79): local -z west
  s.at(-0.08717, 51.51363, 259);
  // Gresham's Exchange (1566-71), a Flemish courtyard with a bell tower and its grasshopper; burned in the Great Fire
  s.life(1566, 1571, { to: 1666.68, fall: 0.1, burn: 2 });
  courtyard(s, 46, 62, 10, 14, 'earth', C.brick, C.tileRed);
  tower(k, { w: 7, h: 22, z: -30, mat: 'stone', col: C.rag, lite });
  spire(k, 'copper', C.lead, 3, 10, 0, 22, -30, 8);
  // Jerman's Exchange (1667-69) with its tall clock tower; burned on 10 January 1838
  s.life(1667, 1669, { to: 1838.03, fall: 0.1, burn: 1 });
  courtyard(s, 50, 70, 11, 16, 'lacquer', C.portlandOld, C.lead);
  tower(k, { w: 9, h: 30, z: -34, mat: 'lacquer', col: C.portlandOld, clock: 24, lite });
  prism(k, 'lacquer', C.portlandOld, 3.6, 12, 0, 30, -34, 8);
  dome(k, 'copper', C.lead, 3.6, 4, 0, 42, -34, 10, 0.5);
  // Tite's Exchange (1841-44): eight Corinthian columns under a pediment, the clock tower at the east end
  s.life(1841, 1844);
  courtyard(s, 52, 78, 12, 20, 'lacquer', P, C.lead);
  portico(k, { n: 8, x0: -14, x1: 14, z: -44, y: 3, r: 0.9, h: 15, depth: 6, ped: 6.5, lite });
  k.box('lacquer', P, 34, 3, 8, 0, 0, -43);
  tower(k, { w: 8, h: 28, z: 37, mat: 'lacquer', col: P, clock: 24, lite });
  prism(k, 'lacquer', P, 3.2, 8, 0, 28, 37, 8);
  dome(k, 'copper', 0x6f9e88, 3.2, 3, 0, 36, 37, 10, 0.4);
  k.box('metal', C.gold, 0.4, 2, 1.6, 0, 39, 37);
}

/** Four ranges round a courtyard (w x d overall, ranges `depth` deep, walls h). */
function courtyard(s: Sites, w: number, d: number, depth: number, h: number, mat: 'earth' | 'lacquer' | 'stone' | 'plaster', col: number, roofCol: number): void {
  const { k, lite } = s;
  for (const [x, z, bw, bd] of [
    [0, -d / 2 + depth / 2, w, depth],
    [0, d / 2 - depth / 2, w, depth],
    [-w / 2 + depth / 2, 0, depth, d - 2 * depth],
    [w / 2 - depth / 2, 0, depth, d - 2 * depth],
  ] as const)
    block(k, mat, col, bw, h, bd, x, z, { roof: 'hip', roofCol, lite, win: 4 });
}

function whitehall(s: Sites): void {
  const { k, lite } = s;
  // Whitehall Palace (1530s), the largest palace in Europe, between Whitehall and the river; burned on 4 January 1698
  const fire = { to: 1698.01, fall: 0.1, burn: 1 as const };
  s.at(-0.1247, 51.5043, 0);
  s.life(1530, 1545, fire);
  for (const [x, z, w, d, h] of [
    [0, -30, 46, 14, 14], // the Great Hall
    [-20, 0, 12, 70, 13], // the Privy Gallery
    [25, -5, 14, 60, 15], // the riverside lodgings
    [5, 30, 50, 12, 12],
    [12, -60, 40, 12, 12],
    [-5, 52, 12, 30, 11],
  ] as const) {
    k.box('earth', C.brick, w, h, d, x, 0, z);
    roof(k, w > d ? { w: d + 0.6, d: w + 0.6, h: 5, y: h, x, z, ry: Math.PI / 2, col: C.lead, endMat: 'earth', endCol: C.brick } : { w: w + 0.6, d: d + 0.6, h: 5, y: h, x, z, col: C.lead, endMat: 'earth', endCol: C.brick });
    windows(k, w, d, 3.5, 2, 5, 1.6, 2.4, 4.5, [true, true, true, true], x, z);
    if (!lite) crenel(k, 'stone', C.rag, w, d, h, x, z, 0.6, 0.9, 2.2);
  }
  // the Holbein Gate across Whitehall (1531-32; pulled down 1759)
  s.at(-0.12632, 51.50412, 0);
  s.life(1531, 1532, { to: 1759, fall: 1 });
  k.box('stone', 0x8f8a80, 12, 16, 9);
  k.box('stone', 0x2b2622, 5.5, 6.5, 9.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    prism(k, 'stone', 0x8f8a80, 1.8, 21, sx * 6, 0, sz * 4.5, 8);
    dome(k, 'copper', C.lead, 1.9, 2.4, sx * 6, 21, sz * 4.5, 8);
  }
  // the Banqueting House (Inigo Jones, 1619-22), which survived the fire; its front to Whitehall (west)
  s.at(-0.12592, 51.50457, 263);
  s.life(1619, 1622);
  k.box('lacquer', P, 34, 5, 17.5);
  k.box('lacquer', P, 34, 12.5, 17, 0, 5);
  k.box('lacquer', P, 34.8, 1.2, 17.8, 0, 17);
  k.box('lacquer', P, 34, 1.4, 17, 0, 18.2);
  for (let i = 0; i < 8; i++) k.cyl('lacquer', P, 0.45, 0.5, 11.5, -14 + i * 4, 5.2, -8.6, 10);
  windows(k, 34, 17, 6.5, 2, 5.6, 1.6, 3.2, 4.25, [true, true, false, false]);
  roof(k, { w: 16, d: 33, h: 1.6, y: 19.6, ry: Math.PI / 2, col: C.lead, hip: 8 });
  // Horse Guards (Kent and Vardy, 1750-59): wings round the parade, the clock tower over the arch
  s.at(-0.12709, 51.50478, 263);
  s.life(1750, 1759);
  block(k, 'lacquer', P, 26, 14, 18, 0, 0, { floors: 3, roof: 'hip', lite });
  k.box('lacquer', 0x2a2622, 5, 6, 18.4);
  for (const sx of [-1, 1]) block(k, 'lacquer', P, 18, 11, 14, sx * 22, 4, { floors: 2, roof: 'hip', lite });
  tower(k, { w: 6, h: 8, y: 14, mat: 'lacquer', col: P, clock: 4, lite });
  prism(k, 'lacquer', P, 2.4, 4, 0, 22, 0, 8);
  dome(k, 'copper', C.lead, 2.5, 3, 0, 26, 0, 10, 0.4);
}

function palaces(s: Sites): void {
  const { k, lite } = s;
  // St James's Palace (1531-36): the red-brick gatehouse with its octagonal turrets and clock, facing up St James's Street
  s.at(-0.1387, 51.50468, 0);
  s.life(1531, 1536);
  k.box('earth', C.brick, 15, 16, 10);
  k.box('stone', 0x2b2622, 4.5, 6, 10.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    prism(k, 'earth', C.brick, 2.2, 20, sx * 7.5, 0, sz * 5, 8);
    if (!lite) crenel(k, 'earth', C.brick, 4.4, 4.4, 20, sx * 7.5, sz * 5, 0.5, 0.8, 1.6);
  }
  if (!lite) crenel(k, 'earth', C.brick, 15, 10, 16, 0, 0, 0.5, 0.9, 1.8);
  clockFace(k, 1.8, 0, 12.5, 0, 5.15, 0);
  for (const [x, z, w, d] of [
    [0, 30, 50, 12],
    [-20, 14, 12, 22],
    [20, 14, 12, 22],
  ] as const) {
    k.box('earth', C.brick, w, 11, d, x, 0, z);
    roof(k, w > d ? { w: d + 0.4, d: w + 0.4, h: 3, y: 11, x, z, ry: Math.PI / 2, col: C.slate, hip: 3 } : { w: w + 0.4, d: d + 0.4, h: 3, y: 11, x, z, col: C.slate, hip: 3 });
    windows(k, w, d, 3.5, 2, 4, 1.3, 2.2, 4, [true, true, true, true], x, z);
  }
  // Kensington Palace (Wren for William and Mary, 1689-1702): red-brick ranges round its courts
  s.at(-0.18814, 51.50513, 0);
  s.life(1689, 1702);
  for (const [x, z, w, d, h] of [
    [-10, 40, 80, 16, 15], // the south front, the King's Gallery
    [30, 0, 16, 70, 15], // the east front
    [-30, 0, 14, 60, 13],
    [-5, -38, 60, 14, 13],
    [-5, 5, 14, 40, 13], // Clock Court's west side
  ] as const) block(k, 'earth', C.brick, w, h, d, x, z, { floors: 3, roof: 'hip', roofCol: C.slate, lite });
  tower(k, { w: 5, h: 4, y: 13, z: -38, x: -5, mat: 'plaster', col: C.white, clock: 2, lite });
  dome(k, 'copper', C.lead, 2.4, 3, -5, 17, -38, 10);
  // Buckingham House (1703-05): a brick house with its service wings, the core of Nash's palace from 1825
  s.at(-0.14248, 51.50087, 84);
  s.life(1702, 1705, { to: 1826, fall: 2 });
  block(k, 'earth', C.brick, 40, 18, 22, 0, 45, { floors: 3, roof: 'flat', lite });
  for (const sx of [-1, 1]) block(k, 'earth', C.brick, 12, 10, 40, sx * 30, 20, { floors: 2, roof: 'hip', roofCol: C.slate, lite });
}

function stMartin(s: Sites): void {
  const { k, lite } = s;
  // St Martin-in-the-Fields (James Gibbs, 1722-26): a temple portico to Trafalgar Square, the steeple over it
  s.at(-0.12667, 51.50883, 89);
  s.life(1722, 1725);
  k.box('lacquer', P, 24, 17, 42, 0, 0, -3);
  roof(k, { w: 25, d: 43, h: 5, y: 17, z: -3, col: C.lead, endMat: 'lacquer', endCol: P });
  windows(k, 24, 42, 4, 2, 6.5, 1.6, 4, 5, [false, false, true, true], 0, -3);
  portico(k, { n: 6, x0: -10, x1: 10, z: 24.5, y: 2, r: 0.85, h: 13, depth: -6.5, ped: 4.6, lite });
  k.box('lacquer', P, 26, 2, 8, 0, 0, 22);
  s.life(1724, 1726);
  const top = tower(k, { w: 7, h: 14, y: 17, z: 13, mat: 'lacquer', col: P, belfry: true, clock: 6, lite });
  prism(k, 'lacquer', P, 2.8, 7, 0, top, 13, 8);
  prism(k, 'lacquer', P, 2, 4, 0, top + 7, 13, 8);
  spire(k, 'lacquer', P, 1.7, 17, 0, top + 11, 13, 8);
}

function greenwich(s: Sites): void {
  const { k, lite } = s;
  const A = -0.00365;
  // the Queen's House (Inigo Jones, 1616-1635): the first classical house in England, white, on the axis of the park
  s.at(A, 51.48105, 0);
  s.life(1616, 1635);
  block(k, 'lacquer', C.white, 36, 13, 16, 0, -9, { floors: 2, roof: 'flat', lite });
  block(k, 'lacquer', C.white, 36, 13, 16, 0, 9, { floors: 2, roof: 'flat', lite });
  k.box('lacquer', C.white, 12, 13, 4);
  // the colonnades to the wings (1807-11)
  s.life(1807, 1811);
  for (const sx of [-1, 1]) {
    k.box('lacquer', C.white, 70, 5, 4, sx * 55, 0, 0);
    if (!lite) for (let i = 0; i < 14; i++) k.cyl('lacquer', C.white, 0.3, 0.35, 4.4, sx * (22 + i * 5), 0, -2.3, 8);
  }
  // the Royal Hospital for Seamen (Wren, 1696-1712; the Queen Mary court and its dome finished 1751), on the river
  const dx = (m: number) => m / 69400;
  for (const [x, lat, a, b] of [
    [-62, 51.4837, 1664, 1669], // King Charles
    [62, 51.4837, 1699, 1728], // Queen Anne
    [-62, 51.48215, 1698, 1707], // King William
    [62, 51.48215, 1735, 1751], // Queen Mary
  ] as const) {
    s.at(A + dx(x), lat, 0);
    s.life(a, b);
    block(k, 'lacquer', P, 24, 17, 80, Math.sign(x) * 8, 0, { floors: 3, roof: 'hip', roofCol: C.slate, lite });
    block(k, 'lacquer', P, 14, 15, 60, Math.sign(x) * 30, 0, { floors: 3, roof: 'hip', roofCol: C.slate, lite });
    if (lat < 51.483) {
      // the twin domes over the Painted Hall and the Chapel, and the colonnades along the inner sides
      s.life(b - 6, b, {}, 0);
      k.box('lacquer', P, 14, 20, 14, -Math.sign(x) * 3, 0, -38);
      k.cyl('lacquer', P, 6.4, 6.4, 10, -Math.sign(x) * 3, 20, -38, 16);
      if (!lite) for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2;
        k.cyl('lacquer', P, 0.4, 0.45, 9, -Math.sign(x) * 3 + Math.cos(t) * 7.2, 20, -38 + Math.sin(t) * 7.2, 8);
      }
      dome(k, 'copper', C.lead, 6.6, 7, -Math.sign(x) * 3, 30, -38, 16, 1.4);
      k.cyl('lacquer', P, 1.6, 1.6, 6, -Math.sign(x) * 3, 36.5, -38, 8);
      spire(k, 'metal', C.gold, 0.9, 6, -Math.sign(x) * 3, 42.5, -38, 8);
      k.box('lacquer', P, 5, 9, 90, -Math.sign(x) * 7, 0, 10);
      if (!lite) for (let i = 0; i < 24; i++) k.cyl('lacquer', P, 0.45, 0.5, 8.2, -Math.sign(x) * 10, 0, -32 + i * 3.8, 8);
    }
  }
  // the Royal Observatory: Wren's Flamsteed House (1675-76) on the hill, its red time ball (1833)
  s.at(-0.00198, 51.47795, 0);
  s.life(1675, 1676);
  block(k, 'earth', C.brick, 22, 10, 14, 0, 4, { floors: 2, roof: 'flat', lite });
  k.box('earth', C.brick, 14, 15, 10, 0, 0, -6);
  for (const sx of [-1, 1]) {
    prism(k, 'earth', C.brick, 2.2, 15, sx * 7.5, 0, -10, 8);
    dome(k, 'copper', C.lead, 2.3, 2.2, sx * 7.5, 15, -10, 8);
  }
  s.life(1832, 1833, {}, 15);
  k.box('metal', C.iron, 0.3, 4, 0.3, 0, 15, -6);
  k.cyl('lantern', 0xc83a2a, 1, 1, 1.6, 0, 17.5, -6, 12);
}

function cityGeorgian(s: Sites): void {
  const { k, lite } = s;
  // the Mansion House (George Dance, 1739-52): the Lord Mayor's house, its portico to Bank junction
  s.at(-0.08949, 51.51298, 60);
  s.life(1739, 1752);
  block(k, 'lacquer', P, 50, 22, 60, 0, 0, { floors: 4, roof: 'hip', roofCol: C.lead, lite });
  portico(k, { n: 6, x0: -11, x1: 11, z: -35, y: 6, r: 0.9, h: 13, depth: 5, ped: 5, lite });
  k.box('lacquer', P, 28, 6, 7, 0, 0, -33);
  // the Bank of England: Sampson's first building (1734), then Soane's windowless curtain wall round the whole site (1788-1833); rebuilt from 1925
  s.at(-0.08855, 51.51419, 57);
  s.life(1732, 1734, { to: 1795, fall: 2 });
  block(k, 'lacquer', P, 30, 14, 20, -30, 0, { floors: 3, roof: 'hip', lite });
  s.life(1788, 1833, { to: 1925, fall: 10 });
  const W = 110, D = 120;
  for (const [x, z, w, d] of [
    [0, -D / 2, W, 3],
    [0, D / 2, W, 3],
    [-W / 2, 0, 3, D],
    [W / 2, 0, 3, D],
  ] as const) {
    k.box('lacquer', P, w, 9.5, d, x, 0, z);
    k.box('lacquer', P, w + 1, 1, d + 1, x, 8.5, z);
  }
  // the Tivoli Corner and the banking halls' lanterns behind the wall
  k.cyl('lacquer', P, 9, 9, 11, -W / 2 + 4, 0, -D / 2 + 4, 16);
  for (const [x, z] of [[-20, -20], [15, -10], [-5, 25], [25, 30]] as const) {
    k.box('lacquer', P, 20, 12, 20, x, 0, z);
    dome(k, 'lacquer', P, 7, 3.5, x, 12, z, 16, 2);
    k.cyl('glow', C.win, 2, 2, 1.5, x, 15, z, 12);
  }
  // Somerset House (William Chambers, 1776-96): the quadrangle, the Strand block, the river front on its arcaded terrace
  s.at(-0.11753, 51.51084, 200);
  s.life(1776, 1796);
  courtyard(s, 100, 104, 16, 20, 'lacquer', P, C.slate);
  k.box('lacquer', P, 200, 12, 14, 0, 0, -62);
  block(k, 'lacquer', P, 200, 14, 14, 0, -62, { y: 12, floors: 3, roof: 'hip', roofCol: C.slate, lite });
  for (let i = 0; i < (lite ? 0 : 20); i++) k.box('stone', 0x2a2622, 5, 6, 0.4, -95 + i * 10, 2, -69.1);
  dome(k, 'copper', C.lead, 5, 4, 0, 26, -62, 12, 1);
  portico(k, { n: 4, x0: -6, x1: 6, z: -70, y: 26, r: 0.5, h: 0.1, depth: 1, ped: 0, lite });
}

function stoneBridges(s: Sites): void {
  const { k, lite } = s;
  // Westminster Bridge (Labelye, 1739-50): fifteen semicircular arches of Portland stone, half-domed alcoves over the piers; replaced 1854-62
  s.at(-0.122, 51.5009, 91.3);
  const ws = [15, 16, 17, 18, 19, 20, 21, 23, 21, 20, 19, 18, 17, 16, 15];
  const wr = ws.map((x) => x / 2);
  s.life(1739, 1750, { to: 1859, fall: 3 });
  const L = archBridge(k, { spans: ws, piers: 4.6, abut: 15, rise: wr, spring: 1.4, deck: 14.5, foot: -1.5, W: 13, mat: 'lacquer', col: C.portlandOld });
  for (const sx of [-1, 1]) k.box('lacquer', C.portlandOld, 0.7, 1.3, L, sx * 6.2, 14.5);
  for (const p of pierCentres(ws, 4.6, 15)) {
    for (const sx of [-1, 1]) {
      slab(k, 'lacquer', C.portlandOld, [[sx * 6.5, p.z - 2.3], [sx * 9.5, p.z], [sx * 6.5, p.z + 2.3]], -1.5, 12);
      if (!lite) {
        k.cyl('lacquer', C.portlandOld, 1.6, 1.6, 3, sx * 5.8, 14.5, p.z, 10);
        dome(k, 'lacquer', C.portlandOld, 1.6, 1.4, sx * 5.8, 17.5, p.z, 10);
        k.cyl('lantern', 0xfff4dc, 0.25, 0.25, 0.7, sx * 6.2, 16.2, p.z + 2.6, 6);
      }
    }
  }
  // Blackfriars Bridge (Robert Mylne, 1760-69): nine elliptical arches, pairs of Ionic columns on the piers; replaced 1864-69
  s.at(-0.10438, 51.50981, 0.5, 0, 10);
  const bs = [21, 24, 27, 29, 30, 29, 27, 24, 21];
  s.life(1760, 1769, { to: 1864, fall: 2 });
  const L2 = archBridge(k, { spans: bs, piers: 6, abut: 10, rise: bs.map((x) => x * 0.32), spring: 2.5, deck: 14, foot: -1.5, W: 13, mat: 'lacquer', col: C.portlandOld });
  for (const sx of [-1, 1]) k.box('lacquer', C.portlandOld, 0.7, 1.3, L2, sx * 6.2, 14);
  for (const p of pierCentres(bs, 6, 10))
    for (const sx of [-1, 1]) {
      slab(k, 'lacquer', C.portlandOld, [[sx * 6.5, p.z - 3], [sx * 9.5, p.z], [sx * 6.5, p.z + 3]], -1.5, 6.5);
      if (!lite) for (const dz of [-1.4, 1.4]) k.cyl('lacquer', C.portlandOld, 0.5, 0.55, 7, sx * 7.2, 6.5, p.z + dz, 8);
    }
}

export function buildStuart(s: Sites): void {
  stPauls(s);
  monument(s);
  wrenChurches(s);
  theatres(s);
  royalExchange(s);
  whitehall(s);
  palaces(s);
  stMartin(s);
  greenwich(s);
  cityGeorgian(s);
  stoneBridges(s);
}

/** Ground the Tudor to Georgian landmarks hold. */
export const STUART_RESERVED: Reserved[] = [
  [-0.08596, 51.51013, 9, 1671, null], // the Monument
  [-0.0938, 51.50755, 14, 1587, 1606], // the Rose
  [-0.09435, 51.50695, 19, 1599, 1644], // the Globe
  [-0.08717, 51.51363, 48, 1566, null], // the Royal Exchange
  [-0.1247, 51.5043, 75, 1530, 1700], // Whitehall Palace
  [-0.12632, 51.50412, 9, 1531, 1759], // the Holbein Gate
  [-0.12592, 51.50457, 22, 1619, null], // the Banqueting House
  [-0.12709, 51.50478, 36, 1750, null], // Horse Guards
  [-0.1387, 51.5048, 40, 1531, null], // St James's Palace
  [-0.18814, 51.50513, 70, 1689, null], // Kensington Palace
  [-0.12667, 51.50883, 28, 1722, null], // St Martin-in-the-Fields
  [-0.00365, 51.48105, 95, 1616, null], // the Queen's House and its wings
  [-0.00365, 51.4829, 120, 1664, null], // the Royal Hospital, Greenwich
  [-0.00198, 51.47795, 22, 1675, null], // the Royal Observatory
  [-0.08949, 51.51298, 42, 1739, null], // the Mansion House
  [-0.08855, 51.51419, 85, 1732, null], // the Bank of England
  [-0.11753, 51.51084, 90, 1776, null], // Somerset House
];
