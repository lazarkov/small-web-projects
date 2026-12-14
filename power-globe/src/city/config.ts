import type { CityLayer } from './types';
import type { FabricStyle } from './layers/fabric-style';

/**
 * What a city brings to the city engine (src/city/): where it is, its layers
 * in drawing order, its panel's facts and the hooks the engine's generic
 * layers read in place of anything city-specific. Each city exports one from
 * src/cities/<id>/config.ts; data for it lives in public/data/<id>/ and its
 * events in public/data/history/<id>.json.
 *
 * Extending it: an engine layer that needs something per city adds an
 * optional field here (with a doc comment and a default that keeps the old
 * behaviour when it is absent), reads it in init as `ctx.city.<field>`, and
 * the city sets it in its config. FabricStyle lives with the fabric engine
 * (layers/fabric-style.ts); hook types still open here are placeholders
 * their owners replace with real fields.
 */

/** [lon, lat] */
export type LonLat = [number, number];
/** Ground a landmark holds, kept clear of the city fabric and trees: [lon, lat, radius m, from year, to year (null: still there)]. */
export type Reserved = [number, number, number, number, number | null];

/** An era of the city's history: the slider's strip and the panel's "Era" row. */
export interface CityEra {
  id: string;
  from: number;
  /** null: still going. */
  to: number | null;
  title: string;
  /** The strip's tooltip line. */
  detail?: string;
}

/** The side panel's facts ("<City> in <year>"). User-visible strings already through t(). */
export interface CityPanel {
  /** The sparklines' span. */
  first: number;
  last: number;
  /** The small print under the figures. */
  note: string;
  /** The key's line for an era on the strip ("an era of Tokyo’s history"). */
  keyLabel: string;
  /** The info sheet's paragraphs (HTML, each already t()'d), after its "How this timeline works" heading. */
  how: string[];
  /** The info sheet's sources. */
  sources: { label: string; cite: string }[];
  /** The info sheet's caveats. */
  caveats: string;
  /** The tallest landmark (towers, keeps, spires - not masts or chimneys), with when it stood. h null: shown by name only. */
  landmarks: { name: string; h: number | null; from: number; to: number }[];
  /** The tallest building (to be lived or worked in) until towers.json can say; entries before `buildingsFromFile` are kept when it does. `to`: the year it was lost (the tallest standing is shown). */
  buildingsFallback: { name: string; h: number; y: number; to?: number }[];
  /** false: the built-up area is `areaFallback` alone, not extent.json's (when the map's extent covers more than the city counted in the population). Default true. */
  areaFromExtent?: boolean;
  /** towers.json's buildings count from this year (earlier ones come from the fallback). Default 1960. */
  buildingsFromFile?: number;
  /** Names in towers.json that are landmarks, not buildings (e.g. /tokyo tower|skytree/i). Masts, chimneys, antennas are always excluded. */
  notBuilding?: RegExp;
  /** [year, people] until population.json (and the events' panel figures) say better. */
  populationFallback: [number, number][];
  /** [year, km²] until extent.json says better. */
  areaFallback: [number, number][];
}

/** The city's ordinary architecture for the fabric engine: documented, with an example, in layers/fabric-style.ts. */
export type { FabricStyle } from './layers/fabric-style';

// The generic layers' hooks (land, water, terrain, towers, sky, transport, labels): see config-layers.ts.
import type { CityLabels, CityLand, CitySky, CityTowers, CityTransport, CityWater, TerrainPeak } from './config-layers';
export type * from './config-layers';

export interface CityConfig {
  /** The timeline id: data in public/data/<id>/, events in public/data/history/<id>.json. */
  id: string;
  /** The city's name at the time ("Edo" / "Tokyo"), through t(). */
  name(year: number): string;
  /** The frame's origin, the historic centre [lon, lat]: scene (0, 0). */
  origin: LonLat;
  /** The area the stage draws, [west, south, east, north]. */
  bounds: [number, number, number, number];
  /** Engine layers and the city's own, in drawing order (called once per stage, after the frame is set). */
  layers(): CityLayer[];
  /** The eras (strip and panel). */
  eras: CityEra[];
  panel: CityPanel;
  /** Ground the city's landmarks hold (may grow as they build; read again now and then). */
  reserved?(): Reserved[];
  /** The city's ordinary buildings and street plan (layers/fabric-style.ts). Default: a plain modern city (DEFAULT_FABRIC). */
  fabric?: FabricStyle;
  /**
   * The ground's height in metres at [lon, lat] inside the map (San
   * Francisco's hills): the land mesh, the fabric, towers, landmarks, roads,
   * railways and labels all stand on it (through groundAt in src/city/ground.ts,
   * sampled on a ~40 m grid). Keep it 0 at the sea and rivers, and let it
   * fall to 0 toward the map's edge. Undefined: flat (Tokyo).
   */
  ground?(lon: number, lat: number): number;
  /**
   * Height in metres of the distant land beyond the map at [lon, lat] (hills,
   * mountains; 0 at sea): one mesh around the map over `terrainExtent`,
   * sunk with the Earth's curve and faded into the air. Undefined: none.
   */
  terrain?(lon: number, lat: number): number;
  /** Where `terrain` is drawn, [w, s, e, n]. Default: the map grown by 0.9° of longitude and 0.7° of latitude. */
  terrainExtent?: [number, number, number, number];
  /** Lone great mountains beyond the map, each its own mesh (Tokyo: Fuji). */
  peaks?: TerrainPeak[];
  /** The land layer: fallbacks, the old shore, river dates, parks. */
  land?: CityLand;
  water?: CityWater;
  /** The tall buildings: fallback list, height cap. */
  towers?: CityTowers;
  sky?: CitySky;
  transport?: CityTransport;
  labels?: CityLabels;
}
