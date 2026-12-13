/**
 * The city fabric's GPU side: one low-poly building (walls, a gable / hip /
 * flat roof whose shape the shader sets per archetype), drawn instanced per
 * chunk; each instance carries up to eight generations of buildings with
 * their years, so the year on show is only a uniform. The fragment shader
 * paints each archetype's walls and roofs (machiya lattices, white kura,
 * Ginza brick, concrete window bands, tile and tin roofs) and lights its
 * windows at night. Plus the trees of gardens and temple grounds, and the
 * far city's carpet of roofs where there are no buildings to draw.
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

import { CHUNK, type ChunkData } from './fabric-plan';
import type { FabricWorld } from './fabric-world';

export interface FabricUniforms {
  uYear: IUniform<number>;
  uNight: IUniform<number>;
  /** x, z, radius of the detailed city, radius where it starts to fade. */
  uFocus: IUniform<Vector4>;
  [k: string]: IUniform;
}

// ---------------------------------------------------------------- the building
/**
 * position.y codes: 0 wall foot, 1 wall top, 1.25 gable-end foot, 1.5 eave, 2 ridge, 2.5 gable apex.
 * The ridge runs along x; the slopes face +z (the street front) and -z.
 */
function buildingGeometry(): BufferGeometry {
  const P: number[] = [];
  const N: number[] = [];
  const I: number[] = [];
  const quad = (v: number[][], n: number[]) => {
    const b = P.length / 3;
    for (const p of v) P.push(...p), N.push(...n);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const tri = (v: number[][], n: number[]) => {
    const b = P.length / 3;
    for (const p of v) P.push(...p), N.push(...n);
    I.push(b, b + 1, b + 2);
  };
  quad([[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]], [0, 0, 1]);
  quad([[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5]], [0, 0, -1]);
  quad([[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]], [1, 0, 0]);
  quad([[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]], [-1, 0, 0]);
  quad([[-0.5, 1.5, 0.5], [0.5, 1.5, 0.5], [0.5, 2, 0], [-0.5, 2, 0]], [0, 1, 1]);
  quad([[0.5, 1.5, -0.5], [-0.5, 1.5, -0.5], [-0.5, 2, 0], [0.5, 2, 0]], [0, 1, -1]);
  tri([[0.5, 1.25, 0.5], [0.5, 1.25, -0.5], [0.5, 2.5, 0]], [1, 0, 0]);
  tri([[-0.5, 1.25, -0.5], [-0.5, 1.25, 0.5], [-0.5, 2.5, 0]], [-1, 0, 0]);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setIndex(I);
  return g;
}

const VERT_HEAD = /* glsl */ `
uniform float uYear;
uniform vec4 uFocus;
attribute vec4 aLot;
attribute vec2 aDim;
attribute vec4 aS0; attribute vec4 aS1;
attribute vec4 aE0; attribute vec4 aE1;
attribute vec4 aP0; attribute vec4 aP1;
varying vec4 vF;   // u (m), v (m), kind (0 wall, 1 roof, 2 gable end), front face (1)
varying vec4 vB;   // type, floors, seed, gen start
varying vec3 vH;   // wall height (m), floor height (m), face width (m)

// floor height (m), roof pitch (rise / run), eave overhang (m), hip (0 gable .. 1 full hip)
vec4 fabShape(float t, float seed) {
  if (t < 0.5) return vec4(3.0, 0.55, 0.75, 0.0);        // machiya
  if (t < 1.5) return vec4(3.1, 0.62, 0.35, 0.0);        // kura
  if (t < 2.5) return vec4(4.6, 0.7, 1.4, 0.55);         // yashiki hall
  if (t < 3.5) return vec4(2.6, 0.7, 0.25, 0.0);         // compound wall
  if (t < 4.5) return vec4(6.5, 0.85, 2.4, 0.5);         // temple hall
  if (t < 5.5) return vec4(2.9, 0.5, 0.6, step(0.55, seed) * 0.7); // Meiji-Showa wooden house
  if (t < 6.5) return vec4(4.2, 0.4, 0.25, 0.9);         // brick
  if (t < 7.5) return vec4(4.2, 0.0, 0.0, 0.0);          // stone
  if (t < 8.5) return vec4(3.6, 0.0, 0.0, 0.0);          // 1930s concrete
  if (t < 9.5) return vec4(2.8, 0.45, 0.5, step(0.5, seed)); // postwar house
  if (t < 10.5) return vec4(3.1, 0.0, 0.0, 0.0);         // mid-rise
  if (t < 11.5) return vec4(2.8, 0.0, 0.0, 0.0);         // danchi
  if (t < 12.5) return vec4(2.85, step(0.3, seed) * 0.32, 0.4, step(0.65, seed)); // modern house
  if (t < 13.5) return vec4(3.3, 0.0, 0.0, 0.0);         // shop building
  if (t < 14.5) return vec4(3.7, 0.0, 0.0, 0.0);         // office
  if (t < 15.5) return vec4(6.5, 0.22, 0.3, 0.0);        // factory
  if (t < 16.5) return vec4(2.9, 0.5, 0.5, 0.0);         // nagaya
  return vec4(4.5, 0.75, 1.2, 0.0);                      // gate
}

void fabBuild(out vec3 P, out vec3 N) {
  float s = 1e5, e = 1e5, p = 0.0;
  #define FAB_TRY(SS, EE, PP) if (uYear >= SS && uYear < EE) { s = SS; e = EE; p = PP; }
  FAB_TRY(aS0.x, aE0.x, aP0.x) FAB_TRY(aS0.y, aE0.y, aP0.y) FAB_TRY(aS0.z, aE0.z, aP0.z) FAB_TRY(aS0.w, aE0.w, aP0.w)
  FAB_TRY(aS1.x, aE1.x, aP1.x) FAB_TRY(aS1.y, aE1.y, aP1.y) FAB_TRY(aS1.z, aE1.z, aP1.z) FAB_TRY(aS1.w, aE1.w, aP1.w)
  N = vec3(0.0, 1.0, 0.0);
  float fd = length(aLot.xy - uFocus.xy);
  float fade = 1.0 - smoothstep(uFocus.w, uFocus.z, fd);
  if (p < 0.5 || fade <= 0.0) { P = vec3(aLot.x, -60.0, aLot.y); vF = vec4(0.0); vB = vec4(0.0); vH = vec3(0.0); return; }
  float burn = step(1023.5, p);
  p -= burn * 1024.0;
  float type = floor(p / 32.0 + 0.001);
  float floors = p - type * 32.0;
  float seed = aLot.w;
  vec4 sh = fabShape(type, seed);
  float rise = smoothstep(s, s + 1.6, uYear);
  float sink = burn > 0.5 ? 1.0 - smoothstep(e - 0.03, e, uYear) : 1.0 - smoothstep(e - 0.9, e, uYear);
  float g = min(rise, sink) * fade;

  float W = aDim.x * 10.0, D = max(aDim.y * 10.0, 0.5);
  bool wood = type < 0.5 || (type > 4.5 && type < 5.5) || (type > 15.5 && type < 16.5);
  float H = floors * sh.x + (wood ? 0.45 : 0.0);
  if (type > 2.5 && type < 3.5) H = 2.6;
  float pitch = sh.y, ov = sh.z, hip = sh.w;
  float roofH = pitch * D * 0.5;
  if (type > 14.5 && type < 15.5) roofH = min(roofH, 3.0);
  float hipRun = hip * D * 0.5;
  vec3 q = position;
  float code = q.y;
  float sx = sign(q.x), sz = sign(q.z);
  vec3 L;
  float kind = 0.0;
  if (code < 1.1) {
    L = vec3(q.x * W, code * H, q.z * D);
  } else if (code < 1.3) {
    L = hip > 0.0 ? vec3(sx * (W * 0.5 + ov), H - ov * pitch, sz * (D * 0.5 + ov)) : vec3(q.x * W, H, q.z * D);
    kind = hip > 0.0 ? 1.0 : 2.0;
  } else if (code < 1.75) {
    float ox = hip > 0.0 ? ov : ov * 0.5;
    L = vec3(sx * (W * 0.5 + ox), H - ov * pitch, sz * (D * 0.5 + ov));
    kind = 1.0;
  } else if (code < 2.25) {
    float rx = hip > 0.0 ? max(W * 0.5 - hipRun, 0.0) : W * 0.5 + ov * 0.5;
    L = vec3(sx * rx, H + roofH, 0.0);
    kind = 1.0;
  } else {
    float rx = hip > 0.0 ? max(W * 0.5 - hipRun, 0.0) : W * 0.5;
    L = vec3(sx * rx, H + roofH, 0.0);
    kind = hip > 0.0 ? 1.0 : 2.0;
  }
  vec3 n = normal;
  if (kind > 0.5 && kind < 1.5) {
    if (abs(n.z) > 0.1) n = normalize(vec3(0.0, D * 0.5 + ov, sign(n.z) * (roofH + ov * pitch)));
    else n = normalize(vec3(sign(n.x) * (roofH + ov * pitch), hipRun + ov, 0.0));
  }
  // u along the face, v up; on roofs: along the ridge and down the slope.
  vec2 uv;
  if (kind > 0.5 && kind < 1.5) uv = abs(normal.z) > 0.1 ? vec2(L.x, length(vec2(L.z, L.y - H - roofH))) : vec2(L.z, length(vec2(L.x, L.y - H - roofH)));
  else uv = abs(normal.z) > 0.5 ? vec2(L.x * normal.z, L.y) : vec2(-L.z * normal.x, L.y);
  float faceW = abs(normal.z) > 0.5 ? W : D;
  vF = vec4(uv, kind, normal.z > 0.5 ? 1.0 : 0.0);
  vB = vec4(type, floors, seed, s);
  vH = vec3(H, sh.x, faceW);
  // Rise out of the ground (and sink back into it).
  L.y -= (H + roofH + 0.5) * (1.0 - g);
  float c = cos(aLot.z), sn = sin(aLot.z);
  // Units: 10 m.
  L *= 0.1;
  P = vec3(aLot.x + L.x * c - L.z * sn, L.y, aLot.y + L.x * sn + L.z * c);
  N = vec3(n.x * c - n.z * sn, n.y, n.x * sn + n.z * c);
}
`;

const FRAG_HEAD = /* glsl */ `
uniform float uNight;
uniform float uYear;
varying vec4 vF;
varying vec4 vB;
varying vec3 vH;

float fh1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float fh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 sRGB(vec3 c) { return pow(c, vec3(2.2)); }
vec3 pal4(float h, vec3 a, vec3 b, vec3 c, vec3 d) { return h < 0.25 ? a : h < 0.5 ? b : h < 0.75 ? c : d; }

// A grid of windows: returns coverage (0..1, filtered with distance) and the window's cell.
float fabWin(vec2 uv, vec2 bay, vec2 size, float sill, out vec2 id) {
  vec2 c = uv / bay;
  id = floor(c);
  vec2 f = fract(c);
  vec2 fw = fwidth(c);
  vec2 hw = size / bay * 0.5;
  vec2 ctr = vec2(0.5, (sill + size.y * 0.5) / bay.y);
  vec2 d = abs(f - ctr) - hw;
  vec2 m = 1.0 - smoothstep(-fw, fw, d);
  float area = (size.x / bay.x) * (size.y / bay.y);
  return mix(m.x * m.y, area, smoothstep(0.2, 0.6, max(fw.x, fw.y)));
}
float stripes(float x, float period, float duty) {
  float f = fract(x / period);
  float w = fwidth(x / period);
  float s = smoothstep(duty - w, duty + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f));
  return mix(s, 1.0 - duty, smoothstep(0.3, 0.8, w));
}

// The fabric's colour, roughness and night light at this point.
void fabPaint(out vec3 col, out float rough, out float metal, out vec3 emit) {
  float type = vB.x, floors = vB.y, seed = vB.z, born = vB.w;
  vec2 uv = vF.xy;
  float kind = vF.z;
  float front = vF.w;
  float H = vH.x, fH = vH.y;
  emit = vec3(0.0);
  metal = 0.0;
  rough = 0.85;
  float h1 = fh1(seed * 91.7), h2 = fh1(seed * 37.3 + 1.0), h3 = fh1(seed * 13.1 + 2.0);
  float lights = uNight * mix(0.25, 1.0, smoothstep(1880.0, 1965.0, uYear));
  vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.8, 0.55), smoothstep(1930.0, 1980.0, uYear));
  vec3 cool = vec3(0.92, 0.95, 1.0);
  bool isFlat = type > 6.5 && type < 8.5 || type > 9.5 && type < 11.5 || type > 12.5 && type < 14.5 || (type > 11.5 && type < 12.5 && h1 < 0.3);

  if (kind > 0.5 && kind < 1.5) {
    // ---- roofs
    vec3 tile = sRGB(vec3(0.3, 0.31, 0.33));
    float rib = stripes(uv.x, 0.27, 0.55);
    float course = stripes(uv.y, 0.25, 0.85);
    bool tiled = type < 5.5 || type > 15.5 || (type > 8.5 && type < 9.5);
    if (isFlat) {
      col = sRGB(vec3(0.56, 0.56, 0.54) * (0.85 + 0.25 * h2));
      // Rooftop plant and water tanks: a few darker boxes, fading out with distance.
      float blot = step(0.9, fh2(floor(uv * 0.3) + seed * 17.0)) * (1.0 - smoothstep(0.3, 0.8, length(fwidth(uv * 0.3))));
      col *= 1.0 - 0.3 * blot;
      rough = 0.9;
    } else if (type > 14.5 && type < 15.5) {
      col = h1 < 0.5 ? sRGB(vec3(0.6, 0.62, 0.62)) : sRGB(vec3(0.33, 0.42, 0.52));
      col *= 0.85 + 0.15 * stripes(uv.x, 0.2, 0.5);
      rough = 0.5;
      metal = 0.35;
    } else if (type > 5.5 && type < 6.5) {
      col = sRGB(vec3(0.22, 0.24, 0.28)) * (0.9 + 0.1 * course);
      rough = 0.6;
    } else if (type > 3.5 && type < 4.5 && h1 > 0.72) {
      col = sRGB(vec3(0.33, 0.5, 0.43)) * (0.85 + 0.15 * rib);
      rough = 0.55;
      metal = 0.2;
    } else if ((type < 0.5 || type > 15.5 && type < 16.5) && born < 1720.0) {
      // Before the tile laws: wooden shingle roofs, weathered grey-brown.
      col = sRGB(vec3(0.36, 0.31, 0.25) * (0.85 + 0.2 * h2)) * (0.8 + 0.2 * course);
      rough = 0.95;
    } else if (tiled && (born < 1950.0 || type < 5.0 || type > 15.5)) {
      col = tile * (0.9 + 0.2 * h2) * (0.72 + 0.28 * rib) * (0.9 + 0.1 * course);
      rough = 0.5;
    } else {
      // Postwar roofs: cement tile, tin and slate.
      float k = h2;
      col = k < 0.3 ? sRGB(vec3(0.29, 0.3, 0.32)) : k < 0.45 ? sRGB(vec3(0.43, 0.44, 0.46)) : k < 0.6 ? sRGB(vec3(0.23, 0.29, 0.37)) : k < 0.72 ? sRGB(vec3(0.34, 0.22, 0.16)) : k < 0.8 ? sRGB(vec3(0.42, 0.15, 0.11)) : k < 0.88 ? sRGB(vec3(0.22, 0.31, 0.25)) : sRGB(vec3(0.12, 0.12, 0.13));
      if (type > 11.5) col = k < 0.5 ? sRGB(vec3(0.17, 0.17, 0.18)) : k < 0.75 ? sRGB(vec3(0.38, 0.38, 0.38)) : sRGB(vec3(0.3, 0.22, 0.17));
      col *= 0.85 + 0.15 * rib;
      rough = 0.6;
    }
    return;
  }

  // ---- walls (and gable ends)
  float v = uv.y;
  float lvl = floor(v / fH);
  vec2 id;
  float w;
  float lit = 0.0;
  vec3 glass = sRGB(vec3(0.09, 0.11, 0.13));
  if (type < 0.5) {
    // Machiya: dark lattice (kōshi) at the street, plaster above with mushiko slits; a pent eave between.
    vec3 wood = sRGB(vec3(0.25, 0.17, 0.11) * (0.8 + 0.4 * h2));
    vec3 plaster = h1 < 0.6 ? sRGB(vec3(0.8, 0.77, 0.7)) : h1 < 0.88 ? sRGB(vec3(0.5, 0.48, 0.44)) : sRGB(vec3(0.1, 0.1, 0.1));
    if (v < fH + 0.45) {
      col = wood;
      if (front > 0.5 && v > 0.5 && v < fH - 0.2) {
        float slat = stripes(uv.x, 0.11, 0.45);
        col = mix(sRGB(vec3(0.05, 0.035, 0.03)), wood * 1.35, slat);
        lit = (1.0 - slat) * step(0.4, fh2(vec2(floor(uv.x / 1.8), seed)));
        emit = warm * lit * lights * 0.5;
      }
      if (v > fH - 0.2 && v < fH + 0.45) col = sRGB(vec3(0.08, 0.08, 0.09));
    } else {
      col = plaster;
      if (front > 0.5 && floors > 1.5) {
        w = fabWin(uv - vec2(0.0, fH), vec2(1.9, fH), vec2(1.3, 0.55), 0.9, id);
        float bars = stripes(uv.x, 0.12, 0.5);
        col = mix(col, mix(sRGB(vec3(0.05)), col * 0.8, bars), w);
        emit = warm * w * (1.0 - bars) * step(0.5, fh2(id + seed)) * lights * 0.35;
      }
    }
    if (kind > 1.5) col = plaster;
  } else if (type < 1.5) {
    // Kura: white plaster, a skirt of namako tiles, small shuttered windows.
    col = sRGB(vec3(0.86, 0.85, 0.8));
    if (v < 1.2) {
      vec2 dg = vec2(uv.x + v, uv.x - v) / 0.3;
      float lines = max(stripes(dg.x * 0.3, 0.3, 0.88), stripes(dg.y * 0.3, 0.3, 0.88));
      col = mix(sRGB(vec3(0.26, 0.27, 0.29)), sRGB(vec3(0.85)), 1.0 - lines);
    }
    w = fabWin(uv, vec2(vH.z, fH), vec2(0.8, 0.8), 1.4, id);
    col = mix(col, sRGB(vec3(0.07)), w * (1.0 - front * 0.0));
    rough = 0.92;
  } else if (type < 2.5) {
    // Yashiki hall: white plaster between dark posts, shōji below.
    col = sRGB(vec3(0.84, 0.82, 0.76));
    float post = 1.0 - stripes(uv.x, 1.82, 0.08);
    float beam = step(2.6, v) * step(v, 2.9);
    if (v < 2.6) {
      float pane = stripes(uv.x, 0.3, 0.06) * stripes(v, 0.35, 0.06);
      col = mix(sRGB(vec3(0.3, 0.24, 0.17)), sRGB(vec3(0.86, 0.82, 0.7)), pane);
      emit = warm * pane * lights * 0.55 * step(0.35, fh2(vec2(floor(uv.x / 1.82), seed)));
    }
    col = mix(col, sRGB(vec3(0.14, 0.1, 0.07)), max(post, beam));
  } else if (type < 3.5) {
    // Compound wall: white plaster over a dark stone and tile base.
    col = v < 0.9 ? sRGB(vec3(0.3, 0.29, 0.28)) : sRGB(vec3(0.85, 0.84, 0.79));
    rough = 0.95;
  } else if (type < 4.5 || type > 16.5) {
    // Temple hall or gate: vermilion or dark wood, white panels above the beams.
    vec3 wood = h3 < 0.28 ? sRGB(vec3(0.58, 0.14, 0.07)) : sRGB(vec3(0.27, 0.16, 0.1));
    col = wood;
    float panel = stripes(uv.x, 1.8, 0.12);
    if (v > H * 0.62) col = mix(wood, sRGB(vec3(0.85, 0.83, 0.77)), panel);
    else if (front > 0.5) col = mix(col, sRGB(vec3(0.12, 0.07, 0.05)), stripes(uv.x, 0.15, 0.5) * 0.7);
    if (type > 16.5 && front > 0.5 && abs(uv.x) < 1.6 && v < 3.6) col = sRGB(vec3(0.03));
    emit = warm * lights * 0.15 * step(v, H * 0.6);
  } else if (type > 15.5 && type < 16.5) {
    // Nagaya: weathered boards, a door and a window per household.
    col = sRGB(vec3(0.4, 0.33, 0.25) * (0.75 + 0.4 * h2)) * (0.85 + 0.15 * stripes(uv.x, 0.24, 0.1));
    w = fabWin(uv, vec2(2.7, fH), vec2(1.0, 1.8), 0.15, id);
    col = mix(col, sRGB(vec3(0.72, 0.68, 0.58)), w);
    emit = warm * w * step(0.45, fh2(id + seed)) * lights * 0.4;
  } else if (type < 5.5) {
    // Meiji-Shōwa wooden two-storey: boards below, mortar or boards above, glazed shopfront.
    vec3 board = sRGB(vec3(0.36, 0.28, 0.2) * (0.8 + 0.4 * h2));
    vec3 mortar = h1 < 0.5 ? sRGB(vec3(0.58, 0.56, 0.52)) : board;
    // Kanban-kenchiku: the 1920s-30s shop fronts of mortar or green copper sheet.
    if (born > 1923.5 && born < 1950.0 && front > 0.5) mortar = h1 < 0.3 ? sRGB(vec3(0.36, 0.5, 0.43)) : h1 < 0.7 ? sRGB(vec3(0.62, 0.6, 0.55)) : mortar;
    col = v < fH ? board : mortar;
    if (v < fH && front > 0.5) {
      w = fabWin(uv, vec2(1.8, fH), vec2(1.6, 2.0), 0.1, id);
      col = mix(col, glass * 1.4, w);
      emit = warm * w * step(0.3, fh2(id + seed)) * lights * 0.7;
    } else {
      w = fabWin(uv, vec2(2.2, fH), vec2(1.4, 1.0), 0.9, id);
      col = mix(col, glass, w);
      emit = warm * w * step(0.55, fh2(id + seed)) * lights * 0.7;
    }
  } else if (type < 6.5) {
    // Brick: red brick with mortar courses, white stone bands and window dressings.
    col = sRGB(vec3(0.5, 0.21, 0.13) * (0.85 + 0.25 * h2));
    float mort = max(1.0 - stripes(v, 0.075, 0.16), 1.0 - stripes(uv.x + step(0.5, fract(v / 0.15)) * 0.11, 0.22, 0.08));
    col = mix(col, sRGB(vec3(0.62, 0.58, 0.52)), mort * 0.5);
    float band = step(fract(v / fH), 0.07);
    col = mix(col, sRGB(vec3(0.82, 0.79, 0.72)), band);
    w = fabWin(uv, vec2(2.6, fH), vec2(1.0, 2.2), 0.9, id);
    float frame = fabWin(uv, vec2(2.6, fH), vec2(1.3, 2.5), 0.75, id);
    col = mix(col, sRGB(vec3(0.84, 0.8, 0.72)), frame);
    col = mix(col, glass, w);
    emit = warm * w * step(0.55, fh2(id + seed)) * lights;
    rough = 0.8;
  } else if (type < 7.5 || type > 13.5 && type < 14.5) {
    // Stone or office: dressed stone or tile, a grid or ribbons of windows.
    bool post = born > 1958.0;
    col = type < 7.5 ? sRGB(vec3(0.72, 0.66, 0.55) * (0.9 + 0.15 * h2)) : pal4(h2, sRGB(vec3(0.62, 0.6, 0.56)), sRGB(vec3(0.5, 0.5, 0.5)), sRGB(vec3(0.7, 0.66, 0.58)), sRGB(vec3(0.42, 0.4, 0.38)));
    if (v < 4.0) col *= 0.75;
    w = post ? fabWin(uv, vec2(1.8, fH), vec2(1.7, 1.7), 0.9, id) : fabWin(uv, vec2(2.4, fH), vec2(1.2, 2.0), 1.0, id);
    col = mix(col, glass, w);
    emit = (post ? cool : warm) * w * step(0.42, fh2(id + seed)) * lights * 1.2;
    rough = post ? 0.6 : 0.8;
  } else if (type < 8.5) {
    // 1930s reinforced concrete: plain render, steel windows.
    col = pal4(h1, sRGB(vec3(0.66, 0.63, 0.57)), sRGB(vec3(0.55, 0.54, 0.51)), sRGB(vec3(0.7, 0.67, 0.6)), sRGB(vec3(0.5, 0.47, 0.42)));
    w = fabWin(uv, vec2(2.1, fH), vec2(1.4, 1.5), 0.9, id);
    col = mix(col, glass, w);
    if (v < fH && front > 0.5) {
      float shop = fabWin(uv, vec2(3.0, fH), vec2(2.6, 2.4), 0.2, id);
      col = mix(col, glass * 1.5, shop);
      emit += warm * shop * lights;
    }
    emit += warm * w * step(0.5, fh2(id + seed)) * lights;
  } else if (type < 9.5 || type > 11.5 && type < 12.5) {
    // Houses: rendered walls in pale colours, aluminium windows.
    bool modern = type > 11.5;
    col = modern ? pal4(h1, sRGB(vec3(0.86, 0.86, 0.84)), sRGB(vec3(0.3, 0.3, 0.32)), sRGB(vec3(0.72, 0.68, 0.6)), sRGB(vec3(0.6, 0.6, 0.6))) : pal4(h1, sRGB(vec3(0.82, 0.78, 0.68)), sRGB(vec3(0.84, 0.84, 0.82)), sRGB(vec3(0.64, 0.64, 0.62)), sRGB(vec3(0.66, 0.58, 0.47)));
    w = fabWin(uv, vec2(modern ? 2.6 : 3.0, fH), vec2(modern ? 1.6 : 1.5, 1.1), 0.9, id);
    w *= step(0.3, fh2(id * 1.7 + seed));
    col = mix(col, glass, w);
    emit = warm * w * step(0.5, fh2(id + seed + 3.0)) * lights;
  } else if (type < 10.5 || type > 12.5 && type < 13.5) {
    // Mid-rise: flats with balcony bands, or offices with window strips; shops at street level.
    bool flats = h1 < 0.55 && type < 10.5;
    col = pal4(h2, sRGB(vec3(0.84, 0.83, 0.8)), sRGB(vec3(0.72, 0.66, 0.56)), sRGB(vec3(0.55, 0.55, 0.55)), h3 < 0.5 ? sRGB(vec3(0.45, 0.33, 0.25)) : sRGB(vec3(0.6, 0.63, 0.66)));
    if (flats && front > 0.5) {
      float f = fract(v / fH);
      float parapet = step(f, 0.38);
      w = fabWin(uv, vec2(3.4, fH), vec2(3.0, fH * 0.55), fH * 0.4, id);
      col = mix(col * (1.0 - 0.1 * parapet), glass * 1.2, w);
      emit = warm * w * step(0.45, fh2(id + seed)) * lights * 0.9;
    } else {
      w = fabWin(uv, vec2(flats ? 3.0 : 2.4, fH), vec2(flats ? 1.4 : 2.0, 1.3), 0.95, id);
      col = mix(col, glass, w);
      emit = (flats ? warm : cool) * w * step(0.45, fh2(id + seed)) * lights;
    }
    if (v < fH && front > 0.5) {
      float shop = fabWin(uv, vec2(vH.z, fH), vec2(vH.z - 1.0, 2.5), 0.15, id);
      col = mix(col, glass * 1.6, shop);
      emit += warm * shop * lights * 1.4 * step(0.25, h3);
    }
    if (type > 12.5 && front > 0.5 && v > fH && abs(uv.x - vH.z * 0.35) < 0.45 && v < H - 0.5) {
      // A vertical sign on the shop building's front, lit at night.
      vec3 sc = h3 < 0.33 ? vec3(1.0, 0.25, 0.2) : h3 < 0.66 ? vec3(0.3, 0.6, 1.0) : vec3(1.0, 0.85, 0.35);
      col = mix(col, sRGB(vec3(0.9)), 0.8);
      emit += sc * uNight * 1.8 * step(1955.0, uYear);
    }
  } else if (type < 11.5) {
    // Danchi: cream slabs, a balcony on every flat on the south face, stairs on the north.
    col = sRGB(vec3(0.84, 0.82, 0.76) * (0.92 + 0.1 * h2));
    if (front > 0.5) {
      float parapet = step(fract(v / fH), 0.36);
      w = fabWin(uv, vec2(3.6, fH), vec2(3.2, fH * 0.58), fH * 0.38, id);
      col = mix(col * (1.0 - 0.12 * parapet), glass * 1.3, w);
    } else {
      w = fabWin(uv, vec2(3.6, fH), vec2(1.2, 1.0), 1.0, id);
      col = mix(col, glass, w);
    }
    emit = warm * w * step(0.4, fh2(id + seed)) * lights * 0.9;
  } else {
    // Factory: corrugated metal, a band of high windows.
    col = h1 < 0.5 ? sRGB(vec3(0.6, 0.6, 0.58)) : sRGB(vec3(0.42, 0.48, 0.55));
    col *= 0.85 + 0.15 * stripes(uv.x, 0.2, 0.5);
    float band = step(H - 2.2, v) * step(v, H - 0.8);
    col = mix(col, glass, band * 0.85);
    emit = cool * band * lights * 0.4 * step(0.5, h3);
    metal = 0.3;
    rough = 0.55;
  }
  // Foundations, and the darker foot of every wall.
  col *= 0.7 + 0.3 * smoothstep(0.0, 2.5, v);
  if (v < 0.35) col = sRGB(vec3(0.25, 0.24, 0.23));
}
`;

function patch(sh: WebGLProgramParametersWithUniforms, u: FabricUniforms, depth: boolean): void {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = VERT_HEAD + sh.vertexShader;
  if (depth) {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 fabP; vec3 fabN; fabBuild(fabP, fabN); vec3 transformed = fabP;');
  } else {
    sh.vertexShader = sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 fabP; vec3 fabN; fabBuild(fabP, fabN); vec3 objectNormal = fabN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = fabP;');
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 fabCol; float fabRough; float fabMetal; vec3 fabEmit; fabPaint(fabCol, fabRough, fabMetal, fabEmit); diffuseColor.rgb = fabCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fabRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fabMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fabEmit * 2.2;');
  }
}

export function buildingMaterials(u: FabricUniforms): { mat: MeshStandardMaterial; depth: MeshDepthMaterial } {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (sh) => patch(sh, u, false);
  mat.customProgramCacheKey = () => 'tokyo-fabric-b';
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (sh) => patch(sh, u, true);
  depth.customProgramCacheKey = () => 'tokyo-fabric-bd';
  return { mat, depth };
}

let BASE: BufferGeometry | null = null;
let TREE: BufferGeometry | null = null;

function chunkSphere(c: ChunkData): Sphere {
  return new Sphere(new Vector3(c.cx, 3, c.cz), CHUNK * 0.75 + 6);
}

export function buildingMesh(c: ChunkData, mat: MeshStandardMaterial, depth: MeshDepthMaterial, shadows: boolean): Mesh | null {
  if (!c.n) return null;
  BASE ??= buildingGeometry();
  const g = new InstancedBufferGeometry();
  g.setIndex(BASE.index!.clone());
  g.setAttribute('position', BASE.attributes.position.clone());
  g.setAttribute('normal', BASE.attributes.normal.clone());
  g.setAttribute('aLot', new InstancedBufferAttribute(c.lot, 4));
  g.setAttribute('aDim', new InstancedBufferAttribute(c.dim, 2));
  g.setAttribute('aS0', new InstancedBufferAttribute(c.s0, 4));
  g.setAttribute('aS1', new InstancedBufferAttribute(c.s1, 4));
  g.setAttribute('aE0', new InstancedBufferAttribute(c.e0, 4));
  g.setAttribute('aE1', new InstancedBufferAttribute(c.e1, 4));
  g.setAttribute('aP0', new InstancedBufferAttribute(c.p0, 4));
  g.setAttribute('aP1', new InstancedBufferAttribute(c.p1, 4));
  g.instanceCount = c.n;
  g.boundingSphere = chunkSphere(c);
  const m = new Mesh(g, mat);
  m.customDepthMaterial = depth;
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  m.matrixAutoUpdate = false;
  return m;
}

// ---------------------------------------------------------------- trees
const TREE_HEAD = /* glsl */ `
uniform float uYear;
uniform vec4 uFocus;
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
  if (g <= 0.0) L = vec3(0.0, -60.0, 0.0);
  P = vec3(aTree.x + L.x, L.y, aTree.y + L.z);
  N = normalize(normal);
}
`;

export function treeMaterials(u: FabricUniforms): { mat: MeshStandardMaterial; depth: MeshDepthMaterial } {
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
        'varying float vTreeSeed; varying float vTreeH;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float ts = fract(sin(vTreeSeed * 91.3) * 437.5);
          vec3 tc = vTreeSeed > 0.7 ? vec3(0.06, 0.11, 0.06) : mix(vec3(0.09, 0.16, 0.06), vec3(0.16, 0.22, 0.08), ts);
          diffuseColor.rgb = tc * (0.65 + 0.45 * smoothstep(-0.8, 0.9, vTreeH));`,
        );
    }
  };
  mat.onBeforeCompile = (sh) => p(sh, false);
  mat.customProgramCacheKey = () => 'tokyo-fabric-t';
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (sh) => p(sh, true);
  depth.customProgramCacheKey = () => 'tokyo-fabric-td';
  return { mat, depth };
}

export function treeMesh(c: ChunkData, mat: MeshStandardMaterial, depth: MeshDepthMaterial, shadows: boolean): Mesh | null {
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
  g.boundingSphere = chunkSphere(c);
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

export function carpetMesh(w: FabricWorld, u: FabricUniforms, tex: { city: DataTexture; dest: DataTexture }): Mesh {
  const G = w.fine;
  const W = G.nx * G.cell, D = G.nz * G.cell;
  const geo = new PlaneGeometry(W, D, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(G.x0 + W / 2, 0.07, G.z0 + D / 2);
  const dests = w.destructions.slice(0, 4);
  const destU = new Vector4(...[0, 1, 2, 3].map((i) => dests[i]?.year ?? 1e5));
  const rebU = new Vector4(...[0, 1, 2, 3].map((i) => dests[i]?.rebuilt ?? 1e5));
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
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
        float era = smoothstep(1925.0, 1965.0, uYear);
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
        float green = (0.1 + 0.25 * smoothstep(6000.0, 20000.0, dPal)) * smoothstep(0.35, 0.75, cn(pm / 160.0 + 3.0)) * era;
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
        float cityLight = uNight * showFar * (1.0 - burnt) * mix(0.06, 1.0, smoothstep(1880.0, 1965.0, uYear));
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
        vec3 lc = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.86, 0.68), step(0.5, ch(floor(pm / 9.0) + 8.0)) * smoothstep(1950.0, 1990.0, uYear));
        totalEmissiveRadiance += lc * cityLight * glow * hood * 0.9;
        // Street lamps along the main roads.
        if (city.b < 0.995 && uYear >= way && uYear > 1880.0) totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * cityLight * mix(step(0.8, ch(floor(pm / 25.0) + 1.7)) * 0.6, 0.08, smoothstep(0.3, 1.0, length(fwidth(pm / 25.0))));`,
      );
  };
  mat.customProgramCacheKey = () => 'tokyo-fabric-carpet';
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

