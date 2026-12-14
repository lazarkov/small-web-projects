import {
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';

import { currentCity } from '../current';
import { BOUNDS, toXZ } from '../geo';
import { groundAt, hasGround } from '../ground';
import type { CityContext, CityLayer } from '../types';
import { fallbackExtent, fallbackLand, riverBirth, splitReclaim, type Extent, type LandData, type Reclaim } from './land-data';
import { buildMask, dugYearAt, reclaimYearOf, sampleMask, type Mask, type Rect } from './land-mask';
import { GROUND_MAIN, GROUND_PARS, WATER_FRAG, WATER_VERT } from './land-shaders';
import { buildTrees } from './land-trees';

/**
 * The ground and the water of the city's region: one ground plane whose
 * shader paints the countryside's fields, the city's ground under its
 * spreading extent, the parks, and cuts out the bay, the ponds and the moats;
 * one water mesh (the bay and sea plus the rivers as ribbons at their widths)
 * with waves, fresnel, the sky's reflection and the sun's glint; tree clumps
 * in the parks. Land reclaimed from the bay is water before its year and
 * fills in over the years before it (shoaling under the surface, then
 * breaking through as raw landfill that greens or is built over).
 *
 * The ground is flat at y = 0 unless the city has hills (CityConfig.ground):
 * then the ground is a mesh over the map following them, finer over the
 * central city, and the rivers follow it too (other layers stand on
 * groundAt, src/city/ground.ts).
 *
 * City hooks (CityConfig.land, .water): the fallback land and extent, the old
 * shore, the detail area, river opening years, parks planted or turned to
 * gardens late, the water's colours.
 */

/** The whole drawn area in scene units (from the city's frame, when the layer is built). */
function globalRect(): Rect {
  const [W, S, E, N] = BOUNDS;
  const [x0, z1] = toXZ(W, S);
  const [x1, z0] = toXZ(E, N);
  return { x0, z0, x1, z1 };
}
/** The central city at a finer grain (CityConfig.land.detail, metres; default 10 km around the origin). */
function detailRect(): Rect {
  const [x0, z0, x1, z1] = currentCity().land?.detail ?? [-10_000, -10_000, 10_000, 10_000];
  return { x0: x0 / 10, z0: z0 / 10, x1: x1 / 10, z1: z1 / 10 };
}
const SEA_Y = -0.12;
const RIVER_Y = 0.04;

let masks: Mask[] = [];
const ZENITH = new Color(0.42, 0.58, 0.95);

/** Is scene [x, z] land in `year`? (false until the land layer has built; for other layers placing things.) */
export function isLand(x: number, z: number, year: number): boolean {
  for (const m of masks) {
    const r = sampleMask(m, x, z, 0);
    if (r < 0) continue;
    // Water dug later (a dock, a canal, a park lake): land until then.
    if (year < dugYearAt(m, x, z)) return true;
    if (r < 128) return false;
    return year >= reclaimYearOf(sampleMask(m, x, z, 1));
  }
  return true;
}

/** The ground's height at scene [x, z] (scene units): see groundAt in src/city/ground.ts. */
export function groundHeight(x: number, z: number): number {
  return groundAt(x, z);
}

/** Linear RGB triple to a GLSL vec3 uniform's value. */
const rgb = (c: [number, number, number] | undefined, d: [number, number, number]) => new Vector3(...(c ?? d));

/**
 * The ground on hills: a grid over the map, spaced `fine` over the detail
 * area and coarser outward, its points raised to groundAt; with a flat frame
 * around it out to the horizon.
 */
function hillGround(global: Rect, detail: Rect, lite: boolean): BufferGeometry {
  const axis = (a0: number, a1: number, d0: number, d1: number): number[] => {
    const fine = lite ? 10 : 5;
    const coarse = lite ? 48 : 30;
    const out: number[] = [];
    let a = a0;
    while (a < a1) {
      out.push(a);
      const off = a < d0 ? d0 - a : a > d1 ? a - d1 : 0;
      a += Math.min(coarse, fine + off * 0.02);
    }
    out.push(a1);
    return out;
  };
  const xs = axis(global.x0, global.x1, detail.x0, detail.x1);
  const zs = axis(global.z0, global.z1, detail.z0, detail.z1);
  const nx = xs.length;
  const nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3;
      pos[k] = xs[i];
      pos[k + 1] = groundAt(xs[i], zs[j]);
      pos[k + 2] = zs[j];
    }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
  // The frame beyond the map, out to 40 km: four flat quads.
  const R = 40_000;
  const base = nx * nz;
  const cx = (global.x0 + global.x1) / 2;
  const cz = (global.z0 + global.z1) / 2;
  const frame = [
    [cx - R, cz - R], [cx + R, cz - R], [cx + R, cz + R], [cx - R, cz + R],
    [global.x0, global.z0], [global.x1, global.z0], [global.x1, global.z1], [global.x0, global.z1],
  ];
  const all = new Float32Array(pos.length + frame.length * 3);
  all.set(pos);
  frame.forEach(([x, z], i) => all.set([x, 0, z], pos.length + i * 3));
  for (let e = 0; e < 4; e++) {
    const o0 = base + e, o1 = base + ((e + 1) % 4), i0 = base + 4 + e, i1 = base + 4 + ((e + 1) % 4);
    idx.push(o0, i0, o1, o1, i0, i1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(all, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function shoreTexture(g: Mask): DataTexture {
  const big = document.createElement('canvas');
  big.width = g.w;
  big.height = g.h;
  const bg = big.getContext('2d')!;
  const img = bg.createImageData(g.w, g.h);
  // The shelf of shallows along the old shore (land that is not landfill).
  for (let i = 0; i < g.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g.data[i + 1] > 0 ? 0 : g.data[i];
    img.data[i + 3] = 255;
  }
  bg.putImageData(img, 0, 0);
  const w = 512;
  const h = Math.round((512 * g.h) / g.w);
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const sg = small.getContext('2d', { willReadFrequently: true })!;
  sg.filter = 'blur(4px)';
  sg.drawImage(big, 0, 0, w, h);
  const px = sg.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(px.length);
  data.set(px);
  big.width = big.height = small.width = small.height = 0;
  const tex = new DataTexture(data, w, h, RGBAFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function riverGeometry(land: LandData, sea: Rect): BufferGeometry {
  const hilly = hasGround();
  const pos: number[] = [];
  const river: number[] = [];
  const birth: number[] = [];
  const across: number[] = [];
  const idx: number[] = [];
  // The bay and the open sea: one big quad below the ground.
  const cx = (sea.x0 + sea.x1) / 2;
  const cz = (sea.z0 + sea.z1) / 2;
  const R = 40_000;
  pos.push(cx - R, SEA_Y, cz - R, cx + R, SEA_Y, cz - R, cx + R, SEA_Y, cz + R, cx - R, SEA_Y, cz + R);
  for (let i = 0; i < 4; i++) river.push(0), birth.push(-1e4), across.push(0);
  idx.push(0, 2, 1, 0, 3, 2);
  for (const r of land.rivers ?? []) {
    const pts = r.line.map(([lon, lat]) => toXZ(lon, lat));
    if (pts.length < 2) continue;
    const half = Math.max(0.6, (r.width || 20) / 20);
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0];
      let tz = b[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      // Miter: widen at bends, within reason.
      let k = 1;
      if (i > 0 && i < pts.length - 1) {
        const sx = pts[i][0] - pts[i - 1][0];
        const sz = pts[i][1] - pts[i - 1][1];
        const sl = Math.hypot(sx, sz) || 1;
        k = 1 / Math.max(0.5, Math.abs((sx / sl) * tx + (sz / sl) * tz));
      }
      const nx = -tz * half * k;
      const nz = tx * half * k;
      const [x, z] = pts[i];
      // On hills the water lies at its banks' height: the ground's grid (~40 m) is coarser than a canal or a dock,
      // so the ground across narrow water never quite comes down to it.
      let gy = 0;
      if (hilly) {
        gy = groundAt(x, z);
        for (const k of [1, -1, 1.6, -1.6]) gy = Math.max(gy, groundAt(x + nx * k, z + nz * k));
      }
      pos.push(x + nx, RIVER_Y + gy, z + nz, x - nx, RIVER_Y + gy, z - nz);
      const by = riverBirth(r, i);
      river.push(1, 1);
      birth.push(by, by);
      across.push(1, -1);
      if (i) {
        const p = base + (i - 1) * 2;
        idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aRiver', new Float32BufferAttribute(river, 1));
  g.setAttribute('aBirth', new Float32BufferAttribute(birth, 1));
  g.setAttribute('aAcross', new Float32BufferAttribute(across, 1));
  g.setIndex(idx);
  return g;
}

export function land(): CityLayer {
  const GLOBAL = globalRect();
  const DETAIL = detailRect();
  const late = currentCity().land?.lateGardens?.from ?? 1868;
  let ctx: CityContext;
  const uYear: IUniform<number> = { value: 1600 };
  const shared: Record<string, IUniform> = {
    uYear,
    uGMask: { value: null },
    uDMask: { value: null },
    uGRect: { value: new Vector4(GLOBAL.x0, GLOBAL.z0, GLOBAL.x1, GLOBAL.z1) },
    uDRect: { value: new Vector4(DETAIL.x0, DETAIL.z0, DETAIL.x1, DETAIL.z1) },
    uDOn: { value: 0 },
    uShore: { value: null },
    uGDug: { value: null },
    uDDug: { value: null },
    uDugOn: { value: 0 },
    uLate: { value: new Vector2(late - 2, late + 17) },
    uRough: { value: (currentCity().land?.coastRoughen ?? 500) / 10 },
  };
  let water: ShaderMaterial | null = null;
  const tmp = new Vector3();
  const horizon = new Color();

  return {
    id: 'land',
    async init(c: CityContext) {
      ctx = c;
      const [landFile, reclaimFile, extentFile] = await Promise.all([
        ctx.data<LandData>('land.json'),
        ctx.data<Reclaim[]>('reclaim.json'),
        ctx.data<Extent[]>('extent.json'),
      ]);
      const FALLBACK_LAND = fallbackLand();
      const landData: LandData = landFile?.land?.length
        ? {
            ...landFile,
            // Until the OSM rivers and parks arrive, the hand-drawn ones.
            rivers: landFile.rivers?.length ? landFile.rivers : FALLBACK_LAND.rivers,
            parks: landFile.parks?.length ? landFile.parks : FALLBACK_LAND.parks,
          }
        : FALLBACK_LAND;
      // Land made from the water, and water dug from the land (docks, basins, reservoirs, park lakes).
      const { made: reclaim, dug } = splitReclaim(reclaimFile);
      // The hand-drawn bay is today's coast without its landfill detail: let the reclaimed pieces be land too.
      if (landData === FALLBACK_LAND) landData.land = [...FALLBACK_LAND.land.slice(0, 1), ...reclaim.map((r) => r.ring)];
      const input = { land: landData, reclaim, dug, extent: extentFile?.length ? extentFile : fallbackExtent() };

      const lite = ctx.lite;
      const global = buildMask(input, GLOBAL, lite ? 1536 : 2560, lite ? 1152 : 1920);
      masks = [global];
      shared.uGMask.value = global.tex;
      shared.uShore.value = shoreTexture(global);
      shared.uGDug.value = global.dugTex ?? global.tex;
      shared.uDugOn.value = global.dugTex ? 1 : 0;
      if (!lite) {
        const detail = buildMask(input, DETAIL, 3072, Math.round((3072 * (DETAIL.z1 - DETAIL.z0)) / (DETAIL.x1 - DETAIL.x0)));
        masks = [detail, global];
        shared.uDMask.value = detail.tex;
        shared.uDDug.value = detail.dugTex ?? shared.uGDug.value;
        shared.uDOn.value = 1;
      } else {
        shared.uDMask.value = global.tex;
        shared.uDDug.value = shared.uGDug.value;
      }

      // The ground.
      const groundMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
      groundMat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, shared);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLandPos;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n  vLandPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\n${GROUND_PARS}`)
          .replace('#include <map_fragment>', GROUND_MAIN)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
      };
      const cx = (GLOBAL.x0 + GLOBAL.x1) / 2;
      const cz = (GLOBAL.z0 + GLOBAL.z1) / 2;
      const ground = new Mesh(hasGround() ? hillGround(GLOBAL, DETAIL, lite) : new PlaneGeometry(80_000, 80_000).rotateX(-Math.PI / 2).translate(cx, 0, cz), groundMat);
      ground.receiveShadow = !lite;
      ground.frustumCulled = false;
      ground.name = 'ground';
      ground.renderOrder = -2;

      // The water.
      const waterCfg = ctx.city.water ?? {};
      water = new ShaderMaterial({
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        fog: true,
        side: DoubleSide,
        uniforms: UniformsUtils.merge([
          UniformsLib.fog,
          {
            uTime: { value: 0 },
            uSunDir: { value: new Vector3(0.5, 0.8, 0.3) },
            uSunCol: { value: new Color(1, 0.95, 0.85) },
            uSkyHorizon: { value: new Color(0xa9c4e0) },
            uSkyZenith: { value: new Color(0x4a78b8) },
            uAmbient: { value: 0.5 },
            uNight: { value: 0 },
            uLite: { value: lite ? 1 : 0 },
            uDeep: { value: rgb(waterCfg.deep, [0.018, 0.055, 0.07]) },
            uShelf: { value: rgb(waterCfg.shelf, [0.05, 0.1, 0.09]) },
            uRiverCol: { value: rgb(waterCfg.river, [0.025, 0.06, 0.055]) },
          },
        ]),
      });
      Object.assign(water.uniforms, shared);
      const sea = new Mesh(riverGeometry(landData, GLOBAL), water);
      sea.frustumCulled = false;
      sea.name = 'water';
      sea.renderOrder = -3;

      ctx.root.add(sea, ground);
      const trees = buildTrees(landData, masks, uYear, lite, ctx.city.land);
      if (trees) ctx.root.add(trees);
    },
    setYear(year: number) {
      uYear.value = year;
    },
    update(t: number) {
      if (!water) return;
      const u = water.uniforms;
      u.uTime.value = t;
      const sun = ctx.sun;
      (u.uSunDir.value as Vector3).copy(tmp.copy(sun.position).sub(sun.target.position).normalize());
      (u.uSunCol.value as Color).copy(sun.color).multiplyScalar(sun.intensity / 2.6);
      const fog = ctx.scene.fog;
      const bg = ctx.scene.background;
      if (fog instanceof Fog) horizon.copy(fog.color);
      else if (bg instanceof Color) horizon.copy(bg);
      (u.uSkyHorizon.value as Color).copy(horizon);
      (u.uSkyZenith.value as Color).copy(horizon).multiply(ZENITH);
      u.uAmbient.value = Math.min(1.2, 0.25 + ctx.sky.intensity * 0.35);
      u.uNight.value = ctx.night();
    },
  };
}
