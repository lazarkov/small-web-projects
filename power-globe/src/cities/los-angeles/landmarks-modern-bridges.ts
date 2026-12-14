import { Kit, type V } from '../../city/layers/modern-kit';
import type { Life, ModelDef, PartDef } from '../../city/layers/modern-sites';
import { SITES } from './landmarks-modern-sites';
import { cable, path, standing, until, type Frame } from './landmarks-modern-kit';

/**
 * Los Angeles's bridges: the Sixth Street Viaduct over the river (1932, its
 * twin steel arches the city's best-loved bridge until it was taken down in
 * 2016) and its successor of ten pairs of white arches (2022); the green
 * Vincent Thomas suspension bridge over the harbour's Main Channel (1963);
 * the Gerald Desmond arch at Long Beach (1968, taken down 2021-2023) and the
 * cable-stayed Long Beach International Gateway beside it (2020).
 * Local x runs along each bridge.
 */

const CONCRETE = 0xcfc9bb;

/** A deck along a local polyline, its height falling linearly from y0 to y1, w wide, with a pier every few segments. */
function viaduct(k: Kit, pts: [number, number][], y0: number, y1: number, w: number, color: number, pierEvery = 2, lamps?: V[]): void {
  let len = 0;
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
  const yAt = (i: number) => y0 + (y1 - y0) * (acc[i] / (len || 1));
  for (let i = 0; i < pts.length - 1; i++) {
    const a: V = [pts[i][0], yAt(i), pts[i][1]], b: V = [pts[i + 1][0], yAt(i + 1), pts[i + 1][1]];
    k.use('stone', color);
    k.strut([a[0], a[1] - 1.1, a[2]], [b[0], b[1] - 1.1, b[2]], w, 2.2, true);
    if (i % pierEvery === 0 && a[1] > 4) {
      k.use('stone', CONCRETE);
      k.box(a[0], -2, a[2], 3, a[1] - 2.2 + 2, w * 0.5, -Math.atan2(b[2] - a[2], b[0] - a[0]));
    }
    if (lamps && i % 2 === 0) lamps.push([a[0], a[1] + 2.4, a[2]]);
  }
}

/** A deck along local x with its height given by a profile. */
function deckX(k: Kit, x0: number, x1: number, step: number, y: (x: number) => number, w: number, color: number, pierStep: number, lamps?: V[]): void {
  for (let x = x0; x < x1 - 0.01; x += step) {
    const xb = Math.min(x1, x + step);
    k.use('stone', color);
    k.strut([x, y(x) - 1.1, 0], [xb, y(xb) - 1.1, 0], w, 2.2, true);
    k.use('stone', 0xbab4a6);
    k.strut([x, y(x) + 0.4, -w / 2], [xb, y(xb) + 0.4, -w / 2], 0.5, 1.2);
    k.strut([x, y(x) + 0.4, w / 2], [xb, y(xb) + 0.4, w / 2], 0.5, 1.2);
    if (lamps && Math.round(x / step) % 2 === 0) lamps.push([x, y(x) + 5, -w / 2], [x, y(x) + 5, w / 2]);
  }
  for (let x = x0 + pierStep / 2; x < x1; x += pierStep) {
    const h = y(x) - 2.2;
    if (h < 2) continue;
    k.use('stone', CONCRETE);
    k.box(x, -1, -w * 0.3, 2.2, h + 1, 2.2);
    k.box(x, -1, w * 0.3, 2.2, h + 1, 2.2);
    k.box(x, h - 1.5, 0, 2.4, 1.5, w * 0.9);
  }
}

// ------------------------------------------------------- Sixth Street Viaducts

/**
 * The Sixth Street Viaducts over the Los Angeles River and the rail yards:
 * the 1932 concrete viaduct with its twin steel through-arches (taken down
 * in 2016, its concrete failing), and the 2022 bridge's ten pairs of white
 * arches leaning outward, lit at night.
 */
export function sixthStreet(lite: boolean): ModelDef {
  const X0 = -560, X1 = 500, TOP = 15;
  const prof = (x: number) => {
    if (x < -300) return 2 + (TOP - 2) * Math.min(1, (x - X0) / (-300 - X0));
    if (x > 280) return 2 + (TOP - 2) * Math.min(1, (X1 - x) / (X1 - 280));
    return TOP;
  };
  // 1932: deck, bents and the twin arches over the river.
  const old = new Kit();
  const oldLamps: V[] = [];
  deckX(old, X0, X1, lite ? 40 : 20, prof, 18, 0xd6d0c2, lite ? 50 : 25, oldLamps);
  old.use('paint', 0x6f8f95);
  const span = 46, rise = 17, ns = lite ? 8 : 16;
  for (const z of [-8.6, 8.6]) {
    for (let i = 0; i < ns; i++) {
      const s0 = -1 + (2 * i) / ns, s1 = -1 + (2 * (i + 1)) / ns;
      const P = (s: number): V => [s * span, TOP + rise * (1 - s * s), z];
      old.strut(P(s0), P(s1), 1.4, 1.1);
      old.strut([s1 * span, TOP, z], P(s1), 0.25);
    }
  }
  for (let i = 1; i < ns; i += 2) {
    const s = -1 + (2 * i) / ns, y = TOP + rise * (1 - s * s);
    if (y > TOP + 6) old.strut([s * span, y, -8.6], [s * span, y, 8.6], 0.5);
  }
  // 2022: a wider deck and ten pairs of leaning arches.
  const nw = new Kit();
  const newLamps: V[] = [];
  deckX(nw, X0, X1, lite ? 40 : 20, prof, 28, 0xe2ded4, lite ? 60 : 30, newLamps);
  nw.use('paint', 0xf2f1ec);
  const arches: [number, number][] = [];
  for (let i = 0; i < 10; i++) arches.push([-380 + i * 84, 70]);
  const archPts: V[] = [];
  for (const [cx, L] of arches) {
    const base = prof(cx);
    for (const z of [-15, 15]) {
      const m = lite ? 6 : 12;
      for (let i = 0; i < m; i++) {
        const s0 = -1 + (2 * i) / m, s1 = -1 + (2 * (i + 1)) / m;
        const P = (s: number): V => [cx + (s * L) / 2, base + 14 * (1 - s * s), z * (1 + 0.18 * (1 - s * s))];
        nw.strut(P(s0), P(s1), 1.5, 1.2);
        if (i > 0 && i % 2 === 0) nw.strut([cx + (s0 * L) / 2, base + 0.5, z], P(s0), 0.15);
        archPts.push(P(s0));
      }
    }
  }
  const parts: PartDef[] = [
    { kit: old, opts: { glow: 0xffe2b0, glowK: 0.12 }, cut: 'x2', x0: X0, x1: X1, y0: 0, y1: 1, life: until(1931.1, 1932.9, 2016.07, 0.2), glowPts: [{ pts: oldLamps, color: 0xffd9a0, size: 2.4 }] },
    { kit: nw, opts: { glow: 0xdfe8ff, glowK: 0.5 }, cut: 'x2', x0: X0, x1: X1, y0: 0, y1: 1, life: standing(2019.1, 2022.55), glowPts: [{ pts: archPts, color: 0xe6eeff, size: 2.6 }, { pts: newLamps, color: 0xfff0d8, size: 2 }] },
  ];
  return { id: 'sixth-street-viaduct', site: SITES.sixthStreet, parts };
}

// ------------------------------------------------------- Vincent Thomas Bridge

/**
 * The Vincent Thomas Bridge (1961-1963): a green steel suspension bridge
 * from San Pedro to Terminal Island - 457 m main span, towers 111 m, the
 * deck 56 m over the Main Channel. Strung with blue lights since 2005.
 */
export function vincentThomas(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.vincentThomas);
  const T = 228.5, A = 420, TOP = 111, W = 10;
  const GREEN = 0x4d7d5a;
  const deckY = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= T) return 60 - 6 * (ax / T) ** 2;
    return 54 - 12 * Math.min(1, (ax - T) / (A - T));
  };
  // Towers.
  const tw = new Kit();
  for (const sx of [-1, 1]) {
    const x = sx * T;
    tw.use('stone', CONCRETE);
    tw.box(x, -6, 0, 14, 10, 30);
    tw.use('paint', GREEN);
    for (const z of [-W, W]) tw.box(x, 4, z, 4.5, TOP - 4, 4);
    for (const y of [36, 72, 108]) tw.box(x, y - 3, 0, 3.6, 4, 2 * W);
    tw.box(x, 44, 0, 3, 2, 2 * W);
  }
  // Cables, suspenders, the stiffening truss and the deck.
  const cy = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= T) return 64 + (TOP - 64) * (x / T) ** 2;
    const u = Math.min(1, (ax - T) / (A - T));
    return TOP + (deckY(A) + 4 - TOP) * u - 10 * 4 * u * (1 - u);
  };
  const dk = new Kit();
  const blue: V[] = [];
  dk.use('paint', GREEN);
  const step = lite ? 16 : 8;
  for (const z of [-W, W]) {
    for (let x = -A; x < A; x += step) {
      const x1 = Math.min(A, x + step);
      dk.strut([x, cy(x), z], [x1, cy(x1), z], 0.9);
      blue.push([x, cy(x) + 0.6, z]);
      if (Math.abs(Math.abs(x) - T) > 4) dk.strut([x, cy(x), z], [x, deckY(x), z], 0.18);
      // The truss's chords and diagonals.
      dk.strut([x, deckY(x), z], [x1, deckY(x1), z], 0.8);
      dk.strut([x, deckY(x) - 7, z], [x1, deckY(x1) - 7, z], 0.8);
      dk.strut([x, deckY(x), z], [x1, deckY(x1) - 7, z], 0.4);
    }
  }
  dk.use('stone', 0x8f918d);
  for (let x = -A; x < A; x += step) {
    const x1 = Math.min(A, x + step);
    dk.strut([x, deckY(x) - 0.4, 0], [x1, deckY(x1) - 0.4, 0], 2 * W, 0.8, true);
  }
  // Anchorages and the approaches on OpenStreetMap's alignment.
  dk.use('stone', CONCRETE);
  for (const sx of [-1, 1]) dk.box(sx * (A + 10), -4, 0, 26, deckY(A) + 6, 26);
  const west = path(loc, [[-118.27665, 33.75025], [-118.27709, 33.75027], [-118.27765, 33.75027], [-118.27833, 33.75019], [-118.27884, 33.75009], [-118.28067, 33.74965], [-118.2825, 33.74919], [-118.28362, 33.7489]]);
  const east = path(loc, [[-118.26697, 33.74879], [-118.26618, 33.74868], [-118.26533, 33.74861], [-118.26445, 33.74866], [-118.26358, 33.74881], [-118.26275, 33.74907], [-118.26188, 33.74942]]);
  const lamps: V[] = [];
  for (const p of [west, east]) {
    const pts = p.pts.filter(([x]) => Math.abs(x) > A + 15);
    if (pts.length > 1) viaduct(dk, pts, deckY(A), 6, 2 * W, 0x9c9d98, 1, lamps);
  }
  const towers: PartDef = { kit: tw, opts: { glow: 0x8fbfff, glowK: 0.12 }, y0: -6, y1: TOP + 1, life: standing(1961.25, 1962.4), beacons: [-1, 1].flatMap((s) => [[s * T, TOP + 0.4, -W], [s * T, TOP + 0.4, W]] as V[]) };
  const deck: PartDef = {
    kit: dk,
    opts: { glow: 0x5d8cff, glowK: 0.1 },
    cut: 'x2',
    x0: -A - 420,
    x1: A + 420,
    y0: 0,
    y1: 1,
    life: standing(1962.4, 1963.85),
    glowPts: [
      { pts: blue, color: 0x3d78ff, size: 2.6 },
      { pts: lamps, color: 0xffd08a, size: 2 },
    ],
  };
  return { id: 'vincent-thomas-bridge', site: SITES.vincentThomas, parts: [towers, deck] };
}

// ------------------------------------------------------ Gerald Desmond Bridge

/** The Gerald Desmond Bridge (1966-1968): a steel through-arch over the Back Channel, 47 m clear; closed in 2020 when its successor opened, and taken down by 2023. */
export function desmond(lite: boolean): ModelDef {
  const k = new Kit();
  const S = 62, D = 49, RISE = 28, L = 760, W = 9;
  const y = (x: number) => (Math.abs(x) < S ? D : D - (D - 5) * Math.min(1, (Math.abs(x) - S) / (L - S)));
  deckX(k, -L, L, lite ? 40 : 20, y, 2 * W, 0xaaa9a2, lite ? 80 : 40);
  k.use('paint', 0x5f6e78);
  const n = lite ? 8 : 16;
  for (const z of [-W, W]) {
    for (let i = 0; i < n; i++) {
      const s0 = -1 + (2 * i) / n, s1 = -1 + (2 * (i + 1)) / n;
      const P = (s: number, h: number): V => [s * S, D + h * (1 - s * s), z];
      k.strut(P(s0, RISE), P(s1, RISE), 1.3);
      k.strut(P(s0, RISE - 6), P(s1, RISE - 6), 0.9);
      k.strut(P(s0, RISE - 6), P(s1, RISE), 0.4);
      k.strut([s1 * S, D, z], P(s1, RISE - 6), 0.3);
    }
  }
  for (let i = 2; i < n - 1; i += 2) {
    const s = -1 + (2 * i) / n;
    k.strut([s * S, D + RISE * (1 - s * s), -W], [s * S, D + RISE * (1 - s * s), W], 0.6);
  }
  const life: Life[] = until(1966.5, 1968.55, 2021.6, 1.2);
  return {
    id: 'gerald-desmond-bridge',
    site: SITES.desmond,
    parts: [{ kit: k, opts: { glow: 0xffe0b0, glowK: 0.08 }, cut: 'x2', x0: -L, x1: L, y0: 0, y1: 1, life, beacons: [[0, D + RISE + 0.6, -W], [0, D + RISE + 0.6, W]] }],
  };
}

// -------------------------------------------------- Long Beach International Gateway

/** The Long Beach International Gateway (2013-2020): a cable-stayed bridge on two pairs of slender white pylons, 157 m tall, its 305 m main span 62 m over the channel. */
export function gateway(lite: boolean): ModelDef {
  const T = 152.5, H = 157, D = 64, L = 820, W = 17;
  const y = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= T + 120) return D - 4 * (ax / (T + 120)) ** 2;
    return D - 4 - (D - 10) * Math.min(1, (ax - T - 120) / (L - T - 120));
  };
  const pyl = new Kit();
  for (const sx of [-1, 1]) {
    pyl.use('stone', CONCRETE);
    pyl.box(sx * T, -6, 0, 18, 10, 2 * W + 14);
    pyl.use('paint', 0xf0f0ec);
    for (const z of [-W - 2, W + 2]) pyl.lathe([[3.6, 4], [3.1, D], [2.3, H - 10], [1.6, H]], 8, { cx: sx * T, cz: z, flat: true, sx: 1.3 });
    pyl.box(sx * T, D - 8, 0, 4, 3, 2 * W + 4);
  }
  const dk = new Kit();
  const lamps: V[] = [];
  deckX(dk, -L, L, lite ? 40 : 20, y, 2 * W, 0xd8d6cf, lite ? 80 : 40, lamps);
  // The stays: a fan from each pylon's top to the deck on both sides.
  dk.use('metal', 0xe8e8e8);
  const nS = lite ? 8 : 16;
  const stayTops: V[] = [];
  for (const sx of [-1, 1])
    for (const z of [-W - 2, W + 2])
      for (let i = 1; i <= nS; i++) {
        const top: V = [sx * T, H - 34 + (30 * i) / nS, z];
        for (const dir of [-1, 1]) {
          const x = sx * T + dir * (12 + (i * 138) / nS);
          cable(dk, top, [x, y(x) + 0.5, z * 0.92], 0, 0.22, 1);
        }
        stayTops.push(top);
      }
  return {
    id: 'long-beach-gateway',
    site: SITES.gateway,
    parts: [
      { kit: pyl, opts: { glow: 0xdfe8ff, glowK: 0.35 }, y0: -6, y1: H + 1, life: standing(2016.4, 2018.7), beacons: [-1, 1].flatMap((s) => [[s * T, H + 0.6, -W - 2], [s * T, H + 0.6, W + 2]] as V[]), cranes: [{ x: -T + 16, z: 0, ry: 1.5, ride: true }, { x: T - 16, z: 0, ry: 4.6, ride: true }] },
      { kit: dk, opts: { glow: 0xdfe8ff, glowK: 0.2 }, cut: 'x2', x0: -L, x1: L, y0: 0, y1: 1, life: standing(2018.6, 2020.74), glowPts: [{ pts: lamps, color: 0xfff0d8, size: 2.2 }, { pts: stayTops, color: 0xcfe0ff, size: 2.4 }] },
    ],
  };
}

/** All of the bridges. */
export function bridges(lite: boolean, frame: Frame): ModelDef[] {
  return [sixthStreet(lite), vincentThomas(lite, frame), desmond(lite), gateway(lite)];
}

