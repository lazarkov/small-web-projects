import { track } from '../analytics';
import { t } from '../i18n';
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
    ctx.progress(t('Loading the discoveries'), 0.25);
    const discoveries = await loadDiscoveries(note);
    ctx.progress(t('Loading the people who made them'), 0.55);
    const people = await loadPeople(note);
    ctx.progress(cached === 2 ? t('Restored from this browser') : t('Drawing their lifelines'), 0.85);

    const byKey = new Map(people.map((p) => [p.key, p]));
    const scale = scienceScale();
    const end = (p: Discoverer) => p.death ?? NOW;
    const life = (p: Discoverer) =>
      p.death == null ? t('{from} – living', { from: formatYear(p.birth) }) : `${formatYear(p.birth)} – ${formatYear(p.death)}`;
    const ageIn = (p: Discoverer, year: number) => year - p.birth - (p.birth < 0 && year > 0 ? 1 : 0);
    const aliveIn = (year: number) => people.filter((p) => p.birth <= year && end(p) >= year);
    const featureName = new Map(painter.features.map((f) => [f.id, f.properties.name]));
    const bornIn = (p: Discoverer) => {
      if (p.lat == null || p.lon == null) return null;
      const fid = painter.modernAt(p.lon, p.lat);
      return fid ? featureName.get(fid) ?? null : null;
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
        label: t('Lifelines: each discoverer as a bar from birth to death, with a dot for each discovery'),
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
          return ahead > 0 ? t('{title} in {n} yr', { title: d.title, n: ahead }) : d.title;
        })
        .join(' · ');
    }

    function renderList(year: number): void {
      const alive = aliveIn(year);
      $('ranking-title').textContent = t('Alive in {year}', { year: formatYear(year) });
      const host = $<HTMLOListElement>('ranking');
      host.replaceChildren();
      if (alive.length === 0) {
        const next = people.find((p) => p.birth > year);
        const li = document.createElement('li');
        li.className = 'rank-empire';
        li.textContent = next
          ? t('No discoverer alive. Next born: {name}, {year}.', { name: next.name, year: formatYear(next.birth) })
          : t('No discoverer alive.');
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
        meta.textContent = t('{field} · age {age} · {works}', { field: p.field, age: ageIn(p, year), works: contributions(p, year) });
        // How much of their life has passed by this year.
        const bar = document.createElement('span');
        bar.className = 'rank-bar';
        const done = Math.min(1, (year - p.birth) / Math.max(1, end(p) - p.birth));
        bar.style.width = `${Math.max(3, done * 100)}%`;
        bar.style.background = sequential(done);
        main.append(name, meta, bar);
        const value = document.createElement('span');
        value.className = 'rank-value';
        value.textContent = life(p);
        btn.append(document.createElement('span'), document.createElement('span'), main, value);
        btn.addEventListener('click', () => select(p, true, 'list'));
        li.append(btn);
        host.append(li);
      }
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
        ? t('born {n} years after {year}', { n: p.birth - year, year: formatYear(year) })
        : end(p) < year
          ? t('died {n} years before {year}', { n: year - end(p), year: formatYear(year) })
          : t('aged {age} in {year}', { age: ageIn(p, year), year: formatYear(year) });
      sub.textContent = born ? t('Born in today’s {country} · {when}', { country: born, when }) : when;
      body.append(name, lived, sub);

      const h = document.createElement('p');
      h.className = 'detail-section';
      h.textContent = p.works.length === 1 ? t('Contribution') : t('Contributions');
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
        b.title = Number.isFinite(age) ? t('aged about {age}', { age }) : '';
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
          small.textContent = ` ${t('with {names}', { names: with_.join(', ') })}`;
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
        a.textContent = t('More on Wikidata');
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
        ...alive.map((p) => ({ lon: p.lon!, lat: p.lat!, name: p.name, sub: t('age {age}', { age: ageIn(p, year) }) })),
        ...[...made].reverse().slice(0, 6).map((d) => ({ lon: d.lon, lat: d.lat, name: d.title, sub: formatYear(d.year) })),
      ]);
      const living = aliveIn(year).length;
      $('year-note').textContent =
        living === 1
          ? t('1 discoverer alive · {n} of {total} discoveries made.', { n: made.length, total: discoveries.length })
          : t('{living} discoverers alive · {n} of {total} discoveries made.', { living, n: made.length, total: discoveries.length });
      renderList(year);
      renderDetail(year);
      drawStrip();
    }

    // ------------------------------------------------- "How it works" sheet
    $('how').innerHTML = ['', t('<h3>How this timeline works</h3>'), t(`<p class="hint">Above the slider, each person behind a discovery is a bar from birth to death, with a red dot for each discovery - hover for who, click to open their life. The list shows who is alive in the chosen year, how far through their life they are, and what they found or will find. Play visits the discoveries in order; each card names its makers.</p>`)].join('\n      ');
    renderLegend(t('born'), t('end of life'));
    renderKey([
      ['key-life', t('a life, birth to death')],
      ['key-dot key-work', t('a discovery')],
      ['key-dot', t('discovery mark - click, or press Play')],
    ]);
    renderSources([
      {
        label: t('Life dates & birthplaces'),
        cite: t('Laouenan et al., A cross-verified database of notable people, Scientific Data (2022), CC BY-SA 4.0; a few added or updated by hand'),
      },
      { label: t('Discoveries'), cite: t('Written for this timeline; ancient dates are the conventional estimates') },
      ...SHARED_SOURCES,
    ]);
    $('caveats').textContent = t(
      'A selection of 81 discoveries and the 102 people named behind them - not a complete history, and it leans toward what is most often taught today. Ancient life dates are estimates; where only a birth year is known, a lifespan of 70 is assumed. Borders are the historical snapshot at or before the year.'
    );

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

