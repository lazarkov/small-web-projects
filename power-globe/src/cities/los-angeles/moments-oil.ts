import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { groundAt } from '../../city/ground';
import { inRing, type XZ } from '../../city/layers/moments-fire';
import type { CityContext } from '../../city/types';

/**
 * The oil fields of the Los Angeles basin: wooden cable-tool derricks rising
 * well by well from the year each field was struck, their walking beams
 * nodding, the derricks taken down as the fields aged and a share of the
 * wells left pumping (beam and engine house only - a pumpjack's look) to
 * this day in the Baldwin Hills, Signal Hill and Wilmington.
 *
 * The Los Angeles City field (Doheny and Canfield, 1892) is the moment
 * 'oil-1892': while it plays, the field's next five years are run through
 * in a few seconds - derricks rise one after another along the belt from
 * Westlake to Elysian Park, with puffs of boiler smoke and dust - then the
 * field settles back to the card's year.
 *
 * Years: LA City field 1892, some 500 wells by 1897 (Rintoul, "Drilling
 * Through Time"); Salt Lake field 1901; Signal Hill 1921; Torrance 1922;
 * Dominguez 1923; Inglewood (Baldwin Hills) 1924; Venice 1930;
 * Wilmington 1932. Derricks gave way to pumping units from the 1940s-60s.
 */

type LL = [number, number];

interface FieldDef {
  /** The belt the wells stand in: from a to b, half-width in metres. */
  a: LL;
  b: LL;
  hw: number;
  n: number;
  /** Struck, fully drilled (years). */
  open: number;
  full: number;
  /** The derricks come down between these years... */
  fall: [number, number];
  /** ...and this share of the wells keeps pumping until `end`. */
  keep: number;
  end: number;
  /** The first well, if known. */
  first?: LL;
}

const FIELDS: FieldDef[] = [
  // The Los Angeles City field: a narrow belt from Westlake to Elysian Park. The first well near Colton and Patton streets.
  { a: [-118.3, 34.072], b: [-118.228, 34.064], hw: 170, n: 460, open: 1892.75, full: 1897.6, fall: [1906, 1932], keep: 0.03, end: 1962, first: [-118.2585, 34.067] },
  // The Salt Lake field, Fairfax to La Brea (the La Brea tar pits' field).
  { a: [-118.37, 34.078], b: [-118.335, 34.068], hw: 300, n: 170, open: 1901, full: 1908, fall: [1918, 1940], keep: 0.02, end: 1968 },
  // Signal Hill (Long Beach): a forest of derricks on the hill.
  { a: [-118.185, 33.811], b: [-118.152, 33.799], hw: 650, n: 480, open: 1921.45, full: 1925, fall: [1945, 1968], keep: 0.22, end: Infinity },
  // Torrance.
  { a: [-118.345, 33.838], b: [-118.31, 33.826], hw: 500, n: 160, open: 1922, full: 1927, fall: [1946, 1966], keep: 0.15, end: Infinity },
  // Dominguez Hill.
  { a: [-118.245, 33.866], b: [-118.212, 33.858], hw: 420, n: 120, open: 1923, full: 1927, fall: [1950, 1970], keep: 0.2, end: Infinity },
  // The Inglewood field, Baldwin Hills - still pumping.
  { a: [-118.39, 34.006], b: [-118.355, 33.99], hw: 650, n: 240, open: 1924.5, full: 1931, fall: [1948, 1965], keep: 0.55, end: Infinity },
  // Venice: derricks among the canals' bungalows.
  { a: [-118.468, 33.976], b: [-118.455, 33.966], hw: 300, n: 90, open: 1930, full: 1932, fall: [1950, 1964], keep: 0.1, end: 1975 },
  // Wilmington, along the harbour.
  { a: [-118.285, 33.792], b: [-118.2, 33.781], hw: 650, n: 320, open: 1932.5, full: 1940, fall: [1955, 1972], keep: 0.35, end: Infinity },
];

interface Well {
  x: number;
  z: number;
  y: number;
  yaw: number;
  field: number;
  born: number;
  /** The derrick comes down. */
  gone: number;
  /** The well stops pumping. */
  shut: number;
  ph: number;
  /** The derrick stood at the last placing. */
  up: boolean;
}

// Metres to scene units.
const M = 0.1;
const H = 24 * M; // a cable-tool derrick, ~80 ft
const B0 = 3.2 * M; // half the base
const B1 = 0.7 * M; // half the crown
const PIVOT: [number, number] = [4.6 * M, 5.2 * M]; // the walking beam's samson post (x, height)

function strut(a: Vector3, b: Vector3, w: number): BufferGeometry {
  const len = a.distanceTo(b);
  const g = new BoxGeometry(w, len, w);
  const m = new Matrix4();
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1));
  return g.applyMatrix4(m).toNonIndexed();
}

function derrickGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const corner = (y: number, sx: number, sz: number) => {
    const h = B0 + (B1 - B0) * (y / H);
    return new Vector3(sx * h, y, sz * h);
  };
  const cs: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of cs) parts.push(strut(corner(0, sx, sz), corner(H, sx, sz), 0.11));
  // Girts at four levels and a diagonal brace on each face.
  for (const y of [0.55, 1.1, 1.65, 2.1]) {
    for (let i = 0; i < 4; i++) {
      const [ax, az] = cs[i];
      const [bx, bz] = cs[(i + 1) % 4];
      parts.push(strut(corner(y, ax, az), corner(y, bx, bz), 0.07));
    }
  }
  for (let i = 0; i < 4; i++) {
    const [ax, az] = cs[i];
    const [bx, bz] = cs[(i + 1) % 4];
    parts.push(strut(corner(0.55, ax, az), corner(1.1, bx, bz), 0.05));
    parts.push(strut(corner(1.1, bx, bz), corner(1.65, ax, az), 0.05));
  }
  // The boarded derrick floor and the crown block.
  const floor = new CylinderGeometry(B0 * 1.25, B0 * 1.35, 0.32, 4, 1).rotateY(Math.PI / 4).translate(0, 0.16, 0);
  parts.push(floor.toNonIndexed());
  parts.push(new BoxGeometry(B1 * 2.6, 0.1, B1 * 2.6).translate(0, H + 0.05, 0).toNonIndexed());
  return mergeGeometries(parts.map((p) => (p.deleteAttribute('uv'), p)));
}

function rigGeometry(): BufferGeometry {
  // The engine house (a shed with a pitched roof) and the samson post.
  const shed = new BoxGeometry(0.42, 0.32, 0.6).translate(0.95, 0.16, 0);
  const roof = new CylinderGeometry(0.01, 0.3, 0.14, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.5).translate(0.95, 0.39, 0);
  const post = new BoxGeometry(0.07, PIVOT[1], 0.07).translate(PIVOT[0], PIVOT[1] / 2, 0);
  const stack = new CylinderGeometry(0.025, 0.03, 0.45, 5).translate(1.08, 0.5, 0.15);
  return mergeGeometries([shed, roof, post, stack].map((p) => (p.deleteAttribute('uv'), p.toNonIndexed())));
}

function beamGeometry(): BufferGeometry {
  // The walking beam: pivoted at its middle (the origin), from over the well to the engine house's crank.
  const beam = new BoxGeometry(0.95, 0.06, 0.06);
  const head = new BoxGeometry(0.06, 0.16, 0.07).translate(-0.46, -0.06, 0);
  return mergeGeometries([beam, head].map((p) => (p.deleteAttribute('uv'), p.toNonIndexed())));
}

/** A seeded random (the fields come out the same on every visit). */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export interface OilFields {
  init(ctx: CityContext): Promise<void>;
  setYear(year: number): void;
  update(t: number, dt: number): void;
  /** Drive the Los Angeles City field to this year (the boom), or null to follow the year shown. */
  boom(year: number | null): void;
  /** Wells of field 0 that topped out between the last two frames (for the dust and smoke). */
  risen(): XZ[];
  /** Wells of field 0 standing at the boom's year (for boiler smoke). */
  standing(): Well[];
  dispose(): void;
}

export function oilFields(): OilFields {
  let ctx: CityContext;
  const group = new Group();
  let wells: Well[] = [];
  let derricks: InstancedMesh | null = null;
  let rigs: InstancedMesh | null = null;
  let beams: InstancedMesh | null = null;
  let year = 1800;
  let boomYear: number | null = null;
  /** The year the City field is drawn at (eases back from a boom). */
  let cityYear = 1800;
  let dirty = true;
  let beamClock = 0;
  const justRisen: XZ[] = [];
  const m4 = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const pos = new Vector3();
  const scl = new Vector3();
  const tmpQ = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);
  const camLook = new Vector3();

  const yearFor = (w: Well) => (w.field === 0 ? cityYear : year);

  function place() {
    if (!derricks || !rigs) return;
    wells.forEach((w, i) => {
      const y = yearFor(w);
      const tower = smooth(w.born, w.born + 0.35, y) * (1 - smooth(w.gone - 0.6, w.gone, y));
      const rig = smooth(w.born - 0.1, w.born + 0.15, y) * (1 - smooth(w.shut - 0.5, w.shut, y));
      q.setFromAxisAngle(up, w.yaw);
      pos.set(w.x, w.y, w.z);
      scl.set(tower > 0 ? 1 : 0, Math.max(tower, 1e-4), tower > 0 ? 1 : 0);
      m4.compose(pos, q, scl);
      derricks!.setMatrixAt(i, m4);
      const r = rig > 0.01 ? rig : 0;
      scl.set(r ? 1 : 0, Math.max(r, 1e-4), r ? 1 : 0);
      m4.compose(pos, q, scl);
      rigs!.setMatrixAt(i, m4);
      if (boomYear !== null && w.field === 0 && tower >= 1 && !w.up) justRisen.push([w.x, w.z]);
      w.up = tower >= 1;
    });
    derricks.instanceMatrix.needsUpdate = true;
    rigs.instanceMatrix.needsUpdate = true;
  }

  function nod(t: number) {
    if (!beams) return;
    wells.forEach((w, i) => {
      const y = yearFor(w);
      const r = smooth(w.born - 0.05, w.born + 0.2, y) * (1 - smooth(w.shut - 0.5, w.shut, y));
      q.setFromAxisAngle(up, w.yaw);
      // The beam's pivot, on top of the samson post (in the well's frame, rotated by yaw).
      pos.set(PIVOT[0], PIVOT[1], 0).applyQuaternion(q).add(camLook.set(w.x, w.y, w.z));
      tmpQ.setFromAxisAngle(zAxis, 0.2 * Math.sin(t * 1.4 + w.ph));
      const qq = q.clone().multiply(tmpQ);
      scl.setScalar(r > 0.01 ? 1 : 0);
      m4.compose(pos, qq, scl);
      beams!.setMatrixAt(i, m4);
    });
    beams.instanceMatrix.needsUpdate = true;
  }

  return {
    async init(c) {
      ctx = c;
      group.name = 'oil-fields';
      c.root.add(group);
      const land = await c.data<{ land: LL[][]; holes: LL[][] }>('land.json').catch(() => null);
      const xzRings = (rs: LL[][] | undefined) => (rs ?? []).map((r) => r.map((p) => c.toXZ(p[0], p[1]) as XZ));
      const landR = xzRings(land?.land);
      const holes = xzRings(land?.holes);
      const onLand = (x: number, z: number) => (!landR.length || landR.some((r) => inRing(x, z, r))) && !holes.some((r) => inRing(x, z, r));
      const rand = seeded(1892);
      const share = c.lite ? 0.4 : 1;
      FIELDS.forEach((f, fi) => {
        const [ax, az] = c.toXZ(f.a[0], f.a[1]);
        const [bx, bz] = c.toXZ(f.b[0], f.b[1]);
        const len = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        const n = Math.round(f.n * share);
        const pts: XZ[] = [];
        if (f.first) pts.push(c.toXZ(f.first[0], f.first[1]) as XZ);
        for (let tries = 0; pts.length < n && tries < n * 8; tries++) {
          const s = rand() * len;
          // Denser along the middle of the belt.
          const o = (rand() + rand() - 1) * f.hw * M;
          const x = ax + ux * s - uz * o, z = az + uz * s + ux * o;
          if (!onLand(x, z)) continue;
          // Wells stood a lot apart (tens of metres) - often closer on Signal Hill.
          if (pts.some(([px, pz]) => Math.abs(px - x) < 2.2 && Math.abs(pz - z) < 2.2)) continue;
          pts.push([x, z]);
        }
        // Drilling spread out from the first well along the belt.
        const [fx, fz] = pts[0] ?? [ax, az];
        const far = Math.max(1, ...pts.map(([x, z]) => Math.hypot(x - fx, z - fz)));
        pts.forEach(([x, z], i) => {
          const d = Math.hypot(x - fx, z - fz) / far;
          const born = i === 0 ? f.open : f.open + 0.08 + (f.full - f.open) * Math.min(1, 0.65 * d + 0.45 * rand());
          const gone = f.fall[0] + rand() * (f.fall[1] - f.fall[0]);
          const shut = rand() < f.keep ? f.end : gone + rand() * 3;
          wells.push({ x, z, y: groundAt(x, z), yaw: rand() * 6.283, field: fi, born, gone, shut, ph: rand() * 6.283, up: false });
        });
      });
      const wood = new MeshStandardMaterial({ color: 0x8a7458, roughness: 0.92, metalness: 0 });
      const dark = new MeshStandardMaterial({ color: 0x3e342b, roughness: 0.85, metalness: 0.1 });
      const N = wells.length;
      derricks = new InstancedMesh(derrickGeometry(), wood, N);
      rigs = new InstancedMesh(rigGeometry(), wood, N);
      beams = new InstancedMesh(beamGeometry(), dark, N);
      for (const m of [derricks, rigs, beams]) {
        m.castShadow = !c.lite;
        m.receiveShadow = false;
        m.frustumCulled = false;
        group.add(m);
      }
      dirty = true;
      place();
      nod(0);
    },
    setYear(y) {
      if (y !== year) dirty = true;
      year = y;
    },
    update(t, dt) {
      if (!derricks) return;
      // The City field follows a boom, or eases back to the year shown.
      const prev = cityYear;
      if (boomYear !== null || Math.abs(year - cityYear) > 6) cityYear = boomYear ?? year;
      else cityYear += (year - cityYear) * Math.min(1, dt * 1.2);
      if (Math.abs(cityYear - year) < 0.002 && boomYear === null) cityYear = year;
      if (cityYear !== prev) dirty = true;
      if (dirty) {
        place();
        dirty = false;
      }
      // Nod the beams when the camera is near enough to see them (~12 times a second).
      const camY = ctx.camera.position.y;
      beamClock += dt;
      if (camY < 900 && beamClock > 0.08) {
        beamClock = 0;
        nod(t);
      }
    },
    boom(y) {
      boomYear = y;
      if (y === null) return;
    },
    risen() {
      const out = justRisen.slice();
      justRisen.length = 0;
      return out;
    },
    standing() {
      return wells.filter((w) => w.field === 0 && w.born <= cityYear && w.gone > cityYear);
    },
    dispose() {
      for (const m of [derricks, rigs, beams]) {
        m?.geometry.dispose();
        (m?.material as MeshStandardMaterial | undefined)?.dispose();
      }
      group.removeFromParent();
    },
  };
}
