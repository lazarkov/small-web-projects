import { InstancedMesh } from 'three';

import { planeGeometry, type PlaneType } from './transport-models';
import { litMaterial } from './transport-mat';
import { flatProfile } from './transport-build';
import { Path3, type XZ } from './transport-path';
import type { LL, RunwayEra } from './transport-data';
import type { Airport } from '../config';
import { groundAt } from '../ground';
import { clamp, forwardMatrix, type Shared } from './transport-common';

/**
 * The city's airports (CityConfig.transport.airports; Tokyo: Haneda, 1931
 * on): their runways by era, and the aircraft landing over the threshold
 * after a wide base turn and climbing out past the far end before turning
 * away - propeller airliners first, jets from around 1960, wide-bodies from
 * 1970. Navigation lights and landing lights at night.
 */

interface Era {
  def: RunwayEra;
  arrive: Path3;
  depart: Path3;
}

const TRAFFIC: [number, number][] = [[1950, 2], [1958, 3], [1966, 5], [1980, 6], [2000, 8]];

interface Field {
  def: Airport;
  eras: Era[];
}

export class Air {
  private fields: Field[] = [];
  private meshes = new Map<PlaneType, InstancedMesh>();
  private tips = new Map<PlaneType, { tips: number; tail: number }>();
  private year = 2024;
  private readonly pos = [0, 0, 0];
  private readonly fwd = [1, 0, 0];

  constructor(private readonly sh: Shared) {}

  init(): void {
    const { ctx, mesher, lite } = this.sh;
    const xz = (p: LL) => ctx.toXZ(p[0], p[1]) as XZ;
    const strip = (a: LL, b: LL, w: number, from: number, to: number) => {
      const A = xz(a);
      const B = xz(b);
      const pts: XZ[] = [A, B];
      mesher.sweep(pts, [0, 1], flatProfile(w / 2, 0.03, 6), from, to, [groundAt(A[0], A[1]), groundAt(B[0], B[1])]);
    };
    const airports = ctx.city.transport?.airports ?? [];
    for (const ap of airports) {
      const field: Field = { def: ap, eras: [] };
      const side = ap.side ?? 1;
      for (const def of ap.runways) {
        strip(def.arrive[0], def.arrive[1], def.width, def.from, def.to);
        if (def.depart[0].join() !== def.arrive[0].join()) strip(def.depart[0], def.depart[1], def.width, def.from + 9, def.to);
        field.eras.push({ def, arrive: this.arrival(def, side), depart: this.departure(def, side) });
      }
      for (const x of ap.extra ?? []) strip(x.a, x.b, x.width, x.from, x.to ?? 1e4);
      this.fields.push(field);
    }
    if (!airports.length) return;

    for (const type of ['prop', 'jet', 'wide'] as PlaneType[]) {
      const { geo, tips, tail } = planeGeometry(type);
      const mesh = new InstancedMesh(geo, litMaterial(`plane-${type}`), 10 * airports.length);
      mesh.frustumCulled = false;
      mesh.castShadow = !lite;
      mesh.count = 0;
      ctx.root.add(mesh);
      this.meshes.set(type, mesh);
      this.tips.set(type, { tips, tail });
    }
  }

  /** Landing: a long final approach over the threshold, touch down, roll out (heights above the runway's ground). */
  private arrival(def: RunwayEra, side: number): Path3 {
    const [T, E] = def.arrive.map((p) => this.sh.ctx.toXZ(p[0], p[1]));
    const gy = groundAt(T[0], T[1]);
    const len = Math.hypot(E[0] - T[0], E[1] - T[1]);
    const ux = (E[0] - T[0]) / len;
    const uz = (E[1] - T[1]) / len;
    const prop = def.from < 1955;
    const k = prop ? 0.6 : 1;
    const at = (d: number, alt: number, v: number): [number, number, number, number] => [T[0] + ux * d, alt + gy, T[1] + uz * d, v];
    return new Path3([
      // A wide base turn in from the side (Haneda: the east), then the final approach.
      [T[0] - ux * 2600 * k + uz * -900 * side * k, 130 * k + gy, T[1] - uz * 2600 * k - ux * -900 * side * k, 9 * k],
      at(-1700 * k, 90 * k, 8 * k),
      at(-900 * k, 47 * k, 7.5 * k),
      at(-300 * k, 16 * k, 7 * k),
      at(-60 * k, 3, 6.8 * k),
      at(30, 0.2, 6.5 * k),
      at(len * 0.55, 0.2, 2.5),
      at(len * 0.75, 0.2, 0.8),
    ]);
  }

  /** Taking off past the far end, climbing out, turning to the side (Haneda: north, then east over the bay). */
  private departure(def: RunwayEra, side: number): Path3 {
    const [T, E] = def.depart.map((p) => this.sh.ctx.toXZ(p[0], p[1]));
    const gy = groundAt(T[0], T[1]);
    const len = Math.hypot(E[0] - T[0], E[1] - T[1]);
    const ux = (E[0] - T[0]) / len;
    const uz = (E[1] - T[1]) / len;
    const prop = def.from < 1955;
    const k = prop ? 0.6 : 1;
    const at = (d: number, off: number, alt: number, v: number): [number, number, number, number] => [T[0] + ux * d - uz * off * side, alt + gy, T[1] + uz * d + ux * off * side, v];
    // side > 0 is to the right (east) of the runway heading.
    return new Path3([
      at(10, 0, 0.2, 0.6),
      at(len * 0.15, 0, 0.2, 3 * k),
      at(len * 0.55, 0, 0.3, 7 * k),
      at(len * 0.85, 0, 5, 8 * k),
      at(len + 500 * k, 0, 45 * k, 9 * k),
      at(len + 1000 * k, 300 * k, 80 * k, 10 * k),
      at(len + 1200 * k, 900 * k, 120 * k, 11 * k),
      at(len + 900 * k, 2200 * k, 190 * k, 12 * k),
      at(len + 200 * k, 3600 * k, 260 * k, 13 * k),
    ]);
  }

  setYear(y: number): void {
    this.year = y;
  }

  /** Planes in the sky at once: one from the opening, eight today (Airport.traffic). */
  private count(ap: Airport, y: number): number {
    if (y < ap.opened) return 0;
    let n = 1;
    for (const [from, k] of ap.traffic ?? TRAFFIC) if (y >= from) n = k;
    return this.sh.lite ? Math.ceil(n / 2) : n;
  }

  private type(y: number, i: number): PlaneType {
    if (y < 1958 || (y < 1966 && i % 2 === 0)) return 'prop';
    return y >= 1970 && i % 3 === 1 ? 'wide' : 'jet';
  }

  update(t: number): void {
    const y = this.year;
    const { lights, ctx } = this.sh;
    const counts = new Map<PlaneType, number>([['prop', 0], ['jet', 0], ['wide', 0]]);
    const night = ctx.night();
    const cam = ctx.camera.position;
    for (const field of this.fields) {
      const n = this.count(field.def, y);
      const era = field.eras.find((e) => y >= e.def.from && y < e.def.to);
      if (!era || !n) continue;
      for (let i = 0; i < n; i++) {
        const arriving = i % 2 === 0;
        const path = arriving ? era.arrive : era.depart;
        const cycle = path.duration + 12;
        const tau = (((t + (i / n) * cycle * 2.0 + (arriving ? 0 : cycle * 0.37)) % cycle) + cycle) % cycle;
        if (tau > path.duration) continue;
        path.at(tau, this.pos, this.fwd);
        const type = this.type(y, i);
        // Fade (shrink) in and out at the ends of the run: far out at sea, or turning off the runway.
        const edge = clamp(Math.min(tau, path.duration - tau) / 3, 0, 1);
        const dist = Math.hypot(cam.x - this.pos[0], cam.y - this.pos[1], cam.z - this.pos[2]);
        const s = edge * clamp(dist / 1600, 1, 2);
        if (s <= 0.001) continue;
        const mesh = this.meshes.get(type)!;
        const j = counts.get(type)!;
        counts.set(type, j + 1);
        // Bank into the climbing turn.
        const bank = arriving ? 0 : clamp((tau - path.duration * 0.45) / (path.duration * 0.1), 0, 1) * clamp((path.duration * 0.85 - tau) / (path.duration * 0.1), 0, 1) * 0.35;
        this.pos[1] = Math.max(this.pos[1], 0.05);
        forwardMatrix(mesh.instanceMatrix.array as Float32Array, j, this.pos, this.fwd, s, bank);
        if (night > 0.05) {
          const { tips, tail } = this.tips.get(type)!;
          const [px, py, pz] = this.pos;
          const [fx, , fz] = this.fwd;
          const fl = Math.hypot(fx, fz) || 1;
          const lx = fz / fl;
          const lz = -fx / fl;
          lights.add(px + lx * tips * s, py, pz + lz * tips * s, 1, 0.1, 0.08, 0.6 * s);
          lights.add(px - lx * tips * s, py, pz - lz * tips * s, 0.1, 1, 0.3, 0.6 * s);
          if ((t * 1.1 + i * 0.37) % 1.2 < 0.09) lights.add(px + (fx / fl) * tail * s, py + 0.3 * s, pz + (fz / fl) * tail * s, 1, 1, 1, 1.6 * s);
          if (py < 60) lights.add(px + (fx / fl) * 1.2 * s, py, pz + (fz / fl) * 1.2 * s, 1, 0.97, 0.9, 2.2 * s);
        }
      }
    }
    for (const [type, mesh] of this.meshes) {
      mesh.count = counts.get(type) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
