import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { band, cone, frustum, slab, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * The 21st-century skyline: Billionaires' Row on 57th Street - One57 (2014),
 * 432 Park Avenue (2015), 111 West 57th (2021, the world's most slender
 * skyscraper) and Central Park Tower (2020, the tallest residential building
 * on earth) - One Vanderbilt (2020) beside Grand Central, and Hudson Yards:
 * 10 Hudson Yards (2016), 30 Hudson Yards (2019) with the Edge observation
 * deck (2020), and Heatherwick's Vessel (2019). Tier heights from OSM's parts.
 */

const GLASS_WIN = (glass: number, lit = 0.6) => ({ curtain: { bay: 1.5, floor: 4.2, mx: 0.05, my: 0.15, glass, glassK: 0.9, lit } });

// ------------------------------------------------------------ 432 Park Avenue

/** 432 Park Avenue (Rafael Viñoly, 2015): a 28.5 m square concrete grid of 3 m windows to 426 m, open at every twelfth floor to let the wind through. */
export function park432(_lite: boolean): ModelDef {
  const k = new Kit();
  const H = 14.25;
  // Segments of the grid between the open mechanical floors.
  const cuts = [0, 72, 140, 208, 276, 344, 426];
  for (let i = 0; i < cuts.length - 1; i++) {
    const y0 = cuts[i] + (i ? 9 : 0), y1 = cuts[i + 1];
    k.use('glass', 0xe6e3dc);
    slab(k, -H, H, -H, H, y0, y1);
    if (i < cuts.length - 2) {
      // The open floors: the core and the corner columns.
      k.use('stone', 0x8c8b87);
      slab(k, -8, 8, -8, 8, y1, y1 + 9);
      k.use('glass', 0xe6e3dc);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) slab(k, x * H - (x > 0 ? 1.6 : 0), x * H + (x < 0 ? 1.6 : 0), z * H - (z > 0 ? 1.6 : 0), z * H + (z < 0 ? 1.6 : 0), y1, y1 + 9);
    }
  }
  k.use('stone', 0xd8d5cd);
  slab(k, -19, 19, -21.5, 21.6, 0, 12);
  return {
    id: 'park-432',
    site: SITES.park432,
    parts: [{ kit: k, y0: 0, y1: 426, life: standing(2011.7, 2014.8), opts: { win: { bay: 4.75, floor: 4.7, mx: 0.2, my: 0.22, glass: 0x394048, glassK: 0.8, lit: 0.45 } }, beacons: [[-H, 426.5, -H], [H, 426.5, -H], [H, 426.5, H], [-H, 426.5, H]], cranes: [{ x: 0, z: 0, ry: 0.4, ride: true }] }],
  };
}

// ---------------------------------------------------------------------- One57

/** One57 (Christian de Portzamparc, 2014): stepped blue glass slabs whose tops curve down like a waterfall toward 57th Street. */
export function one57(lite: boolean): ModelDef {
  const k = new Kit();
  const curve = (x0: number, x1: number, z0: number, z1: number, y: number, r: number) => {
    // A quarter-round cap sloping to the south (+z).
    const rows: V[][] = [];
    for (let i = 0; i <= (lite ? 3 : 6); i++) {
      const a = ((i / (lite ? 3 : 6)) * Math.PI) / 2;
      const z = z1 - r + Math.sin(a) * r, yy = y - r + Math.cos(a) * r;
      rows.push([[x0, yy, z], [x1, yy, z]]);
    }
    slab(k, x0, x1, z0, z1 - r, y - r, y);
    k.grid(rows);
  };
  k.use('curtain', 0x5e7f8e);
  slab(k, -23.7, 5.7, -15, 20.1, 0, 290);
  curve(-23.7, 5.7, -15, 20.1, 306, 16);
  slab(k, -8.6, 18.6, 10.9, 23.4, 0, 214);
  curve(-8.6, 18.6, 10.9, 23.4, 227, 12);
  slab(k, 2.6, 27.4, 10.8, 27, 0, 110);
  curve(2.6, 27.4, 10.8, 27, 120, 10);
  k.use('glass', 0x9aa7ad);
  slab(k, -28.7, 27.4, -30.7, 30.6, 0, 30);
  return {
    id: 'one57',
    site: SITES.one57,
    parts: [{ kit: k, y0: 0, y1: 306, life: standing(2010.0, 2013.9), opts: { ...GLASS_WIN(0x405e6e, 0.5), win: { bay: 2, floor: 4, mx: 0.06, my: 0.2, glass: 0x4d5a61, lit: 0.6 } }, beacons: [[-23.7, 306, -15], [5.7, 306, -15]], cranes: [{ x: -9, z: 2, ry: 0.5, ride: true }] }],
  };
}

// -------------------------------------------------------- Central Park Tower

/** Central Park Tower (Adrian Smith + Gordon Gill, 2020): 472 m of glass with white-steel bands, cantilevered east over the Art Students League from 89 m, an open crown of fins. */
export function centralParkTower(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xd6dadb);
  slab(k, -29.8, 29.8, -25.5, 30.3, 0, 44);
  k.use('curtain', 0x8ea5b2);
  slab(k, 7.3, 29.7, -22.8, 14.8, 44, 433);
  slab(k, -11.7, 7.3, -10.7, 14.8, 44, 332);
  slab(k, -11.7, 7.3, -22.8, -10.7, 44, 163);
  slab(k, 29.7, 38.2, -20.2, 6, 89, 433);
  // White bands round the floors (the steel fins).
  k.use('paint', 0xeceeef);
  for (let y = 60; y < 433; y += lite ? 40 : 20) {
    band(k, 7.3, 29.7, -22.8, 14.8, y, 0.6, 0.35);
    if (y > 89) band(k, 29.7, 38.2, -20.2, 6, y, 0.6, 0.35);
  }
  // The crown: an open screen of fins over the top floors.
  k.use('metal', 0xd8dcde);
  for (let x = 8; x <= 38; x += lite ? 6 : 3) slab(k, x - 0.3, x + 0.3, -21, 8, 433, 472);
  for (const z of [-21, 8]) slab(k, 7.3, 38.2, z - 0.3, z + 0.3, 433, 472);
  return {
    id: 'central-park-tower',
    site: SITES.cpt,
    parts: [{ kit: k, y0: 0, y1: 472, life: standing(2014.9, 2019.8), opts: GLASS_WIN(0x52697a, 0.55), beacons: [[8, 472.5, -21], [38, 472.5, 8]], cranes: [{ x: 18, z: -4, ry: 0.4, ride: true }, { x: -2, z: 2, ry: 3.3, ride: true }] }],
  };
}

// ---------------------------------------------------------- 111 West 57th

/**
 * 111 West 57th Street (SHoP, 2021): a blade 18 m wide and 435 m tall, its
 * broad faces of terracotta and bronze ribs, the north face stepping back in
 * feathered setbacks toward the top; the 1925 Steinway Hall at its foot.
 */
export function west57(_lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xcdb79f);
  const X = 9.1, ZS = 21.2;
  const steps: [number, number][] = [[0, -21.2], [210, -17.4], [245, -13.6], [280, -9.8], [315, -6], [350, -2.2], [385, 1.6], [420, 5.4], [435, 5.4]];
  for (let i = 0; i < steps.length - 1; i++) slab(k, -X, X, steps[i][1], ZS, steps[i][0], steps[i + 1][0]);
  // The south face: a glass curtain wall between bronze edges.
  k.use('curtain', 0x6c7e8a);
  slab(k, -X + 1, X - 1, ZS, ZS + 0.3, 0, 435);
  k.use('metal', 0x8a6a45);
  for (const x of [-X, X]) slab(k, x - 0.4, x + 0.4, -21.2, ZS + 0.4, 0, 214);
  return {
    id: 'west-57',
    site: SITES.w57,
    parts: [{ kit: k, y0: 0, y1: 435, life: standing(2014.5, 2019.6), opts: { win: { bay: 1.5, floor: 4.4, mx: 0.36, my: 0.1, glass: 0x2b3238, glassK: 0.9, lit: 0.45 }, ...GLASS_WIN(0x3d4c56, 0.5) }, beacons: [[0, 435.5, 5.4], [0, 435.5, ZS]], cranes: [{ x: 0, z: 12, ry: 0.4, ride: true }] }],
  };
}

// ----------------------------------------------------------- One Vanderbilt

/** One Vanderbilt (Kohn Pedersen Fox, 2020): four interlocking volumes of glass and terracotta that taper as they rise beside Grand Central, to a spire at 427 m. */
export function vanderbilt(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x7f98a8);
  slab(k, -32.5, 32.3, -30.5, 30.5, 0, 75);
  frustum(k, [-30.1, 28.9, -19.6, 30.5], [-24, 18, -12, 27], 75, 315);
  frustum(k, [0.7, 32.6, -25.1, 20.6], [8, 31.5, -20, 14], 75, 330);
  frustum(k, [-17.6, 23.1, -27.5, 9.7], [-11, 21, -24, 7], 75, 350);
  slab(k, -3.6, 13.5, -13.9, 3.5, 75, 397);
  // Terracotta spandrels at the setbacks and the spire.
  k.use('stone', 0xd8c8b0);
  band(k, -32.5, 32.3, -30.5, 30.5, 74, 1.2, 0.3);
  band(k, -3.6, 13.5, -13.9, 3.5, 396, 1.2, 0.2);
  k.use('metal', 0xd3d3d3);
  cone(k, 7.3, -8.8, 397, 427, 1.4, 0.15, lite ? 6 : 8);
  return {
    id: 'one-vanderbilt',
    site: SITES.vanderbilt,
    parts: [{ kit: k, y0: 0, y1: 427, life: standing(2017.0, 2020.5), opts: { curtain: { bay: 1.5, floor: 4.3, mx: 0.07, my: 0.2, glass: 0x56717f, glassK: 0.9, lit: 0.55 } }, beacons: [[7.3, 427.3, -8.8]], cranes: [{ x: 4, z: -6, ry: 0.4, ride: true }, { x: -15, z: 10, ry: 3, ride: true }] }],
  };
}

// --------------------------------------------------------------- Hudson Yards

/** 30 Hudson Yards (KPF, 2019) and the Shops at its foot; the Edge deck (2020) juts 24 m out from its 100th floor. */
export function hudsonYards30(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x8aa1ae);
  slab(k, -58.5, 16, -20.2, 29, 0, 310);
  slab(k, -58.5, 9, -28, 17, 0, 335);
  // The crown: glass leaning in to the sloped top.
  frustum(k, [-58.5, 9, -28, 17], [-46, 2, -22, 9], 335, 372);
  k.use('metal', 0xc8cdd0);
  for (let x = -54; x <= 0; x += lite ? 12 : 6) slab(k, x - 0.3, x + 0.3, -24, 12, 372, 387 - Math.abs(x + 27) * 0.25);
  // The Shops.
  k.use('glass', 0xbfc6c9);
  slab(k, 8, 58.5, -29.2, 28.6, 0, 40);
  const edge = new Kit();
  edge.use('metal', 0x9ea6ab);
  const [E0, E1] = [-14, 14];
  edge.tri([9, 335, E0], [33, 335, 0], [9, 335, E1]);
  edge.tri([9, 336.5, E0], [9, 336.5, E1], [33, 336.5, 0]);
  edge.quad([9, 335, E0], [33, 335, 0], [33, 336.5, 0], [9, 336.5, E0]);
  edge.quad([33, 335, 0], [9, 335, E1], [9, 336.5, E1], [33, 336.5, 0]);
  edge.use('curtain', 0xc9d6dc);
  edge.quad([9, 336.5, E0], [33, 336.5, 0], [33, 338.2, 0], [9, 338.2, E0]);
  edge.quad([33, 336.5, 0], [9, 336.5, E1], [9, 338.2, E1], [33, 338.2, 0]);
  return {
    id: 'hudson-yards-30',
    site: SITES.hy30,
    parts: [
      { kit: k, y0: 0, y1: 387, life: standing(2016.0, 2018.9), opts: { curtain: { bay: 1.5, floor: 4.3, mx: 0.05, my: 0.12, glass: 0x5d7684, glassK: 0.9, lit: 0.6 }, win: { bay: 3, floor: 4, mx: 0.05, my: 0.1, glass: 0x8a989e, lit: 0.8 } }, beacons: [[-54, 387, -24], [0, 380, 12]], cranes: [{ x: -30, z: -6, ry: 0.4, ride: true }, { x: -10, z: 8, ry: 3.4, ride: true }] },
      { kit: edge, y0: 334, y1: 339, life: standing(2019.4, 2020.15), opts: { glow: 0xe8eef2, glowK: 0.35 }, tag: 'edge' },
    ],
  };
}

/** 10 Hudson Yards (KPF, 2016): the first tower over the rail yards, its top cut on a slope toward the river. */
export function hudsonYards10(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x93a6b0);
  slab(k, -35.3, 0, -27, 20.4, 0, 165);
  slab(k, -44.5, -12.5, -0.7, 26.9, 0, 105);
  slab(k, -0.8, 39.6, -26.8, -14.4, 0, 240);
  slab(k, -12.6, 44.4, -17.2, 27, 0, 250);
  // The sloped crown.
  k.quad([-12.6, 250, -17.2], [44.4, 250, -17.2], [44.4, 273, 27], [-12.6, 273, 27]);
  k.quad([-12.6, 250, 27], [44.4, 250, 27], [44.4, 273, 27], [-12.6, 273, 27]);
  k.tri([-12.6, 250, -17.2], [-12.6, 273, 27], [-12.6, 250, 27]);
  k.tri([44.4, 250, -17.2], [44.4, 250, 27], [44.4, 273, 27]);
  return {
    id: 'hudson-yards-10',
    site: SITES.hy10,
    parts: [{ kit: k, y0: 0, y1: 273, life: standing(2013.9, 2016.2), opts: { curtain: { bay: 1.5, floor: 4.3, mx: 0.05, my: 0.12, glass: 0x64808e, glassK: 0.9, lit: 0.6 } }, beacons: [[-12.6, 273.3, 27], [44.4, 273.3, 27]], cranes: lite ? [{ x: 15, z: 5, ry: 0.4, ride: true }] : [{ x: 15, z: 5, ry: 0.4, ride: true }, { x: -20, z: -5, ry: 3, ride: true }] }],
  };
}

/** The Vessel (Thomas Heatherwick, 2019): 154 interlocking flights of copper-clad stairs, a honeycomb 15 m wide at the foot and 46 m at the top. */
export function vessel(lite: boolean): ModelDef {
  const k = new Kit();
  const n = lite ? 12 : 16, levels = lite ? 6 : 8;
  const R = (y: number) => 7.5 + (y / 46) * 15.5;
  const P = (i: number, j: number): V => {
    const y = (j / levels) * 45;
    const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2;
    return [Math.cos(a) * R(y), y, Math.sin(a) * R(y)];
  };
  k.use('metal', 0xb27a4f);
  for (let j = 0; j < levels; j++)
    for (let i = 0; i < n; i++) {
      const a = P(i, j), b = P(i, j + 1), c = P(i + (j % 2 ? 1 : -1), j + 1);
      k.strut(a, b, 2.2, 0.8);
      k.strut(a, c, 2.2, 0.8);
    }
  k.use('stone', 0x9b9590);
  k.lathe([[8.5, 0], [8.5, 0.4]], 16);
  return {
    id: 'vessel',
    site: SITES.vessel,
    parts: [{ kit: k, y0: 0, y1: 46, life: standing(2017.4, 2019.2), opts: { glow: 0xffc58a, glowK: 0.12 }, cranes: [{ x: 20, z: 18, ry: 2.6 }] }],
  };
}
