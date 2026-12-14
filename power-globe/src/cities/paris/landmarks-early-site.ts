import { toXZ } from '../../city/geo';
import { groundAt } from '../../city/ground';
import type { Kit, Life } from '../../city/layers/old-kit';

/** Not yet gone. */
export const NOW = 1e5;

/**
 * Where a landmark stands: its origin at [lon, lat] on the ground, its local
 * -z axis toward the compass bearing `heading`. `life()` starts a new piece
 * (its years, rising from `baseM` metres above the site's ground) and resets
 * the kit's frame to the site; build in metres after it, never call it inside
 * a sub() frame.
 */
export class Site {
  readonly x: number;
  readonly z: number;
  /** The ground under the origin, scene units. */
  readonly gy: number;
  constructor(
    readonly kit: Kit,
    readonly lon: number,
    readonly lat: number,
    readonly heading: number,
    groundOffsetM = 0
  ) {
    [this.x, this.z] = toXZ(lon, lat);
    this.gy = groundAt(this.x, this.z) + groundOffsetM / 10;
  }
  /** World [x, z] (scene units) of a point in the site's frame (metres). */
  world(xm: number, zm: number): [number, number] {
    const h = (this.heading * Math.PI) / 180;
    const east = xm * Math.cos(h) - zm * Math.sin(h);
    const north = -xm * Math.sin(h) - zm * Math.cos(h);
    return [this.x + east / 10, this.z - north / 10];
  }
  /** The ground at a point of the frame, metres above the site's origin. */
  yAt(xm: number, zm: number): number {
    const [x, z] = this.world(xm, zm);
    return (groundAt(x, z) - this.gy) * 10;
  }
  life(l: Life, baseM = 0): this {
    this.kit.place(this.x, this.gy, this.z, this.heading);
    this.kit.piece(l, this.gy + baseM / 10);
    return this;
  }
}

export interface Ctx {
  kit: Kit;
  lite: boolean;
}
