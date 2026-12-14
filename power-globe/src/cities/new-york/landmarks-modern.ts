import { MeshBasicMaterial, MeshStandardMaterial, Points, type Material, type Object3D, type WebGLRenderer } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import { groundAtLonLat } from '../../city/ground';
import { landmarksLayer, type Frame } from '../../city/layers/landmarks';
import type { ModelDef } from '../../city/layers/modern-sites';
import { smooth } from '../../city/layers/modern-kit';
import { flatiron, grandCentral, madisonSquareGarden, metLife, municipal, pennStation, singer, timesTower, woolworth } from './landmarks-modern-early';
import { chrysler, empireState, rock30, wall40, williamsburgh } from './landmarks-modern-deco';
import { citigroup, guggenheim, memorial, oculus, oneWtc, panAm, seagram, twinTowers, unitedNations } from './landmarks-modern-late';
import { centralParkTower, hudsonYards10, hudsonYards30, one57, park432, vanderbilt, vessel, west57 } from './landmarks-modern-tall';
import { gwBridge, hellGateBridge, manhattanBridge, queensboroBridge, verrazzanoBridge, williamsburgBridge } from './landmarks-modern-bridges';
import { ballparks, nysPavilion, parachuteJump, unisphere } from './landmarks-modern-venues';
import { RESERVED_MODERN } from './landmarks-modern-sites';

/**
 * New York's landmarks of 1900 to today, modelled at their true places,
 * heights and silhouettes by the generic landmarks layer
 * (src/city/layers/landmarks.ts): each rises through its construction years
 * with tower cranes riding its top, and lights up at night (lit windows,
 * floodlit crowns, aviation beacons, the bridges' necklaces).
 *
 * - 1900-1915: the Flatiron, the Times Tower, the Singer Building (gone
 *   1968), the Met Life tower, the Woolworth, the Municipal Building, Grand
 *   Central and Penn Station (demolished 1963-66; Madison Square Garden 1968).
 * - 1927-1933: the Williamsburgh Savings Bank, 40 Wall Street, the Chrysler
 *   (its spire raised out of the crown in October 1929), the Empire State
 *   (its TV mast 1950-51), 30 Rockefeller Plaza.
 * - Post-war: the UN, Seagram, the Guggenheim, Pan Am, the World Trade
 *   Center, Citicorp; the memorial, One World Trade Center, the Oculus.
 * - Today: 432 Park, One57, 111 West 57th, Central Park Tower, One
 *   Vanderbilt, Hudson Yards and the Vessel.
 * - Bridges: Williamsburg, Manhattan, Queensboro, Hell Gate, George
 *   Washington, Verrazzano-Narrows. Ballparks: Ebbets Field, both Yankee
 *   Stadiums, Shea, Citi Field. The 1964 Fair's Unisphere and NYS Pavilion,
 *   Coney Island's Parachute Jump.
 *
 * Demolitions and destructions are non-graphic: a building is simply absent
 * after its date (the twin towers from the morning of 11 September 2001),
 * or, for a planned demolition, it is taken down over its demolition years.
 *
 * The layer watches two moments without claiming them (the moments layer
 * acts them out): 'blackout-1977' puts out every landmark's lights, and
 * 'sandy-2012' those of Lower Manhattan, below about 26th Street.
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export { RESERVED_MODERN };
export const RESERVED = RESERVED_MODERN;

function models(lite: boolean, frame: Frame): ModelDef[] {
  return [
    flatiron(lite),
    timesTower(lite),
    singer(lite),
    metLife(lite),
    woolworth(lite),
    municipal(lite),
    grandCentral(lite),
    pennStation(lite),
    madisonSquareGarden(lite),
    williamsburgh(lite),
    wall40(lite),
    chrysler(lite),
    empireState(lite),
    rock30(lite),
    unitedNations(lite, frame),
    seagram(lite),
    panAm(lite),
    guggenheim(lite),
    ...twinTowers(lite),
    memorial(lite, frame),
    oneWtc(lite),
    oculus(lite),
    citigroup(lite),
    park432(lite),
    one57(lite),
    west57(lite),
    centralParkTower(lite),
    vanderbilt(lite),
    hudsonYards10(lite),
    hudsonYards30(lite),
    vessel(lite),
    williamsburgBridge(lite),
    manhattanBridge(lite),
    queensboroBridge(lite, frame),
    hellGateBridge(lite),
    gwBridge(lite),
    verrazzanoBridge(lite),
    ...ballparks(lite),
    unisphere(lite),
    nysPavilion(lite),
    parachuteJump(lite),
  ];
}

/** Sites dark in a moment's power cut: which, and the moment's year. */
const OUTAGES: Record<string, { year: number; dark(lat: number): boolean }> = {
  'blackout-1977': { year: 1977.53, dark: () => true },
  'sandy-2012': { year: 2012.83, dark: (lat) => lat < 40.745 },
};

/** Put out (k 0..1) the night lights of the site groups `dark`: emissive glow, lamps, beacons and lit windows. */
function dim(root: Object3D, dark: Set<string>, k: number, renderer: WebGLRenderer, lit: Map<Material, number>): void {
  if (k <= 0) return;
  const f = 1 - k;
  for (const site of root.children) {
    if (!dark.has(site.name)) continue;
    site.traverse((o) => {
      if (o instanceof Points) {
        o.material.opacity *= f;
        return;
      }
      const m = (o as { material?: Material }).material;
      if (!m) return;
      if (m instanceof MeshStandardMaterial) {
        m.emissive.multiplyScalar(f);
        // The window shader's share of lit windows (its compiled uniforms).
        const u = (renderer.properties.get(m) as { uniforms?: Record<string, { value: number }> }).uniforms?.uLit;
        if (u) {
          if (!lit.has(m)) lit.set(m, u.value);
          u.value = (lit.get(m) as number) * f;
        }
      } else if (m instanceof MeshBasicMaterial) {
        m.color.multiplyScalar(0.25 + 0.75 * f);
      }
    });
  }
}

function restore(renderer: WebGLRenderer, lit: Map<Material, number>): void {
  for (const [m, v] of lit) {
    const u = (renderer.properties.get(m) as { uniforms?: Record<string, { value: number }> }).uniforms?.uLit;
    if (u) u.value = v;
  }
  lit.clear();
}

export function landmarksModern(): CityLayer {
  const inner = landmarksLayer({
    id: 'landmarks-modern',
    models,
    groundAt: (lon, lat) => groundAtLonLat(lon, lat) * 10,
  });
  let ctx: CityContext;
  let root: Object3D;
  let clock = 0;
  let outage: { t0: number; year: number; sites: Set<string> } | null = null;
  const lit = new Map<Material, number>();
  const siteLat = new Map<string, number>();
  return {
    id: inner.id,
    async init(c) {
      ctx = c;
      root = c.root;
      await inner.init(c);
      // Site groups are named by model id; their latitude from the group's place.
      for (const g of root.children) siteLat.set(g.name, c.toLonLat(g.position.x, g.position.z)[1]);
    },
    setYear(y) {
      inner.setYear(y);
    },
    update(t, dt) {
      clock = t;
      inner.update?.(t, dt);
      if (!outage) return;
      const e = t - outage.t0;
      const away = Math.abs(ctx.year() - outage.year) > 1;
      if (away || e > 90) {
        restore(ctx.renderer, lit);
        outage = null;
        return;
      }
      // The lights go out in a couple of seconds, flickering, and stay out.
      const k = smooth((e - 0.6) / 2.4) * (e < 3 ? 0.75 + 0.25 * Math.sin(e * 40) : 1);
      dim(root, outage.sites, k, ctx.renderer, lit);
    },
    moment(id) {
      const o = OUTAGES[id];
      if (o) {
        restore(ctx.renderer, lit);
        const sites = new Set<string>();
        for (const g of root.children) if (o.dark(siteLat.get(g.name) ?? 0)) sites.add(g.name);
        outage = { t0: clock, year: o.year, sites };
      }
      // Watch only: the moments layer acts the moment out.
      return inner.moment?.(id) ?? false;
    },
    dispose() {
      if (ctx) restore(ctx.renderer, lit);
      inner.dispose?.();
    },
  };
}
