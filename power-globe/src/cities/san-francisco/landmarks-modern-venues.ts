import { Kit, type V } from '../../city/layers/modern-kit';
import type { Frame } from '../../city/layers/landmarks';
import type { ModelDef } from '../../city/layers/modern-sites';
import { cyl, goneAt, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Stadiums, museums and stations: Candlestick Park (1960, enclosed 1971,
 * taken down in 2015), Oracle Park on McCovey Cove (2000), Chase Center in
 * Mission Bay (2019), the de Young in Golden Gate Park (1919-2001, and
 * Herzog & de Meuron's copper building with its twisted tower, 2005), SFMOMA
 * (Mario Botta's 1995 building and Snøhetta's white wing, 2016), and the bus
 * terminals of the Bay Bridge: the Transbay Terminal (1939-2010) and the
 * Salesforce Transit Center with its rooftop park (2018).
 */

type Ring = [number, number][];
const ring = (frame: (lon: number, lat: number) => [number, number], pts: [number, number][]): Ring => pts.map(([lo, la]) => frame(lo, la));

/** Tiered stands round an ellipse (semi-axes a, b), angles t0..t1: rows of seats stepping up and out. */
function stands(k: Kit, a: number, b: number, t0: number, t1: number, y0: number, y1: number, depth: number, seg: number, cx = 0, cz = 0): void {
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const f0 = i / tiers, f1 = (i + 1) / tiers;
    const ya = y0 + (y1 - y0) * f0, yb = y0 + (y1 - y0) * f1;
    const da = depth * f0, db = depth * f1;
    k.rings([[a + da, b + da, ya], [a + db, b + db, yb]], seg, t0, t1, cx, cz);
    k.rings([[a + db, b + db, yb], [a + db + 0.01, b + db + 0.01, yb - 0.01]], seg, t0, t1, cx, cz);
  }
}

// -------------------------------------------------------------- Candlestick Park

export function candlestick(lite: boolean): ModelDef {
  const seg = lite ? 24 : 48;
  const CON = 0xbab6ad;
  const bowl = new Kit();
  // The 1960 ballpark: a horseshoe of stands round the infield, open to the bay.
  bowl.use('stone', CON);
  stands(bowl, 62, 54, Math.PI * 0.25, Math.PI * 1.75, 2, 30, 38, seg);
  bowl.rings([[100, 92, 0], [100, 92, 31]], seg, Math.PI * 0.25, Math.PI * 1.75);
  bowl.use('paint', 0x5b7d3e);
  bowl.rings([[0.1, 0.1, 0.3], [64, 56, 0.3]], seg);
  const close = new Kit();
  // Enclosed in 1971 for the 49ers: the outfield stands closing the ring.
  close.use('stone', CON);
  stands(close, 62, 54, -Math.PI * 0.25, Math.PI * 0.25, 2, 30, 38, lite ? 6 : 12);
  close.rings([[100, 92, 0], [100, 92, 31]], lite ? 6 : 12, -Math.PI * 0.25, Math.PI * 0.25);
  // Light standards on the rim.
  const lights: V[] = [];
  close.use('metal', 0x8c8f90);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 + 0.2;
    const x = Math.cos(t) * 98, z = Math.sin(t) * 90;
    close.strut([x, 31, z], [x, 52, z], 0.9);
    close.box(x, 52, z, 10, 4, 1.2, -t + Math.PI / 2);
    lights.push([x, 54, z]);
  }
  return {
    id: 'candlestick',
    site: SITES.candlestick,
    parts: [
      { kit: bowl, opts: { flood: 0xfff6e8, floodK: 0.08 }, y0: 0, y1: 31, life: goneAt(1958.6, 1960.25, 2015.4), cranes: [{ x: -80, z: 0, ry: 1, ride: false }] },
      { kit: close, opts: { flood: 0xfff6e8, floodK: 0.08 }, y0: 0, y1: 56, life: goneAt(1970.2, 1971.6, 2015.4), glowPts: [{ pts: lights, color: 0xf4f6ff, size: 3 }] },
    ],
  };
}

// -------------------------------------------------------------------- Oracle Park

export function oracle(lite: boolean): ModelDef {
  // The site is home plate; -z points to centre field (north-east, toward the Bay Bridge), +x is the first-base side
  // and right field along McCovey Cove.
  const k = new Kit();
  const BRICK = 0x9b5a45, SEAT = 0x2e4a5e;
  const seg = lite ? 16 : 32;
  k.use('paint', 0x4b8a3c);
  // The field: grass, the infield's dirt.
  const fp: V[] = [[0, 0.2, 0]];
  for (let i = 0; i <= 16; i++) {
    const t = -Math.PI * 0.75 + (Math.PI / 2) * (i / 16);
    const r = 103 + 18 * Math.sin(Math.PI * (i / 16));
    fp.push([Math.cos(t) * r, 0.2, Math.sin(t) * r]);
  }
  for (let i = 1; i < fp.length - 1; i++) k.tri(fp[0], fp[i + 1], fp[i]);
  k.use('matte', 0xa77e58);
  k.tri([0, 0.25, 4], [20, 0.25, -24], [-20, 0.25, -24]);
  k.tri([20, 0.25, -24], [0, 0.25, -48], [-20, 0.25, -24]);
  // The stands: three decks round home plate from the left-field corner to the right-field corner.
  k.use('stone', SEAT);
  const t0 = Math.PI * 0.2, t1 = Math.PI * 0.8;
  stands(k, 26, 26, t0 - 0.5, t1 + 0.5, 1, 16, 30, seg, 0, 0);
  stands(k, 56, 56, t0 - 0.3, t1 + 0.3, 16, 38, 22, seg, 0, 0);
  // The brick outer wall, its arches drawn by the window shader.
  k.use('glass', BRICK);
  k.rings([[80, 80, 0], [80, 80, 40]], seg, t0 - 0.35, t1 + 0.35);
  // Left-field stands along King Street, the low right-field wall and arcade on the cove.
  k.use('stone', SEAT);
  stands(k, 110, 110, -Math.PI * 0.74, -Math.PI * 0.58, 1, 14, 18, lite ? 4 : 8);
  k.use('glass', BRICK);
  k.rings([[128, 128, 0], [128, 128, 16]], lite ? 4 : 8, -Math.PI * 0.74, -Math.PI * 0.58);
  k.rings([[110, 110, 0], [110, 110, 8]], lite ? 6 : 12, -Math.PI * 0.42, -Math.PI * 0.2);
  // The scoreboard in right-centre and the clock tower over Willie Mays Plaza behind home.
  k.use('matte', 0x22262a);
  k.box(48, 10, -108, 30, 22, 2, -0.5);
  k.use('glass', BRICK);
  k.box(-28, 0, 76, 9, 36, 9);
  k.use('roof', 0x6e7a78);
  k.box(-28, 36, 76, 10, 1, 10);
  k.use('roof', 0x6e7a78);
  cyl(k, -28, 76, 37, 44, 5, 0.3, 4);
  // Light towers.
  k.use('metal', 0x8c8f90);
  const lights: V[] = [];
  for (const t of [Math.PI * 0.12, Math.PI * 0.3, Math.PI * 0.5, Math.PI * 0.7, Math.PI * 0.88]) {
    const x = Math.cos(t) * 84, z = Math.sin(t) * 84;
    k.strut([x, 38, z], [x, 58, z], 0.8);
    lights.push([x, 59, z]);
  }
  for (const t of [-Math.PI * 0.66, -Math.PI * 0.34]) {
    const x = Math.cos(t) * 124, z = Math.sin(t) * 124;
    k.strut([x, 0, z], [x, 50, z], 0.9);
    lights.push([x, 51, z]);
  }
  return {
    id: 'oracle-park',
    site: SITES.oracle,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 5, floor: 7, mx: 0.3, my: 0.25, glass: 0x2e2a28, glassK: 0.7, lit: 0.4 }, flood: 0xfff6e8, floodK: 0.12 },
        y0: 0,
        y1: 59,
        life: standing(1997.95, 2000.25),
        glowPts: [{ pts: lights, color: 0xf4f6ff, size: 3 }],
        cranes: [{ x: 0, z: 40, ry: 0.5, ride: false }, { x: 60, z: -20, ry: 2, ride: false }],
      },
    ],
  };
}

// ------------------------------------------------------------------- Chase Center

const CHASE: [number, number][] = [
  [-122.387922, 37.768397], [-122.387631, 37.768542], [-122.387255, 37.768603], [-122.386984, 37.768571], [-122.386675, 37.768441],
  [-122.386776, 37.768342], [-122.386598, 37.768082], [-122.386527, 37.767651], [-122.386598, 37.767449], [-122.386721, 37.767279],
  [-122.386906, 37.767374], [-122.387202, 37.767229], [-122.387574, 37.767173], [-122.387852, 37.767227], [-122.388072, 37.76735],
  [-122.38824, 37.767558], [-122.388283, 37.767822], [-122.388315, 37.767825], [-122.388212, 37.768116],
];

export function chase(lite: boolean, frame: Frame): ModelDef {
  const r = ring(frame(SITES.chase), CHASE);
  const k = new Kit();
  // A glazed base, the white-finned drum and its rounded roof.
  k.use('curtain', 0x9fb0b8);
  k.prismRing(r.map(([x, z]) => [x * 0.97, z * 0.97] as [number, number]), 0, 10, false);
  k.use('paint', 0xe6e7e3);
  k.prismRing(r, 10, 33);
  k.use('roof', 0xd4d6d2);
  k.prismRing(r.map(([x, z]) => [x * 0.9, z * 0.9] as [number, number]), 33, 38);
  void lite;
  return {
    id: 'chase-center',
    site: SITES.chase,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 2, floor: 5, mx: 0.05, my: 0.2, glass: 0x384a56, glassK: 0.8, lit: 0.85, warm: 0xfff0d8 }, glow: 0xf0f4ff, glowK: 0.18 },
        y0: 0,
        y1: 38,
        life: standing(2017.1, 2019.65),
        cranes: [{ x: 0, z: 0, ry: 1, ride: false }, { x: 40, z: 30, ry: 4, ride: false }],
      },
    ],
  };
}

// ------------------------------------------------------------------------- SFMOMA

export function sfmoma(lite: boolean): ModelDef {
  // Local x north-east along Howard Street, -z toward Mission Street; Third Street at -x.
  const botta = new Kit();
  const BRICK = 0x8d4a36;
  botta.use('glass', BRICK);
  botta.block(-42, 0, -26, -6, 22, 26);
  botta.block(-36, 22, -22, -10, 32, 22);
  botta.block(-30, 32, -16, -16, 38, 16);
  // The striped truncated cylinder: its slanted top glazed.
  const seg = lite ? 12 : 24;
  for (let i = 0; i < 10; i++) {
    botta.use('stone', i % 2 ? 0xf2f0ea : 0x1e1f21);
    cyl(botta, -23, 0, 22 + i * 1.8, 22 + (i + 1) * 1.8, 8.5, 8.5, seg);
  }
  botta.use('curtain', 0xa8b4bc);
  const top: V[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    top.push([-23 + Math.cos(a) * 8.5, 40 + 6 + Math.cos(a) * 5, Math.sin(a) * 8.5]);
  }
  for (let i = 0; i < seg; i++) botta.tri([-23, 46, 0], top[(i + 1) % seg], top[i]);
  for (let i = 0; i < seg; i++) {
    const a = top[i], b = top[(i + 1) % seg];
    botta.use('stone', 0x1e1f21);
    botta.quad([a[0], 40, a[2]], [b[0], 40, b[2]], b, a);
  }
  const wing = new Kit();
  // Snøhetta's wing: ten storeys of rippled white panels, stepping back to the east.
  wing.use('glass', 0xf1efe9);
  wing.block(-6, 0, -26, 40, 52, 26);
  wing.block(4, 52, -20, 40, 61, 20);
  wing.use('roof', 0xc9c6bf);
  wing.block(-6, 52, -26, 4, 52.3, 26);
  wing.block(4, 61, -20, 40, 61.3, 20);
  return {
    id: 'sfmoma',
    site: SITES.sfmoma,
    parts: [
      { kit: botta, opts: { win: { bay: 6, floor: 8, mx: 0.42, my: 0.45, glass: 0x2e2a28, glassK: 0.3, lit: 0.3 }, flood: 0xffe8c8, floodK: 0.15 }, y0: 0, y1: 46, life: standing(1992.8, 1994.95), cranes: [{ x: -20, z: 0, ry: 1, ride: false }] },
      { kit: wing, opts: { win: { bay: 9, floor: 5.2, mx: 0.45, my: 0.46, glass: 0x5a6470, glassK: 0.4, lit: 0.6 }, flood: 0xf4f4ff, floodK: 0.12 }, y0: 0, y1: 61.3, life: standing(2013.45, 2016.3), cranes: [{ x: 20, z: 0, ry: 2, ride: true }] },
    ],
  };
}

// ------------------------------------------------------------------------ de Young

export function deYoung(lite: boolean): ModelDef {
  // Local x east, z south, round the music concourse's north side.
  const old = new Kit();
  // The 1919-25 museum: Spanish-Plateresque wings round a court, its entrance tower (cut down in 1949 after quake damage).
  old.use('glass', 0xe2d6bc);
  old.block(-70, -6, -40, 70, 14, -20);
  old.block(-70, -6, -40, -50, 14, 40);
  old.block(50, -6, -40, 70, 14, 40);
  old.block(-50, -6, 20, 50, 14, 40);
  old.use('roof', 0xb06a4a);
  old.hip(0, 14, -30, 140, 20, 4);
  old.hip(0, 14, 30, 100, 20, 4);
  old.hip(-60, 14, 0, 20, 80, 4);
  old.hip(60, 14, 0, 20, 80, 4);
  const tower = new Kit();
  tower.use('glass', 0xe2d6bc);
  tower.block(-7, 14, 33, 7, 40, 47);
  tower.use('roof', 0xb06a4a);
  tower.hip(0, 40, 40, 14, 14, 5);
  const now = new Kit();
  // Herzog & de Meuron's de Young (2005): long low copper-clad wings under one roof, and the Hamon tower twisting to 44 m.
  const COPPER = 0x7a5a42;
  now.use('glass', COPPER);
  now.block(-78, -6, -36, 70, 13, -6);
  now.block(-60, -6, -6, -10, 13, 38);
  now.block(10, -6, 4, 66, 13, 38);
  now.use('roof', 0x6a4c38);
  now.block(-82, 13, -40, 74, 13.8, 42);
  now.use('glass', COPPER);
  const seg = lite ? 4 : 8;
  for (let i = 0; i < seg; i++) {
    const y0 = 13.8 + (30.2 * i) / seg, y1 = 13.8 + (30.2 * (i + 1)) / seg;
    const tw = (u: number): [number, number][] => {
      const a = (u * Math.PI) / 9;
      const c = Math.cos(a), s = Math.sin(a);
      return [[-12, -8], [12, -8], [12, 8], [-12, 8]].map(([x, z]) => [52 + x * c - z * s, -26 + x * s + z * c] as [number, number]);
    };
    const a = tw(i / seg), b = tw((i + 1) / seg);
    for (let j = 0; j < 4; j++) {
      const p = a[j], q = a[(j + 1) % 4], P = b[j], Q = b[(j + 1) % 4];
      now.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [Q[0], y1, Q[1]], [P[0], y1, P[1]]);
    }
    if (i === seg - 1) now.quad([b[3][0], y1, b[3][1]], [b[2][0], y1, b[2][1]], [b[1][0], y1, b[1][1]], [b[0][0], y1, b[0][1]]);
  }
  const winOld = { win: { bay: 4, floor: 7, mx: 0.35, my: 0.35, glass: 0x34302a, glassK: 0.6, lit: 0.25 }, flood: 0xffe6c4, floodK: 0.1 };
  const winNew = { win: { bay: 2.4, floor: 4.4, mx: 0.46, my: 0.46, glass: 0x2e2620, glassK: 0.35, lit: 0.45 }, flood: 0xffd8b0, floodK: 0.08 };
  return {
    id: 'de-young',
    site: SITES.deYoung,
    parts: [
      { kit: old, opts: winOld, y0: -6, y1: 18, life: goneAt(1916.6, 1921, 2001.6) },
      { kit: tower, opts: winOld, y0: 14, y1: 45, life: goneAt(1917.5, 1919.2, 1949.5) },
      { kit: now, opts: winNew, y0: -6, y1: 44, life: standing(2002.6, 2005.75), cranes: [{ x: 52, z: -26, ry: 1, ride: true }, { x: -30, z: 0, ry: 3, ride: false }] },
    ],
  };
}

// ---------------------------------------------- Transbay Terminal and Transit Center

const TRANSIT: [number, number][] = [
  [-122.395439, 37.790567], [-122.395279, 37.790621], [-122.395151, 37.790476], [-122.394964, 37.790374], [-122.394975, 37.790298],
  [-122.395758, 37.789696], [-122.396175, 37.789357], [-122.396688, 37.788904], [-122.397752, 37.78807], [-122.398107, 37.787836],
  [-122.398395, 37.7876], [-122.398543, 37.787696], [-122.398699, 37.787766], [-122.398785, 37.787872], [-122.398771, 37.787944],
  [-122.397975, 37.788594], [-122.397642, 37.788814], [-122.397006, 37.789309], [-122.396783, 37.789474], [-122.396328, 37.789845],
];

export function transit(lite: boolean, frame: Frame): ModelDef {
  const f = frame(SITES.transit);
  const r = ring(f, TRANSIT);
  // The ring's long axis in the site frame (from its far ends).
  const e0 = f(-122.39497, 37.79037), e1 = f(-122.39875, 37.78778);
  const L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  const ux = (e0[0] - e1[0]) / L, uz = (e0[1] - e1[1]) / L;
  const mx = (e0[0] + e1[0]) / 2, mz = (e0[1] + e1[1]) / 2;
  const P = (s: number, o: number, y: number): V => [mx + ux * s - uz * o, y, mz + uz * s + ux * o];
  // The 2018 Transit Center: a glazed hall, the white rippled skin, the park on the roof.
  const now = new Kit();
  now.use('curtain', 0x8fa0a8);
  now.prismRing(r.map(([x, z]) => [x * 0.985, z * 0.985] as [number, number]), 0, 9, false);
  now.use('paint', 0xeeeeea);
  // The skin: undulating white panels in bays along the building.
  const bays = lite ? 20 : 44;
  for (let i = 0; i < bays; i++) {
    const s0 = -L / 2 + (L * i) / bays, s1 = -L / 2 + (L * (i + 1)) / bays;
    for (const o of [-24, 24]) {
      const w = (s: number) => 1.4 * Math.sin(s * 0.08);
      now.quad(P(s0, o + w(s0) * Math.sign(o), 9), P(s1, o + w(s1) * Math.sign(o), 9), P(s1, o + w(s1) * Math.sign(o), 24), P(s0, o + w(s0) * Math.sign(o), 24));
    }
  }
  now.prismRing(r, 24, 25.5);
  now.use('paint', 0x5f8a46);
  now.prismRing(r.map(([x, z]) => [x * 0.97, z * 0.97] as [number, number]), 25.5, 26);
  now.use('matte', 0xcfc4ae);
  for (let i = 0; i < 6; i++) now.box(...(P(-L / 2 + 40 + i * ((L - 80) / 5), 0, 26) as [number, number, number]), 22, 0.15, 3, -Math.atan2(uz, ux));
  // The 1939 Transbay Terminal: three storeys at First and Mission, its ramps to the bridge.
  const old = new Kit();
  old.use('glass', 0xd0c6b2);
  for (let i = 0; i < 10; i++) {
    const s0 = -L / 2 + 50 + i * 21;
    const c = P(s0 + 10.5, 0, 0);
    old.box(c[0], 0, c[2], 21, 18, 46, -Math.atan2(uz, ux));
  }
  old.use('roof', 0x7d7a72);
  for (let i = 0; i < 10; i++) {
    const c = P(-L / 2 + 60.5 + i * 21, 0, 18);
    old.box(c[0], 18, c[2], 21, 0.5, 46, -Math.atan2(uz, ux));
  }
  old.use('stone', 0xb9b5ab);
  for (let i = 0; i < 12; i++) {
    const s = -L / 2 + 260 + i * 15;
    const c = P(s, 0, 0);
    const y = 18 - i * 0.4;
    old.box(c[0], y - 2, c[2], 15.5, 2, 20, -Math.atan2(uz, ux));
    old.box(c[0], 0, c[2], 2, y - 2, 6, -Math.atan2(uz, ux));
  }
  return {
    id: 'transit-center',
    site: SITES.transit,
    parts: [
      { kit: old, opts: { win: { bay: 3.4, floor: 6, mx: 0.3, my: 0.4, glass: 0x2a2e30, glassK: 0.8, lit: 0.5 } }, y0: 0, y1: 19, life: goneAt(1937.7, 1939.04, 2010.75) },
      {
        kit: now,
        opts: { curtain: { bay: 3, floor: 9, mx: 0.05, my: 0.1, glass: 0x5c7280, glassK: 0.7, lit: 0.85, warm: 0xfff2dc }, glow: 0xf4f6ff, glowK: 0.12 },
        y0: 0,
        y1: 26.2,
        life: standing(2013.3, 2018.6),
        cranes: [{ x: mx - ux * 100, z: mz - uz * 100, ry: 1, ride: false }, { x: mx + ux * 100, z: mz + uz * 100, ry: 3, ride: false }],
      },
    ],
  };
}
