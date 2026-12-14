import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * New York's street vehicles and its bridge and aerial cars, modelled in
 * metres along +x (y up, on the ground at y 0) and scaled to scene units
 * (10 m). The bodies are white so that each instance takes its own colour
 * (instanceColor): the horse omnibuses and carts of the 19th century, the
 * Fifth Avenue Coach Company's double-deckers (1907-1953), city buses,
 * motor cars and taxicabs, lorries; the Brooklyn Bridge's cable trains and
 * el cars, the trolleys on its roadways; the Roosevelt Island Tramway's
 * cabins.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);
const WHITE = 0xffffff;
const GLASS = 0x23282e;
const TYRE = 0x161616;
const HORSE = 0x5a3c26;

export type VehicleType = 'car' | 'bus' | 'dd' | 'truck' | 'omnibus' | 'wagon' | 'railcar' | 'trolley' | 'cabin';

function wheels(k: Kit, xs: number[], half: number, r = 0.4): void {
  for (const x of xs) for (const z of [-half, half]) k.cyl(x, r, z, r, 0.3, 'z', TYRE, 8);
}

function horse(k: Kit, x: number, z: number): void {
  k.box(x, 1.35, z, 1.9, 0.75, 0.55, HORSE).box(x + 1.05, 1.75, z, 0.6, 0.7, 0.35, HORSE, 0, 0, -0.6);
  for (const dx of [-0.7, 0.7]) for (const dz of [-0.18, 0.18]) k.box(x + dx, 0.5, z + dz, 0.16, 1.0, 0.16, HORSE);
}

/** Each vehicle's model; `length` in scene units. */
export function vehicleGeometry(type: VehicleType): { geo: BufferGeometry; length: number } {
  const k = new Kit();
  let length = 0.46;
  switch (type) {
    case 'car':
      // A motor car: body, cabin, windows (an everyday sedan of any decade, read from a distance).
      k.box(0, 0.75, 0, 4.6, 0.75, 1.8, WHITE).box(-0.3, 1.45, 0, 2.5, 0.65, 1.6, WHITE).box(-0.3, 1.47, 0, 2.55, 0.42, 1.63, GLASS, 0.15);
      wheels(k, [-1.45, 1.45], 0.8, 0.33);
      length = 0.46;
      break;
    case 'truck':
      k.box(2.4, 1.3, 0, 1.8, 1.9, 2.3, WHITE).box(2.75, 1.7, 0, 1.15, 0.7, 2.34, GLASS, 0.2).box(-1.0, 1.65, 0, 4.8, 2.5, 2.4, 0xe8e4dc);
      wheels(k, [-2.2, -1.2, 2.4], 1.05, 0.45);
      length = 0.72;
      break;
    case 'bus':
      // A city bus: a long box, a band of windows lit at night.
      k.box(0, 1.75, 0, 12, 2.6, 2.55, WHITE).box(0, 2.15, 0, 12.04, 0.95, 2.6, GLASS, 0.7).box(0, 3.08, 0, 11.6, 0.1, 2.4, 0xd8d8d4);
      wheels(k, [-3.6, 3.6], 1.2, 0.5);
      length = 1.2;
      break;
    case 'dd':
      // A Fifth Avenue double-decker: two decks, the stair at the back, windows on both.
      k.box(0, 1.6, 0, 8.4, 2.2, 2.4, WHITE).box(0, 1.9, 0, 8.44, 0.85, 2.44, GLASS, 0.6);
      k.box(-0.2, 3.55, 0, 8.0, 1.8, 2.35, WHITE).box(-0.2, 3.65, 0, 8.04, 0.75, 2.39, GLASS, 0.6).box(-0.2, 4.5, 0, 7.8, 0.12, 2.2, 0xd8d0b8);
      k.box(-4.2, 2.6, 0.7, 0.4, 2.6, 0.7, 0x2a2a2a);
      wheels(k, [-2.6, 2.8], 1.1, 0.5);
      length = 0.85;
      break;
    case 'omnibus':
      // A horse omnibus (Broadway's stages, 1830s-1880s; Fifth Avenue's to 1907): a box on wheels, two horses.
      k.box(-0.6, 1.7, 0, 3.8, 1.7, 1.9, WHITE).box(-0.6, 2.0, 0, 3.84, 0.6, 1.94, GLASS, 0.3).box(-0.4, 2.62, 0, 3.6, 0.12, 1.7, 0x3a2a20);
      k.box(1.4, 2.0, 0, 0.5, 0.2, 1.4, 0x3a2a20);
      wheels(k, [-1.9, 0.6], 0.95, 0.55);
      horse(k, 2.9, -0.45);
      horse(k, 2.9, 0.45);
      length = 0.75;
      break;
    case 'wagon':
      // A cart or carriage and its horse.
      k.box(-0.6, 1.0, 0, 2.6, 0.6, 1.5, WHITE).box(-1.3, 1.6, 0, 1.0, 0.8, 1.4, WHITE);
      wheels(k, [-1.4, 0.2], 0.8, 0.5);
      horse(k, 1.6, 0);
      length = 0.5;
      break;
    case 'railcar':
      // A bridge-railway or el car: wooden-bodied, a clerestory roof, end platforms.
      k.box(0, 1.85, 0, 13.4, 2.5, 2.6, WHITE).box(0, 2.25, 0, 11.8, 0.9, 2.64, GLASS, 0.8).box(0, 3.25, 0, 12.6, 0.3, 2.4, 0x3a3a36).box(0, 3.5, 0, 9, 0.3, 1.4, 0x3a3a36);
      for (const x of [-6.9, 6.9]) k.box(x, 1.3, 0, 0.6, 0.15, 2.4, 0x2a2a2a);
      wheels(k, [-4.5, -3.3, 3.3, 4.5], 0.9, 0.4);
      length = 1.4;
      break;
    case 'trolley':
      k.box(0, 1.75, 0, 11, 2.5, 2.5, WHITE).box(0, 2.15, 0, 10.4, 0.85, 2.54, GLASS, 0.8).box(0, 3.1, 0, 10, 0.25, 2.2, 0x3a3a36).box(1, 4.2, 0, 5, 0.1, 0.1, 0x222222, 0, 0, 0.35);
      wheels(k, [-3.2, 3.2], 0.9, 0.4);
      length = 1.1;
      break;
    case 'cabin':
      // The Roosevelt Island Tramway's cabin (hung from the carriage above it; local y 0 is the cable).
      k.box(0, -6.4, 0, 5.6, 2.8, 3.6, WHITE).box(0, -6.1, 0, 5.64, 1.3, 3.64, GLASS, 0.7).box(0, -4.9, 0, 4, 0.3, 2.4, 0x8a8e94);
      k.box(0, -2.4, 0, 0.3, 4.6, 0.3, 0x55595e).box(0, -0.2, 0, 3.2, 0.6, 1.2, 0x55595e);
      length = 0.56;
      break;
  }
  return { geo: k.transform(M).build(), length };
}
