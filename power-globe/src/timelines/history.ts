import { track } from '../analytics';
import { cachedJson } from '../cache';
import { isEnglish, LANG, LANGUAGES, t } from '../i18n';
import { Lifelines } from '../lifelines';
import { sequential } from '../palette';
import { formatYear, momentIn, piecewiseScale } from '../timescale';
import INDEX from './history-index.json';
import { FrontLayer, oneDecimal, SIDE_COLOR, WarMap, type WarDef } from './war';
import { WW1 } from './ww1';
import { WW2 } from './ww2-sides';
import { COLD_WAR } from './coldwar';

/** Timelines that are a world war: their two sides on the map, their fronts and armies. */
const WARS: Record<string, WarDef> = { ww1: WW1, ww2: WW2, 'cold-war': COLD_WAR };
import { TerritorySpread } from './spread';
import {
  $, bindStateTooltip, paintBorders, placeTooltip, renderKey, renderLegend, renderSources, SHARED_SOURCES,
} from './common';
import type { HomeArea } from './common';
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
  /** Regions of the country inside larger states, where the snapshots draw none of its own. */
  areas?: HomeArea[];
  /**
   * How to speak of the people on the lifelines, for timelines whose people
   * are not rulers (explorers, activists): "In power in 1867" by default.
   */
  people?: { heading: string; prefix: string; active: string };
  /**
   * Instead of who held power, how much land each power held (World War II):
   * one value per year for each power, in `unit`.
   */
  territory?: {
    unit: string;
    note: string;
    years: number[];
    /**
     * One value per year (around mid-year); `surrendered` [y, m, d]: nothing from that date on (shown as
     * `endLabel`, 'surrendered' by default); `joined`: not listed before it entered the war.
     */
    powers: { name: string; values: number[]; surrendered?: [number, number, number]; joined?: [number, number, number]; endLabel?: string }[];
  };
  /**
   * The panel's other view (World War II): deaths so far, each value the
   * running total at the end of that year.
   */
  casualties?: {
    unit: string;
    note: string;
    years: number[];
    powers: { name: string; values: number[]; joined?: [number, number, number] }[];
  };
  /**
   * A country history's panel: beside who held power, its population and
   * its rivals', at any years (read in between), `powers[0]` the country.
   */
  population?: {
    unit: string;
    note: string;
    years: number[];
    powers: { name: string; values: number[] }[];
  };
  /** Beside population: the economy, in dollars (the Cold War's panel). */
  gdp?: {
    unit: string;
    note: string;
    years: number[];
    powers: { name: string; values: number[] }[];
  };
  /** The panel's third view (World War II): men under arms, around mid-year, like `territory`. */
  soldiers?: {
    unit: string;
    note: string;
    years: number[];
    powers: { name: string; values: number[]; surrendered?: [number, number, number]; joined?: [number, number, number]; endLabel?: string }[];
  };
}

const LOCALE = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
/** "13.0M", "766k". */
const bigNumber = (n: number): string =>
  n >= 1e6 ? t('{n}M', { n: oneDecimal(n / 1e6) }) : n >= 1e3 ? t('{n}k', { n: Math.round(n / 1e3) }) : String(n);
/** A month's name, as the language writes it on its own ("January"). */
const monthName = (m: number): string =>
  new Date(Date.UTC(2000, m, 1)).toLocaleDateString(isEnglish ? 'en-US' : LOCALE, { month: 'long', timeZone: 'UTC' });

/** The panels' units and end labels (the data's English), in the page's language. */
const UNITS: Record<string, string> = { 'sq mi': t('sq mi'), people: t('people'), deaths: t('deaths'), men: t('men'), dollars: t('dollars') };
const END_LABELS: Record<string, string> = {
  'out of the war': t('out of the war'),
  occupied: t('occupied'),
  armistice: t('armistice'),
  surrendered: t('surrendered'),
};

const RULERS = { heading: t('In power in'), prefix: t('In power:'), active: t('in power') };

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

    // The Cold War's last year on the 1994 borders: the Soviet republics there to break away
    // (the snapshots hold the USSR whole from 1960 until 1994).
    ...(meta.id === 'cold-war' ? { bordersAt: (y: number) => (y >= 1991 ? 1994 : null) } : {}),

    async mount(ctx) {
      const words = meta.people ?? RULERS;
      // A war's panel ranks the powers (and its strip holds the war's states); a country's
      // keeps who held power, with its territory and population beside it.
      const isWar = !!meta.casualties;
      const country = !isWar && !!(meta.territory || meta.population || meta.gdp);
      // World War II's strip holds the war's states, not its leaders (its people's
      // words are translated with its metadata, so it is known by being a war with them).
      const statesStrip = isWar && !!meta.people;
      const { globe, painter, labels, tour } = ctx;
      if (import.meta.env.DEV) Object.assign(window, { __painter: painter, __setYear: ctx.setYear });
      ctx.progress(t('Loading {name}', { name: meta.title.replace('History of ', '') }), 0.35);
      let cached = false;
      const data = await cachedJson<{ leaders: Leader[]; events: HistoryEvent[] }>(
        `history-${meta.id}`, `data/history/${meta.id}.json`, (hit) => (cached = hit)
      );
      ctx.progress(cached ? t('Restored from this browser') : t('Drawing who held power'), 0.8);
      const scale = piecewiseScale(meta.scale);
      const leaders = data.leaders.map(([name, role, from, to], i) => ({ id: String(i), name, role, from, to }));
      type L = (typeof leaders)[number];
      const events = data.events;
      const end = (l: L) => l.to ?? NOW;
      // Years may be fractional (a state from March 1939 is 1939.2): shown as whole years.
      const term = (l: L) =>
        l.to == null ? t('{from} – present', { from: formatYear(Math.floor(l.from)) }) : `${formatYear(Math.floor(l.from))} – ${formatYear(Math.floor(l.to))}`;
      const inPower = (year: number) => leaders.filter((l) => l.from <= year && end(l) >= year);
      const during = (l: L) => events.map((e, i) => ({ e, i })).filter(({ e }) => e.year >= l.from && e.year <= end(l));
      let selected: L | null = null;

      // The country in focus, within the borders of the time: the polities
      // that were this country softly tinted, every other state outlined.
      const home = { polities: meta.polities, iso: meta.iso, tint: HOME_TINT, areas: meta.areas };
      // World War II colours the two sides instead: the Allies blue, the Axis
      // and what it held red, by the date - and shows the armies on the fronts.
      const warDef = WARS[meta.id];
      const sides = !!warDef;
            const fronts = warDef ? new FrontLayer(warDef, globe, ((): HTMLElement => {
        const host = document.createElement('div');
        host.className = 'army-labels';
        host.setAttribute('aria-hidden', 'true');
        $('city-labels').after(host);
        return host;
      })()) : null;
      /**
       * The map's moment holds still between cards: closing a card, dragging
       * the globe or the tour moving on keeps the last date shown, and a new
       * year starts from the side it was entered from (1 January going
       * forward, 31 December going back) - so the colours only ever move the
       * way time does, never flicking back and forth.
       */
      let mapMoment = Number.NaN;
      const warMoment = (year: number): number => {
        const card = tour.openStop;
        if (card && card.year === Math.floor(year)) {
          mapMoment = momentOf(year);
        } else if (!(Math.floor(mapMoment) === Math.floor(year))) {
          mapMoment = Number.isNaN(mapMoment) ? Math.floor(year) + 0.5 : year > mapMoment ? Math.floor(year) + 0.0001 : Math.floor(year) + 0.9999;
        }
        return mapMoment;
      };
      const war = warDef ? new WarMap(warDef, painter, globe, (m) => fronts?.set(m)) : null;
      const paintWar = (force = false) => {
        const m = warMoment(ctx.year());
        if (import.meta.env.DEV) Object.assign(window, { __warMoment: m, __painter: painter });
        if (force) war?.bordersChanged();
        war?.go(m);
      };
      if (sides) {
        // The first paint comes with the first year (update, below).
        ctx.onBorders(() => paintWar(true));
      } else {
        paintBorders(painter, globe, home);
        // The country's ground grows and shrinks from its heart as the borders change.
        const spread = new TerritorySpread(painter, globe, home, meta.view);
        ctx.onBorders(() => spread.repaint());
      }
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
          label: statesStrip
            ? t('States of the war: each state as a bar over the years it existed, with a dot for each event')
            : t('Who held power: each ruler or leader as a bar over their years in power'),
        }
      );

      const fracYear = (y: number, m: number, d: number) => y + ((m - 1) * 30.44 + d - 1) / 365.25;
      /** The moment the panel and the globe show: the open card's date, or mid-year when browsing. */
      function momentOf(year: number): number {
        const card = tour.openStop;
        const onCard = card && card.year === Math.floor(year) ? card : null;
        return onCard ? fracYear(onCard.moment.getUTCFullYear(), onCard.moment.getUTCMonth() + 1, onCard.moment.getUTCDate()) : Math.floor(year) + 0.5;
      }
      /**
       * A power's territory at a moment (fractional year): read between its
       * yearly mid-year figures, and nothing from its surrender on - so the
       * "Japan surrenders" card shows Japan surrendered.
       */
      const held = (
        p: { values: number[]; surrendered?: [number, number, number] },
        at: number,
        T: { years: number[] } = meta.territory!
      ): number => {
        // A day's grace: a card's moment is in UTC, and Tokyo's morning of 2 September is still the 1st there.
        if (p.surrendered && at >= fracYear(...p.surrendered) - 1.5 / 365.25) return 0;
        const x = at - 0.5; // the figures are for mid-year
        const ys = T.years;
        if (x <= ys[0]) return p.values[0];
        if (x >= ys[ys.length - 1]) return p.values[ys.length - 1];
        let k = 0;
        while (k < ys.length - 2 && x > ys[k + 1]) k++;
        const u = (x - ys[k]) / (ys[k + 1] - ys[k] || 1);
        // A power that did not exist yet (or any more) appears or ends at the figure's year, not by fading in.
        if (p.values[k] === 0 || p.values[k + 1] === 0) return u < 1 ? p.values[k] : p.values[k + 1];
        return Math.round(p.values[k] + (p.values[k + 1] - p.values[k]) * u);
      };

      /**
       * Deaths so far at a moment: the running totals are for the end of each
       * year, read in between, from nothing at the start of the first year.
       */
      const dead = (p: NonNullable<HistoryMeta['casualties']>['powers'][number], at: number): number => {
        const C = meta.casualties!;
        const pts: [number, number][] = [[C.years[0], 0], ...C.years.map((y, k): [number, number] => [y + 1, p.values[k]])];
        if (at <= pts[0][0]) return 0;
        for (let k = 1; k < pts.length; k++) {
          if (at <= pts[k][0]) {
            const u = (at - pts[k - 1][0]) / (pts[k][0] - pts[k - 1][0]);
            return Math.round(pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u);
          }
        }
        return pts[pts.length - 1][1];
      };

      /** Which series the panel shows: a war's land held, deaths or men; a country's rulers, land or people. */
      type View = 'rulers' | 'territory' | 'casualties' | 'soldiers' | 'population' | 'gdp';
      let view: View = country ? 'rulers' : 'territory';
      const views: [View, string][] = isWar
        ? [['territory', t('Territory')], ['casualties', t('Casualties')], ...(meta.soldiers ? [['soldiers', t('Soldiers')] as [View, string]] : [])]
        : country
          ? ([
              ['rulers', WARS[meta.id] ? t('Leaders') : t('Rulers')],
              ...(meta.territory ? [['territory', t('Territory')]] : []),
              ...(meta.population ? [['population', t('Population')]] : []),
              ...(meta.gdp ? [['gdp', t('GDP')]] : []),
            ] as [View, string][])
          : [];
      if (views.length > 1) {
        const sw = document.createElement('div');
        sw.className = 'panel-switch';
        sw.setAttribute('role', 'group');
        sw.setAttribute('aria-label', t('Show'));
        for (const [v, label] of views) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = label;
          b.dataset.view = v;
          b.setAttribute('aria-pressed', String(v === view));
          b.addEventListener('click', () => {
            if (view === v) return;
            view = v;
            track('panel_view', { view: v, timeline: meta.id });
            for (const x of sw.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x.dataset.view === v));
            renderList(ctx.year());
          });
          sw.append(b);
        }
        $('ranking-title').after(sw);
      }

      /** Territory held, or deaths so far, at the open card's date (mid-year when browsing), largest first. */
      function renderTerritory(year: number): void {
        const T =
          view === 'casualties' && meta.casualties ? meta.casualties
          : view === 'soldiers' && meta.soldiers ? meta.soldiers
          : view === 'population' && meta.population ? meta.population
          : view === 'gdp' && meta.gdp ? meta.gdp
          : (meta.territory ?? meta.population ?? meta.gdp)!;
        const deaths = T === meta.casualties;
        const troops = T === meta.soldiers;
        const people = T === meta.population;
        const money = T === meta.gdp;
        const card = tour.openStop;
        const onCard = card && card.year === Math.floor(year) ? card : null;
        const at = onCard ? fracYear(onCard.moment.getUTCFullYear(), onCard.moment.getUTCMonth() + 1, onCard.moment.getUTCDate()) : Math.floor(year) + 0.5;
        const y = Math.floor(at);
        const label = deaths ? t('Deaths so far') : troops ? t('Men under arms') : people ? t('Population') : money ? t('GDP') : t('Territory held');
        $('ranking-title').textContent = country
          ? t('{label}, {year}', { label, year: formatYear(y) })
          : onCard
            ? t('{label}, {month} {year}', { label, month: monthName(onCard.moment.getUTCMonth()), year: y })
            : t('{label}, mid-{year}', { label, year: y });
        const host = $<HTMLOListElement>('ranking');
        host.replaceChildren();
        const rows = T.powers
          // A power is listed from the day it entered the war.
          .filter((p) => {
            const joined = (p as { joined?: [number, number, number] }).joined;
            return !joined || at >= fracYear(...joined);
          })
          .map((p, i) => ({ name: p.name, shown: (p as { label?: string }).label ?? p.name, home: country && !warDef && i === 0, end: (p as { endLabel?: string }).endLabel, v: deaths ? dead(p, at) : held(p, at, T) }))
          // A country's rivals that did not exist yet (or any more) are left out.
          .filter((r) => !country || r.v > 0)
          .sort((a, b) => b.v - a.v);
        const max = Math.max(...rows.map((r) => r.v)) || 1;
        rows.forEach((r, k) => {
          const li = document.createElement('li');
          const row = document.createElement('div');
          row.className = 'rank-row';
          const ord = document.createElement('span');
          ord.className = 'rank-ord';
          ord.textContent = String(k + 1);
          const main = document.createElement('span');
          main.className = 'rank-main';
          const name = document.createElement('span');
          name.className = 'rank-name';
          name.textContent = r.shown;
          const bar = document.createElement('span');
          bar.className = 'rank-bar';
          bar.style.width = `${Math.max(r.v ? 2 : 0, (r.v / max) * 100)}%`;
          // The two sides in their colours (World War II): blue the Allies, red the Axis.
          const side = warDef ? warDef.powerSide[r.name] : undefined;
          bar.style.background = side ? SIDE_COLOR[side] : sequential(0.25 + 0.75 * (r.v / max));
          if (side) bar.style.opacity = String(0.55 + 0.45 * (r.v / max));
          if (side) name.style.color = side === 'allied' ? '#8fb8ff' : '#ff9a9e';
          // A country's own row in its tint, its rivals in grey-blue.
          if (country && !side) {
            bar.style.background = r.home ? HOME_TINT : 'rgba(170, 186, 214, 0.55)';
            if (r.home) name.style.fontWeight = '700';
          }
          main.append(name, bar);
          const value = document.createElement('span');
          value.className = 'rank-value';
          value.textContent = r.v
            ? money ? (r.v >= 1e12 ? t('${n}T', { n: oneDecimal(r.v / 1e12) }) : t('${n}B', { n: Math.round(r.v / 1e9) }))
            : deaths || troops || people ? bigNumber(r.v) : t('{n} {unit}', { n: bigNumber(r.v), unit: UNITS[T.unit] ?? T.unit })
            : deaths ? '-' : r.end ? END_LABELS[r.end] ?? r.end : END_LABELS.surrendered;
          row.append(ord, document.createElement('span'), main, value);
          li.append(row);
          host.append(li);
        });
        const note = document.createElement('li');
        note.className = 'rank-empire territory-note';
        note.textContent = T.note;
        host.append(note);
      }

      function renderList(year: number): void {
        if (isWar || (country && view !== 'rulers')) return renderTerritory(year);
        const now = inPower(year);
        $('ranking-title').textContent = t('{heading} {year}', { heading: words.heading, year: formatYear(year) });
        const host = $<HTMLOListElement>('ranking');
        host.replaceChildren();
        if (now.length === 0) {
          const next = leaders.filter((l) => l.from > year).sort((a, b) => a.from - b.from)[0];
          const li = document.createElement('li');
          li.className = 'rank-empire';
          li.textContent = next
            ? t('No leader recorded here. Next: {name}, {role} from {year}.', { name: next.name, role: next.role.toLowerCase(), year: formatYear(next.from) })
            : t('No leader recorded for this year.');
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
          meta2.textContent = t('{role} · year {n} {active}', { role: l.role, n: yearIn, active: words.active });
          // How far through their time in power.
          const bar = document.createElement('span');
          bar.className = 'rank-bar';
          const done = Math.min(1, (year - l.from) / Math.max(1, end(l) - l.from));
          bar.style.width = `${Math.max(3, done * 100)}%`;
          bar.style.background = sequential(done);
          main.append(name, meta2, bar);
          const value = document.createElement('span');
          value.className = 'rank-value';
          value.textContent = term(l);
          btn.append(document.createElement('span'), document.createElement('span'), main, value);
          btn.addEventListener('click', () => select(l, 'list'));
          li.append(btn);
          host.append(li);
        }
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
        const life = document.createElement('p');
        life.className = 'detail-score detail-life';
        life.textContent = term(l);
        const sub = document.createElement('p');
        sub.className = 'detail-sub';
        const years = Math.round(end(l) - l.from); // whole years, even for month-dated states
        sub.textContent =
          years < 1
            ? t('less than a year {active}', { active: words.active })
            : years === 1
              ? t('1 year {active}', { active: words.active })
              : t('{n} years {active}', { n: years, active: words.active });
        body.append(name, life, sub);
        const list = during(l);
        if (list.length) {
          const h = document.createElement('p');
          h.className = 'detail-section';
          h.textContent = t('In their time');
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
        if (sides) paintWar();
        const made = events.filter((e) => e.year <= year);
        const pos = scale.toPos(year);
        globe.setCities(
          made.map((e) => ({ lon: e.lon, lat: e.lat, size: 0.15 + 0.5 * Math.max(0, 1 - (pos - scale.toPos(e.year)) / 0.1) }))
        );
        labels.set([...made].reverse().slice(0, 8).map((e) => ({ lon: e.lon, lat: e.lat, name: e.title, sub: formatYear(e.year) })));
        const now = inPower(year);
        $('year-note').textContent = now.length
          ? t('{names} · {n} of {total} events.', { names: now.map((l) => l.name).join(', '), n: made.length, total: events.length })
          : t('No leader recorded · {n} of {total} events.', { n: made.length, total: events.length });
        renderList(year);
        renderDetail();
        strip.draw();
      }

      // ------------------------------------------------ "How it works" sheet
      $('how').innerHTML = ['', t('<h3>How this timeline works</h3>'), t(`<p class="hint">Above the slider, each ruler or leader is a bar over their years in power, with a red dot for each event in that time - hover for who, click to open. The list shows who held power in the chosen year. The marks under the timeline are events: Play flies to each in turn, sets the clock to its moment where the day is known, and tells its story.</p>`)].join('\n        ');
      renderLegend(t('start of their time'), t('end of their time'));
      renderKey([
        ...(sides
          ? ([
              ['key-swatch key-allied', warDef!.key.allied],
              ['key-swatch key-axis', warDef!.key.axis],
              ['key-army', t('an army on a main front, with its strength (approximate)')],
            ] as [string, string][])
          : []),
        ['key-life', statesStrip ? t('a state of the war, over the years it existed') : t('a reign or term in office')],
        ['key-dot key-work', t('an event in that time')],
        ['key-dot', t('event mark - click, or press Play')],
      ]);
      renderSources([
        { label: t('Events and leaders'), cite: t('Written for this timeline; early dates are the conventional estimates') },
        ...(warDef ? warDef.sources : []),
        { label: t('Event images'), cite: t('The lead image of each event’s Wikipedia article, used only where it is freely licensed on Wikimedia Commons') },
        ...SHARED_SOURCES,
      ]);
      $('caveats').textContent = t(
        'A selection of events and the leading figures of the time - not a complete history. Borders are the historical-basemaps snapshot at or before the year, so they jump at each snapshot (about every century in antiquity, every few decades lately), and the states at the heart of this timeline are tinted. Where two leaders share a year (one leaves office, one arrives), both are listed.'
      );

      $('detail-close').addEventListener('click', () => select(null, 'close_button'));
      ctx.onEscape(() => select(null, 'escape'));
      tour.onPerson = (id) => select(leaders[Number(id)] ?? null, 'story_card');
      // The territory panel follows the open card's date.
      if (meta.territory || country) {
        tour.onCard = () => {
          renderList(ctx.year());
          if (sides) paintWar();
        };
      }

      ctx.onYear(update);
      ctx.setScale(scale, meta.start);
      const countryName = meta.title.replace('History of ', '').replace(/^the /i, '');
      tour.setStops(
        events.map((e) => {
          const [m, day, h] = e.when ?? [6, 21, (((12 - e.lon / 15) % 24) + 24) % 24];
          return {
            ...e,
            image: e.image ?? '',
            credit: e.credit ?? { artist: '', license: '', url: '' },
            // Events fought or signed abroad (Vimy Ridge, Juno Beach) keep
            // their true place; the card says why the tour has left home.
            kind: e.abroad ? t('{country} abroad', { country: countryName }) : countryName,
            moment: momentIn(e.year, m, day, h),
            dateLabel: e.when ? undefined : e.year < 1500 ? t('c. {year}', { year: formatYear(e.year) }) : formatYear(e.year),
            // With a territory panel, the strip holds states, not people: no list on the card.
            people: statesStrip ? undefined : inPower(e.year).map((l) => ({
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
