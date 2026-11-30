import { track } from '../analytics';
import { geoArea, geoCentroid } from 'd3-geo';

import { cachedJson } from '../cache';
import { flagEl, QUALITY_LABEL, renderDetail, renderRanking, renderTable } from '../charts';
import { Cities, fmtPop, type CityFile } from '../cities';
import { Dataset } from '../dataset';
import { IndexModel } from '../index-model';
import { sequential } from '../palette';
import { linearScale } from '../timescale';
import type { ComponentMeta, MetricsFile, TourEvent, Weights } from '../types';
import {
  $, onGlobeClick, placeTooltip, renderKey, renderLegend, renderSources, SHARED_SOURCES,
} from './common';
import { POWER_META } from './meta';
import type { TimelineDef } from './types';

const RANK_LIMIT = 12;
/** City lights are sized against this population (thousands): Tokyo today. */
const CITY_REFERENCE = 30000;
/** City lights drawn per year, largest first. */
const CITY_LIGHTS = 600;

export const POWER: TimelineDef = {
  ...POWER_META,

  async mount(ctx) {
    const { globe, painter, labels, tour } = ctx;
    let cached = 0;
    const note = (hit: boolean) => (cached += hit ? 1 : 0);

    ctx.progress('Loading power, trade and military data', 0.15);
    const metrics = await cachedJson<MetricsFile>('power-metrics', 'data/metrics.json', note);
    ctx.progress('Loading cities and the tour', 0.55);
    const [events, cityFile] = await Promise.all([
      cachedJson<TourEvent[]>('power-events', 'data/events.json', note).catch((): TourEvent[] => []),
      cachedJson<CityFile>('power-cities', 'data/cities.json', note).catch(
        (): CityFile => ({ yearMin: 1700, step: 5, cities: [] })
      ),
    ]);
    ctx.progress(cached === 3 ? 'Restored from this browser' : 'Scoring every country, every year', 0.75);
    // Let the step text paint before the scoring blocks the thread.
    await new Promise((r) => setTimeout(r, 30));

    const cities = new Cities(cityFile);
    // One index. Technology is scored as its own composite (science,
    // inventions, computing...) and enters the power index as one component.
    const ds = new Dataset(metrics);
    const tech = new IndexModel(ds, {
      label: 'technology',
      scale: 'total',
      components: metrics.tech,
      qualityKey: 'techQuality',
      seriesLabels: metrics.techSeries,
    });
    const model = new IndexModel(ds, {
      label: 'power',
      scale: 'total',
      components: metrics.power,
      // A missing nuclear entry means a true zero, not an unknown.
      zeroIfAbsent: new Set(['nukes']),
      external: { tech },
      qualityKey: 'quality',
    });
    const weightsOf = (comps: ComponentMeta[]): Weights =>
      Object.fromEntries(comps.map((c) => [c.key, c.defaultWeight]));
    tech.recompute(weightsOf(metrics.tech));
    model.recompute(weightsOf(metrics.power));
    ctx.progress('Placing the map', 0.92);

    // Where to fly to for each country: the centroid of its largest landmass,
    // not of the whole feature, so the United States centres on Kansas rather
    // than on the Pacific between Alaska and Hawaii.
    const anchors = new Map<string, [number, number]>();
    for (const f of painter.features) {
      let target: GeoJSON.Geometry = f.geometry;
      if (f.geometry.type === 'MultiPolygon') {
        const polys = f.geometry.coordinates.map(
          (coordinates) => ({ type: 'Polygon', coordinates }) as GeoJSON.Polygon
        );
        target = polys.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
      }
      const c = geoCentroid(target as never);
      if (Number.isFinite(c[0]) && Number.isFinite(c[1])) anchors.set(f.id, [c[0], c[1]]);
    }

    let selected: string | null = null;
    let selectedVia: string | null = null;
    let hovered: string | null = null;

    // ----------------------------------------------------------- painting
    let paintQueued = false;
    const queuePaint = (): void => {
      if (paintQueued) return;
      paintQueued = true;
      requestAnimationFrame(() => {
        paintQueued = false;
        paintSurface();
      });
    };

    /**
     * The power that held a drawn polygon. With a historical border snapshot
     * on the globe that is the polygon's controller, mapped to a scored
     * entity; before the first snapshot loads, the modern countries and the
     * empire table stand in.
     */
    function powerAt(region: string, year: number): string | null {
      const info = painter.stateInfo(region);
      if (!info) return model.ownerOf(region, year);
      // The snapshot draws the lines; the curated empire table says who ruled
      // the ground, so Canada in 1900 counts toward Britain like its figures do.
      const base = info.m ?? info.i;
      return base ? model.ownerOf(base, year) : null;
    }

    function paintSurface(): void {
      const year = ctx.year();
      const yi = model.yearIndex(year);
      const owner = new Map<string, string>();
      let max = 0;
      for (const region of painter.regionIds()) {
        const id = powerAt(region, year);
        if (!id) continue;
        owner.set(region, id);
        max = Math.max(max, model.score(id, yi));
      }
      max ||= 1;
      // Hover and selection can name a polygon (from the globe) or a power
      // (from the ranking); either way the whole region it belongs to lights up.
      const focus = hovered ?? selected;
      painter.paint({
        ownerOf: (territory) => owner.get(territory) ?? null,
        colorFor: (id) => {
          const score = model.score(id, yi);
          return score > 0 ? sequential(model.rampPosition(score, max)) : null;
        },
        // Weak powers barely tint the land; the strongest are a deep red wash.
        alphaFor: (id) => 0.1 + 0.6 * model.rampPosition(model.score(id, yi), max),
        hatchFor: (id) => model.quality(id, yi) > 1,
        highlight: focus ? (owner.get(focus) ?? focus) : null,
      });
      globe.refreshSurface();
    }

    // ------------------------------------------------------------- panels
    function renderPanels(): void {
      const year = ctx.year();
      const yi = model.yearIndex(year);
      const active = model.activeByYear[yi];
      const names = model.components.filter((c) => active.includes(c.key)).map((c) => c.label.toLowerCase());
      let text = `${active.length} of ${model.components.length} components measured: ${names.join(', ') || 'none'}.`;
      if (year < 1816) text += ' Pre-1816 figures are sparse benchmarks, interpolated between.';
      else if (year > 2022) text += ' Latest years carry forward the most recent observation.';
      $('year-note').textContent = text;
      syncWeights();

      renderRanking($<HTMLOListElement>('ranking'), {
        model,
        yearIdx: yi,
        year,
        limit: RANK_LIMIT,
        selected,
        onSelect: (id) => select(id, null, 'ranking'),
        onHover: (id) => {
          hovered = id;
          queuePaint();
        },
      });
      if (!$('table-view').hidden) renderTable($('table-view'), model, yi);
      if (selected) {
        $('detail').hidden = false;
        renderDetail($('detail-body'), { model, id: selected, year, yearIdx: yi, viaTerritory: selectedVia });
      } else {
        $('detail').hidden = true;
      }
    }

    function select(id: string | null, via: string | null, from = 'close'): void {
      if (id) track('country_select', { country: id, country_name: model.name(id, model.yearIndex(ctx.year())), year: Math.round(ctx.year()), from });
      else if (selected) track('detail_close', { country: selected, from });
      selected = id;
      selectedVia = via;
      renderPanels();
      queuePaint();
      const at = id ? anchors.get(id) : null;
      if (at) void globe.flyTo(at[0], at[1]);
    }

    function updateCities(year: number): void {
      const now = cities.at(year);
      globe.setCities(
        now.slice(0, CITY_LIGHTS).map((c) => ({ lon: c.lon, lat: c.lat, size: Math.min(1, c.pop / CITY_REFERENCE) }))
      );
      labels.set(now.map((c) => ({ lon: c.lon, lat: c.lat, name: c.name, sub: fmtPop(c.pop) })));
    }

    // ------------------------------------------------ "How it works" sheet
    // Weights: shown, not adjustable - the index is one fixed reading of
    // power. Technology lists its own indicators beneath it.
    const weightRows = new Map<string, HTMLElement>();
    {
      const how = $('how');
      how.innerHTML = `
        <h3>How the score is built</h3>
        <p class="hint">Each component is a country’s share of that year’s world total; the score is
        their weighted average, so it reads as a share of world power. Weights follow the realist
        view: wealth and military force first, trade last.</p>`;
      const host = document.createElement('ul');
      host.className = 'weights';
      how.append(host);
      const maxWeight = Math.max(...metrics.power.map((c) => c.defaultWeight));
      const row = (comp: ComponentMeta, nested: boolean): HTMLLIElement => {
        const li = document.createElement('li');
        li.className = nested ? 'weight-row weight-sub' : 'weight-row';
        const label = document.createElement('span');
        label.className = 'weight-label';
        label.textContent = comp.label;
        const bar = document.createElement('span');
        bar.className = 'weight-bar';
        bar.style.width = `${(comp.defaultWeight / maxWeight) * 100}%`;
        const track = document.createElement('span');
        track.className = 'weight-track';
        track.append(bar);
        const value = document.createElement('span');
        value.className = 'weight-value';
        value.textContent = `×${comp.defaultWeight}`;
        const why = document.createElement('span');
        why.className = 'weight-why';
        why.textContent = comp.why;
        li.append(label, track, value, why);
        weightRows.set(comp.key, li);
        return li;
      };
      for (const comp of metrics.power) {
        const li = row(comp, false);
        host.append(li);
        if (comp.key === 'tech') {
          const sub = document.createElement('ul');
          sub.className = 'weights weights-nested';
          sub.setAttribute('aria-label', 'Inside technology');
          for (const t of metrics.tech) sub.append(row(t, true));
          li.append(sub);
        }
      }
    }
    function syncWeights(): void {
      const yi = model.yearIndex(ctx.year());
      for (const [key, li] of weightRows) {
        const active = model.activeByYear[yi].includes(key) || tech.activeByYear[yi].includes(key);
        li.classList.toggle('inactive', !active);
      }
    }

    renderLegend('weaker', 'strongest in year');
    renderKey([
      ['key-swatch key-land', 'untinted land: weakest powers'],
      ['key-swatch key-nodata', 'no attributable data'],
      ['key-swatch key-hatch', 'interpolated or carried forward'],
      ['key-dot', 'tour stop'],
      ['key-dot key-crash', 'market crash'],
    ]);
    renderSources([
      ...metrics.sources,
      { label: 'Flags', cite: 'flag-icons (MIT) and Wikimedia Commons' },
      { label: 'Historical cities', cite: 'Chandler (1987) via Reba, Reitsma & Seto, Scientific Data (2016), CC BY 4.0' },
      { label: 'Modern cities', cite: 'Natural Earth populated places (public domain)' },
      ...SHARED_SOURCES,
    ]);
    $('caveats').textContent =
      'Borders are the historical-basemaps snapshot at or before the year, so they jump at each ' +
      'snapshot. Who ruled each piece of ground - and so its colour - comes from the curated empire ' +
      'table, which also corrects some snapshot errors; colonies count toward their ruler. Names and flags follow the state ' +
      'of the time. Countries are only ever compared within a single year. City sizes come from ' +
      'Chandler’s historical estimates, and modern night lights fade in from 1950.';

    // --------------------------------------------------------- ranking UI
    $('ranking-title').textContent = 'Top powers';
    $('toggle-table').addEventListener('click', () => {
      const table = $('table-view');
      const showTable = table.hidden;
      track('table_view', { shown: showTable });
      table.hidden = !showTable;
      $('ranking').hidden = showTable;
      $('toggle-table').setAttribute('aria-pressed', String(showTable));
      $('toggle-table').textContent = showTable ? 'Chart view' : 'Table view';
      if (showTable) renderTable(table, model, model.yearIndex(ctx.year()));
    });
    $('detail-close').addEventListener('click', () => select(null, null, 'close_button'));
    ctx.onEscape(() => select(null, null, 'escape'));

    // ------------------------------------------------- globe interaction
    const tooltip = $('tooltip');
    const canvas = globe.renderer.domElement;
    canvas.addEventListener('pointermove', (event) => {
      const year = ctx.year();
      const territory = globe.pick(event);
      const yi = model.yearIndex(year);
      const ruler = territory ? powerAt(territory, year) : null;
      if (!territory || !ruler) {
        if (hovered !== null) {
          hovered = null;
          queuePaint();
        }
        tooltip.hidden = true;
        canvas.style.cursor = 'grab';
        return;
      }
      canvas.style.cursor = 'pointer';
      if (hovered !== territory) {
        hovered = territory;
        queuePaint();
      }
      const score = model.score(ruler, yi);
      const quality = model.quality(ruler, yi);
      tooltip.replaceChildren();
      const name = document.createElement('span');
      name.className = 'tooltip-name';
      name.append(flagEl(model, ruler, yi), document.createTextNode(model.name(ruler, yi)));
      tooltip.append(name);
      // The historical state on the map, when it is not the power itself:
      // "British Raj" under the United Kingdom.
      const state = painter.stateInfo(territory);
      const here = state?.n ?? (ruler !== territory ? model.name(territory, yi) : '');
      // Only when the ground belongs to someone else: Canada under Britain.
      const foreign = state ? (state.m ?? state.i) !== ruler : ruler !== territory;
      if (here && foreign && here !== model.name(ruler, yi)) {
        const sub = document.createElement('span');
        sub.className = 'tooltip-sub';
        sub.textContent = `ruling ${here}`;
        tooltip.append(sub, document.createElement('br'));
      }
      const val = document.createElement('span');
      val.className = 'tooltip-value';
      val.textContent = `${model.format(score)} ${model.scoreNoun} · ${year}`;
      tooltip.append(val);
      if (quality > 1) {
        const q = document.createElement('span');
        q.className = 'tooltip-sub';
        q.textContent = ` (${QUALITY_LABEL[quality]})`;
        tooltip.append(document.createElement('br'), q);
      }
      placeTooltip(tooltip, event);
    });
    canvas.addEventListener('pointerleave', () => {
      tooltip.hidden = true;
      if (hovered !== null) {
        hovered = null;
        queuePaint();
      }
    });
    onGlobeClick(canvas, (event) => {
      const territory = globe.pick(event);
      if (!territory) return select(null, null, 'globe_ocean');
      const owner = powerAt(territory, ctx.year());
      const state = painter.stateInfo(territory)?.n;
      if (owner) select(owner, null, state ? `globe: ${state}` : 'globe');
    });

    // --------------------------------------------------------------- go
    ctx.onYear((year) => {
      renderPanels();
      queuePaint();
      updateCities(year);
    });
    ctx.onBorders(queuePaint);
    ctx.setScale(linearScale(metrics.yearMin, metrics.yearMax, [1700, 1780, 1860, 1940, 2025]), 1900);
    tour.setStops(
      events.map((ev) => ({
        ...ev,
        kind: ev.kind === 'crash' ? 'Market crash' : 'Turning point',
        alt: ev.kind === 'crash',
        moment: new Date(ev.date),
      }))
    );
  },
};
