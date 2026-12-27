import { AK, isBridge, RC, type CityMap } from './map';

/** What covers a 0.5 m cell of the district. */
export const CELL = { ground: 0, building: 1, road: 2, water: 3, park: 4, foot: 5, rail: 6, outside: 7 } as const;
export const RES = 0.5;

/**
 * The district rasterised into 0.5 m cells: all collision and "what am I standing on" questions are a
 * single array read. About 26 MB for Shibuya, built once at load in ~100 ms.
 */
export class Grid {
  readonly w: number;
  readonly h: number;
  readonly x0: number;
  readonly z0: number;
  readonly cells: Uint8Array;

  constructor(map: CityMap) {
    const [minX, minZ, maxX, maxZ] = map.extent;
    this.x0 = minX;
    this.z0 = minZ;
    this.w = Math.ceil((maxX - minX) / RES);
    this.h = Math.ceil((maxZ - minZ) / RES);
    this.cells = new Uint8Array(this.w * this.h);

    for (const a of map.areas) {
      const t = a.kind === AK.water ? CELL.water : a.kind === AK.parking ? CELL.road : a.kind === AK.rail ? CELL.rail : a.kind === AK.construction ? CELL.ground : CELL.park;
      if (t !== CELL.water) this.fillRing(a.ring, t);
    }
    for (const r of map.rail) if (!r.elevated) this.strokeLine(r.pts, 3.2, CELL.rail);
    // Water before streets: a road or path across a river or pond is a bridge.
    for (const r of map.rivers) this.strokeLine(r.pts, r.w, CELL.water);
    for (const a of map.areas) if (a.kind === AK.water) this.fillRing(a.ring, CELL.water);
    const V = map.verts;
    for (const r of map.roads) {
      if (r.elevated) continue;
      const t = r.cls >= RC.foot ? CELL.foot : CELL.road;
      const pts = new Float32Array(r.v.length * 2);
      r.v.forEach((v, i) => { pts[i * 2] = V[v * 2]; pts[i * 2 + 1] = V[v * 2 + 1]; });
      this.strokeLine(pts, r.w, t, t === CELL.foot ? [CELL.road] : undefined);
    }
    // Bridges leave the ground under them open. Other lifted buildings are solid, except where a main
    // road runs under them (the station over Meiji-dori): an underpass, not a way through the building.
    const lifted: CityMap['buildings'] = [];
    for (const b of map.buildings) {
      if (isBridge(b)) continue;
      this.fillRing(b.ring, CELL.building);
      if (b.holes) for (const h of b.holes) this.fillRing(h, CELL.ground);
      if (b.minH && b.minH > 2.5) lifted.push(b);
    }
    if (lifted.length) {
      const was = this.cells.slice();
      for (const b of lifted) this.fillRing(b.ring, CELL.outside + 1);
      for (const r of map.roads) {
        if (r.elevated || r.cls > RC.tertiary) continue;
        const pts = new Float32Array(r.v.length * 2);
        r.v.forEach((v, i) => { pts[i * 2] = V[v * 2]; pts[i * 2 + 1] = V[v * 2 + 1]; });
        this.strokeLine(pts, r.w, CELL.road, undefined, CELL.outside + 1);
      }
      for (let i = 0; i < this.cells.length; i++) if (this.cells[i] === CELL.outside + 1) this.cells[i] = was[i];
    }
  }

  at(x: number, z: number): number {
    const i = ((x - this.x0) / RES) | 0, j = ((z - this.z0) / RES) | 0;
    if (x < this.x0 || z < this.z0 || i >= this.w || j >= this.h) return CELL.outside;
    return this.cells[j * this.w + i];
  }

  /** Walls for people and cars: buildings, water and the map's edge. */
  solid(x: number, z: number): boolean {
    const c = this.at(x, z);
    return c === CELL.building || c === CELL.water || c === CELL.outside;
  }

  /** True if a circle of radius r at (x, z) touches a wall (8 samples on its rim plus the centre). */
  blocked(x: number, z: number, r: number): boolean {
    if (this.solid(x, z)) return true;
    const d = r * 0.7071;
    return this.solid(x + r, z) || this.solid(x - r, z) || this.solid(x, z + r) || this.solid(x, z - r)
      || this.solid(x + d, z + d) || this.solid(x - d, z + d) || this.solid(x + d, z - d) || this.solid(x - d, z - d);
  }

  /** Fraction (0..1) of the way from a to b before the first wall; 1 if clear. Only buildings stop shots. */
  ray(ax: number, az: number, bx: number, bz: number): number {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / (RES * 0.8));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const c = this.at(ax + (bx - ax) * t, az + (bz - az) * t);
      if (c === CELL.building || c === CELL.outside) return Math.max(0, (k - 1) / n);
    }
    return 1;
  }

  private fillRing(ring: Float32Array, t: number, keep?: number[]): void {
    const n = ring.length / 2;
    let zmin = Infinity, zmax = -Infinity;
    for (let i = 0; i < n; i++) { zmin = Math.min(zmin, ring[i * 2 + 1]); zmax = Math.max(zmax, ring[i * 2 + 1]); }
    const j0 = Math.max(0, Math.floor((zmin - this.z0) / RES)), j1 = Math.min(this.h - 1, Math.ceil((zmax - this.z0) / RES));
    const xs: number[] = [];
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + 0.5) * RES;
      xs.length = 0;
      for (let i = 0, k = n - 1; i < n; k = i++) {
        const zi = ring[i * 2 + 1], zk = ring[k * 2 + 1];
        if ((zi > z) !== (zk > z)) {
          const xi = ring[i * 2], xk = ring[k * 2];
          xs.push(xi + ((z - zi) / (zk - zi)) * (xk - xi));
        }
      }
      xs.sort((a, b) => a - b);
      const row = j * this.w;
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const i0 = Math.max(0, Math.ceil((xs[q] - this.x0) / RES - 0.5));
        const i1 = Math.min(this.w - 1, Math.floor((xs[q + 1] - this.x0) / RES - 0.5));
        for (let i = i0; i <= i1; i++) if (!keep || !keep.includes(this.cells[row + i])) this.cells[row + i] = t;
      }
    }
  }

  /** Stamps a polyline of width w; `keep` lists cell types the stroke must not overwrite, `only` the one it may. */
  private strokeLine(pts: Float32Array, w: number, t: number, keep?: number[], only?: number): void {
    const r = w / 2, r2 = r * r;
    for (let s = 0; s + 3 < pts.length; s += 2) {
      const ax = pts[s], az = pts[s + 1], bx = pts[s + 2], bz = pts[s + 3];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - this.x0) / RES)), i1 = Math.min(this.w - 1, Math.ceil((Math.max(ax, bx) + r - this.x0) / RES));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - this.z0) / RES)), j1 = Math.min(this.h - 1, Math.ceil((Math.max(az, bz) + r - this.z0) / RES));
      for (let j = j0; j <= j1; j++) {
        const z = this.z0 + (j + 0.5) * RES;
        for (let i = i0; i <= i1; i++) {
          const x = this.x0 + (i + 0.5) * RES;
          const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const ex = ax + dx * u - x, ez = az + dz * u - z;
          if (ex * ex + ez * ez > r2) continue;
          const k = j * this.w + i;
          if (keep && keep.includes(this.cells[k])) continue;
          if (only !== undefined && this.cells[k] !== only) continue;
          this.cells[k] = t;
        }
      }
    }
  }
}
