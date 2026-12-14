import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { bowl, life, ringPts, wing, type Frame, type Ring } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Paris 1955-1977: the UNESCO headquarters (the Y of Breuer, Nervi and
 * Zehrfuss, 1958), the CNIT's three-pointed concrete shell at La Défense
 * (1958), the round Maison de la Radio (1963), the Tour Montparnasse (1973,
 * 210 m - for 38 years the tallest office tower in France), the new Parc des
 * Princes (1972) and the Centre Pompidou (Piano and Rogers, 1977).
 */

const CONCRETE = 0xcdc8bd;
const FLOOD = 0xffe2b0;

// ----------------------------------------------------------------- UNESCO

/** UNESCO (1955-1958): three curved wings on pilotis, the concave front (-z) facing the Place de Fontenoy. */
export function unesco(lite: boolean): ModelDef {
  const k = new Kit();
  const arms: [number, number][] = [[0, 1], [0.866, -0.5], [-0.866, -0.5]];
  for (const [i, [dx, dz]] of arms.entries()) {
    const line: [number, number][] = [];
    for (let s = 0; s <= 4; s++) {
      const r = 6 + s * 15;
      // Each wing bows gently (the concave curve of the front).
      const bend = (i === 0 ? 0 : 1) * 0.0022 * r * r;
      line.push([dx * r + (i === 1 ? -bend * 0.5 : i === 2 ? -bend * 0.5 : 0), dz * r - bend]);
    }
    k.use('glass', 0xd9d6cd);
    wing(k, line, 16.5, 5, 30);
    k.use('roof', 0x9a9a94);
    wing(k, line, 17.2, 30, 31);
    // The pilotis.
    k.use('stone', CONCRETE);
    for (const [x, z] of line) k.lathe([[0.9, 0], [0.9, 5]], 6, { cx: x, cz: z, flat: true });
  }
  // The conference hall's folded concrete roof, behind.
  k.use('stone', CONCRETE);
  for (let i = 0; i < (lite ? 4 : 8); i++) {
    const n = lite ? 4 : 8;
    const x0 = -36 + (72 * i) / n, x1 = -36 + (72 * (i + 1)) / n;
    k.quad([x0, 9, 78], [(x0 + x1) / 2, 13, 78], [(x0 + x1) / 2, 13, 112], [x0, 9, 112]);
    k.quad([(x0 + x1) / 2, 13, 78], [x1, 9, 78], [x1, 9, 112], [(x0 + x1) / 2, 13, 112]);
  }
  k.use('glass', 0xc9c5bb);
  k.block(-36, 0, 78, 36, 9, 112);
  return {
    id: 'unesco',
    site: SITES.unesco,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.12, win: { bay: 1.8, floor: 3.2, mx: 0.12, my: 0.26, glass: 0x34414a, glassK: 0.85, lit: 0.6 } },
        y0: 0,
        y1: 31,
        life: life(1955.6, 1958.8),
        cranes: [{ x: 0, z: 0, ry: 1.2, ride: false }],
      },
    ],
  };
}

// ------------------------------------------------------------------- CNIT

/** The CNIT (1956-1958): a thin double concrete shell on three points 218 m apart, 46 m at the crown, glazed on all three sides. */
export function cnit(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.cnit);
  const T: [number, number][] = [loc(2.24022, 48.893752), loc(2.237792, 48.892652), loc(2.240452, 48.891814)];
  const cx = (T[0][0] + T[1][0] + T[2][0]) / 3, cz = (T[0][1] + T[1][1] + T[2][1]) / 3;
  const k = new Kit();
  const NE = lite ? 8 : 16, NR = lite ? 5 : 9;
  const edgeH = (u: number) => 34 * Math.pow(Math.sin(Math.PI * u), 0.75);
  const rows: { pts: V[]; e: number }[] = [];
  for (let e = 0; e < 3; e++) {
    const a = T[e], b = T[(e + 1) % 3];
    for (let i = 0; i < NE; i++) {
      const u = i / NE;
      const bx = a[0] + (b[0] - a[0]) * u, bz = a[1] + (b[1] - a[1]) * u;
      const row: V[] = [];
      for (let j = 0; j <= NR; j++) {
        const s = Math.max(0.03, j / NR);
        const h = 46 + (edgeH(u) - 46) * Math.pow(s, 1.7) - 5 * Math.sin(Math.PI * s) * (1 - Math.abs(Math.sin(Math.PI * u)));
        row.push([cx + (bx - cx) * s, h, cz + (bz - cz) * s]);
      }
      rows.push({ pts: row, e });
    }
  }
  for (let i = 0; i < rows.length; i++) {
    k.use('roof', i % 2 ? 0xd2cec4 : 0xbdb8ad);
    k.grid([rows[i].pts, rows[(i + 1) % rows.length].pts]);
  }
  // The crown's cap, where the vaults meet.
  k.use('roof', 0xc9c4b9);
  k.lathe([[0.01, 46.1], [9, 45.6]], 12, { cx, cz });
  // The glass walls under the three arches.
  k.use('curtain', 0xa9b4b8);
  for (let e = 0; e < 3; e++) {
    const a = T[e], b = T[(e + 1) % 3];
    for (let i = 0; i < NE; i++) {
      const u0 = i / NE, u1 = (i + 1) / NE;
      const p0: [number, number] = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
      const p1: [number, number] = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
      k.quad([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], [p1[0], edgeH(u1) - 0.6, p1[1]], [p0[0], edgeH(u0) - 0.6, p0[1]]);
    }
  }
  // The three abutments.
  k.use('stone', CONCRETE);
  for (const [x, z] of T) k.box(x * 0.97 + cx * 0.03, 0, z * 0.97 + cz * 0.03, 9, 3, 9);
  return {
    id: 'cnit',
    site: SITES.cnit,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.18, curtain: { bay: 3, floor: 4, mx: 0.05, my: 0.08, glass: 0x3b4a56, glassK: 0.85, lit: 0.85 } },
        y0: 0,
        y1: 47,
        life: life(1956.5, 1957.95),
        cranes: [
          { x: cx, z: cz, ry: 0.4, ride: false },
          { x: cx + 40, z: cz - 20, ry: 2.5, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------- Maison de la Radio

/** The Maison de la Radio (Henry Bernard, 1960-1963): a ring of studios 500 m round and its 68 m archive tower, in aluminium and glass. */
export function radio(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 28 : 56;
  k.use('glass', 0xc9cdd0);
  k.lathe([[56, 0], [56, 24]], seg);
  k.lathe([[80, 24], [80, 0]], seg);
  k.use('roof', 0x8f9396);
  k.lathe([[56, 24], [80, 24]], seg);
  // The inner ring of studios round the courtyard and the tower.
  k.use('glass', 0xc4c8cb);
  k.lathe([[30, 0], [30, 14], [44, 14], [44, 0]], seg);
  k.use('glass', 0xd0d3d5);
  k.box(0, 0, 0, 24, 68, 24);
  k.use('roof', 0x8f9396);
  k.box(0, 68, 0, 24.6, 1.2, 24.6);
  return {
    id: 'radio',
    site: SITES.radio,
    parts: [
      {
        kit: k,
        opts: { flood: 0xdfe8ff, floodK: 0.08, win: { bay: 1.6, floor: 3.4, mx: 0.06, my: 0.4, glass: 0x2f3a44, glassK: 0.85, lit: 0.6 } },
        y0: 0,
        y1: 69.2,
        life: life(1960.1, 1963.9),
        beacons: [[0, 69.5, 0]],
        cranes: [
          { x: 0, z: 0, ry: 0.4, ride: true },
          { x: 68, z: 0, ry: 2.6, ride: false },
        ],
      },
    ],
  };
}

// ----------------------------------------------------------- Montparnasse

/** The Tour Montparnasse (1969-1973): 59 floors, 210 m, a lens in plan (62 by 39 m), in dark bronze glass. */
export function montparnasse(lite: boolean): ModelDef {
  const k = new Kit();
  const n = lite ? 12 : 22;
  const lens = (s: number): Ring => {
    const top: Ring = [], bot: Ring = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const z = (5 + 14.5 * (1 - u * u)) * s;
      top.push([u * 31 * s, -z]);
      bot.push([u * 31 * s, z]);
    }
    return [...top, ...bot.reverse().slice(1, -1)];
  };
  k.use('curtain', 0x5b544c);
  k.prismRing(lens(1), 0, 198);
  // The crown: the 56th-floor restaurant band and the roof terrace's dark parapet.
  k.use('paint', 0x2d2a27);
  k.prismRing(lens(1.01), 198, 202);
  k.use('curtain', 0x3f3a35);
  k.prismRing(lens(0.97), 202, 207);
  k.use('roof', 0x5d5b58);
  k.prismRing(lens(0.6), 207, 210);
  // The shopping centre at its foot (Centre Maine-Montparnasse, 1973).
  k.use('glass', 0xbab3a6);
  k.box(-20, 0, 52, 120, 12, 60, 0);
  return {
    id: 'montparnasse',
    site: SITES.montparnasse,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.4, floor: 3.4, mx: 0.07, my: 0.2, glass: 0x3e3a35, glassK: 0.55, lit: 0.6, warm: 0xffd8a8 }, glow: 0xffd8a8, glowK: 0.06 },
        y0: 0,
        y1: 210,
        life: life(1969.55, 1972.9),
        beacons: [[24, 210.5, 0], [-24, 210.5, 0], [0, 210.5, 8], [0, 210.5, -8]],
        cranes: [
          { x: 10, z: 3, ry: 0.6, ride: true },
          { x: -12, z: -3, ry: 3.8, ride: true },
        ],
        tag: 'montparnasse',
      },
    ],
  };
}

// ------------------------------------------------------------- Pompidou

/**
 * The Centre Pompidou (Piano, Rogers and Franchini; 1971-1977): a glass box
 * 166 m long and 42 m high inside its white steel frame, its services worn
 * outside on the rue du Renard (+z) in their code colours (blue for air,
 * green for water, yellow for electricity, red for movement), and the
 * escalator's glass tube climbing the piazza front (-z).
 */
export function pompidou(lite: boolean): ModelDef {
  const k = new Kit();
  const X = 83, Z = 24, H = 42, ZO = 30;
  k.use('curtain', 0xa8b4b8);
  k.block(-X, 0, -Z, X, H, Z);
  k.use('roof', 0xd6d6d2);
  k.block(-X, H, -Z, X, H + 0.8, Z);
  // The frame: columns on two lines each side, floor beams, cross bracing.
  k.use('paint', 0xeeeeea);
  const bays = 13;
  for (let i = 0; i <= bays; i++) {
    const x = -X + (2 * X * i) / bays;
    for (const z of [-ZO, -Z, Z, ZO]) k.lathe([[0.45, 0], [0.45, H + 1]], 6, { cx: x, cz: z, flat: true });
    for (let f = 1; f <= 6; f++) for (const s of [-1, 1]) k.strut([x, f * 7, s * Z], [x, f * 7, s * ZO], 0.7, 1.1);
  }
  for (let f = 1; f <= 6; f++) for (const z of [-ZO, ZO]) k.strut([-X, f * 7, z], [X, f * 7, z], 0.5);
  if (!lite)
    for (let i = 0; i < bays; i++) {
      const x0 = -X + (2 * X * i) / bays, x1 = -X + (2 * X * (i + 1)) / bays;
      for (let f = 0; f < 6; f++)
        for (const z of [-ZO, ZO]) {
          k.strut([x0, f * 7 + 0.5, z], [x1, f * 7 + 7, z], 0.18);
          k.strut([x1, f * 7 + 0.5, z], [x0, f * 7 + 7, z], 0.18);
        }
    }
  // The services on the rue du Renard front.
  const COLS = [0x2f6db5, 0x3c9a4b, 0xf0c419, 0xd23b2b];
  const nd = lite ? 18 : 36;
  for (let i = 0; i < nd; i++) {
    const x = -X + 3 + ((2 * X - 6) * i) / (nd - 1);
    const c = COLS[i % 4];
    const r = c === 0x2f6db5 ? 1.6 : 0.9;
    k.use('paint', c);
    k.lathe([[r, 0], [r, H + (c === 0x2f6db5 ? 6 : 1)]], 8, { cx: x, cz: ZO + 2.4 });
  }
  // The roof's big air intakes.
  k.use('paint', 0xeeeeea);
  for (const [x, z] of [[-60, 10], [-40, 14], [40, 12], [62, 8]] as [number, number][]) {
    k.lathe([[2.4, H], [2.4, H + 6]], 10, { cx: x, cz: z });
    k.box(x, H + 6, z - 2.4, 4.8, 2.4, 6);
  }
  // The escalator tube zig-zagging up the piazza front, with its red underside.
  const tube = (a: V, b: V) => {
    k.use('curtain', 0xc9d4d8);
    k.strut(a, b, 3.4, 3.2);
    k.use('paint', 0xc8352a);
    k.strut([a[0], a[1] - 1.8, a[2]], [b[0], b[1] - 1.8, b[2]], 3.2, 0.5);
  };
  const zt = -ZO - 3;
  for (let f = 0; f < 5; f++) {
    const y0 = 3 + f * 7.8, y1 = y0 + 7.8;
    const x0 = -66 + f * 26, x1 = x0 + 22;
    tube([x0, y0, zt], [x1, y1, zt]);
    if (f < 4) tube([x1, y1, zt], [x1 + 4, y1, zt]);
  }
  tube([64, 42, zt], [X, 42, zt]);
  return {
    id: 'pompidou',
    site: SITES.pompidou,
    parts: [
      {
        kit: k,
        opts: { glow: 0xfff4e6, glowK: 0.12, curtain: { bay: 2.2, floor: 7, mx: 0.04, my: 0.06, glass: 0x51606a, glassK: 0.7, lit: 0.95, warm: 0xfff1d8 } },
        y0: 0,
        y1: 50,
        life: life(1971.6, 1976.95),
        cranes: [
          { x: -40, z: 0, ry: 0.4, ride: false },
          { x: 40, z: 0, ry: 3.2, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------- Parc des Princes

/** The Parc des Princes (Roger Taillibert, 1970-1972): an oval of 50 cantilevered concrete ribs over the stands, x along its long axis. */
export function parcPrinces(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 28 : 56;
  bowl(k, 112, 98, 22, 58, 40, 105, 68, seg, CONCRETE, 0x7b7f86);
  // The roof ring.
  k.use('roof', 0xd8d4ca);
  k.rings([[118, 104, 31], [86, 72, 29.5]], seg);
  // The ribs: outside the stands, rising and leaning out to the roof's rim.
  k.use('stone', 0xe2ded5);
  const nr = lite ? 26 : 50;
  for (let i = 0; i < nr; i++) {
    const t = (i / nr) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    k.strut([c * 108, 0, s * 94], [c * 116, 16, s * 102], 2.4, 1.6);
    k.strut([c * 116, 16, s * 102], [c * 119, 31, s * 105], 2.0, 1.4);
    k.strut([c * 119, 31, s * 105], [c * 88, 30, s * 74], 1.5, 2.0);
  }
  const lamps = ringPts(lite ? 16 : 32, 87, 73, 29);
  return {
    id: 'parc-des-princes',
    site: SITES.parcPrinces,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef3ff, floodK: 0.28 },
        y0: 0,
        y1: 32,
        life: life(1970.1, 1972.4),
        glowPts: [{ pts: lamps, color: 0xf4f8ff, size: lite ? 4 : 6 }],
        cranes: [
          { x: 60, z: 0, ry: 0.5, ride: false },
          { x: -60, z: 0, ry: 3.6, ride: false },
        ],
      },
    ],
  };
}
