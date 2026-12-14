import { Matrix4, type BufferGeometry } from 'three';

import { Kit } from '../../city/layers/transport-build';

/**
 * The boats of the Seine, modelled in metres (bow toward +x, waterline y 0)
 * and scaled to scene units (10 m), for the transport layer's fleets
 * (CityConfig.transport.fleet's `model`) and Paris's own layer
 * (transport-extra.ts): the flat barges of the Parisii's boatmen (the
 * nautae, whose guild set up the Pillar of the Boatmen), Viking longships
 * (845, 885-886), the river barges under a square sail of the Middle Ages
 * and after, the small bachots that ferried people across, the coches d'eau
 * (passenger barges), the steam bateaux-mouches of 1867-1934, the Freycinet
 * péniches (38.5 m, from 1880), the glass-roofed bateaux-mouches (from
 * 1949), the Batobus (1989); moored, the bateaux-lavoirs (washing boats)
 * and the floating mills of the medieval bridges, the houseboats; the
 * Olympic parade's boats. Plain vertex colours; a white part takes the
 * instance colour where a model is tinted.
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
function hull(k: Kit, secs: [number, number, number][], draft: number, color: number, band?: [number, number, number]): void {
  const ring = ([, w, top]: [number, number, number]): [number, number][] => [
    [w, top], [w * 0.96, 0.15], [w * 0.75, -draft], [-w * 0.75, -draft], [-w * 0.96, 0.15], [-w, top],
  ];
  k.loft(secs.map((s) => s[0]), secs.map(ring), color);
  if (band) {
    const [y0, y1, c] = band;
    const strip = secs.map(([, w, top]) => {
      const a = Math.min(y0, top - 0.05);
      const b = Math.min(y1, top);
      return [[w * 1.02, b], [w * 1.02, a], [-w * 1.02, a], [-w * 1.02, b]] as [number, number][];
    });
    k.loft(secs.map((s) => s[0]), strip, c, 0, false);
  }
}

const LAMP = 0xffc070;
const WOOD = 0x5a3e26;
const DARK_WOOD = 0x3a2a1c;
const SAIL = 0xe2d9c0;
const WHITE = 0xffffff;
const GLASS = 0x2a3a44;

/** The Seine's boats by name. */
export function parisShip(type: string): ShipModel {
  const k = new Kit();
  let length = 2;
  let funnels: [number, number, number][] = [];
  switch (type) {
    case 'gallic': {
      // A Gallo-Roman river barge (the nautae Parisiaci): flat-bottomed, square-ended, poled or rowed, a load of amphorae and bales.
      length = 1.5;
      hull(k, [[-7.5, 1.7, 0.9], [-6, 2.0, 0.8], [5, 2.0, 0.8], [7.5, 1.6, 1.0]], 0.4, WOOD);
      k.box(-1, 1.2, 0, 6, 0.8, 2.6, 0x9a7a52).box(2.8, 1.25, 0, 2, 0.9, 2.2, 0xb59870);
      k.box(-6, 1.6, 0, 0.4, 1.4, 0.4, 0x6a4a30).cyl(-6, 2.2, 0.8, 0.05, 5, 'x', DARK_WOOD, 4);
      break;
    }
    case 'longship': {
      // A Viking longship: clinker-built, a row of shields, the striped square sail, stem and stern posts rising.
      length = 2.3;
      hull(k, [[-11.5, 0.6, 2.2], [-10, 1.9, 1.5], [-5, 2.6, 1.2], [3, 2.6, 1.2], [9, 1.9, 1.5], [11.5, 0.6, 2.2]], 0.8, 0x3e2c1c);
      k.box(-11.8, 2.7, 0, 0.4, 2.0, 0.3, 0x3e2c1c, 0, 0, 0.3).box(11.8, 2.9, 0, 0.4, 2.4, 0.3, 0x3e2c1c, 0, 0, -0.3).box(12.3, 4.0, 0, 0.8, 0.5, 0.35, 0x3e2c1c);
      for (let x = -8; x <= 8; x += 1.3) {
        const c = (Math.round(x / 1.3) & 1) ? 0xb03020 : 0xd8c070;
        k.cyl(x, 1.5, 2.58, 0.45, 0.08, 'z', c, 8).cyl(x, 1.5, -2.58, 0.45, 0.08, 'z', c, 8);
      }
      k.cyl(0, 6, 0, 0.18, 10, 'y', DARK_WOOD, 6).cyl(0.2, 10.5, 0, 0.12, 8, 'z', DARK_WOOD, 5);
      for (let i = 0; i < 6; i++) k.box(0.4, 7.2 + i * 0.55 - 1.2, 0, 0.1, 0.55, 7.6, i & 1 ? 0xe8dcc0 : 0xa82a20);
      break;
    }
    case 'barque': {
      // A river barge of the Middle Ages and after (chaland, flûte): long, flat, a mast with a square sail, casks and bales.
      length = 2;
      hull(k, [[-10, 1.9, 1.3], [-8, 2.4, 1.1], [6, 2.4, 1.1], [10, 1.4, 1.6]], 0.6, WOOD);
      k.box(-1, 1.6, 0, 9, 1.0, 3.6, 0x8a6a42).box(4, 1.7, 0, 2.6, 1.2, 3, 0xa08a62);
      for (const x of [-4, -2.6, -1.2]) k.cyl(x, 2.45, 0, 0.55, 3, 'z', 0x6a4a2a, 8);
      k.cyl(1.5, 6, 0, 0.16, 10, 'y', DARK_WOOD, 6).cyl(1.6, 10.2, 0, 0.1, 5.4, 'z', DARK_WOOD, 5).box(1.75, 8, 0, 0.1, 4.2, 5, SAIL);
      k.box(-9.3, 2.6, 0, 0.3, 1.8, 0.3, DARK_WOOD).box(-9.3, 3.6, 0, 0.35, 0.35, 0.35, LAMP, 1);
      break;
    }
    case 'bachot': {
      // A bachot: the small flat boat that ferried people and goods across, or fished.
      length = 0.6;
      hull(k, [[-3, 0.6, 0.5], [-2.2, 0.8, 0.4], [2, 0.8, 0.4], [3.2, 0.4, 0.6]], 0.2, 0x6a4c30);
      k.box(-1.6, 1.1, 0, 0.5, 1.2, 0.45, 0x3c3a48).cyl(-1.8, 1.3, 0.3, 0.04, 3.5, 'x', DARK_WOOD, 4);
      break;
    }
    case 'coche': {
      // A coche d'eau: the passenger barge, towed by horses on the towpath or under sail, its long cabin roofed.
      length = 2.6;
      hull(k, [[-13, 2.3, 1.4], [-11, 2.7, 1.2], [9, 2.7, 1.2], [13, 1.6, 1.7]], 0.7, 0x4e3622);
      k.box(-1.5, 2.3, 0, 17, 2.2, 4.6, 0x8a6a46).box(-1.5, 3.55, 0, 17.6, 0.35, 5.2, 0x3c2e24);
      for (let x = -9; x <= 6; x += 2.5) k.box(x, 2.5, 2.32, 1, 0.8, 0.1, 0xe8c890, 0.9).box(x, 2.5, -2.32, 1, 0.8, 0.1, 0xe8c890, 0.9);
      k.cyl(7, 7, 0, 0.16, 10, 'y', DARK_WOOD, 6);
      k.box(-12.6, 3.2, 0, 0.35, 0.35, 0.35, LAMP, 1);
      break;
    }
    case 'steammouche': {
      // A steam bateau-mouche or bateau-omnibus (1867-1934): slender, a white awning over the deck, one tall funnel.
      length = 3.4;
      hull(k, [[-17, 1.5, 1.4], [-14, 2.3, 1.3], [0, 2.5, 1.2], [12, 2.2, 1.3], [17, 0.3, 1.8]], 1.1, 0x1c2228, [0.8, 1.2, 0xe8e2d2]);
      k.box(-3, 2.0, 0, 22, 1.4, 4.2, 0xd8d0bc).box(-3, 3.2, 0, 26, 0.2, 5, 0xf0ece2);
      for (let x = -14; x <= 8; x += 2.75) k.box(x, 2.5, 2.4, 0.12, 1.4, 0.12, 0x2a2a2a).box(x, 2.5, -2.4, 0.12, 1.4, 0.12, 0x2a2a2a);
      k.cyl(1, 5.4, 0, 0.55, 5, 'y', 0x1c1c1c, 10).cyl(1, 7.95, 0, 0.6, 0.3, 'y', 0xa83a22, 10);
      k.box(9.5, 3.2, 0, 2.6, 1.6, 2.4, 0x3a3028).box(-16, 2.4, 0, 0.4, 0.4, 0.4, LAMP, 1).box(13, 2.4, 0, 0.4, 0.4, 0.4, LAMP, 1);
      funnels = [[0.1, 0.82, 0]];
      break;
    }
    case 'peniche': {
      // A Freycinet péniche (38.5 x 5.05 m, from 1880): the black hull, the hold under its hatch covers, the wheelhouse and the family's cabin aft.
      length = 3.85;
      hull(k, [[-19.2, 2.3, 1.9], [-17.5, 2.52, 1.7], [16, 2.52, 1.7], [19.2, 1.9, 2.1]], 1.6, 0x1a1c1e, [1.2, 1.7, 0x7a2a22]);
      k.box(-1.5, 2.2, 0, 26, 0.9, 4.4, 0x2e3a32).box(-1.5, 2.7, 0, 26, 0.2, 3.2, 0x384838);
      k.box(-15.5, 2.6, 0, 5, 1.8, 4.6, 0xe8e2d4).box(-15.5, 2.75, 0, 5.04, 0.6, 4.64, GLASS, 0.9).box(-17.6, 3.8, 0, 1.8, 1.4, 2.4, 0xe8e2d4).box(-17.6, 4.0, 0, 1.84, 0.6, 2.44, GLASS, 0.6);
      k.box(-13, 4, 1.6, 0.6, 0.4, 0.4, 0x2a6a3a).box(18.6, 2.8, 0, 0.35, 0.35, 0.35, LAMP, 1);
      break;
    }
    case 'mouche': {
      // A bateau-mouche of today (from 1949; Jean Bruel's company): long and low, a glass saloon under a glass roof, an open upper deck.
      length = 6.2;
      hull(k, [[-31, 3.0, 1.6], [-28, 4.2, 1.4], [0, 4.6, 1.3], [22, 4.2, 1.4], [31, 0.6, 1.9]], 1.2, 0xf2f2f0, [0.4, 1.0, 0x1e3a6a]);
      k.box(-3, 2.6, 0, 50, 2.4, 8.4, GLASS, 0.9).box(-3, 3.85, 0, 50.4, 0.2, 8.8, 0xe8ecee).box(-3, 4.0, 0, 46, 0.2, 7.8, 0xa8b8c0, 0.4);
      for (let x = -26; x <= 20; x += 2.3) k.box(x, 4.4, 4.0, 0.1, 0.7, 0.1, 0xdcdcdc).box(x, 4.4, -4.0, 0.1, 0.7, 0.1, 0xdcdcdc);
      k.box(23, 3.6, 0, 3, 1.6, 3.4, 0xf2f2f0).box(23, 3.7, 0, 3.04, 0.7, 3.44, GLASS, 0.6).box(-30, 2.6, 0, 0.4, 0.4, 0.4, LAMP, 1).box(29, 2.6, 0, 0.4, 0.4, 0.4, LAMP, 1);
      break;
    }
    case 'batobus': {
      // The Batobus (1989): a water bus under a glass roof, stopping at the quais.
      length = 2.4;
      hull(k, [[-12, 2.4, 1.3], [-10, 2.9, 1.2], [8, 2.9, 1.2], [12, 0.6, 1.6]], 0.9, 0x2a5a8a);
      k.box(-1, 2.4, 0, 18, 2.2, 5.2, GLASS, 0.9).box(-1, 3.55, 0, 18.4, 0.15, 5.4, 0xe8ecee).box(-1, 1.45, 0, 18.4, 0.3, 5.6, 0xf2f2f0);
      break;
    }
    case 'tourboat': {
      // A canal boat (Canauxrama, from the 1970s) and the small launches of the parade.
      length = 2.2;
      hull(k, [[-11, 2.0, 1.1], [-9, 2.5, 1.0], [7, 2.5, 1.0], [11, 0.5, 1.4]], 0.7, WHITE, [0.4, 0.9, 0x24406a]);
      k.box(-1, 2.0, 0, 13, 1.8, 4.4, GLASS, 0.9).box(-1, 3.0, 0, 13.4, 0.15, 4.6, WHITE);
      break;
    }
    case 'lavoir': {
      // A bateau-lavoir: a washhouse on a flat hull, moored at the quai - the washing floor open to the river, the drying loft above.
      length = 3;
      hull(k, [[-15, 2.6, 1.0], [-14, 3.4, 0.9], [14, 3.4, 0.9], [15, 2.6, 1.0]], 0.5, 0x3a2c20);
      k.box(0, 2.4, 0, 27, 2.6, 6.2, 0x8a7a62).box(0, 4.3, 0, 27, 1.4, 6.4, 0xb8a888).box(0, 5.4, 0, 28, 0.9, 7.4, 0x5a4a40, 0, 0, 0);
      for (let x = -12; x <= 12; x += 3) k.box(x, 4.3, 3.25, 1.6, 0.8, 0.1, 0xe0c890, 0.6).box(x, 4.3, -3.25, 1.6, 0.8, 0.1, 0xe0c890, 0.6);
      k.box(0, 6.1, 0, 26, 0.5, 4, 0x4a3c34);
      break;
    }
    case 'mill': {
      // A floating mill (moulin-bateau) moored by the medieval bridges: a timber mill house, the undershot wheel beside it.
      length = 1.6;
      hull(k, [[-8, 2.2, 1.2], [-7, 2.8, 1.0], [6, 2.8, 1.0], [8, 1.8, 1.4]], 0.6, 0x3a2a1c);
      k.box(-0.5, 3.3, 0, 9, 4.2, 5, 0x7a6248).box(-0.5, 6.2, 0, 10, 1.6, 5.8, 0x4a3a30, 0, 0, 0);
      k.cyl(-0.5, 1.2, 4.8, 2.6, 1.2, 'z', 0x4a3420, 12).box(-0.5, 1.2, 4.8, 5.4, 0.3, 1.0, 0x3a2a1c).box(-0.5, 1.2, 4.8, 0.3, 5.4, 1.0, 0x3a2a1c);
      k.box(-0.5, 3.2, 2.52, 1.2, 1.2, 0.1, 0xe0b870, 0.6);
      break;
    }
    case 'houseboat': {
      // A péniche-logement moored at the quai: an old péniche with a house on its hold, plants on the deck.
      length = 3.6;
      hull(k, [[-18, 2.3, 1.6], [-16.5, 2.5, 1.5], [15, 2.5, 1.5], [18, 1.8, 1.9]], 1.3, 0x1e2226, [1.0, 1.5, 0x2a4a5a]);
      k.box(-2, 2.6, 0, 22, 2.2, 4.4, 0xd8d0c0).box(-2, 2.8, 0, 22.04, 0.8, 4.44, 0xe0c890, 0.9).box(-2, 3.8, 0, 23, 0.2, 4.8, 0x5a4a40);
      for (let x = -10; x <= 6; x += 4) k.sphere(x, 4.3, 1.4, 0.7, 0x4a6a3a);
      break;
    }
  }
  return { geo: k.transform(M).build(), length, funnels };
}
