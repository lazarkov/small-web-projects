/**
 * The CityConfig hooks the engine's generic layers read (land and water,
 * ground, distant terrain, towers, sky, transport, labels) - re-exported by
 * config.ts. Every field is optional: absent, a layer does the generic thing
 * (for Tokyo, the city sets them all in src/cities/tokyo/, so it looks as it
 * always did). [lon, lat] everywhere unless a field says otherwise.
 */
import type { BufferGeometry, Color } from 'three';

import type { Extent, LandData, Ring } from './layers/land-data';
import type { TowerEntry } from './layers/towers-data';
import type { RailLine, RoadLine, RunwayEra } from './layers/transport-data';

type LL = [number, number];

// ------------------------------------------------------------------ land

/** The land layer (src/city/layers/land*.ts). */
export interface CityLand {
  /**
   * The land, rivers and parks to draw while land.json is missing (or lacks
   * rivers or parks). Default: all land, no rivers, no parks.
   */
  fallback?(): LandData;
  /** The built-up city by year while extent.json is missing. Default: a disc around the origin growing from 0.5 km to 15 km. */
  fallbackExtent?(): Extent[];
  /**
   * The shore before modern reclamation: present-day land inside this ring
   * that reclaim.json misses counts as landfill, made in the year of the
   * nearest reclaimed piece (never before `floor`) or else in `late`.
   * Default: none (land not in reclaim.json has always been there).
   */
  oldShore?: { ring: Ring; floor: number; late: number };
  /**
   * The central city, drawn at a finer grain (land masks, and the ground
   * mesh when the city has `ground`): [x0, z0, x1, z1] in metres from the
   * origin, x east and z south. Default: 10 km around the origin.
   */
  detail?: [number, number, number, number];
  /**
   * When a river (or a stretch of it, at [lon, lat]) was dug, if land.json
   * has no `opened` for it: a year, or undefined for always there.
   */
  riverOpened?(name: string, lon: number, lat: number): number | undefined;
  /** Parks whose trees were planted within the city's history: [name pattern, year]. */
  planted?: [RegExp, number][];
  /** The parks' tree clumps' largest radius, metres. Default 22 (clumps of woods; a city with wide wild parks wants single trees, ~8). */
  treeMax?: number;
  /**
   * Grounds that were palaces, yards or barracks and became parks only later
   * (Edo Castle's baileys): those matching `parks` are painted as gardens from
   * `from`; trees in those matching `trees` come a few at a time from `from`
   * and as full woods some 85 years after.
   */
  lateGardens?: { parks: RegExp; trees: RegExp; from: number };
  /**
   * How far (metres) the drawn landfill outlines are roughened into coast:
   * landfill years reach up to about 0.7x this inland of a reclaimed piece.
   * Default 500 (Tokyo's bay fills); narrow waterfront strips want ~50.
   */
  coastRoughen?: number;
}

/** Water colours, linear RGB 0..1. Defaults: a murky green-blue harbour. */
export interface CityWater {
  /** Open, deep water. Default [0.018, 0.055, 0.07]. */
  deep?: [number, number, number];
  /** The shallow shelf along the shore. Default [0.05, 0.10, 0.09]. */
  shelf?: [number, number, number];
  /** Rivers between their banks. Default [0.025, 0.06, 0.055]. */
  river?: [number, number, number];
}

// ------------------------------------------------------------------ terrain

/**
 * A single great mountain beyond the map, modelled as its own mesh (Fuji): a
 * cone of radius `radius` km whose height in metres at `rk` km from the
 * summit, bearing `a` radians (0 east, counter-clockwise seen from below:
 * x = cos a, z = sin a), is `height(rk, a)`.
 */
export interface TerrainPeak {
  name: string;
  at: LL;
  radius: number;
  height(rk: number, a: number): number;
  /** The snow line in metres at (rk, a). Default: no snow. */
  snowLine?(rk: number, a: number): number;
  /** Drawn this much taller than life (as the eye sees a lone volcano). Default 1. */
  lift?: number;
  /** Forest gives way to bare rock between these heights (metres). Default [1700, 2500]. */
  rock?: [number, number];
}

// ------------------------------------------------------------------ towers

/** The tall buildings layer (towers.json). */
export interface CityTowers {
  /** Towers to build while towers.json is missing. Default: none. */
  fallback?(): TowerEntry[];
  /** Heights above this (metres) are taken as data errors and capped. Default 650. */
  maxHeight?: number;
}

// ------------------------------------------------------------------ sky

/** The air in a year: haze (0.6 clear .. 1.5 thick), smog (0..0.6: brown coal and car smog), light pollution 0..1. */
export interface CityAir {
  haze: number;
  smog: number;
  lightPol: number;
}

/** Sky, fog and light. Colours are hex. */
export interface CitySky {
  /**
   * The air by year. Default: an industrial city - coal smoke from the
   * 1870s, the smog of the 1960s, clearer from the 1980s, light pollution
   * growing from the 1880s.
   */
  air?(year: number): CityAir;
  /** The sun over the night level 0..1: [night, elevation deg, compass azimuth deg] keyframes. Default: afternoon to a west-south-west sunset. */
  clock?: [number, number, number][];
  /** The moon by night: [elevation deg, compass azimuth deg]. Default [34, 140]. */
  moon?: [number, number];
  /** The hemisphere light's sky colour by day, at golden hour, by night. */
  daySky?: number;
  goldSky?: number;
  nightSky?: number;
  /** The hemisphere light's ground colour by day, by night, and lit by the city at night. */
  dayGround?: number;
  nightGround?: number;
  cityGround?: number;
  /** Smoke and smog's brown. */
  smog?: number;
  /** Moonlight. */
  moonLight?: number;
  /** Multiplies the fog (and the horizon) colour. Default 0xffffff. */
  fogTint?: number;
}

// ------------------------------------------------------------------ transport

/**
 * What a rail line is, for how it is drawn and what runs on it. A city's
 * rail.json may use its own kind names, mapped onto these by
 * `CityTransport.kinds` (Tokyo: jr -> mainline, private -> commuter,
 * shinkansen -> highspeed).
 */
export type RailClass = 'mainline' | 'commuter' | 'subway' | 'elevated' | 'tram' | 'cablecar' | 'highspeed' | 'monorail';

/**
 * The rolling stock a line runs in a year: cars of `len` x `w` x `h` scene
 * units, painted by `style` (0 painted, 1 stainless with stripes, 2 0-series
 * bullet nose, 3 N700 beak, 4 two-tone, 5 varnished wood, 6 painted with a
 * band), with `windows` per car; `steam` puts a locomotive and its smoke in
 * front; `nose` the high-speed end cars; `speed` units per second.
 */
export interface Livery {
  cars: number;
  len: number;
  w: number;
  h: number;
  style: number;
  body: Color;
  stripe: Color;
  windows: number;
  steam: boolean;
  nose: 'zero' | 'n700' | null;
  speed: number;
}

/** A rail line as the livery hook sees it. */
export interface LiveryLine {
  name: string;
  /** The kind as in rail.json. */
  kind: string;
  class: RailClass;
  color: Color | null;
}

/** An airport: its runways by era and the aircraft landing and taking off. */
export interface Airport {
  name: string;
  /** The first flights. */
  opened: number;
  /** A runway is [threshold, far end]: landings come in over the threshold, take-offs leave toward... `depart`'s far end. */
  runways: RunwayEra[];
  /** Further runways (no flights of their own): [a, b], width (units), from, to. */
  extra?: { a: LL; b: LL; width: number; from: number; to?: number }[];
  /** Aircraft in the air at once by year, [from year, count] ascending. Default: 1 from opening, 2 from 1950, 3 1958, 5 1966, 6 1980, 8 2000. */
  traffic?: [number, number][];
  /** Which side the landing base turn comes in from and the climb-out turns to: 1 right of the runway heading (default), -1 left. */
  side?: 1 | -1;
}

/** Ships of one kind on some water routes in some years. */
export interface Fleet {
  /** A built-in ship model (kaisen, wasen, yakata, steamer, frigate, sloop, cargo, container, ferry, waterbus) or the city's own (with `model`). */
  type: string;
  /** Your own model: geometry (bow toward +x, waterline y 0, unit = 10 m, vertex colours + aLit), its length and funnel tops [x, y, z]. */
  model?: () => { geo: BufferGeometry; length: number; funnels: [number, number, number][] };
  /** Where: 'lanes' (CityTransport.lanes), 'old' (oldLanes), 'ferries', or a river's id (CityTransport.rivers). */
  on: string;
  /** Only these of the routes (slice [from, to)). */
  pick?: [number, number];
  /** How many at once (halved on phones). */
  n: number;
  from: number;
  to: number;
  /** Units per second. */
  speed: number;
  /** Sideways offset from the route's centre line (units). */
  off: number;
  /** Seconds spent turning about at each end. Default 25. */
  dwell?: number;
}

/** A fleet that comes in on a card's moment (Perry's black ships) and lies at anchor in its years. */
export interface Squadron {
  moment: string;
  /** From offshore to the anchorage (clipped where it meets the old shore). */
  route: LL[];
  /** In order, with the gap (units) behind the one ahead. */
  ships: { type: string; gap: number }[];
  /** At anchor through [from, to). */
  from: number;
  to: number;
}

/** A train's first run on a card's moment (the first shinkansen): leaving a station, lit, with a beacon and a label. */
export interface Debut {
  moment: string;
  /** The station. */
  at: LL;
  /** Which way it leaves: a point the line's far end lies toward. */
  toward: LL;
  year: number;
  class: RailClass;
  /** Prefer lines whose name matches. */
  prefer?: RegExp;
  label: string;
}

/** Transport hooks (src/city/layers/transport*.ts). */
export interface CityTransport {
  /**
   * Which side trains, road traffic and ships keep to: 'left' (Tokyo,
   * London) or 'right' (New York, Paris...). Default 'left'. Rail lines
   * given as two tracks run on the track on that side; single centre lines
   * are split into two tracks either way; ships pass on that side.
   */
  drive?: 'left' | 'right';
  /** Railways to draw while rail.json is missing (centre lines: drawn as two tracks). Default: none. */
  rail?: RailLine[];
  /** Expressways while roads.json is missing (centre lines). Default: none. */
  roads?: RoadLine[];
  /** Lines gone from today's map (old tram networks), drawn as centre lines along with rail.json. */
  historicRail?: RailLine[];
  /** rail.json's kind names -> RailClass (names that are already a RailClass need no entry; unknown kinds are 'commuter'). */
  kinds?: Record<string, RailClass>;
  /** The rolling stock of a line in a year; return undefined for the engine's own by class. */
  livery?(line: LiveryLine, year: number, lite: boolean): Livery | undefined;
  /** Brick-arch viaducts for main and commuter lines opened before this year (steel or concrete after). Default 1930. */
  brickUntil?: number;
  airports?: Airport[];
  /** Shipping lanes, offshore (start) to port (end); clipped where they meet today's land. */
  lanes?: LL[][];
  /** Lanes of the age of sail, to the old shore (clipped on the land before modern reclamation). */
  oldLanes?: LL[][];
  /** Ferry routes (across a harbour or a river; clipped like lanes). */
  ferries?: LL[][];
  /** Rivers boats use: the longest river in land.json matching `match` (or `fallback`). */
  rivers?: { id: string; match: RegExp; fallback?: LL[] }[];
  /**
   * The ships, in order (the order seeds their places). Default: steamers
   * 1850-1960, cargo ships 1946-1995, container ships from 1967 on the lanes,
   * ferries from 1950 on the ferry routes.
   */
  fleet?: Fleet[];
  squadrons?: Squadron[];
  debuts?: Debut[];
}

// ------------------------------------------------------------------ labels

/** A named place on the map. */
export interface LabelPlace {
  name: string;
  lon: number;
  lat: number;
  from: number;
  to?: number;
  kind: 'ward' | 'district' | 'landmark';
  /** Metres: a tall landmark is named at its top. */
  h?: number;
  /** Landmarks named from across the city. */
  major?: boolean;
}

export interface LabelRiver {
  name: string;
  line: LL[];
  from?: number;
}

/** The labels layer: names come from districts.json and land.json's rivers; these complete them. */
export interface CityLabels {
  /** Places that complete districts.json (their end dates, heights; names the file lacks). */
  places?: LabelPlace[];
  /** River names while land.json has no rivers. */
  rivers?: LabelRiver[];
  /** Heights (metres) of landmarks in districts.json, by name: named at their tops. */
  heights?: Record<string, number>;
  /** Landmarks named from across the city. */
  major?: RegExp;
  /** Rivers and canals dug in the city's time: named from then. */
  riverFrom?: [RegExp, number][];
}
