import type { Globe } from './globe';

export interface GlobeLabel {
  lon: number;
  lat: number;
  name: string;
  /** Secondary text after the name: a population, a field. */
  sub: string;
}

/**
 * Names placed on the globe each frame: the first items (callers sort them,
 * most important first) that face the viewer, skipping any that would
 * collide with one already placed.
 */
export class LabelLayer {
  private items: GlobeLabel[] = [];
  private readonly pool: { el: HTMLElement; name: HTMLElement; sub: HTMLElement }[];

  constructor(
    private readonly globe: Globe,
    host: HTMLElement,
    size = 9
  ) {
    this.pool = Array.from({ length: size }, () => {
      const el = document.createElement('div');
      el.className = 'city-label';
      const name = document.createElement('span');
      const sub = document.createElement('span');
      sub.className = 'city-pop';
      el.append(name, sub);
      host.append(el);
      return { el, name, sub };
    });
    globe.onFrame(() => this.place());
  }

  set(items: GlobeLabel[]): void {
    this.items = items;
  }

  private place(): void {
    const placed: { x: number; y: number }[] = [];
    let k = 0;
    for (const item of this.items) {
      if (k >= this.pool.length) break;
      const p = this.globe.project(item.lon, item.lat);
      if (p.facing < 0.35) continue;
      if (placed.some((q) => Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 26)) continue;
      placed.push(p);
      const l = this.pool[k++];
      l.el.hidden = false;
      l.el.style.transform = `translate(${p.x + 6}px, ${p.y - 8}px)`;
      l.name.textContent = item.name;
      l.sub.textContent = item.sub;
      l.el.classList.toggle('is-night', !this.globe.sunlit(item.lon, item.lat));
    }
    for (; k < this.pool.length; k++) this.pool[k].el.hidden = true;
  }
}
