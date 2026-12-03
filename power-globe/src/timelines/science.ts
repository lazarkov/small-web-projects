import { track } from '../analytics';
import { Lifelines } from '../lifelines';
import { sequential } from '../palette';
import { formatYear } from '../timescale';
import {
  $, bindStateTooltip, paintBorders, placeTooltip, renderKey, renderLegend, renderSources, SHARED_SOURCES,
} from './common';
import {
  discoveryStop, loadDiscoveries, loadPeople, NOW, scienceScale, type Discoverer,
} from './science-data';
import { SCIENCE_META } from './meta';
import type { TimelineDef } from './types';

export const SCIENCE: TimelineDef = {
  ...SCIENCE_META,

  async mount(ctx) {
    const { globe, painter, labels, tour } = ctx;
    let cached = 0;
    const note = (hit: boolean) => (cached += hit ? 1 : 0);
    ctx.progress('Loading the discoveries', 0.25);
    const discoveries = await loadDiscoveries(note);
    ctx.progress('Loading the people who made them', 0.55);
    const people = await loadPeople(note);
    ctx.progress(cached === 2 ? 'Restored from this browser' : 'Drawing their lifelines', 0.85);

    const byKey = new Map(people.map((p) => [p.key, p]));
    const scale = scienceScale();
    const end = (p: Discoverer) => p.death ?? NOW;
    const life = (p: Discoverer) => `${formatYear(p.birth)} – ${p.death == null ? 'living' : formatYear(p.death)}`;
    const ageIn = (p: Discoverer, year: number) => year - p.birth - (p.birth < 0 && year > 0 ? 1 : 0);
    const aliveIn = (year: number) => people.filter((p) => p.birth <= year && end(p) >= year);
    const featureName = new Map(painter.features.map((f) => [f.id, f.properties.name]));
    const bornIn = (p: Discoverer) => {
      if (p.lat == null || p.lon == null) return null;
      const t = painter.modernAt(p.lon, p.lat);
      return t ? featureName.get(t) ?? null : null;
    };

    let selected: Discoverer | null = null;

    // No regional tint: the people and their discoveries are the map, over the
    // borders of the time.
    paintBorders(painter, globe);
    ctx.onBorders(() => paintBorders(painter, globe));
    bindStateTooltip(globe, painter, $('tooltip'));

    // -------------------------------------------------------- lifelines
    const strip = new Lifelines(
      $('event-ticks'),
      people.map((p) => ({
        id: p.key,
        from: p.birth,
        to: p.death,
        marks: p.works.map((i) => discoveries[i].year),
        title: p.name,
        detail: `${life(p)} · ${p.works.map((i) => discoveries[i].title).join(', ')}`,
      })),
      {
        scale,
        now: NOW,
        year: () => ctx.year(),
        tooltip: $('tooltip'),
        placeTooltip,
        onSelect: (key) => select(byKey.get(key) ?? null, true, 'lifelines'),
        label: 'Lifelines: each discoverer as a bar from birth to death, with a dot for each discovery',
      }
    );
    const drawStrip = (): void => {
      strip.selected = selected?.key ?? null;
      strip.draw();
    };

    // ----------------------------------------------------------- panels
    function contributions(p: Discoverer, year: number): string {
      return p.works
        .map((i) => {
          const d = discoveries[i];
          const ahead = d.year - year;
          return ahead > 0 ? `${d.title} in ${ahead} yr` : d.title;
        })
        .join(' · ');
    }

    function renderList(year: number): void {
      const alive = aliveIn(year);
      $('ranking-title').textContent = `Alive in ${formatYear(year)}`;
      const host = $<HTMLOListElement>('ranking');
      host.replaceChildren();
      if (alive.length === 0) {
        const next = people.find((p) => p.birth > year);
        const li = document.createElement('li');
        li.className = 'rank-empire';
        li.textContent = next
          ? `No discoverer alive. Next born: ${next.name}, ${formatYear(next.birth)}.`
          : 'No discoverer alive.';
        host.append(li);
        return;
      }
      for (const p of alive) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rank-row';
        if (p === selected) btn.setAttribute('aria-current', 'true');
        const main = document.createElement('span');
        main.className = 'rank-main';
        const name = document.createElement('span');
        name.className = 'rank-name';
        name.textContent = p.name;
        const meta = document.createElement('span');
        meta.className = 'rank-meta';
        meta.textContent = `${p.field} · age ${ageIn(p, year)} · ${contributions(p, year)}`;
        // How much of their life has passed by this year.
        const bar = document.createElement('span');
        bar.className = 'rank-bar';
        const t = Math.min(1, (year - p.birth) / Math.max(1, end(p) - p.birth));
        bar.style.width = `${Math.max(3, t * 100)}%`;
        bar.style.background = sequential(t);
        main.append(name, meta, bar);
        const value = document.createElement('span');
        value.className = 'rank-value';
        value.textContent = life(p);
        btn.append(document.createElement('span'), document.createElement('span'), main, value);
        btn.addEventListener('click', () => select(p, true, 'list'));
        li.append(btn);
        host.append(li);
      }
      if (!$('table-view').hidden) renderTable();
    }

    function renderTable(): void {
      const table = document.createElement('table');
      table.innerHTML =
        '<thead><tr><th scope="col">Person</th><th scope="col">Lived</th><th scope="col">Discovery</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const p of people) {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = p.name;
        const l = document.createElement('td');
        l.textContent = life(p);
        const w = document.createElement('td');
        w.textContent = p.works.map((i) => `${discoveries[i].title} (${formatYear(discoveries[i].year)})`).join('; ');
        tr.append(th, l, w);
        tbody.append(tr);
      }
      table.append(tbody);
      $('table-view').replaceChildren(table);
    }

    function renderDetail(year: number): void {
      if (!selected) {
        $('detail').hidden = true;
        return;
      }
      const p = selected;
      $('detail').hidden = false;
      $('detail-title').textContent = p.field;
      const body = $('detail-body');
      body.replaceChildren();
      const name = document.createElement('p');
      name.className = 'detail-name';
      name.textContent = p.name;
      const lived = document.createElement('p');
      lived.className = 'detail-score detail-life';
      lived.textContent = life(p);
      const sub = document.createElement('p');
      sub.className = 'detail-sub';
      const born = bornIn(p);
      const when = p.birth > year
        ? `born ${p.birth - year} years after ${formatYear(year)}`
        : end(p) < year
          ? `died ${year - end(p)} years before ${formatYear(year)}`
          : `aged ${ageIn(p, year)} in ${formatYear(year)}`;
      sub.textContent = `${born ? `Born in today’s ${born} · ` : ''}${when}`;
      body.append(name, lived, sub);

      const h = document.createElement('p');
      h.className = 'detail-section';
      h.textContent = p.works.length === 1 ? 'Contribution' : 'Contributions';
      const ul = document.createElement('ul');
      ul.className = 'detail-discoveries';
      for (const i of p.works) {
        const d = discoveries[i];
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'link-btn';
        b.textContent = `${formatYear(d.year)} · ${d.title}`;
        const age = ageIn(p, d.year);
        b.title = Number.isFinite(age) ? `aged about ${age}` : '';
        b.addEventListener('click', () => {
          track('event_open', { stop_title: d.title, stop_year: d.year, method: 'person_detail', person: p.name });
          tour.stop();
          void tour.visit(i);
        });
        const with_ = (d.by ?? []).filter((k) => k !== p.key).map((k) => byKey.get(k)?.name).filter(Boolean);
        li.append(b);
        if (with_.length) {
          const small = document.createElement('span');
          small.className = 'detail-with';
          small.textContent = ` with ${with_.join(', ')}`;
          li.append(small);
        }
        ul.append(li);
      }
      body.append(h, ul);
      if (p.qid) {
        const a = document.createElement('a');
        a.className = 'link-btn detail-link';
        a.href = `https://www.wikidata.org/wiki/${p.qid}`;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'More on Wikidata';
        body.append(a);
      }
    }

    function select(p: Discoverer | null, fly: boolean, from = 'close'): void {
      if (p) track('person_select', { person: p.name, field: p.field, year: Math.round(ctx.year()), from });
      else if (selected) track('detail_close', { person: selected.name, from });
      selected = p;
      renderList(ctx.year());
      renderDetail(ctx.year());
      drawStrip();
      if (p && fly && p.lat != null && p.lon != null) void globe.flyTo(p.lon, p.lat);
    }

    function update(year: number): void {
      const alive = aliveIn(year).filter((p) => p.lat != null);
      const made = discoveries.filter((d) => d.year <= year);
      // People alive glow at their birthplace; every discovery made keeps a
      // smaller light where it happened.
      globe.setCities([
        ...alive.map((p) => ({ lon: p.lon!, lat: p.lat!, size: 0.55 })),
        ...made.map((d) => ({ lon: d.lon, lat: d.lat, size: 0.18 })),
      ]);
      labels.set([
        ...alive.map((p) => ({ lon: p.lon!, lat: p.lat!, name: p.name, sub: `age ${ageIn(p, year)}` })),
        ...[...made].reverse().slice(0, 6).map((d) => ({ lon: d.lon, lat: d.lat, name: d.title, sub: formatYear(d.year) })),
      ]);
      const living = aliveIn(year).length;
      $('year-note').textContent =
        `${living} discoverer${living === 1 ? '' : 's'} alive · ${made.length} of ${discoveries.length} discoveries made.`;
      renderList(year);
      renderDetail(year);
      drawStrip();
    }

    // ------------------------------------------------- "How it works" sheet
    $('how').innerHTML = `
      <h3>How this timeline works</h3>
      <p class="hint">Above the slider, each person behind a discovery is a bar from birth to
      death, with a red dot for each discovery - hover for who, click to open their life. The
      list shows who is alive in the chosen year, how far through their life they are, and what
      they found or will find. Play visits the discoveries in order; each card names its makers.</p>`;
    renderLegend('born', 'end of life');
    renderKey([
      ['key-life', 'a life, birth to death'],
      ['key-dot key-work', 'a discovery'],
      ['key-dot', 'discovery mark - click, or press Play'],
    ]);
    renderSources([
      {
        label: 'Life dates & birthplaces',
        cite: 'Laouenan et al., A cross-verified database of notable people, Scientific Data (2022), CC BY-SA 4.0; a few added or updated by hand',
      },
      { label: 'Discoveries', cite: 'Written for this timeline; ancient dates are the conventional estimates' },
      ...SHARED_SOURCES,
    ]);
    $('caveats').textContent =
      'A selection of 81 discoveries and the 102 people named behind them - not a complete ' +
      'history, and it leans toward what is most often taught today. Ancient life dates are ' +
      'estimates; where only a birth year is known, a lifespan of 70 is assumed. Borders are the historical snapshot at or before the year.';

    $('toggle-table').addEventListener('click', () => {
      const table = $('table-view');
      const showTable = table.hidden;
      track('table_view', { shown: showTable });
      table.hidden = !showTable;
      $('ranking').hidden = showTable;
      $('toggle-table').setAttribute('aria-pressed', String(showTable));
      $('toggle-table').textContent = showTable ? 'Chart view' : 'Table view';
      if (showTable) renderTable();
    });
    $('detail-close').addEventListener('click', () => select(null, false, 'close_button'));
    ctx.onEscape(() => select(null, false, 'escape'));
    tour.onPerson = (key) => {
      const p = byKey.get(key);
      if (p) select(p, false, 'story_card');
    };

    // --------------------------------------------------------------- go
    ctx.onYear(update);
    ctx.setScale(scale, -300);
    tour.setStops(
      discoveries.map((d) => ({
        ...discoveryStop(d),
        people: (d.by ?? [])
          .map((k) => byKey.get(k))
          .filter((p): p is Discoverer => !!p)
          .map((p) => ({ id: p.key, name: p.name, life: life(p), from: p.birth, to: p.death ?? 2025 })),
        peopleLabel: d.byLabel,
      }))
    );
  },
};

