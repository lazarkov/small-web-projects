import { BufferGeometry, Color, Mesh, MeshStandardMaterial, Shape, ShapeGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { CityContext, CityLayer } from '../../city/types';
import { parisPonds } from './terrain';

/**
 * The water of the ponds and lakes up on Paris's hills (the Buttes-Chaumont,
 * Montsouris, the Bois de Vincennes, Saint-Cloud, Meudon, Sceaux...). The
 * engine's water lies at the river's level (0) and the ground is cut away
 * over every water area of land.json; up on a hill that would leave a well.
 * terrain.ts levels the ground round each such pond at its water's height,
 * and this layer lays the water there: one merged mesh, a little wider than
 * the pond and just under the ground, so the ground's own (exact) shore
 * shows. Draw it right after land().
 */
export function ponds(): CityLayer {
  return {
    id: 'ponds',
    init(ctx: CityContext) {
      const water = ctx.city.water?.river ?? [0.025, 0.06, 0.055];
      const geos: BufferGeometry[] = [];
      for (const p of parisPonds()) {
        const n = p.ring.length / 2;
        let cx = 0, cz = 0;
        for (let i = 0; i < n; i++) {
          cx += p.ring[i * 2];
          cz += p.ring[i * 2 + 1];
        }
        cx /= n;
        cz /= n;
        // Grown 15 m outward from the centre, so no gap shows at the shore.
        const pts = Array.from({ length: n }, (_, i) => {
          const x = p.ring[i * 2], z = p.ring[i * 2 + 1];
          const d = Math.hypot(x - cx, z - cz) || 1;
          const k = (d + 15) / d;
          return new Vector2((cx + (x - cx) * k) / 10, -(cz + (z - cz) * k) / 10);
        });
        const g = new ShapeGeometry(new Shape(pts));
        g.rotateX(-Math.PI / 2);
        g.translate(0, p.level / 10 - 0.06, 0);
        geos.push(g);
      }
      if (!geos.length) return;
      const geo = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      const mat = new MeshStandardMaterial({ color: new Color(water[0] * 1.3, water[1] * 1.3, water[2] * 1.3), roughness: 0.12, metalness: 0.2 });
      const mesh = new Mesh(geo, mat);
      mesh.name = 'ponds';
      mesh.receiveShadow = !ctx.lite;
      mesh.renderOrder = -1;
      ctx.root.add(mesh);
    },
    setYear() {},
  };
}
