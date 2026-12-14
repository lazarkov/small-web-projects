import type { FabricStyle, FabricType, PickCtx, Role } from '../../city/layers/fabric-style';
import { OLD_SEA } from './land';

/**
 * Tokyo's ordinary city for the fabric engine: Edo machiya and kura, daimyō
 * compounds behind their walls, temples, back-alley nagaya, Meiji shops and
 * Ginza brick, 1930s concrete, the postwar wooden rebuild, mid-rise Tokyo,
 * danchi estates and bay-side factories - and the plan they stand in: Edo's
 * 60-ken blocks around Nihonbashi at the old grid's angle, compounds on the
 * Musashino uplands, Honjo-Fukagawa's grid, winding suburban lanes, the
 * Marunouchi office quarter.
 */

// ---------------------------------------------------------------- building types (order = shader index)
const TYPES: FabricType[] = [
  { id: 'machiya', floor: 3.0, plinth: 0.45, roof: { pitch: 0.55, eaves: 0.75, mat: 'kawara', early: [1720, 'shingle'] }, wall: { finish: 'lattice-shop' } },
  { id: 'kura', floor: 3.1, roof: { pitch: 0.62, eaves: 0.35, mat: 'kawara' }, wall: { finish: 'storehouse' } },
  { id: 'hall', floor: 4.6, roof: { pitch: 0.7, eaves: 1.4, hip: 0.55, mat: 'kawara' }, wall: { finish: 'post-and-panel' } },
  { id: 'wall', floor: 2.6, height: 2.6, roof: { pitch: 0.7, eaves: 0.25, mat: 'kawara' }, wall: { finish: 'compound-wall' } },
  { id: 'temple', floor: 6.5, roof: { pitch: 0.85, eaves: 2.4, hip: 0.5, mat: 'kawara', alt: [0.72, 'copper'] }, wall: { finish: 'temple' } },
  { id: 'wood2', floor: 2.9, plinth: 0.45, roof: { pitch: 0.5, eaves: 0.6, hip: 0.7, hipFrom: 0.55, mat: 'kawara', late: [1950, 'mixed'] }, wall: { finish: 'wood-shop', alt: [1923.5, 1950] } },
  { id: 'brick', floor: 4.2, roof: { pitch: 0.4, eaves: 0.25, hip: 0.9, mat: 'slate' }, wall: { finish: 'brick' } },
  { id: 'stone', floor: 4.2, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'stone' } },
  { id: 'conc', floor: 3.6, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'render-shop' } },
  { id: 'house', floor: 2.8, roof: { pitch: 0.45, eaves: 0.5, hip: 1, hipFrom: 0.5, mat: 'kawara', late: [1950, 'mixed'] }, wall: { finish: 'house' } },
  { id: 'mid', floor: 3.1, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'midrise', flats: 0.55 } },
  { id: 'danchi', floor: 2.8, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'slab' } },
  { id: 'house2', floor: 2.85, roof: { pitch: 0.32, pitchFrom: 0.3, eaves: 0.4, hip: 1, hipFrom: 0.65, mat: 'mixed-modern', flatBelow: 0.3 }, wall: { finish: 'house', modern: true } },
  { id: 'shop', floor: 3.3, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'midrise', sign: true } },
  { id: 'office', floor: 3.7, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'office' } },
  { id: 'factory', floor: 6.5, roof: { pitch: 0.22, eaves: 0.3, cap: 3, mat: 'metal' }, wall: { finish: 'factory' } },
  { id: 'nagaya', floor: 2.9, plinth: 0.45, roof: { pitch: 0.5, eaves: 0.5, mat: 'kawara', early: [1720, 'shingle'] }, wall: { finish: 'board-row' } },
  { id: 'gate', floor: 4.5, roof: { pitch: 0.75, eaves: 1.2, mat: 'kawara' }, wall: { finish: 'temple', gate: true } },
];

// ---------------------------------------------------------------- geography
/** The edge of the Musashino terrace, lowland to its east: [lat, lon of the edge]. */
const BLUFF: [number, number][] = [
  [35.45, 139.64],
  [35.55, 139.69],
  [35.6, 139.728],
  [35.62, 139.735],
  [35.655, 139.745],
  [35.668, 139.75],
  [35.685, 139.758],
  [35.7, 139.765],
  [35.712, 139.772],
  [35.738, 139.762],
  [35.755, 139.737],
  [35.78, 139.72],
  [35.8, 139.66],
  [35.86, 139.6],
];
function upland(lon: number, lat: number): boolean {
  for (let i = 0; i + 1 < BLUFF.length; i++) {
    const [la, oa] = BLUFF[i], [lb, ob] = BLUFF[i + 1];
    if (lat >= la && lat <= lb) return lon < oa + ((lat - la) / (lb - la)) * (ob - oa);
  }
  return false;
}
const DEG = Math.PI / 180;
/** The old town's grid: Nihonbashi to Ginza runs about 32 degrees west of south. */
const EDO_ANGLE = Math.atan2(1365, -851) / DEG;

const GINZA: [number, number, number, number] = [139.759, 35.665, 139.772, 35.677];
const MARUNOUCHI: [number, number, number, number] = [139.757, 35.674, 139.768, 35.691];
const KASUMIGASEKI: [number, number, number, number] = [139.743, 35.67, 139.756, 35.678];

// ---------------------------------------------------------------- what stands on a lot
function pick(role: Role, y: number, c: PickCtx): { type: string; floors: number } {
  const r = c.R();
  const k = c.k;
  switch (role) {
    case 'front':
    case 'row':
      if (y < 1868) {
        if (role === 'row') return { type: 'nagaya', floors: 1 };
        return { type: 'machiya', floors: r < (y < 1720 ? 0.3 : 0.62) ? 2 : 1 };
      }
      if (y < 1923) {
        if (c.zone('ginza') && y >= 1872 && r < 0.85) return { type: 'brick', floors: 2 };
        if (k > 0.7 && r < 0.08 + Math.max(0, y - 1890) / 160) return { type: r < 0.5 ? 'brick' : 'stone', floors: 3 };
        if (role === 'row' && r < 0.5) return { type: 'nagaya', floors: 1 + (r < 0.2 ? 1 : 0) };
        return { type: 'wood2', floors: r < 0.78 ? 2 : 1 };
      }
      if (y < 1945) {
        if (r < 0.03 + 0.45 * k * k) return { type: 'conc', floors: 3 + Math.floor(c.R() * 3.4 * k) };
        return { type: 'wood2', floors: r < 0.85 ? 2 : 1 };
      }
      if (y < 1958) {
        if (k > 0.55 && r < 0.3 * k) return { type: 'conc', floors: 3 + Math.floor(c.R() * 3) };
        return { type: 'wood2', floors: r < 0.7 ? 2 : 1 };
      }
      {
        const pm = Math.min(0.93, 0.04 + 0.95 * k * (y > 1975 ? 1 : 0.75));
        if (r < pm) return { type: 'mid', floors: 4 + Math.floor(c.R() * (3 + 7 * k)) };
        if (r < pm + 0.22) return { type: 'shop', floors: 3 + Math.floor(c.R() * 3) };
        return { type: y > 1988 ? 'house2' : 'house', floors: c.R() < 0.85 ? 2 : 3 };
      }
    case 'back':
      if (y < 1868) return r < 0.42 ? { type: 'kura', floors: 2 } : { type: 'nagaya', floors: 1 };
      if (y < 1923) return r < 0.25 ? { type: 'kura', floors: 2 } : { type: r < 0.6 ? 'nagaya' : 'wood2', floors: r < 0.8 ? 1 : 2 };
      if (y < 1958) return r < 0.15 * k ? { type: 'conc', floors: 3 } : { type: 'wood2', floors: r < 0.6 ? 2 : 1 };
      if (r < 0.65 * k) return { type: 'mid', floors: 3 + Math.floor(c.R() * 6 * k) };
      return { type: y > 1988 ? 'house2' : 'house', floors: c.R() < 0.7 ? 2 : 3 };
    case 'house':
      if (y < 1868) return { type: 'wood2', floors: 1 };
      if (y < 1958) return { type: 'wood2', floors: r < (c.up ? 0.35 : 0.6) ? 2 : 1 };
      if (r < 0.03 + 0.5 * k) return { type: 'mid', floors: 3 + Math.floor(c.R() * (2 + 5 * k)) };
      if (r < 0.06 + 0.6 * k) return { type: 'shop', floors: 3 };
      return { type: y > 1988 ? 'house2' : 'house', floors: c.R() < 0.88 ? 2 : 3 };
    case 'hall':
      return { type: 'hall', floors: 1 };
    case 'wall':
      return { type: 'wall', floors: 1 };
    case 'barracks':
      return { type: 'nagaya', floors: c.base || 1 };
    case 'religious':
      return { type: 'temple', floors: 1 };
    case 'gate':
      return { type: 'gate', floors: 1 };
    case 'office':
      if (y < 1923) return r < 0.65 ? { type: 'brick', floors: 3 } : { type: 'stone', floors: 4 };
      if (y < 1958) return { type: 'office', floors: 6 + Math.floor(r * 3) };
      return { type: 'office', floors: 8 + Math.floor(r * 2) };
    case 'slab':
      if (y < 1995) return { type: 'danchi', floors: c.base || 4 + Math.floor(r * 2) };
      return { type: 'mid', floors: 8 + Math.floor(r * 7) };
    case 'factory':
      if (y < 1980) return { type: 'factory', floors: r < 0.8 ? 1 : 2 };
      return r < 0.5 ? { type: 'mid', floors: 6 + Math.floor(c.R() * 8) } : { type: 'factory', floors: 1 };
  }
}

/** The Meiji rebuild of Edo's shop-houses, the postwar boom, the bubble and after. */
const SHOPHOUSE_RENEW = (meiji: number): [number, number, number, number?, number?][] => [
  [1872, 1915, meiji, 0, 1868],
  [1955, 1985, 0.25, 0.7],
  [1986, 2018, 0.3, 0.3],
];

// ---------------------------------------------------------------- the plan
const YASHIKI_PASSES: FabricStyle['kinds'][string]['passes'] = [
  // Daimyō compounds (and a few temples) in Edo, until broken up after the Restoration...
  { salt: 21, seed: 5, bornBefore: 1868, fill: [{ layout: 'precinct', religious: 0.7 }, { layout: 'compound' }] },
  // ... then houses on their ground.
  { salt: 41, seed: 13, block: { u: [55, 0], v: [40, 0], street: 5.5 }, fill: [{ layout: 'rows', fromSubdiv: 2, only: { zone: 'office', inside: false } }] },
];

const circle = (lon: number, lat: number, km: number): [number, number][] => {
  const r: [number, number][] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    r.push([lon + (Math.cos(a) * km) / 90.4, lat + (Math.sin(a) * km) / 111]);
  }
  return r;
};

export const TOKYO_FABRIC: FabricStyle = {
  id: 'tokyo',
  types: TYPES,
  districtSize: 900,
  kmPerDegree: [90.4, 110.95],
  upland,
  /** Centres of the city, [lon, lat, radius km, from year, weight]. */
  cores: [
    [139.7744, 35.684, 2.2, 1600, 1],
    [139.765, 35.6717, 1.3, 1872, 0.95],
    [139.764, 35.681, 0.9, 1890, 1],
    [139.77, 35.695, 1.3, 1600, 0.75],
    [139.774, 35.709, 1.0, 1700, 0.6],
    [139.796, 35.712, 1.0, 1700, 0.65],
    [139.7, 35.69, 1.7, 1925, 1],
    [139.701, 35.658, 1.3, 1930, 0.9],
    [139.711, 35.73, 1.3, 1950, 0.85],
    [139.739, 35.628, 0.9, 1960, 0.6],
    [139.735, 35.665, 1.3, 1960, 0.7],
    [139.814, 35.697, 0.8, 1960, 0.55],
    [139.716, 35.562, 0.9, 1960, 0.45],
    [139.58, 35.703, 0.8, 1960, 0.45],
    [139.7, 35.531, 1.2, 1960, 0.6],
    [139.668, 35.706, 0.7, 1960, 0.45],
    [139.773, 35.7, 0.8, 1950, 0.7],
  ],
  // Postwar: the whole inner city goes mid-rise, less so outward.
  inner: { years: [1955, 1990], level: 0.55, km: [3, 13] },
  roadBoost: { within: 25, after: 1930, add: 0.35 },
  zones: {
    office: [{ box: MARUNOUCHI }, { box: KASUMIGASEKI }],
    ginza: { box: GINZA },
  },
  districts: [
    { kind: 'office', zone: 'office' },
    // Edo: the castle's ring of compounds, the lords' uplands, the townspeople's lowland.
    { kind: 'yashiki', born: [-Infinity, 1868], maxKm: 1.6, area: { test: (lon) => lon < 139.768 } },
    { kind: 'yashiki', born: [-Infinity, 1868], ground: 'upland', share: 0.72 },
    { kind: 'chonin', born: [-Infinity, 1868], ground: 'upland' },
    { kind: 'yashiki', born: [-Infinity, 1868], share: 0.12, minKm: 2.5 },
    { kind: 'chonin', born: [-Infinity, 1868] },
    // Postwar estates, and the factories of the east and the bay.
    { kind: 'danchi', born: [1952, 1985], share: 0.13, minKm: 5 },
    { kind: 'industrial', ground: 'lowland', born: [1895, 1965], share: 0.4, area: { test: (lon, lat) => lon > 139.8 || lat < 35.6 } },
    { kind: 'suburb' },
  ],
  grids: [
    // Edo's 60-ken blocks around Nihonbashi.
    { area: { test: (lon, lat) => Math.hypot(lon - 139.772, (lat - 35.682) * 1.23) < 0.03 }, kinds: ['chonin'], ground: 'lowland', angle: EDO_ANGLE, jitter: 8 },
    // Honjo-Fukagawa's grid.
    { area: { test: (lon, lat) => lon > 139.795 && lon < 139.86 && lat > 35.66 && lat < 35.72 }, ground: 'lowland', angle: 0, jitter: 6 },
  ],
  kinds: {
    chonin: {
      block: { u: [112, 16], v: [112, 16], street: 9 },
      warp: { low: [3, 0] },
      passes: [{ salt: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter' }] }],
    },
    yashiki: {
      block: { u: [170, 90], v: [150, 70], street: 11 },
      warp: { up: [30, 0] },
      subdiv: { from: 1872, spread: 38, near: [2, 1874, 22] },
      passes: YASHIKI_PASSES,
    },
    office: {
      block: { u: [100, 0], v: [100, 0], street: 16 },
      angle: { snap: 90, offset: -12 },
      subdiv: { from: 1890, spread: 8 },
      passes: YASHIKI_PASSES,
    },
    danchi: {
      block: { u: [150, 0], v: [90, 0], street: 10 },
      subdiv: { from: 1956, spread: 18, notBeforeBorn: true },
      passes: [{ salt: 51, seed: 17, fill: [{ layout: 'rows', share: 0.25 }, { layout: 'slabs' }] }],
    },
    industrial: {
      block: { u: [140, 40], v: [90, 30], street: 12 },
      passes: [{ salt: 61, seed: 19, fill: [{ layout: 'rows', share: 0.3, flat: true }, { layout: 'sheds' }] }],
    },
    suburb: {
      block: { u: [60, 20], v: [34, 8], street: 5 },
      upBlock: { u: [50, 30], v: [34, 12], street: 5 },
      passes: [{ salt: 71, seed: 23, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows' }] }],
    },
  },
  religious: {
    share: 0.03,
    towns: [
      [139.793, 35.713, 0.9],
      [139.748, 35.657, 0.7],
      [139.77, 35.725, 0.9],
      [139.722, 35.687, 0.7],
      [139.8, 35.674, 0.7],
      [139.735, 35.703, 0.6],
      [139.733, 35.638, 0.7],
    ],
    townShare: 0.3,
    after: [1868, 0.015],
  },
  quarters: [
    {
      // The office quarter: daimyō compounds in Edo (the daimyō-kōji), then Meiji brick, then offices.
      zone: 'office',
      reach: [139.757, 35.68, 2.6],
      sub: [1888, 8],
      passes: [
        { salt: 81, seed: 29, bornBefore: 1868, block: { u: [180, 0], v: [160, 0], street: 12 }, fill: [{ layout: 'compound' }] },
        { salt: 31, seed: 9, block: { u: [100, 0], v: [100, 0], street: 16 }, fill: [{ layout: 'offices', fromSubdiv: 2 }] },
      ],
    },
  ],
  pick,
  renew: {
    front: SHOPHOUSE_RENEW(0.7),
    row: SHOPHOUSE_RENEW(0.7),
    back: SHOPHOUSE_RENEW(0.4),
    house: [[1955, 1975, 0.5], [1980, 2020, 0.6]],
    office: [[1926, 1938, 0.6], [1958, 1975, 0.85]],
    slab: [[1998, 2022, 0.3]],
    factory: [[1980, 2015, 0.45]],
  },
  renewYear: 1990,
  clear: {
    rail: { subway: 0, tram: 0, monorail: 8, shinkansen: 14, default: 13 },
    road: { expressway: 14, default: 15 },
  },
  // The land layer fills the old bay in after the late-Edo shore.
  shore: { ring: OLD_SEA, probe: [139.85, 35.52] },
  fallback: {
    rivers: [
      { name: 'Sumida', width: 160, line: [[139.733, 35.79], [139.76, 35.775], [139.79, 35.76], [139.808, 35.735], [139.8, 35.712], [139.797, 35.7], [139.792, 35.69], [139.788, 35.678], [139.781, 35.667], [139.776, 35.655]] },
      { name: 'Arakawa', width: 450, line: [[139.72, 35.8], [139.77, 35.79], [139.81, 35.775], [139.835, 35.745], [139.845, 35.71], [139.85, 35.675], [139.845, 35.64]] },
      { name: 'Edogawa', width: 250, line: [[139.88, 35.85], [139.89, 35.78], [139.885, 35.73], [139.88, 35.69], [139.875, 35.65]] },
      { name: 'Tama', width: 350, line: [[139.45, 35.66], [139.55, 35.63], [139.62, 35.6], [139.68, 35.57], [139.72, 35.545], [139.76, 35.53]] },
    ],
    rail: [
      {
        kind: 'jr',
        opened: 1885,
        line: [[139.7671, 35.6812], [139.7708, 35.6918], [139.7731, 35.6984], [139.7774, 35.7138], [139.7713, 35.7281], [139.7609, 35.7381], [139.7469, 35.7365], [139.7393, 35.7334], [139.7286, 35.7318], [139.7109, 35.7295], [139.7063, 35.7212], [139.7038, 35.7128], [139.7004, 35.7012], [139.7005, 35.6909], [139.702, 35.683], [139.7027, 35.6702], [139.7016, 35.658], [139.71, 35.6467], [139.7157, 35.6339], [139.7238, 35.6262], [139.7284, 35.6197], [139.7387, 35.6285], [139.7475, 35.6457], [139.757, 35.6555], [139.7583, 35.6663], [139.7631, 35.675], [139.7671, 35.6812]],
      },
      { kind: 'jr', opened: 1889, line: [[139.7005, 35.6909], [139.6657, 35.7056], [139.5797, 35.7031], [139.45, 35.7]] },
      { kind: 'jr', opened: 1894, line: [[139.7731, 35.6984], [139.814, 35.6967], [139.87, 35.705], [139.985, 35.7]] },
      { kind: 'jr', opened: 1872, line: [[139.7583, 35.6663], [139.7387, 35.6285], [139.7, 35.57], [139.65, 35.47]] },
    ],
    destruction: [
      { id: 'meireki-fire', year: 1657.17, rebuilt: 1661, rings: [circle(139.77, 35.69, 2.2)] },
      { id: 'kanto-1923', year: 1923.67, rebuilt: 1930, rings: [circle(139.79, 35.69, 3.2)] },
      { id: 'air-raids-1945', year: 1945.19, rebuilt: 1952, rings: [circle(139.8, 35.69, 4.5), circle(139.72, 35.68, 3)] },
    ],
  },
  night: { electric: [1880, 1965], white: [1930, 1980] },
  carpet: { modern: [1925, 1965], gardens: [6, 20] },
};
