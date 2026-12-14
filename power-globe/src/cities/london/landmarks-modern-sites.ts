import type { Kit, V } from '../../city/layers/modern-kit';
import { INF, type Life, type SiteSpec } from '../../city/layers/modern-sites';

/**
 * Where London's 20th- and 21st-century landmarks stand - centres and axes
 * from OpenStreetMap's footprints (heading: the compass bearing of each
 * model's local -z axis), and the shared helpers of the modern models.
 */

export const SITES = {
  // Towers
  shard: { lon: -0.086345, lat: 51.504401, heading: 0 },
  gherkin: { lon: -0.080332, lat: 51.514475, heading: 0 },
  canada: { lon: -0.019514, lat: 51.504933, heading: 10 },
  btTower: { lon: -0.138808, lat: 51.521439, heading: 4.5 },
  walkie: { lon: -0.083544, lat: 51.511253, heading: 9.5 },
  leadenhall: { lon: -0.082295, lat: 51.513881, heading: 0 },
  centrePoint: { lon: -0.129736, lat: 51.516187, heading: 163 },
  lloyds: { lon: -0.082451, lat: 51.513015, heading: 22.5 },
  cityHall: { lon: -0.078654, lat: 51.504805, heading: 7 },
  crystalMast: { lon: -0.074911, lat: 51.424171, heading: 21.5 },
  // On the river
  eye: { lon: -0.119676, lat: 51.503341, heading: 7.5 },
  dome: { lon: 0.003204, lat: 51.502936, heading: 0 },
  battersea: { lon: -0.144573, lat: 51.481784, heading: 12.5 },
  bankside: { lon: -0.099395, lat: 51.5074, heading: 4.5 },
  barrier: { lon: 0.03701, lat: 51.49717, heading: 84.5 },
  millBridge: { lon: -0.09851, lat: 51.509765, heading: -87.5 },
  // The Festival of Britain, 1951
  festivalHall: { lon: -0.116776, lat: 51.505793, heading: 304 },
  skylon: { lon: -0.1176, lat: 51.5045, heading: 0 },
  domeDiscovery: { lon: -0.1186, lat: 51.5034, heading: 0 },
  // Stadiums
  wembley: { lon: -0.27959, lat: 51.556, heading: 0 },
  olympic: { lon: -0.016516, lat: 51.538674, heading: 1 },
  orbit: { lon: -0.01301, lat: 51.53829, heading: 0 },
  aquatics: { lon: -0.010586, lat: 51.540152, heading: 164.5 },
  emirates: { lon: -0.108388, lat: 51.555044, heading: 1 },
  tottenham: { lon: -0.06623, lat: 51.604207, heading: 176.5 },
} satisfies Record<string, SiteSpec>;

type Res = [number, number, number, number, number | null];
const r = (s: SiteSpec, m: number, from: number, to: number | null = null): Res => [s.lon, s.lat, m, from, to];

/** Ground the modern landmarks hold, [lon, lat, radius m, from, to (null: still there)]: the city fabric and trees keep clear of it. */
export const RESERVED_MODERN: Res[] = [
  r(SITES.shard, 45, 2008.5),
  r(SITES.gherkin, 32, 2000.5),
  r(SITES.canada, 40, 1988),
  r(SITES.btTower, 26, 1961),
  r(SITES.walkie, 40, 2008.5),
  r(SITES.leadenhall, 36, 2007),
  r(SITES.centrePoint, 26, 1963),
  r(SITES.lloyds, 52, 1978),
  r(SITES.cityHall, 30, 1999.5),
  r(SITES.crystalMast, 30, 1949.5),
  r(SITES.eye, 70, 1998.5),
  r(SITES.dome, 195, 1997),
  r(SITES.battersea, 98, 1929),
  r(SITES.bankside, 92, 1947),
  [-0.09935, 51.50655, 40, 2012, null],
  r(SITES.festivalHall, 48, 1949),
  r(SITES.skylon, 22, 1950.5, 1952.5),
  r(SITES.domeDiscovery, 60, 1950.5, 1952.5),
  r(SITES.wembley, 165, 1922),
  r(SITES.olympic, 155, 2008),
  r(SITES.orbit, 24, 2010.5),
  r(SITES.aquatics, 85, 2008.3),
  r(SITES.emirates, 125, 2004),
  r(SITES.tottenham, 125, 2015.5),
];

/** A part's life: built b0..b1, demolished g0..g1 (default: still standing). */
export const life = (b0: number, b1: number, g0 = INF, g1 = INF): Life[] => [[b0, b1, g0, g1]];

/** An ellipse of n points at height y (semi-axes a along x, b along z). */
export function ellipse(a: number, b: number, y: number, n: number, cx = 0, cz = 0, t0 = 0): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + (i / n) * Math.PI * 2;
    out.push([cx + Math.cos(t) * a, y, cz + Math.sin(t) * b]);
  }
  return out;
}

/** Flat-shaded bands between closed rings of equal length (bottom to top), with an optional lid on the last. */
export function loft(k: Kit, rings: V[][], lid = false): void {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1], n = a.length;
    for (let j = 0; j < n; j++) {
      const j1 = (j + 1) % n;
      k.quad(a[j], a[j1], b[j1], b[j]);
    }
  }
  if (lid) cap(k, rings[rings.length - 1]);
}

/** A fan over a closed ring (its centroid as the hub). */
export function cap(k: Kit, ring: V[]): void {
  const n = ring.length;
  let cx = 0, cy = 0, cz = 0;
  for (const p of ring) {
    cx += p[0] / n;
    cy += p[1] / n;
    cz += p[2] / n;
  }
  for (let j = 0; j < n; j++) k.tri([cx, cy, cz], ring[(j + 1) % n], ring[j]);
}

/** A tube along a polyline: one strut per segment. */
export function tube(k: Kit, pts: V[], w: number, d = w): void {
  for (let i = 0; i < pts.length - 1; i++) k.strut(pts[i], pts[i + 1], w, d);
}

/** The convex hull of [x, z] points (counter-clockwise). */
export function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  up.pop();
  lo.pop();
  return lo.concat(up);
}

/** Points along a quadratic-ish arch: n+1 points from a to b, rising to `rise` above the chord at the middle. */
export function arch(a: V, b: V, rise: number, n: number, lean: [number, number] = [0, 0]): V[] {
  const out: V[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 4 * t * (1 - t);
    out.push([a[0] + (b[0] - a[0]) * t + lean[0] * u, a[1] + (b[1] - a[1]) * t + rise * u, a[2] + (b[2] - a[2]) * t + lean[1] * u]);
  }
  return out;
}
