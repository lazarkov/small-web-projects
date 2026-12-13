import type { CityContext } from '../types';

/** One entry of public/data/tokyo/towers.json. */
export interface TowerEntry {
  fp: [number, number][];
  h: number;
  y: number | null;
  name: string | null;
  landmark?: boolean;
}

/** A tower ready to build: footprint in scene units (x, z), height in metres, year built. */
export interface Tower {
  ring: [number, number][];
  h: number;
  y: number;
  name: string | null;
}

/**
 * Until towers.json exists: Tokyo's main skyscraper clusters, approximately
 * placed. [name, lon, lat, height m, year, width m, depth m, rotation deg].
 */
const FALLBACK: [string, number, number, number, number, number, number, number][] = [
  // The first: Kasumigaseki Building (1968).
  ['Kasumigaseki Building', 139.7491, 35.6714, 156, 1968, 60, 45, 0],
  ['World Trade Center Building', 139.757, 35.6557, 152, 1970, 50, 50, 0],
  ['World Trade Center South', 139.7563, 35.6548, 235, 2021, 60, 55, 0],
  // Nishi-Shinjuku.
  ['Keio Plaza Hotel', 139.6935, 35.6905, 178, 1971, 75, 30, 25],
  ['Shinjuku Sumitomo Building', 139.6957, 35.6917, 210, 1974, 60, 60, 25],
  ['Shinjuku Mitsui Building', 139.6946, 35.6928, 225, 1974, 70, 40, 25],
  ['Sompo Japan Building', 139.6966, 35.6930, 200, 1976, 55, 40, 25],
  ['Shinjuku Nomura Building', 139.6948, 35.6942, 210, 1978, 55, 40, 25],
  ['Shinjuku Center Building', 139.6962, 35.6918, 223, 1979, 60, 45, 25],
  ['Shinjuku NS Building', 139.6923, 35.6886, 134, 1982, 70, 60, 25],
  ['Shinjuku L Tower', 139.6977, 35.6925, 211, 1989, 50, 50, 25],
  ['Shinjuku Park Tower', 139.6880, 35.6856, 235, 1994, 85, 55, 25],
  ['Shinjuku Island Tower', 139.6934, 35.6948, 189, 1995, 50, 50, 25],
  ['Tokyo Opera City Tower', 139.6865, 35.6833, 234, 1996, 55, 55, 10],
  ['Odakyu Southern Tower', 139.6992, 35.6873, 150, 1998, 50, 35, 0],
  ['Shinjuku Mitsui Building No.2', 139.6955, 35.6955, 135, 1983, 45, 35, 25],
  // Marunouchi, Otemachi, Nihonbashi.
  ['Marunouchi Building', 139.7640, 35.6812, 180, 2002, 60, 50, 10],
  ['Shin-Marunouchi Building', 139.7642, 35.6827, 198, 2007, 60, 50, 10],
  ['GranTokyo North Tower', 139.7695, 35.6833, 205, 2007, 55, 40, 10],
  ['GranTokyo South Tower', 139.7688, 35.6790, 205, 2007, 55, 40, 10],
  ['JP Tower', 139.7651, 35.6795, 200, 2012, 60, 50, 10],
  ['Marunouchi Park Building', 139.7627, 35.6787, 157, 2009, 55, 45, 10],
  ['Otemachi Tower', 139.7650, 35.6866, 200, 2014, 60, 55, 10],
  ['Otemachi One', 139.7636, 35.6880, 200, 2020, 60, 50, 10],
  ['Tokiwabashi Tower', 139.7690, 35.6851, 212, 2021, 55, 50, 10],
  ['Torch Tower', 139.7698, 35.6843, 385, 2028, 70, 60, 10],
  ['Nihonbashi Mitsui Tower', 139.7737, 35.6862, 195, 2005, 55, 45, 10],
  ['Tokyo Midtown Hibiya', 139.7590, 35.6735, 192, 2018, 60, 50, 0],
  // Shiodome.
  ['Caretta Shiodome', 139.7627, 35.6646, 213, 2002, 70, 40, 30],
  ['Shiodome City Center', 139.7612, 35.6630, 216, 2003, 60, 45, 30],
  ['Shiodome Media Tower', 139.7602, 35.6656, 172, 2003, 50, 40, 30],
  ['Shiodome Tower', 139.7593, 35.6637, 173, 2003, 50, 40, 30],
  ['Nippon Television Tower', 139.7600, 35.6617, 193, 2003, 55, 45, 30],
  ['Tokyo Shiodome Building', 139.7628, 35.6625, 170, 2005, 55, 45, 30],
  // Toranomon, Azabudai, Roppongi, Akasaka.
  ['Toranomon Hills Mori Tower', 139.7499, 35.6668, 255, 2014, 70, 55, 0],
  ['Toranomon Hills Business Tower', 139.7506, 35.6682, 185, 2020, 55, 50, 0],
  ['Toranomon Hills Residential Tower', 139.7489, 35.6658, 220, 2022, 45, 45, 0],
  ['Toranomon Hills Station Tower', 139.7480, 35.6683, 266, 2023, 65, 55, 0],
  ['Azabudai Hills Mori JP Tower', 139.7418, 35.6605, 325, 2023, 70, 70, 15],
  ['Ark Mori Building', 139.7400, 35.6675, 153, 1986, 60, 50, 0],
  ['Izumi Garden Tower', 139.7383, 35.6648, 216, 2002, 60, 55, 0],
  ['Sumitomo Fudosan Roppongi Grand Tower', 139.7372, 35.6630, 231, 2016, 65, 50, 0],
  ['Ark Hills Sengokuyama Mori Tower', 139.7413, 35.6646, 207, 2012, 55, 45, 0],
  ['Roppongi Hills Mori Tower', 139.7294, 35.6604, 238, 2003, 80, 65, 0],
  ['Tokyo Midtown Tower', 139.7313, 35.6656, 248, 2007, 65, 50, 0],
  ['Akasaka Biz Tower', 139.7366, 35.6727, 179, 2008, 55, 40, 0],
  ['Tokyo Garden Terrace Kioicho', 139.7387, 35.6797, 180, 2016, 55, 40, 0],
  // Shibuya.
  ['Shibuya Scramble Square', 139.7022, 35.6584, 230, 2019, 60, 60, 0],
  ['Shibuya Hikarie', 139.7038, 35.6591, 183, 2012, 60, 45, 0],
  ['Shibuya Stream', 139.7031, 35.6570, 180, 2018, 45, 40, 0],
  ['Shibuya Sakura Stage', 139.7005, 35.6554, 179, 2023, 50, 45, 0],
  ['Cerulean Tower', 139.6990, 35.6563, 184, 2001, 50, 45, 0],
  // Ikebukuro, Shinagawa, the bay.
  ['Sunshine 60', 139.7196, 35.7295, 240, 1978, 70, 45, 0],
  ['Shinagawa Intercity A', 139.7425, 35.6272, 144, 1998, 55, 40, 0],
  ['St. Luke\'s Tower', 139.7762, 35.6680, 221, 1994, 45, 45, 0],
  ['Century Park Tower', 139.7846, 35.6683, 180, 1999, 40, 40, 0],
  ['Harumi Triton X', 139.7812, 35.6560, 195, 2001, 55, 45, 0],
  ['Kachidoki View Tower', 139.7770, 35.6590, 185, 2013, 40, 40, 0],
  ['Toyosu Tower', 139.7932, 35.6545, 180, 2008, 40, 40, 0],
  ['Bunkyo Civic Center', 139.7525, 35.7080, 142, 1994, 50, 40, 0],
];

const M_PER_DEG_LAT = 110_950;
const M_PER_DEG_LON = 111_320 * Math.cos((35.6852 * Math.PI) / 180);

function fallbackEntries(): TowerEntry[] {
  return FALLBACK.map(([name, lon, lat, h, y, w, d, rot]) => {
    const a = (rot * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const fp = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([x, z]) => [lon + (x * c - z * s) / M_PER_DEG_LON, lat + (x * s + z * c) / M_PER_DEG_LAT] as [number, number]);
    return { fp, h, y, name };
  });
}

/** The towers to build: towers.json (landmarks left to their own layers) or the fallback set. */
export async function loadTowers(ctx: CityContext): Promise<Tower[]> {
  const file = await ctx.data<TowerEntry[]>('towers.json');
  const entries = Array.isArray(file) && file.length ? file : fallbackEntries();
  const out: Tower[] = [];
  for (const e of entries) {
    if (e.landmark || !Array.isArray(e.fp) || !(e.h > 0)) continue;
    const ring: [number, number][] = [];
    for (const [lon, lat] of e.fp) {
      const p = ctx.toXZ(lon, lat);
      const q = ring[ring.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) ring.push(p);
    }
    if (ring.length > 2 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.05) ring.pop();
    if (ring.length < 3) continue;
    out.push({ ring, h: Math.min(e.h, 400), y: typeof e.y === 'number' && e.y > 1900 ? e.y : 1995, name: e.name ?? null });
  }
  return out;
}
