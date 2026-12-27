import { ringArea } from './util';

/**
 * The district as scripts/build-map.mjs writes it (public/data/shibuya.json), decoded into metres.
 * Frame: 1 unit = 1 m, x east, z south, y up, origin at the Scramble Crossing.
 */

export const BK = { generic: 0, house: 1, station: 2, shrine: 3, commercial: 4, tower: 5, school: 6 } as const;
export const RC = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5, service: 6, foot: 7, steps: 8 } as const;
export const AK = { park: 0, forest: 1, water: 2, parking: 3, rail: 4, pitch: 5, shrine: 6, construction: 7 } as const;

/** What an enterable building is. Public ones you just walk into; staff in the others challenge you. */
export const ENTRY = {
  konbini: 0, shop: 1, department: 2, cafe: 3, restaurant: 4, library: 5, station: 6, hotel: 7, office: 8,
  shrine: 9, karaoke: 10, arcade: 11, museum: 12,
} as const;
export const ENTRY_PUBLIC: readonly boolean[] = [true, true, true, true, true, true, true, false, false, true, true, true, true];
export const ENTRY_NAMES = ['KONBINI', 'SHOP', 'DEPARTMENT STORE', 'CAFE', 'RESTAURANT', 'LIBRARY', 'STATION', 'HOTEL', 'OFFICE', 'SHRINE', 'KARAOKE', 'GAME CENTER', 'MUSEUM'];

/** A door into a building: (x, z) on the footprint edge in metres, `angle` the outward normal (radians, atan2(z, x)). */
export interface Entry { type: number; x: number; z: number; angle: number; name: string; public: boolean; }

/** Street furniture, one point each (shibuya.json `props`: flat [kind, x dm, z dm, angle centi-degrees] ...). */
export const PROP = {
  signal: 0, vending: 1, bench: 2, lamp: 3, pole: 4, busStop: 5, bikes: 6, postbox: 7, phone: 8, bin: 9,
  sign: 10, hydrant: 11, crossing: 12, bollard: 13,
} as const;
export interface Prop { kind: number; x: number; z: number; angle: number; }

export interface Building {
  ring: Float32Array; h: number; kind: number; name?: string; cx: number; cz: number;
  /** OSM building:colour / roof:colour (hex) when mapped, and building:levels. */
  color?: string; roofColor?: string; levels?: number;
  /** Underside height (m) of a building that spans a street: a deck or mall over the road. */
  minH?: number;
  /** Courtyards: inner rings open to the sky. */
  holes?: Float32Array[];
  entry?: Entry;
  /** Centre outside the playable rectangle: drawn dimmed as scenery, never entered. */
  out?: boolean;
}
export interface Road { v: number[]; w: number; cls: number; oneway: number; elevated: boolean; name?: string; }
export interface Area { ring: Float32Array; kind: number; name?: string; }
export interface Line { pts: Float32Array; w: number; elevated: boolean; name?: string; }
export interface Poi { kind: string; x: number; z: number; name: string; }
export interface District { name: string; x: number; z: number; }
/** Where a street crosses the border of the playable rectangle: a road-closed barricade. (nx, nz) points out. */
export interface Gate { x: number; z: number; nx: number; nz: number; w: number; cls: number; }
/** The city around the district, drawn dimmed outside the border; nothing in it is playable. */
export interface Scenery {
  buildings: { ring: Float32Array; h: number; cx: number; cz: number }[];
  roads: { pts: Float32Array; w: number; cls: number }[];
  rail: Float32Array[];
}

export interface CityMap {
  extent: [number, number, number, number];
  buildings: Building[];
  verts: Float32Array;
  roads: Road[];
  areas: Area[];
  rivers: Line[];
  rail: Line[];
  platforms: Float32Array[];
  trees: Float32Array;
  pois: Poi[];
  districts: District[];
  props: Prop[];
  gates: Gate[];
  scenery: Scenery;
}

const ring = (a: number[]) => Float32Array.from(a, (v) => v / 10);

export async function loadMap(url: string, onProgress?: (f: number) => void): Promise<CityMap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`map ${res.status}`);
  const total = +(res.headers.get('content-length') ?? 0);
  let text: string;
  if (total && res.body && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onProgress(Math.min(1, got / total));
    }
    const all = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    text = new TextDecoder().decode(all);
  } else text = await res.text();
  const j = JSON.parse(text);
  return tidy({
    extent: j.extent,
    buildings: j.buildings.map((b: { p: number[]; h: number; k: number; n?: string; c?: string; rc?: string; l?: number; mh?: number; ho?: number[][]; e?: [number, number, number, number, string] }) => {
      const r = ring(b.p);
      let cx = 0, cz = 0;
      for (let i = 0; i < r.length; i += 2) { cx += r[i]; cz += r[i + 1]; }
      const n = r.length / 2;
      const out: Building = { out: !!(b as { o?: number }).o, ring: r, h: b.h / 10, kind: b.k, name: b.n, cx: cx / n, cz: cz / n, color: b.c, roofColor: b.rc, levels: b.l, minH: b.mh ? b.mh / 10 : undefined, holes: b.ho?.map(ring) };
      // e: [entry type, door x dm, door z dm, outward angle centi-degrees, name]
      if (b.e) out.entry = { type: b.e[0], x: b.e[1] / 10, z: b.e[2] / 10, angle: (b.e[3] / 100) * (Math.PI / 180), name: b.e[4] ?? '', public: ENTRY_PUBLIC[b.e[0]] ?? true };
      return out;
    }),
    verts: ring(j.verts),
    roads: j.roads.map((r: { v: number[]; w: number; c: number; o?: number; e?: number; n?: string }) => ({
      v: r.v, w: r.w / 10, cls: r.c, oneway: r.o ?? 0, elevated: !!r.e, name: r.n,
    })),
    areas: j.areas.map((a: { p: number[]; k: number; n?: string }) => ({ ring: ring(a.p), kind: a.k, name: a.n })),
    rivers: j.rivers.map((r: { p: number[]; w: number }) => ({ pts: ring(r.p), w: r.w / 10, elevated: false })),
    rail: j.rail.map((r: { p: number[]; e?: number; n?: string }) => ({ pts: ring(r.p), w: 4, elevated: !!r.e, name: r.n })),
    platforms: j.platforms.map(ring),
    trees: ring(j.trees),
    pois: j.pois.map((p: { k: string; x: number; z: number; n: string }) => ({ kind: p.k, x: p.x, z: p.z, name: p.n })),
    districts: j.districts.map((d: { n: string; x: number; z: number }) => ({ name: d.n, x: d.x, z: d.z })),
    props: decodeProps(j.props ?? []),
    gates: decodeGates(j.gates ?? []),
    scenery: {
      buildings: (j.scenery?.b ?? []).map((b: { p: number[]; h: number }) => {
        const r = ring(b.p);
        let cx = 0, cz = 0;
        for (let i = 0; i < r.length; i += 2) { cx += r[i]; cz += r[i + 1]; }
        return { ring: r, h: b.h / 10, cx: cx / (r.length / 2), cz: cz / (r.length / 2) };
      }),
      roads: (j.scenery?.r ?? []).map((r: { p: number[]; w: number; c: number }) => ({ pts: ring(r.p), w: r.w / 10, cls: r.c })),
      rail: (j.scenery?.rl ?? []).map(ring),
    },
  });
}

/** Towers above this are squashed toward it: the camera sits ~80-100 m up, so anything taller is cut off. */
const TALL = 30, MAX_H = 44;
export const squash = (h: number) => (h <= TALL ? h : Math.min(MAX_H, TALL + (h - TALL) * 0.3));

/**
 * A lifted building small and thin enough to be a bridge or a deck: the ground under it stays open.
 * Bigger ones (the station over Meiji-dori, towers on stilts) are solid except where a street runs
 * under them, so you only pass through them along a road, like an underpass.
 */
export const isBridge = (b: Building) => !!b.minH && b.minH > 2.5 && Math.abs(ringArea(b.ring)) <= 600 && b.h - b.minH <= 12;

/**
 * Makes the city play the way it looks: towers are squashed under the camera's cut height so their
 * roofs, signs and lights stay on screen instead of being sliced off into dark caps.
 */
function tidy(m: CityMap): CityMap {
  for (const b of m.buildings) {
    if (b.minH) b.minH = squash(b.minH);
    b.h = squash(b.h);
  }
  for (const b of m.scenery.buildings) b.h = squash(b.h);
  return m;
}

/** Roads cars use: everything but footpaths, steps and the elevated expressway. */
export const drivable = (r: Road) => r.cls <= RC.service && !r.elevated;

/** gates: flat [x dm, z dm, side (0 east, 1 west, 2 south, 3 north), width dm, road class] ... */
function decodeGates(f: number[]): Gate[] {
  const N = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const out: Gate[] = [];
  for (let i = 0; i + 4 < f.length; i += 5) {
    const [nx, nz] = N[f[i + 2]] ?? [1, 0];
    out.push({ x: f[i] / 10, z: f[i + 1] / 10, nx, nz, w: f[i + 3] / 10, cls: f[i + 4] });
  }
  return out;
}

function decodeProps(f: number[]): Prop[] {
  const out: Prop[] = [];
  for (let i = 0; i + 3 < f.length; i += 4) out.push({ kind: f[i], x: f[i + 1] / 10, z: f[i + 2] / 10, angle: (f[i + 3] / 100) * (Math.PI / 180) });
  return out;
}
