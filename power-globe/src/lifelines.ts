import { pixelRatio } from './quality';
import { INK, POWER_RED } from './palette';
import type { TimeScale } from './timescale';

/**
 * The lifelines strip above the slider: each item - a life, a reign, a term
 * in office - is a bar from start to end on the timeline's scale, with dots
 * for its marks (discoveries, say). Items active in the chosen year are
 * bright; the selected one is red. Hover names an item; click selects it.
 */

export interface LifelineItem {
  id: string;
  from: number;
  /** Null while still running. */
  to: number | null;
  /** Years to dot on the bar. */
  marks: number[];
  /** Tooltip: a title and a line under it. */
  title: string;
  detail: string;
}

const LANES = 9;
const LANE_H = 4;
const LANE_GAP = 2;
/** Narrowest bar drawn: on a compressed scale an ancient life is under a pixel. */
const MIN_BAR_PX = 4;

export class Lifelines {
  private readonly canvas: HTMLCanvasElement;
  private lane = new Map<LifelineItem, number>();
  private packedWidth = 0;
  selected: string | null = null;

  constructor(
    host: HTMLElement,
    private readonly items: LifelineItem[],
    private readonly opts: {
      scale: TimeScale;
      now: number;
      year: () => number;
      tooltip: HTMLElement;
      placeTooltip: (tooltip: HTMLElement, e: PointerEvent) => void;
      onSelect: (id: string) => void;
      label: string;
    }
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lifelines';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', opts.label);
    host.before(this.canvas);

    this.canvas.addEventListener('pointermove', (e) => {
      const item = this.itemAt(e);
      this.canvas.style.cursor = item ? 'pointer' : '';
      const t = this.opts.tooltip;
      if (!item) {
        t.hidden = true;
        return;
      }
      t.replaceChildren();
      const name = document.createElement('span');
      name.className = 'tooltip-name';
      name.textContent = item.title;
      const val = document.createElement('span');
      val.className = 'tooltip-value';
      val.textContent = item.detail;
      t.append(name, val);
      this.opts.placeTooltip(t, e);
    });
    this.canvas.addEventListener('pointerleave', () => (this.opts.tooltip.hidden = true));
    this.canvas.addEventListener('click', (e) => {
      const item = this.itemAt(e as PointerEvent);
      if (item) this.opts.onSelect(item.id);
    });
    addEventListener('resize', () => this.draw());
    // Draw once the slider has its width.
    requestAnimationFrame(() => this.draw());
  }

  private end(item: LifelineItem): number {
    return item.to ?? this.opts.now;
  }

  private span(item: LifelineItem, width: number): [number, number] {
    const x0 = this.opts.scale.toPos(item.from) * width;
    return [x0, Math.max(x0 + MIN_BAR_PX, this.opts.scale.toPos(this.end(item)) * width)];
  }

  /** Lanes so bars in a lane do not touch; the overflow shares the lane that frees first. */
  private pack(width: number): void {
    this.lane = new Map();
    const laneEnd = new Array(LANES).fill(-Infinity);
    const sorted = [...this.items].sort((a, b) => a.from - b.from);
    for (const item of sorted) {
      const [x0, x1] = this.span(item, width);
      let k = laneEnd.findIndex((e) => e + 3 <= x0);
      if (k < 0) k = laneEnd.indexOf(Math.min(...laneEnd));
      laneEnd[k] = x1;
      this.lane.set(item, k);
    }
    this.packedWidth = width;
  }

  draw(): void {
    const dpr = pixelRatio();
    const w = this.canvas.clientWidth;
    if (!w) return;
    const h = LANES * (LANE_H + LANE_GAP);
    if (this.canvas.width !== Math.round(w * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    if (this.packedWidth !== w) this.pack(w);
    const g = this.canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const year = this.opts.year();
    for (const item of this.items) {
      const [x0, x1] = this.span(item, w);
      const y = (this.lane.get(item) ?? 0) * (LANE_H + LANE_GAP);
      const active = item.from <= year && this.end(item) >= year;
      const chosen = item.id === this.selected;
      g.globalAlpha = chosen ? 1 : active ? 0.95 : 0.28;
      g.fillStyle = chosen ? POWER_RED : active ? INK.primary : INK.muted;
      g.beginPath();
      g.roundRect(x0, y, x1 - x0, LANE_H, 2);
      g.fill();
      g.fillStyle = chosen ? INK.primary : POWER_RED;
      for (const m of item.marks) {
        const x = Math.min(x1 - 1, Math.max(x0 + 1, this.opts.scale.toPos(m) * w));
        g.beginPath();
        g.arc(x, y + LANE_H / 2, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    const x = this.opts.scale.toPos(year) * w;
    g.fillStyle = POWER_RED;
    g.fillRect(x - 0.75, 0, 1.5, h);
  }

  private itemAt(e: PointerEvent): LifelineItem | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const k = Math.floor((e.clientY - rect.top) / (LANE_H + LANE_GAP));
    let best: LifelineItem | null = null;
    let dist = 8;
    for (const item of this.items) {
      if (this.lane.get(item) !== k) continue;
      const [x0, x1] = this.span(item, rect.width);
      const d = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
      if (d < dist) {
        dist = d;
        best = item;
      }
    }
    return best;
  }
}
