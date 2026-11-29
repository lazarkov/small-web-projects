import { geoArea, geoCentroid } from 'd3-geo';
import { Quaternion, Vector3 } from 'three';

import './style.css';
import { flagEl, QUALITY_LABEL, renderDetail, renderRanking, renderTable } from './charts';
import { Cities, fmtPop, type CityFile } from './cities';
import { Dataset } from './dataset';
import { TravelFx } from './fx';
import { Globe, lonLatToVec3 } from './globe';
import { IndexModel } from './index-model';
import { sequential } from './palette';
import { formatDate, formatHours, formatTime, solarHours, subsolarPoint } from './sky';
import { SurfacePainter } from './texture';
import type { ComponentMeta, MetricsFile, TourEvent, Weights, WorldTopology } from './types';

const RANK_LIMIT = 12;
/** Flight time between stops: a base, plus more for distance and for years crossed. */
const LEG_BASE_MS = 2200;
const LEG_MS_PER_DEGREE = 12;
const LEG_MS_PER_YEAR = 25;
const LEG_MAX_MS = 6500;
/** The light settles on the next stop's moment over the last part of the flight. */
const SUN_SETTLE_FROM = 0.62;
/** How long a stop stays up before the tour moves on by itself. */
const STOP_MS = 11000;
/** Camera distance at a stop, as a fraction of the whole-globe view. */
const STOP_ZOOM = 0.62;
/** City lights are sized against this population (thousands): Tokyo today. */
const CITY_REFERENCE = 30000;
/** City lights drawn per year, largest first. */
const CITY_LIGHTS = 600;
/** City names labelled on the visible side of the globe. */
const CITY_LABELS = 9;


const $ = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

async function main(): Promise<void> {
  const [metrics, world, events, cityFile] = await Promise.all([
    fetch('data/metrics.json').then((r) => r.json() as Promise<MetricsFile>),
    fetch('data/world.json').then((r) => r.json() as Promise<WorldTopology>),
    // The tour is optional: without its file the app still runs, just with no stops.
    fetch('data/events.json')
      .then((r) => r.json() as Promise<TourEvent[]>)
      .catch((): TourEvent[] => []),
    fetch('data/cities.json')
      .then((r) => r.json() as Promise<CityFile>)
      .catch((): CityFile => ({ yearMin: 1700, step: 5, cities: [] })),
  ]);
  const cities = new Cities(cityFile);

  // One index. Technology is scored as its own composite (science, inventions,
  // computing...) and enters the power index as one weighted component.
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

  const painter = new SurfacePainter(world);
  const features = painter.features;
  const globe = new Globe($('globe'), painter);
  const fx = new TravelFx($('app'));

  // Where to fly to for each country: the centroid of its largest landmass, not
  // of the whole feature, so the United States centres on Kansas rather than on
  // the Pacific between Alaska and Hawaii.
  const anchors = new Map<string, [number, number]>();
  for (const f of features) {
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

  // ---------------------------------------------------------------- state
  let year = 1900;
  let selected: string | null = null;
  let selectedVia: string | null = null;
  let hovered: string | null = null;

  // ------------------------------------------------------------- rendering
  let paintQueued = false;
  const queuePaint = (): void => {
    if (paintQueued) return;
    paintQueued = true;
    requestAnimationFrame(() => {
      paintQueued = false;
      paintSurface();
    });
  };

  function paintSurface(): void {
    const yi = model.yearIndex(year);
    // Owner per territory, and the strongest score on the map this year.
    const owner = new Map<string, string>();
    let max = 0;
    for (const f of features) {
      const id = model.ownerOf(f.id, year);
      if (!id) continue;
      owner.set(f.id, id);
      max = Math.max(max, model.score(id, yi));
    }
    max ||= 1;

    // Hover and selection can name a territory (from the globe) or a power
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

  function updateYearNote(): void {
    const yi = model.yearIndex(year);
    const active = model.activeByYear[yi];
    const names = model.components
      .filter((c) => active.includes(c.key))
      .map((c) => c.label.toLowerCase());
    let text = `${active.length} of ${model.components.length} components measured: ${names.join(', ') || 'none'}.`;
    if (year < 1816) text += ' Pre-1816 figures are sparse benchmarks, interpolated between.';
    else if (year > 2022) text += ' Latest years carry forward the most recent observation.';
    $('year-note').textContent = text;
  }

  function renderPanels(): void {
    const yi = model.yearIndex(year);
    $<HTMLOutputElement>('year-readout').value = String(year);
    updateYearNote();
    syncWeights();

    renderRanking($<HTMLOListElement>('ranking'), {
      model,
      yearIdx: yi,
      year,
      limit: RANK_LIMIT,
      selected,
      onSelect: (id) => selectEntity(id, null),
      onHover: (id) => {
        hovered = id;
        queuePaint();
      },
    });

    if (!$('table-view').hidden) renderTable($('table-view'), model, yi);

    if (selected) {
      $('detail').hidden = false;
      renderDetail($('detail-body'), {
        model,
        id: selected,
        year,
        yearIdx: yi,
        viaTerritory: selectedVia,
      });
    } else {
      $('detail').hidden = true;
    }
  }

  function renderAll(): void {
    renderPanels();
    queuePaint();
  }

  function selectEntity(id: string | null, via: string | null): void {
    selected = id;
    selectedVia = via;
    renderPanels();
    queuePaint();
    if (id) {
      const at = anchors.get(id);
      if (at) void globe.flyTo(at[0], at[1]);
    }
  }

  function setYear(next: number): void {
    const clamped = Math.min(metrics.yearMax, Math.max(metrics.yearMin, Math.round(next)));
    if (clamped === year) return;
    year = clamped;
    $<HTMLInputElement>('year').value = String(year);
    // Same day and time, another year: the clock keeps running where it was,
    // and while travelling that holds the light still.
    clock = new Date(clock);
    clock.setUTCFullYear(year);
    renderAll();
    updateEra();
    if (travelling) rollYear();
  }

  // ----------------------------------------------------- time-machine clock
  // The clock runs in real time from the chosen moment. While the tour
  // travels it holds its day and hour and only the year moves, so the light
  // stays still; as the camera lands, the light settles once on the stop's
  // own moment (`sunOverride`), and the clock then shows that moment.
  const now = new Date();
  let clock = new Date(now);
  clock.setUTCFullYear(year);
  let travelling = false;
  let lastFrame = performance.now();
  let sunOverride: Vector3 | null = null;

  function tickClock(): void {
    const t = performance.now();
    const dt = t - lastFrame;
    lastFrame = t;
    if (!travelling) clock = new Date(clock.getTime() + dt);
    if (sunOverride) globe.setSunVector(sunOverride);
    else globe.setSun(...subsolarPoint(clock));
    $('clock-date').textContent = formatDate(clock);
    $('clock-time').textContent = formatTime(clock);
    const [viewLon] = globe.viewCentre();
    $('clock-local').textContent =
      `local solar time at ${Math.abs(viewLon).toFixed(0)}°${viewLon < 0 ? 'W' : 'E'}: ${formatHours(solarHours(clock, viewLon))}`;
  }

  /** Restart the counter's roll animation for each new year while travelling. */
  function rollYear(): void {
    const el = $('year-readout');
    el.classList.remove('rolling');
    void el.offsetWidth;
    el.classList.add('rolling');
  }

  function updateEra(): void {
    globe.setEra(year);
    const era = Math.min(1, Math.max(0, (1960 - year) / 260));
    $('era-veil').style.opacity = String(era);
    updateCities();
  }

  // ----------------------------------------------------------------- cities
  let cityNow = cities.at(year);
  function updateCities(): void {
    cityNow = cities.at(year);
    globe.setCities(
      cityNow.slice(0, CITY_LIGHTS).map((c) => ({
        lon: c.lon,
        lat: c.lat,
        size: Math.min(1, c.pop / CITY_REFERENCE),
      }))
    );
  }

  // Labels for the largest cities facing the viewer, placed each frame and
  // skipped where they would collide.
  const labelHost = $('city-labels');
  const labels = Array.from({ length: CITY_LABELS }, () => {
    const el = document.createElement('div');
    el.className = 'city-label';
    const name = document.createElement('span');
    const pop = document.createElement('span');
    pop.className = 'city-pop';
    el.append(name, pop);
    labelHost.append(el);
    return { el, name, pop };
  });
  function placeLabels(): void {
    const placed: { x: number; y: number }[] = [];
    let k = 0;
    for (const c of cityNow) {
      if (k >= labels.length) break;
      const p = globe.project(c.lon, c.lat);
      if (p.facing < 0.35) continue;
      if (placed.some((q) => Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 26)) continue;
      placed.push(p);
      const l = labels[k++];
      l.el.hidden = false;
      l.el.style.transform = `translate(${p.x + 6}px, ${p.y - 8}px)`;
      l.name.textContent = c.name;
      l.pop.textContent = fmtPop(c.pop);
      l.el.classList.toggle('is-night', !globe.sunlit(c.lon, c.lat));
    }
    for (; k < labels.length; k++) labels[k].el.hidden = true;
  }

  globe.onFrame(() => {
    tickClock();
    placeLabels();
  });

  // --------------------------------------------------------------- controls
  const slider = $<HTMLInputElement>('year');
  slider.min = String(metrics.yearMin);
  slider.max = String(metrics.yearMax);
  slider.value = String(year);
  slider.addEventListener('input', () => {
    stopTour();
    setYear(Number(slider.value));
  });

  // Weights: shown, not adjustable - the index is one fixed reading of power.
  // Technology lists its own indicators beneath it.
  const weightRows = new Map<string, HTMLElement>();
  {
    const host = $('weights');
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

  /** Dim components with no data in the current year. */
  function syncWeights(): void {
    const yi = model.yearIndex(year);
    for (const [key, li] of weightRows) {
      const active = model.activeByYear[yi].includes(key) || tech.activeByYear[yi].includes(key);
      li.classList.toggle('inactive', !active);
    }
  }

  // Legend.
  const legend = $('legend');
  for (const stop of SurfacePainter.legendStops(9)) {
    const sw = document.createElement('span');
    sw.className = 'legend-swatch';
    sw.style.background = stop;
    legend.append(sw);
  }
  const legendScale = document.createElement('div');
  legendScale.className = 'legend-scale';
  legendScale.innerHTML = '<span>weaker</span><span>strongest in year</span>';
  legend.after(legendScale);

  // Sources.
  const sources = $('sources');
  for (const s of metrics.sources) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = `${s.label}: `;
    li.append(b, document.createTextNode(s.cite));
    sources.append(li);
  }
  {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = 'Flags & tour images: ';
    li.append(b, document.createTextNode(
      'flag-icons (MIT) and Wikimedia Commons; each image is credited on its card.'
    ));
    sources.append(li);
  }
  for (const [label, cite] of [
    ['Earth imagery', 'Solar System Scope textures, based on NASA imagery (CC BY 4.0), via three.js'],
    ['Historical cities', 'Chandler (1987) via Reba, Reitsma & Seto, Scientific Data (2016), CC BY 4.0'],
    ['Modern cities', 'Natural Earth populated places (public domain)'],
  ]) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = `${label}: `;
    li.append(b, document.createTextNode(cite));
    sources.append(li);
  }
  $('caveats').textContent =
    'Borders are assembled from modern countries: each year, the ground a power held is ' +
    'merged into one region, and colonies count toward their ruler. Names and flags follow ' +
    'the state of the time. Countries are only ever compared within a single year. The sun ' +
    'and the day/night line are computed for the date and time on the clock; city sizes ' +
    'come from Chandler’s historical estimates, and modern night lights fade in from 1950.';

  // Toggles.
  $('toggle-controls').addEventListener('click', () => {
    const panel = $('controls');
    panel.hidden = !panel.hidden;
    $('toggle-controls').setAttribute('aria-expanded', String(!panel.hidden));
  });

  $('toggle-table').addEventListener('click', () => {
    const table = $('table-view');
    const list = $('ranking');
    const showTable = table.hidden;
    table.hidden = !showTable;
    list.hidden = showTable;
    $('toggle-table').setAttribute('aria-pressed', String(showTable));
    $('toggle-table').textContent = showTable ? 'Chart view' : 'Table view';
    if (showTable) renderTable(table, model, model.yearIndex(year));
  });

  $<HTMLInputElement>('toggle-spin').addEventListener('change', (e) => {
    globe.setAutoRotate((e.target as HTMLInputElement).checked);
  });

  $('detail-close').addEventListener('click', () => selectEntity(null, null));

  // ------------------------------------------------------------ the tour
  // Play flies from stop to stop in one continuous arc: the camera rises for
  // long hops and descends onto the next place while the years run in step.
  // A card tells each story, then fades as the next leg begins. A card can
  // also be opened directly from its timeline mark.
  const span = metrics.yearMax - metrics.yearMin;
  const ticks = $('event-ticks');
  events.forEach((ev, i) => {
    const mark = document.createElement('button');
    mark.type = 'button';
    mark.className = ev.kind === 'crash' ? 'event-tick event-crash' : 'event-tick';
    mark.style.left = `${((ev.year - metrics.yearMin) / span) * 100}%`;
    mark.title = `${ev.year} · ${ev.title}`;
    mark.setAttribute('aria-label', `${ev.year}: ${ev.title}`);
    mark.addEventListener('click', () => {
      stopTour();
      void visit(i);
    });
    ticks.append(mark);
  });

  let touring = false;
  let stopTimer: number | undefined;
  /** Resolves the wait at the current stop, early if Continue is pressed. */
  let releaseStop: (() => void) | null = null;

  function setPlayButton(on: boolean): void {
    $('play').setAttribute('aria-pressed', String(on));
    $('play-label').textContent = on ? 'Pause' : 'Play';
  }

  /** Unit vector toward the sun at a moment. */
  const sunAt = (t: Date): Vector3 => lonLatToVec3(...subsolarPoint(t), 1).normalize();

  /**
   * Fly to a place and year in one arc. The years advance with the flight's
   * progress; the light holds still, then settles on `moment` as it lands.
   */
  async function leg(lon: number, lat: number, zoom: number, toYear: number, moment: Date | null) {
    const fromYear = year;
    const [viewLon, viewLat] = globe.viewCentre();
    const degrees = (lonLatToVec3(viewLon, viewLat, 1).angleTo(lonLatToVec3(lon, lat, 1)) * 180) / Math.PI;
    const duration = Math.min(
      LEG_MAX_MS,
      LEG_BASE_MS + degrees * LEG_MS_PER_DEGREE + Math.abs(toYear - fromYear) * LEG_MS_PER_YEAR
    );
    const sunFrom = sunAt(clock);
    const sunTo = moment ? sunAt(moment) : sunFrom;
    const turn = new Quaternion().setFromUnitVectors(sunFrom, sunTo);
    const settle = new Quaternion();
    travelling = true;
    await globe.flyArc(lon, lat, zoom, duration, (e) => {
      setYear(fromYear + (toYear - fromYear) * e);
      // Streaks swell mid-flight and fade on landing.
      fx.setTravel(Math.sin(Math.PI * e));
      const s = Math.min(1, Math.max(0, (e - SUN_SETTLE_FROM) / (1 - SUN_SETTLE_FROM)));
      const eased = s * s * (3 - 2 * s);
      sunOverride = sunFrom.clone().applyQuaternion(settle.identity().slerp(turn, eased));
    });
    travelling = false;
    fx.setTravel(0);
    if (moment) clock = new Date(moment);
    sunOverride = null;
  }

  function fillStory(ev: TourEvent): void {
    $<HTMLImageElement>('story-img').src = ev.image;
    $<HTMLImageElement>('story-img').alt = ev.title;
    $('story-kind').textContent = ev.kind === 'crash' ? 'Market crash' : 'Turning point';
    $('story-kind').classList.toggle('is-crash', ev.kind === 'crash');
    $('story-when').textContent = `${formatDate(new Date(ev.date))} · ${ev.place}`;
    $('story-title').textContent = ev.title;
    $('story-text').textContent = ev.story;
    const credit = $('story-credit');
    credit.replaceChildren();
    const link = document.createElement('a');
    link.href = ev.credit.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `${ev.credit.artist} · ${ev.credit.license}`;
    credit.append(link);
  }

  function showStory(fromTour: boolean): void {
    const story = $('story');
    $('story-next').hidden = !fromTour;
    story.classList.remove('is-leaving');
    story.hidden = false;
  }

  /** Fade the card out, then hide it. */
  async function hideStory(): Promise<void> {
    const story = $('story');
    if (story.hidden) return;
    story.classList.add('is-leaving');
    await new Promise((r) => setTimeout(r, 280));
    if (story.classList.contains('is-leaving')) story.hidden = true;
  }

  /** Open one stop on its own, from the timeline. */
  async function visit(index: number): Promise<void> {
    const ev = events[index];
    void hideStory();
    await leg(ev.lon, ev.lat, STOP_ZOOM, ev.year, new Date(ev.date));
    fillStory(ev);
    showStory(false);
  }

  async function startTour(): Promise<void> {
    if (touring) return;
    touring = true;
    setPlayButton(true);
    if (year >= metrics.yearMax) setYear(metrics.yearMin);
    for (let i = events.findIndex((e) => e.year >= year); i >= 0 && i < events.length; i++) {
      const ev = events[i];
      void hideStory();
      await leg(ev.lon, ev.lat, STOP_ZOOM, ev.year, new Date(ev.date));
      if (!touring) return;
      fillStory(ev);
      showStory(true);
      await new Promise<void>((resolve) => {
        releaseStop = resolve;
        stopTimer = window.setTimeout(resolve, STOP_MS);
      });
      releaseStop = null;
      if (!touring) return;
    }
    // After the last stop, rise out to the whole globe and run on to the present.
    void hideStory();
    const [lon, lat] = globe.viewCentre();
    await leg(lon, lat, 1, metrics.yearMax, null);
    stopTour();
  }

  function stopTour(): void {
    if (!touring) return;
    touring = false;
    window.clearTimeout(stopTimer);
    releaseStop?.();
    globe.cancelFlight();
    travelling = false;
    sunOverride = null;
    fx.setTravel(0);
    setPlayButton(false);
  }

  $('play').addEventListener('click', () => (touring ? stopTour() : void startTour()));

  // Sound: off by default, and browsers only allow it after a click anyway.
  let sound = false;
  $('toggle-sound').addEventListener('click', () => {
    sound = !sound;
    fx.setSound(sound);
    $('toggle-sound').setAttribute('aria-pressed', String(sound));
    $('toggle-sound').textContent = sound ? 'Sound on' : 'Sound off';
  });
  $('story-next').addEventListener('click', () => {
    window.clearTimeout(stopTimer);
    releaseStop?.();
  });
  $('story-stop').addEventListener('click', () => {
    stopTour();
    void hideStory();
    void globe.zoomOut();
  });

  // ------------------------------------------------------- globe interaction
  const tooltip = $('tooltip');
  const canvas = globe.renderer.domElement;

  canvas.addEventListener('pointermove', (event) => {
    const territory = globe.pick(event);
    const yi = model.yearIndex(year);
    const ruler = territory ? model.ownerOf(territory, year) : null;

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

    if (ruler !== territory) {
      const sub = document.createElement('span');
      sub.className = 'tooltip-sub';
      sub.textContent = `ruling ${model.name(territory, yi)}`;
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

    tooltip.hidden = false;
    const pad = 14;
    const w = tooltip.offsetWidth;
    const h = tooltip.offsetHeight;
    const x = Math.min(window.innerWidth - w - 8, event.clientX + pad);
    const y = Math.max(8, event.clientY - h - pad);
    tooltip.style.transform = `translate(${x}px, ${y}px)`;
    tooltip.style.left = '0';
    tooltip.style.top = '0';
  });

  canvas.addEventListener('pointerleave', () => {
    tooltip.hidden = true;
    if (hovered !== null) {
      hovered = null;
      queuePaint();
    }
  });

  // Distinguish a click from an orbit drag.
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
  canvas.addEventListener('pointerup', (event) => {
    if (!down) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    down = null;
    if (moved > 5) return;
    const territory = globe.pick(event);
    if (!territory) {
      selectEntity(null, null);
      return;
    }
    const owner = model.ownerOf(territory, year);
    if (owner) selectEntity(owner, owner === territory ? null : territory);
  });

  // Keyboard: step or jump through time without touching the slider.
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') return;
    if (e.key === 'ArrowLeft') { stopTour(); setYear(year - (e.shiftKey ? 10 : 1)); }
    else if (e.key === 'ArrowRight') { stopTour(); setYear(year + (e.shiftKey ? 10 : 1)); }
    else if (e.key === ' ') { e.preventDefault(); if (touring) stopTour(); else void startTour(); }
    else if (e.key === 'Escape') { void hideStory(); selectEntity(null, null); }
  });

  // ------------------------------------------------------------------- go
  renderAll();
  updateEra();
  globe.start();
  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 500);
}

main().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.textContent = 'Could not load the data. Run `npm run data` first.';
});
