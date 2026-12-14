import { eraPicker, type Facade, type FabricStyle, type PickCtx, type Role } from '../../city/layers/fabric-style';
import { KIT } from '../../city/layers/fabric-kit';

/**
 * Shanghai's ordinary city, by period:
 * - the county town (1291-1843): one- and two-storey houses of white
 *   plaster and dark timber under grey tile, shop-houses along the lanes,
 *   walled courtyard compounds and temples, the river suburb by the docks;
 * - the treaty port (1843-1937): shikumen lane houses (grey brick, red bands,
 *   stone-framed doors) in long rows behind shop-houses at the lane mouths,
 *   stone offices and Art Deco blocks round the Bund and Nanjing Road, villas
 *   in the western French Concession, brick mills and godowns along Suzhou
 *   Creek and the Yangshupu riverside;
 * - the socialist city (1950-1990): workers' new villages - parallel walk-up
 *   blocks with pitched tile roofs, then flat-roofed six-storey slabs;
 * - the megacity (1990-): mid-rise slabs and glass offices (the real towers,
 *   from OpenStreetMap, are the towers layer's), the shikumen lanes cleared a
 *   block at a time.
 */

const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

/** The walled town (wall 1553-1912), its centre and reach in km. */
const OLD_CITY: [number, number, number] = [121.4866, 31.2242, 0.85];

/** East of the Huangpu (roughly: the river bends east below Lujiazui and north-east past Yangpu). */
const east = (lon: number, lat: number) =>
  lat < 31.32 && (lat < 31.2 ? lon > 121.487 : lat < 31.243 ? lon > 121.492 : lat < 31.255 ? lon > 121.515 : lat < 31.27 ? lon > 121.545 : lon > 121.565);
const inBox = ([w, s, e, n]: number[], lon: number, lat: number) => lon > w && lon < e && lat > s && lat < n;

/**
 * Pudong's new city: the wharves, godowns, mills and villages of Lujiazui
 * were rebuilt from 1993 as the finance zone, then Century Avenue, Zhuyuan
 * and Huamu, then the Expo's shipyards. Lots there are rebuilt as offices and
 * towers of flats (see `pick` and `renew`).
 */
const NEW_PUDONG = [
  { type: 'office', floors: [12, 30] as [number, number], share: 0.85, zone: 'lujiazui' },
  { type: 'office', floors: [8, 20] as [number, number], share: 0.35, zone: 'innerPudong' },
  { type: 'tiled', floors: [10, 24] as [number, number], share: 0.45, zone: 'innerPudong' },
  { type: 'office', floors: [6, 14] as [number, number], share: 0.4, zone: 'expo' },
];

/** What stands on a lot of a role in a year, by period (see `pickLot` for the old city's renewal). */
const BASE = eraPicker({
  front: [
    { before: 1843, pick: [{ type: 'shophouse', floors: [1, 2], share: 0.55, central: 0.3 }, { type: 'jiangnan', floors: [1, 2] }] },
    { before: 1880, pick: [{ type: 'stoneOffice', floors: [2, 3], share: 0.02, central: 0.4, zone: 'bund' }, { type: 'shophouse', floors: 2, share: 0.4 }, { type: 'laneShop', floors: 2 }] },
    // The Bund's waterfront: hongs and banks in stone, then the taller banks and hotels of the 1920s-30s.
    { before: 1920, pick: [{ type: 'stoneOffice', floors: [3, 5], share: 0.85, zone: 'bund' }, { type: 'stoneOffice', floors: [2, 4], share: 0.02, central: 0.25 }, { type: 'laneShop', floors: [2, 3] }] },
    { before: 1937, pick: [{ type: 'stoneOffice', floors: [5, 8], share: 0.6, zone: 'bund' }, { type: 'deco', floors: [6, 9], share: 0.3, zone: 'bund' }, { type: 'deco', floors: [4, 7], share: 0.02, central: 0.3 }, { type: 'stoneOffice', floors: [3, 6], share: 0.02, central: 0.3 }, { type: 'laneShop', floors: [2, 3] }] },
    { before: 1990, pick: [{ type: 'xincun', floors: [3, 5], share: 0.15 }, { type: 'laneShop', floors: [2, 3] }] },
    { pick: [{ type: 'office', floors: [8, 16], share: 0.05, central: 0.3 }, { type: 'tiled', floors: [6, 12], share: 0.3, central: 0.3 }, { type: 'midrise', floors: [5, 8] }] },
  ],
  back: [
    { before: 1843, pick: [{ type: 'jiangnan', floors: 1 }] },
    { before: 1990, pick: [{ type: 'shikumen', floors: 2 }] },
    { pick: [{ type: 'midrise', floors: [5, 7] }] },
  ],
  row: [
    { before: 1850, pick: [{ type: 'jiangnan', floors: [1, 2] }] },
    { before: 1915, pick: [{ type: 'shikumen', floors: 2 }] },
    { before: 1950, pick: [{ type: 'redbrick', floors: [2, 3], share: 0.25 }, { type: 'shikumen', floors: [2, 3] }] },
    { before: 1990, pick: [{ type: 'xincun', floors: [4, 5], share: 0.5 }, { type: 'walkup', floors: [5, 6] }] },
    { pick: [...NEW_PUDONG, { type: 'tiled', floors: [6, 14], share: 0.6 }, { type: 'midrise', floors: [6, 8] }] },
  ],
  house: [
    { before: 1850, pick: [{ type: 'jiangnan', floors: 1 }] },
    { before: 1950, pick: [{ type: 'villa', floors: [2, 3] }] },
    { before: 1990, pick: [{ type: 'xincun', floors: [3, 5] }] },
    { before: 1993, pick: [{ type: 'tiled', floors: [3, 6], share: 0.4 }, { type: 'villa', floors: [2, 3] }] },
    // Village lots are small: low blocks of flats where Pudong was rebuilt.
    { pick: [{ type: 'tiled', floors: [4, 7], share: 0.9, zone: 'lujiazui' }, { type: 'tiled', floors: [3, 6], share: 0.4 }, { type: 'villa', floors: [2, 3] }] },
  ],
  hall: [{ pick: [{ type: 'temple', floors: 1 }] }],
  religious: [{ pick: [{ type: 'temple', floors: 1 }] }],
  gate: [{ pick: [{ type: 'gate', floors: 1 }] }],
  wall: [{ pick: [{ type: 'compound', floors: 1 }] }],
  barracks: [{ before: 1900, pick: [{ type: 'jiangnan', floors: 1 }] }, { pick: [{ type: 'shikumen', floors: 2 }] }],
  office: [
    { before: 1950, pick: [{ type: 'deco', floors: [5, 9], share: 0.4 }, { type: 'stoneOffice', floors: [4, 7] }] },
    { before: 1990, pick: [{ type: 'walkup', floors: [5, 7] }] },
    { pick: [{ type: 'glassOffice', floors: [10, 24], share: 0.15 }, { type: 'office', floors: [10, 24], share: 0.6 }, { type: 'tiled', floors: [8, 16] }] },
  ],
  slab: [
    { before: 1970, pick: [{ type: 'xincun', floors: [3, 5] }] },
    { before: 1990, pick: [{ type: 'walkup', floors: [5, 6], share: 0.7 }, { type: 'xincun', floors: [5, 6] }] },
    // The 1990s: six- and seven-storey walk-ups still, and the first slab blocks of 11-18 storeys.
    { before: 2000, pick: [{ type: 'walkup', floors: [6, 7], share: 0.4 }, { type: 'tiled', floors: [11, 18], share: 0.35 }, { type: 'midrise', floors: [6, 8] }] },
    // Since 2000: towers of 18-31 storeys.
    { pick: [{ type: 'resi', floors: [18, 31], share: 0.55 }, { type: 'tiled', floors: [12, 26], share: 0.3 }, { type: 'midrise', floors: [8, 12] }] },
  ],
  factory: [
    { before: 1950, pick: [{ type: 'warehouse', floors: [1, 3], share: 0.5 }, { type: 'shed', floors: 1 }] },
    { before: 1993, pick: [{ type: 'shed', floors: 1, share: 0.7 }, { type: 'warehouse', floors: [1, 2] }] },
    { pick: [...NEW_PUDONG, { type: 'shed', floors: 1, share: 0.7 }, { type: 'warehouse', floors: [1, 2] }] },
  ],
});


/** The old city's lanes are cleared a block at a time: each 160 m patch is kept, or rebuilt in its year. */
const M_LON = 111_320 * Math.cos((31.23 * Math.PI) / 180), M_LAT = 110_950;
function h3(a: number, b: number, s: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function patch(mx: number, mz: number, c: PickCtx) {
  const i = Math.floor(mx / 160), j = Math.floor(mz / 160);
  const a = h3(i, j, 1), b = h3(i, j, 2), d = h3(i, j, 3), e = h3(i, j, 4);
  const keepP = c.zone('french') ? 0.75 : c.zone('walled') ? 0.45 : c.zone('settlement') ? 0.55 : 0.42;
  const kind = c.zone('settlement') && b < 0.35 ? 'offices' : b > 0.65 ? 'mid' : 'towers';
  return { keep: a < keepP, kind, year: kind === 'mid' ? 1990 + d * 13 : 1995 + d * 25, fl: kind === 'offices' ? 12 + Math.floor(e * 16) : 18 + Math.floor(e * 13), e };
}
/** What a kept lane house is (its type and floors as first built, near enough that the renewal leaves it). */
const keep = (role: Role, c: PickCtx) => (c.zone('walled') && role !== 'row' ? { type: 'jiangnan', floors: 1 } : { type: 'shikumen', floors: 2 });

function pickLot(role: Role, y: number, c: PickCtx): { type: string; floors: number } {
  if (y >= 1990 && (role === 'row' || role === 'back') && !c.zone('pudong')) {
    const mx = (c.lon - 121.3) * M_LON, mz = (c.lat - 31.1) * M_LAT;
    if (Math.hypot(c.lon - 121.475, (c.lat - 31.235) * 1.17) < 0.07) {
      const P = patch(mx, mz, c);
      if (P.keep || y < P.year) return keep(role, c);
      if (P.kind === 'mid') return { type: P.e < 0.5 ? 'midrise' : 'tiled', floors: 6 + Math.floor(P.e * 8) % 4 };
      // Towers on a grid of slots (deterministic, so later renewals leave them standing), paved ground between.
      const big = P.kind === 'offices';
      const sx = big ? 50 : 40, sz = big ? 48 : 52, tw = big ? 30 : 22, td = big ? 26 : 16;
      const ux = ((mx % sx) + sx) % sx, uz = ((mz % sz) + sz) % sz;
      if (ux < tw && uz < td) {
        const v = Math.floor(h3(Math.floor(mx / sx), Math.floor(mz / sz), 9) * 5) - 2;
        return { type: big ? (P.e < 0.5 ? 'office' : 'glassOffice') : 'resi', floors: Math.max(8, Math.min(31, P.fl + v)) };
      }
      return { type: 'plaza', floors: 1 };
    }
  }
  // The estates' rows: now and then a gap of lawn and paving between the blocks.
  if (role === 'slab' && y >= 1990) {
    if (c.R() < 0.22) return { type: 'plaza', floors: 1 };
    // Each estate (a 250 m patch) is of a kind: six-storey walk-ups, 11-18-storey slabs, or high towers.
    const mx = (c.lon - 121.3) * M_LON, mz = (c.lat - 31.1) * M_LAT;
    const i = Math.floor(mx / 250), j = Math.floor(mz / 250);
    const a = h3(i, j, 31), e = h3(i, j, 32);
    const late = y >= 2000;
    if (a < (late ? 0.2 : 0.5)) return { type: e < 0.5 ? 'walkup' : 'xincun', floors: 6 + Math.floor(c.R() * 1.6) };
    if (a < (late ? 0.45 : 0.85)) return { type: 'tiled', floors: 11 + Math.floor(e * 6) + Math.floor(c.R() * 3) };
    return { type: e < 0.7 ? 'resi' : 'tiled', floors: Math.min(31, 18 + Math.floor(e * 11) + Math.floor(c.R() * 4)) };
  }
  return BASE(role, y, c);
}

export const SHANGHAI_FABRIC: FabricStyle = {
  id: 'shanghai',
  types: [
    // The county town: Jiangnan houses, white plaster and dark timber, grey tile.
    { id: 'jiangnan', floor: 3.0, roof: { pitch: 0.62, eaves: 0.5, mat: 'kawara', hip: 0 }, wall: F(['#e2ddd2', '#d4cfc4', '#c8c2b6', '#ddd6c8'], { texture: 'render', trim: '#3a3028', window: { bay: 3.0, w: 1.2, h: 1.2, sill: 1.0, lit: 0.4 }, ground: 'door' }) },
    { id: 'shophouse', floor: 3.1, roof: { pitch: 0.58, eaves: 0.6, mat: 'kawara' }, wall: { finish: 'wood-shop' } },
    { id: 'compound', floor: 3.0, height: 3.2, roof: { pitch: 0.5, eaves: 0.3, mat: 'kawara' }, wall: { finish: 'compound-wall' } },
    { id: 'temple', floor: 5.0, roof: { pitch: 0.75, eaves: 1.4, hip: 1, mat: 'kawara' }, wall: { finish: 'temple' } },
    { id: 'gate', floor: 4.0, roof: { pitch: 0.7, eaves: 1.0, hip: 1, mat: 'kawara' }, wall: { finish: 'temple', gate: true } },
    // The treaty port.
    { ...KIT.shikumen },
    { ...KIT.laneShop },
    { ...KIT.deco },
    { ...KIT.stoneOffice },
    { id: 'villa', floor: 3.3, chimney: { share: 0.5 }, roof: { pitch: 0.7, eaves: 0.4, hip: 1, hipFrom: 0.4, mat: 'terracotta', alt: [0.7, 'slate'] }, wall: F(['#e8dcc4', '#d6c8ac', '#c9b08c', '#efe6d6'], { texture: 'stucco', trim: '#f4efe4', window: { bay: 3.0, w: 1.3, h: 1.7, sill: 0.9 }, shutters: '#3e5a4a' }) },
    { id: 'redbrick', floor: 3.3, chimney: { share: 0.3 }, roof: { pitch: 0.6, eaves: 0.3, mat: 'kawara', alt: [0.6, 'terracotta'] }, wall: F(['#8a4a36', '#7a4434', '#94563e'], { texture: 'brick', trim: '#d8cfbe', window: { bay: 2.6, w: 1.0, h: 1.6, sill: 0.9 }, ground: 'door', bands: true }) },
    { ...KIT.warehouse },
    { ...KIT.shed },
    // The socialist city.
    { id: 'xincun', floor: 2.9, roof: { pitch: 0.45, eaves: 0.4, mat: 'kawara', alt: [0.55, 'terracotta'] }, wall: F(['#d9d2bf', '#cfc6ae', '#e2dccb', '#c4b9a0'], { texture: 'render', trim: '#b8ae98', window: { bay: 3.2, w: 1.5, h: 1.4, sill: 0.9, lit: 0.6 } }) },
    { id: 'walkup', floor: 2.8, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'slab' } },
    // The megacity.
    { id: 'midrise', floor: 3.0, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'midrise', flats: 0.8 } },
    { id: 'tiled', floor: 3.0, roof: { pitch: 0.35, eaves: 0.2, cap: 3, mat: 'mixed-modern', pitchFrom: 0.5 }, wall: F(['#e4e0d6', '#d0d4d6', '#e8dcc8', '#bfc6c8'], { texture: 'concrete', window: { bay: 3.0, w: 1.8, h: 1.5, sill: 0.8, lit: 0.6 }, ground: 'shop', groundShare: 0.3 }) },
    { ...KIT.glassOffice },
    // Towers of flats of the 2000s-2020s: pale tile or paint, rows of windows, the balconies' slabs.
    { id: 'resi', floor: 3.0, roof: { pitch: 0, mat: 'flat' }, wall: F(['#e9e1d0', '#ddd0b4', '#cfcac0', '#eeece6', '#d7c2a6'], { texture: 'render', trim: '#f2eee6', window: { bay: 3.3, w: 1.7, h: 1.5, sill: 0.8, lit: 0.45 }, bands: true, ground: 'none' }) },
    // The paved and planted ground between an estate's towers, over a car park.
    { id: 'plaza', floor: 0.6, height: 0.6, roof: { pitch: 0, mat: 'flat' }, wall: F(['#8e9184', '#9a9a8e', '#7f8a74'], { texture: 'concrete', ground: 'none' }) },
    // Offices and hotels of the 1990s-2010s: pale curtain walls, tinted glass in a light frame.
    { id: 'office', floor: 3.8, roof: { pitch: 0, mat: 'flat' }, wall: F(['#c9cfd4', '#b5bec6', '#d9d5cc', '#a9b6bf', '#c4c0b4'], { texture: 'concrete', window: { bay: 1.8, w: 1.5, h: 2.2, sill: 0.7, lit: 0.5 }, cool: true }) },
  ],
  districtSize: 800,
  cores: [
    [121.4866, 31.2242, 0.8, 1291, 0.7], // the walled town
    [121.483, 31.2405, 0.9, 1860, 1], // the Bund
    [121.4695, 31.2374, 1.4, 1900, 0.9], // Nanjing Road
    [121.4499, 31.2294, 1.0, 1920, 0.6], // Jing'an
    [121.5006, 31.2385, 1.4, 1993, 1], // Lujiazui
    [121.4319, 31.1969, 1.0, 1990, 0.6], // Xujiahui
  ],
  inner: { years: [1985, 2015], level: 0.45, km: [3, 12] },
  roadBoost: { within: 60, after: 1990, add: 0.25 },
  zones: {
    walled: { circle: OLD_CITY },
    bund: { box: [121.479, 31.2335, 121.487, 31.2475] },
    settlement: { box: [121.4454, 31.2279, 121.4905, 31.264] },
    french: { box: [121.4154, 31.1919, 121.4805, 31.234] },
    mills: [
      { box: [121.5006, 31.247, 121.5708, 31.2772] }, // Yangshupu riverside
      { box: [121.3904, 31.2338, 121.4504, 31.2619] }, // Suzhou Creek, Putuo and Zhabei
      { box: [121.4354, 31.1569, 121.4956, 31.192] }, // Longhua and the Expo shipyards
    ],
    pudong: { test: east },
    lujiazui: { test: (lon, lat) => east(lon, lat) && inBox([121.492, 31.228, 121.516, 31.248], lon, lat) },
    innerPudong: { test: (lon, lat) => east(lon, lat) && inBox([121.505, 31.2, 121.56, 31.255], lon, lat) && !inBox([121.492, 31.228, 121.516, 31.248], lon, lat) },
    expo: { test: (lon, lat) => inBox([121.468, 31.165, 121.505, 31.195], lon, lat) },
    // Pudong's riverside south and east of Lujiazui: wharves, shipyards and works, rebuilt from the 1990s.
    pudongInner: { test: (lon, lat) => east(lon, lat) && inBox([121.492, 31.195, 121.57, 31.262], lon, lat) },
    // Shanghai Disney Resort (2016): the park, its lake and gardens.
    disney: { box: [121.646, 31.132, 121.672, 31.156] },
    // The industrial and science parks of the megacity.
    industry: [
      { box: [121.41, 31.37, 121.52, 31.43] }, // Baosteel
      { box: [121.56, 31.32, 121.67, 31.38] }, // Waigaoqiao
      { box: [121.42, 30.98, 121.49, 31.03] }, // Wujing
      { box: [121.575, 31.24, 121.635, 31.28] }, // Jinqiao
      { box: [121.57, 31.18, 121.63, 31.215] }, // Zhangjiang
      { box: [121.38, 31.16, 121.41, 31.18] }, // Caohejing
    ],
  },
  districts: [
    { kind: 'oldtown', zone: 'walled', born: [-1e9, 1850] },
    { kind: 'oldtown', born: [-1e9, 1843], maxKm: 2.2 },
    { kind: 'centre', zone: 'bund', born: [1840, 1950] },
    { kind: 'centre', zone: 'settlement', born: [1840, 1890], maxKm: 2.2 },
    { kind: 'mills', zone: 'mills', born: [1870, 1960], share: 0.75 },
    { kind: 'villas', zone: 'french', born: [1900, 1950], share: 0.55 },
    // Pudong before 1990: wharves, godowns, shipyards and mills along the river, villages behind -
    // next to Lujiazui works and workers' flats, all rebuilt from the 1990s.
    { kind: 'works', zone: 'pudongInner', born: [1843, 1990] },
    { kind: 'mills', zone: 'pudong', born: [1843, 1990], share: 0.6, maxKm: 3.5 },
    { kind: 'village', zone: 'pudong', born: [1843, 1990] },
    { kind: 'lanes', born: [1843, 1950] },
    { kind: 'mills', born: [1950, 1990], share: 0.2, minKm: 4 },
    { kind: 'xincun', born: [1950, 1990] },
    { kind: 'cbd', zone: 'pudong', born: [1990, 2030], maxKm: 3 },
    { kind: 'resort', zone: 'disney', born: [2005, 2030] },
    { kind: 'sheds', zone: 'industry', born: [1985, 2030], share: 0.75 },
    { kind: 'modern', born: [1990, 2030], maxKm: 6, share: 0.4 },
    { kind: 'xiaoqu', born: [1990, 2030] },
    { kind: 'village' },
  ],
  kinds: {
    oldtown: {
      block: { u: [55, 25], v: [38, 12], street: 5 },
      warp: { low: [14, 12] },
      passes: [{ salt: 11, seed: 3, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'compound', share: 0.08 }, { layout: 'perimeter', lot: [4.5, 4], depth: [10, 5], back: 0.6, rows: true }] }],
    },
    lanes: {
      block: { u: [110, 40], v: [75, 25], street: 11 },
      warp: { low: [4, 6] },
      angle: { snap: 90, offset: 0 },
      passes: [{ salt: 21, seed: 5, fill: [{ layout: 'precinct', religious: 0.3 }, { layout: 'perimeter', lot: [4.5, 2.5], depth: [12, 4], back: 0.3, rows: true }] }],
    },
    centre: {
      block: { u: [85, 30], v: [65, 20], street: 13 },
      warp: { low: [3, 4] },
      angle: { snap: 90, offset: 0 },
      passes: [{ salt: 31, seed: 7, fill: [{ layout: 'offices', share: 0.2, fromSubdiv: 15 }, { layout: 'perimeter', lot: [12, 12], depth: [20, 10], back: 0.4, rows: true }] }],
    },
    villas: {
      block: { u: [120, 40], v: [80, 25], street: 10 },
      warp: { low: [8, 10] },
      passes: [{ salt: 41, seed: 9, fill: [{ layout: 'perimeter', share: 0.35, lot: [5, 2.5], depth: [12, 4], back: 0.3, rows: true }, { layout: 'rows', dense: 0.15, lot: [22, 10] }] }],
    },
    mills: {
      block: { u: [160, 50], v: [100, 30], street: 13 },
      warp: { low: [6, 6] },
      passes: [{ salt: 51, seed: 11, fill: [{ layout: 'rows', share: 0.25, dense: 1, denseLot: [4.5, 1.5] }, { layout: 'sheds' }] }],
    },
    xincun: {
      block: { u: [180, 60], v: [130, 40], street: 14 },
      warp: { low: [4, 5] },
      angle: { snap: 90, offset: 0 },
      passes: [{ salt: 61, seed: 13, fill: [{ layout: 'sheds', share: 0.08 }, { layout: 'slabs', floors: 5 }] }],
    },
    modern: {
      block: { u: [220, 80], v: [160, 50], street: 20 },
      warp: { low: [3, 4] },
      passes: [{ salt: 71, seed: 15, fill: [{ layout: 'offices', share: 0.12, fromSubdiv: 0 }, { layout: 'sheds', share: 0.08 }, { layout: 'slabs', floors: 6 }] }],
    },
    cbd: {
      block: { u: [200, 60], v: [150, 40], street: 24 },
      warp: { low: [2, 3] },
      passes: [{ salt: 81, seed: 17, fill: [{ layout: 'offices', share: 0.45, fromSubdiv: 0 }, { layout: 'slabs', floors: 7 }] }],
    },
    // The tower-block estates: narrow blocks of rows of towers, shops and the odd villa compound or works.
    xiaoqu: {
      block: { u: [52, 16], v: [120, 40], street: 12 },
      warp: { low: [2, 3] },
      passes: [{ salt: 101, seed: 23, fill: [{ layout: 'offices', share: 0.04, fromSubdiv: 0 }, { layout: 'sheds', share: 0.05 }, { layout: 'rows', share: 0.05, dense: 0, lot: [20, 8] }, { layout: 'slabs', floors: 6 }] }],
    },
    // The resort's own buildings are the landmarks layer's; around them, gardens.
    resort: { block: { u: [200, 0], v: [200, 0], street: 20 }, passes: [] },
    works: {
      block: { u: [150, 50], v: [100, 30], street: 14 },
      warp: { low: [4, 5] },
      passes: [{ salt: 111, seed: 25, fill: [{ layout: 'slabs', share: 0.35, floors: 5 }, { layout: 'sheds' }] }],
    },
    sheds: {
      block: { u: [180, 60], v: [120, 40], street: 16 },
      warp: { low: [2, 3] },
      passes: [{ salt: 121, seed: 27, fill: [{ layout: 'offices', share: 0.12, fromSubdiv: 0 }, { layout: 'sheds' }] }],
    },
    village: {
      block: { u: [140, 60], v: [90, 40], street: 6 },
      warp: { low: [20, 16] },
      passes: [{ salt: 91, seed: 19, fill: [{ layout: 'rows', dense: 0.2, lot: [14, 10] }] }],
    },
  },
  grids: [
    // The Bund and the old settlement: streets square to the river (east-west roads, north-south roads).
    { area: { box: [121.4504, 31.2279, 121.4905, 31.252] }, angle: 0, jitter: 6 },
    // The French Concession's avenues run a little south of west.
    { area: { box: [121.4154, 31.1919, 121.4805, 31.228] }, angle: -12, jitter: 14 },
    // Lujiazui and Century Avenue (to the south-east).
    { area: { box: [121.4956, 31.202, 121.5758, 31.2522] }, angle: 30, jitter: 10 },
  ],
  religious: { share: 0.02, towns: [[OLD_CITY[0], OLD_CITY[1], OLD_CITY[2]]], townShare: 0.06, after: [1843, 0.2] },
  pick: pickLot,
  renew: {
    // Street fronts are rebuilt a building at a time; the lanes behind a block at a time (`pickLot`).
    front: [[1880, 1930, 0.35, 0.3], [1990, 2020, 0.25, 0.45]],
    back: [[1990, 2004, 0.9], [2005, 2020, 0.9]],
    row: [[1990, 2004, 0.9, 0, 1937], [2005, 2020, 0.9, 0, 1937]],
    house: [[1993, 2020, 0.15, 0.5]],
    slab: [[2000, 2022, 0.25, 0, 1990]],
    // Most of the riverside mills and works close and are rebuilt in the 1990s-2010s.
    factory: [[1993, 2015, 0.7, 0.3]],
  },
  renewYear: 2005,
  clear: {
    rail: { subway: 0, tram: 0, monorail: 8, highspeed: 14, commuter: 12, mainline: 14, default: 10 },
    road: { expressway: 16, arterial: 9, default: 8 },
  },
  night: { electric: [1882, 1935], white: [1975, 2005] },
  carpet: { modern: [1985, 2010], gardens: [8, 25] },
};
