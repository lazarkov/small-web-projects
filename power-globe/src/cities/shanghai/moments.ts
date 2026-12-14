import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { CityLayer } from '../../city/types';
import {
  chimneySmoke,
  dustPuffs,
  env,
  fireRun,
  fireworks,
  hearthSmoke,
  momentsLayer,
  raidRun,
  ringAround,
  rnd,
  type Destruction,
  type MomentHandler,
  type MomentRun,
} from '../../city/layers/moments';

/**
 * Shanghai's moments, acted out by the generic moments layer when their card
 * comes up - war shown without harm (smoke, searchlights, the glow of fires,
 * then the burned ground of destruction.json):
 * - 'battle-1932': the night of 28 January, Zhabei - searchlights, distant
 *   aircraft, fires and smoke north of the settlements;
 * - 'battle-1937': August - a pall of smoke over Zhabei, Hongkou and Nanshi;
 * - 'liberation-1949': 27 May - the last smoke on Suzhou Creek clears, then
 *   firecrackers and red-and-gold bursts over Nanjing Road;
 * - 'pudong-1990': tower cranes rise across the farmland and wharves of
 *   Lujiazui, with construction dust;
 * - 'expo-2010': the opening night - fireworks along both banks of the Expo;
 * - 'bund-lights': the skyline at night, searchlights sweeping from the tops
 *   of the Lujiazui towers, fireworks over the river.
 * Between moments: kitchen smoke over the old town, mill chimneys along
 * Suzhou Creek and the Yangshupu riverside (1890s-1980s).
 */

type LL = [number, number];

const FALLBACK: Destruction[] = [
  { id: 'battle-1932', year: 1932.08, rebuilt: 1936, rings: [[[121.4474, 31.2539], [121.4735, 31.2519], [121.4755, 31.2649], [121.4474, 31.2669]]] },
  { id: 'battle-1937', year: 1937.62, rebuilt: 1950, rings: [[[121.4374, 31.2519], [121.4775, 31.2499], [121.4805, 31.2699], [121.4354, 31.2718]]] },
];

const battle1932: MomentHandler = (k) => {
  const [tx, tz] = k.ctx.toXZ(121.4604, 31.2589);
  k.wind.set(-4, 0, -2);
  return raidRun(k, {
    target: [tx, tz],
    dir: [-0.6, 0.8],
    end: 12.5,
    fire: {
      rings: k.ringsFor('battle-1932'),
      origins: [{ x: tx - 60, z: tz + 30, t: 1.2 }, { x: tx + 90, z: tz - 40, t: 2.0 }, { x: tx - 130, z: tz - 70, t: 2.6 }, { x: tx + 30, z: tz + 90, t: 3.2 }],
      wind: [-0.8, -0.6],
      spread: 5,
      burn: 5,
      cells: Math.round(k.budget() * 0.4),
      pall: 0.8,
      power: 0.28,
    },
  });
};

const battle1937: MomentHandler = (k) => {
  k.wind.set(3, 0, 2);
  const rings = k.ringsFor('battle-1937');
  const z = k.at(121.4574, 31.2609, 0.5), h = k.at(121.5056, 31.264, 2.5), n = k.at(121.4835, 31.214, 4), p = k.at(121.5106, 31.2271, 5);
  // Smoke from the far shore too: the river forts and Pudong's wharves.
  return fireRun(k, { rings, origins: [z, { ...z, x: z.x + 50, t: 1.5 }, h, n, p], wind: [0.8, 0.6], spread: 7, burn: 5.5, cells: k.budget(), power: 0.55, pall: 1.8, smoke: [0.2, 0.19, 0.18] }, { end: 12.5 });
};

const liberation: MomentHandler = (k) => {
  // The last fighting was along Suzhou Creek: a little smoke that drifts off, then the celebrations.
  const creek = k.xz([121.4715, 31.2464]);
  dustPuffs(k, [ringAround(creek[0], creek[1], 70, 18, 8)], k.ctx.lite ? 12 : 30, 0.2, 2.5, [0.42, 0.4, 0.38], 0.8);
  const [nx, nz] = k.xz([121.4725, 31.2374]);
  const [bx, bz] = k.xz([121.486, 31.242]);
  // Firecrackers over Nanjing Road: small bright pops low over the roofs.
  for (let i = 0; i < (k.ctx.lite ? 50 : 140); i++) {
    const t = rnd(4, 10.5);
    const u = Math.random();
    const x = nx + (bx - nx) * u + rnd(-15, 15), z = nz + (bz - nz) * u + rnd(-12, 12);
    k.light.emit({ x, y: rnd(2, 5), z, vy: rnd(1, 4), vx: rnd(-2, 2), vz: rnd(-2, 2), life: rnd(0.25, 0.6), s0: 3, s1: 1, r: 2.4, g: 1.4, b: 0.5, a: 1, delay: t });
    k.smoke.emit({ x, y: 4, z, life: 4, s0: 6, s1: 22, r: 0.8, g: 0.78, b: 0.76, a: 0.18, wind: 1, delay: t });
  }
  fireworks(k, [[bx, bz, 1]], k.ctx.lite ? 6 : 12, 6.5, 4.5, 30);
  return { end: 12, step: () => {} };
};

/** Tower cranes, merged: a lattice mast (as a slim box), the jib, the counter-jib and its weight. Metres in scene units (10 m). */
function craneMesh(n: number): InstancedMesh {
  const mast = new BoxGeometry(0.25, 1, 0.25).translate(0, 0.5, 0);
  const jib = new BoxGeometry(5, 0.16, 0.18).translate(1.6, 1.02, 0);
  const cab = new BoxGeometry(0.5, 0.35, 0.5).translate(-0.9, 1.0, 0);
  const geo = mergeGeometries([mast, jib, cab])!;
  const mat = new MeshStandardMaterial({ color: new Color(0xd8a21c), roughness: 0.6, metalness: 0.4 });
  const m = new InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  m.castShadow = true;
  return m;
}

const pudong1990: MomentHandler = (k): MomentRun => {
  const n = k.ctx.lite ? 14 : 26;
  const cranes = craneMesh(n);
  k.ctx.root.add(cranes);
  const sites = Array.from({ length: n }, () => {
    // Lujiazui's tip and the first blocks of Century Avenue.
    const [x, z] = k.xz([121.5 + rnd(0, 0.022), 31.229 + rnd(0, 0.014)]);
    return { x, z, h: rnd(6, 16), t0: rnd(0.5, 5), ry: rnd(0, 6.283), sw: rnd(0.2, 0.5) };
  });
  const [cx, cz] = k.xz([121.5056, 31.238]);
  dustPuffs(k, [ringAround(cx, cz, 110, 80, 10)], k.ctx.lite ? 25 : 60, 1, 9, [0.55, 0.5, 0.42], 0.7);
  const dummy = new Object3D();
  return {
    end: 13,
    step(t) {
      const fade = 1 - env(t, 11.5, 11.6, 12.4, 13);
      sites.forEach((s, i) => {
        const g = Math.max(0, Math.min(1, (t - s.t0) / 3)) * fade;
        const h = Math.max(0.001, s.h * g);
        dummy.position.set(s.x, 0, s.z);
        dummy.rotation.set(0, s.ry + Math.sin(t * s.sw) * 0.6, 0);
        // the mast grows; the jib keeps its size (scale only y)
        dummy.scale.set(g > 0 ? 1 : 0.001, h, g > 0 ? 1 : 0.001);
        dummy.updateMatrix();
        cranes.setMatrixAt(i, dummy.matrix);
      });
      cranes.instanceMatrix.needsUpdate = true;
    },
    stop() {
      cranes.removeFromParent();
      cranes.geometry.dispose();
      (cranes.material as MeshStandardMaterial).dispose();
    },
  };
};

const expo2010: MomentHandler = (k): MomentRun => {
  const [px, pz] = k.xz([121.4879, 31.1886]); // the China Pavilion, Pudong bank
  const [wx, wz] = k.xz([121.4725, 31.19]); // the Puxi bank
  const [rx, rz] = k.xz([121.4815, 31.194]); // over the river
  k.wind.set(2, 0, 1);
  fireworks(k, [[rx, rz, 0.5], [px, pz, 0.3], [wx, wz, 0.2]], k.ctx.lite ? 26 : 48, 0.8, 10.5, 60);
  return { end: 13, step: (t) => { k.fx.dim = env(t, 0, 1, 12, 13); } };
};

const bundLights: MomentHandler = (k): MomentRun => {
  const tops: [LL, number][] = [[[121.5011, 31.2355], 63], [[121.5033, 31.2366], 49], [[121.5006, 31.2375], 42], [[121.4953, 31.2417], 35]];
  const { beams } = k;
  beams.group.visible = true;
  const bases = beams.beams.map((_, i) => {
    const [ll, h] = tops[i % tops.length];
    const [x, z] = k.xz(ll);
    return { x: x + rnd(-1.5, 1.5), z: z + rnd(-1.5, 1.5), y: h, ph: rnd(0, 6.283) };
  });
  const [rx, rz] = k.xz([121.4905, 31.2405]);
  fireworks(k, [[rx, rz, 1]], k.ctx.lite ? 10 : 22, 5, 6, 40);
  return {
    end: 13,
    step(t) {
      k.fx.dim = env(t, 0, 1, 12, 13);
      beams.material.uniforms.uAlpha.value = 0.12 * env(t, 0.8, 2, 11, 12.5);
      beams.beams.forEach((b, i) => {
        const s = bases[i];
        b.position.set(s.x, s.y, s.z);
        const az = s.ph + t * 0.45 * (i % 2 ? 1 : -1);
        const el = 1.05 + 0.25 * Math.sin(t * 0.6 + s.ph);
        b.lookAt(s.x + Math.cos(az) * Math.cos(el), s.y + Math.sin(el), s.z + Math.sin(az) * Math.cos(el));
        b.scale.set(30, 30, 900);
      });
    },
    stop() {
      beams.group.visible = false;
    },
  };
};

const MILLS: LL[] = [
  [121.4274, 31.2468], [121.4404, 31.2489], [121.4534, 31.2529], [121.5156, 31.2601], [121.5307, 31.2641], [121.5437, 31.2701], [121.5006, 31.262], [121.4504, 31.1779], [121.4705, 31.182],
];

export function moments(): CityLayer {
  return momentsLayer({
    handlers: {
      'battle-1932': battle1932,
      'battle-1937': battle1937,
      'liberation-1949': liberation,
      'pudong-1990': pudong1990,
      'expo-2010': expo2010,
      'bund-lights': bundLights,
    },
    fallback: FALLBACK,
    ambient: [chimneySmoke(MILLS, [1885, 1900, 1975, 1995]), hearthSmoke([1291, 1320, 1930, 1960], 900)],
  });
}
