/**
 * The land layer's masks: the land, the reclaimed land's years, the city's
 * extent by year and the parks, painted into one RGBA texture per region.
 *   R - land today (antialiased; holes, ponds and moats cut out)
 *   G - the year the land was made (0 = always land; else 1 + (year-1400)/700*254)
 *   B - the first year the city covers it ((year-1400)/700*255, 255 = never), blurred so the city's edge is soft
 *   A - parks and gardens
 * Plus, for a city with water dug in its time, one more byte a pixel: the
 * year it was dug (land before).
 */
import { DataTexture, LinearFilter, NearestFilter, RGBAFormat, RedFormat, UnsignedByteType, ClampToEdgeWrapping } from 'three';

import { currentCity } from '../current';
import { toXZ } from '../geo';
import { oldShore, riverBirth, type Dug, type Extent, type LandData, type Reclaim, type Ring } from './land-data';

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface Mask {
  rect: Rect;
  w: number;
  h: number;
  data: Uint8Array;
  tex: DataTexture;
  /**
   * Water dug in the city's time (one byte a pixel, reclaimCode of the year;
   * 0 none): the docks, basins, reservoirs and lakes of reclaim.json's `dug`
   * entries and the canals of land.json dated by riverBirth - land there
   * before that year. null: the city has none.
   */
  dug: Uint8Array | null;
  dugTex: DataTexture | null;
}

export const reclaimCode = (year: number) => 1 + Math.round(Math.max(0, Math.min(1, (year - 1400) / 700)) * 254);
export const reclaimYearOf = (g: number) => (g < 1 ? -Infinity : 1400 + ((g - 1) / 254) * 700);
const urbanCode = (year: number) => Math.round(Math.max(0, Math.min(1, (year - 1400) / 700)) * 255);

export interface MaskInput {
  land: LandData;
  /** The land made from the water (splitReclaim's `made`). */
  reclaim: Reclaim[];
  extent: Extent[];
  /** The water dug from the land (splitReclaim's `dug`). */
  dug?: Dug[];
}

/** Paint the masks for one region of the scene, `w` x `h` pixels. */
/**
 * Present-day land the reclaim list missed: whatever lies inside the old
 * shore (CityConfig.land.oldShore) and isn't in reclaim.json takes the year
 * of the nearest landfill (never before `floorYear`), or `lateYear` - so a
 * bay's wharves and islands don't sit in the old bay as farmland.
 */
function adoptOrphans(data: Uint8Array, w: number, h: number, sea: Uint8Array, floorYear: number, lateYear: number): void {
  const n = w * h;
  const nb = new Int32Array(4);
  const old = (i: number) => data[i * 4] >= 128 && data[i * 4 + 1] === 0;
  // Antialiased edges of the landfill shapes leave tiny codes (years before 1590) - no landfill is that old.
  const min = reclaimCode(1585);
  for (let i = 1; i < data.length; i += 4) if (data[i] < min) data[i] = 0;
  // 1 settled, 2 orphan.
  const kind = new Uint8Array(n);
  const q = new Int32Array(n);
  // Inside the old bay it is all landfill.
  for (let i = 0; i < n; i++) if (sea[i] && old(i)) kind[i] = 2;
  // From the landfill outward into the orphans, carrying its year.
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) if (data[i * 4] >= 64 && data[i * 4 + 1] > 0) q[tail++] = i;
  const floor = reclaimCode(floorYear);
  while (head < tail) {
    const i = q[head++];
    const x = i % w;
    const g = Math.max(floor, data[i * 4 + 1]);
    (nb[0] = x > 0 ? i - 1 : -1), (nb[1] = x < w - 1 ? i + 1 : -1), (nb[2] = i >= w ? i - w : -1), (nb[3] = i < n - w ? i + w : -1);
    for (const j of nb) if (j >= 0 && kind[j] === 2) (kind[j] = 1), (data[j * 4 + 1] = g), (q[tail++] = j);
  }
  const late = reclaimCode(lateYear);
  for (let i = 0; i < n; i++) if (kind[i] === 2) data[i * 4 + 1] = late;
  // Spread the landfill's years a few pixels into the water around it, so the filtered texture's edges don't read as old land.
  for (let pass = 0; pass < 3; pass++) {
    const g0 = new Uint8Array(n);
    for (let i = 0; i < n; i++) g0[i] = data[i * 4 + 1];
    for (let i = 0; i < n; i++) {
      if (data[i * 4] >= 200 || g0[i]) continue;
      const x = i % w;
      let m = 0;
      if (x > 0) m = Math.max(m, g0[i - 1]);
      if (x < w - 1) m = Math.max(m, g0[i + 1]);
      if (i >= w) m = Math.max(m, g0[i - w]);
      if (i < n - w) m = Math.max(m, g0[i + w]);
      data[i * 4 + 1] = m;
    }
  }
}

export function buildMask(input: MaskInput, rect: Rect, w: number, h: number): Mask {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const sx = w / (rect.x1 - rect.x0);
  const sz = h / (rect.z1 - rect.z0);
  const metresPerPx = 10 / sx;
  const path = (ring: Ring) => {
    g.beginPath();
    ring.forEach(([lon, lat], i) => {
      const [x, z] = toXZ(lon, lat);
      const px = (x - rect.x0) * sx;
      const pz = (z - rect.z0) * sz;
      if (i) g.lineTo(px, pz);
      else g.moveTo(px, pz);
    });
    g.closePath();
  };
  const grey = (v: number) => `rgb(${v},${v},${v})`;
  const data = new Uint8Array(w * h * 4);
  const take = (ch: number, blurPx: number) => {
    if (blurPx > 0.3) {
      // Blur the channel by drawing it onto itself through a blur filter.
      const c2 = document.createElement('canvas');
      c2.width = w;
      c2.height = h;
      const g2 = c2.getContext('2d', { willReadFrequently: true })!;
      g2.filter = `blur(${blurPx}px)`;
      g2.drawImage(canvas, 0, 0);
      read(g2, ch);
      c2.width = c2.height = 0;
    } else read(g, ch);
  };
  const read = (ctx: CanvasRenderingContext2D, ch: number) => {
    const img = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0, j = ch; i < img.length; i += 4, j += 4) data[j] = img[i];
  };
  const reset = (v: number) => {
    g.filter = 'none';
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = grey(v);
    g.fillRect(0, 0, w, h);
  };

  // R: the land of today, less its ponds and moats.
  reset(0);
  g.fillStyle = grey(255);
  for (const r of input.land.land) {
    path(r);
    g.fill();
  }
  g.fillStyle = grey(0);
  for (const r of input.land.holes ?? []) {
    path(r);
    g.fill();
  }
  take(0, metresPerPx < 8 ? 0.6 : 0);

  // G: the year each piece of reclaimed land was made - latest first, so the earliest wins where they overlap.
  reset(0);
  for (const r of [...input.reclaim].sort((a, b) => b.year - a.year)) {
    g.fillStyle = grey(reclaimCode(r.year));
    path(r.ring);
    g.fill();
  }
  take(1, 0);
  const shore = oldShore();
  {
    const sea = new Uint8Array(w * h);
    if (shore) {
      reset(0);
      g.fillStyle = grey(255);
      path(shore.ring);
      g.fill();
      const img = g.getImageData(0, 0, w, h).data;
      for (let i = 0; i < sea.length; i++) sea[i] = img[i * 4] > 127 ? 1 : 0;
    }
    adoptOrphans(data, w, h, sea, shore?.floor ?? 1920, shore?.late ?? 1955);
  }

  // B: the first year the city reached each place (blurred ~250 m for a soft edge).
  reset(255);
  for (const e of [...input.extent].sort((a, b) => b.year - a.year)) {
    g.fillStyle = grey(urbanCode(e.year));
    for (const r of e.rings) {
      path(r);
      g.fill();
    }
  }
  take(2, Math.min(60, 250 / metresPerPx));

  // A: parks and gardens.
  reset(0);
  // 255 a park in every year; 128 grounds that became gardens only later (CityConfig.land.lateGardens; drawn last so they win).
  const late = currentCity().land?.lateGardens?.parks;
  const castle = (p: { name?: string; ja?: string }) => !!late && late.test(`${p.name ?? ''} ${p.ja ?? ''}`);
  const parks = input.land.parks ?? [];
  for (const p of [...parks.filter((q) => !castle(q)), ...parks.filter(castle)]) {
    g.fillStyle = grey(castle(p) ? 128 : 255);
    path(p.ring);
    g.fill();
  }
  take(3, Math.min(3, 8 / metresPerPx));

  // The water dug in the city's time: its year where it was land before (the earliest wins where they overlap).
  let dug: Uint8Array<ArrayBuffer> | null = null;
  // Canal stretches dug in the city's time (a river's stretches may differ: riverBirth asks per point).
  const canals: { a: [number, number]; b: [number, number]; y: number; wpx: number }[] = [];
  for (const r of input.land.rivers ?? []) {
    if (r.line.length < 2) continue;
    // The cut a little wider than the water, so the ground closes over its banks too.
    const wpx = Math.max(1.5, ((r.width || 20) + 8) / metresPerPx);
    for (let i = 0; i + 1 < r.line.length; i++) {
      const y = riverBirth(r, i);
      if (y > 1401) canals.push({ a: toXZ(...r.line[i]), b: toXZ(...r.line[i + 1]), y, wpx });
    }
  }
  if (input.dug?.length || canals.length) {
    reset(0);
    for (const d of [...(input.dug ?? [])].sort((a, b) => b.year - a.year)) {
      g.fillStyle = grey(reclaimCode(d.year));
      path(d.ring);
      g.fill();
    }
    g.lineCap = 'round';
    for (const c of canals.sort((a, b) => b.y - a.y)) {
      g.strokeStyle = grey(reclaimCode(c.y));
      g.lineWidth = c.wpx;
      g.beginPath();
      g.moveTo((c.a[0] - rect.x0) * sx, (c.a[1] - rect.z0) * sz);
      g.lineTo((c.b[0] - rect.x0) * sx, (c.b[1] - rect.z0) * sz);
      g.stroke();
    }
    const img = g.getImageData(0, 0, w, h).data;
    dug = new Uint8Array(w * h);
    for (let i = 0; i < dug.length; i++) dug[i] = img[i * 4];
    // Grown two pixels, so the ground closes over the whole hole (the land mask's edge is filtered, this one is not),
    // and antialiased edges take their neighbours' year rather than reading as older.
    for (let pass = 0; pass < 2; pass++) {
      const keep = dug.slice();
      for (let i = 0; i < dug.length; i++) {
        const x = i % w;
        let m = keep[i];
        if (x > 0) m = Math.max(m, keep[i - 1]);
        if (x < w - 1) m = Math.max(m, keep[i + 1]);
        if (i >= w) m = Math.max(m, keep[i - w]);
        if (i < dug.length - w) m = Math.max(m, keep[i + w]);
        dug[i] = m;
      }
    }
  }
  canvas.width = canvas.height = 0;

  const tex = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;
  let dugTex: DataTexture | null = null;
  if (dug) {
    dugTex = new DataTexture(dug, w, h, RedFormat, UnsignedByteType);
    dugTex.magFilter = NearestFilter;
    dugTex.minFilter = NearestFilter;
    dugTex.generateMipmaps = false;
    dugTex.wrapS = dugTex.wrapT = ClampToEdgeWrapping;
    dugTex.flipY = false;
    dugTex.unpackAlignment = 1;
    dugTex.needsUpdate = true;
  }
  return { rect, w, h, data, tex, dug, dugTex };
}

/** A mask's channel at scene [x, z] (nearest pixel, 0..255), or -1 outside it. */
export function sampleMask(m: Mask, x: number, z: number, ch: number): number {
  const px = Math.floor(((x - m.rect.x0) / (m.rect.x1 - m.rect.x0)) * m.w);
  const pz = Math.floor(((z - m.rect.z0) / (m.rect.z1 - m.rect.z0)) * m.h);
  if (px < 0 || pz < 0 || px >= m.w || pz >= m.h) return -1;
  return m.data[(pz * m.w + px) * 4 + ch];
}

/** When the water at scene [x, z] was dug (land before), or -Infinity (not dug water / outside the mask). */
export function dugYearAt(m: Mask, x: number, z: number): number {
  if (!m.dug) return -Infinity;
  const px = Math.floor(((x - m.rect.x0) / (m.rect.x1 - m.rect.x0)) * m.w);
  const pz = Math.floor(((z - m.rect.z0) / (m.rect.z1 - m.rect.z0)) * m.h);
  if (px < 0 || pz < 0 || px >= m.w || pz >= m.h) return -Infinity;
  return reclaimYearOf(m.dug[pz * m.w + px]);
}
