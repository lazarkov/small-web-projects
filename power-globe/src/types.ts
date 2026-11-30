export type ComponentKey = string;

export interface ComponentMeta {
  key: ComponentKey;
  label: string;
  /** Unit of the single series behind a power component; absent for composites. */
  unit?: string;
  defaultWeight: number;
  /** One-line reason for the default weight, shown beside its slider. */
  why: string;
  /** Source series averaged into this component. Empty for an external one. */
  series: string[];
}

/** A series trimmed to [firstYearIndex, ...values] - see build-data's sparse(). */
export type SparseSeries = (number | null)[];

export interface Entity {
  name: string;
  series: Record<string, SparseSeries>;
  /** Per year: 0 none, 1 observed, 2 interpolated, 3 carried forward. */
  quality: number[];
  /** The same, for the technology series. */
  techQuality: number[];
}

/** [territory, ruler, fromYear, toYear] - see scripts/lib/territories.mjs */
export type TerritoryRow = [string, string, number, number];

export interface MetricsFile {
  yearMin: number;
  yearMax: number;
  power: ComponentMeta[];
  tech: ComponentMeta[];
  /** Display label per technology series key. */
  techSeries: Record<string, string>;
  /** Per technology series, the population series matching its coverage. */
  techDenominators: Record<string, string>;
  sources: { label: string; cite: string }[];
  territories: TerritoryRow[];
  /** [iso, historical name, fromYear, toYear] - see scripts/lib/history.mjs */
  names: [string, string, number, number][];
  /** [iso, flag path, fromYear, toYear] for states whose flag changed. */
  flags: [string, string, number, number][];
  /** Modern flag path for every other entity. */
  flagDefault: Record<string, string>;
  entities: Record<string, Entity>;
}

export interface CountryFeature {
  type: 'Feature';
  id: string;
  properties: { name: string; continent: string };
  geometry: GeoJSON.Geometry;
}

/** world.json: TopoJSON, so neighbouring countries share their border arcs. */
export type WorldTopology = import('topojson-specification').Topology<{
  countries: import('topojson-specification').GeometryCollection<CountryFeature['properties']>;
}>;

export type Weights = Record<ComponentKey, number>;

/** Technology as national capacity, or per person against the world average. */
export type Scale = 'total' | 'perCapita';

/** One stop on the guided tour - see scripts/lib/events.mjs. */
export interface TourEvent {
  year: number;
  /** ISO UTC moment of the event, for the clock and the sun. */
  date: string;
  kind: 'event' | 'crash';
  lon: number;
  lat: number;
  title: string;
  place: string;
  story: string;
  image: string;
  credit: { artist: string; license: string; url: string };
}
