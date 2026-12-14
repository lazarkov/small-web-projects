import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { groundAt } from '../../city/ground';
import { rnd, type MomentKit } from '../../city/layers/moments';
import type { CityContext } from '../../city/types';

/**
 * The Los Angeles Aqueduct's Cascades at Sylmar (opened 5 November 1913):
 * a stepped concrete chute down the foothill at the north edge of the San
 * Fernando Valley, and the open channel from its foot to the San Fernando
 * reservoir. The chute rises with its construction (1911-1913); the water
 * runs in it from the opening day on. In the moment 'aqueduct-1913' the
 * first water tumbles down the steps - white water, spray and a drifting
 * mist - and runs on along the channel to the reservoir.
 *
 * The map's ground falls to 0 at its edge (CityConfig.ground), and the
 * Cascades stand right at it, so the chute brings its own foothill: a
 * scrub-covered spur under it, on top of whatever ground is there.
 */

type LL = [number, number];

// The chute, top to foot, and the channel on to the reservoir (Van Norman lakes).
const TOP: LL = [-118.4952, 34.2988];
const FOOT: LL = [-118.4968, 34.2948];
const POOL: LL = [-118.4915, 34.2905];
const DROP = 7.5; // scene units (75 m)
const BUILT: [number, number] = [1911.6, 1913.6];
const OPENED = 1913.84;

const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export interface Cascades {
  init(ctx: CityContext): void;
  setYear(year: number): void;
  update(t: number, dt: number): void;
  /** Drive the water's front (0: dry, 1: at the foot, 2: at the reservoir), or null to follow the year. */
  front(f: number | null): void;
  /** Feed spray and mist for this frame (the kit's pools). */
  spray(k: MomentKit, dt: number, level: number): void;
  dispose(): void;
}

export function cascades(): Cascades {
  const group = new Group();
  group.name = 'aqueduct-cascades';
  let chute: Group;
  let water: Mesh;
  let channel: Mesh;
  let lining: Mesh | null = null;
  let year = 1800;
  let driven: number | null = null;
  let played = false;
  let top = new Vector3();
  let foot = new Vector3();
  let pool = new Vector3();
  let acc = 0;
  const mats: MeshStandardMaterial[] = [];
  const geos: BufferGeometry[] = [];

  /** The spur the chute runs down: a ridge rising to the chute's top and falling away behind it. */
  function spur(ctx: CityContext, dir: Vector3, side: Vector3, len: number, drop: number): Mesh {
    const nu = 24, nv = 14;
    const back = 1.7; // the ridge runs on beyond the top, then falls away
    const half = 32;
    const pos = new Float32Array(nu * nv * 3);
    const col = new Float32Array(nu * nv * 3);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const s = (i / (nu - 1)) * back * 1.25 - 0.1; // along, 0 at the foot, 1 at the top
        const o = (j / (nv - 1) - 0.5) * 2; // across, -1..1
        const ridge = s < 1 ? Math.max(0, s) : Math.max(0, 1 - (s - 1) / (back - 1) * 0.55);
        const w = half * (0.7 + 0.5 * Math.min(1, Math.max(0, s)));
        const fall = Math.max(0, 1 - Math.abs(o)) ** 1.4;
        const x = foot.x + dir.x * s * len + side.x * o * w;
        const z = foot.z + dir.z * s * len + side.z * o * w;
        const gr = groundAt(x, z);
        const k = (j * nu + i) * 3;
        pos[k] = x;
        pos[k + 1] = gr + Math.max(0, foot.y + drop * ridge - gr) * fall + 0.06 * Math.sin(i * 1.7 + j * 2.3) - 0.15;
        pos[k + 2] = z;
        // Chaparral: dusky sage scrub, patchy, with bare tan earth showing through.
        const g = 0.85 + 0.15 * Math.sin(i * 3.1 + j * 1.3);
        const bare = 0.5 + 0.5 * Math.sin(i * 1.9 + j * 2.7 + Math.sin(i * 0.7) * 2);
        // (linear colours, dark enough that the sunlit slope still reads as scrub, not sand)
        col[k] = (0.075 + 0.06 * bare) * g;
        col[k + 1] = (0.1 + 0.025 * bare) * g;
        col[k + 2] = (0.04 + 0.015 * bare) * g;
      }
    const idx: number[] = [];
    for (let j = 0; j < nv - 1; j++)
      for (let i = 0; i < nu - 1; i++) {
        const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Face up whichever way the winding came out.
    const n = g.getAttribute('normal');
    let up = 0;
    for (let i = 0; i < n.count; i++) up += n.getY(i);
    if (up < 0) {
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    geos.push(g);
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
    mats.push(m);
    const mesh = new Mesh(g, m);
    mesh.receiveShadow = !ctx.lite;
    return mesh;
  }

  function place(): void {
    const built = smooth(BUILT[0], BUILT[1], year);
    chute.scale.set(1, Math.max(1e-3, built), 1);
    chute.visible = built > 0.001;
    const f = driven ?? (year >= OPENED || (played && year >= 1913) ? 2 : 0);
    water.visible = f > 0.001;
    water.scale.set(1, 1, Math.max(1e-3, Math.min(1, f)));
    channel.visible = f > 1.001;
    channel.scale.set(1, 1, Math.max(1e-3, Math.min(1, f - 1)));
  }

  return {
    init(ctx) {
      ctx.root.add(group);
      const [tx, tz] = ctx.toXZ(TOP[0], TOP[1]);
      const [fx, fz] = ctx.toXZ(FOOT[0], FOOT[1]);
      const [px, pz] = ctx.toXZ(POOL[0], POOL[1]);
      const base = Math.max(groundAt(fx, fz), 0);
      foot = new Vector3(fx, base, fz);
      top = new Vector3(tx, Math.max(groundAt(tx, tz), base + DROP), tz);
      pool = new Vector3(px, groundAt(px, pz) + 0.05, pz);
      const dir = new Vector3(tx - fx, 0, tz - fz);
      const len = dir.length();
      dir.normalize();
      const side = new Vector3(-dir.z, 0, dir.x);
      const drop = top.y - foot.y;
      group.add(spur(ctx, dir, side, len, drop));

      // The chute: a stepped concrete channel down the spur's crest, 9 m wide with low walls.
      const concrete = new MeshStandardMaterial({ color: 0xc8c1b1, roughness: 0.85 });
      mats.push(concrete);
      const steps = 16;
      const slope = new Vector3().subVectors(top, foot);
      const sl = slope.length();
      const parts: BufferGeometry[] = [];
      for (let i = 0; i < steps; i++) {
        const y = (drop * (i + 0.5)) / steps;
        parts.push(new BoxGeometry(1.1, y + 0.25, len / steps + 0.02).translate(0, (y + 0.25) / 2 - 0.25, (len * (i + 0.5)) / steps));
      }
      // The side walls follow the slope.
      for (const sx of [-0.55, 0.55]) {
        const w = new BoxGeometry(0.12, 0.45, sl);
        w.rotateX(-Math.atan2(drop, len));
        w.translate(sx, drop / 2 + 0.2, len / 2);
        parts.push(w);
      }
      const cg = mergeGeometries(parts.map((p) => p.toNonIndexed()));
      geos.push(cg);
      chute = new Group();
      const cm = new Mesh(cg, concrete);
      cm.castShadow = cm.receiveShadow = !ctx.lite;
      chute.add(cm);
      // The chute's frame: origin at the foot, +z up the slope (horizontally), y up.
      chute.position.copy(foot);
      chute.lookAt(foot.clone().add(dir));
      group.add(chute);

      // The white water, from the top down: a ribbon on the steps (scale.z is how far the front has come).
      const wm = new MeshStandardMaterial({ color: 0xe8f0f4, emissive: 0x2a3a44, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.92, depthWrite: false });
      mats.push(wm);
      const wg = new PlaneGeometry(0.9, sl).rotateX(-Math.PI / 2).translate(0, 0, sl / 2);
      geos.push(wg);
      water = new Mesh(wg, wm);
      const lift = new Vector3(0, 0.3, 0);
      water.position.copy(top).add(lift);
      water.lookAt(foot.clone().add(lift));
      water.renderOrder = 3;
      group.add(water);

      // The channel to the reservoir, on the valley floor.
      const chm = new MeshStandardMaterial({ color: 0x5f7f8c, roughness: 0.25, metalness: 0.1 });
      mats.push(chm);
      const cl = Math.hypot(px - fx, pz - fz);
      const chg = new PlaneGeometry(1.4, cl).rotateX(-Math.PI / 2).translate(0, 0, cl / 2);
      geos.push(chg);
      channel = new Mesh(chg, chm);
      channel.position.set(fx, Math.max(groundAt(fx, fz), groundAt(px, pz)) + 0.08, fz);
      channel.lookAt(px, channel.position.y, pz);
      group.add(channel);
      // A concrete lining either side of the channel.
      const lg = new BoxGeometry(2.0, 0.08, cl).translate(0, -0.03, cl / 2);
      geos.push(lg);
      lining = new Mesh(lg, concrete);
      lining.position.copy(channel.position);
      lining.quaternion.copy(channel.quaternion);
      group.add(lining);
      place();
    },
    setYear(y) {
      year = y;
      if (Math.abs(y - 1913.8) > 3) played = false;
      if (lining) lining.visible = y >= BUILT[1];
      if (chute) place();
    },
    update() {
      if (driven !== null && chute) place();
    },
    front(f) {
      driven = f;
      if (f !== null) played = true;
      if (chute) place();
    },
    spray(k, dt, level) {
      if (!chute || level <= 0) return;
      const f = driven ?? 2;
      const lite = k.ctx.lite;
      acc += dt * level * (lite ? 30 : 75);
      const reach = Math.min(1, f);
      while (acc >= 1) {
        acc--;
        // Somewhere on the wet part of the chute, most at the front.
        const u = Math.random() < 0.45 ? reach : Math.random() * reach;
        const p = new Vector3().lerpVectors(top, foot, u);
        const front = Math.abs(u - reach) < 0.02 && reach < 1;
        k.smoke.emit({ x: p.x + rnd(-0.8, 0.8), y: p.y + 0.3, z: p.z + rnd(-0.8, 0.8), vx: rnd(-0.6, 0.6), vy: rnd(0.6, 1.6), vz: rnd(-0.6, 0.6), drag: 0.5, life: rnd(2, 3.5), s0: front ? 1.6 : 0.9, s1: front ? 6 : 3.5, r: 0.93, g: 0.95, b: 0.97, a: front ? 0.45 : 0.25, wind: 0.6 });
        if (Math.random() < 0.5) k.light.emit({ x: p.x + rnd(-0.5, 0.5), y: p.y + 0.25, z: p.z + rnd(-0.5, 0.5), vy: rnd(1, 3), buoy: -5, life: rnd(0.4, 0.8), s0: 0.6, s1: 0.3, r: 0.6, g: 0.65, b: 0.7, a: 0.5 });
      }
      // The front running along the channel: a ripple of glints.
      if (f > 1 && f < 2) {
        const p = new Vector3().lerpVectors(foot, pool, f - 1);
        for (let i = 0; i < (lite ? 1 : 3); i++) k.light.emit({ x: p.x + rnd(-1, 1), y: p.y + 0.2, z: p.z + rnd(-1, 1), life: 0.6, s0: 2.2, s1: 1, r: 0.6, g: 0.7, b: 0.8, a: 0.6 });
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      group.removeFromParent();
    },
  };
}
