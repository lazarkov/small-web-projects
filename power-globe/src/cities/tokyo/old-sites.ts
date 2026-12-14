import { Matrix4 } from 'three';

import { toXZ } from '../../city/geo';
import { Kit, along, nearestOn, rng, roof, stoneWall, type Life, type XZ } from '../../city/layers/old-kit';
import {
  C,
  TEMPLE,
  dobei,
  hall,
  hinomi,
  keep,
  koraimon,
  masugata,
  modernPalace,
  pagoda,
  palace,
  stoneBase,
  stoneBridge,
  tower,
  twoStoreyGate,
  woodBridge,
  type HallStyle,
} from './old-parts';

/**
 * Where and when the old landmarks stand: Edo Castle through its eras,
 * Sensō-ji, Zōjō-ji, Nihonbashi, Ueno, Kanda Myōjin, Yushima Seidō and the
 * fire watchtowers. Outlines are [lon, lat]; heights in world units (10 m).
 */

type LL = [number, number];
const xz = (p: LL): XZ => toXZ(p[0], p[1]);

/** Outlines a caller may refit to the moats once the land layer's water is known. */
export interface Outlines {
  honmaru: XZ[];
  /** Walled enclosures along the moats: [ring, wall top height]. */
  circuits: [XZ[], number][];
  nishiFront: XZ[];
  nihonbashiHeading: number;
}

export const HONMARU: LL[] = [
  [139.7539, 35.6892],
  [139.7552, 35.6893],
  [139.7568, 35.689],
  [139.7569, 35.6876],
  [139.7568, 35.6864],
  [139.7566, 35.6853],
  [139.7558, 35.6845],
  [139.7552, 35.6852],
  [139.7544, 35.6862],
  [139.7538, 35.687],
  [139.7537, 35.688],
];
/** The inner-moat circuit of the castle (Nishinomaru, Ninomaru, Sannomaru and the outer plaza inside it). */
export const CIRCUIT: LL[] = [
  [139.7538, 35.6905],
  [139.7575, 35.6901],
  [139.7611, 35.688],
  [139.7616, 35.6862],
  [139.7618, 35.683],
  [139.7606, 35.6781],
  [139.759, 35.6766],
  [139.7546, 35.677],
  [139.7495, 35.6771],
  [139.7465, 35.679],
  [139.745, 35.6835],
  [139.7458, 35.687],
  [139.749, 35.6899],
];
/** The palace grounds in the land data whose edges are the castle's walls, and the height of each wall's top. */
export const CIRCUIT_TOP: [string, number][] = [
  ['Imperial Palace', 0.6],
  ['Imperial Palace East Gardens', 0.55],
  ['Kokyo Gaien National Garden', 0.3],
];
/** Nishinomaru's front wall along the Nijūbashi moat, east to west. */
export const NISHI_FRONT: LL[] = [
  [139.7562, 35.6818],
  [139.7536, 35.6804],
  [139.7515, 35.6801],
  [139.749, 35.681],
  [139.7472, 35.6825],
];

export const SITES = {
  tenshu: [139.7545, 35.6884] as LL,
  fujimi: [139.7558, 35.6847] as LL,
  fushimi: [139.7519, 35.6808] as LL,
  tatsumi: [139.7596, 35.6837] as LL,
  otemon: [139.7608, 35.6858] as LL,
  sakuradamon: [139.7542, 35.6779] as LL,
  hirakawamon: [139.7579, 35.6899] as LL,
  honmaruPalace: [139.7553, 35.6869] as LL,
  ninomaruPalace: [139.7587, 35.6868] as LL,
  nishinomaru: [139.75, 35.6836] as LL,
  nijubashi: [139.7536, 35.6803] as LL,
  seimonBridge: [139.7547, 35.6796] as LL,
  sensoji: [139.7967, 35.7148] as LL,
  hozomon: [139.7966, 35.7134] as LL,
  kaminarimon: [139.7964, 35.7111] as LL,
  pagodaOld: [139.7976, 35.7137] as LL,
  pagodaNew: [139.7957, 35.714] as LL,
  zojojiHall: [139.7481, 35.6576] as LL,
  zojojiGate: [139.7506, 35.6574] as LL,
  nihonbashi: [139.7744, 35.684] as LL,
  kaneiji: [139.7745, 35.7146] as LL,
  toshogu: [139.7713, 35.7155] as LL,
  uenoPagoda: [139.772, 35.7163] as LL,
  kanda: [139.7678, 35.702] as LL,
  yushima: [139.7665, 35.7003] as LL,
};

/** World heights (units). */
const ENC_TOP = 0.55;
const HON_TOP = 1.6;
const FOOT = -0.7;

function placeLL(kit: Kit, p: LL | XZ, y: number, heading: number, life: Life, base = y, isXZ = false): void {
  const [x, z] = isXZ ? (p as XZ) : xz(p as LL);
  kit.place(x, y, z, heading);
  kit.piece(life, base);
}

// ---------------------------------------------------------------- Edo Castle

export function buildCastle(kit: Kit, o: Outlines, lite: boolean): void {
  dokan(kit, o);

  // the stone walls: the circuits along the moats (Tenka-bushin, 1604-1636), the high honmaru (1607)
  for (const [line, top] of o.circuits) {
    kit.piece({ from: 1610, rise: 6 }, FOOT);
    stoneWall(kit, line, { y0: FOOT, y1: top, batter: 0.4, top: 1.4, closed: true, color: C.stone, fillColor: 0x7f8160 });
  }
  kit.piece({ from: 1607, rise: 3 }, FOOT);
  stoneWall(kit, o.honmaru, { y0: FOOT, y1: HON_TOP, batter: 0.7, top: 1.5, closed: true, fill: true, color: C.stone, fillColor: 0x8c8a6a });
  if (o.nishiFront.length) {
    kit.piece({ from: 1610, rise: 4 }, FOOT);
    stoneWall(kit, o.nishiFront, { y0: FOOT, y1: ENC_TOP + 0.3, batter: 0.5, top: 1.4, closed: false, side: 1, color: C.stone, fillColor: 0x7f8160 });
  }

  // the plastered parapets on the walls, gone in early Meiji
  if (!lite) {
    const parapets = (line: XZ[], y: number, step: number, inset: number) => {
      const c = centroid(line);
      for (const s of along(line, step, true)) {
        let dx = c[0] - s.at[0], dz = c[1] - s.at[1];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        kit.place(s.at[0] + dx * inset, y, s.at[1] + dz * inset, s.heading - 90);
        kit.piece({ from: 1612, to: 1873, rise: 3, fall: 2 }, y);
        dobei(kit, -s.len * 5 - 0.3, s.len * 5 + 0.3);
      }
    };
    parapets(o.honmaru, HON_TOP, 2.2, 0.25);
    for (const [line, top] of o.circuits) parapets(line, top, 3, 0.25);
  }

  // tenshudai and the keeps
  placeLL(kit, SITES.tenshu, HON_TOP, 0, { from: 1607, rise: 1.5 });
  stoneBase(kit, 41, 45, 11.5, 2.4, C.gravel, C.granite);
  kit.box('stone', C.granite, 12, 4, 10, 0, 0, 26); // the ramp up to it, from the south
  const ky = HON_TOP + 1.15;
  placeLL(kit, SITES.tenshu, ky, 0, { from: 1607, to: 1636, rise: 1.5, fall: 0.8 });
  keep(kit, 'white', 0);
  placeLL(kit, SITES.tenshu, ky, 0, { from: 1638, to: 1657.05, rise: 1.2, fall: 0.22, burn: 2 });
  keep(kit, 'black', 0);

  // palaces
  placeLL(kit, SITES.honmaruPalace, HON_TOP, 0, { from: 1607, to: 1657.05, rise: 2, fall: 0.25, burn: 2 });
  palace(kit, 68, 125, 21, edoPalace, { detail: 4, dense: true, sparse: lite });
  placeLL(kit, SITES.honmaruPalace, HON_TOP, 0, { from: 1659.5, to: 1863.9, rise: 1.5, fall: 0.3, burn: 1 });
  palace(kit, 68, 125, 22, edoPalace, { detail: 4, dense: true, sparse: lite });
  placeLL(kit, SITES.ninomaruPalace, 0, 0, { from: 1630, to: 1867.95, rise: 2, fall: 0.3, burn: 1 });
  palace(kit, 60, 85, 31, edoPalace, { detail: 4, wall: true, sparse: lite });
  placeLL(kit, SITES.nishinomaru, 0, 0, { from: 1606, to: 1873.35, rise: 2, fall: 0.3, burn: 1 });
  palace(kit, 120, 90, 41, edoPalace, { detail: 4, wall: true, sparse: lite });
  placeLL(kit, SITES.nishinomaru, 0, 0, { from: 1888, to: 1945.4, rise: 2, fall: 0.25, burn: 1 });
  palace(kit, 115, 85, 51, meijiPalace, { detail: 5, glow: true, sparse: lite });
  placeLL(kit, SITES.nishinomaru, 0, -8, { from: 1968, rise: 4 });
  modernPalace(kit);

  // turrets: the honmaru's corners and the circuits'; the Fujimi, Fushimi and Tatsumi turrets survive
  const keepClear = [SITES.tenshu, SITES.fujimi, SITES.otemon, SITES.sakuradamon, SITES.hirakawamon, SITES.tatsumi, SITES.fushimi, SITES.seimonBridge].map(xz);
  const placed: XZ[] = [];
  const free = (p: XZ, r: number) => !keepClear.some((q) => dist(q, p) < r) && !placed.some((q) => dist(q, p) < 22);
  o.honmaru.forEach((v, i) => {
    if (i % 2 === 1 || !free(v, 9)) return;
    placed.push(v);
    turretAt(kit, o.honmaru, v, HON_TOP, { from: 1608, to: 1863.9, rise: 2, fall: 0.3, burn: 1 }, 2);
  });
  for (const [line, top] of o.circuits) {
    for (const v of corners(line, 50)) {
      if (!free(v, 12) || dist(v, centroid(o.honmaru)) < 30) continue;
      placed.push(v);
      turretAt(kit, line, v, top, { from: 1620, to: 1872, rise: 2, fall: 1.5 }, 2);
    }
  }
  const onWall = (p: LL) => {
    const q = xz(p);
    let best = { line: o.circuits[0]?.[0] ?? o.honmaru, top: ENC_TOP, d: Infinity };
    for (const [line, top] of o.circuits) {
      const n = nearestOn(line, q);
      if (n.dist < best.d) best = { line, top, d: n.dist };
    }
    return best;
  };
  turretAt(kit, o.honmaru, xz(SITES.fujimi), HON_TOP, { from: 1608, rise: 2 }, 3);
  const fu = onWall(SITES.fushimi);
  turretAt(kit, fu.line, xz(SITES.fushimi), fu.top, { from: 1620, rise: 2 }, 2, true);
  const ta = onWall(SITES.tatsumi);
  turretAt(kit, ta.line, xz(SITES.tatsumi), ta.top, { from: 1620, rise: 2 }, 2);

  // gates
  for (const [p, from] of [
    [SITES.otemon, 1607],
    [SITES.sakuradamon, 1636],
    [SITES.hirakawamon, 1607],
  ] as const) {
    const w = onWall(p);
    gateAt(kit, w.line, p, w.top, { from, rise: 2 });
  }

  // Nijūbashi: the wooden bridge to Nishinomaru, then the stone twin-arch bridge (1887)
  placeLL(kit, SITES.seimonBridge, 0, -40, { from: 1614, to: 1886.8, rise: 1, fall: 0.3 }, FOOT);
  woodBridge(kit, 34, 7, 1.2, 0.6, FOOT * 10);
  placeLL(kit, SITES.seimonBridge, 0, -40, { from: 1887.2, rise: 0.6 }, FOOT);
  stoneBridge(kit, 34, 10, 1.2, FOOT * 10, false);
  // and behind it the "double bridge" proper: timber on two levels, then iron (1888)
  placeLL(kit, SITES.nijubashi, 0, -15, { from: 1614, to: 1887.8, rise: 1, fall: 0.3 }, FOOT);
  woodBridge(kit, 30, 6, 0.8, 2.2, FOOT * 10);
  placeLL(kit, SITES.nijubashi, 0, -15, { from: 1888.2, rise: 0.6 }, FOOT);
  ironBridge(kit, 30, 6, 2.6, FOOT * 10);
}

/** The iron Nijūbashi: plate girders on two piers, cast-iron railings and lamps. */
function ironBridge(kit: Kit, L: number, W: number, yDeck: number, yFoot: number): void {
  kit.box('metal', 0x2d3033, W, 1.2, L, 0, yDeck - 1.2);
  kit.box('stone', 0x7a756d, W - 1, 0.1, L, 0, yDeck);
  for (const s of [-1, 1]) {
    kit.box('metal', 0x222426, 0.2, 1.1, L, (s * W) / 2, yDeck);
    for (const t of [-1, 1]) kit.cyl('metal', 0x222426, 0.12, 0.18, 4, (s * W) / 2, yDeck, (t * L) / 2, 8);
    for (const t of [-1 / 3, 1 / 3]) kit.box('stone', C.granite, 1.4, yDeck - 1.2 - yFoot, 1.6, (s * W) / 3, yFoot, t * L);
  }
}

const edoPalace: HallStyle = { pillar: C.timber, pillarMat: 'wood', wall: C.white, roof: C.tile, base: C.stone, soffit: C.timber, gable: C.white };
const meijiPalace: HallStyle = { pillar: 0x4a3a2c, pillarMat: 'wood', wall: 0xece6da, roof: C.copperOld, roofMat: 'copper', base: C.granite, soffit: 0x3a2d22, gable: 0xece6da };

function dist(a: XZ, b: XZ): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** A turret on a wall at (near) p, squared to the wall, set a little inside its face. */
function turretAt(kit: Kit, line: XZ[], p: XZ, y: number, life: Life, storeys: 2 | 3, wings = false, closed = true): void {
  const n = nearestOn(line, p, closed);
  const c = centroid(line);
  // step in from the face toward the inside
  let ix = c[0] - n.at[0], iz = c[1] - n.at[1];
  const l = Math.hypot(ix, iz) || 1;
  ix /= l;
  iz /= l;
  const inset = closed ? 1.0 : 0.9;
  const x = n.at[0] + ix * inset;
  const z = n.at[1] + iz * inset;
  kit.place(x, y, z, n.heading - 90);
  kit.piece(life, y);
  const floors =
    storeys === 3
      ? [
          { w: 15.5, d: 13.5, h: 5.4 },
          { w: 11.5, d: 9.8, h: 4.4 },
          { w: 8, d: 6.6, h: 4.2 },
        ]
      : [
          { w: 14, d: 11, h: 5 },
          { w: 10, d: 7.5, h: 4.4 },
        ];
  tower(kit, floors, { wall: C.white, roof: C.tile, band: C.timber, over: 1.7, chidori: storeys === 3 ? [0] : [], ends: 'oni', detail: 5 });
  if (wings) {
    // tamon: long single-storey turrets running along the wall either side
    for (const s of [-1, 1]) {
      const h = (n.heading * Math.PI) / 180;
      const q = nearestOn(line, [x + Math.sin(h) * s * 2.3, z - Math.cos(h) * s * 2.3], closed);
      if (q.dist > 1.2) continue;
      kit.place(q.at[0] + ix * inset, y, q.at[1] + iz * inset, q.heading - 90);
      kit.piece(life, y);
      tower(kit, [{ w: 30, d: 7, h: 4.2 }], { wall: C.white, roof: C.tile, band: C.timber, over: 1.3, detail: 4 });
    }
  }
}

/** Vertices where a ring turns by more than `deg` degrees. */
function corners(line: XZ[], deg: number): XZ[] {
  const out: XZ[] = [];
  const n = line.length;
  for (let i = 0; i < n; i++) {
    const a = line[(i - 1 + n) % n], b = line[i], c = line[(i + 1) % n];
    const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const h2 = Math.atan2(c[0] - b[0], c[1] - b[1]);
    let d = Math.abs(h2 - h1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if ((d * 180) / Math.PI > deg && dist(a, b) > 3 && dist(b, c) > 3) out.push(b);
  }
  return out;
}

function centroid(line: XZ[]): XZ {
  let x = 0, z = 0;
  for (const p of line) {
    x += p[0];
    z += p[1];
  }
  return [x / line.length, z / line.length];
}

/** A masugata gate on the circuit wall, facing out. */
function gateAt(kit: Kit, line: XZ[], p: LL, top: number, life: Life): void {
  const n = nearestOn(line, xz(p));
  const c = centroid(line);
  // face away from the castle's centre
  const out = Math.atan2(n.at[0] - c[0], -(n.at[1] - c[1]));
  let hd = n.heading + 90;
  const diff = (((out * 180) / Math.PI - hd) % 360 + 540) % 360 - 180;
  if (Math.abs(diff) > 90) hd += 180;
  // the court lies inside the wall line; front (local -z) faces out
  const back = (hd * Math.PI) / 180;
  const x = n.at[0] - Math.sin(back) * 0.6;
  const z = n.at[1] + Math.cos(back) * 0.6;
  kit.place(x, 0, z, hd);
  kit.piece(life, 0);
  // stand on the wall's top level
  kit.push(new Matrix4().makeTranslation(0, top * 10 - 7, 0));
  masugata(kit, 24, 7);
  kit.pop();
}

/** Ōta Dōkan's castle of 1457: earthen banks, timber palisades, a gate, board-roofed halls and the Seishōken tower. */
function dokan(kit: Kit, o: Outlines): void {
  const c = centroid(o.honmaru);
  const bank = o.honmaru.map(([x, z]) => [c[0] + (x - c[0]) * 0.82, c[1] + (z - c[1]) * 0.82] as XZ);
  const life: Life = { from: 1457, to: 1606, rise: 2, fall: 1.2 };
  kit.piece(life, -0.3);
  stoneWall(kit, bank, { y0: -0.3, y1: 0.55, batter: 0.9, top: 0.7, closed: true, fill: true, mat: 'earth', color: 0x6f6a4c, fillColor: 0x7c7a58 });
  for (const s of along(bank, 0.6)) {
    kit.place(s.at[0], 0.55, s.at[1], s.heading - 90);
    kit.piece(life, 0.55);
    kit.box('wood', 0x5e4c39, s.len * 10, 2.6, 0.3, 0, 0, 0.5);
    kit.box('wood', 0x4a3b2c, 0.35, 3.2, 0.35, -s.len * 5, 0, 0.5);
  }
  const g = nearestOn(bank, xz([139.755, 35.6845]));
  kit.place(g.at[0], 0.55, g.at[1], 180);
  kit.piece(life, 0.55);
  koraimon(kit, 5);
  const halls: [number, number, number, number, number][] = [
    [0, 10, 26, 14, 0],
    [-40, -30, 18, 11, 1],
    [35, -20, 16, 10, 0],
    [25, 40, 20, 12, 1],
    [-30, 45, 14, 9, 0],
  ];
  const board: HallStyle = { pillar: 0x5b4a38, pillarMat: 'wood', wall: 0xd9d2c2, roof: 0x6f6252, roofMat: 'wood', base: 0x8a8370, soffit: 0x4a3b2c, gable: 0x5b4a38 };
  for (const [hx, hz, w, d, rot] of halls) {
    kit.place(c[0] + hx / 10, 0.55, c[1] + hz / 10, rot * 90);
    kit.piece(life, 0.55);
    hall(kit, w, d, 3.6, 4.2, board, { base: 0.5, gable: 0.01, over: 1.4, detail: 3 });
  }
  // the Seishōken: a two-storey lookout over the bay
  kit.place(c[0] - 0.5, 0.55, c[1] - 1.6, 0);
  kit.piece(life, 0.55);
  tower(kit, [
    { w: 10, d: 8, h: 4.2 },
    { w: 7, d: 6, h: 3.6 },
  ], { wall: 0xd9d2c2, roof: 0x6f6252, roofMat: 'wood', band: 0x5b4a38, over: 1.2, detail: 3 });
}

// ---------------------------------------------------------------- temples and shrines

function kaminarimon(kit: Kit): void {
  kit.box('stone', C.granite, 13, 0.4, 6.5);
  for (const x of [-5.2, -1.9, 1.9, 5.2]) for (const z of [-2.3, 0, 2.3]) kit.cyl('lacquer', C.verm, 0.32, 0.32, 7.2, x, 0.4, z, 8);
  // the alcoves of the wind and thunder gods
  for (const s of [-1, 1]) {
    kit.box('lacquer', C.vermDark, 3, 5.8, 4.4, s * 3.55, 0.4, 0);
    kit.box('wood', 0x2b2520, 2.4, 3.6, 0.1, s * 3.55, 1.2, -2.25);
  }
  kit.box('lacquer', C.verm, 11.8, 0.7, 5.4, 0, 7.2);
  kit.box('wood', C.vermDark, 11.6, 0.6, 5.2, 0, 7.9);
  roof(kit, { w: 11.4, d: 5, over: 2.3, h: 4.2, gable: 0.45, color: C.tileDark, soffit: C.vermDark, gableColor: C.verm, ends: 'oni', y: 8.5, detail: 6 });
  // the great red lantern
  kit.cyl('lantern', 0xc8281c, 1.55, 1.55, 3.3, 0, 2.9, 0, 18);
  kit.cyl('lantern', 0xc8281c, 1.35, 1.55, 0.3, 0, 2.6, 0, 18);
  kit.cyl('lantern', 0xc8281c, 1.55, 1.35, 0.3, 0, 6.2, 0, 18);
  kit.cyl('metal', 0x2a2620, 1.2, 1.2, 0.3, 0, 2.35, 0, 18);
  kit.cyl('metal', 0x2a2620, 1.2, 1.2, 0.3, 0, 6.5, 0, 18);
}

function nakamiseRow(kit: Kit, len: number): void {
  // roofs must sit over each row, so build each row in its own frame
  const blocks = 9;
  const bl = len / blocks;
  for (let i = 0; i < blocks; i++) {
    const z = -len / 2 + bl * (i + 0.5);
    for (const s of [-1, 1]) {
      kit.push(new Matrix4().makeTranslation(s * 6.2, 0, z));
      kit.box('plaster', 0xe8e0d0, 4.5, 3.8, bl - 3.5);
      kit.box('lacquer', 0xb0351f, 0.2, 2.6, bl - 3.8, -s * 2.3, 0.1, 0);
      kit.box('glow', C.paper, 0.1, 1.6, bl - 4.2, -s * 2.42, 0.6, 0);
      roof(kit, { w: 4.5, d: bl - 3.5, over: 0.9, h: 1.6, gable: 0.01, color: C.tileDark, soffit: 0x5a3020, gableColor: 0x5a3020, y: 3.8, detail: 3, hips: false });
      kit.pop();
    }
  }
  kit.box('stone', 0xa8a092, 7, 0.06, len, 0, 0, 0);
}

export function buildTemples(kit: Kit, o: Outlines): void {
  // Sensō-ji
  for (const life of [
    { from: 1640, to: 1945.19, rise: 2, burn: 1 as const },
    { from: 1958, rise: 3 },
  ]) {
    placeLL(kit, SITES.sensoji, 0, 180, life);
    hall(kit, 34, 31, 10, 15, { ...TEMPLE, roof: C.tileDark }, { front: true, gable: 0.42, over: 4.6, detail: 8, glow: true });
  }
  for (const life of [
    { from: 1649, to: 1945.19, rise: 2, burn: 1 as const },
    { from: 1964, rise: 2 },
  ]) {
    placeLL(kit, SITES.hozomon, 0, 180, life);
    twoStoreyGate(kit, 21, 8.5, 22.7, { ...TEMPLE, roof: C.tileDark });
  }
  for (const life of [
    { from: 1635, to: 1865.95, rise: 1, burn: 1 as const },
    { from: 1960, rise: 1 },
  ]) {
    placeLL(kit, SITES.kaminarimon, 0, 180, life);
    kaminarimon(kit);
  }
  placeLL(kit, SITES.pagodaOld, 0, 180, { from: 1648, to: 1945.19, rise: 2, burn: 1 });
  pagoda(kit, 33, { ...TEMPLE, roof: C.tileDark });
  placeLL(kit, SITES.pagodaNew, 0, 180, { from: 1973, rise: 3 });
  pagoda(kit, 53, { ...TEMPLE, roof: C.tileDark });
  const [kx, kz] = xz(SITES.kaminarimon);
  const [hx, hz] = xz(SITES.hozomon);
  const len = Math.hypot(hx - kx, hz - kz) * 10 - 22;
  const nh = (Math.atan2(hx - kx, -(hz - kz)) * 180) / Math.PI;
  for (const life of [
    { from: 1700, to: 1945.19, rise: 3, burn: 1 as const },
    { from: 1947, rise: 1.5 },
  ]) {
    kit.place((kx + hx) / 2, 0, (kz + hz) / 2, nh);
    kit.piece(life, 0);
    nakamiseRow(kit, len);
  }

  // Zōjō-ji: the Sanmon (1622, still standing) and the main hall
  placeLL(kit, SITES.zojojiGate, 0, 90, { from: 1622, rise: 2 });
  twoStoreyGate(kit, 28.7, 11.4, 21, { ...TEMPLE, roof: C.tileDark });
  for (const life of [
    { from: 1605, to: 1874.0, rise: 2, burn: 1 as const },
    { from: 1882, to: 1945.4, rise: 2, burn: 1 as const },
  ]) {
    placeLL(kit, SITES.zojojiHall, 0, 90, life);
    hall(kit, 42, 36, 11, 16, { ...TEMPLE, roof: C.tileDark }, { front: true, gable: 0.45, over: 4.5, detail: 7 });
  }
  placeLL(kit, SITES.zojojiHall, 0, 90, { from: 1974, rise: 3 });
  hall(kit, 46, 40, 12, 14, { pillar: 0xe9e4da, pillarMat: 'plaster', wall: 0xf0ece4, roof: 0x5d5a55, roofMat: 'tile', base: C.granite, soffit: 0x6b5a46, gable: 0xf0ece4 }, { front: true, gable: 0.5, over: 4.5, detail: 7, glow: true });

  // Nihonbashi: the wooden arched bridge (1603, many times rebuilt), the stone bridge (1911)
  placeLL(kit, SITES.nihonbashi, 0, o.nihonbashiHeading, { from: 1603, to: 1910.6, rise: 0.8, fall: 0.4 }, -0.7);
  woodBridge(kit, 58, 8, 2.6, 0.8, -7);
  placeLL(kit, SITES.nihonbashi, 0, o.nihonbashiHeading, { from: 1911.25, rise: 0.6 }, -0.7);
  stoneBridge(kit, 49, 27, 1.2, -7, true);

  // Ueno: Kan'ei-ji's great hall (1698, burned in the battle of 1868), the Tōshō-gū (1651), the pagoda (1639)
  placeLL(kit, SITES.kaneiji, 0, 180, { from: 1698, to: 1868.5, rise: 2, burn: 1 });
  hall(kit, 44, 40, 11, 17, { ...TEMPLE, roof: C.tileDark }, { front: true, gable: 0.42, over: 4.6, detail: 7 });
  placeLL(kit, SITES.toshogu, 0, 180, { from: 1651, rise: 1.5 });
  shrine(kit, { pillar: C.gold, pillarMat: 'metal', wall: 0xc9a24c, wallMat: 'metal', roof: C.tileDark, roofMat: 'copper', base: C.granite, soffit: 0x2a2218, gable: C.gold });
  placeLL(kit, SITES.uenoPagoda, 0, 180, { from: 1639, rise: 2 });
  pagoda(kit, 32, { ...TEMPLE, roof: C.tileDark });

  // Kanda Myōjin (here from 1616; burned in 1923, rebuilt in concrete 1934)
  for (const life of [
    { from: 1616, to: 1923.67, rise: 1.5, burn: 1 as const },
    { from: 1934, rise: 1.5 },
  ]) {
    placeLL(kit, SITES.kanda, 0, 160, life);
    shrine(kit, { pillar: C.verm, pillarMat: 'lacquer', wall: C.verm, wallMat: 'lacquer', roof: C.copper, roofMat: 'copper', base: C.granite, soffit: C.vermDark, gable: C.verm });
  }
  // Yushima Seidō: the black Confucian hall (1690; burned 1923, rebuilt 1935)
  for (const life of [
    { from: 1690, to: 1923.67, rise: 1.5, burn: 1 as const },
    { from: 1935, rise: 1.5 },
  ]) {
    placeLL(kit, SITES.yushima, 0, 180, life);
    hall(kit, 20, 14, 7, 8, { pillar: 0x1e1c1a, pillarMat: 'lacquer', wall: 0x2a2724, wallMat: 'lacquer', roof: 0x2f3133, base: C.granite, soffit: 0x1a1816, gable: 0x1e1c1a }, { gable: 0.5, over: 2.6, detail: 6 });
    kit.push(new Matrix4().makeTranslation(0, 0, -24));
    koraimon(kit, 5);
    kit.pop();
  }
}

/** A gongen-style shrine: the worship hall in front, the main sanctuary behind, joined. */
function shrine(kit: Kit, st: HallStyle): void {
  hall(kit, 18, 11, 5.5, 6.5, st, { gable: 0.5, over: 2.4, detail: 6, front: true });
  kit.push(new Matrix4().makeTranslation(0, 0, 13));
  hall(kit, 12, 10, 5.5, 6, st, { gable: 0.5, over: 2, detail: 5, base: 1.6 });
  kit.pop();
  kit.push(new Matrix4().makeTranslation(0, 0, 6.5));
  kit.box(st.wallMat ?? 'plaster', st.wall, 7, 5, 4, 0, 1.2);
  kit.pop();
}

// ---------------------------------------------------------------- fire watchtowers

/** Edo's fire watchtowers, raised after the Meireki fire: a scatter over the townsmen's quarters and the samurai districts. */
const WATCH: LL[] = [
  [139.7755, 35.6875], [139.7795, 35.6855], [139.7715, 35.6905], [139.7745, 35.6945], [139.7705, 35.6985],
  [139.7805, 35.6915], [139.7845, 35.6885], [139.7735, 35.6795], [139.7695, 35.6765], [139.7655, 35.6725],
  [139.7775, 35.6735], [139.7615, 35.6655], [139.7545, 35.6615], [139.7915, 35.7085], [139.7955, 35.7175],
  [139.7845, 35.7055], [139.7905, 35.6985], [139.7985, 35.6935], [139.8035, 35.6865], [139.7985, 35.6785],
  [139.8085, 35.6935], [139.8065, 35.7025], [139.7795, 35.7105], [139.7735, 35.7075], [139.7605, 35.7035],
  [139.7505, 35.7005], [139.7405, 35.6955], [139.7305, 35.6905], [139.7355, 35.6805], [139.7425, 35.6725],
  [139.7325, 35.6695], [139.7455, 35.6555], [139.7385, 35.6505], [139.7255, 35.6865], [139.7525, 35.7095],
  [139.7655, 35.7165], [139.7865, 35.7185], [139.8125, 35.6825], [139.7915, 35.6765], [139.7885, 35.6685],
];

export function buildWatchtowers(kit: Kit): void {
  const r = rng(99);
  for (const p of WATCH) {
    const [x, z] = xz(p);
    kit.place(x + (r() - 0.5) * 6, 0, z + (r() - 0.5) * 6, r() * 90);
    kit.piece({ from: 1658 + r() * 60, to: 1890 + r() * 20, rise: 1, fall: 1 }, 0);
    hinomi(kit, 8.5 + r() * 2);
  }
}

/** Ground the old landmarks stand on, for the city fabric: [lon, lat, radius m, from, to]. */
export const RESERVED_SITES: [number, number, number, number, number | null][] = [
  // Edo Castle: Dōkan's fortress, then the Tokugawa castle and the palace grounds
  [139.7547, 35.6872, 260, 1457, 1590],
  [139.7535, 35.6838, 760, 1590, null],
  // Sensō-ji: the precinct, Nakamise and the Kaminarimon
  [139.7966, 35.7143, 120, 1457, null],
  [139.7965, 35.7126, 45, 1635, null],
  [139.7965, 35.7114, 40, 1635, null],
  // Zōjō-ji
  [139.7488, 35.6575, 150, 1605, null],
  // Nihonbashi
  [139.7744, 35.684, 40, 1603, null],
  // Ueno: Kan'ei-ji's hall (to 1868), the Tōshō-gū and the pagoda
  [139.7745, 35.7146, 80, 1698, 1868],
  [139.7716, 35.7158, 70, 1639, null],
  // Kanda Myōjin, Yushima Seidō
  [139.7678, 35.702, 50, 1616, null],
  [139.7665, 35.7003, 50, 1690, null],
];
