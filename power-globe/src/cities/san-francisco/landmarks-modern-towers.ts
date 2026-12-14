import { Kit, lerpTable, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { cyl, frustum, loft, pyramid, roundRect, shrink, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * San Francisco's towers, modelled at their true heights and silhouettes:
 * the Hobart Building (1914, 86 m), the Russ Building (1927, 133 m, the
 * city's tallest until 1964), Coit Tower on Telegraph Hill (1933, 64 m),
 * 555 California Street (1969, 237 m, dark granite with sawtooth bays and a
 * stepped crown), the Transamerica Pyramid (1972, 260 m, its elevator and
 * stair wings and its spire), Sutro Tower on Mount Sutro (1973, 298 m, the
 * red-and-white tripod) and Salesforce Tower (2018, 326 m, its open crown
 * lit at night). Each rises through its construction years with cranes on
 * top.
 */

// --------------------------------------------------------- Transamerica Pyramid

export function transamerica(_lite: boolean): ModelDef {
  const k = new Kit();
  const W0 = 53.3, T = 212, W1 = 13.4;
  const hw = (y: number) => (W0 + (W1 - W0) * (y / T)) / 2;
  // The base: a sloped frame of precast columns round a glazed lobby.
  k.use('curtain', 0x5d6a72);
  k.box(0, 0, 0, W0 - 14, 16, W0 - 14);
  k.use('stone', 0xe7e2d8);
  for (let i = 0; i < 9; i++) {
    const u = -1 + (2 * i) / 8;
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
      const a: V = sx ? [sx * hw(0), 0, u * hw(0)] : [u * hw(0), 0, sz * hw(0)];
      const b: V = sx ? [sx * hw(16), 16, u * hw(16)] : [u * hw(16), 16, sz * hw(16)];
      k.strut(a, b, 1.1, 1.1);
    }
  }
  // The tapering body (punched windows in white quartz precast).
  k.use('glass', 0xe8e3d9);
  frustum(k, [-hw(16), hw(16), -hw(16), hw(16)], [-hw(T), hw(T), -hw(T), hw(T)], 16, T);
  // The wings: vertical-sided shafts on the east (lifts) and west (stairs) faces, from the 29th floor.
  const wy0 = 112;
  for (const sx of [-1, 1]) {
    const x0 = hw(wy0) - 0.5;
    k.use('stone', 0xe3ded3);
    const xs = sx > 0 ? [hw(wy0) - 6, hw(T) + 9.5] : [-hw(T) - 9.5, -hw(wy0) + 6];
    // Sloped underside where the wing grows out of the pyramid's face.
    frustum(k, [sx * x0 - 0.01, sx * x0, -6, 6], [Math.min(...xs), Math.max(...xs), -6, 6], wy0 - 22, wy0, false);
    k.block(xs[0], wy0, -6, xs[1], T + 6, 6);
    k.use('roof', 0x6f7376);
    k.block(xs[0], T + 6, -6, xs[1], T + 6.6, 6);
  }
  // The spire: aluminium panels to 260 m.
  k.use('metal', 0xd9dadb);
  pyramid(k, 0, T, 0, W1, W1, 48);
  k.use('lamp', 0xfff5e6);
  k.box(0, 252, 0, 1.2, 2, 1.2);
  return {
    id: 'transamerica',
    site: SITES.transamerica,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 1.9, floor: 3.85, mx: 0.24, my: 0.38, glass: 0x2e3a44, glassK: 0.9, lit: 0.55 }, flood: 0xfff4e4, floodK: 0.16, glow: 0xfff4e4, glowK: 0.1 },
        y0: 0,
        y1: 260,
        // Complete as its card's year (1972) opens; the spire topped out in 1972 and it opened that autumn.
        life: standing(1969.95, 1971.95),
        beacons: [[0, 260.5, 0]],
        cranes: [{ x: 0, z: 0, ry: 0.4, ride: true }],
      },
    ],
  };
}

// -------------------------------------------------------------- Salesforce Tower

export function salesforce(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 3 : 5;
  const R = (y: number) => lerpTable([[0, 26], [190, 26], [297, 20.5], [326, 15.5]], y);
  const ring = (y: number) => roundRect(R(y), R(y), R(y) * 0.38, seg);
  // The glass shaft with its pearl-white sunshades, tapering from 190 m.
  k.use('curtain', 0xe4e8ea);
  const ys = [0, 100, 190, 230, 265, 297];
  for (let i = 0; i < ys.length - 1; i++) loft(k, ring(ys[i]), ys[i], ring(ys[i + 1]), ys[i + 1]);
  k.use('stone', 0xd4d6d4);
  k.prismRing(ring(0).map(([x, z]) => [x * 1.04, z * 1.04] as [number, number]), 0, 8);
  const shaft = {
    kit: k,
    opts: { curtain: { bay: 1.5, floor: 4.1, mx: 0.08, my: 0.42, glass: 0x7f909c, glassK: 0.6, lit: 0.7, warm: 0xf4f0e8 } },
    y0: 0,
    y1: 297,
    life: standing(2013.35, 2017.3),
    cranes: [{ x: -14, z: 10, ry: 0.5, ride: true }, { x: 14, z: -10, ry: 3.6, ride: true }],
  };
  // The open crown: vertical fins and rings round a void, Jim Campbell's lights inside it.
  const c = new Kit();
  c.use('paint', 0xe8eaea);
  const fins = lite ? 24 : 48;
  const r0 = ring(297), r1 = ring(326);
  const n = r0.length;
  for (let i = 0; i < n; i += Math.max(1, Math.floor(n / fins))) {
    c.strut([r0[i][0], 297, r0[i][1]], [r1[i][0], 326, r1[i][1]], 0.9, 0.5);
  }
  for (const y of [297.3, 305, 313, 320, 325.4]) {
    const r = ring(y);
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      c.strut([a[0], y, a[1]], [b[0], y, b[1]], 0.6, 0.6);
    }
  }
  c.use('lamp', 0xdfe9ff);
  loft(c, shrink(r0, 0.86), 298, shrink(r1, 0.86), 323);
  const crown = {
    kit: c,
    opts: { glow: 0xdfe9ff, glowK: 0.4 },
    y0: 297,
    y1: 326,
    life: standing(2017.3, 2017.75),
    beacons: [[0, 326.6, 0]] as V[],
    tag: 'crown',
  };
  return { id: 'salesforce', site: SITES.salesforce, parts: [shaft, crown] };
}

// ---------------------------------------------------------- 555 California Street

export function bofa(lite: boolean): ModelDef {
  const k = new Kit();
  // The footprint (OSM): 84 m by 44 m, its long faces folded into bay windows.
  const X0 = -31.6, X1 = 52.3, Z = 21.5;
  const tooth = lite ? 6 : 3;
  const H = [[X0, -10, 237], [-10, 12, 226], [12, 33, 214], [33, X1, 200]] as [number, number, number][];
  const BAY = 0x4a3a38;
  k.use('glass', BAY);
  for (const [a, b, h] of H) {
    // Sawtooth faces: each bay a pair of slanted planes.
    for (const sz of [-1, 1]) {
      for (let x = a; x < b - 0.01; x += tooth) {
        const x1 = Math.min(b, x + tooth), xm = (x + x1) / 2;
        const p0: V = [x, 0, sz * Z], pm: V = [xm, 0, sz * (Z + 1.4)], p1: V = [x1, 0, sz * Z];
        const up = (p: V): V => [p[0], h, p[2]];
        if (sz > 0) {
          k.quad(p0, pm, up(pm), up(p0));
          k.quad(pm, p1, up(p1), up(pm));
        } else {
          k.quad(pm, p0, up(p0), up(pm));
          k.quad(p1, pm, up(pm), up(p1));
        }
      }
    }
    k.use('roof', 0x2e2a2a);
    k.block(a, h - 0.5, -Z - 1.4, b, h, Z + 1.4);
    k.use('glass', BAY);
  }
  // End walls, the steps between the crown's sections.
  for (let i = 0; i < H.length; i++) {
    const [a, , h] = H[i];
    const prev = i ? H[i - 1][2] : 0;
    if (i === 0) k.quad([a, 0, Z], [a, 0, -Z], [a, h, -Z], [a, h, Z]);
    else k.quad([a, Math.min(prev, h), Z], [a, Math.min(prev, h), -Z], [a, Math.max(prev, h), -Z], [a, Math.max(prev, h), Z]);
  }
  const [, b, h] = H[H.length - 1];
  k.quad([b, 0, -Z], [b, 0, Z], [b, h, Z], [b, h, -Z]);
  // The plaza's granite podium and the lobby.
  k.use('stone', 0x4c3a38);
  k.block(X0 - 2, 0, -Z - 3, X1 + 2, 7, Z + 3);
  return {
    id: 'bofa',
    site: SITES.bofa,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 3, floor: 3.9, mx: 0.2, my: 0.34, glass: 0x1c2228, glassK: 0.7, lit: 0.55 } },
        y0: 0,
        y1: 237,
        life: standing(1966.6, 1969.6),
        beacons: [[X0 + 6, 237.6, 0]],
        cranes: [{ x: 0, z: 0, ry: 0.8, ride: true }, { x: 30, z: 0, ry: 3.4, ride: true }],
      },
    ],
  };
}

// ---------------------------------------------------------------- Russ Building

export function russ(lite: boolean): ModelDef {
  const k = new Kit();
  const TERRA = 0xd9cdb6;
  k.use('glass', TERRA);
  // The block-wide base (Montgomery Street front at -x), wings to the 14th floor.
  k.block(-17.8, 0, -41.4, 28.2, 62, 41.2);
  // The central tower with its Gothic setbacks.
  k.block(-17.8, 62, -15, 10, 100, 15);
  k.block(-15, 100, -12, 7, 118, 12);
  k.block(-12, 118, -9, 4, 126, 9);
  k.use('stone', 0xe4dac6);
  for (const [x0, x1, z0, z1, y] of [[-17.8, 28.2, -41.4, 41.2, 62], [-17.8, 10, -15, 15, 100], [-15, 7, -12, 12, 118]] as [number, number, number, number, number][]) {
    k.block(x0 - 0.5, y - 1.2, z0 - 0.5, x1 + 0.5, y, z1 + 0.5);
  }
  // Pinnacles on the setbacks and the crown.
  if (!lite)
    for (const [x, z, y, h] of [[-17.8, -15, 100, 6], [-17.8, 15, 100, 6], [10, -15, 100, 6], [10, 15, 100, 6], [-15, -12, 118, 5], [-15, 12, 118, 5], [7, -12, 118, 5], [7, 12, 118, 5]] as [number, number, number, number][]) {
      k.box(x, y, z, 1.6, h, 1.6);
      pyramid(k, x, y + h, z, 1.6, 1.6, 2);
    }
  k.use('roof', 0x7c7263);
  frustum(k, [-12, 4, -9, 9], [-7, -1, -4, 4], 126, 133);
  return {
    id: 'russ',
    site: SITES.russ,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 2.6, floor: 3.9, mx: 0.28, my: 0.38, glass: 0x2c3036, glassK: 0.8, lit: 0.5 }, flood: 0xffe8c4, floodK: 0.12 },
        y0: 0,
        y1: 133,
        life: standing(1926.2, 1927.75),
        beacons: [[-4, 133.5, 0]],
        cranes: [{ x: 5, z: 0, ry: 1, ride: true }],
      },
    ],
  };
}

// --------------------------------------------------------------- Hobart Building

export function hobart(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xdcd2bd);
  // The tall front toward Market Street (+x) and its rounded rear tower.
  k.block(-3.5, 0, -19.8, 11.8, 66, 12.5);
  k.lathe([[8.5, 0], [8.5, 72]], lite ? 8 : 14, { cx: 0, cz: 12, sx: 1.4, sz: 1 });
  k.use('stone', 0xe8decb);
  k.block(-4.1, 64, -20.4, 12.4, 67, 13.1);
  // The baroque crown: an attic, a mansard and a cupola.
  k.use('glass', 0xdcd2bd);
  k.block(-2, 67, -14, 10, 76, 8);
  k.use('roof', 0x5f6a66);
  frustum(k, [-2, 10, -14, 8], [0.5, 7.5, -10, 4], 76, 82);
  k.lathe([[9, 72], [8, 76], [3, 80], [0.01, 81]], lite ? 8 : 14, { cx: 0, cz: 12, sx: 1.4, sz: 1 });
  k.use('stone', 0xe8decb);
  cyl(k, 4, -3, 82, 85, 1.8, 1.6, 8);
  k.use('roof', 0x5f6a66);
  cyl(k, 4, -3, 85, 86.5, 1.9, 0.2, 8);
  return {
    id: 'hobart',
    site: SITES.hobart,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 2.2, floor: 3.8, mx: 0.28, my: 0.38, glass: 0x2c3036, glassK: 0.8, lit: 0.5 }, flood: 0xffe8c4, floodK: 0.14 },
        y0: 0,
        y1: 86.5,
        life: standing(1913.4, 1914.6),
        cranes: [{ x: 4, z: 0, ry: 2, ride: true }],
      },
    ],
  };
}

// ------------------------------------------------------------------- Sutro Tower

export function sutro(lite: boolean): ModelDef {
  const k = new Kit();
  const RED = 0xc2392b, WHITE = 0xeeeeea;
  const band = (y: number) => (Math.floor(y / 21.3) % 2 ? WHITE : RED);
  // Three legs from a 60 m triangle, drawn in to a waist at the 160 m platform, then up to the crossarms.
  const legR = (y: number) => lerpTable([[0, 33], [160, 9.5], [250, 8], [298, 7.5]], y);
  const ang = [0, 1, 2].map((i) => (i * 2 * Math.PI) / 3 - Math.PI / 2);
  const leg = (i: number, y: number): V => [Math.cos(ang[i]) * legR(y), y, Math.sin(ang[i]) * legR(y)];
  const ystep = lite ? 20 : 10;
  for (let y = -6; y < 290; y += ystep) {
    const y1 = Math.min(290, y + ystep);
    for (let i = 0; i < 3; i++) {
      k.use('paint', band(y + ystep / 2));
      const w = lerpTable([[0, 3.6], [160, 2.6], [290, 2]], y);
      k.strut(leg(i, Math.max(0, y)), leg(i, y1), w, w);
      // Lattice bracing between the legs.
      if (!lite || y % 40 === 0) k.strut(leg(i, Math.max(0, y)), leg((i + 1) % 3, y1), 0.45);
    }
  }
  // The platforms: the 160 m triangle, and the T-shaped crossarms at 230 m and 270 m holding the antennas.
  k.use('paint', WHITE);
  for (const y of [160, 230, 270]) for (let i = 0; i < 3; i++) k.strut(leg(i, y), leg((i + 1) % 3, y), 1.6, 1.6);
  for (const [y, reach] of [[232, 22], [272, 16]] as [number, number][]) {
    k.use('paint', RED);
    for (let i = 0; i < 3; i++) {
      const p = leg(i, y);
      const d = Math.hypot(p[0], p[2]);
      const out: V = [(p[0] / d) * (d + reach), y, (p[2] / d) * (d + reach)];
      k.strut(p, out, 2.2, 2.2);
      k.strut([out[0], y - 2, out[2]], [out[0], y + 10, out[2]], 1.4);
    }
  }
  // The antenna masts above the legs.
  k.use('paint', WHITE);
  for (let i = 0; i < 3; i++) {
    const p = leg(i, 290);
    cyl(k, p[0], p[2], 290, 298, 1, 0.5, 6);
  }
  // The equipment building at the foot.
  k.use('stone', 0xc9c3b6);
  k.block(-12, -8, -12, 12, 10, 12);
  return {
    id: 'sutro',
    site: SITES.sutro,
    parts: [
      {
        kit: k,
        opts: { glow: 0xffd0c0, glowK: 0.05 },
        y0: -8,
        y1: 298,
        life: standing(1971.45, 1973.3),
        beacons: [...[0, 1, 2].map((i) => leg(i, 298.6)), ...[0, 1, 2].map((i) => leg(i, 160.8)), ...[0, 1, 2].map((i) => leg(i, 230.8))],
        cranes: [{ x: 0, z: 0, ry: 0.3, ride: true }],
      },
    ],
  };
}

// ------------------------------------------------------------------- Coit Tower

export function coit(lite: boolean): ModelDef {
  const k = new Kit();
  const C = 0xe9e2d2;
  // The base building (the murals' lobby) and the terrace, set into the hilltop.
  k.use('glass', C);
  k.block(-10.5, -6, -8.5, 10.5, 7.5, 13.5);
  k.use('roof', 0xbdb5a4);
  k.block(-10.8, 7.5, -8.8, 10.8, 8.1, 13.8);
  // The fluted shaft: a 64 m concrete column.
  k.use('stone', C);
  const seg = lite ? 12 : 24;
  const flutes = lite ? 0 : 16;
  cyl(k, 0, 2, 7.5, 54, 5.7, 5.5, seg);
  for (let i = 0; i < flutes; i++) {
    const a = (i / flutes) * Math.PI * 2;
    k.box(Math.cos(a) * 5.6, 8, 2 + Math.sin(a) * 5.6, 0.9, 45.5, 0.9, -a);
  }
  // The observation level's arches and the crown.
  k.use('glass', C);
  cyl(k, 0, 2, 54, 60, 6, 6, seg);
  k.use('stone', C);
  cyl(k, 0, 2, 60, 61.5, 6.6, 6.6, seg);
  cyl(k, 0, 2, 61.5, 64, 5.8, 5.2, seg);
  return {
    id: 'coit',
    site: SITES.coit,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 2.4, floor: 6, mx: 0.32, my: 0.18, glass: 0x2a2f34, glassK: 0.9, lit: 0.3 }, flood: 0xfff4e6, floodK: 0.55 },
        y0: -6,
        y1: 64,
        // Topped out within its card's year (the tour shows each card at the start of its year): the shaft from late 1932, dedicated in October 1933.
        life: standing(1932.3, 1933.05),
        cranes: [{ x: 9, z: 2, ry: 2.4, ride: false }],
      },
    ],
  };
}
