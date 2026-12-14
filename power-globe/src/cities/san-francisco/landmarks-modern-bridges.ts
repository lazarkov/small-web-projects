import { Kit, lerpTable, type V } from '../../city/layers/modern-kit';
import type { Frame } from '../../city/layers/landmarks';
import type { Life, ModelDef, PartDef } from '../../city/layers/modern-sites';
import { cable, goneAt, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * The bridges of the bay, at their true places and sizes:
 *
 * - The Golden Gate Bridge (1933-37): 1,280 m main span between towers 227 m
 *   above the water, 343 m side spans, the deck 67 m over the strait, in
 *   International Orange; its towers' stepped legs and portal struts, the
 *   Warren stiffening truss, the Fort Point arch and the anchorage pylons.
 *   The towers rise first (north 1933-34, south 1934-35), the cables are spun
 *   1935-36, the deck is hung out from the towers in 1936.
 * - The Bay Bridge's west spans (1933-36): two suspension bridges end to end,
 *   704 m main spans, 158 m towers, the central anchorage in mid-bay; the
 *   double-deck truss; the lamp necklace on its cables from 1986.
 * - The old east span (1936-2013): the 427 m cantilever off Yerba Buena
 *   Island, five through trusses and fourteen deck trusses, then the
 *   causeway to Oakland. Closed on 2 September 2013 and taken down in
 *   sections by 2017 (each simply gone after its date).
 * - The new east span (2002-13): the self-anchored suspension span's single
 *   160 m tower between twin decks, and the Skyway viaduct, on OSM's
 *   alignment.
 */

const ORANGE = 0xc4432c;
const BAY_GREY = 0xa7adb0;
const STEEL = 0x8d9295;
const CONCRETE = 0xb9b5ab;
const ROAD = 0x3d3f42;
const WHITE = 0xe9e8e2;

type Part = PartDef;

/** A deck truss swept along x from x0 to x1: chords at ±hz, top at y(x), depth d, panel `bay`. */
function trussDeck(k: Kit, x0: number, x1: number, y: (x: number) => number, hz: number, d: number, bay: number, chord = 1.2, web = 0.6): void {
  const n = Math.max(1, Math.round((x1 - x0) / bay));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    const ya = y(a), yb = y(b);
    for (const z of [-hz, hz]) {
      k.strut([a, ya, z], [b, yb, z], chord, chord * 1.4);
      k.strut([a, ya - d, z], [b, yb - d, z], chord, chord * 1.4);
      k.strut([a, ya, z], [a, ya - d, z], web);
      k.strut(i % 2 ? [a, ya, z] : [a, ya - d, z], i % 2 ? [b, yb - d, z] : [b, yb, z], web);
    }
    // Floor beams and lateral bracing under the deck.
    k.strut([a, ya - d, -hz], [a, ya - d, hz], web);
    k.strut([a, ya - d, -hz], [b, yb - d, hz], web * 0.7);
  }
}

/** A road slab along x (y(x) its top), width 2*hz, thickness t, in `step` pieces. */
function slab(k: Kit, x0: number, x1: number, y: (x: number) => number, hz: number, t: number, step: number, cz = 0): void {
  const zl = cz - hz, zr = cz + hz;
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    const ya = y(a), yb = y(b);
    k.quad([a, ya, zl], [a, ya, zr], [b, yb, zr], [b, yb, zl]);
    k.quad([a, ya - t, zr], [a, ya - t, zl], [b, yb - t, zl], [b, yb - t, zr]);
    k.quad([a, ya - t, zl], [a, ya, zl], [b, yb, zl], [b, yb - t, zl]);
    k.quad([a, ya, zr], [a, ya - t, zr], [b, yb - t, zr], [b, yb, zr]);
  }
}

// ---------------------------------------------------------- Golden Gate Bridge

const GG_T = 640, GG_A = 983, GG_TOP = 227;
const ggDeck = (x: number): number => {
  const ax = Math.abs(x);
  if (ax <= GG_T) return 67 - 5 * (x / GG_T) ** 2;
  if (ax <= GG_A) return 62 - (4 * (ax - GG_T)) / (GG_A - GG_T);
  return 58 - (ax - GG_A) * (x < 0 ? 0.035 : 0.02);
};

function ggTower(lite: boolean, sx: number): Part {
  const k = new Kit();
  const x = sx * GG_T;
  // The pier and its fender.
  k.use('stone', CONCRETE);
  k.box(x, -8, 0, 48, 21, 72);
  k.use('paint', ORANGE);
  // The legs: stepped in five setbacks, each with recessed vertical ribs.
  const steps: [number, number, number, number][] = [[13, 72, 16.5, 10.5], [72, 118, 15, 9.6], [118, 160, 13.4, 8.8], [160, 196, 11.8, 8], [196, 222, 10.4, 7.2]];
  for (const z of [-17, 17]) {
    for (const [y0, y1, dx, dz] of steps) {
      k.box(x, y0, z, dx, y1 - y0, dz);
      if (!lite) {
        // Ribs on the outer faces (along the bridge), the towers' Art Deco fluting.
        for (const f of [-1, 1]) {
          k.box(x + f * (dx / 2 + 0.3), y0, z - dz * 0.28, 0.6, y1 - y0 - 1.5, 1.4);
          k.box(x + f * (dx / 2 + 0.3), y0, z + dz * 0.28, 0.6, y1 - y0 - 1.5, 1.4);
        }
      }
      k.box(x, y1 - 1.2, z, dx + 1.2, 1.2, dz + 1.2);
    }
    // The saddle housing on top.
    k.box(x, 222, z, 11.5, 5, 8.2);
  }
  // Portal struts above the deck (Art Deco panelled), and the X bracing below.
  for (const [y, h] of [[96, 9], [138, 8], [178, 7.5], [214, 9]] as [number, number][]) {
    k.box(x, y, 0, 7, h, 28);
    k.box(x, y + h * 0.25, 0, 7.6, h * 0.5, 24);
  }
  k.box(x, 52, 0, 7, 4, 28);
  for (const [y0, y1] of [[14, 50]] as [number, number][])
    for (const f of [-1, 1]) {
      k.strut([x + f * 2.2, y0, -13], [x + f * 2.2, y1, 13], 2.2);
      k.strut([x + f * 2.2, y0, 13], [x + f * 2.2, y1, -13], 2.2);
    }
  return {
    kit: k,
    opts: { glow: 0xff8a5c, glowK: 0.22 },
    y0: -8,
    y1: GG_TOP,
    life: sx > 0 ? standing(1933.4, 1934.9) : standing(1933.9, 1935.45),
    beacons: [[x, GG_TOP + 0.6, -17], [x, GG_TOP + 0.6, 17], [x, 140, -22], [x, 140, 22]],
    cranes: [{ x: x + 12, z: 0, ry: sx > 0 ? 3.1 : 0, ride: true }],
    tag: sx > 0 ? 'north-tower' : 'south-tower',
  };
}

function goldenGate(lite: boolean): ModelDef {
  // Anchorages, pylons, the Fort Point arch and the approach viaducts.
  const an = new Kit();
  for (const sx of [-1, 1]) {
    const xa = sx * GG_A;
    an.use('stone', CONCRETE);
    an.box(xa + sx * 25, -10, 0, 70, 62, 52);
    an.use('stone', 0xd2cdc2);
    // The Art Deco pylons flanking the road at each anchorage.
    for (const z of [-19, 19]) {
      an.box(xa + sx * 6, 50, z, 12, 30, 8);
      an.box(xa + sx * 6, 80, z, 9, 7, 6);
    }
    an.use('paint', ORANGE);
  }
  // Approach viaducts: south over the Fort Point arch to the toll plaza, north to the Marin bluffs.
  const appr = (x0: number, x1: number, bay: number) => {
    an.use('paint', ORANGE);
    trussDeck(an, x0, x1, ggDeck, 13.7, 5, bay, 1, 0.5);
    an.use('matte', ROAD);
    slab(an, x0, x1, ggDeck, 14.5, 0.8, 20);
    an.use('stone', CONCRETE);
    for (let x = x0; x <= x1 + 1; x += 60) {
      if (x > -1130 && x < -1010) continue;
      an.box(x, -25, 0, 5, ggDeck(x) - 5 + 25, 22);
    }
  };
  appr(-1350, -GG_A - 50, lite ? 20 : 12);
  appr(GG_A + 50, 1240, lite ? 20 : 12);
  // The Fort Point arch: a steel arch under the south approach.
  an.use('paint', ORANGE);
  for (const z of [-11, 11]) {
    let prev: V | null = null;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, x = -1128 + 115 * u, y = 8 + 42 * Math.sin(Math.PI * u);
      const p: V = [x, y, z];
      if (prev) an.strut(prev, p, 2.6, 2.2);
      if (i % 2 === 0 && i > 0 && i < 16) an.strut(p, [x, ggDeck(x) - 5, z], 0.8);
      prev = p;
    }
  }
  const anchor: Part = {
    kit: an,
    opts: { glow: 0xff8a5c, glowK: 0.12, flood: 0xfff0dc, floodK: 0.08 },
    y0: -25,
    y1: 90,
    life: standing(1933.05, 1936.1),
  };

  // The main cables (0.92 m), over the saddles and down to the anchorages.
  const cb = new Kit();
  cb.use('paint', ORANGE);
  const steps = lite ? 24 : 48;
  const cz = 16.4;
  const mainY0 = GG_TOP - 3;
  for (const z of [-cz, cz]) {
    cable(cb, [-GG_T, mainY0, z], [GG_T, mainY0, z], (mainY0 - (ggDeck(0) + 2)) * 1, 1.0, steps);
    cable(cb, [-GG_A + 8, 58, z], [-GG_T, mainY0, z], 9, 1.0, steps / 4);
    cable(cb, [GG_T, mainY0, z], [GG_A - 8, 58, z], 9, 1.0, steps / 4);
  }
  const cables: Part = { kit: cb, cut: 'x2', x0: -GG_A, x1: GG_A, y0: 0, y1: 1, life: standing(1935.8, 1936.45) };

  // The deck: the stiffening truss, the road, the suspenders, the lamps.
  const cableY = (x: number): number => {
    const ax = Math.abs(x);
    if (ax <= GG_T) return mainY0 - 4 * (mainY0 - (ggDeck(0) + 2)) * (0.5 + x / (2 * GG_T)) * (0.5 - x / (2 * GG_T));
    const u = (ax - GG_T) / (GG_A - 8 - GG_T);
    return mainY0 + (58 - mainY0) * u - 4 * 9 * u * (1 - u);
  };
  const deckPart = (x0: number, x1: number, life: Life[], lamps: boolean): Part => {
    const k = new Kit();
    k.use('paint', ORANGE);
    trussDeck(k, x0, x1, ggDeck, 13.7, 7.6, lite ? 15.2 : 7.6);
    // Suspenders every 15.2 m (50 ft).
    const sb = lite ? 30.4 : 15.2;
    for (let x = Math.ceil(x0 / sb) * sb; x < x1; x += sb) {
      if (Math.abs(Math.abs(x) - GG_T) < 6) continue;
      for (const z of [-cz, cz]) k.strut([x, cableY(x) - 0.4, z], [x, ggDeck(x) + 0.5, z * 0.86], 0.32);
    }
    // Railings and the road.
    for (const z of [-14.2, 14.2]) {
      const n = Math.round((x1 - x0) / 20);
      for (let i = 0; i < n; i++) {
        const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
        k.strut([a, ggDeck(a) + 1.2, z], [b, ggDeck(b) + 1.2, z], 0.25, 1.1);
      }
    }
    k.use('matte', ROAD);
    slab(k, x0, x1, ggDeck, 13.6, 0.6, 20);
    k.use('stone', 0x8f8c86);
    for (const z of [-12.4, 12.4]) slab(k, x0, x1, (x) => ggDeck(x) + 0.25, 1.1, 0.3, 40, z);
    const lampPts: V[] = [];
    if (lamps) for (let x = Math.ceil(x0 / 50) * 50; x <= x1; x += 50) for (const z of [-13, 13]) lampPts.push([x, ggDeck(x) + 8.5, z]);
    const span = x1 - x0;
    return {
      kit: k,
      opts: { glow: 0xff8a5c, glowK: 0.12 },
      cut: 'x2',
      // Hung out from the towers toward the middle and the shores: the cut closes from both ends.
      x0: x0 - span * 0.01,
      x1: x1 + span * 0.01,
      y0: 0,
      y1: 1,
      life,
      glowPts: lampPts.length ? [{ pts: lampPts, color: 0xffb35a, size: 2.4 }] : undefined,
    };
  };
  const main = deckPart(-GG_T, GG_T, standing(1936.45, 1936.95), true);
  const south = deckPart(-GG_A, -GG_T, standing(1936.4, 1936.8), true);
  const north = deckPart(GG_T, GG_A, standing(1936.4, 1936.8), true);
  return {
    id: 'golden-gate',
    site: SITES.goldenGate,
    parts: [ggTower(lite, -1), ggTower(lite, 1), anchor, cables, main, south, north],
  };
}

// ------------------------------------------------------- Bay Bridge west spans

const BW = { towers: [-1083, -379, 379, 1083], ends: [-1437, 1437], top: 158 };
const bwDeck = (x: number): number => lerpTable([[-1700, 40], [-1437, 50], [-731, 62], [0, 60], [731, 62], [1437, 58], [1500, 58]], x);
/** Cable heights: tower tops, the anchorages' cable entries. */
function bwCableY(x: number): number {
  const [t1, t2, t3, t4] = BW.towers;
  const seg = (a: number, ya: number, b: number, yb: number, sag: number) => {
    const u = (x - a) / (b - a);
    return ya + (yb - ya) * u - 4 * sag * u * (1 - u);
  };
  const top = BW.top - 3;
  if (x < t1) return seg(-1437, 42, t1, top, 10);
  if (x < t2) return seg(t1, top, t2, top, top - (bwDeck((t1 + t2) / 2) + 2));
  if (x < 0) return seg(t2, top, -22, 84, 10);
  if (x < t3) return seg(22, 84, t3, top, 10);
  if (x < t4) return seg(t3, top, t4, top, top - (bwDeck((t3 + t4) / 2) + 2));
  return seg(t4, top, 1437, 62, 10);
}

/**
 * The Bay Lights' LEDs on this model's west-span suspenders (north face), in scene units: for the moments layer's
 * Bay Lights (moments-lights.ts) to hang exactly on the cables. Each LED: [x, y, z] and [s metres from the centre
 * anchorage, h 0 at the deck .. 1 at the main cable]. `step` metres between suspenders, `dh` between LEDs.
 */
export function bayLightsLeds(toXZ: (lon: number, lat: number) => [number, number], step = 15, dh = 1.5): { pos: number[]; s: number[]; h: number[] } {
  const site = SITES.bayWest;
  const [ox, oz] = toXZ(site.lon, site.lat);
  const a = (-site.heading * Math.PI) / 180;
  const c = Math.cos(a), sn = Math.sin(a);
  const pos: number[] = [], S: number[] = [], H: number[] = [];
  for (let x = -1430; x < 1430; x += step) {
    if (Math.abs(x) < 26 || BW.towers.some((t) => Math.abs(x - t) < 6)) continue;
    const top = bwCableY(x), bot = bwDeck(x) + 1;
    for (let y = bot; y < top - 0.5; y += dh) {
      // The model's rotation about y by -heading, then 10 m units.
      const lx = x, lz = -11.6;
      pos.push(ox + (lx * c + lz * sn) / 10, y / 10, oz + (-lx * sn + lz * c) / 10);
      S.push(x);
      H.push((y - bot) / Math.max(1, top - bot));
    }
  }
  return { pos, s: S, h: H };
}

function bayWest(lite: boolean): ModelDef {
  const T = BW.top;
  const tw = new Kit();
  tw.use('stone', CONCRETE);
  for (const x of BW.towers) tw.box(x, -10, 0, 30, 18, 52);
  tw.use('paint', BAY_GREY);
  for (const x of BW.towers) {
    for (const z of [-13, 13]) {
      tw.box(x, 8, z, 9, 70, 6);
      tw.box(x, 78, z, 7.5, 50, 5.2);
      tw.box(x, 128, z, 6.5, T - 128, 4.6);
    }
    tw.box(x, T - 6, 0, 6, 6, 30);
    // Big X panels above the deck, and below it.
    for (const [y0, y1] of [[bwDeck(x) + 4, 112], [112, T - 6]] as [number, number][]) {
      tw.strut([x, y0, -12], [x, y1, 12], 2.2, 3.5);
      tw.strut([x, y0, 12], [x, y1, -12], 2.2, 3.5);
      tw.box(x, y1 - 2.5, 0, 5, 2.5, 26);
    }
    tw.strut([x, 12, -12], [x, bwDeck(x) - 12, 12], 2, 3);
    tw.strut([x, 12, 12], [x, bwDeck(x) - 12, -12], 2, 3);
    tw.box(x, bwDeck(x) - 13, 0, 5, 2.5, 26);
  }
  // The central anchorage (W-4), the San Francisco anchorage on Rincon Hill and the island's.
  tw.use('stone', CONCRETE);
  tw.box(0, -10, 0, 60, 70, 44);
  tw.box(0, 60, 0, 44, 30, 28);
  tw.use('paint', BAY_GREY);
  tw.box(0, 90, 0, 30, 3, 26);
  tw.use('stone', CONCRETE);
  tw.box(-1437, -6, 0, 44, 48, 40);
  tw.box(1437, -6, 0, 40, 64, 40);
  const towers: Part = {
    kit: tw,
    opts: { glow: 0xdfe8f2, glowK: 0.1, flood: 0xeef2ff, floodK: 0.05 },
    y0: -10,
    y1: T,
    life: standing(1933.6, 1935.15),
    beacons: BW.towers.flatMap((x) => [[x, T + 0.6, -13], [x, T + 0.6, 13]] as V[]),
    cranes: BW.towers.map((x, i) => ({ x: x + 10, z: 0, ry: i * 1.3, ride: true })),
  };
  const cb = new Kit();
  cb.use('paint', BAY_GREY);
  const necklace: V[] = [];
  const step = lite ? 24 : 12;
  for (const z of [-11, 11]) {
    for (let x = -1437; x < 1437; x += step) {
      const x1 = Math.min(1437, x + step);
      if (x < 22 && x1 > -22) continue;
      cb.strut([x, bwCableY(x), z], [x1, bwCableY(x1), z], 0.8);
      if (Math.round(x / step) % 2 === 0) necklace.push([x, bwCableY(x) + 0.7, z]);
    }
  }
  const cables: Part = { kit: cb, cut: 'x2', x0: -1440, x1: 1440, y0: 0, y1: 1, life: standing(1935.15, 1935.85) };
  // The 50th anniversary's necklace of lamps along the cables (1986).
  const neck: Part = { kit: new Kit(), y0: 0, y1: 1, life: standing(1986.8, 1986.85), glowPts: [{ pts: necklace, color: 0xfff0d8, size: 2 }] };
  const dk = new Kit();
  dk.use('paint', BAY_GREY);
  trussDeck(dk, -1437, -22, bwDeck, 10.5, 10, lite ? 20 : 10);
  trussDeck(dk, 22, 1437, bwDeck, 10.5, 10, lite ? 20 : 10);
  dk.use('matte', ROAD);
  slab(dk, -1437, -22, bwDeck, 10, 0.6, 30);
  slab(dk, 22, 1437, bwDeck, 10, 0.6, 30);
  slab(dk, -1437, -22, (x) => bwDeck(x) - 9, 9.6, 0.6, 30);
  slab(dk, 22, 1437, (x) => bwDeck(x) - 9, 9.6, 0.6, 30);
  dk.use('stone', CONCRETE);
  slab(dk, -22, 22, bwDeck, 10.5, 10, 44);
  dk.use('paint', BAY_GREY);
  const sb = lite ? 30 : 15;
  for (let x = -1430; x < 1430; x += sb) {
    if (Math.abs(x) < 26 || BW.towers.some((t) => Math.abs(x - t) < 6)) continue;
    for (const z of [-11, 11]) dk.strut([x, bwCableY(x), z], [x, bwDeck(x), z], 0.3);
  }
  const lamps: V[] = [];
  for (let x = -1420; x < 1420; x += 40) lamps.push([x, bwDeck(x) + 7, -9.5], [x, bwDeck(x) + 7, 9.5]);
  const deck: Part = {
    kit: dk,
    cut: 'x2',
    x0: -1450,
    x1: 1450,
    y0: 0,
    y1: 1,
    life: standing(1935.85, 1936.6),
    glowPts: [{ pts: lamps, color: 0xffc06a, size: 2 }],
  };
  return { id: 'bay-bridge-west', site: SITES.bayWest, parts: [towers, cables, neck, deck] };
}

// ------------------------------------------------- Bay Bridge east spans

type XZ = [number, number];

/** A polyline with arc length: point and unit direction at s. */
function path(pts: XZ[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (s: number): { p: XZ; d: XZ } => {
    s = Math.max(0, Math.min(len, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const L = cum[i] - cum[i - 1] || 1;
    const u = (s - cum[i - 1]) / L;
    return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
  };
  return { len, at };
}

/** A point beside the path: s along, y up, o to the right (metres). */
function side(P: ReturnType<typeof path>, s: number, y: number, o: number): V {
  const { p, d } = P.at(s);
  return [p[0] - d[1] * o, y, p[1] + d[0] * o];
}

/** A through-truss or deck-truss section along the path from s0 to s1: chords at ±hz, top chord top(s), bottom bot(s). */
function pathTruss(k: Kit, P: ReturnType<typeof path>, s0: number, s1: number, top: (s: number) => number, bot: (s: number) => number, hz: number, bay: number, chord: number, web: number): void {
  const n = Math.max(1, Math.round((s1 - s0) / bay));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n;
    for (const o of [-hz, hz]) {
      const ta = side(P, a, top(a), o), tb = side(P, b, top(b), o), ba = side(P, a, bot(a), o), bb = side(P, b, bot(b), o);
      k.strut(ta, tb, chord, chord * 1.3);
      k.strut(ba, bb, chord, chord * 1.3);
      k.strut(ta, ba, web);
      k.strut(i % 2 ? ta : ba, i % 2 ? bb : tb, web);
    }
    k.strut(side(P, a, top(a), -hz), side(P, a, top(a), hz), web * 0.8);
    k.strut(side(P, a, bot(a), -hz), side(P, a, bot(a), hz), web * 0.8);
  }
}

/** A road slab along the path (top y(s), half width hz, thickness t). */
function pathSlab(k: Kit, P: ReturnType<typeof path>, s0: number, s1: number, y: (s: number) => number, hz: number, t: number, step: number): void {
  const n = Math.max(1, Math.round((s1 - s0) / step));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n;
    const la = side(P, a, y(a), -hz), ra = side(P, a, y(a), hz), lb = side(P, b, y(b), -hz), rb = side(P, b, y(b), hz);
    k.quad(la, lb, rb, ra);
    const d = (v: V): V => [v[0], v[1] - t, v[2]];
    k.quad(d(ra), d(rb), d(lb), d(la));
    k.quad(la, d(la), d(lb), lb);
    k.quad(ra, rb, d(rb), d(ra));
  }
}

const OLD_EAST: [number, number][] = [[-122.3605, 37.8135], [-122.345, 37.818], [-122.33, 37.821], [-122.323, 37.8222]];

function bayEastOld(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.bayEastOld);
  const P = path(OLD_EAST.map(([lo, la]) => loc(lo, la)));
  const L = P.len;
  const deckY = (s: number) => lerpTable([[0, 56], [800, 52], [1572, 36], [2800, 14], [L, 7]], s);
  const life = (gone: number): Life[] => goneAt(1933.6, 1936.75, gone);
  const parts: Part[] = [];
  const bay = lite ? 22 : 11;
  // The cantilever: anchor arms and the 427 m main span, the trusses towering over the two main piers.
  {
    const k = new Kit();
    k.use('paint', STEEL);
    const c0 = 60, p1 = 215, p2 = 642, c1 = 797;
    const top = (s: number) => deckY(s) + lerpTable([[c0, 14], [p1, 62], [(p1 + p2) / 2 - 62, 22], [(p1 + p2) / 2 + 62, 22], [p2, 62], [c1, 14]], s);
    pathTruss(k, P, c0, c1, top, (s) => deckY(s) - 12, 11, bay, 1.6, 0.8);
    k.use('matte', ROAD);
    pathSlab(k, P, c0, c1, deckY, 10, 0.6, 30);
    pathSlab(k, P, c0, c1, (s) => deckY(s) - 9, 9.6, 0.6, 30);
    k.use('stone', CONCRETE);
    for (const s of [c0, p1, p2, c1]) {
      const [x, , z] = side(P, s, 0, 0);
      k.box(x, -8, z, 16, deckY(s) - 12 + 8, 30);
    }
    parts.push({ kit: k, opts: { glow: 0xdfe8f2, glowK: 0.06 }, y0: -8, y1: 125, life: life(2015.85), beacons: [side(P, p1, top(p1) + 0.6, 0), side(P, p2, top(p2) + 0.6, 0)], tag: 'cantilever' });
  }
  // Five 155 m through trusses, then fourteen 88 m deck trusses.
  {
    const k = new Kit();
    k.use('paint', STEEL);
    for (let i = 0; i < 5; i++) {
      const s0 = 797 + i * 155, s1 = s0 + 155;
      const top = (s: number) => deckY(s) + 12 + 10 * Math.sin((Math.PI * (s - s0)) / 155);
      pathTruss(k, P, s0, s1, top, (s) => deckY(s) - 12, 11, bay, 1.3, 0.7);
      k.use('stone', CONCRETE);
      const [x, , z] = side(P, s0, 0, 0);
      k.box(x, -8, z, 10, deckY(s0) - 12 + 8, 26);
      k.use('paint', STEEL);
    }
    k.use('matte', ROAD);
    pathSlab(k, P, 797, 1572, deckY, 10, 0.6, 30);
    pathSlab(k, P, 797, 1572, (s) => deckY(s) - 9, 9.6, 0.6, 30);
    parts.push({ kit: k, opts: { glow: 0xdfe8f2, glowK: 0.05 }, y0: -8, y1: 90, life: life(2016.55) });
  }
  {
    const k = new Kit();
    k.use('paint', STEEL);
    for (let i = 0; i < 14; i++) {
      const s0 = 1572 + i * 88, s1 = s0 + 88;
      pathTruss(k, P, s0, s1, deckY, (s) => deckY(s) - 14, 10.5, lite ? 22 : 11, 1.1, 0.6);
      k.use('stone', CONCRETE);
      const [x, , z] = side(P, s0, 0, 0);
      k.box(x, -6, z, 8, Math.max(1, deckY(s0) - 14 + 6), 24);
      k.use('paint', STEEL);
    }
    k.use('matte', ROAD);
    pathSlab(k, P, 1572, 2804, (s) => deckY(s) - 9, 9.6, 0.6, 30);
    k.use('matte', ROAD);
    pathSlab(k, P, 1572, 2804, deckY, 10, 0.6, 30);
    parts.push({ kit: k, y0: -6, y1: 60, life: life(2017.2) });
  }
  // The causeway to the Oakland shore: a low double deck on concrete bents.
  {
    const k = new Kit();
    k.use('stone', CONCRETE);
    pathSlab(k, P, 2804, L, deckY, 10.5, 2.2, 30);
    pathSlab(k, P, 2804, L, (s) => deckY(s) - 6, 10, 1.4, 30);
    for (let s = 2830; s < L; s += 30) {
      for (const o of [-8, 8]) {
        const [x, , z] = side(P, s, 0, o);
        k.box(x, -4, z, 1.6, deckY(s) + 4 - 1, 1.6);
      }
    }
    parts.push({ kit: k, y0: -4, y1: 20, life: life(2017.8) });
  }
  const lamps: V[] = [];
  for (let s = 70; s < L; s += 45) lamps.push(side(P, s, deckY(s) + 6, -9.5), side(P, s, deckY(s) + 6, 9.5));
  parts.push({ kit: new Kit(), y0: 0, y1: 1, life: life(2013.67), glowPts: [{ pts: lamps, color: 0xffb35a, size: 1.9 }] });
  return { id: 'bay-bridge-east-1936', site: SITES.bayEastOld, parts };
}

/** The new east span's decks (OSM): westbound on the north, eastbound on the south, from Yerba Buena Island's pier W2 to Oakland. */
const NEW_WB: [number, number][] = [
  [-122.360446, 37.814388], [-122.355225, 37.817375], [-122.354123, 37.81795], [-122.352947, 37.818436], [-122.351717, 37.818816],
  [-122.350443, 37.819094], [-122.349796, 37.819194], [-122.33308, 37.821635], [-122.330473, 37.821948], [-122.327757, 37.822189],
];
const NEW_EB: [number, number][] = [
  [-122.360432, 37.813932], [-122.354667, 37.817225], [-122.353528, 37.817782], [-122.352336, 37.818232], [-122.351087, 37.818575],
  [-122.350458, 37.818704], [-122.341501, 37.820023], [-122.332609, 37.821317], [-122.329997, 37.821626], [-122.327715, 37.821831],
];

function bayEastNew(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.bayEastNew);
  const WB = path(NEW_WB.map(([lo, la]) => loc(lo, la)));
  const EB = path(NEW_EB.map(([lo, la]) => loc(lo, la)));
  const SAS = 565; // W2 to E2: the 180 m back span and the 385 m main span
  const deckY = (s: number, L: number) => lerpTable([[0, 50], [SAS, 48], [SAS + 400, 44], [L - 350, 14], [L, 6]], s);
  // The tower: four pentagonal shafts linked by shear beams, between the decks.
  const tw = new Kit();
  tw.use('stone', CONCRETE);
  tw.box(0, -8, 0, 22, 14, 22);
  tw.use('paint', WHITE);
  for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]] as [number, number][]) {
    tw.lathe([[3.2, 6], [3.0, 120], [2.5, 160]], 5, { cx: x, cz: z, flat: true, rot: Math.atan2(z, x) });
  }
  for (let y = 20; y < 158; y += lite ? 24 : 12) {
    tw.box(0, y, 0, 13, 1.6, 2);
    tw.box(0, y, 0, 2, 1.6, 13);
  }
  tw.box(0, 155, 0, 12, 5, 12);
  const tower: Part = { kit: tw, opts: { glow: 0xe8f0ff, glowK: 0.2 }, y0: -8, y1: 160, life: standing(2009.7, 2010.75), beacons: [[0, 160.6, 0]], cranes: [{ x: 14, z: 0, ry: 1.2, ride: true }] };
  // Decks: steel boxes on the self-anchored span, concrete boxes on the Skyway, on paired piers.
  const sas = new Kit();
  const sky = new Kit();
  const lamps: V[] = [];
  for (const P of [WB, EB]) {
    const L = P.len;
    const y = (s: number) => deckY(s, L);
    sas.use('paint', 0xd8d8d2);
    pathSlab(sas, P, 0, SAS, y, 13, 5.5, 20);
    sky.use('stone', 0xc4c0b6);
    pathSlab(sky, P, SAS, L, y, 13, 5, 30);
    for (let s = SAS + 160; s < L - 20; s += 160) {
      const [x, , z] = side(P, s, 0, 0);
      sky.box(x, -6, z, 7, y(s) - 5 + 6, 9);
    }
    sas.use('stone', CONCRETE);
    for (const s of [0, SAS]) {
      const [x, , z] = side(P, s, 0, 0);
      sas.box(x, -6, z, 10, y(s) - 5.5 + 6, 22);
    }
    for (let s = 10; s < L; s += 50) lamps.push(side(P, s, y(s) + 9, -12), side(P, s, y(s) + 9, 12));
  }
  // The single main cable: from the decks' outer edges at the east end, over the tower, round the west end; suspenders every 10 m.
  const cb = new Kit();
  cb.use('paint', WHITE);
  // The tower's place along the decks (it stands at the site's origin, between them).
  let sTower = 180, best = Infinity;
  for (let s = 0; s < SAS; s += 2) {
    const [x, z] = WB.at(s).p;
    if (Math.hypot(x, z) < best) [best, sTower] = [Math.hypot(x, z), s];
  }
  for (const [P, o] of [[WB, -13], [EB, 13]] as [ReturnType<typeof path>, number][]) {
    const L = P.len;
    const y = (s: number) => deckY(s, L);
    const cY = (s: number) => {
      if (s < sTower) {
        const u = s / sTower;
        return y(0) + 2 + (157 - y(0) - 2) * u - 4 * 18 * u * (1 - u);
      }
      const u = (s - sTower) / (SAS - sTower);
      return 157 + (y(SAS) + 2 - 157) * u - 4 * 55 * u * (1 - u);
    };
    const n = lite ? 30 : 60;
    let prev: V | null = null;
    for (let i = 0; i <= n; i++) {
      const s = (SAS * i) / n;
      const near = Math.abs(s - sTower) < 30 ? Math.abs(s - sTower) / 30 : 1;
      const p = side(P, s, cY(s), o * near + Math.sign(o) * 1.5 * (1 - near));
      if (prev) cb.strut(prev, p, 0.8);
      prev = p;
    }
    for (let s = 10; s < SAS - 5; s += lite ? 20 : 10) {
      if (Math.abs(s - sTower) < 12) continue;
      cb.strut(side(P, s, cY(s), o), side(P, s, y(s), o), 0.25);
    }
  }
  return {
    id: 'bay-bridge-east-2013',
    site: SITES.bayEastNew,
    parts: [
      { kit: sky, y0: -6, y1: 52, life: standing(2002.1, 2007.6) },
      { kit: sas, opts: { glow: 0xe8f0ff, glowK: 0.05 }, y0: -6, y1: 52, life: standing(2008.6, 2011.4), glowPts: [{ pts: lamps, color: 0xfff4e0, size: 1.9 }] },
      tower,
      { kit: cb, opts: { glow: 0xe8f0ff, glowK: 0.2 }, y0: 40, y1: 160, life: standing(2011.4, 2012.2) },
    ],
  };
}

export function bridges(lite: boolean, frame: Frame): ModelDef[] {
  return [goldenGate(lite), bayWest(lite), bayEastOld(lite, frame), bayEastNew(lite, frame)];
}

