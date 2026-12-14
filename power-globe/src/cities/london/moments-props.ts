import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { env, rnd, type MomentKit } from '../../city/layers/moments';
import { Mode } from '../../city/layers/moments-particles';
import type { XZ } from '../../city/layers/moments-fire';

/**
 * Props for London's moments that the engine's kits don't have: the barrage
 * balloons of 1940 (winched up over the city as the raid begins, down again
 * after), and strings of festoon lights along the river walls.
 */

function balloonGeometry() {
  const body = new SphereGeometry(1, 14, 9);
  body.scale(0.42, 0.42, 1); // about 19 m by 8 m
  const fins = [0, 2.09, 4.19].map((a) => {
    const f = new BoxGeometry(0.04, 0.42, 0.42);
    f.translate(0, 0.32, 0.8);
    f.rotateZ(a);
    return f.toNonIndexed();
  });
  return mergeGeometries([body.toNonIndexed(), ...fins]);
}

export interface Balloons {
  /** Raise them around (cx, cz) over the moment; call step each frame. */
  start(k: MomentKit, center: XZ, radius: number, end: number): (t: number) => void;
  hide(): void;
  dispose(): void;
}

export function barrageBalloons(): Balloons {
  let mesh: InstancedMesh | null = null;
  let root: Group | null = null;
  const dummy = new Object3D();
  return {
    start(k, [cx, cz], radius, end) {
      const n = k.ctx.lite ? 18 : 44;
      if (!mesh) {
        mesh = new InstancedMesh(balloonGeometry(), new MeshStandardMaterial({ color: 0xb4b8bc, roughness: 0.55, metalness: 0.25 }), n);
        mesh.frustumCulled = false;
        mesh.name = 'barrage-balloons';
        root = k.ctx.root;
        root.add(mesh);
      }
      const m = mesh;
      m.visible = true;
      const list = Array.from({ length: n }, () => {
        const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * radius;
        return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, y: rnd(45, 150), d: rnd(0, 1.5), ph: rnd(0, 6.283), ry: rnd(-0.4, 0.4) };
      });
      return (t) => {
        list.forEach((b, i) => {
          const up = env(t, 0.2 + b.d, 3 + b.d, end - 2.5, end - 0.3);
          dummy.position.set(b.x, 2 + (b.y - 2) * up + Math.sin(t * 0.6 + b.ph) * 0.6, b.z);
          // They all head into the wind, swinging a little.
          dummy.rotation.set(Math.sin(t * 0.4 + b.ph) * 0.05, 2.4 + b.ry + Math.sin(t * 0.3 + b.ph) * 0.1, 0);
          dummy.scale.setScalar(up < 0.02 ? 0 : 1.2);
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      };
    },
    hide() {
      if (mesh) mesh.visible = false;
    },
    dispose() {
      if (!mesh) return;
      root?.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      mesh = null;
    },
  };
}

/**
 * Festoon lights at points (bulbs in a few colours): they come on one after
 * another over [on0, on1] and go out over [off0, off1]. Each bulb is re-lit
 * every `period` seconds with overlapping lives, so it burns steadily.
 * Returns the run's per-frame step.
 */
export function festoons(k: MomentKit, pts: XZ[], on: [number, number], off: [number, number], colours: [number, number, number][], size = 1.1, y = 1.2, period = 1.6): (t: number) => void {
  const bulbs = pts.map(([x, z], i) => ({ x, z, c: colours[i % colours.length], at: on[0] + (on[1] - on[0]) * (i / Math.max(1, pts.length - 1)) * 0.6 + rnd(0, (on[1] - on[0]) * 0.4), next: 0 }));
  for (const b of bulbs) b.next = b.at;
  return (t) => {
    for (const b of bulbs) {
      if (t < b.next || t > off[1]) continue;
      const out = 1 - Math.max(0, Math.min(1, (t - off[0]) / (off[1] - off[0])));
      const w = 0.55 * out;
      k.light.emit({ x: b.x, y, z: b.z, life: period * 2, s0: size, s1: size, r: b.c[0] * w, g: b.c[1] * w, b: b.c[2] * w, a: 1 });
      b.next += period;
    }
  };
}

/** Pick about `n` of the points, spread out. */
export const thin = <T>(pts: T[], n: number): T[] => (pts.length <= n ? pts : pts.filter((_, i) => i % Math.ceil(pts.length / n) === 0));


const SHELL_COLOURS: [number, number, number][] = [[1.6, 0.25, 0.2], [0.3, 0.7, 1.8], [1.7, 1.25, 0.35], [0.35, 1.6, 0.5], [1.5, 1.4, 1.35], [1.3, 0.35, 1.5], [1.7, 0.7, 0.15]];

/**
 * One firework shell, as the engine's `firework` but sized for a city seen
 * from kilometres away: fewer, dimmer sparks, a chosen height, so a show of
 * many reads as separate coloured bursts instead of one white glow.
 */
export function shell(k: MomentKit, x: number, z: number, delay: number, o: { height?: number; sparks?: number; bright?: number; radius?: number; colour?: [number, number, number]; size?: number } = {}): void {
  const kk = 0.9;
  const tf = rnd(1.3, 1.6);
  const height = (o.height ?? 38) * rnd(0.85, 1.1);
  const v0 = (height * kk) / (1 - Math.exp(-kk * tf));
  k.light.emit({ x, y: 3, z, vy: v0, drag: kk, life: tf, s0: 3, s1: 2, r: 1.6, g: 1.2, b: 0.7, a: 1, mode: Mode.Spark, delay });
  const y = 3 + height;
  const [r, g, b] = (o.colour ?? SHELL_COLOURS[Math.floor(Math.random() * SHELL_COLOURS.length)]).map((c) => c * (o.bright ?? 1));
  const n = Math.round((o.sparks ?? 70) * (k.ctx.lite ? 0.5 : 1));
  const sp = (o.radius ?? 30) * 1.6 * rnd(0.9, 1.1);
  const s = o.size ?? 5;
  for (let i = 0; i < n; i++) {
    const u = rnd(-1, 1), a = rnd(0, 6.283), c = Math.sqrt(1 - u * u);
    k.light.emit({ x, y, z, vx: Math.cos(a) * c * sp, vy: u * sp, vz: Math.sin(a) * c * sp, drag: 1.5, buoy: -6, life: rnd(1.8, 2.5), s0: s, s1: s * 0.5, r, g, b, a: 1, mode: Mode.Spark, delay: delay + tf });
  }
  k.smoke.emit({ x, y, z, life: 6, s0: 15, s1: 50, r: 0.7, g: 0.7, b: 0.72, a: 0.1, wind: 1, delay: delay + tf });
}

/** n shells over [t0, t0 + span] from sites [x, z, weight], scattered within `spread`. */
export function shells(k: MomentKit, sites: [number, number, number][], n: number, t0: number, span: number, spread: number, o: Parameters<typeof shell>[4] = {}): void {
  const total = sites.reduce((s, x) => s + x[2], 0);
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total;
    let site = sites[sites.length - 1];
    for (const s of sites) if ((r -= s[2]) < 0) {
      site = s;
      break;
    }
    shell(k, site[0] + rnd(-spread, spread), site[1] + rnd(-spread, spread), t0 + (i / n) * span + rnd(0, 0.25), o);
  }
}
