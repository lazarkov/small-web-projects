import { InstancedMesh } from 'three';

import { planeGeometry, type PlaneType } from './transport-models';
import { litMaterial } from './transport-mat';
import { flatProfile } from './transport-build';
import { Path3, type XZ } from './transport-path';
import { RUNWAY_D, RUNWAYS, type LL, type RunwayEra } from './transport-data';
import { clamp, forwardMatrix, type Shared } from './transport-common';

/**
 * Haneda (1931 on): its runways by era, and the aircraft landing from the
 * south over the bay and climbing out to the north before turning east -
 * propeller airliners first, jets from around 1960, wide-bodies from 1970.
 * Navigation lights and landing lights at night.
 */

interface Era {
  def: RunwayEra;
  arrive: Path3;
  depart: Path3;
}

export class Air {
  private eras: Era[] = [];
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
      mesher.sweep(pts, [0, 1], flatProfile(w / 2, 0.03, 6), from, to);
    };
    for (const def of RUNWAYS) {
      strip(def.arrive[0], def.arrive[1], def.width, def.from, def.to);
      if (def.depart[0].join() !== def.arrive[0].join()) strip(def.depart[0], def.depart[1], def.width, def.from + 9, def.to);
      this.eras.push({ def, arrive: this.arrival(def), depart: this.departure(def) });
    }
    strip(RUNWAY_D[0], RUNWAY_D[1], 6, 2010, 1e4);

    for (const type of ['prop', 'jet', 'wide'] as PlaneType[]) {
      const { geo, tips, tail } = planeGeometry(type);
      const mesh = new InstancedMesh(geo, litMaterial(`plane-${type}`), 10);
      mesh.frustumCulled = false;
      mesh.castShadow = !lite;
      mesh.count = 0;
      ctx.root.add(mesh);
      this.meshes.set(type, mesh);
      this.tips.set(type, { tips, tail });
    }
  }

  /** Landing from the south: a long final approach over the bay, touch down, roll out. */
  private arrival(def: RunwayEra): Path3 {
    const [T, E] = def.arrive.map((p) => this.sh.ctx.toXZ(p[0], p[1]));
    const len = Math.hypot(E[0] - T[0], E[1] - T[1]);
    const ux = (E[0] - T[0]) / len;
    const uz = (E[1] - T[1]) / len;
    const prop = def.from < 1955;
    const k = prop ? 0.6 : 1;
    const at = (d: number, alt: number, v: number): [number, number, number, number] => [T[0] + ux * d, alt, T[1] + uz * d, v];
    return new Path3([
      // A wide base turn in from the east, then the final approach.
      [T[0] - ux * 2600 * k + uz * -900 * k, 130 * k, T[1] - uz * 2600 * k - ux * -900 * k, 9 * k],
      at(-1700 * k, 90 * k, 8 * k),
      at(-900 * k, 47 * k, 7.5 * k),
      at(-300 * k, 16 * k, 7 * k),
      at(-60 * k, 3, 6.8 * k),
      at(30, 0.2, 6.5 * k),
      at(len * 0.55, 0.2, 2.5),
      at(len * 0.75, 0.2, 0.8),
    ]);
  }

  /** Taking off to the north, climbing out, turning east over the bay. */
  private departure(def: RunwayEra): Path3 {
    const [T, E] = def.depart.map((p) => this.sh.ctx.toXZ(p[0], p[1]));
    const len = Math.hypot(E[0] - T[0], E[1] - T[1]);
    const ux = (E[0] - T[0]) / len;
    const uz = (E[1] - T[1]) / len;
    const prop = def.from < 1955;
    const k = prop ? 0.6 : 1;
    const at = (d: number, side: number, alt: number, v: number): [number, number, number, number] => [T[0] + ux * d - uz * side, alt, T[1] + uz * d + ux * side, v];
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

  /** Planes in the sky at once: one in 1931, eight today. */
  private count(y: number): number {
    if (y < 1931) return 0;
    const n = y < 1950 ? 1 : y < 1958 ? 2 : y < 1966 ? 3 : y < 1980 ? 5 : y < 2000 ? 6 : 8;
    return this.sh.lite ? Math.ceil(n / 2) : n;
  }

  private type(y: number, i: number): PlaneType {
    if (y < 1958 || (y < 1966 && i % 2 === 0)) return 'prop';
    return y >= 1970 && i % 3 === 1 ? 'wide' : 'jet';
  }

  update(t: number): void {
    const y = this.year;
    const { lights, ctx } = this.sh;
    const n = this.count(y);
    const counts = new Map<PlaneType, number>([['prop', 0], ['jet', 0], ['wide', 0]]);
    const era = this.eras.find((e) => y >= e.def.from && y < e.def.to);
    const night = ctx.night();
    const cam = ctx.camera.position;
    if (era && n) {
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
