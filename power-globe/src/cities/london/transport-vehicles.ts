import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * London's street vehicles and the cable car's cabin, modelled in metres
 * along +x (y up, on the ground at y 0) and scaled to scene units (10 m).
 * White parts take each instance's colour (instanceColor): carts and
 * wagons, coaches and hackney carriages, the horse omnibus with its
 * passengers on the roof (1829-1914), the open-top motor bus (the B-type and
 * its kin, 1905-1930s), the covered double-decker of 1930-2005 (the ST, the
 * RT, the Routemaster), today's double-decker, the trolleybus (1931-62),
 * motor cars, the black cab, lorries; the cable car's gondola.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);
const WHITE = 0xffffff;
const GLASS = 0x22272d;
const TYRE = 0x151515;
const HORSE = 0x5a3c26;
const PEOPLE = 0x3a3a40;

export type VehicleType = 'wagon' | 'coach' | 'omnibus' | 'btype' | 'rt' | 'modern' | 'trolleybus' | 'car' | 'cab' | 'truck' | 'gondola';

function wheels(k: Kit, xs: number[], half: number, r = 0.4, w = 0.3): void {
  for (const x of xs) for (const z of [-half, half]) k.cyl(x, r, z, r, w, 'z', TYRE, 8);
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
    case 'wagon':
      // A cart or dray and its horse (any age): the load under a tilt.
      k.box(-0.7, 1.05, 0, 2.8, 0.55, 1.6, WHITE).box(-0.9, 1.7, 0, 2.2, 0.8, 1.5, 0xc8b898);
      wheels(k, [-1.6, 0.3], 0.85, 0.55, 0.15);
      horse(k, 1.7, 0);
      length = 0.55;
      break;
    case 'coach':
      // A coach or hackney carriage (from the 17th century) and its pair: the body on high wheels, the coachman up front.
      k.box(-0.6, 1.55, 0, 2.2, 1.5, 1.5, WHITE).box(-0.6, 1.75, 0, 2.24, 0.55, 1.4, GLASS, 0.25).box(-0.6, 2.35, 0, 2.0, 0.12, 1.4, 0x1a1a1a);
      k.box(0.8, 1.7, 0, 0.6, 0.7, 1.2, 0x2a2a2a).box(0.8, 2.3, 0, 0.35, 0.6, 0.35, PEOPLE);
      wheels(k, [-1.3, 0.4], 0.8, 0.62, 0.1);
      horse(k, 2.4, -0.4);
      horse(k, 2.4, 0.4);
      length = 0.65;
      break;
    case 'omnibus':
      // A horse omnibus (Shillibeer's of 1829; the knifeboard and garden-seat buses to 1914): a box on wheels, passengers on the roof, two horses.
      k.box(-0.6, 1.75, 0, 4.0, 1.7, 2.0, WHITE).box(-0.6, 2.05, 0, 4.04, 0.6, 2.04, GLASS, 0.3).box(-0.6, 2.66, 0, 3.8, 0.12, 1.9, 0x3a2a20);
      for (let x = -2.2; x <= 0.8; x += 0.6) for (const z of [-0.5, 0.5]) k.box(x, 3.0, z, 0.35, 0.6, 0.35, PEOPLE);
      k.box(1.5, 2.1, 0, 0.5, 0.2, 1.4, 0x3a2a20).box(1.6, 2.5, 0, 0.35, 0.6, 0.35, PEOPLE);
      wheels(k, [-2.0, 0.6], 1.0, 0.55, 0.12);
      horse(k, 3.0, -0.45);
      horse(k, 3.0, 0.45);
      length = 0.8;
      break;
    case 'btype':
      // An open-top motor bus (the LGOC's B-type, 1910, and its kin to the 1930s): a short bonnet, the stair at the back, passengers on the open top deck.
      k.box(-0.3, 1.6, 0, 6.6, 1.9, 2.2, WHITE).box(-0.3, 1.85, 0, 6.64, 0.75, 2.24, GLASS, 0.5);
      k.box(-0.4, 2.7, 0, 6.4, 0.2, 2.2, 0x2a2a2a).box(-0.4, 3.2, 0, 6.4, 0.7, 2.24, WHITE);
      for (let x = -3.0; x <= 2.0; x += 0.9) for (const z of [-0.55, 0.55]) k.box(x, 3.5, z, 0.35, 0.6, 0.35, PEOPLE);
      k.box(3.6, 1.15, 0, 1.4, 1.0, 1.6, 0x2a2a2a).box(-3.7, 2.4, 0.6, 0.4, 2.0, 0.6, 0x2a2a2a);
      wheels(k, [-2.4, 2.6], 0.95, 0.5, 0.25);
      length = 0.72;
      break;
    case 'rt':
    case 'trolleybus':
      // A covered double-decker (the ST and LT of 1930, the RT of 1939, the Routemaster of 1956): rounded, two decks of windows, cream band.
      if (type === 'rt') {
        k.box(-0.2, 1.55, 0, 8.4, 2.1, 2.44, WHITE).box(-0.2, 1.85, 0, 8.44, 0.85, 2.48, GLASS, 0.6);
        k.box(-0.3, 2.72, 0, 8.3, 0.22, 2.46, 0xe8dcb0);
        k.box(-0.3, 3.55, 0, 8.1, 1.5, 2.4, WHITE).box(-0.3, 3.65, 0, 8.14, 0.75, 2.44, GLASS, 0.6).box(-0.3, 4.35, 0, 7.6, 0.18, 2.1, WHITE);
        k.box(3.8, 1.1, 0, 0.9, 0.8, 2.2, 0x2a2a2a).box(-4.3, 1.8, -0.7, 0.3, 2.4, 0.9, 0x2a2a2a);
        wheels(k, [-2.4, 2.9], 1.08, 0.5);
        length = 0.84;
      } else {
        // The trolleybus: a little longer, three axles, the two booms up to the wires.
        k.box(0, 1.55, 0, 9.2, 2.1, 2.44, WHITE).box(0, 1.85, 0, 9.24, 0.85, 2.48, GLASS, 0.6);
        k.box(0, 2.72, 0, 9.1, 0.22, 2.46, 0xe8dcb0);
        k.box(0, 3.55, 0, 9.0, 1.5, 2.4, WHITE).box(0, 3.65, 0, 9.04, 0.75, 2.44, GLASS, 0.6).box(0, 4.35, 0, 8.4, 0.18, 2.1, WHITE);
        for (const z of [-0.3, 0.3]) k.box(-1.6, 5.2, z, 6.0, 0.1, 0.1, 0x222222, 0, 0, 0.22);
        wheels(k, [-3.1, -1.9, 3.3], 1.08, 0.5);
        length = 0.92;
      }
      break;
    case 'modern':
      // A double-decker of today (from the 1980s; the New Routemaster of 2012): squarer, glazed full-height at the front.
      k.box(0, 2.15, 0, 10.6, 3.6, 2.5, WHITE).box(0, 1.75, 0, 10.64, 0.95, 2.54, GLASS, 0.7).box(0, 3.45, 0, 10.64, 0.85, 2.54, GLASS, 0.7);
      k.box(5.25, 2.6, 0, 0.2, 3.2, 2.3, GLASS, 0.5).box(0, 4.05, 0, 10.4, 0.2, 2.3, 0xd8d8d4);
      wheels(k, [-3.0, 3.6], 1.1, 0.5);
      length = 1.06;
      break;
    case 'car':
      // A motor car (any decade, read from a distance).
      k.box(0, 0.72, 0, 4.4, 0.72, 1.75, WHITE).box(-0.3, 1.38, 0, 2.4, 0.62, 1.55, WHITE).box(-0.3, 1.4, 0, 2.45, 0.4, 1.58, GLASS, 0.15);
      wheels(k, [-1.4, 1.4], 0.78, 0.33);
      length = 0.44;
      break;
    case 'cab':
      // A London taxi (the FX4 of 1958 and the cabs after it): tall, upright, room for a top hat.
      k.box(0, 0.75, 0, 4.5, 0.75, 1.75, WHITE).box(-0.35, 1.5, 0, 2.6, 0.8, 1.6, WHITE).box(-0.35, 1.55, 0, 2.65, 0.5, 1.63, GLASS, 0.15);
      k.box(0.6, 2.0, 0, 0.5, 0.18, 0.6, 0xf0c040, 0.8);
      wheels(k, [-1.45, 1.45], 0.78, 0.35);
      length = 0.45;
      break;
    case 'truck':
      k.box(2.4, 1.3, 0, 1.8, 1.9, 2.3, WHITE).box(2.75, 1.7, 0, 1.15, 0.7, 2.34, GLASS, 0.2).box(-1.0, 1.65, 0, 4.8, 2.5, 2.4, 0xe8e4dc);
      wheels(k, [-2.2, -1.2, 2.4], 1.05, 0.45);
      length = 0.72;
      break;
    case 'gondola':
      // The cable car's cabin (2012), hung from its grip; local y 0 is the rope.
      k.box(0, -4.4, 0, 2.6, 2.4, 2.4, WHITE).box(0, -4.2, 0, 2.64, 1.3, 2.44, GLASS, 0.7).box(0, -3.1, 0, 2.2, 0.25, 2.0, 0x8a8e94);
      k.box(0, -1.6, 0, 0.18, 3.0, 0.18, 0x55595e).box(0, -0.1, 0, 1.0, 0.4, 0.5, 0x55595e);
      length = 0.26;
      break;
  }
  return { geo: k.transform(M).build(), length };
}
