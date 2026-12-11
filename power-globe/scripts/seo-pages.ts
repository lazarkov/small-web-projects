/**
 * Vite build plugin: makes every timeline a page search engines can index.
 *
 * The app draws its timelines on a WebGL canvas, which no crawler can read,
 * and the dev server has a single page. At build time this writes:
 *
 *   dist/index.html             the home page: every timeline, linked
 *   dist/<slug>/<event>/index.html  one page per event - its own title, story,
 *                               image as the social card - opening the
 *                               timeline at that event's card
 *   dist/<slug>/index.html      one page per timeline, with its own title,
 *                               description, canonical URL, social card and
 *                               structured data, and its full text - every
 *                               event with its year, place and story, and the
 *                               people in it - inside the info layer
 *   dist/sitemap.xml, dist/robots.txt
 *
 * Each timeline page is the same app: <html data-timeline> tells it which
 * timeline to open, and <base href="../"> keeps the shared assets and data
 * where they are. The text is real content in the DOM, shown in the info
 * layer and read by screen readers - not hidden keyword stuffing.
 *
 * SITE_URL overrides the public address (https://www.timelines.my) used in
 * canonical links and the sitemap.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { Plugin } from 'vite';

import { ALL_META, eventSlugs, SEO, SITE, type TimelineMeta } from '../src/timelines/meta';
import { formatYear } from '../src/timescale';
import { FACTS, SOLAR_FAQ } from '../src/solar/facts';
import { LANGUAGES, t, useLanguage } from '../src/i18n';

/** The production address: timelines.my redirects here, so canonical links must use it. */
const DEFAULT_SITE = 'https://www.timelines.my';

interface Credit {
  artist: string;
  license: string;
  url: string;
}
interface Ev {
  year: number;
  title: string;
  place: string;
  story: string;
  image?: string | null;
  credit?: Credit | null;
  by?: string[];
  byLabel?: string;
  field?: string;
  /** English Wikipedia article (history timelines). */
  article?: string;
  lon: number;
  lat: number;
}
interface Person {
  key: string;
  name: string;
  field: string;
  birth: number;
  death: number | null;
  works: number[];
}
type Leader = [string, string, number, number | null];

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** "300 BC", "AD 628", "1610", "4.5 billion years ago" - as the app writes years. */
const fmtYear = formatYear;
/** ISO 8601 year for structured data: 1 BC is 0000, 500 BC is -0499. */
const isoYear = (y: number): string => {
  const a = y < 0 ? y + 1 : y;
  return a < 0 ? `-${String(-a).padStart(4, '0')}` : String(a).padStart(4, '0');
};

/** A year in the page's text: a <time> where ISO 8601 can say it, plain text in deep time. */
const timeEl = (y: number): string =>
  y < -9999 ? `<span>${esc(fmtYear(y))}</span>` : `<time datetime="${isoYear(y)}">${esc(fmtYear(y))}</time>`;

interface Page {
  meta: TimelineMeta | null;
  /** Its language, and what it is in any language (hreflang pairs the versions). */
  lang: string;
  key: string;
  /** An event page: its slug under the timeline's. */
  event?: string;
  ogType?: 'website' | 'article';
  url: string;
  titleTag: string;
  description: string;
  image: string;
  imageAlt: string;
  jsonLd: object[];
  article: string;
}

export function seoPages(): Plugin {
  let root = '';
  let outDir = '';
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      // SITE_URL overrides. Previews use the production address too, so a
      // preview copy points search engines back at the real page.
      const site = (process.env.SITE_URL || DEFAULT_SITE).replace(/\/+$/, '');
      const today = new Date().toISOString().slice(0, 10);
      const pub = (p: string) => JSON.parse(readFileSync(join(root, 'public', p), 'utf8'));
      const template = readFileSync(join(outDir, 'index.html'), 'utf8');
      const ogImage = (slug: string): string =>
        existsSync(join(root, 'public', 'og', `${slug}.jpg`)) ? `${site}/og/${slug}.jpg` : `${site}/og/home.jpg`;

      const pages: Page[] = [];
      const i18nDir = join(root, 'i18n');
      for (const L of LANGUAGES) {
        const en = L.code === 'en';
        const dictFile = join(root, 'public', 'data', L.code, 'ui.json');
        if (!en && !existsSync(dictFile)) continue;
        // Years, numbers and the page's phrases in this language from here on.
        useLanguage(L.code, en ? {} : JSON.parse(readFileSync(dictFile, 'utf8')));
        const lp = en ? '' : `${L.code}/`;
        const tag = L.tags[0];
        /** A data file: the language's translated copy where there is one. */
        const dataPub = (p: string) => pub(en || !existsSync(join(root, 'public', p.replace(/^data\//, `data/${L.code}/`))) ? p : p.replace(/^data\//, `data/${L.code}/`));
        const metaTr: Record<string, { title?: string; summary?: string; span?: string; seo?: Partial<{ titleTag: string; description: string; intro: string }> }> =
          en ? {} : JSON.parse(readFileSync(join(root, 'public', 'data', L.code, 'meta.json'), 'utf8'));
        const nonEmpty = <T extends object>(o: T | undefined): Partial<T> => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => typeof v === 'string' && v.trim())) as Partial<T>;
        const loc = (m: TimelineMeta): TimelineMeta => ({ ...m, ...nonEmpty({ title: metaTr[m.id]?.title, summary: metaTr[m.id]?.summary, span: metaTr[m.id]?.span }) });
        const seoOf = (id: string) => ({ ...SEO[id], ...nonEmpty(metaTr[id]?.seo) });
        const siteText = { ...SITE, ...nonEmpty((metaTr as Record<string, { titleTag?: string; description?: string; intro?: string }>).site) };
        const faqList: { q: string; a: string }[] = (() => {
          if (en) return SOLAR_FAQ;
          const f = join(i18nDir, L.code, 'solar.json');
          try {
            const tr = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).faq : null;
            return Array.isArray(tr) && tr.length === SOLAR_FAQ.length ? tr : SOLAR_FAQ;
          } catch {
            return SOLAR_FAQ;
          }
        })();

        // ------------------------------------------------ each timeline's text
        const content = (m: TimelineMeta): { events: Ev[]; people: string; peopleNoun: string } => {
          if (m.id === 'power') return { events: dataPub('data/events.json'), people: '', peopleNoun: '' };
          if (m.id === 'solar') {
            // The planets as they are today: the facts people search for.
            const rows = Object.values(FACTS).map(
              (f) =>
                `<li><strong>${esc(t(f.name))}</strong> <span class="about-dim">${esc(t(f.kind))}</span> - ${esc(
                  t('{diameter} across, {mass}, {distance} from the Sun; a day {day}, a year {year}; moons: {moons}.', {
                    diameter: t(f.diameter), mass: t(f.mass), distance: t(f.distance), day: t(f.day), year: t(f.year), moons: t(f.moons),
                  })
                )}</li>`
            );
            return { events: dataPub('data/history/solar.json').events, people: rows.join('\n'), peopleNoun: t('The planets today') };
          }
          if (m.id === 'science') {
            const events: Ev[] = dataPub('data/science/discoveries.json');
            const people: Person[] = dataPub('data/science/people.json');
            const byKey = new Map(people.map((p) => [p.key, p]));
            for (const e of events) {
              if (e.by?.length) e.byLabel = e.by.map((k) => byKey.get(k)?.name ?? k.replace(/_/g, ' ')).join(', ');
            }
            const rows = [...people]
              .sort((a, b) => a.birth - b.birth)
              .map((p) => {
                const life = `${fmtYear(p.birth)} – ${p.death == null ? t('living') : fmtYear(p.death)}`;
                const works = p.works.map((i) => events[i]?.title).filter(Boolean).join(', ');
                return `<li><strong>${esc(p.name)}</strong> <span class="about-dim">(${esc(life)}), ${esc(t(p.field).toLowerCase())}</span> - ${esc(works)}</li>`;
              });
            return { events, people: rows.join('\n'), peopleNoun: t('The {n} scientists and mathematicians', { n: people.length }) };
          }
          const data: { leaders: Leader[]; events: Ev[] } = dataPub(`data/history/${m.id}.json`);
          const rows = data.leaders.map(
            ([name, role, from, to]) =>
              `<li><strong>${esc(name)}</strong> <span class="about-dim">${esc(role)}, ${esc(fmtYear(from))} – ${to == null ? t('present') : esc(fmtYear(to))}</span></li>`
          );
          return { events: data.events, people: rows.join('\n'), peopleNoun: t('Rulers and leaders') };
        };

        const moreTimelines = (current: string | null): string => {
          const items = ALL_META.filter((m) => m.id !== current).map(
            (m0) => {
              const m = loc(m0);
              return `<li><a href="${lp}${SEO[m.id].slug}/">${esc(m.title)}</a> <span class="about-dim">${esc(m.span)}</span> - ${esc(seoOf(m.id).description)}</li>`;
            }
          );
          return `<nav class="about-more" aria-labelledby="about-more-title">
          <h2 id="about-more-title">${current ? t('More timelines') : t('All timelines')}</h2>
          <ul>${items.join('\n')}</ul>
          ${current ? `<p><a href="./${lp}">${t('All timelines on the home page')}</a></p>` : ''}
        </nav>`;
        };

        const solarHowTo = t(
          '<p>Drag the slider through 4.6 billion years and the Solar System changes with it: the cloud collapses into a spinning disk, the planets grow and wander, the gas clears, Earth melts and gains its Moon, oceans and life. Press <strong>Play</strong> for a guided tour in which each moment is acted out - Theia striking Earth, Jupiter swallowing gas, Uranus knocked onto its side - or click a planet to fly to it and see its facts. Or press <strong>Quiz</strong> to test yourself.</p>'
        );
        const howTo = t(
          '<p>Drag the year slider, or use the arrow keys, to travel through time; the borders, the sunlight and the cities change with the year. Press <strong>Play</strong> for a guided tour that flies to each event and tells its story, or click any mark under the slider to open one event. Or press <strong>Quiz</strong> to test yourself: ten questions, three lives, one 50:50 and one look at Wikipedia.</p>'
        );
        /** Where the timeline is shown: the Solar System is a stage of its own, the rest a globe. */
        const where = (m: TimelineMeta | null) => (m?.id === 'solar' ? t('in 3D') : t('on an interactive 3D globe'));
        const howToFor = (m: TimelineMeta | null) => (m?.id === 'solar' ? solarHowTo : howTo);
        const faqFor = (m: TimelineMeta): { html: string; ld: object | null } => {
          if (m.id !== 'solar') return { html: '', ld: null };
          return {
            html: `<section aria-labelledby="about-faq-title"><h2 id="about-faq-title">${t('Questions about the Solar System')}</h2><dl class="about-faq">${faqList.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join('\n')}</dl></section>`,
            ld: {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              inLanguage: tag,
              mainEntity: faqList.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
            },
          };
        };

        // ------------------------------------------------------------- pages
        const home = `${site}/${lp}`;
        pages.push({
          meta: null,
          lang: L.code,
          key: 'home',
          url: home,
          titleTag: siteText.titleTag,
          description: siteText.description,
          image: ogImage('home'),
          imageAlt: t('A realistic 3D globe with timelines of history'),
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              '@id': `${site}/#website`,
              name: SITE.name,
              url: `${site}/`,
              description: siteText.description,
              inLanguage: tag,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: siteText.titleTag,
              url: home,
              description: siteText.description,
              inLanguage: tag,
              isPartOf: { '@id': `${site}/#website` },
              isAccessibleForFree: true,
              mainEntity: {
                '@type': 'ItemList',
                itemListElement: ALL_META.map((m, i) => ({
                  '@type': 'ListItem',
                  position: i + 1,
                  name: loc(m).title,
                  url: `${home}${SEO[m.id].slug}/`,
                })),
              },
            },
          ],
          article: `<article class="about" aria-labelledby="about-title">
          <h1 id="about-title">Timelines <span class="about-span">${t('interactive history on a 3D globe')}</span></h1>
          <p class="about-lede">${esc(siteText.intro)}</p>
          ${howTo}
          ${moreTimelines(null)}
        </article>`,
        });

        for (const m0 of ALL_META) {
          const m = loc(m0);
          const seo = seoOf(m.id);
          const url = `${home}${seo.slug}/`;
          const { events, people, peopleNoun } = content(m);
          const first = Math.min(...events.map((e) => e.year));
          // Event pages are named from the English titles, the same in every language.
          const slugs = eventSlugs(events.map((e) => ({ ...e, title: (e as Ev & { en?: string }).en ?? e.title })));
          const eventHref = (i: number) => `${lp}${seo.slug}/${slugs[i]}/`;
          const items = events.map((e, i) => {
            const who = e.byLabel ? `<p class="about-dim">${esc(t('By {who}', { who: e.byLabel }))}</p>` : '';
            const img = e.image
              ? `<img src="${esc(e.image)}" alt="${esc(`${e.title}, ${fmtYear(e.year)}`)}" loading="lazy" decoding="async" />`
              : '';
            return `<li>${img}<h3>${timeEl(e.year)} <a href="${eventHref(i)}">${esc(e.title)}</a></h3>
            <p class="about-dim">${esc(e.place)}${e.field ? ` · ${esc(t(e.field))}` : ''}</p>${who}<p>${esc(e.story)}</p></li>`;
          });
          const titleInSentence = en ? m.title.replace(/^History of /, 'history of ') : m.title;
          pages.push({
            meta: m,
            lang: L.code,
            key: m.id,
            url,
            titleTag: seo.titleTag,
            description: seo.description,
            image: ogImage(SEO[m.id].slug),
            imageAlt: `${m.title} ${where(m)}`,
            jsonLd: [
              {
                '@context': 'https://schema.org',
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: SITE.name, item: home },
                  { '@type': 'ListItem', position: 2, name: m.title, item: url },
                ],
              },
              {
                '@context': 'https://schema.org',
                '@type': 'WebPage',
                '@id': url,
                url,
                name: seo.titleTag,
                headline: m.title,
                description: seo.description,
                inLanguage: tag,
                isPartOf: { '@type': 'WebSite', '@id': `${site}/#website`, name: SITE.name, url: `${site}/` },
                about: { '@type': 'Thing', name: SEO[m.id].about.name, sameAs: SEO[m.id].about.wikipedia },
                image: ogImage(SEO[m.id].slug),
                temporalCoverage: first < -9999 ? undefined : `${isoYear(first)}/2025`,
                isAccessibleForFree: true,
                dateModified: today,
                mainEntity: {
                  '@type': 'ItemList',
                  name: t('{title}: {n} key events', { title: m.title, n: events.length }),
                  numberOfItems: events.length,
                  itemListElement: events.map((e, i) => ({
                    '@type': 'ListItem',
                    position: i + 1,
                    name: `${fmtYear(e.year)}: ${e.title}`,
                    description: e.story,
                  })),
                },
              },
            ],
            article: `<article class="about" aria-labelledby="about-title">
            <h1 id="about-title">${esc(m.title)} <span class="about-span">${esc(m.span)}</span></h1>
            <p class="about-lede">${esc(seo.intro)}</p>
            ${howToFor(m)}
            <section aria-labelledby="about-events-title">
              <h2 id="about-events-title">${esc(t('{n} events in the {title} timeline', { n: events.length, title: titleInSentence }))}</h2>
              <ol class="about-events">${items.join('\n')}</ol>
            </section>
            ${people ? `<section aria-labelledby="about-people-title"><h2 id="about-people-title">${esc(peopleNoun)}</h2><ul class="about-people">${people}</ul></section>` : ''}
            ${faqFor(m).html}
            ${moreTimelines(m.id)}
          </article>`,
          });
          const faq = faqFor(m).ld;
          if (faq) pages[pages.length - 1].jsonLd.push(faq);

          // ------------------------------------------- a page per event
          const index = events
            .map((e, i) => `<li><a href="${eventHref(i)}">${timeEl(e.year)} ${esc(e.title)}</a></li>`)
            .join('\n');
          events.forEach((e, i) => {
            const eventPage = `${url}${slugs[i]}/`;
            const when = fmtYear(e.year);
            const fit = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
            const titleTag = [`${e.title} (${when}) · ${m.title}`, `${e.title} (${when}) · Timelines`, `${e.title} (${when})`]
              .find((x) => x.length <= 65) ?? fit(`${e.title} (${when})`, 65);
            const description = fit(
              e.story.length >= 120 ? e.story : `${e.story} ${t('Part of the {title} timeline {where}.', { title: m.title, where: where(m) })}`,
              160
            );
            const image = e.image ? `${site}/${e.image}` : ogImage(SEO[m.id].slug);
            const prev = i > 0 ? `<a href="${eventHref(i - 1)}">← ${esc(fmtYear(events[i - 1].year))} ${esc(events[i - 1].title)}</a>` : '';
            const next = i < events.length - 1 ? `<a href="${eventHref(i + 1)}">${esc(fmtYear(events[i + 1].year))} ${esc(events[i + 1].title)} →</a>` : '';
            const wiki = e.article ? `https://en.wikipedia.org/wiki/${encodeURIComponent(e.article.replace(/ /g, '_'))}` : undefined;
            pages.push({
              meta: m,
              lang: L.code,
              key: `${m.id}/${slugs[i]}`,
              event: slugs[i],
              ogType: 'article',
              url: eventPage,
              titleTag,
              description,
              image,
              imageAlt: `${e.title}, ${when}`,
              jsonLd: [
                {
                  '@context': 'https://schema.org',
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: SITE.name, item: home },
                    { '@type': 'ListItem', position: 2, name: m.title, item: url },
                    { '@type': 'ListItem', position: 3, name: e.title, item: eventPage },
                  ],
                },
                {
                  '@context': 'https://schema.org',
                  '@type': 'WebPage',
                  '@id': eventPage,
                  url: eventPage,
                  name: titleTag,
                  headline: e.title,
                  description,
                  inLanguage: tag,
                  isPartOf: { '@type': 'WebPage', '@id': url, name: m.title, url },
                  about: { '@type': 'Thing', name: e.title, ...(wiki ? { sameAs: wiki } : {}) },
                  image,
                  temporalCoverage: e.year < -9999 ? undefined : isoYear(e.year),
                  spatialCoverage: { '@type': 'Place', name: e.place, geo: { '@type': 'GeoCoordinates', latitude: e.lat, longitude: e.lon } },
                  isAccessibleForFree: true,
                  dateModified: today,
                },
              ],
              article: `<article class="about" aria-labelledby="about-title">
              <p class="about-dim about-crumbs"><a href="./${lp}">Timelines</a> › <a href="${lp}${seo.slug}/">${esc(m.title)}</a></p>
              <h1 id="about-title">${esc(e.title)} <span class="about-span">${esc(when)}</span></h1>
              <p class="about-dim">${esc(e.place)}${e.field ? ` · ${esc(t(e.field))}` : ''}</p>
              ${e.byLabel ? `<p class="about-dim">${esc(t('By {who}', { who: e.byLabel }))}</p>` : ''}
              ${e.image ? `<img class="about-hero" src="${esc(e.image)}" alt="${esc(`${e.title}, ${when}`)}" decoding="async" />` : ''}
              <p class="about-lede">${esc(e.story)}</p>
              ${e.credit?.artist ? `<p class="about-dim">${esc(t('Image: {credit}', { credit: `${e.credit.artist} · ${e.credit.license}` }))}</p>` : ''}
              <p>${t('Part of the {link} timeline: {description}', { link: `<a href="${lp}${seo.slug}/">${esc(m.title)}</a>`, description: esc(seo.description) })}</p>
              <p class="about-pager">${prev}${prev && next ? ' · ' : ''}${next}</p>
              <section aria-labelledby="about-index-title">
                <h2 id="about-index-title">${esc(t('All {n} events in {title}', { n: events.length, title: m.title }))}</h2>
                <ol class="about-index">${index}</ol>
              </section>
              ${moreTimelines(m.id)}
            </article>`,
            });
          });
        }
      }
      useLanguage('en', {});

      // ------------------------------------------------------------ write
      /** Each page's versions in every language, for hreflang. */
      const versions = new Map<string, Page[]>();
      for (const p of pages) versions.set(p.key, [...(versions.get(p.key) ?? []), p]);
      const LOCALE: Record<string, string> = { en: 'en_US', es: 'es_ES', it: 'it_IT', de: 'de_DE', ru: 'ru_RU', uk: 'uk_UA', hi: 'hi_IN', zh: 'zh_CN', sh: 'sr_RS', ja: 'ja_JP' };
      for (const p of pages) {
        const L = LANGUAGES.find((l) => l.code === p.lang)!;
        const alternates = (versions.get(p.key) ?? [])
          .flatMap((v) => LANGUAGES.find((l) => l.code === v.lang)!.tags.map((tg) => `<link rel="alternate" hreflang="${tg}" href="${v.url}" />`))
          .concat((versions.get(p.key) ?? []).filter((v) => v.lang === 'en').map((v) => `<link rel="alternate" hreflang="x-default" href="${v.url}" />`))
          .join('\n    ');
        const head = `<title>${esc(p.titleTag)}</title>
    <meta name="description" content="${esc(p.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${p.url}" />
    ${alternates}
    <meta property="og:type" content="${p.ogType ?? 'website'}" />
    <meta property="og:site_name" content="${SITE.name}" />
    <meta property="og:locale" content="${LOCALE[p.lang] ?? 'en_US'}" />
    <meta property="og:title" content="${esc(p.event ? p.titleTag : p.meta ? `${p.meta.title} · ${SITE.name}` : p.titleTag)}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:url" content="${p.url}" />
    <meta property="og:image" content="${p.image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(p.imageAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(p.event ? p.titleTag : p.meta ? `${p.meta.title} · ${SITE.name}` : p.titleTag)}" />
    <meta name="twitter:description" content="${esc(p.description)}" />
    <meta name="twitter:image" content="${p.image}" />
    <meta name="twitter:image:alt" content="${esc(p.imageAlt)}" />
    <!-- Without JavaScript the globe can't run; show the text instead. -->
    <noscript><style>html, body { height: auto !important; overflow: auto !important; } .info-overlay { display: block !important; position: static; max-height: none; } .loading { display: none !important; }</style></noscript>
    ${p.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n    ')}`;
        let html = template.replace(/<!-- seo:head[\s\S]*?<!-- \/seo:head -->/, head);
        html = html.replace(/\s*<!-- seo:article[^>]*-->/, `\n        ${p.article}`);
        // The page's language: <html lang data-lang>, which the app reads.
        html = html.replace('<html lang="en"', `<html lang="${L.tags[0]}"${p.lang === 'en' ? '' : ` data-lang="${p.lang}"`}`);
        const depth = (p.lang === 'en' ? 0 : 1) + (p.meta ? 1 : 0) + (p.event ? 1 : 0);
        if (depth) html = html.replace('<!-- seo:base', `<base href="${'../'.repeat(depth)}" />\n    <!-- seo:base`);
        if (p.meta) {
          const event = p.event ? ` data-event="${p.event}"` : '';
          html = html.replace(/<html lang="([^"]+)"/, `<html lang="$1" data-timeline="${p.meta.id}"${event}`);
          // The loading screen names the timeline from the first paint, not after the script runs.
          html = html.replace('<h2 id="loading-title">Timelines</h2>', `<h2 id="loading-title">${esc(p.meta.title)}</h2>`);
        }
        html = html.replace(/\s*<!-- seo:base[^>]*-->/, '');
        if (html.includes('seo:')) throw new Error('seo-pages: a placeholder was left in the page');
        const dir = join(outDir, p.lang === 'en' ? '' : p.lang, p.meta ? SEO[p.meta.id].slug : '', p.event ?? '');
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), html);
      }

      const urls = pages.map(
        (p) => `  <url>\n    <loc>${p.url}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`
      );
      writeFileSync(
        join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
      );
      writeFileSync(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
      console.log(`  seo-pages: ${pages.length} pages for ${site}`);
    },
  };
}
