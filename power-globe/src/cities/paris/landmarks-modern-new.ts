import { Matrix4 } from 'three';

import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { chamfer, frustum, life, superRing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * Paris since 2000: the Musée du quai Branly (Jean Nouvel, 2006), the
 * Fondation Louis Vuitton's glass sails (Frank Gehry, 2014), the
 * Philharmonie de Paris (Nouvel, 2015), the Tribunal de Paris (Renzo Piano,
 * 2018, 160 m), La Seine Musicale on the Île Seguin (2017), the Olympic
 * Aquatics Centre at Saint-Denis (2024) and the Tour Triangle (Herzog & de
 * Meuron, 180 m, finishing in 2026).
 */

const FLOOD = 0xffe2b0;

// --------------------------------------------------------- quai Branly

/** The Musée du quai Branly (2002-2006): a long curved gallery on stilts, its coloured boxes on the river side (-z), the green wall, the glass screen on the quay. */
export function branly(lite: boolean): ModelDef {
  const k = new Kit();
  const n = lite ? 8 : 16;
  const zc = (x: number) => -8 + 0.0016 * x * x;
  for (let i = 0; i < n; i++) {
    const x0 = -105 + (210 * i) / n, x1 = -105 + (210 * (i + 1)) / n;
    const xm = (x0 + x1) / 2;
    k.use('glass', 0x8c4a33);
    k.box(xm, 10, zc(xm), x1 - x0 + 0.5, 15, 30, -Math.atan(0.0032 * xm));
    k.use('roof', 0x5f6a4a);
    k.box(xm, 25, zc(xm), x1 - x0 + 0.5, 1, 31, -Math.atan(0.0032 * xm));
  }
  // The stilts.
  k.use('stone', 0x4a4a46);
  for (let x = -100; x <= 100; x += lite ? 25 : 12.5) for (const dz of [-10, 10]) k.lathe([[0.7, 0], [0.7, 10]], 6, { cx: x, cz: zc(x) + dz, flat: true });
  // The coloured boxes on the north front.
  const BOX = [0xc8402f, 0xd5902d, 0x7a3b25, 0xe0b44a, 0x9c2e2a, 0x6d4a2f];
  for (let i = 0; i < (lite ? 12 : 26); i++) {
    const x = -96 + (192 * i) / (lite ? 11 : 25);
    k.use('paint', BOX[i % BOX.length]);
    k.box(x, 12 + (i % 3) * 3, zc(x) - 17.5, 6 + (i % 2) * 3, 6 + (i % 3) * 2, 6);
  }
  // The administration building and its green wall (Patrick Blanc), and the glass screen along the quay.
  k.use('glass', 0xd6d0c4);
  k.block(-125, 0, -60, -100, 22, -10);
  k.use('matte', 0x46703a);
  k.block(-125.4, 0, -60.4, -99.6, 22, -59.6);
  k.use('curtain', 0x9fb3ad);
  k.block(-120, 0, -66, 110, 12, -65.4);
  return {
    id: 'quai-branly',
    site: SITES.branly,
    parts: [
      {
        kit: k,
        opts: { flood: FLOOD, floodK: 0.1, win: { bay: 3, floor: 3, mx: 0.35, my: 0.35, glass: 0x2a2620, glassK: 0.6, lit: 0.4 }, curtain: { bay: 3, floor: 12, mx: 0.02, my: 0.02, glass: 0x9fb3ad, glassK: 0.4, lit: 0 } },
        y0: 0,
        y1: 27,
        life: life(2002.3, 2006.45),
        cranes: [
          { x: -50, z: 10, ry: 0.5, ride: false },
          { x: 50, z: 10, ry: 3.4, ride: false },
        ],
      },
    ],
  };
}

// ----------------------------------------------------- Louis Vuitton

/** The Fondation Louis Vuitton (2008-2014): white "icebergs" under twelve curved glass sails, in the Bois de Boulogne. */
export function vuitton(lite: boolean): ModelDef {
  const k = new Kit();
  // The icebergs: the galleries' white blocks.
  k.use('stone', 0xf0efe8);
  for (const [x, z, sx, sz, h] of [[-40, 0, 36, 30, 18], [-8, -6, 30, 34, 26], [22, 4, 34, 28, 22], [48, -4, 22, 24, 14], [6, 18, 28, 14, 34]] as [number, number, number, number, number][])
    k.box(x, 0, z, sx, h, sz);
  // The sails: curved glass sheets, each leaning out on its own.
  const sails: [number, number, number, number, number, number][] = [
    [-50, -14, 40, 22, 0.4, 0.6], [-20, -22, 44, 30, -0.2, 0.7], [14, -20, 40, 28, 0.3, 0.6], [44, -16, 30, 22, -0.4, 0.5],
    [-46, 14, 36, 24, 2.8, 0.5], [-10, 22, 44, 40, 3.3, 0.6], [26, 22, 40, 32, 2.9, 0.6], [52, 12, 26, 20, 3.6, 0.5],
    [-62, 0, 26, 20, 1.6, 0.6], [62, 0, 22, 18, -1.6, 0.6], [0, 0, 30, 46, 1.0, 0.3], [30, -4, 26, 38, 5.2, 0.4],
  ];
  const nu = lite ? 3 : 6;
  k.use('curtain', 0xd6e0e2);
  for (const [cx, cz, w, h, ry, lean] of sails) {
    k.at(new Matrix4().makeTranslation(cx, 0, cz).multiply(new Matrix4().makeRotationY(ry)));
    const rows: V[][] = [];
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const row: V[] = [];
      for (let j = 0; j <= nu; j++) {
        const v = j / nu;
        const y = 4 + v * h;
        row.push([u * w * 0.5, y, -lean * 12 * Math.sin(v * Math.PI * 0.8) - 4 * (1 - u * u) * v]);
      }
      rows.push(row);
    }
    k.grid(rows);
  }
  k.at(null);
  return {
    id: 'vuitton',
    site: SITES.vuitton,
    parts: [
      {
        kit: k,
        opts: { flood: 0xf4f8ff, floodK: 0.2, curtain: { bay: 3, floor: 1.5, mx: 0.03, my: 0.03, glass: 0xc6d4d8, glassK: 0.5, lit: 0.6, warm: 0xfff4e0 } },
        y0: 0,
        y1: 50,
        life: life(2008.2, 2014.75),
        cranes: [
          { x: -20, z: 0, ry: 0.6, ride: false },
          { x: 30, z: 0, ry: 3.5, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------- Philharmonie

/** The Philharmonie de Paris (2010-2015): a hill of grey aluminium "birds" with a ramp to a belvedere and a tilted blade on top; x runs N-S along the Périphérique. */
export function philharmonie(lite: boolean): ModelDef {
  const k = new Kit();
  void lite;
  // The mass: sloped faces in a mosaic of three greys.
  const bot = chamfer(0, 0, 160, 96, 14), top = chamfer(-6, 4, 112, 60, 10);
  const G = [0x8d9196, 0x6f7479, 0xadb1b5];
  for (let i = 0; i < bot.length; i++) {
    const j = (i + 1) % bot.length;
    k.use('metal', G[i % 3]);
    k.quad([bot[i][0], 0, bot[i][1]], [bot[j][0], 0, bot[j][1]], [top[j][0], 37, top[j][1]], [top[i][0], 37, top[i][1]]);
  }
  k.use('roof', 0x9aa0a4);
  frustum(k, top, 37, top, 37.4, true);
  // The blade: a tilted slab whose top reaches 52 m, and the belvedere under it.
  k.use('paint', 0xb9bec2);
  k.at(new Matrix4().makeTranslation(-10, 40, 6).multiply(new Matrix4().makeRotationZ(0.12)));
  k.box(0, 0, 0, 92, 4, 46);
  k.at(null);
  k.use('glass', 0xc0c6ca);
  k.box(-10, 37.4, 6, 50, 5, 30);
  return {
    id: 'philharmonie',
    site: SITES.philharmonie,
    parts: [
      {
        kit: k,
        opts: { flood: 0xdfe8ff, floodK: 0.14, glow: 0xdfe8ff, glowK: 0.18, win: { bay: 3, floor: 3, mx: 0.1, my: 0.1, glass: 0x3a4650, glassK: 0.8, lit: 0.8 } },
        y0: 0,
        y1: 52,
        life: life(2010.3, 2014.9),
        cranes: [
          { x: -30, z: 0, ry: 0.5, ride: false },
          { x: 40, z: 0, ry: 3.6, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------------- Tribunal

/** The Tribunal de Paris (Renzo Piano, 2013-2017): three glass blocks stepping back over a 38 m base, 160 m in all, with trees on the terraces. */
export function tribunal(lite: boolean): ModelDef {
  const k = new Kit();
  const blocks: [number, number, number, number, number][] = [
    [0, 0, 150, 72, 38],
    [-6, 0, 118, 58, 38 + 37],
    [-10, 0, 92, 50, 75 + 37],
    [-14, 0, 70, 44, 112 + 48],
  ];
  for (let i = 0; i < blocks.length; i++) {
    const [cx, cz, sx, sz, top] = blocks[i];
    const y0 = i === 0 ? 0 : blocks[i - 1][4];
    k.use('curtain', 0xdde6ea);
    k.box(cx, y0, cz, sx, top - y0 - 1, sz);
    k.use('roof', 0x9aa2a4);
    k.box(cx, top - 1, cz, sx + 0.4, 1, sz + 0.4);
    // The terraces' trees.
    if (i > 0 && !lite) {
      const [px, , psx] = blocks[i - 1];
      k.use('matte', 0x4d6f3c);
      for (let t = 0; t < 6; t++) k.lathe([[2.2, y0], [1.4, y0 + 5], [0.1, y0 + 7]], 6, { cx: px + psx / 2 - 6 - t * 2.4, cz: -sz / 2 + t * (sz / 5) });
    }
  }
  k.use('metal', 0xd6dadc);
  k.box(-14, 160, 0, 60, 4, 30);
  return {
    id: 'tribunal',
    site: SITES.tribunal,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.5, floor: 3.6, mx: 0.05, my: 0.1, glass: 0x9aabb3, glassK: 0.6, lit: 0.65, warm: 0xf8f4ea } },
        y0: 0,
        y1: 164,
        life: life(2013.55, 2017.6),
        beacons: [[16, 164.4, 0], [-44, 164.4, 0]],
        cranes: [
          { x: -14, z: -5, ry: 0.4, ride: true },
          { x: -10, z: 12, ry: 3.6, ride: true },
        ],
        tag: 'tribunal',
      },
    ],
  };
}

// ---------------------------------------------------------- Seine Musicale

/** La Seine Musicale (Shigeru Ban and Jean de Gastines, 2014-2017): the woven egg of its auditorium under a solar sail, at the Île Seguin's downstream tip (-x). */
export function seineMusicale(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('glass', 0xd9d4c8);
  k.block(-115, 0, -38, 150, 13, 38);
  k.use('matte', 0x6e8a4c);
  k.block(-112, 13, -36, 147, 13.6, 36);
  // The egg: a timber lattice over glass.
  const EX = -128;
  k.use('curtain', 0xb08a5a);
  const prof: [number, number][] = [];
  for (let i = 0; i <= (lite ? 8 : 14); i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / (lite ? 8 : 14);
    prof.push([Math.max(0.3, Math.cos(a) * 34), 20 + Math.sin(a) * 20]);
  }
  k.latheSmooth(prof, lite ? 18 : 32, EX, 0, 1, 1.15);
  // The solar sail, curving round the egg's south side.
  k.use('curtain', 0x2b3a58);
  const rows: V[][] = [];
  const nu = lite ? 6 : 12;
  for (let i = 0; i <= nu; i++) {
    const t = -0.2 + (Math.PI * 1.05 * i) / nu;
    const row: V[] = [];
    for (let j = 0; j <= 4; j++) {
      const y = 2 + j * 10.5;
      const r = 46 - j * 2;
      row.push([EX + Math.cos(t) * r, y, Math.sin(t) * r * 1.1]);
    }
    rows.push(row);
  }
  k.grid(rows);
  return {
    id: 'seine-musicale',
    site: SITES.seineMusicale,
    parts: [
      {
        kit: k,
        opts: { flood: 0xffe2b0, floodK: 0.12, curtain: { bay: 2.4, floor: 2.4, mx: 0.18, my: 0.18, glass: 0x3a3226, glassK: 0.6, lit: 0.85, warm: 0xffd8a0 } },
        y0: 0,
        y1: 46,
        life: life(2014.3, 2017.3),
        cranes: [
          { x: -120, z: 0, ry: 0.5, ride: false },
          { x: 40, z: 0, ry: 3.4, ride: false },
        ],
      },
    ],
  };
}

// --------------------------------------------------------- Aquatics Centre

/** The Olympic Aquatics Centre (2021-2024): a concave timber roof over glass walls, beside the Stade de France. */
export function aquatics(lite: boolean): ModelDef {
  const k = new Kit();
  const n = lite ? 6 : 12;
  const rows: V[][] = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1;
    const row: V[] = [];
    for (let j = 0; j <= n; j++) {
      const v = (j / n) * 2 - 1;
      row.push([u * 56, 26 - 8 * (1 - u * u) + 3 * v, v * 52]);
    }
    rows.push(row);
  }
  k.use('roof', 0xb38a5c);
  k.grid(rows);
  k.use('curtain', 0xa8b8bc);
  const ring = superRing(55, 51, 8, lite ? 16 : 32);
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const h = (x: number, z: number) => 26 - 8 * (1 - (x / 56) ** 2) + 3 * (z / 52) - 0.4;
    k.quad([x0, 0, z0], [x1, 0, z1], [x1, h(x1, z1), z1], [x0, h(x0, z0), z0]);
  }
  return {
    id: 'aquatics',
    site: SITES.aquatics,
    parts: [
      {
        kit: k,
        opts: { flood: 0xfff0d8, floodK: 0.15, curtain: { bay: 3, floor: 6, mx: 0.04, my: 0.04, glass: 0x41535c, glassK: 0.7, lit: 0.95, warm: 0xe8f2ff } },
        y0: 0,
        y1: 30,
        life: life(2021.7, 2023.95),
        cranes: [{ x: 0, z: 0, ry: 0.8, ride: false }],
      },
    ],
  };
}

// ------------------------------------------------------------ Tour Triangle

/** The Tour Triangle (Herzog & de Meuron, 2021-2026): a glass wedge 180 m high on the Parc des Expositions, its long sides leaning in to a ridge. */
export function triangle(lite: boolean): ModelDef {
  const k = new Kit();
  void lite;
  k.use('curtain', 0xbccad2);
  const bot = chamfer(0, 0, 200, 36, 2);
  const top = chamfer(0, 0, 22, 18, 1);
  frustum(k, bot, 0, top, 180, true);
  return {
    id: 'triangle',
    site: SITES.triangle,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 2.8, floor: 4.1, mx: 0.05, my: 0.08, glass: 0x667a86, glassK: 0.85, lit: 0.6, warm: 0xfff2dc } },
        y0: 0,
        y1: 180,
        life: life(2021.6, 2026.4),
        beacons: [[0, 180.4, 0], [-10, 180.4, 0], [10, 180.4, 0]],
        cranes: [
          { x: -25, z: 0, ry: 0.5, ride: true },
          { x: 25, z: 0, ry: 3.4, ride: true },
        ],
        tag: 'triangle',
      },
    ],
  };
}
