import type { Reserved } from '../../city/config';
import { Kit } from '../../city/layers/modern-kit';
import type { ModelDef, SiteSpec } from '../../city/layers/modern-sites';
import { cyl, standing } from './landmarks-modern-kit';

/**
 * Shanghai Disneyland's Enchanted Storybook Castle (built 2013-2016, opened
 * June 2016), the tallest of the Disney castles at about 60 m: kept simple -
 * a rocky podium, white walls and turrets under blue slate cones, gold
 * finials, the central spire. No logos or characters. Metres; -z the front
 * (south, toward the park's entrance).
 */
export const DISNEY_SITE: SiteSpec = { lon: 121.6573, lat: 31.1432, heading: 180 };

/** Its ground, kept clear of the ordinary city. */
export const RESERVED_DISNEY: Reserved = [DISNEY_SITE.lon, DISNEY_SITE.lat, 110, 2013.5, null];

export function disneyCastle(lite: boolean): ModelDef {
  const k = new Kit();
  const seg = lite ? 8 : 14;
  // The podium: grey rock.
  k.use('stone', 0x8f8a80);
  k.box(0, 0, 4, 80, 7, 60);
  // The keep: white walls, stepped up toward the middle.
  k.use('paint', 0xeeeae2);
  k.box(0, 7, 6, 52, 15, 30);
  k.box(0, 22, 6, 32, 12, 22);
  // The gate arch on the front.
  k.use('stone', 0xb8a98e);
  k.box(0, 7, -10, 10, 9, 4);
  const blue = 0x3a5aa0;
  const gold = 0xd8a21c;
  // Turrets: white shafts, tall blue cones, gold tips.
  const turret = (x: number, z: number, y0: number, h: number, r: number, cone: number) => {
    k.use('paint', 0xf2efe8);
    cyl(k, x, z, y0, y0 + h, r, r, seg);
    k.use('roof', blue);
    cyl(k, x, z, y0 + h, y0 + h + cone, r * 1.3, 0.05, seg);
    k.use('paint', gold);
    cyl(k, x, z, y0 + h + cone, y0 + h + cone + 2, 0.25, 0.05, 6);
  };
  for (const s of [-1, 1]) {
    turret(s * 26, -8, 7, 17, 3.0, 11);
    turret(s * 26, 20, 7, 14, 2.8, 9);
    turret(s * 15, -4, 22, 14, 2.4, 10);
    turret(s * 13, 16, 22, 11, 2.2, 8);
    turret(s * 6, 0, 34, 10, 1.8, 8);
  }
  // The roofs of the keep, and the central tower and spire (to about 60 m).
  k.use('roof', blue);
  k.hip(0, 22, 6, 52, 30, 4);
  k.hip(0, 34, 6, 32, 22, 4);
  k.use('paint', 0xf2efe8);
  cyl(k, 0, 6, 34, 46, 5.5, 5.0, seg);
  k.use('roof', blue);
  cyl(k, 0, 6, 46, 59, 6.6, 0.05, seg);
  k.use('paint', gold);
  cyl(k, 0, 6, 59, 62, 0.4, 0.05, 6);
  return {
    id: 'disney-castle',
    site: DISNEY_SITE,
    parts: [{ kit: k, opts: { glow: 0xffd8a0, glowK: 0.35, flood: 0xc8d8ff, floodK: 0.45 }, y0: 0, y1: 62, life: standing(2013.6, 2016.3), cranes: [{ x: 0, z: 6, ry: 0.3, ride: true }] }],
  };
}
