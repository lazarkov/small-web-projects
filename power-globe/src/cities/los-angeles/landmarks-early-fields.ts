import { Vector3 } from 'three';

import type { Reserved } from '../../city/config';
import { groundAt } from '../../city/ground';
import type { Kit } from '../../city/layers/old-kit';
import type { CityContext } from '../../city/types';

/**
 * The pueblo's farmland round the town (about 1790-1890): the vineyards and
 * orchards - Jean-Louis Vignes' El Aliso by the river, William Wolfskill's
 * east of Alameda Street, the vineyards along Main and San Pedro Streets
 * south of the town, those of the Paredon Blanco across the river - in rows
 * of vines inside their adobe walls; and the zanjas, the open irrigation
 * ditches that carried the river's water to them: the Zanja Madre (1781)
 * from the river below the Elysian hills past the Plaza and south along
 * Alameda Street, and its branches (piped or filled in by 1904). The
 * vineyards are subdivided between the 1870s and the 1880s; their ground is
 * held from the ordinary city until then (FIELDS_RESERVED), so that the
 * town's houses come after them. Places approximate, after Ord's survey
 * (1849) and the bird's-eye views of 1857-1877.
 */

type LL = [number, number];

interface Field {
  ring: LL[];
  from: number;
  to: number;
  /** Row bearing, degrees from east (map), and the gap between rows, metres. */
  angle: number;
  gap: number;
  /** Orchard (trees in rows) rather than vines. */
  orchard?: boolean;
}

const FIELDS: Field[] = [
  // El Aliso (Vignes, 1833): between Alameda Street and the river, Aliso to First.
  { ring: [[-118.2372, 34.0558], [-118.2318, 34.0566], [-118.2296, 34.0496], [-118.2352, 34.0478]], from: 1833, to: 1879, angle: 36, gap: 3.6 },
  // Wolfskill's vineyard and orange grove (1838, the first commercial grove 1841): east of Alameda, Third to Sixth.
  { ring: [[-118.2448, 34.0446], [-118.2382, 34.0462], [-118.2356, 34.0392], [-118.2424, 34.0366]], from: 1838, to: 1886, angle: 36, gap: 6, orchard: true },
  // Vineyards south of the town along Main and San Pedro Streets.
  { ring: [[-118.2512, 34.0438], [-118.2452, 34.0418], [-118.2444, 34.0318], [-118.2556, 34.0336]], from: 1820, to: 1884, angle: 36, gap: 3.6 },
  // The southwest: vineyards and gardens toward Figueroa (Ord's 35-acre lots).
  { ring: [[-118.2652, 34.0418], [-118.2574, 34.0444], [-118.2598, 34.034], [-118.2682, 34.0358]], from: 1850, to: 1888, angle: -54, gap: 3.6 },
  // The Paredon Blanco across the river (Boyle Heights' bluff, Andrew Boyle's vineyard, 1858).
  { ring: [[-118.2268, 34.0498], [-118.2196, 34.0478], [-118.2204, 34.0402], [-118.2274, 34.0414]], from: 1845, to: 1885, angle: 0, gap: 3.6 },
  // Gardens and vines north of the Plaza along the river (Sonoratown's huertas).
  { ring: [[-118.2348, 34.0698], [-118.2296, 34.0688], [-118.2304, 34.0628], [-118.2352, 34.0638]], from: 1800, to: 1884, angle: 90, gap: 4.5 },
];

/** The zanjas: [line, from, to]. */
const ZANJAS: [LL[], number, number][] = [
  // The Zanja Madre: from the river's toma below the Elysian hills, south past the Plaza's east side, down Alameda.
  [[[-118.2286, 34.0796], [-118.2316, 34.0742], [-118.2338, 34.0702], [-118.2352, 34.0658], [-118.2364, 34.0612], [-118.2368, 34.0566], [-118.2372, 34.0522], [-118.2384, 34.0468], [-118.2398, 34.0412], [-118.2414, 34.0336], [-118.2432, 34.0256]], 1781.8, 1904],
  // A branch east to El Aliso and the river.
  [[[-118.2368, 34.054], [-118.2334, 34.0526], [-118.2304, 34.0504]], 1834, 1890],
  // Zanja No. 3, southwest along Main and toward Figueroa.
  [[[-118.2384, 34.0468], [-118.2428, 34.0446], [-118.2472, 34.0418], [-118.2516, 34.039], [-118.2562, 34.0362], [-118.2608, 34.0346]], 1810, 1900],
  // Across the river to the Paredon Blanco.
  [[[-118.2286, 34.0796], [-118.2262, 34.0702], [-118.2246, 34.0596], [-118.2236, 34.0496], [-118.2232, 34.0412]], 1850, 1895],
];

const centre = (r: LL[]): LL => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const KX = 92_200, KZ = 110_950; // metres per degree at 34.05 N

/** The fields' ground, kept from the ordinary city until they are subdivided: [lon, lat, radius m, from, to]. */
export const FIELDS_RESERVED: Reserved[] = FIELDS.map((f) => {
  const [lon, lat] = centre(f.ring);
  const r = Math.max(...f.ring.map(([a, b]) => Math.hypot((a - lon) * KX, (b - lat) * KZ)));
  return [lon, lat, r * 0.92, -1000, f.to];
});

/** Points of a ring in local metres around (lon0, lat0): x east, z south. */
const local = (r: LL[], lon0: number, lat0: number): [number, number][] => r.map(([a, b]) => [(a - lon0) * KX, -(b - lat0) * KZ]);

/** Where the line through p along d crosses the ring: parameter values, sorted. */
function cuts(ring: [number, number][], px: number, pz: number, dx: number, dz: number): number[] {
  const out: number[] = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const ex = bx - ax, ez = bz - az;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - px) * ez - (az - pz) * ex) / den;
    const s = ((ax - px) * dz - (az - pz) * dx) / den;
    if (s >= 0 && s <= 1) out.push(t);
  }
  return out.sort((a, b) => a - b);
}

export function buildFields(kit: Kit, c: CityContext): void {
  const lite = c.lite;
  for (const f of FIELDS) {
    const [lon0, lat0] = centre(f.ring);
    const [x0, z0] = c.toXZ(lon0, lat0);
    const y0 = groundAt(x0, z0);
    kit.place(x0, y0, z0, 0);
    kit.piece({ from: f.from + 3, to: f.to, rise: 3, fall: 1.5 }, y0);
    const ring = local(f.ring, lon0, lat0);
    // Rows across the field: direction d (map angle from east; scene z is south), stepping along n.
    const a = (f.angle * Math.PI) / 180;
    const dx = Math.cos(a), dz = -Math.sin(a);
    const nx = -dz, nz = dx;
    const span = Math.max(...ring.map(([x, z]) => Math.abs(x * nx + z * nz))) + 2;
    const gap = f.gap * (lite ? 2 : 1);
    for (let s = -span; s <= span; s += gap) {
      const px = nx * s, pz = nz * s;
      const t = cuts(ring, px, pz, dx, dz);
      for (let k = 0; k + 1 < t.length; k += 2) {
        const t0 = t[k] + 3, t1 = t[k + 1] - 3;
        if (t1 - t0 < 4) continue;
        if (f.orchard) {
          // Orange and walnut trees, about 6 m apart.
          for (let u = t0; u <= t1; u += lite ? 12 : 6) kit.cyl('earth', 0x3f5a2c, 1.6, 2.3, 3.2, px + dx * u, 0.6, pz + dz * u, 6);
        } else {
          kit.beam('earth', 0x5f7436, new Vector3(px + dx * t0, 0.6, pz + dz * t0), new Vector3(px + dx * t1, 0.6, pz + dz * t1), 1.1, 1.2);
        }
      }
    }
    // The adobe wall (or willow hedge) round the field.
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], [bx, bz] = ring[i];
      kit.beam('plaster', 0xc4ae8c, new Vector3(ax, 0.8, az), new Vector3(bx, 0.8, bz), 0.7, 1.6);
    }
  }
  // The zanjas: an earth bank with the water in it.
  for (const [line, from, to] of ZANJAS) {
    const [lon0, lat0] = line[0];
    const [x0, z0] = c.toXZ(lon0, lat0);
    const y0 = groundAt(x0, z0);
    kit.place(x0, y0, z0, 0);
    kit.piece({ from, to, rise: 1, fall: 1 }, y0);
    const pts = local(line, lon0, lat0);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const ga = groundAt(x0 + ax / 10, z0 + az / 10) * 10 - y0 * 10, gb = groundAt(x0 + bx / 10, z0 + bz / 10) * 10 - y0 * 10;
      kit.beam('earth', 0x7a6a50, new Vector3(ax, ga + 0.08, az), new Vector3(bx, gb + 0.08, bz), 4, 0.16);
      kit.beam('metal', 0x5a7c88, new Vector3(ax, ga + 0.12, az), new Vector3(bx, gb + 0.12, bz), 1.8, 0.16);
    }
  }
}
