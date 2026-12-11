import { cachedJson } from '../cache';
import { t } from '../i18n';
import { formatYear, momentIn, piecewiseScale } from '../timescale';
import type { TourStop } from '../tour';

/** Data for the Science & Discovery timeline. */

/** public/data/science/people.json - the people behind the discoveries, by birth. */
export interface Discoverer {
  key: string;
  name: string;
  field: string;
  birth: number;
  /** Null while living. */
  death: number | null;
  lat: number | null;
  lon: number | null;
  qid: string | null;
  /** Indices into the discoveries. */
  works: number[];
}

export interface Discovery {
  year: number;
  field: string;
  lon: number;
  lat: number;
  title: string;
  place: string;
  story: string;
  when?: [number, number, number];
  /** Discoverer keys, or a label when they are unknown. */
  by?: string[];
  byLabel?: string;
  image: string;
  credit: { artist: string; license: string; url: string };
}

/** The present, for people still alive. */
export const NOW = 2025;

/**
 * Compressed antiquity: 3200 BC to AD 1500 takes about 40% of the slider,
 * leaving the crowded modern centuries room to breathe.
 */
export const scienceScale = () =>
  piecewiseScale([[-3200, 0], [-500, 0.15], [500, 0.26], [1500, 0.4], [1800, 0.6], [1900, 0.76], [NOW, 1]]);

export const loadPeople = (note?: (hit: boolean) => void) =>
  cachedJson<Discoverer[]>('science-discoverers', 'data/science/people.json', note);

export const loadDiscoveries = (note?: (hit: boolean) => void) =>
  cachedJson<Discovery[]>('science-discoveries', 'data/science/discoveries.json', note).catch(
    (): Discovery[] => []
  );

/** A discovery as a tour stop: its own moment where the day is known. */
export function discoveryStop(d: Discovery): TourStop {
  // Unknown day: local noon on the June solstice, so the place is in daylight.
  const [m, day, h] = d.when ?? [6, 21, (((12 - d.lon / 15) % 24) + 24) % 24];
  return {
    ...d,
    kind: d.field,
    moment: momentIn(d.year, m, day, h),
    dateLabel: d.when ? undefined : d.year < 1500 ? t('c. {year}', { year: formatYear(d.year) }) : formatYear(d.year),
  };
}
