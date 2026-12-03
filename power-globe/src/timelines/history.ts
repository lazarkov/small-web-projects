import { track } from '../analytics';
import { cachedJson } from '../cache';
import { Lifelines } from '../lifelines';
import { sequential } from '../palette';
import { formatYear, momentIn, piecewiseScale } from '../timescale';
import INDEX from './history-index.json';
import {
  $, bindStateTooltip, paintBorders, placeTooltip, renderKey, renderLegend, renderSources, SHARED_SOURCES,
} from './common';
import type { TimelineDef } from './types';

/** A country's history: who held power, and what happened. See scripts/lib/histories.mjs. */

interface HistoryMeta {
  id: string;
  title: string;
  iso: string;
  view: [number, number];
  span: string;
  summary: string;
  keywords: string;
  scale: [number, number][];
  start: number;
  /** Names of the polities that are this country in the border snapshots. */
  polities: string[];
  /**
   * How to speak of the people on the lifelines, for timelines whose people
   * are not rulers (explorers, activists): "In power in 1867" by default.
   */
  people?: { heading: string; prefix: string; active: string };
}

const RULERS = { heading: 'In power in', prefix: 'In power:', active: 'in power' };

type Leader = [name: string, role: string, from: number, to: number | null];

interface HistoryEvent {
  year: number;
  title: string;
  place: string;
  lon: number;
  lat: number;
  story: string;
  when?: [number, number, number];
  /** Fought or signed outside the country: Vimy Ridge, Versailles 1871. */
  abroad?: boolean;
  image: string | null;
  credit: { artist: string; license: string; url: string } | null;
}

const NOW = 2025;
/** The country's own tint on the globe. */
const HOME_TINT = sequential(0.8);

function makeHistory(meta: HistoryMeta): TimelineDef {
  return {
    id: meta.id,
    title: meta.title,
    span: meta.span,
    summary: meta.summary,
    keywords: `history ${meta.keywords}`,

    async mount(ctx) {
      const words = meta.people ?? RULERS;
      const { globe, painter, labels, tour } = ctx;
      ctx.progress(`Loading ${meta.title.replace('History of ', '')}`, 0.35);
      let cached = false;
      const data = await cachedJson<{ leaders: Leader[]; events: HistoryEvent[] }>(
        `history-${meta.id}`, `data/history/${meta.id}.json`, (hit) => (cached = hit)
      );
      ctx.progress(cached ? 'Restored from this browser' : 'Drawing who held power', 0.8);
      const scale = piecewiseScale(meta.scale);
      const leaders = data.leaders.map(([name, role, from, to], i) => ({ id: String(i), name, role, from, to }));
      type L = (typeof leaders)[number];
      const events = data.events;
      const end = (l: L) => l.to ?? NOW;
      const term = (l: L) => `${formatYear(l.from)} – ${l.to == null ? 'present' : formatYear(l.to)}`;
      const inPower = (year: number) => leaders.filter((l) => l.from <= year && end(l) >= year);
      const during = (l: L) => events.map((e, i) => ({ e, i })).filter(({ e }) => e.year >= l.from && e.year <= end(l));
      let selected: L | null = null;

      // The country in focus, within the borders of the time: the polities
      // that were this country softly tinted, every other state outlined.
      const home = { polities: meta.polities, iso: meta.iso, tint: HOME_TINT };
      paintBorders(painter, globe, home);
      ctx.onBorders(() => paintBorders(painter, globe, home));
      bindStateTooltip(globe, painter, $('tooltip'));

      const strip = new Lifelines(
        $('event-ticks'),
        leaders.map((l) => ({
          id: l.id,
          from: l.from,
          to: l.to,
          marks: during(l).map(({ e }) => e.year),
          title: l.name,
          detail: `${l.role} · ${term(l)}`,
        })),
        {
          scale,
          now: NOW,
          year: () => ctx.year(),
          tooltip: $('tooltip'),
          placeTooltip,
          onSelect: (id) => select(leaders[Number(id)] ?? null, 'lifelines'),
          label: 'Who held power: each ruler or leader as a bar over their years in power',
        }
      );

      function renderList(year: number): void {
        const now = inPower(year);
        $('ranking-title').textContent = `${words.heading} ${formatYear(year)}`;
        const host = $<HTMLOListElement>('ranking');
        host.replaceChildren();
        if (now.length === 0) {
          const next = leaders.filter((l) => l.from > year).sort((a, b) => a.from - b.from)[0];
          const li = document.createElement('li');
          li.className = 'rank-empire';
          li.textContent = next
            ? `No leader recorded here. Next: ${next.name}, ${next.role.toLowerCase()} from ${formatYear(next.from)}.`
            : 'No leader recorded for this year.';
          host.append(li);
          return;
        }
        for (const l of now) {
          const li = document.createElement('li');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rank-row';
          if (l === selected) btn.setAttribute('aria-current', 'true');
          const main = document.createElement('span');
          main.className = 'rank-main';
          const name = document.createElement('span');
          name.className = 'rank-name';
          name.textContent = l.name;
          const meta2 = document.createElement('span');
          meta2.className = 'rank-meta';
          const yearIn = year - l.from + 1;
          meta2.textContent = `${l.role} · year ${yearIn} ${words.active}`;
          // How far through their time in power.
          const bar = document.createElement('span');
          bar.className = 'rank-bar';
          const t = Math.min(1, (year - l.from) / Math.max(1, end(l) - l.from));
          bar.style.width = `${Math.max(3, t * 100)}%`;
          bar.style.background = sequential(t);
          main.append(name, meta2, bar);
          const value = document.createElement('span');
          value.className = 'rank-value';
          value.textContent = term(l);
          btn.append(document.createElement('span'), document.createElement('span'), main, value);
          btn.addEventListener('click', () => select(l, 'list'));
          li.append(btn);
          host.append(li);
        }
        if (!$('table-view').hidden) renderTable();
      }

      function renderTable(): void {
        const table = document.createElement('table');
        table.innerHTML = '<thead><tr><th scope="col">Leader</th><th scope="col">Role</th><th scope="col">Years</th></tr></thead>';
        const tbody = document.createElement('tbody');
        for (const l of [...leaders].sort((a, b) => a.from - b.from)) {
          const tr = document.createElement('tr');
          const th = document.createElement('th');
          th.scope = 'row';
          th.textContent = l.name;
          const r = document.createElement('td');
          r.textContent = l.role;
          const t = document.createElement('td');
          t.textContent = term(l);
          tr.append(th, r, t);
          tbody.append(tr);
        }
        table.append(tbody);
        $('table-view').replaceChildren(table);
      }

      function renderDetail(): void {
        if (!selected) {
          $('detail').hidden = true;
          return;
        }
        const l = selected;
        $('detail').hidden = false;
        $('detail-title').textContent = l.role;
        const body = $('detail-body');
        body.replaceChildren();
        const name = document.createElement('p');
        name.className = 'detail-name';
        name.textContent = l.name;
        const t = document.createElement('p');
        t.className = 'detail-score detail-life';
        t.textContent = term(l);
        const sub = document.createElement('p');
        sub.className = 'detail-sub';
        const years = end(l) - l.from;
        sub.textContent = years < 1 ? `less than a year ${words.active}` : `${years} year${years === 1 ? '' : 's'} ${words.active}`;
        body.append(name, t, sub);
        const list = during(l);
        if (list.length) {
          const h = document.createElement('p');
          h.className = 'detail-section';
          h.textContent = 'In their time';
          const ul = document.createElement('ul');
          ul.className = 'detail-discoveries';
          for (const { e, i } of list) {
            const li = document.createElement('li');
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'link-btn';
            b.textContent = `${formatYear(e.year)} · ${e.title}`;
            b.addEventListener('click', () => {
              track('event_open', { stop_title: e.title, stop_year: e.year, method: 'leader_detail', leader: l.name });
              tour.stop();
              void tour.visit(i);
            });
            li.append(b);
            ul.append(li);
          }
          body.append(h, ul);
        }
      }

      function select(l: L | null, from = 'close'): void {
        if (l) track('leader_select', { leader: l.name, role: l.role, year: Math.round(ctx.year()), from });
        else if (selected) track('detail_close', { leader: selected.name, from });
        selected = l;
        strip.selected = l?.id ?? null;
        renderList(ctx.year());
        renderDetail();
        strip.draw();
      }

      function update(year: number): void {
        const made = events.filter((e) => e.year <= year);
        const pos = scale.toPos(year);
        globe.setCities(
          made.map((e) => ({ lon: e.lon, lat: e.lat, size: 0.15 + 0.5 * Math.max(0, 1 - (pos - scale.toPos(e.year)) / 0.1) }))
        );
        labels.set([...made].reverse().slice(0, 8).map((e) => ({ lon: e.lon, lat: e.lat, name: e.title, sub: formatYear(e.year) })));
        const now = inPower(year);
        $('year-note').textContent =
          `${now.length ? now.map((l) => l.name).join(', ') : 'No leader recorded'} · ${made.length} of ${events.length} events.`;
        renderList(year);
        renderDetail();
        strip.draw();
      }

      // ------------------------------------------------ "How it works" sheet
      $('how').innerHTML = `
        <h3>How this timeline works</h3>
        <p class="hint">Above the slider, each ruler or leader is a bar over their years in power,
        with a red dot for each event in that time - hover for who, click to open. The list shows
        who held power in the chosen year. The marks under the timeline are events: Play flies to
        each in turn, sets the clock to its moment where the day is known, and tells its story.</p>`;
      renderLegend('start of their time', 'end of their time');
      renderKey([
        ['key-life', 'a reign or term in office'],
        ['key-dot key-work', 'an event in that time'],
        ['key-dot', 'event mark - click, or press Play'],
      ]);
      renderSources([
        { label: 'Events and leaders', cite: 'Written for this timeline; early dates are the conventional estimates' },
        { label: 'Event images', cite: 'The lead image of each event’s Wikipedia article, used only where it is freely licensed on Wikimedia Commons' },
        ...SHARED_SOURCES,
      ]);
      $('caveats').textContent =
        'A selection of events and the leading figures of the time - not a complete ' +
        'history. Borders are the historical-basemaps snapshot at or before the year, so they jump at ' +
        'each snapshot (about every century in antiquity, every few decades lately), and the ' +
        'states at the heart of this timeline are tinted. Where two leaders share a year ' +
        '(one leaves office, one arrives), both are listed.';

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
      $('detail-close').addEventListener('click', () => select(null, 'close_button'));
      ctx.onEscape(() => select(null, 'escape'));
      tour.onPerson = (id) => select(leaders[Number(id)] ?? null, 'story_card');

      ctx.onYear(update);
      ctx.setScale(scale, meta.start);
      const country = meta.title.replace('History of ', '').replace(/^the /i, '');
      tour.setStops(
        events.map((e) => {
          const [m, day, h] = e.when ?? [6, 21, (((12 - e.lon / 15) % 24) + 24) % 24];
          return {
            ...e,
            image: e.image ?? '',
            credit: e.credit ?? { artist: '', license: '', url: '' },
            // Events fought or signed abroad (Vimy Ridge, Juno Beach) keep
            // their true place; the card says why the tour has left home.
            kind: e.abroad ? `${country} abroad` : country,
            moment: momentIn(e.year, m, day, h),
            dateLabel: e.when ? undefined : e.year < 1500 ? `c. ${formatYear(e.year)}` : formatYear(e.year),
            people: inPower(e.year).map((l) => ({
              id: l.id, name: l.name, life: `${l.role}, ${term(l)}`, from: l.from, to: l.to ?? NOW,
            })),
            peoplePrefix: words.prefix,
          };
        })
      );
      void globe.flyTo(meta.view[0], meta.view[1], 0.9, 1600);
    },
  };
}

export const HISTORY_TIMELINES: TimelineDef[] = (INDEX as unknown as HistoryMeta[]).map(makeHistory);
