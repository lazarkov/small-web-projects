import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * San Francisco's own ships, modelled in metres (bow toward +x, waterline
 * y 0) and scaled to scene units (10 m), for the transport layer's fleet
 * (CityConfig.transport.fleet's `model`) and the ferries and the Gold Rush
 * anchorage of transport-extra.ts: the Spanish supply ships and the Yankee
 * hide traders' brigs, the Gold Rush's square-riggers and clippers (under
 * sail, or lying abandoned in the cove with bare yards), the bay's scow
 * schooners, the Pacific Mail's side-wheel steamers, the river steamers to
 * Sacramento, the bay's ferries - the early side-wheelers, the big
 * double-ended white ferries with their walking beams (the Eureka, 1890),
 * the Key System's, the auto ferries, Golden Gate Transit's boats and the
 * catamarans of today, the Alcatraz launch and excursion boats - Matson's
 * white liners, the navy's grey cruisers, tugs, cruise ships, and the
 * sailing yachts of the bay. Plain vertex colours; aLit parts (windows,
 * lamps) glow at night.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);

export interface ShipModel {
  geo: BufferGeometry;
  /** Length in scene units. */
  length: number;
  /** Funnel tops (scene units, local) for smoke. */
  funnels: [number, number, number][];
}

const WOOD = 0x3a2a1e;
const SAIL = 0xe6dfcc;
const LAMP = 0xffc070;
const WHITE = 0xf0eee6;
const GLASS = 0x2a3036;

/** A hull lofted from stern (-x) to bow (+x): sections [x, half beam, deck height], keel at -draft. */
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number, band?: [number, number, number]): void {
  const ring = ([, w, top]: [number, number, number]): [number, number][] => [
    [w, top], [w * 0.94, 0.2], [w * 0.55, -draft], [-w * 0.55, -draft], [-w * 0.94, 0.2], [-w, top],
  ];
  k.loft(secs.map((s) => s[0]), secs.map(ring), color);
  if (band) {
    const [y0, y1, c] = band;
    const strip = secs.map(([, w, top]) => {
      const a = Math.min(y0, top - 0.05);
      const b = Math.min(y1, top);
      return [[w * 1.015, b], [w * 1.015, a], [-w * 1.015, a], [-w * 1.015, b]] as [number, number][];
    });
    k.loft(secs.map((s) => s[0]), strip, c, 0, false);
  }
}

/** A square-rigged mast: the pole, the yards, and the sails set (or furled: bare yards) by `tiers`. */
function squareMast(k: Kit, x: number, deck: number, h: number, span: number, tiers: number, set: boolean): void {
  k.cyl(x, deck + h / 2, 0, 0.32 + h * 0.006, h, 'y', WOOD, 6);
  const step = (h * 0.86) / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = deck + h * 0.12 + step * (i + 0.5);
    const w = span * (1 - i * 0.17);
    k.cyl(x, y + step * 0.48, 0, 0.16, w * 1.08, 'z', WOOD, 5);
    if (set) k.box(x + 0.4, y, 0, 0.2, step * 0.9, w, SAIL);
    else k.box(x, y + step * 0.42, 0, 0.5, 0.5, w * 0.95, 0xd8d0bc);
  }
}

/** Double-ended ferry upperworks: a long saloon deck, pilot houses at both ends, a funnel and a walking beam amidships. */
function ferryWorks(k: Kit, len: number, beam: number, deck: number, hullCol: number, trim: number, beamEngine: boolean, funnelH: number): [number, number, number][] {
  const L = len / 2;
  // Main deck house and the saloon deck above it (windows lit at night).
  k.box(0, deck + 1.5, 0, len * 0.86, 3, beam * 1.7, WHITE).box(0, deck + 1.7, 0, len * 0.84, 1.1, beam * 1.72, GLASS, 0.7);
  k.box(0, deck + 4.4, 0, len * 0.62, 2.8, beam * 1.4, WHITE).box(0, deck + 4.6, 0, len * 0.6, 1.0, beam * 1.42, GLASS, 0.7);
  k.box(0, deck + 5.9, 0, len * 0.66, 0.3, beam * 1.55, 0xd8d6ce).box(0, deck + 0.42, 0, len * 0.9, 0.22, beam * 2.03, trim);
  // Guards (the overhanging sponsons of a ferry), in the hull colour.
  k.box(0, deck + 0.05, 0, len * 0.9, 0.5, beam * 2.0, hullCol);
  // Pilot houses at both ends.
  for (const s of [-1, 1]) k.box(s * (L * 0.55), deck + 7.0, 0, 3.2, 2.2, 3.6, WHITE).box(s * (L * 0.55 + 1.62), deck + 7.1, 0, 0.1, 1.0, 3.2, GLASS, 0.6);
  // The funnel, and the walking beam's A-frame and beam.
  k.cyl(-1.5, deck + 6 + funnelH / 2, 0, 1.1, funnelH, 'y', 0x1e1e1e, 10);
  if (beamEngine) {
    k.box(3, deck + 8.5, 0, 0.4, 5, 0.4, 0x2a2a2a, 0, 0, 0.18).box(3, deck + 8.5, 0, 0.4, 5, 0.4, 0x2a2a2a, 0, 0, -0.18);
    k.box(3, deck + 11, 0, 8, 0.6, 0.5, 0x2a2a2a);
  }
  k.box(0, deck + 6.4, 0, 0.6, 0.6, 0.6, LAMP, 1);
  return [[-0.15, (deck + 6 + funnelH) / 10, 0]];
}

/** Each model by name. */
export function sfShip(type: string): ShipModel {
  const k = new Kit();
  let length = 3;
  let funnels: [number, number, number][] = [];
  switch (type) {
    case 'squareRig':
    case 'hulk': {
      // A full-rigged ship of the Gold Rush (1849-1890s): a clipper's long black hull with a white band, three masts.
      // 'hulk': the same lying abandoned in the cove, yards bare and sails gone.
      const set = type === 'squareRig';
      length = 5;
      hull(k, [[-24, 4.6, 5.2], [-18, 5.4, 4.4], [0, 5.8, 4.0], [14, 5.0, 4.2], [22, 2.4, 4.8], [26, 0.3, 5.6]], 3.4, 0x1a1a1a, [3.2, 3.8, 0xe8e2d0]);
      k.box(-19, 5.6, 0, 7, 1.6, 8.6, 0x6a5038).box(-23.4, 6.4, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 12, 4, 30, 15, 4, set);
      squareMast(k, -1, 4, 36, 17, 4, set);
      squareMast(k, -13, 4, 27, 12, 3, set);
      k.box(30, 6.5, 0, 10, 0.5, 0.5, WOOD, 0, 0, 0.22);
      if (set) k.box(30, 13, 0, 9, 13, 0.12, SAIL, 0, 0, 0.5);
      break;
    }
    case 'brig': {
      // A brig: the Spanish supply ships, the Boston hide traders on the coast (1820s-1840s), the whalers off Sausalito.
      length = 3;
      hull(k, [[-14, 3.6, 4.6], [-10, 4.2, 3.8], [0, 4.4, 3.4], [9, 3.8, 3.6], [13, 1.8, 4.2], [15.5, 0.3, 5.0]], 2.6, 0x3c2a1c, [2.6, 3.2, 0xc8b88a]);
      k.box(-11.5, 4.8, 0, 4, 1.4, 6.6, 0x4a3422).box(-14, 5.6, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 6, 3.4, 22, 11, 3, true);
      squareMast(k, -4, 3.4, 25, 12, 3, true);
      k.box(-9, 12, 0, 6, 9, 0.12, SAIL);
      k.box(18, 5.4, 0, 7, 0.4, 0.4, WOOD, 0, 0, 0.25);
      break;
    }
    case 'scow': {
      // A scow schooner (1850s-1920s): a flat, square-ended hull carrying hay, bricks and lumber round the bay; two gaff sails.
      length = 2;
      hull(k, [[-10, 3.4, 1.6], [-9, 3.8, 1.4], [8, 3.8, 1.4], [10, 3.2, 1.7]], 1.0, 0x4a4036);
      k.box(-1, 2.4, 0, 9, 1.6, 5.4, 0xa88a4a);
      k.box(-8.2, 2.3, 0, 2.6, 1.3, 3.4, 0x6a5038).box(-9, 2.6, 0, 0.4, 0.4, 0.4, LAMP, 1);
      k.cyl(4, 11, 0, 0.25, 20, 'y', WOOD, 6).cyl(-4, 11.5, 0, 0.25, 21, 'y', WOOD, 6);
      k.box(1.2, 10, 0, 5.4, 12, 0.12, 0xc8b898).box(-6.8, 10.5, 0, 5.6, 13, 0.12, 0xc8b898);
      k.box(9.5, 8, 0, 5, 10, 0.12, 0xc8b898, 0, 0, 0.45);
      break;
    }
    case 'pacificMail': {
      // A Pacific Mail side-wheel steamer (1849-1870s): black wooden hull, paddle boxes, one funnel, two masts.
      length = 7;
      hull(k, [[-34, 5.4, 5.6], [-26, 6.4, 5.0], [0, 7.0, 4.8], [22, 6.2, 5.0], [32, 2.8, 5.6], [36, 0.4, 6.2]], 4.2, 0x161616, [4.0, 4.6, 0xd8d0b8]);
      k.box(-4, 7.1, 0, 44, 2.6, 10, WHITE).box(-4, 7.3, 0, 43, 1.0, 10.1, GLASS, 0.7);
      for (const z of [-7.8, 7.8]) k.cyl(2, 4.2, z, 6, 2.4, 'z', 0x1e1e1e, 14);
      k.cyl(2, 14.5, 0, 1.3, 11, 'y', 0x1e1e1e, 10);
      k.cyl(18, 18, 0, 0.35, 28, 'y', WOOD, 6).cyl(-18, 17, 0, 0.32, 26, 'y', WOOD, 6);
      k.box(17.6, 14, 0, 4, 12, 0.12, SAIL).box(-18.4, 13, 0, 4, 11, 0.12, SAIL);
      funnels = [[0.2, 2.0, 0]];
      break;
    }
    case 'riverboat': {
      // A river steamer to Sacramento and Stockton (1850-1940; the Delta King and Delta Queen, 1927): white, tiers of decks, a stern wheel.
      length = 7.5;
      hull(k, [[-36, 6.0, 2.0], [-30, 6.8, 1.8], [0, 7.2, 1.6], [26, 6.0, 1.8], [36, 1.0, 2.4], [38, 0.3, 2.6]], 1.4, WHITE);
      k.box(-2, 4.0, 0, 62, 3.8, 13.6, WHITE).box(-2, 4.2, 0, 61, 1.3, 13.7, GLASS, 0.75);
      k.box(-4, 7.6, 0, 52, 3.2, 12, WHITE).box(-4, 7.8, 0, 51, 1.2, 12.1, GLASS, 0.75);
      k.box(-6, 10.6, 0, 26, 2.6, 9, WHITE).box(-6, 10.8, 0, 25, 1.0, 9.1, GLASS, 0.7);
      k.box(10, 13.2, 0, 4.4, 2.6, 4.4, WHITE).box(12.25, 13.3, 0, 0.1, 1.0, 4, GLASS, 0.6);
      for (const z of [-2.4, 2.4]) k.cyl(18, 17, z, 0.8, 16, 'y', 0x1e1e1e, 8);
      k.box(-36, 3, 0, 4, 7, 12, 0x9a2a22);
      funnels = [[1.8, 2.5, -0.24], [1.8, 2.5, 0.24]];
      break;
    }
    case 'sidewheel': {
      // The early bay ferries (1850s-1880s): a double-ended side-wheeler, white, a walking beam over its paddle boxes.
      length = 6;
      hull(k, [[-30, 3.6, 3.0], [-24, 5.4, 2.6], [0, 6.0, 2.4], [24, 5.4, 2.6], [30, 3.6, 3.0]], 2.2, 0x2a2a2a);
      funnels = ferryWorks(k, 58, 6, 2.6, 0x2a2a2a, 0x3a3a3a, true, 7);
      for (const z of [-7.4, 7.4]) k.cyl(0, 3.6, z, 4.6, 2.6, 'z', WHITE, 14);
      break;
    }
    case 'bayFerry':
    case 'keyFerry': {
      // The great double-ended ferries (1888-1958: the Southern Pacific's Eureka, Berkeley...; the Key System's, 1903-39, orange-trimmed).
      length = 7.6;
      const trim = type === 'keyFerry' ? 0xd9822b : 0x5a6a5a;
      hull(k, [[-38, 4.2, 3.2], [-30, 6.6, 2.8], [0, 7.2, 2.6], [30, 6.6, 2.8], [38, 4.2, 3.2]], 2.6, 0x2a2a2a, [2.2, 2.8, trim]);
      funnels = ferryWorks(k, 72, 7.2, 2.8, 0xe8e6de, trim, type === 'bayFerry', 8);
      break;
    }
    case 'autoFerry': {
      // The Golden Gate Ferry Company's car ferries (1922-1941): double-ended steel, an open car deck, a cabin above, two funnels.
      length = 7;
      hull(k, [[-35, 5.0, 3.0], [-28, 7.0, 2.6], [0, 7.4, 2.5], [28, 7.0, 2.6], [35, 5.0, 3.0]], 2.4, 0x2a2a2a);
      k.box(0, 3.2, 0, 64, 0.4, 14.2, 0x8a8a82);
      for (const z of [-6.6, 6.6]) k.box(0, 4.6, z, 60, 2.6, 0.6, WHITE);
      k.box(0, 7.2, 0, 46, 2.4, 12, WHITE).box(0, 7.4, 0, 45, 1.0, 12.1, GLASS, 0.7);
      for (const s of [-1, 1]) k.box(s * 20, 9.4, 0, 3.4, 2, 3.6, WHITE).box(s * 21.7, 9.5, 0, 0.1, 0.9, 3.2, GLASS, 0.6);
      k.cyl(-4, 12, 0, 0.9, 6, 'y', 0x1e1e1e, 8).cyl(4, 12, 0, 0.9, 6, 'y', 0x1e1e1e, 8);
      funnels = [[-0.4, 1.5, 0], [0.4, 1.5, 0]];
      break;
    }
    case 'ggFerry': {
      // Golden Gate Transit's ferries (1970; the Spaulding boats of 1976): a white monohull with a sharp bow, two decks of windows.
      length = 5;
      hull(k, [[-24, 4.6, 3.0], [-18, 5.2, 2.8], [6, 5.2, 2.8], [18, 3.6, 3.2], [25, 0.4, 3.8]], 1.8, WHITE, [1.0, 1.6, 0x2a3e6a]);
      k.box(-2, 4.6, 0, 34, 3.0, 9.6, WHITE).box(-2, 4.8, 0, 33, 1.3, 9.7, GLASS, 0.75);
      k.box(-4, 7.4, 0, 22, 2.4, 8, WHITE).box(-4, 7.6, 0, 21, 1.1, 8.1, GLASS, 0.75);
      k.box(4, 9.4, 0, 6, 1.8, 6, WHITE).box(7.05, 9.5, 0, 0.1, 0.9, 5.4, GLASS, 0.6);
      k.box(-8, 9.2, 0, 3, 2.4, 2, 0x2a3e6a);
      break;
    }
    case 'catamaran': {
      // A fast catamaran ferry (1998 on): twin white hulls, a wide deck house of windows.
      length = 4.2;
      for (const z of [-4.2, 4.2]) k.box(0, 0.5, z, 40, 2.6, 2.6, WHITE).box(19.5, 0.9, z, 3, 1.8, 2.2, WHITE, 0, 0, 0.5);
      k.box(-1, 2.8, 0, 36, 2.4, 11, WHITE).box(-1, 3.1, 0, 35, 1.2, 11.1, GLASS, 0.75);
      k.box(-4, 5.4, 0, 22, 2.2, 9, WHITE).box(-4, 5.6, 0, 21, 1.0, 9.1, GLASS, 0.75);
      k.box(4, 7.2, 0, 6, 1.4, 5, WHITE).box(7, 7.3, 0, 0.1, 0.8, 4.6, GLASS, 0.6);
      break;
    }
    case 'smallFerry': {
      // An excursion boat (Tiburon, Angel Island, Alcatraz): white, two decks, an open top deck.
      length = 3.2;
      hull(k, [[-15, 3.6, 2.6], [-11, 4.0, 2.4], [4, 4.0, 2.4], [12, 2.6, 2.8], [16, 0.3, 3.2]], 1.6, WHITE, [0.9, 1.4, 0x1e3a6a]);
      k.box(-1, 3.8, 0, 22, 2.6, 7.4, WHITE).box(-1, 4.0, 0, 21, 1.2, 7.5, GLASS, 0.75);
      k.box(-2, 6.2, 0, 16, 2.0, 6.6, WHITE).box(-2, 6.3, 0, 15, 0.9, 6.7, GLASS, 0.7);
      k.box(4, 7.8, 0, 4, 1.4, 4, WHITE);
      break;
    }
    case 'launch': {
      // The prison's boat (the Warden Johnston, 1945; the McDowell before): a small grey launch.
      length = 2.2;
      hull(k, [[-10, 2.6, 2.0], [-6, 3.0, 1.8], [4, 3.0, 1.8], [9, 1.6, 2.2], [11, 0.3, 2.6]], 1.2, 0x6a7076);
      k.box(-1, 3.0, 0, 9, 2.2, 4.6, 0xe0ded6).box(-1, 3.2, 0, 8.6, 0.9, 4.7, GLASS, 0.7);
      k.cyl(-3, 5, 0, 0.5, 2.4, 'y', 0x2a2a2a, 8);
      break;
    }
    case 'liner': {
      // A Matson liner to Hawaii (the Malolo 1927, the Lurline 1932): a white hull, two buff funnels.
      length = 19;
      hull(k, [[-92, 9, 13], [-80, 11, 12], [0, 12, 12], [60, 11, 12.4], [86, 4, 13.5], [96, 0.5, 14.5]], 8.5, WHITE, [0.6, 1.4, 0x6a2a22]);
      k.box(-6, 15.6, 0, 120, 6, 21, WHITE).box(-6, 15.6, 0, 118, 1.2, 21.2, GLASS, 0.8);
      k.box(-10, 21.2, 0, 92, 5, 19, WHITE).box(-10, 21.4, 0, 90, 1.1, 19.2, GLASS, 0.8);
      k.box(28, 25.6, 0, 10, 4, 16, WHITE).box(33.1, 25.8, 0, 0.1, 1.2, 14, GLASS, 0.6);
      for (const x of [8, -22]) k.cyl(x, 30, 0, 3.6, 13, 'y', 0xd8b878, 12).cyl(x, 36.6, 0, 3.7, 1.4, 'y', 0x1a1a1a, 12);
      k.cyl(50, 32, 0, 0.5, 22, 'y', 0x3a3a3a, 6).cyl(-58, 30, 0, 0.5, 18, 'y', 0x3a3a3a, 6);
      funnels = [[0.8, 3.7, 0], [-2.2, 3.7, 0]];
      break;
    }
    case 'navy': {
      // A navy cruiser (Mare Island, Hunters Point and Alameda, 1941-1990s): haze grey, turrets, a tower mast, two funnels.
      length = 18;
      hull(k, [[-88, 8, 8], [-76, 9.6, 7.4], [0, 10, 7], [60, 9, 7.6], [82, 3.6, 9], [92, 0.4, 10.4]], 7, 0x7a8288);
      for (const x of [50, 34, -54]) k.box(x, 9.4, 0, 9, 3.2, 8, 0x6e767c).box(x + 6, 9.8, 0, 8, 0.6, 0.6, 0x5a6066);
      k.box(4, 12, 0, 46, 7, 13, 0x7a8288).box(14, 19, 0, 12, 8, 9, 0x7a8288).box(18, 22, 0, 2, 1, 7, GLASS, 0.5);
      k.cyl(12, 32, 0, 0.7, 20, 'y', 0x5a6066, 6);
      k.cyl(-2, 20, 0, 2.6, 9, 'y', 0x6e767c, 10).cyl(-14, 20, 0, 2.6, 9, 'y', 0x6e767c, 10);
      funnels = [[-0.2, 2.45, 0], [-1.4, 2.45, 0]];
      break;
    }
    case 'tug': {
      // A harbour tug (Crowley's, the Red Stack tugs): black hull, a white house, a red-banded stack.
      length = 2.6;
      hull(k, [[-12, 3.6, 2.6], [-8, 4.4, 2.0], [3, 4.6, 2.0], [10, 3.0, 2.6], [13, 0.3, 3.4]], 2.4, 0x1e1e1e, [0.6, 1.0, 0x8a2a22]);
      k.box(-1, 3.6, 0, 9, 2.6, 6, WHITE).box(1.6, 5.6, 0, 3.6, 1.8, 4.2, WHITE).box(3.45, 5.7, 0, 0.1, 0.8, 3.8, GLASS, 0.6);
      k.cyl(-2.4, 7.4, 0, 0.8, 3.4, 'y', 0xb03a2a, 8).cyl(-2.4, 9.3, 0, 0.82, 0.6, 'y', 0x1a1a1a, 8);
      funnels = [[-0.24, 0.96, 0]];
      break;
    }
    case 'cruise': {
      // A cruise ship (the cruise terminal at Pier 35, Pier 27 from 2014): a tall white block of decks.
      length = 29;
      hull(k, [[-140, 15, 14], [-125, 16, 13], [0, 16.5, 13], [100, 15, 13.6], [134, 5, 15], [146, 0.5, 16]], 8.5, WHITE, [0.4, 1.4, 0x1e2a3e]);
      k.box(-12, 25, 0, 230, 24, 31, WHITE);
      for (let i = 0; i < 6; i++) k.box(-12, 16 + i * 3.6, 0, 228, 1.0, 31.2, GLASS, 0.85);
      k.box(80, 33, 0, 30, 8, 28, WHITE).box(95.1, 34, 0, 0.1, 2, 26, GLASS, 0.6);
      k.box(-90, 41, 0, 12, 10, 8, 0x1e2a3e);
      break;
    }
    case 'yacht': {
      // A sailing yacht on the bay (the St. Francis Yacht Club, 1927; the bay full of sails from the 1950s).
      length = 1.2;
      hull(k, [[-5, 1.4, 1.0], [-3, 1.7, 0.9], [2, 1.6, 0.9], [5, 0.9, 1.1], [6.5, 0.2, 1.3]], 1.2, 0xf4f4f0);
      k.box(-1.5, 1.4, 0, 3, 0.7, 1.8, 0xe8e4dc);
      k.cyl(0.6, 7.5, 0, 0.1, 13, 'y', 0xb0b0b0, 5);
      k.box(-1.6, 6.5, 0, 4.2, 9.5, 0.08, 0xf6f4ee, 0, 0, -0.05).box(3.2, 6, 0, 3.4, 9.5, 0.08, 0xf2f0ea, 0, 0, 0.32);
      break;
    }
    default:
      k.box(0, 1, 0, 20, 2, 5, 0x5a5a5a);
      length = 2;
  }
  return { geo: k.transform(M).build(), length, funnels };
}

/** A fleet model hook (CityConfig.transport.fleet's `model`). */
export const shipModel = (type: string) => () => sfShip(type);
