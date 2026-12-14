import { Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import { groundAtLonLat } from '../../city/ground';
import { landmarksLayer, type Frame } from '../../city/layers/landmarks';
import { smooth } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { bridges } from './landmarks-modern-bridges';
import { alcatraz, cityHall, expoPalaces, fairmont, fineArts, grace, jewelPoints, palaceHotel, towerOfJewels } from './landmarks-modern-civic';
import { jewelsCloud, type LightCloud } from './landmarks-modern-lights';
import { RESERVED_MODERN } from './landmarks-modern-sites';
import { bofa, coit, hobart, russ, salesforce, sutro, transamerica } from './landmarks-modern-towers';
import { candlestick, chase, deYoung, oracle, sfmoma, transit } from './landmarks-modern-venues';

/**
 * San Francisco's landmarks of 1900 to today, modelled at their true
 * places, heights and silhouettes by the generic landmarks layer
 * (src/city/layers/landmarks.ts): each rises through its construction years
 * with cranes riding its top, and lights up at night (lit windows, floodlit
 * stone, aviation beacons, the bridges' lamps).
 *
 * - 1906-1915: the Fairmont, the new Palace Hotel, the Hobart Building, City
 *   Hall, Alcatraz's cellhouse and lighthouse, and the Panama-Pacific
 *   Exposition: the Palace of Fine Arts, the Tower of Jewels and the exhibit
 *   palaces (gone in 1916).
 * - 1919-1939: the de Young, the Russ Building, Grace Cathedral's choir,
 *   Coit Tower, the Bay Bridge (1936) and the Golden Gate Bridge (1937),
 *   the Transbay Terminal.
 * - 1958-1973: Candlestick Park, Grace Cathedral's nave and towers, 555
 *   California, the Transamerica Pyramid, Sutro Tower.
 * - 1995-today: SFMOMA, Oracle Park, the new de Young, the Bay Bridge's new
 *   east span (2013, the old one gone by 2017), Salesforce Tower, the
 *   Salesforce Transit Center, Chase Center.
 *
 * Demolitions are non-graphic: a building is simply absent after its date.
 * Sites stand on the city's hills (CityConfig.ground, through groundAt).
 *
 * Own lights: the Tower of Jewels' novagems (1915), a point cloud
 * glittering in its shader by day and night. The Golden Gate's towers are
 * floodlit from 1987. (The Bay Lights are the moments layer's,
 * moments-lights.ts; bayLightsLeds() in landmarks-modern-bridges.ts gives
 * the LEDs' places on this model's suspenders.)
 *
 * The layer watches 'expo-1915' without claiming it (the moments layer acts
 * it out): the Tower of Jewels blazes.
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export { RESERVED_MODERN };
export const RESERVED = RESERVED_MODERN;

function models(lite: boolean, frame: Frame): ModelDef[] {
  const out: ModelDef[] = [];
  const add = (f: () => ModelDef | ModelDef[]) => {
    try {
      const m = f();
      out.push(...(Array.isArray(m) ? m : [m]));
    } catch (e) {
      console.error('landmarks-modern (san-francisco):', e);
    }
  };
  add(() => bridges(lite, frame));
  add(() => transamerica(lite));
  add(() => salesforce(lite));
  add(() => bofa(lite));
  add(() => russ(lite));
  add(() => hobart(lite));
  add(() => sutro(lite));
  add(() => coit(lite));
  add(() => cityHall(lite));
  add(() => fineArts(lite));
  add(() => towerOfJewels(lite));
  add(() => expoPalaces(lite));
  add(() => fairmont(lite));
  add(() => palaceHotel(lite));
  add(() => grace(lite));
  add(() => alcatraz(lite));
  add(() => candlestick(lite));
  add(() => oracle(lite));
  add(() => chase(lite, frame));
  add(() => sfmoma(lite));
  add(() => deYoung(lite));
  add(() => transit(lite, frame));
  return out;
}

/** The Tower of Jewels, finished and standing. */
const jewelsOn = (y: number) => y >= 1915.0 && y < 1916.25;

/** A moment the layer watches: its year and how long it plays (seconds). */
const WATCH: Record<string, { year: number; end: number }> = {
  'expo-1915': { year: 1915.15, end: 40 },
};

export function landmarksModern(): CityLayer {
  const inner = landmarksLayer({
    id: 'landmarks-modern',
    models,
    groundAt: (lon, lat) => groundAtLonLat(lon, lat) * 10,
  });
  let ctx: CityContext;
  let jewels: LightCloud | null = null;
  /** The Golden Gate towers' floodlit materials (dark before 1987). */
  const ggFlood: MeshStandardMaterial[] = [];
  let year = Number.NaN;
  let clock = 0;
  let show: { id: string; t0: number } | null = null;

  const site = (root: Object3D, id: string): Group | null => (root.children.find((c) => c.name === id) as Group | undefined) ?? null;

  return {
    id: inner.id,
    async init(c) {
      ctx = c;
      await inner.init(c);
      const px = c.renderer.getPixelRatio();
      try {
        const tj = site(c.root, 'tower-of-jewels');
        if (tj) {
          jewels = jewelsCloud(jewelPoints(c.lite), px);
          tj.add(jewels.points);
        }
        const gg = site(c.root, 'golden-gate');
        if (gg) {
          // The towers are the model's first two part groups.
          const parts = gg.children.filter((o) => o instanceof Group).slice(0, 2);
          for (const p of parts)
            p.traverse((o) => {
              if (o instanceof Mesh && (o.name === 'paint' || o.name === 'metal') && o.material instanceof MeshStandardMaterial) ggFlood.push(o.material);
            });
        }
      } catch (e) {
        console.error('landmarks-modern (san-francisco): lights failed', e);
      }
      const y = c.year();
      if (!Number.isNaN(y)) this.setYear(y);
    },
    setYear(y) {
      inner.setYear(y);
      year = y;
      if (jewels) jewels.points.visible = jewelsOn(y);
    },
    update(t, dt) {
      clock = t;
      inner.update?.(t, dt);
      const n = ctx.night();
      let boost = 0;
      if (show) {
        const e = t - show.t0;
        const w = WATCH[show.id];
        if (e > w.end || Math.abs(year - w.year) > 3) show = null;
        else boost = smooth(e / 2) * (1 - smooth((e - (w.end - 4)) / 4));
      }
      if (jewels?.points.visible) {
        jewels.mat.uniforms.uTime.value = t;
        const b = show?.id === 'expo-1915' ? boost : 0;
        jewels.mat.uniforms.uOn.value = 0.3 + 0.5 * n + 0.2 * b;
        jewels.mat.uniforms.uBoost.value = b;
      }
      if (ggFlood.length && year < 1987) for (const m of ggFlood) m.emissive.multiplyScalar(0.12);
    },
    moment(id) {
      if (WATCH[id]) show = { id, t0: clock };
      // Watch only: the moments layer may act the moment out as well.
      return inner.moment?.(id) ?? false;
    },
    dispose() {
      if (jewels) {
        jewels.points.removeFromParent();
        jewels.points.geometry.dispose();
        jewels.mat.dispose();
      }
      jewels = null;
      ggFlood.length = 0;
      inner.dispose?.();
    },
  };
}
