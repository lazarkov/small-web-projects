import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three';

import { PAL } from '../palette';

/** Uniforms every city material shares; the camera rig updates them once per frame. */
export const cityUniforms = {
  uCam: { value: new Vector3() },
  uPlayer: { value: new Vector3() },
  uClip: { value: 40 },
  uSee: { value: 7 },
  uTime: { value: 0 },
  uFog: { value: new Color(PAL.beyond) },
  uCap: { value: new Color(PAL.cap) },
};

const FOG = /* glsl */ `
  float dist = length(vWorld - uCam);
  c = mix(c, uFog, smoothstep(uCam.y * 1.9, uCam.y * 3.6, dist));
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
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec4 vFac;
      ${HASH}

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

        // Cut-out: whatever hides the ground within uSee metres of the player, on the camera's side of
        // them, is removed above knee height (a dithered rim softens the edge). The cut walls show their
        // insides as a flat cap, which reads as a GTA-style cutaway rather than a hole.
        if (vWorld.y > 2.5 && vWorld.z > uPlayer.z - 3.0) {
          vec3 rd = vWorld - uCam;
          vec2 gp = uCam.xz + rd.xz * (uCam.y / max(0.001, -rd.y));
          float d = length(gp - uPlayer.xz);
          if (d < uSee) {
            vec2 f = floor(gl_FragCoord.xy);
            float bayer = mod(f.x + f.y * 2.0, 4.0) / 4.0 + mod(f.y, 2.0) * 0.125;
            if (d < uSee * 0.8 || bayer > (d - uSee * 0.8) / (uSee * 0.2)) discard;
          }
        }

        if (!gl_FrontFacing) {
          // Inside faces, seen through the cutaway or the clipped top. Walls read as a filled building:
          // plaster rooms with floor slabs where the cut is near the player, a hatched concrete section
          // where a tower is clipped above us, the parapet's inner face on the roof.
          float bt = floor(vFac.w + 0.01);
          bool isWall = bt < 0.5 || (bt > 3.5 && bt < 5.5) || (bt > 10.5 && bt < 11.5) || (bt > 8.5 && bt < 9.5 && vFac.z > 5.0);
          float bh = mod(vFac.z, 1000.0), bv = vFac.y, bu = vFac.x;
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
        } else if (type > 12.5) {
          // Steam: a dithered, rolling plume.
          float n = vnoise(vWorld.xz * 1.4 + vec2(uTime * 0.5, -uTime * 0.8)) * 0.55 + vnoise(vec2(vWorld.y * 1.6 - uTime * 1.9, seed * 40.0)) * 0.45;
          vec2 f = floor(gl_FragCoord.xy);
          float bayer = mod(f.x + f.y * 2.0, 4.0) / 4.0 + mod(f.y, 2.0) * 0.125;
          if (n < 0.3 + bayer * 0.4) discard;
          c = vColor * (0.82 + 0.25 * n);
        } else if (type < 0.5 || (type > 3.5 && type < 5.5) || (type > 10.5 && type < 11.5)) {
          // Walls. 0: generic (sparse windows on side walls), 4: curtain wall glass, 5: a street frontage
          // with shopfronts and a sign band, 11: a small house.
          // aFac.z is the building height, +1000 on a wall that faces a street.
          float u = vFac.x, v = vFac.y, h = mod(vFac.z, 1000.0);
          bool glass = type > 3.5 && type < 4.5;
          bool shop = type > 4.5 && type < 5.5;
          bool front = shop || vFac.z > 999.0;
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
                }
              } else c = vec3(0.25, 0.26, 0.28);
            } else if (v > 2.95 && v < 3.85) {
              // Sign band: one illuminated board per shop, with blocky lettering.
              vec3 bc = signCol(k);
              float lum = dot(bc, vec3(0.33));
              vec3 tc = lum > 0.6 ? signCol(hash(vec2(bay, 41.0)) * 0.6 + 0.2) : vec3(0.98, 0.97, 0.92);
              float g = glyphs(vec2(u * 2.4, (v - 3.08) * 2.6 + 0.5), bay + sq) * step(3.08, v) * step(v, 3.72) * step(0.08, fx) * step(fx, 0.92);
              c = mix(bc, tc, g) * 1.12;
              if (k > 0.82) {
                // A neon one.
                vec3 nc = neonCol(hash(vec2(bay, 5.0)));
                float fl = step(0.05, hash(vec2(bay + sq, floor(uTime * 8.0))));
                c = mix(vec3(0.06), nc * (1.2 + 0.2 * sin(uTime * 4.0 + k * 30.0)) * mix(0.4, 1.0, fl), g + 0.12);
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
            float bayW = 2.6, wx = 0.0;
            if (glass) {
              bayW = 1.5;
              float fx = fract(u / bayW);
              win = fx > 0.05 && fy > 0.13;
              c = mix(c * 0.85, sky * 0.9 + c * 0.25, step(0.13, fy));
              if (!win) c = c * 0.7;
              c *= 0.92 + 0.12 * hash(vec2(floor(u / bayW), floorI) + sq);
            } else if (house) {
              bayW = 2.3;
              float fx = fract(u / bayW);
              win = fx > 0.28 && fx < 0.74 && fy > 0.32 && fy < 0.8 && hash(vec2(floor(u / bayW), floorI + sq)) > 0.4;
            } else if (style < 0.4 || !front) {
              // Punched windows, apartments. Side walls get many blank bays.
              float fx = fract(u / bayW);
              float keep = front ? 0.12 : 0.55;
              win = fx > 0.2 && fx < 0.8 && fy > 0.3 && fy < 0.82 && hash(vec2(floor(u / bayW), sq + 5.0)) > keep;
            } else if (style < 0.7) {
              // Balconies: a parapet band, dark sliding windows behind, partition walls.
              bayW = 3.6;
              float fx = fract(u / bayW);
              if (fy < 0.34) c = c * 1.06 + 0.02;
              else if (fy < 0.92 && fx > 0.05) { win = true; }
              if (fy < 0.36 && fy > 0.3) c *= 0.75;
            } else {
              // Office ribbon windows with mullions.
              bayW = 1.8;
              float fx = fract(u / bayW);
              win = fy > 0.32 && fy < 0.9 && fx > 0.06;
              if (!front && hash(vec2(floor(u / 9.0), sq)) < 0.45) win = false;
            }
            if (win && !glass) c = sky;
            if (win) {
              float lit = hash(vec2(floor(u / bayW) + sq * 53.0, floorI));
              vec3 warm = vec3(1.0, 0.86, 0.6), cool = vec3(0.86, 0.92, 0.95);
              if (lit > 0.84) c = (style > 0.7 || glass ? cool : warm) * (0.9 + 0.1 * hash(vec2(lit, 3.0)));
              else if (lit > 0.76 && !glass) c = vec3(0.7, 0.64, 0.55) * 0.85;
            }
            // Far away the window grid is finer than a pixel: fade to its average so it never shimmers.
            float aa = smoothstep(0.2, 0.55, max(fwidth(u / bayW), fwidth(vv / fh)));
            c = mix(c, mix(c0, sky, glass ? 0.7 : 0.4), aa);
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
        } else if (type < 2.5) {
          // Vertical sign towers: stacked boards, each its own shop, a column of characters on each;
          // some are dark boxes with neon lettering.
          float h = vFac.z;
          float d = h - vFac.y;
          float ph = 2.0 + 1.4 * hash(vec2(sq, 1.0));
          float idx = floor(d / ph);
          float py = fract(d / ph);
          float k = hash(vec2(sq, idx));
          float u = vFac.x;
          bool neon = k > 0.7;
          vec3 bc = neon ? vec3(0.05, 0.05, 0.07) : signCol(hash(vec2(idx, sq + 3.0)));
          vec3 tc = neon ? mix(vColor, neonCol(hash(vec2(idx, sq))), 0.5) * 1.5 : dot(bc, vec3(0.33)) > 0.6 ? signCol(hash(vec2(idx, sq + 8.0)) * 0.55 + 0.2) : vec3(1.0);
          float col = floor(u * 4.0), row = floor(d / 0.24);
          float g = step(0.5, col) * step(col, 2.5) * step(mod(row, 4.0), 2.5) * step(0.42, hash(vec2(col, row) + idx * 13.0 + sq))
            * step(0.1, py) * step(py, 0.9);
          c = mix(bc, tc, g);
          if (py < 0.04 || py > 0.96) c = vec3(0.12);
          float flick = neon ? mix(0.35, 1.0, step(0.05, hash(vec2(sq + idx, floor(uTime * 9.0))))) : 1.0;
          c *= (1.1 + 0.1 * sin(uTime * 3.0 + seed * 20.0 + idx)) * flick;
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
        ${FOG}
        gl_FragColor = vec4(c, 1.0);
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
        ${FOG}
        gl_FragColor = vec4(c, 1.0);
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
      varying vec3 vWorld;
      void main() {
        if (vWorld.y > uClip) discard;
        if (vWorld.z > uPlayer.z - 3.0) {
          vec3 rd = vWorld - uCam;
          vec2 gp = uCam.xz + rd.xz * (uCam.y / max(0.001, -rd.y));
          if (length(gp - uPlayer.xz) < uSee * 0.7) discard;
        }
        vec3 c = vec3(0.13, 0.13, 0.14);
        ${FOG}
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}
