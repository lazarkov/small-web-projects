import { Matrix4, Vector3 } from 'three';

import type { Reserved } from '../../city/config';
import type { Kit } from '../../city/layers/old-kit';
import {
  C,
  Sites,
  archBridge,
  block,
  chain,
  clockFace,
  crenel,
  dome,
  lathe,
  pierCentres,
  portico,
  prism,
  roof,
  rose,
  scaffold,
  slab,
  spire,
  tower,
  vault,
  windows,
  type C3,
} from './landmarks-early-kit';

/**
 * Regency and Victorian London (1800-1900): Rennie's London Bridge (1831),
 * the iron Westminster (1862) and Blackfriars (1869) bridges, Buckingham
 * Palace and the Marble Arch, the British Museum, the National Gallery and
 * Nelson's Column, the Houses of Parliament with Big Ben and the Victoria
 * Tower (1840-70), the Crystal Palace in Hyde Park (1851) and at Sydenham
 * (1854, burned 1936), the Royal Albert Hall, the Albert Memorial and the
 * Natural History Museum, St Pancras and King's Cross, the markets (Covent
 * Garden, Smithfield, Billingsgate, Leadenhall), the Tower's Waterloo Block
 * and Tower Bridge (1886-94).
 */

const P = C.portland;
/** Anston limestone of the Houses of Parliament. */
const ANSTON = 0xe2d2a8;

function rennieBridge(s: Sites): void {
  const { k, lite } = s;
  // John Rennie's London Bridge (1824-31): five granite elliptical arches, 30 m upstream of the old bridge; taken down 1968-72 and sold to Arizona
  s.at(-0.08768, 51.50802, 12.5, 0, 10);
  const sp = [39.6, 42.7, 46.3, 42.7, 39.6];
  s.life(1824, 1831.6, { to: 1968, fall: 4 });
  const L = archBridge(k, { spans: sp, piers: 7, abut: 22, rise: sp.map((x) => x * 0.27), spring: 2.5, deck: 15.5, foot: -1.5, W: 16, mat: 'stone', col: C.granite });
  for (const sx of [-1, 1]) {
    k.box('stone', C.granite, 0.8, 1.3, L, sx * 7.6, 15.5);
    if (!lite) for (let i = 0; i < 9; i++) {
      const z = -L / 2 + 16 + i * ((L - 32) / 8);
      k.cyl('metal', C.iron, 0.12, 0.15, 4, sx * 7.6, 16.8, z, 6);
      k.cyl('lantern', 0xfff4dc, 0.3, 0.3, 0.8, sx * 7.6, 20.6, z, 6);
    }
  }
  for (const p of pierCentres(sp, 7, 22))
    for (const sx of [-1, 1]) slab(k, 'stone', C.granite, [[sx * 8, p.z - 3.5], [sx * 11.5, p.z], [sx * 8, p.z + 3.5]], -1.5, 4);
}

/** An iron arch bridge: granite piers with cutwaters, cast-iron arch ribs and fascias, a deck with parapets and lamps. */
function ironBridge(k: Kit, sp: number[], pier: number, abut: number, deck: number, W: number, iron: C3, lite: boolean, rise = 0.17): number {
  const ribs = lite ? [-W / 2 + 0.6, W / 2 - 0.6] : [-W / 2 + 0.6, -W / 4, 0, W / 4, W / 2 - 0.6];
  let L = 0;
  for (const x of ribs) {
    k.push(new Matrix4().makeTranslation(x, 0, 0));
    L = archBridge(k, { spans: sp, piers: pier, abut, rise: sp.map((v) => v * rise), spring: 1.5, deck, foot: 2, W: Math.abs(x) > W / 2 - 1 ? 0.8 : 0.5, mat: 'plaster', col: iron });
    k.pop();
  }
  // granite piers and abutments up to the springing, with pointed cutwaters
  for (const p of pierCentres(sp, pier, abut)) {
    k.box('stone', C.granite, W + 1, 6.5, p.w, 0, -1.5, p.z);
    for (const sx of [-1, 1]) slab(k, 'stone', C.granite, [[sx * (W / 2 + 0.5), p.z - p.w / 2], [sx * (W / 2 + 4), p.z], [sx * (W / 2 + 0.5), p.z + p.w / 2]], -1.5, 5);
  }
  for (const e of [-1, 1]) k.box('stone', C.granite, W + 1, deck + 1.5, abut, 0, -1.5, e * (L / 2 - abut / 2));
  k.box('stone', 0x6f6d68, W, 1, L, 0, deck - 1);
  for (const sx of [-1, 1]) {
    k.box('plaster', iron, 0.4, 1.2, L, sx * (W / 2 - 0.2), deck);
    if (!lite)
      for (const p of pierCentres(sp, pier, abut)) {
        k.cyl('plaster', iron, 0.15, 0.2, 5, sx * (W / 2 - 0.4), deck, p.z, 6);
        for (const dz of [-0.8, 0, 0.8]) k.cyl('lantern', 0xfff4dc, 0.28, 0.28, 0.7, sx * (W / 2 - 0.4), deck + 5, p.z + dz, 6);
      }
  }
  return L;
}

function ironBridges(s: Sites): void {
  const { k, lite } = s;
  // Westminster Bridge (Thomas Page, 1854-62): seven elliptical cast-iron arches, painted green like the Commons' benches
  s.at(-0.12178, 51.50088, 91.3);
  s.life(1854, 1862.4);
  ironBridge(k, [28, 31, 34, 37, 34, 31, 28], 4.5, 4, 11, 26, 0x4c7a5e, lite);
  // Blackfriars Bridge (Joseph Cubitt, 1864-69): five wrought-iron arches, red and white, on piers with red granite columns
  s.at(-0.10438, 51.50981, 0.5, 0, 10);
  s.life(1864, 1869.85);
  const L = ironBridge(k, [47, 53, 56, 53, 47], 5.5, 3, 12.5, 24, 0x9b3127, lite, 0.14);
  for (const p of pierCentres([47, 53, 56, 53, 47], 5.5, 3))
    for (const sx of [-1, 1]) {
      k.cyl('stone', 0x8e4a40, 1.1, 1.2, 6, sx * 14.5, 4, p.z, 10);
      k.box('stone', C.granite, 3.6, 2.5, 3.6, sx * 14.5, 10, p.z);
    }
  void L;
}

function parliament(s: Sites): void {
  const { k, lite } = s;
  // The Houses of Parliament (Charles Barry and A. W. N. Pugin, 1840-70), on the axis 10 degrees: local -z north, +x the river
  s.at(-0.12458, 51.49932, 10);
  const range = (x: number, z: number, w: number, d: number, h: number, a: number, b: number, o: { pin?: boolean; roofH?: number } = {}) => {
    s.life(a, b);
    k.box('lacquer', ANSTON, w, h, d, x, 0, z);
    const rh = o.roofH ?? Math.min(w, d) * 0.45;
    roof(k, w > d ? { w: d + 0.4, d: w + 0.4, h: rh, y: h, x, z, ry: Math.PI / 2, hip: 1, col: 0x5b6066 } : { w: w + 0.4, d: d + 0.4, h: rh, y: h, x, z, hip: 1, col: 0x5b6066 });
    if (!lite || w > 40 || d > 40) windows(k, w, d, 3, Math.max(1, Math.round(h / 5.5)), 5.5, 1.5, 2.8, 3.6, [true, true, true, true], x, z);
    if (o.pin && !lite) {
      // buttresses topped with pinnacles all along
      const long = Math.max(w, d), n = Math.floor(long / 6);
      for (let i = 0; i <= n; i++) {
        const t = -long / 2 + (long * i) / n;
        for (const sd of [-1, 1]) {
          const px = w > d ? x + t : x + (sd * w) / 2;
          const pz = w > d ? z + (sd * d) / 2 : z + t;
          k.box('lacquer', ANSTON, 1, h + 1, 1, px, 0, pz);
          spire(k, 'lacquer', ANSTON, 0.55, 3.2, px, h + 1, pz, 4);
        }
      }
    }
  };
  // the river front (1840-47): 266 m of Perpendicular Gothic, with its end and centre pavilions
  range(45, -10, 15, 262, 21, 1840, 1847, { pin: true, roofH: 6 });
  for (const z of [-138, -66, 0, 66, 118]) range(48, z, 21, 14, 25, 1840, 1847, { roofH: 7 });
  // the north (Speaker's House) and south (Lords) ends, the west front to Old Palace Yard
  range(10, -141, 60, 16, 21, 1843, 1858, { pin: true });
  range(0, 114, 72, 14, 21, 1840, 1852, { pin: true });
  range(-40, 55, 14, 104, 21, 1840, 1860, { pin: true });
  // the spine: the Lords' chamber, the central lobby, the Commons' chamber; the cross ranges between the courtyards
  range(-2, -5, 22, 200, 25, 1840, 1852, { pin: true, roofH: 9 });
  for (const z of [-100, -55, 40, 80]) range(20, z, 34, 12, 20, 1840, 1855);
  range(-24, 12, 26, 12, 20, 1840, 1852);
  // St Stephen's Hall, from Westminster Hall's south end to the central lobby
  range(-28, -8, 30, 14, 24, 1840, 1852, { pin: true, roofH: 8 });
  // the Central Tower (1844-53) over the lobby: an octagonal lantern and spire, 91 m
  s.life(1844, 1853, {}, 25);
  prism(k, 'lacquer', ANSTON, 7, 28, -2, 25, -5, 8);
  if (!lite) windows(k, 10, 10, 38, 1, 0, 1.4, 8, 3.4, [true, true, true, true], -2, -5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    spire(k, 'lacquer', ANSTON, 0.6, 7, -2 + Math.cos(a) * 7.1, 53, -5 + Math.sin(a) * 7.1, 4);
  }
  spire(k, 'lacquer', ANSTON, 5.2, 38, -2, 53, -5, 8);
  s.life(1844, 1853.2, { to: 1853.4, fall: 0.2 }, 25);
  if (!lite) scaffold(k, 20, 20, 32, -2, -5);

  // the Elizabeth Tower, Big Ben (1843-59): the shaft, the clock stage with its four 7 m dials, the belfry, the iron spire
  s.at(-0.12457, 51.5007, 10);
  const T = 12;
  s.life(1843, 1856);
  k.box('lacquer', ANSTON, T, 55, T);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('lacquer', ANSTON, 1.3, 55, 1.3, sx * 6.2, 0, sz * 6.2);
  if (!lite) windows(k, T, T, 4, 9, 5.6, 1.2, 3, 3.2, [true, true, true, true]);
  s.life(1855, 1858, {}, 55);
  k.box('lacquer', ANSTON, 13.4, 9, 13.4, 0, 55);
  for (let i = 0; i < 4; i++) clockFace(k, 3.5, 0, 60, 0, 6.8, (i * Math.PI) / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(k, 'lacquer', ANSTON, 0.8, 5, sx * 6.4, 64, sz * 6.4, 4);
  k.box('lacquer', ANSTON, 12, 9, 12, 0, 64);
  windows(k, 12, 12, 66, 1, 0, 2.2, 5, 3.4, [true, true, true, true]);
  k.box('metal', C.gold, 12.8, 1.2, 12.8, 0, 73);
  spire(k, 'metal', 0x4c5258, 6.4, 16, 0, 74.2, 0, 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(k, 'metal', C.gold, 0.5, 7, sx * 4.6, 74.2, sz * 4.6, 4);
  k.box('metal', C.gold, 1.4, 3, 1.4, 0, 86);
  spire(k, 'metal', C.gold, 0.7, 7.5, 0, 89, 0, 4);
  s.life(1843, 1858.2, { to: 1858.5, fall: 0.2 });
  if (!lite) scaffold(k, 13.5, 13.5, 76, 0, 0, 3);

  // the Victoria Tower (1843-60), 98.5 m, the Sovereign's Entrance under it
  s.at(-0.12536, 51.49833, 10);
  s.life(1843, 1860);
  k.box('lacquer', ANSTON, 23, 86, 23);
  k.box('lacquer', 0x2e2a25, 9, 15, 23.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    prism(k, 'lacquer', ANSTON, 2.4, 92, sx * 11, 0, sz * 11, 8);
    spire(k, 'metal', C.gold, 2.2, 6.5, sx * 11, 92, sz * 11, 8);
  }
  if (!lite) windows(k, 23, 23, 20, 7, 9, 2.4, 5, 4.4, [true, true, true, true]);
  if (!lite) crenel(k, 'lacquer', ANSTON, 23, 23, 86, 0, 0, 0.6, 1.6, 2.2);
  roof(k, { w: 22, d: 22, h: 4, y: 86, hip: 11, col: 0x4c5258 });
  k.box('metal', C.iron, 0.4, 14, 0.4, 0, 90);
  s.life(1843, 1860.2, { to: 1860.5, fall: 0.2 });
  if (!lite) scaffold(k, 24, 24, 90, 0, 0, 4);
}

function buckingham(s: Sites): void {
  const { k, lite } = s;
  const BATH = 0xdccfaf;
  s.at(-0.14248, 51.50087, 84);
  // Nash's palace for George IV (1825-37): the garden front with its bow, the wings round the forecourt
  s.life(1825, 1837);
  block(k, 'lacquer', BATH, 120, 22, 22, 0, 52, { floors: 3, roof: 'flat', lite });
  k.cyl('lacquer', BATH, 12, 12, 24, 0, 0, 63, 16);
  dome(k, 'copper', C.lead, 12.2, 4, 0, 24, 63, 16);
  for (const sx of [-1, 1]) block(k, 'lacquer', BATH, 18, 21, 90, sx * 50, 0, { floors: 3, roof: 'flat', lite });
  // the Marble Arch, its gateway (1827-33), moved to Cumberland Gate in 1850-51
  marbleArch(s, 1827, 1833, 1850);
  s.at(-0.14248, 51.50087, 84);
  // Blore's east front closing the quadrangle (1847-50), refaced in Portland stone by Aston Webb (1913) - its balcony to the Mall
  s.life(1847, 1850, { to: 1913, fall: 0.5 });
  block(k, 'lacquer', 0xc9bea6, 110, 24, 15, 0, -52, { floors: 4, roof: 'flat', lite });
  s.life(1912.5, 1913);
  block(k, 'lacquer', P, 111, 24.2, 15.4, 0, -52, { floors: 4, roof: 'flat', lite });
  portico(k, { n: 6, x0: -10, x1: 10, z: -60.5, y: 6, r: 0.7, h: 12, depth: 1.5, ped: 4, lite });
  // the ballroom wing (1853-55)
  s.life(1853, 1855);
  block(k, 'lacquer', BATH, 36, 22, 44, 78, 30, { floors: 3, roof: 'flat', lite });
  s.at(-0.15887, 51.5131, 90);
  marbleArch(s, 1850, 1851, null);
}

function marbleArch(s: Sites, a: number, b: number, to: number | null): void {
  const { k } = s;
  if (to !== null) s.at(-0.14248, 51.50087, 84, 0, -82);
  s.life(a, b, { to, fall: 0.5 });
  k.box('lacquer', C.white, 18, 14, 8);
  k.box('stone', 0x2b2622, 5, 8.5, 8.3);
  for (const sx of [-1, 1]) k.box('stone', 0x2b2622, 2.4, 5.5, 8.3, sx * 6, 0, 0);
  for (const sx of [-1, 1]) for (const i of [0.5, 3.5]) k.cyl('lacquer', C.white, 0.5, 0.55, 10, sx * (3 + i), 0.6, -4.3, 10);
  k.box('lacquer', C.white, 18.6, 2.4, 8.6, 0, 14);
}

function museums(s: Sites): void {
  const { k, lite } = s;
  // the British Museum (Robert Smirke, 1823-52): the Ionic colonnade and portico, the quadrangle; the Round Reading Room (1857)
  s.at(-0.12711, 51.51937, 160, 0, -25);
  s.life(1823, 1847);
  for (const [x, z, w, d] of [
    [0, -45, 90, 18],
    [0, 52, 110, 18],
    [-50, 3, 18, 108],
    [50, 3, 18, 108],
    [-48, -60, 22, 34],
    [48, -60, 22, 34],
  ] as const) block(k, 'lacquer', P, w, 21, d, x, z, { floors: 2, roof: 'hip', roofCol: C.slate, lite });
  s.life(1842, 1852);
  portico(k, { n: lite ? 6 : 16, x0: -36, x1: 36, z: -60, y: 3, r: 0.85, h: 14, depth: 6, ped: 0, lite });
  portico(k, { n: 8, x0: -13, x1: 13, z: -66, y: 3, r: 0.9, h: 14, depth: 10, ped: 6, lite });
  k.box('lacquer', P, 80, 3, 14, 0, 0, -60);
  s.life(1854, 1857);
  k.cyl('lacquer', P, 22, 22, 14, 0, 0, 3, 24);
  dome(k, 'copper', 0x8a9298, 22, 16, 0, 14, 3, 24, 4);
  k.cyl('glow', C.win, 4, 4, 1.5, 0, 29.4, 3, 12);
  // the National Gallery (William Wilkins, 1832-38) over Trafalgar Square, and Nelson's Column (1840-43; Landseer's lions 1867)
  s.at(-0.1283, 51.5089, 180);
  s.life(1832, 1838);
  block(k, 'lacquer', P, 140, 15, 24, 0, 0, { floors: 2, roof: 'flat', lite });
  portico(k, { n: 8, x0: -11, x1: 11, z: -18, y: 3, r: 0.75, h: 10.5, depth: 6, ped: 3.6, lite });
  k.cyl('lacquer', P, 6, 6, 4, 0, 15, 4, 16);
  dome(k, 'copper', C.lead, 6.2, 5, 0, 19, 4, 16, 1);
  for (const sx of [-1, 1]) {
    k.cyl('lacquer', P, 2.4, 2.4, 3, sx * 40, 15, 0, 10);
    dome(k, 'copper', C.lead, 2.5, 2.4, sx * 40, 18, 0, 10);
  }
  s.at(-0.12793, 51.50776, 0);
  s.life(1840, 1843);
  k.box('stone', C.granite, 15, 1.6, 15);
  k.box('stone', C.granite, 7, 9, 7, 0, 1.6);
  k.box('metal', 0x5f5a49, 7.3, 0.8, 7.3, 0, 8.5);
  k.cyl('stone', 0xcdc7bb, 1.35, 1.55, 33, 0, 10.6, 0, lite ? 12 : 20);
  k.box('metal', 0x5f5a49, 3.6, 3.2, 3.6, 0, 43.6);
  k.cyl('stone', 0xcdc7bb, 0.6, 0.8, 4.4, 0, 46.8, 0, 8);
  k.cyl('stone', 0xcdc7bb, 0.4, 0.4, 0.8, 0, 51.2, 0, 8);
  s.life(1866, 1867);
  for (const [x, z] of [[-6.5, 0], [6.5, 0], [0, -6.5], [0, 6.5]] as const) {
    k.box('metal', 0x4a4638, Math.abs(x) > 0 ? 2.2 : 6, 2.2, Math.abs(x) > 0 ? 6 : 2.2, x, 1.6, z);
    k.box('metal', 0x4a4638, 1.6, 1.6, 1.6, x * 1.12, 3.8, z * 1.12);
  }
  // South Kensington: the Royal Albert Hall (1867-71), the Albert Memorial (1872-76), the Natural History Museum (1873-81)
  s.at(-0.1774, 51.50101, 0);
  s.life(1867, 1871);
  lathe(k, 'earth', 0xa4543e, [[36, 0], [36, 24]], 40, 0, 0, 0, 1, 1.15, false);
  lathe(k, 'stone', 0xd8c39c, [[36.3, 21], [36.3, 24], [36.8, 24], [36.8, 25.5]], 40, 0, 0, 0, 1, 1.15, false);
  lathe(k, 'tile', 0x8c969c, [[36, 25.5], [30, 31], [20, 36], [8, 39]], 40, 0, 0, 0, 1, 1.15, true);
  lathe(k, 'glow', C.win, [[8, 39], [8, 41], [0.1, 41]], 20, 0, 0, 0, 1, 1.15, false);
  if (!lite) windows(k, 52, 60, 6, 3, 6, 1.8, 3, 6, [true, true, true, true]);
  for (const [x, z, w, d] of [[0, -44, 16, 10], [0, 45, 22, 12], [-38, 0, 10, 14], [38, 0, 10, 14]] as const) {
    k.box('earth', 0xa4543e, w, 18, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 3, y: 18, x, z, ry: Math.PI / 2, col: C.slate } : { w, d, h: 3, y: 18, x, z, col: C.slate });
  }
  s.at(-0.17771, 51.50236, 0);
  s.life(1872, 1876);
  k.box('stone', C.granite, 40, 2.6, 40);
  k.box('stone', C.granite, 18, 2, 18, 0, 2.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box('lacquer', 0xe7dfd0, 1.8, 13, 1.8, sx * 6, 4.6, sz * 6);
    spire(k, 'metal', C.gold, 0.9, 7, sx * 6, 17.6, sz * 6, 4);
  }
  for (let i = 0; i < 4; i++) {
    k.push(new Matrix4().makeRotationY((i * Math.PI) / 2));
    roof(k, { w: 12, d: 2, h: 6, y: 15, z: -6, col: C.gold, mat: 'metal' });
    k.pop();
  }
  k.box('lacquer', 0xe7dfd0, 12.4, 10.4, 12.4, 0, 15);
  k.box('metal', C.gold, 2.4, 4.4, 2.4, 0, 6.6);
  spire(k, 'metal', 0x3f4548, 6, 24, 0, 25.4, 0, 8);
  k.box('metal', C.gold, 0.4, 4, 0.4, 0, 49.4);
  s.at(-0.17621, 51.49648, 0);
  s.life(1873, 1881);
  const TC = 0xcfb98f;
  block(k, 'stone', TC, 200, 18, 20, 0, -38, { floors: 3, roof: 'hip', roofCol: C.slate, lite });
  for (const sx of [-1, 1]) {
    tower(k, { w: 9, h: 50, x: sx * 12, z: -44, mat: 'stone', col: TC, belfry: true, spire: 9, spireMat: 'tile', spireCol: C.slate, spireSides: 4, lite });
    tower(k, { w: 12, h: 26, x: sx * 96, z: -40, mat: 'stone', col: TC, spire: 8, spireMat: 'tile', spireCol: C.slate, spireSides: 4, lite });
  }
  k.box('stone', TC, 20, 22, 10, 0, 0, -48);
  block(k, 'stone', TC, 44, 24, 70, 0, 8, { floors: 2, roof: 'hip', roofCol: C.slate, lite });
  for (const sx of [-1, 1]) block(k, 'stone', TC, 70, 14, 60, sx * 62, 4, { floors: 2, roof: 'hip', roofCol: C.slate, lite });
}

function crystalPalaces(s: Sites): void {
  const { k, lite } = s;
  const GL = 0xb9ccd6;
  const FR = 0xf3f1ea;
  // Paxton's Crystal Palace in Hyde Park for the Great Exhibition (built Aug 1850 - Jan 1851, open May - Oct 1851, taken down 1852)
  s.at(-0.169, 51.5025, 90);
  s.life(1850.6, 1851.05, { to: 1852.1, fall: 0.4 });
  k.box('plaster', GL, 124, 7.4, 564);
  k.box('plaster', GL, 96, 7.4, 564, 0, 7.4);
  k.box('plaster', GL, 48, 7.4, 564, 0, 14.8);
  vault(k, 'plaster', GL, 11, 126, 0, 22.2, 0, 'x', 1, lite ? 10 : 16);
  for (const [w, y] of [[124, 7.2], [96, 14.6], [48, 22]] as const) k.box('plaster', FR, w + 0.4, 0.4, 564.4, 0, y);
  if (!lite) for (let i = 0; i <= 47; i++) k.box('plaster', FR, 124.2, 7.4, 0.3, 0, 0, -282 + i * 12);
  // re-erected, larger, on Sydenham Hill (1852-54): a vaulted nave, three transepts, Brunel's water towers (1856); burned on 30 November 1936
  s.at(-0.0758, 51.4224, 20);
  const fire = { to: 1936.92, fall: 0.06, burn: 1 as const };
  s.life(1852.4, 1854.45, fire);
  k.box('plaster', GL, 95, 8, 490);
  k.box('plaster', GL, 72, 9, 490, 0, 8);
  k.box('plaster', GL, 22, 8, 490, 0, 17);
  vault(k, 'plaster', GL, 11, 490, 0, 25, 0, 'z', 0.9, lite ? 10 : 16);
  vault(k, 'plaster', GL, 18, 110, 0, 25, 0, 'x', 1.5, lite ? 12 : 18);
  for (const z of [-180, 180]) vault(k, 'plaster', GL, 11, 100, 0, 25, z, 'x', 1, lite ? 10 : 14);
  for (const [w, y] of [[95, 7.8], [72, 16.8], [22, 24.8]] as const) k.box('plaster', FR, w + 0.4, 0.4, 490.4, 0, y);
  if (!lite) for (let i = 0; i <= 40; i++) k.box('plaster', FR, 95.2, 8, 0.3, 0, 0, -245 + i * 12.25);
  // the terraces below it, which are still there
  s.life(1852, 1854);
  k.box('stone', 0xc7bda8, 140, 1.2, 520, 30, -1.2, 0);
  s.life(1854, 1856, { to: 1941.3, fall: 0.3 });
  for (const z of [-275, 275]) {
    k.box('plaster', 0x8a979c, 14, 74, 14, 0, 0, z);
    k.cyl('metal', C.iron, 7.6, 7.6, 10, 0, 74, z, 16);
    if (!lite) windows(k, 14, 14, 4, 12, 6, 2, 3, 4.6, [true, true, true, true], 0, z);
  }
}

function stations(s: Sites): void {
  const { k, lite } = s;
  // St Pancras: Barlow's train shed (1868), the widest single span in the world, and Scott's Midland Grand Hotel (1868-76) with its clock tower
  s.at(-0.12585, 51.52997, 166, 0, -10);
  const RB = 0xa5503c;
  s.life(1866, 1868);
  vault(k, 'plaster', 0x9fb2ba, 36.5, 210, 0, 6, 125, 'z', 0.68, lite ? 12 : 20);
  k.box('earth', RB, 75, 6, 210, 0, 0, 125);
  s.life(1868, 1876);
  for (const [x, z, w, d] of [[5, 0, 150, 22], [72, 30, 18, 60]] as const) {
    k.box('earth', RB, w, 24, d, x, 0, z);
    roof(k, w > d ? { w: d + 0.6, d: w + 0.6, h: 10, y: 24, x, z, ry: Math.PI / 2, hip: 2, col: C.slate } : { w: w + 0.6, d: d + 0.6, h: 10, y: 24, x, z, hip: 2, col: C.slate });
    windows(k, w, d, 3, 5, 4.6, 1.4, 2.6, 3.6, [true, true, true, true], x, z);
  }
  tower(k, { w: 11, h: 52, x: -64, z: -4, mat: 'earth', col: RB, clock: 44, lite });
  spire(k, 'tile', C.slate, 5.8, 22, -64, 52, -4, 4);
  spire(k, 'metal', C.gold, 0.4, 8, -64, 74, -4, 4);
  tower(k, { w: 10, h: 46, x: 62, z: -4, mat: 'earth', col: RB, lite });
  spire(k, 'tile', C.slate, 5.2, 20, 62, 46, -4, 4);
  // King's Cross (Lewis Cubitt, 1851-52): two arched train sheds behind a plain brick front and its clock tower
  s.at(-0.12357, 51.5307, 180);
  s.life(1851, 1852);
  k.box('earth', C.stock, 66, 20, 6);
  for (const sx of [-1, 1]) {
    rose(k, 10, sx * 16, 9, 0, 3.2, 0);
    vault(k, 'plaster', 0x9fb2ba, 16, 240, sx * 16, 12, 122, 'z', 0.75, lite ? 10 : 14);
    k.box('earth', C.stock, 2, 12, 240, sx * 32, 0, 122);
  }
  tower(k, { w: 6, h: 16, y: 20, mat: 'earth', col: C.stock, clock: 8, lite });
  prism(k, 'plaster', C.white, 2.2, 4, 0, 36, 0, 8);
}

function markets(s: Sites): void {
  const { k, lite } = s;
  // Covent Garden market (Charles Fowler, 1828-30; the iron and glass roofs 1872-89) and Inigo Jones's St Paul's church (1631-33) on the piazza
  s.at(-0.12272, 51.51199, 54);
  s.life(1828, 1830);
  for (const x of [-26, 0, 26]) {
    block(k, 'lacquer', 0xddd3c0, 14, 9, 86, x, 0, { floors: 2, roof: 'hip', roofCol: C.slate, lite });
    if (!lite) for (let i = 0; i < 12; i++) for (const sx of [-1, 1]) k.cyl('stone', C.granite, 0.35, 0.4, 5, x + sx * 7.6, 0, -40 + i * 7.3, 8);
  }
  s.life(1872, 1874, {}, 9);
  for (const x of [-13, 13]) roof(k, { w: 12, d: 86, h: 4, y: 9, x, mat: 'plaster', col: 0xb3c5cc });
  s.at(-0.12437, 51.51171, 90);
  s.life(1631, 1633);
  k.box('earth', C.brick, 17, 13, 36);
  roof(k, { w: 19, d: 38, h: 6, y: 13, col: C.slate, endMat: 'earth', endCol: C.brick });
  portico(k, { n: 4, x0: -6, x1: 6, z: -24, y: 0, r: 0.75, h: 9, depth: 6, ped: 5, mat: 'lacquer', col: P, lite });
  // Smithfield meat market (Horace Jones, 1866-68): two blocks either side of the Grand Avenue, domed corner towers
  s.at(-0.10132, 51.51934, 63);
  s.life(1866, 1868);
  for (const z of [-52, 52]) {
    k.box('earth', C.brick, 80, 9, 94, 0, 0, z);
    for (const x of [-30, -10, 10, 30]) roof(k, { w: 20, d: 94, h: 5, y: 9, x, z, mat: 'tile', col: C.slate });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      prism(k, 'lacquer', P, 3.6, 14, sx * 39, 0, z + sz * 46, 8);
      dome(k, 'copper', 0x6f9e88, 3.8, 4, sx * 39, 14, z + sz * 46, 10, 0.6);
    }
    if (!lite) windows(k, 80, 94, 3, 1, 0, 2.2, 3.4, 6, [true, true, true, true], 0, z);
  }
  vault(k, 'plaster', 0x9fb2ba, 7, 80, 0, 9, 0, 'x', 1, 12);
  // Billingsgate fish market (Horace Jones, 1875) on the river by the Custom House: French roofs, Britannia on top
  s.at(-0.0838, 51.5088, 180);
  s.life(1873, 1875);
  block(k, 'earth', C.stock, 70, 14, 42, 0, 0, { floors: 3, roof: 'mansard', roofCol: C.slate, lite });
  for (const sx of [-1, 1]) block(k, 'lacquer', P, 12, 17, 44, sx * 30, 0, { floors: 3, roof: 'mansard', roofCol: C.slate, lite });
  k.box('metal', C.gold, 1.2, 3.5, 1.2, 0, 20);
  // Leadenhall Market (Horace Jones, 1881): glass-roofed arcades on the site of the Roman basilica
  s.at(-0.08352, 51.51273, 117);
  s.life(1880, 1881);
  for (const [w, d] of [[9, 100], [60, 9]] as const) {
    for (const sx of [-1, 1]) {
      const x = w < d ? sx * 8 : 0, z = w < d ? 0 : sx * 8;
      k.box('lacquer', 0xe7dcc8, w < d ? 7 : w, 12, w < d ? d : 7, x, 0, z);
      roof(k, w < d ? { w: 7.4, d: d + 0.4, h: 3, y: 12, x, z, col: C.slate } : { w: 7.4, d: w + 0.4, h: 3, y: 12, x, z, ry: Math.PI / 2, col: C.slate });
    }
    roof(k, w < d ? { w: 9, d: d, h: 3, y: 13, mat: 'plaster', col: 0xb3c5cc } : { w: 9, d: w, h: 3, y: 13, ry: Math.PI / 2, mat: 'plaster', col: 0xb3c5cc });
  }
  dome(k, 'plaster', 0xb3c5cc, 6, 4, 0, 14, 0, 12);
}

function towerBridge(s: Sites): void {
  const { k, lite } = s;
  // Tower Bridge (Horace Jones and John Wolfe Barry, 1886-94): two Gothic towers on piers in the river, bascules, the high walkways and the suspension side spans
  s.at(-0.07534, 51.50554, 22.6);
  const TZ = 41.5;
  const STONE = 0xe8e0cf;
  s.life(1886, 1890);
  for (const z of [-TZ, TZ]) slab(k, 'stone', C.granite, [[-18, z - 12], [-23, z], [-18, z + 12], [18, z + 12], [23, z], [18, z - 12]], -1.5, 4);
  for (const z of [-134, 134]) k.box('stone', C.granite, 20, 12, 14, 0, -1.5, z);
  s.life(1888, 1893);
  for (const z of [-TZ, TZ]) {
    // two legs either side of the road, joined above it; corner turrets and spires
    for (const sx of [-1, 1]) k.box('lacquer', STONE, 8, 44, 22, sx * 9.5, 4, z);
    k.box('lacquer', STONE, 27, 22, 22, 0, 26, z);
    k.box('stone', 0x2b2622, 11, 10, 22.4, 0, 4, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      prism(k, 'lacquer', STONE, 2.6, 50, sx * 12.6, 4, z + sz * 10, 8);
      spire(k, 'tile', 0x50565e, 2.7, 9, sx * 12.6, 54, z + sz * 10, 8);
    }
    roof(k, { w: 20, d: 18, h: 7, y: 48, z, hip: 9, col: 0x50565e });
    spire(k, 'tile', 0x50565e, 2.8, 8, 0, 55, z, 4);
    if (!lite) windows(k, 27, 22, 14, 6, 6, 1.4, 3, 4, [true, true, true, true], 0, z);
  }
  // the shore towers
  for (const z of [-134, 134]) {
    k.box('lacquer', STONE, 14, 20, 12, 0, 10.5, z);
    for (const sx of [-1, 1]) {
      prism(k, 'lacquer', STONE, 1.8, 24, sx * 6.5, 10.5, z, 8);
      spire(k, 'tile', 0x50565e, 1.9, 4, sx * 6.5, 34.5, z, 8);
    }
  }
  s.life(1886, 1893.2, { to: 1893.5, fall: 0.2 });
  if (!lite) for (const z of [-TZ, TZ]) scaffold(k, 27, 22, 52, 0, z);
  // the steel: bascules and deck, the high walkways, the chains - chocolate brown until 1977, then blue and white
  for (const [a, b, to, col, trim] of [
    [1890, 1894.5, 1977, 0x5b4030, 0x6a4c39],
    [1977, 1977.1, null, 0x6f9cc4, 0xf2f2ee],
  ] as const) {
    s.life(a, b, { to, fall: 0.1 });
    k.box('plaster', col, 18, 1.6, 2 * TZ - 22, 0, 8.4);
    for (const sx of [-1, 1]) k.box('plaster', trim, 0.6, 1.4, 2 * TZ - 22, sx * 8.6, 10);
    for (const e of [-1, 1]) k.box('plaster', col, 18, 1.4, 134 - TZ - 11, 0, 8.4, (e * (134 + TZ + 11)) / 2);
    for (const sx of [-1, 1]) {
      k.box('plaster', col, 3, 4, 2 * TZ - 22, sx * 6.5, 42);
      k.box('plaster', trim, 3.2, 0.5, 2 * TZ - 22, sx * 6.5, 46);
      if (!lite) for (let i = 0; i < 10; i++) {
        const z0 = -TZ + 11 + i * ((2 * TZ - 22) / 10);
        k.beam('plaster', trim, new Vector3(sx * 6.5, 42, z0), new Vector3(sx * 6.5, 46, z0 + (2 * TZ - 22) / 10), 0.3, 0.3);
      }
      // the suspension chains over the side spans, and their hangers
      for (const e of [-1, 1]) {
        const pts: [number, number, number][] = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const z = e * (TZ + 11 + t * (134 - 7 - TZ - 11));
          const y = 30 * (1 - t) + 21 * t - 15 * 4 * t * (1 - t);
          pts.push([sx * 9.5, y, z]);
        }
        chain(k, 'plaster', col, pts, 1.2);
        if (!lite) for (const p of pts.slice(1, -1)) k.box('plaster', col, 0.25, Math.max(0.1, p[1] - 9.8), 0.25, p[0], 9.8, p[2]);
      }
    }
  }
}

function waterlooBlock(s: Sites): void {
  const { k, lite } = s;
  // the Waterloo Block (1845) in the Tower's inner ward, a Gothic barracks (now the Jewel House)
  s.at(-0.07602, 51.50861, 0);
  s.life(1845, 1846);
  k.box('stone', C.rag, 88, 17, 22);
  if (!lite) crenel(k, 'stone', C.rag, 88, 22, 17, 0, 0, 0.6, 1, 2.2);
  windows(k, 88, 22, 3, 3, 4.6, 1.4, 2.4, 4, [true, true, true, true]);
  roof(k, { w: 20, d: 86, h: 3, y: 17, ry: Math.PI / 2, col: C.slate });
}

export function buildVictorian(s: Sites): void {
  rennieBridge(s);
  ironBridges(s);
  parliament(s);
  buckingham(s);
  museums(s);
  crystalPalaces(s);
  stations(s);
  markets(s);
  towerBridge(s);
  waterlooBlock(s);
}

/** Ground the Victorian landmarks hold. */
export const VICTORIAN_RESERVED: Reserved[] = [
  [-0.14248, 51.50087, 115, 1703, null], // Buckingham Palace
  [-0.15887, 51.5131, 12, 1850, null], // the Marble Arch
  [-0.12711, 51.51937, 115, 1823, null], // the British Museum
  [-0.1283, 51.5089, 75, 1832, null], // the National Gallery
  [-0.12793, 51.50776, 45, 1840, null], // Nelson's Column and Trafalgar Square
  [-0.1774, 51.50101, 55, 1867, null], // the Royal Albert Hall
  [-0.17771, 51.50236, 25, 1872, null], // the Albert Memorial
  [-0.17621, 51.49648, 110, 1873, null], // the Natural History Museum
  [-0.169, 51.5025, 290, 1850, 1852], // the Crystal Palace in Hyde Park
  [-0.0758, 51.4224, 280, 1852, null], // the Crystal Palace, Sydenham, and its terraces
  [-0.12585, 51.52997, 130, 1866, null], // St Pancras
  [-0.12357, 51.5307, 120, 1851, null], // King's Cross
  [-0.12272, 51.51199, 55, 1828, null], // Covent Garden market
  [-0.12437, 51.51171, 25, 1631, null], // St Paul's, Covent Garden
  [-0.10132, 51.51934, 110, 1866, null], // Smithfield
  [-0.0838, 51.5088, 40, 1873, null], // Billingsgate
  [-0.08352, 51.51273, 55, 1880, null], // Leadenhall Market
  [-0.07534, 51.50554, 30, 1886, null], // Tower Bridge's approach
];
