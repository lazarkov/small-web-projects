import { BoxGeometry, BufferGeometry, Matrix4 } from 'three';

import { Kit } from './transport-build';

/**
 * The vehicles, modelled in metres and scaled to scene units (10 m): rail
 * cars and shinkansen noses (unit-sized, stretched per car), a Meiji steam
 * locomotive, the ships of each age from Edo cargo junks to container ships,
 * Perry's black ships, aircraft. Each points along +x, y up.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);

/** A car body ring (z, y) on a unit car: flat sides, a rounded roof. */
const CAR_RING: [number, number][] = [
  [0.5, 0.13], [0.5, 0.8], [0.45, 0.93], [0.3, 1.0], [-0.3, 1.0], [-0.45, 0.93], [-0.5, 0.8], [-0.5, 0.13],
];

/** A unit rail car: x -0.5..0.5, y 0..1, z -0.5..0.5 (bogies below y 0.13). */
export function carGeometry(): BufferGeometry {
  return new Kit()
    .loft([-0.5, 0.5], [CAR_RING, CAR_RING], 0xffffff)
    .box(-0.3, 0.07, 0, 0.18, 0.13, 0.8, 0x222222)
    .box(0.3, 0.07, 0, 0.18, 0.13, 0.8, 0x222222)
    .build();
}

/** A shinkansen end car, nose toward +x: 'zero' (the 1964 bullet nose) or 'n700' (the long flat beak). */
export function noseGeometry(kind: 'zero' | 'n700'): BufferGeometry {
  const start = kind === 'zero' ? 0.05 : -0.2;
  const ts = [0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 1];
  const xs = [-0.5, ...ts.map((t) => start + (0.5 - start) * t)];
  const rings = [CAR_RING, ...ts.map((t) => {
    const w = kind === 'zero' ? Math.max(0.06, Math.sqrt(Math.max(0, 1 - t ** 2.4))) : Math.max(0.06, Math.sqrt(Math.max(0, 1 - t ** 3.2)));
    const top = kind === 'zero' ? 0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - t ** 1.8)) : 0.3 + 0.7 * Math.max(0, 1 - t) ** 0.9 * (t < 0.35 ? 1 : 1 - (t - 0.35) * 0.55);
    const bot = 0.13 + (kind === 'zero' ? 0.14 : 0.08) * t * t;
    return CAR_RING.map(([z, y]) => [z * w, bot + ((y - 0.13) / 0.87) * (top - bot)] as [number, number]);
  })];
  return new Kit()
    .loft(xs, rings, 0xffffff)
    .box(-0.3, 0.07, 0, 0.18, 0.13, 0.8, 0x222222)
    .box(0.15, 0.07, 0, 0.18, 0.13, 0.8, 0x222222)
    .build();
}

/** A Meiji tank-and-tender steam locomotive, ~10 m with its tender; the chimney top at CHIMNEY. */
export const CHIMNEY: [number, number, number] = [0.33, 0.44, 0];
export function locoGeometry(): BufferGeometry {
  const k = new Kit();
  const black = 0x161616;
  const green = 0x1f3328;
  k.box(0.2, 1.05, 0, 7.4, 0.4, 2.0, black) // frame
    .cyl(1.1, 2.05, 0, 0.68, 4.4, 'x', green, 14) // boiler
    .cyl(3.4, 2.05, 0, 0.72, 0.6, 'x', black, 14) // smokebox
    .cyl(3.3, 3.45, 0, 0.22, 2.2, 'y', black, 10) // chimney
    .cyl(3.3, 4.6, 0, 0.36, 0.4, 'y', black, 10, 0, 0.28)
    .cyl(1.2, 2.85, 0, 0.32, 0.55, 'y', 0xb08a3a, 10) // dome (brass)
    .box(-1.9, 2.4, 0, 1.6, 2.4, 2.2, green) // cab
    .box(-1.9, 3.68, 0, 2.0, 0.14, 2.4, black)
    .box(-1.9, 2.75, 0, 1.7, 0.6, 2.3, 0x2a2a2a, 1) // cab windows
    .box(3.75, 1.05, 0, 0.2, 0.5, 2.3, 0x8a1a12); // buffer beam
  for (const z of [-0.95, 0.95]) {
    k.cyl(0.4, 0.75, z, 0.72, 0.16, 'z', 0x2b0f0c, 14).cyl(-1.1, 0.75, z, 0.72, 0.16, 'z', 0x2b0f0c, 14).cyl(2.6, 0.48, z, 0.46, 0.16, 'z', black, 12);
  }
  // Tender.
  k.box(-4.6, 1.75, 0, 3.4, 1.7, 2.2, green).box(-4.6, 2.65, 0, 3.0, 0.2, 1.9, 0x0b0b0b).box(-4.6, 0.6, 0, 3.0, 0.5, 1.8, black);
  return k.transform(M).build();
}

// --- Ships --------------------------------------------------------------------

/** A hull lofted from stern (-x) to bow (+x): sections [x, half beam, deck height], keel at -draft. */
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number): void {
  const xs = secs.map((s) => s[0]);
  const rings = secs.map(([, w, top]) => [
    [w, top], [w * 0.94, 0.2], [w * 0.55, -draft], [-w * 0.55, -draft], [-w * 0.94, 0.2], [-w, top],
  ] as [number, number][]);
  k.loft(xs, rings, color);
}

export type ShipType = 'kaisen' | 'wasen' | 'yakata' | 'steamer' | 'frigate' | 'sloop' | 'cargo' | 'container' | 'ferry' | 'waterbus';

/** Each ship type: its model, and where smoke leaves it (scene units, local), if anywhere. */
export function shipGeometry(type: ShipType): { geo: BufferGeometry; length: number; funnels: [number, number, number][] } {
  const k = new Kit();
  let funnels: [number, number, number][] = [];
  let length = 1;
  switch (type) {
    case 'kaisen': {
      // Higaki-kaisen / benzaisen: a broad wooden hull, one great square cotton sail.
      length = 3;
      hull(k, [[-14, 2.8, 3.4], [-10, 3.6, 2.4], [0, 4.0, 2.0], [8, 3.4, 2.2], [12.5, 2.0, 2.8], [15, 0.3, 3.8]], 1.6, 0x5e4128);
      k.cyl(1, 13, 0, 0.32, 22, 'y', 0x4a3420, 8)
        .box(1.7, 13.5, 0, 0.18, 16, 15, 0xe9e2cf)
        .cyl(1.6, 21.8, 0, 0.22, 16, 'z', 0x4a3420, 6)
        .box(-11.5, 3.6, 0, 5, 2, 6, 0x6b4a2e)
        .box(-13.5, 4.6, 0, 0.5, 0.6, 0.5, 0xffc070, 1);
      break;
    }
    case 'wasen': {
      length = 0.9;
      hull(k, [[-4, 0.8, 0.6], [0, 1.1, 0.5], [3, 0.8, 0.55], [4.6, 0.1, 0.9]], 0.35, 0x6e5235);
      k.box(-3, 1.3, 0, 0.5, 1.5, 0.5, 0x2c3550).cyl(-3.4, 1.8, 0.4, 0.06, 4.5, 'y', 0x6e5235, 5);
      break;
    }
    case 'yakata': {
      // Yakatabune: a roofed pleasure boat, paper walls and red lanterns aglow at night.
      length = 1.6;
      hull(k, [[-8, 1.9, 0.8], [0, 2.1, 0.7], [6, 1.8, 0.8], [8.4, 0.2, 1.3]], 0.6, 0x5a3e26);
      k.box(0, 1.8, 0, 11, 2.0, 3.6, 0xe6dcc2, 0.8)
        .box(0, 3.0, 0, 12.4, 0.4, 4.4, 0x3a3532)
        .box(0, 3.35, 0, 10, 0.3, 3, 0x3a3532);
      for (let x = -5; x <= 5; x += 2.5) k.box(x, 2.6, 2.25, 0.4, 0.55, 0.4, 0xd23a22, 1).box(x, 2.6, -2.25, 0.4, 0.55, 0.4, 0xd23a22, 1);
      break;
    }
    case 'steamer': {
      length = 6;
      hull(k, [[-30, 4.2, 4.2], [-20, 4.6, 3.8], [0, 4.8, 3.6], [18, 4.2, 3.8], [27, 2.0, 4.4], [31, 0.3, 5]], 3, 0x18191b);
      k.box(-2, 5.6, 0, 18, 2.4, 7, 0xe8e5dc).box(-2, 5.8, 0, 18.4, 0.8, 7.3, 0x2c2c2c, 1)
        .cyl(1, 11, 0, 1.25, 8, 'y', 0x1c1c1c, 12).cyl(1, 14.4, 0, 1.3, 0.8, 'y', 0xa83a22, 12)
        .cyl(17, 13, 0, 0.25, 19, 'y', 0x3a2a1c, 6).cyl(-18, 12, 0, 0.25, 17, 'y', 0x3a2a1c, 6)
        .box(-27, 5, 0, 0.5, 0.5, 0.5, 0xffd090, 1);
      funnels = [[0.1, 1.5, 0]];
      break;
    }
    case 'frigate': {
      // A paddle steam frigate of Perry's squadron (Susquehanna / Mississippi).
      length = 7.8;
      hull(k, [[-38, 5.6, 6.2], [-28, 6.4, 5.6], [0, 6.8, 5.4], [26, 6.0, 5.6], [34, 3.0, 6.2], [39.5, 0.3, 7]], 5, 0x121212);
      k.cyl(0, 3.6, 7.6, 5.2, 2.6, 'z', 0x141414, 18).cyl(0, 3.6, -7.6, 5.2, 2.6, 'z', 0x141414, 18)
        .box(0, 6.1, 0, 12, 1.2, 15.6, 0x1a1a1a)
        .cyl(3, 14, 0, 1.5, 16, 'y', 0x111111, 12)
        .box(36, 6.6, 0, 9, 0.5, 0.5, 0x3a2a1e, 0, 0, 0.25);
      for (const [x, h] of [[24, 38], [-8, 40], [-26, 32]] as [number, number][]) {
        k.cyl(x, 5 + h / 2, 0, 0.42, h, 'y', 0x3a2a1e, 6);
        for (const [y, w] of [[h * 0.5, 20], [h * 0.75, 15], [h * 0.95, 9]] as [number, number][]) {
          k.cyl(x, 5 + y, 0, 0.22, w, 'z', 0x3a2a1e, 5).cyl(x + 0.3, 5 + y - 0.35, 0, 0.45, w * 0.85, 'z', 0xd6cfba, 6);
        }
      }
      k.box(-37, 7, 0, 0.6, 0.6, 0.6, 0xffc070, 1);
      funnels = [[0.3, 2.2, 0]];
      break;
    }
    case 'sloop': {
      // A sailing sloop-of-war (Plymouth / Saratoga), sails set.
      length = 4.7;
      hull(k, [[-22, 4.6, 5.4], [-14, 5.2, 4.8], [0, 5.4, 4.6], [14, 4.6, 4.8], [20, 2.4, 5.4], [24, 0.3, 6.4]], 3.6, 0x121212);
      k.box(0, 3.4, 5.22, 30, 0.8, 0.1, 0xe2ddd0).box(0, 3.4, -5.22, 30, 0.8, 0.1, 0xe2ddd0)
        .box(26, 6, 0, 8, 0.4, 0.4, 0x3a2a1e, 0, 0, 0.25);
      for (const [x, h] of [[12, 32], [-1, 34], [-14, 28]] as [number, number][]) {
        k.cyl(x, 4.6 + h / 2, 0, 0.36, h, 'y', 0x3a2a1e, 6)
          .box(x + 0.6, 4.6 + h * 0.36, 0, 0.2, h * 0.3, 14, 0xe8e2d0)
          .box(x + 0.6, 4.6 + h * 0.72, 0, 0.2, h * 0.3, 11, 0xe8e2d0);
      }
      break;
    }
    case 'cargo': {
      length = 12;
      hull(k, [[-60, 7.6, 7.6], [-48, 8, 7], [0, 8.2, 7], [44, 7.6, 7.2], [56, 3.4, 8], [61, 0.4, 9]], 6, 0x1e2628);
      k.box(-4, 10.5, 0, 16, 7, 14, 0xe6e3da).box(-4, 12.6, 0, 16.4, 1.2, 14.3, 0x2a2e30, 1)
        .cyl(-6, 17, 0, 2.2, 7, 'y', 0x262626, 12).cyl(-6, 20, 0, 2.3, 1.2, 'y', 0xb0402a, 12);
      for (const x of [-38, -22, 18, 34]) k.box(x, 8, 0, 10, 1.2, 11, 0x2c4a3a);
      for (const x of [-30, 26]) k.cyl(x, 16, 0, 0.5, 18, 'y', 0x8a7a5a, 6);
      funnels = [[-0.6, 2.1, 0]];
      break;
    }
    case 'container': {
      length = 25;
      hull(k, [[-125, 15, 12], [-110, 16, 11], [0, 16.5, 11], [95, 15.5, 11], [115, 8, 12], [127, 0.6, 13]], 11, 0x243650);
      const palette = [0x9a3424, 0x2f5a8a, 0xc8c2b4, 0x2f6a44, 0x8a6a2a, 0xa8a8a8, 0x6a2a2a, 0x205050, 0xd07a2a];
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let x = -92; x <= 98; x += 13) {
        const tiers = 3 + Math.floor(rnd() * 4);
        for (let t = 0; t < tiers; t++) k.box(x, 12.3 + t * 2.6, 0, 12.2, 2.5, 28, palette[Math.floor(rnd() * palette.length)]);
      }
      k.box(-104, 24, 0, 12, 26, 32, 0xece9e2).box(-104, 33, 0, 12.4, 2.2, 32.3, 0x2a3036, 1)
        .box(-115, 26, 0, 7, 14, 9, 0x2a2a2a).box(-102, 37.6, 0, 10, 0.6, 40, 0xece9e2);
      break;
    }
    case 'ferry': {
      length = 17;
      hull(k, [[-85, 12, 10], [-70, 13, 9.5], [0, 13.5, 9.5], [60, 12.5, 9.6], [78, 6, 11], [87, 0.5, 12]], 7, 0xf0f0ec);
      k.box(0, 6.5, 13.45, 150, 1.6, 0.2, 0x24508a).box(0, 6.5, -13.45, 150, 1.6, 0.2, 0x24508a);
      for (const [x0, x1, y, w] of [[-70, 60, 10, 25], [-60, 45, 16, 23], [-40, 30, 22, 19]] as [number, number, number, number][]) {
        k.box((x0 + x1) / 2, y + 2.5, 0, x1 - x0, 5, w, 0xf2f2ee).box((x0 + x1) / 2, y + 3, 0, x1 - x0 + 0.4, 1.4, w + 0.3, 0x2a3440, 1);
      }
      k.box(-48, 31, 0, 6, 8, 5, 0x2a5aa0);
      break;
    }
    case 'waterbus': {
      length = 3;
      hull(k, [[-15, 3.2, 1.4], [0, 3.6, 1.3], [11, 3.0, 1.4], [15.5, 0.3, 1.8]], 1, 0xf2f2f0);
      k.box(-1, 2.6, 0, 20, 2.4, 6, 0xf2f2f0).box(-1, 2.8, 0, 20.4, 1.3, 6.3, 0x34506a, 0.9).box(-1, 3.95, 0, 21, 0.3, 6.6, 0xdcdcd8);
      break;
    }
  }
  return { geo: k.transform(M).build(), length, funnels };
}

// --- Aircraft -----------------------------------------------------------------

function sheared(sx: number, sy: number, sz: number, x: number, y: number, z: number, sweep: number, byY = false): BufferGeometry {
  const g = new BoxGeometry(sx, sy, sz);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const zz = p.getZ(i);
    const yy = p.getY(i);
    const along = byY ? yy + sy / 2 : Math.abs(zz);
    // Taper toward the tip, then sweep back.
    const taper = byY ? 1 - 0.4 * (along / sy) : 1 - 0.6 * (along / (sz / 2));
    p.setX(i, p.getX(i) * taper - along * sweep);
  }
  g.computeVertexNormals();
  return g.translate(x, y, z);
}

export type PlaneType = 'prop' | 'jet' | 'wide';

/** Aircraft, nose to +x; where its lights are (local, units): wingtips and tail. */
export function planeGeometry(type: PlaneType): { geo: BufferGeometry; tips: number; tail: number } {
  const k = new Kit();
  const add = (g: BufferGeometry, c: number) => k.geom(g, c);
  let tips = 1;
  let tail = 1;
  if (type === 'prop') {
    const silver = 0xc9ccd0;
    k.cyl(-0.5, 0, 0, 1.2, 15, 'x', silver, 12).sphere(7, 0, 0, 1.2, silver, 0, 1.6, 1, 1).cyl(-10.5, 0.3, 0, 0.35, 5, 'x', silver, 10, 0, 1.15)
      .box(1, -0.6, 0, 3.6, 0.35, 29, silver)
      .cyl(2.8, -0.3, 3.9, 0.75, 3.6, 'x', 0x8a8e94, 10).cyl(2.8, -0.3, -3.9, 0.75, 3.6, 'x', 0x8a8e94, 10)
      .box(-11.5, 0.5, 0, 2.2, 0.2, 8, silver).box(-11.6, 2.4, 0, 2.6, 3.6, 0.22, silver)
      .box(1.5, 0.45, 0, 10, 0.5, 2.6, 0x2a3040, 1);
    tips = 1.45;
    tail = -1.25;
  } else {
    const wide = type === 'wide';
    const L = wide ? 70 : 38;
    const r = wide ? 3.2 : 1.9;
    const span = wide ? 64 : 34;
    const white = 0xf1f2f4;
    k.cyl(-L * 0.05, 0, 0, r, L * 0.8, 'x', white, 16).sphere(L * 0.35, 0, 0, r, white, 0, 2.2, 1, 1).cyl(-L * 0.5 + 2, r * 0.25, 0, r * 0.25, L * 0.15, 'x', white, 12, 0, r);
    if (wide) k.sphere(L * 0.22, r * 0.75, 0, 1, white, 0, 12, 2.6, 2.4);
    add(sheared(wide ? 10 : 6, 0.6, span, wide ? 0 : 1, -r * 0.45, 0, 0.55), white);
    add(sheared(wide ? 6 : 4, 0.3, wide ? 22 : 13, -L * 0.44, r * 0.2, 0, 0.5), white);
    add(sheared(wide ? 8 : 5.5, wide ? 10 : 7, 0.35, -L * 0.43, r + (wide ? 5 : 3.5), 0, 0.75, true), 0x22407a);
    const eng = wide ? [11, 21] : [6];
    for (const z of eng) for (const s of [1, -1]) k.cyl((wide ? 4 : 3.5) - Math.abs(z) * 0.4, -r * 0.85, z * s, wide ? 1.3 : 0.95, wide ? 5 : 4, 'x', 0xb8bcc2, 12);
    k.box(L * 0.1, r * 0.35, 0, L * 0.7, 0.5, r * 2.02, 0x30363e, 1);
    tips = span / 20;
    tail = -L / 20;
  }
  return { geo: k.transform(M).build(), tips, tail };
}
