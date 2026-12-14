/**
 * The city fabric's GPU side: one low-poly building (walls, a gable / hip /
 * flat / mansard roof whose shape the shader sets per building type, an
 * optional chimney), drawn instanced per chunk; each instance carries up to
 * eight generations of buildings with their years, so the year on show is
 * only a uniform. The shaders are generated from the city's FabricStyle
 * (fabric-shader.ts): each type's walls and roofs, lit windows at night.
 * Plus the trees of gardens and temple grounds, and the far city's carpet of
 * roofs where there are no buildings to draw.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RGBADepthPacking,
  RGBAFormat,
  Sphere,
  Vector3,
  Vector4,
  type IUniform,
  type WebGLProgramParametersWithUniforms,
} from 'three';

import { groundAt } from '../ground';
import { CHUNK, type ChunkData } from './fabric-plan';
import type { FabricWorld } from './fabric-world';
import type { FabricStyle } from './fabric-style';
import { f, fragmentHead, shaderKey, styleHasChimneys, vertexHead } from './fabric-shader';

export interface FabricUniforms {
  uYear: IUniform<number>;
  uNight: IUniform<number>;
  /** x, z, radius of the detailed city, radius where it starts to fade. */
  uFocus: IUniform<Vector4>;
  [k: string]: IUniform;
}

// ---------------------------------------------------------------- the building
/**
 * position.y codes: 0 wall foot, 1 wall top, 1.25 gable-end foot, 1.5 eave, 2 ridge, 2.5 gable apex,
 * 3 a mansard's flat top, 4 / 5 chimney foot / top. The ridge runs along x; the slopes face +z (the
 * street front) and -z; position.z's sign says which side of the ridge line a ridge vertex is on.
 */
function buildingGeometry(chimney: boolean): BufferGeometry {
  const P: number[] = [];
  const N: number[] = [];
  const I: number[] = [];
  const quad = (v: number[][], n: number[]) => {
    const b = P.length / 3;
    for (const p of v) P.push(...p), N.push(...n);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad([[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]], [0, 0, 1]);
  quad([[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5]], [0, 0, -1]);
  quad([[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]], [1, 0, 0]);
  quad([[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]], [-1, 0, 0]);
  quad([[-0.5, 1.5, 0.5], [0.5, 1.5, 0.5], [0.5, 2, 0.5], [-0.5, 2, 0.5]], [0, 1, 1]);
  quad([[0.5, 1.5, -0.5], [-0.5, 1.5, -0.5], [-0.5, 2, -0.5], [0.5, 2, -0.5]], [0, 1, -1]);
  // Gable ends: triangles, unless a flat top splits the apex into two.
  quad([[0.5, 1.25, 0.5], [0.5, 1.25, -0.5], [0.5, 2.5, -0.5], [0.5, 2.5, 0.5]], [1, 0, 0]);
  quad([[-0.5, 1.25, -0.5], [-0.5, 1.25, 0.5], [-0.5, 2.5, 0.5], [-0.5, 2.5, -0.5]], [-1, 0, 0]);
  // A mansard's flat top (zero area on every other roof).
  quad([[-0.5, 3, 0.5], [0.5, 3, 0.5], [0.5, 3, -0.5], [-0.5, 3, -0.5]], [0, 1, 0]);
  if (chimney) {
    quad([[-0.5, 4, 0.5], [0.5, 4, 0.5], [0.5, 5, 0.5], [-0.5, 5, 0.5]], [0, 0, 1]);
    quad([[0.5, 4, -0.5], [-0.5, 4, -0.5], [-0.5, 5, -0.5], [0.5, 5, -0.5]], [0, 0, -1]);
    quad([[0.5, 4, 0.5], [0.5, 4, -0.5], [0.5, 5, -0.5], [0.5, 5, 0.5]], [1, 0, 0]);
    quad([[-0.5, 4, -0.5], [-0.5, 4, 0.5], [-0.5, 5, 0.5], [-0.5, 5, -0.5]], [-1, 0, 0]);
    quad([[-0.5, 5, 0.5], [0.5, 5, 0.5], [0.5, 5, -0.5], [-0.5, 5, -0.5]], [0, 1, 0]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setIndex(I);
  return g;
}

/** A style's generated shader code and geometry. */
export interface FabricCode {
  vert: string;
  frag: string;
  key: string;
  chimney: boolean;
  hills: boolean;
}

/** `hills`: the city has ground (hasGround()) - the buildings stand on it (see vertexHead). */
export function fabricCode(style: FabricStyle, hills = false): FabricCode {
  const vert = vertexHead(style, hills), frag = fragmentHead(style);
  return { vert, frag, key: shaderKey(style, vert + frag), chimney: styleHasChimneys(style), hills };
}

function patch(sh: WebGLProgramParametersWithUniforms, u: FabricUniforms, depth: boolean, code: FabricCode): void {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = code.vert + sh.vertexShader;
  if (depth) {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 fabP; vec3 fabN; fabBuild(fabP, fabN); vec3 transformed = fabP;');
  } else {
    sh.vertexShader = sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 fabP; vec3 fabN; fabBuild(fabP, fabN); vec3 objectNormal = fabN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = fabP;');
    sh.fragmentShader = code.frag + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 fabCol; float fabRough; float fabMetal; vec3 fabEmit; fabPaint(fabCol, fabRough, fabMetal, fabEmit); diffuseColor.rgb = fabCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fabRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fabMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fabEmit * 2.2;');
  }
}

export function buildingMaterials(u: FabricUniforms, code: FabricCode): { mat: MeshStandardMaterial; depth: MeshDepthMaterial; chimney: boolean; hills: boolean } {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (sh) => patch(sh, u, false, code);
  mat.customProgramCacheKey = () => `city-fabric-b-${code.key}`;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (sh) => patch(sh, u, true, code);
  depth.customProgramCacheKey = () => `city-fabric-bd-${code.key}`;
  return { mat, depth, chimney: code.chimney, hills: code.hills };
}

const BASE: (BufferGeometry | null)[] = [null, null];
let TREE: BufferGeometry | null = null;

/** The chunk's bounds; on hills raised over the span of its ground (lo..hi, scene units). */
function chunkSphere(c: ChunkData, lo = 0, hi = 0): Sphere {
  return new Sphere(new Vector3(c.cx, 3 + (lo + hi) / 2, c.cz), CHUNK * 0.75 + 6 + (hi - lo) / 2);
}

/**
 * The ground each building stands on (hills): x its base, y how far its
 * footing reaches below the base (scene units). The base is a little above
 * the lowest ground under the footprint (its corners and middle), so a house
 * on a slope is set into the hill by at most a storey uphill and shows a
 * stone footing downhill; nothing floats and nothing is buried.
 */
function lotGround(c: ChunkData): { g: Float32Array; lo: number; hi: number } {
  const g = new Float32Array(c.n * 2);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < c.n; i++) {
    const x = c.lot[i * 4], z = c.lot[i * 4 + 1], a = c.lot[i * 4 + 2];
    const hw = c.dim[i * 2] * 0.5, hd = Math.max(c.dim[i * 2 + 1], 0.05) * 0.5;
    const cs = Math.cos(a), sn = Math.sin(a);
    const mid = groundAt(x, z);
    let mn = mid, mx = mid;
    for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) {
      // The shader's frame: x' = x + u cos - v sin, z' = z + u sin + v cos.
      const h = groundAt(x + u * cs - v * sn, z + u * sn + v * cs);
      mn = Math.min(mn, h);
      mx = Math.max(mx, h);
    }
    const base = Math.min(mn + (mx - mn) * 0.4, mn + 0.35, mid);
    g[i * 2] = base;
    g[i * 2 + 1] = base - mn + 0.03;
    lo = Math.min(lo, mn);
    hi = Math.max(hi, mx);
  }
  return { g, lo: c.n ? lo : 0, hi: c.n ? hi : 0 };
}

export function buildingMesh(c: ChunkData, mat: MeshStandardMaterial, depth: MeshDepthMaterial, shadows: boolean, chimney = false, hills = false): Mesh | null {
  if (!c.n) return null;
  const base = (BASE[chimney ? 1 : 0] ??= buildingGeometry(chimney));
  const g = new InstancedBufferGeometry();
  g.setIndex(base.index!.clone());
  g.setAttribute('position', base.attributes.position.clone());
  g.setAttribute('normal', base.attributes.normal.clone());
  g.setAttribute('aLot', new InstancedBufferAttribute(c.lot, 4));
  g.setAttribute('aDim', new InstancedBufferAttribute(c.dim, 2));
  g.setAttribute('aS0', new InstancedBufferAttribute(c.s0, 4));
  g.setAttribute('aS1', new InstancedBufferAttribute(c.s1, 4));
  g.setAttribute('aE0', new InstancedBufferAttribute(c.e0, 4));
  g.setAttribute('aE1', new InstancedBufferAttribute(c.e1, 4));
  g.setAttribute('aP0', new InstancedBufferAttribute(c.p0, 4));
  g.setAttribute('aP1', new InstancedBufferAttribute(c.p1, 4));
  g.instanceCount = c.n;
  if (hills) {
    const G = lotGround(c);
    g.setAttribute('aG', new InstancedBufferAttribute(G.g, 2));
    g.boundingSphere = chunkSphere(c, G.lo, G.hi);
  } else g.boundingSphere = chunkSphere(c);
  const m = new Mesh(g, mat);
  m.customDepthMaterial = depth;
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  m.matrixAutoUpdate = false;
  return m;
}

// ---------------------------------------------------------------- trees
const treeHead = (hills: boolean, palms?: { share: number; from: number }) => /* glsl */ `
uniform float uYear;
uniform vec4 uFocus;${hills ? '\nattribute float aTG;' : ''}
varying float vPalm;
attribute vec4 aTree;
attribute vec2 aTLife;
varying float vTreeSeed;
varying float vTreeH;
void fabTree(out vec3 P, out vec3 N) {
  float g = smoothstep(aTLife.x, aTLife.x + 6.0, uYear) * (1.0 - smoothstep(aTLife.y - 0.5, aTLife.y, uYear));
  g *= 1.0 - smoothstep(uFocus.w, uFocus.z, length(aTree.xy - uFocus.xy));
  vTreeSeed = aTree.w;
  vec3 q = position;
  float wob = 0.85 + 0.3 * fract(sin(dot(q.xz + aTree.w * 7.0, vec2(12.9, 78.2))) * 43758.5);
  float r = aTree.z * g;
  float pine = step(0.7, aTree.w);
  vec3 L = q * wob * vec3(r, r * mix(0.75, 0.55, pine), r);
  L.y += r * (pine > 0.5 ? 1.1 : 1.0) + 0.05;
  vTreeH = q.y;
  vPalm = 0.0;${palms ? `
  // A palm: the sphere's lower part becomes a tall thin trunk, the upper part a drooping star of fronds.
  if (aTLife.x >= ${palms.from.toFixed(1)} && fract(aTree.w * 13.7) < ${palms.share.toFixed(3)}) {
    vPalm = 1.0;
    float hgt = r * (4.0 + 2.5 * fract(aTree.w * 31.1));
    if (q.y < -0.05) {
      // The sphere's highest trunk vertices (y about -0.33) reach right up under the crown.
      L = vec3(q.x * r * 0.08, min(1.0, (q.y + 1.0) / 0.66) * (hgt - 0.45 * r), q.z * r * 0.08);
    } else {
      float ang = atan(q.z, q.x) + aTree.w * 6.283;
      float star = 0.35 + 0.65 * pow(abs(cos(ang * 3.5)), 0.6);
      vec2 o = q.xz * r * 1.3 * star;
      L = vec3(o.x, hgt + (q.y - 0.6) * r * 0.45 - dot(o, o) / (r * 1.4 + 0.01) * 0.55, o.y);
    }
  }` : ''}
  if (g <= 0.0) L = vec3(0.0, -60.0, 0.0);
  P = vec3(aTree.x + L.x, L.y${hills ? ' + aTG' : ''}, aTree.y + L.z);
  N = normalize(normal);
}
`;

/** `hills`: each tree stands on the ground under it (aTG). */
export function treeMaterials(u: FabricUniforms, hills = false, palms?: { share: number; from: number }): { mat: MeshStandardMaterial; depth: MeshDepthMaterial; hills: boolean } {
  const TREE_HEAD = treeHead(hills, palms);
  const hk = (hills ? '-h' : '') + (palms ? `-p${palms.share}-${palms.from}` : '');
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: false });
  const p = (sh: WebGLProgramParametersWithUniforms, depth: boolean) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = TREE_HEAD + sh.vertexShader;
    if (depth) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 fabP; vec3 fabN; fabTree(fabP, fabN); vec3 transformed = fabP;');
    else {
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 fabP; vec3 fabN; fabTree(fabP, fabN); vec3 objectNormal = fabN;')
        .replace('#include <begin_vertex>', 'vec3 transformed = fabP;');
      sh.fragmentShader =
        'varying float vTreeSeed; varying float vTreeH; varying float vPalm;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float ts = fract(sin(vTreeSeed * 91.3) * 437.5);
          vec3 tc = vTreeSeed > 0.7 ? vec3(0.06, 0.11, 0.06) : mix(vec3(0.09, 0.16, 0.06), vec3(0.16, 0.22, 0.08), ts);
          diffuseColor.rgb = tc * (0.65 + 0.45 * smoothstep(-0.8, 0.9, vTreeH));
          if (vPalm > 0.5) diffuseColor.rgb = vTreeH < -0.3 ? mix(vec3(0.24, 0.19, 0.13), vec3(0.33, 0.27, 0.19), ts) : mix(vec3(0.12, 0.19, 0.07), vec3(0.19, 0.25, 0.09), ts) * (0.7 + 0.4 * smoothstep(-0.05, 1.0, vTreeH));`,
        );
    }
  };
  mat.onBeforeCompile = (sh) => p(sh, false);
  mat.customProgramCacheKey = () => 'city-fabric-t' + hk;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (sh) => p(sh, true);
  depth.customProgramCacheKey = () => 'city-fabric-td' + hk;
  return { mat, depth, hills };
}

export function treeMesh(c: ChunkData, mat: MeshStandardMaterial, depth: MeshDepthMaterial, shadows: boolean, hills = false): Mesh | null {
  if (!c.nt) return null;
  if (!TREE) {
    TREE = new IcosahedronGeometry(1, 1);
    TREE.deleteAttribute('uv');
  }
  const g = new InstancedBufferGeometry();
  if (TREE.index) g.setIndex(TREE.index.clone());
  g.setAttribute('position', TREE.attributes.position.clone());
  g.setAttribute('normal', TREE.attributes.normal.clone());
  g.setAttribute('aTree', new InstancedBufferAttribute(c.tree, 4));
  g.setAttribute('aTLife', new InstancedBufferAttribute(c.tlife, 2));
  g.instanceCount = c.nt;
  if (hills) {
    const tg = new Float32Array(c.nt);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < c.nt; i++) {
      // A little into the ground, so the crown's foot never shows a gap on a slope.
      tg[i] = groundAt(c.tree[i * 4], c.tree[i * 4 + 1]) - 0.05;
      lo = Math.min(lo, tg[i]);
      hi = Math.max(hi, tg[i]);
    }
    g.setAttribute('aTG', new InstancedBufferAttribute(tg, 1));
    g.boundingSphere = chunkSphere(c, lo, hi);
  } else g.boundingSphere = chunkSphere(c);
  const m = new Mesh(g, mat);
  m.customDepthMaterial = depth;
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  m.matrixAutoUpdate = false;
  return m;
}

// ---------------------------------------------------------------- the far carpet
/**
 * Two textures over BOUNDS: (birth year code, blocked, road/rail year code, -) and the destruction masks.
 * Year codes: (year - 1400) / 2.5, 255 = never.
 */
export function carpetTextures(w: FabricWorld): { city: DataTexture; dest: DataTexture } {
  const G = w.fine;
  const n = G.nx * G.nz;
  const city = new Uint8Array(n * 4);
  const dest = new Uint8Array(n * 4);
  const code = (y: number) => (y >= 2035 ? 255 : Math.max(0, Math.min(254, Math.round((y - 1400) / 2.5))));
  const ratio = w.coarse.cell / G.cell;
  for (let j = 0; j < G.nz; j++)
    for (let i = 0; i < G.nx; i++) {
      const k = j * G.nx + i;
      const ck = Math.min(w.coarse.nz - 1, Math.floor(j / ratio)) * w.coarse.nx + Math.min(w.coarse.nx - 1, Math.floor(i / ratio));
      const ly = w.landYear[k];
      const b = w.birth[ck];
      const by = ly === 65535 ? 9999 : Math.max(b, ly > 0 ? ly + 2 : 0);
      city[k * 4] = code(by);
      city[k * 4 + 1] = ly === 65535 || w.flags[k] & 3 ? 255 : 0;
      city[k * 4 + 2] = w.wayYear[k] ? code(w.wayYear[k]) : 255;
      city[k * 4 + 3] = w.flags[k] & 8 ? 255 : 0;
      const bits = w.destBits[ck];
      for (let c = 0; c < 4; c++) dest[k * 4 + c] = bits & (1 << c) ? 255 : 0;
    }
  const mk = (d: Uint8Array<ArrayBuffer>) => {
    const t = new DataTexture(d, G.nx, G.nz, RGBAFormat);
    t.magFilter = LinearFilter;
    t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return { city: mk(city), dest: mk(dest) };
}

/**
 * The carpet's plane: one quad on flat ground; on hills a grid draped over
 * the ground (about 60 m apart, 100 m on phones, at most 600 cells a side).
 */
function carpetGeometry(x0: number, z0: number, W: number, D: number, hills: boolean, lite: boolean): BufferGeometry {
  if (!hills) {
    const geo = new PlaneGeometry(W, D, 1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(x0 + W / 2, 0.07, z0 + D / 2);
    return geo;
  }
  const cell = Math.max(lite ? 10 : 6, W / 600, D / 600);
  const nx = Math.max(1, Math.ceil(W / cell)), nz = Math.max(1, Math.ceil(D / cell));
  const geo = new PlaneGeometry(W, D, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + W / 2, 0, z0 + D / 2);
  const pos = geo.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, 0.07 + groundAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function carpetMesh(w: FabricWorld, u: FabricUniforms, tex: { city: DataTexture; dest: DataTexture }, style: FabricStyle, hills = false, lite = false): Mesh {
  const N = style.night ?? {}, C = style.carpet ?? {};
  const el = N.electric ?? [1880, 1940], wh = N.white ?? [1930, 1980], mo = C.modern ?? [1900, 1960], gd = C.gardens ?? [6, 20];
  const G = w.fine;
  const W = G.nx * G.cell, D = G.nz * G.cell;
  const geo = carpetGeometry(G.x0, G.z0, W, D, hills, lite);
  const dests = w.destructions.slice(0, 4);
  const destU = new Vector4(...[0, 1, 2, 3].map((i) => dests[i]?.year ?? 1e5));
  const rebU = new Vector4(...[0, 1, 2, 3].map((i) => dests[i]?.rebuilt ?? 1e5));
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  if (hills) {
    // Drawn just in front of the land's own ground where the two meet on the slopes.
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -2;
  }
  const extra = {
    uCity: { value: tex.city },
    uDest: { value: tex.dest },
    uDestYear: { value: destU },
    uDestRebuilt: { value: rebU },
    uGrid: { value: new Vector4(G.x0, G.z0, W, D) },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, extra);
    sh.vertexShader = 'varying vec2 vCityXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCityXZ = position.xz;');
    sh.fragmentShader =
      /* glsl */ `
      uniform sampler2D uCity; uniform sampler2D uDest;
      uniform vec4 uDestYear; uniform vec4 uDestRebuilt; uniform vec4 uGrid; uniform vec4 uFocus;
      uniform float uYear; uniform float uNight;
      varying vec2 vCityXZ;
      float ch(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y); }
      vec3 cs(vec3 c) { return pow(c, vec3(2.2)); }
      ` +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec2 tuv = (vCityXZ - uGrid.xy) / uGrid.zw;
        vec4 city = texture2D(uCity, tuv);
        vec4 ds = texture2D(uDest, tuv);
        if (city.g > 0.5) discard;
        float born = 1400.0 + city.r * 255.0 * 2.5;
        vec2 pm = vCityXZ * 10.0; // metres
        float jitter = (cn(pm / 180.0) - 0.5) * 10.0 + (ch(floor(pm / 14.0)) - 0.5) * 4.0;
        if (city.r > 0.995 || uYear < born + jitter) discard;
        // Burned ground: each destroyed area dark from its year until it is rebuilt.
        float burnt = 0.0;
        for (int i = 0; i < 4; i++) {
          float y = uDestYear[i], r = uDestRebuilt[i];
          float m = i == 0 ? ds.r : i == 1 ? ds.g : i == 2 ? ds.b : ds.a;
          burnt = max(burnt, m * step(y, uYear) * (1.0 - smoothstep(y + 0.2, r + 1.5, uYear)));
        }
        float fd = length(vCityXZ - uFocus.xy);
        float far = smoothstep(uFocus.w * 0.95, uFocus.z * 1.02, fd);
        // Dissolve into the detailed city where its buildings sink away.
        float showFar = step(ch(floor(gl_FragCoord.xy)), far);
        if (showFar < 0.5 && burnt < 0.05) discard;
        // A carpet of roofs: house-sized cells, some open, the lines of streets, patches of tone.
        vec2 cellP = pm / 12.0;
        vec2 cid = floor(cellP);
        float h = ch(cid);
        float hb = ch(cid + 17.3);
        vec2 sp = fract(pm / 90.0 + vec2(cn(pm / 700.0), cn(pm / 650.0 + 9.0)));
        float street = max(step(sp.x, 0.08), step(sp.y, 0.08));
        float era = smoothstep(${f(mo[0])}, ${f(mo[1])}, uYear);
        float dens = mix(0.6, 0.8, era);
        vec3 groundC = mix(cs(vec3(0.46, 0.41, 0.34)), cs(vec3(0.36, 0.36, 0.36)), era);
        vec3 old = cs(vec3(0.27, 0.25, 0.23)) * (0.8 + 0.35 * hb);
        vec3 nw = hb < 0.3 ? cs(vec3(0.6, 0.6, 0.58)) : hb < 0.5 ? cs(vec3(0.36, 0.37, 0.39)) : hb < 0.65 ? cs(vec3(0.72, 0.7, 0.65)) : hb < 0.78 ? cs(vec3(0.33, 0.37, 0.43)) : hb < 0.88 ? cs(vec3(0.46, 0.33, 0.26)) : cs(vec3(0.84, 0.83, 0.8));
        vec3 roof = mix(old, nw, era);
        float occ = step(h, dens) * (1.0 - street);
        vec3 avg = mix(groundC * 0.9, mix(cs(vec3(0.25, 0.23, 0.21)), cs(vec3(0.43, 0.43, 0.42)), era), dens * 0.9) * 0.82;
        // Blocks and neighbourhoods differ in tone; gardens green the outer city.
        float blockT = ch(floor(pm / 95.0 + vec2(cn(pm / 700.0), cn(pm / 650.0 + 9.0))) + 5.0);
        avg *= 0.8 + 0.4 * blockT;
        float dPal = length(vCityXZ) * 10.0;
        float green = (0.1 + 0.25 * smoothstep(${f(gd[0] * 1000)}, ${f(gd[1] * 1000)}, dPal)) * smoothstep(0.35, 0.75, cn(pm / 160.0 + 3.0)) * era;
        avg = mix(avg, cs(vec3(0.2, 0.26, 0.15)), green);
        vec3 det = mix(groundC * 0.85, roof, occ);
        float px = length(fwidth(cellP));
        vec3 carpetC = mix(det, avg, smoothstep(0.3, 1.0, px));
        carpetC *= 0.8 + 0.35 * cn(pm / 450.0);
        float way = 1400.0 + city.b * 255.0 * 2.5;
        if (city.b < 0.995 && uYear >= way) carpetC = mix(carpetC, city.a > 0.5 ? cs(vec3(0.36, 0.33, 0.3)) : cs(vec3(0.27, 0.27, 0.28)), 0.7);
        vec3 col = showFar > 0.5 ? carpetC : groundC;
        col = mix(col, cs(vec3(0.07, 0.065, 0.06)) + cs(vec3(0.12, 0.1, 0.09)) * cn(pm / 30.0), burnt * 0.9);
        diffuseColor.rgb = col;
        diffuseColor.a = 1.0;
        float cityLight = uNight * showFar * (1.0 - burnt) * mix(0.06, 1.0, smoothstep(${f(el[0])}, ${f(el[1])}, uYear));
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        // Only points of light (windows, lamps) - the ground itself stays as dark as the scene's light makes it.
        float lres = length(fwidth(pm / 9.0));
        float dots = step(0.93, ch(floor(pm / 9.0) + 3.1));
        float glow = mix(dots, 0.035, smoothstep(0.6, 1.6, lres));
        float hood = 0.7 + 0.5 * cn(pm / 900.0 + 4.0);
        vec3 lc = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.86, 0.68), step(0.5, ch(floor(pm / 9.0) + 8.0)) * smoothstep(${f(wh[0] + 20)}, ${f(wh[1] + 10)}, uYear));
        totalEmissiveRadiance += lc * cityLight * glow * hood * 0.9;
        // Street lamps along the main roads.
        if (city.b < 0.995 && uYear >= way && uYear > ${f(el[0])}) totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * cityLight * mix(step(0.8, ch(floor(pm / 25.0) + 1.7)) * 0.6, 0.08, smoothstep(0.3, 1.0, length(fwidth(pm / 25.0))));`,
      );
  };
  mat.customProgramCacheKey = () => `city-fabric-carpet-${style.id}-${el}-${wh}-${mo}-${gd}`;
  const m = new Mesh(geo, mat);
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

export function disposeChunkMesh(m: Mesh | null): void {
  if (!m) return;
  m.removeFromParent();
  m.geometry.dispose();
}

