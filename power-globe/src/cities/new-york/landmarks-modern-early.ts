import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { band, colonnade, columnRow, cone, halfDisc, offsetRing, piers, pyramid, razed, slab, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * New York's first skyscraper age, 1900-1915, in stone, brick and terra
 * cotta: the Flatiron (1902), the Times Tower (1904; reclad in marble in
 * 1966, wrapped in screens from the 1990s), the Singer Building (1908, the
 * tallest building ever demolished, in 1968), the Metropolitan Life tower
 * (1909), the Woolworth Building (1913), the Municipal Building (1914), and
 * the two great stations: Penn Station (1910-1966, its loss the spur for the
 * city's landmarks law) and Grand Central Terminal (1913). Footprints and
 * tier heights from OpenStreetMap's building parts.
 */

const TERRACOTTA = 0xdcd5b9;
const DARK_GLASS = 0x3a434c;

/** Punched windows in masonry: [bay, floor] in metres. */
const masonry = (bay = 1.8, floor = 3.8, lit = 0.5) => ({ win: { bay, floor, mx: 0.3, my: 0.32, glass: DARK_GLASS, glassK: 0.62, lit } });

// ------------------------------------------------------------------ Flatiron

/** The Flatiron's footprint between Fifth Avenue (west), Broadway (east) and 22nd Street: the prow points uptown. */
const FLATIRON: [number, number][] = [
  [-14.3, -24.6], [-13.8, -25.5], [-12.8, -26.7], [-11.1, -27.6], [-9.6, -27.7], [-8.1, -27.2], [-6.8, -25.7],
  [14.4, 24.3], [14.2, 26], [13.2, 27.1], [11.4, 27.6], [-11.3, 27.5], [-12.7, 27], [-14, 25.6], [-14.4, 23.8],
];

export function flatiron(lite: boolean): ModelDef {
  const k = new Kit();
  // Rusticated limestone base, then the terra-cotta shaft, the ornate top storeys and the great cornice.
  k.use('glass', 0xd2c6ae);
  k.prismRing(FLATIRON, 0, 18);
  k.use('glass', 0xddd2bd);
  k.prismRing(offsetRing(FLATIRON, -0.2), 18, 72);
  k.use('glass', 0xd6c9b0);
  k.prismRing(FLATIRON, 72, 84);
  k.use('stone', 0xcfc2a8);
  for (const [y, h, d] of [[17, 1.2, 0.5], [71.5, 1, 0.45], [84, 2.6, 1.5]] as [number, number, number][]) k.prismRing(offsetRing(FLATIRON, d), y, y + h);
  // The rooftop storey (1905) set back from the cornice.
  k.use('glass', 0xc9bca3);
  k.prismRing(offsetRing(FLATIRON, -3.2), 86.6, 90);
  if (!lite) {
    k.use('stone', 0xc6b99f);
    // Shallow oriel bays rippling up the long sides.
    for (let z = -16; z <= 20; z += 6) {
      k.box(-14.9, 22, z, 1.2, 48, 3.4);
      const t = (z + 27) / 54;
      k.box(-6.4 + 20.6 * t + 0.6, 22, z, 1.2, 48, 3.4, -0.39);
    }
  }
  return {
    id: 'flatiron',
    site: SITES.flatiron,
    parts: [{ kit: k, y0: 0, y1: 90, life: standing(1901.3, 1902.4), opts: { ...masonry(1.75, 3.9, 0.45), flood: 0xffe2b8, floodK: 0.18 }, cranes: [{ x: -2, z: 8, ry: 0.7, ride: true }] }],
  };
}

// --------------------------------------------------------------- Times Tower

const TIMES: [number, number][] = [[9.3, 21.3], [-9.8, 21.1], [-8.7, 1.9], [-8.5, -21.3], [-1.8, -21.3], [4, 1]];

/** The tower's body and its crown, in a given skin colour. */
function timesBody(k: Kit, wall: number, trim: number): void {
  k.use('glass', wall);
  k.prismRing(TIMES, 0, 78);
  k.prismRing(offsetRing(TIMES, -2.2), 78, 96);
  k.use('stone', trim);
  k.prismRing(offsetRing(TIMES, 0.5), 77, 79);
  k.prismRing(offsetRing(TIMES, -1.8), 95, 97);
  // The crown: a square lantern storey over the south end, a flagpole and the New Year's ball mast.
  k.use('glass', wall);
  k.box(0.3, 97, 11, 11, 10, 11);
  k.use('stone', trim);
  k.box(0.3, 107, 11, 12, 1.2, 12);
  k.use('metal', 0x8d9196);
  k.strut([0.3, 108, 11], [0.3, 121, 11], 0.5);
}

export function timesTower(lite: boolean): ModelDef {
  const old = new Kit();
  timesBody(old, 0xd2c2a2, 0xc4b08e);
  const reclad = new Kit();
  timesBody(reclad, 0xe8e6df, 0xdddad2);
  // From the 1990s the tower is wrapped in screens and signs; lit day and night.
  const signs = new Kit();
  const cols = [0xff4e3b, 0x2f8cff, 0xffd23a, 0x34d27a, 0xf2f2f2, 0xff6bd0, 0x3fe0ff];
  // [centre x, z], turn, width: the south front, the Broadway (west) side, the Seventh Avenue side.
  const faces: [[number, number], number, number][] = [
    [[-0.25, 21.9], 0, 18],
    [[-9.4, 0], -Math.PI / 2, 38],
    [[4.3, -0.15], -1.316, 36],
  ];
  let ci = 0;
  for (const [c, ry, w] of faces) {
    const n = lite ? 3 : 5;
    for (let i = 0; i < n; i++) {
      signs.use('lamp', cols[ci++ % cols.length]);
      const y = 10 + i * 11;
      signs.box(c[0], y, c[1], w * (0.92 - i * 0.04), 9.5, 0.6, ry);
    }
  }
  // The New Year's Eve ball on its mast (dropped since 1907).
  signs.use('lamp', 0xdfe8ff);
  signs.sphere(0.3, 118, 11, 1.8, 10, 6);
  return {
    id: 'times-tower',
    site: SITES.timesTower,
    parts: [
      { kit: old, y0: 0, y1: 121, life: razed(1903.0, 1904.9, 1963.7, 1964.6), opts: masonry(2, 3.9, 0.45), tag: 'old' },
      { kit: reclad, y0: 0, y1: 121, life: standing(1964.4, 1966.0), opts: { win: { bay: 1.6, floor: 3.9, mx: 0.38, my: 0.08, glass: 0x2a3036, glassK: 0.85, lit: 0.35 } }, tag: 'marble' },
      { kit: signs, y0: 0, y1: 121, life: standing(1993.0, 1998.0), tag: 'signs' },
    ],
  };
}

// -------------------------------------------------------------------- Singer

/**
 * The Singer Building (Ernest Flagg, 1908): a slim brick-and-limestone shaft
 * 19.8 m square rising from the Broadway corner of the company's 14-storey
 * building to a bulbous mansard dome and lantern at 187 m. Demolished in
 * 1967-68 for One Liberty Plaza.
 */
export function singer(lite: boolean): ModelDef {
  const k = new Kit();
  const BRICK = 0xa5654c, STONE = 0xe2d8c4, SLATE = 0x4e5553;
  // The base building north and west of the tower.
  k.use('glass', BRICK);
  slab(k, -32, 8, -48, 10, 0, 56);
  k.use('roof', SLATE);
  k.hip(-12, 56, -19, 40, 58, 7);
  k.use('stone', STONE);
  band(k, -32, 8, -48, 10, 12, 1.2, 0.4);
  band(k, -32, 8, -48, 10, 55, 1.4, 0.8);
  // The tower shaft: brick with limestone piers and bands, glazed bays between.
  k.use('glass', BRICK);
  slab(k, -9.9, 9.9, -9.9, 9.9, 0, 150);
  k.use('stone', STONE);
  piers(k, -9.9, 9.9, -9.9, 9.9, 0, 150, 6.6, 1.6, 0.4);
  for (const y of [56, 92, 120]) band(k, -9.9, 9.9, -9.9, 9.9, y, 1, 0.6);
  band(k, -9.9, 9.9, -9.9, 9.9, 148, 2.2, 1.2);
  // The mansard dome: a bulbous four-sided roof, dormers, the lantern and the flagpole.
  k.use('roof', SLATE);
  k.lathe([[13, 150.2], [13.4, 156], [12.2, 163], [9.2, 169], [5.5, 173]], 4, { flat: true, rot: Math.PI / 4 });
  k.use('stone', STONE);
  if (!lite) for (const [x, z] of [[11.5, 0], [-11.5, 0], [0, 11.5], [0, -11.5]] as [number, number][]) k.box(x, 156, z, Math.abs(z) > 0 ? 4.5 : 2, 5, Math.abs(x) > 0 ? 4.5 : 2);
  k.lathe([[4.6, 173], [4.6, 179], [3.6, 180.5], [2.2, 184], [0.6, 186]], 8, { flat: true });
  k.use('metal', 0x9a8b5a);
  k.strut([0, 186, 0], [0, 196, 0], 0.35);
  return {
    id: 'singer',
    site: SITES.singer,
    parts: [{ kit: k, y0: 0, y1: 196, life: razed(1906.4, 1908.3, 1967.6, 1968.6), opts: { ...masonry(2.2, 3.9, 0.5), flood: 0xffe6c0, floodK: 0.12 }, beacons: [[0, 196, 0]], cranes: [{ x: 0, z: 0, ry: 2.2, ride: true }] }],
  };
}

// ------------------------------------------------------------- Met Life tower

/**
 * The Metropolitan Life tower (Napoleon LeBrun & Sons, 1909), on Madison
 * Square, modelled on the Campanile of St Mark's in Venice: a marble shaft
 * with four 8 m clock faces, a colonnaded loggia, a pyramid and a gilded
 * lantern at 213 m - the world's tallest building until the Woolworth.
 */
export function metLife(lite: boolean): ModelDef {
  const k = new Kit();
  const MARBLE = 0xe7e3d8;
  const X = 12.8, Z = 11.2;
  k.use('glass', MARBLE);
  slab(k, -X, X, -Z, Z, 0, 160);
  k.use('stone', 0xdedad0);
  band(k, -X, X, -Z, Z, 0, 14, 0.4);
  for (const y of [14, 92, 124]) band(k, -X, X, -Z, Z, y, 1.2, 0.5);
  if (!lite) piers(k, -X, X, -Z, Z, 14, 92, 8.5, 1.4, 0.35);
  // The clock faces on all four sides.
  for (const [x, z, nx, nz] of [[X + 0.3, 0, 1, 0], [-X - 0.3, 0, -1, 0], [0, Z + 0.3, 0, 1], [0, -Z - 0.3, 0, -1]] as [number, number, number, number][]) {
    k.use('stone', 0xf4f1e8);
    k.disc([x, 108, z], nx, nz, 4.1, lite ? 12 : 20);
    k.use('metal', 0x5f5a40);
    k.disc([x + nx * 0.1, 108, z + nz * 0.1], nx, nz, 0.5, 6);
  }
  // The loggia: a colonnade round the top storeys, under a cornice.
  k.use('glass', 0xdcd7cb);
  slab(k, -X + 2, X - 2, -Z + 2, Z - 2, 160, 172);
  k.use('stone', MARBLE);
  for (const s of [-1, 1]) {
    columnRow(k, [s * (X - 0.8), -Z + 0.8], [s * (X - 0.8), Z - 0.8], lite ? 4 : 6, 160, 171, 0.7);
    columnRow(k, [-X + 0.8, s * (Z - 0.8)], [X - 0.8, s * (Z - 0.8)], lite ? 4 : 6, 160, 171, 0.7);
  }
  band(k, -X, X, -Z, Z, 159.5, 1, 0.6);
  band(k, -X, X, -Z, Z, 171, 2, 0.8);
  // The pyramid and the lantern ("the light that never fails").
  k.use('roof', 0xbdb9ad);
  pyramid(k, 0, 173, 0, 2 * X - 1, 2 * Z - 1, 26);
  k.use('metal', 0xc9a24c);
  k.lathe([[3, 196], [3, 203], [2.2, 205], [0.3, 213]], 8, { flat: true });
  return {
    id: 'met-life',
    site: SITES.metLife,
    parts: [{ kit: k, y0: 0, y1: 213, life: standing(1907.1, 1909.4), opts: { ...masonry(2, 3.9, 0.5), flood: 0xfff3dc, floodK: 0.3, glow: 0xffd27a, glowK: 0.8 }, beacons: [[0, 213.5, 0]], cranes: [{ x: 0, z: 0, ry: 0.4, ride: true }] }],
  };
}

// ---------------------------------------------------------------- Woolworth

/**
 * The Woolworth Building (Cass Gilbert, 1913), "the Cathedral of Commerce":
 * a 29-storey U-shaped base on Broadway and a Gothic tower centred on the
 * Broadway front, cream terra cotta with tracery piers, stepping back at 170
 * and 194 m to a copper pyramid and lantern at 241 m. The world's tallest
 * building until 1930.
 */
export function woolworth(lite: boolean): ModelDef {
  const base = new Kit();
  base.use('glass', TERRACOTTA);
  // The U-shaped base: north and south wings and the Broadway range between, round a light court on Park Place.
  slab(base, -28.3, 29.8, -23, -6.4, 0, 118);
  slab(base, -29.6, 28.6, 5.3, 22.6, 0, 118);
  slab(base, -0.4, 29.6, -6.4, 5.3, 0, 118);
  base.use('stone', 0xd2c9ab);
  band(base, -28.3, 29.8, -23, -6.4, 117, 2.2, 0.8);
  band(base, -29.6, 28.6, 5.3, 22.6, 117, 2.2, 0.8);
  if (!lite) {
    piers(base, -28.3, 29.8, -23, -6.4, 8, 117, 4.2, 0.9, 0.45);
    piers(base, -29.6, 28.6, 5.3, 22.6, 8, 117, 4.2, 0.9, 0.45);
  }
  // Corner roofs on the wings.
  base.use('roof', 0x6f8f80);
  for (const [x, z] of [[-24, -19], [-24, 18.6], [25.5, -19], [24.5, 18.6]] as [number, number][]) pyramid(base, x, 119, z, 7, 7, 7);

  const tower = new Kit();
  tower.use('glass', TERRACOTTA);
  slab(tower, -0.8, 29.6, -14.5, 15.5, 118, 170);
  slab(tower, 1.9, 26.7, -11.9, 12.8, 170, 194);
  slab(tower, 4.1, 24.4, -9.7, 10.7, 194, 214);
  tower.use('stone', 0xe4ddc4);
  piers(tower, -0.8, 29.6, -14.5, 15.5, 118, 170, 3.4, 0.8, 0.5);
  piers(tower, 1.9, 26.7, -11.9, 12.8, 170, 194, 3.1, 0.7, 0.45);
  piers(tower, 4.1, 24.4, -9.7, 10.7, 194, 214, 2.9, 0.6, 0.4);
  // Corner turrets and pinnacles at each setback.
  for (const [x0, x1, z0, z1, y, h, w] of [
    [-0.8, 29.6, -14.5, 15.5, 170, 6, 3],
    [1.9, 26.7, -11.9, 12.8, 194, 20, 4.8],
  ] as [number, number, number, number, number, number, number][]) {
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
      const cx = x + Math.sign(13.6 - x) * w * 0.4, cz = z + Math.sign(0.5 - z) * w * 0.4;
      tower.box(cx, y - 2, cz, w, h, w);
      cone(tower, cx, cz, y - 2 + h, y + h + (lite ? 4 : 7), w * 0.55, 0.15, 4);
    }
  }
  // The copper pyramid, its dormers and the lantern.
  tower.use('roof', 0x7d9f8f);
  pyramid(tower, 14.25, 214, 0.5, 20.3, 20.4, 21);
  tower.use('stone', 0xe4ddc4);
  tower.lathe([[2.4, 233], [2.4, 236.5], [1.2, 238.5], [0.15, 241.5]], 8, { flat: true });
  return {
    id: 'woolworth',
    site: SITES.woolworth,
    parts: [
      { kit: base, y0: 0, y1: 126, life: standing(1910.8, 1912.4), opts: { ...masonry(1.7, 3.9, 0.5), flood: 0xfff0d6, floodK: 0.08 }, cranes: [{ x: -14, z: 14, ry: 1, ride: true }, { x: -14, z: -14, ry: 4, ride: true }] },
      { kit: tower, y0: 118, y1: 242, life: standing(1911.9, 1913.2), opts: { ...masonry(1.7, 3.9, 0.45), flood: 0xffe7b8, floodK: 0.4 }, beacons: [[14.25, 242, 0.5]], cranes: [{ x: 14, z: 0, ry: 2.5, ride: true }] },
    ],
  };
}

// ---------------------------------------------------------- Municipal Building

/**
 * The Manhattan Municipal Building (McKim, Mead & White, 1914): a 40-storey
 * U of granite and limestone over Chambers Street, its court opening west
 * behind a Corinthian screen, crowned by a tiered tower of turrets, a
 * colonnaded drum and Adolph Weinman's gilded Civic Fame at 177 m.
 */
export function municipal(lite: boolean): ModelDef {
  const k = new Kit();
  const STONE = 0xf1e9cf;
  const north: [number, number][] = [[-19.8, -62.1], [6.8, -59], [29.1, -26.8], [28.8, -14.1], [-9.8, -14.1], [-23.1, -35.2]];
  const back: [number, number][] = [[-10.6, -14.1], [28.8, -14.1], [27.3, 0.1], [26.5, 7.7], [24.2, 14.4], [-12.4, 14.4]];
  const south: [number, number][] = [[-13.4, 14.4], [24.2, 14.4], [22.8, 26.5], [-6.6, 57.3], [-34, 55.6], [-30.7, 28.7]];
  k.use('glass', STONE);
  for (const r of [north, back, south]) k.prismRing(r, 0, 107);
  k.use('stone', 0xe6dcbf);
  for (const r of [north, back, south]) {
    k.prismRing(offsetRing(r, 0.5), 0, 12);
    k.prismRing(offsetRing(r, 0.9), 105, 108);
  }
  // The screen of columns across the court, over Chambers Street's arch.
  k.use('stone', STONE);
  columnRow(k, [-26.4, -32], [-26.4, 26], lite ? 8 : 14, 0, 22, 1.1);
  k.block(-28.5, 22, -34, -24, 26, 28);
  // The tower: a square block, four corner turrets, a colonnaded drum, a lantern and the statue.
  k.use('glass', STONE);
  slab(k, -11.8, 16.9, -14.6, 12.6, 107, 123);
  slab(k, -7.3, 11.8, -10, 8.2, 123, 149);
  k.use('stone', 0xe6dcbf);
  band(k, -11.8, 16.9, -14.6, 12.6, 122, 1.4, 0.6);
  for (const [x, z] of [[-5.3, -11.1], [-8, 8.2], [12.8, -10.3], [11, 9]] as [number, number][]) {
    k.lathe([[3.2, 123], [3.2, 135]], 8, { cx: x, cz: z, flat: true });
    colonnade(k, x, z, 2.4, lite ? 4 : 8, 135, 143, 0.35);
    cone(k, x, z, 143, 147, 2.8, 0.3, 8);
  }
  k.lathe([[6.8, 149], [6.8, 150.5]], 16, { cx: 2.85, cz: -0.85 });
  colonnade(k, 2.85, -0.85, 6.1, lite ? 8 : 14, 150.5, 163, 0.5);
  k.use('glass', STONE);
  k.lathe([[5, 150.5], [5, 164.8]], 12, { cx: 2.85, cz: -0.85 });
  k.use('stone', 0xe6dcbf);
  k.lathe([[7, 163], [7, 164.8], [4.6, 166], [4.6, 172], [3.4, 174], [1.2, 176.8]], 12, { cx: 2.75, cz: -0.9 });
  k.use('metal', 0xcfa24a);
  cone(k, 2.7, -0.9, 176.8, 180.5, 0.9, 0.4, 6);
  k.sphere(2.7, 181.6, -0.9, 0.9, 8, 5);
  return {
    id: 'municipal',
    site: SITES.municipal,
    parts: [{ kit: k, y0: 0, y1: 183, life: standing(1909.7, 1914.2), opts: { ...masonry(1.8, 3.9, 0.45), flood: 0xfff2d8, floodK: 0.22, glow: 0xffd36e, glowK: 1 }, cranes: [{ x: 2, z: -40, ry: 0.5, ride: true }, { x: 2, z: 40, ry: 3.6, ride: true }, { x: 3, z: 0, ry: 2, ride: true }] }],
  };
}

// ----------------------------------------------------------- Grand Central

/**
 * Grand Central Terminal (Reed & Stem, Warren & Wetmore, 1913): the Beaux-Arts
 * head house on 42nd Street - three great arched windows between paired
 * columns, the clock and Jules-Félix Coutan's Mercury group on top - round
 * the main concourse's high hall.
 */
export function grandCentral(lite: boolean): ModelDef {
  const k = new Kit();
  const STONE = 0xd9d0bc;
  k.use('glass', STONE);
  slab(k, -60, 60, -51, 51, 0, 24);
  k.use('stone', 0xcdc3ad);
  band(k, -60, 60, -51, 51, 23.5, 1.6, 0.7);
  // The main concourse's hall, its copper roof and skylights.
  k.use('glass', STONE);
  slab(k, -40, 40, -30, 32, 24, 36);
  k.use('roof', 0x7f9d8c);
  k.hip(0, 36, 1, 82, 64, 6);
  // The 42nd Street front: three arches, paired columns, attic, clock and sculpture.
  const zf = 51;
  k.use('stone', STONE);
  slab(k, -36, 36, zf - 4, zf + 1.5, 0, 36);
  k.use('lamp', 0x8f7d5c);
  for (const x of [-22, 0, 22]) {
    k.box(x, 6, zf + 1.6, 12, 14, 0.4);
    halfDisc(k, [x, 20, zf + 1.65], 0, 1, 6, lite ? 6 : 10);
  }
  k.use('stone', 0xe3dccb);
  for (const x of [-33, -29.5, -14.5, -10.5, 10.5, 14.5, 29.5, 33]) cone(k, x, zf + 2.6, 4, 28, 1.05, 0.95, lite ? 6 : 8);
  slab(k, -36.5, 36.5, zf - 1, zf + 4, 28, 33);
  // Mercury, Hercules and Minerva round the clock.
  slab(k, -9, 9, zf - 1, zf + 3, 33, 41);
  k.use('metal', 0x7d8f7a);
  k.box(0, 41, zf + 1, 12, 4.5, 3);
  k.use('lamp', 0xd9c48c);
  k.disc([0, 36.6, zf + 4.2], 0, 1, 2.1, 14);
  return {
    id: 'grand-central',
    site: SITES.grandCentral,
    parts: [{ kit: k, y0: 0, y1: 46, life: standing(1903.5, 1913.1), opts: { ...masonry(2.4, 4.2, 0.5), flood: 0xffe3b0, floodK: 0.28 }, cranes: [{ x: -30, z: 0, ry: 0.4 }, { x: 30, z: 10, ry: 3.4 }] }],
  };
}

// --------------------------------------------------------------- Penn Station

/**
 * Pennsylvania Station (McKim, Mead & White, 1910), two city blocks of pink
 * Milford granite between Seventh and Eighth Avenues: Doric colonnades on
 * the streets, the waiting room's vaulted hall rising above the middle with
 * its great lunette windows, and the glass-and-steel concourse behind.
 * Demolished from October 1963; Madison Square Garden (1968) rose on the site.
 */
export function pennStation(lite: boolean): ModelDef {
  const k = new Kit();
  const GRANITE = 0xd3bfb0;
  k.use('glass', GRANITE);
  slab(k, -120, 120, -64, 64, 0, 18);
  k.use('stone', 0xc9b4a4);
  band(k, -120, 120, -64, 64, 17, 2.4, 0.8);
  // The flat tar roofs round the halls.
  k.use('roof', 0x6f6c68);
  slab(k, -118.5, 118.5, -62.5, 62.5, 18, 18.15);
  // The Seventh Avenue colonnade and its portico.
  k.use('stone', 0xdac8ba);
  columnRow(k, [122.4, -42], [122.4, 42], lite ? 12 : 22, 1.5, 17.5, 1.05, lite ? 6 : 8);
  slab(k, 118, 124, -46, 46, 17.5, 21.5);
  slab(k, 117, 125, -46, 46, 0, 1.5);
  for (const s of [-1, 1]) columnRow(k, [-70, s * 66.4], [70, s * 66.4], lite ? 10 : 20, 1.5, 15.5, 0.9, 6);
  // The waiting room's hall: walls, the clerestory lunettes and the vaulted roof.
  k.use('glass', GRANITE);
  slab(k, -48, 48, -30, 30, 18, 33);
  k.use('lamp', 0x8b7c66);
  for (const x of [-30, 0, 30]) for (const s of [-1, 1]) halfDisc(k, [x, 33, s * 30.2], 0, s, 10, lite ? 6 : 10);
  for (const s of [-1, 1]) halfDisc(k, [s * 48.2, 33, 0], s, 0, 18, lite ? 8 : 12);
  k.use('roof', 0x8a8c86);
  const vault: V[][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = Math.PI * (i / 8);
    vault.push([[-48.5, 33 + Math.sin(t) * 12, -Math.cos(t) * 30.5], [48.5, 33 + Math.sin(t) * 12, -Math.cos(t) * 30.5]]);
  }
  k.grid(vault);
  // The concourse: glass vaults on steel arches west of the hall.
  k.use('metal', 0x5d6266);
  for (let x = -112; x <= -56; x += lite ? 14 : 7) for (const z of [-40, -14, 14, 40]) {
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI;
      k.strut([x, 18 + Math.sin(a0) * 9, z - Math.cos(a0) * 12], [x, 18 + Math.sin(a1) * 9, z - Math.cos(a1) * 12], 0.6);
    }
  }
  k.use('curtain', 0x9fb0b8);
  for (const z of [-40, -14, 14, 40]) {
    const rows: V[][] = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      rows.push([[-114, 18 + Math.sin(a) * 8.8, z - Math.cos(a) * 11.8], [-54, 18 + Math.sin(a) * 8.8, z - Math.cos(a) * 11.8]]);
    }
    k.grid(rows);
  }
  return {
    id: 'penn-station',
    site: SITES.penn,
    parts: [{ kit: k, y0: 0, y1: 46, life: razed(1904.6, 1910.6, 1963.8, 1966.3), opts: { ...masonry(3, 4.4, 0.45), flood: 0xffe2b5, floodK: 0.2, curtain: { bay: 3, floor: 2.5, mx: 0.05, my: 0.05, glass: 0x7f939c, glassK: 0.6, lit: 0.7 } }, cranes: [{ x: 0, z: 0, ry: 0.6 }, { x: -80, z: 30, ry: 2 }] }],
  };
}

// ------------------------------------------------------ Madison Square Garden

/** Madison Square Garden (Charles Luckman, 1968): a 129 m drum of precast fins under a cable-hung roof, over the new Penn Station. */
export function madisonSquareGarden(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xcbc7bb);
  k.lathe([[60.5, 0], [64.5, 6], [64.5, 42]], lite ? 32 : 56);
  k.use('stone', 0xd8d4c8);
  k.lathe([[65, 42], [65, 46]], lite ? 32 : 56);
  k.use('roof', 0x9b9c98);
  k.lathe([[65, 46], [60, 47.2], [20, 45.4], [0.1, 44.8]], lite ? 32 : 56);
  k.use('lamp', 0xe8e6ff);
  k.lathe([[64.7, 38.5], [64.7, 39.6]], lite ? 32 : 56);
  return {
    id: 'madison-square-garden',
    site: SITES.msg,
    parts: [{ kit: k, y0: 0, y1: 48, life: standing(1964.9, 1968.1), opts: { win: { bay: 2.3, floor: 4, mx: 0.38, my: 0.06, glass: 0x30363c, glassK: 0.8, lit: 0.55 }, flood: 0xeaeaff, floodK: 0.1 }, cranes: [{ x: 0, z: 0, ry: 1.2 }, { x: 30, z: -30, ry: 4 }] }],
  };
}
