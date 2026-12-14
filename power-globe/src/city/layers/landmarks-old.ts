import type { CityContext, CityLayer } from '../types';
import { Kit, makeMats, type Mats } from './old-kit';

/**
 * The baked-landmarks layer, for old and stone-and-timber landmarks built
 * with the old kit (old-kit.ts): the city's `build` places every piece with
 * its life (Kit.piece) and the layer bakes them into one merged mesh per
 * material at init. The year is a single uniform, so setYear costs nothing:
 * pieces rise from their base as their year comes and sink - charring if
 * they burned - when they go. At night temples are floodlit and lamps glow.
 *
 * A burn moment (optional): pieces with `burn: 2` burn down to their base
 * when the moment plays while the year sits in its window - e.g. Tokyo's
 * keep in the Meireki fire. The layer only plays the buildings' part and
 * returns false, so the moments layer still plays the fire itself.
 *
 *   oldLandmarksLayer({ id: 'landmarks-old', build: (kit, ctx) => { kit.place(x, 0, z, 30); kit.piece({ from: 1638, to: 1657 }, 0); ... },
 *     burn: { moment: 'meireki-fire', window: [1656.9, 1657.6] } })
 */

export interface OldLandmarksOptions {
  /** The layer id (its root group's name; the moments' sway finds it by a 'landmarks' prefix). Default 'landmarks-old'. */
  id?: string;
  /** Place the pieces (may await data, e.g. ctx.data('land.json') for outlines). */
  build(kit: Kit, ctx: CityContext): void | Promise<void>;
  burn?: {
    moment: string;
    /** The years [from, to] the moment can play in; outside them it is reset. */
    window: [number, number];
    /** Seconds after the moment starts before the pieces catch (default 3), and how long they take to burn down (default 7). */
    delay?: number;
    duration?: number;
  };
}

export function oldLandmarksLayer(opts: OldLandmarksOptions): CityLayer {
  const id = opts.id ?? 'landmarks-old';
  let mats: Mats | null = null;
  let ctx: CityContext;
  let burning = -1;
  let burnT0 = 0;
  let clock = 0;
  const burn = opts.burn;

  return {
    id,
    async init(c: CityContext) {
      ctx = c;
      mats = makeMats();
      const kit = new Kit();
      await opts.build(kit, c);
      if (import.meta.env.DEV) console.info(`${c.city.id}: ${id} ${kit.verts} vertices`);
      for (const m of kit.build(mats, !c.lite)) c.root.add(m);
    },
    setYear(year: number) {
      if (!mats) return;
      mats.shared.uYear.value = year;
      // the burn moment only plays while the year sits at it
      if (burn && (year < burn.window[0] || year > burn.window[1])) {
        burning = -1;
        mats.shared.uBurn.value = 0;
      }
    },
    update(t: number) {
      clock = t;
      if (!mats) return;
      const n = ctx.night();
      mats.mats.glow.emissiveIntensity = n * 1.3;
      mats.mats.lantern.emissiveIntensity = 0.05 + n * 0.9;
      // temples are floodlit at night
      mats.mats.lacquer.emissiveIntensity = n * 0.3;
      if (burn && burning >= 0) {
        const u = Math.max(0, Math.min(1, (t - burnT0 - (burn.delay ?? 3)) / (burn.duration ?? 7)));
        mats.shared.uBurn.value = u;
        burning = u;
      }
    },
    moment(mid: string) {
      if (burn && mid === burn.moment) {
        burning = 0;
        burnT0 = clock;
      }
      // the moments layer plays the fire itself
      return false;
    },
    dispose() {
      if (!mats) return;
      for (const m of Object.values(mats.mats)) {
        m.map?.dispose();
        m.dispose();
      }
      mats.depth.dispose();
    },
  };
}
