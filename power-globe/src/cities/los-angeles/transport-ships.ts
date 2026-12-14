import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * Los Angeles's own ships, modelled in metres (bow toward +x, waterline at
 * y 0) and scaled to scene units (10 m), vertex-coloured with lit parts
 * (aLit) that glow at night - for CityConfig.transport.fleet's `model` and
 * transport-extra.ts:
 *
 * - brig: a Boston hide-and-tallow brig of the 1820s-40s (the Pilgrim of
 *   Dana's Two Years Before the Mast), two masts, square sails;
 * - schooner: a three-masted lumber schooner of the "lumber port" (1870s-1920s),
 *   fore-and-aft sails, deck load of timber;
 * - catalina: the white excursion steamers to Catalina Island (the SS Avalon
 *   of 1920, the SS Catalina of 1924-1975), one funnel;
 * - tanker: an oil tanker (the Signal Hill and Wilmington fields, from the 1920s),
 *   its bridge and engines aft;
 * - battleship: a battleship of the Battle Fleet (1919-1940): grey, two cage or
 *   tripod masts, four turrets;
 * - yacht: a sailing yacht (Marina del Rey, 1965);
 * - gondola: a gondola on the Venice canals (1905);
 * - ferryboat: the small double-ended ferry across the Main Channel to Terminal Island.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);

export type LAShip = 'brig' | 'schooner' | 'catalina' | 'tanker' | 'battleship' | 'yacht' | 'gondola' | 'ferryboat';

/** A hull lofted from stern (-x) to bow (+x): sections [x, half beam, deck height], keel at -draft. */
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number): void {
  const xs = secs.map((s) => s[0]);
  const rings = secs.map(([, w, top]) => [
    [w, top], [w * 0.94, 0.2], [w * 0.55, -draft], [-w * 0.55, -draft], [-w * 0.94, 0.2], [-w, top],
  ] as [number, number][]);
  k.loft(xs, rings, color);
}

const SAIL = 0xe6dfcc;
const SPAR = 0x3a2a1e;
const NAVY = 0x7d858c;
const NAVY_DARK = 0x5c636a;

export function laShip(type: LAShip): { geo: BufferGeometry; length: number; funnels: [number, number, number][] } {
  const k = new Kit();
  let length = 1;
  let funnels: [number, number, number][] = [];
  switch (type) {
    case 'brig': {
      length = 3.2;
      hull(k, [[-15, 3.4, 3.2], [-10, 3.9, 2.6], [0, 4.2, 2.4], [9, 3.6, 2.6], [13, 2.0, 3.2], [16, 0.3, 3.8]], 2.4, 0x1e1a16);
      k.box(0, 2.0, 3.95, 26, 0.5, 0.1, 0xd8d0b8).box(0, 2.0, -3.95, 26, 0.5, 0.1, 0xd8d0b8) // the painted strake
        .box(18, 4.6, 0, 7, 0.3, 0.3, SPAR, 0, 0, 0.25) // bowsprit
        .box(-12.5, 3.6, 0, 4, 1.2, 6, 0x5a4030); // the after house
      for (const [x, h] of [[5, 24], [-5, 26]] as [number, number][]) {
        k.cyl(x, 2.4 + h / 2, 0, 0.3, h, 'y', SPAR, 6);
        for (const [y, w] of [[h * 0.4, 13], [h * 0.65, 10], [h * 0.88, 6.5]] as [number, number][]) {
          k.cyl(x, 2.4 + y, 0, 0.16, w, 'z', SPAR, 5).box(x + 0.4, 2.4 + y - h * 0.11, 0, 0.18, h * 0.2, w * 0.92, SAIL);
        }
      }
      k.box(-15.5, 4.2, 0, 0.5, 0.5, 0.5, 0xffc070, 1);
      break;
    }
    case 'schooner': {
      length = 5.2;
      hull(k, [[-25, 4.6, 3.4], [-18, 5.2, 2.8], [0, 5.6, 2.6], [15, 5.0, 2.8], [21, 2.8, 3.4], [26, 0.3, 4.2]], 3, 0x2a2622);
      // Deck load of lumber, the small deckhouse aft.
      k.box(-2, 3.6, 0, 30, 1.8, 8.4, 0xb08858).box(-20, 3.9, 0, 5, 2, 6, 0xe2dccc).box(-20, 4.0, 0, 5.1, 0.7, 6.1, 0x2a2e30, 0.5)
        .box(29, 4.5, 0, 9, 0.35, 0.35, SPAR, 0, 0, 0.2);
      for (const [x, h] of [[11, 30], [0, 31], [-11, 29]] as [number, number][]) {
        k.cyl(x, 2.6 + h / 2, 0, 0.32, h, 'y', SPAR, 6)
          // A gaff sail aft of each mast (fore-and-aft rig): a thin slab along the centre line.
          .box(x - 5, 2.6 + 4 + (h - 6) * 0.45, 0, 9.5, (h - 6) * 0.85, 0.18, SAIL);
      }
      k.box(18, 12, 0, 10, 15, 0.16, SAIL, 0, 0, -0.55); // the jibs
      k.box(-25.5, 4.4, 0, 0.5, 0.5, 0.5, 0xffc070, 1);
      break;
    }
    case 'catalina': {
      // SS Catalina (1924): 92 m, white, a tall buff funnel, three decks of promenades.
      length = 9.2;
      hull(k, [[-46, 6.5, 5], [-36, 7, 4.6], [0, 7.2, 4.4], [32, 6.6, 4.6], [41, 3.4, 5.2], [47, 0.4, 6]], 3.6, 0xf2f0ea);
      k.box(0, 1.2, 7.25, 90, 0.8, 0.1, 0x2a2a2a).box(0, 1.2, -7.25, 90, 0.8, 0.1, 0x2a2a2a);
      for (const [x0, x1, y, w] of [[-38, 30, 5, 13], [-32, 22, 8, 12], [-20, 12, 11, 10]] as [number, number, number, number][]) {
        k.box((x0 + x1) / 2, y + 1.5, 0, x1 - x0, 3, w, 0xf4f2ec).box((x0 + x1) / 2, y + 1.7, 0, x1 - x0 + 0.3, 1.2, w + 0.3, 0x2c3238, 0.8);
      }
      k.box(14, 15.5, 0, 5, 3, 6, 0xf4f2ec).box(14, 15.8, 0, 5.2, 1.1, 6.2, 0x2c3238, 0.6);
      k.cyl(-4, 18, 0, 2.2, 8, 'y', 0xd8b878, 12).cyl(-4, 22.4, 0, 2.3, 1.2, 'y', 0x1a1a1a, 12);
      k.cyl(22, 19, 0, 0.3, 14, 'y', SPAR, 6).cyl(-30, 17, 0, 0.3, 12, 'y', SPAR, 6);
      funnels = [[-0.4, 2.3, 0]];
      break;
    }
    case 'tanker': {
      length = 18;
      hull(k, [[-90, 11, 7], [-78, 12, 6.5], [0, 12.5, 6.5], [70, 12, 6.8], [84, 6, 7.6], [91, 0.5, 8.5]], 9, 0x2a2e32);
      k.box(0, -1.2, 12.42, 176, 2.2, 0.1, 0x7a2a22).box(0, -1.2, -12.42, 176, 2.2, 0.1, 0x7a2a22); // boot topping
      k.box(-4, 7.2, 0, 140, 1.2, 1.6, 0x6a6e70); // the catwalk and the pipes on the deck
      for (let x = -60; x <= 60; x += 15) k.box(x, 7.4, 0, 2, 1.6, 18, 0x8a8e90);
      k.box(-76, 12, 0, 14, 11, 20, 0xece8de).box(-76, 14, 0, 14.3, 1.4, 20.3, 0x2a3036, 1).box(-76, 18, 0, 10, 1, 24, 0xece8de);
      k.cyl(-84, 18, 0, 2.4, 9, 'y', 0x2a2a2a, 10).cyl(-84, 21.5, 0, 2.5, 1.8, 'y', 0xb83a26, 10);
      k.box(80, 9, 0, 4, 4, 6, 0xece8de);
      funnels = [[-8.4, 2.3, 0]];
      break;
    }
    case 'battleship': {
      // A Colorado / Tennessee class battleship (190 m): cage masts, two funnels joined in one, four twin turrets.
      length = 19;
      hull(k, [[-95, 13, 7.5], [-80, 14.5, 7], [-20, 16, 7], [40, 15, 7.5], [80, 9, 9], [97, 0.6, 11]], 9, NAVY);
      k.box(0, 0.4, 0, 186, 0.6, 26, NAVY_DARK);
      for (const [x, y] of [[62, 9.5], [44, 13], [-46, 13], [-64, 9.5]] as [number, number][]) {
        k.cyl(x, y, 0, 6, 3, 'y', NAVY, 14);
        for (const z of [-1.5, 1.5]) k.cyl(x + (x > 0 ? 9 : -9), y + 0.6, z, 0.5, 14, 'x', NAVY_DARK, 6);
      }
      k.box(4, 11, 0, 50, 8, 18, NAVY).box(20, 16, 0, 12, 6, 10, NAVY);
      k.cyl(-2, 20, 0, 3.2, 12, 'y', NAVY_DARK, 12).cyl(-2, 26.4, 0, 3.3, 1, 'y', 0x1e1e1e, 12);
      // The cage masts with their fire-control tops.
      for (const [x, h] of [[26, 34], [-22, 30]] as [number, number][]) {
        k.cyl(x, 7 + h / 2, 0, 2.4, h, 'y', NAVY_DARK, 8, 0, 1.5).box(x, 7 + h + 2, 0, 6, 4, 6, NAVY).box(x, 7 + h + 2.2, 0, 6.1, 1.2, 6.1, 0x2a2e30, 0.6);
      }
      k.box(-96, 9, 0, 0.6, 0.6, 0.6, 0xffd090, 1).box(97, 12, 0, 0.6, 0.6, 0.6, 0xffd090, 1);
      funnels = [[-0.2, 2.7, 0]];
      break;
    }
    case 'yacht': {
      length = 1.2;
      hull(k, [[-5.5, 1.5, 0.9], [-2, 1.8, 0.8], [2, 1.6, 0.8], [5, 0.8, 1.0], [6.3, 0.1, 1.2]], 0.9, 0xf4f4f2);
      k.box(-0.8, 1.3, 0, 3.4, 0.8, 1.9, 0xe8e6e0).box(-0.8, 1.4, 0, 3.5, 0.35, 1.95, 0x24303a, 0.5)
        .cyl(0.8, 8, 0, 0.09, 14, 'y', 0xc8ccd0, 5)
        .box(-1.8, 7.6, 0, 5, 11, 0.06, 0xf2f0ea, 0, 0, 0.05)
        .box(3.4, 6.8, 0, 4.6, 10.5, 0.06, 0xf2f0ea, 0, 0, -0.38);
      break;
    }
    case 'gondola': {
      // A Venetian gondola, black, with its gondolier at the stern.
      length = 1.1;
      hull(k, [[-5.5, 0.15, 1.4], [-4, 0.65, 0.65], [0, 0.72, 0.55], [4, 0.6, 0.65], [5.5, 0.12, 1.6]], 0.35, 0x121212);
      k.box(0.4, 0.75, 0, 1.6, 0.5, 1.1, 0x6a2a22).box(-3.9, 1.6, 0.15, 0.4, 1.6, 0.4, 0x2a2a3a).box(-3.9, 2.5, 0.15, 0.32, 0.32, 0.32, 0xd8b090)
        .box(5.6, 1.7, 0, 0.2, 0.9, 0.08, 0xd8d0b8);
      break;
    }
    case 'ferryboat': {
      // A double-ended ferry for cars and foot passengers (some 45 m).
      length = 4.6;
      hull(k, [[-23, 2, 2.2], [-20, 6, 1.8], [0, 6.5, 1.6], [20, 6, 1.8], [23, 2, 2.2]], 2, 0xf0eee6);
      k.box(0, 2.4, 0, 40, 1.4, 12.6, 0x5a5e60) // the car deck
        .box(0, 4.4, 4.8, 36, 2.6, 2.6, 0xf2f0e8).box(0, 4.6, 4.8, 36.2, 1.0, 2.7, 0x2c3238, 0.8)
        .box(0, 4.4, -4.8, 36, 2.6, 2.6, 0xf2f0e8).box(0, 4.6, -4.8, 36.2, 1.0, 2.7, 0x2c3238, 0.8)
        .box(0, 7.4, 0, 8, 2.4, 6, 0xf2f0e8).box(0, 7.6, 0, 8.2, 1, 6.2, 0x2c3238, 0.8)
        .cyl(0, 10.5, 0, 0.9, 3.5, 'y', 0x2a2a2a, 8);
      funnels = [[0, 1.2, 0]];
      break;
    }
  }
  return { geo: k.transform(M).build(), length, funnels };
}

/** A fleet's `model` hook for one of the types above. */
export const shipModel = (type: LAShip) => () => laShip(type);
