import { Color, Group, Mesh, MeshStandardMaterial, Plane, Vector3, type BufferGeometry, type Points, type PointsMaterial } from 'three';

import type { CityContext, CityLayer } from '../types';
import { craneParts, lights, materials, SHARED, smooth, type MatSet } from './modern-kit';
import { frame, type ModelDef, type PartDef, type SiteSpec } from './modern-sites';

/**
 * The modelled-landmarks layer, generic over a city's models: each ModelDef
 * (modern-sites.ts) stands at its site; each of its parts rises through its
 * construction years (a clipping plane climbs with the year, tower cranes
 * ride on top), falls when it is destroyed or demolished (the plane sinks),
 * and lights up at night (floodlit paint and stone, lit windows, lamps,
 * blinking aviation beacons). setYear only moves planes and toggles
 * visibility; the geometry is built once in init.
 *
 * A city makes one with its own models (src/cities/tokyo/landmarks-modern.ts):
 *
 *   landmarksLayer({ id: 'landmarks-modern', models: (lite, frame) => [tokyoTower(lite), skytree(lite, frame)],
 *     moments: { 'skytree-2012': { site: 'skytree', tag: 'skytree', play: lightUp } } })
 *
 * A moment hook plays on one part (found by site id and optional tag) for as
 * long as `play` returns true; while it plays the part's night glow is left
 * to it.
 */

export type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];

/** What a moment hook can touch: the part's materials (glow, lamps, sweep uniforms). */
export interface LandmarkPart {
  def: PartDef;
  mats: MatSet;
  group: Group;
}

export interface LandmarkMoment {
  /** The ModelDef id the moment plays on. */
  site: string;
  /** The part's tag (default: the site's first part). */
  tag?: string;
  /** Each frame from the moment's start: e seconds in, night 0..1. Return false when done. */
  play(part: LandmarkPart, e: number, night: number): boolean;
}

export interface LandmarksOptions {
  /** The layer id (also its root group's name - the moments' sway finds it by a 'landmarks' prefix). Default 'landmarks'. */
  id?: string;
  /** The city's models, made once in init (lite: phones). `frame` gives a site's model-frame metres for a [lon, lat]. */
  models(lite: boolean, frame: Frame): ModelDef[];
  /** Moment ids this layer acts out. */
  moments?: Record<string, LandmarkMoment>;
  /** Ground height in metres under a site (default 0: the sites stand on the datum). */
  groundAt?(lon: number, lat: number): number;
}

const SCALE = 0.1;
const BEACON = new Color(0xff2a14);

interface PartState extends LandmarkPart {
  planes: Plane[];
  beacons: Points<BufferGeometry, PointsMaterial> | null;
  glowPts: { p: Points<BufferGeometry, PointsMaterial>; day: number }[];
  cranes: { mast: Mesh; head: Mesh; ride: boolean }[];
  /** World x axis of the site and its origin's projection (for 'x2' cuts). */
  ax: Vector3;
  ao: number;
  shown: boolean;
  frac: number;
}

interface SiteState {
  id: string;
  group: Group;
  parts: PartState[];
}

/** How built a part is in a year, 0..1 (null: not there). */
export function fracOf(p: PartDef, year: number): number | null {
  if (p.curve) {
    const h = p.curve(year);
    if (h === null) return null;
    return h === Number.POSITIVE_INFINITY ? 1 : Math.max(0.001, Math.min(1, (h - p.y0) / (p.y1 - p.y0)));
  }
  let best = -1;
  for (const [b0, b1, g0, g1] of p.life ?? []) {
    if (year < b0) continue;
    let f: number;
    if (year < b1) f = smooth((year - b0) / (b1 - b0));
    else if (year < g0) f = 1;
    else if (year < g1) f = 1 - (year - g0) / (g1 - g0);
    else f = -1;
    best = Math.max(best, f);
  }
  return best <= 0.002 ? null : best;
}

export function landmarksLayer(opts: LandmarksOptions): CityLayer {
  const id = opts.id ?? 'landmarks';
  let ctx: CityContext;
  const sites: SiteState[] = [];
  let year = Number.NaN;
  let show: { t0: number; m: LandmarkMoment; part: PartState | null } | null = null;
  let clock = 0;
  let craneMat: MeshStandardMaterial;

  function buildSite(def: ModelDef, crane: { mast: BufferGeometry; head: BufferGeometry }): void {
    const [x, z] = ctx.toXZ(def.site.lon, def.site.lat);
    const g = new Group();
    g.name = def.id;
    g.position.set(x, (opts.groundAt?.(def.site.lon, def.site.lat) ?? 0) / 10, z);
    g.rotation.y = (-def.site.heading * Math.PI) / 180;
    g.scale.setScalar(SCALE);
    g.visible = false;
    ctx.root.add(g);
    const ax = new Vector3(1, 0, 0).applyQuaternion(g.quaternion);
    const site: SiteState = { id: def.id, group: g, parts: [] };
    for (const p of def.parts) {
      const planes = p.cut === 'x2' ? [new Plane(), new Plane()] : [new Plane(new Vector3(0, -1, 0), 1e5)];
      const mats = materials(planes, p.opts);
      if (p.cut === 'x2') for (const m of mats.all) m.clipIntersection = true;
      const pg = p.kit.build(mats.record, !ctx.lite);
      pg.visible = false;
      g.add(pg);
      let beacons: PartState['beacons'] = null;
      if (p.beacons?.length) {
        beacons = lights(p.beacons, BEACON, ctx.lite ? 5 : 7, false, planes);
        if (p.cut === 'x2') beacons.material.clipIntersection = true;
        pg.add(beacons);
      }
      const glowPts = (p.glowPts ?? []).map((gp) => {
        const pts = lights(gp.pts, gp.color, gp.size * (ctx.lite ? 0.8 : 1), false, planes);
        if (p.cut === 'x2') pts.material.clipIntersection = true;
        pg.add(pts);
        return { p: pts, day: gp.day ?? 0 };
      });
      const cranes = (p.cranes ?? []).map((c) => {
        const mast = new Mesh(crane.mast, craneMat), head = new Mesh(crane.head, craneMat);
        mast.position.set(c.x, 0, c.z);
        head.position.set(c.x, 0, c.z);
        head.rotation.y = c.ry;
        mast.visible = head.visible = false;
        mast.castShadow = head.castShadow = !ctx.lite;
        g.add(mast, head);
        return { mast, head, ride: !!c.ride };
      });
      site.parts.push({ def: p, group: pg, mats, planes, beacons, glowPts, cranes, ax, ao: ax.dot(g.position), shown: false, frac: 0 });
    }
    sites.push(site);
  }

  function applyYear(y: number): void {
    for (const s of sites) {
      let any = false;
      const gy = s.group.position.y;
      for (const p of s.parts) {
        const f = fracOf(p.def, y);
        const on = f !== null;
        p.group.visible = on;
        p.shown = on;
        p.frac = f ?? 0;
        if (on) {
          any = true;
          if (p.def.cut === 'x2') {
            const x0 = p.def.x0 ?? -100, x1 = p.def.x1 ?? 100;
            const mid = (x0 + x1) / 2;
            const ff = (f as number) >= 0.999 ? 2 : (f as number);
            const a = (x0 + (mid - x0) * ff * 1.02) * SCALE, b = (x1 - (x1 - mid) * ff * 1.02) * SCALE;
            // Keep x < a, or x > b (clipIntersection: hidden only where both cut).
            p.planes[0].normal.copy(p.ax).negate();
            p.planes[0].constant = a + p.ao;
            p.planes[1].normal.copy(p.ax);
            p.planes[1].constant = -(b + p.ao);
          } else {
            const top = (f as number) >= 0.999 ? 1e5 : (p.def.y0 + (p.def.y1 - p.def.y0) * (f as number)) * SCALE + gy;
            p.planes[0].constant = top;
          }
        }
        const building = on && (f as number) < 0.985;
        const topM = p.def.y0 + (p.def.y1 - p.def.y0) * (f ?? 0);
        for (const c of p.cranes) {
          c.mast.visible = c.head.visible = building;
          if (!building) continue;
          const top = Math.max(18, topM + 9);
          if (c.ride) {
            c.mast.position.y = Math.max(0, top - 34);
            c.mast.scale.set(1, Math.min(34, top), 1);
          } else {
            c.mast.position.y = 0;
            c.mast.scale.set(1, top, 1);
          }
          c.head.position.y = top;
        }
      }
      s.group.visible = any;
    }
  }

  /** The night's lights: floodlit steel and stone, lit windows (shader), lamps and beacons. */
  function applyNight(n: number, t: number): void {
    SHARED.uNight.value = n;
    const blink = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 0.75);
    for (const s of sites)
      for (const p of s.parts) {
        if (!p.shown) continue;
        const playing = show !== null && show.part === p;
        if (!playing) for (const [m, c, k] of p.mats.glow) m.emissive.copy(c).multiplyScalar(k * n);
        for (const l of p.mats.lamps) l.color.setScalar(0.55 + 2.2 * n);
        if (p.beacons) p.beacons.material.opacity = (0.35 + 0.65 * n) * (0.25 + 0.75 * (blink > 0.5 ? 1 : 0.15));
        for (const g of p.glowPts) g.p.material.opacity = Math.max(g.day, n);
      }
  }

  function findPart(m: LandmarkMoment): PartState | null {
    const s = sites.find((x) => x.id === m.site);
    if (!s) return null;
    return (m.tag ? s.parts.find((x) => x.def.tag === m.tag) : s.parts[0]) ?? null;
  }

  return {
    id,
    init(c: CityContext) {
      ctx = c;
      c.renderer.localClippingEnabled = true;
      craneMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
      const crane = craneParts(c.lite);
      let defs: ModelDef[] = [];
      try {
        defs = opts.models(c.lite, frame);
      } catch (e) {
        console.error(`${id}: models failed`, e);
      }
      for (const d of defs) {
        try {
          buildSite(d, crane);
        } catch (e) {
          console.error(`${id}: ${d.id} failed`, e);
        }
      }
      const y = c.year();
      if (!Number.isNaN(y)) applyYear(y);
    },
    setYear(y: number) {
      if (y === year) return;
      year = y;
      applyYear(y);
    },
    update(t: number) {
      clock = t;
      const n = ctx.night();
      applyNight(n, t);
      if (show) {
        if (!show.part || !show.m.play(show.part, t - show.t0, n)) show = null;
      }
    },
    moment(mid: string) {
      const m = opts.moments?.[mid];
      if (!m) return false;
      show = { t0: clock, m, part: findPart(m) };
      return true;
    },
    dispose() {
      for (const s of sites) s.group.removeFromParent();
      sites.length = 0;
    },
  };
}
