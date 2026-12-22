import { CELL, RES } from '../grid';

/**
 * Collision for one interior: the same API as the city Grid (at/solid/blocked/ray), over a small
 * box of 0.5 m cells, plus breadth-first flow fields so people can walk around shelves and counters.
 */
export class RoomGrid {
  readonly w: number;
  readonly h: number;
  readonly cells: Uint8Array;
  /** 1 where a person (r 0.3) fits. */
  readonly free: Uint8Array;
  private queue: Int32Array;

  constructor(readonly x0: number, readonly z0: number, wm: number, hm: number) {
    this.w = Math.ceil(wm / RES);
    this.h = Math.ceil(hm / RES);
    this.cells = new Uint8Array(this.w * this.h).fill(1);
    this.free = new Uint8Array(this.w * this.h);
    this.queue = new Int32Array(this.w * this.h);
  }

  /** Sets cells whose centres fall inside the rectangle (world metres) to v (0 floor, 1 wall). */
  rect(ax: number, az: number, bx: number, bz: number, v: number): void {
    let i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - this.x0) / RES - 0.5)), i1 = Math.min(this.w - 1, Math.floor((Math.max(ax, bx) - this.x0) / RES - 0.5));
    let j0 = Math.max(0, Math.ceil((Math.min(az, bz) - this.z0) / RES - 0.5)), j1 = Math.min(this.h - 1, Math.floor((Math.max(az, bz) - this.z0) / RES - 0.5));
    // Thin walls and posts still take the cell under their middle.
    if (i0 > i1) i0 = i1 = Math.floor(((ax + bx) / 2 - this.x0) / RES);
    if (j0 > j1) j0 = j1 = Math.floor(((az + bz) / 2 - this.z0) / RES);
    if (i0 < 0 || j0 < 0 || i1 >= this.w || j1 >= this.h) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.cells[j * this.w + i] = v;
  }

  /** Call once after all rects: works out where a person fits. */
  finish(): void {
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      this.free[j * this.w + i] = this.blocked(this.x0 + (i + 0.5) * RES, this.z0 + (j + 0.5) * RES, 0.28) ? 0 : 1;
    }
  }

  at(x: number, z: number): number {
    const i = ((x - this.x0) / RES) | 0, j = ((z - this.z0) / RES) | 0;
    if (x < this.x0 || z < this.z0 || i >= this.w || j >= this.h) return CELL.outside;
    return this.cells[j * this.w + i] ? CELL.building : CELL.ground;
  }

  solid(x: number, z: number): boolean {
    const i = ((x - this.x0) / RES) | 0, j = ((z - this.z0) / RES) | 0;
    if (x < this.x0 || z < this.z0 || i >= this.w || j >= this.h) return true;
    return this.cells[j * this.w + i] !== 0;
  }

  blocked(x: number, z: number, r: number): boolean {
    if (this.solid(x, z)) return true;
    const d = r * 0.7071;
    return this.solid(x + r, z) || this.solid(x - r, z) || this.solid(x, z + r) || this.solid(x, z - r)
      || this.solid(x + d, z + d) || this.solid(x - d, z + d) || this.solid(x + d, z - d) || this.solid(x - d, z - d);
  }

  ray(ax: number, az: number, bx: number, bz: number): number {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / (RES * 0.8));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      if (this.solid(ax + (bx - ax) * t, az + (bz - az) * t)) return Math.max(0, (k - 1) / n);
    }
    return 1;
  }

  cell(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / RES), j = Math.floor((z - this.z0) / RES);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }

  /** The free cell nearest (x, z) within a few cells, or -1. */
  nearestFree(x: number, z: number): number {
    const c = this.cell(x, z);
    if (c >= 0 && this.free[c]) return c;
    const ci = Math.floor((x - this.x0) / RES), cj = Math.floor((z - this.z0) / RES);
    let best = -1, bd = Infinity;
    for (let r = 1; r <= 4 && best < 0; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= this.w || j >= this.h || !this.free[j * this.w + i]) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = j * this.w + i; }
      }
    }
    return best;
  }

  /** Breadth-first distances (in cells) to the given target point; 65535 = unreachable. Writes into `out`. */
  field(tx: number, tz: number, out?: Uint16Array): Uint16Array {
    const f = out ?? new Uint16Array(this.w * this.h);
    f.fill(65535);
    const t = this.nearestFree(tx, tz);
    if (t < 0) return f;
    const q = this.queue, w = this.w, h = this.h, free = this.free;
    let head = 0, tail = 0;
    f[t] = 0; q[tail++] = t;
    while (head < tail) {
      const c = q[head++];
      const i = c % w, j = (c / w) | 0, d = f[c] + 1;
      if (i > 0 && free[c - 1] && f[c - 1] > d) { f[c - 1] = d; q[tail++] = c - 1; }
      if (i < w - 1 && free[c + 1] && f[c + 1] > d) { f[c + 1] = d; q[tail++] = c + 1; }
      if (j > 0 && free[c - w] && f[c - w] > d) { f[c - w] = d; q[tail++] = c - w; }
      if (j < h - 1 && free[c + w] && f[c + w] > d) { f[c + w] = d; q[tail++] = c + w; }
    }
    return f;
  }

  /**
   * Next waypoint down the field from (x, z), a few cells ahead, into out[0..1].
   * Returns the remaining distance in cells (65535 if lost).
   */
  next(f: Uint16Array, x: number, z: number, out: number[]): number {
    let c = this.cell(x, z);
    if (c < 0 || f[c] === 65535) c = this.nearestFree(x, z);
    if (c < 0 || f[c] === 65535) { out[0] = x; out[1] = z; return 65535; }
    const w = this.w;
    const rem = f[c];
    for (let step = 0; step < 3; step++) {
      const i = c % w, j = (c / w) | 0;
      let best = c, bd = f[c];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= w || nj >= this.h) continue;
        const n = nj * w + ni;
        if (!this.free[n]) continue;
        if (di && dj && (!this.free[j * w + ni] || !this.free[nj * w + i])) continue;
        if (f[n] < bd) { bd = f[n]; best = n; }
      }
      if (best === c) break;
      c = best;
    }
    out[0] = this.x0 + ((c % w) + 0.5) * RES;
    out[1] = this.z0 + (((c / w) | 0) + 0.5) * RES;
    return rem;
  }
}
