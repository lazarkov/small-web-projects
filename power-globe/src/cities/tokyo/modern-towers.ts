import { Kit, lerpTable, smooth, type V } from '../../city/layers/modern-kit';
import { INF, type ModelDef, type SiteSpec } from '../../city/layers/modern-sites';
import { SITES } from './sites';

/**
 * The two broadcast towers: Tokyo Tower (1958, 333 m, a steel lattice in
 * international orange and white over the Foot Town building) and the Tokyo
 * Skytree (2012, 634 m, a lattice that turns from a triangle at its feet to a
 * circle by 300 m, round its concrete core column, with the Tembo Deck at
 * 350 m and the Galleria at 450 m). Their lattices are struts merged into one
 * buffer each; they rise through their construction years.
 */

const ORANGE = 0xd9521e;
const WHITE = 0xecebe6;

// ---------------------------------------------------------------- Tokyo Tower

/** Tokyo Tower's paint bands by height: [top of band, colour]. */
const TT_BANDS: [number, number][] = [
  [92, ORANGE],
  [108, WHITE],
  [143, ORANGE],
  [160, WHITE],
  [180, WHITE],
  [200, ORANGE],
  [222, WHITE],
  [249, ORANGE],
  [272, WHITE],
  [290, ORANGE],
  [305, WHITE],
  [318, ORANGE],
  [326, WHITE],
  [334, ORANGE],
];
const ttColour = (y: number) => (TT_BANDS.find(([t]) => y < t) ?? TT_BANDS[TT_BANDS.length - 1])[1];

export function tokyoTower(lite: boolean): ModelDef {
  const k = new Kit();
  const HW: [number, number][] = [[0, 41], [20, 35], [48, 27], [90, 20], [143, 14.2], [160, 11.6], [250, 4.6], [256, 4.2], [290, 2.4]];
  const hw = (y: number) => lerpTable(HW, y);
  const corner = (j: number, y: number): V => {
    const h = hw(y);
    const sx = j === 0 || j === 3 ? -1 : 1, sz = j < 2 ? -1 : 1;
    return [sx * h, y, sz * h];
  };
  const S = (a: V, b: V, w: number) => {
    k.use('paint', ttColour((a[1] + b[1]) / 2));
    k.strut(a, b, w);
  };
  // Levels of the lattice: bays taller where the tower is wide.
  const lv: number[] = [];
  for (let y = 48; y < 250; ) {
    lv.push(y);
    y += Math.max(lite ? 10 : 6.5, Math.min(15, hw(y) * 0.5));
    if (y > 143 && lv[lv.length - 1] < 143) {
      lv.push(143);
      y = 160;
    }
  }
  lv.push(250);
  // The legs: from the ground to the top deck, thick at the feet.
  const legY = [0, 10, 20, 30, 40, 48, ...lv.filter((y) => y > 48)];
  for (let i = 0; i < legY.length - 1; i++)
    for (let j = 0; j < 4; j++) S(corner(j, legY[i]), corner(j, legY[i + 1]), 1.0 + hw(legY[i]) * 0.085);
  // The feet's lattice legs: a second chord inside each leg, braced to it.
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 4; j++) {
      const a = corner(j, legY[i]), b = corner(j, legY[i + 1]);
      const inA: V = [a[0] * 0.86, a[1], a[2] * 0.86], inB: V = [b[0] * 0.86, b[1], b[2] * 0.86];
      S(inA, inB, 1.4);
      S(a, inB, 0.6);
      S(inA, b, 0.6);
    }
  // The arches between the feet, on each face: two chords zig-zagged.
  for (let j = 0; j < 4; j++) {
    const n = lite ? 8 : 14;
    let prevO: V | null = null, prevI: V | null = null;
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = s * 2 - 1;
      const y = 47 - 33 * u * u;
      const pa = corner(j, y), pb = corner((j + 1) % 4, y);
      const o: V = [pa[0] + (pb[0] - pa[0]) * s, y, pa[2] + (pb[2] - pa[2]) * s];
      const yi = Math.min(48, y + 3.2);
      const qa = corner(j, yi), qb = corner((j + 1) % 4, yi);
      const inner: V = [qa[0] + (qb[0] - qa[0]) * s, yi, qa[2] + (qb[2] - qa[2]) * s];
      if (prevO && prevI) {
        S(prevO, o, 1.1);
        S(prevI, inner, 0.8);
        S(prevO, inner, 0.45);
      }
      prevO = o;
      prevI = inner;
    }
  }
  // The faces' bracing: horizontals and X diagonals, split into panels when wide.
  for (let i = 0; i < lv.length - 1; i++) {
    const y0 = lv[i], y1 = lv[i + 1];
    if (y0 >= 143 && y1 <= 160) continue;
    for (let j = 0; j < 4; j++) {
      const a0 = corner(j, y0), b0 = corner((j + 1) % 4, y0), a1 = corner(j, y1), b1 = corner((j + 1) % 4, y1);
      const panels = hw(y0) > 15 ? 3 : hw(y0) > 8 ? 2 : 1;
      S(a0, b0, 0.9);
      for (let p = 0; p < panels; p++) {
        const f0 = p / panels, f1 = (p + 1) / panels;
        const L = (A: V, B: V, f: number): V => [A[0] + (B[0] - A[0]) * f, A[1], A[2] + (B[2] - A[2]) * f];
        const p00 = L(a0, b0, f0), p01 = L(a0, b0, f1), p10 = L(a1, b1, f0), p11 = L(a1, b1, f1);
        S(p00, p11, 0.55);
        S(p01, p10, 0.55);
        if (p > 0) S(p00, p10, 0.5);
      }
    }
    // A diaphragm every few levels (seen through the lattice).
    if (i % 4 === 2) {
      S(corner(0, y0), corner(2, y0), 0.5);
      S(corner(1, y0), corner(3, y0), 0.5);
    }
  }
  // Above the top deck: the narrowing lattice, then the antenna mast.
  {
    let prev = 256;
    for (let y = 256; y <= 290; y += 5) {
      for (let j = 0; j < 4; j++) {
        if (y > 256) {
          S(corner(j, prev), corner(j, y), 0.7);
          S(corner(j, prev), corner((j + 1) % 4, y), 0.35);
        }
        S(corner(j, y), corner((j + 1) % 4, y), 0.4);
      }
      prev = y;
    }
    for (let y = 290; y < 333; y += 4) {
      const r0 = lerpTable([[290, 1.9], [333, 0.45]], y), r1 = lerpTable([[290, 1.9], [333, 0.45]], y + 4);
      k.use('paint', ttColour(y + 2));
      k.lathe([[r0, y], [r1, Math.min(333, y + 4)]], 8);
    }
    k.use('paint', WHITE);
    for (const y of [272, 290, 305]) k.lathe([[hw(y) + 1.5, y - 0.6], [hw(y) + 1.5, y + 0.6]], 8, { flat: true, rot: Math.PI / 4 });
  }
  // The Main Deck (145-158 m): two storeys of glass in a white frame, an octagon round the legs.
  const dk = (r: number, y0: number, y1: number, key: string, col: number) => {
    k.use(key, col);
    k.lathe([[r, y0], [r, y1]], 8, { flat: true, rot: Math.PI / 8 });
  };
  k.use('paint', WHITE);
  k.lathe([[14.2, 140.5], [21.5, 143.5], [22, 145]], 8, { flat: true, rot: Math.PI / 8 });
  dk(21.6, 145, 150.6, 'curtain', 0xdcdcd6);
  dk(22.2, 150.6, 152, 'paint', WHITE);
  dk(21.2, 152, 157.4, 'curtain', 0xdcdcd6);
  k.use('paint', WHITE);
  k.lathe([[21.6, 157.4], [21.6, 158.6], [12, 160.5]], 8, { flat: true, rot: Math.PI / 8 });
  // The Top Deck (250 m).
  k.use('paint', WHITE);
  k.lathe([[4.6, 247.5], [7.2, 249.5]], 8, { flat: true, rot: Math.PI / 8 });
  dk(7.2, 249.5, 254, 'curtain', 0xdcdcd6);
  k.use('paint', WHITE);
  k.lathe([[7.2, 254], [7.2, 255], [4.3, 256.3]], 8, { flat: true, rot: Math.PI / 8 });
  // Foot Town: four storeys under the legs.
  k.use('glass', 0xe8e6e0);
  k.box(0, 0, 0, 53, 20, 76);
  k.use('roof', 0x9ea3a6);
  k.box(0, 20, 0, 50, 1.2, 72);
  k.box(-8, 21.2, 10, 14, 3, 18);
  const tower = {
    kit: k,
    opts: { glow: 0xff7b2a, glowK: 1.05, curtain: { bay: 2.2, floor: 2.8, mx: 0.06, my: 0.12, glass: 0x34495c, glassK: 0.95, lit: 0.95, warm: 0xfff0d8 } },
    y0: 0,
    y1: 334,
    life: [[1957.45, 1958.85, INF, INF]] as [number, number, number, number][],
    beacons: [[0, 334, 0], ...[0, 1, 2, 3].map((j) => corner(j, 250)), ...[0, 1, 2, 3].map((j) => corner(j, 161))] as V[],
    cranes: [{ x: 0, z: 0, ry: 0.6, ride: true }],
  };
  return { id: 'tokyo-tower', site: SITES.tokyoTower, parts: [tower] };
}

// -------------------------------------------------------------------- Skytree

const SKY_WHITE = 0xe9eef2;
/** The Skytree's radius by height (metres). */
const SKY_R: [number, number][] = [[0, 39.3], [60, 33], [150, 26], [250, 20.8], [320, 18.2], [400, 15.2], [460, 12.4], [497, 9.2]];
/** Height reached by year (the body steel to 497 m by October 2010, the antenna lifted to 634 m by March 2011). */
const SKY_RISE: [number, number][] = [
  [2008.55, 0],
  [2009.0, 18],
  [2009.35, 100],
  [2009.6, 160],
  [2009.95, 300],
  [2010.25, 340],
  [2010.55, 420],
  [2010.8, 497],
  [2010.95, 520],
  [2011.21, 634],
];

export function skytree(lite: boolean, frame: (site: SiteSpec) => (lon: number, lat: number) => [number, number]): ModelDef {
  const k = new Kit();
  const N = lite ? 18 : 24;
  const R = (y: number) => lerpTable(SKY_R, y);
  const blend = (y: number) => smooth(y / 330);
  const TH0 = Math.PI; // a leg points along local -x
  const tri = (t: number) => {
    const p = (2 * Math.PI) / 3;
    let a = (((t - TH0) % p) + p) % p;
    a -= p / 2;
    return 0.5 / Math.cos(a);
  };
  const rad = (t: number, y: number) => R(y) * (tri(t) + (1 - tri(t)) * blend(y));
  const node = (t: number, y: number): V => {
    const r = rad(t, y);
    return [Math.cos(t) * r, y, Math.sin(t) * r];
  };
  const lv: number[] = [];
  for (let y = 0; y < 497; y += lite ? 16 : 11.5) lv.push(y);
  lv.push(497);
  k.use('paint', SKY_WHITE);
  for (let i = 0; i < lv.length - 1; i++) {
    const y0 = lv[i], y1 = lv[i + 1];
    const dt = (2 * Math.PI) / N;
    const w = 0.75 + R(y0) * 0.012;
    for (let j = 0; j < N; j++) {
      // Diamonds: each node braces to the two nodes half a bay either side on the level above.
      const t0 = TH0 + (j + (i % 2) * 0.5) * dt;
      const a = node(t0, y0);
      k.strut(a, node(t0 + dt / 2, y1), w);
      k.strut(a, node(t0 - dt / 2, y1), w);
      if (i % 2 === 0 || !lite) k.strut(a, node(t0 + dt, y0), w * 0.8);
    }
    // The three legs, and the outer columns between them.
    for (let l = 0; l < 3; l++) {
      const t = TH0 + (l * 2 * Math.PI) / 3;
      k.strut(node(t, y0), node(t, y1), 2.8 - blend(y0) * 1.2);
    }
  }
  // Rings at the deck levels and the top of the body.
  for (const y of [lv[lv.length - 1]]) for (let j = 0; j < N; j++) k.strut(node((j * 2 * Math.PI) / N, y), node(((j + 1) * 2 * Math.PI) / N, y), 1.2);
  // The core column (shinbashira), concrete, to 375 m.
  k.use('stone', 0xd6d6d2);
  k.lathe([[4.2, 0], [4.0, 375]], 16);
  // Tembo Deck, 340-355 m.
  k.use('paint', SKY_WHITE);
  k.latheSmooth([[R(322), 322], [19.5, 330], [22.5, 335], [24, 338.5]], 32);
  k.use('curtain', 0xdfe4e8);
  k.lathe([[24, 338.5], [24.6, 346], [24.2, 353]], 32);
  k.use('paint', SKY_WHITE);
  k.latheSmooth([[24.2, 353], [23.6, 356], [20.5, 360], [R(366) + 0.4, 366]], 32);
  k.use('lamp', 0xd8f2ff);
  k.lathe([[24.7, 345.4], [24.7, 346.2]], 32);
  // Tembo Galleria, 445-450 m: a glass tube round the body.
  k.use('paint', SKY_WHITE);
  k.latheSmooth([[R(432), 432], [14.5, 438], [16.6, 442]], 32);
  k.use('curtain', 0xdfe4e8);
  k.lathe([[16.6, 442], [16.9, 446.5], [16.6, 451]], 32);
  k.use('paint', SKY_WHITE);
  k.latheSmooth([[16.6, 451], [15, 454], [R(458) + 0.3, 458]], 32);
  k.use('lamp', 0xd8f2ff);
  k.lathe([[17, 446], [17, 446.8]], 32);
  // The cap of the body and the gain tower (antenna), 497-634 m.
  k.use('paint', SKY_WHITE);
  k.lathe([[R(497) + 0.6, 496], [R(497) + 0.6, 499], [4.2, 502]], 24);
  const gseg = lite ? 8 : 12;
  for (let y = 502; y < 625; y += 6) {
    const r0 = lerpTable([[502, 3.6], [625, 2.4]], y), r1 = lerpTable([[502, 3.6], [625, 2.4]], y + 6);
    k.use('paint', SKY_WHITE);
    k.lathe([[r0, y], [r1, y + 6]], gseg);
    if (Math.round(y) % 24 === 4) {
      k.use('metal', 0xbfc4c8);
      k.lathe([[r0 + 1.4, y], [r0 + 1.4, y + 1.2]], gseg, { flat: true });
    }
  }
  k.use('metal', 0xbfc4c8);
  for (let a = 0; a < 3; a++) {
    const t = (a * 2 * Math.PI) / 3;
    for (const y of [520, 556, 590]) k.box(Math.cos(t) * 3.9, y, Math.sin(t) * 3.9, 1.2, 9, 1.2, -t);
  }
  k.use('paint', SKY_WHITE);
  k.lathe([[2.4, 625], [1.2, 628], [0.25, 634]], 12);

  const curve = (year: number) => (year < SKY_RISE[0][0] ? null : year >= 2011.21 ? INF : Math.max(1, lerpTable(SKY_RISE, year)));
  const tower = {
    kit: k,
    opts: { glow: 0x7cc4ff, glowK: 1.1, sweep: true, curtain: { bay: 2.4, floor: 5, mx: 0.04, my: 0.1, glass: 0x3a5068, glassK: 0.95, lit: 0.95, warm: 0xf4f8ff } },
    y0: 0,
    y1: 634,
    curve,
    beacons: [[0, 634.5, 0], ...ring(3, 2.6, 612), ...ring(3, 4, 540), ...ring(3, R(497) + 1, 498), ...ring(3, 17, 452), ...ring(3, 24.5, 356)] as V[],
    cranes: [
      { x: 6, z: 3, ry: 0.4, ride: true },
      { x: -5, z: 5, ry: 2.5, ride: true },
      { x: -1, z: -6, ry: 4.4, ride: true },
    ],
    tag: 'skytree',
  };

  // Tokyo Skytree Town: Solamachi, the long low mall the tower stands in.
  const m = new Kit();
  m.use('glass', 0xd2d5d6);
  m.box(-112, 0, 4, 130, 31, 64);
  m.box(130, 0, 8, 170, 31, 70);
  m.box(-30, 0, 14, 36, 14, 40);
  m.box(35, 0, 14, 30, 14, 40);
  // Tokyo Skytree East Tower (158 m, 31 floors) at the mall's east end.
  const [ex, ez] = frame(SITES.skytree)(139.81278, 35.7102);
  m.use('glass', 0xc9ced2);
  m.box(ex, 31, ez, 50, 124, 40);
  m.use('stone', 0x8e949a);
  m.box(ex, 155, ez, 50.6, 3, 40.6);
  m.use('roof', 0x8f9a8c);
  m.box(-112, 31, 4, 126, 1, 60);
  m.box(130, 31, 8, 166, 1, 66);
  m.use('matte', 0x6f8a4e);
  m.box(-80, 32, 4, 50, 0.6, 40);
  m.box(110, 32, 8, 80, 0.6, 40);
  const mall = {
    kit: m,
    opts: { win: { bay: 4.5, floor: 5, mx: 0.08, my: 0.25, glass: 0x34404a, glassK: 0.8, lit: 0.7 } },
    y0: 0,
    y1: 158,
    life: [[2009.6, 2012.1, INF, INF]] as [number, number, number, number][],
  };
  return { id: 'skytree', site: SITES.skytree, parts: [tower, mall] };
}

function ring(n: number, r: number, y: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i * 2 * Math.PI) / n + 0.5;
    out.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }
  return out;
}
