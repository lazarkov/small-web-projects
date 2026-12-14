import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  InstancedMesh,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RGBAFormat,
  UnsignedByteType,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { env, rnd, type MomentKit, type MomentRun } from '../../city/layers/moments';
import { Mode } from '../../city/layers/moments-particles';
import type { XZ } from '../../city/layers/moments-fire';
import { onRiver, riverGrid, wet, type RiverGrid } from './moments-river';

/**
 * The Great Frost fair of 1683-84: the Thames frozen above the narrow arches
 * of Old London Bridge, broken floes below it; a street of booths, "Blanket
 * Fair", across the ice from the Temple Stairs to the Southwark side and a
 * second row off the Three Cranes; people walking on the ice, smoke from the
 * booths' stoves, the ox roasting on the river, a cold mist and a little snow.
 * Built the first time it plays (from the land layer's mask of the river in
 * 1684), shown for the moment's length, then hidden.
 */

type LL = [number, number];

const YEAR = 1684;
// The stretch: Westminster to the Tower (scene metres per cell: 10).
const SW: LL = [-0.132, 51.4985];
const NE: LL = [-0.0735, 51.5125];
const BRIDGE_LON = -0.0877; // Old London Bridge: frozen above, floes below
const WEST_FADE: [number, number] = [-0.132, -0.126];
const STREETS: [LL, LL][] = [
  [[-0.1101, 51.5113], [-0.1046, 51.5064]], // Temple Stairs to the Southwark side: Blanket Fair
  [[-0.0932, 51.5102], [-0.0951, 51.5072]], // off the Three Cranes, Vintry, to Bankside
];
const OX: LL = [-0.1078, 51.5093];

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number) => 0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1, y * 2.1) + 0.15 * vnoise(x * 4.3, y * 4.3);
const sstep = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** The ice sheet: one plane over the stretch, its colour and cover in one texture. */
function iceMesh(g: RiverGrid, toLon: (x: number) => number): Mesh {
  const { w, h } = g;
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    // Texture row 0 is the south edge (v = 0); grid row 0 is the north.
    const gj = h - 1 - j;
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      if (!wet(g, i, gj)) continue;
      const lon = toLon(g.x0 + (i + 0.5) * g.step);
      const n1 = fbm(i * 0.06, gj * 0.06);
      const n2 = vnoise(i * 0.5, gj * 0.5);
      let a = sstep(WEST_FADE[0], WEST_FADE[1], lon);
      if (lon > BRIDGE_LON) {
        // Below the bridge: broken floes in open water, thinning downstream.
        const floe = fbm(i * 0.22 + 7, gj * 0.22 + 3);
        a *= sstep(0.5 + (lon - BRIDGE_LON) * 9, 0.56 + (lon - BRIDGE_LON) * 9, floe);
      }
      // Snow-covered ice, with grey-blue patches of bare ice and the odd ridge.
      const snow = sstep(0.38, 0.62, n1);
      const ridge = Math.abs(Math.sin(n1 * 40)) < 0.08 ? 0.86 : 1;
      const r = (0.56 + 0.28 * snow + 0.04 * n2) * ridge;
      const gg = (0.63 + 0.24 * snow + 0.04 * n2) * ridge;
      const b = (0.71 + 0.19 * snow + 0.03 * n2) * ridge;
      data[o] = Math.min(255, r * 255);
      data[o + 1] = Math.min(255, gg * 255);
      data[o + 2] = Math.min(255, b * 255);
      data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  const geo = new PlaneGeometry(w * g.step, h * g.step);
  geo.rotateX(-Math.PI / 2);
  const mat = new MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new Mesh(geo, mat);
  m.position.set(g.x0 + (w * g.step) / 2, 0.16, g.z0 + (h * g.step) / 2);
  m.renderOrder = 1;
  m.receiveShadow = true;
  m.name = 'frost-ice';
  return m;
}

/** A booth: a box with a pitched canvas roof, 1 x 1 x 1.6, its ridge along x. */
function boothGeometry(): BufferGeometry {
  const box = new BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const roof = new BufferGeometry();
  // A triangular prism from y 1 to 1.6.
  const p = [
    [-0.55, 1, -0.55], [0.55, 1, -0.55], [0.55, 1.6, 0], [-0.55, 1.6, 0],
    [-0.55, 1, 0.55], [0.55, 1, 0.55],
  ];
  const tri = (a: number, b: number, c: number) => [...p[a], ...p[b], ...p[c]];
  const pos = [
    ...tri(0, 3, 2), ...tri(0, 2, 1), // north slope
    ...tri(4, 5, 2), ...tri(4, 2, 3), // south slope
    ...tri(0, 4, 3), // west gable
    ...tri(1, 2, 5), // east gable
  ];
  roof.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  roof.computeVertexNormals();
  roof.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const merged = mergeGeometries([box.toNonIndexed(), roof]);
  merged.computeVertexNormals();
  return merged;
}

const BOOTH_COLOURS = [0xd8cfbd, 0xcfc4ad, 0xe2dccd, 0x9b3b2c, 0x6f4a33, 0x3f5168, 0xb9a27a, 0x8c2f2a];
const CROWD_COLOURS = [0x2a2522, 0x3a2e26, 0x1f2328, 0x4a3b2e, 0x5a2a24, 0x2e3440, 0x6b5a45];

interface Booth {
  x: number;
  z: number;
  ry: number;
  d: number;
  smoke: boolean;
  acc: number;
}
interface Walker {
  x: number;
  z: number;
  vx: number;
  vz: number;
  d: number;
}

export interface Frost {
  play(k: MomentKit): MomentRun;
  dispose(): void;
}

export function frostFair(): Frost {
  let built: { g: RiverGrid; ice: Mesh; booths: InstancedMesh; crowd: InstancedMesh; boothList: Booth[]; walkers: Walker[]; ox: XZ } | null = null;
  let root: Group | null = null;

  function build(k: MomentKit) {
    const ctx = k.ctx;
    const toXZ = (lon: number, lat: number) => ctx.toXZ(lon, lat);
    const g = riverGrid(toXZ, SW, NE, YEAR, 1);
    const ice = iceMesh(g, (x) => ctx.toLonLat(x, 0)[0]);
    // The booths, both sides of each street, where the ice is.
    const boothList: Booth[] = [];
    const walkers: Walker[] = [];
    const lanes: { a: XZ; b: XZ; len: number; dir: XZ }[] = [];
    for (const [A, B] of STREETS) {
      const a = k.xz(A), b = k.xz(B);
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const dir: XZ = [dx / len, dz / len];
      lanes.push({ a, b, len, dir });
      const ry = Math.atan2(-dz, dx); // the booth's x axis along the street
      for (let s = 0; s < len; s += rnd(0.85, 1.15)) {
        for (const side of [-1, 1]) {
          if (Math.random() < 0.12) continue; // a gap between booths
          const off = side * rnd(0.85, 1.05);
          const x = a[0] + dir[0] * s - dir[1] * off;
          const z = a[1] + dir[1] * s + dir[0] * off;
          if (!onRiver(g, x, z) || !onRiver(g, x + 2, z) || !onRiver(g, x - 2, z) || !onRiver(g, x, z + 2) || !onRiver(g, x, z - 2)) continue;
          boothList.push({ x, z, ry: ry + rnd(-0.06, 0.06), d: (s / len) * 1.6 + rnd(0, 0.4), smoke: Math.random() < 0.3, acc: Math.random() });
        }
      }
    }
    // A few booths and stalls scattered off the streets (skittles, coaches, a printing press).
    const [ox, oz] = k.xz(OX);
    for (let n = 0, tries = 0; n < 26 && tries < 600; tries++) {
      const x = ox + rnd(-60, 60), z = oz + rnd(-35, 35);
      if (!onRiver(g, x, z) || !onRiver(g, x + 3, z) || !onRiver(g, x - 3, z) || !onRiver(g, x, z + 3) || !onRiver(g, x, z - 3)) continue;
      if (boothList.some((b) => Math.hypot(b.x - x, b.z - z) < 1.6)) continue;
      boothList.push({ x, z, ry: rnd(0, 3.14), d: rnd(0.5, 2.2), smoke: Math.random() < 0.25, acc: Math.random() });
      n++;
    }
    // People on the ice: along the streets, and scattered around the fair.
    const nWalk = ctx.lite ? 260 : 900;
    for (let n = 0, tries = 0; n < nWalk && tries < nWalk * 20; tries++) {
      let x: number, z: number, vx: number, vz: number;
      const sp = rnd(0.06, 0.14); // 0.6-1.4 m/s
      if (Math.random() < 0.55) {
        const L = lanes[Math.random() < 0.75 ? 0 : lanes.length - 1];
        const s = rnd(0, L.len), off = rnd(-0.5, 0.5);
        x = L.a[0] + L.dir[0] * s - L.dir[1] * off;
        z = L.a[1] + L.dir[1] * s + L.dir[0] * off;
        const way = Math.random() < 0.5 ? -1 : 1;
        vx = L.dir[0] * sp * way;
        vz = L.dir[1] * sp * way;
      } else {
        x = ox + rnd(-90, 90);
        z = oz + rnd(-45, 45);
        const a = rnd(0, 6.283);
        vx = Math.cos(a) * sp;
        vz = Math.sin(a) * sp;
      }
      if (!onRiver(g, x, z) || !onRiver(g, x + 1.5, z) || !onRiver(g, x - 1.5, z)) continue;
      walkers.push({ x, z, vx, vz, d: rnd(0, 1.8) });
      n++;
    }

    const boothMat = new MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
    const booths = new InstancedMesh(boothGeometry(), boothMat, Math.max(1, boothList.length));
    booths.count = boothList.length;
    const c = new Color();
    boothList.forEach((_, i) => booths.setColorAt(i, c.setHex(BOOTH_COLOURS[Math.floor(Math.random() * BOOTH_COLOURS.length)])));
    booths.castShadow = !ctx.lite;
    booths.receiveShadow = !ctx.lite;
    booths.frustumCulled = false;
    booths.name = 'frost-booths';

    const fig = new CylinderGeometry(0.5, 0.42, 1, 5, 1);
    fig.translate(0, 0.5, 0);
    const crowd = new InstancedMesh(fig, new MeshStandardMaterial({ roughness: 0.95 }), Math.max(1, walkers.length));
    crowd.count = walkers.length;
    walkers.forEach((_, i) => crowd.setColorAt(i, c.setHex(CROWD_COLOURS[Math.floor(Math.random() * CROWD_COLOURS.length)])));
    crowd.instanceMatrix.setUsage(DynamicDrawUsage);
    crowd.frustumCulled = false;
    crowd.name = 'frost-crowd';

    root = ctx.root;
    for (const m of [ice, booths, crowd]) {
      m.visible = false;
      root.add(m);
    }
    built = { g, ice, booths, crowd, boothList, walkers, ox: [ox, oz] };
  }

  const dummy = new Object3D();

  return {
    play(k) {
      if (!built) build(k);
      const B = built!;
      const END = 16;
      const lite = k.ctx.lite;
      B.ice.visible = B.booths.visible = B.crowd.visible = true;
      k.wind.set(1.2, 0, 0.6); // still, freezing air
      let mistAcc = 0;
      let snowAcc = 0;
      let oxAcc = 0;
      const iceMat = B.ice.material as MeshStandardMaterial;
      return {
        end: END,
        step(t, dt) {
          const u = env(t, 0.2, 3, END - 2.5, END);
          iceMat.opacity = 0.97 * u;
          // A grey winter's day.
          k.fx.dim = 0.22 * u;
          // The booths go up, street by street; they come down at the end.
          B.boothList.forEach((b, i) => {
            const s = env(t, 2 + b.d, 3.6 + b.d, END - 3.2 + b.d * 0.3, END - 1.6 + b.d * 0.3);
            dummy.position.set(b.x, 0.16, b.z);
            dummy.rotation.set(0, b.ry, 0);
            dummy.scale.set(0.75, 0.42 * Math.max(0.001, s), 0.55);
            dummy.updateMatrix();
            B.booths.setMatrixAt(i, dummy.matrix);
            if (b.smoke && s > 0.9) {
              b.acc += dt * (lite ? 0.4 : 0.9);
              while (b.acc >= 1) {
                b.acc--;
                const gr = rnd(0.55, 0.7);
                k.smoke.emit({ x: b.x, y: 0.9, z: b.z, vy: rnd(0.8, 1.4), life: rnd(5, 7), s0: 0.8, s1: 7, r: gr, g: gr, b: gr * 1.02, a: 0.28, drag: 0.1, wind: 0.5 });
              }
            }
          });
          B.booths.instanceMatrix.needsUpdate = true;
          // People walk the ice.
          B.walkers.forEach((w, i) => {
            const s = env(t, 3 + w.d, 4.5 + w.d, END - 3.5, END - 1.8);
            let nx = w.x + w.vx * dt, nz = w.z + w.vz * dt;
            if (!onRiver(B.g, nx, nz) || !onRiver(B.g, nx + Math.sign(w.vx) * 1.2, nz + Math.sign(w.vz) * 1.2)) {
              w.vx = -w.vx;
              w.vz = -w.vz;
              nx = w.x;
              nz = w.z;
            }
            w.x = nx;
            w.z = nz;
            dummy.position.set(w.x, 0.16, w.z);
            dummy.rotation.set(0, 0, 0);
            const h = 0.17 * Math.max(0.001, s);
            dummy.scale.set(0.07, h, 0.07);
            dummy.updateMatrix();
            B.crowd.setMatrixAt(i, dummy.matrix);
          });
          B.crowd.instanceMatrix.needsUpdate = true;
          // The ox roasting on the river: a small fire and its smoke.
          const fire = env(t, 4, 5, END - 3, END - 1.5);
          if (fire > 0) {
            oxAcc += dt * fire * (lite ? 10 : 24);
            while (oxAcc >= 1) {
              oxAcc--;
              const [x, z] = B.ox;
              if (Math.random() < 0.6) k.light.emit({ x: x + rnd(-0.3, 0.3), y: 0.3, z: z + rnd(-0.3, 0.3), vy: rnd(0.6, 1.2), life: rnd(0.6, 1.1), s0: 1.6, s1: 0.5, r: 1.6, g: 0.65, b: 0.18, a: 0.8, mode: Mode.Flicker });
              else k.smoke.emit({ x, y: 1, z, vy: rnd(1, 1.6), life: rnd(6, 8), s0: 1.2, s1: 9, r: 0.4, g: 0.38, b: 0.36, a: 0.3, drag: 0.1, wind: 0.6 });
            }
          }
          // A cold mist lying on the ice.
          mistAcc += dt * u * (lite ? 6 : 16);
          while (mistAcc >= 1) {
            mistAcc--;
            const x = B.g.x0 + Math.random() * B.g.w * B.g.step;
            const z = B.g.z0 + Math.random() * B.g.h * B.g.step;
            if (!onRiver(B.g, x, z)) continue;
            k.smoke.emit({ x, y: 1.5, z, vx: rnd(-0.3, 0.3), vy: 0.05, life: rnd(6, 9), s0: 18, s1: 34, r: 0.86, g: 0.89, b: 0.93, a: 0.1, drag: 0.2, wind: 0.2 });
          }
          // A little snow, close up.
          const lk = k.look();
          if (lk.d < 1600) {
            snowAcc += dt * u * (lite ? 40 : 110);
            const R = Math.min(400, lk.d * 0.5);
            while (snowAcc >= 1) {
              snowAcc--;
              const sz = Math.max(0.25, lk.d * 0.0012);
              k.smoke.emit({ x: lk.x + rnd(-R, R), y: rnd(5, Math.min(120, lk.d * 0.4)), z: lk.z + rnd(-R, R), vx: rnd(-0.3, 0.3), vy: rnd(-2.2, -1.4), life: rnd(5, 8), s0: sz, s1: sz, r: 0.97, g: 0.98, b: 1, a: 0.7, drag: 0, wind: 0.4 });
            }
          }
        },
        stop() {
          B.ice.visible = B.booths.visible = B.crowd.visible = false;
        },
      };
    },
    dispose() {
      if (!built) return;
      for (const m of [built.ice, built.booths, built.crowd]) {
        root?.remove(m);
        m.geometry.dispose();
        const mat = m.material as MeshStandardMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
      built = null;
    },
  };
}
