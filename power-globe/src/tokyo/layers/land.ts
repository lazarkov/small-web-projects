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
  Vector3,
  Vector4,
  type IUniform,
} from 'three';

import { BOUNDS, toXZ } from '../geo';
import type { CityContext, CityLayer } from '../types';
import { FALLBACK_LAND, fallbackExtent, type Extent, type LandData, type Reclaim } from './land-data';
import { buildMask, reclaimYearOf, sampleMask, type Mask, type Rect } from './land-mask';
import { GROUND_MAIN, GROUND_PARS, WATER_FRAG, WATER_VERT } from './land-shaders';
import { buildTrees } from './land-trees';

/**
 * The ground and the water of the Tokyo region: one ground plane whose
 * shader paints the Kantō plain's fields, the city's ground under its
 * spreading extent, the parks, and cuts out the bay, the ponds and the moats;
 * one water mesh (the bay and sea plus the rivers as ribbons at their widths)
 * with waves, fresnel, the sky's reflection and the sun's glint; tree clumps
 * in the parks. Land reclaimed from the bay is water before its year and
 * fills in over the years before it (shoaling under the surface, then
 * breaking through as raw landfill that greens or is built over).
 *
 * The ground is flat at y = 0 everywhere (other layers stand on y = 0).
 */

const [W, S, E, N] = BOUNDS;
const [GX0, GZ1] = toXZ(W, S);
const [GX1, GZ0] = toXZ(E, N);
const GLOBAL: Rect = { x0: GX0, z0: GZ0, x1: GX1, z1: GZ1 };
/** The central city at a finer grain: Shinjuku to Kasai, Senju to Haneda. */
const DETAIL: Rect = { x0: -1000, z0: -900, x1: 1100, z1: 1300 };
const SEA_Y = -0.12;
const RIVER_Y = 0.04;

let masks: Mask[] = [];
const ZENITH = new Color(0.42, 0.58, 0.95);

/** Is scene [x, z] land in `year`? (false until the land layer has built; for other layers placing things.) */
export function isLand(x: number, z: number, year: number): boolean {
  for (const m of masks) {
    const r = sampleMask(m, x, z, 0);
    if (r < 0) continue;
    if (r < 128) return false;
    return year >= reclaimYearOf(sampleMask(m, x, z, 1));
  }
  return true;
}

/** The ground's height at scene [x, z] - flat, for now. */
export function groundHeight(_x: number, _z: number): number {
  return 0;
}

/** When a river (or its stretch) was dug: the Arakawa floodway (1913-30) and the Kanda's cut through Surugadai (1620). */
function riverBirth(name: string, lon: number, lat: number): number {
  if (/arakawa|荒川/i.test(name) && lat < 35.792 && lon > 139.73) return 1924;
  if (/kanda|神田川/i.test(name) && lon > 139.752 && lon < 139.775) return 1620;
  return -1e4;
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
      pos.push(x + nx, RIVER_Y, z + nz, x - nx, RIVER_Y, z - nz);
      const by = r.opened ?? riverBirth(r.name ?? '', r.line[i][0], r.line[i][1]);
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
      const landData: LandData = landFile?.land?.length
        ? {
            ...landFile,
            // Until the OSM rivers and parks arrive, the hand-drawn ones.
            rivers: landFile.rivers?.length ? landFile.rivers : FALLBACK_LAND.rivers,
            parks: landFile.parks?.length ? landFile.parks : FALLBACK_LAND.parks,
          }
        : FALLBACK_LAND;
      const reclaim = reclaimFile ?? [];
      // The hand-drawn bay is today's coast without its landfill detail: let the reclaimed pieces be land too.
      if (landData === FALLBACK_LAND) landData.land = [...FALLBACK_LAND.land.slice(0, 1), ...reclaim.map((r) => r.ring)];
      const input = { land: landData, reclaim, extent: extentFile?.length ? extentFile : fallbackExtent() };

      const lite = ctx.lite;
      const global = buildMask(input, GLOBAL, lite ? 1536 : 2560, lite ? 1152 : 1920);
      masks = [global];
      shared.uGMask.value = global.tex;
      shared.uShore.value = shoreTexture(global);
      if (!lite) {
        const detail = buildMask(input, DETAIL, 3072, Math.round((3072 * (DETAIL.z1 - DETAIL.z0)) / (DETAIL.x1 - DETAIL.x0)));
        masks = [detail, global];
        shared.uDMask.value = detail.tex;
        shared.uDOn.value = 1;
      } else shared.uDMask.value = global.tex;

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
      const ground = new Mesh(new PlaneGeometry(80_000, 80_000).rotateX(-Math.PI / 2).translate(cx, 0, cz), groundMat);
      ground.receiveShadow = !lite;
      ground.frustumCulled = false;
      ground.name = 'ground';
      ground.renderOrder = -2;

      // The water.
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
          },
        ]),
      });
      Object.assign(water.uniforms, shared);
      const sea = new Mesh(riverGeometry(landData, GLOBAL), water);
      sea.frustumCulled = false;
      sea.name = 'water';
      sea.renderOrder = -3;

      ctx.root.add(sea, ground);
      const trees = buildTrees(landData, masks, uYear, lite);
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
