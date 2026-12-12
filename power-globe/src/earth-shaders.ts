/**
 * Shaders for the realistic Earth. Textures are sampled as linear (three.js
 * decodes sRGB textures on read) and the output goes through three's tone
 * mapping and colour-space chunks, so lighting is done in linear light.
 */

const COMMON = /* glsl */ `
  // Era look: early centuries take on aged, parchment-like tones. 0 = modern.
  vec3 ageTone(vec3 c, float era) {
    float g = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 sepia = vec3(g) * vec3(1.10, 0.92, 0.70);
    return mix(c, sepia, era * 0.8);
  }
`;

export const EARTH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const EARTH_FRAGMENT = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uBrc;      // r: bump, g: roughness (ocean low), b: clouds
  uniform sampler2D uData;     // power tint, borders and highlight; alpha = strength
  uniform vec3 uSun;           // unit vector toward the sun, world space
  uniform float uNightLights;  // 0..1: modern electric lights, faded in by era
  uniform float uEra;          // 0..1
  uniform vec2 uTexel;
  uniform float uDrift;        // the clouds' drift, for their shadows
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  ${COMMON}

  void main() {
    vec3 n = normalize(vNormal);

    // Relief from the bump channel, tilted along east and north.
    float h = texture2D(uBrc, vUv).r;
    float hx = texture2D(uBrc, vUv + vec2(uTexel.x, 0.0)).r - h;
    float hy = texture2D(uBrc, vUv + vec2(0.0, uTexel.y)).r - h;
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5));
    vec3 north = cross(n, east);
    vec3 nb = normalize(n - (hx * east + hy * north) * 2.5);

    vec3 L = normalize(uSun);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndl = dot(nb, L);
    float dayMix = smoothstep(-0.12, 0.22, dot(n, L));

    vec3 day = texture2D(uDay, vUv).rgb;
    vec4 data = texture2D(uData, vUv);
    day = mix(day, data.rgb, data.a);
    day = ageTone(day, uEra);

    // Sunlight, with a little ambient so the night side is not pure black.
    vec3 color = day * (0.025 + 1.15 * max(ndl, 0.0));

    // The clouds' shadows on the sunlit ground, just beside the clouds themselves.
    float shade = smoothstep(0.45, 0.95, texture2D(uBrc, vec2(fract(vUv.x + uDrift + 0.0015), vUv.y + 0.001)).b);
    color *= 1.0 - 0.18 * shade * dayMix;

    // Sun glint on water: roughness is low over the oceans.
    float rough = texture2D(uBrc, vUv).g;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(nb, H), 0.0), 70.0) * (1.0 - rough) * dayMix;
    color += vec3(1.0, 0.93, 0.8) * spec * 0.55;

    // Twilight warms the ground the low sun still reaches - a tint of the lit
    // surface in a narrow band, not light of its own (which glowed like a
    // curtain across the night side).
    float dusk = smoothstep(0.0, 0.04, dot(n, L)) * (1.0 - smoothstep(0.04, 0.16, dot(n, L)));
    color *= mix(vec3(1.0), vec3(1.35, 0.85, 0.6), dusk);

    // Night side: electric lights where the era has them, and the power tint
    // kept faintly visible so the map still reads in the dark.
    vec3 lights = texture2D(uNight, vUv).rgb;
    color += lights * uNightLights * (1.0 - dayMix) * 1.6;
    color += data.rgb * data.a * 0.16 * (1.0 - dayMix);

    // Thin blue haze toward the limb on the sunlit side.
    float fresnel = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    color += vec3(0.25, 0.45, 1.0) * fresnel * 0.55 * smoothstep(-0.2, 0.4, dot(n, L));

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const CLOUDS_FRAGMENT = /* glsl */ `
  uniform sampler2D uBrc;
  uniform vec3 uSun;
  uniform float uEra;
  uniform float uDrift;   // longitude offset, as a fraction of a turn
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  ${COMMON}

  void main() {
    vec3 n = normalize(vNormal);
    float cover = texture2D(uBrc, vec2(fract(vUv.x + uDrift), vUv.y)).b;
    // Only the thicker cloud: lighter skies, more of the map showing through.
    cover = smoothstep(0.45, 0.95, cover);
    float ndl = dot(n, normalize(uSun));
    float lit = smoothstep(-0.15, 0.35, ndl);
    vec3 c = ageTone(vec3(1.0, 0.98, 0.96), uEra) * (0.03 + lit);
    gl_FragColor = vec4(c, cover * uOpacity * (0.35 + 0.65 * lit));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Atmosphere shell: scattering seen at the limb, bright on the day side. */
export const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform float uEra;
  varying vec3 vNormal;
  varying vec3 vWorld;
  ${COMMON}

  void main() {
    vec3 n = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - abs(dot(n, V)), 2.6);
    float sun = dot(n, normalize(uSun));
    float lit = smoothstep(-0.12, 0.45, sun);
    // Blue by day, warm only in the thin band where the light grazes the edge.
    vec3 sky = mix(vec3(0.9, 0.42, 0.18), vec3(0.3, 0.55, 1.0), smoothstep(-0.02, 0.2, sun));
    sky = ageTone(sky, uEra * 0.6);
    gl_FragColor = vec4(sky * rim * lit * 1.4, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** City lights: soft discs, bright at night, faint by day. */
export const CITY_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aGlow;
  uniform float uScale;
  varying float vGlow;
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(position);
    vGlow = aGlow;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const CITY_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform float uElectric;  // 0: candles and oil lamps, 1: electric light
  varying float vGlow;
  varying vec3 vNormal;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    float core = exp(-d * 5.0);
    float night = 1.0 - smoothstep(-0.1, 0.12, dot(vNormal, normalize(uSun)));
    vec3 flame = vec3(1.0, 0.55, 0.2);
    vec3 electric = vec3(1.0, 0.86, 0.6);
    vec3 c = mix(flame, electric, uElectric);
    float strength = mix(0.35, 1.0, uElectric);
    float a = core * vGlow * (0.12 + night * strength);
    gl_FragColor = vec4(c * a * 1.6, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
