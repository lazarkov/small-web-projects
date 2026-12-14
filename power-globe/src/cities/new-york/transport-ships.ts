import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * New York's own ships, modelled in metres (bow toward +x, waterline y 0),
 * scaled to scene units (10 m) for the transport layer's fleets
 * (CityConfig.transport.fleet's `model`) and for the ferries of
 * transport-extra.ts: the Dutch fluyt of New Netherland, the Royal Navy's
 * ships of the line, 18th-century merchantmen, the Hudson River sloop, the
 * packets and clippers of South Street, the Hudson River side-wheel
 * steamboat, the Erie Canal boat, the four-funnelled liners of the 1900s
 * and the three-funnelled ones of the 1930s, the cruise ships of today,
 * harbour tugs; the ferries - the periauger, the double-ended side-wheel
 * ferry, the railroads' ferries, the Staten Island ferries (orange from 1926),
 * the small harbour ferries and today's catamarans. Plain vertex colours; a
 * white body part takes the instance colour where a ferry is tinted.
 */

const M = new Matrix4().makeScale(0.1, 0.1, 0.1);

export interface ShipModel {
  geo: BufferGeometry;
  /** Length in scene units. */
  length: number;
  /** Funnel tops (scene units, local) for smoke. */
  funnels: [number, number, number][];
}

/** A hull lofted from stern (-x) to bow (+x): sections [x, half beam, deck height], keel at -draft. */
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number, band?: [number, number, number], zOff = 0): void {
  const ring = ([, w, top]: [number, number, number]): [number, number][] => [
    [zOff + w, top], [zOff + w * 0.94, 0.2], [zOff + w * 0.55, -draft], [zOff - w * 0.55, -draft], [zOff - w * 0.94, 0.2], [zOff - w, top],
  ];
  k.loft(secs.map((s) => s[0]), secs.map(ring), color);
  // A painted band along the topsides (a gunstrake, a ribbon): a slightly wider loft over a strip.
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

/** A square-rigged mast: the pole, yards and sails set (courses to royals by `tiers`). */
function squareMast(k: Kit, x: number, deck: number, h: number, span: number, tiers: number, sail = 0xe6dfcc, wood = 0x3a2a1e): void {
  k.cyl(x, deck + h / 2, 0, 0.32 + h * 0.006, h, 'y', wood, 6);
  const step = (h * 0.86) / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = deck + h * 0.12 + step * (i + 0.5);
    const w = span * (1 - i * 0.17);
    k.cyl(x, y + step * 0.48, 0, 0.16, w * 1.08, 'z', wood, 5).box(x + 0.4, y, 0, 0.2, step * 0.9, w, sail);
  }
}

/** A fore-and-aft sail: a gaff mainsail or a lateen, a thin sheet along the hull. */
function foreAft(k: Kit, x: number, y: number, len: number, h: number, sail = 0xe6dfcc): void {
  k.box(x, y, 0, len, h, 0.15, sail);
}

/** Night lights: a lit lantern or row of windows (aLit 1). */
const LAMP = 0xffc070;

/** Each model by name. */
export function nyShip(type: string): ShipModel {
  const k = new Kit();
  let length = 3;
  let funnels: [number, number, number][] = [];
  switch (type) {
    case 'fluyt': {
      // A Dutch fluyt of the West India Company (1620s-1690s): the pear-shaped hull, high narrow stern, three masts.
      length = 3.4;
      hull(k, [[-16, 3.0, 6.2], [-13, 3.9, 4.6], [-5, 4.4, 3.4], [6, 4.2, 3.3], [12, 2.8, 3.9], [16, 0.4, 4.8]], 2.6, 0x4a3220, [3.0, 3.6, 0x8a6a2a]);
      k.box(-12.5, 6.4, 0, 6, 2.8, 5.2, 0x5a3c22).box(-15.3, 7.3, 0, 0.8, 2.4, 4, 0x9a7a3a).box(-15.5, 8.3, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 8, 3.4, 20, 11, 2);
      squareMast(k, 0, 3.4, 25, 13, 2);
      k.cyl(-9, 3.4 + 8, 0, 0.26, 16, 'y', 0x3a2a1e, 6);
      foreAft(k, -9.5, 11, 7, 8);
      k.box(19, 5.2, 0, 8, 0.45, 0.45, 0x3a2a1e, 0, 0, 0.3);
      // The prince's flag (orange, white, blue) at the stern.
      k.box(-17.5, 11, 0, 0.12, 0.6, 2.4, 0xd8782a).box(-17.5, 10.4, 0, 0.12, 0.6, 2.4, 0xf0ece0).box(-17.5, 9.8, 0, 0.12, 0.6, 2.4, 0x2a4a8a).cyl(-16.5, 9, 0, 0.08, 5, 'y', 0x3a2a1e, 4);
      break;
    }
    case 'manowar': {
      // A Royal Navy frigate or ship of the line (1660s-1780s): black and ochre, gunports, three masts, the red ensign.
      length = 4.6;
      hull(k, [[-21, 5.0, 6.4], [-16, 5.6, 5.4], [0, 6.0, 5.0], [14, 5.4, 5.2], [20, 2.8, 5.8], [23, 0.4, 6.6]], 3.8, 0x141414, [2.4, 3.8, 0xb08a3a]);
      for (let x = -15; x <= 15; x += 2.6) k.box(x, 3.1, 5.6, 0.9, 0.8, 0.2, 0x5a1c14).box(x, 3.1, -5.6, 0.9, 0.8, 0.2, 0x5a1c14);
      k.box(-18, 7.2, 0, 6, 2.4, 9, 0x1e1a16).box(-21.2, 7.4, 0, 0.6, 2.8, 8, 0xb08a3a).box(-21.5, 8.8, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 12, 5, 30, 15, 3);
      squareMast(k, -1, 5, 34, 17, 3);
      squareMast(k, -13, 5, 25, 11, 2);
      k.box(26, 6.5, 0, 9, 0.5, 0.5, 0x3a2a1e, 0, 0, 0.25);
      k.box(-23.5, 13, 0, 0.12, 2, 3.6, 0xa82a22).cyl(-22.5, 11, 0, 0.08, 6, 'y', 0x3a2a1e, 4);
      break;
    }
    case 'merchantman': {
      // A colonial merchant ship or snow (1680s-1820s): brown hull with a painted strake, three masts.
      length = 3.2;
      hull(k, [[-15, 3.6, 5.0], [-11, 4.2, 4.0], [0, 4.5, 3.6], [10, 4.0, 3.8], [14, 2.0, 4.4], [16.5, 0.3, 5.2]], 2.8, 0x3c2a1c, [2.8, 3.4, 0xd8d0b8]);
      k.box(-12.5, 5.4, 0, 4.5, 1.8, 7, 0x4a3422).box(-15.3, 6.4, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 8, 3.8, 22, 11, 3);
      squareMast(k, -1, 3.8, 26, 13, 3);
      k.cyl(-9.5, 3.8 + 9, 0, 0.24, 18, 'y', 0x3a2a1e, 6);
      foreAft(k, -11, 12, 7, 9);
      k.box(19, 5.6, 0, 7, 0.4, 0.4, 0x3a2a1e, 0, 0, 0.25);
      break;
    }
    case 'sloop': {
      // A Hudson River sloop (1700s-1870s): one tall mast, a great gaff mainsail and a jib, broad and shallow.
      length = 2.2;
      hull(k, [[-10, 3.4, 2.0], [-6, 3.8, 1.7], [2, 3.9, 1.6], [7, 3.0, 1.8], [11, 0.3, 2.4]], 1.4, 0x2a3a30, [1.2, 1.7, 0xc8b88a]);
      k.box(-7.5, 2.6, 0, 4, 1.4, 4.6, 0x6a4a2a).box(-8.8, 3.6, 0, 0.4, 0.5, 0.4, LAMP, 1);
      k.cyl(2, 15, 0, 0.32, 27, 'y', 0x3a2a1e, 6);
      foreAft(k, -3.6, 12, 11, 17);
      k.box(7.6, 11, 0, 7, 15, 0.12, 0xe6dfcc, 0, 0, 0.42);
      k.box(13, 2.6, 0, 7, 0.3, 0.3, 0x3a2a1e, 0, 0, 0.1);
      break;
    }
    case 'clipper': {
      // A packet ship or clipper of South Street (1820s-1870s): long black hull, a white ribbon, three lofty masts.
      length = 6;
      hull(k, [[-28, 5.0, 4.8], [-22, 5.8, 4.2], [0, 6.2, 3.9], [20, 5.4, 4.0], [27, 2.6, 4.6], [31, 0.3, 5.4]], 4.2, 0x121212, [3.0, 3.6, 0xe8e4da]);
      k.box(-24, 5.4, 0, 5, 1.4, 8, 0x2a221c).box(-28.3, 5.8, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 16, 4.2, 40, 19, 4);
      squareMast(k, 0, 4.2, 44, 21, 4);
      squareMast(k, -15, 4.2, 36, 16, 4);
      k.box(36, 7, 0, 12, 0.5, 0.5, 0x3a2a1e, 0, 0, 0.22);
      k.box(34, 13, 0, 13, 16, 0.12, 0xe6dfcc, 0, 0, 0.75);
      break;
    }
    case 'steamboat': {
      // A Hudson River side-wheel steamboat (1810s-1940s): white, long and low, paddle boxes, the walking beam, two funnels.
      length = 8;
      hull(k, [[-40, 6.5, 2.6], [-30, 7.5, 2.4], [0, 8.0, 2.2], [28, 7.0, 2.4], [36, 3.5, 2.8], [41, 0.4, 3.4]], 2, 0x1c1c1c);
      // Guards out over the wheels, two decks of saloons, the pilot house forward.
      k.box(-2, 3.0, 0, 64, 0.6, 22, 0xf0ece2).box(-4, 5.2, 0, 60, 4, 15, 0xf2efe6).box(-4, 5.4, 0, 60.4, 1.2, 15.3, 0x2a2a2a, 1);
      k.box(-6, 8.6, 0, 44, 2.8, 12, 0xf2efe6).box(-6, 8.8, 0, 44.4, 1, 12.3, 0x2a2a2a, 1).box(-6, 10.2, 0, 46, 0.3, 13, 0xd8d0c0);
      k.box(18, 11.4, 0, 4, 2.6, 4, 0xf2efe6).box(18, 11.8, 0, 4.2, 1, 4.2, 0x2a3440, 0.6);
      for (const z of [-9.6, 9.6]) k.cyl(-2, 3.5, z, 6.2, 3.6, 'z', 0xf0ece2, 16).cyl(-2, 3.5, z * 1.01, 6.3, 0.3, 'z', 0x8a2a22, 16);
      // The walking beam on its A-frame.
      k.box(-2, 12.5, 0, 1, 6, 1, 0x2a2a2a).box(-2, 15.6, 0, 11, 0.8, 0.6, 0x2a2a2a, 0, 0, 0.1);
      for (const z of [-2.2, 2.2]) k.cyl(-12, 15, z, 0.9, 12, 'y', 0x1a1a1a, 10).cyl(-12, 20.6, z, 0.95, 0.8, 'y', 0xa83a22, 10);
      k.cyl(30, 9, 0, 0.18, 12, 'y', 0x3a2a1e, 5).cyl(-34, 9, 0, 0.18, 10, 'y', 0x3a2a1e, 5);
      funnels = [[-1.2, 2.1, -0.22], [-1.2, 2.1, 0.22]];
      break;
    }
    case 'canalboat': {
      // An Erie Canal packet boat (1820s-1850s): narrow, flat, a long low cabin.
      length = 2.4;
      hull(k, [[-11, 2.1, 1.2], [-8, 2.3, 1.0], [8, 2.3, 1.0], [11.5, 0.4, 1.4]], 1, 0x5a3a22);
      k.box(-0.5, 1.9, 0, 16, 1.6, 3.8, 0xe8dcc0).box(-0.5, 2.0, 0, 16.2, 0.6, 3.9, 0x3a2a20, 1).box(-0.5, 2.8, 0, 16.6, 0.2, 4.2, 0x6a4a2a);
      k.cyl(4, 6, 0, 0.1, 8, 'y', 0x3a2a1e, 4).box(4.8, 9.6, 0, 1.4, 0.8, 0.1, 0xf0ece0);
      break;
    }
    case 'liner4': {
      // A four-funnelled express liner (1900s-1930s): black hull, white superstructure, red funnels with black tops.
      length = 24;
      hull(k, [[-118, 11, 15], [-105, 13, 14.5], [0, 13.6, 14.5], [95, 12.6, 14.6], [112, 6, 15.5], [121, 0.6, 16.5]], 10, 0x121314, [14.2, 15.2, 0xf0ece2]);
      k.box(-8, 18.5, 0, 150, 7, 24, 0xf2efe6).box(-8, 19, 0, 150.4, 1.6, 24.3, 0x2a2a2a, 1).box(-8, 16.5, 0, 150.4, 1.2, 24.3, 0x2a2a2a, 0.8);
      k.box(-8, 23.5, 0, 110, 3, 20, 0xf2efe6).box(-8, 23.8, 0, 110.4, 1.1, 20.3, 0x2a2a2a, 0.9);
      k.box(52, 26.5, 0, 8, 3, 18, 0xf2efe6).box(52, 26.8, 0, 8.2, 1, 18.2, 0x2a3440, 0.6);
      for (const x of [34, 10, -14, -38]) k.cyl(x, 33, 0, 3.2, 16, 'y', 0xb0402a, 14, 0, 3.4).cyl(x, 40, 0, 3.3, 2.6, 'y', 0x141414, 14);
      k.cyl(85, 32, 0, 0.5, 34, 'y', 0x8a7a5a, 6).cyl(-85, 30, 0, 0.5, 30, 'y', 0x8a7a5a, 6);
      funnels = [[3.4, 4.15, 0], [1.0, 4.15, 0], [-1.4, 4.15, 0], [-3.8, 4.15, 0]];
      break;
    }
    case 'liner3': {
      // A great liner of the 1930s-60s (the Normandie, the Queen Mary, the United States): three raked funnels.
      length = 30;
      hull(k, [[-148, 13, 17], [-130, 15.5, 16.5], [0, 16, 16.5], [120, 15, 16.8], [140, 7, 18], [152, 0.6, 19.5]], 11, 0x111214, [16.3, 17.3, 0xf0ece2]);
      k.box(-12, 21, 0, 190, 8, 29, 0xf2efe6).box(-12, 21.5, 0, 190.4, 1.6, 29.3, 0x2a2a2a, 1).box(-12, 18.6, 0, 190.4, 1.2, 29.3, 0x2a2a2a, 0.8);
      k.box(-12, 27, 0, 140, 4, 24, 0xf2efe6).box(-12, 27.3, 0, 140.4, 1.3, 24.3, 0x2a2a2a, 0.9);
      k.box(62, 31, 0, 12, 4, 22, 0xf2efe6).box(62, 31.4, 0, 12.2, 1.4, 22.2, 0x2a3440, 0.6);
      for (const x of [36, 4, -28]) k.cyl(x, 39, 0, 4.6, 18, 'y', 0xc0402a, 14, 0, 5.2).cyl(x - 0.5, 47.5, 0, 4.4, 3, 'y', 0x141414, 14);
      k.cyl(100, 40, 0, 0.6, 40, 'y', 0x8a7a5a, 6).cyl(-95, 36, 0, 0.6, 32, 'y', 0x8a7a5a, 6);
      funnels = [[3.55, 4.9, 0], [0.35, 4.9, 0], [-2.85, 4.9, 0]];
      break;
    }
    case 'cruise': {
      // A cruise ship of today: white, a dozen decks of balconies, a blue funnel aft.
      length = 30;
      hull(k, [[-145, 16, 12], [-130, 18, 11.5], [0, 18.5, 11.5], [115, 17, 11.8], [138, 8, 13], [150, 0.6, 14.5]], 8.5, 0xf4f4f2, [2, 4, 0x1e3a6a]);
      for (let d = 0; d < 11; d++) {
        const len = 230 - d * 7;
        const x = -18 - d * 2;
        k.box(x, 14 + d * 3, 0, len, 3, 34 - d * 0.6, 0xf4f4f2).box(x, 14.4 + d * 3, 0, len + 0.4, 1.3, 34.3 - d * 0.6, d % 3 === 0 ? 0x3a4652 : 0x50606e, 0.9);
      }
      k.box(-110, 52, 0, 16, 12, 10, 0x1e4a8a).box(-110, 58.5, 0, 16.4, 1.2, 10.4, 0x141414);
      k.box(85, 47, 0, 10, 3, 36, 0xf4f4f2).box(85, 47.4, 0, 10.2, 1.3, 36.2, 0x2a3440, 0.7);
      break;
    }
    case 'tug':
    case 'tugD': {
      // A harbour tug: black hull, a red house with white trim, the high stack (steam) or a squat one (diesel).
      length = 3;
      const steam = type === 'tug';
      hull(k, [[-14, 3.6, 2.2], [-10, 4.2, 1.9], [2, 4.4, 1.9], [10, 3.6, 2.4], [15, 0.4, 3.6]], 2.8, 0x141414, [0.4, 0.9, 0x5a3a22]);
      k.box(-1, 3.4, 0, 14, 2.6, 5.4, 0x8a2a22).box(-1, 3.8, 0, 14.2, 1, 5.5, 0x2a2a2a, 0.9).box(-1, 4.8, 0, 14.6, 0.3, 6, 0xf0ece2);
      k.box(4.6, 6.2, 0, 4, 2.4, 4.6, 0x8a2a22).box(4.6, 6.6, 0, 4.2, 1, 4.8, 0x2a3440, 0.7);
      if (steam) k.cyl(-1, 9, 0, 0.9, 8, 'y', 0x141414, 10).cyl(-1, 10.4, 0, 0.95, 1.2, 'y', 0xd04a2a, 10);
      else k.box(-3, 7, 0, 2.4, 3.2, 1.6, 0x141414).box(-3, 7.6, 0, 2.5, 0.8, 1.7, 0xd04a2a);
      k.cyl(14, 1.6, 0, 1.4, 4.4, 'z', 0x2a2a2a, 8);
      funnels = steam ? [[-0.1, 1.3, 0]] : [];
      break;
    }
    // --- Ferries (double-ended ones are symmetric fore and aft) ---------------------
    case 'periauger': {
      // The early ferries across the East and Hudson Rivers (1640s-1810s): a two-masted open sailing boat.
      length = 1.2;
      hull(k, [[-6, 1.6, 1.0], [0, 2.0, 0.8], [4.5, 1.4, 0.9], [6.5, 0.2, 1.2]], 0.6, 0x5a4028);
      k.cyl(3, 4.5, 0, 0.12, 8, 'y', 0x3a2a1e, 5).cyl(-2, 4, 0, 0.12, 7, 'y', 0x3a2a1e, 5);
      foreAft(k, 1.6, 5, 2.8, 6);
      k.box(-3.2, 4.5, 0, 2.4, 5, 0.12, 0xe6dfcc);
      break;
    }
    case 'sidewheel': {
      // A double-ended side-wheel ferry (1810s-1890s): paddle boxes amidships, the walking beam, one funnel, a pilot house at each end.
      length = 6;
      hull(k, [[-30, 0.4, 2.6], [-26, 5.5, 2.2], [0, 7.5, 2.0], [26, 5.5, 2.2], [30, 0.4, 2.6]], 1.8, 0x1c1c1c);
      k.box(0, 2.8, 0, 54, 0.5, 18, 0xf0ece2).box(0, 4.6, 0, 46, 3.2, 13, 0xffffff).box(0, 4.8, 0, 46.4, 1.1, 13.3, 0x2a2a2a, 1);
      for (const x of [-19, 19]) k.box(x, 7.4, 0, 3.4, 2.4, 3.4, 0xffffff).box(x, 7.8, 0, 3.6, 0.9, 3.6, 0x2a3440, 0.6);
      for (const z of [-8.2, 8.2]) k.cyl(0, 3.2, z, 5, 2.8, 'z', 0xffffff, 14);
      k.box(0, 9.5, 0, 0.8, 6, 0.8, 0x2a2a2a).box(0, 12.2, 0, 8, 0.6, 0.5, 0x2a2a2a);
      k.cyl(-4, 10, 0, 0.9, 10, 'y', 0x1a1a1a, 10).cyl(-4, 14.8, 0, 0.95, 0.8, 'y', 0x8a2a22, 10);
      funnels = [[-0.4, 1.55, 0]];
      break;
    }
    case 'rrFerry': {
      // A railroad's double-ended screw ferry (1880s-1960s: the Lackawanna, the Pennsylvania, the Erie, the Jersey Central).
      length = 6.5;
      hull(k, [[-33, 0.4, 2.8], [-28, 7, 2.4], [0, 9, 2.2], [28, 7, 2.4], [33, 0.4, 2.8]], 2.2, 0x161616);
      k.box(0, 3.1, 0, 60, 0.6, 19, 0x3a3a36).box(0, 5.2, 0, 52, 3.6, 15, 0xffffff).box(0, 5.4, 0, 52.4, 1.2, 15.3, 0x2a2a2a, 1);
      k.box(0, 8.4, 0, 30, 2.6, 11, 0xffffff).box(0, 8.6, 0, 30.4, 0.9, 11.3, 0x2a2a2a, 0.9);
      for (const x of [-17, 17]) k.box(x, 10.6, 0, 3.6, 2.4, 4.4, 0xffffff).box(x, 11, 0, 3.8, 0.9, 4.6, 0x2a3440, 0.6);
      k.cyl(0, 13.5, 0, 1.3, 8, 'y', 0x1a1a1a, 12).cyl(0, 17.2, 0, 1.35, 0.9, 'y', 0xffffff, 12);
      funnels = [[0, 1.75, 0]];
      break;
    }
    case 'siFerry': {
      // A Staten Island ferry (1905 on; orange from 1926 - the colour is the instance's): three decks, a wheelhouse each end.
      length = 9;
      hull(k, [[-46, 0.5, 3.4], [-40, 9, 3.0], [0, 11, 2.8], [40, 9, 3.0], [46, 0.5, 3.4]], 3.2, 0xffffff, [0.2, 1.0, 0x1a1a1a]);
      k.box(0, 4.2, 0, 84, 0.6, 23, 0xffffff).box(0, 6.4, 0, 76, 4, 19, 0xffffff).box(0, 6.6, 0, 76.4, 1.4, 19.3, 0x24303a, 1);
      k.box(0, 10.2, 0, 66, 3.4, 17, 0xffffff).box(0, 10.4, 0, 66.4, 1.3, 17.3, 0x24303a, 1);
      for (const x of [-29, 29]) k.box(x, 13.4, 0, 5.4, 2.8, 8, 0xf2f2ee).box(x, 13.8, 0, 5.6, 1.1, 8.2, 0x24303a, 0.7);
      k.box(0, 14.6, 0, 6, 5.4, 3.2, 0xf2f2ee).box(0, 17.6, 0, 6.2, 0.8, 3.4, 0x1a1a1a);
      funnels = [[0, 1.8, 0]];
      break;
    }
    case 'smallFerry': {
      // A small double-ended harbour ferry (Governors and Ellis Islands).
      length = 4;
      hull(k, [[-20, 0.4, 2.2], [-17, 5, 1.9], [0, 6.2, 1.8], [17, 5, 1.9], [20, 0.4, 2.2]], 1.8, 0x1a1a1a);
      k.box(0, 2.6, 0, 36, 0.4, 12.6, 0xffffff).box(0, 4.2, 0, 30, 2.8, 10, 0xffffff).box(0, 4.4, 0, 30.4, 1, 10.3, 0x2a2a2a, 1);
      for (const x of [-11, 11]) k.box(x, 6.6, 0, 3, 2, 3.4, 0xffffff).box(x, 7, 0, 3.2, 0.8, 3.6, 0x2a3440, 0.6);
      k.cyl(0, 8, 0, 0.7, 6, 'y', 0x1a1a1a, 10);
      funnels = [[0, 1.1, 0]];
      break;
    }
    case 'excursion': {
      // A sightseeing boat (the Statue of Liberty boats, the Circle Line): two decks, a single funnel.
      length = 5;
      hull(k, [[-24, 4.2, 2.4], [-18, 5.2, 2.1], [0, 5.6, 2.0], [16, 4.8, 2.2], [25, 0.4, 3.0]], 2, 0xf2f2ee, [0.2, 0.8, 0x24508a]);
      k.box(-2, 3.6, 0, 38, 2.8, 9.4, 0xf2f2ee).box(-2, 3.8, 0, 38.4, 1.2, 9.7, 0x2a3440, 1).box(-4, 6.2, 0, 28, 2.4, 8.6, 0xf2f2ee).box(-4, 6.4, 0, 28.4, 0.9, 8.9, 0x2a3440, 0.9);
      k.box(12, 8.4, 0, 4, 2, 5, 0xf2f2ee).box(12, 8.8, 0, 4.2, 0.8, 5.2, 0x2a3440, 0.6).cyl(-8, 9.6, 0, 0.8, 4, 'y', 0x24508a, 10);
      break;
    }
    case 'catamaran': {
      // A commuter ferry of today (NY Waterway 1986, the East River ferries 2011, NYC Ferry 2017): a fast twin-hulled boat.
      length = 2.8;
      for (const z of [-3, 3]) hull(k, [[-13, 1.3, 1.6], [0, 1.5, 1.5], [10, 1.2, 1.6], [14, 0.2, 2.0]], 1.2, 0xf4f4f2, undefined, z);
      k.box(-1, 2.2, 0, 24, 0.6, 9, 0xf4f4f2).box(-1.5, 3.6, 0, 19, 2.4, 8, 0xf4f4f2).box(-1.5, 3.8, 0, 19.2, 1.2, 8.2, 0x24303a, 1);
      k.box(1, 5.6, 0, 7, 1.6, 6.4, 0xf4f4f2).box(1.4, 5.8, 0, 7.2, 0.8, 6.6, 0x24303a, 0.7).box(-1, 2.9, 0, 24.2, 0.5, 9.2, 0x2a5aa0);
      break;
    }
    default:
      k.box(0, 1, 0, 10, 2, 3, 0x777777);
  }
  return { geo: k.transform(M).build(), length, funnels };
}

/** A fleet model hook (CityConfig.transport.fleet's `model`). */
export const shipModel = (type: string) => () => nyShip(type);
