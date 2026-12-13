import { Vector3 } from 'three';

import { t } from '../../i18n';
import type { CityContext, CityLayer } from '../types';

/**
 * Names on the city: wards, districts, landmarks and rivers. Each appears
 * from its year (fading in), shows only while the camera is close enough for
 * its kind, and the more important names win where two would overlap (a
 * simple greedy pass over screen boxes each frame). Rivers are named where
 * they pass nearest the middle of the view.
 */

type Kind = 'ward' | 'district' | 'landmark' | 'river';

interface Place {
  name: string;
  lon: number;
  lat: number;
  from: number;
  to?: number;
  kind: 'ward' | 'district' | 'landmark';
  /** Metres: a tall landmark is named at its top. */
  h?: number;
  /** Landmarks seen from across the city. */
  major?: boolean;
}

interface River {
  name: string;
  line: [number, number][];
  from?: number;
}

/** Until districts.json exists. */
const PLACES: Place[] = [
  { name: 'Edo Castle', lon: 139.7528, lat: 35.6875, from: 1457, to: 1868.8, kind: 'landmark', h: 40, major: true },
  { name: 'Imperial Palace', lon: 139.7528, lat: 35.6852, from: 1868.8, kind: 'landmark', major: true },
  { name: 'Sensō-ji', lon: 139.7967, lat: 35.7148, from: 1457, kind: 'landmark', h: 30 },
  { name: 'Zōjō-ji', lon: 139.7482, lat: 35.6576, from: 1598, kind: 'landmark' },
  { name: 'Kan’ei-ji', lon: 139.7745, lat: 35.7188, from: 1625, kind: 'landmark' },
  { name: 'Ryōunkaku', lon: 139.7942, lat: 35.7139, from: 1890.8, to: 1923.67, kind: 'landmark', h: 52 },
  { name: 'Tokyo Station', lon: 139.7671, lat: 35.6812, from: 1914.9, kind: 'landmark' },
  { name: 'Meiji Shrine', lon: 139.6993, lat: 35.6764, from: 1920.9, kind: 'landmark' },
  { name: 'National Diet', lon: 139.745, lat: 35.6759, from: 1936.9, kind: 'landmark', h: 65 },
  { name: 'Tokyo Tower', lon: 139.7454, lat: 35.6586, from: 1958.9, kind: 'landmark', h: 333, major: true },
  { name: 'National Stadium', lon: 139.7146, lat: 35.678, from: 1958, kind: 'landmark' },
  { name: 'Tokyo Metropolitan Government', lon: 139.6917, lat: 35.6896, from: 1991, kind: 'landmark', h: 243 },
  { name: 'Rainbow Bridge', lon: 139.7635, lat: 35.6366, from: 1993.7, kind: 'landmark', h: 126 },
  { name: 'Tokyo Skytree', lon: 139.8107, lat: 35.7101, from: 2012.2, kind: 'landmark', h: 634, major: true },
  { name: 'Nihonbashi', lon: 139.7745, lat: 35.6838, from: 1603, kind: 'district' },
  { name: 'Kanda', lon: 139.7708, lat: 35.6943, from: 1590, kind: 'district' },
  { name: 'Ginza', lon: 139.7671, lat: 35.6717, from: 1612, kind: 'district' },
  { name: 'Asakusa', lon: 139.7966, lat: 35.7119, from: 1457, kind: 'district' },
  { name: 'Ueno', lon: 139.7745, lat: 35.7128, from: 1625, kind: 'district' },
  { name: 'Shinagawa', lon: 139.7387, lat: 35.6197, from: 1601, kind: 'district' },
  { name: 'Fukagawa', lon: 139.7995, lat: 35.6727, from: 1630, kind: 'district' },
  { name: 'Ryōgoku', lon: 139.7932, lat: 35.6962, from: 1659, kind: 'district' },
  { name: 'Yoshiwara', lon: 139.7948, lat: 35.7233, from: 1657, to: 1958, kind: 'district' },
  { name: 'Tsukiji', lon: 139.7707, lat: 35.6654, from: 1658, kind: 'district' },
  { name: 'Akasaka', lon: 139.7365, lat: 35.6727, from: 1630, kind: 'district' },
  { name: 'Naitō-Shinjuku', lon: 139.7105, lat: 35.6895, from: 1698, to: 1885, kind: 'district' },
  { name: 'Shinjuku', lon: 139.7006, lat: 35.6905, from: 1885, kind: 'district' },
  { name: 'Shibuya', lon: 139.7016, lat: 35.658, from: 1885, kind: 'district' },
  { name: 'Ikebukuro', lon: 139.7109, lat: 35.7295, from: 1903, kind: 'district' },
  { name: 'Marunouchi', lon: 139.7638, lat: 35.6812, from: 1890, kind: 'district' },
  { name: 'Roppongi', lon: 139.7313, lat: 35.6628, from: 1890, kind: 'district' },
  { name: 'Tsukishima', lon: 139.7826, lat: 35.6631, from: 1892, kind: 'district' },
  { name: 'Toyosu', lon: 139.7962, lat: 35.6549, from: 1937, kind: 'district' },
  { name: 'Odaiba', lon: 139.7753, lat: 35.6267, from: 1996, kind: 'district' },
  { name: 'Chiyoda', lon: 139.7536, lat: 35.694, from: 1947.2, kind: 'ward' },
  { name: 'Chūō', lon: 139.772, lat: 35.6706, from: 1947.2, kind: 'ward' },
  { name: 'Minato', lon: 139.7454, lat: 35.6498, from: 1947.2, kind: 'ward' },
  { name: 'Shinjuku', lon: 139.7036, lat: 35.7006, from: 1947.2, kind: 'ward' },
  { name: 'Taitō', lon: 139.7828, lat: 35.7126, from: 1947.2, kind: 'ward' },
  { name: 'Sumida', lon: 139.8105, lat: 35.7107, from: 1947.2, kind: 'ward' },
  { name: 'Kōtō', lon: 139.8174, lat: 35.6595, from: 1947.2, kind: 'ward' },
  { name: 'Shibuya', lon: 139.6936, lat: 35.6629, from: 1947.2, kind: 'ward' },
  { name: 'Shinagawa', lon: 139.7302, lat: 35.6089, from: 1947.2, kind: 'ward' },
  { name: 'Meguro', lon: 139.6982, lat: 35.6337, from: 1947.2, kind: 'ward' },
  { name: 'Ōta', lon: 139.7161, lat: 35.5614, from: 1947.2, kind: 'ward' },
  { name: 'Setagaya', lon: 139.6533, lat: 35.6464, from: 1947.2, kind: 'ward' },
  { name: 'Nakano', lon: 139.6638, lat: 35.7074, from: 1947.2, kind: 'ward' },
  { name: 'Suginami', lon: 139.6366, lat: 35.6995, from: 1947.2, kind: 'ward' },
  { name: 'Toshima', lon: 139.7155, lat: 35.7328, from: 1947.2, kind: 'ward' },
  { name: 'Kita', lon: 139.7337, lat: 35.7528, from: 1947.2, kind: 'ward' },
  { name: 'Arakawa', lon: 139.7834, lat: 35.7361, from: 1947.2, kind: 'ward' },
  { name: 'Itabashi', lon: 139.7095, lat: 35.7512, from: 1947.2, kind: 'ward' },
  { name: 'Nerima', lon: 139.6517, lat: 35.7356, from: 1947.2, kind: 'ward' },
  { name: 'Adachi', lon: 139.8045, lat: 35.7752, from: 1947.2, kind: 'ward' },
  { name: 'Katsushika', lon: 139.8471, lat: 35.7436, from: 1947.2, kind: 'ward' },
  { name: 'Edogawa', lon: 139.8682, lat: 35.7067, from: 1947.2, kind: 'ward' },
  { name: 'Bunkyō', lon: 139.7516, lat: 35.7081, from: 1947.2, kind: 'ward' },
];

/** Until land.json exists. */
const RIVERS: River[] = [
  { name: 'Sumida River', line: [[139.7735, 35.651], [139.7835, 35.669], [139.7892, 35.684], [139.7935, 35.698], [139.7995, 35.712], [139.8005, 35.728], [139.7935, 35.742], [139.7745, 35.752]] },
  { name: 'Arakawa River', from: 1924, line: [[139.8415, 35.645], [139.8475, 35.681], [139.8445, 35.712], [139.8295, 35.748], [139.7895, 35.776], [139.7495, 35.786]] },
  { name: 'Kanda River', line: [[139.7915, 35.6955], [139.7735, 35.6995], [139.7555, 35.7018], [139.7275, 35.7105], [139.7025, 35.7118]] },
  { name: 'Edo River', line: [[139.8995, 35.645], [139.8905, 35.685], [139.8975, 35.725], [139.8935, 35.765]] },
  { name: 'Tama River', line: [[139.7745, 35.53], [139.7195, 35.555], [139.6795, 35.583], [139.6395, 35.615]] },
  { name: 'Meguro River', line: [[139.7395, 35.6115], [139.7195, 35.6255], [139.6965, 35.6415]] },
  { name: 'Nihonbashi River', line: [[139.7875, 35.677], [139.7755, 35.6838], [139.7655, 35.6895], [139.7555, 35.6995]] },
];

/** Tall landmarks in districts.json: named at their tops. */
const HEIGHTS: Record<string, number> = { 'Tokyo Skytree': 634, 'Tokyo Tower': 333, 'Tokyo Metropolitan Government': 243, 'Rainbow Bridge': 126, 'Edo Castle': 40, Ryōunkaku: 52, 'National Diet': 65 };
const MAJOR = /skytree|tokyo tower|imperial palace|edo castle/i;
/** Rivers and canals dug or cut in the city's time (named from then). */
const RIVER_FROM: [RegExp, number][] = [
  [/floodway/i, 1924],
  [/shin-naka/i, 1963],
  [/onagi/i, 1590],
  [/tate river/i, 1659],
  [/nihonbashi river|shiodome|oyoko|sendaibori/i, 1600],
  [/asashio/i, 1900],
];
/** Before the timeline begins: names that are there from the first year, not faded in. */
const START = 1457;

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
      const mine = new Map(PLACES.map((p) => [key(p), p]));
      const file = Array.isArray(districts) ? districts : [];
      const seen = new Set(file.map(key));
      const places = [...file.map((p) => ({ ...mine.get(key(p)), ...p, to: p.to ?? mine.get(key(p))?.to })), ...PLACES.filter((p) => !seen.has(key(p)))];
      for (const p of places) {
        const [x, z] = c.toXZ(p.lon, p.lat);
        const h = (p.h ?? HEIGHTS[p.name] ?? 0) / 10;
        const major = p.kind === 'landmark' && (p.major ?? MAJOR.test(p.name));
        add(t(p.name), p.kind, new Vector3(x, h + 3, z), p.from ?? -Infinity, p.to ?? Infinity, major ? MAJOR_RANGE : RANGE[p.kind] ?? RANGE.district);
      }
      // Rivers: one label per name (OSM splits rivers into many ways), on its longest piece... and all its points.
      const byName = new Map<string, { pts: [number, number][]; from?: number }>();
      const rivers: River[] = land?.rivers?.length ? (land.rivers.filter((r) => r.name) as River[]) : RIVERS;
      for (const r of rivers) {
        const e = byName.get(r.name) ?? { pts: [], from: r.from };
        e.pts.push(...r.line);
        byName.set(r.name, e);
      }
      for (const [name, r] of byName) {
        const pts = r.pts.map(([lon, lat]) => {
          const [x, z] = c.toXZ(lon, lat);
          return new Vector3(x, 1, z);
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
