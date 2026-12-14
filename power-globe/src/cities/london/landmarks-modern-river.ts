import { Matrix4 } from 'three';

import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import type { Frame } from '../../city/layers/landmarks';
import { life, loft, SITES, tube } from './landmarks-modern-sites';

/**
 * London's 20th- and 21st-century landmarks on the Thames: Battersea Power
 * Station (1933-55), Bankside Power Station (1952-63) - Tate Modern from
 * 2000, with its Switch House of 2016, the Festival of Britain's Royal
 * Festival Hall, Skylon and Dome of Discovery (1951; the last two gone in
 * 1952), the Thames Barrier (1982), the Millennium Dome (1999), the London
 * Eye (2000) and the Millennium Bridge (2000).
 */

const BRICK = 0x8a5a40;

// ----------------------------------------------------------------- London Eye

/** The London Eye (1999-2000): a 120 m wheel on a cantilevered A-frame, 32 capsules round its rim, blue-lit at night. */
export function londonEye(lite: boolean): ModelDef {
  const HUB = 72, R = 60, n = lite ? 32 : 64;
  const k = new Kit();
  const P = (x: number, r: number, i: number): V => {
    const t = (i / n) * Math.PI * 2;
    return [x, HUB + Math.cos(t) * r, Math.sin(t) * r];
  };
  k.use('metal', 0xe4e6e6);
  // The rim: a triangular truss of three rings, braced.
  for (let i = 0; i < n; i++) {
    for (const [x, r] of [[-2.5, R], [2.5, R], [0, R - 3.6]] as [number, number][]) k.strut(P(x, r, i), P(x, r, i + 1), 0.7);
    if (!lite || i % 2 === 0) {
      k.strut(P(-2.5, R, i), P(0, R - 3.6, i + 1), 0.35);
      k.strut(P(2.5, R, i), P(0, R - 3.6, i + 1), 0.35);
    }
  }
  // The cable spokes, from both ends of the hub.
  const ns = lite ? 16 : 32;
  for (let i = 0; i < ns; i++) {
    const j = (i * n) / ns;
    k.strut([-9, HUB, 0], P(-2.5, R - 1, j), 0.22);
    k.strut([9, HUB, 0], P(2.5, R - 1, j + n / ns / 2), 0.22);
  }
  // Hub, spindle and the A-frame on the landward side, with its backstays.
  k.strut([-11, HUB, 0], [13, HUB, 0], 4.6, 4.6, true);
  k.strut([13, HUB - 2, -2], [46, 0, -24], 2.6, 2.6);
  k.strut([13, HUB - 2, 2], [46, 0, 24], 2.6, 2.6);
  k.strut([30, 36, -12], [30, 36, 12], 1.4);
  k.strut([13, HUB, 0], [84, 0, -9], 0.5);
  k.strut([13, HUB, 0], [84, 0, 9], 0.5);
  // The boarding platform on the river.
  k.use('stone', 0x8e9194);
  k.box(-1, 0, 0, 14, 2.6, 44);
  // The capsules: glass eggs on the outside of the rim.
  k.use('glass', 0xe1e8ec);
  const nc = 32;
  const m = new Matrix4();
  for (let i = 0; i < nc; i++) {
    const t = (i / nc) * Math.PI * 2;
    const y = HUB + Math.cos(t) * (R + 4.6), z = Math.sin(t) * (R + 4.6);
    m.makeRotationZ(Math.PI / 2).setPosition(0, y, z);
    k.at(m);
    k.latheSmooth([[0.01, -4.2], [1.4, -3.4], [2.0, -1.5], [2.1, 0], [2.0, 1.5], [1.4, 3.4], [0.01, 4.2]], lite ? 6 : 10);
    k.at(null);
  }
  const rim: V[] = [];
  for (let i = 0; i < n; i++) rim.push(P(0, R + 0.5, i));
  return {
    id: 'london-eye',
    site: SITES.eye,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 137,
        life: life(1998.85, 1999.8),
        opts: { glow: 0x5d8cff, glowK: 0.55 },
        glowPts: [{ pts: rim, color: 0x7aa6ff, size: lite ? 2.5 : 3.5 }],
        beacons: [[0, HUB + R + 9, 0]],
        cranes: [{ x: 30, z: 30, ry: 2.4 }],
        tag: 'eye',
      },
    ],
  };
}

// ----------------------------------------------------------- Millennium Dome

/** The Millennium Dome (1999, the O2 from 2007): a 365 m tent of white fabric hung from twelve yellow masts. */
export function millenniumDome(lite: boolean): ModelDef {
  const RE = 182, RS = 415, TOP = 50;
  const yAt = (r: number) => Math.sqrt(RS * RS - r * r) - (RS - TOP);
  const nr = lite ? 36 : 72;
  const rings = lite ? [182, 150, 110, 70, 30, 0] : [182, 165, 145, 120, 95, 70, 45, 22, 0];
  const roof = new Kit();
  roof.use('stone', 0xeceae3);
  // The fabric between the radial cables sags a little.
  const rows: V[][] = rings.map((r) => {
    const row: V[] = [];
    for (let j = 0; j <= nr; j++) {
      const t = (j / nr) * Math.PI * 2;
      const sag = j % 2 && r > 20 ? 0.9 * (r / RE) : 0;
      row.push([Math.cos(t) * r, Math.max(0.5, yAt(r) - sag), Math.sin(t) * r]);
    }
    return row;
  });
  roof.grid(rows);
  roof.use('matte', 0xcfcbc2);
  roof.lathe([[RE, 0], [RE, yAt(RE)]], nr);
  // The masts, leaning out, and their cables to the fabric.
  const masts = new Kit();
  masts.use('paint', 0xf0c419);
  for (let i = 0; i < 12; i++) {
    const t = ((i + 0.5) / 12) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const top: V = [c * 113, 100, s * 113];
    masts.strut([c * 101, 0, s * 101], top, 2.2, 2.2);
    if (!lite) for (const d of [-1.2, 1.2]) masts.strut([c * 101 - s * d, 0, s * 101 + c * d], [c * 113 - s * d * 0.3, 98, s * 113 + c * d * 0.3], 0.6);
    masts.use('metal', 0x8b8f92);
    for (const r of [40, 75, 150, 176]) masts.strut(top, [c * r, yAt(r) + 0.3, s * r], 0.15);
    for (const dt of [-0.12, 0.12]) masts.strut(top, [Math.cos(t + dt) * 140, yAt(140) + 0.3, Math.sin(t + dt) * 140], 0.15);
    masts.use('paint', 0xf0c419);
  }
  return {
    id: 'millennium-dome',
    site: SITES.dome,
    parts: [
      { kit: masts, y0: 0, y1: 101, life: life(1997.55, 1998.35), opts: { glow: 0xffd24a, glowK: 0.45 }, beacons: [[Math.cos(Math.PI / 12) * 113, 101, Math.sin(Math.PI / 12) * 113]], tag: 'masts' },
      { kit: roof, y0: 0, y1: TOP + 1, life: life(1998.3, 1999.85), opts: { flood: 0xf4efe6, floodK: 0.16 }, tag: 'dome' },
    ],
  };
}

// -------------------------------------------------------- Battersea Power Station

function chimney(k: Kit, x: number, z: number, y0: number, lite: boolean): void {
  k.use('stone', 0xe6e2d7);
  k.lathe([[4.7, y0], [4.3, y0 + 22], [3.8, 101.6]], lite ? 10 : 18);
  k.lathe([[4.2, 99.6], [4.2, 101.6], [0.1, 101.62]], lite ? 10 : 18);
  // The fluted plinth.
  k.use('stone', 0xd9d4c7);
  k.lathe([[6.4, y0 - 6], [6.4, y0], [4.7, y0 + 3]], 8, { cx: x, cz: z, flat: true, rot: Math.PI / 8 });
}

/** Battersea Power Station: Giles Gilbert Scott's brick temple of power, station A (1929-35, west) and B (1937-55, east), four white chimneys. */
export function battersea(lite: boolean): ModelDef {
  const half = (sx: number, last: boolean) => {
    const k = new Kit();
    const x0 = sx < 0 ? -80 : 36, x1 = sx < 0 ? -36 : 80;
    k.use('glass', BRICK);
    // Turbine hall and boiler house, stepped at the top in the Art Deco way.
    k.block(x0, 0, -80, x1, 38, 80);
    k.block(x0 + 3, 38, -77, x1 - 3, 42, 77);
    const b0 = sx < 0 ? -36 : 0, b1 = sx < 0 ? 0 : 36;
    k.block(b0, 0, -80, b1, 48, 80);
    k.block(b0 + (sx < 0 ? 2 : 0), 48, -78, b1 - (sx < 0 ? 0 : 2), 51, 78);
    k.use('roof', 0x4e4a46);
    k.block(x0 + 3, 42, -77, x1 - 3, 42.6, 77);
    k.block(b0, 51, -78, b1, 51.4, 78);
    const cx = sx * 30;
    for (const cz of last ? [-74] : [-74, 74]) {
      k.at(new Matrix4().makeTranslation(cx, 0, cz));
      chimney(k, 0, 0, 57, lite);
      k.at(null);
    }
    return k;
  };
  const lastChimney = new Kit();
  lastChimney.at(new Matrix4().makeTranslation(30, 0, 74));
  chimney(lastChimney, 0, 0, 57, lite);
  lastChimney.at(null);
  const opts = { win: { bay: 7, floor: 46, mx: 0.42, my: 0.08, glass: 0x2c2826, glassK: 0.9, lit: 0.35 }, flood: 0xffe2c0, floodK: 0.14 };
  return {
    id: 'battersea',
    site: SITES.battersea,
    parts: [
      {
        kit: half(-1, false),
        y0: 0,
        y1: 102,
        life: life(1929.4, 1934.6),
        opts,
        beacons: [[-30, 102, -74], [-30, 102, 74]],
        cranes: [{ x: -55, z: -20, ry: 0.4 }, { x: -20, z: 40, ry: 2 }],
        tag: 'a',
      },
      {
        kit: half(1, true),
        y0: 0,
        y1: 102,
        life: life(1937.6, 1944.6),
        opts,
        beacons: [[30, 102, -74]],
        cranes: [{ x: 55, z: 10, ry: 1.2 }],
        tag: 'b',
      },
      { kit: lastChimney, y0: 51, y1: 102, life: life(1953.7, 1955.3), opts, beacons: [[30, 102, 74]] },
    ],
  };
}

// ---------------------------------------------- Bankside Power Station / Tate Modern

/** Bankside Power Station (Gilbert Scott, 1952-63), Tate Modern from 2000 with the Lightbeam on its roof, and Herzog & de Meuron's Switch House (2016). */
export function bankside(_lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.bankside);
  const half = (sx: number) => {
    const k = new Kit();
    const x0 = sx < 0 ? -82 : 0, x1 = sx < 0 ? 0 : 82;
    k.use('glass', 0x7a4e37);
    k.block(x0, 0, -60, x1, 36, -5);
    k.block(x0, 0, -5, x1, 34, 30);
    k.use('roof', 0x55504b);
    k.block(x0 + (sx < 0 ? 1 : 0), 36, -59, x1 - (sx < 0 ? 0 : 1), 36.5, -6);
    // The turbine hall's long roof light.
    k.use('glass', 0x8d9aa2);
    k.block(x0, 34, 2, x1, 35.2, 22);
    return k;
  };
  const ch = new Kit();
  ch.use('glass', 0x7a4e37);
  ch.prismRing([[-6, -44], [6, -44], [6, -32], [-6, -32]], 36, 93);
  ch.prismRing([[-5.4, -43.4], [5.4, -43.4], [5.4, -32.6], [-5.4, -32.6]], 93, 99);
  // The Lightbeam (2000), and the Swiss Light at the chimney's top.
  const lb = new Kit();
  lb.use('glass', 0xdbe4e6);
  lb.block(-72, 36.5, -50, 72, 42, -16);
  lb.use('lamp', 0x9fb2b8);
  lb.prismRing([[-5.5, -43.5], [5.5, -43.5], [5.5, -32.5], [-5.5, -32.5]], 94, 98.6, false);
  // The Switch House, twisting to its top.
  const sw = new Kit();
  const [sx, sz] = loc(-0.09935, 51.50655);
  const base: [number, number][] = [[-34, -18], [-6, -27], [30, -20], [36, 8], [10, 26], [-30, 20]];
  const ring = (y: number, s: number, rot: number): V[] =>
    base.map(([x, z]) => {
      const c = Math.cos(rot), si = Math.sin(rot);
      return [sx + (x * c - z * si) * s, y, sz + (x * si + z * c) * s];
    });
  sw.use('glass', 0x8f5f46);
  loft(sw, [ring(0, 1, 0), ring(30, 0.82, 0.07), ring(64.5, 0.55, 0.15)], true);
  return {
    id: 'bankside',
    site: SITES.bankside,
    parts: [
      {
        kit: half(-1),
        y0: 0,
        y1: 37,
        life: life(1947.6, 1952.2),
        opts: { win: { bay: 6, floor: 36, mx: 0.44, my: 0.12, glass: 0x2a2725, glassK: 0.9, lit: 0.25 }, flood: 0xffe6c8, floodK: 0.07 },
        cranes: [{ x: -40, z: 0, ry: 0.6 }],
        tag: 'west',
      },
      {
        kit: ch,
        y0: 36,
        y1: 99,
        life: life(1950.3, 1952.6),
        opts: { win: { bay: 4, floor: 63, mx: 0.4, my: 0.03, glass: 0x5e3f2f, glassK: 0.4, lit: 0 }, flood: 0xffe6c8, floodK: 0.07 },
        beacons: [[0, 99.5, -38]],
      },
      {
        kit: half(1),
        y0: 0,
        y1: 37,
        life: life(1957.6, 1963.0),
        opts: { win: { bay: 6, floor: 36, mx: 0.44, my: 0.12, glass: 0x2a2725, glassK: 0.9, lit: 0.25 }, flood: 0xffe6c8, floodK: 0.07 },
        cranes: [{ x: 40, z: 0, ry: 2.2 }],
        tag: 'east',
      },
      {
        kit: lb,
        y0: 36,
        y1: 99,
        life: life(1998.9, 2000.3),
        opts: { win: { bay: 3, floor: 5.5, mx: 0.04, my: 0.1, glass: 0xb6c6ca, glassK: 0.5, lit: 0.95, warm: 0xfff3dc }, flood: 0xfff2d4, floodK: 0.4 },
        tag: 'lightbeam',
      },
      {
        kit: sw,
        y0: 0,
        y1: 64.5,
        life: life(2012.6, 2016.4),
        opts: { win: { bay: 0.9, floor: 1.3, mx: 0.32, my: 0.3, glass: 0x3a3330, glassK: 0.55, lit: 0.55 } },
        cranes: [{ x: sx, z: sz, ry: 0.8, ride: true }],
        tag: 'switch-house',
      },
    ],
  };
}

// ------------------------------------------------------------- Thames Barrier

/** The Thames Barrier at Woolwich (1974-82): concrete piers in the river under stainless-steel hoods, the gates down on the river bed between them. */
export function thamesBarrier(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.barrier);
  // The piers from OSM: [lon, lat, length m].
  const PIERS: [number, number, number][] = [
    [0.036699, 51.499007, 37], [0.036704, 51.498645, 50], [0.036816, 51.498276, 64], [0.036926, 51.497632, 65],
    [0.03702, 51.496985, 65], [0.037119, 51.496341, 65], [0.037204, 51.495696, 64], [0.037204, 51.495326, 50],
  ];
  const k = new Kit();
  const nl = lite ? 8 : 16, na = lite ? 6 : 10;
  for (const [lon, lat, L] of PIERS) {
    const [px, pz] = loc(lon, lat);
    const W = L > 60 ? 11 : 8.5;
    k.use('stone', 0xa29e95);
    k.box(px, -4, pz, W, 9, L);
    const big = L > 60, H = big ? 19 : L > 45 ? 13 : 9, HL = L * (big ? 0.62 : 0.55), HW = W * 0.5;
    // The hood: a curved steel shell, stepped in three overlapping sails.
    for (let s = 0; s < 3; s++) {
      const off = (s - 1) * HL * 0.18, h = H * (1 - Math.abs(s - 1) * 0.28), len = HL * (0.62 + (s === 1 ? 0.2 : 0));
      const rows: V[][] = [];
      for (let i = 0; i <= nl; i++) {
        const t = i / nl, e = Math.sin(Math.PI * t);
        const row: V[] = [];
        for (let j = 0; j <= na; j++) {
          const a = (Math.PI * j) / na;
          row.push([px + Math.cos(a) * HW * Math.pow(e, 0.35), 5 + Math.sin(a) * h * Math.pow(e, 0.7), pz + off + (t - 0.5) * len + Math.sin(a) * 2.2 * (1 - e)]);
        }
        rows.push(row);
      }
      k.use('metal', s === 1 ? 0xd2d6da : 0xbfc4c9);
      k.grid(rows);
    }
  }
  return {
    id: 'thames-barrier',
    site: SITES.barrier,
    parts: [{ kit: k, y0: -4, y1: 25, life: life(1974.6, 1982.6), opts: { glow: 0xdfe8ff, glowK: 0.22 }, cranes: [{ x: 0, z: 30, ry: 0.4 }, { x: 5, z: -90, ry: 2.1 }] }],
  };
}

// --------------------------------------------------------- Millennium Bridge

/** The Millennium Bridge (Foster, Caro, Arup; 2000): a blade of aluminium on low-slung cables from St Paul's to Bankside. */
export function millenniumBridge(lite: boolean): ModelDef {
  // Local x runs north along the bridge: south abutment at -168, piers at -60 and 84, north end at 165.
  const X0 = -168, X1 = 165, PIERS = [-60, 84];
  const deck = (x: number) => 7.5 + 2.2 * Math.sin((Math.PI * (x - X0)) / (X1 - X0));
  const k = new Kit();
  k.use('metal', 0xc7cacc);
  const step = lite ? 12 : 6;
  const dk: V[] = [];
  for (let x = X0; x < X1; x += step) dk.push([x, deck(x), 0]);
  dk.push([X1, deck(X1), 0]);
  tube(k, dk, 4, 0.7);
  for (const z of [-2.1, 2.1]) tube(k, dk.map(([x, y]): V => [x, y + 1.15, z]), 0.12, 0.12);
  // The cables, four a side, sagging between the arms.
  const anchors = [X0, ...PIERS, X1];
  for (const z of lite ? [-3.2, 3.2] : [-2.7, -3.5, 2.7, 3.5]) {
    for (let a = 0; a < anchors.length - 1; a++) {
      const x0 = anchors[a], x1 = anchors[a + 1];
      const pts: V[] = [];
      const n = lite ? 6 : 12;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t;
        pts.push([x, deck(x) + 0.4 - 2.3 * 4 * t * (1 - t) * (Math.abs(x1 - x0) / 144), z]);
      }
      tube(k, pts, 0.28, 0.28);
    }
  }
  // The Y-shaped arms on the piers, and the transverse arms along the deck.
  for (const x of PIERS) {
    const y = deck(x);
    k.strut([x, y - 7, 0], [x, y - 2.5, 0], 2.2, 2.2);
    k.strut([x, y - 2.5, 0], [x, y + 0.4, -4], 1.1);
    k.strut([x, y - 2.5, 0], [x, y + 0.4, 4], 1.1);
    k.use('stone', 0x9b968c);
    k.box(x, -4, 0, 5, y - 3, 9);
    k.use('metal', 0xc7cacc);
  }
  for (let x = X0 + 16; x < X1; x += lite ? 32 : 16) k.strut([x, deck(x) - 0.2, -4], [x, deck(x) - 0.2, 4], 0.35, 0.5);
  k.use('stone', 0x9b968c);
  k.box(X0 - 6, 0, 0, 12, deck(X0), 10);
  k.box(X1 + 6, 0, 0, 12, deck(X1), 10);
  const lamps: V[] = [];
  for (let x = X0; x <= X1; x += lite ? 16 : 8) for (const z of [-2.2, 2.2]) lamps.push([x, deck(x) + 0.2, z]);
  return {
    id: 'millennium-bridge',
    site: SITES.millBridge,
    parts: [
      {
        kit: k,
        y0: -4,
        y1: 12,
        cut: 'x2',
        x0: X0 - 12,
        x1: X1 + 12,
        life: life(1998.9, 2000.45),
        glowPts: [{ pts: lamps, color: 0xe8f0ff, size: lite ? 1.6 : 2.2 }],
      },
    ],
  };
}

// ---------------------------------------------------------- Festival of Britain

/** The Royal Festival Hall (1951): Portland stone and glass on the river, the auditorium's copper roof above. */
export function festivalHall(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('stone', 0xd8d2c4);
  k.block(-40, 0, -34, 40, 12, 36);
  k.block(-30, 12, -16, 30, 26, 22);
  k.use('glass', 0xd2cdc0);
  k.block(-38, 0, -41, 38, 20, -26);
  k.block(-41, 4, -26, -36, 18, 20);
  k.block(36, 4, -26, 41, 18, 20);
  // The copper vault over the auditorium.
  k.use('roof', 0x6f9585);
  const rows: V[][] = [];
  const n = lite ? 6 : 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -17 + 40 * t, y = 26 + 4.5 * Math.sin(Math.PI * t);
    rows.push([[-31, y, z], [31, y, z]]);
  }
  for (let i = 0; i < n; i++) k.quad(rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]);
  k.use('roof', 0x7a7772);
  k.block(-38, 20, -41, 38, 20.6, -26);
  return {
    id: 'royal-festival-hall',
    site: SITES.festivalHall,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 31,
        life: life(1949.25, 1951.33),
        opts: { win: { bay: 2.6, floor: 4, mx: 0.08, my: 0.14, glass: 0x3a4148, glassK: 0.8, lit: 0.75 }, flood: 0xfff1dc, floodK: 0.22 },
        cranes: [{ x: 0, z: 30, ry: 1.2 }],
      },
    ],
  };
}

/** The Skylon (1951-52): a steel cigar floating 15 m above the ground on cables, lit from within at night. */
export function skylon(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('paint', 0xc9d1d6);
  k.lathe([[0.05, 15], [1.1, 22], [2.0, 34], [2.35, 48], [2.0, 64], [1.1, 78], [0.05, 90]], lite ? 8 : 14);
  k.use('metal', 0x6d7276);
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * Math.PI * 2 + 0.4, c = Math.cos(t), s = Math.sin(t);
    const top: V = [c * 15, 21, s * 15];
    k.strut([c * 9, 0, s * 9], top, 0.9);
    k.strut(top, [0, 15.5, 0], 0.12);
    k.strut(top, [c * 2.1, 36, s * 2.1], 0.12);
    k.strut([c * 9, 0, s * 9], [0, 15.2, 0], 0.08);
  }
  return {
    id: 'skylon',
    site: SITES.skylon,
    parts: [{ kit: k, y0: 0, y1: 90, life: life(1950.95, 1951.33, 1952.3, 1952.4), opts: { glow: 0xd6ecff, glowK: 1.7 }, beacons: [[0, 90.5, 0]] }],
  };
}

/** The Dome of Discovery (1951-52): 111 m of aluminium dome on a ring of raking struts. */
export function domeOfDiscovery(lite: boolean): ModelDef {
  const R = 55.5, RS = 90.6, TOP = 28;
  const yAt = (r: number) => Math.sqrt(RS * RS - r * r) - (RS - TOP);
  const k = new Kit();
  k.use('metal', 0xb9bfc4);
  const prof: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const r = R * (1 - i / 8);
    prof.push([Math.max(0.01, r), yAt(r)]);
  }
  k.latheSmooth(prof, lite ? 24 : 48);
  const ns = lite ? 12 : 24;
  k.use('metal', 0x8e9398);
  for (let i = 0; i < ns; i++) {
    const t = (i / ns) * Math.PI * 2, t1 = ((i + 0.5) / ns) * Math.PI * 2;
    const edge: V = [Math.cos(t1) * (R - 1), yAt(R - 1), Math.sin(t1) * (R - 1)];
    k.strut([Math.cos(t) * 47, 0, Math.sin(t) * 47], edge, 0.9);
    k.strut([Math.cos(t + (Math.PI * 2) / ns) * 47, 0, Math.sin(t + (Math.PI * 2) / ns) * 47], edge, 0.9);
  }
  k.use('glass', 0xa9b1b6);
  k.lathe([[46, 0], [46, 7.5]], lite ? 16 : 32);
  return {
    id: 'dome-of-discovery',
    site: SITES.domeDiscovery,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: TOP + 1,
        life: life(1950.6, 1951.33, 1952.3, 1952.4),
        opts: { win: { bay: 3, floor: 7.5, mx: 0.06, my: 0.08, glass: 0x33393e, glassK: 0.8, lit: 0.8 }, flood: 0xeaf2ff, floodK: 0.2 },
      },
    ],
  };
}
