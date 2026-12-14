import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * Paris's street vehicles, the Montmartre funicular's cars and the
 * balloons, modelled in metres along +x (y up, on the ground at y 0) and
 * scaled to scene units (10 m). Bodies are white so that each instance
 * takes its own colour (instanceColor): the carts and the coaches and
 * fiacres of the old city; the horse omnibus with its impériale, the
 * top-deck seats reached by a stair at the back (1828-1913); the
 * Brillié-Schneider motor omnibus with its impériale (1906-1913); the
 * green-and-cream buses with the open platform at the back (1913-1971),
 * the city buses after them; motor cars, taxis with their roof light,
 * lorries.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);
const WHITE = 0xffffff;
const GLASS = 0x23282e;
const TYRE = 0x161616;
const HORSE = 0x5a3c26;
const GREY_HORSE = 0x8a8078;

export type VehicleType = 'wagon' | 'coach' | 'omnibus' | 'motordd' | 'platform' | 'bus' | 'car' | 'taxi' | 'truck' | 'funicular' | 'balloon' | 'montgolfier';

function wheels(k: Kit, xs: number[], half: number, r = 0.4, col = TYRE): void {
  for (const x of xs) for (const z of [-half, half]) k.cyl(x, r, z, r, 0.25, 'z', col, 8);
}

function horse(k: Kit, x: number, z: number, col = HORSE): void {
  k.box(x, 1.35, z, 1.9, 0.75, 0.55, col).box(x + 1.05, 1.75, z, 0.6, 0.7, 0.35, col, 0, 0, -0.6);
  for (const dx of [-0.7, 0.7]) for (const dz of [-0.18, 0.18]) k.box(x + dx, 0.5, z + dz, 0.16, 1.0, 0.16, col);
}

/** Each model; `length` in scene units. */
export function vehicleGeometry(type: VehicleType): { geo: BufferGeometry; length: number } {
  const k = new Kit();
  let length = 0.46;
  switch (type) {
    case 'wagon':
      // A cart and its horse (any age before the motor lorry).
      k.box(-0.6, 1.0, 0, 2.8, 0.55, 1.5, WHITE).box(-0.9, 1.5, 0, 2.0, 0.5, 1.4, 0xb8a888);
      wheels(k, [-0.9], 0.85, 0.65, 0x3a2a1c);
      horse(k, 1.7, 0);
      length = 0.5;
      break;
    case 'coach':
      // A coach, a carriage or a fiacre: the closed body hung between big wheels, the coachman up front, one or two horses.
      k.box(-0.9, 1.55, 0, 2.2, 1.4, 1.5, WHITE).box(-0.9, 1.75, 0, 2.24, 0.5, 1.54, GLASS, 0.3).box(-0.9, 2.3, 0, 2.0, 0.12, 1.4, 0x1a1a1a);
      k.box(0.45, 1.6, 0, 0.6, 0.5, 1.2, 0x1a1a1a).box(0.45, 2.1, 0, 0.4, 0.6, 0.4, 0x2a2a30);
      wheels(k, [-1.6, 0.2], 0.85, 0.6, 0x2a1e16);
      horse(k, 2.1, -0.35);
      horse(k, 2.1, 0.35, GREY_HORSE);
      length = 0.55;
      break;
    case 'omnibus':
      // The horse omnibus (Compagnie générale des omnibus, 1855-1913): a long body on four wheels, the impériale seats on the roof, three horses abreast.
      k.box(-0.8, 1.65, 0, 4.4, 1.6, 2.0, WHITE).box(-0.8, 1.9, 0, 4.44, 0.6, 2.04, GLASS, 0.4);
      k.box(-0.8, 2.55, 0, 4.6, 0.15, 2.1, 0x3a2a20).box(-0.8, 2.85, 0.6, 4.0, 0.45, 0.35, 0x5a4a3a).box(-0.8, 2.85, -0.6, 4.0, 0.45, 0.35, 0x5a4a3a);
      k.box(-0.8, 3.0, 1.0, 4.2, 0.5, 0.06, 0x2a2a2a).box(-0.8, 3.0, -1.0, 4.2, 0.5, 0.06, 0x2a2a2a);
      k.box(-3.2, 1.8, 0.6, 0.5, 1.8, 0.5, 0x2a2a2a, 0, 0, 0.4);
      k.box(1.6, 2.4, 0, 0.6, 0.4, 1.4, 0x3a2a20);
      wheels(k, [-2.2, 0.8], 1.0, 0.6, 0x3a2a1c);
      for (const z of [-0.65, 0, 0.65]) horse(k, 3.2, z, z ? HORSE : GREY_HORSE);
      length = 0.75;
      break;
    case 'motordd':
      // A Brillié-Schneider P2 motor omnibus (1906-1913): the bonnet in front, the impériale on the roof, the stair at the back.
      k.box(-0.6, 1.75, 0, 5.4, 1.7, 2.2, WHITE).box(-0.6, 2.0, 0, 5.44, 0.7, 2.24, GLASS, 0.5);
      k.box(-0.6, 2.7, 0, 5.6, 0.15, 2.3, 0x2a2a2a).box(-0.6, 3.05, 0.65, 4.8, 0.5, 0.4, 0x4a3a30).box(-0.6, 3.05, -0.65, 4.8, 0.5, 0.4, 0x4a3a30);
      k.box(-0.6, 3.25, 1.1, 5.2, 0.5, 0.06, 0x2a2a2a).box(-0.6, 3.25, -1.1, 5.2, 0.5, 0.06, 0x2a2a2a);
      k.box(2.9, 1.25, 0, 1.6, 1.0, 1.6, 0x2a2a2a).box(-3.5, 1.9, 0.6, 0.5, 2.0, 0.5, 0x2a2a2a, 0, 0, 0.4);
      wheels(k, [-2.2, 2.6], 1.0, 0.5);
      length = 0.76;
      break;
    case 'platform':
      // The Renault TN4 / TN6 bus (1931-1971; the Schneider H before it): bonnet, a long body, the open platform at the back.
      k.box(-0.4, 1.75, 0, 7.4, 2.1, 2.4, WHITE).box(-0.4, 2.15, 0, 7.44, 0.75, 2.44, GLASS, 0.7).box(-0.4, 2.85, 0, 7.0, 0.12, 2.3, 0xd8d0b8);
      k.box(-4.6, 1.3, 0, 1.4, 0.2, 2.3, 0x3a3a36).box(-4.6, 2.2, 0, 1.4, 1.6, 0.06, 0x2a2a2a).box(-5.25, 2.2, 0, 0.06, 1.6, 2.2, 0x2a2a2a);
      k.box(3.9, 1.4, 0, 1.4, 1.2, 2.0, WHITE);
      wheels(k, [-2.4, 3.2], 1.1, 0.5);
      length = 1.05;
      break;
    case 'bus':
      // A city bus (the SC10 from 1965, the low-floor buses after): a long box, a band of windows lit at night.
      k.box(0, 1.75, 0, 12, 2.6, 2.5, WHITE).box(0, 2.2, 0, 12.04, 1.0, 2.54, GLASS, 0.7).box(0, 3.08, 0, 11.6, 0.1, 2.4, 0xd8d8d4);
      wheels(k, [-3.6, 3.6], 1.18, 0.5);
      length = 1.2;
      break;
    case 'car':
      // A motor car: body, cabin, windows (an everyday car of any decade, read from a distance).
      k.box(0, 0.72, 0, 4.2, 0.72, 1.7, WHITE).box(-0.25, 1.38, 0, 2.3, 0.62, 1.5, WHITE).box(-0.25, 1.4, 0, 2.35, 0.4, 1.53, GLASS, 0.15);
      wheels(k, [-1.3, 1.3], 0.76, 0.32);
      length = 0.42;
      break;
    case 'taxi':
      // A taxi: a car with the "TAXI PARISIEN" light on its roof.
      k.box(0, 0.72, 0, 4.5, 0.72, 1.8, WHITE).box(-0.25, 1.4, 0, 2.5, 0.64, 1.6, WHITE).box(-0.25, 1.42, 0, 2.55, 0.42, 1.63, GLASS, 0.15).box(-0.2, 1.82, 0, 0.6, 0.2, 0.25, 0xf2f2e8, 0.8);
      wheels(k, [-1.4, 1.4], 0.8, 0.33);
      length = 0.45;
      break;
    case 'truck':
      k.box(2.3, 1.3, 0, 1.8, 1.9, 2.3, WHITE).box(2.65, 1.7, 0, 1.15, 0.7, 2.34, GLASS, 0.2).box(-1.0, 1.65, 0, 4.6, 2.4, 2.4, 0xe8e4dc);
      wheels(k, [-2.2, -1.2, 2.3], 1.05, 0.45);
      length = 0.7;
      break;
    case 'funicular':
      // A car of the Montmartre funicular: stepped floors up the slope (the model is level; the layer pitches it), glazed.
      k.box(0, 1.6, 0, 7.5, 2.4, 2.6, WHITE).box(0, 1.85, 0, 7.54, 1.0, 2.64, GLASS, 0.8).box(0, 2.9, 0, 7.6, 0.2, 2.7, 0x3a3a3a);
      k.box(0, 0.3, 0, 7.0, 0.6, 2.0, 0x2a2a2a);
      length = 0.75;
      break;
    case 'balloon':
      // A gas balloon of the siege (1870-71): the envelope in its net, the wicker basket below.
      k.sphere(0, 22, 0, 7, WHITE, 0, 1, 1.08, 1).box(0, 11.5, 0, 1.6, 1.2, 1.6, 0x8a6a40).box(0, 14.5, 0, 0.1, 6, 0.1, 0x3a3a3a);
      k.box(0.6, 14.5, 0.6, 0.06, 6, 0.06, 0x3a3a3a).box(-0.6, 14.5, -0.6, 0.06, 6, 0.06, 0x3a3a3a);
      length = 1.4;
      break;
    case 'montgolfier':
      // The Montgolfiers' balloon of 1783: tall, blue with gold, the gallery round its open neck.
      k.sphere(0, 15, 0, 7.5, 0x2a4a9a, 0, 1, 1.25, 1).cyl(0, 6.5, 0, 2.8, 3, 'y', 0x2a4a9a, 12, 0, 4.6);
      k.cyl(0, 15, 0, 7.6, 1.4, 'y', 0xc8a040, 14).cyl(0, 20, 0, 6.9, 0.9, 'y', 0xc8a040, 14);
      k.cyl(0, 4.9, 0, 3.3, 0.8, 'y', 0x8a6a40, 12).cyl(0, 4.4, 0, 0.8, 0.5, 'y', 0xffa040, 8, 1);
      length = 1.5;
      break;
  }
  return { geo: k.transform(M).build(), length };
}
