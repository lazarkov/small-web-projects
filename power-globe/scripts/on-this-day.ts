/**
 * "On this day": every event across all timelines that has a known day and
 * month, as one small file the home page reads - data/on-this-day.json.
 * Written into the build, and served by the dev server, from the same data
 * the timelines load, so it never goes stale.
 *
 * Each row: [month, day, year, title, timeline id, event slug, image or ""].
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { Plugin } from 'vite';

import { ALL_META, eventSlugs } from '../src/timelines/meta';

export type OnThisDayRow = [number, number, number, string, string, string, string];

interface Raw {
  year: number;
  title: string;
  image?: string | null;
  /** [month, day, hour] */
  when?: number[];
  /** Power of Nations: an ISO date. */
  date?: string;
  image?: string | null;
}

export function onThisDayRows(root: string): OnThisDayRow[] {
  const pub = (p: string) => JSON.parse(readFileSync(join(root, 'public', p), 'utf8'));
  const rows: OnThisDayRow[] = [];
  for (const m of ALL_META) {
    const events: Raw[] =
      m.id === 'power'
        ? pub('data/events.json')
        : m.id === 'science'
          ? pub('data/science/discoveries.json')
          : pub(`data/history/${m.id}.json`).events; // the Solar System's file is there too
    const slugs = eventSlugs(events);
    events.forEach((e, i) => {
      let md: [number, number] | null = null;
      if (e.when?.length) md = [e.when[0], e.when[1]];
      else if (e.date) {
        const d = new Date(e.date);
        md = [d.getUTCMonth() + 1, d.getUTCDate()];
      }
      if (md) rows.push([md[0], md[1], e.year, e.title, m.id, slugs[i], e.image ?? '']);
    });
  }
  return rows;
}

/** One picture per timeline for the home page's "Load more" cards: data/timeline-cards.json. */
export interface TimelineCard {
  id: string;
  image: string;
  alt: string;
  credit: string;
}

/**
 * Each timeline's picture: one of its own freely licensed event images. The
 * largest file is taken - usually a photograph or a painting, not a flag or
 * a diagram, which compress small.
 */
export function timelineCards(root: string): TimelineCard[] {
  const pub = (p: string) => JSON.parse(readFileSync(join(root, 'public', p), 'utf8'));
  const cards: TimelineCard[] = [];
  // No two cards with one picture (Sarajevo is in two timelines; so is John Cabot) - nor the home page's own three.
  // Pictures are told apart by their Commons page: two timelines may keep copies of one file.
  const used = new Set([
    'https://commons.wikimedia.org/wiki/File:Boston_Tea_Party_w.jpg',
    'https://commons.wikimedia.org/wiki/File:Into_the_Jaws_of_Death_23-0455M_edit.jpg',
    'https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg',
  ]);
  const source = (e: { image?: string | null; credit?: { url?: string } | null }) => e.credit?.url || e.image || '';
  for (const m of ALL_META) {
    const events: (Raw & { credit?: { artist: string; license: string; url?: string } | null })[] =
      m.id === 'power' ? pub('data/events.json') : m.id === 'science' ? pub('data/science/discoveries.json') : pub(`data/history/${m.id}.json`).events;
    let best: { e: (typeof events)[number]; size: number } | null = null;
    for (const e of events) {
      if (!e.image || used.has(source(e))) continue;
      const file = join(root, 'public', e.image);
      if (!existsSync(file)) continue;
      const size = statSync(file).size;
      if (!best || size > best.size) best = { e, size };
    }
    if (!best) continue;
    used.add(source(best.e));
    const c = best.e.credit;
    // "http://en.wikipedia.org/wiki/User:Name" -> "Name".
    const artist = c?.artist?.replace(/^https?:\/\/\S*?User:/, '').trim();
    cards.push({
      id: m.id,
      image: best.e.image!,
      alt: best.e.title,
      credit: c ? `${artist ? `${artist} · ` : ''}${c.license}` : '',
    });
  }
  return cards;
}

export function onThisDay(): Plugin {
  let root = '';
  let outDir = '';
  return {
    name: 'on-this-day',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (path.endsWith('/data/on-this-day.json')) {
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify(onThisDayRows(root)));
        }
        if (path.endsWith('/data/timeline-cards.json')) {
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify(timelineCards(root)));
        }
        next();
      });
    },
    closeBundle() {
      mkdirSync(join(outDir, 'data'), { recursive: true });
      writeFileSync(join(outDir, 'data', 'on-this-day.json'), JSON.stringify(onThisDayRows(root)));
      writeFileSync(join(outDir, 'data', 'timeline-cards.json'), JSON.stringify(timelineCards(root)));
    },
  };
}
