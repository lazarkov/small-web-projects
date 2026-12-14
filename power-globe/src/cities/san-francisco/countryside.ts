import { Mesh, Vector4, type MeshStandardMaterial } from 'three';

import type { CityContext, CityLayer } from '../../city/types';

/**
 * The land before the city: not the engine's farmland (Tokyo's paddies and
 * dry fields) but the Bay Area's own - golden and green grass on the hills,
 * dark coastal scrub (coyote brush, sage), oak and willow in the hollows, and
 * the sand dunes that covered the low half of the peninsula from Ocean Beach
 * to Market Street (the "Outside Lands", the sand hills the streets were cut
 * through). The urban ground, the parks and the new landfill are still drawn
 * over it by the engine as the city spreads.
 *
 * It patches the land layer's ground material (the mesh named 'ground'), so
 * it must come right after land() in layers.ts. If the engine's shader no
 * longer has the line it swaps, it leaves the ground as it is.
 *
 * TODO(engine): a `CityConfig.land.countryside` option ('fields' | 'wild') in
 * src/city/layers/land-shaders.ts would make this patch unnecessary.
 */

const CALL = 'vec3 gcol = fields(lp, fp, gRough);';

const WILD = /* glsl */ `
uniform vec4 uSfDune;
vec3 sfWild(vec2 p, float fp, out float rough) {
  float h = vLandPos.y;
  float n1 = lfbm(p * 0.004);
  float n2 = lnoise(p * 0.03 + 1.7);
  float n3 = lnoise(p * 0.25);
  vec3 grass = mix(srgb(vec3(0.60, 0.54, 0.33)), srgb(vec3(0.43, 0.47, 0.25)), smoothstep(0.3, 0.7, n1));
  vec3 scrub = mix(srgb(vec3(0.27, 0.31, 0.18)), srgb(vec3(0.34, 0.36, 0.22)), n2);
  vec3 sand = mix(srgb(vec3(0.68, 0.63, 0.50)), srgb(vec3(0.58, 0.54, 0.41)), n2 * 0.7 + n3 * 0.3);
  vec3 woods = mix(srgb(vec3(0.17, 0.25, 0.12)), srgb(vec3(0.24, 0.31, 0.15)), n3);
  // Coastal scrub in patches, thicker on the slopes.
  float sc = smoothstep(0.48, 0.62, lnoise(p * 0.012 + 3.0) * 0.7 + n2 * 0.3 + clamp(h * 0.004, 0.0, 0.12));
  vec3 col = mix(grass, scrub, sc * 0.85);
  // The dunes: the peninsula's low ground, in drifts.
  vec2 q = (p - uSfDune.xy) / (uSfDune.zw - uSfDune.xy);
  float inBox = smoothstep(0.0, 0.1, q.x) * smoothstep(1.0, 0.9, q.x) * smoothstep(0.0, 0.1, q.y) * smoothstep(1.0, 0.9, q.y);
  float dune = inBox * (1.0 - smoothstep(5.0, 10.0, h + (n1 - 0.5) * 8.0)) * smoothstep(0.32, 0.46, n1 + 0.18);
  // Broad open sand toward the ocean, smaller drifts among the grass toward the bay.
  dune *= mix(1.0, 0.5, smoothstep(0.55, 1.0, q.x));
  col = mix(col, sand, dune);
  // Lupine and scrub holding the older dunes.
  col = mix(col, mix(scrub, grass, 0.35), dune * smoothstep(0.55, 0.8, n2) * 0.75);
  // Oaks and willows in the hollows and by the creeks.
  float wood = smoothstep(0.7, 0.78, lfbm(p * 0.006 + 5.0)) * (1.0 - dune);
  col = mix(col, woods, wood);
  // Far away the patches blur into their average.
  col = mix(col, mix(grass, scrub, 0.4), smoothstep(2.0, 12.0, fp) * 0.5);
  col *= 0.92 + 0.16 * n3;
  rough = 0.95;
  return col;
}
`;

export function countryside(): CityLayer {
  return {
    id: 'sf-countryside',
    init(ctx: CityContext) {
      let ground: Mesh | null = null;
      ctx.scene.traverse((o) => {
        if (!ground && o instanceof Mesh && o.name === 'ground') ground = o;
      });
      const mat = (ground as Mesh | null)?.material as MeshStandardMaterial | undefined;
      if (!mat || mat.userData.sfWild) return;
      mat.userData.sfWild = true;
      // The dunes' box: Ocean Beach to Market Street, Lake Merced to the Presidio's foot.
      const [ax, az] = ctx.toXZ(-122.515, 37.705);
      const [bx, bz] = ctx.toXZ(-122.398, 37.801);
      const dune = new Vector4(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      const before = mat.onBeforeCompile.bind(mat);
      mat.onBeforeCompile = (sh, r) => {
        before(sh, r);
        if (!sh.fragmentShader.includes(CALL)) return;
        sh.uniforms.uSfDune = { value: dune };
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${WILD}\nvoid main() {`).replace(CALL, 'vec3 gcol = sfWild(lp, fp, gRough);');
      };
      const key = mat.customProgramCacheKey.bind(mat);
      mat.customProgramCacheKey = () => key() + '-sf-wild';
      mat.needsUpdate = true;
    },
    setYear() {},
  };
}
