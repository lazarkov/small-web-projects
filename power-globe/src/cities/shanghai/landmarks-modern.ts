import type { CityLayer } from '../../city/types';
import { landmarksLayer } from '../../city/layers/landmarks';
import type { ModelDef } from '../../city/layers/modern-sites';
import { bankOfChina, broadway, cathedral, chinaPavilion, customs, exhibition, gardenBridge, hsbc, nanpu, parkHotel, sassoon, yangpu } from './landmarks-modern-bund';
import { jinmao, pearl, shanghaiTower, swfc } from './landmarks-modern-towers';
import { RESERVED_MODERN } from './sites';
import { estates } from './estates';
import { disneyCastle, RESERVED_DISNEY } from './landmarks-modern-disney';

/**
 * Shanghai's modelled landmarks (the generic landmarks layer,
 * src/city/layers/landmarks.ts): each rises through its construction years
 * with cranes riding its top and lights up at night.
 * - The treaty port: the Garden Bridge (1907), St. Ignatius Cathedral (1910),
 *   the HSBC Building (1923), the Customs House (1927), Sassoon House (1929),
 *   the Park Hotel and Broadway Mansions (1934), the Bank of China (1937).
 * - The People's Republic: the Sino-Soviet Friendship Building (1955).
 * - Reform: the Nanpu (1991) and Yangpu (1993) bridges, the Oriental Pearl
 *   Tower (1994), the Jin Mao (1999), the World Financial Center (2008), the
 *   China Pavilion (2010), the Shanghai Tower (2015).
 * The night light shows are the moments layer's ('bund-lights', 'expo-2010').
 */
// The castle's ground joins the modern landmarks' (read through CityConfig.reserved at run time).
if (!RESERVED_MODERN.includes(RESERVED_DISNEY)) RESERVED_MODERN.push(RESERVED_DISNEY);
export { RESERVED_MODERN };

function models(lite: boolean): ModelDef[] {
  const out: ModelDef[] = [];
  for (const f of [pearl, jinmao, swfc, shanghaiTower, hsbc, customs, sassoon, bankOfChina, broadway, parkHotel, exhibition, cathedral, chinaPavilion, gardenBridge, nanpu, yangpu, disneyCastle]) {
    try {
      out.push(f(lite));
    } catch (e) {
      console.error('landmarks-modern (shanghai):', e);
    }
  }
  return out;
}

/** Two layers as one (the city's layer list has one slot for the modern landmarks). */
function both(a: CityLayer, b: CityLayer): CityLayer {
  return {
    id: a.id,
    async init(ctx) {
      await a.init(ctx);
      try {
        await b.init(ctx);
      } catch (e) {
        console.error(`shanghai: ${b.id} failed`, e);
      }
    },
    setYear(y) {
      a.setYear(y);
      b.setYear(y);
    },
    update(t, dt) {
      a.update?.(t, dt);
      b.update?.(t, dt);
    },
    moment: (id) => !!a.moment?.(id) || !!b.moment?.(id),
    endMoment() {
      a.endMoment?.();
      b.endMoment?.();
    },
    dispose() {
      a.dispose?.();
      b.dispose?.();
    },
  };
}

/** The landmarks, and the housing estates of the far city (estates.ts). */
export const landmarksModern = (): CityLayer => both(landmarksLayer({ id: 'landmarks-modern', models }), estates());
