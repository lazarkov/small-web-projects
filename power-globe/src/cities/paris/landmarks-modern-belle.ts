import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { along, barrel, barrelZ, columns, life, linePts, wing, type Frame } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Paris 1900-1940: the buildings of the 1900 Exposition - the Grand Palais
 * (its glass nave and dome, 45 m) and the Petit Palais, the Pont Alexandre
 * III with its four gilded pylons, the Gare d'Orsay (a museum since 1986) -
 * the Gare de Lyon's clock tower (1900), the Métro's two Seine viaducts (the
 * Pont de Bir-Hakeim, 1905, and the Viaduc d'Austerlitz, 1904), the Grande
 * Mosquée (1926) and the Palais de Chaillot of the 1937 Exposition.
 */

const STONE = 0xe2d7c0;
const STONE_D = 0xcfc2a8;
const ZINC = 0x7f8b92;
const GOLD = 0xc9a24a;
const GREEN_STEEL = 0x55705f;
const FLOOD = 0xffd9a0;

const stoneOpts = (k = 0.3) => ({ flood: FLOOD, floodK: k, win: { bay: 4.2, floor: 5.5, mx: 0.28, my: 0.32, glass: 0x2e3338, glassK: 0.8, lit: 0.45 } });

// ------------------------------------------------------------- Grand Palais

/** The Grand Palais (1897-1900): x runs north along the nave, +z is the main façade on the Avenue Winston-Churchill. */
export function grandPalais(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 8 : 16;
  // The stone palace round the nave: the long east façade and its colonnade, the north and south wings.
  k.use('stone', STONE);
  k.block(-118, 0, 22, 118, 21, 34);
  k.block(-118, 0, -34, -95, 21, 34);
  k.block(95, 0, -34, 118, 21, 34);
  k.use('stone', STONE_D);
  k.block(-119, 21, 21, 119, 23, 35);
  // The Ionic colonnade along the east front.
  const cols: [number, number][] = [];
  for (const [a, b] of [[-112, -22], [22, 112]] as [number, number][]) for (const [x] of along([a, 36.5], [b, 36.5], lite ? 10 : 22)) cols.push([x, 36.5]);
  k.use('stone', STONE);
  columns(k, cols, 0, 19, 0.75, lite ? 6 : 8);
  k.block(-113, 19, 35.5, 113, 21.5, 37.5);
  // The central portico (the Grand Palais's monumental entrance) and the corner pavilions.
  k.use('stone', STONE);
  k.block(-22, 0, 30, 22, 28, 40);
  k.block(-118, 0, 28, -100, 25, 38);
  k.block(100, 0, 28, 118, 25, 38);
  // The quadrigas on the corner pavilions (bronze, by Récipon).
  k.use('metal', 0x5b6a5e);
  for (const x of [-109, 109]) k.box(x, 25, 33, 7, 6, 4);
  // The nave, a part of its own so its glass glows at night: a glass barrel vault 230 m long, the transept to the west, the dome at the crossing.
  const g = new Kit();
  g.use('glass', 0xa9bcbc);
  barrel(g, -115, 115, -3, 54, 21, 14, seg, true);
  barrelZ(g, -95, -28, 0, 46, 21, 13, seg, true);
  g.latheSmooth([[23, 31], [22, 36], [18, 41.5], [10, 45], [2, 46.2]], lite ? 16 : 28);
  g.use('paint', GREEN_STEEL);
  g.lathe([[23.6, 29], [23.6, 31.2]], lite ? 16 : 28);
  g.lathe([[2.2, 46], [1.4, 50], [0.2, 58]], 8);
  // The iron ribs over the glass.
  if (!lite)
    for (let x = -110; x <= 110; x += 10) {
      const pts: V[] = [];
      for (let j = 0; j <= 10; j++) {
        const t = (Math.PI * j) / 10;
        pts.push([x, 21.3 + Math.sin(t) * 14.3, -3 + Math.cos(t) * 27.3]);
      }
      for (let j = 0; j < 10; j++) g.strut(pts[j], pts[j + 1], 0.6);
    }
  // The Palais de la Découverte wing to the west (Avenue Franklin-Roosevelt).
  k.use('stone', STONE);
  k.block(-50, 0, -80, 50, 22, -40);
  k.use('roof', ZINC);
  k.block(-48, 22, -78, 48, 25, -42);
  g.use('glass', 0xa9bcbc);
  g.latheSmooth([[14, 25], [12, 31], [6, 35], [0.5, 36]], lite ? 12 : 20, 0, -60);
  return {
    id: 'grand-palais',
    site: SITES.grandPalais,
    parts: [
      {
        kit: k,
        opts: stoneOpts(0.32),
        y0: 0,
        y1: 31,
        life: life(1897.2, 1899.95),
        cranes: [
          { x: -60, z: 0, ry: 0.5, ride: false },
          { x: 50, z: -10, ry: 3.6, ride: false },
        ],
      },
      {
        kit: g,
        opts: { flood: 0xd8e8ff, floodK: 0.5, glow: 0xd8e8ff, glowK: 0.2, win: { bay: 3, floor: 3, mx: 0.05, my: 0.05, glass: 0x9fb4b6, glassK: 0.4, lit: 0.9, warm: 0xfff0d8 } },
        y0: 21,
        y1: 58,
        life: life(1898.2, 1899.95),
      },
    ],
  };
}

/** The Petit Palais (1897-1900), facing the Grand Palais: a trapezoid round a garden, its domed portal on the west (-z). */
export function petitPalais(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('stone', STONE);
  k.block(-75, 0, -58, 75, 18, -40);
  k.block(-75, 0, -40, -58, 16, 40);
  k.block(58, 0, -40, 75, 16, 40);
  k.block(-58, 0, 25, 58, 15, 40);
  // The portal and its dome.
  k.block(-16, 0, -64, 16, 24, -38);
  k.use('roof', ZINC);
  k.latheSmooth([[11, 24], [10.5, 29], [7, 34], [1, 36.5]], lite ? 12 : 20, 0, -52);
  k.block(-74, 18, -57, 74, 20, -41);
  k.use('paint', GOLD);
  k.box(0, 36.3, -52, 1, 2.5, 1);
  return {
    id: 'petit-palais',
    site: SITES.petitPalais,
    parts: [{ kit: k, opts: stoneOpts(0.3), y0: 0, y1: 39, life: life(1897.2, 1899.95), cranes: [{ x: 0, z: 0, ry: 1, ride: false }] }],
  };
}

// --------------------------------------------------------- Pont Alexandre III

/** The Pont Alexandre III (1896-1900): x runs north from the Invalides to the Grand Palais. */
export function alexandre3(lite: boolean): ModelDef {
  const k = new Kit();
  const L = 77, W = 40, SPAN = 54;
  const deck = (x: number) => 7.2 + 0.9 * (1 - (x / L) ** 2);
  // The deck: the roadway between stone pavements, and the parapets.
  const n = lite ? 8 : 16;
  for (let i = 0; i < n; i++) {
    const x0 = -L + (2 * L * i) / n, x1 = -L + (2 * L * (i + 1)) / n;
    k.use('roof', 0x77746e);
    k.quad([x0, deck(x0), -W / 2 + 6], [x1, deck(x1), -W / 2 + 6], [x1, deck(x1), W / 2 - 6], [x0, deck(x0), W / 2 - 6]);
    k.use('stone', 0xcfc4ad);
    for (const z of [-W / 2, W / 2 - 6]) k.quad([x0, deck(x0) + 0.15, z], [x1, deck(x1) + 0.15, z], [x1, deck(x1) + 0.15, z + 6], [x0, deck(x0) + 0.15, z + 6]);
    k.use('paint', 0x4a5650);
    for (const z of [-W / 2, W / 2]) k.quad([x0, deck(x0), z], [x1, deck(x1), z], [x1, deck(x1) + 1.1, z], [x0, deck(x0) + 1.1, z]);
    // The arch's outer face, its garlands picked out in the bronze-green paint.
    for (const z of [-W / 2, W / 2]) {
      const a0 = Math.max(-SPAN, Math.min(SPAN, x0)), a1 = Math.max(-SPAN, Math.min(SPAN, x1));
      if (a1 - a0 < 0.1) continue;
      const ya = (x: number) => 1 + 5.4 * (1 - (x / SPAN) ** 2);
      k.quad([a0, ya(a0), z], [a1, ya(a1), z], [a1, deck(a1), z], [a0, deck(a0), z]);
    }
  }
  // The single flat steel arch: fifteen ribs of cast steel under the deck.
  k.use('paint', 0x45524d);
  const ribs = lite ? 5 : 11;
  for (let r = 0; r < ribs; r++) {
    const z = -W / 2 + 1 + ((W - 2) * r) / (ribs - 1);
    let prev: V | null = null;
    for (let i = 0; i <= 12; i++) {
      const x = -SPAN + (2 * SPAN * i) / 12;
      const y = 1 + 5.4 * (1 - (x / SPAN) ** 2);
      const p: V = [x, y, z];
      if (prev) k.strut(prev, p, 1.4, 1.0);
      prev = p;
    }
  }
  // The masonry abutments on the quays.
  k.use('stone', 0xc9bda5);
  for (const s of [-1, 1]) k.block(s * SPAN, -1, -W / 2, s * L, deck(s * 66), W / 2);
  // The four pylons, 17 m, crowned with gilded Fames and Pegasi.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (L - 5), z = sz * (W / 2 + 3.5);
      k.use('stone', 0xd9cfba);
      k.box(x, 0, z, 6.5, 18, 6.5);
      k.box(x, 18, z, 7.4, 1.4, 7.4);
      k.use('paint', GOLD);
      k.box(x, 19.4, z, 2.2, 3.6, 4.2);
      k.lathe([[0.9, 23], [0.3, 25]], 6, { cx: x, cz: z });
    }
  // The candelabra along the parapets.
  const lamps: V[] = [];
  for (let x = -L + 8; x <= L - 8; x += lite ? 16 : 10) for (const z of [-W / 2, W / 2]) lamps.push([x, deck(x) + 4.5, z]);
  k.use('paint', 0x3c4642);
  for (const [x, y, z] of lamps) k.box(x, y - 4.2, z, 0.35, 4.2, 0.35);
  return {
    id: 'alexandre-iii',
    site: SITES.alexandre3,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.28, glow: 0xffc26a, glowK: 0.35 },
        y0: -1,
        y1: 26,
        cut: 'x2',
        x0: -L,
        x1: L,
        life: life(1896.8, 1899.95),
        glowPts: [{ pts: lamps, color: 0xffd58a, size: lite ? 4 : 5.5 }],
      },
    ],
  };
}

// ---------------------------------------------------------------- Orsay

/** The Gare d'Orsay (1898-1900; the Musée d'Orsay since 1986): x runs ESE along the Seine, -z faces the river. */
export function orsay(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 8 : 14;
  // The stone shell: the long river front, the hotel along the rue de Bellechasse, the two end pavilions.
  k.use('stone', STONE);
  k.block(-95, 0, -44, 95, 21, -32);
  k.block(-95, 0, 32, 95, 19, 44);
  k.block(-110, 0, -44, -88, 30, 44);
  k.block(88, 0, -44, 110, 30, 44);
  // The end pavilions' roofs and the great clocks on the river façade's pavilions.
  k.use('roof', ZINC);
  k.hip(-99, 30, 0, 22, 88, 6);
  k.hip(99, 30, 0, 22, 88, 6);
  k.block(-95, 21, -44, 95, 23, -32);
  k.use('paint', GOLD);
  for (const x of [-99, 99]) {
    k.disc([x, 22, -44.6], 0, -1, 4.2, 20);
    k.disc([x > 0 ? 110.6 : -110.6, 22, 0], x > 0 ? 1 : -1, 0, 4.2, 20);
  }
  k.use('lamp', 0xfff3d6);
  for (const x of [-99, 99]) k.disc([x, 22, -44.8], 0, -1, 3.4, 16);
  // The nave: an iron and glass barrel vault 32 m high over the old platforms.
  k.use('roof', 0x9aa5a6);
  barrel(k, -88, 88, 0, 66, 19, 13, seg);
  k.use('curtain', 0xb9c6c4);
  barrel(k, -84, 84, 0, 30, 31.5, 1.6, 4);
  // The seven great arched windows of the river front.
  k.use('glass', 0x6a6d6c);
  for (let i = 0; i < 7; i++) k.box(-72 + i * 24, 4, -44.2, 14, 14, 0.6);
  return {
    id: 'orsay',
    site: SITES.orsay,
    parts: [
      {
        kit: k,
        opts: { ...stoneOpts(0.3), curtain: { bay: 2, floor: 2, mx: 0.05, my: 0.05, glass: 0xa8b6b5, glassK: 0.5, lit: 0.9, warm: 0xffe0a8 } },
        y0: 0,
        y1: 37,
        life: life(1898.3, 1899.95),
        cranes: [
          { x: -50, z: 0, ry: 0.4, ride: false },
          { x: 50, z: 5, ry: 3.3, ride: false },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------- Gare de Lyon

/** The Gare de Lyon (Marius Toudoire, 1895-1902): x runs ESE along the tracks; the clock tower (67 m) at the head; +z is the train shed. */
export function gareDeLyon(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.gareDeLyon);
  const k = new Kit();
  // The head building along the Boulevard Diderot.
  k.use('stone', STONE);
  k.block(-45, 0, -14, 45, 24, 14);
  k.use('roof', ZINC);
  k.hip(0, 24, 0, 90, 28, 6);
  // The clock tower at the corner on the Place Louis-Armand.
  const [tx, tz] = loc(2.37276, 48.84458);
  k.use('stone', STONE);
  k.box(tx, 0, tz, 11, 46, 11);
  k.box(tx, 46, tz, 12, 2, 12);
  k.box(tx, 48, tz, 10, 9, 10);
  k.use('roof', ZINC);
  k.lathe([[7.2, 57], [6, 60], [2.2, 64], [0.3, 67]], 4, { cx: tx, cz: tz, flat: true, rot: Math.PI / 4 });
  // Its four clock faces, lit from within at night.
  k.use('lamp', 0xfff4dc);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) k.disc([tx + nx * 5.05, 52.5, tz + nz * 5.05], nx, nz, 3.2, 20);
  // The train shed: two glass and iron halls over the platforms.
  k.use('roof', 0x8e9696);
  barrel(k, -38, 175, 42, 52, 12, 16, lite ? 8 : 12, true);
  barrel(k, -30, 175, 96, 52, 12, 14, lite ? 8 : 12, true);
  k.use('stone', STONE_D);
  k.block(-40, 0, 14, -34, 14, 124);
  return {
    id: 'gare-de-lyon',
    site: SITES.gareDeLyon,
    parts: [
      {
        kit: k,
        opts: stoneOpts(0.3),
        y0: 0,
        y1: 67,
        life: life(1895.5, 1899.95),
        cranes: [{ x: tx + 8, z: tz + 8, ry: 2.2, ride: false }],
      },
    ],
  };
}

// ----------------------------------------------------- the Seine viaducts

/** The Pont de Bir-Hakeim (1903-1905): x runs SE from Passy across the Île aux Cygnes; the Métro line 6 viaduct on top. */
export function birHakeim(lite: boolean): ModelDef {
  const k = new Kit();
  const L = 123, W = 24.7;
  // The road deck.
  k.use('stone', 0xcfc6b4);
  k.block(-L, 7.2, -W / 2, L, 8.2, W / 2);
  // Masonry piers in the river and the island's monumental arch (Holger Wederkinch's "La France renaissante" stands on its tip).
  for (const x of [-80, -40, 40, 80]) k.block(x - 3, -1, -W / 2 - 1, x + 3, 7.2, W / 2 + 1);
  k.block(-14, -1, -W / 2 - 2, 14, 8.2, W / 2 + 2);
  k.use('stone', 0xd8cfbc);
  k.block(-10, 8.2, -4, 10, 22, 4);
  k.use('paint', GREEN_STEEL);
  // The steel arches under the road, three each side of the island.
  for (const [a, b] of [[-L, -80], [-80, -40], [-40, -14], [14, 40], [40, 80], [80, L]] as [number, number][]) {
    for (const z of lite ? [-W / 4, W / 4] : [-W / 2 + 1, -W / 6, W / 6, W / 2 - 1]) {
      let prev: V | null = null;
      for (let i = 0; i <= 8; i++) {
        const x = a + ((b - a) * i) / 8, u = (i / 8) * 2 - 1;
        const p: V = [x, 1.5 + 5.4 * (1 - u * u), z];
        if (prev) k.strut(prev, p, 0.9, 1.2);
        prev = p;
      }
    }
  }
  // The Métro viaduct: a steel deck on the cast-iron colonnade along the middle.
  k.use('paint', 0x4d5a52);
  k.block(-L, 14.2, -4.2, L, 15.6, 4.2);
  const step = lite ? 12 : 6;
  for (let x = -L + 3; x <= L - 3; x += step) {
    if (Math.abs(x) < 11) continue;
    for (const z of [-3.4, 3.4]) k.lathe([[0.45, 8.2], [0.38, 14.2]], 6, { cx: x, cz: z, flat: true });
    if (!lite) k.strut([x, 14.2, -3.4], [x, 14.2, 3.4], 0.4);
  }
  k.use('paint', 0x39443e);
  for (const z of [-4.2, 4.2]) k.block(-L, 15.6, z - 0.1, L, 16.6, z + 0.1);
  const lamps: V[] = linePts([[-L, 9.5, -W / 2], [L, 9.5, -W / 2]], lite ? 20 : 12).concat(linePts([[-L, 9.5, W / 2], [L, 9.5, W / 2]], lite ? 20 : 12));
  return {
    id: 'bir-hakeim',
    site: SITES.birHakeim,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.22, glow: 0xffc26a, glowK: 0.2 },
        y0: -1,
        y1: 23,
        cut: 'x2',
        x0: -L,
        x1: L,
        life: life(1903.4, 1905.6),
        glowPts: [{ pts: lamps, color: 0xffd58a, size: lite ? 3.5 : 4.5 }],
      },
    ],
  };
}

/** The Viaduc d'Austerlitz (1903-1904): the Métro line 5's single 140 m bowstring arch over the Seine; x runs NE. */
export function austerlitz(lite: boolean): ModelDef {
  const k = new Kit();
  const H = 70, W = 8.6, D = 10.5;
  k.use('paint', GREEN_STEEL);
  const n = lite ? 12 : 22;
  for (const z of [-W / 2, W / 2]) {
    let prev: V | null = null;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, x = u * H;
      const p: V = [x, D + 2 + 17 * (1 - u * u), z];
      if (prev) k.strut(prev, p, 1.3, 1.6);
      // The hangers.
      if (i > 0 && i < n) k.strut([x, D + 1, z], p, 0.3);
      prev = p;
    }
  }
  for (let i = 1; i < n; i += 2) {
    const u = (i / n) * 2 - 1;
    const y = D + 2 + 17 * (1 - u * u);
    if (y > D + 9) k.strut([u * H, y, -W / 2], [u * H, y, W / 2], 0.5);
  }
  k.use('paint', 0x45574b);
  k.block(-H - 8, D, -W / 2 - 0.6, H + 8, D + 1.6, W / 2 + 0.6);
  k.use('stone', 0xc9bea8);
  for (const s of [-1, 1]) k.block(s * H - 8, -1, -W / 2 - 1.5, s * H + 8, D, W / 2 + 1.5);
  return {
    id: 'austerlitz-viaduct',
    site: SITES.austerlitz,
    parts: [
      {
        kit: k,
        opts: { glow: 0x9ff0c8, glowK: 0.18, flood: FLOOD, floodK: 0.18 },
        y0: -1,
        y1: 30,
        cut: 'x2',
        x0: -H - 8,
        x1: H + 8,
        life: life(1903.3, 1904.8),
      },
    ],
  };
}

// --------------------------------------------------------------- the Mosque

/** The Grande Mosquée de Paris (1922-1926): white walls round courtyards, green-tiled roofs, the 33 m square minaret. */
export function mosque(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.mosque);
  const k = new Kit();
  const WHITE = 0xf1ece0, TILE = 0x3f7a5c;
  k.use('stone', WHITE);
  k.block(-58, 0, -33, 58, 8, -25);
  k.block(-58, 0, 25, 58, 8, 33);
  k.block(-58, 0, -25, -50, 8, 25);
  k.block(50, 0, -25, 58, 8, 25);
  k.block(-20, 0, -25, 20, 10, 10);
  k.use('roof', TILE);
  k.hip(0, 10, -7.5, 40, 35, 4);
  k.hip(0, 8, -29, 116, 8, 2);
  k.hip(0, 8, 29, 116, 8, 2);
  // The minaret, at the north-west corner (Place du Puits-de-l'Ermite).
  const [mx, mz] = loc(2.35478, 48.84232);
  k.use('stone', WHITE);
  k.box(mx, 0, mz, 7, 26, 7);
  k.box(mx, 26, mz, 7.8, 1.2, 7.8);
  k.box(mx, 27.2, mz, 4.2, 4, 4.2);
  k.use('roof', TILE);
  k.lathe([[3, 31.2], [0.3, 33.5]], 4, { cx: mx, cz: mz, flat: true, rot: Math.PI / 4 });
  k.use('paint', GOLD);
  k.lathe([[0.4, 33.5], [0.1, 35]], 6, { cx: mx, cz: mz });
  return {
    id: 'mosque',
    site: SITES.mosque,
    parts: [{ kit: k, opts: { flood: 0xfff0d0, floodK: 0.3 }, y0: 0, y1: 35, life: life(1922.3, 1926.5), cranes: lite ? [] : [{ x: 0, z: 0, ry: 0.9, ride: false }] }],
  };
}

// --------------------------------------------------------------- Chaillot

/**
 * The Palais de Chaillot (1935-1937, for the 1937 Exposition), on the hill
 * of Chaillot: two pavilions either side of the parvis looking down to the
 * Eiffel Tower (-z), and two curved wings stepping down toward the Seine
 * on the foundations of the old Trocadéro. The walls reach down below the
 * datum, so they meet the slope wherever the ground falls away.
 */
export function chaillot(lite: boolean): ModelDef {
  const k = new Kit();
  const PALE = 0xe6dcc6;
  const seg = lite ? 6 : 12;
  for (const s of [-1, 1]) {
    // The pavilion at the parvis.
    k.use('stone', PALE);
    k.block(s * 52, -12, -30, s * 100, 23, 18);
    k.use('stone', 0xd8cdb5);
    k.block(s * 51, 23, -31, s * 101, 25, 19);
    // The wing, curving out and down toward the Seine.
    const line: [number, number][] = [];
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * 1.05;
      line.push([s * (95 + 120 * Math.sin(t)), -18 - 165 * (1 - Math.cos(t)) - 30 * t]);
    }
    k.use('stone', PALE);
    wing(k, line, 22, -30, 17);
    k.use('roof', 0xcabfa6);
    wing(k, line, 23, 17, 18.2);
    // The wing's arcaded garden front.
    k.use('glass', 0x6a6d6a);
    wing(
      k,
      line.map(([x, z]) => [x - s * 11.4, z]),
      0.6,
      2,
      14,
    );
  }
  // The parvis between the pavilions.
  k.use('stone', 0xd2c7b0);
  k.block(-52, -12, -30, 52, 0.4, 18);
  return {
    id: 'chaillot',
    site: SITES.chaillot,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.36, win: { bay: 5, floor: 6, mx: 0.3, my: 0.3, glass: 0x2e3236, glassK: 0.7, lit: 0.5 } },
        y0: -30,
        y1: 25,
        life: life(1935.6, 1937.4),
        cranes: [
          { x: -76, z: -10, ry: 0.8, ride: false },
          { x: 76, z: -10, ry: 2.6, ride: false },
        ],
      },
    ],
  };
}

