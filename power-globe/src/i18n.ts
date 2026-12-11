/**
 * The site in other languages.
 *
 * Text is keyed by its English: `t('Continue')`, `t('In power in {year}', { year })`
 * - English needs no dictionary, and a string not yet translated falls back
 * to it. Each language's dictionaries are built by scripts/build-i18n.mjs from
 * i18n/<lang>/*.json into public/data/<lang>/:
 *
 *   ui.json     the interface's strings (and scene captions, panel notes...)
 *   meta.json   each timeline's title, summary and panels, merged over its metadata
 *   history/<id>.json, science/*.json, events.json ...  translated content,
 *               loaded in place of the English (see `localUrl`)
 *
 * The language comes from the page: built pages for a language live under
 * /<lang>/ with <html lang data-lang>; the dev server takes ?lang=.
 */

export interface Language {
  code: string;
  /** Its own name, as the picker shows it. */
  name: string;
  /** hreflang / BCP 47 tags the pages announce. */
  tags: string[];
}

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', tags: ['en'] },
  { code: 'es', name: 'Español', tags: ['es'] },
  { code: 'it', name: 'Italiano', tags: ['it'] },
  { code: 'de', name: 'Deutsch', tags: ['de'] },
  { code: 'ru', name: 'Русский', tags: ['ru'] },
  { code: 'uk', name: 'Українська', tags: ['uk'] },
  { code: 'hi', name: 'हिन्दी', tags: ['hi'] },
  { code: 'zh', name: '中文（简体）', tags: ['zh-Hans', 'zh-CN'] },
  // Serbo-Croatian in Latin script: one page for Serbian, Croatian and Bosnian readers.
  { code: 'sh', name: 'Srpskohrvatski', tags: ['sr-Latn', 'hr', 'bs'] },
  { code: 'ja', name: '日本語', tags: ['ja'] },
];

const CODES = new Set(LANGUAGES.map((l) => l.code));

function detect(): string {
  // Build scripts (scripts/seo-pages.ts) import modules that use t() in Node: English there.
  if (typeof document === 'undefined') return 'en';
  const fromPage = document.documentElement.dataset.lang;
  if (fromPage && CODES.has(fromPage)) return fromPage;
  const fromQuery = new URLSearchParams(location.search).get('lang');
  if (fromQuery && CODES.has(fromQuery)) return fromQuery;
  return 'en';
}

/** The page's language. */
// `let`: the build's page writer switches language (useLanguage) to write each language's pages.
export let LANG = detect();
export let isEnglish = LANG === 'en';
/** Where this language's pages live in the built site: '' for English, 'de/' for German. */
export let LANG_PATH = isEnglish ? '' : `${LANG}/`;

let dict: Record<string, string> = {};

/** For the build: write in another language from here on (its dictionary already loaded). */
export function useLanguage(code: string, dictionary: Record<string, string>): void {
  LANG = code;
  isEnglish = code === 'en';
  LANG_PATH = isEnglish ? '' : `${code}/`;
  dict = isEnglish ? {} : dictionary;
}

/** The text in the page's language (`{name}` placeholders filled from `vars`). */
export function t(english: string, vars?: Record<string, string | number>): string {
  let out = dict[english] ?? english;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  return out;
}

/** Whether a string has a translation (so a caller can choose another wording when not). */
export const translated = (english: string): boolean => isEnglish || english in dict;

/** Data files with a translation: loaded from the language's folder instead. */
const LOCAL_DATA = /^data\/(history\/|science\/|events\.json|timeline-cards\.json|on-this-day\.json)/;
export function localUrl(url: string): string {
  return !isEnglish && LOCAL_DATA.test(url) ? `data/${LANG}/${url.slice(5)}` : url;
}

/** Numbers as the language writes them (1,234 / 1.234 / 1 234). */
export const num = (n: number, digits = 0): string =>
  n.toLocaleString(isEnglish ? 'en-US' : LANGUAGES.find((l) => l.code === LANG)!.tags[0], { maximumFractionDigits: digits });

/** Merge a translation over an object in place: strings replace, objects and arrays recurse. */
function merge(target: Record<string, unknown> | unknown[], over: unknown): void {
  if (!over || typeof over !== 'object') return;
  for (const [k, v] of Object.entries(over)) {
    const cur = (target as Record<string, unknown>)[k];
    if (v == null) continue;
    if (typeof v === 'object' && cur && typeof cur === 'object') merge(cur as Record<string, unknown>, v);
    else if (typeof v === typeof cur || cur === undefined) (target as Record<string, unknown>)[k] = v;
  }
}

/** Static text in the page (index.html), and its labels: translated where the dictionary has them. */
export function translateDom(root: ParentNode): void {
  if (isEnglish) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (!parent || parent.closest('script, style, [data-no-i18n]')) continue;
    const raw = n.nodeValue ?? '';
    const key = raw.trim().replace(/\s+/g, ' ');
    if (key && dict[key]) n.nodeValue = raw.replace(raw.trim(), dict[key]);
  }
  for (const el of root.querySelectorAll<HTMLElement>('[aria-label], [title], [placeholder], [alt]')) {
    for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
      const v = el.getAttribute(attr);
      if (v && dict[v]) el.setAttribute(attr, dict[v]);
    }
  }
}

/**
 * Load the page's language before the app starts: the interface's strings,
 * and the timelines' translated metadata merged over the English.
 */
export async function loadLanguage(metas: { id: string }[][]): Promise<void> {
  document.documentElement.lang = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
  if (isEnglish) return;
  const get = (f: string) =>
    fetch(new URL(`data/${LANG}/${f}`, document.baseURI))
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  const [ui, meta] = await Promise.all([get('ui.json'), get('meta.json')]);
  dict = ui as Record<string, string>;
  const byId = meta as Record<string, unknown>;
  for (const list of metas) for (const m of list) if (byId[m.id]) merge(m as unknown as Record<string, unknown>, byId[m.id]);
  translateDom(document.body);
}
