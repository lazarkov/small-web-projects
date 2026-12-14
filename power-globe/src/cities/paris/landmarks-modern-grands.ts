import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { bowl, chamfer, frustum, life, ringPts, superRing, type Frame } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Paris 1979-1998, the "Grands Projets" and their time: the Forum des Halles
 * (1979; its glass pavilions gave way to the Canopée in 2011-2016), the
 * Louvre Pyramid (1989), the Grande Arche (1989), La Villette's Géode (1985)
 * and Cité des Sciences (1986), the Opéra Bastille (1989), the Institut du
 * monde arabe (1987), the Palais omnisports de Bercy (1984), the Finance
 * Ministry's Bercy bridge-building (1988), the Bibliothèque nationale's four
 * open-book towers (1996) and the Stade de France (1998).
 */

const FLOOD = 0xffe2b0;
const GLASS_WARM = { bay: 2.6, floor: 3.4, mx: 0.05, my: 0.12, glass: 0x3b4955, glassK: 0.85, lit: 0.8 };

// -------------------------------------------------------------- Les Halles

/** The Forum des Halles: Willerval's glass "umbrella" pavilions (1979-1983, gone 2011) and the Canopée (2011-2016), x along the garden's axis. */
export function halles(lite: boolean): ModelDef {
  // The pavilions: rows of square glass umbrellas, two and three storeys, round the Forum's sunken patio.
  const p = new Kit();
  p.use('glass', 0xb9bfbd);
  for (const [x, z, h] of [[-50, -30, 9], [-28, -32, 12], [-6, -34, 9], [16, -32, 12], [38, -30, 9], [-50, 30, 9], [-28, 32, 12], [-6, 34, 9], [16, 32, 12], [38, 30, 9]] as [number, number, number][]) {
    p.box(x, 0, z, 18, h, 16);
    p.use('roof', 0x8d9799);
    p.hip(x, h, z, 19, 17, 3.2);
    p.use('glass', 0xb9bfbd);
  }
  // The Canopée: a vast undulating roof of glass louvres on steel, 14 m up, over the Forum's entrances.
  const c = new Kit();
  const nx = lite ? 10 : 22, nz = lite ? 6 : 12;
  const rows: V[][] = [];
  for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1;
    const row: V[] = [];
    for (let j = 0; j <= nz; j++) {
      const v = (j / nz) * 2 - 1;
      const r = Math.max(Math.abs(u), Math.abs(v) * 0.92);
      // The roof rises from 9 m at its rim to 14.5 m and dips toward the patio in the middle (the "leaf").
      row.push([u * 72, 9 + 5.5 * Math.sin(Math.PI * Math.min(1, r * 1.25)) + 1.2 * Math.cos(u * Math.PI * 3), v * 48]);
    }
    rows.push(row);
  }
  c.use('glass', 0xc4bb8a);
  c.grid(rows);
  c.use('paint', 0xdedbd2);
  for (let i = 0; i <= nx; i += 2) for (let j = 0; j < nz; j++) c.strut(rows[i][j], rows[i][j + 1], 0.6, 0.9);
  // The buildings under it, and its steel legs.
  c.use('glass', 0xc5c4bb);
  c.block(-62, 0, -44, 62, 10, -22);
  c.block(-62, 0, 22, 62, 10, 44);
  c.use('paint', 0xdedbd2);
  for (const [x, z] of [[-40, 0], [0, 0], [40, 0]] as [number, number][]) c.lathe([[1.4, 0], [1.4, 14.5]], 8, { cx: x, cz: z });
  return {
    id: 'halles',
    site: SITES.halles,
    parts: [
      { kit: p, opts: { flood: FLOOD, floodK: 0.1, win: { ...GLASS_WARM, bay: 2.4, floor: 3.6 } }, y0: 0, y1: 16, life: life(1979.3, 1983.6, 2010.6, 2011.4) },
      {
        kit: c,
        opts: { glow: 0xffefc8, glowK: 0.15, flood: 0xffe6a8, floodK: 0.4, win: GLASS_WARM },
        y0: 0,
        y1: 17,
        life: life(2011.6, 2016.3),
        cranes: [
          { x: -30, z: 0, ry: 0.5, ride: false },
          { x: 35, z: 5, ry: 3.4, ride: false },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- Pyramid

/** The Louvre Pyramid (I. M. Pei, 1985-1989): 35.4 m square, 21.6 m high, three small pyramids and the triangular pools. */
export function pyramid(lite: boolean): ModelDef {
  const k = new Kit();
  const pyr = (cx: number, cz: number, s: number, h: number) => {
    const a = s / 2;
    const top: V = [cx, h, cz];
    const c: V[] = [[cx - a, 0, cz - a], [cx + a, 0, cz - a], [cx + a, 0, cz + a], [cx - a, 0, cz + a]];
    for (let i = 0; i < 4; i++) k.tri(c[i], c[(i + 1) % 4], top);
  };
  k.use('glass', 0x9fb2ba);
  pyr(0, 0, 35.4, 21.6);
  for (const [x, z] of [[0, -38], [-38, 0], [0, 38]] as [number, number][]) pyr(x, z, 8, 4.9);
  // The steel net seen through the glass: the four ridges.
  k.use('metal', 0x8b9094);
  for (const [x, z] of [[-17.7, -17.7], [17.7, -17.7], [17.7, 17.7], [-17.7, 17.7]] as [number, number][]) k.strut([x, 0, z], [0, 21.6, 0], 0.35);
  // The granite court and its triangular pools (seven basins round the pyramid).
  k.use('stone', 0xbdb8ae);
  k.block(-46, -0.1, -46, 46, 0.12, 46);
  k.use('glass', 0x33505e);
  const pool = (a: [number, number], b: [number, number], c: [number, number]) => k.tri([a[0], 0.2, a[1]], [b[0], 0.2, b[1]], [c[0], 0.2, c[1]]);
  for (const s of [-1, 1]) {
    pool([s * 20, -20], [s * 44, -20], [s * 44, -44]);
    pool([s * 20, 20], [s * 44, 20], [s * 44, 44]);
    pool([s * 20, -20], [s * 20, -44], [s * 44, -44]);
  }
  pool([-20, 20], [20, 20], [0, 44]);
  void lite;
  return {
    id: 'pyramid',
    site: SITES.pyramid,
    parts: [
      {
        kit: k,
        // The panes slope too much for the window shader: they glow by the flood instead (lit from within at night).
        opts: { flood: 0xffe2b0, floodK: 0.85, win: { bay: 2.9, floor: 1.9, mx: 0.04, my: 0.06, glass: 0x8ba0aa, glassK: 0.6, lit: 1 }, glow: 0xfff0d0, glowK: 0.3 },
        y0: -0.1,
        y1: 22,
        life: life(1985.5, 1988.95),
        cranes: [{ x: 22, z: 22, ry: 2.4, ride: false }],
        tag: 'pyramid',
      },
    ],
  };
}

// ----------------------------------------------------------- Grande Arche

/**
 * The Grande Arche (Johan Otto von Spreckelsen, 1985-1989): a hollow cube
 * 110 m high on the historical axis (along x here), white Carrara marble
 * outside, glass inside, with the "Nuage" canopy in its opening.
 */
export function grandeArche(lite: boolean): ModelDef {
  const k = new Kit();
  const D = 56, W = 54, T = 18, H = 110, R = 93;
  k.use('stone', 0xeeeeea);
  // The two legs (office floors) and the roof's slab, and the base.
  k.block(-D, 0, -W, D, R, -W + T);
  k.block(-D, 0, W - T, D, R, W);
  k.block(-D, R, -W, D, H, W);
  k.block(-D, -1, -W + T, D, 6, W - T);
  // The glass faces on the opening's sides.
  k.use('curtain', 0x9db0bb);
  k.block(-D + 2, 6, -W + T - 0.4, D - 2, R - 1, -W + T + 0.1);
  k.block(-D + 2, 6, W - T - 0.1, D - 2, R - 1, W - T + 0.4);
  k.block(-D + 2, R - 0.4, -W + T, D - 2, R + 0.1, W - T);
  // The Nuage: a white tensile canopy hung in the opening.
  k.use('matte', 0xf4f4f0);
  const nn = lite ? 4 : 8;
  for (let i = 0; i < nn; i++) {
    const x0 = -30 + (60 * i) / nn, x1 = -30 + (60 * (i + 1)) / nn;
    const y0 = 28 + (i % 2) * 3, y1 = 28 + ((i + 1) % 2) * 3;
    k.quad([x0, y0, -26], [x1, y1, -26], [x1, y1, 26], [x0, y0, 26]);
  }
  // The panoramic lifts' frames.
  k.use('metal', 0x9aa0a4);
  for (const z of [-10, 10]) k.strut([10, 6, z], [10, R, z], 1.2);
  return {
    id: 'grande-arche',
    site: SITES.arche,
    parts: [
      {
        kit: k,
        opts: { flood: 0xf2f4ff, floodK: 0.18, win: { bay: 2.8, floor: 3.6, mx: 0.15, my: 0.3, glass: 0x51606b, glassK: 0.55, lit: 0.55 }, curtain: GLASS_WARM },
        y0: -1,
        y1: 110,
        life: life(1985.6, 1988.95),
        beacons: [[D, 110.4, W], [-D, 110.4, -W], [D, 110.4, -W], [-D, 110.4, W]],
        cranes: [
          { x: 0, z: -W + 9, ry: 0.4, ride: true },
          { x: 0, z: W - 9, ry: 3.6, ride: true },
        ],
        tag: 'arche',
      },
    ],
  };
}

// ----------------------------------------------------------- La Villette

/** La Géode (Adrien Fainsilber, 1983-1985): a 36 m sphere of polished steel on its pool. */
export function geode(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('metal', 0xdfe5ea);
  k.sphere(0, 18, 0, 18, lite ? 20 : 36, lite ? 12 : 22);
  k.use('glass', 0x2c4a5a);
  k.lathe([[0, 0.1], [32, 0.1]], lite ? 16 : 32);
  return { id: 'geode', site: SITES.geode, parts: [{ kit: k, opts: { glow: 0x9fc4ff, glowK: 0.2 }, y0: 0, y1: 36, life: life(1983.6, 1985.4) }] };
}

/** The Cité des Sciences et de l'Industrie (1981-1986), in the unfinished La Villette auction hall: a glass and steel box with its domes and greenhouses. */
export function cite(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0x9aa6ad);
  k.block(-138, 0, -54, 138, 34, 54);
  k.use('roof', 0x6d7479);
  k.block(-139, 34, -55, 139, 35.4, 55);
  // The two cupolas on the roof.
  k.use('curtain', 0xb8c6cf);
  for (const x of [-35, 35]) k.latheSmooth([[17, 35.4], [15, 41], [9, 46], [1, 47.5]], lite ? 12 : 24, x, 0);
  // The three greenhouses on the park front (+z).
  for (const x of [-34, 0, 34]) k.box(x, 0, 58, 32, 32, 8);
  // Steel frame.
  k.use('paint', 0xc9ced2);
  for (let x = -138; x <= 138; x += lite ? 46 : 23) for (const z of [-54, 54]) k.box(x, 0, z, 1.2, 35.4, 1.2);
  return {
    id: 'cite-des-sciences',
    site: SITES.cite,
    parts: [
      {
        kit: k,
        opts: { flood: 0xdfe8ff, floodK: 0.08, win: { bay: 3.2, floor: 4.2, mx: 0.05, my: 0.1, glass: 0x354754, glassK: 0.8, lit: 0.6 }, curtain: GLASS_WARM },
        y0: 0,
        y1: 48,
        life: life(1981.7, 1986.2),
        cranes: [{ x: 0, z: 0, ry: 1.2, ride: false }],
      },
    ],
  };
}

// ---------------------------------------------------------- Opéra Bastille

/** The Opéra Bastille (Carlos Ott, 1984-1989): x runs SSE; the curved glass front on the Place de la Bastille at -x, the fly tower behind. */
export function bastille(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xd8d8d4);
  k.block(-110, 0, -55, 140, 30, 50);
  k.block(-60, 30, -45, 80, 40, 40);
  // The stage and fly tower.
  k.block(10, 40, -32, 90, 56, 32);
  // The curved front: quarter drums of glass stepping up.
  k.use('curtain', 0x9fb1bd);
  k.lathe([[52, 0], [52, 34]], lite ? 10 : 20, { cx: -110, cz: 0, a0: Math.PI / 2, a1: Math.PI * 1.5 });
  k.lathe([[40, 34], [40, 46]], lite ? 10 : 20, { cx: -95, cz: 0, a0: Math.PI / 2, a1: Math.PI * 1.5 });
  k.use('roof', 0xc1c2c0);
  k.lathe([[0, 34], [52, 34]], lite ? 10 : 20, { cx: -110, cz: 0, a0: Math.PI / 2, a1: Math.PI * 1.5 });
  k.lathe([[0, 46], [40, 46]], lite ? 10 : 20, { cx: -95, cz: 0, a0: Math.PI / 2, a1: Math.PI * 1.5 });
  // The great square frame on the front (the "arch" of the entrance).
  k.use('stone', 0xe2e2de);
  k.block(-166, 0, -26, -160, 34, -20);
  k.block(-166, 0, 20, -160, 34, 26);
  k.block(-166, 28, -26, -160, 34, 26);
  return {
    id: 'opera-bastille',
    site: SITES.bastille,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef2ff, floodK: 0.14, win: { bay: 3.3, floor: 3.3, mx: 0.08, my: 0.08, glass: 0x9aa5ad, glassK: 0.3, lit: 0.4 }, curtain: { ...GLASS_WARM, lit: 0.95 } },
        y0: 0,
        y1: 56,
        life: life(1984.6, 1989.5),
        cranes: [
          { x: 50, z: 0, ry: 0.5, ride: false },
          { x: -60, z: 10, ry: 3.6, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------------- IMA

/** The Institut du monde arabe (Jean Nouvel, 1981-1987): a metal-and-glass block whose south front is a screen of 240 light-sensitive diaphragms. */
export function ima(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0xb7bec4);
  k.block(-38.5, 0, -17.5, 38.5, 32, 17.5);
  // The curved north wing along the Seine.
  k.use('glass', 0xc7cdd1);
  k.lathe([[60, 0], [60, 26]], lite ? 8 : 16, { cx: 0, cz: 70, a0: -Math.PI * 0.72, a1: -Math.PI * 0.28 });
  k.use('roof', 0x8c9296);
  k.block(-38.5, 32, -17.5, 38.5, 33, 17.5);
  return {
    id: 'ima',
    site: SITES.ima,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 3, floor: 3, mx: 0.2, my: 0.2, glass: 0x56636c, glassK: 0.8, lit: 0.7, warm: 0xd8e6ff }, win: GLASS_WARM },
        y0: 0,
        y1: 33,
        life: life(1981.8, 1987.8),
        cranes: [{ x: 0, z: 0, ry: 0.4, ride: false }],
      },
    ],
  };
}

// --------------------------------------------------------- Bercy Arena

/** The Palais omnisports de Paris-Bercy (1979-1984; Accor Arena): a truncated pyramid of grass slopes under a steel and glass top. */
export function arena(lite: boolean): ModelDef {
  const k = new Kit();
  void lite;
  k.use('matte', 0x6f8d48);
  frustum(k, chamfer(0, 0, 210, 180, 30), 0, chamfer(0, 0, 130, 106, 18), 28, false);
  k.use('glass', 0xa8b0b4);
  frustum(k, chamfer(0, 0, 130, 106, 18), 28, chamfer(0, 0, 124, 100, 16), 38, true);
  // The space frame on top.
  k.use('metal', 0x7d878e);
  frustum(k, chamfer(0, 0, 124, 100, 16), 38, chamfer(0, 0, 70, 56, 10), 44, true);
  return {
    id: 'bercy-arena',
    site: SITES.arena,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef6ff, floodK: 0.12, win: { bay: 3, floor: 2.5, mx: 0.1, my: 0.1, glass: 0x3a4650, glassK: 0.8, lit: 0.8 } },
        y0: 0,
        y1: 44,
        life: life(1979.8, 1984.1),
        cranes: [
          { x: 30, z: 0, ry: 0.5, ride: false },
          { x: -30, z: 0, ry: 3.6, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------- Finances

/**
 * The Ministry of the Economy and Finance at Bercy (1982-1988): the Colbert
 * building, 357 m long, straddling the quay with its south-west end standing
 * in the Seine on two piers like a bridge (-x), its north-east end bridging
 * the rue de Bercy.
 */
export function finances(lite: boolean): ModelDef {
  const k = new Kit();
  const L = 181, W = 15.5;
  k.use('glass', 0xd6d3cb);
  k.block(-L, 14, -W, L, 47, W);
  k.block(-125, 0, -W, 140, 14, W);
  k.use('roof', 0x8f918f);
  k.block(-L, 47, -W, L, 49, W);
  // The two great piers in the river and the arch over the quay's road.
  k.use('stone', 0xc7c2b6);
  for (const x of [-176, -150]) k.block(x - 5, -4, -W + 2, x + 5, 14, W - 2);
  k.block(160, 0, -W, 172, 14, W);
  void lite;
  return {
    id: 'finances',
    site: SITES.finances,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.1, win: { bay: 2.4, floor: 3.4, mx: 0.15, my: 0.3, glass: 0x3a454e, glassK: 0.85, lit: 0.55 } },
        y0: -4,
        y1: 49,
        life: life(1982.8, 1988.6),
        beacons: [[-L, 49.4, 0], [L, 49.4, 0]],
        cranes: [
          { x: -100, z: 0, ry: 0.4, ride: false },
          { x: 0, z: 0, ry: 2.2, ride: false },
          { x: 100, z: 0, ry: 4.2, ride: false },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- BnF

/**
 * The Bibliothèque nationale de France, site François-Mitterrand (Dominique
 * Perrault, 1990-1996): four L-shaped glass towers of 79 m - four open books
 * - at the corners of a wooden esplanade round a sunken forest garden.
 */
export function bnf(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.bnf);
  const k = new Kit();
  const towers: [number, number][] = [loc(2.37428, 48.83413), loc(2.3753, 48.834689), loc(2.376254, 48.832561), loc(2.377274, 48.833121)];
  // The esplanade's timber deck and the sunken garden.
  k.use('matte', 0xa08566);
  k.block(-200, 0, -110, 200, 8, 110);
  k.use('matte', 0x3f5e33);
  k.block(-130, 8, -45, 130, 8.6, 45);
  for (let i = 0; i < (lite ? 12 : 30); i++) {
    const x = -120 + ((i * 37) % 240), z = -38 + ((i * 23) % 76);
    k.lathe([[3.6, 8.6], [2.2, 18], [0.2, 22]], 6, { cx: x, cz: z });
  }
  // The four L-shaped towers, each opening toward the centre.
  for (const [x, z] of towers) {
    const sx = Math.sign(x), sz = Math.sign(z);
    k.use('curtain', 0xb8c4c4);
    k.block(x - sx * 23.5, 8, z + sz * 9.5, x + sx * 23.5, 79, z + sz * 23.5);
    k.block(x + sx * 9.5, 8, z - sz * 23.5, x + sx * 23.5, 79, z + sz * 9.5);
    k.use('roof', 0x8a9292);
    k.block(x - sx * 23.5, 79, z + sz * 9.5, x + sx * 23.5, 80, z + sz * 23.5);
    k.block(x + sx * 9.5, 79, z - sz * 23.5, x + sx * 23.5, 80, z + sz * 9.5);
  }
  return {
    id: 'bnf',
    site: SITES.bnf,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.8, floor: 3.2, mx: 0.05, my: 0.1, glass: 0x5d6f75, glassK: 0.75, lit: 0.5, warm: 0xfff0d6 } },
        y0: 0,
        y1: 80,
        life: life(1990.0, 1996.2),
        beacons: towers.map(([x, z]): V => [x, 80.4, z]),
        cranes: towers.map(([x, z], i) => ({ x, z, ry: i * 1.6, ride: true })),
      },
    ],
  };
}

// --------------------------------------------------------- Stade de France

/** The Stade de France (1995-1998): an elliptical roof 6 ha in area floating 43 m up on 18 masts, over 80,000 seats; x along its long axis. */
export function stadeDeFrance(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 32 : 64;
  bowl(k, 132, 112, 34, 64, 44, 105, 68, seg, 0xd7d6d2, 0x6f7a8a);
  // The roof: a flat elliptical ring, lighter glass at its inner edge.
  k.use('roof', 0xd3d6d8);
  k.rings([[161, 140, 43], [96, 76, 41.5]], seg);
  k.use('curtain', 0xcbd5da);
  k.rings([[96, 76, 41.5], [82, 62, 40.5]], seg);
  // The 18 masts and their stays.
  k.use('paint', 0xe8e8e4);
  const masts = superRing(150, 129, 2, 18);
  for (const [x, z] of masts) {
    k.strut([x, 0, z], [x * 1.01, 52, z * 1.01], 1.4);
    if (!lite) k.strut([x * 1.01, 52, z * 1.01], [x * 0.7, 42, z * 0.7], 0.25);
  }
  const lamps = ringPts(lite ? 24 : 48, 90, 70, 41);
  return {
    id: 'stade-de-france',
    site: SITES.stadeDeFrance,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef3ff, floodK: 0.25, curtain: { bay: 4, floor: 4, mx: 0.05, my: 0.05, glass: 0xa9b8c0, glassK: 0.5, lit: 0.9, warm: 0xf4f8ff } },
        y0: 0,
        y1: 53,
        life: life(1995.35, 1997.9),
        glowPts: [{ pts: lamps, color: 0xf4f8ff, size: lite ? 4.5 : 6.5 }],
        beacons: masts.slice(0, 18).filter((_, i) => i % 3 === 0).map(([x, z]): V => [x * 1.01, 52.5, z * 1.01]),
        cranes: [
          { x: 120, z: 0, ry: 0.4, ride: false },
          { x: -120, z: 0, ry: 3.6, ride: false },
          { x: 0, z: 100, ry: 5, ride: false },
        ],
        tag: 'stade',
      },
    ],
  };
}
