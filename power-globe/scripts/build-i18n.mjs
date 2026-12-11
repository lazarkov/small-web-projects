#!/usr/bin/env node
// Builds each language's data from its translation (i18n/<lang>/, made from
// i18n/en/ - see scripts/i18n-extract.mjs) into public/data/<lang>/:
//
//   ui.json        the interface's dictionary { English: translation }, with
//                  the planets' facts added (so t(name), t(kind)... work)
//   meta.json      per timeline: title, summary, panels, SEO - merged over the
//                  English metadata at startup (src/i18n.ts)
//   history/<id>.json, history/solar.json, science/*.json, events.json
//                  the English data files with their text translated; each
//                  event keeps its English title as `en` (scenes match it,
//                  and event pages are named from it)
//
// A file not yet translated falls back to the English, so a language can be
// built while its translation is under way.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const I18N = join(ROOT, 'i18n');
const PUB = join(ROOT, 'public', 'data');
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const tryJson = (p, fallback) => {
  if (!existsSync(p)) return fallback;
  try {
    return json(p);
  } catch (e) {
    console.warn(`  i18n: ${p} is not valid JSON (${e.message}) - using English`);
    return fallback;
  }
};
const put = (p, v) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(v));
};
/** A translated string where there is one, else the English. */
const pick = (tr, en) => (typeof tr === 'string' && tr.trim() ? tr : en);

/** Events with their text translated and their English title kept. */
const events = (list, tr) =>
  list.map((e, i) => {
    const x = tr?.[i] ?? {};
    return { ...e, en: e.title, enStory: e.story, title: pick(x.title, e.title), place: pick(x.place, e.place), story: pick(x.story, e.story) };
  });

const langs = readdirSync(I18N).filter((d) => d !== 'en' && existsSync(join(I18N, d)) && readdirSync(join(I18N, d)).length);
for (const lang of langs) {
  const src = (f) => join(I18N, lang, f);
  const out = (f) => join(PUB, lang, f);
  let done = 0;
  let total = 0;
  const count = (has) => {
    total++;
    if (has) done++;
  };

  // The interface, and the planets' facts as dictionary entries.
  const ui = tryJson(src('ui.json'), {});
  const solarTr = tryJson(src('solar.json'), {});
  const solarEn = json(join(I18N, 'en', 'solar.json'));
  const dict = {};
  for (const [k, v] of Object.entries(ui)) if (typeof v === 'string' && v.trim() && v !== k) dict[k] = v;
  for (const [id, f] of Object.entries(solarEn.facts)) {
    for (const [k, v] of Object.entries(f)) {
      const t = solarTr.facts?.[id]?.[k];
      if (typeof t === 'string' && t.trim() && t !== v) dict[v] = t;
    }
  }
  put(out('ui.json'), dict);
  count(existsSync(src('ui.json')));

  // Timeline metadata.
  put(out('meta.json'), tryJson(src('meta.json'), {}));
  count(existsSync(src('meta.json')));

  // History timelines (and the Solar System, whose data is a history file too).
  for (const f of readdirSync(join(PUB, 'history')).filter((n) => n.endsWith('.json'))) {
    const id = f.replace(/\.json$/, '');
    const en = json(join(PUB, 'history', f));
    const tr = id === 'solar' ? solarTr : tryJson(src(`history/${f}`), null);
    count(!!tr);
    put(out(`history/${f}`), {
      ...en,
      leaders: (en.leaders ?? []).map((l, i) => {
        const x = tr?.leaders?.[i];
        return [pick(x?.[0], l[0]), pick(x?.[1], l[1]), ...l.slice(2)];
      }),
      events: events(en.events, tr?.events),
    });
  }

  // Science, and the Power of Nations events.
  const sci = tryJson(src('science.json'), null);
  count(!!sci);
  put(
    out('science/discoveries.json'),
    json(join(PUB, 'science', 'discoveries.json')).map((e, i) => {
      const x = sci?.discoveries?.[i] ?? {};
      return { ...e, en: e.title, enStory: e.story, title: pick(x.title, e.title), byLabel: e.byLabel && pick(x.byLabel, e.byLabel), place: pick(x.place, e.place), story: pick(x.story, e.story) };
    })
  );
  put(out('science/people.json'), json(join(PUB, 'science', 'people.json')).map((p, i) => ({ ...p, name: pick(sci?.people?.[i]?.name, p.name) })));
  const power = tryJson(src('power.json'), null);
  count(!!power);
  put(out('events.json'), events(json(join(PUB, 'events.json')), power?.events));

  console.log(`  i18n ${lang}: ${done} of ${total} parts translated, ${Object.keys(dict).length} interface strings`);
}
