import { Kit, lerpTable, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import type { Frame } from '../../city/layers/landmarks';
import { cap, hull, life, loft, SITES } from './landmarks-modern-sites';

/**
 * London's towers, 1960s to today, at their true places and sizes: the Post
 * Office (BT) Tower (1964, 177 m and its mast to 189 m), Centre Point (1966,
 * 117 m), Lloyd's building (1986), One Canada Square (1991, 235 m), City Hall
 * (2002), 30 St Mary Axe - the Gherkin (2003, 180 m), 20 Fenchurch Street -
 * the Walkie-Talkie (2014, 160 m), the Leadenhall Building - the Cheesegrater
 * (2014, 225 m), the Shard (2012, 310 m) and the Crystal Palace transmitter
 * (1950, 219 m) on its ridge in the south.
 */

const flat = (r: number, y: number): [number, number] => [r, y];

// ------------------------------------------------------------------- The Shard

/** Renzo Piano's Shard of glass: eight leaning facets from a footprint of OSM, fraying into open shards above 240 m. */
export function shard(lite: boolean, frame: Frame): ModelDef {
  const loc = frame(SITES.shard);
  const FP: [number, number][] = [
    [-0.086114, 51.503947], [-0.086453, 51.504141], [-0.087009, 51.504372], [-0.086857, 51.504584], [-0.086878, 51.50461], [-0.086538, 51.504796],
    [-0.086253, 51.504705], [-0.086271, 51.504676], [-0.086036, 51.504546], [-0.086077, 51.504486], [-0.086074, 51.504425], [-0.085942, 51.504359],
    [-0.086116, 51.504219], [-0.086187, 51.504251], [-0.086207, 51.504239], [-0.085984, 51.50412],
  ];
  // The tower's own plan is about 58 m across; OSM's outline includes the podium's edges, so draw it in a little.
  const H = hull(FP.map(([lon, lat]) => loc(lon, lat)));
  let cx = 0, cz = 0;
  for (const [x, z] of H) {
    cx += x / H.length;
    cz += z / H.length;
  }
  const base = H.map(([x, z]): [number, number] => [cx + (x - cx) * 0.8, cz + (z - cz) * 0.8]);
  const APEX = 325;
  const at = (p: [number, number], y: number, out = 0): V => {
    const s = 1 - y / APEX;
    const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1;
    return [cx + dx * s + (dx / l) * out, y, cz + dz * s + (dz / l) * out];
  };
  const k = new Kit();
  k.use('glass', 0xd3dde5);
  const TOP = 262;
  loft(k, [base.map((p) => at(p, 0)), base.map((p) => at(p, 70)), base.map((p) => at(p, 160)), base.map((p) => at(p, TOP))], true);
  // The shards: each facet runs on past the enclosed floors, to its own height, a little proud of its neighbours.
  const tips = [310, 296, 288, 304, 292, 300, 284, 306, 290, 298, 286, 302];
  const s = new Kit();
  s.use('glass', 0xc9d6df);
  for (let i = 0; i < base.length; i++) {
    const a = base[i], b = base[(i + 1) % base.length];
    const ext = 0.16;
    const a2: [number, number] = [a[0] + (a[0] - b[0]) * ext, a[1] + (a[1] - b[1]) * ext];
    const b2: [number, number] = [b[0] + (b[0] - a[0]) * ext, b[1] + (b[1] - a[1]) * ext];
    const top = tips[i % tips.length] - (lite ? 4 : 0);
    s.quad(at(a2, TOP - 30, 0.7), at(b2, TOP - 30, 0.7), at(b2, top, 0.7), at(a2, top, 0.7));
  }
  // The spire's steel inside the shards.
  s.use('metal', 0x8d969d);
  s.strut([cx, TOP, cz], [cx, 306, cz], 1.2);
  return {
    id: 'shard',
    site: SITES.shard,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: TOP,
        life: life(2009.25, 2011.6),
        opts: { win: { bay: 1.5, floor: 3.7, mx: 0.05, my: 0.12, glass: 0xb2c3d0, glassK: 0.4, lit: 0.5, warm: 0xffe2b8 } },
        cranes: [
          { x: cx + 5, z: cz - 3, ry: 0.5, ride: true },
          { x: cx - 6, z: cz + 4, ry: 2.7, ride: true },
        ],
        tag: 'shard',
      },
      {
        kit: s,
        y0: TOP - 30,
        y1: 310,
        life: life(2011.6, 2012.25),
        opts: { win: { bay: 2, floor: 4, mx: 0.03, my: 0.08, glass: 0xaabccc, glassK: 0.5, lit: 0.9, warm: 0xf2f6ff }, flood: 0xe8f0ff, floodK: 0.75 },
        beacons: [[cx, 310, cz]],
        tag: 'spire',
      },
    ],
  };
}

// ------------------------------------------------------------- The Gherkin

/** 30 St Mary Axe (Foster, 2003): a bulging round tower in a steel diagrid, its six dark light-wells spiralling up. */
export function gherkin(lite: boolean): ModelDef {
  const PROF: [number, number][] = [
    [0, 24.6], [16, 26.3], [32, 27.5], [50, 28.0], [66, 28.1], [85, 27.6], [100, 26.4], [115, 24.4], [130, 21.4], [145, 17.4], [157, 13.4], [167, 9.4], [173, 6],
  ];
  const r = (y: number) => lerpTable(PROF, y);
  const N = lite ? 30 : 54;
  const dy = lite ? 8.6 : 4.3;
  const ys: number[] = [];
  for (let y = 0; y < 173; y += dy) ys.push(y);
  ys.push(173);
  const k = new Kit();
  const TW = (200 * Math.PI) / 180 / 180; // radians of twist per metre (5 degrees a floor)
  const P = (i: number, j: number): V => {
    const y = ys[i], t = (j / N) * Math.PI * 2 + (i % 2) * (Math.PI / N);
    return [Math.cos(t) * r(y), y, Math.sin(t) * r(y)];
  };
  const shade = (i: number, j: number) => {
    const y = ys[i], t = (j / N) * Math.PI * 2 - y * TW;
    const band = (((6 * t) / (Math.PI * 2)) % 1 + 1) % 1;
    return band < 0.3 ? 0x34495a : (i + j) % 2 ? 0x9db3c1 : 0x8aa2b2;
  };
  for (let i = 0; i < ys.length - 1; i++)
    for (let j = 0; j < N; j++) {
      // Rows offset by half a bay make the diagrid's triangles.
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j), d = P(i + 1, j + 1);
      k.use('curtain', shade(i, j));
      if (i % 2 === 0) {
        k.tri(a, d, b);
        k.tri(a, c, d);
      } else {
        k.tri(a, c, b);
        k.tri(b, c, d);
      }
    }
  // The lens of the top-floor bar.
  k.use('lamp', 0x9fb6c4);
  k.lathe([[6, 173], [4.6, 177.2], [2.4, 179.4], [0, 180]], lite ? 12 : 20);
  return {
    id: 'gherkin',
    site: SITES.gherkin,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 180,
        life: life(2001.35, 2003.85),
        opts: { curtain: { bay: 2.3, floor: 4.15, mx: 0.07, my: 0.1, glass: 0x3e5668, glassK: 0.35, lit: 0.5, warm: 0xffe7c4 } },
        cranes: [{ x: 2, z: -1, ry: 0.9, ride: true }],
        beacons: [[0, 180.5, 0]],
        tag: 'gherkin',
      },
    ],
  };
}

// --------------------------------------------------------- One Canada Square

/** Cesar Pelli's stainless-steel tower at Canary Wharf (1991), its pyramid roof blinking. */
export function canadaSquare(lite: boolean): ModelDef {
  const k = new Kit();
  const SH = 198;
  k.use('curtain', 0xb7bcc1);
  k.box(0, 0, 0, 60, SH, 46);
  k.box(0, 0, 0, 46, SH, 60);
  if (!lite) {
    // The corner notches' extra steel.
    k.use('metal', 0xa6abb0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(sx * 23.4, 0, sz * 23.4, 1.2, SH, 1.2);
  }
  k.use('metal', 0xc4c9cd);
  k.box(0, SH, 0, 47, 3, 47);
  k.lathe([[31, SH + 3], [0, 235]], 4, { flat: true, rot: Math.PI / 4 });
  // The lobby.
  k.use('glass', 0x6c7781);
  k.box(0, 0, 0, 62, 9, 62);
  return {
    id: 'one-canada-square',
    site: SITES.canada,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 235,
        life: life(1988.45, 1990.95),
        opts: {
          curtain: { bay: 1.5, floor: 4.1, mx: 0.28, my: 0.36, glass: 0x45535f, glassK: 0.85, lit: 0.5, warm: 0xffe8c8 },
          glow: 0xe8eeff,
          glowK: 0.42,
        },
        beacons: [[0, 236, 0]],
        cranes: [
          { x: 8, z: 8, ry: 0.4, ride: true },
          { x: -10, z: -6, ry: 3.6, ride: true },
        ],
        tag: 'canada',
      },
    ],
  };
}

// -------------------------------------------------------------- The BT Tower

/** The Post Office Tower (1964): a concrete shaft, open aerial galleries, glazed equipment floors and the revolving restaurant. */
export function btTower(lite: boolean): ModelDef {
  const seg = lite ? 14 : 26;
  const k = new Kit();
  // The podium it rises from.
  k.use('glass', 0xa9a49a);
  k.box(0, 0, 6, 40, 20, 34);
  k.use('stone', 0xbdb8ad);
  k.lathe([flat(7.7, 0), flat(7.6, 22), flat(7.0, 104)], seg);
  // The lower aerial galleries round a slender core.
  k.lathe([flat(4.6, 104), flat(4.6, 128)], seg);
  k.use('metal', 0x9da2a6);
  for (const y of [105, 111, 117, 123]) k.lathe([flat(8.4, y), flat(8.4, y + 0.9)], seg);
  for (const y of [105.9, 111.9, 117.9, 123.9]) k.lathe([[8.4, y], [4.6, y + 0.01]], seg);
  // The glazed equipment floors.
  k.use('glass', 0xc9c6bd);
  k.lathe([flat(8.1, 128), flat(8.1, 148)], seg);
  k.use('stone', 0xbdb8ad);
  k.lathe([flat(8.3, 148), flat(8.3, 151.5)], seg);
  k.use('glass', 0xc9c6bd);
  k.lathe([flat(8.6, 151.5), flat(8.6, 166)], seg);
  k.use('metal', 0x9da2a6);
  for (const y of [155, 158.5, 162]) k.lathe([flat(9.4, y), flat(9.4, y + 0.6)], seg);
  // The top gallery and the mast.
  k.use('stone', 0xbdb8ad);
  k.lathe([flat(4.8, 166), flat(4.8, 177)], seg);
  k.use('metal', 0x9da2a6);
  k.lathe([flat(8.2, 170), flat(8.2, 170.8)], seg);
  k.lathe([[8.2, 170.8], [4.8, 170.81]], seg);
  k.lathe([[1.8, 177], [0.6, 189]], lite ? 6 : 10);
  // The horn aerials on the galleries (taken down in 2011).
  const h = new Kit();
  h.use('metal', 0x8f9498);
  const nh = lite ? 6 : 10;
  for (const y of [105.9, 111.9, 117.9, 123.9, 170.8])
    for (let i = 0; i < nh; i++) {
      const t = ((i + (y % 2) * 0.5) / nh) * Math.PI * 2;
      h.box(Math.cos(t) * 6.9, y, Math.sin(t) * 6.9, 2.4, 4.2, 2.4, -t);
    }
  return {
    id: 'bt-tower',
    site: SITES.btTower,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 189,
        life: life(1961.4, 1964.6),
        opts: { win: { bay: 2.2, floor: 3.4, mx: 0.12, my: 0.22, glass: 0x2e3a44, glassK: 0.85, lit: 0.62 }, flood: 0xdce6ff, floodK: 0.3 },
        beacons: [[0, 189.5, 0], [8.4, 171, 0], [-8.4, 171, 0], [0, 171, 8.4], [0, 171, -8.4]],
        cranes: [{ x: 9, z: 0, ry: 1, ride: true }],
        tag: 'bt',
      },
      { kit: h, y0: 100, y1: 176, life: life(1963.3, 1964.6, 2011.1, 2011.5), opts: {} },
    ],
  };
}

// ---------------------------------------------------------- The Walkie-Talkie

/** 20 Fenchurch Street (Viñoly, 2014): flaring out as it climbs, the Sky Garden under a glass roof on top. */
export function walkieTalkie(lite: boolean): ModelDef {
  const A = 29, FH = 155;
  const nf = lite ? 4 : 8;
  const ring = (y: number): V[] => {
    const b = 20.5 + 13.5 * Math.pow(y / FH, 1.8);
    const bulge = 2.5 + 2 * (y / FH);
    const pts: V[] = [];
    // North face (bulging), east side, south face, west side.
    for (let i = 0; i < nf; i++) {
      const s = -1 + (2 * i) / nf;
      pts.push([s * A, y, -(b + bulge * (1 - s * s))]);
    }
    pts.push([A, y, -b]);
    pts.push([A, y, b]);
    for (let i = 1; i <= nf; i++) {
      const s = 1 - (2 * i) / nf;
      pts.push([s * A, y, b + bulge * (1 - s * s)]);
    }
    pts.push([-A, y, b]);
    pts.push([-A, y, -b]);
    return pts;
  };
  const k = new Kit();
  k.use('curtain', 0xa8bbc8);
  const rows: V[][] = [];
  for (let y = 0; y < FH; y += lite ? 26 : 13) rows.push(ring(y));
  rows.push(ring(FH));
  loft(k, rows);
  // The Sky Garden's glass roof, stepping up to the north.
  const g = new Kit();
  g.use('glass', 0xc6d3da);
  const top = ring(FH);
  const crown = top.map(([x, , z]): V => [x * 0.97, FH + 3 + (lite ? 2 : 2.5) * (1 - z / 40), z * 0.95]);
  loft(g, [top, crown]);
  cap(g, crown);
  return {
    id: 'walkie-talkie',
    site: SITES.walkie,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: FH,
        life: life(2009.6, 2013.6),
        opts: { curtain: { bay: 3.0, floor: 3.9, mx: 0.1, my: 0.08, glass: 0x5d7283, glassK: 0.75, lit: 0.26, warm: 0xfff0d8 } },
        cranes: [
          { x: 6, z: 2, ry: 0.4, ride: true },
          { x: -8, z: -4, ry: 2.9, ride: true },
        ],
        tag: 'walkie',
      },
      {
        kit: g,
        y0: FH,
        y1: 162,
        life: life(2013.6, 2014.3),
        opts: { win: { bay: 3, floor: 3, mx: 0.05, my: 0.05, glass: 0x9fb4c0, glassK: 0.5, lit: 0.95, warm: 0xfff0d4 }, flood: 0xfff0d6, floodK: 0.6 },
        beacons: [[0, 162, -30]],
      },
    ],
  };
}

// ------------------------------------------------------- The Cheesegrater

/** The Leadenhall Building (Rogers, 2014): a wedge leaning back from St Paul's, its steel megaframe on show, the lift core on the north. */
export function leadenhall(lite: boolean): ModelDef {
  const W = 24, NF = -20, TOP = 224.5, OPEN = 28;
  const zs = (y: number) => 27 - 0.176 * y;
  const k = new Kit();
  // Office floors over the seven-storey open galleria.
  k.use('curtain', 0xb1c0ca);
  const ringAt = (y: number): V[] => [[-W, y, NF], [W, y, NF], [W, y, zs(y)], [-W, y, zs(y)]];
  loft(k, [ringAt(OPEN), ringAt(TOP - 4)], true);
  k.use('glass', 0x8d9aa3);
  k.box(0, 0, 4, 2 * W - 12, OPEN, 30);
  // The north core: dark steel, yellow lifts.
  k.use('paint', 0x4d5257);
  k.block(-W, 0, -28, W, TOP + 5, NF);
  k.use('paint', 0xe7b52a);
  for (const x of lite ? [-12, 0, 12] : [-16, -10, -4, 4, 10, 16]) k.block(x - 1.6, 4, -28.6, x + 1.6, TOP, -28);
  k.use('paint', 0xc9572b);
  k.block(-W - 0.6, 0, -27, -W, TOP, -21);
  k.block(W, 0, -27, W + 0.6, TOP, -21);
  // The megaframe: 28 m storeys of white steel triangles on the east, west and sloped south faces.
  k.use('paint', 0xe5e5e0);
  const lv: number[] = [];
  for (let y = 0; y <= TOP - 4; y += 28) lv.push(y);
  for (const sx of [-1, 1]) {
    const x = sx * (W + 0.8);
    for (let i = 0; i < lv.length - 1; i++) {
      const y0 = lv[i], y1 = lv[i + 1];
      k.strut([x, y0, NF], [x, y1, NF], 1.6);
      k.strut([x, y0, zs(y0) + 0.8], [x, y1, zs(y1) + 0.8], 1.6);
      k.strut([x, y0, NF], [x, y1, zs(y1) + 0.8], 1.3);
      k.strut([x, y1, NF], [x, y1, zs(y1) + 0.8], 1.1);
    }
  }
  for (let i = 0; i < lv.length - 1; i++) {
    const y0 = lv[i], y1 = lv[i + 1];
    const n = lite ? 2 : 4;
    for (let j = 0; j < n; j++) {
      const xa = -W + (2 * W * j) / n, xb = -W + (2 * W * (j + 1)) / n;
      const za = zs(y0) + 0.9, zb = zs(y1) + 0.9;
      if (j % 2 === 0) k.strut([xa, y0, za], [xb, y1, zb], 1.2);
      else k.strut([xa, y1, zb], [xb, y0, za], 1.2);
    }
    k.strut([-W, y1, zs(y1) + 0.9], [W, y1, zs(y1) + 0.9], 1.1);
  }
  return {
    id: 'leadenhall',
    site: SITES.leadenhall,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: TOP + 5,
        life: life(2011.0, 2014.3),
        opts: { curtain: { bay: 1.5, floor: 3.9, mx: 0.06, my: 0.1, glass: 0x6d8394, glassK: 0.7, lit: 0.4, warm: 0xfff0d8 }, glow: 0xf4f1e8, glowK: 0.12 },
        beacons: [[0, TOP + 5.5, -24]],
        cranes: [{ x: 0, z: -24, ry: 0.3, ride: true }],
        tag: 'leadenhall',
      },
    ],
  };
}

// ------------------------------------------------------------- Centre Point

/** Centre Point (Seifert, 1966): 34 floors of honeycombed precast concrete on a lens-shaped plan. */
export function centrePoint(lite: boolean): ModelDef {
  const n = lite ? 5 : 10;
  const plan = (y: number, grow = 0): V[] => {
    const pts: V[] = [];
    for (let i = 0; i <= n; i++) {
      const z = -21 + (42 * i) / n;
      pts.push([6.5 + grow + 2 * (1 - (z / 21) ** 2), y, z]);
    }
    for (let i = n; i >= 0; i--) {
      const z = -21 + (42 * i) / n;
      pts.push([-(6.5 + grow + 2 * (1 - (z / 21) ** 2)), y, z]);
    }
    return pts;
  };
  const k = new Kit();
  k.use('glass', 0xcdc5b3);
  loft(k, [plan(6.5), plan(112)], true);
  k.use('glass', 0x6d6a62);
  loft(k, [plan(0, -2), plan(6.5, -2)]);
  k.use('stone', 0xbdb5a2);
  k.box(0, 112, 0, 10, 5, 28);
  return {
    id: 'centre-point',
    site: SITES.centrePoint,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 117,
        life: life(1963.4, 1966.3),
        opts: { win: { bay: 1.35, floor: 3.25, mx: 0.27, my: 0.33, glass: 0x2a3036, glassK: 0.9, lit: 0.62 }, flood: 0xfff1dc, floodK: 0.14 },
        cranes: [{ x: 0, z: 4, ry: 0.6, ride: true }],
        beacons: [[0, 117.5, 0]],
      },
    ],
  };
}

// ---------------------------------------------------------------- Lloyd's

/** Lloyd's building (Rogers, 1986): the offices round a barrel-vaulted atrium, the stairs, lifts and ducts outside in steel towers, blue cranes on top. */
export function lloyds(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 8 : 14;
  k.use('curtain', 0xc2c7cb);
  k.block(-22, 0, -30, 22, 58, 30);
  k.block(-16, 58, -24, 16, 72, 24);
  // The atrium's glass barrel vault.
  k.use('glass', 0xc8d2d8);
  const rows: V[][] = [];
  for (let i = 0; i <= (lite ? 6 : 12); i++) {
    const t = Math.PI * (i / (lite ? 6 : 12));
    rows.push([[-14 * Math.cos(t), 72 + 14 * Math.sin(t), -22], [-14 * Math.cos(t), 72 + 14 * Math.sin(t), 22]]);
  }
  for (let i = 0; i < rows.length - 1; i++) k.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
  // The six satellite towers.
  const towers: [number, number, number][] = [[-29, -35, 92], [29, -35, 78], [-31, 8, 84], [31, 12, 95], [-24, 37, 66], [26, 38, 72]];
  for (const [x, z, h] of towers) {
    k.use('metal', 0xccd1d5);
    k.lathe([[5.2, 0], [5.2, h]], seg, { cx: x, cz: z, flat: true });
    // The stacked lavatory pods and the ducts.
    k.use('metal', 0xb3b9be);
    for (let y = 8; y < h - 8; y += lite ? 14 : 7) k.box(x * 0.86, y, z * 0.86, 4, 4.5, 4);
    k.strut([x * 1.12, 0, z * 0.9], [x * 1.12, h + 4, z * 0.9], 1.6);
    // A blue gantry crane on top.
    k.use('paint', 0x2a68b0);
    k.box(x, h, z, 9, 1.4, 2.2);
    k.box(x - 3.6, h + 1.4, z, 1.4, 3.6, 1.4);
  }
  return {
    id: 'lloyds',
    site: SITES.lloyds,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 97,
        life: life(1979.0, 1986.4),
        opts: { curtain: { bay: 1.8, floor: 4.0, mx: 0.2, my: 0.3, glass: 0x56666f, glassK: 0.7, lit: 0.7 }, glow: 0x7fa8ff, glowK: 0.28, flood: 0xb9d0ff, floodK: 0.12 },
        cranes: [{ x: 0, z: 0, ry: 1.2, ride: true }],
      },
    ],
  };
}

// --------------------------------------------------------------- City Hall

/** City Hall (Foster, 2002): a glass bulb of ten storeys leaning back to the south, by Tower Bridge. */
export function cityHall(lite: boolean): ModelDef {
  const PROF: [number, number][] = [[0, 13.5], [6, 19], [12, 22], [18, 22.5], [24, 21.5], [30, 18.5], [36, 14], [41, 8.5], [44, 3.5], [45, 0.2]];
  const n = lite ? 18 : 32;
  const rows: V[][] = PROF.map(([y, r]) => {
    const row: V[] = [];
    for (let j = 0; j <= n; j++) {
      const t = (j / n) * Math.PI * 2;
      row.push([Math.cos(t) * r, y, 0.3 * y + Math.sin(t) * r * 1.06]);
    }
    return row;
  });
  const k = new Kit();
  k.use('curtain', 0x93a7b4);
  k.grid(rows);
  return {
    id: 'city-hall',
    site: SITES.cityHall,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 45,
        life: life(2000.1, 2002.4),
        opts: { curtain: { bay: 1.7, floor: 3.9, mx: 0.07, my: 0.14, glass: 0x50677a, glassK: 0.75, lit: 0.62 } },
        cranes: [{ x: -26, z: 4, ry: 0.5 }],
      },
    ],
  };
}

// ------------------------------------------------- Crystal Palace transmitter

/** The BBC's Crystal Palace mast (1950, 219 m): a square steel lattice on the ridge where the Crystal Palace stood. */
export function crystalMast(lite: boolean): ModelDef {
  const HW: [number, number][] = [[0, 17], [30, 11.5], [80, 6.4], [130, 3.6], [170, 2.3], [200, 1.4], [212, 1]];
  const hw = (y: number) => lerpTable(HW, y);
  const corner = (j: number, y: number): V => {
    const h = hw(y);
    return [(j === 0 || j === 3 ? -1 : 1) * h, y, (j < 2 ? -1 : 1) * h];
  };
  const k = new Kit();
  k.use('metal', 0x9ba1a5);
  const lv: number[] = [];
  for (let y = 0; y < 212; ) {
    lv.push(y);
    y += Math.max(lite ? 12 : 6, Math.min(14, hw(y) * 1.1));
  }
  lv.push(212);
  for (let i = 0; i < lv.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const a0 = corner(j, lv[i]), a1 = corner(j, lv[i + 1]), b0 = corner((j + 1) % 4, lv[i]), b1 = corner((j + 1) % 4, lv[i + 1]);
      k.strut(a0, a1, 0.5 + hw(lv[i]) * 0.05);
      k.strut(a0, b1, 0.3);
      if (!lite) k.strut(b0, a1, 0.3);
      k.strut(a1, b1, 0.3);
    }
  k.lathe([[0.8, 212], [0.35, 219]], 6);
  k.use('matte', 0xa8a49a);
  k.box(0, 0, 0, 14, 4, 10);
  return {
    id: 'crystal-palace-mast',
    site: SITES.crystalMast,
    parts: [
      {
        kit: k,
        y0: 0,
        y1: 219,
        life: life(1949.55, 1950.85),
        beacons: [[0, 219.5, 0], ...[0, 1, 2, 3].map((j) => corner(j, 150)), ...[0, 1, 2, 3].map((j) => corner(j, 80))],
      },
    ],
  };
}

