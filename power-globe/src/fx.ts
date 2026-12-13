/**
 * Time-machine effect: light streaks while time is moving. They follow one
 * "travel" level, 0 at rest and 1 at full speed, eased so they swell and fade
 * rather than snap.
 */

import { pixelRatio } from './quality';

const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class TravelFx {
  private target = 0;
  private level = 0;
  private readonly streaks: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly particles = Array.from({ length: 140 }, () => this.spawn());

  constructor(host: HTMLElement) {
    this.streaks = document.createElement('canvas');
    this.streaks.className = 'warp';
    this.streaks.setAttribute('aria-hidden', 'true');
    host.append(this.streaks);
    this.ctx = this.streaks.getContext('2d')!;
    addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame(() => this.frame());
  }

  /** 0 at rest, 1 while time is flying. */
  setTravel(level: number): void {
    this.target = level;
  }

  private spawn() {
    return { a: Math.random() * Math.PI * 2, r: Math.random() * 0.9 + 0.05, v: 0.4 + Math.random() };
  }

  private resize(): void {
    const dpr = pixelRatio();
    this.streaks.width = innerWidth * dpr;
    this.streaks.height = innerHeight * dpr;
  }

  private frame(): void {
    this.level += (this.target - this.level) * 0.06;
    const { ctx } = this;
    const { width: w, height: h } = this.streaks;
    ctx.clearRect(0, 0, w, h);
    if (!prefersReducedMotion && this.level > 0.01) {
      // Streaks fly outward from the centre, like stars at warp.
      const cx = w / 2;
      const cy = h / 2;
      const reach = Math.hypot(cx, cy);
      ctx.lineCap = 'round';
      for (const p of this.particles) {
        p.r += 0.006 * p.v * (0.4 + this.level);
        if (p.r > 1.05) Object.assign(p, this.spawn(), { r: 0.05 });
        const r0 = p.r * reach;
        const r1 = r0 + reach * 0.08 * this.level * p.v;
        const alpha = Math.min(1, p.r * 1.6) * 0.5 * this.level;
        ctx.strokeStyle = `rgba(255, 236, 220, ${alpha})`;
        ctx.lineWidth = 1 + p.v;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(p.a) * r0, cy + Math.sin(p.a) * r0);
        ctx.lineTo(cx + Math.cos(p.a) * r1, cy + Math.sin(p.a) * r1);
        ctx.stroke();
      }
    }
    requestAnimationFrame(() => this.frame());
  }
}
