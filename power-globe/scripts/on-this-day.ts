/**
 * "On this day": every event across all timelines that has a known day and
 * month, as one small file the home page reads - data/on-this-day.json.
 * Written into the build, and served by the dev server, from the same data
 * the timelines load, so it never goes stale.
 *
 * Each row: [month, day, year, title, timeline id, event slug, image or ""].
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
        if (!req.url?.split('?')[0].endsWith('/data/on-this-day.json')) return next();
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(onThisDayRows(root)));
      });
    },
    closeBundle() {
      mkdirSync(join(outDir, 'data'), { recursive: true });
      writeFileSync(join(outDir, 'data', 'on-this-day.json'), JSON.stringify(onThisDayRows(root)));
    },
  };
}
