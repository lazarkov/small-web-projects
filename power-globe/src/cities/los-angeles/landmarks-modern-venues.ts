import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef, PartDef } from '../../city/layers/modern-sites';
import { SITES } from './landmarks-modern-sites';
import { archBand, colonnade, ellipse, lid, ringLid, stands, standing, until, type Ring } from './landmarks-modern-kit';

/**
 * Los Angeles's stadiums, halls and museums: the Memorial Coliseum (1923,
 * raised for the 1932 Olympics; its peristyle torch lit for the Games of
 * 1932 and 1984), the Rose Bowl (1922, closed into a bowl in 1928), the
 * Hollywood Bowl's shells (1929 and 2004), the Pan-Pacific Auditorium (1935,
 * lost in 1989), Dodger Stadium (1962) in Chavez Ravine, the Forum (1967),
 * the Getty Center (1997) on its hilltop, and SoFi Stadium (2020) under its
 * translucent canopy.
 */

const GRASS = 0x4f7d3b;
const CONCRETE = 0xd2ccbf;

// ------------------------------------------------------------------ Coliseum

/** The Coliseum's torch flame: its own model, shown only while an Olympic moment plays (landmarks-modern.ts). */
export const COLISEUM_FLAME = 'coliseum-flame';
/** Where the torch stands in the Coliseum's frame (the peristyle's great arch). */
export const TORCH: V = [152, 31.5, 0];

/**
 * The Los Angeles Memorial Coliseum (1921-1923): an oval bowl, half sunk in
 * the ground, open at the east end to the peristyle's arcade and its great
 * central arch. Raised and enlarged to 101,000 seats for the 1932 Olympics,
 * when the torch was set over the arch.
 */
export function coliseum(lite: boolean): ModelDef[] {
  const seg = lite ? 40 : 72;
  const gap = 0.42; // the stands' opening at the east end (radians either side of +x)
  const bowl = new Kit();
  // The field and the running track.
  bowl.use('matte', 0x8e6c55);
  lid(bowl, 0, 0.35, 0, 122, seg, 64);
  bowl.use('matte', GRASS);
  lid(bowl, 0, 0.45, 0, 104, seg, 48);
  bowl.use('paint', 0xf2f2ee);
  bowl.block(-55, 0.5, -24.4, 55, 0.56, -24);
  bowl.block(-55, 0.5, 24, 55, 0.56, 24.4);
  stands(bowl, { a0: 124, b0: 66, a1: 176, b1: 120, y0: 0.5, y1: 22, seg, t0: gap, t1: Math.PI * 2 - gap, colors: [0x9a9384, 0xa59e8f, 0x9a9384, 0xa59e8f], wall: CONCRETE, wallMat: 'stone' });
  // The peristyle: an arcade across the open end, the great arch at its middle.
  const per = new Kit();
  const px = 150;
  per.use('stone', CONCRETE);
  per.block(px - 6, 0, -82, px + 6, 2, 82);
  const bays = lite ? 7 : 13;
  for (let i = 0; i <= bays; i++) {
    const z = -78 + (156 * i) / bays;
    if (Math.abs(z) < 16) continue;
    per.block(px - 4, 2, z - 1.6, px + 4, 17, z + 1.6);
  }
  per.block(px - 4.5, 17, -80, px + 4.5, 20.5, -16);
  per.block(px - 4.5, 17, 16, px + 4.5, 20.5, 80);
  // The central arch.
  per.block(px - 5, 2, -16, px + 5, 29, -11);
  per.block(px - 5, 2, 11, px + 5, 29, 16);
  per.block(px - 5, 25, -16, px + 5, 30, 16);
  // The arch's soffit and spandrels, spanning across z.
  for (let i = 0; i < 10; i++) {
    const a0 = (Math.PI * i) / 10, a1 = (Math.PI * (i + 1)) / 10;
    const z0 = Math.cos(a0) * 11, z1 = Math.cos(a1) * 11, y0 = 14 + Math.sin(a0) * 10.5, y1 = 14 + Math.sin(a1) * 10.5;
    per.quad([px - 5, y0, z0], [px + 5, y0, z0], [px + 5, y1, z1], [px - 5, y1, z1]);
    per.quad([px - 5, y0, z0], [px - 5, y1, z1], [px - 5, 25, z1], [px - 5, 25, z0]);
    per.quad([px + 5, y0, z0], [px + 5, y1, z1], [px + 5, 25, z1], [px + 5, 25, z0]);
  }
  // The 1932 raising: an upper band of seats and a new rim.
  const upper = new Kit();
  stands(upper, { a0: 176, b0: 120, a1: 192, b1: 136, y0: 22, y1: 30, seg, t0: gap + 0.06, t1: Math.PI * 2 - gap - 0.06, colors: [0xa59e8f, 0x9a9384], wall: CONCRETE, wallMat: 'stone', base: 0 });
  // The torch's tripod and bowl (1932).
  const torch = new Kit();
  torch.use('metal', 0x7a6a4c);
  const [tx, ty, tz] = TORCH;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    torch.strut([tx + Math.cos(a) * 2.2, 30, tz + Math.sin(a) * 2.2], [tx + Math.cos(a) * 0.9, ty, tz + Math.sin(a) * 0.9], 0.35);
  }
  torch.lathe([[0.6, ty], [2.2, ty + 0.9], [2.4, ty + 1.3]], lite ? 8 : 14, { cx: tx, cz: tz });
  // The flame (hidden but in an Olympic moment).
  const fl = new Kit();
  fl.use('lamp', 0xff9a3a);
  fl.lathe([[2, ty + 1.2], [1.6, ty + 2.6], [0.8, ty + 4.4], [0.05, ty + 6]], lite ? 6 : 10, { cx: tx, cz: tz });
  fl.use('lamp', 0xffd27a);
  fl.lathe([[1.1, ty + 1.3], [0.7, ty + 2.6], [0.05, ty + 3.8]], 6, { cx: tx, cz: tz });
  const rim = (a: number, b: number, y: number, n: number, t0: number, t1: number): V[] => {
    const out: V[] = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n;
      out.push([Math.cos(t) * a, y, Math.sin(t) * b]);
    }
    return out;
  };
  const parts: PartDef[] = [
    { kit: bowl, opts: { flood: 0xfff2dc, floodK: 0.12 }, y0: 0, y1: 23.5, life: standing(1921.95, 1923.4) },
    { kit: per, opts: { flood: 0xfff0d6, floodK: 0.45 }, y0: 0, y1: 30, life: standing(1922.3, 1923.4) },
    {
      kit: upper,
      opts: { flood: 0xfff2dc, floodK: 0.12 },
      y0: 0,
      y1: 31.5,
      life: standing(1930.2, 1931.5),
      glowPts: [{ pts: rim(192, 136, 33, lite ? 10 : 20, gap + 0.1, Math.PI * 2 - gap - 0.1), color: 0xf4f6ff, size: 5 }],
    },
    { kit: torch, y0: 29, y1: ty + 1.4, life: standing(1931.9, 1932.3) },
  ];
  return [
    { id: 'coliseum', site: SITES.coliseum, parts },
    { id: COLISEUM_FLAME, site: SITES.coliseum, parts: [{ kit: fl, y0: ty, y1: ty + 6.5, life: standing(1932.2, 1932.3), glowPts: [{ pts: [[tx, ty + 3, tz]], color: 0xffa04a, size: 26, day: 0.6 }] }] },
  ];
}

// ------------------------------------------------------------------ Rose Bowl

/** The Rose Bowl, Pasadena (Myron Hunt, 1922): a horseshoe open to the south, closed into a full bowl in 1928. */
export function roseBowl(lite: boolean): ModelDef {
  const seg = lite ? 36 : 64;
  const shoe = new Kit();
  shoe.use('matte', GRASS);
  lid(shoe, 0, 0.4, 0, 98, seg, 48);
  // Local +x is north; the opening faces -x (south).
  const open = 0.62;
  stands(shoe, { a0: 100, b0: 50, a1: 132, b1: 112, y0: 0.5, y1: 24, seg, t0: -Math.PI + open, t1: Math.PI - open, colors: [0x9b4c3a, 0xa8584a, 0x9b4c3a, 0xa8584a, 0x9b4c3a], wall: 0xcbbfa8, wallMat: 'stone' });
  const close = new Kit();
  stands(close, { a0: 100, b0: 50, a1: 132, b1: 112, y0: 0.5, y1: 24, seg: Math.ceil(seg / 4), t0: Math.PI - open, t1: Math.PI + open, colors: [0x9b4c3a, 0xa8584a, 0x9b4c3a, 0xa8584a, 0x9b4c3a], wall: 0xcbbfa8, wallMat: 'stone' });
  // The press box over the west stands (1960s on).
  const press = new Kit();
  press.use('glass', 0xd8d2c4);
  press.block(-40, 24, 106, 40, 33, 116);
  return {
    id: 'rose-bowl',
    site: SITES.roseBowl,
    parts: [
      { kit: shoe, opts: { flood: 0xfff2dc, floodK: 0.1 }, y0: 0, y1: 26, life: standing(1921.9, 1922.8) },
      { kit: close, opts: { flood: 0xfff2dc, floodK: 0.1 }, y0: 0, y1: 26, life: standing(1927.9, 1928.7) },
      { kit: press, opts: { win: { bay: 3, floor: 4.5, mx: 0.15, my: 0.25, glass: 0x2c3238, lit: 0.8 } }, y0: 24, y1: 33, life: standing(1966.5, 1967.4) },
    ],
  };
}

// -------------------------------------------------------------- Hollywood Bowl

/**
 * The Hollywood Bowl: benches fanning up the hillside of Bolton Canyon
 * (1922), and its shells - the Allied Architects' concentric arches of
 * 1929, which stood until 2003, and the larger shell of 2004.
 */
export function hollywoodBowl(lite: boolean): ModelDef {
  const seats = new Kit();
  // Local -z runs from the stage up the seats.
  const nRows = lite ? 8 : 16;
  const a0 = -Math.PI / 2 - 0.95, a1 = -Math.PI / 2 + 0.95;
  for (let i = 0; i < nRows; i++) {
    const r0 = 26 + (124 * i) / nRows, r1 = 26 + (124 * (i + 1)) / nRows;
    const y0 = (28 * i) / nRows, y1 = (28 * (i + 1)) / nRows;
    seats.use('matte', i % 2 ? 0x8f8a80 : 0x9c978c);
    seats.rings([[r0, r0, y0 + 0.3], [r1, r1, y1 + 0.3]], lite ? 14 : 28, a0, a1);
  }
  seats.use('matte', 0x7b6f5a);
  seats.rings([[150, 150, 28.3], [150, 150, -2]], lite ? 14 : 28, a0, a1);
  // The orchestra pool and the stage.
  seats.use('matte', 0x5e6d6c);
  lid(seats, 0, 0.35, -6, 24, 20, 18);
  seats.use('stone', 0xbdb6a8);
  seats.block(-20, 0, -2, 20, 1.4, 14);
  const shell = (k: Kit, rings: number, r0: number, r1: number, depth: number, color: number) => {
    k.use('paint', color);
    for (let i = 0; i < rings; i++) {
      const u = i / (rings - 1);
      const r = r0 + (r1 - r0) * u;
      const z = -depth * (1 - u) + 1;
      archBand(k, 0, 1.4, r, 0.7, z, z + depth / rings, lite ? 8 : 16);
    }
    k.use('stone', 0xd8d4cc);
    k.block(-r1 - 1, 0, 12, r1 + 1, r1 + 2, 14);
  };
  const s1929 = new Kit();
  shell(s1929, lite ? 6 : 10, 16, 6.5, 12, 0xf1efe8);
  const s2004 = new Kit();
  shell(s2004, lite ? 7 : 12, 20, 8, 14, 0xf3f3f0);
  const lamps = (r0: number, r1: number, n: number, depth: number): V[] => {
    const out: V[] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), r = r0 + (r1 - r0) * u, z = -depth * (1 - u) + 0.6;
      for (let j = 1; j < 8; j++) out.push([Math.cos((j * Math.PI) / 8) * r, 1.4 + Math.sin((j * Math.PI) / 8) * r, z]);
    }
    return out;
  };
  return {
    id: 'hollywood-bowl',
    site: SITES.hollywoodBowl,
    parts: [
      { kit: seats, y0: -2, y1: 29, life: standing(1921.5, 1922.5) },
      {
        kit: s1929,
        opts: { glow: 0xfff0dc, glowK: 0.55 },
        y0: 0,
        y1: 18,
        life: until(1929.2, 1929.5, 2003.7, 0.08),
        glowPts: [{ pts: lamps(16, 6.5, 5, 12), color: 0xfff0d0, size: 3 }],
      },
      {
        kit: s2004,
        opts: { glow: 0xe6eeff, glowK: 0.6 },
        y0: 0,
        y1: 22,
        life: standing(2003.8, 2004.45),
        glowPts: [{ pts: lamps(20, 8, 6, 14), color: 0xdfe8ff, size: 3 }],
        cranes: [{ x: 22, z: 6, ry: 2.4, ride: false }],
      },
    ],
  };
}

// --------------------------------------------------------- Pan-Pacific Auditorium

/**
 * The Pan-Pacific Auditorium (1935): a timber exhibition hall behind the
 * finest Streamline Moderne front in the city - four towering fins with
 * flagpoles, green and white. Closed in 1972; it burned in 1989 and is
 * simply gone from then on.
 */
export function panPacific(lite: boolean): ModelDef {
  const k = new Kit();
  const WHITE = 0xefece2, GREEN = 0x2f7c5a;
  // The hall: barrel-vaulted, behind the front (local -z: north, to Beverly Boulevard).
  k.use('glass', 0xd9d4c6);
  k.block(-56, 0, -30, 56, 12, 40);
  k.use('roof', 0x9ea19a);
  for (const x of [-42, -14, 14, 42]) {
    // Four vaults across the hall, each a barrel along z.
    for (let i = 0; i < (lite ? 6 : 10); i++) {
      const n = lite ? 6 : 10;
      const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n;
      const x0 = x - Math.cos(a0) * 14, y0 = 12 + Math.sin(a0) * 7, x1 = x - Math.cos(a1) * 14, y1 = 12 + Math.sin(a1) * 7;
      k.quad([x0, y0, -30], [x1, y1, -30], [x1, y1, 40], [x0, y0, 40]);
    }
  }
  // The front: a white wall with a green band, and the four fins.
  k.use('paint', WHITE);
  k.block(-58, 0, -36, 58, 15, -30);
  k.use('paint', GREEN);
  k.block(-58.2, 11, -36.2, 58.2, 12.4, -30);
  k.block(-12, 0, -36.3, 12, 9, -36.1);
  for (const x of [-34, -17, 17, 34]) {
    const h = Math.abs(x) > 20 ? 25 : 29;
    k.use('paint', WHITE);
    k.block(x - 1.5, 0, -40, x + 1.5, h, -30);
    k.lathe([[1.5, h], [1.2, h + 1.2], [0.1, h + 1.6]], 8, { cx: x, cz: -35, sx: 1, sz: 3.3 });
    k.use('paint', GREEN);
    for (const y of [h - 6, h - 4.5, h - 3]) k.block(x - 1.6, y, -40.1, x + 1.6, y + 0.7, -29.9);
    k.use('metal', 0xd0d0d0);
    k.strut([x, h + 1.4, -37], [x, h + 9, -37], 0.25);
  }
  return {
    id: 'pan-pacific',
    site: SITES.panPacific,
    parts: [{ kit: k, opts: { glow: 0xfff6e6, glowK: 0.3, win: { bay: 6, floor: 12, mx: 0.45, my: 0.4, glass: 0x2f3433, lit: 0.4 } }, y0: 0, y1: 38, life: until(1935.15, 1935.4, 1989.38, 0.04) }],
  };
}

// ------------------------------------------------------------ Dodger Stadium

/**
 * Dodger Stadium (1959-1962), cut into the hills of Chavez Ravine: five
 * tiers of pastel seats - yellow, orange, turquoise, sky blue - wrapping
 * from foul pole to foul pole, the scalloped roof over the top deck, the
 * pavilions and scoreboards beyond the outfield, the San Gabriel Mountains
 * behind. Home plate at the origin; centre field toward -z.
 */
export function dodger(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 24 : 48;
  const t0 = -0.22, t1 = Math.PI + 0.22;
  const CZ = -45, A = 82, B = 70;
  // The field: grass to the fences, the infield dirt and its grass.
  // Fair territory plus the foul ground inside the stands: a lid over the stands' inner ellipse and the outfield arc.
  k.use('matte', GRASS);
  const inner: Ring = ellipse(A, B, 40, 0, CZ).filter(([, z]) => z > CZ - 4);
  const outfield: Ring = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 4 + (Math.PI / 2) * (i / 24); // from the first-base line round to the third-base line
    const d = 103 + 19 * Math.sin((Math.PI * i) / 24);
    outfield.push([Math.cos(a) * d, -Math.sin(a) * d]);
  }
  ringLid(k, [...outfield, ...inner.sort((p, q) => Math.atan2(q[1] - CZ, q[0]) - Math.atan2(p[1] - CZ, p[0]))], 0.4);
  k.use('matte', 0xb48659);
  const dia: Ring = [[0, 3], [21, -19.4], [0, -41], [-21, -19.4]];
  ringLid(k, dia, 0.48);
  k.use('matte', GRASS);
  ringLid(k, [[0, -6], [13.5, -19.4], [0, -32.8], [-13.5, -19.4]], 0.52);
  k.use('matte', 0xb48659);
  lid(k, 0, 0.6, -18.4, 2.8, 10);
  // The outfield wall.
  k.use('paint', 0x1f3d6e);
  for (let i = 0; i < outfield.length - 1; i++) {
    const [ax, az] = outfield[i], [bx, bz] = outfield[i + 1];
    k.quad([ax, 0, az], [bx, 0, bz], [bx, 3, bz], [ax, 3, az]);
  }
  // The tiers: [inner grow, outer grow, front height, back height, colour].
  const tiers: [number, number, number, number, number][] = [
    [0, 20, 1, 8, 0xf0c64a],
    [10, 30, 10, 17, 0xe7843c],
    [18, 38, 19, 26, 0x2ea5a3],
    [26, 56, 28, 44, 0x6db3e2],
  ];
  for (const [g0, g1, y0, y1, col] of tiers) {
    stands(k, { a0: A + g0, b0: B + g0, a1: A + g1, b1: B + g1, y0, y1, seg, t0, t1, cx: 0, cz: CZ, colors: [col, col] });
    // The fascia under each tier's front edge.
    k.use('stone', 0xf2f0ea);
    k.rings([[A + g0, B + g0, y0 + 0.2], [A + g0, B + g0, y0 - 2.4]], seg, t0, t1, 0, CZ);
  }
  // The back wall, and the scalloped roof over the top deck.
  k.use('glass', 0xe9e6de);
  k.rings([[A + 56, B + 56, 45], [A + 56, B + 56, 0]], seg, t0, t1, 0, CZ);
  k.use('paint', 0xf3f1ec);
  const nS = lite ? 16 : 32;
  for (let i = 0; i < nS; i++) {
    const s0 = t0 + ((t1 - t0) * i) / nS, s1 = t0 + ((t1 - t0) * (i + 1)) / nS, sm = (s0 + s1) / 2;
    const P = (g: number, s: number, y: number): V => [Math.cos(s) * (A + g), y, CZ + Math.sin(s) * (B + g)];
    k.quad(P(44, s0, 47.5), P(57, s0, 46.5), P(57, sm, 49.5), P(44, sm, 50.5));
    k.quad(P(44, sm, 50.5), P(57, sm, 49.5), P(57, s1, 46.5), P(44, s1, 47.5));
    k.strut(P(56, s0, 45), P(56, s0, 46.6), 0.6);
  }
  // The pavilions beyond the outfield, with their zig-zag roofs, and the scoreboards.
  for (const s of [-1, 1]) {
    const a = -Math.PI / 2 + s * 0.52, d = 128;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, ry = -a - Math.PI / 2;
    k.use('matte', 0x6db3e2);
    k.box(cx, 0, cz, 70, 9, 14, ry);
    k.use('paint', 0xf3f1ec);
    const ux = Math.cos(-ry), uz = Math.sin(-ry);
    for (let i = 0; i < 7; i++) {
      const o = -30 + i * 10;
      const x0 = cx + ux * (o - 5), z0 = cz + uz * (o - 5), x1 = cx + ux * (o + 5), z1 = cz + uz * (o + 5), xm = cx + ux * o, zm = cz + uz * o;
      k.tri([x0, 9.2, z0], [xm, 12.5, zm], [x1, 9.2, z1]);
    }
    k.use('matte', 0x23272b);
    k.box(cx + Math.cos(a) * 14, 9, cz + Math.sin(a) * 14, 26, 14, 2, ry);
  }
  const lightsAt: V[] = [];
  for (let i = 0; i <= (lite ? 8 : 14); i++) {
    const s = t0 + ((t1 - t0) * i) / (lite ? 8 : 14);
    lightsAt.push([Math.cos(s) * (A + 52), 52, CZ + Math.sin(s) * (B + 52)]);
  }
  return {
    id: 'dodger-stadium',
    site: SITES.dodger,
    parts: [
      {
        kit: k,
        opts: { flood: 0xf4f7ff, floodK: 0.16, glow: 0xf4f7ff, glowK: 0.25, win: { bay: 4, floor: 4.5, mx: 0.4, my: 0.45, glass: 0x2a2f33, lit: 0.6 } },
        y0: 0,
        y1: 52,
        life: standing(1959.75, 1962.28),
        glowPts: [{ pts: lightsAt, color: 0xf6f8ff, size: 7 }],
        cranes: [
          { x: -60, z: 50, ry: 0.6, ride: false },
          { x: 70, z: 20, ry: 2.6, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------------- Forum

/** The Forum, Inglewood (Charles Luckman, 1966-1967): a round arena ringed by eighty tall white columns under a shallow dome. */
export function forum(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 32 : 64;
  k.use('glass', 0xb6533e);
  k.rings([[58, 58, 0], [58, 58, 16]], seg);
  k.use('paint', 0xf2f0ea);
  colonnade(k, 0, 0, 63, lite ? 40 : 80, 0, 19, 0.9, 0, Math.PI * 2, 6);
  k.rings([[64.6, 64.6, 19], [64.6, 64.6, 21.5]], seg);
  k.rings([[64.6, 64.6, 21.5], [61, 61, 21.5]], seg);
  k.use('roof', 0xd8d8d2);
  k.rings([[61, 61, 21.5], [46, 46, 24.5], [24, 24, 26.5], [0.1, 0.1, 27.2]], seg);
  return {
    id: 'forum',
    site: SITES.forum,
    parts: [{ kit: k, opts: { glow: 0xfff3e0, glowK: 0.35, win: { bay: 4, floor: 5, mx: 0.4, my: 0.4, glass: 0x2a2a2a, lit: 0.5 } }, y0: 0, y1: 27.5, life: standing(1966.6, 1967.95) }],
  };
}

// ---------------------------------------------------------------------- SoFi

/**
 * SoFi Stadium, Inglewood (HKS, 2016-2020): the bowl sunk 30 m below the
 * ground under a 300 m canopy of translucent ETFE panels on slender
 * columns, open at the sides to the sea breeze, its oval oculus framing the
 * double-sided video board. Local x along the field.
 */
export function sofi(lite: boolean): ModelDef {
  const seg = lite ? 28 : 56;
  const A = 152, B = 118;
  const bowl = new Kit();
  bowl.use('glass', 0xc9ccc9);
  bowl.rings([[112, 88, 0], [112, 88, 11]], seg);
  bowl.use('stone', 0xd6d8d6);
  bowl.rings([[113, 89, 11], [108, 84, 11.5]], seg);
  bowl.use('matte', 0x6f7476);
  bowl.rings([[108, 84, 11.5], [74, 48, 0.6]], seg);
  bowl.use('matte', GRASS);
  lid(bowl, 0, 0.6, 0, 74, seg, 48);
  // The canopy: a gently domed rounded oval, an oculus at its middle.
  const roof = new Kit();
  const h = (u: number) => 18 + 32 * (1 - u * u);
  const rings: [number, number, number][] = [];
  for (let i = 0; i <= (lite ? 4 : 8); i++) {
    const u = 0.42 + (0.58 * i) / (lite ? 4 : 8);
    rings.push([A * u, B * u, h(u)]);
  }
  rings.reverse();
  for (let i = 0; i < rings.length - 1; i++) {
    roof.use('paint', i % 2 ? 0xe4e8ea : 0xdadfe2);
    roof.rings([rings[i], rings[i + 1]], seg);
  }
  // The oculus' rim and the video board hung beneath it.
  roof.use('metal', 0x9aa1a6);
  roof.rings([[A * 0.42, B * 0.42, h(0.42)], [A * 0.42, B * 0.42, h(0.42) - 2]], seg);
  roof.use('lamp', 0x3c4652);
  roof.rings([[60, 34, 38], [60, 34, 30]], seg);
  roof.use('matte', 0x202428);
  roof.rings([[58, 32, 38.2], [58, 32, 29.8]], seg);
  // The columns round the canopy's edge.
  roof.use('paint', 0xe8eaea);
  for (let i = 0; i < (lite ? 12 : 24); i++) {
    const t = (i / (lite ? 12 : 24)) * Math.PI * 2;
    const x = Math.cos(t) * A * 0.97, z = Math.sin(t) * B * 0.97;
    roof.strut([x, 0, z], [x, h(0.97), z], 1.4);
  }
  return {
    id: 'sofi-stadium',
    site: SITES.sofi,
    parts: [
      { kit: bowl, opts: { flood: 0xeef3ff, floodK: 0.15 }, y0: 0, y1: 12, life: standing(2016.9, 2019.0) },
      {
        kit: roof,
        opts: { glow: 0xb9d4ff, glowK: 0.32 },
        y0: 0,
        y1: 51,
        life: standing(2018.2, 2020.55),
        glowPts: [{ pts: ellipse(A * 0.99, B * 0.99, lite ? 18 : 36).map(([x, z]) => [x, h(0.99) + 0.5, z] as V), color: 0xd9e6ff, size: 4 }],
        cranes: [
          { x: -90, z: 70, ry: 0.6, ride: false },
          { x: 90, z: -70, ry: 3.7, ride: false },
          { x: 0, z: 110, ry: 4.6, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------------- Getty

/**
 * The Getty Center (Richard Meier, 1991-1997) on its hilltop in Brentwood:
 * pavilions of cleft travertine and white enamel panels round a courtyard,
 * the round entrance hall, and the Research Institute's circular building
 * to the west.
 */
export function getty(lite: boolean): ModelDef {
  const k = new Kit();
  const TRAV = 0xe6dcc5, ENAMEL = 0xf1f1ec;
  const win = { bay: 3.2, floor: 4.6, mx: 0.3, my: 0.38, glass: 0x3a4148, glassK: 0.8, lit: 0.5 };
  k.use('stone', 0xd8cfba);
  // The levelled hilltop's terraces, carried down the slope (the site stands on its lowest point; the ridge falls away under the far end).
  k.block(-90, -35, -130, 90, 2.5, 170);
  // The entrance hall: a drum of glass and enamel.
  k.use('glass', ENAMEL);
  k.rings([[18, 18, 2.5], [18, 18, 20]], lite ? 16 : 32);
  k.use('roof', 0xdedfdc);
  lid(k, 0, 20, 0, 18, lite ? 16 : 32);
  // The museum's pavilions round the courtyard (to the south, +z).
  const pav: [number, number, number, number, number, number][] = [
    // [cx, cz, sx, sz, height, colour]
    [-46, 52, 38, 30, 15, TRAV],
    [46, 52, 38, 30, 15, TRAV],
    [-48, 104, 38, 34, 15, TRAV],
    [48, 104, 38, 34, 15, ENAMEL],
    [0, 146, 52, 30, 14, TRAV],
    [0, 26, 30, 16, 12, ENAMEL],
  ];
  for (const [cx, cz, sx, sz, hh, col] of pav) {
    k.use('glass', col);
    k.box(cx, 2.5, cz, sx, hh, sz);
    k.use('roof', 0xe8e8e4);
    k.box(cx, 2.5 + hh, cz, sx + 1, 0.8, sz + 1);
  }
  // The courtyard's fountain pool.
  k.use('matte', 0x6f8f99);
  k.box(0, 2.6, 78, 14, 0.2, 40);
  // Offices and the auditorium to the north.
  k.use('glass', ENAMEL);
  k.box(0, 2.5, -48, 72, 13, 28);
  k.box(44, 2.5, -96, 44, 11, 30);
  k.box(-30, 2.5, -104, 40, 9, 26);
  // The Research Institute: a ring round a garden.
  k.use('glass', TRAV);
  arcRing(k, -150, 46, 22, 40, 2.5, 16, lite ? 16 : 32);
  k.use('roof', 0xe8e8e4);
  arcRing(k, -150, 46, 21.5, 40.5, 16, 16.8, lite ? 16 : 32);
  return {
    id: 'getty-center',
    site: SITES.getty,
    parts: [{ kit: k, opts: { win, flood: 0xfff1dc, floodK: 0.35 }, y0: -35, y1: 21, life: standing(1991.6, 1997.95), cranes: [{ x: 0, z: 70, ry: 1.1, ride: false }, { x: -150, z: 46, ry: 2.3, ride: false }] }],
  };
}

/** An annulus prism (no end faces). */
function arcRing(k: Kit, cx: number, cz: number, r0: number, r1: number, y0: number, y1: number, seg: number): void {
  k.rings([[r1, r1, y0], [r1, r1, y1]], seg, 0, Math.PI * 2, cx, cz);
  k.rings([[r0, r0, y0], [r0, r0, y1]], seg, 0, Math.PI * 2, cx, cz);
  k.rings([[r0, r0, y1], [r1, r1, y1]], seg, 0, Math.PI * 2, cx, cz);
}


/** All of the venues' models. */
export function venues(lite: boolean): ModelDef[] {
  return [...coliseum(lite), roseBowl(lite), hollywoodBowl(lite), panPacific(lite), dodger(lite), forum(lite), sofi(lite), getty(lite)];
}
