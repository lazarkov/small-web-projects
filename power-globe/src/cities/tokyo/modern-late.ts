import { Kit, type V } from '../../city/layers/modern-kit';
import { INF, type ModelDef, type PartDef, type SiteSpec } from '../../city/layers/modern-sites';
import { SITES } from './sites';

/**
 * Post-war landmarks: Tange Kenzō's Yoyogi National Gymnasium (1964) and
 * Metropolitan Government Building (1991), the Fuji TV headquarters (1996)
 * and Tokyo Big Sight (1996) on the reclaimed bay, and the National Stadiums
 * at Kasumigaoka - the Meiji Shrine Gaien stadium (1924), the 1958 stadium of
 * the 1964 Olympics, and Kuma Kengo's timber-eaved stadium of 2019.
 */

type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];

// ---------------------------------------------------------------------- Yoyogi

export function yoyogi(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.yoyogi);
  const k = new Kit();
  const TIP = 113.6, MAST = 62, R = 58.5, CX = -3.5;
  const cable = (x: number) => {
    const ax = Math.abs(x);
    if (ax <= MAST) return 40.5 - 9 * (1 - (x / MAST) ** 2);
    return Math.max(1.5, 40.5 - 39 * Math.pow(Math.min(1, (ax - MAST) / (TIP - MAST)), 0.8));
  };
  const nArc = lite ? 18 : 34, nTail = lite ? 6 : 12, nT = lite ? 7 : 12;
  for (const sg of [1, -1]) {
    // The south half (sg 1); the north half is the same turned half round.
    const per: [number, number, number][] = [];
    const al = Math.acos(R / (TIP - CX));
    for (let i = 0; i <= nArc; i++) {
      const th = Math.PI - ((Math.PI - al) * i) / nArc;
      const x = CX + Math.cos(th) * R, z = Math.sin(th) * R;
      const near = Math.max(0, 1 - (Math.PI - th) / 0.55);
      per.push([x, 11 + 24 * near * near, z]);
    }
    const [tx, , tz] = per[per.length - 1];
    for (let i = 1; i <= nTail; i++) {
      const u = i / nTail;
      per.push([tx + (TIP - tx) * u, 11 - 9 * u, tz * (1 - u)]);
    }
    const P = (p: [number, number, number]): V => [sg * p[0], p[1], sg * p[2]];
    const rows: V[][] = per.map((p) => {
      const q: V = [p[0], cable(p[0]), 1.8];
      const dist = Math.hypot(p[0] - q[0], p[2] - q[2]);
      const row: V[] = [];
      for (let j = 0; j <= nT; j++) {
        const t = j / nT;
        const sag = 0.07 * dist * 4 * t * (1 - t);
        row.push(P([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t - sag, q[2] + (p[2] - q[2]) * t]));
      }
      return row;
    });
    for (let i = 0; i < rows.length - 1; i++) {
      k.use('roof', i % 3 === 0 ? 0x7e8486 : 0x9ba0a1);
      k.grid([rows[i], rows[i + 1]]);
    }
    // The concrete stands' outer wall under the roof's edge.
    for (let i = 0; i < per.length - 1; i++) {
      const a = P(per[i]), b = P(per[i + 1]);
      k.use('glass', 0xb8b1a3);
      k.quad([a[0], 0, a[2]], [b[0], 0, b[2]], [b[0], b[1] - 0.8, b[2]], [a[0], a[1] - 0.8, a[2]]);
      k.use('stone', 0xcfc8ba);
      k.strut([a[0], a[1] - 0.4, a[2]], [b[0], b[1] - 0.4, b[2]], 1.6, 1.2);
    }
    // Mast and the anchor block at the tip.
    k.use('stone', 0xc4bdb0);
    k.strut([sg * -MAST, 0, 0], [sg * -MAST, 43, 0], 7, 5, true);
    k.box(sg * TIP, 0, 0, 10, 3, 8);
  }
  // The two main cables and the skylight between them.
  k.use('metal', 0x4a4d50);
  for (let x = -TIP; x < TIP; x += 6) {
    const x1 = Math.min(TIP, x + 6);
    for (const z of [-1.8, 1.8]) k.strut([x, cable(x) + 0.4, z], [x1, cable(x1) + 0.4, z], 1.2);
    k.use('curtain', 0xcfd6da);
    k.quad([x, cable(x) + 0.6, -1.8], [x1, cable(x1) + 0.6, -1.8], [x1, cable(x1) + 0.6, 1.8], [x, cable(x) + 0.6, 1.8]);
    k.use('metal', 0x4a4d50);
  }

  // The Second Gymnasium: a single mast and a roof that spirals down from it.
  const [ax, az] = loc(139.69858, 35.66645);
  const [tx, tz] = loc(139.699475, 35.666626);
  const dx = tx - ax, dz = tz - az, dl = Math.hypot(dx, dz);
  const ux = dx / dl, uz = dz / dl;
  const RA = 33;
  const mx = ax + ux * (RA + 5), mz = az + uz * (RA + 5);
  const mastTop: V = [mx, 40, mz];
  const base = Math.atan2(uz, ux);
  const per2: V[] = [];
  const nA = lite ? 22 : 40;
  for (let i = 0; i <= nA; i++) {
    const t = base + 0.35 + ((Math.PI * 2 - 0.5) * i) / nA;
    per2.push([ax + Math.cos(t) * RA, 9, az + Math.sin(t) * RA]);
  }
  per2.push([tx, 2, tz]);
  const rows2 = per2.map((p) => {
    const row: V[] = [];
    const d = Math.hypot(p[0] - mastTop[0], p[2] - mastTop[2]);
    for (let j = 0; j <= nT; j++) {
      const t = j / nT;
      const sag = 0.08 * d * 4 * t * (1 - t);
      row.push([mastTop[0] + (p[0] - mastTop[0]) * t, mastTop[1] + (p[1] - mastTop[1]) * t - sag, mastTop[2] + (p[2] - mastTop[2]) * t]);
    }
    return row;
  });
  for (let i = 0; i < rows2.length - 1; i++) {
    k.use('roof', i % 3 === 0 ? 0x7e8486 : 0x9ba0a1);
    k.grid([rows2[i], rows2[i + 1]]);
  }
  for (let i = 0; i < per2.length - 2; i++) {
    const a = per2[i], b = per2[i + 1];
    k.use('glass', 0xb8b1a3);
    k.quad([a[0], 0, a[2]], [b[0], 0, b[2]], [b[0], 8.4, b[2]], [a[0], 8.4, a[2]]);
  }
  k.use('stone', 0xc4bdb0);
  k.strut([mx, 0, mz], [mx, 42, mz], 4.5, 4.5, true);
  return {
    id: 'yoyogi',
    site: SITES.yoyogi,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeaf0ff, floodK: 0.22, win: { bay: 4, floor: 4, mx: 0.4, my: 0.42, glass: 0x2d3236, lit: 0.35 } },
        y0: 0,
        y1: 44,
        life: [[1963.15, 1964.7, INF, INF]],
        cranes: [
          { x: 0, z: 40, ry: 1.2, ride: false },
          { x: 10, z: -40, ry: 4, ride: false },
        ],
      },
    ],
  };
}

// ------------------------------------------------------------------------- TMG

/** A square of side s with its corners cut by c: a ring for prismRing. */
function chamfer(cx: number, cz: number, s: number, c: number): [number, number][] {
  const h = s / 2;
  return [
    [cx - h + c, cz - h], [cx + h - c, cz - h], [cx + h, cz - h + c], [cx + h, cz + h - c],
    [cx + h - c, cz + h], [cx - h + c, cz + h], [cx - h, cz + h - c], [cx - h, cz - h + c],
  ];
}

/**
 * The Tokyo Metropolitan Government Building (Tange, 1991): No. 1's twin
 * towers part at the 33rd floor and climb to 243 m; No. 2 steps down to the
 * south; the Assembly and its colonnades ring the Citizens' Plaza.
 */
export function tmg(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.tmg);
  const k = new Kit();
  const LIGHT = 0xcfcdc6, DARK = 0x7d8087;
  const [nx, nz] = loc(139.691645, 35.689779);
  const [sx, sz] = loc(139.691779, 35.689213);
  k.use('glass', LIGHT);
  k.block(-23.5, 0, -55, 23.5, 133, 55);
  k.use('stone', DARK);
  k.block(-24, 131, -40, 24, 134, 40);
  for (const [cx, cz] of [[nx, nz], [sx, sz]]) {
    k.use('glass', LIGHT);
    k.box(cx, 0, cz, 46, 176, 46);
    k.prismRing(chamfer(cx, cz, 43, 8), 176, 207);
    k.prismRing(chamfer(cx, cz, 36, 7.5), 207, 243);
    k.use('stone', DARK);
    // Dark granite: the corner recesses and the bands where the towers step.
    for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(cx + ox * 21.5, 0, cz + oz * 21.5, 3.4, 176, 3.4);
    k.prismRing(chamfer(cx, cz, 47, 2), 174.5, 177);
    k.prismRing(chamfer(cx, cz, 44, 8.4), 205.5, 208);
    k.prismRing(chamfer(cx, cz, 37, 7.8), 242, 244);
    k.use('roof', 0x8a8d90);
    k.box(cx, 244, cz, 16, 3.2, 16);
  }
  // No. 2, stepping down to the south.
  const [bx, bz] = loc(139.69208, 35.687996);
  k.use('glass', LIGHT);
  k.box(bx, 0, bz, 46, 73, 97);
  for (const [lon, lat, s, h] of [[139.692031, 35.688193, 41, 115], [139.692087, 35.687967, 40, 138], [139.692134, 35.687765, 36.5, 163]] as [number, number, number, number][]) {
    const [cx, cz] = loc(lon, lat);
    k.use('glass', LIGHT);
    k.box(cx, 73, cz, s, h - 73, s);
    k.use('stone', DARK);
    k.box(cx, h - 2, cz, s + 0.6, 2.4, s + 0.6);
  }
  // The Assembly, its colonnades and the plaza between.
  const [ex, ez] = loc(139.693127, 35.689729);
  const [etx, etz] = loc(139.693247, 35.689753);
  k.use('glass', LIGHT);
  k.box(ex, 0, ez, 63, 25, 129);
  k.box(etx, 25, etz, 40, 16, 53);
  for (const [lon, lat] of [[139.692103, 35.690096], [139.692356, 35.68907]] as [number, number][]) {
    const [cx, cz] = loc(lon, lat);
    k.use('glass', LIGHT);
    k.box(cx, 15, cz, 116, 10, 13);
    k.use('stone', DARK);
    for (let i = 0; i <= (lite ? 6 : 12); i++) k.box(cx - 56 + (112 * i) / (lite ? 6 : 12), 0, cz, 1.6, 15, 1.6);
  }
  const [px, pz] = loc(139.6922, 35.6896);
  k.use('stone', 0xb7b0a4);
  k.rings([[0.01, 0.01, 0.3], [42, 48, 0.3]], 32, 0, Math.PI * 2, px, pz);
  return {
    id: 'tmg',
    site: SITES.tmg,
    parts: [
      {
        kit: k,
        opts: { flood: 0xf1f4ff, floodK: 0.12, win: { bay: 3.2, floor: 4, mx: 0.3, my: 0.38, glass: 0x2b3540, glassK: 0.85, lit: 0.62 } },
        y0: 0,
        y1: 248,
        life: [[1988.3, 1990.95, INF, INF]],
        beacons: [nx, sx].flatMap((cx, i) => {
          const cz = i ? sz : nz;
          return [[cx - 15, 244, cz - 15], [cx + 15, 244, cz + 15], [cx + 15, 244, cz - 15], [cx - 15, 244, cz + 15]] as V[];
        }),
        cranes: [
          { x: nx + 8, z: nz, ry: 0.5, ride: true },
          { x: sx - 8, z: sz, ry: 3.6, ride: true },
          { x: bx, z: bz, ry: 2.2, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------------- Fuji TV

/** Fuji Television's headquarters, Odaiba (Tange, 1996): two towers joined by a steel grid of sky corridors, holding a 32 m titanium sphere. */
export function fujiTv(_lite: boolean, _frame: Frame): ModelDef {
  const k = new Kit();
  const F = 0xd7d9da;
  k.use('glass', 0xc9cbcb);
  k.block(-120, 0, -35, 120, 8, 35);
  k.use('glass', F);
  k.block(-120, 8, -35, -5, 113, 35);
  k.block(55, 8, -35, 120, 123, 35);
  k.block(-5, 8, -35, 55, 56, 35);
  // Grid frame of the sky corridors.
  k.use('paint', 0xe1e3e4);
  for (const x of [-3, 25, 53])
    for (const z of [-33, -14, 14, 33]) k.box(x, 56, z, 4, 57, 5);
  for (const y of [56, 75, 94, 111])
    for (const z of [-33, -14, 14, 33]) k.box(25, y, z, 58, 2.6, 2.6);
  for (const y of [75, 94])
    for (const x of [-3, 25, 53]) k.box(x, y, 0, 2.6, 2.6, 70);
  k.use('glass', F);
  k.block(-5, 62, -35, 55, 69, 35);
  k.block(-5, 86, -14, 55, 93, 14);
  // The sphere.
  k.use('metal', 0xc4c8cc);
  k.sphere(45.6, 113, -4.3, 16, 28, 16);
  k.use('paint', 0xe1e3e4);
  k.lathe([[16.4, 112.4], [16.4, 113.6]], 28, { cx: 45.6, cz: -4.3 });
  // Roof plant.
  k.use('roof', 0x9a9d9f);
  k.box(-70, 113, 0, 40, 5, 30);
  k.box(85, 123, 0, 30, 4, 30);
  k.box(-110, 113, 0, 8, 9, 8);
  return {
    id: 'fuji-tv',
    site: SITES.fujiTv,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef2ff, floodK: 0.16, win: { bay: 4.2, floor: 4.2, mx: 0.13, my: 0.13, glass: 0x34404c, glassK: 0.9, lit: 0.7 } },
        y0: 0,
        y1: 130,
        life: [[1993.4, 1996.6, INF, INF]],
        beacons: [[-118, 113.5, -33], [118, 123.5, 33], [45.6, 129.5, -4.3]],
        cranes: [
          { x: -60, z: 0, ry: 0.4, ride: true },
          { x: 88, z: 0, ry: 2.8, ride: true },
        ],
      },
    ],
  };
}

// -------------------------------------------------------------------- Big Sight

/** Tokyo Big Sight (1996): the Conference Tower's four inverted pyramids over the entrance plaza, and the West Exhibition Hall. */
export function bigSight(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.bigSight);
  const k = new Kit();
  k.use('curtain', 0xc3c7c9);
  k.block(-49.5, 0, -48.5, 49.5, 8, 48.5);
  k.block(-13, 8, -13, 13, 55, 13);
  const r2 = Math.SQRT1_2;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = sx * 24.5, cz = sz * 24.5;
    k.use('stone', 0x9ea2a5);
    k.box(cx, 8, cz, 9, 17.4, 9);
    k.use('glass', 0xbcc0c3);
    k.lathe([[16 / r2 / 2, 25], [47 / r2 / 2, 53], [47 / r2 / 2, 55.5]], 4, { cx, cz, flat: true, rot: Math.PI / 4 });
    k.use('roof', 0x8f9497);
    k.lathe([[47 * r2, 55.5], [0.01, 55.5]], 4, { cx, cz, flat: true, rot: Math.PI / 4 });
  }
  // The West Hall.
  const [wx, wz] = loc(139.795036, 35.628774);
  k.use('glass', 0xc6cacc);
  k.box(wx, 0, wz, 208, 24, 166);
  k.use('roof', 0x9ba1a6);
  k.box(wx, 24, wz, 204, 1, 162);
  for (let i = 0; i < (lite ? 3 : 6); i++) k.box(wx - 85 + i * 34, 25, wz, 6, 2.5, 150);
  return {
    id: 'big-sight',
    site: SITES.bigSight,
    parts: [
      {
        kit: k,
        opts: { flood: 0xeef2ff, floodK: 0.14, win: { bay: 2.6, floor: 4, mx: 0.02, my: 0.52, glass: 0x34424e, lit: 0.6 }, curtain: { bay: 3, floor: 4, mx: 0.05, my: 0.12, glass: 0x3f5466, glassK: 0.9, lit: 0.85 } },
        y0: 0,
        y1: 56,
        life: [[1994.0, 1996.3, INF, INF]],
        cranes: [{ x: 0, z: 60, ry: 1.4, ride: false }],
      },
    ],
  };
}

// --------------------------------------------------------------------- Stadiums

const SEATS = [0xe9e5da, 0xbdb98f, 0x7b8c57, 0x4f6a43, 0x8f704e, 0x2f4a3a];

/** Kasumigaoka's stadiums: Meiji Jingu Gaien (1924-1956), the National Stadium of 1958/1964 (to 2015), the Japan National Stadium of 2019. */
export function stadiums(lite: boolean): ModelDef {
  const seg = lite ? 40 : 72;
  const hash = (i: number) => {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const field = (k: Kit, track: number) => {
    k.use('matte', track);
    k.rings([[0.01, 0.01, 0.25], [52, 88, 0.25]], seg);
    k.use('matte', 0x4f8a3a);
    k.box(0, 0.25, 0, 68, 0.08, 105);
  };

  // Meiji Jingu Gaien Stadium: earth banks and a covered main stand on the west.
  const g = new Kit();
  field(g, 0x8b6a52);
  g.use('matte', 0x70804a);
  g.rings([[52, 88, 0.25], [80, 116, 9], [86, 122, 9], [92, 128, 0]], seg);
  g.use('stone', 0xbdb6a6);
  g.rings([[60, 96, 1], [86, 122, 13], [90, 126, 14], [90, 126, 0]], 8, Math.PI - 0.45, Math.PI + 0.45);
  g.use('roof', 0x5a5c5e);
  g.rings([[92, 128, 15.5], [66, 102, 13]], 8, Math.PI - 0.45, Math.PI + 0.45);

  // The National Stadium (1958; enlarged for 1964): a concrete bowl, the main stand roofed on the west, the cauldron on the east.
  const o = new Kit();
  field(o, 0x93503b);
  for (let j = 0; j < seg; j++) {
    const t0 = (j / seg) * Math.PI * 2, t1 = ((j + 1) / seg) * Math.PI * 2;
    o.use('matte', [0x9d9a93, 0x8c8a84, 0x6f7c8c, 0x9d9a93][Math.floor(hash(j) * 4)]);
    o.rings([[54, 90, 1], [98, 128, 22]], 1, t0, t1);
  }
  o.use('stone', 0xb9b3a7);
  o.rings([[98, 128, 22], [102, 132, 22.8], [102, 132, 0]], seg);
  for (let j = 0; j < (lite ? 24 : 60); j++) {
    const t = (j / (lite ? 24 : 60)) * Math.PI * 2;
    o.box(Math.cos(t) * 102.6, 0, Math.sin(t) * 132.6, 1.2, 22.5, 1.2, -t);
  }
  o.use('stone', 0xc4beb2);
  o.rings([[98, 128, 22], [106, 136, 30], [108, 138, 30], [104, 134, 0]], 10, Math.PI - 0.5, Math.PI + 0.5);
  o.use('roof', 0x6c6e70);
  o.rings([[108, 138, 31.5], [80, 110, 28.5]], 10, Math.PI - 0.5, Math.PI + 0.5);
  o.use('metal', 0x3b3633);
  o.lathe([[1.6, 22.8], [1.2, 24], [0.8, 25.5], [2.4, 26.4], [3, 27.6], [2.7, 27.8]], 16, { cx: 100, cz: 0 });

  // Japan National Stadium (2019): stands in a mosaic of earth colours, eaves of cedar louvers, planted edges.
  const n = new Kit();
  field(n, 0xa9553f);
  const tiers: [number, number, number, number, number, number][] = [
    [56, 92, 1, 92, 128, 16],
    [94, 130, 17.5, 112, 148, 29],
    [112, 148, 30, 124, 160, 42],
  ];
  for (let j = 0; j < seg; j++) {
    const t0 = (j / seg) * Math.PI * 2, t1 = ((j + 1) / seg) * Math.PI * 2;
    for (let ti = 0; ti < 3; ti++) {
      const [a0, b0, y0, a1, b1, y1] = tiers[ti];
      n.use('matte', SEATS[Math.floor(hash(j * 3 + ti) * SEATS.length)]);
      n.rings([[a0, b0, y0], [a1, b1, y1]], 1, t0, t1);
    }
  }
  n.use('glass', 0x9b958b);
  n.rings([[124, 160, 0], [124, 160, 44]], seg);
  const eave = [12.5, 24, 35];
  for (const y of eave) {
    n.use('matte', 0xb38a5c);
    n.rings([[124, 160, y], [136, 172, y], [136, 172, y + 1.2], [124, 160, y + 1.2]], seg);
    n.use('matte', 0x5c7a3a);
    n.rings([[132, 168, y + 1.2], [136, 172, y + 1.9], [136, 172, y + 1.2]], seg);
  }
  if (!lite) {
    n.use('matte', 0xa77f52);
    for (const y of eave) {
      const cnt = 300;
      for (let i = 0; i < cnt; i++) {
        const t = (i / cnt) * Math.PI * 2;
        n.box(Math.cos(t) * 134, y - 8.5, Math.sin(t) * 170, 0.35, 8.5, 1.1, -t);
      }
    }
  }
  n.use('roof', 0xb9b5aa);
  n.rings([[138, 174, 47], [88, 122, 44.2], [88, 122, 43.4], [136, 172, 45.6]], seg);
  n.use('lamp', 0xfff6e6);
  n.rings([[88.5, 122.5, 43.2], [88.5, 122.5, 43.6]], seg);
  const parts: PartDef[] = [
    { kit: g, y0: 0, y1: 16, life: [[1923.0, 1924.8, 1956.4, 1956.8]] },
    { kit: o, opts: { flood: 0xfff3e0, floodK: 0.1 }, y0: 0, y1: 32, life: [[1956.8, 1958.2, 2014.6, 2015.25]] },
    {
      kit: n,
      opts: { flood: 0xfff3e0, floodK: 0.14, win: { bay: 4, floor: 4.5, mx: 0.1, my: 0.3, glass: 0x3a3f42, lit: 0.6 } },
      y0: 0,
      y1: 48,
      life: [[2016.9, 2019.85, INF, INF]],
      cranes: [
        { x: 140, z: 40, ry: 2, ride: false },
        { x: -140, z: -40, ry: 5, ride: false },
        { x: 30, z: 180, ry: 3.6, ride: false },
      ],
    },
  ];
  return { id: 'stadium', site: SITES.stadium, parts };
}
