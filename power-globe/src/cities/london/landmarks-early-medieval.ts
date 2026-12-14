import type { Reserved } from '../../city/config';
import { C, Sites, archBridge, rose, church, crenel, merlons, pierCentres, prism, roof, scaffold, slab, spire, tower, windows, type C3, type LL } from './landmarks-early-kit';

/**
 * Saxon and medieval London (to c.1530): the Tower of London (the White
 * Tower 1078-1100, the inner curtain of Henry III, Edward I's outer curtain),
 * Westminster Abbey (the Confessor's Romanesque church of 1065, Henry III's
 * Gothic church from 1245, the nave finished 1517), Westminster Hall (1097)
 * and the old Palace of Westminster (burned in 1834), the Saxon and Old St
 * Paul's (1087-1314, its spire lost to lightning in 1561, burned in the
 * Great Fire), Old London Bridge (1176-1209) with its houses, chapel and
 * Nonsuch House, Southwark Cathedral, the Temple Church, the Guildhall,
 * Baynard's Castle, Lambeth Palace and the City's medieval parish churches.
 */

type Tw = [string, number, number, number, number, 'round' | 'square'];
/** The inner curtain's towers, in order round the ward: name, lon, lat, size m, height m, shape. */
const INNER: Tw[] = [
  ['Bell', -0.07728, 51.50769, 10, 18, 'round'],
  ['Beauchamp', -0.07738, 51.50826, 12, 18, 'square'],
  ['Devereux', -0.07704, 51.50877, 12, 15, 'round'],
  ['Flint', -0.07645, 51.50881, 10, 14, 'round'],
  ['Bowyer', -0.07587, 51.50883, 10, 14, 'round'],
  ['Brick', -0.07542, 51.50876, 11, 15, 'round'],
  ['Martin', -0.07502, 51.50866, 12, 16, 'round'],
  ['Constable', -0.07501, 51.50829, 9, 14, 'round'],
  ['Broad Arrow', -0.07501, 51.50792, 9, 14, 'round'],
  ['Salt', -0.07505, 51.50757, 11, 16, 'round'],
  ['Lanthorn', -0.0758, 51.50745, 10, 17, 'round'],
  ['Wakefield', -0.07669, 51.50757, 15, 18, 'round'],
  ['Bloody', -0.07685, 51.50764, 9, 16, 'square'],
];
/** The outer curtain (Edward I, 1275-85), round from the Byward Tower. */
const OUTER: LL[] = [
  [-0.07782, 51.50772],
  [-0.07784, 51.50797],
  [-0.0773, 51.50888],
  [-0.07718, 51.509],
  [-0.07707, 51.50899],
  [-0.07484, 51.50888],
  [-0.07456, 51.50882],
  [-0.07452, 51.50874],
  [-0.07467, 51.50837],
  [-0.07478, 51.5073],
  [-0.07505, 51.50716],
  [-0.07556, 51.50718],
  [-0.07674, 51.50745],
  [-0.07718, 51.50746],
  [-0.07782, 51.50772],
];

/** A straight wall between two scene points with battlements on both faces: rises a..b, stands until `to`. */
function wallXZ(s: Sites, a: [number, number], b: [number, number], h: number, t: number, col: C3, life: [number, number, number | null], lite: boolean): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 10;
  if (L < 0.5) return;
  const heading = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
  s.atXZ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, heading);
  s.life(life[0], life[1], { to: life[2], fall: 2 });
  s.k.box('stone', col, t, h, L + t);
  if (!lite) for (const sx of [-1, 1]) merlons(s.k, 'stone', col, -L / 2, L / 2, sx * (t / 2 - 0.3), h, 0.6, 1.1, 2.3, Math.PI / 2);
}

function towerOfLondon(s: Sites): void {
  const { k, lite } = s;
  const W = 0xeee8da;
  // The White Tower (1078-1100), whitewashed from 1240; its ogee cupolas from the 1530s
  s.at(-0.07608, 51.50808, 0);
  s.life(1078, 1100);
  k.box('lacquer', W, 36, 27.5, 32.5);
  // pilaster buttresses and the string course
  for (let i = 0; i <= 4; i++) {
    const t = -16 + i * 8;
    for (const sz of [-1, 1]) k.box('lacquer', W, 2.2, 27.5, 0.8, t, 0, sz * 16.4);
    for (const sx of [-1, 1]) k.box('lacquer', W, 0.8, 27.5, 2.2, sx * 18.2, 0, t * 0.9);
  }
  // St John's Chapel's apse at the south-east corner
  k.cyl('lacquer', W, 7.5, 7.5, 27.5, 11, 0, 13.5, 14);
  if (!lite) {
    crenel(k, 'lacquer', W, 36.4, 32.9, 27.5, 0, 0, 0.7, 1.2, 2.2);
    windows(k, 36, 32.5, 6, 3, 7, 1.3, 2.6, 4);
  }
  // corner turrets: three square, the north-east round
  for (const [x, z, round] of [
    [-16.5, -14.5, false],
    [16.5, -14.5, true],
    [-16.5, 14.5, false],
    [16.5, 14.5, false],
  ] as const) {
    s.life(1078, 1100, {}, 0);
    if (round) k.cyl('lacquer', W, 3.2, 3.2, 33, x + 1, 0, z - 1, 12);
    else k.box('lacquer', W, 6, 33, 6, x, 0, z);
    s.life(1530, 1533, {}, 33);
    k.cyl('copper', C.lead, 3.1, 3.4, 1.5, x, 33, z, 12);
    spire(k, 'copper', C.lead, 2.6, 4.2, x, 34.5, z, 12);
    k.box('metal', C.gold, 0.15, 2, 0.15, x, 38.6, z);
  }
  s.life(1078, 1100.2, { to: 1100.4, fall: 0.2 });
  if (!lite) scaffold(k, 36, 32.5, 29);

  // The inner curtain and its towers (Henry III, c.1220-1250; the Wakefield and Bloody towers by the river earlier)
  const ring = INNER.map(([, lon, lat]) => s.toXZ(lon, lat));
  for (let i = 0; i < ring.length; i++) wallXZ(s, ring[i], ring[(i + 1) % ring.length], 11, 3, C.rag, [1220, 1250, null], lite);
  for (const [, lon, lat, d, h, shape] of INNER) {
    s.at(lon, lat, 0);
    s.life(1220, 1250);
    if (shape === 'round') k.cyl('stone', C.rag, d / 2, d / 2 + 0.4, h, 0, 0, 0, lite ? 10 : 14);
    else k.box('stone', C.rag, d, h, d);
    if (!lite) crenel(k, 'stone', C.rag, d * 0.86, d * 0.86, h, 0, 0, 0.6, 1.1, 2);
  }
  // The outer curtain (Edward I, 1275-85), with the corner bastions
  const out = OUTER.map(([lon, lat]) => s.toXZ(lon, lat));
  for (let i = 0; i < out.length - 1; i++) wallXZ(s, out[i], out[i + 1], 7.5, 2.6, C.ragDark, [1275, 1285, null], lite);
  for (const [lon, lat, r] of [
    [-0.0772, 51.50893, 9], // Legge's Mount
    [-0.07463, 51.50883, 9], // Brass Mount
    [-0.07778, 51.50772, 6], // the Byward Tower
    [-0.07479, 51.50724, 6], // the Develin Tower
  ] as const) {
    s.at(lon, lat, 0);
    s.life(1275, 1285);
    k.cyl('stone', C.ragDark, r, r + 0.5, 10, 0, 0, 0, 14);
  }
  // the Middle Tower across the moat, and St Thomas's Tower over Traitors' Gate on the river
  s.at(-0.07822, 51.50772, 270);
  s.life(1275, 1281);
  for (const sx of [-1, 1]) k.cyl('stone', C.rag, 4.5, 4.8, 13, sx * 6, 0, 0, 12);
  k.box('stone', C.rag, 9, 11, 9);
  s.at(-0.0764, 51.50731, 180);
  s.life(1275, 1279);
  k.box('stone', C.rag, 28, 9, 11);
  k.box('stone', 0x2c2824, 9, 6, 11.3, 0, 0, 0);
  roof(k, { w: 11, d: 28, h: 5, y: 9, ry: Math.PI / 2, col: C.slate, endMat: 'plaster', endCol: C.plaster });
  for (const sx of [-1, 1]) k.cyl('stone', C.rag, 3, 3, 13, sx * 14, 0, -3, 10);

  // The Chapel Royal of St Peter ad Vincula (rebuilt 1519-20)
  s.at(-0.0769, 51.50855, 88);
  s.life(1519, 1520);
  church(k, { zE: -13, zW: 13, naveW: 13, naveH: 8, mat: 'stone', col: C.rag, roofCol: C.lead, pitch: 0.2 });
  tower(k, { w: 6, h: 14, z: 14, mat: 'stone', col: C.rag, battlements: true, lite });
  spire(k, 'copper', C.lead, 1.4, 3, 0, 14, 14, 8);
}

function westminster(s: Sites): void {
  const { k, lite } = s;
  // ---- Westminster Abbey, its axis 95 degrees (local -z east, +x south)
  const at = () => s.at(-0.12741, 51.4994, 95);
  at();
  // Edward the Confessor's Romanesque abbey (c.1050-1065): its east end made way for Henry III's from 1245, its nave stood until the 1380s
  s.life(1050, 1065, { to: 1245, fall: 3 });
  church(k, { zE: -45, zW: 20, naveW: 11, naveH: 20, aisleW: 6, aisleH: 10, crossZ: -15, transL: 40, transW: 11, apse: true, mat: 'stone', col: C.caen, roofCol: C.lead });
  tower(k, { w: 12, h: 34, z: -15, mat: 'stone', col: C.caen, spire: 6, spireSides: 4 });
  s.life(1050, 1065, { to: 1385, fall: 8 });
  church(k, { zE: 20, zW: 56, naveW: 11, naveH: 20, aisleW: 6, aisleH: 10, mat: 'stone', col: C.caen, roofCol: C.lead });
  for (const sx of [-1, 1]) tower(k, { w: 8, h: 30, x: sx * 8, z: 54, mat: 'stone', col: C.caen, spire: 5, spireSides: 4 });
  // Henry III's Gothic church: the apse, choir, crossing and transepts and the first bays of the nave (1245-1269)
  const G = C.caen;
  s.life(1245, 1269);
  church(k, { zE: -52, zW: 20, naveW: 12, naveH: 31, aisleW: 7, aisleH: 15, crossZ: -12, transL: 62, transW: 18, apse: true, mat: 'lacquer', col: G, roofCol: C.lead, gothic: true, bay: 6, lite, pitch: 0.55 });
  tower(k, { w: 14, h: 39, z: -12, mat: 'lacquer', col: G, pinnacles: 3, battlements: true, lite });
  // the north transept's front, with its rose window
  rose(k, 4.5, 0, 21, -12, 31.1, Math.PI / 2);
  // the octagonal chapter house (1250) with its tall pyramid roof
  s.life(1245, 1255);
  prism(k, 'lacquer', G, 9.5, 20, 40, 0, -32, 8);
  spire(k, 'tile', C.lead, 10, 9, 40, 20, -32, 8);
  // the cloisters (1250-1366)
  s.life(1250, 1366);
  for (const [x, z, w, d] of [
    [28, 6, 32, 6],
    [28, 40, 32, 6],
    [13, 23, 6, 34],
    [43, 23, 6, 34],
  ] as const) {
    k.box('stone', C.caen, w, 7, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 2, y: 7, x, z, ry: Math.PI / 2, col: C.lead } : { w, d, h: 2, y: 7, x, z, col: C.lead });
  }
  // the rest of the nave, west to the great west window (1376-1517)
  s.life(1376, 1517);
  church(k, { zE: 20, zW: 72, naveW: 12, naveH: 31, aisleW: 7, aisleH: 15, mat: 'lacquer', col: G, roofCol: C.lead, gothic: true, bay: 6, lite, pitch: 0.55 });
  s.life(1376, 1517.2, { to: 1517.5, fall: 0.2 });
  if (!lite) scaffold(k, 28, 50, 33, 0, 46);
  // Henry VII's Lady Chapel (1503-1519), with its octagonal turrets; the older Lady Chapel (1220) before it
  s.life(1220, 1230, { to: 1503, fall: 1 });
  church(k, { zE: -70, zW: -52, naveW: 11, naveH: 16, mat: 'stone', col: G, roofCol: C.lead });
  s.life(1503, 1519);
  church(k, { zE: -81, zW: -52, naveW: 14, naveH: 24, aisleW: 6, aisleH: 14, apse: true, mat: 'lacquer', col: G, roofCol: C.lead, gothic: true, bay: 4.5, lite, pitch: 0.3 });
  if (!lite)
    for (let i = 0; i < 5; i++)
      for (const sx of [-1, 1]) {
        prism(k, 'lacquer', G, 1.3, 26, sx * 13.5, 0, -55 - i * 5.5, 8);
        spire(k, 'copper', C.lead, 1.1, 3, sx * 13.5, 26, -55 - i * 5.5, 8);
      }
  // Hawksmoor's west towers (1722-1745), 68.6 m
  s.life(1722, 1745);
  for (const sx of [-1, 1]) tower(k, { w: 10, h: 61, x: sx * 11, z: 74, mat: 'lacquer', col: G, pinnacles: 7.5, battlements: true, belfry: true, lite });
  s.life(1722, 1745.2, { to: 1745.4, fall: 0.2 });
  if (!lite) for (const sx of [-1, 1]) scaffold(k, 10, 10, 62, sx * 11, 74);
  // St Margaret's church (1486-1523), in the Abbey's shadow on its north side
  s.at(-0.12693, 51.50025, 92);
  s.life(1486, 1523);
  church(k, { zE: -20, zW: 18, naveW: 10, naveH: 13, aisleW: 5, aisleH: 9, mat: 'stone', col: C.rag, roofCol: C.lead, gothic: true, bay: 5, lite, pitch: 0.25 });
  tower(k, { w: 7, h: 26, z: 20, mat: 'stone', col: C.rag, battlements: true, pinnacles: 2, belfry: true, clock: 18, lite });

  // ---- Westminster Hall (1097-99), the roof rebuilt as the great hammerbeam roof 1393-1401; it survived the 1834 fire
  s.at(-0.12537, 51.49989, 10);
  s.life(1097, 1099);
  k.box('lacquer', C.caen, 28, 14, 80);
  for (let i = 0; i <= 10; i++) for (const sx of [-1, 1]) k.box('lacquer', C.caen, 1.5, 14.5, 2, sx * 14.4, 0, -39 + i * 7.8);
  s.life(1393, 1401, {}, 14);
  roof(k, { w: 29, d: 81, h: 14, y: 14, col: C.lead, endMat: 'lacquer', endCol: C.caen });
  k.box('lacquer', C.caen, 5, 3, 10, 0, 28, 0);
  // the north front's towers (1390s)
  s.life(1393, 1401);
  for (const sx of [-1, 1]) tower(k, { w: 7, h: 26, x: sx * 11, z: -41, mat: 'lacquer', col: C.caen, battlements: true, pinnacles: 2.5, lite });
  k.box('glow', C.win, 10, 10, 0.3, 0, 12, -40.2);
  // ---- The old Palace of Westminster around it: St Stephen's Chapel (the Commons from 1548), the Painted Chamber, the Lords,
  // the riverside ranges - all burned on 16 October 1834 but the Hall and the Jewel Tower
  const burned = { to: 1834.79, fall: 0.12, burn: 1 as const };
  s.life(1292, 1348, burned);
  k.box('stone', C.caen, 32, 22, 12, 30, 0, 47);
  roof(k, { w: 12, d: 32, h: 6, y: 22, x: 30, z: 47, ry: Math.PI / 2, col: C.lead, endMat: 'stone', endCol: C.caen });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    prism(k, 'stone', C.caen, 1.4, 26, 30 + sx * 16, 0, 47 + sz * 6, 8);
    spire(k, 'tile', C.lead, 1.4, 4, 30 + sx * 16, 26, 47 + sz * 6, 8);
  }
  s.life(1050, 1250, burned);
  for (const [x, z, w, d, h] of [
    [32, 72, 34, 10, 14], // the Painted Chamber
    [20, 98, 12, 40, 14], // the Lords' chamber and the Prince's Chamber
    [62, 30, 10, 120, 12], // riverside ranges
    [45, 120, 50, 10, 12],
    [44, 10, 26, 10, 12],
  ] as const) {
    k.box('stone', C.rag, w, h, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 4, y: h, x, z, ry: Math.PI / 2, col: C.tileRed } : { w, d, h: 4, y: h, x, z, col: C.tileRed });
    windows(k, w, d, 4, 2, 5, 1.2, 2, 4, [true, true, true, true], x, z);
  }
  // the Jewel Tower (1365-66), which still stands across the road from the Victoria Tower
  s.at(-0.12614, 51.49853, 10);
  s.life(1365, 1366);
  k.box('stone', C.rag, 12, 12, 9);
  k.box('stone', C.rag, 5, 13, 5, 6, 0, -3);
  roof(k, { w: 9, d: 12, h: 1.4, y: 12, ry: Math.PI / 2, col: C.lead });
}

function oldStPauls(s: Sites): void {
  const { k, lite } = s;
  // the Saxon cathedrals on Ludgate Hill: Mellitus's of 604 (burned 675), Erkenwald's rebuilding (burned by the Danes in 962 and again in 1087)
  s.at(-0.09831, 51.51379, 84);
  s.life(600, 604, { to: 675, fall: 0.3, burn: 1 });
  church(k, { zE: -12, zW: 14, naveW: 9, naveH: 7, mat: 'wood', col: C.oak, roofMat: 'wood', roofCol: C.thatch, pitch: 0.7 });
  s.life(680, 685, { to: 1087.5, fall: 0.3, burn: 1 });
  church(k, { zE: -18, zW: 22, naveW: 11, naveH: 10, aisleW: 4, aisleH: 6, apse: true, mat: 'stone', col: C.rag, roofCol: C.tileRed, pitch: 0.6 });
  tower(k, { w: 7, h: 18, z: 24, mat: 'stone', col: C.rag, spire: 5, spireSides: 4 });

  // Old St Paul's (1087-1314): the Norman nave, Gothic choir and the crossing tower with its spire (1221), 149 m - lost to lightning in 1561
  const fire = { to: 1666.68, fall: 0.1, burn: 2 as const };
  const P = 0xc4baa6;
  s.life(1087, 1150, fire);
  church(k, { zE: -8, zW: 90, naveW: 13, naveH: 28, aisleW: 9, aisleH: 15, mat: 'stone', col: P, roofCol: C.lead, bay: 8, lite, pitch: 0.55 });
  s.life(1150, 1240, fire);
  church(k, { zE: -10, zW: 10, naveW: 13, naveH: 28, crossZ: 0, transL: 88, transW: 20, mat: 'stone', col: P, roofCol: C.lead, gothic: true, bay: 8, lite, pitch: 0.55 });
  s.life(1256, 1314, fire);
  church(k, { zE: -92, zW: -10, naveW: 13, naveH: 30, aisleW: 9, aisleH: 16, mat: 'stone', col: P, roofCol: C.lead, gothic: true, bay: 7, lite, pitch: 0.55 });
  rose(k, 6, 0, 18, 0, 92.6, 0);
  s.life(1221, 1240, fire, 0);
  tower(k, { w: 18, h: 87, mat: 'stone', col: P, pinnacles: 8, battlements: true, belfry: true, lite });
  s.life(1300, 1315, { to: 1561.42, fall: 0.08, burn: 1 }, 87);
  spire(k, 'tile', C.lead, 7.4, 62, 0, 87, 0, 8);
  // Inigo Jones's portico at the west front (1633-42)
  s.life(1633, 1642, fire);
  k.box('stone', C.portlandOld, 50, 2, 16, 0, 0, 98);
  for (let i = 0; i < 10; i++) k.cyl('stone', C.portlandOld, 0.9, 1, 15, -20.5 + i * 4.55, 2, 104, 12);
  k.box('stone', C.portlandOld, 46, 3, 13, 0, 17, 98);
  // the ruins: roofless walls until Wren cleared them (1668-1675)
  s.life(1666.68, 1666.7, { to: 1670, fall: 4 });
  for (const sx of [-1, 1]) k.box('stone', 0x6f6559, 1.6, 14, 175, sx * 14, 0, -1);
  k.box('stone', 0x6f6559, 18, 34, 18);
  k.box('stone', 0x6f6559, 26, 18, 2, 0, 0, 88);
}

/** A row of timber-framed houses on Old London Bridge. */
function bridgeHouses(s: Sites, side: number, z0: number, z1: number, life: [number, number, number], seed: number): void {
  const { k, lite } = s;
  let z = z0;
  let r = seed;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  while (z < z1 - 3) {
    const w = (lite ? 9 : 5.5) + rand() * 2;
    const st = 3 + Math.floor(rand() * 3);
    const d = 8.5;
    const x = side * (2.3 + d / 2);
    s.life(life[0], life[1], { to: life[2] + rand() * 4, fall: 0.6 }, 8);
    const col = [C.plaster, 0xe4d6b8, 0xd9cbb0, 0xeee4d0][Math.floor(rand() * 4)];
    for (let i = 0; i < st; i++) {
      const jut = Math.min(i, 2) * 0.5;
      k.box('plaster', col, d + jut, 3, w - 0.2, x + side * jut / 2, 8 + i * 3, z + w / 2);
      if (!lite) k.box('wood', C.timber, d + jut + 0.1, 0.3, w - 0.1, x + side * jut / 2, 8 + i * 3, z + w / 2);
    }
    const jt = Math.min(st - 1, 2) * 0.5;
    roof(k, { w: w, d: d + jt + 0.6, h: 4, y: 8 + st * 3, x: x + side * jt / 2, z: z + w / 2, ry: Math.PI / 2, col: C.tileRed, endMat: 'plaster', endCol: col });
    if (!lite) windows(k, d, w, 9.2, st, 3, 1.6, 1.3, 2.4, [false, false, side < 0, side > 0], x, z + w / 2);
    z += w;
    // a gap between the blocks now and then (the fire breaks)
    if (rand() < 0.12) z += 6;
  }
}

function oldLondonBridge(s: Sites): void {
  const { k, lite } = s;
  // Peter of Colechurch's bridge (1176-1209): 19 pointed arches on boat-shaped starlings, 282 m; houses removed 1758-62; demolished 1831-32
  const spans = [7, 7.5, 8, 7, 8.5, 7.5, 10.5, 8, 7.5, 9, 7.5, 8, 7, 8.5, 7.5, 7, 8, 7.5, 7];
  const piers = [7, 7.5, 6.5, 7.5, 7, 8, 7.5, 7, 9, 7, 7.5, 7, 7.5, 7, 7.5, 8, 7, 7.5];
  const at = () => s.at(-0.0872, 51.50805, 15, 0, 25);
  at();
  const life = { to: 1831.8, fall: 1.2 };
  s.life(1176, 1209, life);
  const L = archBridge(k, { spans, piers, abut: 6, rise: 3.6, spring: 2.2, deck: 8, foot: -1.2, W: 9, shape: 'point', mat: 'stone', col: C.rag });
  for (const p of pierCentres(spans, piers, 6)) {
    // the starlings: pointed timber-and-rubble platforms round the piers
    const hw = 9 / 2 + 6, hz = p.w / 2 + 2;
    slab(k, 'stone', 0x7b7468, [[-hw, p.z], [-hw + 5, p.z - hz], [hw - 5, p.z - hz], [hw, p.z], [hw - 5, p.z + hz], [-hw + 5, p.z + hz]], -1.2, 0.9);
  }
  k.box('stone', C.rag, 0.6, 1.2, L, -4.2, 8);
  k.box('stone', C.rag, 0.6, 1.2, L, 4.2, 8);
  // the houses, both sides, with the gaps where the Nonsuch House, the chapel and the gates stood
  const z0 = -L / 2 + 8, z1 = L / 2 - 8;
  for (const side of [-1, 1]) {
    bridgeHouses(s, side, z0, -62, [1220, 1260, 1758], 11 + side);
    bridgeHouses(s, side, -40, -8, [1220, 1260, 1758], 31 + side);
    bridgeHouses(s, side, 8, z1 - 24, [1220, 1260, 1758], 71 + side);
  }
  // the chapel of St Thomas Becket on the middle pier (1209; a house after 1553), on the downstream side
  at();
  s.life(1205, 1209, { to: 1758, fall: 1 });
  k.box('stone', C.rag, 10, 19, 20, 9, 0, 0);
  roof(k, { w: 10.6, d: 20.6, h: 5, y: 19, x: 9, col: C.lead, endMat: 'stone', endCol: C.rag });
  windows(k, 10, 20, 12, 1, 0, 2, 4, 4, [false, false, false, true], 9, 0);
  // the drawbridge gate, replaced in 1577-79 by the Nonsuch House: four storeys of timber with onion-domed corner turrets
  s.life(1250, 1260, { to: 1577, fall: 1 }, 8);
  tower(k, { w: 14, h: 14, y: 8, z: -51, mat: 'stone', col: C.rag, battlements: true, lite });
  s.life(1577, 1579, { to: 1758, fall: 1 }, 8);
  k.box('plaster', 0xeee6d4, 21, 16, 14, 0, 8, -51);
  k.box('wood', C.timber, 21.4, 0.5, 14.4, 0, 8 + 4, -51);
  k.box('wood', C.timber, 21.4, 0.5, 14.4, 0, 8 + 8, -51);
  k.box('wood', 0x2b221b, 4.6, 5, 14.6, 0, 8, -51);
  windows(k, 21, 14, 12.5, 3, 4, 1.6, 2, 2.6, [true, true, false, false], 0, -51);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    prism(k, 'plaster', 0xeee6d4, 2, 19, sx * 10, 8, -51 + sz * 6.5, 8);
    k.cyl('copper', C.lead, 2.2, 2.2, 1, sx * 10, 27, -51 + sz * 6.5, 10);
    spire(k, 'copper', C.lead, 2, 3.5, sx * 10, 28, -51 + sz * 6.5, 10);
  }
  roof(k, { w: 14, d: 21, h: 3, y: 24, z: -51, ry: Math.PI / 2, col: C.lead });
  // the Great Stone Gate at the Southwark end
  s.life(1250, 1260, { to: 1762, fall: 1 }, 8);
  tower(k, { w: 12, h: 13, y: 8, z: L / 2 - 14, mat: 'stone', col: C.rag, battlements: true, lite });
  for (const sx of [-1, 1]) k.cyl('stone', C.rag, 3, 3, 15, sx * 6, 8, L / 2 - 14, 10);
  // after the houses went (1758-62): a widened deck with balustrades, alcoves and lamps
  s.life(1758, 1762, { to: 1831.8, fall: 1.2 }, 8);
  for (const sx of [-1, 1]) {
    k.box('stone', C.portlandOld, 0.6, 1.2, L, sx * 7.5, 8);
    k.box('stone', C.rag, 3, 0.4, L, sx * 6, 7.8);
    if (!lite) for (let i = 0; i < 12; i++) k.cyl('lantern', 0xfff4dc, 0.3, 0.3, 0.8, sx * 7.5, 13, -L / 2 + 12 + i * ((L - 24) / 11), 8);
  }
}

/** A City parish church before the Great Fire: aisled nave, a square battlemented west tower. */
function parishChurch(s: Sites, lon: number, lat: number, heading: number, len: number, w: number, towerH: number, built: number, o: { spire?: number; survived?: boolean } = {}): void {
  const { k, lite } = s;
  s.at(lon, lat, heading);
  s.life(built - 60, built, o.survived ? {} : { to: 1666.68, fall: 0.1, burn: 2 });
  church(k, { zE: -len / 2, zW: len / 2 - 6, naveW: w * 0.45, naveH: 12, aisleW: w * 0.27, aisleH: 8, mat: 'stone', col: C.rag, roofCol: C.lead, gothic: true, bay: 5, lite, pitch: 0.3 });
  tower(k, { w: 7, h: towerH, z: len / 2 - 3, mat: 'stone', col: C.ragDark, battlements: true, pinnacles: o.spire ? 0 : 2, spire: o.spire, belfry: true, lite });
}

/** The City's medieval parish churches (and Greyfriars), burned in 1666 - on the sites Wren rebuilt. */
export const PARISH: [string, number, number, number, number, number, number, number, number?][] = [
  // name, lon, lat, heading, length, width, tower, built, spire
  ['St Mary-le-Bow', -0.09368, 51.51365, 90, 32, 20, 30, 1090],
  ['St Bride', -0.1055, 51.51376, 82, 36, 20, 24, 1200],
  ['St Magnus the Martyr', -0.08619, 51.50934, 105, 30, 18, 22, 1130],
  ['St Lawrence Jewry', -0.09207, 51.51533, 90, 30, 18, 24, 1196],
  ['St Michael Cornhill', -0.08598, 51.51318, 90, 30, 18, 34, 1421],
  ['St Dunstan-in-the-East', -0.08318, 51.50973, 90, 32, 20, 28, 1100],
  ['St Martin Ludgate', -0.10263, 51.51392, 0, 22, 14, 18, 1150, 12],
  ['St Vedast', -0.09591, 51.51473, 90, 26, 16, 18, 1170],
  ['St Stephen Walbrook', -0.09012, 51.51253, 90, 28, 18, 20, 1439],
];

export function buildMedieval(s: Sites): void {
  const { k, lite } = s;
  towerOfLondon(s);
  westminster(s);
  oldStPauls(s);
  oldLondonBridge(s);
  for (const [, lon, lat, hd, len, w, th, built, sp] of PARISH) parishChurch(s, lon, lat, hd, len, w, th, built, { spire: sp });
  // Greyfriars, the Franciscans' great church (1306-48, 92 m), the parish church after 1538
  s.at(-0.0995, 51.5157, 88);
  s.life(1306, 1348, { to: 1666.68, fall: 0.1, burn: 2 });
  church(k, { zE: -46, zW: 46, naveW: 12, naveH: 20, aisleW: 7, aisleH: 12, mat: 'stone', col: C.rag, roofCol: C.lead, gothic: true, bay: 7, lite, pitch: 0.35 });
  // St Bartholomew-the-Great (1123), which escaped the fire; its nave pulled down at the Dissolution (1539)
  s.at(-0.10012, 51.51888, 90);
  s.life(1123, 1145);
  church(k, { zE: -22, zW: 4, naveW: 10, naveH: 14, aisleW: 5, aisleH: 7, apse: true, mat: 'stone', col: C.ragDark, roofCol: C.lead, pitch: 0.3 });
  tower(k, { w: 6, h: 22, z: 7, mat: 'earth', col: C.brick, battlements: true, lite });
  s.life(1123, 1160, { to: 1539, fall: 3 });
  church(k, { zE: 4, zW: 40, naveW: 10, naveH: 14, aisleW: 5, aisleH: 7, mat: 'stone', col: C.ragDark, roofCol: C.lead, pitch: 0.3 });

  // Southwark Cathedral (St Mary Overie): the Gothic church from 1220, its tower finished c.1520
  s.at(-0.08958, 51.50612, 109);
  s.life(1220, 1273);
  church(k, { zE: -40, zW: 40, naveW: 10, naveH: 17, aisleW: 6, aisleH: 9, crossZ: -6, transL: 38, transW: 11, mat: 'stone', col: 0xa79f8c, roofCol: C.lead, gothic: true, bay: 6, lite, pitch: 0.4 });
  s.life(1300, 1520, {}, 17);
  tower(k, { w: 13, h: 29, y: 17, z: -6, mat: 'stone', col: 0xa79f8c, battlements: true, pinnacles: 6, belfry: true, lite });

  // The Temple Church: the round church (consecrated 1185) and its chancel (1240)
  s.at(-0.11022, 51.51325, 81);
  s.life(1160, 1185);
  k.cyl('stone', C.caen, 9.5, 9.5, 10, 0, 0, 16, 16);
  k.cyl('stone', C.caen, 5.5, 5.5, 17, 0, 0, 16, 12);
  spire(k, 'tile', C.lead, 5.7, 4, 0, 17, 16, 12);
  s.life(1220, 1240);
  church(k, { zE: -26, zW: 6, naveW: 9, naveH: 13, aisleW: 5, aisleH: 13, mat: 'stone', col: C.caen, roofCol: C.lead, gothic: true, bay: 5, lite, pitch: 0.3 });

  // The Guildhall (1411-1440): its walls survived the fire, its roof did not; a new roof in 1670, Dance's front in 1788
  s.at(-0.09193, 51.51587, 88);
  s.life(1411, 1440);
  k.box('stone', C.rag, 20, 18, 48);
  for (let i = 0; i <= 8; i++) for (const sx of [-1, 1]) k.box('stone', C.rag, 1.4, 19, 1.6, sx * 10.4, 0, -23 + i * 5.75);
  windows(k, 20, 48, 6, 1, 0, 2.4, 9, 5.75, [false, false, true, true]);
  s.life(1430, 1440, { to: 1666.68, fall: 0.1, burn: 2 }, 18);
  roof(k, { w: 21, d: 49, h: 9, y: 18, col: C.lead, endMat: 'stone', endCol: C.rag });
  s.life(1668, 1671, {}, 18);
  roof(k, { w: 21, d: 49, h: 6, y: 18, col: C.lead, endMat: 'stone', endCol: C.rag });
  s.life(1786, 1789);
  k.box('stone', C.portlandOld, 7, 21, 24, 13, 0, 0);
  for (const zz of [-11, -4, 4, 11]) spire(k, 'stone', C.portlandOld, 0.9, 5, 16, 21, zz, 8);

  // Baynard's Castle, rebuilt on the river in 1428 and as a Tudor palace (1501); burned in the Great Fire
  s.at(-0.1009, 51.51135, 180);
  const bc = { to: 1666.68, fall: 0.1, burn: 2 as const };
  s.life(1428, 1446, bc);
  for (const [x, z, w, d] of [
    [0, -22, 64, 12],
    [0, 22, 64, 12],
    [-28, 0, 10, 34],
    [28, 0, 10, 34],
  ] as const) {
    k.box('stone', C.rag, w, 16, d, x, 0, z);
    roof(k, w > d ? { w: d, d: w, h: 5, y: 16, x, z, ry: Math.PI / 2, col: C.tileRed } : { w, d, h: 5, y: 16, x, z, col: C.tileRed });
    windows(k, w, d, 4, 3, 4, 1.4, 2, 4.5, [true, true, true, true], x, z);
  }
  for (let i = 0; i < 5; i++) {
    prism(k, 'stone', C.rag, 4.2, 22, -26 + i * 13, 0, -29, 6);
    spire(k, 'tile', C.lead, 4.3, 5, -26 + i * 13, 22, -29, 6);
  }

  // Lambeth Palace: the Lollards' Tower (1435), Morton's Tower of red brick (1490) and the great hall
  s.at(-0.1197, 51.49556, 0);
  s.life(1430, 1435);
  k.box('stone', C.rag, 9, 22, 9, 30, 0, -28);
  crenel(k, 'stone', C.rag, 9, 9, 22, 30, 0, 0.6, 1.1, 2);
  s.life(1486, 1490);
  for (const sz of [-1, 1]) tower(k, { w: 9, h: 22, x: 35, z: 8 + sz * 8, mat: 'earth', col: C.brick, battlements: true, lite });
  k.box('earth', C.brick, 8, 16, 8, 35, 0, 8);
  s.life(1660, 1663);
  k.box('earth', C.brick, 12, 14, 30, 8, 0, -10);
  roof(k, { w: 12.6, d: 30.6, h: 7, y: 14, x: 8, z: -10, col: C.lead, endMat: 'earth', endCol: C.brick });
  k.box('stone', C.rag, 36, 10, 12, -8, 0, 22);
  roof(k, { w: 12, d: 36, h: 4, y: 10, x: -8, z: 22, ry: Math.PI / 2, col: C.slate });
  merlons(k, 'stone', C.rag, -26, 10, 16, 10, 0.6, 1, 2.4);
}

/** Ground the medieval landmarks hold: [lon, lat, radius m, from, to | null]. */
export const MEDIEVAL_RESERVED: Reserved[] = [
  [-0.07612, 51.50815, 125, 1078, null], // the Tower of London and its moat
  [-0.12741, 51.4994, 95, 1050, null], // Westminster Abbey and its cloisters
  [-0.12537, 51.49989, 52, 1097, null], // Westminster Hall
  [-0.1247, 51.4994, 75, 1050, null], // the Palace of Westminster
  [-0.12614, 51.49853, 12, 1365, null], // the Jewel Tower
  [-0.12693, 51.50025, 26, 1486, null], // St Margaret's
  [-0.09831, 51.51379, 105, 604, null], // St Paul's (all of them) and the churchyard
  [-0.08958, 51.50612, 48, 1220, null], // Southwark Cathedral
  [-0.11022, 51.51325, 30, 1160, null], // the Temple Church
  [-0.09193, 51.51587, 32, 1411, null], // the Guildhall
  [-0.1009, 51.51135, 40, 1428, 1670], // Baynard's Castle
  [-0.1197, 51.49556, 50, 1430, null], // Lambeth Palace
  [-0.0995, 51.5157, 50, 1306, null], // Greyfriars / Christ Church
  [-0.10012, 51.51888, 30, 1123, null], // St Bartholomew-the-Great
  ...PARISH.map(([, lon, lat, , len]) => [lon, lat, len * 0.6, 1100, null] as Reserved),
];
