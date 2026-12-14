import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * San Francisco's cable cars and the Pan Am Clipper, modelled in metres
 * along +x (y up, wheels on the rail at y 0) and scaled to scene units
 * (10 m):
 * - 'powell': the Powell Street cars (1888 on) - single-ended, an open grip
 *   section in front with outward-facing benches and the gripman's levers,
 *   a closed cabin, an open rear platform; maroon, cream and blue.
 * - 'california': the California Street cars (1878 on) - longer and
 *   double-ended, open sections at both ends and the closed cabin between.
 * - 'combo': the combination cars of the other companies' lines (Sutter,
 *   Geary, Market Street, Union Street, Castro, Washington-Jackson,
 *   O'Farrell-Jones-Hyde; 1890s on), white for the line's own colour.
 * - 'grip' and 'trailer': the first trains - Hallidie's open "dummy" grip car
 *   (Clay Street, 1873) towing a closed coach, until the combination cars.
 * - 'clipper': a Martin M-130 flying boat (the China Clipper, 1935).
 * Windows and the headlamp are aLit: lit at night.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);
const MAROON = 0x7a1e1c;
const CREAM = 0xe8dcc0;
const BLUE = 0x2a3e6a;
const WOOD = 0x8a6a42;
const DARK = 0x222222;
const GLASS = 0x2a2a26;
const LAMP = 0xfff0c8;
const ROOF = 0x4a423a;

export type CarType = 'powell' | 'california' | 'combo' | 'grip' | 'trailer' | 'clipper';

/** An open grip section from x0 to x1: floor, benches back to back, posts, the grip levers. */
function openSection(k: Kit, x0: number, x1: number, w: number, body: number, grip: boolean): void {
  const cx = (x0 + x1) / 2;
  const L = x1 - x0;
  k.box(cx, 0.95, 0, L, 0.14, w, WOOD);
  k.box(cx, 1.3, 0, L - 0.2, 0.5, 0.9, body).box(cx, 1.65, 0, L - 0.3, 0.6, 0.15, WOOD);
  k.box(cx, 0.6, w / 2 + 0.15, L, 0.06, 0.3, WOOD).box(cx, 0.6, -w / 2 - 0.15, L, 0.06, 0.3, WOOD);
  for (const x of [x0 + 0.08, x1 - 0.08]) for (const z of [w / 2 - 0.06, -w / 2 + 0.06]) k.box(x, 1.9, z, 0.09, 1.9, 0.09, body);
  if (grip) k.box(cx, 1.6, 0, 0.08, 1.3, 0.08, DARK, 0, 0, 0.15).box(cx - 0.3, 1.5, 0.15, 0.06, 1.1, 0.06, DARK, 0, 0, -0.1);
}

/** A closed cabin from x0 to x1: body, window band (lit), the cream panel, roof and clerestory. */
function cabin(k: Kit, x0: number, x1: number, w: number, body: number, panel: number): void {
  const cx = (x0 + x1) / 2;
  const L = x1 - x0;
  k.box(cx, 1.9, 0, L, 1.9, w, body);
  k.box(cx, 2.15, 0, L - 0.25, 0.8, w + 0.02, GLASS, 0.65);
  k.box(cx, 1.38, 0, L + 0.02, 0.32, w + 0.03, panel);
  k.box(cx, 3.05, 0, L - 0.4, 0.22, w * 0.55, body);
}

function trucks(k: Kit, xs: number[], w: number): void {
  for (const x of xs) {
    k.box(x, 0.45, 0, 1.6, 0.4, w * 0.8, DARK);
    for (const dx of [-0.5, 0.5]) for (const z of [-w * 0.42, w * 0.42]) k.cyl(x + dx, 0.32, z, 0.32, 0.12, 'z', 0x141414, 8);
  }
}

export function vehicleGeometry(type: CarType): { geo: BufferGeometry; length: number } {
  const k = new Kit();
  let length = 0.84;
  switch (type) {
    case 'powell': {
      // 8.4 m long, 2.45 m wide, single-ended: grip section in front (+x), cabin, rear platform.
      const w = 2.4;
      k.box(0, 0.78, 0, 8.4, 0.3, w, MAROON);
      openSection(k, 1.4, 4.2, w, MAROON, true);
      cabin(k, -2.9, 1.4, w, MAROON, CREAM);
      k.box(-3.55, 0.95, 0, 1.3, 0.14, w, WOOD);
      for (const z of [w / 2 - 0.06, -w / 2 + 0.06]) k.box(-4.12, 1.9, z, 0.09, 1.9, 0.09, MAROON);
      k.box(0, 2.92, 0, 8.6, 0.12, w + 0.2, ROOF).box(0, 2.74, 0, 8.44, 0.2, w + 0.04, BLUE);
      k.box(4.22, 2.5, 0, 0.12, 0.3, 0.3, LAMP, 1).box(2.8, 3.1, 0, 2.2, 0.25, 0.06, CREAM);
      trucks(k, [-2.4, 2.4], w);
      length = 0.84;
      break;
    }
    case 'california':
    case 'combo': {
      // 9.1 m, double-ended: open sections at both ends, the cabin between.
      const w = 2.5;
      const body = type === 'california' ? MAROON : 0xffffff;
      const panel = type === 'california' ? CREAM : 0xd8d0c0;
      k.box(0, 0.78, 0, 9.1, 0.3, w, body);
      openSection(k, 2.15, 4.55, w, body, true);
      openSection(k, -4.55, -2.15, w, body, true);
      cabin(k, -2.15, 2.15, w, body, panel);
      k.box(0, 2.92, 0, 9.3, 0.12, w + 0.2, panel);
      for (const s of [-1, 1]) k.box(s * 4.57, 2.5, 0, 0.12, 0.3, 0.3, LAMP, 1);
      trucks(k, [-2.7, 2.7], w);
      length = 0.91;
      break;
    }
    case 'grip': {
      // Hallidie's dummy: a small open car, benches round a central well, an awning roof on posts.
      const w = 2.2;
      k.box(0, 0.8, 0, 4.4, 0.3, w, 0xffffff);
      openSection(k, -2.2, 2.2, w, 0xffffff, true);
      k.box(0, 2.9, 0, 4.6, 0.12, w + 0.2, 0xe0d8c4);
      k.box(2.22, 2.4, 0, 0.12, 0.3, 0.3, LAMP, 1);
      trucks(k, [-1.2, 1.2], w);
      length = 0.44;
      break;
    }
    case 'trailer': {
      // A closed coach towed behind the dummy: platforms at both ends, a clerestory roof.
      const w = 2.2;
      k.box(0, 0.78, 0, 5.6, 0.3, w, 0xffffff);
      cabin(k, -2.0, 2.0, w, 0xffffff, 0xd8d0c0);
      for (const s of [-1, 1]) k.box(s * 2.4, 0.95, 0, 0.8, 0.14, w, WOOD);
      k.box(0, 2.92, 0, 5.8, 0.12, w + 0.2, 0xd8d0c0);
      trucks(k, [-1.4, 1.4], w);
      length = 0.56;
      break;
    }
    case 'clipper': {
      // Martin M-130: a 27.7 m hull, a 39.7 m parasol wing on struts, four radial engines, sponsons, a silver finish.
      const AL = 0xc8ccd0;
      k.loft(
        [-14, -8, 0, 8, 12, 13.8],
        [
          [[0.3, 2.6], [0.3, 1.8], [-0.3, 1.8], [-0.3, 2.6]],
          [[1.2, 3.6], [1.3, 0.8], [-1.3, 0.8], [-1.2, 3.6]],
          [[1.6, 4.2], [1.6, 0.0], [-1.6, 0.0], [-1.6, 4.2]],
          [[1.6, 4.2], [1.6, 0.0], [-1.6, 0.0], [-1.6, 4.2]],
          [[1.3, 3.8], [1.2, 0.6], [-1.2, 0.6], [-1.3, 3.8]],
          [[0.5, 3.0], [0.4, 1.8], [-0.4, 1.8], [-0.5, 3.0]],
        ],
        AL,
      );
      k.box(10.5, 3.6, 0, 2, 0.6, 2.6, GLASS, 0.5);
      for (let x = -4; x <= 6; x += 2) for (const z of [-1.62, 1.62]) k.box(x, 2.9, z, 0.8, 0.5, 0.04, GLASS, 0.6);
      k.box(2, 6.6, 0, 3.4, 0.5, 39.7, AL);
      k.box(2, 5.4, 0, 2, 1.8, 1.4, AL);
      for (const z of [-5.5, 5.5, -10, 10]) k.cyl(4.2, 6.5, z, 0.75, 2.6, 'x', 0x9a9ea2, 10);
      for (const z of [-4.5, 4.5]) k.box(1.5, 0.9, z * 1.25, 4, 0.7, 4, AL).box(1.5, 3.8, z, 0.2, 5.4, 0.2, 0x9a9ea2, 0, 0, 0.0);
      k.box(-13, 4.6, 0, 1.6, 3.6, 0.25, AL).box(-12.8, 3.2, 0, 2.2, 0.2, 11, AL);
      for (const z of [-19.6, 19.6]) k.box(2.5, 6.6, z, 0.6, 0.4, 0.4, z < 0 ? 0xff3020 : 0x30ff60, 1);
      length = 2.77;
      break;
    }
  }
  return { geo: k.transform(M).build(), length };
}
