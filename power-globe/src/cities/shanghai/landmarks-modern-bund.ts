import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { colonnade, cyl, frustum, pediment, pyramid, standing } from './landmarks-modern-kit';
import { SITES } from './sites';

/**
 * The treaty port's and the People's Republic's buildings: on the Bund the
 * HSBC Building (1923, its dome), the Customs House (1927, the clock tower),
 * Sassoon House (1929, the green pyramid) and the Bank of China (1937); by
 * Suzhou Creek Broadway Mansions (1934) and the Garden Bridge (1907); the
 * Park Hotel (1934, 84 m, the tallest in Asia until 1963); St. Ignatius
 * Cathedral at Xujiahui (1910); the Sino-Soviet Friendship Building (1955);
 * the China Pavilion of Expo 2010. Models in metres: x along the front, -z
 * the front (toward the river on the Bund).
 */

const STONE = 0xc9c0ac;
const GRANITE = 0xb9b2a4;

const winStone = { bay: 3.2, floor: 4.2, mx: 0.28, my: 0.36, glass: 0x2a3036, glassK: 0.9, lit: 0.5 };

export function hsbc(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', STONE);
  k.box(0, 0, 0, 90, 26, 60);
  k.use('stone', GRANITE);
  k.box(0, 0, 0, 92, 7, 62); // the rusticated ground floor
  k.box(0, 26, 0, 92, 1.6, 62); // the cornice
  // The portico: six columns on the river front.
  k.use('stone', 0xd8d0bc);
  for (let i = 0; i < 6; i++) cyl(k, -12.5 + i * 5, -31.5, 7, 21, 0.9, 0.8, 10);
  k.box(0, 21, -31.5, 30, 3, 3);
  // The drum and the dome.
  k.use('stone', 0xcfc6b2);
  cyl(k, 0, 4, 27, 36, 12, 12, 20);
  k.use('roof', 0x8c8f8a);
  k.latheSmooth([[12, 36], [11.3, 40], [9.5, 44], [6.5, 47.5], [3, 49.5], [0.3, 50]], 20, 0, 4);
  cyl(k, 0, 4, 50, 53, 1.2, 0.8, 8);
  return { id: 'hsbc', site: SITES.hsbc, parts: [{ kit: k, opts: { win: winStone, flood: 0xffe2b8, floodK: 0.35 }, y0: 0, y1: 53, life: standing(1921.4, 1923.5) }] };
}

export function customs(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', STONE);
  k.box(0, 0, 4, 46, 32, 66);
  k.use('stone', GRANITE);
  k.box(0, 0, 4, 47, 6, 67);
  // The Doric portico.
  k.use('stone', 0xd8d0bc);
  for (let i = 0; i < 4; i++) cyl(k, -7.5 + i * 5, -30, 6, 20, 1.0, 0.9, 10);
  k.box(0, 20, -30, 20, 3, 3);
  // The clock tower: square shaft, the clock stage, the bell stage, the lantern.
  k.use('glass', STONE);
  k.box(0, 32, -14, 17, 22, 17);
  k.use('stone', 0xd0c8b4);
  k.box(0, 54, -14, 19, 10, 19);
  k.use('lamp', 0xfff1d0);
  for (const [dx, dz, ry] of [[0, -9.6, 0], [0, 9.6, 0], [-9.6, 0, Math.PI / 2], [9.6, 0, Math.PI / 2]] as [number, number, number][]) k.box(dx, 56.5, -14 + dz, 5, 5, 0.2, ry);
  k.use('stone', 0xd0c8b4);
  k.box(0, 64, -14, 14, 7, 14);
  k.box(0, 71, -14, 9, 4, 9);
  k.use('roof', 0x8c8f8a);
  pyramid(k, 0, 75, -14, 7, 7, 5);
  return {
    id: 'customs',
    site: SITES.customs,
    parts: [{ kit: k, opts: { win: winStone, flood: 0xffe2b8, floodK: 0.35 }, y0: 0, y1: 80, life: standing(1925.6, 1927.9), cranes: [{ x: 0, z: -14, ry: 0.6, ride: true }] }],
  };
}

export function sassoon(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xbdb4a0);
  k.box(0, 0, 4, 42, 40, 64);
  k.use('stone', GRANITE);
  k.box(0, 0, 4, 43, 6, 65);
  // The tower on the river corner, stepping back, and its green copper pyramid.
  k.use('glass', 0xbdb4a0);
  k.box(0, 40, -20, 22, 13, 18);
  k.box(0, 53, -20, 17, 13, 14);
  k.use('roof', 0x3d7a5c);
  pyramid(k, 0, 66, -20, 17, 14, 11);
  return {
    id: 'sassoon',
    site: SITES.sassoon,
    parts: [{ kit: k, opts: { win: { ...winStone, bay: 2.6, floor: 3.8 }, flood: 0xffe2b8, floodK: 0.35 }, y0: 0, y1: 77, life: standing(1926.5, 1929.6) }],
  };
}

export function bankOfChina(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xb6ad98);
  k.box(0, 0, 6, 34, 36, 56);
  k.box(0, 36, -12, 26, 22, 22);
  k.use('roof', 0x2f4f6a);
  frustum(k, [-14, 14, -24, 0], [-5, 5, -15, -9], 58, 66);
  return { id: 'bank-of-china', site: SITES.bankOfChina, parts: [{ kit: k, opts: { win: { ...winStone, bay: 2.4, floor: 3.8 }, flood: 0xffe2b8, floodK: 0.3 }, y0: 0, y1: 66, life: standing(1935.4, 1937.4) }] };
}

export function broadway(_lite: boolean): ModelDef {
  const k = new Kit();
  // The stepped brick ziggurat: a wide base rising in setbacks to the central block.
  k.use('glass', 0x6e4c3c);
  k.box(0, 0, 0, 64, 30, 30);
  k.box(0, 30, 2, 50, 14, 26);
  k.box(0, 44, 3, 38, 12, 22);
  k.box(0, 56, 4, 26, 12, 18);
  k.box(0, 68, 5, 16, 9, 14);
  k.use('roof', 0x4a3a30);
  k.box(0, 77, 5, 14, 0.8, 12);
  return {
    id: 'broadway',
    site: SITES.broadway,
    parts: [{ kit: k, opts: { win: { bay: 2.4, floor: 3.6, mx: 0.3, my: 0.38, glass: 0x222428, glassK: 0.85, lit: 0.55 }, flood: 0xffd9b0, floodK: 0.25 }, y0: 0, y1: 78, life: standing(1930.8, 1934.8) }],
  };
}

export function parkHotel(_lite: boolean): ModelDef {
  const k = new Kit();
  // Dark brown tapestry brick, the base faced in black granite, vertical piers rising in setbacks.
  k.use('glass', 0x3e2c24);
  k.box(0, 0, 0, 34, 52, 26);
  k.box(0, 52, 1, 26, 12, 20);
  k.box(0, 64, 2, 18, 12, 14);
  k.box(0, 76, 2, 10, 8, 8);
  k.use('stone', 0x24201e);
  k.box(0, 0, 0, 35, 9, 27);
  k.use('matte', 0x33241e);
  for (let i = 0; i < 7; i++) k.box(-15 + i * 5, 9, -13.4, 1.2, 43, 0.8);
  return {
    id: 'park-hotel',
    site: SITES.parkHotel,
    parts: [{ kit: k, opts: { win: { bay: 2.5, floor: 3.4, mx: 0.32, my: 0.34, glass: 0x24262a, glassK: 0.9, lit: 0.6 }, flood: 0xffd2a0, floodK: 0.3 }, y0: 0, y1: 84, life: standing(1932.3, 1934.9), beacons: [[0, 84.2, 2]] }],
  };
}

export function exhibition(lite: boolean): ModelDef {
  const k = new Kit();
  const cream = 0xe8dcc0;
  // The central hall and its colonnaded wings, symmetric about the tower.
  k.use('glass', cream);
  k.box(0, 0, 10, 80, 20, 60);
  k.box(-75, 0, 0, 70, 14, 40);
  k.box(75, 0, 0, 70, 14, 40);
  k.use('stone', 0xf0e6cc);
  for (let i = 0; i < 10; i++) cyl(k, -22.5 + i * 5, -21, 0, 16, 0.9, 0.8, 10);
  k.box(0, 16, -21, 50, 4, 4);
  pediment(k, -2, 20, -21, 50, 8, 4);
  // The tower: a square shaft, a colonnaded stage, the gilded spire with its red star.
  k.use('glass', cream);
  k.box(0, 20, 0, 18, 30, 18);
  k.use('stone', 0xf0e6cc);
  colonnade(k, 0, 0, 9, lite ? 8 : 12, 50, 60, 0.6);
  k.box(0, 60, 0, 20, 2, 20);
  k.use('metal', 0xd8b04a);
  frustum(k, [-7, 7, -7, 7], [-2, 2, -2, 2], 62, 74);
  cyl(k, 0, 0, 74, 106, 1.6, 0.2, 8);
  k.use('lamp', 0xff3a2a);
  k.sphere(0, 107, 0, 1.6, 8, 6);
  return {
    id: 'exhibition',
    site: SITES.exhibition,
    parts: [{ kit: k, opts: { win: { bay: 3, floor: 5, mx: 0.3, my: 0.3, glass: 0x2e3438, glassK: 0.8, lit: 0.5 }, flood: 0xfff0d0, floodK: 0.4, glow: 0xffd88a, glowK: 0.5 }, y0: 0, y1: 110, life: standing(1954.4, 1955.2) }],
  };
}

export function cathedral(lite: boolean): ModelDef {
  const k = new Kit();
  const brick = 0x8a3e2e;
  // The nave and aisles (79 x 28 m), the transept, the apse to the west (+z), the twin west-front towers at -z (east).
  k.use('glass', brick);
  k.box(0, 0, 8, 16, 22, 70);
  k.box(-11, 0, 8, 6, 12, 66);
  k.box(11, 0, 8, 6, 12, 66);
  k.box(0, 0, 22, 40, 20, 12);
  k.use('roof', 0x4e5458);
  // the nave's pitched roof (a ridge along z)
  const ridge = (x0: number, x1: number, z0: number, z1: number, y: number, h: number) => {
    const xc = (x0 + x1) / 2;
    k.quad([x0, y, z0], [x0, y, z1], [xc, y + h, z1], [xc, y + h, z0]);
    k.quad([x1, y, z1], [x1, y, z0], [xc, y + h, z0], [xc, y + h, z1]);
  };
  ridge(-8, 8, -27, 43, 22, 8);
  ridge(-14, -8, -27, 41, 12, 3);
  ridge(8, 14, -27, 41, 12, 3);
  k.use('glass', brick);
  for (const s of [-1, 1]) {
    k.box(s * 9, 0, -30, 8, 36, 8);
    k.use('roof', 0x4e5458);
    k.lathe([[5.2, 36], [0.2, 57]], lite ? 4 : 8, { cx: s * 9, cz: -30, flat: true, rot: Math.PI / 4 });
    k.use('glass', brick);
  }
  k.use('stone', 0xd8cfbe);
  k.box(0, 0, -30, 10, 18, 7);
  return {
    id: 'cathedral',
    site: SITES.cathedral,
    parts: [{ kit: k, opts: { win: { bay: 4, floor: 8, mx: 0.38, my: 0.2, glass: 0x2a3048, glassK: 0.9, lit: 0.4, warm: 0xffd8a0 }, flood: 0xffe0c0, floodK: 0.3 }, y0: 0, y1: 57, life: standing(1906.5, 1910.8) }],
  };
}

export function chinaPavilion(lite: boolean): ModelDef {
  const k = new Kit();
  const red = 0xb8261e;
  // The podium, then four great piers carrying the inverted pyramid of dougong brackets.
  k.use('stone', 0xb84030);
  k.box(0, 0, 0, 150, 13, 150);
  k.use('paint', red);
  for (const [x, z] of [[-17, -17], [17, -17], [17, 17], [-17, 17]]) k.box(x, 13, z, 18.6, 20, 18.6);
  // The brackets: stacked courses, each a little wider (from 70 m to 139 m square).
  const courses = lite ? 9 : 18;
  for (let i = 0; i < courses; i++) {
    const y = 33 + (i * 30) / courses;
    const w = 70 + (69 * i) / (courses - 1);
    const h = (30 / courses) * 0.7;
    k.box(0, y, 0, w, h, w);
    // the beam ends, every 6 m
    if (!lite) for (let j = -w / 2; j <= w / 2; j += 6) for (const s of [-1, 1]) {
      k.box(j, y + h, s * (w / 2 + 0.6), 1.4, (30 / courses) * 0.3, 1.2);
      k.box(s * (w / 2 + 0.6), y + h, j, 1.2, (30 / courses) * 0.3, 1.4);
    }
  }
  k.use('roof', 0x8a1c16);
  k.box(0, 63, 0, 139, 0.8, 139);
  return {
    id: 'china-pavilion',
    site: SITES.chinaPavilion,
    parts: [{ kit: k, opts: { glow: 0xff3020, glowK: 0.55, flood: 0xffb090, floodK: 0.3 }, y0: 0, y1: 64, life: standing(2007.9, 2010.2), cranes: [{ x: 0, z: 0, ry: 0.4, ride: true }] }],
  };
}

// -------------------------------------------------------------------------- bridges

/** The Garden Bridge (1907): two camelback steel trusses over Suzhou Creek, 104 m. x along the bridge. */
export function gardenBridge(_lite: boolean): ModelDef {
  const k = new Kit();
  const L = 104, W = 18.4, y = 4.5;
  k.use('stone', 0x9a948a);
  for (const x of [-L / 2, 0, L / 2]) k.box(x, 0, 0, 5, y, W + 2);
  k.use('roof', 0x4a4a4a);
  k.box(0, y, 0, L, 0.8, W);
  k.use('metal', 0x5f666c);
  for (const s of [-1, 1]) {
    const z = s * (W / 2 - 0.4);
    for (const x0 of [-L / 2, 0]) {
      const span = L / 2;
      const top = (u: number) => y + 0.8 + 5 + 4.5 * Math.sin(Math.PI * u);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n;
        const a: V = [x0 + span * u0, top(u0), z], b: V = [x0 + span * u1, top(u1), z];
        k.strut(a, b, 0.6, 0.5);
        k.strut([x0 + span * u0, y + 0.8, z], [x0 + span * u1, y + 0.8, z], 0.6, 0.5);
        k.strut([x0 + span * u1, y + 0.8, z], [x0 + span * u1, top(u1), z], 0.35, 0.35);
        k.strut([x0 + span * u0, y + 0.8, z], [x0 + span * u1, top(u1), z], 0.3, 0.3);
      }
      k.strut([x0, y + 0.8, z], [x0, top(0), z], 0.5, 0.5);
    }
  }
  return { id: 'garden-bridge', site: SITES.gardenBridge, parts: [{ kit: k, opts: { glow: 0xfff0d0, glowK: 0.15 }, y0: 0, y1: 16, life: standing(1906.6, 1907.9) }] };
}

/** A cable-stayed bridge over the Huangpu: main span, towers (H or diamond), deck height, fans of stays. x along the deck. */
function stayed(id: string, site: ModelDef['site'], o: { span: number; side: number; tower: number; deck: number; W: number; diamond: boolean; life: [number, number] }, lite: boolean): ModelDef {
  const { span, side, tower, deck, W } = o;
  const towers = new Kit();
  towers.use('stone', 0xd2d0ca);
  const tx = span / 2;
  for (const s of [-1, 1]) {
    const x = s * tx;
    if (o.diamond) {
      // The inverted Y / diamond: legs meet above the deck and rise as one.
      const join = deck + (tower - deck) * 0.45;
      for (const zs of [-1, 1]) {
        towers.strut([x, 0, zs * (W / 2 + 3)], [x, deck, zs * (W / 2 + 4)], 4, 5);
        towers.strut([x, deck, zs * (W / 2 + 4)], [x, join, 0], 4, 5);
      }
      towers.box(x, join, 0, 5, tower - join, 6);
    } else {
      for (const zs of [-1, 1]) towers.box(x, 0, zs * (W / 2 + 2), 4.5, tower, 5);
      towers.box(x, deck - 3, 0, 4.5, 3, W + 8);
      towers.box(x, tower - 18, 0, 4, 4, W + 8);
    }
  }
  const deckK = new Kit();
  deckK.use('roof', 0x55585a);
  const L = span + 2 * side;
  deckK.box(0, deck - 2.5, 0, L, 2.5, W);
  deckK.use('paint', 0xcfd2d4);
  for (const zs of [-1, 1]) deckK.box(0, deck, zs * (W / 2 - 0.3), L, 1.1, 0.4);
  deckK.use('stone', 0xbdbab2);
  for (let x = -L / 2; x <= L / 2; x += side / 3) if (Math.abs(Math.abs(x) - tx) > 30 && Math.abs(x) > tx + 10) deckK.box(x, 0, 0, 3, deck - 2.5, W * 0.5);
  // The stays: fans from each tower to the deck.
  const stays = new Kit();
  stays.use('paint', 0xf0f0ec);
  const nStay = lite ? 6 : 14;
  for (const s of [-1, 1])
    for (const zs of [-1, 1])
      for (let i = 1; i <= nStay; i++) {
        const top: V = [s * tx, tower - 4 - (i * (tower - deck) * 0.35) / nStay, o.diamond ? zs * 1.5 : zs * (W / 2 + 2)];
        // one stay toward mid-span (direction -s), one toward the shore (+s)
        const inner = (i / nStay) * (span / 2 - 12), outer = (i / nStay) * (side - 12);
        stays.strut(top, [s * tx - s * inner, deck, zs * (W / 2 - 0.5)], 0.35, 0.35);
        stays.strut(top, [s * tx + s * outer, deck, zs * (W / 2 - 0.5)], 0.35, 0.35);
      }
  const lamps: V[] = [];
  for (let x = -L / 2; x <= L / 2; x += 25) for (const zs of [-1, 1]) lamps.push([x, deck + 6, zs * (W / 2 - 0.5)]);
  const [b0, b1] = o.life;
  return {
    id,
    site,
    parts: [
      { kit: towers, opts: { flood: 0xe8f0ff, floodK: 0.35 }, y0: 0, y1: tower, life: standing(b0, b0 + (b1 - b0) * 0.6), beacons: [[-tx, tower, 0], [tx, tower, 0]] },
      { kit: deckK, y0: 0, y1: deck, cut: 'x2', x0: -L / 2, x1: L / 2, life: standing(b0 + (b1 - b0) * 0.4, b1), glowPts: [{ pts: lamps, color: 0xffd9a0, size: 3 }] },
      { kit: stays, opts: { glow: 0xe8f0ff, glowK: 0.3 }, y0: deck, y1: tower, life: standing(b0 + (b1 - b0) * 0.5, b1) },
    ],
  };
}

export const nanpu = (lite: boolean) => stayed('nanpu', SITES.nanpu, { span: 423, side: 170, tower: 150, deck: 46, W: 30, diamond: false, life: [1988.9, 1991.9] }, lite);
export const yangpu = (lite: boolean) => stayed('yangpu', SITES.yangpu, { span: 602, side: 240, tower: 223, deck: 48, W: 32, diamond: true, life: [1991.4, 1993.8] }, lite);
