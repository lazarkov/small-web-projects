import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial } from 'three';

import { deckProfile, flatProfile } from './transport-build';
import { Path, sample, type XZ } from './transport-path';
import type { RoadLine } from './transport-data';
import { assignDirections, joinPieces, makeTrack, sweepPoints, type Piece } from './transport-chain';
import { clamp, rng, yawMatrix, type Shared } from './transport-common';
import { groundAt } from '../ground';

/**
 * The expressways (roads.json's 'expressway's; Tokyo: the Shuto from 1962 -
 * the first over the Nihonbashi river in 1963): each carriageway a
 * concrete deck on piers where it is elevated, a road on the ground where it
 * is not, with lamps; and the traffic on them, thickening through the
 * years - cars and lorries by day, streams of headlights and tail lights by
 * night. Keep left, or right (CityTransport.drive).
 */

const HIGH = 1.4;
const GROUND = 0.03;
const HALF = 0.45;

interface Way {
  path: Path;
  /** Deck top and opening year, sampled every unit along. */
  top: Float32Array;
  opened: Float32Array;
  /** The year the way was torn down, sampled the same way (1e4: still standing). */
  closed: Float32Array;
  first: number;
  dir: 1 | -1;
}

interface Car {
  way: Way;
  lane: number;
  s0: number;
  speed: number;
  truck: boolean;
  share: number;
}

function offsetLine(pts: XZ[], d: number): XZ[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] + ((b[1] - a[1]) / l) * d, p[1] - ((b[0] - a[0]) / l) * d] as XZ;
  });
}

export class Roads {
  private ways: Way[] = [];
  private cars: Car[] = [];
  private mesh!: InstancedMesh;
  private year = 2024;
  private readonly s = sample();

  constructor(private readonly sh: Shared) {}

  init(data: RoadLine[], fromFile: boolean): void {
    const { ctx, mesher, piers, lights, lite } = this.sh;
    const groups = new Map<string, Piece[]>();
    for (const r of data) {
      if (r.kind !== 'expressway' || !r.line || r.line.length < 2 || (r as { tunnel?: boolean }).tunnel) continue;
      const pts = r.line.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ);
      const key = r.name ?? '';
      if (!groups.has(key)) groups.set(key, []);
      const piece = (p: XZ[]): Piece => ({ pts: p, opened: r.opened ?? 1975, closed: (r as { closed?: number }).closed ?? 1e4, elevated: fromFile ? !!(r as { elevated?: boolean }).elevated : true });
      if (fromFile) groups.get(key)!.push(piece(pts));
      else groups.get(key)!.push(piece(offsetLine(pts, 0.5)), piece(offsetLine(pts, -0.5)));
    }
    let gi = 0;
    for (const pieces of groups.values()) {
      gi++;
      const lift = (gi % 5) * 0.003;
      const tracks = joinPieces(pieces).map((c) => makeTrack(c, GROUND + lift, HIGH + lift, 4, 30, 0.05));
      assignDirections(tracks, 3, ctx.city.transport?.drive === 'right');
      for (const t of tracks) {
        const n = t.pts.length;
        const total = t.cum[n - 1];
        if (total < 3) continue;
        // Sweep each stretch: a deck up on piers, or a road on the ground.
        let i = 0;
        while (i < n - 1) {
          let j = i;
          while (j < n - 1 && t.opened[j] === t.opened[i] && t.closed[j] === t.closed[i] && t.elevated[j] === t.elevated[i]) j++;
          const c0 = t.cum[i];
          const len = t.cum[j] - c0 || 1;
          const idx = sweepPoints(t, i, j);
          const up = t.elevated[i];
          const prof = up ? deckProfile(HALF, -0.004, 0.32, 2, 0.11) : flatProfile(HALF, -0.004, 2);
          mesher.sweep(idx.map((m) => t.pts[m]), idx.map((m) => (t.cum[m] - c0) / len), prof, t.opened[i], t.closed[i], idx.map((m) => t.top[m]), c0);
          if (up) {
            for (let m = i; m < j; m++) {
              const a = t.pts[m];
              const b = t.pts[m + 1];
              const seg = t.cum[m + 1] - t.cum[m];
              const ps = lite ? 8.4 : 4.2;
              for (let q = (ps - ((t.cum[m] - c0) % ps)) % ps; q < seg; q += ps) {
                const u = q / (seg || 1);
                const px = a[0] + (b[0] - a[0]) * u;
                const pz = a[1] + (b[1] - a[1]) * u;
                const gy = groundAt(px, pz);
                const h = t.top[m] + (t.top[m + 1] - t.top[m]) * u - 0.32 - gy;
                if (h < 0.25) continue;
                piers.push({ x: px, y: gy, z: pz, dx: (b[0] - a[0]) / (seg || 1), dz: (b[1] - a[1]) / (seg || 1), h, w: 0.75, len: 0.26, opened: t.opened[i], closed: t.closed[i], frac: (t.cum[m] + q - c0) / len, color: 0x75726d });
              }
            }
          }
          i = j;
        }
        // Lamps along the left parapet.
        const every = lite ? 14 : 7;
        for (let q = 2; q < total; q += every) {
          let m = 0;
          while (m < n - 2 && t.cum[m + 1] < q) m++;
          const a = t.pts[m];
          const b = t.pts[m + 1];
          const seg = t.cum[m + 1] - t.cum[m] || 1;
          const u = (q - t.cum[m]) / seg;
          const dx = (b[0] - a[0]) / seg;
          const dz = (b[1] - a[1]) / seg;
          const top = t.top[m] + (t.top[m + 1] - t.top[m]) * u;
          lights.addFixed(a[0] + (b[0] - a[0]) * u + dz * HALF, top + 1.0, a[1] + (b[1] - a[1]) * u - dx * HALF, 1, 0.66, 0.32, 1.0, t.opened[m] + 0.01, t.closed[m]);
        }
        // For the traffic: the way as a smooth path, its deck top and opening years every unit.
        const path = new Path(t.pts, false, 1.5);
        const L = path.length;
        const top = new Float32Array(Math.ceil(L) + 2);
        const opened = new Float32Array(Math.ceil(L) + 2);
        const closed = new Float32Array(Math.ceil(L) + 2);
        let m = 0;
        for (let q = 0; q < top.length; q++) {
          const s = (q / (L || 1)) * total;
          while (m < n - 2 && t.cum[m + 1] < s) m++;
          const u = clamp((s - t.cum[m]) / (t.cum[m + 1] - t.cum[m] || 1), 0, 1);
          top[q] = t.top[m] + (t.top[m + 1] - t.top[m]) * u;
          opened[q] = t.opened[m];
          closed[q] = t.closed[m];
        }
        this.ways.push({ path, top, opened, closed, first: Math.min(...t.opened), dir: t.dir === -1 ? -1 : 1 });
      }
    }

    // Traffic, shared out by length.
    const total = this.ways.reduce((a, w) => a + w.path.length, 0);
    const N = total ? Math.min(lite ? 500 : 2600, Math.round(total / (lite ? 14 : 6))) : 0;
    const r = rng(4242);
    for (const way of this.ways) {
      const n = Math.round((N * way.path.length) / total);
      for (let i = 0; i < n; i++) {
        const truck = r() < 0.18;
        this.cars.push({ way, lane: r() < 0.5 ? -0.19 : 0.19, s0: r() * way.path.length * 3, speed: (truck ? 1.7 : 2.1) + r() * 0.6, truck, share: r() });
      }
    }
    const geo = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.mesh = new InstancedMesh(geo, new MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }), Math.max(1, this.cars.length));
    const palette = [0xf2f2f2, 0xd0d2d4, 0x1a1a1c, 0x9aa0a6, 0x8a1c1c, 0x2a3e6a, 0xe8e4d8, 0x3a4a3a];
    const c = new Color();
    this.cars.forEach((car, i) => this.mesh.setColorAt(i, c.setHex(car.truck ? (i % 3 ? 0xe8e8e4 : 0x3a5a8a) : palette[i % palette.length])));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !lite;
    this.mesh.count = 0;
    ctx.root.add(this.mesh);
  }

  setYear(y: number): void {
    this.year = y;
  }

  update(t: number): void {
    const { lights } = this.sh;
    const y = this.year;
    // Traffic grows from a trickle in 1962 to the jams of the 1970s on.
    const density = clamp((y - 1958) / 16, 0.12, 1);
    const night = this.sh.ctx.night();
    const e = this.mesh.instanceMatrix.array as Float32Array;
    let n = 0;
    const s = this.s;
    for (const car of this.cars) {
      const w = car.way;
      if (y < w.first || car.share > density) continue;
      const L = w.path.length;
      const q = (((car.s0 + car.speed * t) % L) + L) % L;
      const sAt = w.dir > 0 ? q : L - q;
      const k = Math.min(w.top.length - 1, Math.round(sAt));
      if (y < w.opened[k] || y >= w.closed[k]) continue;
      const p = w.path.at(sAt, s);
      const dx = p.dx * w.dir;
      const dz = p.dz * w.dir;
      const x = p.x + dz * car.lane;
      const z = p.z - dx * car.lane;
      const top = w.top[k];
      const len = car.truck ? 0.9 : 0.44;
      yawMatrix(e, n++, x, top, z, dx, dz, len, car.truck ? 0.3 : 0.145, car.truck ? 0.24 : 0.175);
      if (night > 0.05) {
        lights.add(x + dx * len * 0.5, top + 0.08, z + dz * len * 0.5, 1, 0.93, 0.78, 0.5);
        lights.add(x - dx * len * 0.5, top + 0.08, z - dz * len * 0.5, 1, 0.12, 0.05, 0.4);
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
