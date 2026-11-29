import { geoEquirectangular, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';
import type { GeometryCollection, Polygon, MultiPolygon } from 'topojson-specification';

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

  /** Lookup raster: territory index per pixel, 0xffff for ocean. */
  private readonly pickData: Uint16Array;
  private readonly pickIds: string[] = [];

  readonly features: CountryFeature[];
  private readonly object: GeometryCollection<CountryFeature['properties']>;
  private readonly geometries: CountryGeometry[];

  /**
   * Merged shapes, keyed by owner plus member list. Rule changes are rare from
   * one year to the next, so dragging the slider almost always hits the cache.
   */
  private readonly regionCache = new Map<string, GeoJSON.MultiPolygon>();
  private borderCache: { signature: string; lines: GeoJSON.MultiLineString } | null = null;

  constructor(private readonly topology: WorldTopology) {
    this.object = topology.objects.countries;
    this.geometries = this.object.geometries as CountryGeometry[];
    this.features = (feature(topology, this.object) as GeoJSON.FeatureCollection)
      .features as unknown as CountryFeature[];
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_W;
    this.canvas.height = TEX_H;
    // Transparent: this is a tint over the real Earth, not the whole surface.
    this.ctx = this.canvas.getContext('2d', { alpha: true })!;
    this.path = geoPath(equirect(TEX_W, TEX_H), this.ctx);
    this.hatch = makeHatch();
    this.pickData = this.buildPickRaster();
  }

  /**
   * The picking raster never changes: which polygon covers a given lon/lat is
   * fixed geography. Only the colours on top of it depend on the year.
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
      this.pickIds.push(f.id);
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

  /** Territory id at a geographic coordinate, or null over ocean. */
  territoryAt(lon: number, lat: number): string | null {
    const x = Math.floor(((lon + 180) / 360) * PICK_W);
    const y = Math.floor(((90 - lat) / 180) * PICK_H);
    if (x < 0 || y < 0 || x >= PICK_W || y >= PICK_H) return null;
    const v = this.pickData[y * PICK_W + x];
    return v === 0xffff ? null : this.pickIds[v];
  }

  paint(input: PaintInput): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, TEX_W, TEX_H);

    // Group territories into this year's regions. Unattributed ground keys on
    // its own id so it keeps its own outline instead of fusing with neighbours.
    const keyOf = new Map<string, string>();
    const members = new Map<string, { owner: string | null; geoms: CountryGeometry[] }>();
    for (const g of this.geometries) {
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
      ctx.globalAlpha = color && r.owner ? input.alphaFor(r.owner) : NO_DATA_ALPHA;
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
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,240,230,0.42)';
    ctx.beginPath();
    this.path(this.borders(keyOf));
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
    const cacheKey = `${key}|${geoms.map((g) => g.id).join(',')}`;
    let shape = this.regionCache.get(cacheKey);
    if (!shape) {
      shape = merge(this.topology, geoms) as GeoJSON.MultiPolygon;
      this.regionCache.set(cacheKey, shape);
    }
    return shape;
  }

  private borders(keyOf: Map<string, string>): GeoJSON.MultiLineString {
    const signature = this.geometries.map((g) => keyOf.get(String(g.id))).join('|');
    if (this.borderCache?.signature !== signature) {
      const lines = mesh(
        this.topology,
        this.object,
        (a, b) => a === b || keyOf.get(String(a.id)) !== keyOf.get(String(b.id))
      ) as GeoJSON.MultiLineString;
      this.borderCache = { signature, lines };
    }
    return this.borderCache.lines;
  }

  /** Legend swatches for the ramp, low to high. */
  static legendStops(n = 7): string[] {
    return Array.from({ length: n }, (_, i) => sequential(i / (n - 1)));
  }
}
