import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { cone, goneAt, slab, standing, type Frame } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Post-war New York: the United Nations Secretariat (1952) and General
 * Assembly, the Seagram Building (1958), the Guggenheim (1959), the Pan Am
 * (now MetLife) Building (1963), the World Trade Center's twin towers
 * (1970-73), Citicorp Center (1977) - and after 11 September 2001 the empty
 * footprints, the memorial pools (2011), One World Trade Center (2014) and
 * the Oculus (2016).
 *
 * The twin towers are simply absent from the morning of 11 September 2001:
 * nothing is shown falling. Their footprints stay bare until the memorial's
 * pools are made in them.
 */

/** The day of the attacks, as a fractional year (11 September 2001, 08:46). */
export const SEPT_11 = 2001 + (254 + 8.77 / 24) / 365;

// ------------------------------------------------------------- United Nations

/**
 * The UN Secretariat (Harrison & Abramovitz with Le Corbusier and Niemeyer,
 * 1952): a 154 m slab along First Avenue, green glass on its broad faces,
 * white Vermont marble on its narrow ends, dark louvres at the mechanical
 * floors; and north of it the low, concave General Assembly hall with its dome.
 */
export function unitedNations(lite: boolean, frame: Frame): ModelDef {
  const sec = new Kit();
  sec.use('curtain', 0x5d8a80);
  slab(sec, -10.4, 10.4, -44.3, 44.3, 0, 154);
  sec.use('stone', 0xe9e7df);
  slab(sec, -10.8, 10.8, -44.9, -44.2, 0, 155);
  slab(sec, -10.8, 10.8, 44.2, 44.9, 0, 155);
  sec.use('metal', 0x2f3437);
  for (const y of [22, 62, 112, 148]) slab(sec, -10.55, 10.55, -44.3, 44.3, y, y + 4);
  sec.use('stone', 0xd9d6cc);
  slab(sec, -10.8, 10.8, -44.9, 44.9, 154, 155.4);

  const loc = frame(SITES.un);
  const [gx, gz] = loc(SITES.unGA.lon, SITES.unGA.lat);
  const ga = new Kit();
  // The General Assembly: a long hall whose sides sweep in and up, a low dome on top.
  const rows: V[][] = [];
  const n = lite ? 8 : 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = gz - 56 + 112 * t;
    const pinch = 1 - 0.28 * Math.sin(Math.PI * t);
    rows.push([[gx - 26 * pinch, 0, z], [gx - 22 * pinch, 24 + 6 * t, z], [gx + 22 * pinch, 24 + 6 * t, z], [gx + 26 * pinch, 0, z]]);
  }
  ga.use('stone', 0xe6e3da);
  for (let j = 0; j < 3; j++) {
    if (j === 1) continue;
    ga.grid(rows.map((r) => [r[j], r[j + 1]]));
  }
  ga.use('roof', 0xb9bab4);
  ga.grid(rows.map((r) => [r[1], r[2]]));
  ga.use('curtain', 0x6f8c8a);
  for (const t of [0, 1]) {
    const r = rows[t * n];
    ga.quad(r[0], r[1], r[2], r[3]);
  }
  ga.use('roof', 0xc9c9c2);
  ga.latheSmooth([[11, 27], [10, 30], [7, 33], [3, 34.6], [0.2, 35]], lite ? 12 : 20, gx, gz + 4);
  return {
    id: 'united-nations',
    site: SITES.un,
    parts: [
      { kit: sec, y0: 0, y1: 156, life: standing(1949.1, 1951.8), opts: { curtain: { bay: 1.3, floor: 3.66, mx: 0.06, my: 0.2, glass: 0x3f6c64, glassK: 0.85, lit: 0.6 }, flood: 0xffffff, floodK: 0.12 }, beacons: [[-10.8, 155.5, -44.9], [10.8, 155.5, 44.9]], cranes: [{ x: 0, z: -24, ry: 0.4, ride: true }, { x: 0, z: 24, ry: 3.5, ride: true }] },
      { kit: ga, y0: 0, y1: 36, life: standing(1950.2, 1952.8), opts: { flood: 0xf1f4ff, floodK: 0.25, curtain: { bay: 2, floor: 3, mx: 0.08, my: 0.1, glass: 0x405c5a, lit: 0.8 } } },
    ],
  };
}

// ------------------------------------------------------------------- Seagram

/** The Seagram Building (Mies van der Rohe and Philip Johnson, 1958): bronze and amber glass behind its granite plaza on Park Avenue. */
export function seagram(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x5b4a39);
  slab(k, -30.6, -4.4, -21.5, 21.6, 7, 157);
  slab(k, -4.4, 4, -12.5, 13.5, 0, 157);
  k.use('glass', 0x5b4a39);
  slab(k, 4, 30.5, -29.8, 29.8, 0, 42);
  // The recessed glass lobby under the tower, and its two-storey columns.
  k.use('curtain', 0x6b5d4c);
  slab(k, -26.5, -4.4, -17.5, 17.5, 0, 7);
  k.use('metal', 0x4a3b2c);
  for (const x of [-30.1, -21.2, -12.4]) for (const z of [-21, -12.4, -3.8, 4.8, 13.4, 21.1]) k.box(x, 0, z, 0.9, 7, 0.9);
  slab(k, -30.8, -4.2, -21.7, 21.8, 152, 157.4);
  // The plaza, its granite and the two pools.
  k.use('stone', 0xb4aea2);
  slab(k, -60, -30.6, -30, 30, 0, 0.35);
  k.use('curtain', 0x2d3a44);
  slab(k, -54, -40, -27, -14, 0.35, 0.45);
  slab(k, -54, -40, 14, 27, 0.35, 0.45);
  return {
    id: 'seagram',
    site: SITES.seagram,
    parts: [{ kit: k, y0: 0, y1: 158, life: standing(1956.6, 1958.4), opts: { curtain: { bay: 1.4, floor: 3.7, mx: 0.07, my: 0.24, glass: 0x4a3c2d, glassK: 0.85, lit: 0.75, warm: 0xffd9a0 }, win: { bay: 1.4, floor: 3.7, mx: 0.07, my: 0.24, glass: 0x4a3c2d, glassK: 0.85, lit: 0.6 } }, cranes: [{ x: -17, z: 0, ry: 0.7, ride: true }] }],
  };
}

// ------------------------------------------------------------- Pan Am / MetLife

/** The Pan Am Building (Emery Roth & Sons, Gropius and Belluschi, 1963), now MetLife: an elongated precast octagon astride Park Avenue behind Grand Central. */
export function panAm(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xc9c8c2);
  slab(k, -45.5, 45.4, -56.4, 56.5, 0, 30);
  k.use('stone', 0xd8d7d1);
  slab(k, -39.5, 39, -43.9, 38.7, 30, 38);
  const oct: [number, number][] = [[-31, -10], [31, -10], [45.4, 4], [45.4, 18.3], [31, 32.3], [-31, 32.3], [-45.5, 18.3], [-45.5, 4]];
  k.use('glass', 0xb9b8b1);
  k.prismRing(oct, 38, 246);
  // The recessed mechanical bands at the 21st and 46th floors.
  k.use('metal', 0x2b2e31);
  for (const y of [100, 196]) k.prismRing(oct.map(([x, z]) => [x * 1.003, 11.2 + (z - 11.2) * 1.01] as [number, number]), y, y + 5.5, false);
  k.use('stone', 0x8a8a86);
  k.prismRing(oct, 246, 247.2);
  return {
    id: 'pan-am',
    site: SITES.panAm,
    parts: [{ kit: k, y0: 0, y1: 248, life: standing(1960.6, 1963.2), opts: { win: { bay: 1.5, floor: 3.7, mx: 0.33, my: 0.2, glass: 0x333a41, glassK: 0.75, lit: 0.6 } }, beacons: [[-45.5, 247.5, 11], [45.4, 247.5, 11]], cranes: lite ? [{ x: 0, z: 11, ry: 0.4, ride: true }] : [{ x: -20, z: 11, ry: 0.4, ride: true }, { x: 22, z: 11, ry: 3.6, ride: true }] }],
  };
}

// ---------------------------------------------------------------- Guggenheim

/**
 * The Solomon R. Guggenheim Museum (Frank Lloyd Wright, 1959): the white
 * ribbon of the rotunda's ramp widening as it climbs, under a glass dome,
 * the small Monitor rotunda beside it, and from 1992 Gwathmey Siegel's
 * limestone tower behind.
 */
export function guggenheim(lite: boolean): ModelDef {
  const k = new Kit();
  const CREAM = 0xeeeadf;
  const seg = lite ? 28 : 48;
  const cx = -1.5, cz = 14.5;
  // Six turns of the ramp: the white parapet bands, the recessed glazing between.
  for (let i = 0; i < 5; i++) {
    const y = 4 + i * 4.7, r = 14.6 + i * 0.85;
    k.use('stone', CREAM);
    k.lathe([[r, y], [r + 0.35, y + 3.4]], seg, { cx, cz });
    k.lathe([[r + 0.35, y + 3.4], [r - 0.6, y + 3.6]], seg, { cx, cz });
    k.use('curtain', 0x8d9799);
    k.lathe([[r - 0.6, y + 3.6], [r - 0.5, y + 4.7]], seg, { cx, cz });
  }
  k.use('stone', CREAM);
  k.lathe([[14.2, 0], [14.4, 4]], seg, { cx, cz });
  k.use('curtain', 0xb6c3c6);
  k.latheSmooth([[18, 27.5], [15, 29], [10, 30.3], [4, 31], [0.1, 31.2]], seg, cx, cz);
  // The Monitor and the 1959 annex.
  k.use('stone', CREAM);
  k.lathe([[9.5, 0], [10, 14], [10.2, 15]], lite ? 18 : 30, { cx: -4, cz: -14 });
  k.use('roof', 0xd5d2c8);
  k.lathe([[10.2, 15], [0.1, 15.6]], lite ? 18 : 30, { cx: -4, cz: -14 });
  const annex = new Kit();
  annex.use('glass', 0xd9d1bf);
  slab(annex, 4, 19.5, -30.4, 0, 0, 40);
  annex.use('curtain', 0x8aa3a2);
  slab(annex, 4.6, 19.5, -29.9, -0.5, 40, 43);
  return {
    id: 'guggenheim',
    site: SITES.guggenheim,
    parts: [
      { kit: k, y0: 0, y1: 32, life: standing(1956.6, 1959.8), opts: { flood: 0xfff8ea, floodK: 0.3, curtain: { bay: 2, floor: 1.2, mx: 0.04, my: 0.05, glass: 0x7a8a8e, glassK: 0.4, lit: 0.9, warm: 0xfff0d0 } }, cranes: [{ x: 22, z: 20, ry: 2.5 }] },
      { kit: annex, y0: 0, y1: 43, life: standing(1990.6, 1992.4), opts: { win: { bay: 1.5, floor: 1.5, mx: 0.08, my: 0.08, glass: 0x7b9190, glassK: 0.3, lit: 0.4 } } },
    ],
  };
}

// -------------------------------------------------------- World Trade Center

/**
 * One of Minoru Yamasaki's twin towers (1970-73): 63.4 m square, the
 * aluminium-clad columns a metre apart, three-pronged "trees" at the plaza,
 * louvred bands at the mechanical floors; the North Tower carried the 110 m
 * television mast (1978). Absent from 11 September 2001.
 */
function twinTower(h: number): Kit {
  const k = new Kit();
  const H = 31.7;
  k.use('curtain', 0xc9cdd1);
  slab(k, -H, H, -H, H, 22, h);
  // The plaza-level arcade: the columns join in threes into Gothic arches.
  k.use('glass', 0xc4c8cc);
  slab(k, -H, H, -H, H, 0, 22);
  k.use('metal', 0x3e4448);
  for (const y of [26, 152, 276, h - 20]) slab(k, -H - 0.05, H + 0.05, -H - 0.05, H + 0.05, y, y + 5.4);
  k.use('metal', 0xa7abb0);
  slab(k, -H - 0.1, H + 0.1, -H - 0.1, H + 0.1, h - 1.6, h);
  return k;
}

export function twinTowers(lite: boolean): ModelDef[] {
  const wtc = { curtain: { bay: 3.06, floor: 3.66, mx: 0.36, my: 0.1, glass: 0x4a535c, glassK: 0.7, lit: 0.6 }, win: { bay: 3.06, floor: 22, mx: 0.12, my: 0.02, glass: 0x3a434c, glassK: 0.8, lit: 0.85 } };
  const north = twinTower(417);
  const mast = new Kit();
  mast.use('metal', 0xd9dadb);
  mast.box(0, 417, 0, 14, 4, 14);
  cone(mast, 0, 0, 421, 477, 3.2, 1.6, lite ? 6 : 8);
  cone(mast, 0, 0, 477, 526, 1.2, 0.3, 6);
  const south = twinTower(415);
  const cranes = [{ x: -18, z: -18, ry: 0.6, ride: true }, { x: 18, z: -18, ry: 2.2, ride: true }, { x: 18, z: 18, ry: 3.8, ride: true }, { x: -18, z: 18, ry: 5.4, ride: true }];
  return [
    {
      id: 'wtc-north',
      site: SITES.wtcNorth,
      parts: [
        { kit: north, y0: 0, y1: 417, life: goneAt(1968.6, 1970.98, SEPT_11), opts: wtc, beacons: [[-31.7, 417.5, -31.7], [31.7, 417.5, 31.7]], cranes: lite ? cranes.slice(0, 2) : cranes, tag: 'north' },
        { kit: mast, y0: 417, y1: 526, life: goneAt(1978.2, 1979.0, SEPT_11), beacons: [[0, 526.3, 0], [0, 480, 0]], tag: 'mast' },
      ],
    },
    {
      id: 'wtc-south',
      site: SITES.wtcSouth,
      parts: [{ kit: south, y0: 0, y1: 415, life: goneAt(1969.1, 1971.55, SEPT_11), opts: wtc, beacons: [[-31.7, 415.5, -31.7], [31.7, 415.5, 31.7]], cranes: lite ? cranes.slice(0, 2) : cranes, tag: 'south' }],
    },
  ];
}

/**
 * The National September 11 Memorial (Michael Arad and Peter Walker, 2011):
 * two square pools in the towers' footprints, their black granite walls
 * falling to a central void, the names in bronze on the parapets, lit at night.
 */
export function memorial(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.wtcNorth);
  const k = new Kit();
  const glow: V[] = [];
  for (const s of [SITES.wtcNorth, SITES.wtcSouth]) {
    const [cx, cz] = loc(s.lon, s.lat);
    const P = 27.2, R = 1.2;
    k.use('metal', 0x4b3a26);
    for (const [x0, x1, z0, z1] of [
      [-P - R, P + R, -P - R, -P],
      [-P - R, P + R, P, P + R],
      [-P - R, -P, -P, P],
      [P, P + R, -P, P],
    ])
      slab(k, cx + x0, cx + x1, cz + z0, cz + z1, 0, 1.05);
    k.use('stone', 0x16181b);
    slab(k, cx - P, cx + P, cz - P, cz + P, 0, 0.12);
    // The water in the pool and the central void.
    k.use('curtain', 0x1d2a34);
    slab(k, cx - P + 3, cx + P - 3, cz - P + 3, cz + P - 3, 0.12, 0.16);
    k.use('stone', 0x050607);
    slab(k, cx - 9, cx + 9, cz - 9, cz + 9, 0.16, 0.2);
    for (let i = 0; i < (lite ? 8 : 16); i++) {
      const u = -P + ((2 * P) / (lite ? 8 : 16)) * (i + 0.5);
      glow.push([cx + u, 1.2, cz - P - 0.6], [cx + u, 1.2, cz + P + 0.6], [cx - P - 0.6, 1.2, cz + u], [cx + P + 0.6, 1.2, cz + u]);
    }
  }
  return {
    id: 'memorial',
    site: SITES.wtcNorth,
    parts: [{ kit: k, y0: 0, y1: 1.2, life: standing(2008.6, 2011.69), opts: { curtain: { bay: 50, floor: 50, mx: 0, my: 0, glass: 0x1d2a34, glassK: 0, lit: 0 } }, glowPts: [{ pts: glow, color: 0xffe2b0, size: 2.4 }] }],
  };
}

/**
 * One World Trade Center (David Childs / SOM, 2014): a 57 m podium behind
 * glass fins, then a square that turns as it climbs - eight tall triangles
 * of glass - to a parapet rotated 45 degrees at 417 m (the North Tower's
 * height), and the spire to 541 m (1,776 feet).
 */
export function oneWtc(lite: boolean): ModelDef {
  const k = new Kit();
  const B = 30.5, T = 22, Y0 = 57, Y1 = 417;
  k.use('glass', 0xbfc6cc);
  slab(k, -B, B, -B, B, 0, Y0);
  k.use('curtain', 0x7d9cb5);
  const base: V[] = [[B, Y0, -B], [B, Y0, B], [-B, Y0, B], [-B, Y0, -B]];
  const top: V[] = [[T, Y1, 0], [0, Y1, T], [-T, Y1, 0], [0, Y1, -T]];
  for (let i = 0; i < 4; i++) {
    k.tri(base[(i + 3) % 4], base[i], top[i]);
    k.tri(top[i], base[i], top[(i + 1) % 4]);
  }
  k.use('stone', 0xd4d8dc);
  k.prismRing(top.map((p) => [p[0] * 1.02, p[2] * 1.02] as [number, number]), Y1, Y1 + 3);
  // The spire's base ring and mast.
  const spire = new Kit();
  spire.use('metal', 0xdfe2e5);
  spire.lathe([[12, 420], [12, 423], [10.5, 426], [7, 427]], lite ? 12 : 24);
  cone(spire, 0, 0, 427, 500, 2.9, 1.6, lite ? 8 : 12);
  cone(spire, 0, 0, 500, 541, 1.2, 0.25, 8);
  for (const y of [446, 470, 494]) spire.lathe([[3.6, y], [3.6, y + 1.6]], lite ? 8 : 12);
  const lamps: V[] = [];
  for (let y = 430; y < 540; y += 6) lamps.push([0, y, 0]);
  return {
    id: 'one-wtc',
    site: SITES.oneWtc,
    parts: [
      { kit: k, y0: 0, y1: Y1 + 3, life: standing(2006.35, 2012.7), opts: { curtain: { bay: 1.52, floor: 4.1, mx: 0.05, my: 0.14, glass: 0x5f7f98, glassK: 0.9, lit: 0.5, warm: 0xe6eeff }, win: { bay: 0.9, floor: 3, mx: 0.35, my: 0.02, glass: 0x9aa7b0, glassK: 0.6, lit: 0.4 }, flood: 0xeaf2ff, floodK: 0.08 }, cranes: [{ x: -12, z: -12, ry: 0.5, ride: true }, { x: 12, z: 12, ry: 3.6, ride: true }, { x: 12, z: -12, ry: 2, ride: true }], tag: 'tower' },
      { kit: spire, y0: 417, y1: 541, life: standing(2012.95, 2013.37), opts: { glow: 0xeef4ff, glowK: 0.9 }, beacons: [[0, 541.3, 0], [0, 500, 0], [-T, 420.5, 0], [T, 420.5, 0], [0, 420.5, -T], [0, 420.5, T]], glowPts: [{ pts: lamps, color: 0xf2f6ff, size: 2.2 }], tag: 'spire' },
    ],
  };
}

/** The Oculus (Santiago Calatrava, 2016), the WTC Transportation Hub: white steel ribs rising from an elliptical hall into two wings. */
export function oculus(lite: boolean): ModelDef {
  const k = new Kit();
  const A = 53, W = 16.5;
  const half = (x: number) => W * Math.sqrt(Math.max(0, 1 - (x / A) ** 2));
  // The hall's glazed skirt.
  k.use('curtain', 0xc8d0d4);
  const ring: [number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ring.push([Math.cos(a) * A * 0.97, Math.sin(a) * W * 0.95]);
  }
  k.prismRing(ring, 0, 4);
  k.use('paint', 0xf3f3ef);
  const step = lite ? 6 : 3.4;
  for (let x = -A + 3; x <= A - 3; x += step) {
    const w = half(x), u = x / A;
    const tip = 44 - 14 * u * u;
    for (const s of [-1, 1]) {
      // From the hall's edge up over the skylight spine and on out as the far wing.
      const pts: V[] = [
        [x, 0, s * w],
        [x * 0.99, 14, s * w * 0.72],
        [x * 0.98, 24 - 4 * u * u, s * 2.2],
        [x * 1.0, 32 - 6 * u * u, -s * w * 0.55],
        [x * 1.04, tip, -s * (w * 0.9 + 6 * (1 - u * u))],
      ];
      for (let i = 0; i < pts.length - 1; i++) k.strut(pts[i], pts[i + 1], 0.9, 1.4);
    }
  }
  // The skylight along the spine.
  k.use('curtain', 0xd6dee2);
  k.box(0, 21.2 - 2, 0, 2 * A * 0.92, 0.5, 3.8);
  return {
    id: 'oculus',
    site: SITES.oculus,
    parts: [{ kit: k, y0: 0, y1: 46, life: standing(2013.9, 2016.15), opts: { glow: 0xffffff, glowK: 0.22, curtain: { bay: 2.5, floor: 4, mx: 0.04, my: 0.04, glass: 0xb8c4ca, glassK: 0.4, lit: 0.9, warm: 0xfff2dc } }, cranes: [{ x: -30, z: 24, ry: 1.2 }, { x: 30, z: -24, ry: 4.3 }] }],
  };
}

// ---------------------------------------------------------- Citicorp Center

/**
 * Citicorp Center (Hugh Stubbins, 1977), 601 Lexington: a 279 m tower of
 * white aluminium and ribbon windows lifted 35 m on four stilts at the middle
 * of its sides, over St Peter's Church, its crown sloped 45 degrees to the south.
 */
export function citigroup(lite: boolean): ModelDef {
  const k = new Kit();
  const x0 = -54.8, x1 = -5.2, z0 = -19, z1 = 30.7, yb = 35, yN = 279, yS = 231;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  k.use('curtain', 0xdcdedf);
  // The shaft, its sloped crown, and the faces' sloping tops.
  const A: V = [x0, yb, z0], B: V = [x1, yb, z0], C: V = [x1, yb, z1], D: V = [x0, yb, z1];
  k.quad(A, B, [x1, yN, z0], [x0, yN, z0]);
  k.quad(D, C, [x1, yS, z1], [x0, yS, z1]);
  k.quad(B, C, [x1, yS, z1], [x1, yN, z0]);
  k.quad(A, D, [x0, yS, z1], [x0, yN, z0]);
  k.quad(A, B, C, D);
  k.use('metal', 0xc9cccf);
  k.quad([x0, yN, z0], [x1, yN, z0], [x1, yS, z1], [x0, yS, z1]);
  // The stilts, the core and the base.
  k.use('stone', 0xd5d6d6);
  for (const [sx, sz] of [[cx, z0 + 3.6], [cx, z1 - 3.6], [x0 + 3.6, cz], [x1 - 3.6, cz]]) k.box(sx, 0, sz, 7.3, yb, 7.3);
  k.box(cx, 0, cz, 14, yb, 14);
  k.use('glass', 0xd3d4d4);
  slab(k, -6.3, 54.8, -30.8, 30.9, 0, 26);
  // St Peter's Church under the cantilever: granite, a sloped roof.
  k.use('stone', 0x8e8d88);
  slab(k, -38.2, -21.8, -2.5, 14.4, 0, 14);
  k.quad([-38.2, 14, -2.5], [-21.8, 14, -2.5], [-21.8, 26, 14.4], [-38.2, 26, 14.4]);
  return {
    id: 'citigroup',
    site: SITES.citigroup,
    parts: [{ kit: k, y0: 0, y1: 280, life: standing(1974.6, 1977.7), opts: { curtain: { bay: 50, floor: 3.8, mx: 0, my: 0.5, glass: 0x4a5560, glassK: 0.9, lit: 0.6 }, win: { bay: 3, floor: 4, mx: 0.1, my: 0.3, glass: 0x48525b, lit: 0.6 }, glow: 0xf8fbff, glowK: lite ? 0.25 : 0.35 }, beacons: [[x0, yN + 0.5, z0], [x1, yN + 0.5, z0]], cranes: [{ x: cx, z: cz, ry: 0.6, ride: true }] }],
  };
}
