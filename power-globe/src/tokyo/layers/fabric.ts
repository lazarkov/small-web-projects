import { Group, Vector3, Vector4, type Mesh } from 'three';

import type { CityContext, CityLayer } from '../types';
import { buildingMaterials, buildingMesh, carpetMesh, carpetTextures, disposeChunkMesh, treeMaterials, treeMesh, type FabricUniforms } from './fabric-gl';
import { CHUNK, FabricPlan, type ChunkData } from './fabric-plan';
import { FabricWorld } from './fabric-world';
import { loadTowers } from './towers-data';

/**
 * The ordinary city: the hundreds of thousands of low buildings that make
 * Tokyo. Near the camera they are real buildings, generated chunk by chunk
 * (400 m squares) from the districts' street plans and each lot's history -
 * Edo machiya and kura, daimyō compounds behind their walls, temples, Meiji
 * shops and Ginza brick, 1930s concrete, the postwar wooden rebuild, mid-rise
 * Tokyo, danchi estates - all instanced, each carrying its generations and
 * their years so that the year is one uniform. Beyond them the city is a
 * carpet of roofs on the ground, lit at night. Burned ground shows where a
 * fire, the earthquake or the raids destroyed the city, until it is rebuilt.
 */

const BUDGET_DESKTOP = 150_000;
const BUDGET_LITE = 40_000;

interface Live {
  data: ChunkData;
  b: Mesh | null;
  t: Mesh | null;
}

export function fabric(): CityLayer {
  let ctx: CityContext;
  let world: FabricWorld;
  let plan: FabricPlan;
  const group = new Group();
  const uniforms: FabricUniforms = {
    uYear: { value: 2024 },
    uNight: { value: 0 },
    uFocus: { value: new Vector4(0, 0, 200, 150) },
  };
  let bm: ReturnType<typeof buildingMaterials>;
  let tm: ReturnType<typeof treeMaterials>;
  let carpet: Mesh | null = null;
  const live = new Map<number, Live>();
  const cache = new Map<number, ChunkData>();
  let radius = 0;
  let shownR = 0;
  let missing: string[] = [];
  let poll = 0;
  const found: Record<string, unknown> = {};
  const fwd = new Vector3();

  const shadows = () => !ctx.lite;

  function buildCarpet() {
    if (carpet) {
      carpet.removeFromParent();
      carpet.geometry.dispose();
      const m = carpet.material as { dispose(): void; userData?: unknown };
      m.dispose();
    }
    carpet = carpetMesh(world, uniforms, carpetTextures(world));
    group.add(carpet);
  }

  function flush() {
    for (const l of live.values()) {
      disposeChunkMesh(l.b);
      disposeChunkMesh(l.t);
    }
    live.clear();
    cache.clear();
  }

  function chunkData(i: number, j: number): ChunkData {
    const key = i * 65536 + j;
    let c = cache.get(key);
    if (!c) {
      c = plan.chunk(i, j);
      cache.set(key, c);
      if (cache.size > 900) {
        // Forget the oldest generated chunks that are not on show.
        for (const k of cache.keys()) {
          if (cache.size <= 700) break;
          if (!live.has(k)) cache.delete(k);
        }
      }
    }
    return c;
  }

  /** Which chunks to show: nearest the point looked at, within the radius and the instance budget. */
  function schedule() {
    const cam = ctx.camera;
    cam.getWorldDirection(fwd);
    const p = cam.position;
    let fx = p.x, fz = p.z;
    if (fwd.y < -0.02) {
      const t = Math.min(-p.y / fwd.y, 20000);
      fx = p.x + fwd.x * t;
      fz = p.z + fwd.z * t;
    }
    const d = Math.hypot(p.x - fx, p.y, p.z - fz);
    const rMin = ctx.lite ? 100 : 230;
    const rMax = ctx.lite ? 190 : 430;
    radius = Math.max(rMin, Math.min(rMax, d * 1.15));
    const budget = ctx.lite ? BUDGET_LITE : BUDGET_DESKTOP;
    const want: { i: number; j: number; d: number; key: number }[] = [];
    const reach = radius + CHUNK * 0.71;
    const i0 = Math.floor((fx - reach) / CHUNK), i1 = Math.floor((fx + reach) / CHUNK);
    const j0 = Math.floor((fz - reach) / CHUNK), j1 = Math.floor((fz + reach) / CHUNK);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const dd = Math.hypot((i + 0.5) * CHUNK - fx, (j + 0.5) * CHUNK - fz);
        if (dd < reach) want.push({ i, j, d: dd, key: i * 65536 + j });
      }
    want.sort((a, b) => a.d - b.d);
    let total = 0;
    let limit = radius;
    const keep = new Set<number>();
    const t0 = performance.now();
    const timeBudget = live.size ? 5 : 40;
    for (const w of want) {
      let l = live.get(w.key);
      if (!l) {
        const known = cache.get(w.key);
        if (!known && performance.now() - t0 > timeBudget) {
          // Not yet built: the detailed city stops short of it for now.
          limit = Math.min(limit, w.d - CHUNK * 0.71);
          continue;
        }
        const data = known ?? chunkData(w.i, w.j);
        l = { data, b: buildingMesh(data, bm.mat, bm.depth, shadows()), t: treeMesh(data, tm.mat, tm.depth, shadows()) };
        if (l.b) group.add(l.b);
        if (l.t) group.add(l.t);
        live.set(w.key, l);
      }
      total += l.data.n + l.data.nt * 0.3;
      keep.add(w.key);
      if (total > budget) {
        limit = Math.min(limit, w.d + CHUNK * 0.2);
        break;
      }
    }
    for (const [k, l] of live) {
      if (keep.has(k)) continue;
      disposeChunkMesh(l.b);
      disposeChunkMesh(l.t);
      live.delete(k);
    }
    // The shown radius follows the built one smoothly, so buildings rise at the edge rather than pop.
    const target = Math.max(20, limit);
    shownR += (target - shownR) * (target < shownR ? 0.35 : 0.12);
    uniforms.uFocus.value.set(fx, fz, shownR, shownR * 0.78);
  }

  async function checkData() {
    // Data files that were missing at start: look again now and then, and rebuild when they appear.
    const got: string[] = [];
    await Promise.all(
      missing.map(async (f) => {
        try {
          const r = await fetch(new URL(`data/tokyo/${f}?t=${Date.now()}`, document.baseURI), { cache: 'no-store' });
          if (r.ok) {
            found[f] = await r.json();
            got.push(f);
          }
        } catch {
          /* still missing */
        }
      }),
    );
    if (!got.length) return;
    const get = <T,>(f: string) => ((found[f] ?? (missing.includes(f) ? null : undefined)) as T | null | undefined);
    const [land, reclaim, extent, destr, rail, roads] = await Promise.all(
      ['land.json', 'reclaim.json', 'extent.json', 'destruction.json', 'rail.json', 'roads.json'].map(async (f) => {
        const v = get<unknown>(f);
        return v === undefined ? ctx.data<unknown>(f) : v;
      }),
    );
    const towers = await loadTowers(ctx);
    const made = FabricWorld.make(ctx.lite, { land, reclaim, extent, destr, rail, roads } as Parameters<typeof FabricWorld.make>[1], towers);
    world = made.world;
    missing = made.missing.filter((f) => !(f in found));
    plan = new FabricPlan(world, ctx.lite);
    flush();
    buildCarpet();
  }

  return {
    id: 'fabric',
    async init(c: CityContext) {
      ctx = c;
      const made = await FabricWorld.load(c);
      world = made.world;
      missing = made.missing.filter((f) => f !== 'towers.json');
      plan = new FabricPlan(world, c.lite);
      bm = buildingMaterials(uniforms);
      tm = treeMaterials(uniforms);
      c.root.add(group);
      buildCarpet();
      shownR = 0;
      if (import.meta.env.DEV) (window as unknown as { __fabric: unknown }).__fabric = {
        group,
        uniforms,
        stats: () => {
          let n = 0, t = 0;
          for (const l of live.values()) (n += l.data.n), (t += l.data.nt);
          return { chunks: live.size, buildings: n, trees: t, radius: shownR };
        },
      };
    },
    setYear(year: number) {
      uniforms.uYear.value = year;
    },
    update(t: number) {
      uniforms.uNight.value = ctx.night();
      if (world.refreshReserved()) flush();
      if (missing.length && t > poll) {
        poll = t + 20;
        void checkData();
      }
      schedule();
    },
    dispose() {
      flush();
      carpet?.geometry.dispose();
      group.removeFromParent();
    },
  };
}
