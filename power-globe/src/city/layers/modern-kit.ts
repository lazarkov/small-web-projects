import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  Points,
  PointsMaterial,
  Vector3,
  type ColorRepresentation,
  type Material,
} from 'three';

/**
 * The modern landmarks' toolkit: a geometry builder that writes every
 * primitive of one landmark into a few merged buffers (one per material - so
 * a whole tower is two or three draw calls), the materials themselves (PBR,
 * with windows drawn by the shader and lit at night), aviation beacons and
 * construction cranes. Landmarks are modelled in metres in their own frame
 * (x along the building, y up, z across); the layer scales them to the
 * stage's 10 m units.
 */

export type V = [number, number, number];

interface Buf {
  p: number[];
  n: number[];
  c: number[];
}

const _p = new Vector3();
const _n = new Vector3();
const _e1 = new Vector3();
const _e2 = new Vector3();
const _f = new Vector3();

export class Kit {
  private readonly sets = new Map<string, Buf>();
  private readonly col = new Color(1, 1, 1);
  private key = 'matte';
  private mat: Matrix4 | null = null;

  /** Material key and colour for what follows. */
  use(key: string, color: ColorRepresentation): this {
    this.key = key;
    this.col.set(color);
    return this;
  }

  /** A transform applied to what follows (null: none). */
  at(m: Matrix4 | null): this {
    this.mat = m;
    return this;
  }

  private buf(): Buf {
    let b = this.sets.get(this.key);
    if (!b) this.sets.set(this.key, (b = { p: [], n: [], c: [] }));
    return b;
  }

  private vert(b: Buf, x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
    _p.set(x, y, z);
    _n.set(nx, ny, nz);
    if (this.mat) {
      _p.applyMatrix4(this.mat);
      _n.transformDirection(this.mat);
    }
    b.p.push(_p.x, _p.y, _p.z);
    b.n.push(_n.x, _n.y, _n.z);
    b.c.push(this.col.r, this.col.g, this.col.b);
  }

  /** A flat triangle. */
  tri(a: V, b: V, c: V): void {
    _e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _f.crossVectors(_e1, _e2);
    if (_f.lengthSq() < 1e-12) return;
    _f.normalize();
    const B = this.buf();
    this.vert(B, a[0], a[1], a[2], _f.x, _f.y, _f.z);
    this.vert(B, b[0], b[1], b[2], _f.x, _f.y, _f.z);
    this.vert(B, c[0], c[1], c[2], _f.x, _f.y, _f.z);
  }

  /** A triangle with vertex normals (turned to agree with its winding). */
  triN(a: V, b: V, c: V, na: V, nb: V, nc: V): void {
    _e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _f.crossVectors(_e1, _e2);
    if (_f.lengthSq() < 1e-12) return;
    _f.normalize();
    // A degenerate vertex normal (a grid's apex) takes the face's.
    const fix = (n: V): V => (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-8 || !Number.isFinite(n[0]) ? [_f.x, _f.y, _f.z] : n);
    na = fix(na);
    nb = fix(nb);
    nc = fix(nc);
    const s = _f.x * (na[0] + nb[0] + nc[0]) + _f.y * (na[1] + nb[1] + nc[1]) + _f.z * (na[2] + nb[2] + nc[2]) < 0 ? -1 : 1;
    const B = this.buf();
    this.vert(B, a[0], a[1], a[2], s * na[0], s * na[1], s * na[2]);
    this.vert(B, b[0], b[1], b[2], s * nb[0], s * nb[1], s * nb[2]);
    this.vert(B, c[0], c[1], c[2], s * nc[0], s * nc[1], s * nc[2]);
  }

  quad(a: V, b: V, c: V, d: V): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** A box: centre x/z, base y, sizes; turned by ry about its centre. */
  box(cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, ry = 0): void {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (dx: number, y: number, dz: number): V => [cx + dx * c + dz * s, y, cz - dx * s + dz * c];
    const hx = sx / 2, hz = sz / 2, y1 = y0 + sy;
    const a = P(-hx, y0, -hz), b = P(hx, y0, -hz), cc = P(hx, y0, hz), d = P(-hx, y0, hz);
    const e = P(-hx, y1, -hz), f = P(hx, y1, -hz), g = P(hx, y1, hz), h = P(-hx, y1, hz);
    this.quad(e, h, g, f); // top
    this.quad(a, b, cc, d); // bottom
    this.quad(a, e, f, b);
    this.quad(b, f, g, cc);
    this.quad(cc, g, h, d);
    this.quad(d, h, e, a);
  }

  /** A box between two corners (axis-aligned). */
  block(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.box((x0 + x1) / 2, Math.min(y0, y1), (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  }

  /** A four-sided member from a to b, w by d thick (a strut of a lattice). */
  strut(a: V, b: V, w: number, d = w, caps = false): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    const tx = dx / L, ty = dy / L, tz = dz / L;
    // u: horizontal, across the member; v: completes the frame.
    let ux = -tz, uy = 0, uz = tx;
    let ul = Math.hypot(ux, uz);
    if (ul < 1e-4) {
      ux = 1;
      uz = 0;
      ul = 1;
    }
    ux /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    const hw = w / 2, hd = d / 2;
    const C = (p: V, su: number, sv: number): V => [p[0] + ux * hw * su + vx * hd * sv, p[1] + uy * hw * su + vy * hd * sv, p[2] + uz * hw * su + vz * hd * sv];
    const a0 = C(a, -1, -1), a1 = C(a, 1, -1), a2 = C(a, 1, 1), a3 = C(a, -1, 1);
    const b0 = C(b, -1, -1), b1 = C(b, 1, -1), b2 = C(b, 1, 1), b3 = C(b, -1, 1);
    this.quad(a0, b0, b1, a1);
    this.quad(a1, b1, b2, a2);
    this.quad(a2, b2, b3, a3);
    this.quad(a3, b3, b0, a0);
    if (caps) {
      this.quad(a0, a1, a2, a3);
      this.quad(b0, b3, b2, b1);
    }
  }

  /**
   * A solid of revolution: profile [radius, y] from bottom to top, `seg`
   * sides (flat-sided when `flat`, e.g. an octagon with seg 8), optionally
   * stretched to an ellipse (sx, sz) and over an arc a0..a1.
   */
  lathe(prof: [number, number][], seg: number, o: { cx?: number; cz?: number; sx?: number; sz?: number; flat?: boolean; a0?: number; a1?: number; rot?: number } = {}): void {
    const cx = o.cx ?? 0, cz = o.cz ?? 0, sx = o.sx ?? 1, sz = o.sz ?? 1, rot = o.rot ?? 0;
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2;
    const P = (r: number, y: number, t: number): V => [cx + Math.cos(t) * r * sx, y, cz + Math.sin(t) * r * sz];
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
      // The profile edge's normal in (r, y).
      let nr = y1 - y0, ny = -(r1 - r0);
      const nl = Math.hypot(nr, ny) || 1;
      nr /= nl;
      ny /= nl;
      for (let j = 0; j < seg; j++) {
        const t0 = rot + a0 + ((a1 - a0) * j) / seg, t1 = rot + a0 + ((a1 - a0) * (j + 1)) / seg;
        const p00 = P(r0, y0, t0), p01 = P(r0, y0, t1), p10 = P(r1, y1, t0), p11 = P(r1, y1, t1);
        if (o.flat) {
          this.quad(p00, p10, p11, p01);
        } else {
          const n0: V = [Math.cos(t0) * nr, ny, Math.sin(t0) * nr], n1: V = [Math.cos(t1) * nr, ny, Math.sin(t1) * nr];
          this.triN(p00, p10, p11, n0, n0, n1);
          this.triN(p00, p11, p01, n0, n1, n1);
        }
      }
    }
  }

  /** A smooth surface through a grid of points, rows[i][j]. */
  grid(rows: V[][]): void {
    const R = rows.length, C = rows[0].length;
    const N: V[][] = [];
    for (let i = 0; i < R; i++) {
      N.push([]);
      for (let j = 0; j < C; j++) {
        const a = rows[i][Math.min(C - 1, j + 1)], b = rows[i][Math.max(0, j - 1)];
        const c = rows[Math.min(R - 1, i + 1)][j], d = rows[Math.max(0, i - 1)][j];
        _e1.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        _e2.set(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
        _f.crossVectors(_e1, _e2).normalize();
        N[i].push([_f.x, _f.y, _f.z]);
      }
    }
    for (let i = 0; i < R - 1; i++)
      for (let j = 0; j < C - 1; j++) {
        this.triN(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], N[i][j], N[i + 1][j], N[i + 1][j + 1]);
        this.triN(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1], N[i][j], N[i + 1][j + 1], N[i][j + 1]);
      }
  }

  sphere(cx: number, cy: number, cz: number, r: number, ws = 20, hs = 12): void {
    const prof: [number, number][] = [];
    for (let i = 0; i <= hs; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / hs;
      prof.push([Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    this.latheSmooth(prof, ws, cx, cz);
  }

  /** A lathe smooth along its profile too (domes, spheres). */
  latheSmooth(prof: [number, number][], seg: number, cx = 0, cz = 0, sx = 1, sz = 1): void {
    const rows: V[][] = prof.map(([r, y]) => {
      const row: V[] = [];
      for (let j = 0; j <= seg; j++) {
        const t = (Math.PI * 2 * j) / seg;
        row.push([cx + Math.cos(t) * r * sx, y, cz + Math.sin(t) * r * sz]);
      }
      return row;
    });
    this.grid(rows);
  }

  /** A vertical prism over a footprint ring [x, z] (convex or star-shaped about its centroid), with a lid. */
  prismRing(ring: [number, number][], y0: number, y1: number, lid = true): void {
    const n = ring.length;
    let cx = 0, cz = 0;
    for (const [x, z] of ring) {
      cx += x / n;
      cz += z / n;
    }
    for (let i = 0; i < n; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % n];
      this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]);
      if (lid) this.tri([cx, y1, cz], [x1, y1, z1], [x0, y1, z0]);
    }
  }

  /** A hipped roof over a rectangle centred at cx/cz (long side along x unless sx < sz). */
  hip(cx: number, y: number, cz: number, sx: number, sz: number, h: number, ry = 0): void {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (dx: number, yy: number, dz: number): V => [cx + dx * c + dz * s, yy, cz - dx * s + dz * c];
    const hx = sx / 2, hz = sz / 2;
    if (sx >= sz) {
      const r = hx - hz;
      const a = P(-hx, y, -hz), b = P(hx, y, -hz), d = P(hx, y, hz), e = P(-hx, y, hz), r0 = P(-r, y + h, 0), r1 = P(r, y + h, 0);
      this.quad(a, r0, r1, b);
      this.quad(d, r1, r0, e);
      this.tri(b, r1, d);
      this.tri(e, r0, a);
    } else {
      const r = hz - hx;
      const a = P(-hx, y, -hz), b = P(hx, y, -hz), d = P(hx, y, hz), e = P(-hx, y, hz), r0 = P(0, y + h, -r), r1 = P(0, y + h, r);
      this.quad(b, r0, r1, d);
      this.quad(e, r1, r0, a);
      this.tri(a, r0, b);
      this.tri(d, r1, e);
    }
  }

  /** Elliptical rings joined into bands: profile [a, b, y] (semi-axes along x and z), flat-shaded, over angles t0..t1. */
  rings(prof: [number, number, number][], seg: number, t0 = 0, t1 = Math.PI * 2, cx = 0, cz = 0): void {
    for (let i = 0; i < prof.length - 1; i++) {
      const [a0, b0, y0] = prof[i], [a1, b1, y1] = prof[i + 1];
      for (let j = 0; j < seg; j++) {
        const s0 = t0 + ((t1 - t0) * j) / seg, s1 = t0 + ((t1 - t0) * (j + 1)) / seg;
        this.quad(
          [cx + Math.cos(s0) * a0, y0, cz + Math.sin(s0) * b0],
          [cx + Math.cos(s0) * a1, y1, cz + Math.sin(s0) * b1],
          [cx + Math.cos(s1) * a1, y1, cz + Math.sin(s1) * b1],
          [cx + Math.cos(s1) * a0, y0, cz + Math.sin(s1) * b0],
        );
      }
    }
  }

  /** A flat disc facing along the horizontal direction n (a clock face). */
  disc(c: V, nx: number, nz: number, r: number, seg = 16): void {
    const l = Math.hypot(nx, nz) || 1;
    const ux = -nz / l, uz = nx / l;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0: V = [c[0] + ux * Math.cos(a0) * r, c[1] + Math.sin(a0) * r, c[2] + uz * Math.cos(a0) * r];
      const p1: V = [c[0] + ux * Math.cos(a1) * r, c[1] + Math.sin(a1) * r, c[2] + uz * Math.cos(a1) * r];
      this.tri(c, p0, p1);
    }
  }

  /** Has anything been drawn with this key? */
  has(key: string): boolean {
    return (this.sets.get(key)?.p.length ?? 0) > 0;
  }

  /** The merged meshes, one per material key used. */
  build(mats: Record<string, Material>, shadows: boolean): Group {
    const g = new Group();
    for (const [key, b] of this.sets) {
      if (!b.p.length) continue;
      const m = mats[key];
      if (!m) throw new Error(`modern-kit: no material ${key}`);
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(b.p, 3));
      geo.setAttribute('normal', new Float32BufferAttribute(b.n, 3));
      geo.setAttribute('color', new Float32BufferAttribute(b.c, 3));
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
      const mesh = new Mesh(geo, m);
      mesh.name = key;
      mesh.castShadow = shadows && key !== 'lamp';
      mesh.receiveShadow = shadows && key !== 'lamp';
      g.add(mesh);
    }
    return g;
  }
}

// ------------------------------------------------------------------ materials

/** Uniforms every landmark's shaders share: the night (0..1). */
export const SHARED = { uNight: { value: 0 } };

export interface WinSpec {
  /** Window bay width and floor height, metres. */
  bay: number;
  floor: number;
  /** Mullion and spandrel fractions of a cell (0..0.5). */
  mx: number;
  my: number;
  /** Glass colour and how much of it shows by day. */
  glass?: ColorRepresentation;
  glassK?: number;
  /** Share of windows lit at night. */
  lit?: number;
  /** The lit windows' colour. */
  warm?: ColorRepresentation;
}

export interface MatSet {
  all: Material[];
  /** Materials whose emissive follows the night: [material, colour, strength at night]. */
  glow: [MeshStandardMaterial, Color, number][];
  lamps: MeshBasicMaterial[];
  record: Record<string, Material>;
  /** Extra uniforms (the light-up sweep), on 'paint'. */
  sweep?: { uSweep: { value: number }; uSweepCol: { value: Color }; uSweepK: { value: number } };
}

export interface MatOpts {
  /** The painted steel's floodlight colour at night and its strength. */
  glow?: ColorRepresentation;
  glowK?: number;
  /** Stone/matte surfaces faintly lit at night (floodlit facades). */
  flood?: ColorRepresentation;
  floodK?: number;
  win?: WinSpec;
  curtain?: WinSpec;
  /** The light-up sweep on the paint (Skytree). */
  sweep?: boolean;
}

const WINDOW_VERT = /* glsl */ `
varying vec3 vOP;
varying vec3 vON;
`;

function windowShader(m: MeshStandardMaterial, w: WinSpec): void {
  const uni = {
    uWin: { value: [w.bay, w.floor, w.mx, w.my] },
    uGlass: { value: new Color(w.glass ?? 0x2c3a48) },
    uGlassK: { value: w.glassK ?? 0.85 },
    uLit: { value: w.lit ?? 0.55 },
    uWarm: { value: new Color(w.warm ?? 0xffc98a).multiplyScalar(1.6) },
  };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = SHARED.uNight;
    sh.uniforms.uWin = { value: uni.uWin.value };
    sh.uniforms.uGlass = uni.uGlass;
    sh.uniforms.uGlassK = uni.uGlassK;
    sh.uniforms.uLit = uni.uLit;
    sh.uniforms.uWarm = uni.uWarm;
    sh.vertexShader = WINDOW_VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
    sh.fragmentShader =
      WINDOW_VERT +
      'uniform float uNight; uniform vec4 uWin; uniform vec3 uGlass; uniform float uGlassK; uniform float uLit; uniform vec3 uWarm;\n' +
      sh.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
          float wWin = 0.0; float wHash = 0.0;
          {
            vec3 an = abs(vON);
            if (an.y < 0.55) {
              float u = an.x > an.z ? vOP.z : vOP.x;
              vec2 cell = vec2(u / uWin.x, vOP.y / uWin.y);
              vec2 f = fract(cell);
              wWin = step(uWin.z, f.x) * step(f.x, 1.0 - uWin.z) * step(uWin.w, f.y) * step(f.y, 0.94);
              vec2 id = floor(cell);
              wHash = fract(sin(dot(id, vec2(12.9898, 78.233)) + id.x * 0.37) * 43758.5453);
            }
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, uGlass * (0.8 + 0.4 * wHash), wWin * uGlassK);
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.12, wWin);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += wWin * step(wHash, uLit) * uNight * uWarm * (0.55 + 0.7 * fract(wHash * 7.13));`,
        );
  };
  m.customProgramCacheKey = () => 'modern-win';
}

function sweepShader(m: MeshStandardMaterial, s: NonNullable<MatSet['sweep']>): void {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSweep = s.uSweep;
    sh.uniforms.uSweepCol = s.uSweepCol;
    sh.uniforms.uSweepK = s.uSweepK;
    sh.vertexShader = 'varying float vOY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOY = position.y;');
    sh.fragmentShader =
      'varying float vOY; uniform float uSweep; uniform vec3 uSweepCol; uniform float uSweepK;\n' +
      sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= step(vOY, uSweep);
        totalEmissiveRadiance += uSweepCol * uSweepK * (1.0 - smoothstep(0.0, 26.0, abs(vOY - uSweep)));`,
      );
  };
  m.customProgramCacheKey = () => 'modern-sweep';
}

/** A landmark part's materials, clipped by its construction planes. */
export function materials(planes: Plane[], o: MatOpts = {}): MatSet {
  const std = (rough: number, metal: number) =>
    new MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: DoubleSide, clippingPlanes: planes, clipShadows: true });
  const matte = std(0.88, 0);
  const stone = std(0.7, 0.02);
  const paint = std(0.5, 0.15);
  const metal = std(0.32, 0.6);
  const roof = std(0.62, 0.25);
  const glass = std(0.6, 0.05);
  const curtain = std(0.3, 0.35);
  windowShader(glass, o.win ?? { bay: 3.6, floor: 4, mx: 0.18, my: 0.3 });
  windowShader(curtain, o.curtain ?? { bay: 1.6, floor: 4, mx: 0.05, my: 0.16, glass: 0x3a4d60, glassK: 0.9, lit: 0.8 });
  const lamp = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, clippingPlanes: planes, toneMapped: true });
  const set: MatSet = {
    all: [matte, stone, paint, metal, roof, glass, curtain, lamp],
    glow: [],
    lamps: [lamp],
    record: { matte, stone, paint, metal, roof, glass, curtain, lamp },
  };
  if (o.sweep) {
    set.sweep = { uSweep: { value: 1e5 }, uSweepCol: { value: new Color(1, 1, 1) }, uSweepK: { value: 0 } };
    sweepShader(paint, set.sweep);
  }
  if (o.glow) {
    set.glow.push([paint, new Color(o.glow), o.glowK ?? 1]);
    set.glow.push([metal, new Color(o.glow), (o.glowK ?? 1) * 0.6]);
  }
  if (o.flood) {
    set.glow.push([stone, new Color(o.flood), o.floodK ?? 0.25]);
    set.glow.push([matte, new Color(o.flood), (o.floodK ?? 0.25) * 0.5]);
    set.glow.push([glass, new Color(o.flood), (o.floodK ?? 0.25) * 0.6]);
    set.glow.push([roof, new Color(o.flood), (o.floodK ?? 0.25) * 0.4]);
  }
  return set;
}

// -------------------------------------------------------------------- beacons

let dotTex: CanvasTexture | null = null;
function dot(): CanvasTexture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dotTex = new CanvasTexture(c);
  return dotTex;
}

/** Glowing points (aviation beacons, lamps along cables): screen-size or world-size. */
export function lights(pts: V[], color: ColorRepresentation, size: number, worldSize: boolean, planes: Plane[]): Points<BufferGeometry, PointsMaterial> {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pts.flat(), 3));
  const mat = new PointsMaterial({
    color,
    size,
    sizeAttenuation: worldSize,
    map: dot(),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    clippingPlanes: planes,
    fog: true,
  });
  const p = new Points(geo, mat);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
}

// --------------------------------------------------------------------- cranes

/** A tower crane, base at the origin: its mast is one unit tall (scaled in y), its head separate. */
export function craneParts(lite: boolean): { mast: BufferGeometry; head: BufferGeometry } {
  const k = new Kit();
  k.use('paint', 0xd8a21c);
  // Mast: a 2.2 m lattice column, one metre tall (scaled to height).
  const h = 2.2 / 2;
  for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]] as [number, number][]) k.strut([x, 0, z], [x, 1, z], 0.35);
  const mast = k.build({ paint: new MeshStandardMaterial() }, false).children[0] as Mesh;
  const k2 = new Kit();
  k2.use('paint', 0xd8a21c);
  // Jib 42 m, counter-jib 14 m, apex, cab.
  const step = lite ? 7 : 3.5;
  for (let x = -14; x < 42; x += step) {
    const x1 = Math.min(42, x + step);
    k2.strut([x, 0, -0.9], [x1, 0, -0.9], 0.25);
    k2.strut([x, 0, 0.9], [x1, 0, 0.9], 0.25);
    k2.strut([x, 1.6, 0], [x1, 1.6, 0], 0.25);
    k2.strut([x, 0, -0.9], [x1, 1.6, 0], 0.15);
    k2.strut([x, 0, 0.9], [x1, 1.6, 0], 0.15);
  }
  k2.strut([0, 0, 0], [0, 8, 0], 0.8);
  k2.strut([0, 8, 0], [40, 1.6, 0], 0.12);
  k2.strut([0, 8, 0], [-14, 1.6, 0], 0.12);
  k2.use('paint', 0x6d6f70);
  k2.box(-11, -2.5, 0, 5, 2.5, 3); // counterweight
  k2.use('paint', 0xe9e4d8);
  k2.box(1.8, -2.2, 1.6, 2.4, 2.2, 2.2); // cab
  k2.use('metal', 0x444444);
  k2.strut([24, 0, 0], [24, -18, 0], 0.08); // hook line
  k2.box(24, -19.2, 0, 1, 1.2, 1);
  const head = k2.build({ paint: new MeshStandardMaterial(), metal: new MeshStandardMaterial() }, false);
  // Merge the head's two meshes into one geometry (colours are per vertex).
  const geos = head.children.map((c) => (c as Mesh).geometry as BufferGeometry);
  return { mast: mast.geometry as BufferGeometry, head: mergeSimple(geos) };
}

function mergeSimple(gs: BufferGeometry[]): BufferGeometry {
  const names = ['position', 'normal', 'color'];
  const out = new BufferGeometry();
  for (const n of names) {
    const arrs = gs.map((g) => g.getAttribute(n).array as Float32Array);
    const len = arrs.reduce((s, a) => s + a.length, 0);
    const a = new Float32Array(len);
    let o = 0;
    for (const x of arrs) {
      a.set(x, o);
      o += x.length;
    }
    out.setAttribute(n, new Float32BufferAttribute(a, 3));
  }
  out.computeBoundingSphere();
  return out;
}

// ---------------------------------------------------------------------- utils

/** Piecewise-linear lookup in [x, y] pairs (sorted by x). */
export function lerpTable(t: [number, number][], x: number): number {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++)
    if (x <= t[i][0]) {
      const [x0, y0] = t[i - 1], [x1, y1] = t[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  return t[t.length - 1][1];
}

export const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
