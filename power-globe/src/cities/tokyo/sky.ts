import type { CitySky } from '../../city/config';
import { airBump, industrialAir } from '../../city/layers/atmosphere';

/**
 * Tokyo's air: clear over Edo, coal smoke in the Meiji and Taishō city, the
 * brown smog of the 1960s, clearer again today - and the city's lights all
 * but out in the blackout and ruin of 1944-45.
 */
export const TOKYO_SKY: CitySky = {
  air(y) {
    const a = industrialAir(y);
    a.lightPol = Math.max(0, Math.min(1, a.lightPol - 0.12 * airBump(1944, 1945, 1945.5, 1950, y)));
    return a;
  },
};
