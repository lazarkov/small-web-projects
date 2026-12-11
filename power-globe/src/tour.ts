import { track } from './analytics';
import { t } from './i18n';
import { Quaternion, Vector3 } from 'three';

import type { Clock } from './clock';
import type { TravelFx } from './fx';
import { lonLatToVec3, type Globe } from './globe';
import { formatDate, subsolarPoint } from './sky';
import { formatYear, type TimeScale } from './timescale';

/** One stop on a guided tour. */
export interface TourStop {
  year: number;
  lon: number;
  lat: number;
  title: string;
  place: string;
  story: string;
  /** In another language: the card's English title and story (scenes, space flights and event pages match on them). */
  en?: string;
  enStory?: string;
  image: string;
  credit: { artist: string; license: string; url: string };
  /** Shown above the title: "Turning point", "Physics". */
  kind: string;
  /** Hollow timeline mark (market crashes). */
  alt?: boolean;
  /** The moment the clock and the sun show at this stop. */
  moment: Date;
  /** Card date text when the exact day is unknown: "c. 300 BC". */
  dateLabel?: string;
  /** Who made it: names to link, or plain text when unknown. */
  /** `from`/`to`: their years in power, or alive - the quiz keeps them out of wrong answers for their own time. */
  people?: { id: string; name: string; life: string; from?: number; to?: number }[];
  peopleLabel?: string;
  /** Words before the names: "By" (default), "In power:". */
  peoplePrefix?: string;
  /** The English Wikipedia article it comes from, where known (the quiz's look-up help). */
  article?: string;
  /** How close to fly (1 = the whole globe): cards about the Moon or Mars pull back to show it. */
  zoom?: number;
}

/** Flight time between stops: a base, plus more for distance and years crossed. */
const LEG_BASE_MS = 2200;
const LEG_MS_PER_DEGREE = 12;
const LEG_MS_PER_YEAR = 25;
const LEG_MAX_MS = 6500;
/** The light settles on the next stop's moment over the last part of the flight. */
const SUN_SETTLE_FROM = 0.62;
/** How long a stop stays up before the tour moves on by itself. */
const STOP_MS = 11000;
/** Camera distance at a stop, as a fraction of the whole-globe view. */
/** How close a tour stop flies (1 = the whole globe). */
export const STOP_ZOOM = 0.62;
/** With no stops, Play glides across the whole slider in this long. */
const GLIDE_MS = 120_000;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/**
 * Play flies from stop to stop in one continuous arc: the camera rises for
 * long hops and descends onto the next place while the years run in step. A
 * card tells each story, then fades as the next leg begins. A card can also
 * be opened directly from its timeline mark.
 */
export class Tour {
  private stops: TourStop[] = [];
  private touring = false;
  private stopTimer: number | undefined;
  /** Resolves the wait at the current stop, early if Continue is pressed. */
  private releaseStop: (() => void) | null = null;
  private glideFrame = 0;
  /** For analytics: the card on screen, when it opened, and cards seen this run. */
  private shown: TourStop | null = null;
  private shownAt = 0;
  private seen = 0;
  /** A stop index to go to instead of the next one: set by next() and prev() mid-tour. */
  private jump: number | null = null;
  /** The bar under a tour card, draining as its time runs out. */
  private countdown: Animation | null = null;
  /** Paused at a card: its time left, and when the running part began. */
  private held = false;
  private msLeft = 0;
  private armedAt = 0;
  /** Called when the open card changes (or closes): panels that follow the card's date. */
  onCard: ((stop: TourStop | null) => void) | null = null;
  /** Called when a person on a card is clicked. */
  onPerson: ((id: string) => void) | null = null;
  /**
   * A timeline with its own stage (the Solar System) flies its own camera:
   * `fly` replaces the globe's flight to a stop (null: the overview at the
   * end), calling `onProgress` with the eased progress each frame.
   */
  flyer: {
    fly(stop: TourStop | null, duration: number, onProgress: (e: number) => void): Promise<void>;
    cancel(): void;
  } | null = null;

  constructor(
    private readonly ctx: {
      globe: Globe;
      fx: TravelFx;
      clock: Clock;
      getYear: () => number;
      setYear: (year: number) => void;
      scale: () => TimeScale;
    }
  ) {
    $('play').addEventListener('click', () => this.toggle());
    $('story-next').addEventListener('click', () => {
      track('tour_continue', { ...this.cardParams(), seconds_on_card: this.secondsOnCard(), touring: this.touring });
      if (this.touring) {
        this.unhold();
        window.clearTimeout(this.stopTimer);
        this.releaseStop?.();
        return;
      }
      // Paused, or a card opened on its own: play on from the next card.
      const at = this.shown ? this.stops.indexOf(this.shown) : -1;
      void this.start(at + 1);
    });
    $('story-stop').addEventListener('click', () => {
      track(this.touring ? 'tour_stop_click' : 'story_close', this.cardParams());
      this.stop('stop_button');
      void this.hideStory();
      void this.ctx.globe.zoomOut();
    });
    this.bindStrip();
  }

  get playing(): boolean {
    return this.touring && !this.held;
  }

  /** Paused at a card: its timer, countdown and scene all hold where they are. */
  get paused(): boolean {
    return this.held;
  }

  /** Where each stop's mark sits on the strip, 0..1. */
  private markPos: number[] = [];

  /**
   * Each mark at its event's date, not just its year - in World War II four
   * or more events share a year - and nudged apart where events are only days
   * apart (Hiroshima, Nagasaki), so every mark is its own, clickable dot.
   */
  private layoutMarks(): void {
    const scale = this.ctx.scale();
    const MIN_GAP = 0.009; // of the strip's width: about a dot and a half
    const pos = this.stops.map((s) => {
      const into = (s.moment.getUTCMonth() * 30.44 + s.moment.getUTCDate() - 1) / 365.25; // 0..1 through the year
      const a = scale.toPos(s.year);
      const b = scale.toPos(s.year + 1);
      return a + (b - a) * Math.min(0.999, Math.max(0, into));
    });
    // Spread close marks apart, keeping their order, then pull everything back inside the strip.
    const order = pos.map((p, i) => [p, i] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    for (let k = 1; k < order.length; k++) {
      const prev = pos[order[k - 1][1]];
      const i = order[k][1];
      if (pos[i] < prev + MIN_GAP) pos[i] = prev + MIN_GAP;
    }
    // Keep every dot inside the strip - one centred on its very edge is half
    // outside, and a click on it misses.
    const END = 0.994;
    for (let k = order.length - 1; k >= 0; k--) {
      const i = order[k][1];
      const next = k < order.length - 1 ? pos[order[k + 1][1]] : END + MIN_GAP;
      pos[i] = Math.min(pos[i], next - MIN_GAP);
    }
    this.markPos = pos;
  }

  setStops(stops: TourStop[]): void {
    this.stops = stops;
    this.layoutMarks();
    const host = $('event-ticks');
    host.replaceChildren();
    stops.forEach((s, i) => {
      const mark = document.createElement('button');
      mark.type = 'button';
      mark.className = s.alt ? 'event-tick event-crash' : 'event-tick';
      mark.style.left = `${this.markPos[i] * 100}%`;
      mark.title = `${formatYear(s.year)} · ${s.title}`;
      mark.setAttribute('aria-label', `${formatYear(s.year)}: ${s.title}`);
      // Keyboard and screen readers use each mark; the pointer uses the strip.
      mark.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        this.stop('event_mark');
        track('event_open', { ...this.stopParams(s, i), method: 'keyboard' });
        void this.visit(i);
      });
      host.append(mark);
    });
  }

  /**
   * With 80 stops some marks are only a few pixels apart, so a pointer click
   * anywhere on the strip opens the nearest mark - none is hidden under its
   * neighbour - and hovering names it.
   */
  private bindStrip(): void {
    const host = $('event-ticks');
    const nearest = (e: PointerEvent): number => {
      const rect = host.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      let best = -1;
      let dist = Infinity;
      this.stops.forEach((_, i) => {
        const d = Math.abs(this.markPos[i] - x) * rect.width;
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      return dist <= 12 ? best : -1;
    };
    host.addEventListener('pointermove', (e) => {
      const i = nearest(e);
      const s = this.stops[i];
      host.title = s ? `${formatYear(s.year)} · ${s.title}` : '';
      host.style.cursor = s ? 'pointer' : '';
      for (const [k, el] of [...host.children].entries()) el.classList.toggle('is-near', k === i);
    });
    host.addEventListener('pointerleave', () => {
      for (const el of host.children) el.classList.remove('is-near');
    });
    host.addEventListener('click', (e) => {
      const i = nearest(e as PointerEvent);
      if (i < 0) return;
      this.stop('event_mark');
      track('event_open', { ...this.stopParams(this.stops[i], i), method: 'timeline_mark' });
      void this.visit(i);
    });
  }

  private jumpTarget = 0;
  /** On the tour: the stop being flown to or shown. */
  private heading = -1;
  private takeJump(): boolean {
    if (this.jump === null) return false;
    this.jumpTarget = Math.max(0, Math.min(this.stops.length - 1, this.jump));
    this.jump = null;
    return true;
  }

  /** The stop on screen, else the last one at or before the current year (-1 if none). */
  private currentIndex(): number {
    // Mid-tour, a skip already asked for, or the stop on the way.
    if (this.touring) return this.jump ?? this.heading;
    if (this.shown && !$('story').hidden) return this.stops.indexOf(this.shown);
    const year = this.ctx.getYear();
    let at = -1;
    this.stops.forEach((s, i) => {
      if (s.year <= year) at = i;
    });
    return at;
  }

  /**
   * Skip to the next card (+1) or back to the previous one (-1). On the tour
   * it keeps playing from there, cutting short a card or a flight; otherwise
   * it opens that card on its own.
   */
  step(delta: 1 | -1): void {
    if (!this.stops.length) return;
    const from = this.currentIndex();
    const to = Math.max(0, Math.min(this.stops.length - 1, from + delta));
    if (to === from && !$('story').hidden) return;
    track(delta > 0 ? 'tour_next' : 'tour_prev', { ...this.stopParams(this.stops[to], to), touring: this.touring });
    if (this.touring) {
      this.unhold();
      this.jump = to;
      window.clearTimeout(this.stopTimer);
      if (this.releaseStop) this.releaseStop();
      else {
        this.ctx.globe.cancelFlight();
        this.flyer?.cancel();
      }
      return;
    }
    void this.visit(to);
  }

  toggle(): void {
    // At a card, Pause holds everything right where it is; Play carries on from there.
    if (this.held) {
      track('tour_resume', { ...this.cardParams(), ms_left: Math.round(this.msLeft) });
      this.unhold();
      this.armTimer(this.msLeft);
      this.countdown?.play();
      return;
    }
    if (this.touring && this.releaseStop) {
      track('tour_pause', { year: Math.round(this.ctx.getYear()), stops_seen: this.seen, at_card: true });
      window.clearTimeout(this.stopTimer);
      this.msLeft = Math.max(0, this.msLeft - (performance.now() - this.armedAt));
      this.countdown?.pause();
      this.held = true;
      this.setPlayButton(false);
      return;
    }
    if (this.touring) {
      track('tour_pause', { year: Math.round(this.ctx.getYear()), stops_seen: this.seen });
      this.stop('pause');
    } else {
      track('tour_play', { year: Math.round(this.ctx.getYear()), stops: this.stops.length });
      void this.start();
    }
  }

  private stopParams(s: TourStop, index: number) {
    return { stop_title: s.title, stop_year: s.year, stop_kind: s.kind, stop_index: index };
  }

  private cardParams() {
    const s = this.shown;
    return s ? this.stopParams(s, this.stops.indexOf(s)) : {};
  }

  private secondsOnCard(): number {
    return Math.round((performance.now() - this.shownAt) / 100) / 10;
  }

  /** Play the tour - from `from` (a stop index) when given, else from the current year on. */
  async start(from?: number): Promise<void> {
    if (this.touring) return;
    const { getYear, setYear, scale } = this.ctx;
    this.touring = true;
    this.seen = 0;
    this.jump = null;
    this.setPlayButton(true);
    if (from === undefined && getYear() >= scale().max) setYear(scale().min);
    if (this.stops.length === 0) return this.glide();
    // Past the last card, the loop is skipped and the tour flies out to the end.
    const first = from !== undefined ? from : this.stops.findIndex((s) => s.year >= getYear());
    for (let i = first; i >= 0 && i < this.stops.length; i++) {
      const s = this.stops[i];
      this.heading = i;
      void this.hideStory();
      await this.leg(s.lon, s.lat, s.zoom ?? STOP_ZOOM, s.year, s.moment, s);
      if (!this.touring) return;
      if (this.takeJump()) {
        i = this.jumpTarget - 1;
        continue;
      }
      this.fillStory(s);
      this.showStory(true);
      this.seen++;
      track('tour_stop_view', { ...this.stopParams(s, i), has_image: !!s.image });
      await new Promise<void>((resolve) => {
        this.releaseStop = resolve;
        this.armTimer(STOP_MS);
        this.startCountdown(STOP_MS);
      });
      this.releaseStop = null;
      this.endCountdown();
      if (!this.touring) return;
      if (this.takeJump()) i = this.jumpTarget - 1;
    }
    // After the last stop, rise out to the whole globe and run on to the end.
    void this.hideStory();
    const [lon, lat] = this.ctx.globe.viewCentre();
    await this.leg(lon, lat, 1, scale().max, null, null);
    if (this.touring) track('tour_complete', { stops_seen: this.seen });
    this.stop('complete');
  }

  /**
   * A timeline without stops: drift steadily along the slider, holding the
   * light still, until the end or until stopped.
   */
  private glide(): void {
    const { fx, clock, getYear, setYear, scale } = this.ctx;
    clock.travelling = true;
    fx.setTravel(0.35);
    let pos = scale().toPos(getYear());
    let last = performance.now();
    const frame = (now: number) => {
      if (!this.touring) return;
      pos = Math.min(1, pos + (now - last) / GLIDE_MS);
      last = now;
      setYear(scale().toYear(pos));
      if (pos >= 1) {
        track('tour_complete', { stops_seen: 0 });
        return this.stop('complete');
      }
      this.glideFrame = requestAnimationFrame(frame);
    };
    this.glideFrame = requestAnimationFrame(frame);
  }

  /** `reason` is for analytics: anything else stopping the tour (the slider, a click) is an interruption. */
  stop(reason = 'interrupted'): void {
    if (!this.touring) return;
    track('tour_end', { reason, stops_seen: this.seen, year: Math.round(this.ctx.getYear()) });
    const { globe, fx, clock } = this.ctx;
    this.touring = false;
    this.held = false;
    cancelAnimationFrame(this.glideFrame);
    window.clearTimeout(this.stopTimer);
    this.releaseStop?.();
    globe.cancelFlight();
    this.flyer?.cancel();
    clock.travelling = false;
    this.endCountdown();
    clock.sunOverride = null;
    fx.setTravel(0);
    this.setPlayButton(false);
  }

  /** The card on screen, if any (its Share button). */
  get openStop(): TourStop | null {
    return this.shown && !$('story').hidden ? this.shown : null;
  }

  /** Every stop, in order: the quiz asks about them. */
  get allStops(): readonly TourStop[] {
    return this.stops;
  }

  /** Fly to a stop and its moment without opening its card (the quiz). */
  async travel(s: TourStop): Promise<void> {
    this.stop('quiz');
    void this.hideStory();
    await this.leg(s.lon, s.lat, s.zoom ?? STOP_ZOOM, s.year, s.moment, s);
  }

  /** Cut short a flight started by travel(), leaving the controls to the user. */
  cancelTravel(): void {
    const { globe, fx, clock } = this.ctx;
    globe.cancelFlight();
    this.flyer?.cancel();
    clock.travelling = false;
    clock.sunOverride = null;
    fx.setTravel(0);
  }

  /** Open one stop on its own. */
  async visit(index: number): Promise<void> {
    const s = this.stops[index];
    void this.hideStory();
    await this.leg(s.lon, s.lat, s.zoom ?? STOP_ZOOM, s.year, s.moment, s);
    this.fillStory(s);
    this.showStory(false);
  }

  /** Fade the card out, then hide it. */
  async hideStory(): Promise<void> {
    const story = $('story');
    if (story.hidden) return;
    story.classList.add('is-leaving');
    await new Promise((r) => setTimeout(r, 280));
    if (story.classList.contains('is-leaving')) {
      story.hidden = true;
      this.markActive(null);
    }
  }

  /**
   * Fly to a place and year in one arc. The years advance with the flight's
   * progress; the light holds still, then settles on `moment` as it lands.
   */
  private async leg(lon: number, lat: number, zoom: number, toYear: number, moment: Date | null, stop: TourStop | null = null) {
    const { globe, fx, clock, getYear, setYear, scale } = this.ctx;
    const fromYear = getYear();
    const [viewLon, viewLat] = globe.viewCentre();
    const degrees = (lonLatToVec3(viewLon, viewLat, 1).angleTo(lonLatToVec3(lon, lat, 1)) * 180) / Math.PI;
    // Years crossed are counted along the slider, so a leg across compressed
    // antiquity is not ten times longer than one across a crowded century.
    const sliderYears = Math.abs(scale().toPos(toYear) - scale().toPos(fromYear)) * 325;
    const duration = Math.min(
      LEG_MAX_MS,
      LEG_BASE_MS + degrees * LEG_MS_PER_DEGREE + sliderYears * LEG_MS_PER_YEAR
    );
    const sunAt = (t: Date): Vector3 => lonLatToVec3(...subsolarPoint(t), 1).normalize();
    const sunFrom = sunAt(clock.date);
    const sunTo = moment ? sunAt(moment) : sunFrom;
    const turn = new Quaternion().setFromUnitVectors(sunFrom, sunTo);
    const settle = new Quaternion();
    const fromPos = scale().toPos(fromYear);
    const toPos = scale().toPos(toYear);
    clock.travelling = true;
    const fly = (onProgress: (e: number) => void) =>
      this.flyer ? this.flyer.fly(stop, duration, onProgress) : globe.flyArc(lon, lat, zoom, duration, onProgress);
    await fly((e) => {
      // Move along the slider, not along raw years, so the counter's pace
      // follows the scale the user sees.
      setYear(scale().toYear(fromPos + (toPos - fromPos) * e));
      fx.setTravel(Math.sin(Math.PI * e));
      const s = Math.min(1, Math.max(0, (e - SUN_SETTLE_FROM) / (1 - SUN_SETTLE_FROM)));
      const eased = s * s * (3 - 2 * s);
      clock.sunOverride = sunFrom.clone().applyQuaternion(settle.identity().slerp(turn, eased));
    });
    setYear(toYear);
    clock.travelling = false;
    fx.setTravel(0);
    if (moment) clock.set(moment);
    clock.sunOverride = null;
  }

  /**
   * Keep the open card at least `ms` more (a scene playing on it): the
   * tour waits for the scene to finish before moving on.
   */
  holdAtLeast(ms: number): void {
    if (!this.touring || !this.releaseStop || this.held) return;
    const left = this.msLeft - (performance.now() - this.armedAt);
    if (ms <= left) return;
    this.armTimer(ms);
    this.startCountdown(ms);
  }

  /** The card's timer: it moves the tour on after `ms`. */
  private armTimer(ms: number): void {
    window.clearTimeout(this.stopTimer);
    this.msLeft = ms;
    this.armedAt = performance.now();
    this.stopTimer = window.setTimeout(() => this.releaseStop?.(), ms);
  }

  /** Leave a pause without restarting the timer (the tour is moving on anyway). */
  private unhold(): void {
    if (!this.held) return;
    this.held = false;
    this.setPlayButton(true);
  }

  private setPlayButton(on: boolean): void {
    for (const id of ['play', 'm-play']) $(id)?.setAttribute('aria-pressed', String(on));
    $('play-label').textContent = on ? t('Pause') : t('Play');
    const m = $('m-play-label');
    if (m) m.textContent = on ? t('Pause') : t('Play');
  }

  /** The open card's dot on the strip glows, so you can see where you are. */
  private markActive(s: TourStop | null): void {
    if (!s) this.onCard?.(null);
    const i = s ? this.stops.indexOf(s) : -1;
    [...$('event-ticks').children].forEach((el, k) => el.classList.toggle('is-active', k === i));
  }

  private fillStory(s: TourStop): void {
    this.shown = s;
    this.markActive(s);
    // Events without a freely licensed image show the text alone.
    $('story').classList.toggle('no-image', !s.image);
    $<HTMLImageElement>('story-img').src = s.image || '';
    $<HTMLImageElement>('story-img').alt = s.title;
    $('story-credit').hidden = !s.image;
    $('story-kind').textContent = s.kind;
    $('story-kind').classList.toggle('is-crash', !!s.alt);
    // The date and the place apart: phones drop the date (the corner shows it).
    const date = document.createElement('span');
    date.className = 'story-date';
    date.textContent = `${s.dateLabel ?? formatDate(s.moment)} · `;
    $('story-when').replaceChildren(date, s.place);
    $('story-title').textContent = s.title;
    $('story-text').textContent = s.story;
    const by = $('story-by');
    by.replaceChildren();
    by.hidden = !s.people?.length && !s.peopleLabel;
    if (s.people?.length) {
      by.append(`${s.peoplePrefix ?? t('By')} `);
      s.people.forEach((p, i) => {
        if (i) by.append(i === s.people!.length - 1 ? ` ${t('and')} ` : ', ');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'link-btn story-person';
        b.textContent = p.name;
        b.title = p.life;
        b.addEventListener('click', () => {
          track('story_person_click', { ...this.stopParams(s, this.stops.indexOf(s)), person: p.name });
          this.onPerson?.(p.id);
        });
        by.append(b);
      });
    } else if (s.peopleLabel) {
      by.textContent = t('By {names}', { names: s.peopleLabel });
    }
    const credit = $('story-credit');
    credit.replaceChildren();
    const link = document.createElement('a');
    link.href = s.credit.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `${s.credit.artist} · ${s.credit.license}`;
    link.addEventListener('click', () => track('image_credit_click', { stop_title: s.title, license: s.credit.license }));
    credit.append(link);
  }

  /** Full and red as the card opens, empty and clear when it is time to move on. */
  private startCountdown(ms: number): void {
    this.endCountdown();
    const host = $('story-countdown');
    host.hidden = false;
    this.countdown = host.firstElementChild!.animate(
      [
        { transform: 'scaleX(1)', opacity: 1 },
        { transform: 'scaleX(0)', opacity: 0 },
      ],
      { duration: ms, easing: 'linear', fill: 'forwards' }
    );
  }

  private endCountdown(): void {
    this.countdown?.cancel();
    this.countdown = null;
    $('story-countdown').hidden = true;
  }

  private showStory(fromTour: boolean): void {
    this.shownAt = performance.now();
    if (!fromTour) this.endCountdown();
    const story = $('story');
    // Every card offers Continue (on to the next card) and its X (close).
    $('story-next').hidden = false;
    story.classList.remove('is-leaving');
    story.hidden = false;
    this.onCard?.(this.shown);
  }
}

/** A card's English title: what scenes, moments and event pages are keyed by, whatever the page's language. */
export const englishTitle = (s: Pick<TourStop, 'title' | 'en'>): string => s.en ?? s.title;
/** A card's English text, title and story, for the matchers that read it (space flights, the Moon). */
export const englishText = (s: Pick<TourStop, 'title' | 'story' | 'en' | 'enStory'>): string => `${s.en ?? s.title} ${s.enStory ?? s.story}`;
