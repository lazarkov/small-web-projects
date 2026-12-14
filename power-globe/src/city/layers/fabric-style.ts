/**
 * FabricStyle - a city's ordinary architecture, for the fabric engine
 * (fabric.ts, fabric-plan.ts, fabric-world.ts, fabric-gl.ts, fabric-shader.ts).
 *
 * The engine knows no city. It cuts the map into districts (a jittered
 * Voronoi of `districtSize` cells), gives each a kind, a street grid and a
 * year it is first built (from extent.json), cuts blocks along the grid and
 * lots along the blocks' streets, and gives every lot its generations of
 * buildings over time - burned and rebuilt where destruction.json says,
 * cleared for railways, roads and rivers (rail.json, roads.json, land.json),
 * for the towers (towers.json) and for the landmarks' reserved ground.
 * The style says what all of that looks like:
 *
 * (a) `types` - the building types the shader draws (at most 32): storey
 *     height, roof (pitch, hip, eaves, mansard, material by period), walls
 *     (a finish: Japanese wood and plaster, Victorian brick, concrete, or the
 *     parametric `facade` - brick, stone, clapboard, stucco, timber, glass
 *     with windows, shopfronts, stoops, cornices, balconies, fire escapes,
 *     bay windows), chimneys.
 * (b) the plan: `districts` (rules: which kind of district stands where and
 *     when), `kinds` (each kind's block size, street width, grid warp and
 *     what fills its blocks: perimeter lots, rows of houses, walled
 *     compounds, religious precincts, offices, slabs, sheds), `grids` (street
 *     grid angles by area), `quarters` (a business district with its own
 *     plan), `cores` (where the city is dense, so taller), `pick` (what
 *     stands on a lot of a role in a year: the generation sequence) and
 *     `renew` (when lots are rebuilt anyway).
 *
 * All lengths in the style are metres; places are [lon, lat]; years are
 * fractional years. A city sets it as `fabric` in its CityConfig; without
 * one the engine draws DEFAULT_FABRIC (a plain modern city).
 *
 * A Western city, in short (see DEFAULT_FABRIC below for a full one):
 *
 *   const LONDON_FABRIC: FabricStyle = {
 *     id: 'london',
 *     types: [
 *       { id: 'terrace', floor: 3.1, chimney: { share: 0.9 },
 *         roof: { pitch: 0.7, eaves: 0.2, mat: 'slate' },
 *         wall: { finish: 'facade', texture: 'brick', colors: ['#7a5a45', '#8a4a35'], trim: '#e8e2d4',
 *                 window: { bay: 2.4, w: 1.0, h: 1.7, sill: 0.9 }, ground: 'stoop', bands: true } },
 *       { id: 'shop', floor: 3.4, roof: { pitch: 0, mat: 'tar' },
 *         wall: { finish: 'facade', texture: 'stucco', colors: ['#e9e4d8'], ground: 'shop', cornice: true } },
 *     ],
 *     districts: [{ kind: 'terraces' }],
 *     kinds: { terraces: { block: { u: [70, 20], v: [50, 10], street: 7 },
 *                          passes: [{ salt: 1, fill: [{ layout: 'rows', dense: 1 }] }] } },
 *     pick: eraPicker({
 *       row: [{ before: 1900, pick: [{ type: 'terrace', floors: [2, 3] }] },
 *             { pick: [{ type: 'shop', floors: [3, 5], share: 0.1, central: 0.6 }, { type: 'terrace', floors: [2, 4] }] }],
 *       house: [{ pick: [{ type: 'terrace', floors: 2 }] }],
 *     }),
 *     renew: { row: [[1950, 2000, 0.2, 0.5]] },
 *   };
 */
import { NEVER } from './fabric-const';

export { NEVER };

export type Ring = [number, number][];

/** A part of the map: a box [w, s, e, n], a circle [lon, lat, km], a ring, a test - or any of a list. */
export type Area =
  | { box: [number, number, number, number] }
  | { circle: [number, number, number] }
  | { ring: Ring }
  | { test(lon: number, lat: number): boolean }
  | Area[];

/** Roof materials the shader knows. */
export type RoofMat =
  /** Flat concrete with rooftop plant. */
  | 'flat'
  /** Flat tar and gravel, water tanks. */
  | 'tar'
  /** Corrugated metal, grey or blue. */
  | 'metal'
  /** Dark slate. */
  | 'slate'
  /** Green copper. */
  | 'copper'
  /** Weathered wooden shingles. */
  | 'shingle'
  /** Grey ceramic ridge-and-pan tiles (kawara). */
  | 'kawara'
  /** Mid-20th-century mix: cement tile, tin, slate in greys, blues, browns, reds. */
  | 'mixed'
  /** Late-20th-century mix: dark, grey and brown sheet. */
  | 'mixed-modern'
  /** Blue-grey zinc with standing seams (Paris). */
  | 'zinc'
  /** Red-orange clay barrel tiles (Mediterranean, Spanish colonial, Chinese lane houses). */
  | 'terracotta'
  /** Asphalt shingles in greys, browns and greens (North American houses). */
  | 'asphalt'
  /** Factory north lights: glazed bands between dark sheet. */
  | 'sawtooth';

export interface RoofSpec {
  /** Rise over run (0: flat). 0.58 is 30 degrees, 1 is 45, 2.5 is a mansard's steep face. */
  pitch: number;
  /** Only lots whose seed is at least this get the pitch; the rest are flat. */
  pitchFrom?: number;
  /** Eave overhang, metres. On a flat roof: a cornice's projection. */
  eaves?: number;
  /** 0 gable ... 1 full hip. */
  hip?: number;
  /** Only lots whose seed is at least this get the hip; the rest are gabled. */
  hipFrom?: number;
  /** The roof is never taller than this, metres (a long shed's roof gets flatter). */
  cap?: number;
  /** With `cap`: keep the pitch and leave a flat top instead - a mansard (with hip: 1) or a gambrel. */
  mansard?: boolean;
  mat: RoofMat;
  /** [year, mat]: buildings built before the year have this roof. */
  early?: [number, RoofMat];
  /** [year, mat]: buildings built from the year have this roof. */
  late?: [number, RoofMat];
  /** [h, mat]: lots whose hash is above h have this roof (checked first). */
  alt?: [number, RoofMat];
  /** Lots whose hash is below this are painted as a flat roof (pair with pitchFrom). */
  flatBelow?: number;
  /** Share of lots whose ridge runs front to back, the gable to the street (row houses, bungalows, Dutch gables). Default 0: along the street. */
  deep?: number;
  /** Dormer windows on the slopes (mansards, attics): a window every `bay` metres. */
  dormers?: boolean | { bay?: number };
}

/** The parametric wall: most Western (and much modern) architecture. Colours are '#rrggbb'. */
export interface Facade {
  finish: 'facade';
  /** 1-4 wall colours, picked per building. */
  colors: string[];
  /** The wall's surface. Default 'render'. */
  texture?: 'brick' | 'stone' | 'clapboard' | 'stucco' | 'render' | 'timber' | 'glass' | 'concrete';
  /** Window frames, bands, cornices, quoins. Default a warm off-white. */
  trim?: string;
  /** A grid of windows: bay (spacing), w, h, sill (above the floor), metres; lit: share of windows lit at night. */
  window?: { bay?: number; w?: number; h?: number; sill?: number; lit?: number };
  /** Shutters beside the windows, this colour. */
  shutters?: string;
  /** The street floor: shops, a stoop up to the door (brownstones), rusticated stone, a stone-framed door (lane houses), or like the floors above. */
  ground?: 'shop' | 'stoop' | 'rustic' | 'door' | 'none';
  /** Share of buildings that have the ground floor (default 1). */
  groundShare?: number;
  /** A cornice band along the top. */
  cornice?: boolean;
  /** A string course at every floor. */
  bands?: boolean;
  /** Floors (0 = street floor) with a continuous iron balcony (Paris: [1, 4]). */
  balconies?: number[];
  /** Share of buildings with an iron fire escape on the front (New York tenements). */
  fireEscape?: number;
  /** Share of buildings with a bay window up the front (San Francisco, London). */
  bay?: number;
  /** Stone quoins at the corners. */
  quoins?: boolean;
  /** Office light at night (cool white) instead of homes' warm light. */
  cool?: boolean;
}

/** Walls: a named finish (each paints a period look) or the parametric facade. */
export type WallSpec =
  /** Wooden shop-house: dark lattice at the street, plaster above with slit windows (a Japanese machiya). */
  | { finish: 'lattice-shop' }
  /** White plaster storehouse, a skirt of tiles, small shuttered windows (kura). */
  | { finish: 'storehouse' }
  /** White plaster between dark posts, paper screens below (a lord's hall). */
  | { finish: 'post-and-panel' }
  /** A compound's wall: plaster over a dark stone base. */
  | { finish: 'compound-wall' }
  /** Temple hall (or, with gate, its gate): vermilion or dark wood, white panels high up. */
  | { finish: 'temple'; gate?: boolean }
  /** Weathered boards, a door and a window per household: row tenements. */
  | { finish: 'board-row' }
  /** Wooden two-storey shop and house; alt [from, to]: built then, a sheet-metal or mortar front. */
  | { finish: 'wood-shop'; alt?: [number, number] }
  /** Red brick, white stone bands and window dressings (Victorian brick). */
  | { finish: 'brick' }
  /** Dressed stone, tall windows (or, built after 1958, a grid of them). */
  | { finish: 'stone' }
  /** Office tile or stone, window grid (ribbons after 1958). */
  | { finish: 'office' }
  /** 1930s concrete: plain render, steel windows, a shop at the street. */
  | { finish: 'render-shop' }
  /** Rendered house, aluminium windows; modern: the 1990s palette. */
  | { finish: 'house'; modern?: boolean }
  /** Mid-rise: flats with balcony bands (share `flats`) or offices with window strips, shops at the street; sign: a lit vertical sign. */
  | { finish: 'midrise'; flats?: number; sign?: boolean }
  /** Housing slab: balconies on one side, stairs on the other. */
  | { finish: 'slab' }
  /** Corrugated metal, a band of high windows. */
  | { finish: 'factory' }
  | Facade;

/** A building type: one row of the shader's table. */
export interface FabricType {
  /** The name `pick` returns. */
  id: string;
  /** Storey height, metres. */
  floor: number;
  /** Added to the walls' height, metres (a raised floor, a parapet). */
  plinth?: number;
  /** Walls this tall whatever the floors, metres (garden walls). */
  height?: number;
  roof: RoofSpec;
  wall: WallSpec;
  /** A chimney stack on this share of lots (0..1). Colour default dark brick. */
  chimney?: { share: number; color?: string };
}

/** The roles of the lots the block layouts make; `pick` says what stands on each. */
export type Role = 'front' | 'back' | 'house' | 'row' | 'hall' | 'wall' | 'barracks' | 'religious' | 'gate' | 'office' | 'slab' | 'factory';

/** A block size: u (along the grid) = u[0] + u[1] * hash, v likewise; street width. Metres. */
export interface BlockSize {
  u: [number, number];
  v: [number, number];
  street: number;
}

/** What fills a block. In a pass's list the first whose share wins (one draw per block) is used; one with no share always wins. */
export type Fill = (
  | /** Lots all round the block, facing out; back buildings behind (role 'back'); rows of tenements inside (role 'row'). Front lots: role 'front'. */
  { layout: 'perimeter'; lot?: [number, number]; depth?: [number, number]; back?: number; rows?: boolean }
  /** Two rows of houses back to back; dense ones (share `dense` on lowland, role 'row') share walls, the others (role 'house') stand in gardens. */
  | { layout: 'rows'; dense?: number; denseLot?: [number, number]; lot?: [number, number]; flat?: boolean }
  /** A walled compound: wall, barracks along it, halls, a garden - until the district's subdivision year (+ untilSubdiv). */
  | { layout: 'compound'; untilSubdiv?: number }
  /** A religious precinct: hall (role 'religious'), gate, side hall, wall, trees. */
  | { layout: 'precinct' }
  /** One or two big buildings filling the block (role 'office'). */
  | { layout: 'offices' }
  /** Parallel slabs in green space (role 'slab'). */
  | { layout: 'slabs'; floors?: number }
  /** Sheds (role 'factory') and yards. */
  | { layout: 'sheds' }
) & {
  /** Chance per block (one draw). */
  share?: number;
  /** Chance = the district's religious share times this. */
  religious?: number;
  /** Lots not before the district's subdivision year + this. */
  fromSubdiv?: number;
  /** Lots only inside (or only outside) this zone. */
  only?: { zone: string; inside: boolean };
};

export interface Pass {
  /** Blocks of this size instead of the district's. */
  block?: BlockSize;
  /** Varies the street lines between passes. */
  salt: number;
  /** Varies the blocks' random draws between passes. */
  seed?: number;
  /** Only in districts first built before this year. */
  bornBefore?: number;
  fill: Fill[];
}

export interface DistrictKind {
  block: BlockSize;
  /** On high ground (see `upland`). */
  upBlock?: BlockSize;
  /** How much the streets wander, metres: low [a, b] = a + b * hash; up likewise. Default low [8, 10], up [22, 15]. */
  warp?: { low?: [number, number]; up?: [number, number] };
  /** Square the grid to multiples of `snap` degrees, then turn it by `offset`. */
  angle?: { snap: number; offset: number };
  /** When the district is broken up (compounds end, estates go up): from + spread * hash, `near` the origin (km) its own; notBeforeBorn: never before first built. Default: first built. */
  subdiv?: { from: number; spread: number; near?: [number, number, number]; notBeforeBorn?: boolean };
  passes: Pass[];
}

/** First rule that matches a district's seed point gives its kind. */
export interface DistrictRule {
  kind: string;
  /** A named zone, or an area. */
  zone?: string;
  area?: Area;
  ground?: 'upland' | 'lowland';
  /** First built strictly between these years. */
  born?: [number, number];
  /** Only this share of the districts that match the rest. */
  share?: number;
  /** Distance from the frame's origin, km (strictly beyond / within). */
  minKm?: number;
  maxKm?: number;
}

/** A street grid's direction where the rule matches (first wins; default: any direction per district). */
export interface GridRule {
  area: Area;
  kinds?: string[];
  ground?: 'upland' | 'lowland';
  /** The blocks' long axis: degrees from east, clockwise on the map (the scene's x east, z south). */
  angle: number;
  /** Total spread between districts, degrees. */
  jitter: number;
}

/** A quarter with its own plan (a business district): districts within reach leave its zone to its passes. */
export interface Quarter {
  zone: string;
  /** [lon, lat, km]. */
  reach: [number, number, number];
  /** Its subdivision year per district: from + spread * hash. */
  sub: [number, number];
  passes: Pass[];
}

/** What `pick` knows about a lot. */
export interface PickCtx {
  lon: number;
  lat: number;
  /** The lot's own random numbers: draw in a fixed order so a lot is the same each time. */
  R: () => number;
  /** On high ground. */
  up: boolean;
  /** Distance to the nearest main road (scene units, 10 m) and its opening year. */
  nearRoad: number;
  roadFrom: number;
  /** Floors the layout asked for (0: none). */
  base: number;
  /** How central the lot is in the year asked (0..1): `cores`, `inner`, `roadBoost`. */
  k: number;
  /** Is the lot in this named zone? */
  zone(name: string): boolean;
}

/** [from, to, chance, chance per unit of centrality, only if first built before]: a rebuild some time between from and to. */
export type Renewal = [number, number, number, number?, number?];

export interface FabricStyle {
  /** Short id (shader cache key). */
  id: string;
  types: FabricType[];
  /** Districts' size, metres. Default 900. */
  districtSize?: number;
  /** km per degree [lon, lat] for distances in the style. Default the frame's. */
  kmPerDegree?: [number, number];
  /** High ground: other street patterns and blocks. */
  upland?(lon: number, lat: number): boolean;
  /** Centres of the city: [lon, lat, radius km, from year, weight]. */
  cores?: [number, number, number, number, number][];
  /** The whole inner city densifies: from years[0] to years[1], up to `level`, fading out between km[0] and km[1] from the origin. */
  inner?: { years: [number, number]; level: number; km: [number, number] };
  /** Lots within `within` metres of a main road open by then and after `after` are this much more central. */
  roadBoost?: { within: number; after: number; add: number };
  /** Named areas, for rules, quarters and pick (ctx.zone). */
  zones?: Record<string, Area>;
  districts: DistrictRule[];
  kinds: Record<string, DistrictKind>;
  grids?: GridRule[];
  /**
   * Where districts meet. 'street' (default): each grid's area ends at its
   * own edge (a district takes the places whose grid is its own) and the
   * lots on either side are cut back to a street along it. 'gap': the
   * districts are plain cells round their seeds, lots near the line between
   * two left out (the engine's first way; Tokyo keeps it).
   */
  edges?: 'street' | 'gap';
  /**
   * Palms among the ordinary trees (yards, streets): `share` of the trees planted from `from` (a year) are
   * palms - a tall thin trunk and a drooping crown of fronds (Los Angeles: fan and date palms from the 1870s).
   */
  palms?: { share: number; from: number };
  /** Religious precincts: share of blocks, more in `towns` ([lon, lat, km]), fewer in districts built from after[0]. */
  religious?: { share: number; towns?: [number, number, number][]; townShare?: number; after?: [number, number] };
  quarters?: Quarter[];
  /** What stands on a lot of a role in a year (type id, floors). Called for the first building and every rebuild. */
  pick(role: Role, year: number, c: PickCtx): { type: string; floors: number };
  /** When lots of a role are rebuilt anyway (not by disaster). */
  renew?: Partial<Record<Role, Renewal[]>>;
  /** The year whose centrality renewals use. Default 1990. */
  renewYear?: number;
  /** Half-widths kept clear along railways and main roads by kind, metres (0: none). */
  clear?: { rail?: Record<string, number>; road?: Record<string, number> };
  /** Where reclaim.json's pieces overlap, the land counts from the latest piece's year (default) or, as the land layer draws it, the earliest. */
  landfill?: 'latest' | 'earliest';
  /** Follow the land layer's coast inside this ring (land it fills in later), if the probe point is sea today. */
  shore?: { ring: Ring; probe: [number, number] };
  /** Used until the city's data files exist. */
  fallback?: {
    rivers?: { name: string; width: number; line: [number, number][] }[];
    rail?: { kind: string; opened: number | null; line: [number, number][] }[];
    destruction?: { id: string; year: number; rebuilt: number; rings: Ring[] }[];
  };
  /** Night: windows light up as electric light comes [from, to]; their light whitens [from, to]. */
  night?: { electric?: [number, number]; white?: [number, number] };
  /** The far city's carpet: roofs turn modern [from, to]; gardens green it from km[0] to km[1] from the origin. */
  carpet?: { modern?: [number, number]; gardens?: [number, number] };
}

// ---------------------------------------------------------------- helpers

export function inArea(a: Area, lon: number, lat: number, kmx: number, kmz: number): boolean {
  if (Array.isArray(a)) {
    for (const b of a) if (inArea(b, lon, lat, kmx, kmz)) return true;
    return false;
  }
  if ('box' in a) return lon >= a.box[0] && lon <= a.box[2] && lat >= a.box[1] && lat <= a.box[3];
  if ('circle' in a) return Math.hypot((lon - a.circle[0]) * kmx, (lat - a.circle[1]) * kmz) < a.circle[2];
  if ('ring' in a) {
    const r = a.ring;
    let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  return a.test(lon, lat);
}

/** One option of an era in eraPicker: chance = share + central * k (default share 1). */
export interface PickOption {
  type: string;
  /** Floors, or [min, max] (one draw). */
  floors: number | [number, number];
  share?: number;
  central?: number;
  /** Only in this zone. */
  zone?: string;
}

/**
 * A `pick` from a table: per role, eras in order (the first whose `before` is after the year;
 * the last may have none), each a list of options tried in order with one draw.
 */
export function eraPicker(table: Partial<Record<Role, { before?: number; pick: PickOption[] }[]>>, fallback = 'house'): FabricStyle['pick'] {
  return (role, y, c) => {
    const eras = table[role] ?? table.house ?? table.row ?? Object.values(table)[0];
    const era = eras?.find((e) => e.before == null || y < e.before) ?? eras?.[eras.length - 1];
    const floors = (f: number | [number, number]) => (typeof f === 'number' ? f : f[0] + Math.floor(c.R() * (f[1] - f[0] + 1)));
    if (!era?.pick.length) return { type: fallback, floors: 2 };
    const r = c.R();
    let acc = 0;
    for (const o of era.pick) {
      if (o.zone && !c.zone(o.zone)) continue;
      acc += (o.share ?? 1) + (o.central ?? 0) * c.k;
      if (r < acc) return { type: o.type, floors: floors(o.floors) };
    }
    const last = era.pick[era.pick.length - 1];
    return { type: last.type, floors: floors(last.floors) };
  };
}

// ---------------------------------------------------------------- the default: a plain modern city

const W = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

/**
 * A plain city for places without a style of their own: brick rows and
 * shops in the old centre, detached houses outside, mid-rise and offices
 * later, sheds by the water. Also a worked example of a Western style.
 */
export const DEFAULT_FABRIC: FabricStyle = {
  id: 'default',
  types: [
    { id: 'cottage', floor: 2.9, chimney: { share: 0.7 }, roof: { pitch: 0.75, eaves: 0.3, mat: 'shingle', late: [1880, 'slate'] }, wall: W(['#8a7560', '#9a8a70', '#7a6a58'], { texture: 'clapboard', window: { bay: 3, w: 0.9, h: 1.2 } }) },
    { id: 'terrace', floor: 3.1, chimney: { share: 0.85 }, roof: { pitch: 0.65, eaves: 0.15, mat: 'slate' }, wall: W(['#7a5544', '#8a5a40', '#6e4f42', '#94654c'], { texture: 'brick', trim: '#e6e0d2', window: { bay: 2.4, w: 1.0, h: 1.7, sill: 0.9 }, ground: 'stoop', groundShare: 0.6, bands: true }) },
    { id: 'shop', floor: 3.4, roof: { pitch: 0, eaves: 0.35, mat: 'tar' }, wall: W(['#8a5a44', '#c9b79a', '#a78466', '#d8d0c0'], { texture: 'brick', trim: '#ece6d8', window: { bay: 2.6, w: 1.1, h: 1.8 }, ground: 'shop', cornice: true }) },
    { id: 'house', floor: 2.8, roof: { pitch: 0.5, eaves: 0.5, hip: 1, hipFrom: 0.5, mat: 'asphalt' }, wall: W(['#d8d2c4', '#c4b8a0', '#e8e4dc', '#9aa4a8'], { texture: 'clapboard', window: { bay: 3.2, w: 1.4, h: 1.3 } }) },
    { id: 'midrise', floor: 3.1, roof: { pitch: 0, mat: 'flat' }, wall: W(['#c8c2b6', '#a9a49a', '#8e7a68', '#d8d6d0'], { texture: 'concrete', window: { bay: 3, w: 1.8, h: 1.5 }, ground: 'shop', groundShare: 0.6 }) },
    { id: 'office', floor: 3.7, roof: { pitch: 0, mat: 'flat' }, wall: W(['#7f8a94', '#9aa2a6', '#6a747c'], { texture: 'glass', window: { bay: 1.6, w: 1.5, h: 2.2, sill: 0.7, lit: 0.45 }, cool: true }) },
    { id: 'factory', floor: 6.5, roof: { pitch: 0.22, eaves: 0.3, cap: 3, mat: 'sawtooth' }, wall: { finish: 'factory' } },
  ],
  districts: [
    { kind: 'centre', born: [-1e9, 1900], maxKm: 3 },
    { kind: 'industrial', born: [1850, 1960], share: 0.25, minKm: 2 },
    { kind: 'town', born: [-1e9, 1920] },
    { kind: 'suburb' },
  ],
  kinds: {
    centre: { block: { u: [80, 30], v: [60, 20], street: 12 }, passes: [{ salt: 11, fill: [{ layout: 'perimeter', lot: [6, 11], depth: [12, 6], back: 0.2, rows: false }] }] },
    town: { block: { u: [90, 30], v: [45, 10], street: 9 }, passes: [{ salt: 21, fill: [{ layout: 'rows', dense: 0.7 }] }] },
    suburb: { block: { u: [110, 40], v: [55, 15], street: 8 }, passes: [{ salt: 31, fill: [{ layout: 'rows', dense: 0.1, lot: [12, 6] }] }] },
    industrial: { block: { u: [140, 40], v: [90, 30], street: 12 }, passes: [{ salt: 41, fill: [{ layout: 'rows', share: 0.2, flat: true }, { layout: 'sheds' }] }] },
  },
  inner: { years: [1950, 1990], level: 0.5, km: [2, 10] },
  pick: eraPicker({
    front: [
      { before: 1850, pick: [{ type: 'terrace', floors: [2, 3] }] },
      { before: 1950, pick: [{ type: 'shop', floors: [3, 5], share: 0.3, central: 0.4 }, { type: 'terrace', floors: [3, 4] }] },
      { pick: [{ type: 'office', floors: [6, 14], share: 0.05, central: 0.5 }, { type: 'midrise', floors: [4, 8], share: 0.2, central: 0.4 }, { type: 'shop', floors: [3, 5] }] },
    ],
    back: [{ pick: [{ type: 'cottage', floors: 1 }] }],
    row: [
      { before: 1950, pick: [{ type: 'terrace', floors: [2, 3] }] },
      { pick: [{ type: 'midrise', floors: [4, 7], central: 0.5, share: 0.05 }, { type: 'terrace', floors: [2, 3] }] },
    ],
    house: [
      { before: 1880, pick: [{ type: 'cottage', floors: [1, 2] }] },
      { pick: [{ type: 'midrise', floors: [3, 6], share: 0.02, central: 0.4 }, { type: 'house', floors: [1, 2] }] },
    ],
    office: [{ pick: [{ type: 'office', floors: [6, 12] }] }],
    slab: [{ pick: [{ type: 'midrise', floors: [5, 9] }] }],
    factory: [{ pick: [{ type: 'factory', floors: 1 }] }],
  }),
  renew: {
    front: [[1880, 1920, 0.3], [1950, 1990, 0.2, 0.6]],
    row: [[1950, 1990, 0.1, 0.5]],
    house: [[1950, 2010, 0.3]],
    factory: [[1980, 2015, 0.4]],
  },
};
