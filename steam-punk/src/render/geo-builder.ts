import { BufferAttribute, BufferGeometry, Color } from 'three';

/** Surface types the city shader draws differently (aFac.w's integer part). */
export const SURF = {
  wall: 0, roof: 1, neon: 2, plain: 3, glass: 4,
  /** A street frontage: lit shopfronts and a sign band on the ground floor, windows above. */
  shop: 5,
  /** Animated video screen (aFac.xy = 0..1 UV, aFac.z = width / height). */
  screen: 6,
  /** Emissive flat colour: lamps, vending machine fronts, door glass. */
  glow: 7,
  /** Traffic signal lamp: lit by phase (seed: lamp colour and phase group). */
  signal: 8,
  /** Brushed metal panels (Shibuya 109). */
  metal: 9,
  /** A printed billboard (static ad, same UV as screen). */
  board: 10,
  /** Small house wall: punched windows from the ground up. */
  house: 11,
  /**
   * Interior floor plan under every building, seen only through the cutaway: rooms, partitions and
   * furniture (aFac.xy = metres along / across the building's long axis, aFac.z = interior kind).
   */
  floor: 12,
  /** A steam plume over a brass chimney: dithered, rolling with uTime. */
  steam: 13,
  /** A neon tube (roof edges): flat HDR vertex colour with a slow pulse. */
  tube: 14,
  /** A neon word sign: aFac.xy = 0..1 UV, aFac.z = word (+128 when written top to bottom, +256 for the pictogram alone), seed = colour. */
  sign: 15,
  /** A tree crown: shaded for the night on its own (leaf grain, lamp light from below, a cool top). */
  foliage: 16,
} as const;

/** Interior kinds for SURF.floor (aFac.z). */
export const INTERIOR = { generic: 0, house: 1, shop: 2, office: 3, station: 4, shrine: 5 } as const;

/** Ground surface codes (the aMat byte on ground meshes) the ground shader textures procedurally. */
export const GMAT = { plain: 0, asphalt: 1, paving: 2, water: 3, grass: 4, gravel: 5, paint: 6, tactile: 7, soil: 8 } as const;

const _c = new Color();

/** The two merged builders of one 200 m chunk, looked up by any point inside it. */
export interface Chunk { solid: GeoBuilder; ground: GeoBuilder; }
export type ChunkAt = (x: number, z: number) => Chunk;

/**
 * Accumulates triangles for one merged mesh. Every vertex has a position, a normal, a colour and
 * aFac = (metres along the wall, metres up it, building height, surface type + seed).
 */
export class GeoBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  fac: number[] = [];
  idx: number[] = [];
  mat: number[] = [];
  /** Ground surface code stamped on every new vertex (GMAT). */
  gmat = 0;

  get vertexCount(): number { return this.pos.length / 3; }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Color, f0 = 0, f1 = 0, f2 = 0, f3 = 0): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
    this.fac.push(f0, f1, f2, f3);
    this.mat.push(this.gmat);
    return this.pos.length / 3 - 1;
  }

  /** A triangle wound so its front face points along (nx, ny, nz). */
  tri(a: number, b: number, c: number, nx: number, ny: number, nz: number): void {
    const P = this.pos;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * nx + cy * ny + cz * nz >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** A vertical wall quad from (ax, az) to (bx, bz), y0..y1, facing (nx, nz). */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, col: Color, u0: number, u1: number, h: number, type: number): void {
    const a = this.vert(ax, y0, az, nx, 0, nz, col, u0, y0, h, type);
    const b = this.vert(bx, y0, bz, nx, 0, nz, col, u1, y0, h, type);
    const c = this.vert(bx, y1, bz, nx, 0, nz, col, u1, y1, h, type);
    const d = this.vert(ax, y1, az, nx, 0, nz, col, u0, y1, h, type);
    this.tri(a, b, c, nx, 0, nz);
    this.tri(a, c, d, nx, 0, nz);
  }

  /** A flat horizontal quad (any four corners in order), facing up. */
  flat4(x: number[], z: number[], y: number, col: Color, type: number = SURF.plain): void {
    const i = x.map((xx, k) => this.vert(xx, y, z[k], 0, 1, 0, col, 0, 0, 0, type));
    this.tri(i[0], i[1], i[2], 0, 1, 0);
    this.tri(i[0], i[2], i[3], 0, 1, 0);
  }

  /** An oriented box: centre (cx, cz), y0..y1, half sizes (hx along `ang`, hz across), no bottom. */
  /** A box on the ground plan; `fz` overrides the walls' aFac.z (default: the top height). */
  box(cx: number, cz: number, y0: number, y1: number, hx: number, hz: number, ang: number, col: Color, type: number = SURF.plain, top?: Color, fz = y1): void {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const X = (u: number, v: number) => cx + u * ca - v * sa;
    const Z = (u: number, v: number) => cz + u * sa + v * ca;
    const cs: [number, number][] = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let k = 0; k < 4; k++) {
      const [u0, v0] = cs[k], [u1, v1] = cs[(k + 1) % 4];
      const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
      const l = Math.hypot(mu, mv) || 1;
      const nx = (mu * ca - mv * sa) / l, nz = (mu * sa + mv * ca) / l;
      this.wall(X(u0, v0), Z(u0, v0), X(u1, v1), Z(u1, v1), y0, y1, nx, nz, col, 0, 1, fz, type);
    }
    this.flat4(cs.map(([u, v]) => X(u, v)), cs.map(([u, v]) => Z(u, v)), y1, top ?? col, type);
  }

  /** A vertical cylinder (no bottom), `seg` sides, wall UV in metres around the rim. */
  cyl(cx: number, cz: number, y0: number, y1: number, r: number, seg: number, col: Color, type: number = SURF.plain, top?: Color, r1 = r, cap = true): void {
    const circ = Math.PI * 2 * r;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      const nx = Math.cos(am), nz = Math.sin(am);
      const a = this.vert(cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r, nx, 0, nz, col, (k / seg) * circ, y0, y1, type);
      const b = this.vert(cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r, nx, 0, nz, col, ((k + 1) / seg) * circ, y0, y1, type);
      const c = this.vert(cx + Math.cos(a1) * r1, y1, cz + Math.sin(a1) * r1, nx, 0, nz, col, ((k + 1) / seg) * circ, y1, y1, type);
      const d = this.vert(cx + Math.cos(a0) * r1, y1, cz + Math.sin(a0) * r1, nx, 0, nz, col, (k / seg) * circ, y1, y1, type);
      this.tri(a, b, c, nx, 0, nz);
      this.tri(a, c, d, nx, 0, nz);
    }
    if (!cap || (top === undefined && type !== SURF.plain)) return;
    const t = top ?? col;
    const c0 = this.vert(cx, y1, cz, 0, 1, 0, t, 0, 0, 0, type === SURF.glow ? type : SURF.plain);
    const first = this.vertexCount;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      this.vert(cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1, 0, 1, 0, t, 0, 0, 0, type === SURF.glow ? type : SURF.plain);
    }
    for (let k = 0; k < seg; k++) this.tri(c0, first + k, first + ((k + 1) % seg), 0, 1, 0);
  }

  /**
   * A vertical quad facing (nx, nz) centred on (cx, cz), width w along the facing's left-right, y0..y1,
   * with aFac = (u 0..1, v 0..1, w / h, type): screens, billboards, door glass.
   */
  panel(cx: number, cz: number, y0: number, y1: number, w: number, nx: number, nz: number, col: Color, type: number): void {
    const tx = nz * (w / 2), tz = -nx * (w / 2);
    const asp = w / Math.max(0.01, y1 - y0);
    const a = this.vert(cx - tx, y0, cz - tz, nx, 0, nz, col, 0, 0, asp, type);
    const b = this.vert(cx + tx, y0, cz + tz, nx, 0, nz, col, 1, 0, asp, type);
    const c = this.vert(cx + tx, y1, cz + tz, nx, 0, nz, col, 1, 1, asp, type);
    const d = this.vert(cx - tx, y1, cz - tz, nx, 0, nz, col, 0, 1, asp, type);
    this.tri(a, b, c, nx, 0, nz);
    this.tri(a, c, d, nx, 0, nz);
  }

  /**
   * A sign on legs, leaning back so it faces the camera (which always looks north from the south and
   * high up): bottom edge centred on (cx, y0, cz), w wide along x, h tall up the lean.
   */
  tiltSign(cx: number, cz: number, y0: number, w: number, h: number, lean: number, col: Color, word: number, type: number, fx = 0, fz = 1): void {
    // Faces (fx, fz) tipped back by `lean` toward the sky; u runs left to right as you face it.
    const rx = fz, rz = -fx;
    const cl = Math.cos(lean), sl = Math.sin(lean);
    const nx = fx * cl, ny = sl, nz = fz * cl;
    const dy = cl * h, ex = -fx * sl * h, ez = -fz * sl * h;
    const a = this.vert(cx - rx * w / 2, y0, cz - rz * w / 2, nx, ny, nz, col, 0, 0, word, type);
    const b = this.vert(cx + rx * w / 2, y0, cz + rz * w / 2, nx, ny, nz, col, 1, 0, word, type);
    const c = this.vert(cx + rx * w / 2 + ex, y0 + dy, cz + rz * w / 2 + ez, nx, ny, nz, col, 1, 1, word, type);
    const d = this.vert(cx - rx * w / 2 + ex, y0 + dy, cz - rz * w / 2 + ez, nx, ny, nz, col, 0, 1, word, type);
    this.tri(a, b, c, nx, ny, nz);
    this.tri(a, c, d, nx, ny, nz);
  }

  /** A low-poly blob (octahedron stretched), for tree crowns. */
  blob(cx: number, cy: number, cz: number, r: number, h: number, col: Color, type: number = SURF.plain): void {
    const ring: [number, number][] = [];
    // Eight lumpy sides (each corner pushed in or out a little), so crowns read round, not hexagonal.
    const S = 8;
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2, j = 0.86 + 0.26 * (Math.abs(Math.sin(cx * 12.9898 + cz * 78.233 + k * 37.7) * 43758.5453) % 1);
      ring.push([cx + Math.cos(a) * r * j, cz + Math.sin(a) * r * j]);
    }
    const dark = _c.copy(col).multiplyScalar(0.82).clone();
    for (let k = 0; k < S; k++) {
      const [ax, az] = ring[k], [bx, bz] = ring[(k + 1) % S];
      const mx = (ax + bx) / 2 - cx, mz = (az + bz) / 2 - cz;
      const l = Math.hypot(mx, mz);
      const nx = mx / l, nz = mz / l;
      // upper cone
      const a = this.vert(ax, cy, az, nx * 0.7, 0.7, nz * 0.7, col, 0, 0, 0, type);
      const b = this.vert(bx, cy, bz, nx * 0.7, 0.7, nz * 0.7, col, 0, 0, 0, type);
      const t = this.vert(cx, cy + h * 0.6, cz, nx * 0.7, 0.7, nz * 0.7, col, 0, 0, 0, type);
      this.tri(a, b, t, nx, 0.8, nz);
      // lower cone
      const a2 = this.vert(ax, cy, az, nx * 0.8, -0.3, nz * 0.8, dark, 0, 0, 0, type);
      const b2 = this.vert(bx, cy, bz, nx * 0.8, -0.3, nz * 0.8, dark, 0, 0, 0, type);
      const u = this.vert(cx, cy - h * 0.4, cz, nx * 0.8, -0.3, nz * 0.8, dark, 0, 0, 0, type);
      this.tri(a2, b2, u, nx, -0.5, nz);
    }
  }

  build(withFac = true): BufferGeometry | null {
    if (this.idx.length === 0) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    if (withFac) {
      // Normals only light the solids; bytes are plenty for a flat-shaded city.
      const nor = new Int8Array(this.nor.length);
      for (let i = 0; i < nor.length; i++) nor[i] = Math.round(Math.max(-1, Math.min(1, this.nor[i])) * 127);
      g.setAttribute('normal', new BufferAttribute(nor, 3, true));
    }
    const col = new Uint8Array(this.col.length);
    for (let i = 0; i < col.length; i++) col[i] = Math.round(Math.min(1, this.col[i]) * 255);
    g.setAttribute('color', new BufferAttribute(col, 3, true));
    if (withFac) g.setAttribute('aFac', new BufferAttribute(new Float32Array(this.fac), 4));
    else g.setAttribute('aMat', new BufferAttribute(new Uint8Array(this.mat), 1));
    const n = this.pos.length / 3;
    g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
