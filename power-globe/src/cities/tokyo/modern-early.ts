import { Kit, type V } from '../../city/layers/modern-kit';
import { INF, type Life, type ModelDef, type PartDef, type SiteSpec } from '../../city/layers/modern-sites';
import { SITES } from './sites';

/**
 * The landmarks of Meiji to early Shōwa Tokyo: the Rokumeikan (1883), the
 * Asakusa Ryōunkaku (1890-1923), Tokyo Station's Marunouchi building (1914),
 * the Wakō clock tower in Ginza (1932), the National Diet (1936) - and the
 * Nippon Budokan of 1964, whose roof echoes the Yumedono of Hōryū-ji.
 */

const BRICK = 0x9a4431;
const STONE = 0xe6dfcf;
const SLATE = 0x3e434a;
const COPPER = 0x6f9484;

type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];

// ------------------------------------------------------------- Tokyo Station

/**
 * Tokyo Station, Marunouchi side (Tatsuno Kingo, 1914): 335 m of red brick
 * with white stone bands, three storeys, a central pavilion for the imperial
 * entrance and two octagonal domed halls. The air raid of 25 May 1945 burned
 * the roof and the third storey; it was patched as two storeys with angular
 * roofs in 1947 and restored to Tatsuno's design in 2012.
 */
export function tokyoStation(_lite: boolean, _frame: Frame): ModelDef {
  const L = 167; // half length
  const domes = [-118, 118];
  const pav: [number, number, number][] = [
    // [z centre, half width, front x]
    [0, 24, -20],
    [-72, 11, -15],
    [72, 11, -15],
    [-L + 9, 9, -14],
    [L - 9, 9, -14],
  ];
  // Wall blocks: [x0, x1, z0, z1] (the body plus its pavilions).
  const blocks: [number, number, number, number][] = [[-12, 12, -L, L], ...pav.map(([z, h, fx]) => [fx, 12, z - h, z + h] as [number, number, number, number])];
  const walls = (k: Kit, y0: number, y1: number, bands: number[]) => {
    for (const [x0, x1, z0, z1] of blocks) {
      k.use('glass', BRICK);
      k.block(x0, y0, z0, x1, y1, z1);
      k.use('stone', STONE);
      for (const b of bands) if (b >= y0 && b < y1) k.block(x0 - 0.35, b, z0 - 0.35, x1 + 0.35, b + 0.8, z1 + 0.35);
      // Stone quoins at the corners of the pavilions.
      if (z1 - z0 < 100)
        for (const [qx, qz] of [[x0, z0], [x0, z1]] as [number, number][]) k.block(qx - 0.4, y0, qz - 1.1, qx + 1.1, y1, qz + 1.1);
    }
  };
  const drum = (k: Kit, y0: number, y1: number) => {
    for (const z of domes) {
      k.use('glass', BRICK);
      k.lathe([[17.5, y0], [17.5, y1]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
      k.use('stone', STONE);
      for (const b of [0, 7.2, 14.2, 21.4]) if (b >= y0 && b < y1) k.lathe([[17.9, b], [17.9, b + 0.8]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
    }
  };

  // The two storeys that survived the war.
  const base = new Kit();
  base.use('stone', 0xb9b3a5);
  base.block(-13, 0, -L - 1, 13, 1.2, L + 1);
  walls(base, 0, 14.5, [1.2, 7.2]);
  drum(base, 0, 14.5);
  base.use('stone', STONE);
  base.block(-12.4, 14.2, -L - 0.4, 12.4, 14.8, L + 0.4);

  // Tatsuno's third storey, roofs and domes (1914-1945, and again from 2012).
  const top = new Kit();
  walls(top, 14.5, 21.4, [14.5]);
  drum(top, 14.5, 21.4);
  top.use('stone', STONE);
  for (const [x0, x1, z0, z1] of blocks) top.block(x0 - 0.8, 21.4, z0 - 0.8, x1 + 0.8, 23, z1 + 0.8);
  for (const z of domes) top.lathe([[18.4, 21.4], [18.4, 23]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
  top.use('roof', SLATE);
  top.hip(0, 23, 0, 25, 2 * L, 6.5);
  for (const [z, h, fx] of pav) top.hip((fx + 12) / 2, 23, z, 12 - fx + 1, 2 * h + 1, z === 0 ? 11 : 7.5);
  for (const z of domes) {
    top.use('roof', 0x474b51);
    top.lathe([[18, 23], [17.6, 24.5], [16.6, 27.5], [14.6, 30.6], [11.4, 33.4], [7.4, 35.6], [3.4, 36.8]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
    top.use('stone', STONE);
    top.lathe([[3.4, 36.8], [3, 39.5], [3.6, 40]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
    top.use('roof', COPPER);
    top.lathe([[3.6, 40], [2, 41.5], [0.4, 44]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });
    // Dormers round the dome.
    top.use('stone', STONE);
    for (let i = 0; i < 8; i++) {
      const t = Math.PI / 8 + (i * Math.PI) / 4 + Math.PI / 8;
      top.box(-6 + Math.cos(t) * 14.5, 27, z + Math.sin(t) * 14.5, 2.4, 3.2, 2.4, -t);
    }
  }
  // The central pavilion's lantern.
  top.use('roof', COPPER);
  top.box(-4, 33.8, 0, 3, 2.4, 3);

  // The post-war roof (1947-2009): two storeys under plain hips and angular domes.
  const temp = new Kit();
  temp.use('roof', 0x4c4f53);
  temp.hip(0, 14.8, 0, 25, 2 * L, 5);
  for (const [z, h, fx] of pav) temp.hip((fx + 12) / 2, 14.8, z, 12 - fx + 1, 2 * h + 1, z === 0 ? 7.5 : 5.5);
  for (const z of domes) temp.lathe([[18.2, 14.8], [18.2, 15.6], [0.6, 26.5]], 8, { cx: -6, cz: z, flat: true, rot: Math.PI / 8 });

  const flood = { flood: 0xffb779, floodK: 0.42, win: { bay: 3.4, floor: 7.1, mx: 0.3, my: 0.3, glass: 0x26292b, glassK: 0.9, lit: 0.6 } };
  const parts: PartDef[] = [
    { kit: base, opts: flood, y0: 0, y1: 15, life: [[1908.3, 1913.2, INF, INF]] },
    {
      kit: top,
      opts: flood,
      y0: 14.4,
      y1: 44,
      life: [
        [1913.2, 1914.9, 1945.39, 1945.43],
        [2009.4, 2012.75, INF, INF],
      ],
    },
    { kit: temp, opts: flood, y0: 14.4, y1: 27, life: [[1945.9, 1947.6, 2009.0, 2009.45]] },
  ];
  return { id: 'tokyo-station', site: SITES.tokyoStation, parts };
}

// ----------------------------------------------------------------------- Wakō

/** Wakō (Hattori clock tower), Ginza 4-chōme, 1932: granite neo-Renaissance on the crossing, its clock over the curved corner. */
export function wako(_lite: boolean): ModelDef {
  const k = new Kit();
  const ring = (grow: number): [number, number][] => {
    const r = 11 + grow, x0 = -16.5 - grow, x1 = 16.5 + grow, z0 = -14 - grow, z1 = 14 + grow;
    const cx = 5.5, cz = 3;
    const out: [number, number][] = [[x0, z0], [x1, z0], [x1, cz]];
    for (let i = 1; i < 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    out.push([cx, z1], [x0, z1]);
    return out;
  };
  const GRANITE = 0xd8cdb6;
  k.use('stone', 0xb9ae99);
  k.prismRing(ring(0.3), 0, 4.2);
  k.use('glass', GRANITE);
  k.prismRing(ring(0), 4.2, 26.4);
  k.use('stone', GRANITE);
  k.prismRing(ring(0.7), 26.4, 27.8);
  k.use('roof', 0x8d8a83);
  k.prismRing(ring(-1), 27.8, 28.6);
  // The clock tower over the corner.
  const tx = 9.6, tz = 7.1;
  k.use('stone', GRANITE);
  k.lathe([[6.6, 27.8], [6.6, 29.4], [6.1, 29.4], [6.1, 34.4], [6.7, 34.6], [6.7, 35.4]], 24, { cx: tx, cz: tz });
  k.use('roof', 0x6f8d7c);
  k.latheSmooth([[6.2, 35.4], [5.6, 36.6], [4.4, 37.9], [2.6, 38.8], [0.9, 39.3], [0.05, 39.4]], 24, tx, tz);
  k.use('metal', 0x9a8a5a);
  k.lathe([[0.25, 39.3], [0.1, 41.2]], 6, { cx: tx, cz: tz });
  // Clock faces on four sides; their hands.
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const nx = Math.cos(a), nz = Math.sin(a);
    k.use('lamp', 0xf4efe0);
    k.disc([tx + nx * 6.18, 31.9, tz + nz * 6.18], nx, nz, 2.15, 20);
    k.use('metal', 0x222222);
    const c: V = [tx + nx * 6.25, 31.9, tz + nz * 6.25];
    k.strut(c, [c[0] - nz * 0.9, c[1] + 1.2, c[2] + nx * 0.9], 0.16, 0.05);
    k.strut(c, [c[0] + nz * 1.6, c[1] + 0.5, c[2] - nx * 1.6], 0.12, 0.05);
  }
  return {
    id: 'wako',
    site: SITES.wako,
    parts: [
      {
        kit: k,
        opts: { flood: 0xfff0d6, floodK: 0.35, win: { bay: 3.1, floor: 3.9, mx: 0.26, my: 0.3, glass: 0x2a2d2e, lit: 0.8 } },
        y0: 0,
        y1: 41.5,
        life: [[1930.6, 1932.4, INF, INF]],
      },
    ],
  };
}

// ----------------------------------------------------------------------- Diet

/**
 * The National Diet Building (1920-1936): 206 m of pale granite, the House of
 * Representatives' wing to the south and the Councillors' to the north, and
 * the 65 m central tower - a colonnade under a stepped pyramid.
 */
export function diet(lite: boolean): ModelDef {
  const k = new Kit();
  const G = 0xd8cfbf, G2 = 0xcbc2b1, ROOF = 0xa49d90;
  // Local frame: z along the building (heading 167, so +z is to the north), -x is the east front.
  k.use('stone', 0xb8b0a1);
  k.block(-46, 0, -104, 46, 2, 104);
  k.use('glass', G);
  for (const [z0, z1] of [[-103, -24], [24, 103]]) k.block(-44, 2, z0, 44, 21, z1);
  k.block(-34, 2, -24, 34, 23, 24);
  // Wing-end pavilions and the wings' front pavilions.
  for (const s of [-1, 1]) {
    k.block(-46, 2, s > 0 ? 94 : -103, 46, 22.5, s > 0 ? 103 : -94);
    k.block(-48, 2, s * 63 - 14, -40, 23, s * 63 + 14);
  }
  k.use('stone', G2);
  for (const [z0, z1] of [[-104, -24], [24, 104]]) k.block(-44.8, 20.6, z0, 44.8, 22.2, z1);
  k.use('roof', ROOF);
  for (const [z0, z1] of [[-102, -25], [25, 102]]) k.block(-43, 22.2, z0, 43, 22.6, z1);
  // The chambers' raised roofs with skylights.
  for (const s of [-1, 1]) {
    k.use('stone', G2);
    k.block(-20, 21, s * 63 - 21, 20, 28, s * 63 + 21);
    k.use('curtain', 0xc9cdd0);
    k.hip(0, 28, s * 63, 34, 36, 2.2);
  }
  // The front portico (east, -x): columns under an attic.
  k.use('stone', G);
  k.block(-54, 0, -18, -34, 2.4, 18);
  k.block(-53, 15.5, -17, -34, 19.5, 17);
  k.use('stone', 0xe2dacb);
  const cols = lite ? 6 : 10;
  for (let i = 0; i < cols; i++) {
    const z = -15 + (30 * i) / (cols - 1);
    k.lathe([[1.15, 2.4], [1.0, 15.5]], 10, { cx: -51.5, cz: z });
  }
  // The central tower: hall, colonnade, stepped pyramid.
  k.use('glass', G);
  k.block(-17, 23, -17, 17, 35, 17);
  k.use('stone', G2);
  k.block(-17.6, 34.4, -17.6, 17.6, 35.6, 17.6);
  k.use('glass', G);
  k.block(-11.5, 35.6, -11.5, 11.5, 46, 11.5);
  k.use('stone', 0xe2dacb);
  const n = lite ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const u = -14 + (28 * i) / (n - 1);
    for (const [x, z] of [[u, -14], [u, 14], [-14, u], [14, u]] as [number, number][]) k.lathe([[0.95, 35.6], [0.85, 45.6]], 8, { cx: x, cz: z });
  }
  k.use('stone', G2);
  k.block(-16, 45.6, -16, 16, 48, 16);
  k.use('stone', G);
  for (let i = 0; i < 7; i++) {
    const h = 14.5 - i * 1.25;
    k.block(-h, 48 + i * 2, -h, h, 50 + i * 2, h);
  }
  k.use('stone', G2);
  k.block(-5.2, 62, -5.2, 5.2, 63.4, 5.2);
  k.use('roof', 0x8f8a80);
  k.hip(0, 63.4, 0, 9, 9, 2.1);
  return {
    id: 'diet',
    site: SITES.diet,
    parts: [
      {
        kit: k,
        opts: { flood: 0xfff1df, floodK: 0.3, win: { bay: 3.6, floor: 4.8, mx: 0.3, my: 0.32, glass: 0x2e3133, lit: 0.45 } },
        y0: 0,
        y1: 66,
        life: [[1920.0, 1936.85, INF, INF]],
        cranes: [
          { x: 30, z: -60, ry: 1, ride: false },
          { x: -30, z: 60, ry: 3, ride: false },
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------- Ryōunkaku

/** The Ryōunkaku, "cloud-surpassing pavilion", Asakusa (1890): 52 m, twelve storeys - ten of brick, two of wood - and Japan's first electric lift. The 1923 earthquake broke it at the eighth floor; the army blew up the rest. */
export function ryounkaku(_lite: boolean): ModelDef {
  const k = new Kit();
  const o = { flat: true, rot: Math.PI / 8 };
  k.use('glass', BRICK);
  k.lathe([[8.6, 0], [8.4, 37.6]], 8, o);
  k.use('stone', STONE);
  for (let f = 1; f <= 10; f += 1) k.lathe([[8.75, f * 3.76 - 0.3], [8.75, f * 3.76 + 0.1]], 8, o);
  // The wooden top storeys with their galleries.
  k.use('glass', 0xe8e0cb);
  k.lathe([[7.4, 37.6], [7.4, 45.8]], 8, o);
  k.use('matte', 0xd9d0bb);
  k.lathe([[9.6, 37.4], [9.6, 38.1]], 8, o);
  k.lathe([[9.0, 41.6], [9.0, 42.1]], 8, o);
  k.use('roof', 0x4f4a46);
  k.lathe([[8.4, 45.8], [8.4, 46.3], [0.4, 52]], 8, o);
  k.use('metal', 0x555555);
  k.lathe([[0.15, 52], [0.05, 54.5]], 6);
  const curve = (y: number): number | null => {
    if (y < 1889.6) return null;
    if (y < 1890.8) return Math.max(1, 55 * ((y - 1889.6) / 1.2));
    if (y < 1923.667) return INF;
    if (y < 1923.672) return 55 - 25 * ((y - 1923.667) / 0.005);
    if (y < 1923.725) return 30;
    if (y < 1923.74) return 30 * (1 - (y - 1923.725) / 0.015);
    return null;
  };
  return {
    id: 'ryounkaku',
    site: SITES.ryounkaku,
    parts: [{ kit: k, opts: { win: { bay: 2.6, floor: 3.76, mx: 0.3, my: 0.25, glass: 0x2b2a28, lit: 0.6, warm: 0xffd59a } }, y0: 0, y1: 55, curve }],
  };
}

// ------------------------------------------------------------------ Rokumeikan

/** The Rokumeikan, Hibiya (Josiah Conder, 1883): the Meiji state's two-storey hall for Western balls and banquets. Demolished in 1940. */
export function rokumeikan(lite: boolean): ModelDef {
  const k = new Kit();
  const W = 0xe7dec7;
  k.use('stone', 0xbdb39e);
  k.block(-22, 0, -15, 22, 1.2, 15);
  k.use('glass', W);
  k.block(-20, 1.2, -13, 20, 12.5, 11);
  k.block(-6, 1.2, -13, 6, 14.5, 15); // the central pavilion forward to the garden (+z)
  // Loggias: arcades on two storeys along the garden front.
  k.use('stone', 0xf1ead8);
  const n = lite ? 6 : 11;
  for (let i = 0; i < n; i++) {
    const x = -19 + (38 * i) / (n - 1);
    if (Math.abs(x) < 6.5) continue;
    k.box(x, 1.2, 13.4, 0.9, 11.3, 0.9);
  }
  k.block(-20, 6.2, 11, 20, 7, 14);
  k.block(-20, 12.2, 11, 20, 12.9, 14);
  k.use('roof', 0x4f5156);
  k.hip(0, 12.5, -1, 41, 25, 5.6);
  k.hip(0, 14.5, 1, 13, 29, 4.2);
  k.use('matte', 0x8a3a2a);
  for (const x of [-14, 14]) k.box(x, 14.5, -1, 1.4, 3.5, 1.4);
  return {
    id: 'rokumeikan',
    site: SITES.rokumeikan,
    parts: [{ kit: k, opts: { win: { bay: 3, floor: 5.6, mx: 0.3, my: 0.28, glass: 0x2d2f30, lit: 0.6 } }, y0: 0, y1: 19, life: [[1881.6, 1883.85, 1940.3, 1940.9]] }],
  };
}

// --------------------------------------------------------------------- Budokan

/** The Nippon Budokan (Yamada Mamoru, 1964): an octagon for the Olympic judo, its roof shaped after the Yumedono and topped by a gilded giboshi. */
export function budokan(_lite: boolean): ModelDef {
  const k = new Kit();
  const o = { flat: true, rot: (-99.4 * Math.PI) / 180 };
  k.use('stone', 0xbdb6a8);
  k.lathe([[52, 0], [52, 2], [0, 2]], 8, o);
  k.use('glass', 0xe8e2d3);
  k.lathe([[47.5, 2], [47.5, 13.5]], 8, o);
  k.use('roof', 0x5e6b64);
  k.lathe([[53, 13.2], [51, 15.2], [46.5, 17.6], [44, 18]], 8, o);
  k.use('glass', 0xe8e2d3);
  k.lathe([[43, 17.6], [43, 21.6]], 8, o);
  k.use('roof', 0x5e6b64);
  k.lathe([[47, 21.4], [42, 23.6], [33, 27.4], [24, 31.2], [15.5, 35], [8.5, 38.2], [4, 39.8], [2.2, 40.2]], 8, o);
  k.use('metal', 0xd2a443);
  k.latheSmooth([[0.05, 40], [1.7, 40.5], [2.25, 41.4], [1.7, 42.4], [0.7, 43.3], [0.3, 44], [0.05, 45.4]], 16);
  return {
    id: 'budokan',
    site: SITES.budokan,
    parts: [
      {
        kit: k,
        opts: { flood: 0xfff1dc, floodK: 0.22, win: { bay: 4.2, floor: 5.6, mx: 0.35, my: 0.4, glass: 0x2e3337, lit: 0.5 } },
        y0: 0,
        y1: 46,
        life: [[1963.3, 1964.7, INF, INF]] as Life[],
        cranes: [{ x: 30, z: 30, ry: 2, ride: false }],
      },
    ],
  };
}
