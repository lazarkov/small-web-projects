import type { Globe } from '../globe';
import { TEX_H, TEX_W, type SurfacePainter } from '../texture';
import { paintBorders } from './common';

/**
 * A country's ground, changing with the border snapshots - not swapped at
 * once, but grown: land it gained spreads out from its heart, land it lost
 * shrinks back toward it, over a second and a half, while the borders of
 * the new snapshot stay drawn throughout.
 */
const MS = 1600;

const canvas = () => Object.assign(document.createElement('canvas'), { width: TEX_W, height: TEX_H });
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class TerritorySpread {
  private tint: HTMLCanvasElement | null = null;
  private raf = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private readonly painter: SurfacePainter,
    private readonly globe: Globe,
    private readonly home: { polities: string[]; iso: string; tint: string },
    /** Where the country's heart is, [lon, lat]: the spreading's centre. */
    private readonly heart: [number, number]
  ) {}

  /** The borders changed: paint them, the country's new ground spreading or shrinking from the old. */
  repaint(): void {
    cancelAnimationFrame(this.raf);
    const { painter, globe, home } = this;
    // The new ground alone (no lines), kept for the frames.
    paintBorders(painter, globe, home, 'fill');
    const fresh = canvas();
    fresh.getContext('2d')!.drawImage(painter.canvas, 0, 0);
    const old = this.tint;
    this.tint = fresh;
    if (!old || this.still) return this.finish();
    // The new snapshot's lines alone, drawn over every frame.
    paintBorders(painter, globe, home, 'lines');
    const lines = canvas();
    lines.getContext('2d')!.drawImage(painter.canvas, 0, 0);
    // Ground both had, which stays put.
    const common = canvas();
    const c = common.getContext('2d')!;
    c.drawImage(fresh, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(old, 0, 0);
    // How far the change reaches from the heart: the farthest pixel gained or lost.
    const [hx, hy] = [((this.heart[0] + 180) / 360) * TEX_W, ((90 - this.heart[1]) / 180) * TEX_H];
    const a = old.getContext('2d')!.getImageData(0, 0, TEX_W, TEX_H).data;
    const b = fresh.getContext('2d')!.getImageData(0, 0, TEX_W, TEX_H).data;
    let reach = 0;
    for (let y = 0; y < TEX_H; y += 3) {
      for (let x = 0; x < TEX_W; x += 3) {
        const i = (y * TEX_W + x) * 4 + 3;
        if ((a[i] > 8) !== (b[i] > 8)) {
          // The texture wraps: the nearer way round.
          const dx = Math.min(Math.abs(x - hx), TEX_W - Math.abs(x - hx));
          reach = Math.max(reach, Math.hypot(dx, y - hy));
        }
      }
    }
    if (reach === 0) return this.finish();
    reach += 6;
    const ctx = painter.canvas.getContext('2d')!;
    const t0 = performance.now();
    // A disc about the heart (drawn twice more across the seam, so it wraps round the globe).
    const disc = (r: number) => {
      ctx.beginPath();
      for (const ox of [-TEX_W, 0, TEX_W]) {
        ctx.moveTo(hx + ox + r, hy);
        ctx.arc(hx + ox, hy, Math.max(0.1, r), 0, Math.PI * 2);
      }
    };
    const frame = () => {
      const u = Math.min(1, (performance.now() - t0) / MS);
      const grow = reach * ease(u);
      ctx.save();
      ctx.clearRect(0, 0, TEX_W, TEX_H);
      // Gained ground, inside the growing disc...
      ctx.save();
      disc(grow);
      ctx.clip();
      ctx.drawImage(fresh, 0, 0);
      ctx.restore();
      // ...lost ground, inside a disc shrinking back toward the heart...
      ctx.save();
      disc(reach - grow);
      ctx.clip();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(old, 0, 0);
      ctx.restore();
      // ...ground held throughout, and the new lines over it all.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(common, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(lines, 0, 0);
      ctx.restore();
      globe.refreshSurface();
      if (u < 1) this.raf = requestAnimationFrame(frame);
      else this.finish();
    };
    this.raf = requestAnimationFrame(frame);
  }

  private finish(): void {
    paintBorders(this.painter, this.globe, this.home);
  }
}
