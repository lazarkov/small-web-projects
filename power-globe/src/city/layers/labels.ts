import { Vector3 } from 'three';

import { t } from '../../i18n';
import type { LabelPlace, LabelRiver } from '../config';
import { groundAt } from '../ground';
import type { CityContext, CityLayer } from '../types';

/**
 * Names on the city: wards, districts, landmarks and rivers. Each appears
 * from its year (fading in), shows only while the camera is close enough for
 * its kind, and the more important names win where two would overlap (a
 * simple greedy pass over screen boxes each frame). Rivers are named where
 * they pass nearest the middle of the view.
 *
 * Names come from the city's districts.json and land.json's rivers,
 * completed by CityConfig.labels (places, rivers while land.json has none,
 * landmark heights, the major landmarks, canals' years).
 */

type Kind = 'ward' | 'district' | 'landmark' | 'river';

type Place = LabelPlace;
type River = LabelRiver;


/** Camera distance (scene units, 10 m) within which each kind is named. */
const RANGE: Record<Kind, number> = { ward: 7000, river: 4500, district: 2400, landmark: 1500 };
const MAJOR_RANGE = 6000;
const PRIORITY: Record<Kind, number> = { landmark: 0, ward: 1, district: 2, river: 3 };
const FADE_YEARS = 3;
/** What covers the stage (the side panels, the card, the controls, the slider). */
const COVERS = '.panel-left, #detail:not([hidden]), #story:not([hidden]), .timeline, .tokyo-ctl, .tokyo-mini, .topbar > *, .year-hero, #m-card:not([hidden])';

interface Label {
  el: HTMLElement;
  kind: Kind;
  at: Vector3;
  from: number;
  to: number;
  range: number;
  prio: number;
  w: number;
  h: number;
  shown: boolean;
  river?: Vector3[];
  /** For each river point: the year its ground was reclaimed from the bay (named only from then). */
  dry?: number[];
  /** No point of it on land yet. */
  wet?: boolean;
}

function inRing(x: number, y: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function labels(): CityLayer {
  let ctx: CityContext;
  let host: HTMLElement;
  const list: Label[] = [];
  let year = Number.NaN;
  const v = new Vector3();
  const look = new Vector3();
  let frame = 0;
  let blocked: number[][] = [];
  /** Before the timeline begins: names there from the first year are not faded in. */
  let START = -Infinity;

  function add(name: string, kind: Kind, at: Vector3, from: number, to: number, range: number, river?: Vector3[]): void {
    const el = document.createElement('div');
    el.className = `tokyo-name tokyo-name-${kind}`;
    el.textContent = name;
    host.append(el);
    list.push({ el, kind, at, from, to, range, prio: PRIORITY[kind] - (range === MAJOR_RANGE ? 1 : 0), w: 0, h: 0, shown: false, river });
  }

  return {
    id: 'labels',
    async init(c) {
      ctx = c;
      const stageHost = c.renderer.domElement.parentElement?.parentElement?.querySelector('.tokyo-labels') ?? document.querySelector('.tokyo-labels');
      host = document.createElement('div');
      host.className = 'tokyo-names';
      (stageHost ?? document.body).append(host);

      const [districts, land, reclaim] = await Promise.all([
        c.data<Place[]>('districts.json'),
        c.data<{ rivers?: { name?: string; line: [number, number][] }[] }>('land.json'),
        c.data<{ year: number; ring: [number, number][] }[]>('reclaim.json'),
      ]);
      const reclaimed = Array.isArray(reclaim) ? reclaim : [];
      // The file's places, completed by the built-in list (its end dates, e.g. Edo Castle becoming the Imperial Palace, and any names the file lacks).
      const key = (p: Place) => `${p.kind}|${p.name}`;
      const cfg = c.city.labels ?? {};
      START = c.city.panel.first;
      const PLACES = cfg.places ?? [];
      const HEIGHTS = cfg.heights ?? {};
      const MAJOR = cfg.major ?? null;
      const RIVER_FROM = cfg.riverFrom ?? [];
      const mine = new Map(PLACES.map((p) => [key(p), p]));
      const file = Array.isArray(districts) ? districts : [];
      const seen = new Set(file.map(key));
      const places = [...file.map((p) => ({ ...mine.get(key(p)), ...p, to: p.to ?? mine.get(key(p))?.to })), ...PLACES.filter((p) => !seen.has(key(p)))];
      for (const p of places) {
        const [x, z] = c.toXZ(p.lon, p.lat);
        const h = (p.h ?? HEIGHTS[p.name] ?? 0) / 10;
        const major = p.kind === 'landmark' && (p.major ?? (MAJOR?.test(p.name) ?? false));
        add(t(p.name), p.kind, new Vector3(x, h + 3 + groundAt(x, z), z), p.from ?? -Infinity, p.to ?? Infinity, major ? MAJOR_RANGE : RANGE[p.kind] ?? RANGE.district);
      }
      // Rivers: one label per name (OSM splits rivers into many ways), on its longest piece... and all its points.
      const byName = new Map<string, { pts: [number, number][]; from?: number }>();
      const rivers: River[] = land?.rivers?.length ? (land.rivers.filter((r) => r.name) as River[]) : (cfg.rivers ?? []);
      for (const r of rivers) {
        const e = byName.get(r.name) ?? { pts: [], from: r.from };
        e.pts.push(...r.line);
        byName.set(r.name, e);
      }
      for (const [name, r] of byName) {
        const pts = r.pts.map(([lon, lat]) => {
          const [x, z] = c.toXZ(lon, lat);
          return new Vector3(x, 1 + groundAt(x, z), z);
        });
        if (pts.length < 2) continue;
        const from = r.from ?? RIVER_FROM.find(([re]) => re.test(name))?.[1] ?? -Infinity;
        add(t(name), 'river', pts[Math.floor(pts.length / 2)].clone(), from, Infinity, RANGE.river, pts);
        list[list.length - 1].dry = r.pts.map(([lon, lat]) => {
          let y = -Infinity;
          for (const q of reclaimed) if (q.year > y && inRing(lon, lat, q.ring)) y = q.year;
          return y;
        });
      }
      list.sort((a, b) => a.prio - b.prio);
    },

    setYear(y) {
      year = y;
    },

    update() {
      if (!host || !list.length) return;
      const cam = ctx.camera;
      if (Number.isNaN(year)) year = ctx.year();
      const canvas = ctx.renderer.domElement;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (!W || !canvas.classList.contains('is-on')) return;
      // Where the view looks on the ground: rivers are named nearest it.
      frame++;
      if (frame % 10 === 1) {
        cam.getWorldDirection(look);
        const k = look.y < -0.05 ? -cam.position.y / look.y : 3000;
        look.multiplyScalar(k).add(cam.position);
        for (const l of list) {
          if (!l.river) continue;
          let best: Vector3 | null = null;
          let bd = Infinity;
          for (let i = 0; i < l.river.length; i++) {
            const p = l.river[i];
            if (l.dry && l.dry[i] > year) continue;
            const d = (p.x - look.x) ** 2 + (p.z - look.z) ** 2;
            if (d < bd) {
              bd = d;
              best = p;
            }
          }
          l.wet = !best;
          if (best) l.at.copy(best);
        }
      }
      // The site's panels and controls over the stage: names keep out from under them.
      if (frame % 30 === 1) {
        blocked = [];
        const top = canvas.getBoundingClientRect();
        for (const el of document.querySelectorAll<HTMLElement>(COVERS)) {
          const r = el.getBoundingClientRect();
          if (r.width && r.height && getComputedStyle(el).visibility !== 'hidden') blocked.push([r.left - top.left, r.top - top.top, r.right - top.left, r.bottom - top.top]);
        }
      }
      const taken: number[][] = blocked.slice();
      for (const l of list) {
        let on = year >= l.from && year < l.to && !l.wet;
        const dist = on ? cam.position.distanceTo(l.at) : Infinity;
        on = on && dist < l.range;
        let sx = 0;
        let sy = 0;
        if (on) {
          v.copy(l.at).project(cam);
          on = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
          sx = ((v.x + 1) / 2) * W;
          sy = ((1 - v.y) / 2) * H;
        }
        if (on) {
          if (!l.w) {
            l.w = l.el.offsetWidth || l.el.textContent!.length * 7 + 14;
            l.h = l.el.offsetHeight || 20;
          }
          // Centred on its point (a landmark's sits just above it).
          const x0 = sx - l.w / 2;
          const y0 = l.kind === 'landmark' ? sy - l.h - 6 : sy - l.h / 2;
          const box = [x0 - 3, y0 - 2, x0 + l.w + 3, y0 + l.h + 2];
          on = !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
          if (on) {
            taken.push(box);
            l.el.style.transform = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px)`;
            // New names fade in over their first years; far ones dim toward the edge of their range.
            const fresh = l.from <= START ? 1 : Math.min(1, (year - l.from) / FADE_YEARS + 0.15);
            const near = Math.min(1, (1 - dist / l.range) * 4);
            l.el.style.opacity = Math.max(0, Math.min(fresh, near)).toFixed(2);
          }
        }
        if (on !== l.shown) {
          l.shown = on;
          l.el.classList.toggle('is-on', on);
          if (!on) l.el.style.opacity = '';
        }
      }
    },

    dispose() {
      host?.remove();
    },
  };
}
