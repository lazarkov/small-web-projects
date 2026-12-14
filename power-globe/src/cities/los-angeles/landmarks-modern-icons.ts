import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { SITES } from './landmarks-modern-sites';
import { cyl, gable, lid, pyramid, rng, standing, until, type Frame } from './landmarks-modern-kit';

/**
 * Los Angeles's icons beyond downtown: the Griffith Observatory (1935) on
 * Mount Hollywood, Grauman's Chinese Theatre (1927), the Capitol Records
 * Tower (1956), Bullocks Wilshire (1929), the Ambassador Hotel (1921,
 * demolished 2006), LAX's Theme Building (1961), Simon Rodia's Watts Towers
 * (1921-1954), the Santa Monica Pier with its Hippodrome (1916) and Pacific
 * Park's wheel (1996), and the Queen Mary, berthed at Long Beach since
 * 1967. (The Hollywood Sign is not modelled: its lettering is a trademark.)
 */

// ------------------------------------------------------------ Griffith Observatory

/** The Griffith Observatory (1933-1935): white Art Deco under three copper domes - the planetarium's in the middle, the telescopes' at either end - looking south over the basin. */
export function griffith(lite: boolean): ModelDef {
  const k = new Kit();
  const WHITE = 0xefebe1, COPPER = 0x5e8a7c;
  const seg = lite ? 16 : 32;
  k.use('stone', 0xd8d3c6);
  k.block(-46, 0, -26, 46, 1.6, 34);
  // The central block and the planetarium's dome.
  k.use('glass', WHITE);
  k.block(-17, 1.6, -16, 17, 13, 14);
  k.lathe([[13.4, 13], [13.4, 15.4]], seg);
  k.use('stone', 0xf6f3ea);
  k.lathe([[14, 15.4], [14, 16.2]], seg);
  k.use('roof', COPPER);
  k.latheSmooth([[13.4, 16.2], [12.6, 19.6], [10.4, 22.6], [6.8, 25], [2.4, 26.2], [0.05, 26.4]], seg);
  // The front's entrance and its fluted pilasters (to the south, +z).
  k.use('stone', 0xf6f3ea);
  for (let x = -12; x <= 12; x += 3) k.block(x - 0.5, 1.6, 14, x + 0.5, 12.4, 14.8);
  // The wings and their end towers with the telescope domes.
  for (const s of [-1, 1]) {
    k.use('glass', WHITE);
    k.block(s > 0 ? 17 : -31, 1.6, -6, s > 0 ? 31 : -17, 9.5, 6);
    k.use('stone', 0xf6f3ea);
    for (let x = 18.5; x < 30; x += 2.6) cyl(k, s * x, 6.8, 1.6, 9, 0.35, 0.32, 6);
    k.block(s > 0 ? 17 : -31, 9.5, -6.5, s > 0 ? 31 : -17, 10.3, 7.2);
    k.use('glass', WHITE);
    k.lathe([[6.2, 1.6], [6.2, 12.6]], seg, { cx: s * 36 });
    k.use('roof', COPPER);
    k.latheSmooth([[6.4, 12.6], [5.9, 14.6], [4.4, 16.4], [2.2, 17.4], [0.05, 17.6]], seg, s * 36, 0);
  }
  return {
    id: 'griffith-observatory',
    site: SITES.griffith,
    parts: [{ kit: k, opts: { flood: 0xfff6e8, floodK: 0.6, win: { bay: 3, floor: 5.5, mx: 0.38, my: 0.32, glass: 0x2a2f33, lit: 0.5 } }, y0: 0, y1: 26.5, life: standing(1933.45, 1935.37) }],
  };
}

// -------------------------------------------------------- Capitol Records Tower

/** The Capitol Records Tower (Welton Becket, 1955-1956): thirteen round floors under projecting sunshades, its rooftop spire blinking "Hollywood" in Morse code. */
export function capitolRecords(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 20 : 40;
  const R = 13.5, F = 3.05, N = 13;
  k.use('glass', 0xe8e4da);
  k.block(-6, 0, 10, 30, 8, 26);
  k.use('curtain', 0x8ea2ae);
  cyl(k, 0, 0, 0, N * F + 1, R, R, seg);
  // The sunshades: a projecting ring at every floor, and vertical louvres.
  k.use('stone', 0xf1efe8);
  for (let i = 1; i <= N; i++) k.rings([[R, R, i * F], [R + 2.1, R + 2.1, i * F], [R + 2.1, R + 2.1, i * F + 0.35], [R, R, i * F + 0.35]], seg);
  for (let i = 0; i < (lite ? 24 : 48); i++) {
    const a = (i / (lite ? 24 : 48)) * Math.PI * 2;
    k.strut([Math.cos(a) * (R + 1.5), F, Math.sin(a) * (R + 1.5)], [Math.cos(a) * (R + 1.5), N * F, Math.sin(a) * (R + 1.5)], 0.18, 1.6);
  }
  // The roof and the spire.
  k.use('stone', 0xdedbd2);
  cyl(k, 0, 0, N * F + 1, N * F + 3.4, 9.5, 8.5, seg);
  lid(k, 0, N * F + 3.4, 0, 8.5, seg);
  k.use('metal', 0xb7b9bb);
  cyl(k, 0, 0, N * F + 3.4, N * F + 19, 0.8, 0.15, 8);
  const top = N * F + 19.4;
  return {
    id: 'capitol-records',
    site: SITES.capitolRecords,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.8, floor: F, mx: 0.06, my: 0.22, glass: 0x506573, glassK: 0.9, lit: 0.75 }, flood: 0xffffff, floodK: 0.2, win: { bay: 3, floor: 4, mx: 0.3, my: 0.3, lit: 0.5 } },
        y0: 0,
        y1: top,
        life: standing(1955.3, 1956.3),
        beacons: [[0, top, 0]],
      },
    ],
  };
}

// ----------------------------------------------------------- Chinese Theatre

/** Grauman's Chinese Theatre (1926-1927): coral-red walls and columns, a bronze pagoda roof over the entrance, the forecourt of footprints on Hollywood Boulevard. */
export function chinese(_lite: boolean): ModelDef {
  const k = new Kit();
  const CORAL = 0xb04a35, BRONZE = 0x4e5f48;
  // The auditorium behind (local +z is the front, to the south).
  k.use('glass', 0xc9bba3);
  k.block(-22, 0, -32, 22, 17, 8);
  // The forecourt's side walls, stepping down toward the street.
  k.use('stone', CORAL);
  for (const s of [-1, 1]) {
    k.block(s * 17 - 1.2, 0, 8, s * 17 + 1.2, 9, 22);
    k.block(s * 22 - 1.2, 0, 8, s * 22 + 1.2, 6, 30);
    k.use('roof', BRONZE);
    k.block(s * 17 - 2, 9, 8, s * 17 + 2, 9.8, 22);
    k.use('stone', CORAL);
    // The obelisk-like pylons at the court's mouth.
    k.block(s * 12 - 1.4, 0, 20, s * 12 + 1.4, 14, 22.8);
  }
  // The entrance pavilion: red columns and the two-tier pagoda roof.
  k.use('paint', 0xa32a1e);
  for (const x of [-5.5, 5.5]) cyl(k, x, 15, 0, 13, 0.9, 0.85, 10);
  k.use('glass', 0xb84c37);
  k.block(-9, 0, 4, 9, 13, 12);
  k.use('roof', BRONZE);
  k.hip(0, 13, 10, 26, 16, 5);
  k.use('glass', 0xa8442f);
  k.block(-6, 16, 6, 6, 20, 12);
  k.use('roof', BRONZE);
  k.hip(0, 20, 9, 17, 11, 5.5);
  k.use('metal', 0xa08a54);
  cyl(k, 0, 9, 25, 27.5, 0.4, 0.15, 6);
  return {
    id: 'chinese-theatre',
    site: SITES.chinese,
    parts: [{ kit: k, opts: { flood: 0xffd8a0, floodK: 0.5, glow: 0xffb070, glowK: 0.3, win: { bay: 5, floor: 8, mx: 0.4, my: 0.3, glass: 0x2a2523, lit: 0.4 } }, y0: 0, y1: 27.5, life: standing(1926.05, 1927.35) }],
  };
}

// ------------------------------------------------------------ Bullocks Wilshire

/** Bullocks Wilshire (1928-1929): the first department store built for the motor car - buff terracotta and a copper-green tower over Wilshire Boulevard. */
export function bullocks(_lite: boolean): ModelDef {
  const k = new Kit();
  const BUFF = 0xd9c9a4, COPPER = 0x5f8e7f;
  k.use('glass', BUFF);
  k.block(-36, 0, -16, 36, 20, 16);
  k.block(-36, 0, 16, -8, 14, 44);
  // The tower (on the Wilshire front, -z).
  k.block(-7, 20, -14, 7, 46, 0);
  k.block(-5, 46, -12, 5, 56, -2);
  k.use('roof', COPPER);
  for (let x = -6.5; x <= 6.5; x += 2.6) k.block(x - 0.3, 22, -14.3, x + 0.3, 45, -13.9);
  k.block(-5.5, 56, -12.5, 5.5, 58, -1.5);
  pyramid(k, 0, 58, -7, 8, 8, 12);
  k.use('metal', 0xb8a066);
  cyl(k, 0, -7, 70, 73, 0.25, 0.1, 6);
  return {
    id: 'bullocks-wilshire',
    site: SITES.bullocks,
    parts: [{ kit: k, opts: { flood: 0xd8fff0, floodK: 0.45, glow: 0x9fffe0, glowK: 0.25, win: { bay: 3, floor: 4.4, mx: 0.3, my: 0.3, glass: 0x2a2d2c, lit: 0.55 } }, y0: 0, y1: 73, life: standing(1928.75, 1929.75) }],
  };
}

// ------------------------------------------------------------ Ambassador Hotel

/** The Ambassador Hotel (1921): six storeys of white stucco under red tile in wide lawns on Wilshire, home of the Cocoanut Grove. Demolished 2005-2006. */
export function ambassador(_lite: boolean): ModelDef {
  const k = new Kit();
  const STUCCO = 0xf0e9db, TILE = 0xa94a30;
  k.use('glass', STUCCO);
  // An H in plan: the long central range and two wings (local -z: north, to Wilshire).
  k.block(-70, 0, -8, 70, 22, 8);
  for (const x of [-62, 62]) k.block(x - 9, 0, -40, x + 9, 22, 40);
  k.block(-12, 0, 8, 12, 14, 36);
  k.use('roof', TILE);
  gable(k, -70, 70, 0, 8.6, 22, 5);
  for (const x of [-62, 62]) {
    k.hip(x, 22, 0, 19, 81, 5);
  }
  gable(k, -12.5, 12.5, 22, 14.5, 14, 4);
  return {
    id: 'ambassador-hotel',
    site: SITES.ambassador,
    parts: [{ kit: k, opts: { flood: 0xffe8c8, floodK: 0.35, win: { bay: 3.6, floor: 3.6, mx: 0.3, my: 0.32, glass: 0x2b2e30, lit: 0.6 } }, y0: 0, y1: 27, life: until(1920.5, 1921.05, 2005.75, 0.4) }],
  };
}

// ------------------------------------------------------------ Theme Building

/** LAX's Theme Building (Pereira & Luckman, Paul Williams; 1960-1961): two white parabolic arches crossing over a flying-saucer restaurant. */
export function theme(lite: boolean): ModelDef {
  const k = new Kit();
  const WHITE = 0xf2f1ec;
  const n = lite ? 10 : 22;
  k.use('paint', WHITE);
  for (const d of [Math.PI / 4, -Math.PI / 4]) {
    const ux = Math.cos(d), uz = Math.sin(d);
    for (let i = 0; i < n; i++) {
      const s0 = -1 + (2 * i) / n, s1 = -1 + (2 * (i + 1)) / n;
      const P = (s: number): V => [ux * s * 33, 41 * (1 - s * s), uz * s * 33];
      const w = 1.3 + 1.9 * Math.abs((s0 + s1) / 2);
      k.strut(P(s0), P(s1), w, w * 0.8, true);
    }
  }
  // The core, the saucer and its windows.
  k.use('stone', 0xe4e2dc);
  cyl(k, 0, 0, 0, 19.5, 4.2, 4.2, 12);
  k.use('paint', WHITE);
  k.lathe([[4, 19], [16, 20.4], [19.5, 21.4]], lite ? 20 : 40);
  k.use('curtain', 0x6a8090);
  cyl(k, 0, 0, 21.4, 23.2, 19.5, 19.5, lite ? 20 : 40);
  k.use('paint', WHITE);
  k.lathe([[19.8, 23.2], [17, 24.4], [8, 25.4], [0.1, 25.6]], lite ? 20 : 40);
  // The ground-floor pavilion.
  k.use('glass', 0xdedcd4);
  cyl(k, 0, 0, 0, 5, 14, 14, lite ? 16 : 32);
  lid(k, 0, 5, 0, 14, lite ? 16 : 32);
  return {
    id: 'theme-building',
    site: SITES.theme,
    parts: [
      {
        kit: k,
        opts: { glow: 0xb7a3ff, glowK: 0.45, curtain: { bay: 2.2, floor: 1.8, mx: 0.08, my: 0.08, glass: 0x4d6170, lit: 0.9 }, win: { bay: 3, floor: 5, mx: 0.15, my: 0.2, lit: 0.6 } },
        y0: 0,
        y1: 41.5,
        life: standing(1960.6, 1961.45),
      },
    ],
  };
}

// ------------------------------------------------------------- Watts Towers

/**
 * Simon Rodia's Watts Towers (1921-1954): seventeen spires and hoops of
 * steel and mortar, studded with tile, glass and shells - the tallest
 * 30 m - built by one man over thirty-three years.
 */
export function watts(lite: boolean, frame: Frame): ModelDef {
  const k = new Kit();
  const loc = frame(SITES.watts);
  const rand = rng(1921);
  const MORTAR = 0x9b998c;
  const TILES = [0x3c8f8a, 0x7aa35a, 0xc79a45, 0x4a6fa8, 0xb85a48];
  const spire = (x: number, z: number, H: number, R: number) => {
    const ribs = lite ? 5 : 8;
    const r = (y: number) => R * Math.pow(1 - y / H, 1.25) + 0.15;
    const dy = lite ? 2.4 : 1.2;
    k.use('stone', MORTAR);
    k.strut([x, 0, z], [x, H, z], 0.35);
    for (let j = 0; j < ribs; j++) {
      const a = (j / ribs) * Math.PI * 2;
      for (let y = 0; y < H - 0.1; y += dy) {
        const y1 = Math.min(H, y + dy);
        k.strut([x + Math.cos(a) * r(y), y, z + Math.sin(a) * r(y)], [x + Math.cos(a + 0.18) * r(y1), y1, z + Math.sin(a + 0.18) * r(y1)], 0.16);
      }
    }
    // Hoops, some in tile colours.
    for (let y = 1.6; y < H - 1; y += lite ? 3.2 : 1.6) {
      k.use('stone', rand() < 0.4 ? TILES[Math.floor(rand() * TILES.length)] : MORTAR);
      const rr = r(y), m = lite ? 8 : 14;
      for (let i = 0; i < m; i++) {
        const a0 = (i / m) * Math.PI * 2, a1 = ((i + 1) / m) * Math.PI * 2;
        k.strut([x + Math.cos(a0) * rr, y, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, y, z + Math.sin(a1) * rr], 0.14);
      }
    }
  };
  const nodes: [number, number, number, number][] = [
    [-118.2409481, 33.9386986, 30.5, 3.1],
    [-118.2409937, 33.9387053, 29.9, 3.0],
    [-118.2410534, 33.9387198, 17, 2.2],
    [-118.2411245, 33.9387415, 11, 1.8],
  ];
  for (const [lon, lat, H, R] of nodes) {
    const [x, z] = loc(lon, lat);
    spire(x, z, H, R);
  }
  // The low ship-shaped wall round the lot, studded with tile.
  k.use('stone', 0x8d8a7c);
  k.box(0, 0, 0, 34, 1.4, 0.5, 0.2);
  k.box(0, 0, 6, 34, 1.4, 0.5, 0.2);
  return {
    id: 'watts-towers',
    site: SITES.watts,
    parts: [{ kit: k, opts: { flood: 0xfff0d8, floodK: 0.3 }, y0: 0, y1: 31, life: standing(1921.3, 1954.5) }],
  };
}

// --------------------------------------------------------- Santa Monica Pier

/**
 * The Santa Monica Pier: the municipal pier (1909) on its piles, the
 * Newcomb pleasure pier beside it with the Looff Hippodrome (1916), and
 * Pacific Park (1996) with its wheel lit at night. Local -z runs out to sea.
 */
export function pier(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.pier);
  const D = 6.5;
  const deck = (k: Kit, x0: number, x1: number, z0: number, z1: number, step: number) => {
    k.use('matte', 0x8b7a62);
    k.block(x0, D - 0.8, z0, x1, D, z1);
    k.use('matte', 0x5c5246);
    for (let z = z0; z <= z1; z += step) for (let x = x0 + 1; x <= x1 - 1; x += Math.max(4, (x1 - x0 - 2) / 3)) k.box(x, -2, z, 0.6, D - 0.8 + 2, 0.6);
  };
  // The municipal pier (1909): 480 m out to sea.
  const muni = new Kit();
  deck(muni, -9, 9, -480, 0, lite ? 24 : 12);
  muni.use('stone', 0xe7e1d2);
  muni.block(-6, D, -480, 6, D + 4, -468);
  // The Newcomb pier (1916) on the south-east side, and the Hippodrome by the shore.
  const newcomb = new Kit();
  deck(newcomb, -78, -9, -230, -30, lite ? 30 : 15);
  newcomb.use('glass', 0xece2c8);
  newcomb.block(-40, D, -24, -14, D + 9, -2);
  newcomb.use('roof', 0x9a4c34);
  newcomb.hip(-27, D + 9, -13, 26, 22, 4);
  newcomb.use('glass', 0xece2c8);
  for (const [x, z] of [[-40, -24], [-14, -24], [-40, -2], [-14, -2]] as [number, number][]) {
    newcomb.block(x - 2, D, z - 2, x + 2, D + 13, z + 2);
    newcomb.use('roof', 0x9a4c34);
    pyramid(newcomb, x, D + 13, z, 4.6, 4.6, 2.6);
    newcomb.use('glass', 0xece2c8);
  }
  // Pacific Park (1996): the wheel and the coaster.
  const park = new Kit();
  const [wx, wz] = loc(-118.49815, 34.00835);
  const R = 12.2, cyw = D + 2 + R;
  const n = lite ? 16 : 32;
  park.use('paint', 0xe6e6e2);
  const rim: V[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    // The wheel turns about an axis across the pier (local x), so its rim lies in the y-z plane.
    const P = (a: number, rr: number): V => [wx, cyw + Math.sin(a) * rr, wz + Math.cos(a) * rr];
    park.strut(P(a0, R), P(a1, R), 0.5);
    if (i % 2 === 0) park.strut(P(a0, 0.6), P(a0, R), 0.18);
    rim.push(P(a0, R + 0.3));
    if (i % 2 === 0) {
      park.use('paint', [0xd8433a, 0xf0b43a, 0x3a86d8, 0x55b04a][(i / 2) % 4]);
      const g = P(a0, R);
      park.box(g[0], g[1] - 2.2, g[2], 2, 1.8, 1.6);
      park.use('paint', 0xe6e6e2);
    }
  }
  for (const s of [-1, 1]) {
    park.strut([wx - 3, D, wz + s * 7], [wx, cyw, wz], 0.6);
    park.strut([wx + 3, D, wz + s * 7], [wx, cyw, wz], 0.6);
  }
  // The coaster: a looping track on trestles beside the wheel.
  park.use('paint', 0x2f6db0);
  const track: V[] = [];
  for (let i = 0; i <= (lite ? 16 : 32); i++) {
    const t = (i / (lite ? 16 : 32)) * Math.PI * 2;
    track.push([wx - 22 + Math.cos(t) * 18, D + 5 + 4 * Math.sin(t * 2) + 2, wz + 30 + Math.sin(t) * 9]);
  }
  for (let i = 0; i < track.length - 1; i++) {
    park.strut(track[i], track[i + 1], 0.7, 0.4);
    if (i % 2 === 0) park.strut([track[i][0], D, track[i][2]], track[i], 0.3);
  }
  const deckLamps: V[] = [];
  for (let z = -470; z < 0; z += lite ? 40 : 20) deckLamps.push([-8.5, D + 4, z], [8.5, D + 4, z]);
  return {
    id: 'santa-monica-pier',
    site: SITES.pier,
    parts: [
      { kit: muni, y0: -2, y1: D + 4, life: standing(1909.4, 1909.75), glowPts: [{ pts: deckLamps, color: 0xffd9a0, size: 2.4 }] },
      { kit: newcomb, opts: { flood: 0xffe2b8, floodK: 0.35, win: { bay: 3, floor: 4, mx: 0.3, my: 0.3, lit: 0.6 } }, y0: -2, y1: D + 16, life: standing(1916.2, 1916.6) },
      { kit: park, opts: { glow: 0xfff0e0, glowK: 0.3 }, y0: D - 1, y1: cyw + R + 1, life: standing(1996.1, 1996.45), glowPts: [{ pts: rim, color: 0xff6ad5, size: 3.4 }] },
    ],
  };
}

// --------------------------------------------------------------- Queen Mary

/** The RMS Queen Mary (1936), berthed at Long Beach as a hotel since December 1967: black hull, white decks, three red funnels. */
export function queenMary(lite: boolean): ModelDef {
  const k = new Kit();
  const L = 155, W = 18;
  // The hull: a long box, its bow (+x) drawn to a point, its stern rounded.
  const ring: [number, number][] = [[L, 0], [L - 40, -W], [-L + 14, -W], [-L, -10], [-L - 2, 0], [-L, 10], [-L + 14, W], [L - 40, W]];
  k.use('paint', 0x1d1f22);
  k.prismRing(ring, -2, 12);
  k.use('paint', 0xf2f1ec);
  k.prismRing(ring.map(([x, z]) => [x * 0.995, z * 0.99] as [number, number]), 12, 14.5);
  // The superstructure: three decks stepping back.
  k.use('glass', 0xf2f1ec);
  k.block(-95, 14.5, -15, 85, 20, 15);
  k.block(-80, 20, -13, 70, 25, 13);
  k.block(-60, 25, -10, 58, 29, 10);
  k.block(55, 29, -7, 64, 33, 7); // the bridge
  // The funnels, raked aft.
  for (const x of [-38, -2, 34]) {
    k.use('paint', 0xc33a22);
    k.lathe([[4.6, 29], [4.6, 44]], lite ? 10 : 18, { cx: x, sx: 1.25, sz: 0.85 });
    k.use('paint', 0x1d1f22);
    k.lathe([[4.6, 44], [4.6, 48]], lite ? 10 : 18, { cx: x, sx: 1.25, sz: 0.85 });
  }
  k.use('metal', 0x8a7b62);
  k.strut([100, 14.5, 0], [104, 46, 0], 0.7);
  k.strut([-110, 14.5, 0], [-112, 40, 0], 0.7);
  const lights: V[] = [];
  for (let x = -100; x <= 100; x += lite ? 20 : 10) lights.push([x, 15, -15.5], [x, 15, 15.5]);
  return {
    id: 'queen-mary',
    site: SITES.queenMary,
    parts: [
      {
        kit: k,
        opts: { glow: 0xfff0dc, glowK: 0.15, win: { bay: 2.2, floor: 2.8, mx: 0.35, my: 0.4, glass: 0x262a2e, lit: 0.6 } },
        y0: -2,
        y1: 48,
        life: standing(1967.88, 1967.95),
        glowPts: [{ pts: lights, color: 0xffe2b0, size: 2.4 }],
      },
    ],
  };
}

/** All of the icons' models. */
export function icons(lite: boolean, frame: Frame): ModelDef[] {
  return [griffith(lite), capitolRecords(lite), chinese(lite), bullocks(lite), ambassador(lite), theme(lite), watts(lite, frame), pier(lite, frame), queenMary(lite)];
}
