/**
 * The city fabric's shaders, generated from the city's FabricStyle: the
 * building types' shapes (storey height, roof pitch, eaves, hip, mansard
 * cap, chimneys) and their paint (roof materials by period, the wall
 * finishes with their windows and night lights). Each finish is a GLSL
 * snippet; the parametric `facade` covers brick, stone, clapboard, stucco,
 * timber, concrete and glass walls with shopfronts, stoops, cornices,
 * balconies, fire escapes and bay windows.
 */
import type { Facade, FabricStyle, FabricType, RoofMat, WallSpec } from './fabric-style';

/** A GLSL float literal. */
export const f = (x: number): string => {
  if (!Number.isFinite(x)) return x > 0 ? '1e5' : '-1e5';
  const s = String(x);
  return /[.e]/.test(s) ? s : `${s}.0`;
};
/** '#rrggbb' -> sRGB(vec3(...)) */
const hex = (h: string): string => {
  const n = parseInt(h.replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(Math.round((v / 255) * 1000) / 1000));
  return `sRGB(vec3(${c.join(', ')}))`;
};

/** Does the style need chimney geometry? */
export const styleHasChimneys = (s: FabricStyle): boolean => s.types.some((t) => (t.chimney?.share ?? 0) > 0);
const styleHasDeep = (s: FabricStyle): boolean => s.types.some((t) => (t.roof.deep ?? 0) > 0);

/** One if-chain over the types: `if (t < 0.5) {...} else if (t < 1.5) {...} else {...}`. */
function chain(types: FabricType[], v: string, body: (t: FabricType, i: number) => string): string {
  return types
    .map((t, i) => {
      const b = body(t, i);
      if (i === types.length - 1) return types.length === 1 ? `{ ${b} }` : `{ ${b} }`;
      return `if (${v} < ${f(i + 0.5)}) { ${b} }`;
    })
    .join(' else ');
}

// ---------------------------------------------------------------- vertex
function vertShape(s: FabricStyle): string {
  const T = s.types;
  const shape = T.map((t, i) => {
    const r = t.roof;
    const pitch = r.pitchFrom != null ? `step(${f(r.pitchFrom)}, seed) * ${f(r.pitch)}` : f(r.pitch);
    const hip = r.hip ? (r.hipFrom != null ? (r.hip === 1 ? `step(${f(r.hipFrom)}, seed)` : `step(${f(r.hipFrom)}, seed) * ${f(r.hip)}`) : f(r.hip)) : '0.0';
    const v = `vec4(${f(t.floor)}, ${pitch}, ${f(r.eaves ?? 0)}, ${hip})`;
    return i === T.length - 1 ? `  return ${v};` : `  if (t < ${f(i + 0.5)}) return ${v};`;
  }).join('\n');
  const form = T.map((t, i) => {
    const v = `vec4(${f(t.plinth ?? 0)}, ${f(t.height ?? 0)}, ${f(t.roof.cap ?? 1e5)}, ${t.roof.mansard ? '1.0' : '0.0'})`;
    return i === T.length - 1 ? `  return ${v};` : `  if (t < ${f(i + 0.5)}) return ${v};`;
  }).join('\n');
  const deep = styleHasDeep(s)
    ? `float fabDeep(float t) {\n${T.map((t, i) => (i === T.length - 1 ? `  return ${f(t.roof.deep ?? 0)};` : `  if (t < ${f(i + 0.5)}) return ${f(t.roof.deep ?? 0)};`)).join('\n')}\n}\n`
    : '';
  const chim = styleHasChimneys(s)
    ? `float fabChim(float t) {\n${T.map((t, i) => (i === T.length - 1 ? `  return ${f(t.chimney?.share ?? 0)};` : `  if (t < ${f(i + 0.5)}) return ${f(t.chimney?.share ?? 0)};`)).join('\n')}\n}\n`
    : '';
  return `
// floor height (m), roof pitch (rise / run), eave overhang (m), hip (0 gable .. 1 full hip)
vec4 fabShape(float t, float seed) {
${shape}
}
// added wall height (m), fixed wall height (m, 0: none), roof height cap (m), mansard (flat top when capped)
vec4 fabForm(float t) {
${form}
}
${chim}${deep}`;
}

/**
 * `hills`: the city has ground (CityConfig.ground) - each lot then carries aG
 * (its base above y = 0 and how far its footing reaches below that, both in
 * scene units, from fabric-gl.ts) and stands on it, its walls carried down
 * to the lowest ground under its footprint as a stone foundation. Flat
 * cities compile without it.
 */
export function vertexHead(s: FabricStyle, hills = false): string {
  const chim = styleHasChimneys(s);
  const deep = styleHasDeep(s);
  return /* glsl */ `
uniform float uYear;
uniform vec4 uFocus;${hills ? '\nattribute vec2 aG;' : ''}
attribute vec4 aLot;
attribute vec2 aDim;
attribute vec4 aS0; attribute vec4 aS1;
attribute vec4 aE0; attribute vec4 aE1;
attribute vec4 aP0; attribute vec4 aP1;
varying vec4 vF;   // u (m), v (m), kind (0 wall, 1 roof, 2 gable end, 3 chimney), front face (1; roofs: 2 flat top, 3 hip end)
varying vec4 vB;   // type, floors, seed, gen start
varying vec3 vH;   // wall height (m), floor height (m), face width (m)
${vertShape(s)}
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
  vec4 fm = fabForm(type);
  float rise = smoothstep(s, s + 1.6, uYear);
  float sink = burn > 0.5 ? 1.0 - smoothstep(e - 0.03, e, uYear) : 1.0 - smoothstep(e - 0.9, e, uYear);
  float g = min(rise, sink) * fade;

  float W = aDim.x * 10.0, D = max(aDim.y * 10.0, 0.5);
  // The roof is built in its own frame (ridge along x), turned to run front to back when deep.
  ${deep ? `bool deep = fract(seed * 29.3) < fabDeep(type);
  float Wr = deep ? D : W, Dr = deep ? W : D;` : 'float Wr = W, Dr = D;'}
  float H = floors * sh.x + fm.x;
  if (fm.y > 0.0) H = fm.y;
  float pitch = sh.y, ov = sh.z, hip = sh.w;
  float roofH = min(pitch * Dr * 0.5, fm.z);
  // A mansard keeps its pitch under the cap and leaves a flat top this far either side of the ridge line.
  float top = fm.w > 0.5 && pitch > 0.0 ? max(Dr * 0.5 - roofH / pitch, 0.0) : 0.0;
  float hipRun = hip * (Dr * 0.5 - top);
  vec3 q = position;
  float code = q.y;
  float sx = sign(q.x), sz = sign(q.z);
  vec3 L;
  float kind = 0.0;
  float face = normal.z > 0.5 ? 1.0 : 0.0;
  float lift = H + roofH + 0.5;${hills ? `
  // The footing: down to the lowest ground under the lot (metres below its base).
  float foot = aG.y * 10.0;
  lift += foot;` : ''}
  bool cap = false;${chim ? `
  bool chimHas = fract(seed * 53.7) < fabChim(type) && W > 2.5;
  if (chimHas) lift += 1.2;` : ''}
  if (code < 1.1) {
    L = vec3(q.x * W, code * H, q.z * D);${hills ? `
    if (code < 0.5) L.y = -foot;` : ''}
  } else if (code < 1.3) {
    L = hip > 0.0 ? vec3(sx * (Wr * 0.5 + ov), H - ov * pitch, sz * (Dr * 0.5 + ov)) : vec3(q.x * Wr, H, q.z * Dr);
    kind = hip > 0.0 ? 1.0 : 2.0;
  } else if (code < 1.75) {
    float ox = hip > 0.0 ? ov : ov * 0.5;
    L = vec3(sx * (Wr * 0.5 + ox), H - ov * pitch, sz * (Dr * 0.5 + ov));
    kind = 1.0;
  } else if (code < 2.25) {
    float rx = hip > 0.0 ? max(Wr * 0.5 - hipRun, 0.0) : Wr * 0.5 + ov * 0.5;
    L = vec3(sx * rx, H + roofH, sz * top);
    kind = 1.0;
  } else if (code < 2.75) {
    float rx = hip > 0.0 ? max(Wr * 0.5 - hipRun, 0.0) : Wr * 0.5;
    L = vec3(sx * rx, H + roofH, sz * top);
    kind = hip > 0.0 ? 1.0 : 2.0;
  } else if (code < 3.5) {
    // The flat top of a mansard (nothing when there is none).
    float rx = hip > 0.0 ? max(Wr * 0.5 - hipRun, 0.0) : Wr * 0.5 + ov * 0.5;
    L = vec3(sx * rx, H + roofH, sz * top);
    kind = 1.0;
    cap = true;
    face = 2.0;
  }${
    chim
      ? ` else {
    // A chimney stack near one gable end, on the ridge (or at the back of a flat roof).
    float side = fract(seed * 17.9) < 0.5 ? -1.0 : 1.0;
    vec3 c0 = vec3(side * max(Wr * 0.5 - 0.6, 0.0), 0.0, pitch > 0.0 ? 0.0 : -Dr * 0.3);
    L = c0 + vec3(q.x * 1.1, code < 4.5 ? H - 0.3 : H + roofH + 1.1, q.z * 0.6);
    if (!chimHas) L = vec3(0.0, -100.0, 0.0);
    kind = 3.0;
  }`
      : ''
  }
  vec3 n = normal;
  if (kind > 0.5 && kind < 1.5 && !cap) {
    if (abs(n.z) > 0.1) n = normalize(vec3(0.0, Dr * 0.5 + ov - top, sign(n.z) * (roofH + ov * pitch)));
    else n = normalize(vec3(sign(n.x) * (roofH + ov * pitch), hipRun + ov, 0.0));
    if (abs(normal.z) <= 0.1) face = 3.0;
  }
  // u along the face, v up; on roofs: along the ridge and down the slope.
  vec2 uv;
  if (cap) uv = L.xz;
  else if (kind > 0.5 && kind < 1.5) uv = abs(normal.z) > 0.1 ? vec2(L.x, length(vec2(L.z - sz * top, L.y - H - roofH))) : vec2(L.z, length(vec2(L.x, L.y - H - roofH)));
  else if (kind > 2.5) uv = vec2(q.x + q.z, code < 4.5 ? 0.0 : 1.0);
  vec3 na = normal;${deep ? `
  if (deep && code > 1.2) {
    L = vec3(-L.z, L.y, L.x);
    n = vec3(-n.z, n.y, n.x);
    na = vec3(-na.z, na.y, na.x);
    if (kind > 1.5 && kind < 2.5) face = na.z > 0.5 ? 1.0 : 0.0;
  }` : ''}
  if (kind < 0.5 || (kind > 1.5 && kind < 2.5)) uv = abs(na.z) > 0.5 ? vec2(L.x * na.z, L.y) : vec2(-L.z * na.x, L.y);
  float faceW = abs(na.z) > 0.5 ? W : D;
  vF = vec4(uv, kind, face);
  vB = vec4(type, floors, seed, s);
  vH = vec3(H, sh.x, faceW);
  // Rise out of the ground (and sink back into it).
  L.y -= lift * (1.0 - g);
  float c = cos(aLot.z), sn = sin(aLot.z);
  // Units: 10 m.
  L *= 0.1;
  P = vec3(aLot.x + L.x * c - L.z * sn, L.y${hills ? ' + aG.x' : ''}, aLot.y + L.x * sn + L.z * c);
  N = vec3(n.x * c - n.z * sn, n.y, n.x * sn + n.z * c);
}
`;
}

// ---------------------------------------------------------------- roofs
const ROOF: Record<RoofMat, string> = {
  flat: `col = sRGB(vec3(0.56, 0.56, 0.54) * (0.85 + 0.25 * h2));
      // Rooftop plant and water tanks: a few darker boxes, fading out with distance.
      float blot = step(0.9, fh2(floor(uv * 0.3) + seed * 17.0)) * (1.0 - smoothstep(0.3, 0.8, length(fwidth(uv * 0.3))));
      col *= 1.0 - 0.3 * blot;
      rough = 0.9;`,
  tar: `col = sRGB(vec3(0.3, 0.3, 0.31) * (0.85 + 0.25 * h2));
      // Water tanks and bulkheads.
      float blot = step(0.95, fh2(floor(uv * 0.45) + seed * 17.0)) * (1.0 - smoothstep(0.3, 0.8, length(fwidth(uv * 0.45))));
      col = mix(col, sRGB(vec3(0.42, 0.34, 0.27)), blot);
      rough = 0.95;`,
  metal: `col = h1 < 0.5 ? sRGB(vec3(0.6, 0.62, 0.62)) : sRGB(vec3(0.33, 0.42, 0.52));
      col *= 0.85 + 0.15 * stripes(uv.x, 0.2, 0.5);
      rough = 0.5;
      metal = 0.35;`,
  slate: `col = sRGB(vec3(0.22, 0.24, 0.28)) * (0.9 + 0.1 * course);
      rough = 0.6;`,
  copper: `col = sRGB(vec3(0.33, 0.5, 0.43)) * (0.85 + 0.15 * rib);
      rough = 0.55;
      metal = 0.2;`,
  shingle: `// Wooden shingle roofs, weathered grey-brown.
      col = sRGB(vec3(0.36, 0.31, 0.25) * (0.85 + 0.2 * h2)) * (0.8 + 0.2 * course);
      rough = 0.95;`,
  kawara: `col = sRGB(vec3(0.3, 0.31, 0.33)) * (0.9 + 0.2 * h2) * (0.72 + 0.28 * rib) * (0.9 + 0.1 * course);
      rough = 0.5;`,
  mixed: `// Cement tile, tin and slate.
      float k = h2;
      col = k < 0.3 ? sRGB(vec3(0.29, 0.3, 0.32)) : k < 0.45 ? sRGB(vec3(0.43, 0.44, 0.46)) : k < 0.6 ? sRGB(vec3(0.23, 0.29, 0.37)) : k < 0.72 ? sRGB(vec3(0.34, 0.22, 0.16)) : k < 0.8 ? sRGB(vec3(0.42, 0.15, 0.11)) : k < 0.88 ? sRGB(vec3(0.22, 0.31, 0.25)) : sRGB(vec3(0.12, 0.12, 0.13));
      col *= 0.85 + 0.15 * rib;
      rough = 0.6;`,
  'mixed-modern': `float k = h2;
      col = k < 0.5 ? sRGB(vec3(0.17, 0.17, 0.18)) : k < 0.75 ? sRGB(vec3(0.38, 0.38, 0.38)) : sRGB(vec3(0.3, 0.22, 0.17));
      col *= 0.85 + 0.15 * rib;
      rough = 0.6;`,
  zinc: `col = sRGB(vec3(0.43, 0.47, 0.51) * (0.9 + 0.15 * h2)) * (0.86 + 0.14 * stripes(uv.x, 0.55, 0.9));
      rough = 0.42;
      metal = 0.45;`,
  terracotta: `col = pal4(h2, sRGB(vec3(0.6, 0.3, 0.19)), sRGB(vec3(0.66, 0.37, 0.23)), sRGB(vec3(0.52, 0.26, 0.17)), sRGB(vec3(0.58, 0.33, 0.24)));
      col *= (0.7 + 0.3 * stripes(uv.x, 0.22, 0.5)) * (0.88 + 0.12 * stripes(uv.y, 0.35, 0.85));
      rough = 0.75;`,
  asphalt: `col = pal4(h2, sRGB(vec3(0.24, 0.24, 0.25)), sRGB(vec3(0.36, 0.3, 0.25)), sRGB(vec3(0.27, 0.31, 0.27)), sRGB(vec3(0.45, 0.43, 0.4)));
      col *= 0.85 + 0.15 * stripes(uv.y, 0.14, 0.8);
      rough = 0.95;`,
  sawtooth: `float gl = stripes(uv.y, 2.4, 0.62);
      col = mix(sRGB(vec3(0.14, 0.16, 0.18)), sRGB(vec3(0.5, 0.52, 0.52)), gl);
      rough = mix(0.2, 0.6, gl);
      metal = 0.3;`,
};

function roofBody(t: FabricType): string {
  const r = t.roof;
  let s = `{ ${ROOF[r.mat]} }`;
  if (r.late) s = `if (born >= ${f(r.late[0])}) { ${ROOF[r.late[1]]} } else ${s}`;
  if (r.early) s = `if (born < ${f(r.early[0])}) { ${ROOF[r.early[1]]} } else ${s}`;
  if (r.alt) s = `if (h1 > ${f(r.alt[0])}) { ${ROOF[r.alt[1]]} } else ${s}`;
  if (r.dormers) {
    const bay = f(typeof r.dormers === 'object' ? r.dormers.bay ?? 2.6 : 2.6);
    s += `
      if (vF.w < 1.5) {
        // Dormers: a window every bay, partway down the slope.
        float dx = abs(fract(uv.x / ${bay}) - 0.5) * ${bay};
        float dfar = 1.0 - smoothstep(0.25, 0.7, fwidth(uv.x / ${bay}));
        float dm = step(dx, 0.62) * step(0.55, uv.y) * step(uv.y, 2.15) * dfar;
        float dg = step(dx, 0.42) * step(0.75, uv.y) * step(uv.y, 1.95) * dfar;
        col = mix(col, sRGB(vec3(0.84, 0.82, 0.77)), dm);
        col = mix(col, sRGB(vec3(0.08, 0.1, 0.12)), dg);
        emit += warm * dg * step(0.5, fh2(vec2(floor(uv.x / ${bay}), seed))) * lights * 0.8;
      }`;
  }
  return s;
}

// ---------------------------------------------------------------- walls
function wallBody(t: FabricType): string {
  const w: WallSpec = t.wall;
  switch (w.finish) {
    case 'lattice-shop':
      return `// Dark lattice (kōshi) at the street, plaster above with mushiko slits; a pent eave between.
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
    if (kind > 1.5) col = plaster;`;
    case 'storehouse':
      return `// White plaster, a skirt of namako tiles, small shuttered windows.
    col = sRGB(vec3(0.86, 0.85, 0.8));
    if (v < 1.2) {
      vec2 dg = vec2(uv.x + v, uv.x - v) / 0.3;
      float lines = max(stripes(dg.x * 0.3, 0.3, 0.88), stripes(dg.y * 0.3, 0.3, 0.88));
      col = mix(sRGB(vec3(0.26, 0.27, 0.29)), sRGB(vec3(0.85)), 1.0 - lines);
    }
    w = fabWin(uv, vec2(vH.z, fH), vec2(0.8, 0.8), 1.4, id);
    col = mix(col, sRGB(vec3(0.07)), w * (1.0 - front * 0.0));
    rough = 0.92;`;
    case 'post-and-panel':
      return `// White plaster between dark posts, shōji below.
    col = sRGB(vec3(0.84, 0.82, 0.76));
    float post = 1.0 - stripes(uv.x, 1.82, 0.08);
    float beam = step(2.6, v) * step(v, 2.9);
    if (v < 2.6) {
      float pane = stripes(uv.x, 0.3, 0.06) * stripes(v, 0.35, 0.06);
      col = mix(sRGB(vec3(0.3, 0.24, 0.17)), sRGB(vec3(0.86, 0.82, 0.7)), pane);
      emit = warm * pane * lights * 0.55 * step(0.35, fh2(vec2(floor(uv.x / 1.82), seed)));
    }
    col = mix(col, sRGB(vec3(0.14, 0.1, 0.07)), max(post, beam));`;
    case 'compound-wall':
      return `// White plaster over a dark stone and tile base.
    col = v < 0.9 ? sRGB(vec3(0.3, 0.29, 0.28)) : sRGB(vec3(0.85, 0.84, 0.79));
    rough = 0.95;`;
    case 'temple':
      return `// Vermilion or dark wood, white panels above the beams.
    vec3 wood = h3 < 0.28 ? sRGB(vec3(0.58, 0.14, 0.07)) : sRGB(vec3(0.27, 0.16, 0.1));
    col = wood;
    float panel = stripes(uv.x, 1.8, 0.12);
    if (v > H * 0.62) col = mix(wood, sRGB(vec3(0.85, 0.83, 0.77)), panel);
    else if (front > 0.5) col = mix(col, sRGB(vec3(0.12, 0.07, 0.05)), stripes(uv.x, 0.15, 0.5) * 0.7);
    ${w.gate ? 'if (front > 0.5 && abs(uv.x) < 1.6 && v < 3.6) col = sRGB(vec3(0.03));' : ''}
    emit = warm * lights * 0.15 * step(v, H * 0.6);`;
    case 'board-row':
      return `// Weathered boards, a door and a window per household.
    col = sRGB(vec3(0.4, 0.33, 0.25) * (0.75 + 0.4 * h2)) * (0.85 + 0.15 * stripes(uv.x, 0.24, 0.1));
    w = fabWin(uv, vec2(2.7, fH), vec2(1.0, 1.8), 0.15, id);
    col = mix(col, sRGB(vec3(0.72, 0.68, 0.58)), w);
    emit = warm * w * step(0.45, fh2(id + seed)) * lights * 0.4;`;
    case 'wood-shop':
      return `// Boards below, mortar or boards above, glazed shopfront.
    vec3 board = sRGB(vec3(0.36, 0.28, 0.2) * (0.8 + 0.4 * h2));
    vec3 mortar = h1 < 0.5 ? sRGB(vec3(0.58, 0.56, 0.52)) : board;
    ${w.alt ? `// Fronts of mortar or green copper sheet.\n    if (born > ${f(w.alt[0])} && born < ${f(w.alt[1])} && front > 0.5) mortar = h1 < 0.3 ? sRGB(vec3(0.36, 0.5, 0.43)) : h1 < 0.7 ? sRGB(vec3(0.62, 0.6, 0.55)) : mortar;` : ''}
    col = v < fH ? board : mortar;
    if (v < fH && front > 0.5) {
      w = fabWin(uv, vec2(1.8, fH), vec2(1.6, 2.0), 0.1, id);
      col = mix(col, glass * 1.4, w);
      emit = warm * w * step(0.3, fh2(id + seed)) * lights * 0.7;
    } else {
      w = fabWin(uv, vec2(2.2, fH), vec2(1.4, 1.0), 0.9, id);
      col = mix(col, glass, w);
      emit = warm * w * step(0.55, fh2(id + seed)) * lights * 0.7;
    }`;
    case 'brick':
      return `// Red brick with mortar courses, white stone bands and window dressings.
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
    rough = 0.8;`;
    case 'stone':
    case 'office':
      return `// Dressed stone or tile, a grid or ribbons of windows.
    bool post = born > 1958.0;
    col = ${w.finish === 'stone' ? 'sRGB(vec3(0.72, 0.66, 0.55) * (0.9 + 0.15 * h2))' : 'pal4(h2, sRGB(vec3(0.62, 0.6, 0.56)), sRGB(vec3(0.5, 0.5, 0.5)), sRGB(vec3(0.7, 0.66, 0.58)), sRGB(vec3(0.42, 0.4, 0.38)))'};
    if (v < 4.0) col *= 0.75;
    w = post ? fabWin(uv, vec2(1.8, fH), vec2(1.7, 1.7), 0.9, id) : fabWin(uv, vec2(2.4, fH), vec2(1.2, 2.0), 1.0, id);
    col = mix(col, glass, w);
    emit = (post ? cool : warm) * w * step(0.42, fh2(id + seed)) * lights * 1.2;
    rough = post ? 0.6 : 0.8;`;
    case 'render-shop':
      return `// 1930s reinforced concrete: plain render, steel windows.
    col = pal4(h1, sRGB(vec3(0.66, 0.63, 0.57)), sRGB(vec3(0.55, 0.54, 0.51)), sRGB(vec3(0.7, 0.67, 0.6)), sRGB(vec3(0.5, 0.47, 0.42)));
    w = fabWin(uv, vec2(2.1, fH), vec2(1.4, 1.5), 0.9, id);
    col = mix(col, glass, w);
    if (v < fH && front > 0.5) {
      float shop = fabWin(uv, vec2(3.0, fH), vec2(2.6, 2.4), 0.2, id);
      col = mix(col, glass * 1.5, shop);
      emit += warm * shop * lights;
    }
    emit += warm * w * step(0.5, fh2(id + seed)) * lights;`;
    case 'house': {
      const m = !!w.modern;
      return `// Rendered walls in pale colours, aluminium windows.
    col = ${m ? 'pal4(h1, sRGB(vec3(0.86, 0.86, 0.84)), sRGB(vec3(0.3, 0.3, 0.32)), sRGB(vec3(0.72, 0.68, 0.6)), sRGB(vec3(0.6, 0.6, 0.6)))' : 'pal4(h1, sRGB(vec3(0.82, 0.78, 0.68)), sRGB(vec3(0.84, 0.84, 0.82)), sRGB(vec3(0.64, 0.64, 0.62)), sRGB(vec3(0.66, 0.58, 0.47)))'};
    w = fabWin(uv, vec2(${m ? '2.6' : '3.0'}, fH), vec2(${m ? '1.6' : '1.5'}, 1.1), 0.9, id);
    w *= step(0.3, fh2(id * 1.7 + seed));
    col = mix(col, glass, w);
    emit = warm * w * step(0.5, fh2(id + seed + 3.0)) * lights;`;
    }
    case 'midrise':
      return `// Flats with balcony bands, or offices with window strips; shops at street level.
    bool flats = h1 < ${f(w.flats ?? 0)};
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
    ${
      w.sign
        ? `if (front > 0.5 && v > fH && abs(uv.x - vH.z * 0.35) < 0.45 && v < H - 0.5) {
      // A vertical sign on the front, lit at night.
      vec3 sc = h3 < 0.33 ? vec3(1.0, 0.25, 0.2) : h3 < 0.66 ? vec3(0.3, 0.6, 1.0) : vec3(1.0, 0.85, 0.35);
      col = mix(col, sRGB(vec3(0.9)), 0.8);
      emit += sc * uNight * 1.8 * step(1955.0, uYear);
    }`
        : ''
    }`;
    case 'slab':
      return `// Cream slabs, a balcony on every flat on the front, stairs behind.
    col = sRGB(vec3(0.84, 0.82, 0.76) * (0.92 + 0.1 * h2));
    if (front > 0.5) {
      float parapet = step(fract(v / fH), 0.36);
      w = fabWin(uv, vec2(3.6, fH), vec2(3.2, fH * 0.58), fH * 0.38, id);
      col = mix(col * (1.0 - 0.12 * parapet), glass * 1.3, w);
    } else {
      w = fabWin(uv, vec2(3.6, fH), vec2(1.2, 1.0), 1.0, id);
      col = mix(col, glass, w);
    }
    emit = warm * w * step(0.4, fh2(id + seed)) * lights * 0.9;`;
    case 'factory':
      return `// Corrugated metal, a band of high windows.
    col = h1 < 0.5 ? sRGB(vec3(0.6, 0.6, 0.58)) : sRGB(vec3(0.42, 0.48, 0.55));
    col *= 0.85 + 0.15 * stripes(uv.x, 0.2, 0.5);
    float band = step(H - 2.2, v) * step(v, H - 0.8);
    col = mix(col, glass, band * 0.85);
    emit = cool * band * lights * 0.4 * step(0.5, h3);
    metal = 0.3;
    rough = 0.55;`;
    case 'facade':
      return facade(w);
  }
}

/** The parametric facade. */
function facade(w: Facade): string {
  const c = w.colors.length ? w.colors : ['#c8c0b0'];
  const pal = [0, 1, 2, 3].map((i) => hex(c[i % c.length]));
  const trim = hex(w.trim ?? '#e4ddcf');
  const win = w.window ?? {};
  const bay = f(win.bay ?? 2.6), ww = f(win.w ?? 1.1), wh = f(win.h ?? 1.6), sill = f(win.sill ?? 0.9), lit = f(win.lit ?? 0.5);
  const tex = w.texture ?? 'render';
  const T: Record<string, string> = {
    brick: `float mort = max(1.0 - stripes(v, 0.075, 0.16), 1.0 - stripes(uv.x + step(0.5, fract(v / 0.15)) * 0.11, 0.22, 0.08));
      col = mix(col, sRGB(vec3(0.6, 0.57, 0.52)), mort * 0.4);`,
    stone: `float joint = max(1.0 - stripes(v, 0.5, 0.05), (1.0 - stripes(uv.x + step(0.5, fract(v)) * 0.6, 1.2, 0.03)) * step(0.01, fract(v / 0.5)));
      col *= 1.0 - 0.18 * joint;`,
    clapboard: `col *= 0.8 + 0.2 * stripes(v, 0.2, 0.22);`,
    stucco: `col *= 0.95 + 0.07 * fh1(floor(v / 2.0) + h2 * 7.0);`,
    render: ``,
    concrete: `col *= 0.9 + 0.1 * (1.0 - stripes(v, fH, 0.06));`,
    timber: `float beam = max(1.0 - stripes(uv.x, 1.3, 0.1), max(1.0 - stripes(v, fH, 0.07), step(0.94, fract(v / (fH * 0.5)))));
      float tfr = fract(uv.x / 1.3), tfv = fract(v / fH);
      float brace = step(abs(tfr - tfv), 0.05) * step(0.5, fh1(floor(uv.x / 1.3) + seed));
      col = mix(col, sRGB(vec3(0.17, 0.11, 0.07)), max(beam, brace));`,
    glass: `col = mix(col * 0.55, sRGB(vec3(0.12, 0.15, 0.18)), 0.5);`,
  };
  const bal = w.balconies?.length ? w.balconies.map((k) => `fl == ${f(k)}`).join(' || ') : '';
  return `// A ${tex} facade.
    col = pal4(h1, ${pal.join(', ')});
    vec3 trim = ${trim};
    float fl = floor(v / fH), fv = fract(v / fH) * fH;
    ${T[tex] ?? ''}
    bool ground = ${w.ground && w.ground !== 'none' ? `front > 0.5 && fh1(seed * 5.3) < ${f(w.groundShare ?? 1)}` : 'false'};
    float bayW = ${w.bay ? `front > 0.5 && fh1(seed * 3.7) < ${f(w.bay)} && vH.z > 5.0 ? 1.0 : 0.0` : '0.0'};
    float bx = uv.x - vH.z * 0.22 * (fh1(seed * 9.1) < 0.5 ? -1.0 : 1.0);
    bool inBay = bayW > 0.5 && abs(bx) < 1.55;
    vec2 wuv = inBay ? vec2(bx + 0.5, v) : uv;
    w = fabWin(wuv, vec2(${tex === 'glass' ? bay : `inBay ? 1.0 : ${bay}`}, fH), vec2(${tex === 'glass' ? ww : `inBay ? 0.8 : ${ww}`}, ${wh}), ${sill}, id);
    float frame = fabWin(wuv, vec2(${tex === 'glass' ? bay : `inBay ? 1.0 : ${bay}`}, fH), vec2((${tex === 'glass' ? ww : `inBay ? 0.8 : ${ww}`}) + 0.22, ${wh} + 0.22), ${sill} - 0.11, id);
    if (ground && v < fH) { w = 0.0; frame = 0.0; }
    ${tex === 'glass' ? 'frame = 0.0;' : ''}
    ${w.shutters ? `float shut = fabWin(wuv, vec2(${tex === 'glass' ? bay : `inBay ? 1.0 : ${bay}`}, fH), vec2(${ww} * 1.9, ${wh}), ${sill}, id) * (1.0 - frame) * (inBay ? 0.0 : 1.0); if (ground && v < fH) shut = 0.0; col = mix(col, ${hex(w.shutters)}, shut);` : ''}
    if (inBay) {
      // A bay window up the front: its angled sides shaded, its frame in trim.
      float edge = step(1.2, abs(bx));
      col = mix(col * 1.08, col * 0.8, edge);
      col = mix(col, trim, (1.0 - stripes(bx + 1.55, 3.1, 0.04)) * 0.9);
    }
    col = mix(col, trim, frame);
    // Glass with a little sky in it, and${tex === 'glass' ? ' mullions' : ' sash bars'}.
    vec3 pane = mix(sRGB(vec3(0.13, 0.16, 0.19)), sRGB(vec3(0.3, 0.35, 0.42)), 0.35 * fh2(id + seed * 3.0));
    float bars = ${tex === 'glass' ? '0.0' : `max(1.0 - stripes(wuv.x + (inBay ? 0.5 : ${bay} * 0.5), inBay ? 1.0 : ${bay}, 0.03), 1.0 - stripes(v - ${sill} - ${wh} * 0.5 + fH * 0.5, fH, 0.03)) * 0.8`};
    col = mix(col, mix(pane, trim, bars), w);
    emit = ${w.cool ? 'cool' : 'warm'} * w * (1.0 - bars) * step(${lit}, fh2(id + seed)) * lights * 0.7;
    if (ground && v < fH) {
      ${
        w.ground === 'shop'
          ? `// Shopfronts: big windows, a fascia above them, lit late.
      float shop = fabWin(uv, vec2(vH.z, fH), vec2(vH.z - 1.0, fH - 1.2), 0.2, id);
      col = mix(col * 0.8, glass * 1.6, shop);
      float fascia = step(fH - 0.95, v) * step(v, fH - 0.35) * step(abs(uv.x), vH.z * 0.5 - 0.3);
      col = mix(col, pal4(h3, sRGB(vec3(0.12, 0.2, 0.16)), sRGB(vec3(0.35, 0.08, 0.06)), sRGB(vec3(0.08, 0.1, 0.18)), trim), fascia);
      emit += warm * shop * lights * 1.4 * step(0.25, h3);`
          : w.ground === 'stoop'
            ? `// Raised floor over a basement: a stoop up to the door at one side.
      float dx = uv.x - (vH.z * 0.5 - 1.1) * (fh1(seed * 9.1) < 0.5 ? 1.0 : -1.0);
      float door = step(abs(dx), 0.55) * step(1.3, v) * step(v, 3.5);
      float stair = step(abs(dx), 0.75) * step(v, 1.3) * step(0.05, fract(v / 0.18));
      col = mix(col, col * 0.75, step(v, 1.2));
      float bw = fabWin(uv, vec2(${bay}, fH), vec2(${ww}, ${wh}), 1.6, id) * step(0.9, abs(dx));
      float base = fabWin(uv, vec2(${bay}, fH), vec2(${ww}, 0.6), 0.3, id) * step(1.0, abs(dx));
      col = mix(col, glass, max(bw, base));
      col = mix(col, sRGB(vec3(0.16, 0.1, 0.07)), door);
      col = mix(col, col * 1.15, stair);
      emit = warm * max(bw, base) * step(0.5, fh2(id + seed)) * lights;`
            : w.ground === 'door'
              ? `// A stone door frame with a black door in the middle, small windows either side.
      float dx = abs(uv.x);
      float frm = step(dx, 1.0) * step(v, 2.9);
      float door = step(dx, 0.7) * step(v, 2.55);
      float sw = fabWin(uv, vec2(${bay}, fH), vec2(${ww} * 0.8, 1.0), 1.3, id) * step(1.4, dx);
      col = mix(col, sRGB(vec3(0.72, 0.7, 0.66)), frm);
      col = mix(col, sRGB(vec3(0.05, 0.045, 0.045)), door);
      col = mix(col, glass, sw);
      emit = warm * sw * step(0.5, fh2(id + seed)) * lights;`
            : `// Rusticated stone, tall openings.
      col *= 0.82 + 0.18 * stripes(v, 0.45, 0.12);
      float arch = fabWin(uv, vec2(${bay}, fH), vec2(${ww} + 0.5, fH - 1.0), 0.2, id);
      col = mix(col, glass * 1.3, arch);
      emit = warm * arch * lights * 0.9 * step(0.35, fh2(id + seed));`
      }
    }
    ${w.bands ? 'col = mix(col, trim, step(fv, 0.16) * step(fH * 0.9, v) * (1.0 - w));' : ''}
    ${bal ? `if (front > 0.5 && (${bal})) {
      // A continuous iron balcony.
      float rail = step(fv, 1.0) * max(step(0.9, fv), stripes(uv.x, 0.14, 0.62) * 0.75);
      col = mix(col, sRGB(vec3(0.05, 0.05, 0.06)), rail * step(0.05, fv) + step(fv, 0.06) * 0.6);
    }` : ''}
    ${
      w.fireEscape
        ? `if (front > 0.5 && v > fH && v < H - 0.3 && fh1(seed * 7.1) < ${f(w.fireEscape)}) {
      // An iron fire escape: a platform and railing at every floor, a stair between.
      float zw = min(vH.z * 0.32, 3.2);
      float ax = uv.x - vH.z * 0.1;
      if (abs(ax) < zw) {
        float plat = step(fv, 0.1) + step(fv, 1.0) * max(step(0.92, fv), stripes(uv.x, 0.16, 0.7) * 0.6);
        float sx = mod(fl, 2.0) < 0.5 ? ax : -ax;
        float stair = step(abs((sx + zw) / (2.0 * zw) - fv / fH), 0.05);
        col = mix(col, sRGB(vec3(0.04, 0.04, 0.045)), clamp(plat + stair, 0.0, 1.0) * 0.9);
      }
    }`
        : ''
    }
    ${w.cornice ? `if (v > H - 0.85 && v < H + 0.01) col = mix(trim * 0.92, trim * 0.55, step(H - 0.3, v) + (1.0 - stripes(uv.x, 0.3, 0.5)) * step(v, H - 0.55) * 0.4);` : ''}
    ${w.quoins ? `if (abs(abs(uv.x) - vH.z * 0.5) < (step(0.5, fract(v / 0.7)) > 0.5 ? 0.55 : 0.35)) col = mix(col, trim, 0.85);` : ''}
    rough = ${tex === 'glass' ? '0.25' : tex === 'clapboard' || tex === 'timber' ? '0.8' : '0.85'};
    ${tex === 'glass' ? 'metal = 0.3;' : ''}`;
}

export function fragmentHead(s: FabricStyle): string {
  const T = s.types;
  const N = s.night ?? {};
  const el = N.electric ?? [1880, 1940], wm = N.white ?? [1930, 1980];
  const flat = T.map((t, i) => (t.roof.pitch === 0 ? i : -1)).filter((i) => i >= 0);
  const flatBelow = T.map((t, i) => (t.roof.pitch !== 0 && t.roof.flatBelow != null ? `(type > ${f(i - 0.5)} && type < ${f(i + 0.5)} && h1 < ${f(t.roof.flatBelow)})` : '')).filter(Boolean);
  const isFlat = [...flat.map((i) => `(type > ${f(i - 0.5)} && type < ${f(i + 0.5)})`), ...flatBelow].join(' || ') || 'false';
  const tar = T.map((t, i) => (t.roof.mat === 'tar' ? `(type > ${f(i - 0.5)} && type < ${f(i + 0.5)})` : '')).filter(Boolean);
  const flatPaint = tar.length ? `if (${tar.join(' || ')}) { ${ROOF.tar} } else { ${ROOF.flat} }` : ROOF.flat;
  const chim = styleHasChimneys(s);
  const chimCol = chim ? `vec3 fabChimCol(float t) { ${T.map((t, i) => (i === T.length - 1 ? `return ${hex(t.chimney?.color ?? '#6a4436')};` : `if (t < ${f(i + 0.5)}) return ${hex(t.chimney?.color ?? '#6a4436')};`)).join(' ')} }` : '';
  return /* glsl */ `
uniform float uNight;
uniform float uYear;
varying vec4 vF;
varying vec4 vB;
varying vec3 vH;

float fh1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float fh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 sRGB(vec3 c) { return pow(c, vec3(2.2)); }
vec3 pal4(float h, vec3 a, vec3 b, vec3 c, vec3 d) { return h < 0.25 ? a : h < 0.5 ? b : h < 0.75 ? c : d; }
${chimCol}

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
  float lights = uNight * mix(0.25, 1.0, smoothstep(${f(el[0])}, ${f(el[1])}, uYear));
  vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.8, 0.55), smoothstep(${f(wm[0])}, ${f(wm[1])}, uYear));
  vec3 cool = vec3(0.92, 0.95, 1.0);
  bool isFlat = ${isFlat};
${chim ? `  if (kind > 2.5) {\n    col = fabChimCol(type) * (uv.y > 0.92 ? 0.35 : 1.0);\n    rough = 0.9;\n    return;\n  }` : ''}

  if (kind > 0.5 && kind < 1.5) {
    // ---- roofs
    float rib = stripes(uv.x, 0.27, 0.55);
    float course = stripes(uv.y, 0.25, 0.85);
    if (isFlat) {
      ${flatPaint}
    } else ${chain(T, 'type', (t) => roofBody(t))}
    return;
  }

  // ---- walls (and gable ends)
  float v = uv.y;
  float lvl = floor(v / fH);
  vec2 id;
  float w;
  float lit = 0.0;
  vec3 glass = sRGB(vec3(0.09, 0.11, 0.13));
  ${chain(T, 'type', (t) => wallBody(t))}
  // Foundations, and the darker foot of every wall.
  col *= 0.7 + 0.3 * smoothstep(0.0, 2.5, v);
  if (v < 0.35) col = sRGB(vec3(0.25, 0.24, 0.23));
  // Below the ground floor on a slope: the stone footing, coursed, unlit.
  if (v < 0.0) {
    col = sRGB(vec3(0.36, 0.34, 0.31)) * (0.85 + 0.15 * stripes(v, 0.6, 0.9));
    emit = vec3(0.0);
  }
}
`;
}

/** A short stable key of the style's generated code, for three's program cache. */
export function shaderKey(s: FabricStyle, code: string): string {
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) h = Math.imul(h ^ code.charCodeAt(i), 16777619);
  return `${s.id}-${(h >>> 0).toString(36)}`;
}
