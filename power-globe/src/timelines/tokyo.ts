import { cachedJson } from '../cache';
import { t } from '../i18n';
import { Lifelines } from '../lifelines';
import { formatYear, momentIn, piecewiseScale } from '../timescale';
import { ORIGIN } from '../tokyo/geo';
import { setupTokyoPanel } from '../tokyo/panel';
import { TokyoStage } from '../tokyo/stage';
import type { CityView } from '../tokyo/types';
import { $, placeTooltip } from './common';
import { TOKYO_META } from './meta';
import type { TimelineDef } from './types';

/**
 * The History of Tokyo: not on the globe, but in the city itself. It opens
 * on the planet, flies down onto Tokyo Bay, and hands over to a 3D city
 * (src/tokyo/) that grows with the years - Edo's castle town, the Meiji
 * capital, the fires and the earthquake, the war, the Olympics, the skyline.
 */

interface TokyoEvent {
  year: number;
  title: string;
  place: string;
  story: string;
  lon: number;
  lat: number;
  article?: string;
  when?: [number, number, number];
  /** [lon, lat, distance, heading, pitch] for the card's camera. */
  view?: [number, number, number, number?, number?];
  moment?: string;
  image: string | null;
  credit: { artist: string; license: string; url: string } | null;
  en?: string;
}

const NOW = 2025;

/** The eras over the slider (dates of the era changes). */
const ERAS = [
  { id: 'muromachi', from: 1457, to: 1573, title: t('Sengoku period'), detail: t('Edo is a castle and a fishing village') },
  { id: 'azuchi', from: 1573, to: 1603, title: t('Azuchi–Momoyama period'), detail: t('Tokugawa Ieyasu takes Edo, 1590') },
  { id: 'edo', from: 1603, to: 1868, title: t('Edo period'), detail: t('The shōguns’ capital: a million people by 1720') },
  { id: 'meiji', from: 1868, to: 1912, title: t('Meiji era'), detail: t('Edo becomes Tokyo, the emperor’s capital') },
  { id: 'taisho', from: 1912, to: 1926, title: t('Taishō era'), detail: t('Department stores, trams - and the 1923 earthquake') },
  { id: 'showa', from: 1926, to: 1989, title: t('Shōwa era'), detail: t('War, ruin, recovery and the economic miracle') },
  { id: 'heisei', from: 1989, to: 2019, title: t('Heisei era'), detail: t('The bubble, the lost decades, the tallest tower') },
  { id: 'reiwa', from: 2019, to: null, title: t('Reiwa era'), detail: t('The 2020 Games, held in 2021') },
];

/** The whole city, seen from above the bay. */
const OVERVIEW: CityView = { at: [ORIGIN[0] + 0.01, ORIGIN[1] - 0.02], distance: 2600, heading: 330, pitch: 48 };
const viewOf = (e: TokyoEvent): CityView =>
  e.view ? { at: [e.view[0], e.view[1]], distance: e.view[2], heading: e.view[3] ?? 0, pitch: e.view[4] ?? 40 } : { at: [e.lon, e.lat], distance: 600, heading: 0, pitch: 40 };

export const TOKYO: TimelineDef = {
  ...TOKYO_META,
  ownStage: true,

  async mount(ctx) {
    const { globe, tour } = ctx;
    ctx.progress(t('Loading Tokyo'), 0.4);
    const data = await cachedJson<{ events: TokyoEvent[] }>('history-tokyo', 'data/history/tokyo.json');
    const events = data.events;
    const scale = piecewiseScale([
      [1457, 0], [1590, 0.07], [1603, 0.1], [1700, 0.24], [1868, 0.44], [1923, 0.6], [1945, 0.7], [1964, 0.78], [1990, 0.88], [NOW, 1],
    ]);

    // The city is built behind the globe while the intro flies in.
    const stage = new TokyoStage($('globe'));
    if (import.meta.env.DEV) Object.assign(window, { __tokyo: stage, __setYear: ctx.setYear });
    stage.setVisible(false);

    const strip = new Lifelines(
      $('event-ticks'),
      ERAS.map((s) => ({ ...s, marks: events.filter((e) => e.year >= s.from && e.year <= (s.to ?? NOW)).map((e) => e.year) })),
      { scale, now: NOW, year: () => ctx.year(), tooltip: $('tooltip'), placeTooltip, onSelect: () => {}, label: t('The eras of Tokyo’s history, with a dot for each event') }
    );
    const panel = setupTokyoPanel({ stage, events, year: () => stage.shownYear, overview: OVERVIEW });
    stage.onShownYear = (y) => panel.update(y);

    ctx.onYear((y) => {
      stage.setYear(y);
      strip.draw();
    });
    ctx.setScale(scale, 1603);

    tour.flyer = {
      fly: (stop, duration, onProgress) => stage.fly(stop ? viewOf(stop as unknown as TokyoEvent) : OVERVIEW, duration, onProgress),
      cancel: () => stage.cancel(),
    };
    // Night-time events turn the city to night (and the next card back to day).
    const NIGHT = new Set(['ansei-quake', 'air-raids-1945', 'olympics-2021']);
    let night = 0;
    let nightRaf = 0;
    const easeNight = (to: number) => {
      cancelAnimationFrame(nightRaf);
      const from = night;
      const t0 = performance.now();
      const step = () => {
        const u = Math.min(1, (performance.now() - t0) / 1500);
        night = from + (to - from) * (u * u * (3 - 2 * u));
        stage.setNight(night);
        if (u < 1) nightRaf = requestAnimationFrame(step);
      };
      step();
    };
    let nightCard = false;
    tour.onCard = (stop) => {
      const m = stop && (stop as unknown as { cityMoment?: string }).cityMoment;
      const isNight = !!m && NIGHT.has(m);
      if (isNight) easeNight(1);
      else if (stop && nightCard) easeNight(0);
      if (stop) nightCard = isNight;
      if (m) stage.moment(m);
    };
    tour.setStops(
      events.map((e) => {
        const [m, d, h] = e.when ?? [6, 21, 3];
        return {
          ...e,
          image: e.image ?? '',
          credit: e.credit ?? { artist: '', license: '', url: '' },
          kind: t('Tokyo'),
          moment: momentIn(e.year, m, d, h),
          dateLabel: e.when ? undefined : formatYear(e.year),
          cityMoment: e.moment,
        };
      }) as never
    );

    // The intro: the whole planet in Tokyo's midday sun, then down onto Tokyo Bay - and into the city.
    TOKYO.intro = (async () => {
      // ?nointro (tests): straight into the city.
      if (new URLSearchParams(location.search).has('nointro')) {
        await stage.ready;
        stage.jump(OVERVIEW);
        stage.setVisible(true);
        document.body.classList.add('tokyo-on');
        globe.setHidden(true);
        return;
      }
      ctx.clock.set(new Date(Date.UTC(2025, 3, 5, 3)));
      await globe.flyTo(ORIGIN[0], ORIGIN[1], 1, 1);
      await new Promise((r) => setTimeout(r, 600));
      await globe.diveTo(ORIGIN[0], ORIGIN[1], 3200);
      await stage.ready;
      stage.jump({ at: ORIGIN, distance: 7000, heading: 0, pitch: 88 });
      stage.setVisible(true);
      document.body.classList.add('tokyo-on');
      await new Promise((r) => setTimeout(r, 1300));
      globe.setHidden(true);
      await stage.fly(OVERVIEW, 2600);
    })();
  },
};
