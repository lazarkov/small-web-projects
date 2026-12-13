import { track } from './analytics';
import { LANG, LANGUAGES, t } from './i18n';
import { languageLinks } from './lang-picker';
import { QUALITIES, QUALITY, QUALITY_AUTO, setQuality, type Quality } from './quality';

/**
 * Settings, behind the gear in the top bar: graphics quality, language,
 * night mode (Tokyo), how the timeline works, and the quiz. The old buttons
 * stay in the page, hidden, and the menu presses them - so every shortcut
 * and listener keeps working.
 */

const GEAR = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export function setupSettings(): void {
  const anchor = document.getElementById('share');
  if (!anchor) return;
  const wrap = el('div', 'settings');
  const btn = el('button', 'info-btn settings-btn');
  btn.type = 'button';
  btn.id = 'settings-btn';
  btn.innerHTML = GEAR;
  btn.setAttribute('aria-label', t('Settings'));
  btn.title = t('Settings');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'settings-menu');
  btn.dataset.noI18n = '';

  const menu = el('div', 'settings-menu');
  menu.id = 'settings-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', t('Settings'));
  menu.hidden = true;
  menu.dataset.noI18n = '';
  menu.append(el('h2', 'settings-title', t('Settings')));

  // ------------------------------------------------ graphics
  const gfx = el('div', 'settings-row settings-gfx');
  const gfxLabel = el('span', 'settings-label', t('Graphics'));
  gfxLabel.id = 'settings-gfx-label';
  const seg = el('div', 'settings-seg');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-labelledby', gfxLabel.id);
  const NAMES: Record<Quality, string> = { low: t('Low'), mid: t('Medium'), high: t('High') };
  for (const q of QUALITIES) {
    const b = el('button', 'settings-opt', NAMES[q]);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(q === QUALITY));
    b.addEventListener('click', () => {
      if (q === QUALITY) return;
      track('quality_change', { from: QUALITY, to: q, auto: QUALITY_AUTO });
      for (const o of seg.children) o.setAttribute('aria-checked', String(o === b));
      note.textContent = t('Redrawing…');
      // Let the press show, then rebuild the views.
      setTimeout(() => setQuality(q), 120);
    });
    seg.append(b);
  }
  const note = el('span', 'settings-note', QUALITY_AUTO ? t('Picked for this device') : t('Lower is faster, higher is sharper'));
  gfx.append(gfxLabel, seg, note);
  menu.append(gfx);

  // ------------------------------------------------ language
  const lang = el('label', 'settings-row settings-lang');
  lang.append(el('span', 'settings-label', t('Language')));
  const select = el('select', 'settings-select');
  const links = languageLinks();
  LANGUAGES.forEach((l, i) => {
    const o = el('option', undefined, l.name);
    o.value = String(i);
    o.lang = l.tags[0];
    if (l.code === LANG) o.selected = true;
    select.append(o);
  });
  select.addEventListener('change', () => links[Number(select.value)].click());
  lang.append(select);
  menu.append(lang);

  // ------------------------------------------------ switches and actions
  const nightRow = el('div', 'settings-row settings-switch-row');
  const nightBtn = el('button', 'settings-switch');
  nightBtn.type = 'button';
  nightBtn.setAttribute('role', 'switch');
  nightBtn.append(el('span', 'settings-label', t('Night mode')), el('span', 'settings-knob'));
  nightBtn.addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('.tokyo-night')?.click();
    syncNight();
  });
  nightRow.append(nightBtn);
  menu.append(nightRow);
  const syncNight = () => {
    const src = document.querySelector<HTMLButtonElement>('.tokyo-night');
    nightRow.hidden = !src;
    nightBtn.setAttribute('aria-checked', String(src?.getAttribute('aria-pressed') === 'true'));
  };

  const action = (label: string, target: string, cls: string) => {
    const b = el('button', `settings-action ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', () => {
      open(false);
      document.getElementById(target)?.click();
    });
    menu.append(b);
    return b;
  };
  action(t('How this timeline works'), 'toggle-info', 'settings-info');
  const quiz = action(t('Quiz'), 'm-quiz', 'settings-quiz');

  wrap.append(btn, menu);
  anchor.after(wrap);

  const open = (on: boolean) => {
    if (on) {
      syncNight();
      quiz.hidden = document.body.classList.contains('no-timeline');
    }
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    if (on) track('settings_open');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    open(menu.hidden);
    if (!menu.hidden) menu.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !(e.target as Element).closest('.settings')) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.stopPropagation();
      open(false);
      btn.focus();
    }
  }, true);
}
