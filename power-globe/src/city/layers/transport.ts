import { Color, InstancedBufferAttribute, InstancedMesh, Mesh } from 'three';

import type { CityContext, CityLayer } from '../types';
import { Mesher, pierGeometry } from './transport-build';
import type { LandData, LL, RailLine, RoadLine } from './transport-data';
import { LandMask, Smoke } from './transport-fx';
import { splitReclaim, type Reclaim } from './land-data';
import { Lights, pierMaterials, trackMaterials, U } from './transport-mat';
import { Rails } from './transport-rail';
import { Roads } from './transport-roads';
import { Water } from './transport-water';
import { Air } from './transport-air';
import { yawMatrix, type Shared } from './transport-common';

/**
 * Everything that moves, and the lines it moves on: the railways and their
 * trains (transport-rail), the expressways and their traffic
 * (transport-roads), the ships of the harbour and the rivers
 * (transport-water), the airports and their aircraft (transport-air) - from
 * the city's rail.json and roads.json, and its CityConfig.transport (fallback
 * lines, lanes, fleets, airports, liveries; Tokyo's: src/cities/tokyo/transport.ts).
 * Built once in init; following the year is a uniform and a few flags.
 *
 * Draw calls: one merged mesh for every track, viaduct, deck and runway;
 * one for the piers; instanced cars, noses, locomotives, road vehicles,
 * a mesh per ship and aircraft type; one for smoke; one for all night lights.
 *
 * Moments: the city's transport.debuts (a train's first run; Tokyo's
 * 'shinkansen-1964') and transport.squadrons (a fleet coming in; Tokyo's
 * 'black-ships', 1853).
 */
export function transport(): CityLayer {
  let ctx: CityContext;
  let sh: Shared;
  let rails: Rails;
  let roads: Roads;
  let water: Water;
  let air: Air;
  let ready = false;
  let pending: string | null = null;

  return {
    id: 'transport',

    async init(c: CityContext) {
      ctx = c;
      const lite = c.lite;
      const t0 = performance.now();
      const [railData, roadData, land, reclaim] = await Promise.all([
        c.data<RailLine[]>('rail.json'),
        c.data<RoadLine[]>('roads.json'),
        c.data<LandData>('land.json'),
        c.data<{ year: number; ring: LL[] }[]>('reclaim.json'),
      ]);
      const mask = land?.land?.length ? new LandMask(land) : null;
      const oldMask = land?.land?.length ? new LandMask(land, splitReclaim(reclaim as Reclaim[] | null).made.filter((r) => r.year > 1860).map((r) => r.ring)) : null;
      sh = {
        ctx: c,
        lite,
        mesher: new Mesher(),
        piers: [],
        lights: new Lights(lite ? 8000 : 30000),
        smoke: new Smoke(lite ? 300 : 900),
        land: mask,
        oldLand: oldMask,
      };
      const cfg = c.city.transport;
      rails = new Rails(sh);
      rails.init(railData?.length ? railData : (cfg?.rail ?? []), !!railData?.length);
      roads = new Roads(sh);
      roads.init(roadData?.length ? roadData : (cfg?.roads ?? []), !!roadData?.length);
      water = new Water(sh);
      water.init(land);
      air = new Air(sh);
      air.init();

      // The merged tracks, decks and runways.
      const tm = trackMaterials();
      const tracks = new Mesh(sh.mesher.geometry(), tm.mat);
      tracks.customDepthMaterial = tm.depth;
      tracks.receiveShadow = !lite;
      tracks.castShadow = !lite;
      tracks.frustumCulled = false;
      tracks.name = 'tracks';
      c.root.add(tracks);

      // Piers.
      const ps = sh.piers;
      if (ps.length) {
        const pg = pierGeometry();
        const at = new InstancedBufferAttribute(new Float32Array(ps.length * 3), 3);
        pg.setAttribute('aPier', at);
        const pm = pierMaterials();
        const piers = new InstancedMesh(pg, pm.mat, ps.length);
        piers.customDepthMaterial = pm.depth;
        const col = new Color();
        ps.forEach((p, i) => {
          yawMatrix(piers.instanceMatrix.array as Float32Array, i, p.x, p.y ?? 0, p.z, p.dx, p.dz, p.len, p.h, p.w);
          at.setXYZ(i, p.opened, p.closed, p.frac);
          piers.setColorAt(i, col.setHex(p.color));
        });
        piers.computeBoundingSphere();
        piers.castShadow = !lite;
        piers.receiveShadow = !lite;
        c.root.add(piers);
      }
      c.root.add(sh.smoke.mesh, sh.lights.points);
      ready = true;
      if (import.meta.env.DEV) console.debug(`transport: ${Math.round(performance.now() - t0)} ms, ${sh.mesher.pos.length / 9} track triangles, ${ps.length} piers`);
      if (pending) this.moment?.(pending);
    },

    setYear(year: number) {
      U.uYear.value = year;
      if (!ready) return;
      rails.setYear(year);
      roads.setYear(year);
      water.setYear(year);
      air.setYear(year);
    },

    update(t: number, dt: number) {
      if (!ready) return;
      const night = ctx.night();
      U.uNight.value = night;
      U.uTime.value = t;
      const r = ctx.renderer;
      const h = r.domElement.height;
      U.uScale.value = h / 2 / Math.tan((ctx.camera.fov * Math.PI) / 360);
      U.uMinPx.value = 1.6 * r.getPixelRatio();
      sh.lights.points.visible = night > 0.02;
      sh.lights.begin();
      rails.update(t, dt);
      roads.update(t);
      water.update(t, dt);
      air.update(t);
      sh.lights.end();
      sh.smoke.update(dt);
    },

    moment(id: string) {
      const t = ctx?.city.transport;
      const train = !!t?.debuts?.some((d) => d.moment === id);
      const fleet = !!t?.squadrons?.some((q) => q.moment === id);
      if (!train && !fleet) return false;
      if (!ready) {
        pending = id;
        return true;
      }
      pending = null;
      return fleet ? water.moment(id) : rails.moment(id);
    },
  };
}
