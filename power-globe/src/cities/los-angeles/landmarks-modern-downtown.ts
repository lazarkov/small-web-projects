import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { SITES } from './landmarks-modern-sites';
import { arcBlock, archBand, chamfer, cyl, frustum, gable, grow, lid, loft, pyramid, ringLid, rng, standing, until, type Ring } from './landmarks-modern-kit';

/**
 * Downtown Los Angeles's landmarks: City Hall (1928, the tallest building in
 * the city until 1964), Goodhue's Central Library (1926), the black-and-gold
 * Richfield Tower (1929, demolished 1969), the turquoise Eastern Columbia
 * Building (1930), Union Station (1939), the Aon Center (1973), the U.S.
 * Bank Tower (1989), the Staples Center (1999, now Crypto.com Arena), the
 * Cathedral of Our Lady of the Angels (2002), Walt Disney Concert Hall
 * (2003) and the Wilshire Grand Center (2017). Sizes from the buildings'
 * published heights and OpenStreetMap's footprints and parts.
 */

const TERRACOTTA = 0xe9e4d6;

// -------------------------------------------------------------------- City Hall

/**
 * Los Angeles City Hall (1926-1928): 138 m of white terracotta-faced
 * granite, the base's ten storeys round courts, the tower setting back to
 * a colonnaded lantern and a stepped pyramid after the Mausoleum at
 * Halicarnassus, crowned by the Lindbergh beacon. The city's height limit
 * of 150 feet was waived for it alone, so it stood tallest until 1964.
 */
export function cityHall(lite: boolean): ModelDef {
  const k = new Kit();
  const win = { bay: 2.4, floor: 4.2, mx: 0.26, my: 0.3, glass: 0x2b3036, glassK: 0.85, lit: 0.6 };
  k.use('stone', 0xd7d1c2);
  k.block(-54, 0, -22, 54, 1.5, 70);
  // The base: the Spring Street block and two wings back to Main Street, round courts.
  k.use('glass', TERRACOTTA);
  k.block(-50.5, 0, -18.5, 50.5, 46.5, 18.5);
  for (const x of [-40, 40]) k.block(x - 10, 0, 18.5, x + 10, 33, 64);
  k.block(-50, 0, 54, 50, 26, 66);
  k.use('stone', 0xf1ede2);
  k.block(-51.2, 46.5, -19.2, 51.2, 48, 19.2);
  for (const x of [-40, 40]) k.block(x - 10.6, 33, 18, x + 10.6, 34.4, 64.6);
  k.block(-50.6, 26, 53.4, 50.6, 27.4, 66.6);
  // The Spring Street portico (the main steps and columns).
  k.use('stone', 0xeae5d8);
  k.block(-14, 0, -24, 14, 2.5, -18.5);
  for (let x = -11; x <= 11; x += 4.4) cyl(k, x, -21.5, 2.5, 15, 0.8, 0.75, lite ? 6 : 10);
  k.block(-13, 15, -23, 13, 17.5, -18.5);
  // The tower: a cross in plan to 98.5 m, its arms to 110 m, the lantern to 121.6 m.
  k.use('glass', TERRACOTTA);
  k.block(-16, 46.5, -10, 16, 98.5, 10);
  k.block(-10, 46.5, -16, 10, 110, 16);
  k.use('stone', 0xf3efe4);
  k.block(-16.6, 98.5, -10.6, 16.6, 100, 10.6);
  k.block(-10.6, 110, -16.6, 10.6, 111.4, 16.6);
  // The lantern: a colonnade round a core.
  k.use('glass', 0xdcd6c8);
  k.block(-8, 111.4, -8, 8, 121.6, 8);
  k.use('stone', 0xf3efe4);
  for (let i = -3; i <= 3; i++) {
    const t = i * 2.6;
    for (const [x, z] of [[t, -9.6], [t, 9.6], [-9.6, t], [9.6, t]] as [number, number][]) cyl(k, x, z, 111.4, 120.6, 0.55, 0.5, 6);
  }
  k.block(-10.4, 120.6, -10.4, 10.4, 122.2, 10.4);
  // The stepped pyramid and the beacon's lantern.
  for (let i = 0; i < 6; i++) {
    const w = 19 - i * 2.4;
    k.block(-w / 2, 122.2 + i * 1.9, -w / 2, w / 2, 124.1 + i * 1.9, w / 2);
  }
  pyramid(k, 0, 133.6, 0, 5, 5, 1.6);
  k.use('metal', 0x9b8a5b);
  cyl(k, 0, 0, 135.2, 137.2, 0.9, 0.7, 8);
  k.use('lamp', 0xfff1d0);
  cyl(k, 0, 0, 137.2, 138.4, 0.6, 0.15, 8);
  return {
    id: 'city-hall',
    site: SITES.cityHall,
    parts: [
      {
        kit: k,
        opts: { flood: 0xfff3dc, floodK: 0.5, win },
        y0: 0,
        y1: 138.4,
        life: standing(1926.05, 1928.3),
        glowPts: [{ pts: [[0, 138.6, 0]], color: 0xfff2c8, size: 9 }],
      },
    ],
  };
}

// ---------------------------------------------------------------- Union Station

/**
 * Los Angeles Union Station (1937-1939; opened May 1939): white stucco and
 * red tile, Spanish Colonial Revival with streamlined touches - the long
 * Alameda Street front, the great arched entrance, the 41 m clock tower,
 * the tall waiting room and ticket concourse behind.
 */
export function unionStation(lite: boolean): ModelDef {
  const k = new Kit();
  const STUCCO = 0xefe7d6, TILE = 0xa6492f;
  const win = { bay: 5.2, floor: 11, mx: 0.33, my: 0.12, glass: 0x262a2d, glassK: 0.85, lit: 0.8, warm: 0xffcf8e };
  k.use('stone', 0xcfc7b6);
  k.block(-112, 0, -14, 92, 0.8, 70);
  // The Alameda Street range (local -z is the front, to the west).
  k.use('glass', STUCCO);
  k.block(-108, 0, -10, 88, 11, 8);
  k.use('roof', TILE);
  gable(k, -108.5, 88.5, -1, 9.6, 11, 4.2);
  // The entrance: a tall arched bay forward of the range.
  k.use('glass', STUCCO);
  k.block(-13, 0, -16, 13, 17, -6);
  k.use('stone', 0xe6dcc8);
  archBand(k, 0, 8, 7.2, 1.2, -16.4, -15.6, lite ? 6 : 12);
  k.use('matte', 0x3a3430);
  k.block(-7, 0, -16.3, 7, 8, -16.1);
  k.use('roof', TILE);
  gable(k, -13.5, 13.5, -11, 6, 17, 3.4);
  // The waiting room and the ticket concourse.
  k.use('glass', STUCCO);
  k.block(-40, 0, 8, 12, 19, 40);
  k.block(12, 0, 8, 64, 15, 30);
  k.use('roof', TILE);
  gable(k, -40.5, 12.5, 24, 16.6, 19, 6.5);
  gable(k, 11.5, 64.5, 19, 11.6, 15, 4.6);
  // The arcaded patios either side of the waiting room.
  k.use('glass', STUCCO);
  for (const [x0, x1] of [[-100, -46], [18, 86]] as [number, number][]) {
    k.block(x0, 0, 36, x1, 6, 44);
    k.use('roof', TILE);
    gable(k, x0, x1, 40, 4.4, 6, 1.6);
    k.use('glass', STUCCO);
  }
  // The clock tower.
  const tx = 20, tz = -2;
  k.use('glass', STUCCO);
  k.block(tx - 5, 0, tz - 5, tx + 5, 30, tz + 5);
  k.use('stone', 0xe6dcc8);
  k.block(tx - 5.6, 30, tz - 5.6, tx + 5.6, 31.2, tz + 5.6);
  // The belfry: four corner piers, then the tile pyramid.
  k.use('glass', STUCCO);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) k.block(tx + dx * 4.9 - 1.1, 31.2, tz + dz * 4.9 - 1.1, tx + dx * 4.9 + 1.1, 36.4, tz + dz * 4.9 + 1.1);
  k.block(tx - 5.4, 36.4, tz - 5.4, tx + 5.4, 37.4, tz + 5.4);
  k.use('roof', TILE);
  pyramid(k, tx, 37.4, tz, 11.4, 11.4, 3.4);
  k.use('metal', 0x7d7a72);
  cyl(k, tx, tz, 40.8, 41.5, 0.2, 0.08, 6);
  // Clock faces on all four sides.
  for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as [number, number][]) {
    k.use('lamp', 0xf4ecd8);
    k.disc([tx + nx * 5.08, 26, tz + nz * 5.08], nx, nz, 2.4, 20);
  }
  return {
    id: 'union-station',
    site: SITES.unionStation,
    parts: [{ kit: k, opts: { flood: 0xffe6c4, floodK: 0.42, win }, y0: 0, y1: 41.5, life: standing(1937.9, 1939.35) }],
  };
}

// --------------------------------------------------------------- Central Library

/**
 * The Central Library (Bertram Goodhue, 1924-1926): buff concrete in
 * stepped masses round a central tower, its pyramid tiled in a mosaic sun
 * and topped by a hand holding the torch of knowledge.
 */
export function library(lite: boolean): ModelDef {
  const k = new Kit();
  const BUFF = 0xd6c6a3;
  const win = { bay: 3.8, floor: 5, mx: 0.32, my: 0.34, glass: 0x2a2c2c, lit: 0.6 };
  k.use('glass', BUFF);
  // Local x along 5th Street; the tower at the origin.
  k.block(-52, 0, -26, 52, 16, 30);
  k.block(-30, 0, -32, 30, 21, 36);
  k.block(-16, 0, -16, 16, 30, 16);
  k.use('stone', 0xe2d5b6);
  k.block(-52.5, 16, -26.5, 52.5, 17, 30.5);
  k.block(-30.5, 21, -32.5, 30.5, 22, 36.5);
  // The tower: a shaft with tall corner piers.
  k.use('glass', BUFF);
  k.block(-9, 30, -9, 9, 43, 9);
  k.use('stone', 0xe2d5b6);
  k.block(-9.5, 43, -9.5, 9.5, 44, 9.5);
  // The mosaic pyramid: bands of gold, red and blue tiles.
  const bands = [0xc9a23d, 0xa8432f, 0x2f5b8f, 0xc9a23d, 0xb8862f];
  const nb = bands.length;
  for (let i = 0; i < nb; i++) {
    const w0 = 18.4 * (1 - i / nb), w1 = 18.4 * (1 - (i + 1) / nb);
    k.use('roof', bands[i]);
    frustum(k, [-w0 / 2, w0 / 2, -w0 / 2, w0 / 2], [-w1 / 2, w1 / 2, -w1 / 2, w1 / 2], 44 + (6 * i) / nb, 44 + (6 * (i + 1)) / nb, i === nb - 1);
  }
  // The hand and its torch.
  k.use('metal', 0xb08c3c);
  cyl(k, 0, 0, 50, 51.2, 0.35, 0.25, 6);
  k.use('lamp', 0xffd48a);
  cyl(k, 0, 0, 51.2, 52, 0.4, 0.05, lite ? 5 : 8);
  return {
    id: 'central-library',
    site: SITES.library,
    parts: [{ kit: k, opts: { flood: 0xffe2b8, floodK: 0.4, win }, y0: 0, y1: 52, life: standing(1924.6, 1926.5) }],
  };
}

// -------------------------------------------------------------- Richfield Tower

/**
 * The Richfield Tower (1928-1929): an Art Deco office block in black
 * terracotta trimmed with gold, its setback tower carrying a lattice
 * beacon - an oil derrick in light - to 113 m. Demolished in 1969 for the
 * twin towers of ARCO Plaza.
 */
export function richfield(lite: boolean): ModelDef {
  const k = new Kit();
  const BLACK = 0x1d1e22, GOLD = 0xc9a24b;
  const win = { bay: 2.2, floor: 3.9, mx: 0.3, my: 0.3, glass: 0x34383d, glassK: 0.7, lit: 0.6 };
  k.use('glass', BLACK);
  k.block(-24, 0, -19, 24, 49, 19);
  k.block(-9, 49, -9, 9, 79, 9);
  // Gold piers up the faces and gold copings.
  k.use('paint', GOLD);
  for (let x = -22; x <= 22; x += 4.4) {
    k.block(x - 0.35, 3, -19.3, x + 0.35, 48, -19);
    k.block(x - 0.35, 3, 19, x + 0.35, 48, 19.3);
  }
  for (let z = -17; z <= 17; z += 4.25) {
    k.block(-24.3, 3, z - 0.35, -24, 48, z + 0.35);
    k.block(24, 3, z - 0.35, 24.3, 48, z + 0.35);
  }
  k.block(-24.6, 48, -19.6, 24.6, 49.6, 19.6);
  for (let t = -7; t <= 7; t += 3.5)
    for (const [x, z] of [[t, -9.3], [t, 9.3], [-9.3, t], [9.3, t]] as [number, number][]) k.block(x - 0.3, 50, z - 0.3, x + 0.3, 78, z + 0.3);
  k.block(-9.6, 78.4, -9.6, 9.6, 80, 9.6);
  // The beacon: a tapering lattice derrick.
  k.use('metal', GOLD);
  const pts: V[] = [];
  const H0 = 80, H1 = 113;
  const w = (y: number) => 5.5 - ((y - H0) / (H1 - H0)) * 4.5;
  const step = lite ? 6.6 : 3.3;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) k.strut([sx * w(H0), H0, sz * w(H0)], [sx * w(H1), H1, sz * w(H1)], 0.45);
  for (let y = H0; y < H1 - 0.1; y += step) {
    const y1 = Math.min(H1, y + step), a = w(y), b = w(y1);
    for (const [p, q] of [[[-a, y, -a], [b, y1, -b]], [[a, y, -a], [b, y1, b]], [[a, y, a], [-b, y1, b]], [[-a, y, a], [-b, y1, -b]]] as [V, V][]) k.strut(p, q, 0.22);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) pts.push([sx * a, y, sz * a]);
  }
  return {
    id: 'richfield-tower',
    site: SITES.richfield,
    parts: [
      {
        kit: k,
        opts: { flood: 0xffd27a, floodK: 0.3, glow: 0xffc75a, glowK: 0.5, win },
        y0: 0,
        y1: H1,
        life: until(1928.75, 1929.9, 1968.9, 0.45),
        glowPts: [{ pts, color: 0xffcf6a, size: 3.2 }],
        beacons: [[0, H1 + 0.5, 0]],
      },
    ],
  };
}

// ------------------------------------------------------ Eastern Columbia Building

/**
 * The Eastern Columbia Building (Claud Beelman, 1929-1930): turquoise
 * terracotta with deep gold piers and a four-faced clock tower over
 * Broadway.
 */
export function easternColumbia(lite: boolean): ModelDef {
  const k = new Kit();
  const TURQ = 0x3ea59d, GOLD = 0xc8a145;
  const win = { bay: 2.6, floor: 3.8, mx: 0.28, my: 0.32, glass: 0x23302f, glassK: 0.8, lit: 0.6 };
  k.use('glass', TURQ);
  k.block(-24, 0, -17.5, 24, 46, 17.5);
  k.block(-20, 46, -14, 20, 50, 14);
  k.use('paint', GOLD);
  const step = lite ? 6 : 3;
  for (let x = -22.5; x <= 22.5; x += step) {
    k.block(x - 0.35, 4, -17.85, x + 0.35, 46, -17.5);
    k.block(x - 0.35, 4, 17.5, x + 0.35, 46, 17.85);
  }
  for (let z = -16; z <= 16; z += step) {
    k.block(-24.35, 4, z - 0.35, -24, 46, z + 0.35);
    k.block(24, 4, z - 0.35, 24.35, 46, z + 0.35);
  }
  k.block(-24.5, 45.6, -18, 24.5, 46.6, 18);
  // The clock tower over the Broadway corner.
  const tx = -10, tz = -6;
  k.use('glass', TURQ);
  k.block(tx - 6, 50, tz - 6, tx + 6, 64, tz + 6);
  k.use('paint', GOLD);
  for (const d of [-6, 6]) {
    k.block(tx + d - 0.5, 50, tz - 6.3, tx + d + 0.5, 66, tz - 5.7);
    k.block(tx + d - 0.5, 50, tz + 5.7, tx + d + 0.5, 66, tz + 6.3);
  }
  k.block(tx - 6.4, 64, tz - 6.4, tx + 6.4, 65.2, tz + 6.4);
  k.use('glass', TURQ);
  k.block(tx - 4, 65.2, tz - 4, tx + 4, 70, tz + 4);
  k.use('paint', GOLD);
  pyramid(k, tx, 70, tz, 8.4, 8.4, 3);
  for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as [number, number][]) {
    k.use('lamp', 0xf6edd6);
    k.disc([tx + nx * 6.1, 58.5, tz + nz * 6.1], nx, nz, 3.4, 24);
  }
  return {
    id: 'eastern-columbia',
    site: SITES.easternColumbia,
    parts: [{ kit: k, opts: { flood: 0xd8fff4, floodK: 0.35, glow: 0xffd77a, glowK: 0.35, win }, y0: 0, y1: 73, life: standing(1929.6, 1930.75) }],
  };
}

// ---------------------------------------------------------------- Aon Center

/** The Aon Center (1971-1973; built as the United California Bank Building): 262 m, a notched slab of dark glass between white granite piers. */
export function aon(_lite: boolean): ModelDef {
  const k = new Kit();
  const ring = chamfer(26.5, 17.5, 3.6);
  k.use('stone', 0xbdb8ae);
  k.prismRing(grow(ring, 1.5), 0, 6);
  k.use('curtain', 0xd9d6cf);
  k.prismRing(ring, 6, 258);
  k.use('stone', 0xd9d6cf);
  k.prismRing(grow(ring, 0.4), 258, 262.8);
  k.use('roof', 0x7d7f80);
  ringLid(k, ring, 262.9);
  k.use('metal', 0x8b8d8e);
  k.box(-8, 262.9, 0, 10, 3, 8);
  return {
    id: 'aon-center',
    site: SITES.aon,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.55, floor: 3.95, mx: 0.2, my: 0.18, glass: 0x1c2228, glassK: 0.96, lit: 0.55 }, flood: 0xdfe8ff, floodK: 0.06 },
        y0: 0,
        y1: 266,
        life: standing(1971.0, 1973.6),
        beacons: [[-24, 263.5, -15], [24, 263.5, 15], [24, 263.5, -15], [-24, 263.5, 15]],
        cranes: [{ x: 0, z: 0, ry: 0.7, ride: true }],
      },
    ],
  };
}

// -------------------------------------------------------------- U.S. Bank Tower

/**
 * The U.S. Bank Tower (Henry Cobb, 1987-1989; built as the Library Tower):
 * at 310 m the tallest building west of the Mississippi until 2017 - a
 * granite cylinder stepping back in square-cut tiers round a core, crowned
 * by a glass ring lit at night.
 */
export function usBank(lite: boolean): ModelDef {
  const k = new Kit();
  const G = 0xcdc2ae;
  const seg = lite ? 24 : 40;
  k.use('glass', G);
  arcBlock(k, 0, 0, 0, 24, 0, Math.PI * 2, 0, 195, seg);
  // The tiers: a ring to 225 m, then halves to 250 and 280 m, the core to 297 m.
  arcBlock(k, 0, 0, 0, 21.5, 0, Math.PI * 2, 195, 225, seg);
  arcBlock(k, 0, 0, 0, 21.5, -Math.PI / 2, Math.PI / 2, 225, 280, seg / 2);
  arcBlock(k, 0, 0, 0, 21.5, Math.PI / 2, (Math.PI * 3) / 2, 225, 250, seg / 2);
  arcBlock(k, 0, 0, 0, 16.5, 0, Math.PI * 2, 250, 297, seg);
  // Square-cut notches read as recessed bays: dark strips on the main drum.
  k.use('metal', 0x3a3e44);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.box(Math.cos(a) * 23.8, 10, Math.sin(a) * 23.8, 3.2, 184, 3.2, -a);
  }
  // The crown: a glass drum and its lit ring.
  k.use('curtain', 0x9fb2c2);
  cyl(k, 0, 0, 297, 307, 16, 16, seg);
  k.use('lamp', 0xf6f9ff);
  cyl(k, 0, 0, 307, 309, 16.2, 16.2, seg);
  k.use('roof', 0x8c9093);
  lid(k, 0, 309, 0, 16.2, seg);
  k.use('paint', 0xe8e8e8);
  lid(k, 0, 309.6, 0, 9, 16);
  k.use('stone', G);
  lid(k, 0, 195, 0, 24, seg);
  lid(k, 0, 225, 0, 21.5, seg);
  lid(k, 0, 250, 0, 21.5, seg);
  lid(k, 0, 280, 0, 21.5, seg);
  return {
    id: 'us-bank-tower',
    site: SITES.usBank,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 2.8, floor: 3.95, mx: 0.3, my: 0.25, glass: 0x252c33, glassK: 0.9, lit: 0.55 }, flood: 0xfff3e0, floodK: 0.12, curtain: { bay: 1.6, floor: 2.5, mx: 0.06, my: 0.1, glass: 0x8fb0d0, glassK: 0.8, lit: 1, warm: 0xe8f2ff } },
        y0: 0,
        y1: 310,
        life: standing(1987.2, 1989.8),
        beacons: [[0, 310.2, 0]],
        glowPts: [{ pts: ring(0, 0, 16.6, 308, 18), color: 0xeef4ff, size: 4 }],
        cranes: [{ x: 6, z: 0, ry: 2.1, ride: true }],
      },
    ],
  };
}

function ring(cx: number, cz: number, r: number, y: number, n: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) out.push([cx + Math.cos((i / n) * Math.PI * 2) * r, y, cz + Math.sin((i / n) * Math.PI * 2) * r]);
  return out;
}

// ------------------------------------------------------------ Wilshire Grand

/**
 * The Wilshire Grand Center (2014-2017): 335 m to its spire, the tallest
 * building west of the Mississippi - a tapering glass shaft long along
 * Wilshire Boulevard, its roof a curved glass sail rising to the spire; the
 * sail and the crown's LED band glow at night.
 */
export function wilshireGrand(lite: boolean): ModelDef {
  const k = new Kit();
  // Plan: a long hexagon, its ends tapering in towards the top.
  const plan = (y: number): Ring => {
    const t = Math.max(0, (y - 120) / 125);
    const L = 32 - 6 * t * t, H = 14.5 - 1.5 * t, E = 22 - 4 * t * t;
    return [[-L, 0], [-E, -H], [E, -H], [L, 0], [E, H], [-E, H]];
  };
  // The podium: hotel and offices to 30 m.
  k.use('glass', 0xbcc3c8);
  k.block(-48, 0, -32, 50, 28, 30);
  k.use('stone', 0xd6d8d6);
  k.block(-48.6, 28, -32.6, 50.6, 29.2, 30.6);
  k.use('curtain', 0x7f95a6);
  const ys = [0, 60, 120, 160, 200, 230, 245];
  for (let i = 0; i < ys.length - 1; i++) loft(k, plan(ys[i]), ys[i], plan(ys[i + 1]), ys[i + 1]);
  // The crown band and the sail: a curved glass fin rising toward the spire.
  k.use('lamp', 0xdfeaff);
  loft(k, plan(245), 245, plan(245), 247);
  k.use('curtain', 0x8ea8bc);
  const top = plan(245);
  const n = lite ? 8 : 16;
  const rowsL: V[] = [], rowsR: V[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = -26 + 52 * u;
    const h = 247 + 37 * Math.pow(u, 1.6);
    const half = 13 * (1 - 0.75 * u);
    rowsL.push([x, h, -half]);
    rowsR.push([x, h, half]);
  }
  for (let i = 0; i < n; i++) {
    const a = rowsL[i], b = rowsL[i + 1], c = rowsR[i + 1], d = rowsR[i];
    k.quad(a, b, c, d);
    k.quad([a[0], 247, a[2]], [b[0], 247, b[2]], b, a);
    k.quad([d[0], 247, d[2]], [c[0], 247, c[2]], c, d);
  }
  k.use('roof', 0x6f7880);
  ringLid(k, top, 247);
  // The spire.
  k.use('metal', 0xc9ced2);
  cyl(k, 26, 0, 284, 335, 1.6, 0.25, 8);
  const sail: V[] = [];
  for (let i = 0; i <= n; i += 2) sail.push(rowsL[i], rowsR[i]);
  return {
    id: 'wilshire-grand',
    site: SITES.wilshireGrand,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.5, floor: 4, mx: 0.05, my: 0.14, glass: 0x5d7a92, glassK: 0.9, lit: 0.7 }, glow: 0xa8c8ff, glowK: 0.3 },
        y0: 0,
        y1: 335,
        life: standing(2014.1, 2017.45),
        beacons: [[26, 335.4, 0], [-28, 248, 0]],
        glowPts: [{ pts: sail, color: 0xbad4ff, size: 3 }],
        cranes: [
          { x: -12, z: 0, ry: 0.4, ride: true },
          { x: 14, z: 0, ry: 3.6, ride: true },
        ],
      },
    ],
  };
}

// ------------------------------------------------------ Walt Disney Concert Hall

/**
 * Walt Disney Concert Hall (Frank Gehry, 1999-2003): curving sails of
 * brushed stainless steel round the hall's Douglas-fir auditorium, on a
 * plinth over its garage at Grand Avenue and First Street.
 */
export function disneyHall(lite: boolean): ModelDef {
  const k = new Kit();
  const STEEL = 0xd6dade;
  k.use('stone', 0xcfc9bd);
  k.block(-62, 0, -44, 62, 5, 44);
  // The auditorium's box and the lobbies.
  k.use('glass', 0xe8e4dc);
  k.block(-24, 5, -16, 24, 27, 16);
  k.use('glass', 0xc7d0d6);
  k.block(-48, 5, -36, -20, 14, -12);
  const rand = rng(2003);
  // Sails: each bows outward and leans away from the hall as it rises.
  const sail = (cx: number, cz: number, ang: number, w: number, h: number, lean: number, bow: number, y0: number) => {
    const tx = Math.cos(ang), tz = Math.sin(ang), nx = -tz, nz = tx;
    const nu = lite ? 5 : 9, nv = lite ? 4 : 7;
    const rows: V[][] = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const row: V[] = [];
      for (let i = 0; i <= nu; i++) {
        const u = i / nu - 0.5;
        const b = bow * Math.cos(u * Math.PI) + lean * v * v + 2.5 * Math.sin(v * Math.PI) * Math.sin((u + 0.5) * Math.PI);
        const hh = h * (0.72 + 0.28 * Math.cos(u * Math.PI * 0.9)) * v;
        row.push([cx + tx * u * w + nx * b, y0 + hh, cz + tz * u * w + nz * b]);
      }
      rows.push(row);
    }
    k.use('paint', STEEL);
    k.grid(rows);
  };
  // Round the hall, the tallest sails over the Grand Avenue front (-z).
  const specs: [number, number, number, number, number][] = [
    // [angle round the hall (radians), width, height, lean, centre radius]
    [-1.9, 36, 40, 9, 24],
    [-1.3, 32, 37, 11, 26],
    [-0.7, 30, 33, 8, 30],
    [-0.1, 28, 30, 7, 32],
    [0.5, 30, 31, 9, 30],
    [1.1, 32, 27, 6, 26],
    [1.7, 30, 30, 10, 26],
    [2.3, 30, 34, 12, 28],
    [2.9, 26, 38, 13, 28],
    [3.5, 26, 33, 10, 26],
    [-2.5, 26, 36, 10, 26],
    [-1.6, 20, 28, 14, 14],
    [0.9, 22, 34, 12, 12],
    [2.6, 20, 30, 12, 12],
  ];
  for (const [a, w, h, lean, R] of specs) {
    const cx = Math.cos(a) * R * 1.35, cz = Math.sin(a) * R * 0.95;
    sail(cx, cz, a + Math.PI / 2 + (rand() - 0.5) * 0.5, w, h, lean, 4 + rand() * 3, 5);
  }
  return {
    id: 'disney-hall',
    site: SITES.disneyHall,
    parts: [
      {
        kit: k,
        opts: { glow: 0xffe1bc, glowK: 0.3, flood: 0xffe1bc, floodK: 0.2, win: { bay: 3, floor: 5, mx: 0.1, my: 0.1, glass: 0x34404a, lit: 0.8 } },
        y0: 0,
        y1: 46,
        life: standing(1999.9, 2003.8),
        cranes: [
          { x: -10, z: -50, ry: 0.5, ride: false },
          { x: 40, z: 46, ry: 3.4, ride: false },
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------ Cathedral

/** The Cathedral of Our Lady of the Angels (Rafael Moneo, 1999-2002): ochre concrete planes, alabaster windows, the cross-shaped clerestory. */
export function cathedral(_lite: boolean): ModelDef {
  const k = new Kit();
  const OCHRE = 0xc9a57a;
  k.use('stone', 0xbfa889);
  k.block(-60, 0, -40, 60, 2, 40);
  // The nave: a skewed, faceted box, its roof stepping up toward the altar.
  k.use('glass', OCHRE);
  frustum(k, [-46, 42, -24, 24], [-44, 40, -21, 22], 2, 26, false);
  k.use('roof', 0xa88e6c);
  k.quad([-44, 26, -21], [40, 33, -21], [40, 33, 22], [-44, 26, 22]);
  k.use('glass', OCHRE);
  k.quad([-44, 26, -21], [40, 33, -21], [40, 26, -21], [-44, 26, -21]);
  k.quad([-44, 26, 22], [40, 33, 22], [40, 26, 22], [-44, 26, 22]);
  k.quad([40, 26, -21], [40, 33, -21], [40, 33, 22], [40, 26, 22]);
  // The alabaster cross window in the east (altar) wall, glowing at night.
  k.use('lamp', 0xffe2b0);
  k.block(40.1, 10, -1.5, 40.4, 30, 1.5);
  k.block(40.1, 21, -7, 40.4, 24, 7);
  // The side chapels and the conference centre.
  k.use('glass', OCHRE);
  k.block(-44, 2, 24, 30, 14, 36);
  k.block(-44, 2, -36, 10, 12, -24);
  return {
    id: 'cathedral',
    site: SITES.cathedral,
    parts: [
      {
        kit: k,
        opts: { flood: 0xffd9a8, floodK: 0.35, win: { bay: 6, floor: 8, mx: 0.4, my: 0.3, glass: 0xe6d5b5, glassK: 0.5, lit: 0.7, warm: 0xffd6a0 } },
        y0: 0,
        y1: 33,
        life: standing(1999.5, 2002.7),
        cranes: [{ x: 0, z: 0, ry: 1.2, ride: false }],
      },
    ],
  };
}

// --------------------------------------------------------------------- Arena

/** The Staples Center (1998-1999; now Crypto.com Arena): an oval drum of metal panels under a shallow dome, its glass front facing L.A. Live. */
export function arena(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 28 : 56;
  const A = 74, B = 64;
  k.use('glass', 0xb7bcc1);
  k.rings([[A, B, 0], [A, B, 34]], seg);
  // The glass front (to the north-east, local -x and -z quarter).
  k.use('curtain', 0x8fa4b4);
  k.rings([[A + 1, B + 1, 0], [A + 1, B + 1, 32]], seg / 4, Math.PI * 0.95, Math.PI * 1.45);
  k.use('stone', 0xd8dadb);
  k.rings([[A + 1.2, B + 1.2, 34], [A - 1, B - 1, 36]], seg);
  // The roof: a shallow dome.
  k.use('roof', 0xc3c7ca);
  k.rings([[A - 1, B - 1, 36], [A * 0.72, B * 0.72, 42], [A * 0.4, B * 0.4, 45], [0.1, 0.1, 46]], seg);
  return {
    id: 'arena',
    site: SITES.arena,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 4, floor: 6, mx: 0.45, my: 0.45, glass: 0x30363b, glassK: 0.6, lit: 0.6 }, curtain: { bay: 2.4, floor: 4, mx: 0.05, my: 0.1, glass: 0x5d7488, lit: 0.95 }, flood: 0xeef2ff, floodK: 0.18 },
        y0: 0,
        y1: 46,
        life: standing(1998.3, 1999.8),
        cranes: [{ x: 0, z: 0, ry: 0.4, ride: false }],
      },
    ],
  };
}

/** All of downtown's models. */
export function downtown(lite: boolean): ModelDef[] {
  return [cityHall(lite), unionStation(lite), library(lite), richfield(lite), easternColumbia(lite), aon(lite), usBank(lite), wilshireGrand(lite), disneyHall(lite), cathedral(lite), arena(lite)];
}

