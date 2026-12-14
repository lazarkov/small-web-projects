/**
 * Dev only (fabric.ts loads it for ?fabkit): the kit's building types laid
 * out on the current city's ground, one type per 300 m patch, so a city
 * agent can look at them before writing a style. ?fabkit=haussmann,tenement
 * shows only those.
 */
import { KIT } from './fabric-kit';
import type { FabricStyle } from './fabric-style';

const FLOORS: Record<string, [number, number]> = { haussmann: [5, 6], parisFaubourg: [4, 5], londonTerrace: [3, 4], londonStucco: [4, 5], timberFrame: [2, 3], brownstone: [3, 4], tenement: [5, 6], loft: [5, 7], colonial: [2, 3], victorian: [2, 3], sfFlats: [3, 3], bungalow: [1, 1], spanish: [1, 2], dingbat: [2, 3], ranch: [1, 1], shikumen: [2, 2], laneShop: [2, 3], deco: [6, 9], apartments: [6, 10], stoneOffice: [8, 12], glassOffice: [10, 16], warehouse: [3, 5], shed: [1, 1] };

export function kitShowcase(only: string): FabricStyle {
  const ids = Object.keys(KIT);
  const list = only ? only.split(',').filter((id) => id in KIT) : ids;
  if (!list.length) list.push(...ids);
  return {
    id: `kit-${list.join('-')}`,
    types: Object.values(KIT),
    districts: [{ kind: 'mix' }],
    kinds: { mix: { block: { u: [70, 20], v: [42, 6], street: 10 }, passes: [{ salt: 1, fill: [{ layout: 'perimeter', lot: [6, 10], depth: [13, 4], back: 0, rows: false }] }] } },
    pick: (_role, _y, c) => {
      const cell = Math.floor((c.lon * 90.4) / 0.3) * 7 + Math.floor((c.lat * 111) / 0.3) * 13;
      const id = list[((cell % list.length) + list.length) % list.length];
      const [a, b] = FLOORS[id] ?? [3, 5];
      return { type: id, floors: a + Math.floor(c.R() * (b - a + 1)) };
    },
  };
}
