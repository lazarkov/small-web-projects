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

      // ------------------------------------------------ each timeline's text
      const content = (m: TimelineMeta): { events: Ev[]; people: string; peopleNoun: string } => {
        if (m.id === 'power') return { events: pub('data/events.json'), people: '', peopleNoun: '' };
        if (m.id === 'solar') {
          // The planets as they are today: the facts people search for.
          const rows = Object.values(FACTS).map(
            (f) =>
              `<li><strong>${esc(f.name)}</strong> <span class="about-dim">${esc(f.kind)}</span> - ${esc(f.diameter)} across, ${esc(f.mass)}, ${esc(f.distance)} from the Sun; a day ${esc(f.day)}, a year ${esc(f.year)}; moons: ${esc(f.moons)}.</li>`
          );
          return { events: pub('data/history/solar.json').events, people: rows.join('\n'), peopleNoun: 'The planets today' };
        }
        if (m.id === 'science') {
          const events: Ev[] = pub('data/science/discoveries.json');
          const people: Person[] = pub('data/science/people.json');
          const byKey = new Map(people.map((p) => [p.key, p]));
          for (const e of events) {
            if (e.by?.length) e.byLabel = e.by.map((k) => byKey.get(k)?.name ?? k.replace(/_/g, ' ')).join(', ');
          }
          const rows = [...people]
            .sort((a, b) => a.birth - b.birth)
            .map((p) => {
              const life = `${fmtYear(p.birth)} – ${p.death == null ? 'living' : fmtYear(p.death)}`;
              const works = p.works.map((i) => events[i]?.title).filter(Boolean).join(', ');
              return `<li><strong>${esc(p.name)}</strong> <span class="about-dim">(${esc(life)}), ${esc(p.field.toLowerCase())}</span> - ${esc(works)}</li>`;
            });
          return { events, people: rows.join('\n'), peopleNoun: `The ${people.length} scientists and mathematicians` };
        }
        const data: { leaders: Leader[]; events: Ev[] } = pub(`data/history/${m.id}.json`);
        const rows = data.leaders.map(
          ([name, role, from, to]) =>
            `<li><strong>${esc(name)}</strong> <span class="about-dim">${esc(role)}, ${esc(fmtYear(from))} – ${to == null ? 'present' : esc(fmtYear(to))}</span></li>`
        );
        return { events: data.events, people: rows.join('\n'), peopleNoun: 'Rulers and leaders' };
      };

      const moreTimelines = (current: string | null): string => {
        const items = ALL_META.filter((m) => m.id !== current).map(
          (m) =>
            `<li><a href="${SEO[m.id].slug}/">${esc(m.title)}</a> <span class="about-dim">${esc(m.span)}</span> - ${esc(SEO[m.id].description)}</li>`
        );
        return `<nav class="about-more" aria-labelledby="about-more-title">
          <h2 id="about-more-title">${current ? 'More timelines' : 'All timelines'}</h2>
          <ul>${items.join('\n')}</ul>
          ${current ? '<p><a href="./">All timelines on the home page</a></p>' : ''}
        </nav>`;
      };

      const solarHowTo =
        '<p>Drag the slider through 4.6 billion years and the Solar System changes with it: the cloud collapses into a spinning disk, the planets grow and wander, the gas clears, Earth melts and gains its Moon, oceans and life. Press <strong>Play</strong> for a guided tour in which each moment is acted out - Theia striking Earth, Jupiter swallowing gas, Uranus knocked onto its side - or click a planet to fly to it and see its facts. Or press <strong>Quiz</strong> to test yourself.</p>';
      /** Where the timeline is shown: the Solar System is a stage of its own, the rest a globe. */
      const where = (m: TimelineMeta | null) => (m?.id === 'solar' ? 'in 3D' : 'on an interactive 3D globe');
      const howToFor = (m: TimelineMeta | null) => (m?.id === 'solar' ? solarHowTo : howTo);
      const faqFor = (m: TimelineMeta): { html: string; ld: object | null } => {
        if (m.id !== 'solar') return { html: '', ld: null };
        return {
          html: `<section aria-labelledby="about-faq-title"><h2 id="about-faq-title">Questions about the Solar System</h2><dl class="about-faq">${SOLAR_FAQ.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join('\n')}</dl></section>`,
          ld: {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: SOLAR_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        };
      };
      const howTo =
        '<p>Drag the year slider, or use the arrow keys, to travel through time; the borders, the sunlight and the cities change with the year. Press <strong>Play</strong> for a guided tour that flies to each event and tells its story, or click any mark under the slider to open one event. Or press <strong>Quiz</strong> to test yourself: ten questions, three lives, one 50:50 and one look at Wikipedia.</p>';

      // ------------------------------------------------------------- pages
      const pages: Page[] = [];
      pages.push({
        meta: null,
        url: `${site}/`,
        titleTag: SITE.titleTag,
        description: SITE.description,
        image: ogImage('home'),
        imageAlt: 'A realistic 3D globe with timelines of history',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            '@id': `${site}/#website`,
            name: SITE.name,
            url: `${site}/`,
            description: SITE.description,
            inLanguage: 'en',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: SITE.titleTag,
            url: `${site}/`,
            description: SITE.description,
            isPartOf: { '@id': `${site}/#website` },
            isAccessibleForFree: true,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: ALL_META.map((m, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: m.title,
                url: `${site}/${SEO[m.id].slug}/`,
              })),
            },
          },
        ],
        article: `<article class="about" aria-labelledby="about-title">
          <h1 id="about-title">Timelines <span class="about-span">interactive history on a 3D globe</span></h1>
          <p class="about-lede">${esc(SITE.intro)}</p>
          ${howTo}
          ${moreTimelines(null)}
        </article>`,
      });

      for (const m of ALL_META) {
        const seo = SEO[m.id];
        const url = `${site}/${seo.slug}/`;
        const { events, people, peopleNoun } = content(m);
        const first = Math.min(...events.map((e) => e.year));
        const slugs = eventSlugs(events);
        const eventHref = (i: number) => `${seo.slug}/${slugs[i]}/`;
        const items = events.map((e, i) => {
          const who = e.byLabel ? `<p class="about-dim">By ${esc(e.byLabel)}</p>` : '';
          const img = e.image
            ? `<img src="${esc(e.image)}" alt="${esc(`${e.title}, ${fmtYear(e.year)}`)}" loading="lazy" decoding="async" />`
            : '';
          return `<li>${img}<h3>${timeEl(e.year)} <a href="${eventHref(i)}">${esc(e.title)}</a></h3>
            <p class="about-dim">${esc(e.place)}${e.field ? ` · ${esc(e.field)}` : ''}</p>${who}<p>${esc(e.story)}</p></li>`;
        });
        pages.push({
          meta: m,
          url,
          titleTag: seo.titleTag,
          description: seo.description,
          image: ogImage(seo.slug),
          imageAlt: `${m.title} ${where(m)}`,
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: SITE.name, item: `${site}/` },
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
              inLanguage: 'en',
              isPartOf: { '@type': 'WebSite', '@id': `${site}/#website`, name: SITE.name, url: `${site}/` },
              about: { '@type': 'Thing', name: seo.about.name, sameAs: seo.about.wikipedia },
              image: ogImage(seo.slug),
              temporalCoverage: first < -9999 ? undefined : `${isoYear(first)}/2025`,
              isAccessibleForFree: true,
              dateModified: today,
              mainEntity: {
                '@type': 'ItemList',
                name: `${m.title}: ${events.length} key events`,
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
              <h2 id="about-events-title">${events.length} events in the ${esc(m.title.replace(/^History of /, 'history of '))} timeline</h2>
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
            .find((t) => t.length <= 65) ?? fit(`${e.title} (${when})`, 65);
          const description = fit(
            e.story.length >= 120 ? e.story : `${e.story} Part of the ${m.title} timeline ${where(m)}.`,
            160
          );
          const image = e.image ? `${site}/${e.image}` : ogImage(seo.slug);
          const prev = i > 0 ? `<a href="${eventHref(i - 1)}">← ${esc(fmtYear(events[i - 1].year))} ${esc(events[i - 1].title)}</a>` : '';
          const next = i < events.length - 1 ? `<a href="${eventHref(i + 1)}">${esc(fmtYear(events[i + 1].year))} ${esc(events[i + 1].title)} →</a>` : '';
          const wiki = e.article ? `https://en.wikipedia.org/wiki/${encodeURIComponent(e.article.replace(/ /g, '_'))}` : undefined;
          pages.push({
            meta: m,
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
                  { '@type': 'ListItem', position: 1, name: SITE.name, item: `${site}/` },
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
                inLanguage: 'en',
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
              <p class="about-dim about-crumbs"><a href="./">Timelines</a> › <a href="${seo.slug}/">${esc(m.title)}</a></p>
              <h1 id="about-title">${esc(e.title)} <span class="about-span">${esc(when)}</span></h1>
              <p class="about-dim">${esc(e.place)}${e.field ? ` · ${esc(e.field)}` : ''}</p>
              ${e.byLabel ? `<p class="about-dim">By ${esc(e.byLabel)}</p>` : ''}
              ${e.image ? `<img class="about-hero" src="${esc(e.image)}" alt="${esc(`${e.title}, ${when}`)}" decoding="async" />` : ''}
              <p class="about-lede">${esc(e.story)}</p>
              ${e.credit?.artist ? `<p class="about-dim">Image: ${esc(e.credit.artist)} · ${esc(e.credit.license)}</p>` : ''}
              <p>Part of the <a href="${seo.slug}/">${esc(m.title)}</a> timeline: ${esc(seo.description)}</p>
              <p class="about-pager">${prev}${prev && next ? ' · ' : ''}${next}</p>
              <section aria-labelledby="about-index-title">
                <h2 id="about-index-title">All ${events.length} events in ${esc(m.title)}</h2>
                <ol class="about-index">${index}</ol>
              </section>
              ${moreTimelines(m.id)}
            </article>`,
          });
        });
      }

      // ------------------------------------------------------------ write
      for (const p of pages) {
        const head = `<title>${esc(p.titleTag)}</title>
    <meta name="description" content="${esc(p.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${p.url}" />
    <meta property="og:type" content="${p.ogType ?? 'website'}" />
    <meta property="og:site_name" content="${SITE.name}" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:title" content="${esc(p.event ? p.titleTag : p.meta ? `${p.meta.title} · ${SITE.name}` : SITE.titleTag)}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:url" content="${p.url}" />
    <meta property="og:image" content="${p.image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(p.imageAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(p.event ? p.titleTag : p.meta ? `${p.meta.title} · ${SITE.name}` : SITE.titleTag)}" />
    <meta name="twitter:description" content="${esc(p.description)}" />
    <meta name="twitter:image" content="${p.image}" />
    <meta name="twitter:image:alt" content="${esc(p.imageAlt)}" />
    <!-- Without JavaScript the globe can't run; show the text instead. -->
    <noscript><style>html, body { height: auto !important; overflow: auto !important; } .info-overlay { display: block !important; position: static; max-height: none; } .loading { display: none !important; }</style></noscript>
    ${p.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n    ')}`;
        let html = template.replace(/<!-- seo:head[\s\S]*?<!-- \/seo:head -->/, head);
        html = html.replace(/\s*<!-- seo:article[^>]*-->/, `\n        ${p.article}`);
        if (p.meta) {
          const base = p.event ? '../../' : '../';
          html = html.replace('<!-- seo:base', `<base href="${base}" />\n    <!-- seo:base`);
          const event = p.event ? ` data-event="${p.event}"` : '';
          html = html.replace('<html lang="en"', `<html lang="en" data-timeline="${p.meta.id}"${event}`);
          // The loading screen names the timeline from the first paint, not after the script runs.
          html = html.replace('<h2 id="loading-title">Timelines</h2>', `<h2 id="loading-title">${esc(p.meta.title)}</h2>`);
        }
        html = html.replace(/\s*<!-- seo:base[^>]*-->/, '');
        if (html.includes('seo:')) throw new Error('seo-pages: a placeholder was left in the page');
        const dir = p.meta ? join(outDir, SEO[p.meta.id].slug, p.event ?? '') : outDir;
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
