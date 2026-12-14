import { Kit, type V } from '../../city/layers/modern-kit';
import type { Life, ModelDef, PartDef } from '../../city/layers/modern-sites';
import { cone, razed, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Ballparks and fairgrounds: Ebbets Field (1913-1960), the old Yankee
 * Stadium (1923-2008, taken down 2009-10) and its successor across 161st
 * Street (2009), Shea Stadium (1964-2008, demolished 2009) and Citi Field
 * (2009) in Flushing, the 1964 World's Fair's Unisphere and New York State
 * Pavilion, and the Parachute Jump at Coney Island (from the 1939 Fair,
 * moved in 1941). Each ballpark's model has home plate at its origin and
 * centre field along local -z.
 */

interface Park {
  id: 'ebbets' | 'yankeeOld' | 'yankeeNew' | 'shea' | 'citiField';
  /** Grandstand: inner and outer semi-axes (x across, z along the field) and their heights, per deck. */
  decks: { a0: number; b0: number; y0: number; a1: number; b1: number; y1: number }[];
  /** The stand's ellipse centre along z (negative: toward the outfield), and the arc it covers beyond the foul lines (radians). */
  cz: number;
  wrap: number;
  height: number;
  facade: number;
  seats: number;
  /** Outfield bleachers: [inner radius, outer radius, height] from home plate, over centre field's +-45 degrees. */
  bleachers?: [number, number, number];
  /** Light towers on the roof (from a year). */
  lights?: number;
  /** A roof canopy over the upper deck, and the old Stadium's white frieze along its edge. */
  roof?: { frieze?: boolean };
  /** An entrance rotunda behind home plate (Ebbets Field, Citi Field). */
  rotunda?: number;
  life: Life[];
}

function ballpark(p: Park, lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 18 : 36;
  const t0 = -Math.PI / 4 - p.wrap, t1 = (5 * Math.PI) / 4 + p.wrap;
  // The field: grass, the infield's dirt and its grass square.
  k.use('matte', 0x4f8a3e);
  k.lathe([[0.1, 0.3], [138, 0.3]], seg, { cx: 0, cz: -48 });
  k.use('matte', 0xa77b58);
  const d = 19.4;
  k.quad([0, 0.42, 6], [d + 8, 0.42, -d], [0, 0.42, -2 * d - 8], [-d - 8, 0.42, -d]);
  k.use('matte', 0x5a9646);
  k.quad([0, 0.5, -2], [d - 2, 0.5, -d], [0, 0.5, -2 * d + 2], [-d + 2, 0.5, -d]);
  // The decks: raked seating and their fascias.
  for (const dk of p.decks) {
    k.use('stone', p.seats);
    k.rings([[dk.a0, dk.b0, dk.y0], [dk.a1, dk.b1, dk.y1]], seg, t0, t1, 0, p.cz);
    k.use('stone', 0xd8d6d0);
    k.rings([[dk.a0, dk.b0, dk.y0 - 2.2], [dk.a0, dk.b0, dk.y0]], seg, t0, t1, 0, p.cz);
  }
  const last = p.decks[p.decks.length - 1];
  // The outer wall, with windows (lit at night) and the ends' walls.
  k.use('glass', p.facade);
  k.rings([[last.a1 + 1, last.b1 + 1, 0], [last.a1 + 1, last.b1 + 1, p.height]], seg, t0, t1, 0, p.cz);
  for (const t of [t0, t1]) {
    const dk = p.decks[0];
    const P = (a: number, b: number, y: number): V => [Math.cos(t) * a, y, p.cz + Math.sin(t) * b];
    k.quad(P(dk.a0, dk.b0, 0), P(last.a1 + 1, last.b1 + 1, 0), P(last.a1 + 1, last.b1 + 1, p.height), P(dk.a0, dk.b0, dk.y0));
  }
  if (p.roof) {
    k.use('roof', 0x8c8f91);
    k.rings([[last.a1 + 1, last.b1 + 1, p.height], [last.a0 + 4, last.b0 + 4, p.height + 2]], seg, t0, t1, 0, p.cz);
    if (p.roof.frieze) {
      k.use('paint', 0xf1efe8);
      const n = lite ? 24 : 60;
      for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * (i + 0.5)) / n;
        const x = Math.cos(a) * (last.a0 + 4), z = p.cz + Math.sin(a) * (last.b0 + 4);
        k.strut([x, p.height + 2, z], [x, p.height - 2.5, z], 0.35);
      }
      k.rings([[last.a0 + 4, last.b0 + 4, p.height + 0.6], [last.a0 + 4, last.b0 + 4, p.height + 2.2]], seg, t0, t1, 0, p.cz);
    }
  }
  if (p.bleachers) {
    const [r0, r1, h] = p.bleachers;
    k.use('stone', p.seats);
    k.rings([[r0, r0, 2], [r1, r1, h]], lite ? 8 : 16, (-3 * Math.PI) / 4, -Math.PI / 4);
    k.use('glass', p.facade);
    k.rings([[r1 + 0.5, r1 + 0.5, 0], [r1 + 0.5, r1 + 0.5, h]], lite ? 8 : 16, (-3 * Math.PI) / 4, -Math.PI / 4);
    // The scoreboard.
    k.use('lamp', 0x3a4a3a);
    k.box(Math.cos(-0.95) * (r1 - 6), h, Math.sin(-0.95) * (r1 - 6), 22, 10, 1.2, 0.95 - Math.PI / 2);
  }
  if (p.rotunda) {
    k.use('glass', p.facade);
    k.lathe([[p.rotunda, 0], [p.rotunda, 22]], lite ? 12 : 20, { cx: 0, cz: p.cz + last.b1 + p.rotunda * 0.6 });
    k.use('roof', 0x6d6f70);
    k.lathe([[p.rotunda + 0.6, 22], [0.2, 25]], lite ? 12 : 20, { cx: 0, cz: p.cz + last.b1 + p.rotunda * 0.6 });
  }
  const parts: PartDef[] = [{ kit: k, y0: 0, y1: p.height + 3, life: p.life, opts: { win: { bay: 5, floor: 5, mx: 0.2, my: 0.25, glass: 0x2d2f30, glassK: 0.7, lit: 0.5 } }, cranes: lite ? [] : [{ x: 60, z: 20, ry: 0.6 }, { x: -60, z: 20, ry: 2.4 }] }];
  if (p.lights) {
    const lk = new Kit();
    const pts: V[] = [];
    lk.use('metal', 0x6f7376);
    for (const a of [t0 + 0.15, -0.3, Math.PI / 2 - 0.6, Math.PI / 2 + 0.6, Math.PI + 0.3, t1 - 0.15]) {
      const x = Math.cos(a) * (last.a1 - 2), z = p.cz + Math.sin(a) * (last.b1 - 2);
      lk.strut([x, p.height, z], [x, p.height + 14, z], 0.8);
      lk.box(x, p.height + 14, z, 8, 4, 1, -a + Math.PI / 2);
      for (let i = 0; i < 4; i++) pts.push([x + Math.sin(a) * (i - 1.5) * 1.8, p.height + 16, z - Math.cos(a) * (i - 1.5) * 1.8]);
    }
    const [, b1, g0, g1] = p.life[0];
    parts.push({ kit: lk, y0: p.height, y1: p.height + 18, life: [[Math.max(b1, p.lights), Math.max(b1, p.lights) + 0.3, g0, g1]], glowPts: [{ pts, color: 0xfff6e0, size: 4 }] });
  }
  return { id: p.id, site: SITES[p.id], parts };
}

const deck = (a0: number, b0: number, y0: number, a1: number, b1: number, y1: number) => ({ a0, b0, y0, a1, b1, y1 });

export function ballparks(lite: boolean): ModelDef[] {
  const parks: Park[] = [
    {
      id: 'ebbets',
      decks: [deck(48, 24, 2, 72, 46, 12), deck(62, 38, 15, 86, 60, 26)],
      cz: -10,
      wrap: 0.05,
      height: 27,
      facade: 0x9b5a44,
      seats: 0x41694a,
      bleachers: [104, 118, 9],
      lights: 1938.4,
      roof: {},
      rotunda: 14,
      life: razed(1912.2, 1913.3, 1960.15, 1960.6),
    },
    {
      id: 'yankeeOld',
      decks: [deck(62, 30, 2, 92, 58, 14), deck(78, 46, 17, 112, 80, 27), deck(92, 62, 30, 124, 92, 38)],
      cz: -12,
      wrap: 0.12,
      height: 39,
      facade: 0xd9d3c4,
      seats: 0x355b8c,
      bleachers: [125, 150, 12],
      lights: 1946.4,
      roof: { frieze: true },
      life: razed(1922.35, 1923.3, 2009.8, 2010.4),
    },
    {
      id: 'yankeeNew',
      decks: [deck(64, 32, 2, 96, 60, 15), deck(82, 50, 18, 116, 84, 28), deck(96, 66, 31, 128, 96, 40)],
      cz: -12,
      wrap: 0.14,
      height: 42,
      facade: 0xd5c9ae,
      seats: 0x2d4e80,
      bleachers: [124, 150, 13],
      lights: 2008,
      roof: { frieze: true },
      life: standing(2006.65, 2009.25),
    },
    {
      id: 'shea',
      decks: [deck(60, 30, 2, 88, 60, 12), deck(74, 46, 15, 104, 78, 24), deck(86, 60, 27, 118, 98, 36)],
      cz: -14,
      wrap: 0.02,
      height: 37,
      facade: 0x2f64a8,
      seats: 0x4f6e9e,
      lights: 1964,
      life: razed(1962.3, 1964.3, 2008.85, 2009.2),
    },
    {
      id: 'citiField',
      decks: [deck(60, 30, 2, 90, 58, 13), deck(76, 48, 17, 106, 78, 27), deck(88, 62, 30, 116, 90, 36)],
      cz: -12,
      wrap: 0.18,
      height: 37,
      facade: 0x8e4a37,
      seats: 0x2a4f3d,
      bleachers: [118, 134, 11],
      lights: 2009,
      roof: {},
      rotunda: 20,
      life: standing(2006.9, 2009.25),
    },
  ];
  return parks.map((p) => ballpark(p, lite));
}

// ---------------------------------------------------------- 1964 World's Fair

/** The Unisphere (Gilmore Clarke, 1964): a 37 m stainless-steel globe, tilted as the earth is, ringed by three orbits, over its pool. */
export function unisphere(lite: boolean): ModelDef {
  const k = new Kit();
  const R = 18.3, C = 25, tilt = (23.5 * Math.PI) / 180;
  const rot = (p: V): V => [p[0], C + p[1] * Math.cos(tilt) - p[2] * Math.sin(tilt), p[1] * Math.sin(tilt) + p[2] * Math.cos(tilt)];
  const S = (lat: number, lon: number, r = R): V => rot([Math.cos(lat) * Math.cos(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.sin(lon) * r]);
  k.use('metal', 0xc8ccd0);
  const nm = lite ? 8 : 16, np = lite ? 12 : 24;
  for (let m = 0; m < nm; m++) {
    const lon = (m / nm) * Math.PI * 2;
    for (let i = 0; i < np; i++) k.strut(S(-Math.PI / 2 + (Math.PI * i) / np, lon), S(-Math.PI / 2 + (Math.PI * (i + 1)) / np, lon), 0.35);
  }
  for (const lat of [-60, -30, 0, 30, 60]) {
    const la = (lat * Math.PI) / 180;
    for (let i = 0; i < np; i++) k.strut(S(la, (i / np) * Math.PI * 2), S(la, ((i + 1) / np) * Math.PI * 2), 0.3);
  }
  // Three orbit rings.
  for (const [a, b, tz] of [[1.25, 1.12, 0.5], [1.3, 1.1, -0.7], [1.18, 1.16, 1.4]] as [number, number, number][]) {
    for (let i = 0; i < np; i++) {
      const p = (t: number): V => {
        const x = Math.cos(t) * R * a, z = Math.sin(t) * R * b;
        return [x, C + Math.sin(t) * Math.sin(tz) * R * 0.6, z * Math.cos(tz * 0.3)];
      };
      k.strut(p((i / np) * Math.PI * 2), p(((i + 1) / np) * Math.PI * 2), 0.35);
    }
  }
  // The tripod and the pool.
  k.use('metal', 0x9da2a6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.strut([Math.cos(a) * 7, 0, Math.sin(a) * 7], [0, C - R + 2, 0], 1.4);
  }
  k.use('stone', 0xbcb6aa);
  k.lathe([[46, 0], [46, 0.6], [44.5, 0.6]], lite ? 24 : 40);
  k.use('curtain', 0x34505d);
  k.lathe([[0.1, 0.35], [44.5, 0.35]], lite ? 24 : 40);
  return {
    id: 'unisphere',
    site: SITES.unisphere,
    parts: [{ kit: k, y0: 0, y1: 44, life: standing(1963.4, 1964.3), opts: { glow: 0xe8f0ff, glowK: 0.25, curtain: { bay: 40, floor: 40, mx: 0, my: 0, glass: 0x34505d, glassK: 0, lit: 0 } }, cranes: [{ x: 26, z: 8, ry: 2 }] }],
  };
}

/** The New York State Pavilion (Philip Johnson, 1964): three concrete observation towers with saucer decks, and the Tent of Tomorrow's ring of columns. */
export function nysPavilion(lite: boolean): ModelDef {
  const k = new Kit();
  const CON = 0xd2cec4;
  for (const [x, z, h, r] of [[-12, 8, 69, 9], [8, 12, 46, 8], [-2, -10, 18, 7]] as [number, number, number, number][]) {
    k.use('stone', CON);
    for (const [dx, dz] of [[-1.5, 0], [1.5, 0]]) cone(k, x + dx, z + dz, 0, h, 1.2, 1.2, 8);
    k.use('metal', 0xb8b3a6);
    k.lathe([[r * 0.5, h - 2], [r, h - 0.5], [r, h + 1.5], [r * 0.6, h + 3]], lite ? 10 : 18, { cx: x, cz: z });
  }
  // The Tent of Tomorrow: sixteen 30 m columns round an elliptical tension ring.
  const tx = 75, tz = 0, A = 50, B = 38;
  k.use('stone', CON);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    cone(k, tx + Math.cos(a) * A, tz + Math.sin(a) * B, 0, 30, 1.4, 1.1, 8);
  }
  k.use('paint', 0xe6e3da);
  k.rings([[A + 1, B + 1, 29], [A + 1, B + 1, 31]], lite ? 16 : 32, 0, Math.PI * 2, tx, tz);
  k.use('matte', 0x8f8a80);
  k.lathe([[A - 2, 0.2], [A - 2, 1.2]], lite ? 16 : 32, { cx: tx, cz: tz, sz: B / A });
  return {
    id: 'nys-pavilion',
    site: SITES.nysPavilion,
    parts: [{ kit: k, y0: 0, y1: 73, life: standing(1963.3, 1964.3), opts: { flood: 0xffe4c0, floodK: 0.2 }, cranes: [{ x: 30, z: -30, ry: 1 }] }],
  };
}

/** The Parachute Jump (1939 World's Fair, re-erected at Coney Island in 1941): an 80 m steel tower and the ring of arms that hoisted the chutes. */
export function parachuteJump(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('paint', 0xb7392b);
  const hw = (y: number) => 7 - (y / 64) * 4.5;
  const C = (y: number, i: number): V => [(i < 2 ? -1 : 1) * hw(y), y, (i % 3 === 0 ? -1 : 1) * hw(y)];
  const step = lite ? 12 : 6;
  for (let i = 0; i < 4; i++) k.strut(C(0, i), C(64, i), 0.7);
  for (let y = 0; y < 64; y += step)
    for (let i = 0; i < 4; i++) {
      k.strut(C(y, i), C(y, (i + 1) % 4), 0.35);
      k.strut(C(y, i), C(y + step, (i + 1) % 4), 0.28);
    }
  // The canopy: twelve arms out to a ring, the cap and mast.
  const n = 12, R = 18;
  const ring: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p: V = [Math.cos(a) * R, 70, Math.sin(a) * R];
    ring.push(p);
    k.strut([0, 64, 0], p, 0.5);
    k.strut([0, 76, 0], p, 0.35);
  }
  for (let i = 0; i < n; i++) k.strut(ring[i], ring[(i + 1) % n], 0.4);
  k.use('paint', 0xd9d3c8);
  cone(k, 0, 0, 64, 79, 3, 0.4, 8);
  const lamps: V[] = [...ring.map((p) => [p[0], p[1] - 0.4, p[2]] as V)];
  for (let y = 4; y < 64; y += 6) for (let i = 0; i < 4; i++) lamps.push(C(y, i));
  return {
    id: 'parachute-jump',
    site: SITES.parachute,
    parts: [
      { kit: k, y0: 0, y1: 80, life: standing(1940.9, 1941.4), beacons: [[0, 79.5, 0]] },
      { kit: new Kit(), y0: 0, y1: 80, life: standing(2006.4, 2006.42), glowPts: [{ pts: lamps, color: 0xffd9e0, size: 2.6 }] },
    ],
  };
}
