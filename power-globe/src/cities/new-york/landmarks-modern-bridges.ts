import { Kit, type V } from '../../city/layers/modern-kit';
import type { Life, ModelDef, PartDef } from '../../city/layers/modern-sites';
import { along, cone, standing, type Frame } from './landmarks-modern-kit';
import { BRIDGES, between } from './landmarks-modern-sites';

/**
 * The great bridges after the Brooklyn Bridge: the Williamsburg (1903, steel
 * lattice towers), the Queensboro (1909, a cantilever across Roosevelt
 * Island), the Manhattan (1909), the Hell Gate railway arch (1917), the
 * George Washington (1931; lower deck 1962) and the Verrazzano-Narrows
 * (1964; lower deck 1969). Each stands between its towers' OSM footprints at
 * its real span, tower height and deck height. Towers rise first, then the
 * cables are spun and the deck is hung out from both ends to meet in the
 * middle; at night the cables' necklace lights come on.
 */

type LL = [number, number];

interface TowerStyle {
  /** Half the distance between the legs (across the deck), the legs' size along and across the bridge, and how much they taper by the top. */
  legZ: number;
  legX: number;
  legZw: number;
  taper: number;
  /** Heights of the cross struts (portals) between the legs. */
  struts: number[];
  /** X bracing between the legs (open steel towers), from y0 to y1. */
  brace?: [number, number];
  /** Open lattice legs (struts) instead of solid boxes. */
  lattice?: boolean;
}

interface SuspensionSpec {
  id: string;
  towers: [LL, LL];
  /** Side spans from each tower to its anchorage, m. */
  side: [number, number];
  /** Approaches beyond the anchorages, falling to the ground, m. */
  approach: [number, number];
  towerH: number;
  deckY: number;
  deckW: number;
  /** Stiffening truss depth under the deck, m. */
  truss: number;
  cableZ: number[];
  /** Cable low point at mid-span. */
  cableLow: number;
  /** Are the side spans hung from the cables (true), or carried on piers? */
  sideHung: boolean;
  colour: number;
  style: TowerStyle;
  lives: { towers: Life[]; cables: Life[]; deck: Life[]; lights?: number };
  lower?: { y: number; life: Life[] };
}

function tower(k: Kit, x: number, h: number, s: TowerStyle, lite: boolean): void {
  const legs = [-s.legZ, s.legZ];
  const w = (y: number) => 1 - s.taper * (y / h);
  for (const z of legs) {
    if (s.lattice) {
      // A four-chord lattice leg, braced in panels.
      const hx = s.legX / 2, hz = s.legZw / 2;
      const C = (y: number, i: number): V => [x + (i < 2 ? -hx : hx) * w(y), y, z + (i % 3 === 0 ? -hz : hz) * w(y)];
      const step = lite ? 16 : 8;
      for (let i = 0; i < 4; i++) k.strut(C(0, i), C(h, i), 1.4);
      for (let y = 0; y < h; y += step) {
        const y1 = Math.min(h, y + step);
        for (let i = 0; i < 4; i++) {
          k.strut(C(y, i), C(y, (i + 1) % 4), 0.6);
          k.strut(C(y, i), C(y1, (i + 1) % 4), 0.45);
        }
      }
    } else {
      // A cellular steel leg, tapering.
      const r = s.legX / Math.SQRT2;
      const rows: [number, number][] = [[r, 0], [r * w(h), h]];
      k.lathe(rows, 4, { cx: x, cz: z, sx: 1, sz: s.legZw / s.legX, flat: true, rot: Math.PI / 4 });
    }
  }
  for (const y of s.struts) {
    const ww = w(y);
    k.box(x, y - 3, 0, s.legX * 0.8 * ww, 6, 2 * s.legZ);
  }
  if (s.brace) {
    const [y0, y1] = s.brace;
    const n = lite ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n;
      for (const dx of [-s.legX * 0.35, s.legX * 0.35]) {
        k.strut([x + dx * w(a), a, -s.legZ], [x + dx * w(b), b, s.legZ], 1.1);
        k.strut([x + dx * w(a), a, s.legZ], [x + dx * w(b), b, -s.legZ], 1.1);
      }
    }
  }
  // Saddles on top.
  for (const z of legs) k.box(x, h, z, s.legX * 0.7 * w(h), 2.5, s.legZw * 0.8 * w(h));
}

function suspension(s: SuspensionSpec, lite: boolean): ModelDef {
  const { site, half } = between(s.towers[0], s.towers[1]);
  const A0 = -half - s.side[0], A1 = half + s.side[1];
  const top = s.towerH - 1.5;
  const cableY = (x: number): number => {
    if (Math.abs(x) <= half) return s.cableLow + (top - s.cableLow) * (x / half) ** 2;
    const out = x < 0 ? -half - x : x - half;
    const L = x < 0 ? s.side[0] : s.side[1];
    const u = Math.min(1, out / L);
    const end = s.deckY + 4;
    return top + (end - top) * u - (s.sideHung ? 0.06 * L * 4 * u * (1 - u) : 0);
  };

  const tw = new Kit();
  tw.use('paint', s.colour);
  for (const x of [-half, half]) {
    tower(tw, x, s.towerH, s.style, lite);
    tw.use('stone', 0xa49d90);
    tw.box(x, -6, 0, s.style.legX + 12, 8, 2 * s.style.legZ + s.style.legZw + 14);
    tw.use('paint', s.colour);
  }
  // Anchorages: massive masonry blocks at the ends of the side spans.
  tw.use('stone', 0x9d968a);
  for (const x of [A0, A1]) tw.box(x + Math.sign(x) * 25, 0, 0, 50, s.deckY + 8, s.deckW + 16);
  const towers: PartDef = {
    kit: tw,
    y0: -6,
    y1: s.towerH + 3,
    life: s.lives.towers,
    opts: { glow: 0xe8eef5, glowK: 0.1, flood: 0xe8eef5, floodK: 0.05 },
    beacons: [-half, half].flatMap((x) => [[x, s.towerH + 2.6, -s.style.legZ], [x, s.towerH + 2.6, s.style.legZ]] as V[]),
    cranes: [{ x: -half + s.style.legX + 4, z: 0, ry: 1.6, ride: true }, { x: half - s.style.legX - 4, z: 0, ry: 4.7, ride: true }],
  };

  const cb = new Kit();
  cb.use('paint', s.colour);
  const lamps: V[] = [];
  const step = lite ? 24 : 12;
  for (const z of s.cableZ) {
    const pts: V[] = [];
    for (let x = A0; x < A1; x += step) pts.push([x, cableY(x), z]);
    pts.push([A1, cableY(A1), z]);
    for (let i = 0; i < pts.length - 1; i++) cb.strut(pts[i], pts[i + 1], 1.1);
    if (Math.abs(z) === Math.max(...s.cableZ.map(Math.abs))) lamps.push(...along(pts.filter((p) => Math.abs(p[0]) <= half + 1), lite ? 48 : 24));
  }
  const cables: PartDef = { kit: cb, cut: 'x2', x0: A0 - 5, x1: A1 + 5, y0: 0, y1: 1, life: s.lives.cables };

  const dk = new Kit();
  const W = s.deckW / 2;
  const deckOne = (y: number, x0: number, x1: number) => {
    dk.use('matte', 0x6d7073);
    dk.box((x0 + x1) / 2, y, 0, x1 - x0, 1.2, s.deckW);
    dk.use('paint', s.colour);
    const bay = lite ? 24 : 12;
    for (const z of [-W, W]) {
      dk.strut([x0, y + 0.6, z], [x1, y + 0.6, z], 1.2);
      dk.strut([x0, y - s.truss, z], [x1, y - s.truss, z], 1.2);
      for (let x = x0, i = 0; x < x1; x += bay, i++) {
        const xb = Math.min(x1, x + bay);
        dk.strut([x, y - s.truss, z], [x, y, z], 0.7);
        dk.strut(i % 2 ? [x, y - s.truss, z] : [x, y, z], i % 2 ? [xb, y, z] : [xb, y - s.truss, z], 0.6);
      }
    }
  };
  deckOne(s.deckY, A0, A1);
  // Suspenders.
  dk.use('paint', s.colour);
  for (let x = A0 + 10; x < A1 - 6; x += lite ? 24 : 12) {
    if (!s.sideHung && Math.abs(x) > half) continue;
    if (Math.abs(Math.abs(x) - half) < 6) continue;
    for (const z of s.cableZ) dk.strut([x, cableY(x), z], [x, s.deckY + 1, z], 0.25);
  }
  // Piers under unhung side spans.
  dk.use('stone', 0x9d968a);
  if (!s.sideHung)
    for (const [a, b] of [[A0, -half], [half, A1]]) {
      const n = Math.max(1, Math.round(Math.abs(b - a) / 60));
      for (let i = 1; i < n; i++) dk.box(a + ((b - a) * i) / n, 0, 0, 5, s.deckY - s.truss, s.deckW * 0.8);
    }
  // Approaches falling to the shore.
  const deckLamps: V[] = [];
  for (const [x, L, sg] of [[A0, s.approach[0], -1], [A1, s.approach[1], 1]] as [number, number, number][]) {
    const n = Math.max(2, Math.round(L / 30));
    for (let i = 0; i < n; i++) {
      const xa = x + sg * (L * i) / n, xb = x + sg * (L * (i + 1)) / n;
      const ya = s.deckY + (8 - s.deckY) * (i / n), yb = s.deckY + (8 - s.deckY) * ((i + 1) / n);
      dk.use('matte', 0x75787a);
      dk.strut([xa, ya - 1, 0], [xb, yb - 1, 0], s.deckW * 0.9, 2.4, true);
      dk.use('stone', 0x9d968a);
      dk.box(xb, 0, 0, 4, Math.max(0.5, yb - 2), s.deckW * 0.5);
      deckLamps.push([xa, ya + 1.6, -W], [xa, ya + 1.6, W]);
    }
  }
  for (let x = A0; x <= A1; x += lite ? 48 : 24) deckLamps.push([x, s.deckY + 2.2, -W], [x, s.deckY + 2.2, W]);
  const ext = Math.max(s.approach[0], s.approach[1]);
  const deck: PartDef = {
    kit: dk,
    cut: 'x2',
    x0: A0 - ext - 5,
    x1: A1 + ext + 5,
    y0: 0,
    y1: 1,
    life: s.lives.deck,
    glowPts: [{ pts: deckLamps, color: 0xffc27a, size: 1.6 }],
  };
  const parts: PartDef[] = [towers, cables, deck];
  if (s.lower) {
    const lw = new Kit();
    lw.use('matte', 0x6d7073);
    lw.box(0, s.lower.y, 0, A1 - A0, 1.2, s.deckW * 0.9);
    lw.use('paint', s.colour);
    for (let x = A0; x < A1; x += lite ? 24 : 12) for (const z of [-W, W]) lw.strut([x, s.lower.y, z], [x, s.deckY - s.truss, z], 0.5);
    parts.push({ kit: lw, cut: 'x2', x0: A0 - 5, x1: A1 + 5, y0: 0, y1: 1, life: s.lower.life });
  }
  if (s.lives.lights) parts.push({ kit: new Kit(), y0: 0, y1: s.towerH + 5, life: standing(s.lives.lights, s.lives.lights + 0.02), glowPts: [{ pts: lamps, color: 0xf3ecd8, size: 2.4 }] });
  return { id: s.id, site, parts };
}

// ---------------------------------------------------------------------------

export function williamsburgBridge(lite: boolean): ModelDef {
  return suspension(
    {
      id: 'williamsburg-bridge',
      towers: BRIDGES.williamsburg.towers as [LL, LL],
      side: [181, 181],
      approach: [330, 300],
      towerH: 102,
      deckY: 41,
      deckW: 36,
      truss: 12,
      cableZ: [-15, -12, 12, 15],
      cableLow: 46,
      sideHung: false,
      colour: 0x7b5f5a,
      style: { legZ: 13.5, legX: 9, legZw: 6, taper: 0.25, struts: [60, 99], brace: [44, 98], lattice: true },
      lives: { towers: standing(1897.0, 1900.6), cables: standing(1900.6, 1901.9), deck: standing(1901.7, 1903.95) },
    },
    lite,
  );
}

export function manhattanBridge(lite: boolean): ModelDef {
  return suspension(
    {
      id: 'manhattan-bridge',
      towers: BRIDGES.manhattan.towers as [LL, LL],
      side: [222, 222],
      approach: [250, 250],
      towerH: 102,
      deckY: 41,
      deckW: 37,
      truss: 7.4,
      cableZ: [-17, -11, 11, 17],
      cableLow: 44,
      sideHung: true,
      colour: 0x8eb4d2,
      style: { legZ: 14, legX: 7, legZw: 9, taper: 0.3, struts: [52, 86, 100], brace: [56, 84], lattice: false },
      lives: { towers: standing(1901.9, 1904.8), cables: standing(1907.5, 1908.5), deck: standing(1908.4, 1909.95), lights: 2009.5 },
    },
    lite,
  );
}

export function gwBridge(lite: boolean): ModelDef {
  return suspension(
    {
      id: 'george-washington-bridge',
      towers: BRIDGES.gwb.towers as [LL, LL],
      side: [186, 198],
      approach: [120, 260],
      towerH: 184,
      deckY: 65,
      deckW: 36,
      truss: 3,
      cableZ: [-18.5, -16, 16, 18.5],
      cableLow: 71,
      sideHung: true,
      colour: 0x8f969b,
      style: { legZ: 17, legX: 16, legZw: 9, taper: 0.22, struts: [60, 118, 180], brace: [70, 176], lattice: true },
      lives: { towers: standing(1927.9, 1929.9), cables: standing(1929.9, 1930.9), deck: standing(1930.6, 1931.8), lights: 2000.5 },
      lower: { y: 53, life: standing(1959.6, 1962.65) },
    },
    lite,
  );
}

export function verrazzanoBridge(lite: boolean): ModelDef {
  return suspension(
    {
      id: 'verrazzano-bridge',
      towers: BRIDGES.verrazzano.towers as [LL, LL],
      side: [370, 370],
      approach: [280, 280],
      towerH: 211,
      deckY: 69.5,
      deckW: 31,
      truss: 7.3,
      cableZ: [-16.6, -14.6, 14.6, 16.6],
      cableLow: 74,
      sideHung: true,
      colour: 0xa8aeb3,
      style: { legZ: 18.5, legX: 10, legZw: 7, taper: 0.32, struts: [72, 140, 208] },
      lives: { towers: standing(1959.75, 1961.7), cables: standing(1962.1, 1963.3), deck: standing(1963.4, 1964.85), lights: 2016.4 },
      lower: { y: 61.5, life: standing(1967.8, 1969.5) },
    },
    lite,
  );
}

// ----------------------------------------------------------------- Queensboro

/**
 * The Queensboro Bridge (Gustav Lindenthal and Henry Hornbostel, 1909): a
 * double-deck cantilever truss across the East River and Roosevelt Island,
 * its top chord rising to the four piers' steel finials.
 */
export function queensboroBridge(lite: boolean, frame: Frame): ModelDef {
  const P = BRIDGES.queensboro.piers as LL[];
  const { site } = between(P[0], P[P.length - 1]);
  const loc = frame(site);
  const xs = P.map(([lon, lat]) => loc(lon, lat)[0]);
  const piers = xs.slice(1, -1);
  const TOP = 86, DECK = 40, LOW = 56, END = 52, Z = 14;
  // The top chord: peaks over the piers, sags between them, falls to the anchorages.
  const topY = (x: number): number => {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      if (x < a || x > b) continue;
      const u = (x - a) / (b - a);
      const ya = i === 0 ? END : TOP, yb = i === xs.length - 2 ? END : TOP;
      if (i === 0 || i === xs.length - 2) return ya + (yb - ya) * u;
      const lo = b - a < 220 ? 70 : LOW;
      return lo + (TOP - lo) * (2 * u - 1) ** 2;
    }
    return END;
  };
  const tw = new Kit();
  tw.use('stone', 0xa39b8c);
  for (const x of piers) tw.box(x, 0, 0, 14, DECK - 2, 2 * Z + 10);
  for (const x of [xs[0], xs[xs.length - 1]]) tw.box(x, 0, 0, 30, DECK + 6, 2 * Z + 12);
  tw.use('paint', 0x9b9380);
  for (const x of piers)
    for (const z of [-Z, Z]) {
      tw.box(x, DECK - 2, z, 4, TOP - DECK + 6, 4);
      cone(tw, x, z, TOP + 4, TOP + 22, 2.2, 0.3, 4);
    }
  const towers: PartDef = { kit: tw, y0: 0, y1: TOP + 22, life: standing(1901.5, 1904.6), cranes: piers.map((x, i) => ({ x, z: 0, ry: i * 1.3, ride: true })), beacons: piers.map((x) => [x, TOP + 22.5, -Z] as V) };

  const tr = new Kit();
  tr.use('paint', 0x9b9380);
  const bay = lite ? 24 : 12;
  const x0 = xs[0], x1 = xs[xs.length - 1];
  for (const z of [-Z, Z]) {
    tr.strut([x0, DECK, z], [x1, DECK, z], 1.6);
    tr.strut([x0, DECK + 9, z], [x1, DECK + 9, z], 0.9);
    let prev: V | null = null;
    for (let x = x0, i = 0; x <= x1 + 0.1; x += bay, i++) {
      const p: V = [x, topY(x), z];
      if (prev) {
        tr.strut(prev, p, 1.5);
        tr.strut(i % 2 ? [prev[0], DECK, z] : prev, i % 2 ? p : [x, DECK, z], 0.8);
      }
      tr.strut([x, DECK, z], p, 0.9);
      prev = p;
    }
  }
  // The upper and lower roadways, and the top lateral bracing.
  tr.use('matte', 0x6d7073);
  tr.box((x0 + x1) / 2, DECK, 0, x1 - x0, 1.1, 2 * Z);
  tr.box((x0 + x1) / 2, DECK + 9, 0, x1 - x0, 0.9, 2 * Z - 3);
  tr.use('paint', 0x9b9380);
  for (let x = x0; x < x1; x += bay * 2) tr.strut([x, topY(x), -Z], [x + bay * 2, topY(x + bay * 2), Z], 0.5);
  const lamps: V[] = [];
  for (let x = x0; x <= x1; x += lite ? 40 : 20) lamps.push([x, topY(x) + 1, -Z], [x, topY(x) + 1, Z]);
  const truss: PartDef = { kit: tr, cut: 'x2', x0: x0 - 5, x1: x1 + 5, y0: 0, y1: 1, life: standing(1904.8, 1909.25), glowPts: [{ pts: lamps, color: 0xf0e2c4, size: 1.8 }] };
  return { id: 'queensboro-bridge', site, parts: [towers, truss] };
}

// ----------------------------------------------------------------- Hell Gate

/**
 * The Hell Gate Bridge (Gustav Lindenthal, 1917): a 298 m steel spandrel-braced
 * arch carrying four railway tracks over the East River between granite
 * towers - deep at its ends, its top chord sweeping up to meet them.
 */
export function hellGateBridge(lite: boolean): ModelDef {
  const { site, half } = between(BRIDGES.hellGate.towers[0], BRIDGES.hellGate.towers[1]);
  const S = half - 15, Z = 10, DECK = 41;
  const tw = new Kit();
  tw.use('stone', 0xb8ad99);
  for (const sx of [-1, 1]) {
    const x = sx * half;
    tw.box(x, 0, 0, 30, 62, 36);
    tw.box(x, 62, 0, 26, 10, 32);
    tw.box(x, 72, 0, 22, 4, 28);
    tw.use('glass', 0xb8ad99);
    tw.box(x + sx * 15.1, 30, 0, 0.3, 26, 14);
    tw.use('stone', 0xb8ad99);
  }
  const towers: PartDef = { kit: tw, y0: 0, y1: 76, life: standing(1912.6, 1914.5), opts: { win: { bay: 14, floor: 26, mx: 0.05, my: 0.05, glass: 0x5b5246, glassK: 0.5, lit: 0 } } };
  const ar = new Kit();
  ar.use('paint', 0x8a4035);
  const yb = (u: number) => 10 + 71 * (1 - u * u);
  const yt = (u: number) => 93 - 18 * u * u + 8 * u ** 10;
  const n = lite ? 16 : 30;
  for (const z of [-Z, Z]) {
    for (let i = 0; i < n; i++) {
      const u0 = -1 + (2 * i) / n, u1 = -1 + (2 * (i + 1)) / n;
      const a: V = [u0 * S, yb(u0), z], b: V = [u1 * S, yb(u1), z], c: V = [u0 * S, yt(u0), z], d: V = [u1 * S, yt(u1), z];
      ar.strut(a, b, 2.4, 2.4);
      ar.strut(c, d, 1.8, 1.8);
      ar.strut(a, c, 0.9);
      ar.strut(i % 2 ? a : c, i % 2 ? d : b, 0.8);
      // Hangers to the deck where the arch is above it.
      if (yb(u0) > DECK + 2) ar.strut(a, [u0 * S, DECK, z], 0.4);
    }
  }
  for (let i = 0; i <= n; i += 2) {
    const u = -1 + (2 * i) / n;
    ar.strut([u * S, yt(u), -Z], [u * S, yt(u), Z], 0.6);
  }
  const arch: PartDef = { kit: ar, cut: 'x2', x0: -S - 2, x1: S + 2, y0: 0, y1: 1, life: standing(1914.6, 1915.8) };
  const dk = new Kit();
  dk.use('paint', 0x8a4035);
  dk.box(0, DECK - 3, 0, 2 * half + 260, 3, 2 * Z + 6);
  dk.use('stone', 0xb8ad99);
  for (const sx of [-1, 1]) for (let x = half + 40; x < half + 130; x += 40) dk.box(sx * x, 0, 0, 6, DECK - 3, 16);
  const deck: PartDef = { kit: dk, cut: 'x2', x0: -half - 135, x1: half + 135, y0: 0, y1: 1, life: standing(1915.8, 1917.2) };
  return { id: 'hell-gate-bridge', site, parts: [towers, arch, deck] };
}

