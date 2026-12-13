import { Color, Group, Mesh, MeshStandardMaterial, Plane, Vector3, type BufferGeometry, type Points, type PointsMaterial } from 'three';

import type { CityContext, CityLayer } from '../types';
import { craneParts, lights, materials, SHARED, smooth, type MatSet } from './modern-kit';
import { frame, RESERVED_MODERN, type ModelDef, type PartDef } from './modern-sites';
import { skytree, tokyoTower } from './modern-towers';
import { budokan, diet, rokumeikan, ryounkaku, tokyoStation, wako } from './modern-early';
import { bigSight, fujiTv, stadiums, tmg, yoyogi } from './modern-late';
import { rainbowBridge } from './modern-bridge';

/**
 * Modern Tokyo's landmarks, modelled at their true places and sizes: Tokyo
 * Station's red-brick Marunouchi building (1914; its domes burned in 1945,
 * restored in 2012), the Ginza Wakō clock tower, the National Diet, the
 * Asakusa Ryōunkaku (1890-1923) and the Rokumeikan, Tokyo Tower, the 1964
 * Olympic halls at Yoyogi and the Budokan, the Metropolitan Government's twin
 * towers, Fuji TV and Big Sight on the bay, the Rainbow Bridge, the Skytree
 * and the National Stadiums of 1958 and 2019.
 *
 * Each landmark is a few merged meshes per part; a part rises through its
 * construction years (a clipping plane climbs with the year - cranes ride on
 * top), falls when it is destroyed or demolished, and lights up at night.
 * Moment 'skytree-2012': the Skytree's first light-up.
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export const RESERVED: [number, number, number, number, number | null][] = RESERVED_MODERN;

const SCALE = 0.1;
const BEACON = new Color(0xff2a14);

interface PartState {
  def: PartDef;
  group: Group;
  mats: MatSet;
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

function fracOf(p: PartDef, year: number): number | null {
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

export function landmarksModern(): CityLayer {
  let ctx: CityContext;
  const sites: SiteState[] = [];
  let year = Number.NaN;
  let show: { t0: number } | null = null;
  let clock = 0;
  let craneMat: MeshStandardMaterial;

  function buildSite(def: ModelDef, crane: { mast: BufferGeometry; head: BufferGeometry }): void {
    const [x, z] = ctx.toXZ(def.site.lon, def.site.lat);
    const g = new Group();
    g.name = def.id;
    g.position.set(x, 0, z);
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
            const top = (f as number) >= 0.999 ? 1e5 : (p.def.y0 + (p.def.y1 - p.def.y0) * (f as number)) * SCALE;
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
        const sky = p.def.tag === 'skytree' && show;
        if (!sky) for (const [m, c, k] of p.mats.glow) m.emissive.copy(c).multiplyScalar(k * n);
        for (const l of p.mats.lamps) l.color.setScalar(0.55 + 2.2 * n);
        if (p.beacons) p.beacons.material.opacity = (0.35 + 0.65 * n) * (0.25 + 0.75 * (blink > 0.5 ? 1 : 0.15));
        for (const g of p.glowPts) g.p.material.opacity = Math.max(g.day, n);
      }
  }

  /** The Skytree's first light-up: a white sweep climbs the tower, then it glows Iki blue and Miyabi purple by turns. */
  function lightUp(t: number): void {
    const s = sites.find((x) => x.id === 'skytree');
    const p = s?.parts.find((x) => x.def.tag === 'skytree');
    if (!p || !show) return;
    const e = t - show.t0;
    const sw = p.mats.sweep;
    const level = Math.max(0.85, ctx.night());
    const IKI = new Color(0x7cc4ff), MIYABI = new Color(0xb37cff);
    if (e < 6) {
      const u = smooth(e / 6);
      if (sw) {
        sw.uSweep.value = -20 + 680 * u;
        sw.uSweepK.value = 3.2;
        sw.uSweepCol.value.set(0xffffff);
      }
      for (const [m, , k] of p.mats.glow) m.emissive.copy(IKI).multiplyScalar(k * level * 1.2);
    } else if (e < 20) {
      if (sw) {
        sw.uSweep.value = 1e5;
        sw.uSweepK.value = 0;
      }
      const phase = Math.floor((e - 6) / 2.2) % 2;
      const pulse = 0.85 + 0.35 * Math.sin((e - 6) * 6);
      const c = phase ? MIYABI : IKI;
      for (const [m, , k] of p.mats.glow) m.emissive.copy(c).multiplyScalar(k * level * 1.3 * pulse);
      for (const l of p.mats.lamps) l.color.setScalar(2.4 + Math.sin(e * 9) * 0.6);
    } else {
      if (sw) {
        sw.uSweep.value = 1e5;
        sw.uSweepK.value = 0;
      }
      show = null;
    }
  }

  return {
    id: 'landmarks-modern',
    init(c: CityContext) {
      ctx = c;
      c.renderer.localClippingEnabled = true;
      craneMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
      const crane = craneParts(c.lite);
      const defs: ModelDef[] = [
        tokyoStation(c.lite, frame),
        wako(c.lite),
        diet(c.lite),
        ryounkaku(c.lite),
        rokumeikan(c.lite),
        tokyoTower(c.lite),
        yoyogi(c.lite, frame),
        budokan(c.lite),
        tmg(c.lite, frame),
        fujiTv(c.lite, frame),
        rainbowBridge(c.lite, frame),
        bigSight(c.lite, frame),
        skytree(c.lite, frame),
        stadiums(c.lite),
      ];
      for (const d of defs) {
        try {
          buildSite(d, crane);
        } catch (e) {
          console.error(`landmarks-modern: ${d.id} failed`, e);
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
      if (show) lightUp(t);
    },
    moment(id: string) {
      if (id !== 'skytree-2012') return false;
      show = { t0: clock };
      return true;
    },
    dispose() {
      for (const s of sites) s.group.removeFromParent();
      sites.length = 0;
    },
  };
}
