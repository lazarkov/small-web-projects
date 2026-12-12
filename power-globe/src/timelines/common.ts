import type { Globe } from '../globe';
import { t } from '../i18n';
import { SurfacePainter } from '../texture';

/** Helpers both timelines use for the "How it works" sheet and the tooltip. */

export const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** The colour ramp legend, with words for its two ends. */
export function renderLegend(low: string, high: string): void {
  const legend = $('legend');
  legend.replaceChildren();
  for (const stop of SurfacePainter.legendStops(9)) {
    const sw = document.createElement('span');
    sw.className = 'legend-swatch';
    sw.style.background = stop;
    legend.append(sw);
  }
  $('legend-low').textContent = low;
  $('legend-high').textContent = high;
}

/** Key rows under the legend: a swatch class and a label. */
export function renderKey(rows: [string, string][]): void {
  const key = $('key');
  key.replaceChildren();
  for (const [swatch, label] of rows) {
    const li = document.createElement('li');
    const sw = document.createElement('span');
    sw.className = swatch;
    li.append(sw, document.createTextNode(` ${label}`));
    key.append(li);
  }
}

export function renderSources(rows: { label: string; cite: string }[]): void {
  const host = $('sources');
  host.replaceChildren();
  for (const s of rows) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = t('{label}: ', { label: s.label });
    li.append(b, document.createTextNode(s.cite));
    host.append(li);
  }
}

/** Shared by every timeline: the imagery, flags and tour pictures. */
export const SHARED_SOURCES = [
  { label: t('Earth, Moon and Mars imagery'), cite: t('Solar System Scope textures, based on NASA imagery (CC BY 4.0)') },
  { label: t('Moon position'), cite: t('Low-precision lunar ephemeris (about a degree); drawn about 4 Earth radii out, not 60, to fit the view') },
  { label: t('Historical borders'), cite: t('historical-basemaps, A. Ourednik (GPL-3.0), 48 snapshots from 3000 BC to 2010') },
  { label: t('Modern borders'), cite: t('Natural Earth 1:50m Admin 0 Countries (public domain), shown until a snapshot loads and used to place people') },
  { label: t('Site icon'), cite: t('Twemoji mantel clock, © Twitter and contributors (CC BY 4.0)') },
  { label: t('Tour images'), cite: t('Wikimedia Commons; each image is credited on its card.') },
];

/** Place the tooltip beside the pointer, kept inside the window. */
export function placeTooltip(tooltip: HTMLElement, event: PointerEvent): void {
  tooltip.hidden = false;
  const pad = 14;
  const x = Math.min(window.innerWidth - tooltip.offsetWidth - 8, event.clientX + pad);
  const y = Math.max(8, event.clientY - tooltip.offsetHeight - pad);
  tooltip.style.transform = `translate(${x}px, ${y}px)`;
  tooltip.style.left = '0';
  tooltip.style.top = '0';
}

/** Run `onClick` for a click on the globe, but not for the end of an orbit drag. */
export function onGlobeClick(canvas: HTMLCanvasElement, onClick: (e: PointerEvent) => void): void {
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved <= 5) onClick(e);
  });
}

const normName = (s: string | undefined) => (s ?? '').toLowerCase().trim();

/**
 * Paint the historical borders on the globe, with no tint except for the
 * polities `home` names - a country history's own state, softly highlighted.
 * Before the first border snapshot loads, `home.iso` picks the modern country.
 */
/**
 * Where the snapshots don't draw the country as its own state, a region of it
 * inside a larger one: medieval northern Italy within the Holy Roman Empire,
 * the Low Countries, Serbia's medieval kingdom where the data has none. In
 * those snapshots, the part of `states` (by name; any land if omitted) inside
 * `within` is tinted as the country too.
 */
export interface HomeArea {
  snapshots: number[];
  within: [number, number][];
  states?: string[];
}

export function paintBorders(
  painter: SurfacePainter,
  globe: Globe,
  home?: { polities: string[]; iso: string; tint: string; areas?: HomeArea[] },
  only?: 'fill' | 'lines'
): void {
  const names = new Set((home?.polities ?? []).map(normName));
  const isHome = (id: string): boolean => {
    if (!home) return false;
    const info = painter.stateInfo(id);
    if (!info) return id === home.iso;
    return names.has(normName(info.n)) || names.has(normName(info.p));
  };
  painter.paint({
    // 'lines': every state outlined on its own, no tint.
    ownerOf: (id) => (only !== 'lines' && isHome(id) ? 'home' : null),
    colorFor: () => home?.tint ?? null,
    alphaFor: () => 0.34,
    hatchFor: () => false,
    noDataAlpha: 0,
    lines: only !== 'fill',
  });
  if (home?.areas && only !== 'lines') {
    for (const area of home.areas) if (painter.snapshot != null && area.snapshots.includes(painter.snapshot)) tintArea(painter, area, home.tint);
    // The borders go back over the added tint.
    if (only !== 'fill') painter.restrokeBorders();
  }
  globe.refreshSurface();
}

/** Tint the part of some states (any land if none named) inside an area, as the country is tinted. */
function tintArea(painter: SurfacePainter, area: HomeArea, tint: string): void {
  const names = area.states && new Set(area.states.map(normName));
  const ids = painter.regionIds().filter((id) => !names || names.has(normName(painter.stateInfo(id)?.n)) || names.has(normName(painter.stateInfo(id)?.p)));
  if (!ids.length) return;
  const ctx = painter.canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  painter.trace(painter.shapeOf(ids));
  ctx.clip();
  ctx.beginPath();
  area.within.forEach(([lon, lat], i) => {
    const x = ((lon + 180) / 360) * painter.canvas.width;
    const y = ((90 - lat) / 180) * painter.canvas.height;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.clip();
  // Replace, not stack: where the country is tinted already, the same tint.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(0, 0, painter.canvas.width, painter.canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, painter.canvas.width, painter.canvas.height);
  ctx.restore();
}

/** Hovering the globe names the historical state under the pointer. */
export function bindStateTooltip(globe: Globe, painter: SurfacePainter, tooltip: HTMLElement): void {
  const canvas = globe.renderer.domElement;
  canvas.addEventListener('pointermove', (event) => {
    const id = globe.pick(event);
    const info = id ? painter.stateInfo(id) : null;
    if (!info || !info.n) {
      tooltip.hidden = true;
      return;
    }
    tooltip.replaceChildren();
    const name = document.createElement('span');
    name.className = 'tooltip-name';
    name.textContent = info.n;
    tooltip.append(name);
    const under = info.r && info.r !== info.n ? t('ruled by {name}', { name: info.r }) : info.p && info.p !== info.n ? t('part of {name}', { name: info.p }) : '';
    if (under) {
      const sub = document.createElement('span');
      sub.className = 'tooltip-sub';
      sub.textContent = under;
      tooltip.append(sub);
    }
    placeTooltip(tooltip, event);
  });
  canvas.addEventListener('pointerleave', () => (tooltip.hidden = true));
}
