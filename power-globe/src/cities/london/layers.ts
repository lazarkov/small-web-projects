import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { groundMask } from './terrain';
import { landmarksEarly } from './landmarks-early';
import { landmarksModern } from './landmarks-modern';
import { transportExtra } from './transport';
import { moments } from './moments';

/**
 * The wartime blackout: house and office windows dark at night from
 * September 1939, the "dim-out" from September 1944, lit again in April
 * 1945 (the shared fabric and towers light their windows by ctx.night(); this
 * hands them a night with the lights turned down - the landmarks, traffic and
 * sky dim themselves).
 */
export function blackout(year: number): number {
  const ss = (a: number, b: number, x: number) => {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const off = ss(1939.62, 1939.72, year) * (1 - ss(1945.25, 1945.35, year));
  const dim = ss(1944.65, 1944.75, year) * 0.35;
  return 1 - off * (0.94 - dim);
}

function blackedOut(layer: CityLayer): CityLayer {
  let year = 2025;
  const init = layer.init.bind(layer);
  const setYear = layer.setYear.bind(layer);
  layer.init = (ctx) => init({ ...ctx, night: () => ctx.night() * blackout(year) });
  layer.setYear = (y) => {
    year = y;
    setYear(y);
  };
  return layer;
}

/**
 * London's layers, in drawing order: the ground's water mask (terrain.ts;
 * draws nothing, and only works when the hills are on); the land, the
 * Thames, the docks and the embankments; the ordinary city (fabric-style.ts);
 * the tall buildings (towers.json); the landmarks before 1900 (Londinium,
 * the Tower, the abbey, the two St Paul's, the bridges, Parliament) and the
 * modern ones (the power stations, the Festival, the towers of the City
 * and Canary Wharf, the Olympic Park); the railways, ships and planes, and
 * the city's own traffic (transport-extra.ts: the streets' coaches and red
 * buses, the river's wherries, the cable car); the moments (Boudica, the
 * Great Fire, the frost fair, the Blitz, the Festival, the millennium, the
 * Olympics); the sky and the light; the names.
 */
export const londonLayers = (): CityLayer[] => [
  groundMask(),
  land(),
  blackedOut(fabric()),
  blackedOut(towers()),
  landmarksEarly(),
  landmarksModern(),
  transport(),
  transportExtra(),
  moments(),
  atmosphere(),
  labels(),
];
