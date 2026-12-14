import type { CityContext, CityLayer } from '../../city/types';

import { nearestOn, type Kit, type XZ } from '../../city/layers/old-kit';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import { CIRCUIT, CIRCUIT_TOP, HONMARU, NISHI_FRONT, RESERVED_SITES, SITES, buildCastle, buildTemples, buildWatchtowers, type Outlines } from './old-sites';

/**
 * Edo and the old city's landmarks: Edo Castle from Ōta Dōkan's earthen
 * fortress (1457) to the Tokugawa castle - its fan-battered stone walls,
 * white turrets, gates, palaces and the great keep (1607/1638, burned in
 * 1657, its stone base left) - then the Meiji palace (1888-1945) and today's
 * (1968); Sensō-ji, Zōjō-ji, Nihonbashi, Ueno, Kanda Myōjin, Yushima Seidō
 * and Edo's fire watchtowers. Baked by the generic old-landmarks layer
 * (src/city/layers/landmarks-old.ts): one mesh per material, the year one
 * uniform, so setYear costs nothing.
 */

interface LandData {
  parks?: { name?: string; ring: [number, number][] }[];
  rivers?: { name?: string; width?: number; line: [number, number][] }[];
}

export function landmarksOld(): CityLayer {
  return oldLandmarksLayer({
    id: 'landmarks-old',
    async build(kit: Kit, c: CityContext) {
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

      buildCastle(kit, outlines, c.lite);
      buildTemples(kit, outlines);
      if (!c.lite) buildWatchtowers(kit);
    },
    // The keep and the honmaru palace burn down a few seconds into the Meireki fire (the moments layer plays the fire).
    burn: { moment: 'meireki-fire', window: [1656.9, 1657.6], delay: 3, duration: 7 },
  });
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
