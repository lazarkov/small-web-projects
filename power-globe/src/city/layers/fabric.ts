import { Group, Vector3, Vector4, type Mesh } from 'three';

import { cityDataUrl } from '../current';
import type { CityContext, CityLayer } from '../types';
import { buildingMaterials, buildingMesh, carpetMesh, carpetTextures, disposeChunkMesh, fabricCode, treeMaterials, treeMesh, type FabricUniforms } from './fabric-gl';
import { CHUNK, FabricPlan, type ChunkData } from './fabric-plan';
import { FabricWorld } from './fabric-world';
import { DEFAULT_FABRIC, type FabricStyle } from './fabric-style';
import { loadTowers } from './towers-data';
import { groundAt, hasGround } from '../ground';

/**
 * The ordinary city: the hundreds of thousands of low buildings that make a
 * city. Near the camera they are real buildings, generated chunk by chunk
 * (400 m squares) from the districts' street plans and each lot's history,
 * all instanced, each carrying its generations and their years so that the
 * year is one uniform. Beyond them the city is a carpet of roofs on the
 * ground, lit at night. Burned ground shows where a disaster destroyed the
 * city (destruction.json), until it is rebuilt.
 *
 * What the buildings and the plan are is the city's FabricStyle
 * (`CityConfig.fabric`; documented with an example in fabric-style.ts):
 * the engine here, in fabric-plan.ts, fabric-world.ts, fabric-gl.ts and
 * fabric-shader.ts knows no city. Without a style: DEFAULT_FABRIC.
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
  let style: FabricStyle;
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
  // Until the first view is filled (behind the loading screen), each frame may build for much longer, so the city
  // appears whole instead of spreading slowly out from the middle; then 'city:filled' tells the timeline.
  let filling = true;
  let missing: string[] = [];
  let poll = 0;
  const found: Record<string, unknown> = {};
  const fwd = new Vector3();

  const shadows = () => !ctx.lite;
  // The city has ground (CityConfig.ground): every building, tree and the carpet stand on it.
  let hills = false;

  function buildCarpet() {
    if (carpet) {
      carpet.removeFromParent();
      carpet.geometry.dispose();
      const m = carpet.material as { dispose(): void; userData?: unknown };
      m.dispose();
    }
    carpet = carpetMesh(world, uniforms, carpetTextures(world), style, hills, ctx.lite);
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
    let fy = 0;
    if (fwd.y < -0.02) {
      let t = Math.min(-p.y / fwd.y, 20000);
      fx = p.x + fwd.x * t;
      fz = p.z + fwd.z * t;
      if (hills) {
        // Where the view meets the hills, not sea level: twice is near enough.
        for (let k = 0; k < 2; k++) {
          fy = groundAt(fx, fz);
          t = Math.max(0, Math.min((fy - p.y) / fwd.y, 20000));
          fx = p.x + fwd.x * t;
          fz = p.z + fwd.z * t;
        }
      }
    }
    const d = Math.hypot(p.x - fx, p.y - fy, p.z - fz);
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
    const timeBudget = filling ? (ctx.lite ? 50 : 80) : 5;
    let skipped = false;
    for (const w of want) {
      let l = live.get(w.key);
      if (!l) {
        const known = cache.get(w.key);
        if (!known && performance.now() - t0 > timeBudget) {
          // Not yet built: the detailed city stops short of it for now.
          limit = Math.min(limit, w.d - CHUNK * 0.71);
          skipped = true;
          continue;
        }
        const data = known ?? chunkData(w.i, w.j);
        l = { data, b: buildingMesh(data, bm.mat, bm.depth, shadows(), bm.chimney, hills), t: treeMesh(data, tm.mat, tm.depth, shadows(), hills) };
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
    if (filling && !skipped) {
      filling = false;
      shownR = limit;
      dispatchEvent(new Event('city:filled'));
    }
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
          const r = await fetch(new URL(`${cityDataUrl(f).href}?t=${Date.now()}`), { cache: 'no-store' });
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
    const made = FabricWorld.make(ctx.lite, { land, reclaim, extent, destr, rail, roads } as Parameters<typeof FabricWorld.make>[1], towers, style);
    world = made.world;
    missing = made.missing.filter((f) => !(f in found));
    plan = new FabricPlan(world, ctx.lite, style);
    flush();
    buildCarpet();
  }

  return {
    id: 'fabric',
    async init(c: CityContext) {
      ctx = c;
      style = c.city.fabric ?? DEFAULT_FABRIC;
      if (import.meta.env.DEV) {
        // Dev: ?fabkit (or ?fabkit=haussmann,tenement) draws the kit's types on this city's ground; ?fabdefault the default style.
        const q = new URLSearchParams(location.search);
        if (q.has('fabkit')) style = (await import('./fabric-kitshow')).kitShowcase(q.get('fabkit') || '');
        else if (q.has('fabdefault')) style = DEFAULT_FABRIC;
        // Dev: ?fabgap - the districts' edges the first way (plain cells, a gap), to compare.
        if (q.has('fabgap')) style = { ...style, edges: 'gap' };
      }
      const made = await FabricWorld.load(c, style);
      world = made.world;
      missing = made.missing.filter((f) => f !== 'towers.json');
      plan = new FabricPlan(world, c.lite, style);
      hills = hasGround();
      bm = buildingMaterials(uniforms, fabricCode(style, hills));
      tm = treeMaterials(uniforms, hills, style.palms);
      c.root.add(group);
      buildCarpet();
      shownR = 0;
      if (import.meta.env.DEV) (window as unknown as { __fabric: unknown }).__fabric = {
        group,
        uniforms,
        // Dev: the plan's cost - ms to generate n x n chunks around [x, z] from a fresh plan.
        bench: (x = 0, z = 0, n = 6) => {
          const p = new FabricPlan(world, c.lite, style);
          const t0 = performance.now();
          let lots = 0;
          const i0 = Math.floor(x / CHUNK) - (n >> 1), j0 = Math.floor(z / CHUNK) - (n >> 1);
          for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) lots += p.chunk(i0 + i, j0 + j).n;
          return { ms: performance.now() - t0, lots };
        },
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
