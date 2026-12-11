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
export function paintBorders(
  painter: SurfacePainter,
  globe: Globe,
  home?: { polities: string[]; iso: string; tint: string },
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
  globe.refreshSurface();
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
