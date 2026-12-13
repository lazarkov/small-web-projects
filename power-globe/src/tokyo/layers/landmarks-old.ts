import type { CityContext, CityLayer } from '../types';

import { Kit, makeMats, nearestOn, type Mats, type XZ } from './old-kit';
import { CIRCUIT, CIRCUIT_TOP, HONMARU, NISHI_FRONT, RESERVED_SITES, SITES, buildCastle, buildTemples, buildWatchtowers, type Outlines } from './old-sites';

/**
 * Edo and the old city's landmarks: Edo Castle from Ōta Dōkan's earthen
 * fortress (1457) to the Tokugawa castle - its fan-battered stone walls,
 * white turrets, gates, palaces and the great keep (1607/1638, burned in
 * 1657, its stone base left) - then the Meiji palace (1888-1945) and today's
 * (1968); Sensō-ji, Zōjō-ji, Nihonbashi, Ueno, Kanda Myōjin, Yushima Seidō
 * and Edo's fire watchtowers. Everything is baked into one mesh per material
 * at init; the year is one uniform, so setYear costs nothing.
 */

interface LandData {
  parks?: { name?: string; ring: [number, number][] }[];
  rivers?: { name?: string; width?: number; line: [number, number][] }[];
}

export function landmarksOld(): CityLayer {
  let mats: Mats | null = null;
  let ctx: CityContext;
  let meireki = -1;
  let burnT0 = 0;
  let clock = 0;

  return {
    id: 'landmarks-old',
    async init(c: CityContext) {
      ctx = c;
      mats = makeMats();
      const xz = (pts: [number, number][]): XZ[] => pts.map(([lon, lat]) => c.toXZ(lon, lat));
      const land = await c.data<LandData>('land.json');
      // The castle's walls stand on the moats' edges: the palace grounds' outlines from the land data if it has them
      const parks = land?.parks ?? [];
      const circuits: [XZ[], number][] = [];
      for (const [name, top] of CIRCUIT_TOP) {
        const found = parks.filter((p) => p.name === name && p.ring.length > 12).sort((a, b) => b.ring.length - a.ring.length)[0];
        if (found) circuits.push([clean(xz(found.ring)), top]);
      }
      const outlines: Outlines = {
        honmaru: xz(HONMARU),
        circuits: circuits.length ? circuits : [[xz(CIRCUIT), CIRCUIT_TOP[0][1]]],
        nishiFront: circuits.length ? [] : xz(NISHI_FRONT),
        nihonbashiHeading: 20,
      };
      // Nihonbashi spans its river: square the bridge to the river's line if the land layer's data has it
      const at = c.toXZ(SITES.nihonbashi[0], SITES.nihonbashi[1]);
      let best: { heading: number; dist: number } | null = null;
      for (const r of land?.rivers ?? []) {
        if (!r.line || r.line.length < 2) continue;
        const n = nearestOn(xz(r.line), at, false);
        if (!best || n.dist < best.dist) best = n;
      }
      if (best && best.dist < 12) outlines.nihonbashiHeading = best.heading + 90;

      const kit = new Kit();
      buildCastle(kit, outlines, c.lite);
      buildTemples(kit, outlines);
      if (!c.lite) buildWatchtowers(kit);
      if (import.meta.env.DEV) console.info(`tokyo: landmarks-old ${kit.verts} vertices`);
      for (const m of kit.build(mats, !c.lite)) c.root.add(m);
    },
    setYear(year: number) {
      if (!mats) return;
      mats.shared.uYear.value = year;
      // the Meireki moment only plays while the year sits at the fire
      if (year < 1656.9 || year > 1657.6) {
        meireki = -1;
        mats.shared.uMeireki.value = 0;
      }
    },
    update(t: number) {
      clock = t;
      if (!mats) return;
      const n = ctx.night();
      mats.mats.glow.emissiveIntensity = n * 1.3;
      mats.mats.lantern.emissiveIntensity = 0.05 + n * 0.9;
      // temples are floodlit at night
      mats.mats.lacquer.emissiveIntensity = n * 0.3;
      if (meireki >= 0) {
        // the keep catches a few seconds into the fire, then burns down to its base
        const u = Math.max(0, Math.min(1, (t - burnT0 - 3) / 7));
        mats.shared.uMeireki.value = u;
        meireki = u;
      }
    },
    moment(id: string) {
      if (id === 'meireki-fire') {
        meireki = 0;
        burnT0 = clock;
      }
      // the moments layer plays the fire itself
      return false;
    },
    dispose() {
      if (!mats) return;
      for (const m of Object.values(mats.mats)) {
        m.map?.dispose();
        m.dispose();
      }
      mats.depth.dispose();
    },
  };
}

/** Drop repeated points (and a closing copy of the first). */
function clean(r: XZ[]): XZ[] {
  const out: XZ[] = [];
  for (const p of r) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3) out.push(p);
  }
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.3) out.pop();
  return out;
}

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export const RESERVED: [number, number, number, number, number | null][] = RESERVED_SITES;
