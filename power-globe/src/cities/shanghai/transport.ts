import type { CityTransport } from '../../city/config';
import type { RailLine, RunwayEra } from '../../city/layers/transport-data';

/**
 * Shanghai's transport hooks for the generic transport layer:
 * - lines gone from today's map: the Woosung Road (1876-77, China's first
 *   railway) and the tram network (1908-1975: Nanjing Road, the Bund and
 *   Hongkou to Yangshupu, the ring road on the old wall, Avenue Joffre);
 * - the ships: junks and sampans on the Huangpu for centuries, steamers from
 *   the 1850s, cargo ships, then container ships on the Yangtze to
 *   Waigaoqiao (1990s) and the Huangpu's ferries and tour boats;
 * - airports: Hongqiao (1921; its second runway 2010) and Pudong (1999; four
 *   parallel runways by 2015).
 */

type LL = [number, number];
const tram = (name: string, opened: number, line: LL[], closed = 1975): RailLine => ({ name, kind: 'tram', opened, closed, line, color: '#2f5f3a', elevated: false });

const HISTORIC: RailLine[] = [
  { name: 'Woosung Road', kind: 'mainline', opened: 1876.5, closed: 1877.8, line: [[121.48, 31.2534], [121.481, 31.2719], [121.483, 31.3019], [121.486, 31.3319], [121.489, 31.3619], [121.4915, 31.3799]], color: '#5a5a5a', elevated: false },
  tram('Nanjing Road tram', 1908.2, [[121.4858, 31.2425], [121.48, 31.2412], [121.472, 31.2384], [121.466, 31.2371], [121.4589, 31.2337], [121.4504, 31.2294], [121.4416, 31.2251]], 1963),
  tram('The Bund and Hongkou tram', 1908.3, [[121.485, 31.2335], [121.4858, 31.2425], [121.4848, 31.2465], [121.488, 31.2528], [121.5006, 31.2565], [121.5156, 31.2606], [121.5307, 31.2646], [121.5457, 31.2696]]),
  tram('Ring road tram (the old wall)', 1913, Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [121.4903 + Math.cos(a) * 0.0088, 31.2265 + Math.sin(a) * 0.0072] as LL;
  })),
  tram('Avenue Joffre tram', 1908.5, [[121.481, 31.2315], [121.4695, 31.2264], [121.4574, 31.2214], [121.4474, 31.2174], [121.4354, 31.2124]]),
  tram('Sichuan Road tram', 1912, [[121.4795, 31.2418], [121.4803, 31.2465], [121.4795, 31.2539], [121.477, 31.2639]]),
];

// Hongqiao: the airfield of 1921 (a grass strip), the concrete runway of the 1960s, the second runway (2010).
const HQ: RunwayEra[] = [
  { from: 1921, to: 1963, arrive: [[121.3359, 31.1904], [121.3349, 31.2024]], depart: [[121.3359, 31.1904], [121.3349, 31.2024]], width: 3 },
  { from: 1963, to: 1e4, arrive: [[121.3379, 31.1824], [121.3346, 31.2134]], depart: [[121.3379, 31.1824], [121.3346, 31.2134]], width: 5 },
];
const HQ_EXTRA = [{ a: [121.322, 31.1845] as LL, b: [121.319, 31.2155] as LL, width: 5, from: 2010.2 }];
// Pudong: runway 1 (1999), 2 (2005), 3 (2008), 4 (2015) - parallel, about 170 degrees.
const PVG: RunwayEra[] = [{ from: 1999.7, to: 1e4, arrive: [[121.7932, 31.1686], [121.8012, 31.1336]], depart: [[121.7932, 31.1686], [121.8012, 31.1336]], width: 6 }];
const PVG_EXTRA = [
  { a: [121.8212, 31.1676] as LL, b: [121.8293, 31.1327] as LL, width: 6, from: 2005.2 },
  { a: [121.7792, 31.1636] as LL, b: [121.7862, 31.1326] as LL, width: 6, from: 2008.2 },
  { a: [121.8353, 31.1607] as LL, b: [121.8423, 31.1287] as LL, width: 6, from: 2015.2 },
];

/** The Yangtze's shipping lanes, from the sea to the Huangpu's mouth at Wusong and to Waigaoqiao's terminals. */
const LANES: LL[][] = [
  [[121.9458, 31.4321], [121.7957, 31.422], [121.6557, 31.4021], [121.5457, 31.3971], [121.5006, 31.392]],
  [[121.9458, 31.4021], [121.7756, 31.387], [121.6557, 31.3701], [121.6158, 31.3621]],
];
/** The Huangpu from Wusong to the Bund and on upriver: the river route boats follow. */
const HUANGPU: LL[] = [
  [121.5006, 31.392], [121.5076, 31.362], [121.5307, 31.3321], [121.5557, 31.3021], [121.5608, 31.2871], [121.5457, 31.2701], [121.5257, 31.2601], [121.5056, 31.252],
  [121.4925, 31.2475], [121.489, 31.24], [121.491, 31.228], [121.4956, 31.214], [121.4905, 31.202], [121.4805, 31.192], [121.4655, 31.1819], [121.4504, 31.1669], [121.4454, 31.1419], [121.4454, 31.1019],
];
const SUZHOU: LL[] = [[121.486, 31.2463], [121.4755, 31.2464], [121.4654, 31.2444], [121.4554, 31.2457], [121.4454, 31.2494], [121.4354, 31.2484], [121.4254, 31.2433], [121.4103, 31.2393], [121.3954, 31.2263]];
/** Ferries across the Huangpu (the Lujiazui, Dongchang Road and Fuxing Road crossings). */
const FERRIES: LL[][] = [
  [[121.488, 31.2425], [121.494, 31.2435]],
  [[121.491, 31.2345], [121.4971, 31.2355]],
  [[121.494, 31.2225], [121.5001, 31.2235]],
];

export const SHANGHAI_TRANSPORT: CityTransport = {
  historicRail: HISTORIC,
  brickUntil: 1910,
  airports: [
    { name: 'Hongqiao', opened: 1921, runways: HQ, extra: HQ_EXTRA, traffic: [[1921, 0.3], [1950, 0.5], [1964, 1], [1990, 3], [2010, 6]], side: 1 },
    { name: 'Pudong', opened: 1999.75, runways: PVG, extra: PVG_EXTRA, traffic: [[1999.75, 2], [2008, 5], [2015, 8]], side: -1 },
  ],
  lanes: LANES,
  oldLanes: [LANES[0]],
  ferries: FERRIES,
  rivers: [
    { id: 'huangpu', match: /huangpu|黄浦/i, fallback: HUANGPU },
    { id: 'suzhou', match: /suzhou|苏州/i, fallback: SUZHOU },
  ],
  fleet: [
    // Junks and sampans for centuries; fewer after the 1950s.
    { type: 'kaisen', on: 'huangpu', n: 8, from: 1291, to: 1960, speed: 0.5, off: 8, dwell: 20 },
    { type: 'kaisen', on: 'old', n: 4, from: 1291, to: 1940, speed: 0.6, off: 10 },
    { type: 'wasen', on: 'huangpu', n: 6, from: 1291, to: 1975, speed: 0.35, off: 6, dwell: 14 },
    { type: 'wasen', on: 'suzhou', n: 6, from: 1291, to: 1990, speed: 0.3, off: 1.5, dwell: 12 },
    { type: 'steamer', on: 'huangpu', n: 6, from: 1850, to: 1965, speed: 0.9, off: 10, dwell: 30 },
    { type: 'steamer', on: 'lanes', n: 3, from: 1860, to: 1960, speed: 1.0, off: 12 },
    { type: 'cargo', on: 'huangpu', n: 5, from: 1946, to: 2005, speed: 0.8, off: 12, dwell: 30 },
    { type: 'cargo', on: 'lanes', n: 4, from: 1946, to: 1e4, speed: 1.1, off: 14 },
    { type: 'container', on: 'lanes', n: 6, from: 1993, to: 1e4, speed: 1.3, off: 22, dwell: 40 },
    { type: 'ferry', on: 'ferries', n: 3, from: 1911, to: 1e4, speed: 0.5, off: 0.5, dwell: 25 },
    { type: 'waterbus', on: 'huangpu', n: 5, from: 1990, to: 1e4, speed: 0.7, off: 6, dwell: 20 },
  ],
};
