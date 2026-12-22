import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
} from 'three';

/** Box flags: solid for collision, glow (unshaded, looks lit), top (only the top face, for floor patterns). */
export const S = 1, G = 2, T = 4;

export const ROLE = { staff: 0, customer: 1, guard: 2, cop: 3, commuter: 4 } as const;

export interface StaffSpec {
  x: number; z: number; h: number;
  role: number;
  name: string;
  color: string;
  shirt: number; pants: number; hair?: number;
  lines: string[];
  /** Tag the scripts look for: 'clerk', 'guard', 'librarian', 'gate', 'priest', 'reception'. */
  tag: string;
  weapon?: number;
  hp?: number;
}

/** A place people walk to; `seat` means they stay a long while facing `h`. */
export interface Spot { x: number; z: number; h: number; seat: boolean; }

/**
 * One interior, in local metres: x across (0..w), z deep (0..d), z = d is the street wall with the
 * door in the middle; the camera looks north from the street side, so that wall is kept low.
 */
export class Plan {
  /** Boxes: x0, y0, z0, x1, y1, z1, colour, flags. */
  readonly boxes: number[] = [];
  /** Animated screens: x0, y0, z0, x1, y1, z1, palette index. */
  readonly blinks: number[] = [];
  readonly staff: StaffSpec[] = [];
  readonly spots: Spot[] = [];
  /** Where commuters/workers appear and vanish (stairs, elevators); indices into spots. */
  readonly sources: number[] = [];
  /** Steam puffs (espresso machine, ramen pots): x, y, z. */
  readonly steam: number[] = [];
  crowd = 0;
  doorX: number;
  doorW = 2.4;
  /** Second exit through the north wall (station), x centre or -1. */
  farX = -1;
  /** z of a gate line (station, office), or -1. */
  gateZ = -1;
  /** Offering box (shrine). */
  offering: [number, number] | null = null;
  /** Default customer look: suits for offices and hotels. */
  suits = false;
  view = 24;

  constructor(readonly type: number, readonly w: number, readonly d: number, readonly name: string) {
    this.doorX = w / 2;
  }

  box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, col: number | string, flags = S): void {
    const c = typeof col === 'string' ? parseInt(col.slice(1), 16) : col;
    this.boxes.push(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c, flags);
  }

  /** A flat patch on the floor (no collision). */
  patch(x0: number, z0: number, x1: number, z1: number, col: number | string, y = 0.006, glow = false): void {
    this.box(x0, z0, x1, z1, y - 0.005, y, col, T | (glow ? G : 0));
  }

  blink(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, pal: number): void {
    this.blinks.push(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), pal);
  }

  spot(x: number, z: number, h = 0, seat = false): number {
    this.spots.push({ x, z, h, seat });
    return this.spots.length - 1;
  }

  person(spec: StaffSpec): void { this.staff.push(spec); }
}

// ------------------------------------------------------------------ mesh

const basic = new MeshBasicMaterial({ vertexColors: true });
const blinkMat = new MeshBasicMaterial({ color: '#ffffff' });
const unitBox = new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);
const _c = new Color();
const _m = new Matrix4();

/** Screen palettes for blinking boxes. */
export const BLINK_PAL: number[][] = [
  [0x6af2ff, 0xff4fd8, 0xfff27a, 0x7dff6a, 0xff7a3c, 0x9a7aff], // arcade
  [0x2b6fd6, 0xd62b8a, 0x2bd6a8, 0xf2e14b, 0x8a2bd6, 0xffffff], // karaoke video
  [0xffb000, 0x1d1d1d, 0xffb000, 0x46d160], // departure board
  [0xffffff, 0xd8f0ff, 0xfff6c8, 0xf0f0f0], // fluorescent shimmer
];

// Face shading baked into vertex colours: the sun sits behind the camera, a little to the west.
const SHADE_TOP = 1, SHADE_S = 0.9, SHADE_N = 0.7, SHADE_E = 0.8, SHADE_W = 0.86;

export interface Built { group: Group; blink: InstancedMesh | null; blinkPal: Uint8Array; dispose(): void; }

/** Merges every box into one unlit mesh with baked shading (one draw call) plus one instanced mesh for screens. */
export function buildMesh(plan: Plan): Built {
  const b = plan.boxes;
  const n = b.length / 8;
  let quads = 0;
  for (let k = 0; k < n; k++) quads += b[k * 8 + 7] & T ? 1 : 5;
  const pos = new Float32Array(quads * 12), col = new Float32Array(quads * 12);
  const idx = new Uint32Array(quads * 6);
  let q = 0;
  const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number,
    r: number, g: number, bl: number, shade: number, grad: boolean) => {
    const o = q * 12;
    pos[o] = ax; pos[o + 1] = ay; pos[o + 2] = az;
    pos[o + 3] = bx; pos[o + 4] = by; pos[o + 5] = bz;
    pos[o + 6] = cx; pos[o + 7] = cy; pos[o + 8] = cz;
    pos[o + 9] = dx; pos[o + 10] = dy; pos[o + 11] = dz;
    // a, b are the bottom edge of side faces: a soft gradient grounds the furniture.
    const lo = grad ? shade * 0.8 : shade;
    for (let v = 0; v < 4; v++) {
      const s = v < 2 ? lo : shade;
      col[o + v * 3] = r * s; col[o + v * 3 + 1] = g * s; col[o + v * 3 + 2] = bl * s;
    }
    q++;
  };
  for (let k = 0; k < n; k++) {
    const o = k * 8;
    const x0 = b[o], y0 = b[o + 1], z0 = b[o + 2], x1 = b[o + 3], y1 = b[o + 4], z1 = b[o + 5], c = b[o + 6], f = b[o + 7];
    const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, bl = (c & 255) / 255;
    const glow = (f & G) !== 0;
    const sh = (s: number) => (glow ? 1 : s);
    const grad = !glow && y1 - y0 > 0.25;
    // Winding: counter-clockwise seen from outside.
    quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, bl, sh(SHADE_TOP), false);
    if (f & T) continue;
    quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, bl, sh(SHADE_S), grad); // south (+z)
    quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, bl, sh(SHADE_N), grad); // north
    quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, bl, sh(SHADE_E), grad); // east
    quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, bl, sh(SHADE_W), grad); // west
  }
  // Each quad's corners run counter-clockwise seen from outside: triangles a-b-c, a-c-d.
  for (let k = 0; k < q; k++) {
    const vi = k * 4, ii = k * 6;
    idx[ii] = vi; idx[ii + 1] = vi + 1; idx[ii + 2] = vi + 2;
    idx[ii + 3] = vi; idx[ii + 4] = vi + 2; idx[ii + 5] = vi + 3;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.setIndex(new BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const group = new Group();
  const mesh = new Mesh(geo, basic);
  mesh.frustumCulled = false;
  group.add(mesh);

  const nb = plan.blinks.length / 7;
  const pal = new Uint8Array(nb);
  let blink: InstancedMesh | null = null;
  if (nb) {
    blink = new InstancedMesh(unitBox, blinkMat, nb);
    blink.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let k = 0; k < nb; k++) {
      const o = k * 7, p = plan.blinks;
      _m.makeScale(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]).setPosition(p[o], p[o + 1], p[o + 2]);
      blink.setMatrixAt(k, _m);
      blink.setColorAt(k, _c.setHex(BLINK_PAL[p[o + 6]][0]));
      pal[k] = p[o + 6];
    }
    blink.instanceColor!.setUsage(DynamicDrawUsage);
    blink.frustumCulled = false;
    group.add(blink);
  }
  return {
    group, blink, blinkPal: pal,
    dispose() { geo.dispose(); blink?.dispose(); },
  };
}

/** Re-colours the screens (call a few times a second). */
export function animateBlinks(bt: Built, t: number): void {
  const m = bt.blink;
  if (!m) return;
  for (let k = 0; k < bt.blinkPal.length; k++) {
    const pal = BLINK_PAL[bt.blinkPal[k]];
    const phase = Math.floor(t * (bt.blinkPal[k] === 2 ? 1.5 : 6) + k * 7.31 + Math.sin(k * 12.9) * 3);
    m.setColorAt(k, _c.setHex(pal[((phase % pal.length) + pal.length) % pal.length]));
  }
  m.instanceColor!.needsUpdate = true;
}
