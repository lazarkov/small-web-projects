import { BufferAttribute, BufferGeometry, Color, LineSegments } from 'three';

import { CELL, type Grid } from '../grid';
import { ENTRY, PROP, RC, type CityMap } from '../map';
import { PAL } from '../palette';
import { hash1 } from '../util';
import { GMAT, SURF, type ChunkAt, type GeoBuilder } from './geo-builder';
import { torii } from './landmarks';
import { addGlint, addLight } from './lighting';
import { wireMaterial } from './materials';

const C = (h: string) => new Color(h);
const COL = {
  galv: C('#8f9292'), housing: C('#6e7274'), lampPole: C('#5d6166'), lampHead: C('#ffd08a'),
  concrete: C('#a3a199'), guard: C('#d9b12a'), transformer: C('#9aa1a5'), arm: C('#6b6e70'),
  vendFront: C('#eaf6ff'), vendStrip: C('#9fdcff'), vendSlot: C('#26282b'),
  wood: C('#87674a'), shelterRoof: C('#d6d9db'), shelterGlass: C('#8fa7ab'), busSign: C('#f1f1ec'),
  postbox: C('#c8201e'), postTop: C('#d84038'), phone: C('#a9c6bb'), phoneTop: C('#cfd0cc'),
  signPole: C('#a7a9ab'), signBlue: C('#1f5fae'), signRed: C('#c8202a'), hydrant: C('#c7231f'),
  bollard: C('#5b5e62'), bollardY: C('#d6b02c'), zebra: C('#f0efe8'), frame: C('#2f3236'), dark: C('#15171a'),
  green: C('#2ad6a0'), amber: C('#ffb020'), red: C('#ff2a2a'), canopy: C('#c9ccce'), stationSign: C('#f2f5f7'),
};
const LAMP = C(PAL.night.lamp), LAMP_LED = C(PAL.night.lampCool), VEND_LIGHT = C(PAL.night.vend);
const VEND = ['#eeeeea', '#eeeeea', '#c41f2a', '#c41f2a', '#1f4c9c', '#202124', '#2d7a4a', '#e86a1e', '#d9d9d4'].map(C);
const BIKES = ['#b8bcc0', '#1c1d20', '#eeeeea', '#9a2a2a', '#2a4a7a', '#7a7a70', '#d0c090'].map(C);
const BINS = ['#3f6fb0', '#3d7d56', '#6b6f73'].map(C);

/** Street furniture from map.props merged into the chunks, plus one LineSegments for the overhead wires. */
export function buildProps(map: CityMap, grid: Grid, degree: Uint8Array, chunk: ChunkAt): LineSegments | null {
  const props = map.props;
  if (!props.length) return null;
  const V = map.verts;
  // Junction widths, so mid-block crossings are not drawn over the junction zebras.
  const nodeWidth = new Float32Array(V.length / 2);
  for (const r of map.roads) if (!r.elevated && r.cls < RC.foot) for (const v of r.v) nodeWidth[v] = Math.max(nodeWidth[v], r.w);
  const segs = segmentIndex(map);

  const poles: number[] = [];
  for (let pi = 0; pi < props.length; pi++) {
    const p = props[pi];
    const { x, z } = p;
    const fx = Math.cos(p.angle), fz = Math.sin(p.angle);
    const lx = -fz, lz = fx;
    const h = hash1(pi * 7 + 1);
    const c = chunk(x, z);
    const g = c.solid;
    switch (p.kind) {
      case PROP.signal: {
        // Pole on the left kerb, an arm out over the lane, a horizontal three-lamp head facing traffic.
        g.box(x, z, 0, 5.6, 0.1, 0.1, p.angle, COL.galv);
        const ax = fz, az = -fx; // toward the road centre
        const armL = 3.2;
        g.box(x + ax * armL / 2, z + az * armL / 2, 5.3, 5.42, armL / 2, 0.05, Math.atan2(az, ax), COL.galv);
        const hx = x + ax * (armL - 0.6), hz = z + az * (armL - 0.6);
        g.box(hx, hz, 4.85, 5.3, 0.62, 0.14, Math.atan2(az, ax), COL.housing);
        const grp = Math.abs(fx) > Math.abs(fz) ? 0 : 1;
        const lamps = [COL.green, COL.amber, COL.red];
        for (let k = 0; k < 3; k++) {
          const o = (k - 1) * 0.4;
          g.panel(hx + ax * o + fx * 0.15, hz + az * o + fz * 0.15, 4.93, 5.22, 0.3, fx, fz, lamps[k], SURF.signal + (k + grp * 3 + 0.5) / 8);
        }
        // Pedestrian signal on the pole.
        g.box(x + fx * 0.15, z + fz * 0.15, 2.3, 2.9, 0.1, 0.17, p.angle, COL.housing);
        break;
      }
      case PROP.lamp:
        lamp(g, x, z, fx, fz, p.angle, h);
        break;
      case PROP.pole: {
        g.box(x, z, 0, 1.8, 0.17, 0.17, p.angle + Math.PI / 4, COL.guard);
        g.cyl(x, z, 1.8, 10, 0.16, 6, COL.concrete, SURF.plain, undefined, 0.12, false);
        if (h < 0.3) g.cyl(x + fx * 0.45, z + fz * 0.45, 7.2, 8.3, 0.28, 6, COL.transformer);
        poles.push(pi);
        break;
      }
      case PROP.vending: {
        const body = VEND[Math.floor(h * VEND.length)];
        g.box(x, z, 0, 1.85, 0.38, 0.48, p.angle, body);
        g.panel(x + fx * 0.39, z + fz * 0.39, 0.98, 1.72, 0.8, fx, fz, COL.vendFront, SURF.glow);
        g.panel(x + fx * 0.39, z + fz * 0.39, 0.82, 0.92, 0.8, fx, fz, COL.vendStrip, SURF.glow);
        g.panel(x + fx * 0.39, z + fz * 0.39, 0.12, 0.42, 0.6, fx, fz, COL.vendSlot, SURF.plain);
        addLight(x + fx * 1.3, z + fz * 1.3, 3.2, VEND_LIGHT, 0.9);
        addGlint(x + fx * 0.4, z + fz * 0.4, 1.4, 0.9, VEND_LIGHT, 1.4);
        break;
      }
      case PROP.bench:
        g.box(x, z, 0, 0.45, 0.22, 0.85, p.angle, COL.wood);
        break;
      case PROP.busStop: {
        g.box(x + fx * 0.3, z + fz * 0.3, 0, 2.5, 0.05, 0.05, p.angle, COL.signPole);
        g.box(x + fx * 0.3, z + fz * 0.3, 1.9, 2.5, 0.06, 0.26, p.angle, COL.busSign, SURF.glow);
        if (h < 0.6) {
          const bx = x - fx * 0.7, bz = z - fz * 0.7;
          g.box(bx, bz, 2.35, 2.5, 0.75, 1.8, p.angle, COL.shelterRoof);
          g.box(bx - fx * 0.65, bz - fz * 0.65, 0.3, 2.35, 0.03, 1.7, p.angle, COL.shelterGlass);
          for (const s of [-1, 1]) g.box(bx - fx * 0.6 + lx * s * 1.7, bz - fz * 0.6 + lz * s * 1.7, 0, 2.35, 0.05, 0.05, p.angle, COL.frame);
          g.box(bx - fx * 0.35, bz - fz * 0.35, 0, 0.45, 0.2, 1.2, p.angle, COL.frame);
        }
        break;
      }
      case PROP.bikes: {
        const n = 3 + Math.floor(h * 4);
        for (let k = 0; k < n; k++) {
          const o = (k - (n - 1) / 2) * 0.62;
          const col = BIKES[Math.floor(hash1(pi * 13 + k) * BIKES.length)];
          g.box(x + lx * o, z + lz * o, 0.25, 0.95, 0.85, 0.05, p.angle + (hash1(pi + k) - 0.5) * 0.15, col);
        }
        break;
      }
      case PROP.postbox:
        g.box(x, z, 0, 1.3, 0.25, 0.28, p.angle, COL.postbox, SURF.plain, COL.postTop);
        break;
      case PROP.phone:
        g.box(x, z, 0, 2.2, 0.48, 0.48, p.angle, COL.phone, SURF.plain, COL.phoneTop);
        break;
      case PROP.bin:
        g.box(x, z, 0, 0.95, 0.26, 0.3, p.angle, BINS[Math.floor(h * BINS.length)]);
        break;
      case PROP.sign: {
        g.box(x, z, 0, 2.7, 0.04, 0.04, p.angle, COL.signPole);
        g.box(x, z, 2.0, 2.65, 0.03, 0.32, p.angle, h < 0.6 ? COL.signBlue : COL.signRed);
        break;
      }
      case PROP.hydrant:
        g.cyl(x, z, 0, 0.75, 0.17, 6, COL.hydrant);
        g.box(x - fx * 0.4, z - fz * 0.4, 0, 2.6, 0.04, 0.04, p.angle, COL.hydrant);
        g.box(x - fx * 0.4, z - fz * 0.4, 2.1, 2.55, 0.25, 0.03, p.angle + Math.PI / 2, COL.hydrant);
        break;
      case PROP.bollard:
        g.box(x, z, 0, 0.85, 0.08, 0.08, p.angle, h < 0.3 ? COL.bollardY : COL.bollard);
        break;
      case PROP.crossing: {
        // A mid-block zebra across the road, unless a junction's zebras already cover it.
        let skip = false;
        for (const v of segs.near(x, z, 14).nodes) if (degree[v] >= 3 && nodeWidth[v] >= 7 && Math.hypot(V[v * 2] - x, V[v * 2 + 1] - z) < nodeWidth[v] / 2 + 6) { skip = true; break; }
        if (skip) break;
        const w = segs.width(x, z);
        if (w < 3) break;
        c.ground.gmat = GMAT.paint;
        zebra(c.ground, x, z, fx, fz, w, COL.zebra);
        break;
      }
    }
  }

  streetLamps(map, grid, chunk);

  // ---------------------------------------------------------------- utility poles and wires
  const wires = poleWires(map, grid, poles, chunk);
  return wires;
}

/** A street lamp: pole, head over the kerb facing (fx, fz), and its pool of light. */
function lamp(g: GeoBuilder, x: number, z: number, fx: number, fz: number, angle: number, h: number): void {
  g.box(x, z, 0, 7, 0.08, 0.08, angle, COL.lampPole);
  g.box(x + fx * 0.75, z + fz * 0.75, 6.8, 6.95, 0.75, 0.12, angle, COL.lampHead, SURF.glow);
  // Gas-amber sodium on most streets, the odd cold LED.
  addLight(x + fx * 1.2, z + fz * 1.2, 9.5, h < 0.8 ? LAMP : LAMP_LED, 0.95);
  addGlint(x + fx * 0.75, z + fz * 0.75, 6.9, 1.1, h < 0.8 ? LAMP : LAMP_LED, 2.2);
}

/**
 * OSM maps only some of the street lamps, so whole streets (most of central Shibuya) were dark. Fill in
 * lamps along every street with none mapped nearby: both kerbs, staggered, on wide roads, one side on
 * narrow ones, never on the carriageway or inside a building.
 */
function streetLamps(map: CityMap, grid: Grid, chunk: ChunkAt): void {
  // Spacing check against lamps already standing: a bin of points per 16 m cell.
  const cell = 16;
  const bins = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 100003 + j;
  const add = (x: number, z: number) => {
    const kk = key(Math.floor(x / cell), Math.floor(z / cell));
    let b = bins.get(kk);
    if (!b) bins.set(kk, (b = []));
    b.push(x, z);
  };
  const near = (x: number, z: number, d: number) => {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const b = bins.get(key(i, j));
      if (b) for (let q = 0; q < b.length; q += 2) if (Math.hypot(b[q] - x, b[q + 1] - z) < d) return true;
    }
    return false;
  };
  for (const p of map.props) if (p.kind === PROP.lamp) add(p.x, p.z);
  const V = map.verts;
  let k = 0;
  for (const r of map.roads) {
    if (r.elevated || r.cls > RC.service || r.w < 3.5) continue;
    const wide = r.w >= 9;
    const every = wide ? 22 : 26;
    let acc = every * 0.5, side = 1;
    for (let i = 0; i + 1 < r.v.length; i++) {
      const ax = V[r.v[i] * 2], az = V[r.v[i] * 2 + 1], bx = V[r.v[i + 1] * 2], bz = V[r.v[i + 1] * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (; acc < len; acc += every) {
        for (const sd of wide ? [side, -side] : [side]) {
          const o = r.w / 2 + 1.1;
          const x = ax + dx * acc - dz * o * sd, z = az + dz * acc + dx * o * sd;
          const c = grid.at(x, z);
          if (c !== CELL.foot && c !== CELL.ground && c !== CELL.park) continue;
          if (near(x, z, every * 0.6)) continue;
          // The head reaches back over the street.
          const fx = dz * sd, fz = -dx * sd;
          add(x, z);
          lamp(chunk(x, z).solid, x, z, fx, fz, Math.atan2(fz, fx), hash1(++k * 13 + 5));
        }
        side = -side;
      }
      acc -= len;
    }
  }
}

function poleWires(map: CityMap, grid: Grid, poles: number[], chunk: ChunkAt): LineSegments | null {
  const props = map.props;
  const cell = 40;
  const bins = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 10007 + j;
  for (const pi of poles) {
    const p = props[pi], k = key(Math.floor(p.x / cell), Math.floor(p.z / cell));
    let b = bins.get(k);
    if (!b) bins.set(k, (b = []));
    b.push(pi);
  }
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    if (links.get(a)!.includes(b)) return;
    links.get(a)!.push(b); links.get(b)!.push(a);
  };
  for (const pi of poles) {
    const p = props[pi];
    const ci = Math.floor(p.x / cell), cj = Math.floor(p.z / cell);
    const near: [number, number][] = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const q of bins.get(key(i, j)) ?? []) {
        if (q === pi) continue;
        const d = Math.hypot(props[q].x - p.x, props[q].z - p.z);
        if (d < 42 && d > 3) near.push([d, q]);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    let made = 0;
    for (const [, q] of near) {
      if (made >= 2) break;
      if (grid.ray(p.x, p.z, props[q].x, props[q].z) < 1) continue;
      link(pi, q);
      made++;
    }
  }
  // Cross-arms square to the run of the wires; three power lines at the top, a telecom cable lower.
  const armDir = new Map<number, [number, number]>();
  for (const pi of poles) {
    const p = props[pi];
    let dx = 0, dz = 0;
    for (const q of links.get(pi) ?? []) {
      let ex = props[q].x - p.x, ez = props[q].z - p.z;
      const l = Math.hypot(ex, ez) || 1;
      ex /= l; ez /= l;
      if (ex * dx + ez * dz < 0) { ex = -ex; ez = -ez; }
      dx += ex; dz += ez;
    }
    const l = Math.hypot(dx, dz);
    const ax = l > 0.01 ? -dz / l : -Math.sin(p.angle), az = l > 0.01 ? dx / l : Math.cos(p.angle);
    armDir.set(pi, [ax, az]);
    const g = chunk(p.x, p.z).solid;
    g.box(p.x, p.z, 9.45, 9.6, 0.8, 0.06, Math.atan2(az, ax), COL.arm);
  }
  const pos: number[] = [];
  const SEG = 5;
  for (const [a, list] of links) {
    for (const b of list) {
      if (b < a) continue;
      const pa = props[a], pb = props[b];
      const [aax, aaz] = armDir.get(a)!;
      let [bax, baz] = armDir.get(b)!;
      if (aax * bax + aaz * baz < 0) { bax = -bax; baz = -baz; }
      const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
      const sag = 0.25 + len * 0.012;
      for (const [o, y] of [[-0.65, 9.6], [0, 9.6], [0.65, 9.6], [0.2, 7.0]]) {
        const x0 = pa.x + aax * o, z0 = pa.z + aaz * o, x1 = pb.x + bax * o, z1 = pb.z + baz * o;
        for (let k = 0; k < SEG; k++) {
          const t0 = k / SEG, t1 = (k + 1) / SEG;
          pos.push(x0 + (x1 - x0) * t0, y - sag * 4 * t0 * (1 - t0), z0 + (z1 - z0) * t0);
          pos.push(x0 + (x1 - x0) * t1, y - sag * 4 * t1 * (1 - t1), z0 + (z1 - z0) * t1);
        }
      }
    }
  }
  if (!pos.length) return null;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.computeBoundingSphere();
  const lines = new LineSegments(geo, wireMaterial());
  lines.frustumCulled = false;
  return lines;
}

/** Stripes parallel to the road (dx, dz), spaced across its width. */
function zebra(g: GeoBuilder, x: number, z: number, dx: number, dz: number, roadW: number, col: Color): void {
  const px = -dz, pz = dx;
  for (let s = -roadW / 2 + 0.5; s <= roadW / 2 - 0.4; s += 1.0) {
    const cx = x + px * s, cz = z + pz * s;
    const ax = cx - dx * 1.6, az = cz - dz * 1.6, bx = cx + dx * 1.6, bz = cz + dz * 1.6;
    const ox = -dz * 0.25, oz = dx * 0.25;
    g.flat4([ax + ox, bx + ox, bx - ox, ax - ox], [az + oz, bz + oz, bz - oz, az - oz], 0.076, col);
  }
}

/** A coarse grid of drivable road segments: the nearest road's width, and the nodes near a point. */
function segmentIndex(map: CityMap) {
  const V = map.verts;
  const cell = 20;
  const bins = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 10007 + j;
  const segs: number[] = []; // a, b, width
  for (const r of map.roads) {
    if (r.elevated || r.cls > RC.service) continue;
    for (let i = 0; i + 1 < r.v.length; i++) {
      const s = segs.length / 3;
      segs.push(r.v[i], r.v[i + 1], r.w);
      const ax = V[r.v[i] * 2], az = V[r.v[i] * 2 + 1], bx = V[r.v[i + 1] * 2], bz = V[r.v[i + 1] * 2 + 1];
      for (let ci = Math.floor(Math.min(ax, bx) / cell); ci <= Math.floor(Math.max(ax, bx) / cell); ci++)
        for (let cj = Math.floor(Math.min(az, bz) / cell); cj <= Math.floor(Math.max(az, bz) / cell); cj++) {
          let b = bins.get(key(ci, cj));
          if (!b) bins.set(key(ci, cj), (b = []));
          b.push(s);
        }
    }
  }
  const out = { nodes: [] as number[] };
  return {
    near(x: number, z: number, r: number) {
      out.nodes.length = 0;
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
        for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++)
          for (const s of bins.get(key(i, j)) ?? []) out.nodes.push(segs[s * 3], segs[s * 3 + 1]);
      return out;
    },
    width(x: number, z: number): number {
      let best = 0, bd = 6;
      for (const s of bins.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
        const a = segs[s * 3], b = segs[s * 3 + 1];
        const ax = V[a * 2], az = V[a * 2 + 1], dx = V[b * 2] - ax, dz = V[b * 2 + 1] - az;
        const l2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (d < bd) { bd = d; best = segs[s * 3 + 2]; }
      }
      return best;
    },
  };
}

// ---------------------------------------------------------------- doors

const KONBINI = ['#f25c19', '#1aa04a', '#1f74c8'].map(C);
const ENTRY_COL: Color[] = [
  KONBINI[0], C('#f2f0ea'), C('#c9a14a'), C('#3b6b4f'), C('#b8322a'), C('#3f6ea8'), C('#1d8fd6'), C('#b58b4c'),
  C('#7d8a96'), C('#b5452f'), C('#ff3fae'), C('#2ee6ff'), C('#e8e4da'),
];
const STATION_LINE = ['#36a852', '#1d8fd6', '#d52f3a'].map(C);
const DOOR_PUBLIC = C('#a6f5c8'), DOOR_STAFF = C('#ffc46b'), SHRINE_RED = C('#c8402c');

/** A visible doorway for every Building.entry: glass door, awning and lit sign, tinted by who may enter. */
export function buildDoors(map: CityMap, chunk: ChunkAt): void {
  map.buildings.forEach((b, bi) => {
    const e = b.entry;
    if (!e) return;
    const g = chunk(b.cx, b.cz).solid;
    const fx = Math.cos(e.angle), fz = Math.sin(e.angle);
    const ang = e.angle;
    const h = hash1(bi * 3 + 7);
    if (e.type === ENTRY.station) {
      // A station entrance: dark opening, canopy on posts, a lit sign with the line colour.
      const line = STATION_LINE[Math.floor(h * STATION_LINE.length)];
      g.panel(e.x + fx * 0.06, e.z + fz * 0.06, 0, 2.7, 3.6, fx, fz, COL.dark, SURF.plain);
      g.box(e.x + fx * 1.3, e.z + fz * 1.3, 2.9, 3.15, 1.3, 2.3, ang, COL.canopy);
      for (const s of [-1, 1]) g.box(e.x + fx * 2.45 - fz * s * 2.1, e.z + fz * 2.45 + fx * s * 2.1, 0, 2.9, 0.06, 0.06, ang, COL.frame);
      g.panel(e.x + fx * 2.62, e.z + fz * 2.62, 3.15, 3.7, 3.0, fx, fz, COL.stationSign, SURF.glow);
      g.panel(e.x + fx * 2.63, e.z + fz * 2.63, 2.92, 3.13, 4.4, fx, fz, line, SURF.glow);
      return;
    }
    if (e.type === ENTRY.shrine) {
      torii(g, e.x + fx * 3, e.z + fz * 3, ang + Math.PI / 2, 4, SHRINE_RED);
    }
    const col = e.type === ENTRY.konbini ? KONBINI[Math.floor(h * 3)] : ENTRY_COL[e.type] ?? ENTRY_COL[1];
    const w = e.type === ENTRY.department || e.type === ENTRY.hotel ? 2.6 : 1.8;
    g.box(e.x + fx * 0.04, e.z + fz * 0.04, 0, 2.5, 0.05, w / 2 + 0.12, ang, COL.frame);
    g.panel(e.x + fx * 0.1, e.z + fz * 0.1, 0.02, 2.35, w, fx, fz, e.public ? DOOR_PUBLIC : DOOR_STAFF, SURF.glow);
    g.box(e.x + fx * 0.6, e.z + fz * 0.6, 2.55, 2.75, 0.55, w / 2 + 0.5, ang, col);
    g.panel(e.x + fx * 1.16, e.z + fz * 1.16, 2.56, 2.74, w + 1.0, fx, fz, col, SURF.glow);
    g.panel(e.x + fx * 0.1, e.z + fz * 0.1, 2.85, 3.45, w + 0.6, fx, fz, col, SURF.glow);
  });
}
