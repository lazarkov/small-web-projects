import type { Vector3 } from 'three';

import type { Globe } from './globe';
import { t } from './i18n';
import { formatDate, formatHours, formatTime, solarHours, subsolarPoint } from './sky';
import { toAstronomical } from './timescale';

/**
 * The time machine's clock. It runs in real time from the chosen moment.
 * While travelling it holds its day and hour and only the year moves, so the
 * light stays still; a caller can pin the light with `sunOverride` (the tour
 * does, to settle it on a stop's moment as it lands).
 */
export class Clock {
  date: Date;
  travelling = false;
  sunOverride: Vector3 | null = null;
  private last = performance.now();

  constructor(
    private readonly globe: Globe,
    private readonly el: { date: HTMLElement; time: HTMLElement; local: HTMLElement },
    year: number
  ) {
    // Today's date and time, in the starting year.
    this.date = new Date();
    this.setYear(year);
  }

  /** Same day and time, another (historical) year. */
  setYear(year: number): void {
    // Dates end some 270,000 years back; deep time (the Solar System) keeps today's.
    if (Math.abs(year) > 200_000) return;
    const d = new Date(this.date);
    d.setUTCFullYear(toAstronomical(year));
    this.date = d;
  }

  set(moment: Date): void {
    this.date = new Date(moment);
  }

  /** Advance, place the sun, and update the readout. Call once per frame. */
  tick(): void {
    const now = performance.now();
    if (!this.travelling) this.date = new Date(this.date.getTime() + (now - this.last));
    this.last = now;
    if (this.sunOverride) this.globe.setSunVector(this.sunOverride);
    else this.globe.setSun(...subsolarPoint(this.date));
    this.el.date.textContent = formatDate(this.date);
    this.el.time.textContent = formatTime(this.date);
    const [lon] = this.globe.viewCentre();
    this.el.local.textContent = t('local solar time at {lon}°{side}: {time}', {
      lon: Math.abs(lon).toFixed(0),
      side: lon < 0 ? t('W') : t('E'),
      time: formatHours(solarHours(this.date, lon)),
    });
  }
}
