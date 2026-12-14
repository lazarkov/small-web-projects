import { cachedJson } from '../cache';
import { Lifelines } from '../lifelines';
import { formatYear, momentIn, piecewiseScale } from '../timescale';
import type { CityConfig } from '../city/config';
import type { CityView } from '../city/types';
import { $, placeTooltip } from './common';
import type { TimelineMeta, TimelineSeo } from './meta';
import type { TimelineDef } from './types';

/**
 * A city's history, not on the globe but in the city itself: it opens straight
 * onto the 3D city stage (src/city/), which grows with the years. Each city is one call:
 * `cityTimeline({ meta, city, ... })` in src/timelines/<id>.ts.
 */

export interface CityTimelineConfig {
  /** From src/timelines/<id>-index.json. */
  meta: TimelineMeta & { seo: TimelineSeo };
  /** The city's config, loaded only when the timeline opens (its code is a separate chunk). */
  city: () => Promise<CityConfig>;
  /** The slider's last year. */
  now: number;
  /** Slider scale points [year, 0..1]. */
  scale: [number, number][];
  /** The year the timeline opens on. */
  start: number;
  /** The whole city: where the intro lands and "reset view" goes. */
  overview: CityView;
  /** Card moments that turn the city to night (and the next card back to day). */
  night?: string[];
  /** The loading line ("Loading Tokyo"), through t(). */
  loading: string;
  /** The cards' kind label ("Tokyo"), through t(). */
  kind: string;
  /** The era strip's accessible label, through t(). */
  stripLabel: string;
}

interface CityEvent {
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

const viewOf = (e: CityEvent): CityView =>
  e.view ? { at: [e.view[0], e.view[1]], distance: e.view[2], heading: e.view[3] ?? 0, pitch: e.view[4] ?? 40 } : { at: [e.lon, e.lat], distance: 600, heading: 0, pitch: 40 };

export function cityTimeline(cfg: CityTimelineConfig): TimelineDef {
  const { overview: OVERVIEW, now: NOW } = cfg;
  const def: TimelineDef = {
    ...cfg.meta,
    ownStage: true,

    async mount(ctx) {
      const { globe, tour } = ctx;
      ctx.progress(cfg.loading, 0.4);
      // The engine and the city's own code load only now, alongside its events.
      const [city, { CityStage }, { setupCityPanel }, data] = await Promise.all([
        cfg.city(),
        import('../city/stage'),
        import('../city/panel'),
        cachedJson<{ events: CityEvent[] }>(`history-${cfg.meta.id}`, `data/history/${cfg.meta.id}.json`),
      ]);
      const events = data.events;
      const scale = piecewiseScale(cfg.scale);

      // The city is built behind the globe while the intro flies in.
      const stage = new CityStage($('globe'), city);
      if (import.meta.env.DEV) Object.assign(window, { __city: stage, __tokyo: stage, __setYear: ctx.setYear });
      stage.setVisible(false);

      const strip = new Lifelines(
        $('event-ticks'),
        city.eras.map((s) => ({ ...s, detail: s.detail ?? '', marks: events.filter((e) => e.year >= s.from && e.year <= (s.to ?? NOW)).map((e) => e.year) })),
        { scale, now: NOW, year: () => ctx.year(), tooltip: $('tooltip'), placeTooltip, onSelect: () => {}, label: cfg.stripLabel }
      );
      const panel = setupCityPanel({ stage, events, year: () => stage.shownYear, overview: OVERVIEW });
      stage.onShownYear = (y) => panel.update(y);

      ctx.onYear((y) => {
        stage.setYear(y);
        strip.draw();
      });
      ctx.setScale(scale, cfg.start);

      tour.flyer = {
        fly: (stop, duration, onProgress) => stage.fly(stop ? viewOf(stop as unknown as CityEvent) : OVERVIEW, duration, onProgress),
        cancel: () => stage.cancel(),
      };
      // Night-time events turn the city to night (and the next card back to day).
      const NIGHT = new Set(cfg.night ?? []);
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
        if (m) {
          // The card stays up until the moment has played out (the tour arms its timer just after this).
          const secs = stage.moment(m);
          if (secs > 0) setTimeout(() => tour.holdAtLeast(Math.min(secs, 25) * 1000 + 1500));
        }
        else if (stop) stage.endMoment();
      };
      tour.setStops(
        events.map((e) => {
          const [m, d, h] = e.when ?? [6, 21, 3];
          return {
            ...e,
            image: e.image ?? '',
            credit: e.credit ?? { artist: '', license: '', url: '' },
            kind: cfg.kind,
            moment: momentIn(e.year, m, d, h),
            dateLabel: e.when ? undefined : formatYear(e.year),
            cityMoment: e.moment,
          };
        }) as never
      );

      // No globe intro: the globe stops drawing at once (so it doesn't slow the build), the loading screen stays
      // up while the city builds, then the city appears at its overview with a short, gentle settle.
      globe.setHidden(true);
      ctx.progress(cfg.loading, 0.7);
      await stage.ready;
      // The first view's buildings are built under the loading screen (at most 4 s), so the city appears whole.
      const filled = new Promise<void>((r) => {
        addEventListener('city:filled', () => r(), { once: true });
        setTimeout(r, 4000);
      });
      const still = new URLSearchParams(location.search).has('nointro') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      stage.jump(still ? OVERVIEW : { ...OVERVIEW, distance: OVERVIEW.distance * 1.12, heading: (OVERVIEW.heading ?? 0) - 6 });
      stage.setVisible(true);
      ctx.progress(cfg.loading, 0.85);
      await filled;
      document.body.classList.add('tokyo-on');
      def.intro = still ? Promise.resolve() : stage.fly(OVERVIEW, 1400).then(() => {});
    },
  };
  return def;
}
