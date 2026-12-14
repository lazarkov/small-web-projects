import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { band, cone, halfDisc, piers, pyramid, slab, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * The Art Deco race for the sky, 1929-1933: 40 Wall Street (1930) and the
 * Chrysler Building (1930), whose stainless-steel spire was hoisted out of
 * its crown in 90 minutes to win; the Empire State Building (1931), built in
 * 410 days, its mast lengthened for television in 1950-51; 30 Rockefeller
 * Plaza (1933); and in Brooklyn the Williamsburgh Savings Bank Tower (1929).
 * Setbacks follow the 1916 zoning envelopes, tier heights from OSM's parts.
 */

const DECO_WIN = (lit = 0.55) => ({ win: { bay: 1.9, floor: 3.8, mx: 0.33, my: 0.26, glass: 0x3a434c, glassK: 0.62, lit } });

// ------------------------------------------------------------------ Chrysler

/** One tier of the Chrysler crown: a square of half-width w from y0 to y1, a sunburst arch on each face above. */
function crownTier(k: Kit, w: number, y0: number, y1: number, seg: number): void {
  k.use('metal', 0xc6cbd0);
  slab(k, -w, w, -w, w, y0, y1);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    const c: V = [nx * (w + 0.05), y1, nz * (w + 0.05)];
    // Rays of steel and the triangular windows between, lit at night.
    halfDisc(k, c, nx, nz, w, seg, (i) => k.use(i % 2 ? 'lamp' : 'metal', i % 2 ? 0xc8ccd2 : 0xc6cbd0));
    k.use('metal', 0xd3d7db);
    // The arch's rim.
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI, a1 = ((i + 1) / seg) * Math.PI;
      const ux = -nz, uz = nx;
      const p = (a: number): V => [c[0] + nx * 0.15 + ux * Math.cos(a) * w, y1 + Math.sin(a) * w, c[2] + nz * 0.15 + uz * Math.cos(a) * w];
      k.strut(p(a0), p(a1), 0.45);
    }
  }
}

/**
 * The Chrysler Building (William Van Alen, 1930): a white-brick shaft with
 * grey bands and steel eagles at the 61st floor, the terraced stainless
 * crown of seven sunburst arches and its needle spire at 319 m - the world's
 * tallest building for eleven months.
 */
export function chrysler(lite: boolean): ModelDef {
  const body = new Kit();
  const BRICK = 0xebe9e2;
  body.use('glass', BRICK);
  slab(body, -31.9, 31.9, -31.4, 31.4, 0, 50);
  slab(body, -26.2, 26, -25.6, 25.1, 50, 70);
  slab(body, -23.4, 23.3, -22.9, 22.7, 70, 80);
  slab(body, -14, 14.6, -19.8, 19.5, 80, 90);
  slab(body, -14.1, 14.5, -18.1, 16.8, 90, 185);
  slab(body, -14.1, 14.5, -10.5, 9, 185, 199);
  slab(body, -9.4, 9.6, -18.1, 16.8, 185, 199);
  // Dark brick bands and the corner urns ("radiator caps") at the 31st floor.
  body.use('stone', 0x6f7276);
  for (const [x0, x1, z0, z1, y] of [
    [-31.9, 31.9, -31.4, 31.4, 49],
    [-26.2, 26, -25.6, 25.1, 69],
    [-23.4, 23.3, -22.9, 22.7, 79],
    [-14.1, 14.5, -18.1, 16.8, 120],
    [-14.1, 14.5, -18.1, 16.8, 150],
  ] as [number, number, number, number, number][])
    band(body, x0, x1, z0, z1, y, 1.2, 0.25);
  body.use('metal', 0xbfc4c9);
  for (const [x, z] of [[-14.7, -20.7], [15.2, -20.4], [-14.9, 20.1], [15, 20.2]] as [number, number][]) body.box(x, 89, z, 6, 2.2, 6);
  // The eagles at the 61st floor's corners.
  for (const [x, z, ry] of [[-15.4, -11.4, 0], [15.6, -11.4, 0], [-15.4, 9.6, 0], [15.6, 9.8, 0], [-10.6, -19.3, 1.57], [10.6, -19.3, 1.57], [-10.4, 17.9, 1.57], [10.9, 17.9, 1.57]] as [number, number, number][])
    body.box(x, 198.8, z, 4.2, 1.4, 1.5, ry);
  if (!lite) {
    body.use('glass', BRICK);
    piers(body, -14.1, 14.5, -18.1, 16.8, 90, 185, 2.4, 0.5, 0.25);
  }

  const crown = new Kit();
  const tiers: [number, number, number][] = [
    [12, 199, 222],
    [10, 222, 236],
    [8.3, 236, 246],
    [6.7, 246, 254],
    [5, 254, 261],
    [3.9, 261, 266],
    [2.8, 266, 270],
  ];
  for (const [w, y0, y1] of tiers) crownTier(crown, w, y0, y1, lite ? 8 : 12);
  const spire = new Kit();
  spire.use('metal', 0xd0d4d8);
  cone(spire, 0, 0, 272, 319, 1.5, 0.06, 8);
  return {
    id: 'chrysler',
    site: SITES.chrysler,
    parts: [
      { kit: body, y0: 0, y1: 200, life: standing(1928.75, 1929.62), opts: DECO_WIN(0.55), cranes: [{ x: -6, z: 0, ry: 0.5, ride: true }, { x: 8, z: 4, ry: 3.6, ride: true }] },
      { kit: crown, y0: 199, y1: 273, life: standing(1929.55, 1929.79), opts: { glow: 0xf4f6ff, glowK: 0.35 }, tag: 'crown' },
      { kit: spire, y0: 272, y1: 319, life: standing(1929.793, 1929.81), opts: { glow: 0xf4f6ff, glowK: 0.25 }, beacons: [[0, 319.3, 0]], tag: 'spire' },
    ],
  };
}

// ------------------------------------------------------------- 40 Wall Street

/**
 * 40 Wall Street (H. Craig Severance, 1930), the Bank of Manhattan Trust
 * Building: buff brick and limestone setbacks to a green copper pyramid with
 * dormers, a lantern and a spire at 283 m - outbuilt by the Chrysler's
 * secret spire within weeks.
 */
export function wall40(lite: boolean): ModelDef {
  const k = new Kit();
  const BUFF = 0xe1dcbf;
  k.use('glass', BUFF);
  const blocks: [number, number, number, number, number][] = [
    [-33.2, 31.8, -23.7, -9.2, 90],
    [-30.8, 3.5, -34.9, -23.7, 40],
    [3.2, 32.8, -29.5, -23.7, 34],
    [-13.6, 33.1, 8.8, 28.1, 90],
    [15.3, 31.2, 25.8, 34.8, 70],
    [-14.3, 2.2, 21.4, 29.4, 70],
    [-9.9, 31.1, -10.8, 20.3, 130],
    [-4.7, 27.4, -14.5, 17.3, 212],
    [-3.4, 26.4, -13.2, 16.3, 225],
    [-2.5, 25.5, -12.3, 15.4, 230],
  ];
  for (const [x0, x1, z0, z1, h] of blocks) slab(k, x0, x1, z0, z1, 0, h);
  k.use('stone', 0xd3cdb0);
  for (const [x0, x1, z0, z1, h] of blocks) band(k, x0, x1, z0, z1, h - 1.2, 1.2, 0.35);
  if (!lite) {
    k.use('glass', BUFF);
    piers(k, -4.7, 27.4, -14.5, 17.3, 130, 212, 2.6, 0.55, 0.3);
  }
  // The copper pyramid, its dormers, the lantern and the spire.
  k.use('roof', 0x8fae99);
  pyramid(k, 11.55, 230, 1.55, 25.9, 25.7, 32);
  if (!lite)
    for (const [dx, dz, ry] of [[0, -9, 0], [0, 12, 0], [-9.5, 1.55, 1.57], [12.5, 1.55, 1.57]] as [number, number, number][]) {
      k.box(11.55 + dx * 0.9, 236, 1.55 + dz * 0.55, 4, 5, 2.4, ry);
    }
  k.lathe([[2.6, 258], [2.6, 263], [1.9, 267]], 8, { cx: 11.5, cz: 1.5, flat: true });
  k.use('metal', 0x7a9887);
  cone(k, 11.5, 1.5, 267, 282.5, 0.9, 0.08, 6);
  return {
    id: 'wall-40',
    site: SITES.wall40,
    parts: [{ kit: k, y0: 0, y1: 283, life: standing(1929.35, 1930.35), opts: { ...DECO_WIN(0.5), flood: 0xd8ffe6, floodK: 0.12, glow: 0xb8ffd6, glowK: 0.25 }, beacons: [[11.5, 283, 1.5]], cranes: [{ x: 10, z: 0, ry: 0.4, ride: true }, { x: 0, z: 20, ry: 2.8, ride: true }] }],
  };
}

// --------------------------------------------------------- Empire State Building

/**
 * The Empire State Building (Shreve, Lamb & Harmon, 1931): a five-storey
 * limestone base on Fifth Avenue, setbacks at the 6th, 21st, 25th, 30th,
 * 72nd and 81st floors, the shaft's aluminium ribs running unbroken to the
 * 86th-floor observatory at 320 m, the mooring mast to 381 m, and from 1950
 * the television mast to 443 m. Its top floors have been floodlit since 1964.
 */
export function empireState(lite: boolean): ModelDef {
  const body = new Kit();
  const STONE = 0xdcd4c1;
  body.use('glass', STONE);
  const tiers: [number, number, number, number, number, number][] = [
    [-64.7, 64.6, -29.7, 29.7, 0, 24],
    [-46.9, 47.3, -22.5, 27.8, 24, 75],
    [-35.7, 35.6, -22.5, 27.8, 75, 90],
    [-34.1, 33.9, -18.1, 23, 90, 115],
    [-28.1, 27.8, -18.1, 23, 115, 255],
    [-26.1, 25.8, -16.1, 21, 255, 290],
  ];
  for (const [x0, x1, z0, z1, y0, y1] of tiers) slab(body, x0, x1, z0, z1, y0, y1);
  body.use('stone', 0xbfb6a2);
  for (const [x0, x1, z0, z1, , y1] of tiers) band(body, x0, x1, z0, z1, y1 - 1, 1, 0.3);
  // The shaft's aluminium ribs and the central bays that stand proud on each face.
  body.use('metal', 0xcfd2d4);
  piers(body, -28.1, 27.8, -18.1, 23, 115, 255, lite ? 4.6 : 2.3, 0.35, 0.18);
  body.use('glass', STONE);
  slab(body, -12, 12, -19.2, 24.1, 90, 290);
  slab(body, -29.2, 28.9, -6, 10.9, 115, 255);

  const top = new Kit();
  top.use('glass', STONE);
  slab(top, -22.5, 22.8, -11.8, 16.9, 290, 310);
  slab(top, -21.5, 21.8, -10.8, 15.9, 310, 320);
  top.use('stone', 0xd2cbba);
  band(top, -22.5, 22.8, -11.8, 16.9, 309, 1.2, 0.4);
  // The 86th-floor terrace parapet and the mast's stepped wings.
  top.use('metal', 0xd7dbde);
  slab(top, -18.4, 18.8, -7.8, 12.9, 320, 330);
  const cx = 0.5, cz = 2.55;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    top.box(cx + dx * 7, 330, cz + dz * 7, dz ? 4 : 5, 18, dx ? 4 : 5);
    top.box(cx + dx * 5.6, 348, cz + dz * 5.6, dz ? 3 : 3.6, 12, dx ? 3 : 3.6);
  }
  top.lathe([[6.6, 330], [6.6, 362], [5.6, 366], [4.5, 372], [3, 377], [2.2, 381]], lite ? 8 : 16, { cx, cz });

  const mast = new Kit();
  mast.use('metal', 0xd0d3d6);
  cone(mast, cx, cz, 381, 412, 1.9, 1.1, 8);
  cone(mast, cx, cz, 412, 443, 1.0, 0.25, 6);
  return {
    id: 'empire-state',
    site: SITES.esb,
    parts: [
      { kit: body, y0: 0, y1: 290, life: standing(1930.2, 1931.05), opts: { ...DECO_WIN(0.6), flood: 0xfff1dc, floodK: 0.06 }, cranes: [{ x: -10, z: 2, ry: 0.4, ride: true }, { x: 12, z: 4, ry: 3.4, ride: true }] },
      { kit: top, y0: 290, y1: 381, life: standing(1931.0, 1931.3), opts: { ...DECO_WIN(0.4), flood: 0xffe9c4, floodK: 0.85, glow: 0xffe9c4, glowK: 0.7 }, beacons: [[cx, 381.5, cz]], tag: 'top' },
      { kit: mast, y0: 381, y1: 443, life: standing(1950.4, 1951.2), opts: { glow: 0xffe9c4, glowK: 0.3 }, beacons: [[cx, 443.2, cz], [cx, 412, cz]], tag: 'mast' },
    ],
  };
}

// ---------------------------------------------------------- 30 Rockefeller Plaza

/**
 * 30 Rockefeller Plaza (Raymond Hood and the Associated Architects, 1933),
 * the RCA Building: a 260 m limestone slab, its narrow face to the Channel
 * Gardens and the rink, stepping back toward the plaza in thin layers, with
 * lower wings to Sixth Avenue.
 */
export function rock30(lite: boolean): ModelDef {
  const k = new Kit();
  const LIME = 0xcac3a9;
  k.use('glass', LIME);
  slab(k, -81.3, 81.4, -28.7, 29.1, 0, 10);
  slab(k, -55.7, 66.3, -23.8, 24.7, 10, 20);
  slab(k, -55.7, 42.1, -23.7, 24.5, 20, 40);
  slab(k, -55.7, 16.6, -23.7, 24.4, 40, 43);
  const steps: [number, number][] = [[81.4, 133], [78.9, 190], [76.6, 235], [72, 245]];
  let y = 0;
  for (const [x1, top] of steps) {
    slab(k, -18.9, x1, -14.8, 16.5, y, top);
    y = top;
  }
  slab(k, 1.6, 72, -8.8, 10.5, 245, 260);
  // Thin setbacks on the long faces.
  slab(k, -22, 81.4, -12.6, 14.3, 0, 125);
  k.use('stone', 0xbdb59a);
  band(k, 1.6, 72, -8.8, 10.5, 259, 1.2, 0.3);
  if (!lite) {
    k.use('glass', LIME);
    piers(k, -18.9, 72, -14.8, 16.5, 45, 245, 1.55, 0.45, 0.25);
  }
  return {
    id: 'rock-30',
    site: SITES.rock30,
    parts: [{ kit: k, y0: 0, y1: 261, life: standing(1931.5, 1933.3), opts: { win: { bay: 1.55, floor: 3.7, mx: 0.33, my: 0.04, glass: 0x2b3036, glassK: 0.9, lit: 0.55 }, flood: 0xfff0d8, floodK: 0.07 }, beacons: [[1.6, 260.5, -8.8], [72, 260.5, 10.5]], cranes: [{ x: 10, z: 0, ry: 0.6, ride: true }, { x: 55, z: 0, ry: 3.2, ride: true }] }],
  };
}

// ------------------------------------------------- Williamsburgh Savings Bank

/** The Williamsburgh Savings Bank Tower (Halsey, McCormack & Helmer, 1929): Brooklyn's tallest for 80 years, its clock and gilded dome at 156 m. */
export function williamsburgh(lite: boolean): ModelDef {
  const k = new Kit();
  const TAN = 0xc9b48c;
  k.use('glass', TAN);
  slab(k, -14.5, 14.5, -30, 30, 0, 22);
  slab(k, -12.5, 12.5, -15, 15, 22, 112);
  slab(k, -10.5, 10.5, -11, 11, 112, 124);
  slab(k, -8.6, 8.6, -8.6, 8.6, 124, 136);
  k.use('stone', 0xd8c9a6);
  band(k, -14.5, 14.5, -30, 30, 21, 1.4, 0.5);
  band(k, -12.5, 12.5, -15, 15, 111, 1.4, 0.5);
  if (!lite) piers(k, -12.5, 12.5, -15, 15, 22, 111, 2.5, 0.6, 0.3);
  // Clock faces on four sides, the drum and the gilded dome.
  for (const [x, z, nx, nz] of [[8.75, 0, 1, 0], [-8.75, 0, -1, 0], [0, 8.75, 0, 1], [0, -8.75, 0, -1]] as [number, number, number, number][]) {
    k.use('lamp', 0xd8d0b8);
    k.disc([x, 130, z], nx, nz, 3.8, lite ? 12 : 18);
  }
  k.use('stone', 0xd8c9a6);
  k.lathe([[7.4, 136], [7.4, 142]], 8, { flat: true, rot: Math.PI / 8 });
  k.use('metal', 0xc8a44e);
  k.latheSmooth([[7.6, 142], [7.2, 146], [5.6, 150], [3.2, 153], [0.6, 154.6]], lite ? 10 : 18);
  cone(k, 0, 0, 154.4, 157, 0.4, 0.08, 6);
  return {
    id: 'williamsburgh',
    site: SITES.williamsburgh,
    parts: [{ kit: k, y0: 0, y1: 157, life: standing(1927.6, 1929.3), opts: { ...DECO_WIN(0.5), flood: 0xffe6b8, floodK: 0.2, glow: 0xffd37a, glowK: 0.6 }, beacons: [[0, 157, 0]], cranes: [{ x: 0, z: 0, ry: 1, ride: true }] }],
  };
}
