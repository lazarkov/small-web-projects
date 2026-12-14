import { Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4 } from 'three';

import { BOUNDS } from '../geo';
import type { LandData, LL } from './transport-data';
import { smokeMaterial } from './transport-mat';

/**
 * Smoke and steam from locomotives' chimneys and steamers' funnels: puffs
 * that rise, swell, drift downwind and thin out, from one instanced mesh.
 */
export class Smoke {
  readonly mesh: InstancedMesh;
  private readonly alpha: InstancedBufferAttribute;
  private readonly p: Float32Array; // x y z vx vy vz age life size0 size1 a0
  private next = 0;
  private readonly m = new Matrix4();
  private readonly c = new Color();

  constructor(readonly capacity: number) {
    const geo = new IcosahedronGeometry(1, 1);
    this.alpha = new InstancedBufferAttribute(new Float32Array(capacity), 1);
    geo.setAttribute('aAlpha', this.alpha);
    this.mesh = new InstancedMesh(geo, smokeMaterial(), capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.setColorAt(0, new Color(1, 1, 1));
    this.p = new Float32Array(capacity * 11);
    for (let i = 0; i < capacity; i++) this.p[i * 11 + 7] = 0;
    this.mesh.count = capacity;
    for (let i = 0; i < capacity; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }

  /** A puff at (x, y, z): size from s0 to s1 over its life, grey tone g, opacity a. */
  emit(x: number, y: number, z: number, s0: number, s1: number, life: number, g: number, a: number, rise = 0.4): void {
    const i = this.next;
    this.next = (this.next + 1) % this.capacity;
    const o = i * 11;
    const r = () => Math.random() - 0.5;
    this.p.set([x, y, z, 0.12 + r() * 0.1, rise * (0.8 + Math.random() * 0.4), r() * 0.1, 0, life, s0, s1, a], o);
    this.mesh.setColorAt(i, this.c.setRGB(g, g, g * 0.98));
  }

  update(dt: number): void {
    const p = this.p;
    for (let i = 0; i < this.capacity; i++) {
      const o = i * 11;
      const life = p[o + 7];
      if (life <= 0) continue;
      p[o + 6] += dt;
      const u = p[o + 6] / life;
      if (u >= 1) {
        p[o + 7] = 0;
        this.alpha.array[i] = 0;
        this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
        continue;
      }
      p[o] += p[o + 3] * dt;
      p[o + 1] += p[o + 4] * dt * (1 - u * 0.6);
      p[o + 2] += p[o + 5] * dt;
      const s = p[o + 8] + (p[o + 9] - p[o + 8]) * Math.sqrt(u);
      this.m.makeScale(s, s * 0.8, s).setPosition(p[o], p[o + 1], p[o + 2]);
      this.mesh.setMatrixAt(i, this.m);
      this.alpha.array[i] = p[o + 10] * Math.min(1, u * 8) * (1 - u) ** 1.4;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alpha.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/**
 * Where the land is, rasterised from land.json (present-day land; rivers cut
 * out as water) so ships can be kept to water cheaply.
 */
export class LandMask {
  private readonly w: number;
  private readonly h: number;
  private readonly bits: Uint8Array;

  /** erase: rings that were water then (land reclaimed later). */
  constructor(land: LandData, erase: LL[][] = []) {
    const [W, S, E, N] = BOUNDS;
    this.w = 1300;
    this.h = Math.round((this.w * (N - S) * 110.95) / ((E - W) * 111.32 * Math.cos((((S + N) / 2) * Math.PI) / 180)));
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    const px = (p: LL): [number, number] => [((p[0] - W) / (E - W)) * this.w, ((N - p[1]) / (N - S)) * this.h];
    g.fillStyle = '#fff';
    const ring = (r: LL[]) => {
      g.beginPath();
      r.forEach((p, i) => (i ? g.lineTo(...px(p)) : g.moveTo(...px(p))));
      g.closePath();
      g.fill();
    };
    for (const r of land.land) ring(r);
    g.fillStyle = '#000';
    for (const r of land.holes ?? []) ring(r);
    for (const r of erase) ring(r);
    g.strokeStyle = '#000';
    g.lineCap = 'round';
    for (const rv of land.rivers ?? []) {
      g.lineWidth = Math.max(1, (rv.width / ((E - W) * 111320 * Math.cos((((S + N) / 2) * Math.PI) / 180))) * this.w);
      g.beginPath();
      rv.line.forEach((p, i) => (i ? g.lineTo(...px(p)) : g.moveTo(...px(p))));
      g.stroke();
    }
    const d = g.getImageData(0, 0, this.w, this.h).data;
    this.bits = new Uint8Array(this.w * this.h);
    for (let i = 0; i < this.bits.length; i++) this.bits[i] = d[i * 4] > 127 ? 1 : 0;
  }

  isLand(lon: number, lat: number): boolean {
    const [W, S, E, N] = BOUNDS;
    const x = Math.floor(((lon - W) / (E - W)) * this.w);
    const y = Math.floor(((N - lat) / (N - S)) * this.h);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.bits[y * this.w + x] === 1;
  }

  /** Is the water clear within r cells around (lon, lat)? */
  clear(lon: number, lat: number, r = 1): boolean {
    const [W, S, E, N] = BOUNDS;
    const dx = (E - W) / this.w;
    const dy = (N - S) / this.h;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (this.isLand(lon + i * dx, lat + j * dy)) return false;
    return true;
  }
}
