import { geoArea, geoContains, geoEquirectangular, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';
import type { GeometryCollection, MultiPolygon, Polygon, Topology } from 'topojson-specification';

import { HIGHLIGHT, NO_DATA, sequential } from './palette';
import type { CountryFeature, WorldTopology } from './types';

type CountryGeometry = Polygon<CountryFeature['properties']> | MultiPolygon<CountryFeature['properties']>;

/**
 * Paints the globe's surface as an equirectangular canvas, which three.js then
 * maps onto the sphere.
 *
 * Painting a texture rather than triangulating every polygon onto the sphere
 * keeps the whole choropleth to one draw call and makes a repaint cheap enough
 * to run while the user drags the year slider.
 *
 * Borders follow who ruled what in the chosen year, not modern countries: the
 * territories one power held are merged into a single shape, and only the
 * lines between different powers (plus coastlines) are drawn. The topology's
 * shared arcs make that a filter on arcs rather than a polygon union.
 */

/** Tint strength for land no power is measured on. */
const NO_DATA_ALPHA = 0.32;

export const TEX_W = 2048;
export const TEX_H = 1024;

/** Picking raster resolution. Lower is fine - it only resolves which polygon. */
const PICK_W = 1024;
const PICK_H = 512;

function equirect(width: number, height: number): GeoProjection {
  // Maps lon -180..180 to x 0..width and lat 90..-90 to y 0..height, which is
  // exactly the layout three.js SphereGeometry's default UVs expect.
  return geoEquirectangular()
    .translate([width / 2, height / 2])
    .scale(width / (2 * Math.PI));
}

/** 45-degree hatch used to mark interpolated or carried-forward values. */
function makeHatch(): CanvasPattern {
  const size = 8;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(13,13,13,0.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-size, size);
  g.lineTo(size, -size);
  g.moveTo(0, size * 2);
  g.lineTo(size * 2, 0);
  g.stroke();
  return g.createPattern(c, 'repeat')!;
}

export interface PaintInput {
  /**
   * The power a territory belongs to this year. Territories sharing a power
   * are drawn as one region; null means unattributed, so it stands alone.
   */
  ownerOf: (territoryId: string) => string | null;
  /** Fill colour per power; null means "no data". */
  colorFor: (ownerId: string) => string | null;
  /** Tint strength per power, 0..1: weak powers leave the real land showing. */
  alphaFor: (ownerId: string) => number;
  /** True to overlay the estimate hatch on that power's region. */
  hatchFor: (ownerId: string) => boolean;
  /** Power whose whole region is outlined, if any. */
  highlight?: string | null;
  /** Wash over unattributed land; 0 leaves it untouched. Default: a faint dark wash. */
  noDataAlpha?: number;
  /** False to fill only, without the border and coast lines (for effects that draw them themselves). */
  lines?: boolean;
}

/** Properties of a historical border polygon - see scripts/build-borders.mjs. */
export interface StateInfo {
  /** Name: "British Raj". */
  n: string;
  /** Controller: "United Kingdom of Great Britain and Ireland". */
  r: string;
  /** Larger state it is part of: "Holy Roman Empire". */
  p: string;
  /** Power-index entity of the controller, if known. */
  i: string | null;
  /** Modern country the polygon's own name matches, if any. */
  m: string | null;
}

type AnyGeometry = CountryGeometry;

/**
 * One set of polygons the painter can draw and pick: today's countries, or a
 * historical border snapshot.
 */
/**
 * d3 reads a ring's winding as which side is inside. A few historical
 * polygons come out of simplification wound backwards, and would then cover
 * the whole globe except their own land; flip any that claim over a hemisphere.
 */
function rewind(geometry: GeoJSON.Geometry | null): void {
  if (!geometry || (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon')) return;
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polys) {
    if (geoArea({ type: 'Polygon', coordinates: rings }) > 2 * Math.PI) for (const r of rings) r.reverse();
  }
}

/** The pick pixel first, then the ring around it. */
const NEIGHBOURS = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

class Layer {
  readonly object: GeometryCollection;
  readonly geometries: AnyGeometry[];
  readonly features: GeoJSON.Feature[];
  readonly pickIds: string[] = [];
  readonly pickData: Uint16Array;
  readonly byId = new Map<string, GeoJSON.GeoJsonProperties>();
  /**
   * Merged shapes, keyed by owner plus member list. Rule changes are rare from
   * one year to the next, so dragging the slider almost always hits the cache.
   */
  readonly regionCache = new Map<string, GeoJSON.MultiPolygon>();
  borderCache: { signature: string; lines: GeoJSON.MultiLineString } | null = null;

  constructor(readonly topology: Topology, objectName: string) {
    this.object = topology.objects[objectName] as GeometryCollection;
    this.geometries = this.object.geometries as AnyGeometry[];
    this.features = (feature(topology, this.object) as GeoJSON.FeatureCollection).features;
    for (const f of this.features) rewind(f.geometry);
    for (const f of this.features) this.byId.set(String(f.id), f.properties);
    this.pickData = this.buildPickRaster();
  }

  /**
   * Which polygon covers each pixel: fixed for a layer, so built once. Only the
   * colours on top of it depend on the year.
   */
  private buildPickRaster(): Uint16Array {
    const c = document.createElement('canvas');
    c.width = PICK_W;
    c.height = PICK_H;
    const g = c.getContext('2d', { alpha: false, willReadFrequently: true })!;
    const p = geoPath(equirect(PICK_W, PICK_H), g);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, PICK_W, PICK_H);
    this.features.forEach((f, i) => {
      this.pickIds.push(String(f.id));
      // Encode index+1 into the colour channels; 0 stays reserved for ocean.
      const v = i + 1;
      g.fillStyle = `rgb(${v & 255},${(v >> 8) & 255},0)`;
      g.beginPath();
      p(f.geometry as never);
      g.fill();
    });
    const { data } = g.getImageData(0, 0, PICK_W, PICK_H);
    const out = new Uint16Array(PICK_W * PICK_H);
    for (let i = 0; i < out.length; i++) {
      const v = data[i * 4] | (data[i * 4 + 1] << 8);
      out[i] = v === 0 ? 0xffff : v - 1;
    }
    return out;
  }

  /**
   * The polygon under a coordinate. The raster only proposes candidates:
   * canvas fills are antialiased, so an edge pixel can blend two ids into an
   * unrelated third. Each candidate from the pixel and its neighbours is
   * checked against its real shape.
   */
  at(lon: number, lat: number): string | null {
    const x = Math.floor(((lon + 180) / 360) * PICK_W);
    const y = Math.floor(((90 - lat) / 180) * PICK_H);
    if (x < 0 || y < 0 || x >= PICK_W || y >= PICK_H) return null;
    const seen = new Set<number>();
    for (const [dx, dy] of NEIGHBOURS) {
      const px = (x + dx + PICK_W) % PICK_W;
      const py = Math.min(PICK_H - 1, Math.max(0, y + dy));
      const v = this.pickData[py * PICK_W + px];
      if (v === 0xffff || v >= this.features.length || seen.has(v)) continue;
      seen.add(v);
      if (geoContains(this.features[v] as never, [lon, lat])) return this.pickIds[v];
    }
    // Land, but no nearby candidate holds the point: a sliver of a state
    // thinner than a pick pixel. Test every shape (a few hundred; rare).
    if (!seen.size) return null;
    const i = this.features.findIndex((f) => geoContains(f as never, [lon, lat]));
    return i < 0 ? null : this.pickIds[i];
  }
}

interface Region {
  key: string;
  owner: string | null;
  shape: GeoJSON.MultiPolygon;
}

export class SurfacePainter {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly path: GeoPath;
  private readonly hatch: CanvasPattern;

  /** Today's countries: for lookups that are about modern places. */
  private readonly modern: Layer;
  /** What is drawn and picked: a historical snapshot, or today's countries. */
  private current: Layer;

  /** Today's countries, as features. */
  readonly features: CountryFeature[];

  constructor(topology: WorldTopology) {
    this.modern = new Layer(topology as unknown as Topology, 'countries');
    this.current = this.modern;
    this.features = this.modern.features as unknown as CountryFeature[];
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_W;
    this.canvas.height = TEX_H;
    // Transparent: this is a tint over the real Earth, not the whole surface.
    this.ctx = this.canvas.getContext('2d', { alpha: true })!;
    this.path = geoPath(equirect(TEX_W, TEX_H), this.ctx);
    this.hatch = makeHatch();
  }

  /** The border snapshot's year being drawn (null: today's countries). */
  snapshot: number | null = null;

  /** Draw and pick a historical border snapshot from now on. */
  setBorders(topology: Topology, year: number | null = null): void {
    this.current = new Layer(topology, 'states');
    this.snapshot = year;
  }

  /** Polygon id under a coordinate in what is drawn, or null over ocean. */
  territoryAt(lon: number, lat: number): string | null {
    return this.current.at(lon, lat);
  }

  /** Today's country under a coordinate: "born in today's Italy". */
  modernAt(lon: number, lat: number): string | null {
    return this.modern.at(lon, lat);
  }

  /** The historical state behind a drawn polygon id; null while today's countries are drawn. */
  stateInfo(id: string): StateInfo | null {
    if (this.current === this.modern) return null;
    return (this.current.byId.get(id) as StateInfo | undefined) ?? null;
  }

  /** The merged outline of some of the drawn polygons (for effects drawn over a paint). */
  shapeOf(ids: string[]): GeoJSON.MultiPolygon {
    const set = new Set(ids);
    return this.regionShape('\u0001shape', this.current.geometries.filter((g) => set.has(String(g.id))));
  }

  private lastBorders: GeoJSON.MultiLineString | null = null;

  /** Draw the last paint's borders and coastlines again, over anything drawn on top of it since. */
  restrokeBorders(width = 1.2, alpha = 0.42): void {
    if (!this.lastBorders) return;
    this.ctx.save();
    this.ctx.lineWidth = width;
    this.ctx.strokeStyle = `rgba(255,240,230,${alpha})`;
    this.ctx.beginPath();
    this.path(this.lastBorders);
    this.ctx.stroke();
    this.ctx.restore();
  }

  /** Trace a shape onto the surface's own canvas as the current path. */
  trace(shape: GeoJSON.MultiPolygon): void {
    this.ctx.beginPath();
    this.path(shape);
  }

  /** Ids of every polygon currently drawn. */
  regionIds(): string[] {
    return this.current.pickIds;
  }

  paint(input: PaintInput): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, TEX_W, TEX_H);

    // Group territories into this year's regions. Unattributed ground keys on
    // its own id so it keeps its own outline instead of fusing with neighbours.
    const keyOf = new Map<string, string>();
    const members = new Map<string, { owner: string | null; geoms: CountryGeometry[] }>();
    for (const g of this.current.geometries) {
      const id = String(g.id);
      const owner = input.ownerOf(id);
      const key = owner ?? `\u0000${id}`;
      keyOf.set(id, key);
      let group = members.get(key);
      if (!group) members.set(key, (group = { owner, geoms: [] }));
      group.geoms.push(g);
    }

    const regions: Region[] = [];
    for (const [key, { owner, geoms }] of members) {
      regions.push({ key, owner, shape: this.regionShape(key, geoms) });
    }

    // Fill each region as one shape. Filling the members separately would
    // leave faint antialiasing seams along the borders that were dissolved.
    for (const r of regions) {
      const color = r.owner ? input.colorFor(r.owner) : null;
      ctx.beginPath();
      this.path(r.shape);
      // Unmeasured ground gets a faint dark wash, so it is not mistaken for a
      // weak power - both would otherwise show as untinted land.
      ctx.globalAlpha = color && r.owner ? input.alphaFor(r.owner) : (input.noDataAlpha ?? NO_DATA_ALPHA);
      ctx.fillStyle = color ?? NO_DATA;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (color && r.owner && input.hatchFor(r.owner)) {
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = this.hatch;
        ctx.fillRect(0, 0, TEX_W, TEX_H);
        ctx.restore();
      }
    }

    // Hairlines between different powers, plus coastlines (an arc with one
    // side only). They keep adjacent regions on similar ramp steps legible -
    // the 2px-surface-gap rule, adapted to a map where fills must touch.
    // Pale lines read on satellite imagery, where dark ones vanish into forest.
    if (input.lines === false) return;
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,240,230,0.42)';
    ctx.beginPath();
    this.lastBorders = this.borders(keyOf);
    this.path(this.lastBorders);
    ctx.stroke();

    if (input.highlight) {
      const r = regions.find((x) => x.owner === input.highlight);
      if (r) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = HIGHLIGHT;
        ctx.beginPath();
        this.path(r.shape);
        ctx.stroke();
      }
    }
  }

  private regionShape(key: string, geoms: CountryGeometry[]): GeoJSON.MultiPolygon {
    const layer = this.current;
    const cacheKey = `${key}|${geoms.map((g) => g.id).join(',')}`;
    let shape = layer.regionCache.get(cacheKey);
    if (!shape) {
      shape = merge(layer.topology as never, geoms) as GeoJSON.MultiPolygon;
      rewind(shape);
      layer.regionCache.set(cacheKey, shape);
    }
    return shape;
  }

  private borders(keyOf: Map<string, string>): GeoJSON.MultiLineString {
    const layer = this.current;
    const signature = layer.geometries.map((g) => keyOf.get(String(g.id))).join('|');
    if (layer.borderCache?.signature !== signature) {
      const lines = mesh(
        layer.topology as never,
        layer.object as never,
        (a, b) => a === b || keyOf.get(String(a.id)) !== keyOf.get(String(b.id))
      ) as GeoJSON.MultiLineString;
      layer.borderCache = { signature, lines };
    }
    return layer.borderCache.lines;
  }

  /** Legend swatches for the ramp, low to high. */
  static legendStops(n = 7): string[] {
    return Array.from({ length: n }, (_, i) => sequential(i / (n - 1)));
  }
}
