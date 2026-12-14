import { Group, type Object3D } from 'three';

import type { CityLayer } from '../../city/types';
import { groundAtLonLat } from '../../city/ground';
import { landmarksLayer, type Frame, type LandmarkPart } from '../../city/layers/landmarks';
import { smooth } from '../../city/layers/modern-kit';
import type { ModelDef } from '../../city/layers/modern-sites';
import { bridges } from './landmarks-modern-bridges';
import { downtown } from './landmarks-modern-downtown';
import { icons } from './landmarks-modern-icons';
import { RESERVED_MODERN } from './landmarks-modern-sites';
import { COLISEUM_FLAME, TORCH, venues } from './landmarks-modern-venues';

/**
 * Los Angeles's landmarks of 1900 to today, modelled at their true places,
 * heights and silhouettes by the generic landmarks layer
 * (src/city/layers/landmarks.ts): each rises through its construction years
 * (cranes ride the tall ones from the 1960s on) and lights up at night - lit
 * windows, floodlit stone, aviation beacons, the bridges' lamps.
 *
 * - 1909-1939: the Santa Monica Pier (1909; the Hippodrome 1916), the
 *   Ambassador Hotel (1921), the Watts Towers (1921-1954), the Rose Bowl
 *   (1922, closed 1928), the Hollywood Bowl (1922; shell 1929), the
 *   Coliseum (1923, raised and given its torch for 1932), the Central
 *   Library (1926), the Chinese Theatre (1927), City Hall (1928), the
 *   Richfield Tower and Bullocks Wilshire (1929), the Eastern Columbia
 *   (1930), the Sixth Street Viaduct (1932), the Griffith Observatory and
 *   the Pan-Pacific Auditorium (1935), Union Station (1939).
 * - 1956-1973: the Capitol Records Tower, the Theme Building at LAX (1961),
 *   Dodger Stadium (1962), the Vincent Thomas Bridge (1963), the Forum and
 *   the Queen Mary (1967), the Gerald Desmond Bridge (1968), the Aon Center.
 * - 1989-today: the U.S. Bank Tower, the Getty Center (1997), the Staples
 *   Center (1999), the Cathedral (2002), Disney Hall (2003), the new
 *   Hollywood Bowl shell (2004), the Wilshire Grand (2017), SoFi Stadium
 *   and the Long Beach International Gateway (2020), the new Sixth Street
 *   Viaduct (2022).
 *
 * Losses are non-graphic - a building is simply absent after its date: the
 * Richfield Tower (1969), the Pan-Pacific (1989), the 1929 Bowl shell
 * (2003), the Ambassador (2006), the old Sixth Street Viaduct (2016), the
 * Gerald Desmond (2021-2023).
 *
 * The layer watches 'olympics-1932' and 'olympics-1984' without claiming
 * them (the moments layer acts them out): the Coliseum's torch is lit.
 * Sites stand on the city's ground (CityConfig.ground, through groundAt).
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export { RESERVED_MODERN };
export const RESERVED = RESERVED_MODERN;

function models(lite: boolean, frame: Frame): ModelDef[] {
  const out: ModelDef[] = [];
  const add = (f: () => ModelDef[]) => {
    try {
      out.push(...f());
    } catch (e) {
      console.error('landmarks-modern (los-angeles):', e);
    }
  };
  add(() => downtown(lite));
  add(() => venues(lite));
  add(() => icons(lite, frame));
  add(() => bridges(lite, frame));
  return out;
}

/** A site's ground: the lowest of a few samples round it, so a hillside site does not float (metres). */
function siteGround(lon: number, lat: number): number {
  const d = 25 / 111000;
  const k = Math.cos((lat * Math.PI) / 180);
  let m = Number.POSITIVE_INFINITY;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) m = Math.min(m, groundAtLonLat(lon + (dx * d) / k, lat + dy * d));
  return Number.isFinite(m) ? Math.max(0, m * 10) : 0;
}

/** The Olympic moments the Coliseum's torch burns through: [year, seconds]. */
const OLYMPICS: Record<string, [number, number]> = {
  'olympics-1932': [1932.58, 42],
  'olympics-1984': [1984.57, 42],
};

export function landmarksModern(): CityLayer {
  let year = Number.NaN;
  /** The flame's pivot at the torch's bowl: it grows and flickers about that point, hidden outside the moments. */
  let flame: Object3D | null = null;
  let burning: string | null = null;

  const hide = () => {
    if (flame) flame.visible = false;
  };

  /** The torch: lit with the moment, flickering, out when it ends or the year moves on. */
  const torch = (id: string) => (p: LandmarkPart, e: number, night: number): boolean => {
    const [y, end] = OLYMPICS[id];
    if (!flame || burning !== id || e > end) {
      hide();
      if (burning === id) burning = null;
      return false;
    }
    // The stage eases the year toward the card's: wait (unlit) while the shown year is still far from the Games.
    if (Math.abs(year - y) > 3) {
      hide();
      return true;
    }
    const on = Math.max(0.02, smooth(e / 2.5) * (1 - smooth((e - (end - 3)) / 3)));
    const fl = 1 + 0.08 * Math.sin(e * 23) + 0.05 * Math.sin(e * 37 + 1.3);
    flame.visible = true;
    flame.scale.set(on, on * fl, on);
    for (const l of p.mats.lamps) l.color.setScalar((1.6 + 1.4 * night) * fl);
    return true;
  };

  const inner = landmarksLayer({
    id: 'landmarks-modern',
    models,
    groundAt: siteGround,
    moments: Object.fromEntries(Object.keys(OLYMPICS).map((id) => [id, { site: COLISEUM_FLAME, play: torch(id) }])),
  });

  return {
    id: inner.id,
    async init(c) {
      await inner.init(c);
      // Gather the flame's meshes and glow under one pivot at the torch, so it scales about the bowl, not the field.
      const site = c.root.children.find((o) => o.name === COLISEUM_FLAME);
      const part = site?.children.find((o) => o instanceof Group);
      if (part) {
        const pivot = new Group();
        pivot.position.set(TORCH[0], TORCH[1], TORCH[2]);
        for (const o of [...part.children]) {
          o.position.x -= TORCH[0];
          o.position.y -= TORCH[1];
          o.position.z -= TORCH[2];
          pivot.add(o);
        }
        part.add(pivot);
        flame = pivot;
      }
      hide();
    },
    setYear(y) {
      year = y;
      inner.setYear(y);
    },
    update(t, dt) {
      inner.update?.(t, dt);
    },
    moment(id) {
      if (OLYMPICS[id]) {
        burning = id;
        inner.moment?.(id);
      } else if (burning) {
        burning = null;
        hide();
      }
      // Watch only: the moments layer acts the Games out (fireworks over the Coliseum).
      return false;
    },
    dispose() {
      flame = null;
      inner.dispose?.();
    },
  };
}
