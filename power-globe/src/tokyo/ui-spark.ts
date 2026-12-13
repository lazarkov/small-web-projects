import { t } from '../i18n';
import { INK, POWER_RED } from '../palette';
import { formatYear } from '../timescale';
import { at, type Series } from './ui-data';

/**
 * A small single-series sparkline for the Tokyo panel (the site's .spark
 * look): the whole history drawn once, a dot that rides the line to the year
 * on show, and a hover crosshair that reads off any year.
 */

const W = 288;
const H = 40;
const SVG = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

export interface Spark {
  root: HTMLElement;
  setSeries(s: Series): void;
  setYear(year: number): void;
}

export function spark(opts: { label: string; from: number; to: number; format: (v: number) => string }): Spark {
  const root = document.createElement('div');
  root.className = 'spark-wrap tokyo-spark';
  const head = document.createElement('div');
  head.className = 'spark-label';
  const left = document.createElement('span');
  left.textContent = opts.label;
  const right = document.createElement('span');
  head.append(left, right);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', class: 'spark', role: 'img' });
  const base = el('line', { x1: 0, x2: W, y1: H - 1, y2: H - 1, stroke: INK.muted, 'stroke-width': 1, opacity: 0.35, 'vector-effect': 'non-scaling-stroke' });
  const fill = el('path', { fill: POWER_RED, opacity: 0.16 });
  const line = el('path', { fill: 'none', stroke: POWER_RED, 'stroke-width': 2, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' });
  const cursor = el('line', { y1: 0, y2: H - 1, stroke: INK.secondary, 'stroke-width': 1, opacity: 0.5, 'vector-effect': 'non-scaling-stroke' });
  const hover = el('line', { y1: 0, y2: H - 1, stroke: INK.primary, 'stroke-width': 1, 'stroke-dasharray': '2 2', opacity: 0, 'vector-effect': 'non-scaling-stroke' });
  svg.append(base, fill, line, cursor, hover);
  // The dot is HTML so it stays round under the stretched viewBox.
  const plot = document.createElement('div');
  plot.className = 'tokyo-spark-plot';
  const dot = document.createElement('span');
  dot.className = 'tokyo-spark-dot';
  plot.append(svg, dot);
  const axis = document.createElement('div');
  axis.className = 'spark-label tokyo-spark-axis';
  const a0 = document.createElement('span');
  a0.textContent = formatYear(opts.from);
  const a1 = document.createElement('span');
  a1.textContent = formatYear(opts.to);
  axis.append(a0, a1);
  root.append(head, plot, axis);

  let series: Series = [];
  let top = 1;
  let year = opts.from;
  const x = (y: number) => ((y - opts.from) / (opts.to - opts.from)) * W;
  const y = (v: number) => H - 1 - (v / top) * (H - 5);

  function setSeries(s: Series): void {
    series = s.filter(([yr]) => yr >= opts.from - 1 && yr <= opts.to + 1);
    top = Math.max(1, ...series.map(([, v]) => v));
    // Sampled every few years so the line follows the interpolation the numbers use.
    const pts: string[] = [];
    for (let yr = opts.from; yr <= opts.to; yr += 2) pts.push(`${x(yr).toFixed(1)} ${y(at(series, yr)).toFixed(1)}`);
    pts.push(`${W} ${y(at(series, opts.to)).toFixed(1)}`);
    line.setAttribute('d', `M ${pts.join(' L ')}`);
    fill.setAttribute('d', `M 0 ${H - 1} L ${pts.join(' L ')} L ${W} ${H - 1} Z`);
    const peak = series.reduce((m, p) => (p[1] > m[1] ? p : m), series[0] ?? [opts.from, 0]);
    svg.setAttribute(
      'aria-label',
      t('{measure} from {from} to {to}, peaking at {value} in {year}', {
        measure: opts.label,
        from: formatYear(opts.from),
        to: formatYear(opts.to),
        value: opts.format(peak[1]),
        year: formatYear(Math.round(peak[0])),
      })
    );
    setYear(year);
  }

  function setYear(yr: number): void {
    year = yr;
    const cx = Math.max(0, Math.min(W, x(yr)));
    cursor.setAttribute('x1', cx.toFixed(1));
    cursor.setAttribute('x2', cx.toFixed(1));
    dot.style.left = `${(cx / W) * 100}%`;
    dot.style.top = `${(y(at(series, yr)) / H) * 100}%`;
    if (hover.getAttribute('opacity') === '0') right.textContent = '';
  }

  // Hover: a crosshair and the value at that year.
  plot.addEventListener('pointermove', (e) => {
    const r = plot.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const yr = Math.round(opts.from + f * (opts.to - opts.from));
    hover.setAttribute('x1', String(f * W));
    hover.setAttribute('x2', String(f * W));
    hover.setAttribute('opacity', '0.7');
    right.textContent = `${formatYear(yr)}: ${opts.format(at(series, yr))}`;
  });
  plot.addEventListener('pointerleave', () => {
    hover.setAttribute('opacity', '0');
    right.textContent = '';
  });

  return { root, setSeries, setYear };
}
