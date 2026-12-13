import { Vector3 } from 'three';

import { track } from '../analytics';
import { t } from '../i18n';
import { ORIGIN, toLonLat } from './geo';
import type { TokyoStage } from './stage';
import type { CityView } from './types';

/**
 * The city's own controls over the stage: day and night (a smooth 1.5 s
 * dusk or dawn), back to the whole city, a compass that shows the heading
 * and turns back to north, W A S D (and Q E to turn) for keyboards, and a
 * one-time hint on how to move around.
 */

const OVERVIEW: CityView = { at: [ORIGIN[0] + 0.01, ORIGIN[1] - 0.02], distance: 2600, heading: 330, pitch: 48 };
const NIGHT_MS = 1500;
const HINT_KEY = 'tokyo-hint-seen';
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

const SUN = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>`;
const HOME = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>`;
const NEEDLE = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2.5l3.6 9.5h-7.2z" fill="#d75758"/><path d="M12 21.5l-3.6-9.5h7.2z" fill="#c3c2b7"/></svg>`;

export function setupCityControls(opts: { stage: TokyoStage; overview?: CityView }): void {
  const { stage } = opts;
  const app = document.getElementById('app') ?? document.body;

  const bar = document.createElement('div');
  bar.className = 'tokyo-ctl';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', t('City view'));
  const button = (cls: string, label: string, html: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tokyo-btn ${cls}`;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = html;
    bar.append(b);
    return b;
  };
  const compass = button('tokyo-compass', t('Compass - click to face north'), `<span class="tokyo-needle">${NEEDLE}</span><span class="tokyo-n">${t('N')}</span>`);
  const needle = compass.querySelector<HTMLElement>('.tokyo-needle')!;
  const night = button('tokyo-night', t('Switch to night'), MOON);
  const home = button('tokyo-home', t('Show the whole city'), HOME);
  app.append(bar);

  const hint = document.createElement('div');
  hint.className = 'tokyo-hint';
  hint.setAttribute('role', 'status');
  hint.hidden = true;
  const touch = matchMedia('(pointer: coarse)').matches;
  hint.textContent = touch
    ? t('Drag to pan · two fingers to rotate, tilt and zoom')
    : t('Drag to pan · right-drag to rotate · scroll to zoom');
  app.append(hint);

  // ------------------------------------------------ day and night
  let level = 0;
  let goal = 0;
  let fade: { from: number; t0: number } | null = null;
  night.addEventListener('click', () => {
    goal = goal > 0.5 ? 0 : 1;
    fade = { from: level, t0: performance.now() };
    const isNight = goal === 1;
    night.innerHTML = isNight ? SUN : MOON;
    const label = isNight ? t('Switch to day') : t('Switch to night');
    night.setAttribute('aria-label', label);
    night.title = label;
    night.setAttribute('aria-pressed', String(isNight));
    track('tokyo_night', { on: isNight ? 1 : 0, year: Math.round(stage.shownYear) });
  });

  // ------------------------------------------------ camera
  const target = () => stage.controls.target;
  const view = (): { at: [number, number]; distance: number; heading: number; pitch: number } => {
    const tg = target();
    const d = stage.camera.position.clone().sub(tg);
    const distance = d.length();
    const heading = (Math.atan2(-d.x, d.z) * 180) / Math.PI;
    const pitch = (Math.asin(Math.max(-1, Math.min(1, d.y / (distance || 1)))) * 180) / Math.PI;
    return { at: toLonLat(tg.x, tg.z), distance, heading, pitch };
  };
  home.addEventListener('click', () => {
    track('tokyo_reset_view', { year: Math.round(stage.shownYear) });
    void stage.fly(opts.overview ?? OVERVIEW, 1800);
  });
  compass.addEventListener('click', () => {
    const v = view();
    track('tokyo_north', { heading: Math.round(v.heading) });
    void stage.fly({ ...v, heading: 0 }, 800);
  });

  // W A S D pan, Q E turn - not while typing or in the quiz (it answers with a-d).
  const held = new Set<string>();
  const KEYS = 'wasdqe';
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (!KEYS.includes(k) || k.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (!document.body.classList.contains('tokyo-on') || document.body.classList.contains('quiz-mode')) return;
    held.add(k);
  });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => held.clear());

  // ------------------------------------------------ each frame
  const fwd = new Vector3();
  const side = new Vector3();
  const move = new Vector3();
  let hintShown = false;
  let lastT = performance.now();
  let lastHeading = Number.NaN;
  const frame = () => {
    requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    if (fade) {
      const u = Math.min(1, (now - fade.t0) / NIGHT_MS);
      level = fade.from + (goal - fade.from) * ease(u);
      stage.setNight(level);
      if (u >= 1) fade = null;
    }
    const on = document.body.classList.contains('tokyo-on');
    if (!on) return;
    const v = view();
    if (Math.abs(v.heading - lastHeading) > 0.2) {
      lastHeading = v.heading;
      needle.style.transform = `rotate(${-v.heading}deg)`;
      compass.classList.toggle('is-north', Math.abs(v.heading) < 1);
    }
    if (held.size) {
      const h = (v.heading * Math.PI) / 180;
      fwd.set(Math.sin(h), 0, -Math.cos(h));
      side.set(Math.cos(h), 0, Math.sin(h));
      move.set(0, 0, 0);
      if (held.has('w')) move.add(fwd);
      if (held.has('s')) move.sub(fwd);
      if (held.has('d')) move.add(side);
      if (held.has('a')) move.sub(side);
      if (move.lengthSq()) {
        move.normalize().multiplyScalar(v.distance * 0.7 * dt);
        stage.camera.position.add(move);
        target().add(move);
      }
      const turn = (held.has('q') ? 1 : 0) - (held.has('e') ? 1 : 0);
      if (turn) {
        const d = stage.camera.position.clone().sub(target());
        d.applyAxisAngle(new Vector3(0, 1, 0), turn * 1.2 * dt);
        stage.camera.position.copy(target()).add(d);
      }
    }
    if (!hintShown && !document.getElementById('loading') && !document.body.classList.contains('quiz-mode')) {
      hintShown = true;
      let seen = false;
      try {
        seen = sessionStorage.getItem(HINT_KEY) === '1';
      } catch {
        /* private mode */
      }
      if (!seen) {
        hint.hidden = false;
        requestAnimationFrame(() => hint.classList.add('is-on'));
        const hide = () => {
          hint.classList.remove('is-on');
          setTimeout(() => (hint.hidden = true), 600);
          stage.controls.removeEventListener('start', onStart);
          try {
            sessionStorage.setItem(HINT_KEY, '1');
          } catch {
            /* private mode */
          }
        };
        const onStart = () => hide();
        stage.controls.addEventListener('start', onStart);
        setTimeout(hide, 8000);
      }
    }
  };
  requestAnimationFrame(frame);
}
