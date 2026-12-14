import { CanvasTexture, Color, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Object3D, type Texture } from 'three';

import { groundAtLonLat } from '../../city/ground';
import { landmarksLayer } from '../../city/layers/landmarks';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import type { Kit } from '../../city/layers/old-kit';
import type { CityContext, CityLayer } from '../../city/types';
import { buildCommune, buildMain } from './landmarks-early-build';
import { eiffelLights, eiffelTower, type EiffelLights } from './landmarks-early-iron';

export { RESERVED_EARLY } from './landmarks-early-reserved';

/**
 * Paris's landmarks before 1900, at their true places and sizes: Roman
 * Lutetia (the forum, the baths, the arena, the island's wall), the walls
 * (Philippe Auguste's, Charles V's, the Farmers-General and the Thiers
 * fortifications), the Louvre from Philippe Auguste's fortress to Napoleon
 * III's palace, the Tuileries, the Bastille, the Châtelet, the Temple,
 * Vincennes, Notre-Dame and the churches, the palaces and squares (Place
 * des Vosges, Vendôme, Concorde), the domes, the triumphal arches, the old
 * bridges (with their houses), Les Halles, the stations, Versailles, the
 * Opéra, Sacré-Cœur and the Eiffel Tower.
 *
 * Three layers in one (the stage sees one, 'landmarks-early', whose id the
 * quakes' sway finds):
 *  - the stone landmarks, baked by the old-landmarks layer: one mesh per
 *    material, the year a single uniform. Their roofs and Notre-Dame's
 *    spire burn down in the 'notre-dame-2019' moment;
 *  - the buildings the Commune burned (the Tuileries, the Hôtel de Ville),
 *    a second baked layer whose burn moment is 'commune-1871'; their black
 *    shells stand until they are cleared or rebuilt;
 *  - the Eiffel Tower, modelled with the landmark framework (it rises
 *    1887-1889 through a clipping plane), repainted through its colours,
 *    and lit by era: gas lamps and a beacon (1889), floodlights (1937),
 *    golden lights (1985), the sparkle (2000). It blazes for 'expo-1889'
 *    and 'olympics-2024', which the moments layer plays (none is claimed).
 * Floodlit stone (the 'lacquer' material, restyled here) lights up at night
 * only once monuments were floodlit (from the 1920s).
 */

const FLOOD_FROM = 1920;
const FLOOD_FULL = 1937;

export function landmarksEarly(): CityLayer {
  let ctx: CityContext;
  let year = Number.NaN;
  const flood: MeshStandardMaterial[] = [];
  const glass: MeshStandardMaterial[] = [];
  let lights: EiffelLights | null = null;
  let clock = 0;
  const shows: Record<string, number> = {};

  const main = oldLandmarksLayer({
    id: 'landmarks-early-stone',
    build: (kit: Kit, c: CityContext) => buildMain(kit, c),
    burn: { moment: 'notre-dame-2019', window: [2019.2, 2019.6], delay: 5, duration: 10 },
  });
  const commune = oldLandmarksLayer({
    id: 'landmarks-early-commune',
    build: (kit: Kit, c: CityContext) => buildCommune(kit, c),
    burn: { moment: 'commune-1871', window: [1871.3, 1871.6], delay: 3, duration: 9 },
  });
  const iron = landmarksLayer({
    id: 'landmarks-early-iron',
    models: (lite) => [eiffelTower(lite)],
    groundAt: (lon, lat) => groundAtLonLat(lon, lat) * 10,
  });
  const subs = [main, commune, iron];

  return {
    id: 'landmarks-early',
    async init(c: CityContext) {
      ctx = c;
      const before = new Set(c.root.children);
      for (const s of subs) {
        try {
          await s.init(c);
        } catch (e) {
          console.error(`paris: ${s.id} failed`, e);
        }
      }
      for (const o of c.root.children) if (!before.has(o)) restyle(o, flood, glass);
      lights = eiffelLights(c);
      const y = c.year();
      if (!Number.isNaN(y)) this.setYear(y);
    },
    setYear(y: number) {
      if (y === year) return;
      year = y;
      for (const s of subs) s.setYear(y);
      lights?.setYear(y);
    },
    update(t: number, dt: number) {
      clock = t;
      for (const s of subs) s.update?.(t, dt);
      const n = ctx.night();
      const y = Number.isNaN(year) ? 2025 : year;
      const k = Math.max(0, Math.min(1, (y - FLOOD_FROM) / (FLOOD_FULL - FLOOD_FROM)));
      for (const m of flood) m.emissiveIntensity = n * (0.05 + 0.32 * k);
      // windows: candle and gas light before electricity
      const g = y < 1880 ? 0.55 : y < 1920 ? 0.8 : 1;
      for (const m of glass) m.emissiveIntensity = n * 1.3 * g;
      lights?.update(t, n, shows);
    },
    moment(id: string) {
      for (const s of subs) s.moment?.(id);
      shows[id] = clock;
      // only watched: the moments layer plays the fires, the smoke and the fireworks
      return false;
    },
    dispose() {
      for (const s of subs) s.dispose?.();
      lights?.dispose();
    },
  };
}

/**
 * The old kit's materials as Paris needs them: 'lacquer' becomes floodlit
 * limestone (the stone texture, matte, warm light from below at night),
 * 'copper' a seamed grey roof sheet (slate, lead, zinc) rather than green.
 */
function restyle(root: Object3D, flood: MeshStandardMaterial[], glass: MeshStandardMaterial[]): void {
  const fine = ashlar(false), rough = ashlar(true);
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = o.material as MeshStandardMaterial;
    if (o.name === 'old-stone' && m.map !== rough) {
      m.map = rough;
      m.bumpMap = rough;
      m.bumpScale = 2.5;
      m.needsUpdate = true;
    } else if (o.name === 'old-lacquer' && !flood.includes(m)) {
      m.map = fine;
      m.bumpMap = fine;
      m.bumpScale = 1.5;
      m.emissiveMap = fine; // the floodlight shows the coursing (and the colour) of the stone
      m.roughness = 0.88;
      m.emissive = new Color(0xffcf96);
      m.emissiveIntensity = 0;
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vFlood;')
          .replace('#include <project_vertex>', 'vFlood = transformed.y - aLife.z;\n#include <project_vertex>');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vFlood;')
          .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance *= mix(1.2, 0.55, clamp(vFlood / 6.0, 0.0, 1.0));\n#include <lights_fragment_begin>');
      };
      m.customProgramCacheKey = () => 'paris-old-flood';
      m.needsUpdate = true;
      flood.push(m);
    } else if (o.name === 'old-copper') {
      m.metalness = 0.15;
      m.roughness = 0.62;
    } else if (o.name === 'old-glow' && !glass.includes(m)) {
      m.roughness = 0.25;
      m.metalness = 0.1;
      glass.push(m);
    }
  });
}

let ashlarTex: [Texture | null, Texture | null] = [null, null];

/** Paris limestone: pale ashlar in courses about 0.5 m high (6 m square); rough: older, weathered masonry. */
function ashlar(rough: boolean): Texture {
  const cached = ashlarTex[rough ? 1 : 0];
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let seed = rough ? 11 : 5;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pm = 512 / 6;
  g.fillStyle = rough ? '#9c968c' : '#bdb8ae';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; ) {
    const h = (rough ? 0.42 + r() * 0.3 : 0.5) * pm;
    for (let x = -r() * pm; x < 512; ) {
      const w = (0.8 + r() * (rough ? 0.9 : 0.7)) * pm;
      const l = (rough ? 200 : 232) + (r() - 0.5) * (rough ? 34 : 14);
      g.fillStyle = `rgb(${l},${l - 2},${l - 6})`;
      g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < (rough ? 9000 : 5000); i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${rough ? 0.07 : 0.04})`;
    g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / 6, 1 / 6);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  ashlarTex[rough ? 1 : 0] = t;
  return t;
}
