import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef, PartDef } from '../../city/layers/modern-sites';
import { arch, cap, life, SITES, tube } from './landmarks-modern-sites';

/**
 * London's stadiums and the Olympic Park: Wembley - the Empire Stadium with
 * its twin towers (1923, roofed all round in 1963, demolished 2002-03) and
 * the new stadium under its 133 m arch (2007) - the Emirates (2006) and
 * Tottenham Hotspur Stadium (2019), and the 2012 Olympic Park: the stadium
 * (its first roof and lighting towers of 2012, the full roof of 2016), the
 * ArcelorMittal Orbit and Zaha Hadid's Aquatics Centre with its temporary
 * wings.
 */

interface Bowl {
  /** Semi-axes along x and z (metres) and the superellipse exponent (2: an ellipse, higher: squarer). */
  a: number;
  b: number;
  p: number;
  /** Height of the outer wall / roof's outer edge. */
  h: number;
  /** The roof's inner edge, as a share of the outer ring (1: no roof). */
  roofIn: number;
  /** The stands' inner edge. */
  seatIn: number;
  facade: [string, number];
  roof: number;
  seats: number;
  n: number;
}

/** A point of a superellipse ring. */
function sup(a: number, b: number, p: number, t: number, y: number): V {
  const c = Math.cos(t), s = Math.sin(t);
  return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), y, b * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)];
}

const ring = (o: Bowl, f: number, y: number): V[] => {
  const out: V[] = [];
  for (let i = 0; i < o.n; i++) out.push(sup(o.a * f, o.b * f, o.p, (i / o.n) * Math.PI * 2, y));
  return out;
};

function bands(k: Kit, a: V[], b: V[]): void {
  for (let j = 0; j < a.length; j++) {
    const j1 = (j + 1) % a.length;
    k.quad(a[j], a[j1], b[j1], b[j]);
  }
}

/** The bowl: facade, raked stands and a pitch striped by the mower. */
function bowl(k: Kit, o: Bowl, roof = true): void {
  k.use(o.facade[0], o.facade[1]);
  bands(k, ring(o, 1, 0), ring(o, 1, o.h));
  k.use('matte', o.seats);
  bands(k, ring(o, 0.985, o.h * 0.82), ring(o, o.seatIn, 1.2));
  bands(k, ring(o, 0.985, o.h * 0.82), ring(o, 1, o.h * 0.82));
  k.use('matte', 0x3f7a3a);
  cap(k, ring(o, o.seatIn, 0.3));
  // The pitch, 105 x 68 m, along the longer axis.
  const along = o.b > o.a;
  for (let i = 0; i < 12; i++) {
    k.use('matte', i % 2 ? 0x4f8f45 : 0x467f3d);
    const u0 = -52.5 + (105 * i) / 12, u1 = -52.5 + (105 * (i + 1)) / 12;
    if (along) k.block(-34, 0.35, u0, 34, 0.4, u1);
    else k.block(u0, 0.35, -34, u1, 0.4, 34);
  }
  if (roof && o.roofIn < 1) {
    k.use('roof', o.roof);
    bands(k, ring(o, 1.005, o.h + 0.5), ring(o, o.roofIn, o.h - 2.5));
  }
}

/** Floodlights round a roof's inner edge, for the night. */
function rimLights(o: Bowl, f: number, y: number, n: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) out.push(sup(o.a * f, o.b * f, o.p, (i / n) * Math.PI * 2, y));
  return out;
}

const NIGHT = { flood: 0xf2f4ff, floodK: 0.16 };

// -------------------------------------------------------------------- Wembley

export function wembley(lite: boolean): ModelDef {
  const n = lite ? 40 : 72;
  // The Empire Stadium (1923): an oval of concrete terraces, the twin towers at the north entrance.
  const old: Bowl = { a: 128, b: 98, p: 2.3, h: 21, roofIn: 0.82, seatIn: 0.62, facade: ['stone', 0xdcd6c8], roof: 0x8d9296, seats: 0x8e8b84, n };
  const ko = new Kit();
  bowl(ko, old, false);
  for (const x of [-20, 20]) {
    ko.use('stone', 0xe4dfd3);
    ko.box(x, 0, -104, 10, 24, 10);
    ko.lathe([[4.6, 24], [4.6, 30], [3.9, 30.5]], 8, { cx: x, cz: -104, flat: true, rot: Math.PI / 8 });
    ko.lathe([[3.9, 30.5], [3.4, 33.5], [2.2, 36], [0.2, 37.5]], lite ? 8 : 14, { cx: x, cz: -104 });
    ko.use('metal', 0xd8d8d8);
    ko.strut([x, 37.5, -104], [x, 45, -104], 0.3);
  }
  ko.use('stone', 0xdcd6c8);
  ko.box(0, 0, -103, 30, 12, 8);
  const kr = new Kit();
  kr.use('roof', old.roof);
  bands(kr, ring(old, 1.01, old.h + 4), ring(old, old.roofIn, old.h + 2));
  // The new stadium (2007) and its arch, leaning north over the north stand.
  const neu: Bowl = { a: 150, b: 128, p: 3, h: 52, roofIn: 0.56, seatIn: 0.6, facade: ['curtain', 0xb9c0c6], roof: 0xd7dadb, seats: 0xa0272e, n };
  const kn = new Kit();
  bowl(kn, neu);
  const ka = new Kit();
  ka.use('paint', 0xf0f1f2);
  const A = arch([-158, 0, -46], [158, 0, -46], 133, lite ? 18 : 36, [0, -54]);
  if (lite) tube(ka, A, 6.4, 6.4);
  else {
    // A lattice tube of four chords, laced.
    const ch: V[][] = [[], [], [], []];
    for (let i = 0; i < A.length; i++) {
      const p = A[Math.min(A.length - 1, i + 1)], q = A[Math.max(0, i - 1)];
      const tx = p[0] - q[0], ty = p[1] - q[1], tz = p[2] - q[2], tl = Math.hypot(tx, ty, tz);
      // n1: across the arch's plane (roughly north-south); n2 = t x n1.
      const n1: V = [0, 0.38, 0.92];
      const n2: V = [(ty * n1[2] - tz * n1[1]) / tl, (tz * n1[0] - tx * n1[2]) / tl, (tx * n1[1] - ty * n1[0]) / tl];
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([u, v], c) =>
        ch[c].push([A[i][0] + n1[0] * u * 2.8 + n2[0] * v * 2.8, A[i][1] + n1[1] * u * 2.8 + n2[1] * v * 2.8, A[i][2] + n1[2] * u * 2.8 + n2[2] * v * 2.8])
      );
    }
    for (const c of ch) tube(ka, c, 0.9, 0.9);
    for (let i = 0; i < A.length - 1; i++) for (let c = 0; c < 4; c++) ka.strut(ch[c][i], ch[(c + 1) % 4][i + 1], 0.35);
  }
  // Cables from the arch to the roof.
  ka.use('metal', 0x8e9397);
  for (let i = 3; i < A.length - 3; i += lite ? 4 : 2) {
    const [x, y, z] = A[i];
    if (y < neu.h + 10) continue;
    ka.strut([x, y, z], [x * 0.9, neu.h, -neu.b * 0.8], 0.15);
    ka.strut([x, y, z], [x * 0.6, neu.h - 1, neu.b * 0.6], 0.12);
  }
  const ndays = { lit: 0.6 };
  const parts: PartDef[] = [
    { kit: ko, y0: 0, y1: 46, life: life(1922.1, 1923.3, 2002.8, 2002.95), opts: { win: { bay: 3, floor: 21, mx: 0.35, my: 0.3, glass: 0x403c38, glassK: 0.6, ...ndays }, ...NIGHT }, tag: 'empire' },
    { kit: kr, y0: 20, y1: 26, life: life(1962.7, 1963.4, 2002.8, 2002.95), opts: NIGHT },
    {
      kit: kn,
      y0: 0,
      y1: 53,
      life: life(2003.3, 2006.9),
      opts: { curtain: { bay: 2.4, floor: 4.2, mx: 0.1, my: 0.2, glass: 0x5f7080, glassK: 0.7, lit: 0.6 }, ...NIGHT },
      glowPts: [{ pts: rimLights(neu, neu.roofIn + 0.02, neu.h - 2, lite ? 24 : 48), color: 0xfff6e6, size: lite ? 2.5 : 3 }],
      cranes: [{ x: -60, z: 40, ry: 0.4 }, { x: 70, z: -30, ry: 2.6 }, { x: 0, z: 100, ry: 1.4 }],
      tag: 'wembley',
    },
    { kit: ka, y0: 0, y1: 136, life: life(2003.9, 2004.5), opts: { glow: 0xf6f8ff, glowK: 0.75 }, beacons: [[0, 136.5, -100]], tag: 'arch' },
  ];
  return { id: 'wembley', site: SITES.wembley, parts };
}

// -------------------------------------------------------- Emirates / Tottenham

export function emirates(lite: boolean): ModelDef {
  const o: Bowl = { a: 99, b: 122, p: 2.25, h: 41, roofIn: 0.58, seatIn: 0.62, facade: ['curtain', 0x98a7b1], roof: 0xe3e5e5, seats: 0xa3262c, n: lite ? 36 : 64 };
  const k = new Kit();
  bowl(k, o);
  return {
    id: 'emirates',
    site: SITES.emirates,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 42,
        life: life(2004.15, 2006.5),
        opts: { curtain: { bay: 2.4, floor: 4.5, mx: 0.08, my: 0.2, glass: 0x4f5f6b, glassK: 0.75, lit: 0.6 }, ...NIGHT },
        glowPts: [{ pts: rimLights(o, o.roofIn + 0.02, o.h - 2, lite ? 20 : 40), color: 0xfff6e6, size: lite ? 2.5 : 3 }],
        cranes: [{ x: -40, z: 60, ry: 0.5 }, { x: 50, z: -50, ry: 2.4 }],
      },
    ],
  };
}

export function tottenham(lite: boolean): ModelDef {
  const o: Bowl = { a: 103, b: 120, p: 4, h: 48, roofIn: 0.55, seatIn: 0.6, facade: ['curtain', 0x8d989f], roof: 0xd9dcdc, seats: 0x23304b, n: lite ? 36 : 64 };
  const k = new Kit();
  bowl(k, o);
  return {
    id: 'tottenham',
    site: SITES.tottenham,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 49,
        life: life(2016.4, 2019.25),
        opts: { curtain: { bay: 2, floor: 4.5, mx: 0.12, my: 0.2, glass: 0x47545e, glassK: 0.75, lit: 0.6 }, ...NIGHT },
        glowPts: [{ pts: rimLights(o, o.roofIn + 0.02, o.h - 2, lite ? 20 : 40), color: 0xfff6e6, size: lite ? 2.5 : 3 }],
        cranes: [{ x: -60, z: 50, ry: 0.4 }, { x: 60, z: -40, ry: 2.2 }, { x: 0, z: -90, ry: 1 }],
      },
    ],
  };
}

// ------------------------------------------------------------- Olympic Park

/** The Olympic Stadium (2011): the sunken bowl, a white tubular truss round its rim, the 2012 roof and its 14 lighting towers; the full roof of 2016. */
export function olympicStadium(lite: boolean): ModelDef {
  const n = lite ? 40 : 70;
  const o: Bowl = { a: 118, b: 136, p: 2.2, h: 38, roofIn: 0.7, seatIn: 0.6, facade: ['matte', 0x9aa0a4], roof: 0xeceeee, seats: 0x8c9198, n };
  const k = new Kit();
  bowl(k, { ...o, h: 26 }, false);
  // The upper tier's open steel frame and the compression truss on top.
  k.use('paint', 0xeef0f0);
  const lo = ring(o, 1.0, 26), hi = ring(o, 1.02, o.h);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    k.strut(lo[i], hi[j], 0.7);
    if (!lite || i % 2 === 0) k.strut(lo[j], hi[i], 0.7);
    k.strut(hi[i], hi[j], 1.4);
  }
  k.use('matte', 0x8c9198);
  bands(k, ring(o, 0.98, 26), ring(o, 0.98, o.h - 2));
  bands(k, ring(o, 0.98, o.h - 2), ring(o, 0.78, 22));
  // 2012: the cable-net roof over two-thirds of the seats and the lighting towers.
  const r12 = new Kit();
  r12.use('roof', 0xecedec);
  bands(r12, ring(o, 1.02, o.h + 0.6), ring(o, 0.72, o.h - 1.5));
  r12.use('paint', 0xeef0f0);
  const towers: V[] = [];
  for (let i = 0; i < 14; i++) {
    const t = ((i + 0.5) / 14) * Math.PI * 2;
    const base = sup(o.a * 0.73, o.b * 0.73, o.p, t, o.h - 1.5), top = sup(o.a * 0.68, o.b * 0.68, o.p, t, 70);
    r12.strut(base, top, 1.2);
    r12.strut(sup(o.a * 0.95, o.b * 0.95, o.p, t, o.h), top, 0.4);
    r12.use('lamp', 0xd8dad8);
    r12.box(top[0], 70, top[2], 9, 4, 3, -t);
    r12.use('paint', 0xeef0f0);
    towers.push([top[0], 72, top[2]]);
  }
  // 2016: the roof doubled to cover every seat, for football.
  const r16 = new Kit();
  r16.use('roof', 0xe4e6e6);
  bands(r16, ring(o, 1.02, o.h + 1), ring(o, 0.5, o.h - 3));
  return {
    id: 'olympic-stadium',
    site: SITES.olympic,
    parts: [
      { kit: k, y0: 0, y1: o.h + 1, life: life(2008.4, 2011.3), opts: NIGHT, cranes: [{ x: -50, z: 70, ry: 0.5 }, { x: 60, z: -60, ry: 2 }, { x: 0, z: 0, ry: 1.2 }], tag: 'stadium' },
      { kit: r12, y0: o.h - 2, y1: 75, life: life(2010.8, 2011.4, 2014.25, 2014.45), opts: NIGHT, glowPts: [{ pts: towers, color: 0xfff7ea, size: lite ? 4 : 5 }] },
      {
        kit: r16,
        y0: o.h - 4,
        y1: o.h + 1.5,
        life: life(2014.6, 2016.4),
        opts: NIGHT,
        glowPts: [{ pts: rimLights(o, 0.52, o.h - 3.5, lite ? 24 : 48), color: 0xfff6e6, size: lite ? 2.5 : 3 }],
      },
    ],
  };
}

/** The ArcelorMittal Orbit (Kapoor and Balmond, 2012): 114.5 m of red steel tube looping round its observation decks. */
export function orbit(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('paint', 0xae1428);
  const H = 114.5, step = lite ? 6 : 3;
  const strands: V[][] = [];
  for (let s = 0; s < 3; s++) {
    const pts: V[] = [];
    for (let y = 0; y <= H; y += step) {
      const u = y / H;
      const th = (s * Math.PI * 2) / 3 + u * 4.6 + Math.sin(u * 9 + s) * 0.35;
      const r = 13 - 8 * Math.sin(Math.PI * Math.min(1, u * 1.35)) + 7 * Math.max(0, u - 0.66) * 3 * (1 - u) * 3 + 2.5 * Math.sin(u * 7 + s * 2);
      pts.push([Math.cos(th) * r + 3 * u, y, Math.sin(th) * r]);
    }
    strands.push(pts);
    tube(k, pts, 2.1, 2.1);
  }
  // The loop over the top and the tangled bracing between the strands.
  const loop: V[] = [];
  for (let i = 0; i <= (lite ? 10 : 20); i++) {
    const t = (i / (lite ? 10 : 20)) * Math.PI * 2;
    loop.push([3 + Math.cos(t) * 12, 98 + Math.sin(t) * 13, Math.sin(t) * 5]);
  }
  tube(k, loop, 2.1, 2.1);
  for (let i = 2; i < strands[0].length - 1; i += lite ? 4 : 2)
    for (let s = 0; s < 3; s++) k.strut(strands[s][i], strands[(s + 1) % 3][i + 1], 1.1);
  // The observation decks.
  k.use('curtain', 0x9aa4aa);
  k.lathe([[10, 76], [12.5, 79], [12.5, 84], [10, 87]], lite ? 12 : 24, { cx: 2.5 });
  return {
    id: 'orbit',
    site: SITES.orbit,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: H + 2,
        life: life(2010.9, 2012.2),
        opts: { glow: 0xff3048, glowK: 0.4, curtain: { bay: 2, floor: 3.6, mx: 0.06, my: 0.14, glass: 0x404b52, glassK: 0.8, lit: 0.9 } },
        beacons: [[3, H + 1, 0]],
        cranes: [{ x: 20, z: 10, ry: 2 }],
      },
    ],
  };
}

/** The London Aquatics Centre (Hadid, 2011): a roof like a wave over the pools; its temporary seating wings of 2012. */
export function aquatics(lite: boolean): ModelDef {
  const k = new Kit();
  const nx = lite ? 8 : 16, nz = lite ? 16 : 32;
  const yAt = (x: number, z: number) => 7.5 + 15 * Math.pow(Math.sin((Math.PI * (z + 80)) / 160), 1.3) * (0.78 + 0.22 * Math.cos((Math.PI * x) / 80)) - 3 * Math.max(0, z / 80);
  const rows: V[][] = [];
  for (let i = 0; i <= nz; i++) {
    const z = -80 + (160 * i) / nz;
    const row: V[] = [];
    const w = 40 * (0.78 + 0.22 * Math.sin((Math.PI * i) / nz));
    for (let j = 0; j <= nx; j++) {
      const x = -w + (2 * w * j) / nx;
      row.push([x, yAt(x, z), z]);
    }
    rows.push(row);
  }
  k.use('roof', 0xa9acab);
  k.grid(rows);
  // The glass walls under the roof.
  k.use('curtain', 0xb4c3c9);
  for (const sx of [-1, 1])
    for (let i = 0; i < nz; i++) {
      const z0 = -64 + (128 * i) / nz, z1 = -64 + (128 * (i + 1)) / nz;
      const x = sx * 31;
      k.quad([x, 0, z0], [x, 0, z1], [x, yAt(x, z1) - 0.4, z1], [x, yAt(x, z0) - 0.4, z0]);
    }
  k.use('stone', 0xbcb8ae);
  k.block(-31, 0, -66, 31, 6, -60);
  k.block(-31, 0, 60, 31, 5, 66);
  // The 2012 wings: temporary stands in a white wrap either side.
  const w = new Kit();
  w.use('matte', 0xd9dbdc);
  for (const sx of [-1, 1]) {
    w.block(sx * 31.5, 0, -52, sx * 58, 21, 52);
  }
  return {
    id: 'aquatics',
    site: SITES.aquatics,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 23,
        life: life(2008.6, 2011.5),
        opts: { curtain: { bay: 3, floor: 30, mx: 0.03, my: 0.02, glass: 0x5c7380, glassK: 0.6, lit: 0.95, warm: 0xd8f0ff }, ...NIGHT },
        cranes: [{ x: 0, z: -30, ry: 0.4 }, { x: 0, z: 40, ry: 2.4 }],
      },
      { kit: w, y0: 0, y1: 21, life: life(2010.7, 2011.5, 2013.1, 2013.6), opts: NIGHT },
    ],
  };
}
