import { track } from '../analytics';
import { sfx } from '../audio';
import { DEFENCE_WAVES, SUGGESTED_DEFENCE } from '../game/config';
import { SECTOR_DEFS, type SectorId } from '../game/sectors';
import { bestRefit, defenceIn, refitCost, researchCost, unitCost, type Save } from '../game/state';
import type { Command } from './command';

/**
 * The first-war tutorial: five coach notes over the command deck. Each
 * says exactly what to press, sits beside it, makes it glow, and moves on
 * by itself once it is done. Any note can skip the lot. The step lives in
 * the save, so it picks up where it was.
 */

interface Step {
  mode: 'plan' | 'battle';
  /** What to say, given where the player is. */
  text: (s: Save, c: Command) => string;
  /** What to point at, given where the player is: the first of these on screen. */
  target?: (s: Save, c: Command) => string[];
  /** Moves on by itself once this holds. */
  done?: (s: Save, c: Command) => boolean;
}

/** The red sectors with fewer than the suggested satellites. */
const thin = (s: Save, c: Command): SectorId[] => [...c.view.expected].filter((sec) => defenceIn(s, sec) < SUGGESTED_DEFENCE);
const names = (secs: SectorId[]) => secs.map((x) => SECTOR_DEFS[x].short).join(' AND ');

/**
 * The last step's next job, in order: cover a red sector that is still
 * thin, then upgrade a Kinetic Sat in a red sector it hits again, then
 * start. Anything the bank can't pay for is passed over.
 */
type Prep = { kind: 'deploy'; sector: SectorId } | { kind: 'upgrade'; sector: SectorId; unit: number } | { kind: 'start' };
function prep(s: Save, c: Command): Prep {
  const red = [...c.view.expected];
  const thinNow = thin(s, c);
  if (thinNow.length && s.days >= unitCost(s, 'ksat')) {
    return { kind: 'deploy', sector: thinNow.includes(c.view.sector) ? c.view.sector : thinNow[0] };
  }
  const upgraded = s.orbit.some((u) => red.includes(u.sector) && u.kind !== 'ksat');
  // The oldest Kinetic Sat under the wave: one that was already defending a sector hit again.
  const k = s.orbit.filter((u) => red.includes(u.sector) && u.kind === 'ksat').sort((a, b) => a.id - b.id)[0];
  if (!upgraded && k && bestRefit(s, k) === 'lsat' && s.days >= refitCost(s, k, 'lsat')) return { kind: 'upgrade', sector: k.sector, unit: k.id };
  return { kind: 'start' };
}

const STEPS: Step[] = [
  {
    // Defences first: two satellites into each sector the wave will come over.
    mode: 'plan',
    target: (s, c) => {
      const left = thin(s, c);
      if (left.includes(c.view.sector)) return ['[data-deploy="ksat"]'];
      return left.map((x) => `.sectors [data-sector="${x}"]`);
    },
    text: (s, c) => {
      const left = thin(s, c);
      const sec = c.view.sector;
      if (left.includes(sec)) {
        const n = defenceIn(s, sec);
        return `${n ? 'ONE MORE. ' : ''}PRESS THE GREEN <b class="green">30 D</b> BUTTON TO PUT A KINETIC SAT OVER ${SECTOR_DEFS[sec].short} (${n}/${SUGGESTED_DEFENCE}). IT COSTS 30 OF YOUR ${Math.floor(s.days)} DAYS: TIME IS YOUR MONEY.`;
      }
      if (!s.orbit.length) return `ALIENS ARE COMING FOR EARTH. YOU DO NOT SHOOT: YOU BUILD DEFENCES AND THEY FIGHT ON THEIR OWN. THE WAVE WILL COME OVER ${names(left)}. PUT AT LEAST ${SUGGESTED_DEFENCE} SATELLITES IN EACH. CLICK A GLOWING SECTOR ON THE LEFT.`;
      return `GOOD. NOW ${names(left)}: CLICK THE GLOWING SECTOR ON THE LEFT AND PUT ${SUGGESTED_DEFENCE} SATELLITES THERE TOO.`;
    },
    done: (s, c) => c.view.expected.size > 0 && thin(s, c).length === 0,
  },
  {
    mode: 'plan',
    target: () => ['[data-act="start"]'],
    text: (s) => `EARTH HAS ${s.orbit.length} SATELLITES UP. PRESS <b class="green">START WAVE</b>.`,
    done: (_, c) => c.view.mode === 'battle',
  },
  {
    mode: 'battle',
    target: () => ['[data-speed="2"]'],
    text: () => 'THE WAVE IS ON. YOUR SATS FIRE BY THEMSELVES; THE BAR OVER EACH SHIP IS ITS ENERGY. PRESS <b>2X</b> TO SPEED IT UP. THE NEXT STEP COMES AFTER THE WAVE.',
    done: (_, c) => c.view.mode === 'battle' && c.view.speed >= 2,
  },
  {
    mode: 'plan',
    target: (_, c) => (c.view.tab === 'research' ? ['[data-research="orbital"]'] : ['[data-tab="research"]']),
    text: (s, c) => c.view.tab === 'research'
      ? (s.days < researchCost(s, 'orbital')!
        ? `LASER SATS COST ${researchCost(s, 'orbital')} DAYS AND YOU HAVE ${Math.floor(s.days)}. WIN THE NEXT WAVE FOR MORE, THEN COME BACK HERE.`
        : 'PRESS THE GREEN BUTTON BY <b>GEN 1: ORBITAL</b> TO RESEARCH LASER SATS.')
      : 'WAVE SURVIVED, AND KILLS EARNED YOU DAYS. SPEND THEM ON RESEARCH: CLICK THE <b>RESEARCH</b> TAB.',
    done: (s) => s.research.orbital >= 1,
  },
  {
    // Ready for the next wave: cover any new red sector, upgrade where it hits again, start.
    mode: 'plan',
    target: (s, c) => {
      const p = prep(s, c);
      if (p.kind === 'start') return ['[data-act="start"]'];
      if (c.view.tab !== 'sector') return ['[data-tab="sector"]'];
      if (c.view.sector !== p.sector) return [`.sectors [data-sector="${p.sector}"]`];
      if (p.kind === 'deploy') return ['[data-deploy="ksat"]'];
      return [`[data-refit="${p.unit}"]`];
    },
    text: (s, c) => {
      const p = prep(s, c);
      const name = p.kind === 'start' ? '' : SECTOR_DEFS[p.sector].short;
      if (p.kind !== 'start' && c.view.tab !== 'sector') return `NOW GET READY FOR THE NEXT WAVE. CLICK THE <b>SECTOR</b> TAB.`;
      const short = thin(s, c);
      if (p.kind === 'start' && short.length) return `OUT OF DAYS: ${names(short)} HAS LESS THAN ${SUGGESTED_DEFENCE}. PRESS <b class="green">START WAVE</b>; EVERY KILL PAYS FOR MORE, AND YOU CAN DEPLOY DURING THE WAVE.`;
      if (p.kind === 'start') return `EARTH IS READY. PRESS <b class="green">START WAVE</b>. HOLD ${Math.max(1, DEFENCE_WAVES - s.wave)} MORE WAVES, THEN STRIKE BACK ACROSS THE SOLAR SYSTEM.`;
      if (c.view.sector !== p.sector) {
        return p.kind === 'deploy'
          ? `THIS WAVE ALSO COMES OVER ${name}, AND IT HAS ${defenceIn(s, p.sector)}/${SUGGESTED_DEFENCE} SATELLITES. CLICK THE GLOWING <b>${name}</b> ON THE LEFT.`
          : `THE WAVE HITS ${name} AGAIN. UPGRADE ITS DEFENCES: CLICK THE GLOWING <b>${name}</b> ON THE LEFT.`;
      }
      if (p.kind === 'deploy') return `PRESS THE GREEN <b class="green">30 D</b> BUTTON FOR A KINETIC SAT OVER ${name} (${defenceIn(s, p.sector)}/${SUGGESTED_DEFENCE}).`;
      return `NO NEED TO BUILD NEW: PRESS THE GLOWING <b class="green">▲</b> TO UPGRADE THAT KINETIC SAT TO A LASER SAT FOR ${refitCost(s, s.orbit.find((u) => u.id === p.unit)!, 'lsat')} DAYS.`;
    },
    done: (_, c) => c.view.mode === 'battle',
  },
];

export class Tutorial {
  private el: HTMLElement;
  private s: Save | null = null;
  private lit: Element[] = [];
  private html = '';
  onChange: (() => void) | null = null;

  constructor(root: HTMLElement, private readonly cmd: Command) {
    this.el = document.createElement('div');
    this.el.className = 'tutorial';
    this.el.hidden = true;
    root.append(this.el);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !this.s) return;
      sfx.click();
      if (b.dataset.t === 'skip') {
        track('tutorial_skip', { step: (this.s.tut ?? 0) + 1 });
        this.set(-1);
      }
    });
  }

  /** Follow a war (or none). */
  bind(s: Save | null): void {
    this.s = s;
    // Saves from the longer tutorial: start over at its new length.
    if (s && s.tut !== undefined && s.tut >= STEPS.length) s.tut = 0;
  }

  restart(): void {
    if (this.s) this.set(0);
  }

  private set(n: number): void {
    const was = this.s!.tut;
    this.s!.tut = n >= STEPS.length ? -1 : n;
    // Steps reached and the end, for the funnel; a skip is tracked where it is pressed.
    if (n >= STEPS.length) track('tutorial_complete');
    else if (n >= 0 && n !== was) track('tutorial_step', { step: n + 1 });
    this.onChange?.();
    this.update();
  }

  /** Several times a second: move on, show the note, point at its target. */
  update(): void {
    const s = this.s;
    const step = s && s.tut !== undefined && s.tut >= 0 ? STEPS[s.tut] : null;
    const view = this.cmd.el.hidden || document.querySelector('.screen') ? null : this.cmd.view;
    if (!s || !step || !view) return this.hide();
    // The wave ended before its note was read: on to research.
    if (s.tut === 2 && view.mode === 'plan' && s.wave > 0) return this.set(3);
    // The research note waits for the first wave to be over.
    if (s.tut === 3 && s.wave === 0) return this.hide();
    // Defences gone thin again before the wave (scrapped)? Back to building them.
    if (s.tut === 1 && view.mode === 'plan' && thin(s, this.cmd).length) return this.set(0);
    if (step.done?.(s, this.cmd)) {
      sfx.coin();
      return this.set(s.tut! + 1);
    }
    if (step.mode !== view.mode) return this.hide();
    const html = `<div class="tut-n dim">TUTORIAL ${s.tut! + 1}/${STEPS.length}</div><p>${step.text(s, this.cmd)}</p>
      <div class="tut-row"><button type="button" data-t="skip" class="dim">SKIP TUTORIAL</button></div>`;
    if (html !== this.html) this.el.innerHTML = this.html = html;
    this.el.hidden = false;
    document.body.classList.add('tut-on');
    // Light every match of the first selector that finds anything.
    const qs = step.target?.(s, this.cmd) ?? [];
    let found: Element[] = [];
    for (const q of qs) {
      found = [...document.querySelectorAll(q)];
      if (found.length) break;
    }
    if (qs.length > 1 && qs.every((q) => q.startsWith('.sectors'))) found = qs.flatMap((q) => [...document.querySelectorAll(q)]);
    for (const e of this.lit) if (!found.includes(e)) e.classList.remove('tut-glow');
    for (const e of found) e.classList.add('tut-glow');
    this.lit = found;
    this.place(found[0] ?? null);
  }

  /** Sit beside what it points at: to the right of the panel, or above the bar. */
  private place(t: Element | null): void {
    const st = this.el.style;
    if (innerWidth <= 760 || !t) {
      st.left = st.top = st.bottom = '';
      this.el.dataset.at = '';
      return;
    }
    const r = t.getBoundingClientRect();
    const h = this.el.offsetHeight;
    if (r.right < 440) {
      // In the panel: to its right, arrow pointing left.
      st.left = `${Math.max(r.right, 400) + 18}px`;
      st.top = `${Math.max(70, Math.min(innerHeight - h - 10, r.top + r.height / 2 - 30))}px`;
      st.bottom = '';
      this.el.dataset.at = 'right';
    } else if (r.top > innerHeight * 0.5) {
      // Low on screen: just above it, arrow pointing down.
      st.left = `${Math.min(innerWidth - 250, Math.max(250, r.left + r.width / 2))}px`;
      st.top = `${Math.max(70, r.top - h - 18)}px`;
      st.bottom = '';
      this.el.dataset.at = 'above';
    } else {
      // High on screen (the top bar): just below it, arrow pointing up.
      st.left = `${Math.min(innerWidth - 250, Math.max(250, r.left + r.width / 2))}px`;
      st.top = `${r.bottom + 18}px`;
      st.bottom = '';
      this.el.dataset.at = 'below';
    }
  }

  private hide(): void {
    this.el.hidden = true;
    document.body.classList.remove('tut-on');
    for (const e of this.lit) e.classList.remove('tut-glow');
    this.lit = [];
  }
}
