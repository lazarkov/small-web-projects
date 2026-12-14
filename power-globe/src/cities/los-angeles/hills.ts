import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, LinearFilter, Mesh, MeshStandardMaterial, Vector4, type IUniform } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import { BOUNDS, toLonLat, toXZ } from '../../city/geo';
import { groundAt, hasGround } from '../../city/ground';
import { noise, smooth } from '../../city/layers/atmo-terrain';
import type { Extent } from '../../city/layers/land-data';

/**
 * The hills' cover: the engine's ground paints all land as farmland (its
 * countryside shader's fields and levees), which on the Santa Monica
 * Mountains or the San Gabriels reads as terraced plots. This layer drapes
 * Southern California's own cover over the raised ground - coastal sage
 * and chaparral, olive and grey-green on the shaded north slopes, golden
 * grass on the sunny south faces and the low hills, dark oak and sycamore
 * in the canyons, pale rock on the steep high faces, bigcone spruce and
 * pine up in the San Gabriels - fading out at the hills' feet into the
 * basin's own ground.
 *
 * It is a mesh on exactly the land layer's hill grid (the same points as
 * land.ts's hillGround: fine over the central city, coarser outward, raised
 * to groundAt), only where the ground rises, drawn just in front of it;
 * transparent at its feet. The city's fabric, roads and trees stand on top.
 * Built once; setYear costs nothing.
 *
 * TODO(engine): a CityLand hook for the countryside's colours (by height
 * and slope), so the ground itself can be painted; then this layer goes.
 */

/** land.ts's grid axis: points from a0 to a1, `fine` apart inside [d0, d1] and growing coarser away from it. */
function axis(a0: number, a1: number, d0: number, d1: number, lite: boolean): number[] {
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
}

const C = {
  sage: new Color('#5d6140'),
  chaparral: new Color('#3b4428'),
  grass: new Color('#94814f'),
  oak: new Color('#37432a'),
  rock: new Color('#857b6b'),
  pine: new Color('#36452f'),
};

/**
 * When the city reached each place (extent.json), on a coarse texture over
 * the map: 1-254 the year (1700-2030), 255 never. The cover thins where the
 * city has come - the land layer's city ground shows between the houses -
 * but stays on the steep slopes the hillside streets wind through.
 */
function builtTexture(extent: Extent[], rect: [number, number, number, number]): CanvasTexture {
  const [x0, z0, x1, z1] = rect;
  const w = 768,
    h = Math.round((w * (z1 - z0)) / (x1 - x0));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgb(255,255,255)';
  g.fillRect(0, 0, w, h);
  g.filter = 'blur(1px)';
  for (const e of [...extent].sort((a, b) => b.year - a.year)) {
    const v = Math.round(1 + (Math.max(1700, Math.min(2030, e.year)) - 1700) / 330 * 253);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    for (const r of e.rings)
      r.forEach(([lon, lat], i) => {
        const [x, z] = toXZ(lon, lat);
        const px = ((x - x0) / (x1 - x0)) * w,
          pz = ((z - z0) / (z1 - z0)) * h;
        if (i) g.lineTo(px, pz);
        else g.moveTo(px, pz);
      });
    g.fill('evenodd');
  }
  const tex = new CanvasTexture(canvas);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  return tex;
}

export function hillCover(): CityLayer {
  let mesh: Mesh | null = null;
  let ctx: CityContext | null = null;
  const uYear: IUniform<number> = { value: 2025 };
  const uNight: IUniform<number> = { value: 0 };
  return {
    id: 'la-hills',
    async init(cx: CityContext) {
      ctx = cx;
      if (!hasGround()) return;
      const extent = (await cx.data<Extent[]>('extent.json')) ?? [];
      const lite = cx.lite;
      const [W, S, E, N] = BOUNDS;
      const [gx0, gz1] = toXZ(W, S);
      const [gx1, gz0] = toXZ(E, N);
      const [dx0, dz0, dx1, dz1] = (cx.city.land?.detail ?? [-10_000, -10_000, 10_000, 10_000]).map((v) => v / 10);
      const xs = axis(gx0, gx1, dx0, dx1, lite);
      const zs = axis(gz0, gz1, dz0, dz1, lite);
      const nx = xs.length,
        nz = zs.length;
      const h = new Float32Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = groundAt(xs[i], zs[j]);

      // The quads where the ground rises (8 m and more at a corner), and the points they use.
      const LOW = 0.8;
      const used = new Int32Array(nx * nz).fill(-1);
      const quads: number[] = [];
      for (let j = 0; j < nz - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          const a = j * nx + i;
          if (Math.max(h[a], h[a + 1], h[a + nx], h[a + nx + 1]) > LOW) quads.push(a);
        }
      if (!quads.length) return;
      const pos: number[] = [];
      const col: number[] = [];
      const steepA: number[] = [];
      const c = new Color();
      const vertex = (k: number): number => {
        if (used[k] >= 0) return used[k];
        const i = k % nx,
          j = (k - i) / nx;
        const x = xs[i],
          z = zs[j],
          y = h[k];
        used[k] = pos.length / 3;
        pos.push(x, y, z);
        // Slope and aspect from the ground over ~40 m; the hollow (canyon) or spur from the ground over ~250 m.
        const e = 4;
        const gx = (groundAt(x + e, z) - groundAt(x - e, z)) / (2 * e);
        const gz = (groundAt(x, z + e) - groundAt(x, z - e)) / (2 * e);
        const slope = Math.hypot(gx, gz); // rise over run
        const south = -gz / Math.max(slope, 1e-3); // +1 on a slope facing south (+z is south; falling toward +z)
        const r = 25;
        const hollow = (groundAt(x + r, z) + groundAt(x - r, z) + groundAt(x, z + r) + groundAt(x, z - r)) / 4 - y;
        const m = y * 10; // metres
        const [lon, lat] = toLonLat(x, z);
        const n1 = noise(lon * 420, lat * 420);
        const n2 = noise(lon * 1500 + 3.7, lat * 1500 + 1.3);
        // Sage and chaparral, darker and denser on the shaded side; golden grass on the sunny faces and the low, gentle hills.
        const north = smooth(-0.1, 0.8, -south) * smooth(0.04, 0.2, slope);
        c.copy(C.sage).lerp(C.chaparral, Math.min(1, Math.max(0, 0.4 + 0.5 * north + 0.35 * (n1 - 0.5))));
        const grassy = smooth(0.2, 0.9, south) * smooth(0.05, 0.25, slope) * 0.35;
        c.lerp(C.grass, Math.min(0.7, Math.max(0, grassy + 0.25 * (n2 - 0.5))));
        // Oak and sycamore in the canyons' bottoms.
        c.lerp(C.oak, smooth(1.5, 6, hollow) * 0.75);
        // Bigcone spruce and pine high in the San Gabriels.
        c.lerp(C.pine, smooth(1300, 1800, m + 300 * (n1 - 0.5)) * 0.7);
        // Rock on the steep faces.
        c.lerp(C.rock, smooth(0.55, 0.95, slope) * 0.7);
        // Fade in from the hills' feet.
        const a = smooth(LOW * 0.6, 1.6, y);
        col.push(c.r, c.g, c.b, a);
        steepA.push(smooth(0.2, 0.55, slope));
        return used[k];
      };
      const idx: number[] = [];
      for (const a of quads) {
        const v0 = vertex(a),
          v1 = vertex(a + 1),
          v2 = vertex(a + nx),
          v3 = vertex(a + nx + 1);
        // The land layer's winding: (a, a+nx, a+1), (a+1, a+nx, a+nx+1).
        idx.push(v0, v2, v1, v1, v2, v3);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new Float32BufferAttribute(col, 4));
      g.setAttribute('aSteep', new Float32BufferAttribute(steepA, 1));
      g.setIndex(idx);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mat = new MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        roughness: 0.95,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      });
      // Clumps of scrub and bare ground between them, close up.
      const built = builtTexture(extent, [gx0, gz0, gx1, gz1]);
      const uRect = { value: new Vector4(gx0, gz0, gx1 - gx0, gz1 - gz0) };
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uBuilt = { value: built };
        sh.uniforms.uBRect = uRect;
        sh.uniforms.uYear = uYear;
        sh.uniforms.uNight = uNight;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vHillXZ;\nattribute float aSteep;\nvarying float vSteep;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vHillXZ = position.xz;\n  vSteep = aSteep;');
        sh.fragmentShader = sh.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
             varying vec2 vHillXZ;
             varying float vSteep;
             uniform sampler2D uBuilt; uniform vec4 uBRect; uniform float uYear; uniform float uNight;
             float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
             float hn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
               return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             float fw = length(fwidth(vHillXZ));
             float clump = hn(vHillXZ * 0.9) * 0.6 + hn(vHillXZ * 0.23 + 7.0) * 0.4;
             float k = mix(0.78 + 0.42 * clump, 1.0, smoothstep(0.6, 3.0, fw));
             diffuseColor.rgb *= k * (0.92 + 0.16 * hn(vHillXZ * 0.04 + 3.0));
             // Thinner where the city has come, except on the steep slopes.
             float by = 1700.0 + (texture2D(uBuilt, (vHillXZ - uBRect.xy) / uBRect.zw).r * 255.0 - 1.0) / 253.0 * 330.0;
             float urban = smoothstep(by - 2.0, by + 10.0, uYear + (hn(vHillXZ * 0.02) - 0.5) * 8.0);
             diffuseColor.a *= 1.0 - urban * 0.9 * (1.0 - 0.7 * vSteep);`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             // By night the hills keep a faint glow of the city's light on the haze, as the land's ground does, more where the city has come.
             totalEmissiveRadiance += diffuseColor.rgb * uNight * (0.08 + 0.25 * urban);`,
          );
      };
      mat.customProgramCacheKey = () => 'la-hill-cover';
      mesh = new Mesh(g, mat);
      mesh.name = 'la-hills';
      mesh.receiveShadow = !lite;
      mesh.castShadow = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = -1;
      cx.root.add(mesh);
    },
    setYear(y) {
      uYear.value = y;
    },
    update() {
      if (ctx) uNight.value = ctx.night();
    },
    dispose() {
      if (!mesh) return;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      mesh = null;
    },
  };
}
