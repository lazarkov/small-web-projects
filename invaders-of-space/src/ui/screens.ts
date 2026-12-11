import { isMuted, setMuted, setQuiet, sfx, unlockAudio } from '../audio';
import { CITIES_TO_LOSE, TITLE, formatDate, type Difficulty } from '../game/config';
import type { Debrief, Save } from '../game/state';
import { ALIEN, type AlienKind } from '../game/units';
import { dateOf } from '../game/state';
import { INVADER_ART, INVADER_COLOR, SCOUT_ART, hex, pixelImage, type InvaderKind } from './pixels';

/**
 * The arcade's screens: the attract screen with its score table, the story,
 * the debrief after each wave, pause, and the ends of the war.
 */

const layer = () => document.getElementById('overlay')!;

function screen(cls: string, html: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `screen ${cls}`;
  el.innerHTML = html;
  layer().replaceChildren(el);
  return el;
}

export function clearScreen(): void {
  layer().replaceChildren();
}

/** Type text out letter by letter, like the old attract mode. */
function typeOut(el: HTMLElement, text: string, ms = 70): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      el.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(step, text[i - 1] === ' ' ? ms * 0.5 : ms);
      else resolve();
    };
    if (!text) resolve();
    else step();
  });
}

/** The time advance table: what each kind of invader is worth, and what it does. */
const TABLE: { art: InvaderKind; kind: AlienKind; does: string }[] = [
  { art: 'skitter', kind: 'swarmer', does: 'HUNTS YOUR SATELLITES' },
  { art: 'hornet', kind: 'bomber', does: 'BOMBS YOUR CITIES' },
  { art: 'brute', kind: 'gunship', does: 'HEAVY GUNS, HARD TO KILL' },
  { art: 'warden', kind: 'cruiser', does: 'A WARSHIP. BRING PLATFORMS' },
];

export interface TitleChoice {
  action: 'new' | 'continue';
  difficulty: Difficulty;
}

export function titleScreen(hi: number, saved: Save | null): Promise<TitleChoice> {
  const year = new Date().getFullYear();
  const el = screen(
    'title',
    `<div class="hiline"><div><span>SCORE&lt;1&gt;</span><b>00000</b></div><div><span>HI-SCORE</span><b>${String(hi).padStart(5, '0')}</b></div><div><span>YEAR</span><b>${year}</b></div></div>
    <div class="title-main">
      <div class="play" data-k="play"></div>
      <h1 data-k="name"></h1>
      <div class="menu" data-k="menu" hidden>
        ${saved ? `<button type="button" data-a="continue" class="green">CONTINUE  ${formatDate(dateOf(saved)).slice(3)}</button>` : ''}
        <button type="button" data-a="normal">NEW GAME - NORMAL</button>
        <button type="button" data-a="hard" class="red">NEW GAME - HARD</button>
        <button type="button" data-a="sound" class="dim">SOUND: ${isMuted() ? 'OFF' : 'ON'}</button>
      </div>
      <div class="push blink" data-k="push">PUSH START</div>
    </div>
    <div class="credit">CREDIT 00 &nbsp; A TRIBUTE TO THE ARCADES OF 1978</div>`
  );
  const q = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
  void (async () => {
    await typeOut(q('play'), 'PLAY', 120);
    await typeOut(q('name'), TITLE, 90);
    q('menu').hidden = false;
  })();
  return new Promise((resolve) => {
    const choose = (a: string) => {
      unlockAudio();
      if (a === 'sound') {
        setMuted(!isMuted());
        el.querySelector('[data-a="sound"]')!.textContent = `SOUND: ${isMuted() ? 'OFF' : 'ON'}`;
        return;
      }
      setQuiet(false);
      sfx.coin();
      removeEventListener('keydown', key);
      if (a === 'continue') resolve({ action: 'continue', difficulty: saved!.difficulty });
      else resolve({ action: 'new', difficulty: a === 'hard' ? 'hard' : 'normal' });
    };
    el.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.a!)));
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      // Before the menu is up, a key just shows it.
      if (q('menu').hidden) {
        q('play').textContent = 'PLAY';
        q('name').textContent = TITLE;
        q('menu').hidden = false;
        return;
      }
      if (document.activeElement instanceof HTMLButtonElement && el.contains(document.activeElement)) return;
      e.preventDefault();
      choose(saved ? 'continue' : 'normal');
    };
    addEventListener('keydown', key);
  });
}

/** One line of a typed page: its text, and optionally an icon and a style. */
interface Line {
  text: string;
  icon?: string;
  cls?: string;
}

/**
 * Type a page out line by line; a press shows the rest at once, the next
 * press moves on.
 */
async function typedPage(cls: string, lines: Line[]): Promise<void> {
  const el = screen(`story ${cls}`, `<div class="story-lines"></div><div class="push dim" hidden>PRESS FIRE</div>`);
  const box = el.querySelector<HTMLElement>('.story-lines')!;
  let skip = false;
  const done = new Promise<void>((resolve) => {
    const go = (e?: Event) => {
      if (e instanceof KeyboardEvent && !['Space', 'Enter', 'Escape'].includes(e.code)) return;
      if (!skip) {
        skip = true;
        return;
      }
      removeEventListener('keydown', go);
      el.removeEventListener('pointerdown', go);
      resolve();
    };
    addEventListener('keydown', go);
    el.addEventListener('pointerdown', go);
  });
  for (const l of lines) {
    const p = document.createElement('p');
    if (l.cls) p.className = l.cls;
    const t = document.createElement('span');
    if (l.icon) {
      const img = document.createElement('img');
      img.src = l.icon;
      img.alt = '';
      p.append(img);
    }
    p.append(t);
    box.append(p);
    // Keep the newest line in view as the page grows.
    el.scrollTop = el.scrollHeight;
    if (skip) t.textContent = l.text;
    else await typeOut(t, l.text, 34);
  }
  skip = true;
  el.querySelector<HTMLElement>('.push')!.hidden = false;
  el.scrollTop = el.scrollHeight;
  await done;
  clearScreen();
}

export async function storyScreen(start: number): Promise<void> {
  const d = new Date(start);
  const days = (k: AlienKind) => `${ALIEN[k].days} DAY${ALIEN[k].days > 1 ? 'S' : ''}`;
  await typedPage('intro', [
    ...[
      `${formatDate(start)}.`,
      'THEY CAME FROM BEYOND NEPTUNE,',
      'IN A SHIP THE SIZE OF A PLANET.',
      'THEY TOOK THE MOON. THEY TOOK MARS.',
      'NOW THEY ARE COMING FOR EARTH.',
      '',
      'EVERY INVADER YOU STOP BUYS US TIME.',
      'SPEND IT ON SATELLITES. THEN PLATFORMS.',
      'THEN A FLEET. THEN STRIKE BACK.',
      `END THEM BEFORE ${d.getFullYear() + 12}.`,
      '',
    ].map((text, i) => ({ text, cls: i === 0 ? 'green' : '' })),
    { text: '*TIME ADVANCE TABLE*', cls: 'head' },
    ...TABLE.map((t) => ({
      icon: pixelImage(INVADER_ART[t.art][0], hex(INVADER_COLOR[t.art]), 3),
      text: `${ALIEN[t.kind].name.padEnd(8, '\u00a0')} = ${days(t.kind).padEnd(8, '\u00a0')}${t.does}`,
      cls: 'trow',
    })),
    { icon: pixelImage(SCOUT_ART, '#ff3344', 3), text: `${'UNKNOWN'.padEnd(8, '\u00a0')} = ${'? DAYS'.padEnd(8, '\u00a0')}A SHIP NO ONE HAS SEEN`, cls: 'trow red' },
    { text: '' },
    { text: 'KILLS PAY IN DAYS. EVERY WAVE HELD PAYS 40 MORE,' },
    { text: 'PLUS 2 FOR EACH CITY STILL STANDING.' },
    { text: 'A SATELLITE OR SHIP SHOT DOWN IS GONE,', cls: 'red' },
    { text: 'AND THE DAYS YOU PAID FOR IT GO WITH IT.', cls: 'red' },
    { text: `LOSE ${CITIES_TO_LOSE} CITIES AND EARTH FALLS.`, cls: 'red' },
  ]);
}

export function debriefScreen(d: Debrief, s: Save, won: boolean): Promise<void> {
  const el = screen(
    'debrief',
    `<h2 class="${won ? 'green' : 'red'}">${won ? 'MISSION COMPLETE' : 'MISSION FAILED'}</h2>
    <div class="lines">${d.lines.map(([t, n]) => `<div class="dl"><span>${t}</span><b>${n >= 0 ? '+' : ''}${n}</b></div>`).join('')}
      <div class="dl total"><span>TIME BOUGHT</span><b class="green" data-k="total">0 DAYS</b></div></div>
    <ul class="news">${d.news.map((n) => `<li class="${/FALLEN|DESTROYED|RETAKEN|WARNING/.test(n) ? 'red' : /FREE|BEATEN|SAFE/.test(n) ? 'green' : ''}">${n}</li>`).join('')}</ul>
    <div class="dim">${formatDate(dateOf(s))} &nbsp; ${Math.floor(s.days)} DAYS IN THE BANK</div>
    <button type="button" class="go">CONTINUE</button>`
  );
  // Count the days up.
  const tot = el.querySelector<HTMLElement>('[data-k="total"]')!;
  let n = 0;
  const step = Math.max(1, Math.round(d.total / 30));
  const tick = setInterval(() => {
    n = Math.min(d.total, n + step);
    tot.textContent = `${n} DAYS`;
    sfx.click();
    if (n >= d.total) clearInterval(tick);
  }, 35);
  el.querySelectorAll<HTMLElement>('.dl').forEach((r, i) => {
    r.style.animationDelay = `${i * 0.12}s`;
  });
  return new Promise((resolve) => {
    const b = el.querySelector<HTMLButtonElement>('.go')!;
    const go = () => {
      clearInterval(tick);
      removeEventListener('keydown', key);
      resolve();
    };
    const key = (e: KeyboardEvent) => e.code === 'Enter' && go();
    setTimeout(() => {
      b.addEventListener('click', go);
      addEventListener('keydown', key);
      b.focus();
    }, 500);
  });
}

export function pauseScreen(): Promise<'resume' | 'retreat' | 'quit'> {
  const el = screen(
    'pause',
    `<h2>PAUSED</h2>
    <button type="button" data-a="resume" class="green">RESUME</button>
    <button type="button" data-a="sound">SOUND: ${isMuted() ? 'OFF' : 'ON'}</button>
    <button type="button" data-a="retreat" class="red">END THE BATTLE NOW</button>
    <div class="dim keys">DRAG TO TURN THE VIEW · SCROLL OR PINCH TO ZOOM<br>CLICK A SECTOR TO DEPLOY THERE · SPACE PAUSES</div>`
  );
  return new Promise((resolve) => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        removeEventListener('keydown', key);
        clearScreen();
        resolve('resume');
      }
    };
    setTimeout(() => addEventListener('keydown', key), 50);
    el.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) =>
      b.addEventListener('click', () => {
        const a = b.dataset.a!;
        if (a === 'sound') {
          setMuted(!isMuted());
          b.textContent = `SOUND: ${isMuted() ? 'OFF' : 'ON'}`;
          return;
        }
        removeEventListener('keydown', key);
        clearScreen();
        resolve(a as 'resume' | 'retreat');
      })
    );
    el.querySelector<HTMLButtonElement>('[data-a="resume"]')!.focus();
  });
}

export function menuScreen(): Promise<'back' | 'title' | 'tutorial'> {
  const el = screen(
    'pause',
    `<h2>MENU</h2>
    <button type="button" data-a="back" class="green">BACK TO COMMAND</button>
    <button type="button" data-a="sound">SOUND: ${isMuted() ? 'OFF' : 'ON'}</button>
    <button type="button" data-a="tutorial">REPLAY THE TUTORIAL</button>
    <button type="button" data-a="title">SAVE AND QUIT TO TITLE</button>
    <div class="dim keys">YOUR WAR IS SAVED AFTER EVERY WAVE AND PURCHASE.</div>`
  );
  return new Promise((resolve) => {
    el.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) =>
      b.addEventListener('click', () => {
        const a = b.dataset.a!;
        if (a === 'sound') {
          setMuted(!isMuted());
          b.textContent = `SOUND: ${isMuted() ? 'OFF' : 'ON'}`;
          return;
        }
        clearScreen();
        resolve(a as 'back' | 'title' | 'tutorial');
      })
    );
  });
}

export function endScreen(s: Save, hi: number): Promise<void> {
  const won = s.over === 'won';
  const el = screen(
    'end',
    `<h1 class="${won ? 'green' : 'red'}">${won ? 'EARTH IS SAFE' : 'GAME OVER'}</h1>
    <p>${won ? 'THE MOTHERSHIP BURNS BEYOND NEPTUNE. THE SOLAR SYSTEM IS OURS AGAIN.' : 'THE LAST CITY HAS FALLEN. THE INVADERS HAVE EARTH.'}</p>
    <div class="lines">
      <div class="dl"><span>DATE</span><b>${formatDate(dateOf(s))}</b></div>
      <div class="dl"><span>WAVES FOUGHT</span><b>${s.wave}</b></div>
      <div class="dl"><span>TIME BOUGHT</span><b class="green">${s.daysEarned} DAYS</b></div>
      <div class="dl"><span>SCORE</span><b>${s.score}</b></div>
      <div class="dl"><span>HI-SCORE</span><b>${hi}</b></div>
      <div class="dl"><span>DIFFICULTY</span><b>${s.difficulty.toUpperCase()}</b></div>
    </div>
    <button type="button" class="go">INSERT COIN</button>`
  );
  if (won) sfx.fanfare();
  return new Promise((resolve) =>
    el.querySelector<HTMLButtonElement>('.go')!.addEventListener('click', () => {
      clearScreen();
      resolve();
    })
  );
}
