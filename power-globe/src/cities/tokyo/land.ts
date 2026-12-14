import type { CityLand } from '../../city/config';
import { BOUNDS } from '../../city/geo';
import type { Extent, LandData, Ring } from '../../city/layers/land-data';

/**
 * Tokyo's land hooks: a rough hand-drawn Tokyo Bay to fall back on while
 * land.json is missing, Edo growing to the metropolis while extent.json is,
 * the late-Edo shore (what lies seaward of it is landfill), the rivers dug in
 * the city's time, the parks planted in it and the castle's grounds that
 * became gardens after 1868.
 */

function fallbackLand(): LandData {
const [W, S, E, N] = BOUNDS;

/** Present-day Tokyo Bay, roughly: Yokohama round Haneda, the Tokyo waterfront and Urayasu, to Chiba. */
const BAY: Ring = [
  [W - 0.2, S - 0.3],
  [139.655, S - 0.01],
  [139.69, 35.47],
  [139.725, 35.495],
  [139.77, 35.505],
  [139.795, 35.525],
  [139.805, 35.545],
  [139.79, 35.565],
  [139.765, 35.585],
  [139.758, 35.605],
  [139.762, 35.622],
  [139.775, 35.628],
  [139.79, 35.632],
  [139.81, 35.617],
  [139.825, 35.628],
  [139.84, 35.636],
  [139.858, 35.638],
  [139.875, 35.632],
  [139.895, 35.628],
  [139.915, 35.64],
  [139.94, 35.668],
  [139.975, 35.68],
  [140.01, 35.66],
  [140.04, 35.64],
  [140.07, 35.61],
  [140.08, 35.585],
  [140.07, 35.55],
  [140.045, 35.51],
  [139.99, 35.46],
  [139.97, S - 0.01],
  [E + 0.2, S - 0.3],
];

return {
  land: [
    [
      [W - 0.2, S - 0.3],
      [E + 0.2, S - 0.3],
      [E + 0.2, N + 0.3],
      [W - 0.2, N + 0.3],
    ],
  ],
  holes: [
    BAY,
    // Chidorigafuchi and the palace's outer moats, very roughly.
    [
      [139.7455, 35.6905],
      [139.7475, 35.6925],
      [139.749, 35.6905],
      [139.7468, 35.6885],
    ],
    // Shinobazu pond.
    [
      [139.769, 35.7135],
      [139.7715, 35.714],
      [139.772, 35.711],
      [139.7695, 35.7105],
    ],
  ],
  rivers: [
    { name: 'Sumida', width: 170, line: [[139.722, 35.784], [139.75, 35.77], [139.78, 35.755], [139.8, 35.745], [139.805, 35.73], [139.798, 35.71], [139.793, 35.698], [139.79, 35.685], [139.787, 35.675], [139.78, 35.665], [139.775, 35.655], [139.77, 35.642]] },
    { name: 'Arakawa', width: 480, line: [[139.6, 35.85], [139.68, 35.8], [139.715, 35.787], [139.76, 35.775], [139.8, 35.765], [139.83, 35.75], [139.845, 35.725], [139.842, 35.7], [139.84, 35.675], [139.845, 35.645], [139.85, 35.63]] },
    { name: 'Edogawa', width: 220, line: [[139.86, 35.85], [139.875, 35.8], [139.885, 35.76], [139.892, 35.73], [139.896, 35.7], [139.9, 35.67], [139.91, 35.645]] },
    { name: 'Tamagawa', width: 300, line: [[139.45, 35.665], [139.53, 35.645], [139.6, 35.625], [139.65, 35.6], [139.68, 35.58], [139.71, 35.56], [139.735, 35.545], [139.765, 35.535], [139.785, 35.53]] },
    { name: 'Kanda', width: 30, line: [[139.69, 35.712], [139.71, 35.712], [139.725, 35.708], [139.74, 35.703], [139.755, 35.701], [139.768, 35.699], [139.778, 35.697], [139.79, 35.696]] },
    { name: 'Nihonbashi', width: 30, line: [[139.758, 35.699], [139.765, 35.69], [139.773, 35.684], [139.783, 35.68], [139.789, 35.677]] },
    { name: 'Meguro', width: 25, line: [[139.68, 35.645], [139.7, 35.635], [139.715, 35.625], [139.73, 35.62], [139.745, 35.618]] },
    { name: 'Palace moat', width: 45, line: [[139.745, 35.684], [139.748, 35.6915], [139.756, 35.692], [139.761, 35.6885], [139.762, 35.681], [139.759, 35.675], [139.752, 35.675], [139.746, 35.678], [139.745, 35.684]] },
  ],
  parks: [
    { name: 'Imperial Palace East Gardens', ring: [[139.752, 35.6895], [139.757, 35.6895], [139.7585, 35.6865], [139.756, 35.683], [139.752, 35.684]] },
    { name: 'Imperial Palace', ring: [[139.746, 35.684], [139.751, 35.689], [139.755, 35.682], [139.751, 35.676], [139.747, 35.679]] },
    { name: 'Ueno Park', ring: [[139.768, 35.719], [139.776, 35.719], [139.776, 35.712], [139.771, 35.711], [139.768, 35.714]] },
    { name: 'Shinjuku Gyoen', ring: [[139.705, 35.689], [139.716, 35.688], [139.715, 35.683], [139.704, 35.684]] },
    { name: 'Meiji Jingu', ring: [[139.693, 35.68], [139.703, 35.68], [139.703, 35.668], [139.695, 35.668]] },
    { name: 'Yoyogi Park', ring: [[139.692, 35.673], [139.699, 35.673], [139.698, 35.666], [139.692, 35.667]] },
    { name: 'Hama-rikyu', ring: [[139.761, 35.661], [139.766, 35.662], [139.767, 35.657], [139.762, 35.657]] },
  ],
};
}

/** A small built-up Edo growing to the metropolis, if extent.json is missing. */
function fallbackExtent(): Extent[] {
  const circle = (lon: number, lat: number, km: number): Ring => {
    const r: Ring = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      r.push([lon + (Math.cos(a) * km) / 90.4, lat + (Math.sin(a) * km) / 111]);
    }
    return r;
  };
  return [
    [1590, 1.2],
    [1700, 5],
    [1868, 7],
    [1923, 11],
    [1960, 20],
    [2000, 32],
  ].map(([year, km]) => ({ year, rings: [circle(139.765, 35.685, km)] }));
}

/**
 * The bay as it was in the late Edo period, roughly (the shore along the
 * Tōkaidō at Shinagawa, Tsukiji, Fukagawa and Sunamura, the old Edogawa
 * mouth, Funabashi). Present-day land inside it that reclaim.json misses is
 * treated as landfill too.
 */
export const OLD_SEA: Ring = [
  [139.66, 35.3],
  [139.69, 35.47],
  [139.735, 35.51],
  [139.758, 35.548],
  [139.742, 35.572],
  [139.738, 35.598],
  [139.743, 35.618],
  [139.748, 35.638],
  [139.758, 35.652],
  [139.766, 35.659],
  [139.775, 35.663],
  [139.788, 35.666],
  [139.8, 35.665],
  [139.815, 35.657],
  [139.835, 35.652],
  [139.855, 35.658],
  [139.876, 35.663],
  [139.9, 35.664],
  [139.93, 35.678],
  [139.975, 35.69],
  [140.02, 35.665],
  [140.06, 35.632],
  [140.1, 35.6],
  [140.2, 35.5],
  [140.2, 35.3],
];

/** When a river (or its stretch) was dug: the Arakawa floodway (1913-30) and the Kanda's cut through Surugadai (1620). */
function riverOpened(name: string, lon: number, lat: number): number | undefined {
  if (/arakawa|荒川/i.test(name) && lat < 35.792 && lon > 139.73) return 1924;
  if (/kanda|神田川/i.test(name) && lon > 139.752 && lon < 139.775) return 1620;
  return undefined;
}

export const TOKYO_LAND: CityLand = {
  fallback: fallbackLand,
  fallbackExtent,
  // Never earlier than 1920: what the reclaim list misses is the 20th-century bay front.
  oldShore: { ring: OLD_SEA, floor: 1920, late: 1955 },
  // The central city at a finer grain: Shinjuku to Kasai, Senju to Haneda.
  detail: [-10_000, -9_000, 11_000, 13_000],
  riverOpened,
  planted: [
    [/meiji jing|明治神宮/i, 1915],
    [/yoyogi park|代々木公園/i, 1967],
    [/kasai|葛西/i, 1985],
    // The castle's inner baileys were palaces and storehouses, not woods, until they became gardens.
    [/east gardens|東御苑/i, 1968],
    [/kitanomaru|北の丸/i, 1969],
    [/gaien|外苑/i, 1890],
    [/hibiya|日比谷/i, 1903],
    [/umi-no-mori|海の森/i, 2010],
  ],
  // The castle's grounds were palaces, yards and storehouses until 1868.
  lateGardens: {
    parks: /imperial palace|皇居|gaien|外苑|kitanomaru|北の丸|hibiya|日比谷/i,
    trees: /imperial palace|皇居|gaien|外苑|kitanomaru|北の丸/i,
    from: 1868,
  },
};
