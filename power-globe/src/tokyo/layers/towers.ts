import { BufferAttribute, BufferGeometry, Color, Mesh, Points } from 'three';

import type { CityContext, CityLayer } from '../types';
import { loadTowers } from './towers-data';
import { buildTowers } from './towers-geometry';
import { aviationMaterial, towerDepthMaterial, towerMaterial, towerUniforms } from './towers-material';

/**
 * The tall buildings: every tower of 40 m and more from towers.json (real
 * footprints and heights; the landmarks are left to their own layers),
 * extruded into one merged mesh with a facade shader - glass curtain walls,
 * concrete and tile, a window grid by floor, the sky in the glass, lit
 * windows at night, red aviation lights on top. Each rises from the ground
 * over about a year and a half around its year built, crane on top; the
 * year is a single uniform.
 */
export function towers(): CityLayer {
  const u = towerUniforms();
  let ctx: CityContext | null = null;
  let mesh: Mesh | null = null;
  let points: Points | null = null;
  const ZENITH = new Color(0.45, 0.6, 0.95);

  return {
    id: 'towers',
    async init(c: CityContext) {
      ctx = c;
      const list = await loadTowers(c);
      const { geometry, lights } = buildTowers(list, { cranes: !c.lite, plants: !c.lite });
      mesh = new Mesh(geometry, towerMaterial(u, c.lite));
      mesh.customDepthMaterial = towerDepthMaterial(u);
      mesh.castShadow = !c.lite;
      mesh.receiveShadow = !c.lite;
      mesh.name = 'towers';
      c.root.add(mesh);

      if (lights.pos.length) {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(lights.pos), 3));
        g.setAttribute('aB', new BufferAttribute(new Float32Array(lights.b), 4));
        points = new Points(g, aviationMaterial(u));
        points.frustumCulled = false;
        points.renderOrder = 5;
        c.root.add(points);
      }
      u.uPx.value = c.renderer.getPixelRatio();
      const y = c.year();
      if (!Number.isNaN(y)) u.uYear.value = y;
    },
    setYear(year: number) {
      u.uYear.value = year;
    },
    update(t: number) {
      if (!ctx) return;
      u.uTime.value = t;
      u.uNight.value = ctx.night();
      // The glass reflects the sky the stage (or the atmosphere layer) shows.
      const fog = ctx.scene.fog;
      const bg = ctx.scene.background;
      const sky = fog && 'color' in fog ? fog.color : bg instanceof Color ? bg : null;
      if (sky) {
        u.uHorizon.value.copy(sky);
        u.uZenith.value.copy(sky).multiply(ZENITH);
      }
    },
    dispose() {
      mesh?.geometry.dispose();
      points?.geometry.dispose();
    },
  };
}
