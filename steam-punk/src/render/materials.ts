import { Color, DoubleSide, ShaderMaterial, Vector3, Vector4, type Texture } from 'three';

import { PAL } from '../palette';
import { COLS, NWORDS, SLOTS, TEX_ROWS } from './signs';

/** Uniforms every city material shares; the camera rig updates them once per frame. */
export const cityUniforms = {
  uCam: { value: new Vector3() },
  uPlayer: { value: new Vector3() },
  uClip: { value: 40 },
  uSee: { value: 7 },
  uTime: { value: 0 },
  uFog: { value: new Color(PAL.night.haze) },
  uCap: { value: new Color(PAL.cap) },
  /** 1 = rainy neon night (the look), 0 = the old daytime city. */
  uNight: { value: 1 },
  /** How wet the streets are (puddles, ripples, reflections). */
  uWet: { value: 1 },
  /** Light pools from lamps, signs and cars (lighting.ts): a top-down texture and the rect it covers. */
  uLight: { value: null as Texture | null },
  uLightRect: { value: new Vector4(0, 0, 1, 1) },
  /** Reflections of those lights in wet ground (same rect). */
  uGlint: { value: null as Texture | null },
  /** Lightning: 0 most of the time, a flicker up to 1 when it strikes. */
  uFlash: { value: 0 },
  /** Japanese sign lettering (signs.ts). */
  uSigns: { value: null as Texture | null },
};

const FOG = /* glsl */ `
  float dist = length(vWorld - uCam);
  c = mix(c, uFog, smoothstep(uCam.y * 1.6, uCam.y * 3.4, dist) * 0.85);
`;

/** Night helpers: the light-pool lookup and rain ripples. */
const NIGHT = /* glsl */ `
  uniform float uNight;
  uniform float uWet;
  uniform sampler2D uLight;
  uniform sampler2D uGlint;
  uniform vec4 uLightRect;
  uniform float uFlash;
  // Moonlit dark, and a cold flood of it when lightning strikes.
  #define NIGHT_AMB (vec3(0.125, 0.125, 0.19) + uFlash * vec3(0.6, 0.65, 0.9))
  vec3 lightAt(vec2 xz) {
    vec2 uv = (xz - uLightRect.xy) * uLightRect.zw; uv.y = 1.0 - uv.y; // the light camera looks down with north at the top
    vec2 e = smoothstep(0.0, 0.05, uv) * smoothstep(1.0, 0.95, uv);
    return texture2D(uLight, uv).rgb * e.x * e.y;
  }
  vec3 glintAt(vec2 xz) {
    vec2 uv = (xz - uLightRect.xy) * uLightRect.zw; uv.y = 1.0 - uv.y; // the light camera looks down with north at the top
    vec2 e = smoothstep(0.0, 0.05, uv) * smoothstep(1.0, 0.95, uv);
    return texture2D(uGlint, uv).rgb * e.x * e.y;
  }
  // Rain rings: each cell drops one ring at a time, at its own spot and moment, that spreads and fades.
  float ripples(vec2 p, float t) {
    vec2 i0 = floor(p);
    float s = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i0 + vec2(float(x), float(y));
      float ph = fract(t * 0.85 + hash(c * 1.37 + 4.1));
      vec2 o = c + 0.15 + 0.7 * vec2(hash(c + 7.3 + floor(t * 0.85 + hash(c * 1.37 + 4.1))), hash(c + 1.9));
      float d = length(p - o);
      float ring = 1.0 - smoothstep(0.0, 0.06 + 0.05 * ph, abs(d - ph * 1.05));
      s += ring * (1.0 - ph) * (1.0 - ph);
    }
    return s;
  }
`;

const HASH = /* glsl */ `
  // Integer-stable hash (no sin): the same window always gets the same answer on every pixel.
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // Grid lines of a given width that fade out before they alias.
  float gridLine(vec2 p, float w) {
    vec2 fw = max(fwidth(p), vec2(1e-4));
    vec2 g = abs(fract(p - 0.5) - 0.5);
    vec2 l = 1.0 - smoothstep(vec2(w), vec2(w) + fw, g);
    float fade = 1.0 - smoothstep(0.15, 0.4, max(fw.x, fw.y));
    return max(l.x, l.y) * fade;
  }
`;

/**
 * Buildings, decks, trees, props and signs. The one trick that makes a top-down city playable:
 * anything above uClip is cut away (the inside shows as a flat cap via back faces), and anything
 * between the camera and the player is dithered out in a cylinder, so the little character is never
 * hidden. Windows, shopfronts, sign boards, video screens and signals are all drawn procedurally from
 * aFac - no textures at all.
 */
export function solidMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: cityUniforms,
    vertexColors: true,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aFac;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec4 vFac;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormal = normal;
        vColor = color;
        vFac = aFac;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCam;
      uniform vec3 uPlayer;
      uniform float uClip;
      uniform float uSee;
      uniform float uTime;
      uniform vec3 uFog;
      uniform vec3 uCap;
      uniform sampler2D uSigns;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec4 vFac;
      ${HASH}
      ${NIGHT}

      // One character of a sign word from the lettering atlas: x = sharp tube, y = soft halo.
      // word: row, ci: character, q: 0..1 inside the cell (y up). Outside the word: nothing.
      // The sign atlas: ${SLOTS} words side by side per row, ${COLS} cells each; word = offer * 3 + k.
      float wordLen(float word) {
        vec2 uv = vec2((mod(word, ${SLOTS}.0) * ${COLS}.0 + 0.5) / ${SLOTS * COLS}.0, 1.0 - (floor(word / ${SLOTS}.0) + 0.5) / ${TEX_ROWS}.0);
        return floor(textureLod(uSigns, uv, 0.0).b * 255.0 / 25.0 + 0.5);
      }
      vec2 glyph(float word, float ci, vec2 q) {
        if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec2(0.0);
        return texture2D(uSigns, vec2((mod(word, ${SLOTS}.0) * ${COLS}.0 + ci + q.x) / ${SLOTS * COLS}.0, 1.0 - (floor(word / ${SLOTS}.0) + 1.0 - q.y) / ${TEX_ROWS}.0)).rg;
      }
      // A building's word: its offer (-1: none, pick any) and which of the offer's three words.
      float offerWord(float offer, float k, float r) { return offer < -0.5 ? floor(r * ${NWORDS}.0) : offer * 3.0 + k; }

      // Real sign-board colours: white, red, yellow, blue, green, black, orange, pink, cyan.
      vec3 signCol(float k) {
        return k < 0.2 ? vec3(0.95, 0.94, 0.9) : k < 0.33 ? vec3(0.85, 0.12, 0.15) : k < 0.44 ? vec3(0.95, 0.76, 0.12)
          : k < 0.54 ? vec3(0.1, 0.36, 0.7) : k < 0.62 ? vec3(0.16, 0.55, 0.32) : k < 0.76 ? vec3(0.07, 0.07, 0.08)
          : k < 0.84 ? vec3(0.93, 0.42, 0.1) : k < 0.92 ? vec3(0.9, 0.2, 0.5) : vec3(0.15, 0.65, 0.85);
      }
      vec3 neonCol(float k) {
        return k < 0.18 ? vec3(1.0, 0.25, 0.68) : k < 0.36 ? vec3(0.2, 0.9, 1.0) : k < 0.52 ? vec3(1.0, 0.88, 0.25)
          : k < 0.68 ? vec3(0.36, 1.0, 0.42) : k < 0.84 ? vec3(1.0, 0.5, 0.16) : vec3(0.68, 0.42, 1.0);
      }
      // Bright, saturated advertising colours for screens and billboards.
      vec3 adCol(float k) {
        return k < 0.14 ? vec3(1.0, 0.2, 0.35) : k < 0.28 ? vec3(0.1, 0.55, 1.0) : k < 0.42 ? vec3(1.0, 0.85, 0.2)
          : k < 0.56 ? vec3(0.95, 0.95, 0.97) : k < 0.7 ? vec3(0.1, 0.85, 0.6) : k < 0.84 ? vec3(0.85, 0.3, 1.0) : vec3(1.0, 0.55, 0.2);
      }

      // Blocky "lettering": on/off cells inside a rectangle, row by row.
      float glyphs(vec2 p, float seed) {
        vec2 cell = floor(p);
        vec2 f = fract(p);
        float on = step(0.42, hash(cell + seed * 17.0));
        return on * step(0.12, f.x) * step(f.x, 0.88) * step(0.1, f.y) * step(f.y, 0.9);
      }

      // Procedural advertising: product shots, music video stripes, a face, big type, a ticker.
      vec3 adImage(vec2 uv, float asp, float t, float sq) {
        float slot = floor(t / 7.0), ph = fract(t / 7.0);
        float m = hash(vec2(slot, sq));
        vec2 p = vec2(uv.x * asp, uv.y);
        vec3 a = adCol(hash(vec2(slot, sq + 1.0))), b = adCol(hash(vec2(slot + 3.0, sq + 2.0)));
        vec3 c;
        if (m < 0.25) {
          c = mix(a, b * 0.6, uv.y + 0.15 * sin(t * 1.3 + uv.x * 4.0));
          float d = length(p - vec2(asp * (0.25 + 0.5 * ph), 0.55));
          c = mix(c, vec3(1.0, 0.98, 0.92), smoothstep(0.3, 0.26, d) * 0.9);
          c = mix(c, vec3(1.0), glyphs(vec2(p.x * 6.0, (uv.y - 0.12) * 6.0), slot) * step(uv.y, 0.28) * step(0.14, uv.y));
        } else if (m < 0.5) {
          float s = floor((p.x + p.y * 0.7 + t * 0.9) * 2.5);
          c = adCol(hash(vec2(s, slot)));
          c *= 0.75 + 0.25 * sin(t * 6.0 + s);
        } else if (m < 0.72) {
          // A close-up face: skin, hair, two eyes, lips; slow zoom.
          float z = 1.0 + ph * 0.25;
          vec2 q = (p - vec2(asp * 0.5, 0.5)) / z;
          c = mix(b * 0.5, a * 0.8, uv.y);
          float face = smoothstep(0.42, 0.4, length(q * vec2(1.0, 0.8)));
          c = mix(c, vec3(0.93, 0.76, 0.63), face);
          float hair = smoothstep(0.47, 0.45, length(q * vec2(0.95, 0.85))) * step(0.22, q.y + 0.25 * step(0.36, abs(q.x)));
          c = mix(c, vec3(0.08, 0.06, 0.06), hair);
          float eye = smoothstep(0.05, 0.04, length(vec2(abs(q.x) - 0.13, q.y - 0.06)));
          c = mix(c, vec3(0.1), eye * step(0.05, fract(t * 0.3)));
          c = mix(c, vec3(0.8, 0.2, 0.3), smoothstep(0.03, 0.02, length(vec2(q.x * 0.5, q.y + 0.17))));
        } else {
          // Big type on a flat colour, sliding in.
          c = a;
          float off = (1.0 - min(1.0, ph * 4.0)) * asp;
          vec3 tc = dot(a, vec3(0.33)) > 0.6 ? vec3(0.08) : vec3(1.0);
          c = mix(c, tc, glyphs(vec2((p.x - off) * 2.2, (uv.y - 0.3) * 2.2), slot + 5.0) * step(0.3, uv.y) * step(uv.y, 0.75));
        }
        // News ticker along the bottom.
        if (uv.y < 0.11) {
          c = vec3(0.05, 0.05, 0.1);
          c = mix(c, vec3(1.0, 0.95, 0.6), glyphs(vec2((p.x + t * 0.5) * 9.0, uv.y * 9.0), sq));
        }
        if (ph < 0.012) c = vec3(1.0);
        return c;
      }

      float rect(vec2 q, vec2 c, vec2 h) { vec2 d = abs(q - c) - h; return step(max(d.x, d.y), 0.0); }

      // The floor plan under a building, seen through the cutaway. p: metres along / across the long
      // wall, kind: INTERIOR.*. Rooms are a jittered grid with partitions and door gaps, each room
      // furnished by its kind: shelves of goods, desk clusters, tatami and low tables, beds, counters.
      vec3 floorPlan(vec2 p, float kind, float sq, vec3 base, bool section) {
        float rw = kind < 0.5 ? 5.0 : kind < 1.5 ? 3.8 : kind < 2.5 ? 8.5 : kind < 3.5 ? 9.0 : kind < 4.5 ? 16.0 : 7.0;
        rw *= 0.85 + 0.3 * hash(vec2(sq, 21.0));
        vec2 rs = vec2(rw, rw * (0.7 + 0.4 * hash(vec2(sq, 22.0))));
        vec2 rp = p / rs;
        vec2 ri = floor(rp);
        vec2 q = fract(rp) * rs;
        vec2 e = min(q, rs - q);
        float rk = hash(ri + sq * 1.7);
        vec3 c = base;
        bool tatami = kind > 0.5 && kind < 1.5 && rk < 0.45;
        if (section) {
          // Cut through a tower: a concrete slab, hatched like a drawing, rooms only.
          float hp = (p.x + p.y) / 1.2;
          c = uCap * (0.92 + 0.14 * vnoise(p * 0.4));
          c = mix(c, c * 0.75, 1.0 - smoothstep(0.07, 0.07 + fwidth(hp) * 1.5, abs(fract(hp) - 0.5)));
        } else if (tatami) {
          c = vec3(0.8, 0.76, 0.52) * (0.95 + 0.08 * hash(floor(q / vec2(1.8, 0.9)) + ri));
          c *= 1.0 - 0.3 * gridLine(q / vec2(1.8, 0.9), 0.025);
        } else if (base.r > base.b + 0.12) {
          float pl = floor(q.y / 0.2);
          c *= 0.9 + 0.14 * hash(vec2(pl, floor(q.x / 1.5 + hash(vec2(pl, ri.x)) * 3.0)));
          c *= 1.0 - 0.12 * gridLine(vec2(0.0, q.y / 0.2), 0.04);
        } else {
          c *= 0.96 + 0.06 * hash(floor(p / 0.6));
          c *= 1.0 - 0.08 * gridLine(p / 0.6, 0.035);
        }
        // Furniture: f is its footprint, sh its shadow (offset, so things read as standing up).
        float f = 0.0, sh = 0.0;
        vec3 fc = vec3(0.92, 0.9, 0.86);
        vec2 so = vec2(0.14, -0.14);
        float inner = step(0.75, e.x) * step(0.75, e.y);
        if ((kind > 1.5 && kind < 2.5) || (kind > 3.5 && kind < 4.5 && rk < 0.5)) {
          // Shop floor: gondola shelves of goods in rows, a counter in some rooms.
          float row = fract((q.y - 0.9) / 1.9);
          float rowS = fract((q.y - so.y - 0.9) / 1.9);
          f = step(row, 0.34) * step(1.0, e.x) * step(1.0, e.y);
          sh = step(rowS, 0.34) * step(1.0, e.x - so.x) * step(1.0, e.y);
          vec3 goods = signCol(hash(floor(vec2(q.x / 0.45, q.y / 1.9)) + ri * 7.0));
          fc = mix(vec3(0.94), goods, step(0.08, row) * step(row, 0.26) * 0.75);
          if (rk > 0.7) { float k = rect(q, vec2(rs.x * 0.5, 0.75), vec2(min(2.2, rs.x * 0.3), 0.3)); f = max(f, k); if (k > 0.5) fc = vec3(0.55, 0.4, 0.3); }
        } else if (kind > 3.5 && kind < 4.5) {
          // Station concourse: rows of ticket gates.
          vec2 gq = vec2(fract(q.x / 1.3), q.y - rs.y * 0.5);
          f = step(gq.x, 0.25) * step(abs(gq.y), 0.6) * inner;
          sh = step(fract((q.x - so.x) / 1.3), 0.25) * step(abs(gq.y - so.y), 0.6) * inner;
          fc = vec3(0.75, 0.78, 0.82);
        } else if ((kind > 2.5 && kind < 3.5) || (kind < 0.5 && rk > 0.6)) {
          // Office: clusters of desks with chairs and screens.
          vec2 cell = vec2(3.4, 2.6);
          vec2 cq = mod(q - 0.9, cell);
          vec2 cqs = mod(q - so - 0.9, cell);
          float inside = step(0.9, e.x) * step(0.9, e.y);
          f = rect(cq, vec2(1.5, 1.0), vec2(1.3, 0.62)) * inside;
          sh = rect(cqs, vec2(1.5, 1.0), vec2(1.3, 0.62)) * inside;
          fc = vec3(0.93, 0.92, 0.88);
          float chair = (step(length(cq - vec2(0.9, 2.0)), 0.28) + step(length(cq - vec2(2.1, 2.0)), 0.28)) * inside;
          if (chair > 0.5) { f = 1.0; fc = vec3(0.18, 0.2, 0.24); }
          float scr = rect(cq, vec2(0.9, 0.55), vec2(0.3, 0.05)) + rect(cq, vec2(2.1, 0.55), vec2(0.3, 0.05));
          if (scr * inside > 0.5) fc = vec3(0.1, 0.12, 0.16);
        } else if (kind > 4.5) {
          // Shrine hall: an altar against the far wall.
          f = rect(q, vec2(rs.x * 0.5, rs.y - 1.1), vec2(rs.x * 0.3, 0.45));
          sh = rect(q - so, vec2(rs.x * 0.5, rs.y - 1.1), vec2(rs.x * 0.3, 0.45));
          fc = vec3(0.55, 0.2, 0.14);
        } else {
          // Homes: a low table on tatami, a bed, or a kitchen counter along one wall and a table.
          if (tatami) {
            f = rect(q, rs * 0.5, vec2(0.6, 0.45)); sh = rect(q - so, rs * 0.5, vec2(0.6, 0.45)); fc = vec3(0.42, 0.28, 0.18);
          } else if (rk < 0.75) {
            vec2 bc = vec2(1.6, 1.3);
            f = rect(q, bc, vec2(1.0, 0.72)); sh = rect(q - so, bc, vec2(1.0, 0.72));
            fc = rect(q, bc + vec2(-0.7, 0.0), vec2(0.25, 0.6)) > 0.5 ? vec3(0.97) : signCol(hash(ri + 3.0)) * 0.5 + 0.45;
          } else {
            f = rect(q, vec2(rs.x * 0.5, 0.45), vec2(rs.x * 0.4, 0.32)); sh = rect(q - so, vec2(rs.x * 0.5, 0.45), vec2(rs.x * 0.4, 0.32));
            fc = vec3(0.86, 0.86, 0.84);
            float t = rect(q, rs * vec2(0.5, 0.62), vec2(0.7, 0.5));
            if (t > 0.5) { f = 1.0; fc = vec3(0.6, 0.44, 0.3); }
          }
        }
        if (section) { f = 0.0; sh = 0.0; }
        c *= 0.82 + 0.18 * smoothstep(0.1, 0.7, min(e.x, e.y));
        c = mix(c, c * 0.62, sh * (1.0 - f));
        c = mix(c, fc, f);
        // Partitions: 0.12 m walls on the room edges with a door gap in the middle of each side, a pale
        // wall top with a dark line either side so they read as standing walls.
        vec2 mid = abs(q - rs * 0.5);
        float wx = step(e.x, 0.09) * step(0.5, mid.y), wy = step(e.y, 0.09) * step(0.5, mid.x);
        float edge = max(step(e.x, 0.16) * step(0.5, mid.y), step(e.y, 0.16) * step(0.5, mid.x));
        c = mix(c, c * 0.45, edge);
        c = mix(c, vec3(0.86, 0.84, 0.8), max(wx, wy));
        return c * 1.04;
      }


      void main() {
        if (vWorld.y > uClip) discard;

        // See-through: whatever hides the ground within uSee metres of the player, on the camera's side
        // of them, turns to a faint dithered ghost above knee height, so the player shows through it
        // while it still reads as a whole building (no cut-open rooms). Its insides are never drawn.
        if (vWorld.y > 2.5 && vWorld.z > uPlayer.z - 3.0) {
          vec3 rd = vWorld - uCam;
          vec2 gp = uCam.xz + rd.xz * (uCam.y / max(0.001, -rd.y));
          float d = length(gp - uPlayer.xz);
          if (d < uSee) {
            if (!gl_FrontFacing) discard;
            vec2 f = floor(gl_FragCoord.xy);
            vec2 a = floor(f * 0.5);
            float b4 = fract(dot(a, vec2(0.5, a.y * 0.75))) * 0.25 + fract(dot(f, vec2(0.5, f.y * 0.75)));
            if (b4 >= mix(0.2, 1.0, smoothstep(uSee * 0.65, uSee, d))) discard;
          }
        }

        if (!gl_FrontFacing) {
          // Inside faces, seen through the cutaway or the clipped top. Walls read as a filled building:
          // plaster rooms with floor slabs where the cut is near the player, a hatched concrete section
          // where a tower is clipped above us, the parapet's inner face on the roof.
          float bt = floor(vFac.w + 0.01);
          bool isWall = bt < 0.5 || (bt > 3.5 && bt < 5.5) || (bt > 10.5 && bt < 11.5) || (bt > 8.5 && bt < 9.5 && vFac.z > 5.0);
          float bh = mod(vFac.z, 1000.0), bv = vFac.y, bu = vFac.x;
          // A wall's inside shows only as the parapet's inner face on the roof (or a cut tower top):
          // never rooms through a gap, which read as an empty shell.
          if (isWall && !(bv > bh + 0.05) && !(bh > uClip + 0.2)) discard;
          vec3 c;
          if (!isWall) c = vColor * 0.8; // a cut tree crown, sign or rooftop box: reads as its own top
          else if (bv > bh + 0.05) c = vColor * 0.7;
          else if (bh > uClip + 0.2 && !(vWorld.z > uPlayer.z - 3.0 && length(uCam.xz + (vWorld.xz - uCam.xz) * (uCam.y / max(0.001, uCam.y - vWorld.y)) - uPlayer.xz) < uSee * 1.25)) {
            vec3 rd = vWorld - uCam;
            vec3 P = uCam + rd * ((uCam.y - uClip) / max(0.001, uCam.y - vWorld.y));
            float hp = (P.x + P.z) / 1.1;
            float hatch = 1.0 - smoothstep(0.06, 0.06 + fwidth(hp) * 1.5, abs(fract(hp) - 0.5));
            c = uCap * (0.9 + 0.16 * vnoise(P.xz * 0.4));
            c = mix(c, c * 0.72, hatch);
          } else {
            float fy = fract(bv / 3.4);
            c = mix(vec3(0.9, 0.88, 0.84), vColor, 0.25);
            float wx = fract(bu / 2.6);
            if (bv > 3.0 && fy > 0.3 && fy < 0.82 && wx > 0.22 && wx < 0.78) c = vec3(0.72, 0.8, 0.86);
            c *= 0.8 + 0.2 * fy;
            if (fy > 0.92) c = vec3(0.46, 0.45, 0.43);
            if (fy < 0.05) c *= 0.7;
          }
          // Night: rooms inside are lamp-lit and warm; the clipped concrete is in the dark.
          bool cut = isWall && bh > uClip + 0.2 && !(bv > bh + 0.05);
          c = mix(c, cut ? c * NIGHT_AMB * 1.3 : c * vec3(0.72, 0.62, 0.55), uNight);
          ${FOG}
          gl_FragColor = vec4(c, 1.0);
          return;
        }

        // Interpolation can turn 3.0 into 2.9999: nudge before splitting type and seed (seed < 0.98).
        float type = floor(vFac.w + 0.01);
        float seed = fract(vFac.w + 0.01);
        float sq = floor(seed * 97.0);
        vec3 N = normalize(vNormal);
        float light = 0.62 + 0.38 * max(dot(N, normalize(vec3(-0.35, 0.8, 0.5))), 0.0);
        vec3 c = vColor;
        // At night: 1 where a surface makes its own light (a lit window, a shop inside), and how wet it is.
        float selfLit = 0.0, wet = 0.0;
        bool hdr = false;

        if (type > 11.5 && type < 12.5) {
          float kind = mod(vFac.z, 10.0), bh = floor(vFac.z / 10.0 + 0.01);
          vec2 lp = vFac.xy;
          // Not where the player's cutaway opens the ground floor: there you see the real rooms.
          bool section = bh > uClip + 0.2 && length(vWorld.xz - uPlayer.xz) > uSee * 1.1;
          if (section) {
            // A tower clipped above us: show its plan at the clip height (a section), not 50 m down the
            // shaft. Shift the plan point to where the view ray crosses uClip; local axes from derivatives.
            vec3 rd = vWorld - uCam;
            vec3 P = uCam + rd * ((uCam.y - uClip) / max(0.001, uCam.y - vWorld.y));
            vec2 wx = dFdx(vWorld.xz), wy = dFdy(vWorld.xz);
            float det = wx.x * wy.y - wx.y * wy.x;
            if (abs(det) > 1e-9) {
              mat2 Jl = mat2(dFdx(vFac.xy), dFdy(vFac.xy));
              mat2 Jw = mat2(wx, wy);
              lp += (Jl * inverse(Jw)) * (P.xz - vWorld.xz);
            }
          }
          c = floorPlan(lp, kind, sq, vColor, section);
          selfLit = 0.0;
        } else if (type > 15.5) {
          // A tree crown at night: leaf grain, a cool sky sheen on top, warm lamp light from below.
          float leaf = 0.8 + 0.35 * vnoise(vWorld.xz * 2.1 + vWorld.y * 1.3 + seed * 17.0);
          vec3 L = lightAt(vWorld.xz);
          c = vColor * leaf * (NIGHT_AMB * 1.9 + vec3(0.05, 0.06, 0.1) * max(0.0, N.y) + L * (0.55 + 0.35 * (1.0 - N.y)));
          hdr = true;
        } else if (type > 14.5) {
          // A neon word sign: dark backing, a border tube, the word in glowing characters.
          // Rounded: interpolation hands 12 over as 11.9999 on some pixels, which picked another word.
          float word = mod(floor(vFac.z + 0.5), 128.0);
          bool vert = mod(vFac.z, 256.0) > 127.5;
          bool pict = vFac.z > 255.5;
          vec3 nc = neonCol(seed);
          float n = pict ? 1.0 : wordLen(word);
          vec2 uv = vFac.xy;
          float along = vert ? 1.0 - uv.y : uv.x, across = vert ? uv.x : uv.y;
          float asp = vert ? 1.0 : n;
          // Characters sit in a row of n cells with a margin all round.
          float m = 0.12;
          float a = (along - m / asp) / (1.0 - 2.0 * m / asp) * n;
          float ci = floor(a);
          vec2 q = vert ? vec2((across - m) / (1.0 - 2.0 * m), 1.0 - fract(a)) : vec2(fract(a), (across - m) / (1.0 - 2.0 * m));
          vec2 gl = ci >= 0.0 && ci < n ? glyph(word, ci, q) : vec2(0.0);
          vec2 e = min(uv, 1.0 - uv) * (vert ? vec2(1.0, 1.0) : vec2(n, 1.0));
          float border = smoothstep(0.035, 0.015, abs(min(e.x, e.y) - 0.045));
          float fl = mix(0.25, 1.0, step(0.04, hash(vec2(seed * 91.0, floor(uTime * 7.0)))));
          float pulse = 0.9 + 0.1 * sin(uTime * 2.3 + seed * 40.0);
          vec3 border2 = neonCol(fract(seed * 7.13));
          c = vec3(0.025, 0.02, 0.04) + nc * (gl.x * 3.2 + gl.y * 0.9) * fl * pulse + border2 * border * 2.4 * pulse;
          hdr = true;
        } else if (type > 13.5) {
          // A neon tube along a roof edge or a sign cap: flat HDR colour, slow pulse, the odd dead stretch.
          float alive = step(0.08, hash(vec2(floor(vFac.x * 0.25), sq)));
          c = vColor * (2.6 + 0.5 * sin(uTime * 1.7 + seed * 30.0)) * mix(0.15, 1.0, alive);
          hdr = true;
        } else if (type > 12.5) {
          // Steam: a dithered, rolling plume.
          float n = vnoise(vWorld.xz * 1.4 + vec2(uTime * 0.5, -uTime * 0.8)) * 0.55 + vnoise(vec2(vWorld.y * 1.6 - uTime * 1.9, seed * 40.0)) * 0.45;
          vec2 f = floor(gl_FragCoord.xy);
          float bayer = mod(f.x + f.y * 2.0, 4.0) / 4.0 + mod(f.y, 2.0) * 0.125;
          if (n < 0.3 + bayer * 0.4) discard;
          c = vColor * (0.82 + 0.25 * n);
          // Night: steam glows with whatever light is under it.
          c = mix(c, c * (NIGHT_AMB * 0.9 + lightAt(vWorld.xz) * 0.9) + vec3(0.03, 0.02, 0.05), uNight);
          hdr = true;
        } else if (type < 0.5 || (type > 3.5 && type < 5.5) || (type > 10.5 && type < 11.5)) {
          // Walls. 0: generic (sparse windows on side walls), 4: curtain wall glass, 5: a street frontage
          // with shopfronts and a sign band, 11: a small house.
          // aFac.z is the building height, +1000 on a wall that faces a street, + 2000 x (offer + 1).
          float u = vFac.x, v = vFac.y, h = mod(vFac.z, 1000.0);
          float offer = floor(vFac.z / 2000.0 + 0.0001) - 1.0;
          bool glass = type > 3.5 && type < 4.5;
          bool shop = type > 4.5 && type < 5.5;
          bool front = shop || mod(vFac.z, 2000.0) > 999.0;
          bool house = type > 10.5;
          float style = hash(vec2(sq, 11.0));
          float fh = glass ? 3.8 : house ? 2.8 : shop ? 3.5 : (style < 0.5 ? 3.0 : 3.4);
          float gf = shop ? 4.0 : house ? 0.0 : 3.4;
          // Tile grain and grime near the street.
          c *= 0.965 + 0.05 * hash(floor(vec2(u * 1.5, v * 1.5)) + sq);
          c *= mix(0.86, 1.0, smoothstep(0.0, 5.0, v));
          if (shop && v < gf) {
            float bayW = 3.2 + 2.4 * hash(vec2(sq, 3.0));
            float bay = floor(u / bayW), fx = fract(u / bayW);
            float k = hash(vec2(bay, sq * 7.0 + 3.0));
            if (v < 0.18) c = vec3(0.32, 0.32, 0.33);
            else if (v < 2.85) {
              if (fx > 0.04 && fx < 0.96) {
                if (k < 0.14) {
                  // Roller shutter.
                  c = vec3(0.6, 0.61, 0.6) * (0.85 + 0.15 * step(0.5, fract(v * 7.0)));
                } else {
                  // Lit shop interior seen through the glass: shelves and goods.
                  vec3 inside = mix(vec3(1.0, 0.9, 0.72), vec3(0.88, 0.94, 1.0), hash(vec2(bay, sq)));
                  float goods = hash(floor(vec2(u * 2.2, v * 2.5)) + bay * 3.1);
                  inside *= 0.78 + 0.35 * goods;
                  inside = mix(inside, signCol(hash(vec2(bay + 9.0, sq))), 0.25 * step(0.7, goods));
                  c = inside * (fx < 0.08 || fx > 0.92 ? 0.35 : 1.05);
                  selfLit = 1.0;
                }
              } else c = vec3(0.25, 0.26, 0.28);
            } else if (v > 2.95 && v < 3.85) {
              // Sign band: one illuminated board per shop, with blocky lettering.
              vec3 bc = signCol(k);
              float lum = dot(bc, vec3(0.33));
              vec3 tc = lum > 0.6 ? signCol(hash(vec2(bay, 41.0)) * 0.6 + 0.2) : vec3(0.98, 0.97, 0.92);
              // What the shop sells, centred on its bay: the building's main word on most bays.
              float r3 = hash(vec2(bay, sq + 0.3));
              float word = offerWord(offer, r3 < 0.55 ? 0.0 : r3 < 0.8 ? 1.0 : 2.0, r3);
              float n = wordLen(word), cw = min(0.62, (bayW - 0.4) / n);
              float lx = fx * bayW - (bayW - n * cw) * 0.5;
              vec2 gl = glyph(word, floor(lx / cw), vec2(fract(lx / cw), (v - 3.4) / (cw * 1.05) + 0.5));
              float g = lx > 0.0 && lx < n * cw ? gl.x : 0.0;
              c = mix(bc, tc, g) * 1.12;
              selfLit = 1.0;
              if (k > 0.7) {
                // A neon one.
                vec3 nc = neonCol(hash(vec2(bay, 5.0)));
                float fl = step(0.05, hash(vec2(bay + sq, floor(uTime * 8.0))));
                c = vec3(0.04, 0.03, 0.06) + nc * (3.0 * g + 0.8 * (lx > 0.0 && lx < n * cw ? gl.y : 0.0)) * (0.9 + 0.1 * sin(uTime * 4.0 + k * 30.0)) * mix(0.3, 1.0, fl);
                hdr = true;
              }
              light = 1.0;
            }
          } else if (!glass && v < gf) {
            // Ground floor of a side or back wall: a plinth, the odd door and small window.
            if (v < 0.35) c *= 0.8;
            float fx = fract(u / 4.0);
            float k = hash(vec2(floor(u / 4.0), sq + 2.0));
            if (k > 0.72 && fx > 0.3 && fx < 0.7 && v > 0.9 && v < 2.2) c = vec3(0.24, 0.28, 0.32);
          } else if (v < h - 0.7) {
            vec3 c0 = c;
            float vv = v - gf;
            float fy = fract(vv / fh);
            float floorI = floor(vv / fh);
            vec3 sky = mix(vec3(0.2, 0.24, 0.29), vec3(0.47, 0.54, 0.6), clamp(v / 60.0 + fy * 0.25, 0.0, 1.0));
            bool win = false;
            // The window inside its bay and floor: x0..x1, y0..y1 (0..1), for frames, blinds and units.
            float bayW = 2.6, x0 = 0.2, x1 = 0.8, y0 = 0.3, y1 = 0.82;
            if (glass) { bayW = 1.5; x0 = 0.05; x1 = 1.0; y0 = 0.13; y1 = 1.0; }
            else if (house) { bayW = 2.3; x0 = 0.28; x1 = 0.74; y0 = 0.32; y1 = 0.8; }
            else if (style < 0.4 || !front) { }
            else if (style < 0.7) { bayW = 3.6; x0 = 0.05; x1 = 1.0; y0 = 0.36; y1 = 0.92; }
            else { bayW = 1.8; x0 = 0.06; x1 = 1.0; y0 = 0.32; y1 = 0.9; }
            float bay = floor(u / bayW), fx = fract(u / bayW);
            vec2 wq = vec2((fx - x0) / (x1 - x0), (fy - y0) / (y1 - y0));
            bool inWin = wq.x > 0.0 && wq.x < 1.0 && wq.y > 0.0 && wq.y < 1.0;
            if (glass) {
              win = inWin;
              c = mix(c * 0.85, sky * 0.9 + c * 0.25, step(0.13, fy));
              if (!win) c = c * 0.7;
              c *= 0.92 + 0.12 * hash(vec2(bay, floorI) + sq);
            } else if (house) {
              win = inWin && hash(vec2(bay, floorI + sq)) > 0.4;
            } else if (style < 0.4 || !front) {
              // Punched windows, apartments. Side walls get many blank bays.
              win = inWin && hash(vec2(bay, sq + 5.0)) > (front ? 0.12 : 0.55);
            } else if (style < 0.7) {
              // Balconies: a parapet band, dark sliding windows behind, partition walls.
              if (fy < 0.34) c = c * 1.06 + 0.02;
              else if (inWin) win = true;
              if (fy < 0.36 && fy > 0.3) c *= 0.75;
            } else {
              // Office ribbon windows with mullions.
              win = inWin;
              if (!front && hash(vec2(floor(u / 9.0), sq)) < 0.45) win = false;
            }
            // Night facade detail: rain streaks down the concrete, a ledge at every floor slab catching
            // the street light, drain pipes, air-conditioner units under some windows.
            if (!glass) {
              c *= mix(1.0, 0.82 + 0.18 * vnoise(vec2(u * 2.3, v * 0.12 + sq)), uNight);
              if (fy < 0.06 && !house) c = mix(c, c * 1.7 + vec3(0.02, 0.015, 0.03), uNight);
              if (fy > 0.06 && fy < 0.09 && !house) c *= mix(1.0, 0.55, uNight);
              float pipe = hash(vec2(bay, sq + 13.0));
              if (pipe < 0.12 && abs(fx - 0.04) < 0.025) c = mix(c, vec3(0.16, 0.15, 0.17), uNight);
              if (!win && !house && front && hash(vec2(bay, floorI + sq * 3.0)) < 0.3 && fy > 0.1 && fy < y0 - 0.02 && fx > 0.52 && fx < 0.86) {
                vec2 aq = vec2((fx - 0.52) / 0.34, (fy - 0.1) / (y0 - 0.12));
                vec3 unit = vec3(0.55, 0.56, 0.58) * (0.85 + 0.15 * aq.y);
                float fan = length((aq - vec2(0.36, 0.5)) * vec2(1.0, 0.75));
                if (fan < 0.28) unit *= 0.45 + 0.3 * step(0.5, fract(atan(aq.y - 0.5, aq.x - 0.36) * 1.3 + uTime * 2.0));
                c = mix(c, unit * 0.5, uNight);
              }
            }
            if (win && !glass) c = sky;
            if (win) {
              float lit = hash(vec2(bay + sq * 53.0, floorI));
              // Offices mostly go dark at night; homes and hotels light up.
              float th = mix(0.84, glass || style > 0.7 ? 0.74 : 0.58, uNight);
              if (lit > th) {
                // Warm homes, cold offices, the odd pink or violet room, a TV's blue flicker.
                float r = hash(vec2(lit, 3.0));
                vec3 room = (style > 0.7 || glass) ? vec3(0.78, 0.9, 1.0) : r < 0.55 ? vec3(1.0, 0.72, 0.42) : r < 0.78 ? vec3(1.0, 0.86, 0.62) : r < 0.9 ? vec3(1.0, 0.5, 0.75) : vec3(0.65, 0.55, 1.0);
                if (hash(vec2(lit, 7.0)) < 0.1 * uNight) room = vec3(0.35, 0.55, 1.0) * (0.75 + 0.25 * step(0.3, hash(vec2(lit, floor(uTime * 6.0)))));
                // Lamp at the top of the room, darker toward the sill.
                room *= 0.55 + 0.45 * smoothstep(0.0, 1.0, wq.y);
                float cover = hash(vec2(lit, 11.0));
                if (!glass && cover < 0.3) room *= 0.6 + 0.4 * step(0.45, fract(wq.y * 9.0));
                else if (!glass && cover < 0.55) room *= mix(0.35, 1.0, step(0.28, wq.x) * step(wq.x, 0.72));
                c = room * mix(1.0, glass || style > 0.7 ? 0.6 : 0.85, uNight);
                selfLit = 1.0;
              } else if (lit > 0.76 && !glass) c = vec3(0.7, 0.64, 0.55) * 0.85;
              else c = mix(c, c * 0.35 + vec3(0.01, 0.012, 0.03), uNight);
              // Frames and a mullion down the middle.
              if (!glass) {
                vec2 fe = min(wq, 1.0 - wq) * vec2(bayW * (x1 - x0), fh * (y1 - y0));
                if (min(fe.x, fe.y) < 0.07 || abs(wq.x - 0.5) * bayW * (x1 - x0) < 0.035) c = mix(c, vec3(0.08, 0.08, 0.1), 0.85);
              }
            }
            // Far away the window grid is finer than a pixel: fade to its average so it never shimmers.
            float aa = smoothstep(0.2, 0.55, max(fwidth(u / bayW), fwidth(vv / fh)));
            c = mix(c, mix(c0, sky, glass ? 0.7 : 0.4), aa);
            selfLit *= 1.0 - aa * 0.7;
          }
          if (house ? v > h - 0.45 : (v > h + 0.7 || (v > h - 0.45 && v < h))) c *= 1.08;
          c *= light;
        } else if (type < 1.5) {
          // Roofs: concrete slabs with joints and weathering stains.
          vec2 xz = vWorld.xz;
          float n = vnoise(xz * 0.35) * 0.6 + vnoise(xz * 1.7) * 0.4;
          c *= 0.88 + 0.16 * n;
          c *= 0.97 + 0.05 * hash(floor(xz / 3.0));
          c *= 1.0 - 0.09 * gridLine(xz / 3.0, 0.015);
          c *= light;
          // Rain on the slab: dark wet patches and rings.
          float pud = smoothstep(0.5, 0.75, vnoise(xz * 0.2 + 3.0));
          wet = uWet * mix(0.25, 0.8, pud) * step(0.9, N.y);
          c *= 1.0 - 0.3 * wet;
          vec2 rq = xz * 1.3;
          float raa = 1.0 - smoothstep(0.2, 0.5, length(fwidth(rq)));
          c += ripples(rq, uTime) * wet * raa * vec3(0.08, 0.09, 0.14) * uNight;
        } else if (type < 2.5) {
          // Vertical sign towers: one tall board spelling what the building sells, letter under letter,
          // its pictogram on top; most are dark boxes with neon letters and a border tube.
          float h = mod(vFac.z, 1000.0), offer = floor(vFac.z / 1000.0 + 0.0001) - 1.0;
          float d = h - vFac.y, len = h - 3.9;
          float u = vFac.x;
          bool neon = hash(vec2(sq, 2.0)) > 0.35;
          float word = offerWord(offer, hash(vec2(sq, 4.0)) < 0.7 ? 0.0 : 1.0, hash(vec2(sq, 5.0)));
          float n = wordLen(word);
          float cs = min(1.1, (len - 0.5) / n);
          float a = (d - 0.25 - (len - 0.5 - cs * n) * 0.5) / cs;
          // Box faces run right to left: flip x.
          vec2 gl = a > 0.0 && a < n ? glyph(word, floor(a), vec2((0.5 - u) * 1.24 / cs * 0.95 + 0.5, 1.0 - fract(a))) : vec2(0.0);
          vec3 nc = neonCol(hash(vec2(sq, 7.0)));
          vec3 bc = neon ? vec3(0.03, 0.025, 0.05) : signCol(hash(vec2(sq, 3.0)));
          vec3 tc = neon ? nc : dot(bc, vec3(0.33)) > 0.6 ? signCol(hash(vec2(sq, 8.0)) * 0.55 + 0.2) : vec3(1.0);
          float glow = 0.9 + 0.1 * sin(uTime * 3.0 + seed * 20.0);
          float flick = neon ? mix(0.3, 1.0, step(0.04, hash(vec2(sq, floor(uTime * 9.0))))) : 1.0;
          if (neon) c = bc + tc * (gl.x * 3.2 + gl.y * 1.0) * glow * flick;
          else c = mix(bc, tc, gl.x) * 1.5 * glow;
          float edge = min(min(u, 1.0 - u) * 1.24, min(d, len - d));
          if (edge < 0.07) c = neon ? neonCol(fract(seed * 7.13)) * 2.2 * flick : vec3(0.12);
          // The top of the tower, seen from above: a glowing cap.
          if (N.y > 0.5) c = (neon ? tc : bc) * 2.2 * flick;
          hdr = true;
        } else if (type < 3.5) {
          c *= light;
        } else if (type < 6.5 || (type > 9.5 && type < 10.5)) {
          // Video screens (animated) and printed billboards (frozen frame), with a bezel and LED grid.
          vec2 uv = vFac.xy;
          float asp = vFac.z;
          bool screen = type < 6.5;
          float t = screen ? uTime + seed * 60.0 : seed * 300.0 + 3.5;
          c = adImage(uv, asp, t, sq);
          if (screen) {
            vec2 led = vec2(uv.x * asp, uv.y) * 90.0;
            c *= 0.82 + 0.18 * (1.0 - gridLine(led, 0.12));
            c *= 1.15;
          } else c *= light * 1.05;
          vec2 e = min(uv, 1.0 - uv) * vec2(asp, 1.0);
          if (min(e.x, e.y) < 0.03) c = vec3(0.1, 0.1, 0.11);
        } else if (type < 7.5) {
          // Glow: lamps, vending fronts, door glass.
          c = vColor * 1.15;
        } else if (type < 8.5) {
          // Traffic signal lamps: green 0-12 s, amber 12-15 s, red 15-30 s, the cross street half a cycle on.
          float id = floor(seed * 8.0 + 0.01);
          float lamp = mod(id, 3.0), grp = floor(id / 3.0);
          float ph = mod(uTime + grp * 15.0, 30.0);
          float on = lamp < 0.5 ? step(ph, 12.0) : lamp < 1.5 ? step(12.0, ph) * step(ph, 15.0) : step(15.0, ph);
          c = on > 0.5 ? vColor * 1.5 : vColor * 0.18;
        } else {
          // Metal: brushed aluminium panels with seams and a sky sheen.
          float u = vFac.x, v = vFac.y;
          c *= 0.9 + 0.2 * clamp(v / 45.0, 0.0, 1.0);
          c *= 1.0 - 0.12 * gridLine(vec2(u / 1.4, v / 3.2), 0.02);
          c *= 0.96 + 0.06 * hash(floor(vec2(u / 1.4, v / 3.2)));
          c *= light;
        }
        // Warm sun, cool sky in the shade: lit surfaces lean peach, shaded walls lean blue (not on
        // anything that glows, which keeps neon and screens punchy).
        bool lit = type < 1.5 || (type > 2.5 && type < 5.5) || (type > 8.5 && type < 9.5) || (type > 10.5 && type < 12.5);
        if (lit) c *= mix(vec3(0.9, 0.94, 1.05), vec3(1.05, 1.01, 0.94), smoothstep(0.62, 1.0, light));
        // Night: lit surfaces fall to a violet moonlit dark plus the street light that reaches them (wall
        // bottoms catch the pools on the pavement); windows, shops and signs make their own light.
        if (!hdr) {
          vec3 nc;
          if (lit) {
            // Walls catch the pools at their foot; low tops (tree crowns, awnings, kiosks, low roofs)
            // catch the lamps standing over them.
            vec3 L = abs(N.y) < 0.5 ? lightAt(vWorld.xz + N.xz * 1.5) * exp(-vWorld.y / 5.0) * 1.3
              : N.y > 0.5 ? lightAt(vWorld.xz) * 0.7 * exp(-max(0.0, vWorld.y - 2.0) / 6.0) : vec3(0.0);
            nc = mix(c * (NIGHT_AMB + L), c * 1.3, selfLit);
            // Floor plans under a see-through building: a dark ground floor.
            if (type > 11.5 && type < 12.5) nc = c * 0.12 + L * c * 0.5;
          } else {
            float gk = type < 2.5 ? 2.4 : type < 6.5 ? 1.7 : type < 7.5 ? 2.6 : type < 8.5 ? 2.0 : 0.85;
            nc = c * gk;
          }
          c = mix(c, nc, uNight);
        }
        ${FOG}
        gl_FragColor = vec4(c, 1.0 - wet * uNight);
      }
    `,
  });
}

/** Roads, pavements, parks, water and markings: vertex colours textured procedurally by aMat, plus fog. */
export function groundMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: cityUniforms,
    vertexColors: true,
    vertexShader: /* glsl */ `
      attribute float aMat;
      varying vec3 vWorld;
      varying vec3 vColor;
      varying float vMat;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vColor = color;
        vMat = aMat;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCam;
      uniform vec3 uFog;
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vColor;
      varying float vMat;
      ${HASH}
      ${NIGHT}
      void main() {
        vec3 c = vColor;
        vec2 xz = vWorld.xz;
        float m = floor(vMat + 0.5);
        if (m == 1.0) {
          // Asphalt: patches, repairs and wear.
          float n = vnoise(xz * 0.25) * 0.55 + vnoise(xz * 1.3) * 0.3 + hash(floor(xz * 3.0)) * 0.15;
          c *= 0.9 + 0.2 * n;
          float patchy = step(0.82, vnoise(xz * 0.07 + 13.0));
          c *= 1.0 - 0.07 * patchy;
        } else if (m == 2.0) {
          // Concrete paving: 0.6 x 0.3 m blocks, each a slightly different shade.
          vec2 t = vec2(xz.x / 0.6, xz.y / 0.3);
          t.x += 0.5 * mod(floor(t.y), 2.0);
          c *= 0.965 + 0.06 * hash(floor(t));
          c *= 1.0 - 0.06 * gridLine(t, 0.03);
          c *= 0.94 + 0.08 * vnoise(xz * 0.2);
        } else if (m == 3.0) {
          float w = sin(xz.x * 0.7 + uTime * 1.5) * sin(xz.y * 0.6 - uTime * 1.2);
          c *= 0.9 + 0.12 * vnoise(xz * 0.3 + uTime * 0.05);
          c += vec3(0.07, 0.09, 0.1) * smoothstep(0.6, 1.0, w);
        } else if (m == 4.0) {
          // Grass: mottled, with darker clumps.
          float n = vnoise(xz * 0.4) * 0.6 + vnoise(xz * 2.1) * 0.4;
          c *= 0.82 + 0.3 * n;
          c = mix(c, c * vec3(1.15, 1.05, 0.7), 0.4 * step(0.7, vnoise(xz * 0.13)));
        } else if (m == 5.0) {
          // Gravel ballast and shrine gravel.
          c *= 0.88 + 0.2 * hash(floor(xz * 4.0)) * (0.6 + 0.4 * vnoise(xz));
        } else if (m == 6.0) {
          // Road paint, a little worn.
          c *= 0.86 + 0.14 * vnoise(xz * 1.6);
        } else if (m == 7.0) {
          // Tactile paving: yellow blocks with raised lines.
          c *= 1.0 - 0.18 * gridLine(xz / 0.3, 0.08);
        } else if (m == 8.0) {
          c *= 0.85 + 0.2 * vnoise(xz * 0.8);
        }
        // Night and rain: hard ground is wet, darkest and glossiest in the puddles; light pools from
        // lamps, signs and headlights spread over it and shine off the water; rings where drops land.
        float wet = 0.0;
        if (uNight > 0.001) {
          float puddle = smoothstep(0.52, 0.7, vnoise(xz * 0.09) * 0.65 + vnoise(xz * 0.37 + 5.0) * 0.35);
          float soft = (m == 4.0 || m == 8.0) ? 0.12 : 1.0;
          wet = uWet * (m == 3.0 ? 1.0 : soft * mix(0.4, 1.0, puddle));
          vec3 L = lightAt(xz);
          vec3 lit = c * mix(1.0, 0.55, wet) * (NIGHT_AMB + L * 1.6);
          lit += L * wet * 0.3;
          // Mirror images of the lights in the wet, wobbling with the rain.
          vec2 wob = vec2((vnoise(xz * vec2(2.2, 0.5) + vec2(0.0, uTime * 1.3)) - 0.5) * 0.7, 0.0);
          lit += glintAt(xz + wob) * wet * (0.35 + 0.65 * puddle);
          vec2 rq = xz * 1.25;
          float raa = 1.0 - smoothstep(0.2, 0.5, length(fwidth(rq)));
          lit += ripples(rq, uTime) * wet * raa * (vec3(0.05, 0.06, 0.1) + L * 0.6);
          c = mix(c, lit, uNight);
          wet *= uNight;
        }
        ${FOG}
        gl_FragColor = vec4(c, 1.0 - wet);
      }
    `,
  });
}

/** Overhead wires: 1 px lines, respecting the clip height, the cut-out and fog. */
export function wireMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: cityUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCam;
      uniform vec3 uPlayer;
      uniform float uClip;
      uniform float uSee;
      uniform vec3 uFog;
      uniform float uNight;
      varying vec3 vWorld;
      void main() {
        if (vWorld.y > uClip) discard;
        if (vWorld.z > uPlayer.z - 3.0) {
          vec3 rd = vWorld - uCam;
          vec2 gp = uCam.xz + rd.xz * (uCam.y / max(0.001, -rd.y));
          if (length(gp - uPlayer.xz) < uSee * 0.7) discard;
        }
        vec3 c = vec3(0.13, 0.13, 0.14) * (1.0 - 0.6 * uNight);
        ${FOG}
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}
