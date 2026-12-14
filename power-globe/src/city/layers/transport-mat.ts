import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Points,
  RGBADepthPacking,
  ShaderMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/**
 * The transport layer's materials. Every material shares the same few
 * uniforms (the year on show, the night), so following the year costs one
 * number per frame: tracks and viaducts are drawn along their length as the
 * year passes their opening (a fragment cut on each vertex's opening year and
 * its place along the line), piers rise, closed tram lines are lifted.
 */

export const U = {
  uYear: { value: 2024 },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uScale: { value: 500 },
  uMinPx: { value: 1.5 },
};

type Shader = WebGLProgramParametersWithUniforms;

const HASH = 'float tHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n';

/** A vertex's progress: < 0 if not built yet (or already removed). aYears = (opened, closed, fraction along). */
const GROW = `
  float tGrow(vec3 y) {
    float built = uYear - (y.x - 1.0 + y.z * 0.95);
    float gone = (y.y - 0.5 + y.z * 0.5) - uYear;
    return min(built, gone);
  }
`;

function inject(s: Shader, defs: { vert?: string; vbody?: string; frag?: string; fcolor?: string; fpost?: string; fdiscard?: string }): void {
  s.uniforms.uYear = U.uYear;
  s.uniforms.uNight = U.uNight;
  s.uniforms.uTime = U.uTime;
  const head = 'uniform float uYear;\nuniform float uNight;\nuniform float uTime;\n';
  s.vertexShader = head + (defs.vert ?? '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${defs.vbody ?? ''}`);
  let f = head + HASH + (defs.frag ?? '') + s.fragmentShader;
  if (defs.fdiscard) f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${defs.fdiscard}`);
  if (defs.fcolor) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${defs.fcolor}`);
  if (defs.fpost) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${defs.fpost}`);
  s.fragmentShader = f;
}

function depthFor(key: string, defs: Parameters<typeof inject>[1]): MeshDepthMaterial {
  const d = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  d.onBeforeCompile = (s) => inject(s, { vert: defs.vert, vbody: defs.vbody, frag: defs.frag, fdiscard: defs.fdiscard });
  d.customProgramCacheKey = () => `tokyo-transport-depth-${key}`;
  return d;
}

/**
 * Tracks, decks, runways: one merged geometry, drawn by kind (aKind) with a
 * pattern from aUV (x along the line in units, y across it in units from the
 * centre - or the height on a wall).
 */
export function trackMaterials(): { mat: MeshStandardMaterial; depth: MeshDepthMaterial } {
  const defs = {
    vert: `attribute vec2 aUV;\nattribute float aKind;\nattribute vec3 aYears;\nvarying vec2 vUV;\nvarying float vKind;\nvarying float vGrow;\n${GROW}`,
    vbody: 'vUV = aUV; vKind = aKind; vGrow = tGrow(aYears);',
    frag: 'varying vec2 vUV;\nvarying float vKind;\nvarying float vGrow;\n',
    fdiscard: 'if (vGrow < 0.0) discard;',
  };
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (s) =>
    inject(s, {
      ...defs,
      fcolor: `
        float tk = floor(vKind + 0.5);
        float tu = vUV.x;
        float tv = vUV.y;
        float fu = max(fwidth(tu), 1e-4);
        float fv = max(fwidth(tv), 1e-4);
        float tn = tHash(floor(vec2(tu, tv) * 9.0));
        vec3 tc = vec3(0.5);
        float tRough = 0.9;
        float tMetal = 0.0;
        if (tk < 0.5 || abs(tk - 5.0) < 0.5 || abs(tk - 1.0) < 0.5) {
          // Ballast (narrow gauge), slab track (standard gauge), a street with tram rails.
          bool slab = tk > 4.5;
          bool street = abs(tk - 1.0) < 0.5;
          float centre = slab ? 0.215 : (street ? 0.17 : 0.2);
          float gauge = slab ? 0.0718 : (street ? 0.0686 : 0.0534);
          float dv = abs(abs(tv) - centre);
          vec3 bed = mix(vec3(0.2, 0.18, 0.16), vec3(0.25, 0.24, 0.23), step(1960.0, uYear));
          if (slab) bed = vec3(0.33, 0.33, 0.32);
          if (street) bed = mix(vec3(0.36, 0.33, 0.29), vec3(0.17, 0.17, 0.175), step(1930.0, uYear));
          tc = bed * (0.86 + 0.28 * tn);
          if (!street) {
            float sp = 0.065;
            float sf = fract(tu / sp);
            float sl = 1.0 - smoothstep(0.42, 0.42 + fu / sp, sf);
            sl = mix(sl, 0.42, clamp(fu / sp * 1.5 - 0.5, 0.0, 1.0));
            vec3 slc = mix(vec3(0.13, 0.09, 0.07), vec3(0.4, 0.39, 0.37), step(1962.0, uYear));
            if (slab) slc = vec3(0.42, 0.42, 0.4);
            tc = mix(tc, slc, (1.0 - step(0.125, dv)) * sl);
          }
          float rd = abs(dv - gauge);
          float rail = clamp(1.0 - rd / max(fv, 0.0045), 0.0, 1.0) * min(1.0, 0.01 / fv);
          tc = mix(tc, vec3(0.6, 0.58, 0.55), rail);
          tRough = mix(0.95, 0.3, rail);
          tMetal = rail * 0.8;
        } else if (abs(tk - 2.0) < 0.5) {
          // Expressway carriageway: asphalt, a dashed lane line, edge lines.
          tc = vec3(0.085, 0.087, 0.09) * (0.9 + 0.2 * tn);
          float av = abs(tv);
          float lw = 0.012 + fv * 0.5;
          float edge = 1.0 - smoothstep(lw, lw + fv, abs(av - 0.39));
          float dash = (1.0 - smoothstep(lw, lw + fv, av)) * step(fract(tu / 2.0), 0.4);
          float paint = max(edge, dash) * min(1.0, 0.03 / fv);
          tc = mix(tc, vec3(0.75, 0.75, 0.72), paint);
          tRough = 0.85;
        } else if (abs(tk - 6.0) < 0.5) {
          // Runway: concrete, a dashed white centre line.
          tc = vec3(0.3, 0.3, 0.29) * (0.92 + 0.16 * tn);
          float c = (1.0 - smoothstep(0.045, 0.045 + fv, abs(tv))) * step(fract(tu / 6.0), 0.5) * min(1.0, 0.09 / fv);
          tc = mix(tc, vec3(0.85), c);
        } else if (abs(tk - 8.0) < 0.5) {
          // Meiji brick viaduct: red brick with arches.
          tc = vec3(0.42, 0.19, 0.12) * (0.85 + 0.3 * tn);
          float ax = fract(tu / 1.2) - 0.5;
          float top = 0.42 + sqrt(max(0.0, 0.14 - ax * ax)) * 0.85;
          float arch = step(abs(ax), 0.37) * step(tv, top);
          tc = mix(tc, vec3(0.05, 0.045, 0.04), arch);
        } else {
          // Concrete (3), plain ballast (4), monorail beam (7).
          tc = abs(tk - 4.0) < 0.5 ? vec3(0.2, 0.185, 0.17) : vec3(0.4, 0.39, 0.37);
          if (abs(tk - 7.0) < 0.5) tc = vec3(0.5, 0.49, 0.47);
          tc *= 0.9 + 0.18 * tn;
        }
        diffuseColor.rgb = tc;
      `,
      fpost: '',
    });
  // Roughness and metalness by the kind's pattern: patch after their chunks.
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = tMetal;');
  };
  mat.customProgramCacheKey = () => 'tokyo-transport-track';
  return { mat, depth: depthFor('track', defs) };
}

/** Piers (instanced): rise from the ground as the line reaches them. aPier = (opened, closed, fraction along). */
export function pierMaterials(): { mat: MeshStandardMaterial; depth: MeshDepthMaterial } {
  const defs = {
    vert: `attribute vec3 aPier;\n${GROW}`,
    vbody: 'float pg = clamp(tGrow(aPier) / 0.08, 0.0, 1.0); transformed.y *= pg;',
  };
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  mat.onBeforeCompile = (s) => inject(s, defs);
  mat.customProgramCacheKey = () => 'tokyo-transport-pier';
  return { mat, depth: depthFor('pier', defs) };
}

/**
 * Rail cars (instanced): the livery is drawn from per-car attributes -
 * aBody, aStripe colours and aParams (style, windows per car, glow, -) -
 * over a unit car (x -0.5..0.5 along, y 0..1 up, z -0.5..0.5 across).
 * Styles: 0 painted, 1 stainless with stripes, 2 0-series shinkansen,
 * 3 N700, 4 two-tone (upper body, lower stripe), 5 varnished wood, 6 painted with a band.
 */
export function carMaterial(nose: boolean): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 });
  mat.onBeforeCompile = (s) => {
    inject(s, {
      vert: 'attribute vec3 aBody;\nattribute vec3 aStripe;\nattribute vec4 aParams;\nvarying vec3 vBody;\nvarying vec3 vStripe;\nvarying vec4 vParams;\nvarying vec3 vLoc;\nvarying vec3 vON;\n',
      vbody: 'vBody = aBody; vStripe = aStripe; vParams = aParams; vLoc = position; vON = normal;',
      frag: 'varying vec3 vBody;\nvarying vec3 vStripe;\nvarying vec4 vParams;\nvarying vec3 vLoc;\nvarying vec3 vON;\n',
      fcolor: `
        float st = floor(vParams.x + 0.5);
        float y = vLoc.y;
        float side = step(0.55, abs(vON.z));
        float endF = step(0.55, abs(vON.x));
        float roof = step(0.6, vON.y) * step(0.86, y);
        vec3 c = vBody;
        float cRough = 0.42;
        float cMetal = 0.05;
        if (st == 1.0) {
          c = vec3(0.6, 0.61, 0.63);
          float band = step(0.38, y) * step(y, 0.47) + step(0.84, y) * step(y, 0.88);
          c = mix(c, vStripe, band);
          cRough = mix(0.3, 0.45, band); cMetal = mix(0.75, 0.1, band);
        } else if (st == 2.0) {
          c = vec3(0.92, 0.91, 0.87);
          float band = step(0.47, y) * step(y, 0.82) + step(0.2, y) * step(y, 0.3);
          c = mix(c, vStripe, band);
        } else if (st == 3.0) {
          c = vec3(0.94, 0.94, 0.93);
          float band = step(0.36, y) * step(y, 0.42) + step(0.44, y) * step(y, 0.455);
          c = mix(c, vStripe, band);
          cRough = 0.3;
        } else if (st == 4.0) {
          c = mix(vStripe, vBody, step(0.44, y));
        } else if (st == 5.0) {
          c = vBody * (0.9 + 0.12 * step(0.5, fract((vLoc.x + 0.5) * vParams.y * 2.0)));
          cRough = 0.6;
        } else if (st == 6.0) {
          c = mix(vBody, vStripe, step(0.36, y) * step(y, 0.46));
        }
        if (roof > 0.5) c = (st == 1.0 || st == 2.0 || st == 3.0) ? c * 0.85 : vec3(0.3, 0.3, 0.31);
        // Windows: a band along each side; a cab window at each end.
        float wx = fract((vLoc.x + 0.5) * vParams.y);
        float win = side * step(0.52, y) * step(y, 0.8) * step(0.14, wx) * step(wx, 0.86) * step(abs(vLoc.x), 0.465);
        float cab = endF * step(0.52, y) * step(y, 0.82) * step(abs(vLoc.z), 0.38);
        #ifdef NOSE
          win *= step(vLoc.x, 0.0);
          cab = step(0.12, vLoc.x) * step(vLoc.x, 0.3) * step(0.62, y) * step(0.3, vON.y);
        #endif
        float glass = max(win, cab);
        c = mix(c, vec3(0.04, 0.05, 0.06), glass);
        if (y < 0.13) c = vec3(0.07, 0.07, 0.075);
        diffuseColor.rgb = c;
      `,
      fpost: `
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * win * uNight * 1.4;
        totalEmissiveRadiance += vec3(0.55, 0.8, 1.0) * vParams.z * (0.6 + 0.4 * sin(uTime * 5.0));
      `,
    });
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(cRough, 0.12, glass);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = cMetal;');
    if (nose) s.fragmentShader = '#define NOSE\n' + s.fragmentShader;
  };
  mat.customProgramCacheKey = () => `tokyo-transport-car-${nose ? 'nose' : 'body'}`;
  return mat;
}

/** Vertex-coloured models (locomotives, ships, planes); aLit parts glow at night. */
export function litMaterial(key: string): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  mat.onBeforeCompile = (s) =>
    inject(s, {
      vert: 'attribute float aLit;\nvarying float vLit;\n',
      vbody: 'vLit = aLit;',
      frag: 'varying float vLit;\n',
      fpost: 'totalEmissiveRadiance += vec3(1.0, 0.8, 0.55) * vLit * uNight * 1.6;',
    });
  mat.customProgramCacheKey = () => `tokyo-transport-lit-${key}`;
  return mat;
}

/** Smoke and steam puffs (instanced, per-puff opacity aAlpha). */
export function smokeMaterial(): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (s) =>
    inject(s, {
      vert: 'attribute float aAlpha;\nvarying float vAlpha;\n',
      vbody: 'vAlpha = aAlpha;',
      frag: 'varying float vAlpha;\n',
      fcolor: 'diffuseColor.a *= vAlpha;',
    });
  mat.customProgramCacheKey = () => 'tokyo-transport-smoke';
  return mat;
}

/**
 * Night lights as points: headlights and tail lights, lit train windows,
 * ships' deck lights, aircraft lights, lamps along the expressways. A point
 * keeps a minimum size on screen so the city's arteries read from afar.
 * aOpen = (from year, to year); aSize in units (0 hides it).
 */
export class Lights {
  readonly points: Points;
  readonly pos: Float32Array;
  readonly col: Float32Array;
  readonly size: Float32Array;
  readonly open: Float32Array;
  private n = 0;
  private fixed = 0;

  constructor(readonly capacity: number) {
    const g = new BufferGeometry();
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.open = new Float32Array(capacity * 2);
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new Float32BufferAttribute(this.size, 1));
    g.setAttribute('aOpen', new Float32BufferAttribute(this.open, 2));
    const mat = new ShaderMaterial({
      uniforms: { uYear: U.uYear, uNight: U.uNight, uScale: U.uScale, uMinPx: U.uMinPx },
      vertexShader: `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec3 color;
        attribute float aSize;
        attribute vec2 aOpen;
        uniform float uYear;
        uniform float uScale;
        uniform float uMinPx;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float on = step(aOpen.x, uYear) * step(uYear, aOpen.y) * step(0.001, aSize);
          float px = aSize * uScale / max(1.0, -mv.z);
          vFade = clamp(px / uMinPx, 0.25, 1.0);
          gl_PointSize = on * clamp(px, uMinPx, 48.0);
          vColor = color;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float uNight;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          #include <logdepthbuf_fragment>
          vec2 c = gl_PointCoord - 0.5;
          float a = exp(-dot(c, c) * 16.0) * uNight * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** A fixed light (built in init), shown between the years. */
  addFixed(x: number, y: number, z: number, r: number, g: number, b: number, size: number, from: number, to = 1e4): void {
    if (this.fixed >= this.capacity) return;
    const i = this.fixed++;
    this.put(i, x, y, z, r, g, b, size);
    this.open[i * 2] = from;
    this.open[i * 2 + 1] = to;
    this.n = this.fixed;
  }

  /** Start a frame's moving lights (after the fixed ones). */
  begin(): void {
    this.n = this.fixed;
  }

  add(x: number, y: number, z: number, r: number, g: number, b: number, size: number): void {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    this.put(i, x, y, z, r, g, b, size);
    this.open[i * 2] = -1e4;
    this.open[i * 2 + 1] = 1e4;
  }

  end(): void {
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    for (const k of ['position', 'color', 'aSize', 'aOpen']) {
      const a = g.getAttribute(k) as Float32BufferAttribute;
      a.needsUpdate = true;
    }
  }

  private put(i: number, x: number, y: number, z: number, r: number, g: number, b: number, size: number): void {
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.col[i * 3] = r;
    this.col[i * 3 + 1] = g;
    this.col[i * 3 + 2] = b;
    this.size[i] = size;
  }
}
