import { BufferAttribute, BufferGeometry, Color, Fog, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

import type { CityContext } from '../../city/types';
import { groundAt, hasGround } from '../../city/ground';

/**
 * The great flood of January 1910: the Seine rose 8.6 m at the Austerlitz
 * bridge (peak on 28 January) and ran over the quays into the low quarters -
 * the 7th arrondissement from the Quai d'Orsay to the Invalides and the
 * Gros-Caillou, the Champ de Mars, Javel and Grenelle, the Gare d'Orsay and
 * the Gare d'Austerlitz, the Jardin des Plantes and the Salpêtrière, Bercy's
 * wine stores, the Cours la Reine and the Concorde - and, worst of all, the
 * low suburbs up- and downstream (Ivry, Alfortville, Charenton, Boulogne,
 * Issy, Asnières, Gennevilliers, Clichy). The zones below follow the flood
 * maps of the 1910 commission, roughly.
 *
 * The flood is worked out from the city's own water (land.json: the land and
 * its water holes): every point of land within a zone's reach of the water
 * is flooded, the reach set by the zones. A grid over the zones is filled by
 * scanlines (land or water) and given each point's distance to the shore (a
 * chamfer distance transform), once, on the moment's first run. Over the
 * river itself the sheet stands as the swollen, muddy Seine.
 *
 * The water: brown and murky, rippled, catching the grey sky at a glance;
 * it creeps inland as uRise goes 0 -> 1, with a ragged edge, and drains
 * away after. (After New York's Sandy flood, src/cities/new-york.)
 */

type LL = [number, number];
type Ring = LL[];

/** [lon, lat], radius (m), reach inland (m), from upstream to downstream. */
const ZONES: [LL, number, number][] = [
  [[2.415, 48.815], 1800, 900], // Ivry, Alfortville, Charenton
  [[2.39, 48.835], 1300, 600], // Bercy's wine stores, the Quai de la Rapée
  [[2.368, 48.843], 1000, 420], // the Gare d'Austerlitz, the Salpêtrière, the Jardin des Plantes
  [[2.362, 48.849], 700, 150], // the Quai Henri-IV, the Arsenal
  [[2.352, 48.853], 800, 60], // the islands' quays
  [[2.34, 48.857], 800, 80], // the Quai du Louvre, the Grands-Augustins
  [[2.325, 48.861], 900, 180], // the Tuileries' quays, the Quai d'Orsay and its station
  [[2.31, 48.861], 1100, 520], // the 7th: Rue de l'Université, the Invalides, the Gros-Caillou
  [[2.316, 48.867], 900, 330], // the Cours la Reine, the Concorde, the Champs-Élysées' gardens
  [[2.295, 48.855], 1000, 420], // the Champ de Mars, Grenelle
  [[2.28, 48.843], 1300, 620], // Javel, Grenelle
  [[2.268, 48.853], 1100, 180], // Auteuil and Passy
  [[2.245, 48.835], 1500, 550], // Boulogne-Billancourt, Issy
  [[2.225, 48.86], 1300, 280], // Saint-Cloud, Suresnes
  [[2.245, 48.885], 1300, 330], // Puteaux, Neuilly
  [[2.275, 48.91], 1600, 800], // Levallois, Asnières, Gennevilliers
  [[2.31, 48.905], 1300, 480], // Clichy, Saint-Ouen
];

/** The highest ground the flood covers (scene units above the Seine): 9 m. */
const MAX_GROUND = 0.9;

/** How far out over the water the sheet goes before it fades (m): the whole width of the Seine. */
const SEA = 260;

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute float aReach;
varying float vReach;
varying vec3 vW;
void main() {
  vReach = aReach;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uRise;
uniform float uAlpha;
uniform float uTime;
uniform float uNight;
uniform vec3 uSky;
uniform vec3 uMud;
varying float vReach;
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = vW.xz;
  float edgeN = n2(p * 0.045) * 0.6 + n2(p * 0.16) * 0.4;
  float r = vReach + (edgeN - 0.5) * 0.45;
  float front = uRise * 1.15;
  float wet = 1.0 - smoothstep(front - 0.06, front + 0.02, r);
  float sea = smoothstep(-1.0, -0.2, vReach);
  if (wet * sea < 0.01) discard;
  // Wind-driven ripples, and the sky caught at a glance.
  float rip = n2(p * 0.35 + vec2(uTime * 0.9, uTime * 0.4)) * 0.6 + n2(p * 1.1 - vec2(uTime * 1.7, -uTime * 0.6)) * 0.4;
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.5 * pow(1.0 - max(V.y, 0.0), 4.0);
  vec3 col = mix(uMud, uSky, clamp(0.12 + fres * 0.8 + (rip - 0.5) * 0.16, 0.0, 1.0));
  // Foam at the moving front, and streaks blown along the surface.
  float foam = (1.0 - smoothstep(0.0, 0.07, abs(r - front + 0.03))) * step(0.02, uRise) * (1.0 - step(0.999, uRise));
  foam += smoothstep(0.72, 0.9, rip) * 0.25;
  col += vec3(0.5, 0.52, 0.5) * foam * (1.0 - 0.75 * uNight);
  float a = uAlpha * wet * sea * (0.6 + 0.25 * smoothstep(0.0, 0.4, vReach));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Flood {
  mesh: Mesh | null = null;
  /** Points along the flooded shores (scene x, z), for the spray. */
  shore: [number, number][] = [];
  private mat: ShaderMaterial | null = null;
  private building: Promise<void> | null = null;

  /** Build the flood sheet (once). */
  build(ctx: CityContext): Promise<void> {
    this.building ??= (async () => {
      const land = await ctx.data<{ land: Ring[]; holes?: Ring[] }>('land.json');
      if (!land?.land?.length) return;
      const geo = floodGeometry(ctx, [...land.land, ...(land.holes ?? [])], ctx.lite ? 6 : 3);
      if (!geo) return;
      const p = geo.getAttribute('position');
      const r = geo.getAttribute('aReach');
      // On the city's ground (terrain.ts: the quays a few metres up, the slopes behind): the sheet lies on the
      // streets, a metre or two deep, and stops short of ground the 1910 flood did not reach (above ~9 m over the Seine).
      if (hasGround()) {
        for (let i = 0; i < r.count; i++) {
          if (r.getX(i) <= 0) continue;
          const g = groundAt(p.getX(i), p.getZ(i));
          p.setY(i, p.getY(i) + g);
          if (g > MAX_GROUND) r.setX(i, 9);
        }
        p.needsUpdate = true;
        r.needsUpdate = true;
      }
      for (let i = 0; i < r.count; i++) if (r.getX(i) > -0.3 && r.getX(i) < 0.08 && Math.random() < 0.25) this.shore.push([p.getX(i), p.getZ(i)]);
      this.mat = new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        fog: true,
        transparent: true,
        depthWrite: false,
        uniforms: UniformsUtils.merge([
          UniformsLib.fog,
          { uRise: { value: 0 }, uAlpha: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 }, uSky: { value: new Color(0.4, 0.45, 0.5) }, uMud: { value: new Color(0.17, 0.14, 0.09) } },
        ]),
      });
      const m = new Mesh(geo, this.mat);
      m.frustumCulled = false;
      m.renderOrder = 1;
      m.visible = false;
      m.position.y = 0.05;
      ctx.root.add(m);
      this.mesh = m;
    })();
    return this.building;
  }

  /** rise 0..1 (how far inland), level: the water's height above the street (scene units; above the ground when the city has one), alpha 0..1. */
  set(ctx: CityContext, rise: number, level: number, alpha: number, t: number, night: number): void {
    const m = this.mesh;
    if (!m || !this.mat) return;
    m.visible = alpha > 0.002 && rise > 0.001;
    if (!m.visible) return;
    m.position.y = 0.04 + level;
    const u = this.mat.uniforms;
    u.uRise.value = rise;
    u.uAlpha.value = alpha;
    u.uTime.value = t;
    u.uNight.value = night;
    const fog = ctx.scene.fog;
    const sky = u.uSky.value as Color;
    if (fog instanceof Fog) sky.copy(fog.color).multiplyScalar(0.75);
    sky.r += 0.02;
    sky.g += 0.045;
    sky.b += 0.05;
    (u.uMud.value as Color).setRGB(0.17, 0.14, 0.09).multiplyScalar(1 - 0.8 * night);
  }

  dispose(): void {
    this.mesh?.geometry.dispose();
    this.mat?.dispose();
  }
}

/** The grid sheet over the zones: each vertex's reach (its distance inland over the zone's reach; negative over the water). */
function floodGeometry(ctx: CityContext, rings: Ring[], cell: number): BufferGeometry | null {
  const zones = ZONES.map(([ll, r, reach]) => {
    const [x, z] = ctx.toXZ(ll[0], ll[1]);
    return { x, z, r: r / 10, reach: reach / 10 };
  });
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const q of zones) {
    x0 = Math.min(x0, q.x - q.r);
    x1 = Math.max(x1, q.x + q.r);
    z0 = Math.min(z0, q.z - q.r);
    z1 = Math.max(z1, q.z + q.r);
  }
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;
  const N = nx * nz;
  // Edges of the rings in scene units, those near the grid only.
  const edges: number[] = [];
  for (const ring of rings) {
    let prev: [number, number] | null = null;
    for (let i = 0; i <= ring.length; i++) {
      const ll = ring[i % ring.length];
      const p = ctx.toXZ(ll[0], ll[1]);
      if (prev && !((prev[1] < z0 && p[1] < z0) || (prev[1] > z1 && p[1] > z1))) edges.push(prev[0], prev[1], p[0], p[1]);
      prev = p;
    }
  }
  // Land (1) or water (0), by even-odd scanlines over every ring (land and its holes).
  const land = new Uint8Array(N);
  const xs: number[] = [];
  for (let j = 0; j < nz; j++) {
    const z = z0 + j * cell;
    xs.length = 0;
    for (let e = 0; e < edges.length; e += 4) {
      const ax = edges[e],
        az = edges[e + 1],
        bx = edges[e + 2],
        bz = edges[e + 3];
      if (az > z !== bz > z) xs.push(ax + ((z - az) * (bx - ax)) / (bz - az));
    }
    xs.sort((a, b) => a - b);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      const i0 = Math.max(0, Math.ceil((xs[s] - x0) / cell));
      const i1 = Math.min(nx - 1, Math.floor((xs[s + 1] - x0) / cell));
      for (let i = i0; i <= i1; i++) land[j * nx + i] = 1;
    }
  }
  // Distance to the other side of the shore (chamfer, two passes), in cells.
  const dist = new Float32Array(N).fill(1e9);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i,
        v = land[k];
      if ((i > 0 && land[k - 1] !== v) || (i < nx - 1 && land[k + 1] !== v) || (j > 0 && land[k - nx] !== v) || (j < nz - 1 && land[k + nx] !== v)) dist[k] = 0.5;
    }
  const D = Math.SQRT2;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      let d = dist[k];
      if (i > 0) d = Math.min(d, dist[k - 1] + 1);
      if (j > 0) {
        d = Math.min(d, dist[k - nx] + 1);
        if (i > 0) d = Math.min(d, dist[k - nx - 1] + D);
        if (i < nx - 1) d = Math.min(d, dist[k - nx + 1] + D);
      }
      dist[k] = d;
    }
  for (let j = nz - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      let d = dist[k];
      if (i < nx - 1) d = Math.min(d, dist[k + 1] + 1);
      if (j < nz - 1) {
        d = Math.min(d, dist[k + nx] + 1);
        if (i < nx - 1) d = Math.min(d, dist[k + nx + 1] + D);
        if (i > 0) d = Math.min(d, dist[k + nx - 1] + D);
      }
      dist[k] = d;
    }
  // Each vertex's reach: inland distance over the zones' reach there (zones blend smoothly to nothing at their radius).
  const reach = new Float32Array(N).fill(9);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const x = x0 + i * cell,
        z = z0 + j * cell;
      let R = 0;
      for (const q of zones) {
        const d = Math.hypot(x - q.x, z - q.z) / q.r;
        if (d >= 1) continue;
        const f = d < 0.55 ? 1 : 1 - (d - 0.55) / 0.45;
        R = Math.max(R, q.reach * f * f * (3 - 2 * f));
      }
      if (R < 1) continue;
      const d = dist[k] * cell;
      reach[k] = land[k] ? d / R : -d / (SEA / 10);
    }
  // Cells with any corner in reach.
  const keep = (k: number) => reach[k] < 1.3 && reach[k] > -1.05;
  const index = new Int32Array(N).fill(-1);
  const pos: number[] = [];
  const att: number[] = [];
  const tri: number[] = [];
  const vert = (i: number, j: number) => {
    const k = j * nx + i;
    if (index[k] < 0) {
      index[k] = att.length;
      pos.push(x0 + i * cell, 0, z0 + j * cell);
      att.push(Math.max(-1.2, Math.min(1.5, reach[k])));
    }
    return index[k];
  };
  for (let j = 0; j + 1 < nz; j++)
    for (let i = 0; i + 1 < nx; i++) {
      const k = j * nx + i;
      if (!(keep(k) || keep(k + 1) || keep(k + nx) || keep(k + nx + 1))) continue;
      const a = vert(i, j),
        b = vert(i + 1, j),
        c = vert(i, j + 1),
        d = vert(i + 1, j + 1);
      tri.push(a, c, b, b, c, d);
    }
  if (!tri.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aReach', new BufferAttribute(new Float32Array(att), 1));
  g.setIndex(att.length > 65535 ? new BufferAttribute(new Uint32Array(tri), 1) : new BufferAttribute(new Uint16Array(tri), 1));
  return g;
}
