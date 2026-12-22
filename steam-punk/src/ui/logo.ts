/**
 * The STEAM PUNK wordmark, in the spirit of a torn brush-stroke logo: lowercase "steam" over "punk",
 * slanted, with jagged, spiky, dry-brush edges. Nothing is traced: each letter is a stroke skeleton,
 * swept with a seeded jittery brush (random spikes, forked tails), filled small, thresholded to one bit,
 * then painted pixel by pixel: banded pastel chrome, top highlight, a stepped extrusion, ink outline
 * and a dithered neon glow. Scale it up with integer factors for the pixel look.
 */
import { canvas, ctx2d, INK } from './pixel';

type Pt = [number, number];
interface Stroke { p: Pt[]; w?: number; tail?: number; head?: number; }

// Skeletons in x-height units: y = 0 is the top of the x-height, y = 1 the baseline.
const LETTERS: Record<string, { adv: number; s: Stroke[] }> = {
  s: { adv: 0.74, s: [{ p: [[0.72, 0.1], [0.5, -0.02], [0.2, 0.04], [0.08, 0.26], [0.3, 0.46], [0.58, 0.56], [0.66, 0.8], [0.42, 1.0], [0.06, 0.94]], tail: 0.3, head: 0.5 }] },
  t: { adv: 0.66, s: [
    { p: [[0.32, -0.62], [0.3, 0.3], [0.32, 0.86], [0.5, 1.02], [0.72, 0.92]], tail: 0.35 },
    { p: [[-0.08, 0.08], [0.4, 0.02], [0.82, -0.04], [1.02, -0.1]], w: 0.85, tail: 0.15 },
  ] },
  e: { adv: 0.76, s: [{ p: [[0.1, 0.5], [0.4, 0.5], [0.68, 0.44], [0.62, 0.14], [0.36, 0.0], [0.1, 0.22], [0.06, 0.66], [0.3, 1.0], [0.74, 0.86]], tail: 0.25 }] },
  a: { adv: 0.84, s: [
    { p: [[0.66, 0.14], [0.38, 0.0], [0.1, 0.32], [0.1, 0.8], [0.34, 1.0], [0.62, 0.66]], head: 0.6 },
    { p: [[0.7, -0.04], [0.68, 0.6], [0.72, 1.0], [0.86, 1.06]], tail: 0.3 },
  ] },
  m: { adv: 1.12, s: [
    { p: [[0.06, -0.04], [0.08, 1.02]], head: 0.6 },
    { p: [[0.08, 0.26], [0.28, 0.0], [0.46, 0.18], [0.48, 1.02]] },
    { p: [[0.48, 0.24], [0.7, 0.0], [0.9, 0.2], [0.92, 0.9], [1.08, 1.04]], tail: 0.3 },
  ] },
  p: { adv: 0.82, s: [
    { p: [[0.1, -0.06], [0.1, 0.9], [0.06, 1.62]], tail: 0.2 },
    { p: [[0.1, 0.2], [0.4, -0.02], [0.68, 0.24], [0.64, 0.72], [0.38, 0.98], [0.1, 0.82]] },
  ] },
  u: { adv: 0.84, s: [
    { p: [[0.08, -0.04], [0.08, 0.7], [0.3, 1.0], [0.64, 0.76]], head: 0.6 },
    { p: [[0.68, -0.04], [0.68, 0.9], [0.84, 1.06]], tail: 0.3 },
  ] },
  n: { adv: 0.84, s: [
    { p: [[0.08, -0.04], [0.1, 1.02]], head: 0.6 },
    { p: [[0.1, 0.28], [0.38, 0.0], [0.66, 0.2], [0.68, 0.9], [0.84, 1.06]], tail: 0.3 },
  ] },
  k: { adv: 0.9, s: [
    { p: [[0.08, -0.58], [0.1, 1.02]], head: 0.4 },
    { p: [[1.05, -0.32], [0.62, 0.06], [0.12, 0.56]], head: 0.12 },
    { p: [[0.34, 0.4], [0.62, 0.86], [0.86, 1.02], [1.18, 0.98]], tail: 0.12 },
  ] },
};

/** Seeded PRNG (mulberry32). */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Sweep a jagged brush along a polyline; returns the outline polygon (px) and the spine. */
function brush(pts: Pt[], hw: number, rnd: () => number, st: Stroke): { poly: Pt[]; spine: Pt[] } {
  const spine: Pt[] = [];
  const step = Math.max(0.8, hw * 0.4);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) spine.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  spine.push(pts[pts.length - 1]);
  const N = spine.length;
  const L: Pt[] = [], R: Pt[] = [];
  let jl = 0, jr = 0;
  const head = st.head ?? 0.75, tail = st.tail ?? 0.7;
  const dirAt = (i: number): Pt => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const [dx, dy] = dirAt(i);
    const nx = -dy, ny = dx;
    const w = hw * (head + (1 - head) * smooth(u / 0.22)) * (1 - (1 - tail) * smooth((u - 0.72) / 0.28));
    jl = jl * 0.55 + (rnd() - 0.5) * 0.7;
    jr = jr * 0.55 + (rnd() - 0.5) * 0.7;
    const [px, py] = spine[i];
    L.push([px + nx * w * (1 + jl * 0.62), py + ny * w * (1 + jl * 0.62)]);
    R.push([px - nx * w * (1 + jr * 0.62), py - ny * w * (1 + jr * 0.62)]);
    // Torn spikes: thin triangles out of the edge, swept back along the stroke.
    for (const side of [1, -1]) {
      if (i > 1 && i < N - 2 && rnd() < 0.038) {
        const len = hw * (0.7 + rnd() * 1.6);
        const back = -0.4 - rnd() * 0.6;
        const tip: Pt = [px + side * nx * (w + len) + dx * len * back, py + side * ny * (w + len) + dy * len * back];
        (side > 0 ? L : R).push(tip);
      }
    }
  }
  // Forked dry-brush ends.
  const cap = (i: number, sign: number): Pt[] => {
    const [dx0, dy0] = dirAt(i);
    const dx = dx0 * sign, dy = dy0 * sign, nx = -dy0, ny = dx0;
    const [px, py] = spine[i];
    const w = hw * (sign > 0 ? tail : head);
    const l1 = hw * (0.6 + rnd() * 1.4), l2 = hw * (0.3 + rnd() * 1.2);
    return [
      [px + dx * l1 + nx * w * 0.5, py + dy * l1 + ny * w * 0.5],
      [px + dx * l1 * 0.2, py + dy * l1 * 0.2],
      [px + dx * l2 - nx * w * 0.6, py + dy * l2 - ny * w * 0.6],
    ];
  };
  const poly: Pt[] = [...L, ...cap(N - 1, 1), ...R.reverse(), ...cap(0, -1).reverse()];
  return { poly, spine };
}

export interface Logo {
  canvas: HTMLCanvasElement;
  /** Bright edge pixels where sparkles may twinkle. */
  sparkles: Pt[];
}

/** A line of the mark: a word and where it sits, in x-height units. The first line is pink, the second cyan. */
export interface LogoLine { word: string; x: number; y: number; }

const WORDMARK: LogoLine[] = [
  { word: 'steam', x: 0, y: 0.7 },
  { word: 'punk', x: 0.8, y: 2.24 },
];

const cache = new Map<string, Logo>();

/** The logo rasterised with `unit` px per x-height (about 20-30). `lines` swaps the words (e.g. the favicon's "sp"). */
export function logo(unit = 24, lines: LogoLine[] = WORDMARK): Logo {
  const key = lines === WORDMARK ? String(unit) : unit + JSON.stringify(lines);
  const hit = cache.get(key);
  if (hit) return hit;
  const U = unit;
  const rnd = prng(0x5713a + U);
  const SLANT = 0.3;
  const hw = U * 0.12;
  const XS = 1.12;
  const pad = Math.ceil(U * 0.5) + 8;

  // Generate every stroke polygon in unit space * U, per line.
  const polys: { poly: Pt[]; spine: Pt[]; line: number }[] = [];
  let maxX = 0, maxY = 0, minY = 1e9;
  lines.forEach((ln, li) => {
    let x = ln.x;
    for (const ch of ln.word) {
      const L = LETTERS[ch];
      for (const st of L.s) {
        const pts: Pt[] = st.p.map(([px, py]) => [(x + px) * XS * U, (ln.y + py) * U]);
        const b = brush(pts, hw * (st.w ?? 1), rnd, st);
        polys.push({ ...b, line: li });
        for (const [px, py] of b.poly) { maxX = Math.max(maxX, px); maxY = Math.max(maxY, py); minY = Math.min(minY, py); }
      }
      x += L.adv + 0.1;
    }
  });
  const H = Math.ceil(maxY - minY) + pad * 2;
  const W = Math.ceil(maxX + (maxY - minY) * SLANT) + pad * 2;
  const oy = pad - minY;

  // Rasterise each line into its own 1-bit mask (slanted with a skew).
  const masks: Uint8Array[] = [];
  for (let li = 0; li < lines.length; li++) {
    const cv = canvas(W, H);
    const c = cv.getContext('2d')!;
    c.setTransform(1, 0, -SLANT, 1, pad + maxY * SLANT, oy);
    c.fillStyle = '#fff';
    c.strokeStyle = '#fff';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    for (const p of polys) {
      if (p.line !== li) continue;
      c.beginPath();
      p.poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill('nonzero');
      // A solid core so sharp turns never open holes.
      const n = p.spine.length;
      c.lineWidth = hw * 1.25;
      c.beginPath();
      for (let i = Math.floor(n * 0.15); i < Math.ceil(n * 0.85); i++) (i === Math.floor(n * 0.15) ? c.moveTo : c.lineTo).call(c, p.spine[i][0], p.spine[i][1]);
      c.stroke();
    }
    const d = c.getImageData(0, 0, W, H).data;
    const m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
    masks.push(m);
  }

  // Per-line vertical extents for the chrome gradient.
  const ext = masks.map((m) => {
    let t = H, b = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (y < t) t = y; if (y > b) b = y; }
    return [t, b];
  });
  const any = new Uint8Array(W * H);
  const owner = new Int8Array(W * H).fill(-1);
  // Later lines paint over earlier ones (punk sits in front of steam).
  masks.forEach((m, li) => { for (let i = 0; i < W * H; i++) if (m[i]) { any[i] = 1; owner[i] = li; } });

  const STOPS: [number, number][][] = [
    // steam: candy pink into peach, chrome horizon, lemon into coral.
    [[0, 0xfffaff], [0.2, 0xffc6f0], [0.44, 0xff8ad6], [0.53, 0xffb38a], [0.535, 0x5a2a8a], [0.6, 0xfff27a], [0.82, 0xffc98a], [1, 0xff8fb0]],
    // punk: ice into cyan, chrome horizon, mint into lilac.
    [[0, 0xf4fdff], [0.2, 0xb4f6ff], [0.44, 0x5fd8ff], [0.53, 0x8a9cff], [0.535, 0x2a2a7a], [0.6, 0xa8ffcf], [0.82, 0x9ee8ff], [1, 0xc7a6ff]],
  ];
  const grad = (li: number, t: number): number => {
    const s = STOPS[li];
    for (let i = 1; i < s.length; i++) {
      if (t <= s[i][0]) {
        const [t0, c0] = s[i - 1], [t1, c1] = s[i];
        const f = (t - t0) / Math.max(1e-6, t1 - t0);
        const ch = (sh: number) => Math.round(((c0 >> sh) & 255) * (1 - f) + ((c1 >> sh) & 255) * f);
        return (ch(16) << 16) | (ch(8) << 8) | ch(0);
      }
    }
    return s[s.length - 1][1];
  };

  // Extrusion: the letters pushed down-right.
  const DEPTH = Math.max(2, Math.round(U / 10));
  const extr = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (any[y * W + x]) continue;
    for (let d = 1; d <= DEPTH; d++) {
      const sx = x - d, sy = y - d;
      if (sx >= 0 && sy >= 0 && any[sy * W + sx]) { extr[y * W + x] = d; break; }
    }
  }
  // Ink outline around letters and extrusion; then distance for the glow.
  const solid = (i: number) => any[i] || extr[i];
  const ink = new Uint8Array(W * H);
  const OUT = U >= 22 ? 2 : 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (solid(i)) continue;
    let on = false;
    for (let dy = -OUT; dy <= OUT && !on; dy++) for (let dx = -OUT; dx <= OUT && !on; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > OUT + 1) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && solid(yy * W + xx)) on = true;
    }
    ink[i] = on ? 1 : 0;
  }
  const GLOW = 7;
  const dist = new Uint8Array(W * H).fill(255);
  let frontier: number[] = [];
  for (let i = 0; i < W * H; i++) if (solid(i) || ink[i]) { dist[i] = 0; frontier.push(i); }
  for (let d = 1; d <= GLOW; d++) {
    const next: number[] = [];
    for (const i of frontier) {
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (dist[j] > d) { dist[j] = d; next.push(j); }
      }
    }
    frontier = next;
  }

  // Paint.
  const out = canvas(W, H);
  const o = ctx2d(out);
  const img = o.createImageData(W, H);
  const px = img.data;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const sparkles: Pt[] = [];
  const put = (i: number, rgb: number, a = 255) => { px[i * 4] = rgb >> 16; px[i * 4 + 1] = (rgb >> 8) & 255; px[i * 4 + 2] = rgb & 255; px[i * 4 + 3] = a; };
  const inkRgb = parseInt(INK.slice(1), 16);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const li = owner[i];
    if (li >= 0) {
      const [t0, t1] = ext[li];
      const band = Math.floor((y - t0) / 2) * 2; // 2 px bands
      let rgb = grad(li, band / Math.max(1, t1 - t0));
      const up = y > 0 ? owner[i - W] : -1, dn = y < H - 1 ? owner[i + W] : -1, lf = x > 0 ? owner[i - 1] : -1;
      if (up !== li) { rgb = 0xffffff; if (((x * 7 + y * 3) % 23) === 0) sparkles.push([x, y]); }
      else if (lf !== li && up === li && y > 0 && owner[i - 2 * W] !== li) rgb = 0xffffff;
      else if (dn !== li) rgb = li === 0 ? 0xc0508a : 0x5a5ac0;
      else if (y < H - 1 && owner[i + 2 * W] !== li && dn === li) rgb = li === 0 ? 0xe07aa8 : 0x7a8ae0;
      put(i, rgb);
    } else if (extr[i]) {
      put(i, extr[i] <= DEPTH / 2 ? 0x7a3aa8 : 0x4a2276);
    } else if (ink[i]) {
      put(i, inkRgb);
    } else if (dist[i] <= GLOW) {
      // Dithered neon glow, fading out.
      const f = 1 - (dist[i] - 1) / GLOW;
      const th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      if (f * 0.95 > th) put(i, y < H * 0.52 ? 0xff4fd8 : 0x38f0ff, Math.round(70 + 110 * f));
    }
  }
  o.putImageData(img, 0, 0);
  const res = { canvas: out, sparkles };
  cache.set(key, res);
  return res;
}
