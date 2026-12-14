import { Kit, type V } from '../../city/layers/modern-kit';
import { INF, type ModelDef, type SiteSpec } from '../../city/layers/modern-sites';
import { SITES } from './sites';

/**
 * The Rainbow Bridge (1993): a white suspension bridge across the mouth of
 * Tokyo's inner harbour, Shibaura to Daiba - 798 m between its anchorages,
 * 580 m main span, towers 126 m - with the Shuto expressway on its upper
 * deck and the Yurikamome and the harbour road on the lower, which loops
 * down to Shibaura pier. Its cables are strung with lamps at night. The
 * approaches follow OpenStreetMap's alignment.
 */

type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];

const WHITE = 0xf1f1ed;
const CONCRETE = 0xbab7af;

const UP_SHIBAURA: [number, number][] = [
  [139.759146, 35.637795], [139.758975, 35.637868], [139.758669, 35.638032], [139.758405, 35.638206], [139.758211, 35.638387],
  [139.758015, 35.638625], [139.757907, 35.638809], [139.757838, 35.638981], [139.757774, 35.639215], [139.757745, 35.639514],
  [139.757739, 35.639736], [139.757728, 35.6413], [139.757717, 35.642983],
];
const UP_DAIBA: [number, number][] = [
  [139.768683, 35.634935], [139.7691, 35.634881], [139.769409, 35.634866], [139.769723, 35.634873], [139.770023, 35.634904],
  [139.770346, 35.63496], [139.770745, 35.63506], [139.771116, 35.635174], [139.771438, 35.635286], [139.773006, 35.635859],
  [139.773439, 35.636006], [139.773936, 35.636157], [139.774429, 35.63628], [139.775009, 35.6364], [139.775497, 35.636477],
  [139.775995, 35.636526], [139.776424, 35.636542], [139.776798, 35.636535], [139.77717, 35.636501], [139.777576, 35.636438],
  [139.777995, 35.636342], [139.778368, 35.636226], [139.778772, 35.636067], [139.779162, 35.635879], [139.779543, 35.635649],
  [139.779868, 35.635412], [139.780229, 35.635093], [139.780405, 35.634906],
];
/** The lower deck west: off the bridge, round the Shibaura loop and north to the pier. */
const LOW_SHIBAURA: [number, number][] = [
  [139.759185, 35.637837], [139.758541, 35.638053], [139.758255, 35.638145], [139.757963, 35.638231], [139.757655, 35.638316],
  [139.757347, 35.638392], [139.756903, 35.638485], [139.756598, 35.638529], [139.756198, 35.638542], [139.755802, 35.638474],
  [139.755539, 35.638382], [139.755295, 35.638245], [139.755097, 35.638086], [139.754877, 35.6378], [139.754762, 35.637485],
  [139.754757, 35.63714], [139.754861, 35.63682], [139.755062, 35.636541], [139.755344, 35.636308], [139.755598, 35.636181],
  [139.755895, 35.636092], [139.756216, 35.636056], [139.75654, 35.636074], [139.756827, 35.636142], [139.7571, 35.636257],
  [139.757351, 35.636423], [139.757608, 35.63669], [139.757734, 35.636904], [139.757833, 35.637207], [139.757864, 35.63751],
  [139.757858, 35.638073], [139.757855, 35.638747], [139.757848, 35.6399],
];
const LOW_DAIBA: [number, number][] = [
  [139.768674, 35.634898], [139.769196, 35.634838], [139.769636, 35.634834], [139.770022, 35.63487], [139.77039, 35.634937],
  [139.770741, 35.635028], [139.771106, 35.635137], [139.771449, 35.635258], [139.77313, 35.63587], [139.773482, 35.635992],
  [139.773868, 35.636102], [139.774253, 35.636174], [139.774652, 35.636208], [139.774986, 35.636218], [139.775304, 35.636196],
  [139.775603, 35.636146], [139.775871, 35.636078], [139.77623, 35.635949], [139.776573, 35.63577], [139.776855, 35.635572],
  [139.7771, 35.635355], [139.777341, 35.635085], [139.778131, 35.634124], [139.778429, 35.633753], [139.778963, 35.6331],
];

export function rainbowBridge(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.rainbow);
  const A = 399, T = 290, TOP = 126, UPPER = 52, LOWER = 42, HZ = 15;

  // Towers, their footings and the anchorages.
  const tw = new Kit();
  for (const sx of [-1, 1]) {
    const x = sx * T;
    tw.use('stone', CONCRETE);
    tw.box(x, -10, 0, 30, 12.5, 52);
    tw.use('paint', WHITE);
    for (const z of [-17.5, 17.5]) {
      tw.box(x, 2.5, z, 9.5, 58, 7);
      tw.box(x, 60.5, z, 8, 59, 6);
      tw.box(x, 119.5, z, 7.6, 6.5, 6.4);
    }
    for (const [y, h] of [[34, 6], [86, 7], [117, 9]] as [number, number][]) {
      tw.box(x, y, 0, 7.2, h, 36);
      tw.use('stone', 0xd8d8d2);
      tw.box(x, y + h * 0.35, 0, 7.4, h * 0.3, 22);
      tw.use('paint', WHITE);
    }
    tw.use('stone', CONCRETE);
    tw.box(sx * (A + 21), -8, 0, 42, 64, 50);
    tw.use('roof', 0x9a9b98);
    tw.box(sx * (A + 21), 56, 0, 40, 1, 48);
  }
  const towers = {
    kit: tw,
    opts: { glow: 0xe8f0ff, glowK: 0.12, flood: 0xe8f0ff, floodK: 0.06 },
    y0: -10,
    y1: 127,
    life: [[1988.0, 1990.4, INF, INF]] as [number, number, number, number][],
    beacons: [-1, 1].flatMap((s) => [[s * T, 126.6, -17.5], [s * T, 126.6, 17.5]] as V[]),
    cranes: [
      { x: -T + 14, z: 0, ry: 1.6, ride: true },
      { x: T - 14, z: 0, ry: 4.7, ride: true },
    ],
  };

  // The main cables and their lamps.
  const cy = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= T) return 57 + (TOP - 57) * (x / T) ** 2;
    const u = Math.min(1, (ax - T) / (A - T));
    return TOP + (UPPER + 3 - TOP) * u - 6 * 4 * u * (1 - u);
  };
  const cb = new Kit();
  cb.use('paint', WHITE);
  const lamps: V[] = [];
  for (const z of [-16.5, 16.5]) {
    for (let x = -A; x < A; x += 9) {
      const x1 = Math.min(A, x + 9);
      cb.strut([x, cy(x), z], [x1, cy(x1), z], 1.1);
      lamps.push([x, cy(x) + 0.8, z]);
    }
  }
  const cables = { kit: cb, cut: 'x2' as const, x0: -A - 30, x1: A + 30, y0: 0, y1: 1, life: [[1990.4, 1991.4, INF, INF]] as [number, number, number, number][] };

  // The double deck: a Warren truss between the expressway above and the railway and road below, and the suspenders.
  const dk = new Kit();
  dk.use('matte', 0x8b8d8f);
  dk.box(0, UPPER, 0, 2 * A, 1.1, 2 * HZ);
  dk.box(0, LOWER, 0, 2 * A, 1, 2 * HZ - 2);
  dk.use('paint', WHITE);
  for (const z of [-HZ, HZ]) {
    dk.strut([-A, UPPER + 0.4, z], [A, UPPER + 0.4, z], 1.5);
    dk.strut([-A, LOWER, z], [A, LOWER, z], 1.5);
    dk.strut([-A, UPPER + 1.6, z * 1.03], [A, UPPER + 1.6, z * 1.03], 0.4);
    const bay = lite ? 24 : 12;
    for (let x = -A, i = 0; x < A; x += bay, i++) {
      const x1 = Math.min(A, x + bay);
      dk.strut([x, LOWER, z], [x, UPPER, z], 0.8);
      dk.strut(i % 2 ? [x, LOWER, z] : [x, UPPER, z], i % 2 ? [x1, UPPER, z] : [x1, LOWER, z], 0.7);
    }
  }
  for (let x = -A + 12; x < A - 6; x += 12) {
    if (Math.abs(Math.abs(x) - T) < 6) continue;
    for (const z of [-16.5, 16.5]) dk.strut([x, cy(x), z], [x, UPPER + 1, z], 0.28);
  }
  // Approach viaducts on their alignments, descending to the shore.
  const deckLamps: V[] = [];
  for (let x = -A; x <= A; x += 24) for (const z of [-HZ - 0.5, HZ + 0.5]) deckLamps.push([x, UPPER + 3.2, z]);
  const approach = (line: [number, number][], y0: number, y1: number, w: number, side: number) => {
    const pts = line.map(([lo, la]) => loc(lo, la)).filter(([x]) => side * x > A - 5);
    if (pts.length < 2) return;
    let len = 0;
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
    const yAt = (i: number) => y0 + (y1 - y0) * (acc[i] / len);
    for (let i = 0; i < pts.length - 1; i++) {
      const a: V = [pts[i][0], yAt(i), pts[i][1]], b: V = [pts[i + 1][0], yAt(i + 1), pts[i + 1][1]];
      dk.use('paint', 0xe3e3de);
      dk.strut([a[0], a[1] - 1.2, a[2]], [b[0], b[1] - 1.2, b[2]], w, 2.6, true);
      dk.use('stone', CONCRETE);
      if (i % 2 === 0 && side * a[0] > A + 30) dk.box(a[0], -4, a[2], 4, a[1] + 1.5, w * 0.45, -Math.atan2(b[2] - a[2], b[0] - a[0]));
      if (i % 2 === 0) deckLamps.push([a[0], a[1] + 2.5, a[2]]);
    }
  };
  approach(UP_SHIBAURA, UPPER + 0.5, 30, 18, -1);
  approach(UP_DAIBA, UPPER + 0.5, 24, 18, 1);
  approach(LOW_SHIBAURA, LOWER + 0.5, 10, 14, -1);
  approach(LOW_DAIBA, LOWER + 0.5, 14, 16, 1);
  const deck = {
    kit: dk,
    cut: 'x2' as const,
    x0: -A - 30,
    x1: A + 30,
    y0: 0,
    y1: 1,
    life: [[1991.4, 1993.4, INF, INF]] as [number, number, number, number][],
    glowPts: [
      { pts: lamps, color: 0xd8d0c4, size: 2.2 },
      { pts: deckLamps, color: 0xc89a60, size: 1.8 },
    ],
  };
  return { id: 'rainbow-bridge', site: SITES.rainbow, parts: [towers, cables, deck] };
}
