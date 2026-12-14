import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';

import { carGeometry, CHIMNEY, locoGeometry, noseGeometry } from './transport-models';
import { carMaterial, litMaterial } from './transport-mat';
import { bedProfile, beamProfile, deckProfile, flatProfile, type ProfileSeg } from './transport-build';
import { Path, sample, type XZ } from './transport-path';
import { railClass, type LL, type RailLine } from './transport-data';
import type { Debut, Livery, LiveryLine, RailClass } from '../config';
import { assignDirections, joinPieces, makeTrack, openRanges, sweepPoints, type Piece, type Track } from './transport-chain';
import { rng, yawMatrix, type Shared } from './transport-common';
import { groundAt } from '../ground';

/**
 * The railways: every line drawn out along its route as its opening year
 * arrives (ballast and rails on the ground, viaducts on piers, early brick
 * arches, a monorail's beams, tram and cable-car rails in the street), and
 * the trains that run on them, by the line's class (RailClass: main line,
 * commuter, subway in the open, elevated, tram, cable car, high-speed,
 * monorail) - steam trains with their smoke, the brown electric cars of the
 * early 20th century, painted trains in their line colours, the stainless
 * trains of today with coloured stripes, high-speed trains with their noses.
 * A city paints its own (CityConfig.transport.livery: Tokyo's Yamanote
 * yellow-green, its shinkansen). Each track is drawn where the data has it,
 * trains keep to the left-hand track (or the right: CityTransport.drive), windows lit at night. The ground
 * under them: groundAt (hills).
 *
 * Moments: CityConfig.transport.debuts (a first run from a station: Tokyo's
 * 'shinkansen-1964').
 */

type Line = LiveryLine;

export type { Livery };

/** A stretch of track open in some year, with its trains. */
interface Run {
  path: Path;
  /** Rail top along it, sampled every unit. */
  top: Float32Array;
  dir: 1 | -1;
  loop: boolean;
  trains: { phase: number; index: number; smokeT: number }[];
}

interface RTrack {
  line: Line;
  t: Track;
  /** Opening years at which its open stretches change, ascending. */
  years: number[];
  runs: Map<number, Run[]>;
  live: Run[];
  liv: Livery | null;
}

const C = (hex: string | number) => new Color(hex);
const BROWN = C('#4a2a22');
const TEAK = C('#5b3520');
const CREAM = C('#e9e1c6');
const IVORY = C('#ebe7dc');
const BLUE0 = C('#1f4ea8');
const GREEN_SHONAN = C('#2f6e3a');
const ORANGE_SHONAN = C('#ec7a1c');
const RED = C('#c23a2a');

const MAX_CARS: Record<RailClass, number> = { mainline: 11, commuter: 10, subway: 8, elevated: 8, highspeed: 16, monorail: 6, tram: 1, cablecar: 1 };
/** Track length per train (one way). */
const SPACING: Record<RailClass, number> = { mainline: 380, commuter: 520, subway: 520, elevated: 400, highspeed: 1100, monorail: 450, tram: 220, cablecar: 160 };
/** Street-running: rails flush in the road. */
const street = (k: RailClass) => k === 'tram' || k === 'cablecar';
const GAP = 0.06;

/** A centre line offset sideways (left positive), for lines drawn as one line (fallbacks, historic trams). */
function offsetLine(pts: XZ[], d: number): XZ[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [p[0] + (dz / l) * d, p[1] - (dx / l) * d] as XZ;
  });
}

export class Rails {
  private tracks: RTrack[] = [];
  private cars!: InstancedMesh;
  private noses: Record<'zero' | 'n700', InstancedMesh> = {} as never;
  private loco!: InstancedMesh;
  private attrs = new Map<InstancedMesh, { body: InstancedBufferAttribute; stripe: InstancedBufferAttribute; params: InstancedBufferAttribute }>();
  private debut: { def: Debut; line: Line; run: Run; t0: number; beacon: Mesh; label: { remove(): void } | null } | null = null;
  private time = 0;
  private year = 2024;
  private readonly s1 = sample();
  private readonly s2 = sample();

  constructor(private readonly sh: Shared) {}

  init(data: RailLine[], fromFile: boolean): void {
    const { ctx } = this.sh;
    const cfg = ctx.city.transport;
    const xz = (ll: LL[]) => ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ);
    // Group the pieces by line.
    const groups = new Map<string, { line: Line; pieces: Piece[] }>();
    const addPiece = (d: RailLine, pts: XZ[]) => {
      const key = `${d.kind}|${d.name}`;
      const cls = railClass(d.kind, cfg);
      if (!groups.has(key)) {
        groups.set(key, {
          line: { name: d.name ?? '', kind: d.kind, class: cls, color: d.color ? C(d.color) : null },
          pieces: [],
        });
      }
      groups.get(key)!.pieces.push({ pts, opened: d.opened ?? 1950, closed: d.closed ?? 1e4, elevated: !!d.elevated || cls === 'monorail' || cls === 'elevated' });
    };
    const centre = (d: RailLine) => {
      const k = railClass(d.kind, cfg);
      const off = k === 'highspeed' ? 0.215 : street(k) ? 0.17 : 0.2;
      const pts = xz(d.line);
      addPiece(d, offsetLine(pts, off));
      addPiece(d, offsetLine(pts, -off));
    };
    for (const d of data) {
      if (!d.line || d.line.length < 2 || (d as { tunnel?: boolean }).tunnel) continue;
      if (railClass(d.kind, cfg) === 'subway' && !d.elevated) continue;
      // The fallbacks are drawn as centre lines: make two tracks of each.
      if (!fromFile) centre(d);
      else addPiece(d, xz(d.line));
    }
    // Lines gone from today's maps (Tokyo's old toden network): add them, as centre lines.
    if (fromFile) for (const d of cfg?.historicRail ?? []) if (d.line?.length > 1) centre(d);

    let gi = 0;
    for (const { line, pieces } of groups.values()) {
      gi++;
      const high = line.class === 'highspeed' ? 1.1 : line.class === 'monorail' ? 1.05 : 0.9;
      const ground = street(line.class) ? 0.035 : line.class === 'monorail' ? 0.4 : 0.085;
      const lift = (gi % 7) * 0.0025;
      const tracks = joinPieces(pieces).map((ch) => makeTrack(ch, ground + lift, high + lift));
      assignDirections(tracks, undefined, ctx.city.transport?.drive === 'right');
      for (const t of tracks) {
        if (t.cum[t.cum.length - 1] < 3) continue;
        this.buildTrack(line, t);
        const years = [...new Set(t.opened)].sort((a, b) => a - b);
        for (const c of t.closed) if (c < 1e4) years.push(c);
        years.sort((a, b) => a - b);
        this.tracks.push({ line, t, years, runs: new Map(), live: [], liv: null });
      }
    }

    // Instanced cars, noses, locomotives: room for the busiest year.
    let nCars = 0;
    let nNose = 0;
    let nLoco = 0;
    for (const rt of this.tracks) {
      const L = rt.t.cum[rt.t.cum.length - 1];
      const n = Math.ceil(L / (SPACING[rt.line.class] * (this.sh.lite ? 2 : 1))) + 1;
      nCars += n * (MAX_CARS[rt.line.class] + 1);
      if (rt.line.class === 'highspeed') nNose += n * 2;
      if (rt.line.class === 'mainline' || rt.line.class === 'commuter') nLoco += n;
    }
    this.cars = this.instanced(carGeometry(), carMaterial(false), nCars + 40);
    this.noses.zero = this.instanced(noseGeometry('zero'), carMaterial(true), nNose + 4);
    this.noses.n700 = this.instanced(noseGeometry('n700'), carMaterial(true), nNose + 4);
    this.loco = new InstancedMesh(locoGeometry(), litMaterial('loco'), Math.max(1, nLoco));
    this.prep(this.loco);
  }

  /** Sweep a track's stretches: bed, viaduct (with piers) or brick arches, monorail beam, street rails. */
  private buildTrack(line: Line, t: Track): void {
    const { mesher, piers } = this.sh;
    const n = t.pts.length;
    const k = line.class;
    const brickUntil = this.sh.ctx.city.transport?.brickUntil ?? 1930;
    let i = 0;
    while (i < n - 1) {
      let j = i;
      while (j < n - 1 && t.opened[j] === t.opened[i] && t.closed[j] === t.closed[i] && t.elevated[j] === t.elevated[i]) j++;
      const idx = sweepPoints(t, i, j);
      const pts = idx.map((m) => t.pts[m]);
      const tops = idx.map((m) => t.top[m]);
      const c0 = t.cum[i];
      const runLen = t.cum[j] - c0 || 1;
      const frac = idx.map((m) => (t.cum[m] - c0) / runLen);
      const op = t.opened[i];
      const cl = t.closed[i];
      const up = t.elevated[i];
      const shin = k === 'highspeed';
      const half = shin ? 0.215 : 0.2;
      let prof: ProfileSeg[];
      let shift = shin ? 0.215 : 0.2;
      let thick = 0;
      if (street(k)) {
        prof = flatProfile(0.17, 0, 1);
        shift = 0.17;
      } else if (k === 'monorail') {
        prof = beamProfile(0);
        thick = 0.16;
      } else if (up) {
        const brick = op < brickUntil && (k === 'mainline' || k === 'commuter');
        thick = brick ? 0 : shin ? 0.26 : 0.2;
        prof = deckProfile(half, -0.004, thick || 0.2, shin ? 5 : 0, 0, brick);
      } else prof = bedProfile(half, 0.08, shin ? 5 : 0).map((s) => ({ ...s, a: [s.a[0], s.a[1] - 0.084], b: [s.b[0], s.b[1] - 0.084] }) as ProfileSeg);
      mesher.sweep(pts, frac, prof, op, cl, tops, c0, shift);
      if (thick > 0) {
        for (let q = 1.6; q < runLen; q += (k === 'monorail' ? 3.5 : 4.5) * (this.sh.lite ? 2 : 1)) {
          const s = c0 + q;
          let m = i;
          while (m < j && t.cum[m + 1] < s) m++;
          const u = (s - t.cum[m]) / (t.cum[m + 1] - t.cum[m] || 1);
          const top = t.top[m] + (t.top[m + 1] - t.top[m]) * u;
          const a = t.pts[m];
          const b = t.pts[m + 1];
          const px = a[0] + (b[0] - a[0]) * u;
          const pz = a[1] + (b[1] - a[1]) * u;
          const gy = groundAt(px, pz);
          const h = top - thick - gy;
          if (h < 0.15) continue;
          const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          piers.push({
            x: px,
            y: gy,
            z: pz,
            dx: (b[0] - a[0]) / dl,
            dz: (b[1] - a[1]) / dl,
            h,
            w: k === 'monorail' ? 0.22 : half * 1.7,
            len: k === 'monorail' ? 0.16 : 0.2,
            opened: op,
            closed: cl,
            frac: q / runLen,
            color: 0x77746f,
          });
        }
      }
      i = j;
    }
  }

  /** The open stretches of a track in a year, with their trains (built once per opening year). */
  private runsFor(rt: RTrack, y: number): Run[] {
    let key = -1e4;
    for (const v of rt.years) if (v <= y) key = v;
    if (key === -1e4) return [];
    const cached = rt.runs.get(key);
    if (cached) return cached;
    const { t, line } = rt;
    const minLen = street(line.class) ? 30 : 100;
    const runs: Run[] = [];
    const r = rng(Math.floor(t.pts[0][0] * 31 + t.pts[0][1] * 17 + key));
    for (const [a, b] of openRanges(t, key + 0.001, minLen)) {
      const whole = a === 0 && b === t.pts.length - 1;
      const loop = whole && t.loop;
      const pts = t.pts.slice(a, b + 1);
      const path = new Path(pts, loop, 1.2);
      const L = path.length;
      const top = new Float32Array(Math.ceil(L) + 2);
      const c0 = t.cum[a];
      const span = t.cum[b] - c0 || 1;
      let m = a;
      for (let q = 0; q < top.length; q++) {
        const s = c0 + (q / (L || 1)) * span;
        while (m < b - 1 && t.cum[m + 1] < s) m++;
        const u = Math.max(0, Math.min(1, (s - t.cum[m]) / (t.cum[m + 1] - t.cum[m] || 1)));
        top[q] = t.top[m] + (t.top[m + 1] - t.top[m]) * u;
      }
      const n = Math.max(1, Math.round(L / (SPACING[line.class] * (this.sh.lite ? 2 : 1))));
      const R = loop ? L : L + 80;
      const trains = Array.from({ length: n }, (_, i) => ({ phase: (i / n) * R + r() * 20, index: i, smokeT: r() }));
      runs.push({ path, top, dir: t.dir === -1 ? -1 : 1, loop, trains });
    }
    rt.runs.set(key, runs);
    return runs;
  }

  private instanced(geo: BufferGeometry, mat: Material, n: number): InstancedMesh {
    const body = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const stripe = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const params = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    geo.setAttribute('aBody', body);
    geo.setAttribute('aStripe', stripe);
    geo.setAttribute('aParams', params);
    const m = new InstancedMesh(geo, mat, n);
    this.attrs.set(m, { body, stripe, params });
    this.prep(m);
    return m;
  }

  private prep(m: InstancedMesh): void {
    m.frustumCulled = false;
    m.count = 0;
    m.castShadow = !this.sh.lite;
    m.receiveShadow = !this.sh.lite;
    this.sh.ctx.root.add(m);
  }

  /** The rolling stock a line runs in a year: the city's own (CityConfig.transport.livery) or the engine's by class. */
  private livery(l: Line, y: number): Livery {
    return this.sh.ctx.city.transport?.livery?.(l, y, this.sh.lite) ?? defaultLivery(l, y, this.sh.lite);
  }

  setYear(y: number): void {
    this.year = y;
    // A first run belongs to its year: leave it when the years move on.
    if (this.debut && Math.abs(y - this.debut.def.year) > 2) this.endDebut();
    for (const rt of this.tracks) {
      rt.live = this.runsFor(rt, y);
      rt.liv = rt.live.length ? this.livery(rt.line, y) : null;
    }
  }

  /** The card moments this layer acts out (CityConfig.transport.debuts). */
  handles(id: string): boolean {
    return !!this.sh.ctx.city.transport?.debuts?.some((d) => d.moment === id);
  }

  moment(id: string): boolean {
    const def = this.sh.ctx.city.transport?.debuts?.find((d) => d.moment === id);
    if (!def) return false;
    const { ctx } = this.sh;
    const [tx, tz] = ctx.toXZ(def.at[0], def.at[1]);
    const [wx, wz] = ctx.toXZ(def.toward[0], def.toward[1]);
    // The line's track out of the station, the way it leaves.
    let best: { rt: RTrack; run: Run; score: number } | null = null;
    for (const rt of this.tracks) {
      if (rt.line.class !== def.class) continue;
      const preferred = !def.prefer || def.prefer.test(rt.line.name);
      for (const run of this.runsFor(rt, Math.max(def.year, this.year))) {
        const p = run.path;
        const n = p.x.length - 1;
        for (const e of [0, 1]) {
          const ex = e ? p.x[n] : p.x[0];
          const ez = e ? p.z[n] : p.z[0];
          const ox = e ? p.x[0] : p.x[n];
          const oz = e ? p.z[0] : p.z[n];
          // Its far end must lie the way it leaves.
          if ((ox - tx) * (wx - tx) + (oz - tz) * (wz - tz) < 0) continue;
          const outward = e === 0 ? 1 : -1;
          const score = Math.hypot(ex - tx, ez - tz) + (run.dir === outward ? 0 : 30) + (preferred ? 0 : 500) - Math.hypot(ox - ex, oz - ez) * 0.01;
          if (!best || score < best.score) best = { rt, run: e === 0 ? { ...run, dir: 1 } : { ...run, path: run.path.reversed(), dir: 1, top: run.top.slice().reverse() }, score };
        }
      }
    }
    if (!best || best.score > 200) return false;
    this.endDebut();
    const beacon = new Mesh(
      new CylinderGeometry(0.6, 1.4, 60, 16, 1, true).translate(0, 30, 0),
      new MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false }),
    );
    beacon.renderOrder = 6;
    ctx.root.add(beacon);
    const p = best.run.path;
    const label = ctx.label(def.label, new Vector3(p.x[0], 6 + groundAt(p.x[0], p.z[0]), p.z[0]), { maxDistance: 6000 });
    this.debut = { def, line: best.rt.line, run: best.run, t0: this.time, beacon, label };
    return true;
  }

  private endDebut(): void {
    if (!this.debut) return;
    this.debut.beacon.removeFromParent();
    this.debut.beacon.geometry.dispose();
    (this.debut.beacon.material as Material).dispose();
    this.debut.label?.remove();
    this.debut = null;
  }

  update(t: number, dt: number): void {
    this.time = t;
    const { lights, smoke } = this.sh;
    const counts = new Map<InstancedMesh, number>([[this.cars, 0], [this.noses.zero, 0], [this.noses.n700, 0], [this.loco, 0]]);
    const night = this.sh.ctx.night();
    const put = (mesh: InstancedMesh, x: number, y: number, z: number, dx: number, dz: number, lv: Livery, len: number, glow: number) => {
      const i = counts.get(mesh)!;
      if (i >= mesh.instanceMatrix.count) return;
      counts.set(mesh, i + 1);
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, y, z, dx, dz, len, lv.h, lv.w);
      const a = this.attrs.get(mesh);
      if (a) {
        a.body.setXYZ(i, lv.body.r, lv.body.g, lv.body.b);
        a.stripe.setXYZ(i, lv.stripe.r, lv.stripe.g, lv.stripe.b);
        a.params.setXYZW(i, lv.style, lv.windows, glow, 0);
      }
    };
    const s1 = this.s1;
    const s2 = this.s2;

    /** A train whose head is at distance `head` along the run (in its direction of travel). */
    const run = (kind: RailClass, r: Run, lv: Livery, head: number, glow: number, owner: { smokeT: number } | null) => {
      const { path } = r;
      const L = path.length;
      const total = lv.cars + (lv.steam ? 1 : 0);
      let q = head;
      for (let c = 0; c < total; c++) {
        const loco = lv.steam && c === 0;
        const len = loco ? 1.0 : lv.len;
        if (c) q -= (lv.steam && c === 1 ? 1.0 : lv.len) / 2 + len / 2 + GAP;
        // Distance along the path (it may run against the points).
        let s = r.dir > 0 ? q : L - q;
        if (r.loop) s = ((s % L) + L) % L;
        else if (s < 0 || s > L) continue;
        const f = path.at(s + r.dir * len * 0.35, s1);
        const fx = f.x;
        const fz = f.z;
        const b = path.at(s - r.dir * len * 0.35, s2);
        let dx = fx - b.x;
        let dz = fz - b.z;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl;
        dz /= dl;
        const x = (fx + b.x) / 2;
        const z = (fz + b.z) / 2;
        const y = r.top[Math.max(0, Math.min(r.top.length - 1, Math.round(s)))] + (kind === 'monorail' ? -0.2 : 0);
        const last = c === total - 1;
        if (loco) {
          put(this.loco, x, y, z, dx, dz, lv, 1, 0);
          if (owner) {
            owner.smokeT -= dt;
            if (owner.smokeT <= 0) {
              owner.smokeT = this.sh.lite ? 0.25 : 0.12;
              smoke.emit(x + dx * CHIMNEY[0], y + CHIMNEY[1], z + dz * CHIMNEY[0], 0.1, 1.5, 5, 0.85, 0.32, 0.3);
            }
          }
        } else if (lv.nose && (c === 0 || last)) {
          if (c === 0) put(this.noses[lv.nose], x, y, z, dx, dz, lv, len, glow);
          else put(this.noses[lv.nose], x, y, z, -dx, -dz, lv, len, glow);
        } else put(this.cars, x, y, z, dx, dz, lv, len, glow);
        if (night > 0.05) {
          lights.add(x, y + lv.h * 0.65, z, 1, 0.82, 0.55, lv.w * 2.6);
          if (c === 0) lights.add(x + dx * len * 0.5, y + lv.h * 0.4, z + dz * len * 0.5, 1, 0.97, 0.85, 0.9);
        }
      }
    };
    const density = this.year < 1900 ? 0.3 : this.year < 1950 ? 0.6 : 1;
    for (const rt of this.tracks) {
      const lv = rt.liv;
      if (!lv) continue;
      if (this.debut && rt.line === this.debut.line) continue;
      for (const r of rt.live) {
        const n = Math.max(1, Math.ceil(r.trains.length * density));
        const L = r.path.length;
        const trainLen = lv.cars * (lv.len + GAP) + (lv.steam ? 1 : 0);
        const R = r.loop ? L : L + trainLen + 40;
        for (let i = 0; i < n; i++) {
          const tr = r.trains[i];
          const q = (((tr.phase + lv.speed * t) % R) + R) % R;
          run(rt.line.class, r, lv, r.loop ? q : q - 20, 0, lv.steam ? tr : null);
        }
      }
    }
    // A first run: from rest at the station, gathering speed, lit up.
    const d = this.debut;
    if (d) {
      const tau = t - d.t0;
      const a = 0.25;
      const vmax = 6;
      const tA = vmax / a;
      const s = tau < tA ? 0.5 * a * tau * tau : 0.5 * a * tA * tA + vmax * (tau - tA);
      const lv: Livery = { ...this.livery(d.line, d.def.year), cars: this.sh.lite ? 8 : 12 };
      const trainLen = lv.cars * (lv.len + GAP);
      const head = s + trainLen;
      if (head > d.run.path.length - 5 || tau > 150) this.endDebut();
      else {
        run(d.line.class, d.run, lv, head, 0.35, null);
        const p = d.run.path.at(head - lv.len * 0.5, s1);
        d.beacon.position.set(p.x, d.run.top[Math.min(d.run.top.length - 1, Math.round(head))], p.z);
        (d.beacon.material as MeshBasicMaterial).opacity = 0.22 + 0.12 * Math.sin(t * 4);
        if (tau > 30 && d.label) {
          d.label.remove();
          d.label = null;
        }
      }
    }
    for (const [m, n] of counts) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      const a = this.attrs.get(m);
      if (a) {
        a.body.needsUpdate = true;
        a.stripe.needsUpdate = true;
        a.params.needsUpdate = true;
      }
    }
  }
}

/**
 * The engine's rolling stock by class and year (a city may paint its own:
 * CityConfig.transport.livery). Colours: the line's own (rail.json), else
 * red for commuter lines and blue-grey for the rest.
 */
export function defaultLivery(l: LiveryLine, y: number, lite: boolean): Livery {
  const col = l.color ?? (l.class === 'commuter' ? RED : C('#5a8ac0'));
  switch (l.class) {
    case 'highspeed': {
      const zero = y < 1990;
      const stripe = l.color ?? BLUE0;
      return { cars: lite ? 8 : y < 1970 ? 12 : 16, len: 2.5, w: 0.338, h: 0.4, style: zero ? 2 : 3, body: IVORY, stripe, windows: 14, steam: false, nose: zero ? 'zero' : 'n700', speed: zero ? 4.2 : 5.2 };
    }
    case 'monorail':
      return y < 1990
        ? { cars: 4, len: 1.55, w: 0.3, h: 0.36, style: 4, body: IVORY, stripe: l.color ?? C('#1c5aa8'), windows: 8, steam: false, nose: null, speed: 2 }
        : { cars: 6, len: 1.55, w: 0.3, h: 0.36, style: 6, body: C('#f2f2f0'), stripe: l.color ?? C('#1c5aa8'), windows: 8, steam: false, nose: null, speed: 2.2 };
    case 'tram':
      if (y < 1945) return { cars: 1, len: 1.1, w: 0.22, h: 0.32, style: 0, body: C('#5e3a28'), stripe: CREAM, windows: 9, steam: false, nose: null, speed: 0.5 };
      return { cars: 1, len: 1.25, w: 0.22, h: 0.33, style: 6, body: CREAM, stripe: l.color ?? RED, windows: 9, steam: false, nose: null, speed: 0.55 };
    case 'cablecar':
      // A small open-ended car, wood and paint, at the cable's steady 15 km/h.
      return { cars: 1, len: 0.85, w: 0.24, h: 0.3, style: y < 1950 ? 5 : 6, body: l.color ?? C('#7a2e24'), stripe: CREAM, windows: 6, steam: false, nose: null, speed: 0.42 };
    case 'mainline': {
      if (y < 1909) {
        const early = y < 1890;
        return { cars: early ? 5 : 7, len: early ? 0.75 : 1.35, w: early ? 0.23 : 0.26, h: early ? 0.3 : 0.34, style: 5, body: TEAK, stripe: TEAK, windows: early ? 4 : 9, steam: true, nose: null, speed: early ? 0.9 : 1.2 };
      }
      const cars = lite ? 6 : y < 1930 ? 3 : y < 1950 ? 5 : y < 1970 ? 8 : 10;
      if (y < 1957) return { cars, len: y < 1930 ? 1.65 : 1.95, w: 0.28, h: 0.37, style: 0, body: BROWN, stripe: BROWN, windows: 9, steam: false, nose: null, speed: 1.4 };
      if (y < 1986) return { cars, len: 2, w: 0.29, h: 0.38, style: 0, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.7 };
      return { cars, len: 2, w: 0.29, h: 0.38, style: 1, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.8 };
    }
    default: {
      // Commuter lines, and the subway and elevated railways where they run in the open.
      const metro = l.class === 'subway' || l.class === 'elevated';
      const cars = lite ? 4 : y < 1930 ? 2 : y < 1955 ? 4 : y < 1975 ? 6 : 8;
      if (y < 1912 && !metro) return { cars: 4, len: 1.1, w: 0.25, h: 0.33, style: 5, body: TEAK, stripe: TEAK, windows: 7, steam: true, nose: null, speed: 1 };
      if (y < 1955) return { cars, len: 1.6, w: 0.27, h: 0.36, style: 0, body: C('#5a2e24'), stripe: CREAM, windows: 9, steam: false, nose: null, speed: 1.3 };
      if (y < 1985) return { cars, len: 1.9, w: 0.28, h: 0.37, style: 6, body: CREAM, stripe: col, windows: 10, steam: false, nose: null, speed: 1.6 };
      return { cars, len: 2, w: 0.28, h: 0.37, style: 1, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.7 };
    }
  }
}

/** The engine's livery colours, for a city's own livery hook. */
export const LIVERY_COLOURS = { BROWN, TEAK, CREAM, IVORY, BLUE0, GREEN_SHONAN, ORANGE_SHONAN, RED };
