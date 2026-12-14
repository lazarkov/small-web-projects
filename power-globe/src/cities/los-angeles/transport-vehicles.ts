import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * Los Angeles's street vehicles, modelled in metres along +x (y up, on the
 * ground at y 0) and scaled to scene units (10 m). White parts take each
 * instance's colour (instanceColor):
 * - carreta: the ox cart of the pueblo and the ranchos, on solid wooden wheels;
 * - wagon: a horse-drawn wagon or buggy (1850s-1910s);
 * - modelT: the tall, boxy motor cars of 1905-1930 (the Model T and its kin);
 * - sedan: the rounded cars of the 1930s-50s;
 * - finned: the long, low cars of the late 1950s-70s;
 * - car: a car of today; suv: a sport utility vehicle or pickup (1990s on);
 * - truck: a lorry;
 * - deck: the double-deck motor buses of Wilshire Boulevard (1920s-40s);
 * - bus: a city bus (any age from the 1920s, by its colours).
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);
const WHITE = 0xffffff;
const GLASS = 0x22272d;
const TYRE = 0x151515;
const HORSE = 0x5a3c26;
const OX = 0x7a6a58;
const CHROME = 0xc8ccd0;

export type VehicleType = 'carreta' | 'wagon' | 'modelT' | 'sedan' | 'finned' | 'car' | 'suv' | 'truck' | 'deck' | 'bus';
export const VEHICLE_TYPES: VehicleType[] = ['carreta', 'wagon', 'modelT', 'sedan', 'finned', 'car', 'suv', 'truck', 'deck', 'bus'];

function wheels(k: Kit, xs: number[], half: number, r = 0.4, w = 0.3): void {
  for (const x of xs) for (const z of [-half, half]) k.cyl(x, r, z, r, w, 'z', TYRE, 8);
}

function beast(k: Kit, x: number, z: number, c: number, ox = false): void {
  const h = ox ? 1.15 : 1.35;
  k.box(x, h, z, ox ? 2.2 : 1.9, ox ? 0.9 : 0.75, ox ? 0.75 : 0.55, c).box(x + (ox ? 1.2 : 1.05), h + (ox ? 0.1 : 0.4), z, 0.6, 0.6, ox ? 0.5 : 0.35, c, 0, 0, ox ? 0 : -0.6);
  for (const dx of [-0.75, 0.75]) for (const dz of [-0.18, 0.18]) k.box(x + dx, h / 2 - 0.1, z + dz, 0.16, h - 0.2, 0.16, c);
}

/** Each vehicle's model; `length` in scene units. */
export function vehicleGeometry(type: VehicleType): { geo: BufferGeometry; length: number } {
  const k = new Kit();
  let length = 0.45;
  switch (type) {
    case 'carreta':
      // A carreta: a timber bed on two great solid wheels, hauled by a yoke of oxen.
      k.box(-0.8, 1.25, 0, 3.0, 0.3, 1.5, WHITE).box(-0.8, 1.7, 0.7, 3.0, 0.7, 0.1, WHITE).box(-0.8, 1.7, -0.7, 3.0, 0.7, 0.1, WHITE)
        .box(0.9, 1.0, 0, 2.2, 0.15, 0.15, 0x5a4a3a);
      for (const z of [-0.85, 0.85]) k.cyl(-0.8, 0.75, z, 0.75, 0.2, 'z', 0x6a5440, 10);
      beast(k, 2.6, -0.45, OX, true);
      beast(k, 2.6, 0.45, OX, true);
      length = 0.6;
      break;
    case 'wagon':
      // A farm wagon or a buggy and its horse.
      k.box(-0.6, 1.05, 0, 2.8, 0.55, 1.5, WHITE).box(-0.9, 1.65, 0, 1.6, 0.7, 1.4, 0xd0c4a4);
      wheels(k, [-1.5, 0.4], 0.8, 0.55, 0.12);
      beast(k, 1.8, 0, HORSE);
      length = 0.55;
      break;
    case 'modelT':
      // Tall and upright: a short bonnet, a high roof on thin pillars, running boards.
      k.box(1.2, 0.95, 0, 1.2, 0.6, 1.1, WHITE).box(-0.4, 1.0, 0, 2.2, 0.75, 1.5, WHITE).box(-0.4, 1.95, 0, 2.0, 0.08, 1.5, WHITE)
        .box(-0.4, 1.6, 0, 2.0, 0.65, 1.44, GLASS, 0.1).box(0.1, 0.6, 0, 3.6, 0.08, 1.75, 0x1a1a1a);
      wheels(k, [-1.1, 1.3], 0.72, 0.38, 0.12);
      length = 0.38;
      break;
    case 'sedan':
      // The rounded body and separate wings of the 1930s-40s.
      k.box(0, 0.8, 0, 4.6, 0.7, 1.75, WHITE).box(-0.3, 1.38, 0, 2.5, 0.55, 1.6, WHITE).box(-0.3, 1.4, 0, 2.55, 0.38, 1.63, GLASS, 0.15)
        .sphere(1.6, 0.85, 0, 0.9, WHITE, 0, 1.2, 0.55, 1).box(2.35, 0.7, 0, 0.12, 0.35, 1.2, CHROME);
      wheels(k, [-1.45, 1.45], 0.8, 0.36, 0.28);
      length = 0.47;
      break;
    case 'finned':
      // Long, low and wide, with tail fins and chrome.
      k.box(0, 0.7, 0, 5.4, 0.55, 1.95, WHITE).box(-0.4, 1.2, 0, 2.6, 0.45, 1.75, WHITE).box(-0.4, 1.22, 0, 2.65, 0.3, 1.78, GLASS, 0.15)
        .box(-2.4, 1.05, 0.85, 0.9, 0.25, 0.12, WHITE).box(-2.4, 1.05, -0.85, 0.9, 0.25, 0.12, WHITE).box(2.72, 0.6, 0, 0.1, 0.3, 1.8, CHROME);
      wheels(k, [-1.7, 1.6], 0.88, 0.34, 0.24);
      length = 0.54;
      break;
    case 'car':
      k.box(0, 0.72, 0, 4.6, 0.72, 1.8, WHITE).box(-0.25, 1.36, 0, 2.6, 0.58, 1.6, WHITE).box(-0.25, 1.38, 0, 2.65, 0.4, 1.63, GLASS, 0.15);
      wheels(k, [-1.45, 1.45], 0.8, 0.34, 0.26);
      length = 0.46;
      break;
    case 'suv':
      k.box(0, 0.95, 0, 4.9, 0.9, 1.95, WHITE).box(-0.5, 1.75, 0, 3.3, 0.7, 1.85, WHITE).box(-0.5, 1.78, 0, 3.35, 0.45, 1.88, GLASS, 0.15);
      wheels(k, [-1.55, 1.55], 0.9, 0.42, 0.3);
      length = 0.49;
      break;
    case 'truck':
      k.box(2.4, 1.3, 0, 1.8, 1.9, 2.3, WHITE).box(2.75, 1.7, 0, 1.15, 0.7, 2.34, GLASS, 0.2).box(-1.0, 1.65, 0, 4.8, 2.5, 2.4, 0xe8e4dc);
      wheels(k, [-2.2, -1.2, 2.4], 1.05, 0.45);
      length = 0.72;
      break;
    case 'deck':
      // A double-deck motor bus of the 1920s-30s: the stair at the back, two decks of windows, a cream band.
      k.box(-0.2, 1.55, 0, 8.2, 2.1, 2.4, WHITE).box(-0.2, 1.85, 0, 8.24, 0.85, 2.44, GLASS, 0.6)
        .box(-0.3, 2.72, 0, 8.1, 0.22, 2.42, 0xe8dcb0)
        .box(-0.3, 3.5, 0, 7.9, 1.4, 2.36, WHITE).box(-0.3, 3.6, 0, 7.94, 0.7, 2.4, GLASS, 0.6).box(-0.3, 4.25, 0, 7.4, 0.14, 2.1, 0xd8d4c8)
        .box(4.2, 1.05, 0, 1.0, 0.9, 1.8, 0x2a2a2a);
      wheels(k, [-2.3, 2.8], 1.05, 0.5);
      length = 0.86;
      break;
    case 'bus':
      k.box(0, 1.65, 0, 11.5, 2.7, 2.55, WHITE).box(0, 1.95, 0, 11.54, 0.95, 2.59, GLASS, 0.6).box(5.72, 1.9, 0, 0.1, 1.5, 2.3, GLASS, 0.5)
        .box(0, 3.1, 0, 10.5, 0.25, 2.2, 0xd8d8d4);
      wheels(k, [-3.6, 3.6], 1.1, 0.5);
      length = 1.15;
      break;
  }
  return { geo: k.transform(M).build(), length };
}
