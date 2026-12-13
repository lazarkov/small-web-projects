import { track } from './analytics';
import { isEnglish, LANG, LANGUAGES } from './i18n';

/**
 * The language picker beside Share: the same page in another language. In the
 * built site a language's pages live under /<lang>/ (English at the root); on
 * the dev server the language is ?lang=. The choice is remembered, and the
 * English home page sends a returning visitor to their language's.
 */
const KEY = 'timelines-lang';

/** This page's address in another language. */
function hrefFor(code: string): string {
  if (import.meta.env.DEV) {
    const url = new URL(location.href);
    if (code === 'en') url.searchParams.delete('lang');
    else url.searchParams.set('lang', code);
    return url.href;
  }
  const parts = location.pathname.split('/').filter(Boolean);
  if (!isEnglish && parts[0] === LANG) parts.shift();
  const path = [...(code === 'en' ? [] : [code]), ...parts].join('/');
  return `${location.origin}/${path}${path ? '/' : ''}${location.search}`;
}

/** A link to this page in each language (the choice is remembered). */
export function languageLinks(): HTMLAnchorElement[] {
  return LANGUAGES.map((l) => {
    const a = document.createElement('a');
    a.href = hrefFor(l.code);
    a.lang = l.tags[0];
    a.hreflang = l.tags[0];
    a.textContent = l.name;
    if (l.code === LANG) a.setAttribute('aria-current', 'true');
    a.addEventListener('click', () => {
      try {
        localStorage.setItem(KEY, l.code);
      } catch {
        /* private mode */
      }
      track('language_change', { from: LANG, to: l.code });
    });
    return a;
  });
}

export function setupLanguagePicker(): void {
  const btn = document.getElementById('lang-btn') as HTMLButtonElement | null;
  const menu = document.getElementById('lang-menu');
  if (!btn || !menu) return;
  btn.textContent = LANG === 'sh' ? 'SH' : LANG.toUpperCase();
  btn.setAttribute('aria-label', LANGUAGES.find((l) => l.code === LANG)!.name);
  for (const a of languageLinks()) {
    const li = document.createElement('li');
    li.append(a);
    menu.append(li);
  }
  const open = (on: boolean) => {
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    open(menu.hidden);
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !(e.target as Element).closest('.lang-pick')) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      open(false);
      btn.focus();
    }
  });
}

/** On the English home page: a visitor who chose another language before goes to its home page. */
export function redirectToChosenLanguage(): boolean {
  if (!isEnglish || import.meta.env.DEV || document.documentElement.dataset.timeline) return false;
  if (location.pathname !== '/' || location.search) return false;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    return false;
  }
  if (!saved || saved === 'en' || !LANGUAGES.some((l) => l.code === saved)) return false;
  location.replace(`/${saved}/`);
  return true;
}
