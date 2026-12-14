import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * London's own boats and ships, modelled in metres (bow toward +x,
 * waterline y 0) and scaled to scene units (10 m), for the transport
 * layer's fleets (CityConfig.transport.fleet's `model`) and for
 * transport-extra.ts (ferries, the docks, the stairs): the Roman merchant
 * ship of Londinium, the Saxon trading ship, the medieval cog, the Tudor
 * galleon, the East Indiaman, the collier brig, the Thames sailing barge
 * with its red-brown sails, the watermen's wherry, the tea clipper, the
 * Thames paddle steamer, the steam and diesel tugs, the dumb lighter, the
 * flat-iron collier that ducked under the bridges, the sightseeing boat, the
 * Thames Clipper catamaran, yachts; the ferries - the horse ferry, the
 * Woolwich paddle ferries and the diesel ferries after them; HMS Belfast.
 * Plain vertex colours; lamps carry aLit 1.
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
const SAIL = 0xe4dccb;
const TAN = 0x8a3e22; // the Thames barges' red ochre sails
const LAMP = 0xffc070;
const GLASS = 0x24303a;

/** A hull lofted from stern (-x) to bow (+x): sections [x, half beam, deck height], keel at -draft. */
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number, band?: [number, number, number], zOff = 0): void {
  const ring = ([, w, top]: [number, number, number]): [number, number][] => [
    [zOff + w, top], [zOff + w * 0.94, 0.2], [zOff + w * 0.5, -draft], [zOff - w * 0.5, -draft], [zOff - w * 0.94, 0.2], [zOff - w, top],
  ];
  k.loft(secs.map((s) => s[0]), secs.map(ring), color);
  if (band) {
    const [y0, y1, c] = band;
    const strip = secs.map(([, w, top]) => {
      const a = Math.min(y0, top - 0.05);
      const b = Math.min(y1, top);
      return [[zOff + w * 1.02, b], [zOff + w * 1.02, a], [zOff - w * 1.02, a], [zOff - w * 1.02, b]] as [number, number][];
    });
    k.loft(secs.map((s) => s[0]), strip, c, 0, false);
  }
}

/** A square-rigged mast: the pole, its yards and the sails set (`tiers` of them). */
function squareMast(k: Kit, x: number, deck: number, h: number, span: number, tiers: number, sail = SAIL): void {
  k.cyl(x, deck + h / 2, 0, 0.28 + h * 0.006, h, 'y', WOOD, 6);
  const step = (h * 0.86) / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = deck + h * 0.12 + step * (i + 0.5);
    const w = span * (1 - i * 0.17);
    k.cyl(x, y + step * 0.48, 0, 0.15, w * 1.08, 'z', WOOD, 5).box(x + 0.4, y, 0, 0.2, step * 0.9, w, sail);
  }
}

/** A fore-and-aft sail along the hull (a spritsail, gaff or lateen seen from the side). */
function foreAft(k: Kit, x: number, y: number, len: number, h: number, sail = SAIL, rz = 0): void {
  k.box(x, y, 0, len, h, 0.15, sail, 0, 0, rz);
}

/** A funnel: black top over a colour band. */
function funnel(k: Kit, x: number, y0: number, h: number, r: number, color: number, z = 0): void {
  k.cyl(x, y0 + h / 2, z, r, h, 'y', color, 10).cyl(x, y0 + h - 0.4, z, r * 1.04, 0.8, 'y', 0x141414, 10);
}

/** Each model by name. */
export function londonShip(type: string): ShipModel {
  const k = new Kit();
  let length = 3;
  let funnels: [number, number, number][] = [];
  switch (type) {
    case 'roman': {
      // A Roman merchant ship (the Blackfriars ship, 2nd century): a broad flat-bottomed hull, one square sail, a steering oar.
      length = 1.9;
      hull(k, [[-9, 2.0, 2.6], [-6, 3.0, 1.9], [0, 3.4, 1.7], [6, 2.8, 1.9], [9.5, 0.3, 2.6]], 1.0, 0x5a4028);
      k.box(-7, 2.6, 0, 3, 1.2, 4.6, 0x4a3420);
      squareMast(k, 1, 1.7, 9, 7, 1, 0xd8c8a8);
      k.box(-9.5, 0.8, 2.2, 3.2, 0.25, 0.35, WOOD, 0, 0, -0.6);
      break;
    }
    case 'saxon': {
      // A Saxon or Viking-age trading ship (Lundenwic, 7th-11th centuries): clinker-built, high stem and stern, one square sail.
      length = 2.0;
      hull(k, [[-10, 0.4, 3.2], [-8, 2.0, 1.6], [0, 2.6, 1.3], [8, 2.0, 1.6], [10, 0.4, 3.2]], 0.9, 0x4a3420, [1.0, 1.3, 0x6a4a2a]);
      squareMast(k, 0, 1.3, 10, 8, 1, 0xc8a878);
      k.box(-8.5, 0.8, 1.9, 2.6, 0.25, 0.3, WOOD, 0, 0, -0.6);
      break;
    }
    case 'cog': {
      // A medieval cog (13th-15th centuries): a straight stem and sternpost, castles fore and aft, one great square sail.
      length = 2.4;
      hull(k, [[-11, 3.2, 3.4], [-8, 3.8, 2.6], [0, 4.0, 2.4], [8, 3.4, 2.6], [12, 0.5, 3.4]], 1.6, 0x4a3420);
      k.box(-9, 4.4, 0, 4.4, 2.0, 6.8, 0x5a3c22).box(-9, 5.6, 0, 4.6, 0.4, 7, 0x3a2a1a);
      k.box(9, 4.2, 0, 3.6, 1.6, 5.2, 0x5a3c22);
      squareMast(k, 0, 2.4, 15, 10, 1, 0xe0d4bc);
      k.box(-11.8, 6.6, 0, 0.1, 1.2, 2, 0xc8302a).cyl(-11.5, 6, 0, 0.07, 3, 'y', WOOD, 4);
      break;
    }
    case 'galleon': {
      // A Tudor or Stuart merchant galleon (1550-1680): a beakhead, a high stern castle with a lantern, three masts.
      length = 3.4;
      hull(k, [[-16, 4.0, 6.6], [-13, 4.6, 5.0], [-4, 5.0, 3.8], [6, 4.6, 3.6], [12, 3.0, 4.2], [16, 0.5, 5.0]], 2.6, 0x3c2a1a, [3.2, 3.8, 0xa88a3a]);
      k.box(-12.5, 6.8, 0, 7, 3.4, 8.2, 0x4a3220).box(-12.5, 6.8, 0, 7.1, 0.6, 8.3, 0x9a7a32).box(-16, 9.2, 0, 0.6, 0.8, 0.6, LAMP, 1);
      k.box(11.5, 5.4, 0, 5, 2, 6, 0x4a3220);
      squareMast(k, 9, 3.8, 18, 10, 2);
      squareMast(k, 0, 3.8, 24, 12, 3);
      k.cyl(-9, 3.8 + 8, 0, 0.24, 16, 'y', WOOD, 6);
      foreAft(k, -9.5, 11, 6, 8, SAIL, 0.25);
      k.box(19, 5.6, 0, 8, 0.4, 0.4, WOOD, 0, 0, 0.3);
      k.box(-17.5, 12.5, 0, 0.1, 1.4, 2.4, 0xd8d8d8).box(-17.5, 12.5, 0, 0.11, 1.4, 0.4, 0xc8282a).box(-17.5, 12.5, 0, 0.11, 0.35, 2.4, 0xc8282a);
      break;
    }
    case 'indiaman': {
      // An East Indiaman (1650s-1830s): the Company's great merchant ship, black with a buff band of painted ports, three tall masts.
      length = 4.6;
      hull(k, [[-21, 5.0, 6.2], [-16, 5.8, 5.2], [0, 6.2, 4.8], [14, 5.6, 5.0], [20, 3.0, 5.6], [23, 0.4, 6.4]], 3.6, 0x161412, [2.6, 3.8, 0xd0b878]);
      for (let x = -15; x <= 15; x += 2.6) k.box(x, 3.2, 6.1, 0.9, 0.8, 0.2, 0x1a1a1a).box(x, 3.2, -6.1, 0.9, 0.8, 0.2, 0x1a1a1a);
      k.box(-18, 7.0, 0, 6, 2.2, 9.6, 0x1e1a16).box(-21.2, 7.4, 0, 0.6, 2.8, 8, 0xb08a3a).box(-21.5, 8.8, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 12, 4.8, 30, 15, 3);
      squareMast(k, -1, 4.8, 35, 17, 3);
      squareMast(k, -13, 4.8, 26, 11, 2);
      k.box(26, 6.5, 0, 9, 0.5, 0.5, WOOD, 0, 0, 0.25);
      // The Company's striped ensign.
      for (let i = 0; i < 5; i++) k.box(-23.5, 11.6 + i * 0.4, 0, 0.12, 0.4, 3.4, i % 2 ? 0xf0ece0 : 0xb82a22);
      break;
    }
    case 'collier': {
      // A collier brig (the coal trade from the north-east, 1600s-1880s): a tubby black hull, two masts.
      length = 2.8;
      hull(k, [[-13, 3.8, 3.6], [-10, 4.2, 3.0], [0, 4.4, 2.8], [9, 4.0, 3.0], [14, 0.4, 3.8]], 2.4, 0x1c1a18, [2.2, 2.6, 0x6a5a3a]);
      k.box(-11, 4.0, 0, 3, 1.2, 5, 0x3a2a1c).box(-13.2, 4.8, 0, 0.4, 0.5, 0.4, LAMP, 1);
      squareMast(k, 5, 2.8, 20, 10, 3, 0xd4c8b0);
      squareMast(k, -4, 2.8, 22, 11, 3, 0xd4c8b0);
      foreAft(k, -8, 10, 6, 9, 0xd4c8b0);
      k.box(17, 4.6, 0, 6, 0.35, 0.35, WOOD, 0, 0, 0.25);
      break;
    }
    case 'barge': {
      // A Thames sailing barge (1800s-1960s): flat-bottomed, a spritsail and topsail in red ochre, leeboards, a mizzen aft.
      length = 2.6;
      hull(k, [[-12.5, 2.4, 1.4], [-10, 2.9, 1.1], [0, 3.0, 1.0], [10, 2.9, 1.1], [13, 0.6, 1.5]], 1.2, 0x1e1a16, [0.6, 1.0, 0x6a2a1a]);
      k.box(0, 1.2, 0, 16, 0.4, 4.4, 0x5a3a24).box(-10.5, 1.8, 0, 2.6, 1.0, 3.2, 0x4a3220);
      k.cyl(2, 11, 0, 0.28, 20, 'y', WOOD, 6);
      // The great spritsail, its sprit, the topsail above, the foresail.
      k.box(-2.6, 8.5, 0, 9, 12, 0.12, TAN).box(-2.6, 10.8, 0, 0.3, 0.3, 12, WOOD, 0, 0, 0.9);
      k.box(1.2, 18, 0, 3.6, 4.8, 0.12, TAN, 0, 0, 0.12).box(6.8, 6.5, 0, 6, 8, 0.12, TAN, 0, 0, 0.55);
      k.cyl(-12, 5, 0, 0.12, 8, 'y', WOOD, 5).box(-12.6, 5.6, 0, 2.2, 3.6, 0.1, TAN);
      for (const z of [-3.05, 3.05]) k.box(0.5, 0.2, z, 3.4, 2.6, 0.2, 0x2a1e16, 0, 0, 0.1);
      break;
    }
    case 'wherry': {
      // A watermen's wherry (14th-19th centuries): a long, light rowing boat with a pointed bow, a waterman at the oars, a fare under an awning.
      length = 0.8;
      hull(k, [[-4, 0.7, 0.6], [-2, 0.9, 0.45], [1, 0.85, 0.45], [4.2, 0.1, 0.8]], 0.3, 0x5a3a22, [0.3, 0.45, 0xa8842e]);
      k.box(-0.3, 1.0, 0, 0.5, 0.9, 0.5, 0x3a3e4a).sphere(-0.3, 1.6, 0, 0.2, 0xc8a080);
      k.box(-0.3, 0.6, 0, 0.12, 0.12, 4.2, WOOD, 0, 0, 0.15);
      k.box(-2.5, 0.9, 0, 1.4, 0.7, 1.1, 0x6a2a22);
      break;
    }
    case 'clipper': {
      // A tea or wool clipper (1845-1890; the Cutty Sark, 1869): a long black hull, gilded trim, three lofty masts.
      length = 6.5;
      hull(k, [[-30, 4.6, 4.8], [-24, 5.4, 4.2], [0, 5.8, 3.9], [22, 5.0, 4.0], [29, 2.4, 4.6], [33, 0.3, 5.4]], 4.2, 0x121212, [3.4, 3.9, 0xc8a040]);
      k.box(-26, 5.2, 0, 5, 1.4, 7.6, 0x2a221c).box(-30.3, 5.8, 0, 0.5, 0.6, 0.5, LAMP, 1);
      squareMast(k, 17, 3.9, 40, 19, 4);
      squareMast(k, 1, 3.9, 44, 21, 4);
      squareMast(k, -15, 3.9, 36, 16, 4);
      k.box(38, 6.8, 0, 12, 0.5, 0.5, WOOD, 0, 0, 0.22);
      k.box(35, 13, 0, 12, 15, 0.12, SAIL, 0, 0, 0.75);
      break;
    }
    case 'paddle': {
      // A Thames passenger paddle steamer (1815-1960s: the Gravesend and Margate boats, the "Woolwich steamers"): paddle boxes, a tall funnel.
      length = 5.4;
      hull(k, [[-27, 3.2, 2.4], [-22, 3.8, 2.1], [0, 4.2, 2.0], [20, 3.6, 2.1], [27, 0.4, 2.8]], 1.6, 0x161616, [1.4, 2.0, 0xf0ece0]);
      k.box(-2, 2.6, 0, 40, 0.4, 8.0, 0xb89a6a).box(-6, 3.8, 0, 26, 2.2, 6.6, 0xf2efe6).box(-6, 3.9, 0, 26.2, 0.8, 6.7, GLASS, 1);
      for (const z of [-4.8, 4.8]) k.cyl(1, 2.4, z, 3.6, 2.0, 'z', 0x1a1a1a, 14).cyl(1, 2.4, z * 1.02, 3.65, 0.3, 'z', 0xf0ece0, 14);
      k.box(1, 5.6, 0, 1.2, 0.4, 13, 0xf2efe6);
      funnel(k, -1, 3.8, 8, 0.85, 0xd4b04a);
      k.cyl(16, 7, 0, 0.14, 9, 'y', WOOD, 5).cyl(-20, 6.5, 0, 0.14, 8, 'y', WOOD, 5);
      funnels = [[-0.1, 1.18, 0]];
      break;
    }
    case 'tug':
    case 'tugD': {
      // A Thames tug (steam from the 1830s, diesel from the 1950s): black hull, red-and-black funnel, towing lighters.
      length = 2.6;
      const steam = type === 'tug';
      hull(k, [[-12, 3.4, 2.0], [-9, 3.9, 1.7], [2, 4.0, 1.7], [9, 3.4, 2.1], [13, 0.4, 3.0]], 2.4, 0x161616, [0.3, 0.8, 0x8a2a22]);
      k.box(-1, 2.8, 0, 11, 2.0, 5.0, 0x6a5a48).box(-1, 3.1, 0, 11.2, 0.7, 5.1, GLASS, 0.9);
      k.box(4, 5.0, 0, 3.4, 2.2, 4.2, 0xe8e2d4).box(4, 5.4, 0, 3.6, 0.9, 4.4, GLASS, 0.7);
      if (steam) funnel(k, -2, 3.6, 6.5, 0.85, 0xb83a22);
      else k.box(-3, 5.4, 0, 2.2, 2.8, 1.6, 0xb83a22).box(-3, 6.6, 0, 2.3, 0.6, 1.7, 0x141414);
      funnels = steam ? [[-0.2, 1.0, 0]] : [];
      break;
    }
    case 'lighter': {
      // A dumb lighter (the Pool's cargo barges, 1700s-1980s): an open steel or timber box, towed in strings.
      length = 2.6;
      hull(k, [[-13, 0.4, 1.4], [-12, 3.2, 1.2], [12, 3.2, 1.2], [13, 0.4, 1.4]], 1.6, 0x2a2620);
      k.box(0, 1.3, 0, 21, 0.9, 5.4, 0x3a3226).box(0, 1.5, 0, 18, 0.6, 4.4, 0x6a5a40);
      break;
    }
    case 'flatiron': {
      // A flat-iron collier (1920s-1980s): a low steamer with a hinged mast and short funnel, to pass under the bridges to the power stations upriver.
      length = 7;
      hull(k, [[-34, 6, 3.0], [-30, 6.8, 2.8], [0, 7.0, 2.6], [28, 6.6, 2.8], [35, 0.6, 3.4]], 5, 0x1a1a1a, [0.4, 1.2, 0x8a2a22]);
      k.box(-30, 4.0, 0, 6, 2.4, 11, 0xe8e2d4).box(-30, 4.3, 0, 6.2, 0.9, 11.2, GLASS, 0.8);
      for (const x of [-18, -4, 10, 22]) k.box(x, 3.3, 0, 10, 0.6, 10, 0x3a3226);
      funnel(k, -28, 5.2, 3.2, 1.2, 0x1a1a1a);
      funnels = [[-2.8, 0.84, 0]];
      break;
    }
    case 'tourboat': {
      // A sightseeing boat (Westminster Pier to the Tower and Greenwich, from the 1950s): a low glazed saloon, an open upper deck.
      length = 3.4;
      hull(k, [[-16, 1.8, 1.6], [-13, 2.6, 1.4], [0, 2.8, 1.3], [12, 2.4, 1.4], [17, 0.3, 1.9]], 1.2, 0xf2f0ea, [0.2, 0.7, 0x1e3a6a]);
      k.box(-1, 2.6, 0, 24, 2.4, 5.2, 0xf2f0ea).box(-1, 2.8, 0, 24.2, 1.3, 5.3, GLASS, 1);
      k.box(-1, 3.9, 0, 24, 0.2, 5.4, 0x3a5a8a).box(10, 4.8, 0, 3, 1.6, 3.4, 0xf2f0ea).box(10, 5.0, 0, 3.1, 0.7, 3.5, GLASS, 0.7);
      for (let x = -11; x <= 7; x += 3) k.box(x, 4.4, 0, 0.5, 0.8, 4.6, 0xb03a2a);
      break;
    }
    case 'clipperCat': {
      // A Thames Clipper (1999 on): a fast passenger catamaran, a long low cabin, dark blue and white.
      length = 3.6;
      for (const z of [-2.6, 2.6]) hull(k, [[-17, 1.2, 1.4], [0, 1.4, 1.3], [13, 1.1, 1.4], [18, 0.2, 1.8]], 1.2, 0xf2f2f0, undefined, z);
      k.box(-1, 2.0, 0, 32, 0.6, 8.0, 0xf2f2f0).box(-2, 3.4, 0, 24, 2.2, 7.2, 0x1e2a44).box(-2, 3.6, 0, 24.2, 1.2, 7.3, GLASS, 1);
      k.box(8, 5.0, 0, 5, 1.2, 5.6, 0xf2f2f0).box(8.3, 5.2, 0, 5.1, 0.6, 5.7, GLASS, 0.7).box(-1, 2.6, 0, 32.2, 0.4, 8.2, 0x5aa0d8);
      break;
    }
    case 'yacht': {
      // A yacht in the marinas of the old docks (St Katharine from 1973).
      length = 1.2;
      hull(k, [[-5.5, 1.3, 1.2], [0, 1.7, 1.0], [4.5, 1.2, 1.1], [6.5, 0.2, 1.5]], 0.6, 0xf4f4f2, [0.3, 0.6, 0x1e3a6a]);
      k.box(-0.5, 1.6, 0, 4.5, 0.8, 2.2, 0xf4f4f2).box(-0.5, 1.7, 0, 4.6, 0.35, 2.3, GLASS, 0.7);
      k.cyl(0.8, 7, 0, 0.1, 12, 'y', 0xd8d8d8, 5);
      break;
    }
    case 'horseferry': {
      // A horse ferry (Lambeth to Westminster, 1513-1750; Woolwich before 1889): a broad flat boat with a cart aboard, poled and rowed.
      length = 1.6;
      hull(k, [[-8, 0.4, 0.8], [-7, 2.4, 0.7], [7, 2.4, 0.7], [8, 0.4, 0.8]], 0.5, 0x4a3420);
      k.box(0, 0.9, 0, 13, 0.3, 4.4, 0x6a4a2a).box(0.6, 1.7, 0, 3.4, 1.2, 1.8, 0x8a6a4a).box(3.4, 1.8, 0, 1.8, 1.0, 0.6, 0x5a3c26);
      k.box(-4.6, 1.6, 0, 0.5, 1.1, 0.5, 0x3a3e4a).box(-4.6, 1.8, 0, 0.12, 0.12, 6, WOOD, 0, 0, 0.3);
      break;
    }
    case 'paddleFerry': {
      // The Woolwich free ferry's paddle steamers (1889-1963): double-ended, paddle boxes amidships, a funnel each side, an open vehicle deck.
      length = 5.6;
      hull(k, [[-28, 0.4, 2.4], [-24, 5.2, 2.0], [0, 6.2, 1.9], [24, 5.2, 2.0], [28, 0.4, 2.4]], 1.6, 0x1a1a1a);
      k.box(0, 2.4, 0, 52, 0.5, 15, 0x6a6258).box(0, 4.6, 0, 6, 3.6, 18, 0xf0ece2).box(0, 4.8, 0, 6.2, 1.0, 18.2, GLASS, 0.8);
      for (const z of [-7.8, 7.8]) k.cyl(0, 2.6, z, 4.0, 2.4, 'z', 0xf0ece2, 14);
      for (const z of [-5, 5]) funnel(k, 0, 6.2, 8, 0.8, 0xe8e2d4, z);
      for (const x of [-12, -6, 6, 12]) k.box(x, 3.6, 2.6 * (x > 0 ? 1 : -1), 4, 1.8, 2, [0x5a3a2a, 0x2a3a4a, 0x6a5a3a, 0x3a3a3a][(x + 12) % 4]);
      funnels = [[0, 1.42, -0.5], [0, 1.42, 0.5]];
      break;
    }
    case 'woolwichFerry': {
      // The Woolwich diesel ferries (1963-2018, and the hybrid ferries since 2018): double-ended, a bridge over the deck, lorries aboard.
      length = 6.2;
      hull(k, [[-31, 0.4, 2.6], [-28, 6.0, 2.2], [0, 6.8, 2.0], [28, 6.0, 2.2], [31, 0.4, 2.6]], 1.8, 0xf2f2ee, [0.2, 1.0, 0x1a1a1a]);
      k.box(0, 2.6, 0, 56, 0.5, 13, 0x5a5a58);
      for (const z of [-6.4, 6.4]) k.box(0, 4.4, z, 40, 3.4, 1.0, 0xf2f2ee).box(0, 4.6, z, 40.2, 1.0, 1.1, GLASS, 0.8);
      k.box(0, 8.8, 0, 6, 2.4, 14, 0xf2f2ee).box(0, 9.0, 0, 6.2, 1.0, 14.2, GLASS, 0.8);
      for (const z of [-6.4, 6.4]) k.cyl(0, 8.8, z, 0.6, 5, 'y', 0x1a1a1a, 8);
      for (const [x, c] of [[-14, 0xe8e4dc], [-3, 0x3a5a8a], [10, 0x8a2a22]] as [number, number][]) k.box(x, 4.4, 0, 9, 3.2, 2.5, c);
      break;
    }
    case 'belfast': {
      // HMS Belfast (1938), moored off the Tower since 1971: a cruiser in Admiralty disruptive camouflage, four triple turrets, two funnels.
      length = 18.7;
      hull(k, [[-90, 9, 6.4], [-80, 10.2, 6.0], [0, 10.4, 5.6], [70, 9.4, 6.6], [88, 3, 8.4], [96, 0.4, 9.6]], 6, 0x6a7480, [0, 2.4, 0x3a4450]);
      // The camouflage's dark panels.
      for (const [x, w] of [[-60, 18], [-20, 14], [30, 20], [70, 12]] as [number, number][]) for (const z of [-10.5, 10.5]) k.box(x, 3.4, z, w, 4, 0.3, 0x2e3844);
      k.box(-4, 9.4, 0, 70, 6, 14, 0x8a929a).box(10, 15, 0, 20, 6, 10, 0x8a929a).box(14, 19, 0, 8, 3, 8, 0x6a7480);
      for (const [x, c] of [[-4, 0x8a929a], [-22, 0x8a929a]] as [number, number][]) k.cyl(x, 17, 0, 2.6, 11, 'y', c, 12);
      for (const [x, y] of [[52, 8.6], [38, 11.2], [-50, 8.6], [-64, 7.4]] as [number, number][]) {
        k.box(x, y, 0, 9, 3.2, 8, 0x7a848e);
        for (const z of [-2, 0, 2]) k.cyl(x + (x > 0 ? 8 : -8), y + 0.4, z, 0.35, 10, 'x', 0x5a646e, 6);
      }
      k.cyl(16, 28, 0, 0.6, 22, 'y', 0x5a646e, 6).cyl(-34, 24, 0, 0.5, 18, 'y', 0x5a646e, 6);
      k.box(-95, 9, 0, 0.12, 2, 3.4, 0xf0ece0).box(-95, 9, 0, 0.13, 0.4, 3.4, 0xc8282a);
      break;
    }
    default:
      k.box(0, 1, 0, 10, 2, 3, 0x777777);
  }
  return { geo: k.transform(M).build(), length, funnels };
}

/** A fleet model hook (CityConfig.transport.fleet's `model`). */
export const shipModel = (type: string) => () => londonShip(type);
