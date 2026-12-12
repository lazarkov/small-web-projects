import { track } from '../analytics';
import { sfx } from '../audio';
import type { Battle } from '../battle/sim';
import type { Theater } from '../battle/theater';
import { CITIES_TO_LOSE, CITY_FALL_CAP, CITY_REPAIR, DUG_IN_HP, DEFENCE_WAVES, MONTHS, MOVE_FUEL, SALVAGE, SUGGESTED_DEFENCE } from '../game/config';
import { CITIES, CITY_HP, SECTOR_DEFS, type SectorId } from '../game/sectors';
import {
  STRIKE_SURE, lineShip, strikeOdds, strikeShort, buyResearch, citiesLeft, citiesLost, citiesToSpare, firepowerIn, hunterRisk, spillover, dateOf, defenceIn, deploy, deployLock, bestRefit, moveCost, moveLock, moveUnit, refit, refitCandidates, refitCost, researchCost, researchLock, scrap, targets, unitCost, unlocked,
  type Unit,
  type Save,
} from '../game/state';
import { FIELDS } from '../game/tech';
import { ALIEN, HUMAN, HUMAN_KINDS, SLOTS, type AlienKind, type HumanKind } from '../game/units';
import { expectedSectors, planBattle, threats } from '../game/waves';
import { world } from '../game/worlds';

/**
 * The command deck over the 3D battle space: what you have, where, and
 * what time can buy. One panel with four tabs (the selected sector,
 * research, the fleet, the news), a bar along the bottom for the wave,
 * and alerts as they happen.
 */

type Tab = 'sector' | 'research' | 'fleet' | 'news';
export type Mode = 'plan' | 'battle';

const hpColor = (f: number) => (f < 0.3 ? 'var(--red)' : f < 0.6 ? 'var(--yellow)' : 'var(--green)');

const GEN_NAME = ['', 'GEN 1: SATELLITES', 'GEN 2: PLATFORMS', 'GEN 3: FLEET'];

export class Command {
  readonly el: HTMLElement;
  private top: HTMLElement;
  private panel: HTMLElement;
  private body: HTMLElement;
  private bar: HTMLElement;
  private alerts: HTMLElement;
  private tab: Tab = 'sector';
  private sector: SectorId = 0;
  private s!: Save;
  private battle!: Battle;
  private mode: Mode = 'plan';
  private tick = 0;
  private panelKey = '';
  /** A satellite or platform picked up to move: the next sector clicked is where it goes. */
  private moving = -1;
  /** The sector panel's list of units in other sectors, to move here. */
  private pullOpen = false;
  private topHtml = '';
  private barHtml = '';
  private actHtml = '';
  private barInfo!: HTMLElement;
  private barAct!: HTMLElement;
  onStart: (() => void) | null = null;
  onSolar: (() => void) | null = null;
  onMenu: (() => void) | null = null;
  onChange: (() => void) | null = null;
  onRefit: ((u: Unit) => void) | null = null;


  constructor(root: HTMLElement, private readonly th: Theater) {
    this.el = document.createElement('div');
    this.el.className = 'command';
    this.el.innerHTML = `<div class="topbar"></div><div class="alerts"></div>
      <div class="panel"><div class="tabs"></div><div class="body"></div></div><div class="bar"></div>`;
    root.append(this.el);
    this.top = this.el.querySelector('.topbar')!;
    this.panel = this.el.querySelector('.panel')!;
    this.body = this.el.querySelector('.body')!;
    this.bar = this.el.querySelector('.bar')!;
    this.bar.innerHTML = '<div class="bar-info"></div><div class="bar-act"></div>';
    this.barInfo = this.bar.querySelector('.bar-info')!;
    this.barAct = this.bar.querySelector('.bar-act')!;
    this.alerts = this.el.querySelector('.alerts')!;
    th.onPick = (s) => {
      sfx.click();
      this.select(s, false);
    };
    this.el.addEventListener('click', (e) => this.click(e));
  }

  bind(s: Save, battle: Battle, mode: Mode): void {
    this.s = s;
    this.battle = battle;
    this.mode = mode;
    this.el.hidden = false;
    this.panelKey = this.topHtml = this.barHtml = this.actHtml = '';
    this.moving = -1;
    this.alerts.replaceChildren();
    // Assaults open on the fleet; Earth on its sectors.
    if (this.th.worldId !== 'earth') this.tab = 'fleet';
    else if (this.tab === 'fleet' && mode === 'plan') this.tab = 'sector';
    // Work out the threat before drawing anything, so the red sectors show at once.
    this.th.threatened = mode === 'battle' ? new Set() : this.expected();
    // Between waves: open on the first sector the next wave comes over, and turn to it.
    const next = mode === 'plan' ? [...this.th.threatened][0] : undefined;
    if (next !== undefined) {
      if (!this.th.threatened.has(this.sector)) this.sector = next;
      this.th.flyTo(this.sector);
    }
    this.th.selected = this.sector;
    this.renderTop();
    this.renderPanel(true);
    this.renderBar();
    this.paintSectors();
  }

  /** What the tutorial watches. */
  get view(): { mode: Mode; tab: Tab; sector: SectorId; expected: Set<SectorId>; speed: number } {
    return { mode: this.mode, tab: this.tab, sector: this.sector, expected: this.mode === 'plan' ? this.expected() : new Set(), speed: this.battle?.speed ?? 1 };
  }

  hide(): void {
    this.el.hidden = true;
  }

  select(s: SectorId, fly = true): void {
    if (this.moving >= 0) return this.moveTo(s);
    this.sector = s;
    this.th.selected = s;
    if (this.tab !== 'fleet') this.tab = 'sector';
    if (fly) this.th.flyTo(s);
    this.renderPanel(true);
  }

  /** Send the picked-up unit to a sector, or say why it can't go. */
  private moveTo(to: SectorId): void {
    const id = this.moving;
    const lock = moveLock(this.s, id, to);
    if (lock === 'ALREADY THERE') {
      this.moving = -1;
      this.renderPanel(true);
      return;
    }
    if (lock) {
      sfx.deny();
      this.alert(`${SECTOR_DEFS[to].short}: ${lock}`, 'red');
      return;
    }
    const from = this.s.orbit.find((x) => x.id === id)!.sector;
    const fuel = moveCost(this.s, id, to);
    const u = moveUnit(this.s, id, to)!;
    track('move_unit', { unit: u.kind, from: SECTOR_DEFS[from].short, to: SECTOR_DEFS[to].short, in_battle: this.mode === 'battle' });
    this.moving = -1;
    sfx.launch();
    this.battle.moved(u);
    this.alert(`${HUMAN[u.kind].name} MOVING TO ${SECTOR_DEFS[to].name}${fuel ? ` · FUEL ${fuel} D` : ''}`);
    this.changed();
  }

  alert(text: string, cls = ''): void {
    const a = document.createElement('div');
    a.className = `alert ${cls}`;
    a.textContent = text;
    this.alerts.prepend(a);
    while (this.alerts.children.length > 4) this.alerts.lastElementChild!.remove();
    setTimeout(() => a.classList.add('gone'), 4200);
    setTimeout(() => a.remove(), 5000);
  }

  popup(text: string, x: number, y: number): void {
    const p = document.createElement('div');
    p.className = 'pop';
    p.textContent = text;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    this.el.append(p);
    setTimeout(() => p.remove(), 900);
  }

  /** Every frame: the live parts. */
  update(): void {
    if (this.el.hidden || !this.s) return;
    this.tick++;
    if (this.tick % 10 === 0) {
      this.renderTop();
      this.renderBar();
      this.renderPanel(false);
      this.paintSectors();
    }
  }

  private paintSectors(): void {
    const hot = this.mode === 'battle' ? this.battle.hotSectors() : this.expected();
    this.th.threatened = hot;
    const earth = this.th.worldId === 'earth';
    for (const d of SECTOR_DEFS) {
      const low = this.s.orbit.filter((u) => u.sector === d.id && HUMAN[u.kind].layer === 'low').length;
      const high = this.s.orbit.filter((u) => u.sector === d.id && HUMAN[u.kind].layer === 'high').length;
      const ships = this.s.fleet.filter((u) => u.sector === d.id).length;
      const fallen = CITIES.filter((c, i) => c.sector === d.id && this.s.cities[i] <= 0).length;
      const info = earth ? `<small>${low}·${high}${ships ? ` ▲${ships}` : ''}${fallen ? ` <i>✖${fallen}</i>` : ''}</small>` : ships ? `<small>▲${ships}</small>` : '';
      this.th.setSectorLabel(d.id, `${d.short}${info}`, `${hot.has(d.id) ? 'hot' : ''} ${d.id === this.sector ? 'sel' : ''}`);
    }
  }

  /** Between waves: where the next wave will come from. */
  private expected(): Set<SectorId> {
    // Only Deep Radar shows where the next wave comes from.
    if (this.th.worldId !== 'earth' || this.s.research.intel < 1) return new Set();
    return new Set(expectedSectors(planBattle(this.s, { kind: 'defend', world: 'earth', stage: 0 })));
  }

  /** The forecast line: which sectors, and with Deep Radar, when. */
  private forecast(): string {
    const plan = planBattle(this.s, { kind: 'defend', world: 'earth', stage: 0 });
    if (this.s.research.intel < 1) {
      const c = researchCost(this.s, 'intel')!;
      return `<div class="forecast"><span class="dim">NO RADAR: THE WAVE COULD COME FROM ANY SIDE.</span> <button type="button" class="buy" data-research="intel" data-cost="${c}" ${this.s.days < c ? 'disabled' : ''}>RESEARCH DEEP RADAR · ${c} D</button></div>`;
    }
    // Deep Radar counts the ships and the hunters; Signal Analysis adds when each arrives and the make-up.
    const radar = this.s.research.intel >= 2;
    // Each tag sets the firepower over the sector against what the radar says it needs to hold.
    const all = threats(plan);
    const spill = spillover(this.s, all);
    const list = all.map((t) => {
      const sec = t.sector;
      const n = defenceIn(this.s, sec);
      const have = firepowerIn(this.s, sec);
      // Roamers from razed or outgunned sectors nearby come for this one too.
      const sp = spill.get(sec);
      const need = t.need + (sp?.need ?? 0);
      const razed = !this.s.cities.some((h, i) => h > 0 && CITIES[i].sector === sec);
      const ok = razed || (n >= SUGGESTED_DEFENCE && have >= need);
      const verdict = razed ? 'RAZED: NO CITIES LEFT, ITS ATTACKERS WILL HUNT SATELLITES ELSEWHERE'
        : have >= need * 1.33 ? 'SAFE' : have >= need ? 'SHOULD HOLD, SATELLITES AT RISK' : have >= need * 0.75 ? 'CLOSE: CITIES AT RISK' : 'SHORT: LIKELY RAZED';
      const risk = hunterRisk(this.s, sec, t.fire);
      const strip = !t.fire || razed ? ''
        : risk.ring ? ` Gunships fire ${t.fire} damage a second at satellites, but your battle station here draws it.`
        : ` GUNSHIPS fire ${t.fire} damage a second at satellites: ${risk.satHp ? `your ${risk.satHp} hp of satellites here go in about ${risk.life} s of it, so expect to lose most of them` : 'nothing here yet'}. A battle station here draws their fire.`;
      const mix = Object.entries(t.kinds).map(([k, c]) => `${c} ${ALIEN[k as AlienKind].name}`).join(', ');
      const tip = `${t.ships} ships${t.hunters ? `, ${t.hunters} that hunt satellites` : ''}${radar ? `: ${mix}` : ' (Signal Analysis shows the make-up)'}. Hull ${t.hull}: to hold its cities, about ${need} damage a second over it (satellites, platforms, fleet)${sp && !razed ? `, of which ${sp.need} is for hunters ROAMING IN from ${sp.from.map((x) => SECTOR_DEFS[x].short).join('/')} (razed or short there; a battle station does not draw roamers)` : ''}; a third more keeps most satellites alive. You have ${have}: ${verdict}.${strip}${n < SUGGESTED_DEFENCE ? ` Put at least ${SUGGESTED_DEFENCE} satellites here.` : ''}`;
      return `<button type="button" class="tag ${ok ? 'ok' : ''}" data-sector="${sec}" title="${tip}">${SECTOR_DEFS[sec].short} ${razed ? 'RAZED' : n < SUGGESTED_DEFENCE ? `${n}/${SUGGESTED_DEFENCE}` : `${have}/${need} DPS`}${sp && !razed ? ' <i>+ROAM</i>' : ''} · ${t.ships}${t.hunters ? ` <i>⚠${t.hunters}</i>` : ''}${t.fire && !razed && !risk.ring ? ' <i>GUNSHIPS</i>' : ''}${radar ? ` · ${Math.floor(t.at / 60)}:${String(Math.floor(t.at % 60)).padStart(2, '0')}` : ''}</button>`;
    }).join(' ');
    return `<div class="forecast"><span class="dim">EXPECTED FROM</span> ${list} <span class="dim" title="Cities outside these sectors are safe this wave. Civil defence: once ${CITY_FALL_CAP} cities fall in one wave, the rest dig in and none can fall until it is over (down to ${DUG_IN_HP} health at worst). Standing cities rebuild +${CITY_REPAIR} health after every wave.">· ONLY THESE SECTORS' CITIES ARE AT RISK, AT MOST ${CITY_FALL_CAP} CAN FALL</span></div>`;
  }

  private renderTop(): void {
    const s = this.s;
    const d = new Date(dateOf(s));
    const intel = s.research.intel >= 2;
    const html = `
      <button type="button" class="menu-btn" data-act="menu" aria-label="Menu">≡</button>
      <div><span class="dim">DATE</span><b>${MONTHS[d.getMonth()]} ${d.getFullYear()}</b></div>
      <div><span class="dim">TIME</span><b>${Math.floor(s.days)} DAYS</b></div>
      <div title="The war is lost when ${CITIES_TO_LOSE} cities have fallen. Every assault stage won rebuilds one."><span class="dim">CITIES</span><b class="${citiesLost(s) >= CITIES_TO_LOSE - 3 ? 'red' : ''}">${citiesLeft(s)}/${CITIES.length} <small>${citiesToSpare(s) ? `${citiesToSpare(s)} TO SPARE` : 'LAST STAND'}</small></b></div>
      <div><span class="dim">ALIEN TECH</span><b>${intel ? `LV ${Math.floor(s.alienTech)}` : '???'}</b></div>
      <div class="r"><span class="dim">WAVE</span><b>${s.wave + 1}</b></div>`;
    // Compare with what was drawn, not the live DOM: the tutorial adds classes to it.
    if (this.topHtml !== html) this.top.innerHTML = this.topHtml = html;
  }

  private renderBar(): void {
    const s = this.s;
    let info = '';
    let act = '';
    if (this.mode === 'plan') {
      const ts = targets(s);
      const hint = this.hint();
      const plan = planBattle(s, { kind: 'defend', world: 'earth', stage: 0 });
      const all = threats(plan);
      const hunters = all.reduce((a, t) => a + t.hunters, 0);
      const intel = s.research.intel >= 1 ? `<div class="intel"><span class="dim">RADAR:</span> ${all.reduce((a, t) => a + t.ships, 0)} SHIPS${hunters ? `, <b class="red">⚠${hunters} HUNT SATELLITES</b>` : ''} · <span class="dim">LOST UNITS: ${Math.round(SALVAGE * 100)}% SALVAGED</span></div>` : '';
      info = `<div class="hint">${hint}</div>${this.forecast()}${intel}`;
      act = `<div class="row">
        <button type="button" class="go ${s.raid ? 'red' : ''}" data-act="start">▶ ${s.raid ? 'DEFEND EARTH' : `START WAVE ${s.wave + 1}`}<small>${s.raid ? 'A WAVE IS COMING' : 'ALIENS INBOUND WHEN READY'}</small></button>
        <button type="button" class="go alt ${ts.length && s.fleet.length ? '' : 'locked'}" data-act="solar">◎ SOLAR SYSTEM<small>${this.strikeStatus()}</small></button>
      </div>`;
    } else {
      const b = this.battle;
      const plan = b.plan!;
      const left = Math.max(0, plan.limit - b.elapsed);
      const en = b.enemies;
      const warn = s.research.intel >= 1 ? 25 : 10;
      const inc = b.incoming(warn).map((g) => `<span class="red">${SECTOR_DEFS[g.sector].short} ${Math.ceil(g.in)}S</span>`).join(' ');
      info = `<div class="status"><b>${plan.title}</b><span>${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</span>
        <span class="red">HOSTILES ${en.now}</span><span>+${Math.round(b.earned)} DAYS</span>${en.coming ? `<span class="dim">+${en.coming} COMING</span>` : ''}${inc ? `<span>INCOMING ${inc}</span>` : ''}</div>`;
      act = `<div class="row speeds">${[0, 1, 2, 3].map((k) => `<button type="button" data-speed="${k}" class="${b.speed === k ? 'on' : ''}">${k === 0 ? 'II' : `${k}X`}</button>`).join('')}</div>`;
    }
    // The changing text and the buttons are drawn apart, so a ticking timer
    // never rebuilds a button under the pointer.
    if (this.barHtml !== info) this.barInfo.innerHTML = this.barHtml = info;
    if (this.actHtml !== act) this.barAct.innerHTML = this.actHtml = act;
  }

  /** Under the Solar System button: what the fleet can hit, or the first thing in the way. */
  private strikeStatus(): string {
    const s = this.s;
    const ts = targets(s);
    if (ts.length && s.fleet.length) return `${ts.length} TARGET${ts.length > 1 ? 'S' : ''} IN REACH`;
    const left = DEFENCE_WAVES - s.wave;
    if (left > 0) return `HOLD EARTH ${left} MORE WAVE${left > 1 ? 'S' : ''} TO STRIKE BACK`;
    if (s.raid) return 'DEFEND EARTH FIRST';
    if (!s.fleet.length) return s.research.fleet ? 'BUILD A WING OR FRIGATE FIRST' : 'RESEARCH GEN 3: FLEET (SHIPYARDS) FIRST';
    if (!s.research.propulsion) return 'RESEARCH LUNAR TRANSIT FIRST';
    return 'RESEARCH MORE PROPULSION';
  }

  private hint(): string {
    const s = this.s;
    const thin = [...this.expected()].filter((sec) => defenceIn(s, sec) < SUGGESTED_DEFENCE);
    if (thin.length) return `PUT AT LEAST ${SUGGESTED_DEFENCE} SATELLITES IN EACH RED SECTOR. STILL THIN: ${thin.map((x) => SECTOR_DEFS[x].short).join(', ')}.`;
    if (s.research.intel >= 1) {
      const bare = threats(planBattle(s, { kind: 'defend', world: 'earth', stage: 0 })).filter((t) => t.fire && !hunterRisk(s, t.sector, t.fire).ring).map((t) => SECTOR_DEFS[t.sector].short);
      if (bare.length) return `GUNSHIPS OVER ${bare.join(', ')} WILL STRIP THE SATELLITES THERE. A BATTLE STATION${s.research.platforms ? '' : ' (GEN 2: PLATFORMS)'} DRAWS THEIR FIRE, SO THE SATELLITES LIVE TO THE NEXT WAVE.`;
    }
    if (s.raid) return '<span class="red blink">WARNING</span> A WAVE IS COMING FOR EARTH. BUILD UP AND DEFEND.';
    // From the third wave, a nudge (not an order) toward the first upgrade.
    if (s.wave >= 2 && s.research.orbital === 0) return 'TIP: LASER SATS ARE WORTH IT NOW. RESEARCH GEN 1: ORBITAL, THEN PRESS ▲ ON A KINETIC SAT TO UPGRADE IT.';
    if (s.wave < DEFENCE_WAVES) return `HOLD EARTH ${DEFENCE_WAVES - s.wave} MORE WAVE${DEFENCE_WAVES - s.wave > 1 ? 'S' : ''}. RESEARCH THE NEXT GENERATION.`;
    if (!s.fleet.length) return s.research.fleet ? 'BUILD AN INTERCEPTOR WING OR FRIGATE IN ANY SECTOR TO FORM A FLEET. EVERY ASSAULT STAGE WON REBUILDS A FALLEN CITY; EVERY STAGE WON ON THE MOON SHRINKS LATER WAVES (FREE IT: 25% SMALLER).' : 'RESEARCH GEN 3: FLEET (SHIPYARDS) TO BUILD WARSHIPS AND STRIKE BACK. EVERY ASSAULT STAGE WON REBUILDS A FALLEN CITY; EVERY STAGE WON ON THE MOON SHRINKS LATER WAVES (FREE IT: 25% SMALLER).';
    const ts = targets(s);
    if (ts.length) {
      const m = ts.find((t) => !world(t.world).optional) ?? ts[0];
      const o = strikeOdds(s, planBattle(s, m));
      const n = strikeShort(s, planBattle(s, m));
      const k = lineShip(s);
      if (o.odds < STRIKE_SURE && n !== null && k) return `STRIKE FORECAST, ${world(m.world).name} STAGE ${m.stage + 1}: ODDS ${o.odds.toFixed(1)} (1 = EVEN). ${n} MORE ${HUMAN[k].name}${n > 1 ? 'S' : ''} MAKE IT SURE; A LOST ASSAULT SALVAGES NOTHING.`;
    }
    if (ts.length) return `THE FLEET CAN REACH ${ts.map((t) => world(t.world).name).join(', ')}. OPEN THE SOLAR SYSTEM. THE MOON AND MARS STAGE THEIR RAIDS: EVERY STAGE WON SHRINKS LATER WAVES ON EARTH; EACH FREED: 25% SMALLER. A WON STAGE EARNS MOBILISATION PAY AND SALVAGES ITS WRECKS; A LOST ASSAULT PAYS ONLY ITS KILLS AND BRINGS A RAID ON EARTH NEXT TURN.`;
    return 'RESEARCH PROPULSION TO TAKE THE FLEET FURTHER.';
  }

  // ------------------------------------------------------------- panel

  private renderPanel(force: boolean): void {
    const key = `${this.moving}|${this.pullOpen}|${this.s.orbit.map((u) => `${u.sector}${u.kind}`).join(',')}|${this.s.fleet.map((u) => u.sector).join('')}|${[...this.th.threatened].join('')}|${this.tab}|${this.sector}|${this.mode}|${this.s.orbit.length}|${this.s.fleet.length}|${this.s.cities.map((h) => (h > 0 ? 1 : 0)).join('')}|${JSON.stringify(this.s.research)}|${this.s.news.length}`;
    // Health changes all through a wave: those bars are updated in place, not redrawn.
    if (!force && key === this.panelKey) return this.refreshBars();
    this.panelKey = key;
    const tabs: [Tab, string][] = [['sector', 'SECTOR'], ['research', 'RESEARCH'], ['fleet', 'FLEET'], ['news', 'NEWS']];
    this.panel.querySelector('.tabs')!.innerHTML = tabs.map(([t, n]) => `<button type="button" data-tab="${t}" class="${t === this.tab ? 'on' : ''}">${n}</button>`).join('');
    const scroll = this.body.scrollTop;
    if (this.tab === 'sector') this.body.innerHTML = this.sectorHtml();
    else if (this.tab === 'research') this.body.innerHTML = this.researchHtml();
    else if (this.tab === 'fleet') this.body.innerHTML = this.fleetHtml();
    else this.body.innerHTML = `<ul class="news">${this.s.news.map((n) => `<li>${n}</li>`).join('')}</ul>`;
    this.body.scrollTop = scroll;
  }

  private bar10(frac: number, attr = ''): string {
    const f = Math.max(0, Math.min(1, frac));
    return `<span class="hp" ${attr}><i style="width:${f * 100}%;background:${hpColor(f)}"></i></span>`;
  }

  /** Bring health bars and what you can afford up to date without redrawing the panel. */
  private refreshBars(): void {
    for (const b of this.body.querySelectorAll<HTMLButtonElement>('button[data-cost]')) {
      const off = this.s.days < Number(b.dataset.cost);
      if (b.disabled !== off) {
        b.disabled = off;
        if (b.dataset.deploy) b.title = off ? 'NOT ENOUGH DAYS' : '';
      }
    }
    for (const el of this.body.querySelectorAll<HTMLElement>('.hp[data-hp]')) {
      const [kind, id] = el.dataset.hp!.split(':');
      const n = Number(id);
      let f = 1;
      if (kind === 'u') {
        const u = [...this.s.orbit, ...this.s.fleet].find((x) => x.id === n);
        f = this.battle.unitHp(n) ?? (u ? u.hp / HUMAN[u.kind].hp : 0);
      } else if (kind === 'c') f = this.s.cities[n] / CITY_HP;
      else {
        const [sh, max] = this.battle.shieldOf(this.sector);
        f = max ? sh / max : 0;
      }
      f = Math.max(0, Math.min(1, f));
      const i = el.firstElementChild as HTMLElement;
      const w = `${f * 100}%`;
      if (i.style.width !== w) {
        i.style.width = w;
        i.style.background = hpColor(f);
      }
    }
  }

  private sectorHtml(): string {
    const s = this.s;
    const d = SECTOR_DEFS[this.sector];
    const earth = this.th.worldId === 'earth';
    const mv = this.moving >= 0 ? s.orbit.find((u) => u.id === this.moving) : undefined;
    // While moving a unit, the sectors it can go to are marked.
    const grid = `<div class="sectors ${mv ? 'picking' : ''}">${SECTOR_DEFS.map((x) => `<button type="button" data-sector="${x.id}" class="${x.id === this.sector ? 'on' : ''} ${this.th.threatened.has(x.id) ? 'hot' : ''} ${mv && !moveLock(s, mv.id, x.id) ? 'can' : ''}" data-tip="${this.sectorTip(x.id)}">${x.short}${this.sectorCount(x.id)}</button>`).join('')}</div>${mv ? `<div class="moving">MOVING ${HUMAN[mv.kind].name}: CLICK THE SECTOR TO SEND IT TO, HERE OR ON THE GLOBE. FREE TO A NEIGHBOUR OF WHERE IT BEGAN THE TURN; EACH SECTOR FARTHER BURNS ${Math.round(unitCost(s, mv.kind) * MOVE_FUEL)} DAYS OF FUEL. <button type="button" class="x" data-act="move-cancel">CANCEL</button></div>` : ''}`;
    if (!earth) {
      return `${grid}<h2>${d.name}</h2><p class="dim">IN AN ASSAULT ONLY THE FLEET FIGHTS. SEND IT FROM THE FLEET TAB, OR:</p>
        <button type="button" class="buy wide plain" data-act="fleet-here">▲ MOVE THE FLEET HERE</button>`;
    }
    const cities = CITIES.map((c, i) => ({ c, i })).filter(({ c }) => c.sector === this.sector);
    const [sh, shMax] = this.battle.shieldOf(this.sector);
    const units = s.orbit.filter((u) => u.sector === this.sector);
    const ships = s.fleet.filter((u) => u.sector === this.sector);
    const list = (layer: 'low' | 'high') => {
      const us = units.filter((u) => HUMAN[u.kind].layer === layer);
      return `<h3>${layer === 'low' ? 'LOW ORBIT' : 'HIGH ORBIT'} <span class="dim">${us.length}/${SLOTS[layer]}</span></h3>` +
        (us.length ? us.map((u) => this.unitRow(u, true)).join('') : '<small class="dim">EMPTY</small>');
    };
    const buy = [1, 2, 3].map((gen) => {
      const kinds = HUMAN_KINDS.filter((k) => HUMAN[k].gen === gen);
      const any = kinds.some((k) => unlocked(s, k));
      return `<h3 class="gen${gen}">${GEN_NAME[gen]}</h3>` + (any ? kinds.filter((k) => unlocked(s, k)).map((k) => this.buyRow(k)).join('') : `<small class="dim">RESEARCH ${FIELDS[gen - 1].name} TO UNLOCK</small>`);
    }).join('');
    const have = defenceIn(s, this.sector);
    const warn = this.mode === 'plan' && this.th.threatened.has(this.sector)
      ? `<p class="warn">▲ THE NEXT WAVE COMES OVER THIS SECTOR. ${have >= SUGGESTED_DEFENCE ? `${have} SATELLITES READY.` : `PUT AT LEAST ${SUGGESTED_DEFENCE} SATELLITES HERE (${have}/${SUGGESTED_DEFENCE}).`}</p>` : '';
    return `${grid}<h2>${d.name}</h2>${warn}
      <div class="cities">${cities.map(({ c, i }) => `<div class="unit"><span class="${s.cities[i] <= 0 ? 'red' : ''}">${s.cities[i] <= 0 ? '✖ ' : ''}${c.name}</span>${this.bar10(s.cities[i] / CITY_HP, `data-hp="c:${i}"`)}</div>`).join('')}
      ${shMax ? `<div class="unit"><span>SHIELD</span>${this.bar10(sh / shMax, 'data-hp="s:0"')}</div>` : ''}</div>
      ${this.bulkHtml(units)}${list('low')}${list('high')}${this.pullHtml()}
      ${ships.length ? `<h3>FLEET HERE</h3>${ships.map((u) => this.unitRow(u, false)).join('')}` : ''}
      <h3 class="deploy-h">DEPLOY HERE ${this.mode === 'battle' ? '<span class="dim">(ARRIVES IN SECONDS)</span>' : ''}</h3>${buy}`;
  }

  /** Under a sector's code in the grid: what is there, as low · high orbit and ▲ ships. */
  private sectorCount(sec: SectorId): string {
    const ships = this.s.fleet.filter((u) => u.sector === sec).length;
    // Away from Earth only the fleet is there.
    if (this.th.worldId !== 'earth') return `<small class="${ships ? '' : 'none'}">${ships ? `▲${ships}` : 'EMPTY'}</small>`;
    const low = this.s.orbit.filter((u) => u.sector === sec && HUMAN[u.kind].layer === 'low').length;
    const high = this.s.orbit.filter((u) => u.sector === sec && HUMAN[u.kind].layer === 'high').length;
    if (!low && !high && !ships) return '<small class="none">EMPTY</small>';
    return `<small>${low}·${high}${ships ? ` ▲${ships}` : ''}</small>`;
  }

  /** The grid button's hover: every unit in the sector, by name. */
  private sectorTip(sec: SectorId): string {
    const count = new Map<string, number>();
    for (const u of [...this.s.orbit, ...this.s.fleet]) if (u.sector === sec) count.set(HUMAN[u.kind].name, (count.get(HUMAN[u.kind].name) ?? 0) + 1);
    const head = `${SECTOR_DEFS[sec].name}: LOW · HIGH ORBIT${this.s.fleet.length ? ' ▲ SHIPS' : ''}`;
    return count.size ? `${head}&#10;${[...count].map(([n, k]) => `${k} × ${n}`).join('&#10;')}` : `${head}&#10;NOTHING HERE YET`;
  }

  /**
   * Bring satellites and platforms over from other sectors: closed it is one
   * button, open it lists them by sector, each one click away.
   */
  private pullHtml(): string {
    const others = this.s.orbit.filter((u) => u.sector !== this.sector);
    if (!others.length) return '';
    if (!this.pullOpen) return `<button type="button" class="buy wide plain" data-act="pull-open">⇄ MOVE UNITS HERE FROM OTHER SECTORS (${others.length})</button>`;
    const by = new Map<SectorId, Unit[]>();
    for (const u of others) by.set(u.sector, [...(by.get(u.sector) ?? []), u]);
    const here = SECTOR_DEFS[this.sector].short;
    const rows = [...by].sort(([a], [b]) => a - b).map(([sec, us]) => `<div class="pull-sec"><span class="dim">FROM ${SECTOR_DEFS[sec].short}${this.th.threatened.has(sec) ? ' <i class="red">▲ UNDER THREAT</i>' : ''}</span>${us.map((u) => {
      const lock = moveLock(this.s, u.id, this.sector);
      const fuel = moveCost(this.s, u.id, this.sector);
      return `<div class="unit"><span>${HUMAN[u.kind].name}</span>${this.bar10(this.battle.unitHp(u.id) ?? u.hp / HUMAN[u.kind].hp, `data-hp="u:${u.id}"`)}<button type="button" class="x pull" data-pull="${u.id}" ${lock ? 'disabled' : ''} data-tip="${lock ?? `MOVE TO ${here}${fuel ? `: ${fuel} DAYS OF FUEL` : ': FREE, A NEIGHBOUR'}`}">TO ${here}${fuel ? ` · ${fuel} D` : ''}</button></div>`;
    }).join('')}</div>`).join('');
    return `<h3>MOVE UNITS HERE <button type="button" class="x" data-act="pull-close">CLOSE</button></h3>${rows}`;
  }

  /** A unit's line: name, health, a one-click upgrade (cost on hover) and scrap. */
  private unitRow(u: Unit, canScrap: boolean, extra = ''): string {
    const to = bestRefit(this.s, u);
    const c = to ? refitCost(this.s, u, to) : 0;
    const up = to ? `<button type="button" class="x up" data-refit="${u.id}" data-to="${to}" data-cost="${c}" data-tip="UPGRADE TO ${HUMAN[to].name} · ${c} D" ${this.s.days < c ? 'disabled' : ''}>▲</button>` : '';
    return `<div class="unit"><span>${HUMAN[u.kind].name}</span>${this.bar10(this.battle.unitHp(u.id) ?? u.hp / HUMAN[u.kind].hp, `data-hp="u:${u.id}"`)}${up}${canScrap ? `<button type="button" class="x mv ${this.moving === u.id ? 'on' : ''}" data-move="${u.id}" data-tip="MOVE TO ANOTHER SECTOR: FREE TO A NEIGHBOUR, FARTHER BURNS FUEL">⇄</button>` : ''}${extra}${canScrap ? `<button type="button" class="x" data-scrap="${u.id}" data-tip="SCRAP: HALF ITS COST BACK">✖</button>` : ''}</div>`;
  }

  /** One button for an upgrade that several units in the sector can take. */
  private bulkHtml(units: Unit[]): string {
    const by = new Map<HumanKind, Unit[]>();
    for (const u of units) {
      const k = bestRefit(this.s, u);
      if (k) by.set(k, [...(by.get(k) ?? []), u]);
    }
    const rows = [...by].filter(([, us]) => us.length > 1).map(([k, us]) => {
      const c = us.reduce((a, u) => a + refitCost(this.s, u, k), 0);
      return `<button type="button" class="buy wide" data-refit-all="${k}" data-cost="${c}" ${this.s.days < c ? 'disabled' : ''}>▲ UPGRADE ALL ${us.length} TO ${HUMAN[k].name} · ${c} D</button>`;
    }).join('');
    return rows ? `<h3>UPGRADES</h3>${rows}` : '';
  }

  private buyRow(k: HumanKind): string {
    const d = HUMAN[k];
    const lock = deployLock(this.s, k, this.sector);
    const stats = d.dmg ? `DMG ${d.dmg * (d.rate || 1) >= 10 ? Math.round(d.dmg * d.rate) : (d.dmg * d.rate).toFixed(1)}/S · RNG ${d.range}` : '';
    return `<div class="item"><div class="row"><div><div>${d.name}</div><small>${d.text}${stats ? `<br><span class="dim">HP ${d.hp} · ${stats}</span>` : ''}</small></div>
      <button type="button" class="buy" data-deploy="${k}" ${!lock || lock === 'NOT ENOUGH DAYS' ? `data-cost="${unitCost(this.s, k)}"` : ''} ${lock ? 'disabled' : ''} title="${lock ?? ''}">${unitCost(this.s, k)} D</button></div></div>`;
  }

  private researchHtml(): string {
    const s = this.s;
    const busy = this.mode === 'battle';
    return (busy ? '<p class="dim">LABS WORK BETWEEN WAVES. RESEARCH WHEN THE WAVE IS OVER.</p>' : '') + FIELDS.map((f) => {
      const t = s.research[f.id];
      const cost = researchCost(s, f.id);
      const lock = researchLock(s, f.id);
      const next = f.tiers[t];
      const pips = f.tiers.map((x, i) => `<i class="${i < t ? 'on' : ''}" title="${x.name}"></i>`).join('');
      return `<div class="item">
        <div class="row"><b>${f.name}</b><span class="pips">${pips}</span></div>
        ${next ? `<div class="row"><div><div>${next.name}</div><small>${next.text}</small></div>
          ${lock && lock !== 'COMPLETE' ? `<small class="dim">${lock}</small>` : `<button type="button" data-research="${f.id}" class="buy" ${busy ? '' : `data-cost="${cost}"`} ${busy || s.days < cost! ? 'disabled' : ''}>${cost} D</button>`}</div>` : '<small class="dim">COMPLETE</small>'}
      </div>`;
    }).join('');
  }

  private fleetHtml(): string {
    const s = this.s;
    if (!s.fleet.length) return `<p class="dim">NO FLEET YET. ${s.research.fleet ? 'BUILD GEN 3 SHIPS FROM A SECTOR.' : 'RESEARCH GEN 3: FLEET FIRST.'}</p>`;
    const by = new Map<SectorId, typeof s.fleet>();
    for (const u of s.fleet) by.set(u.sector, [...(by.get(u.sector) ?? []), u]);
    const d = SECTOR_DEFS[this.sector];
    return `<p>SELECTED SECTOR: <b>${d.name}</b></p>
      <button type="button" class="buy wide plain" data-act="fleet-here">▲ MOVE ALL SHIPS TO ${d.short}</button>
      ${[...by].map(([sec, list]) => `<h3>OVER ${SECTOR_DEFS[sec].name}</h3>` + list.map((u) => this.unitRow(u, false, sec !== this.sector ? `<button type="button" class="x go-s" data-ship="${u.id}" title="Send to ${d.short}">TO ${d.short}</button>` : '')).join('')).join('')}`;
  }

  // ------------------------------------------------------------ input

  private click(e: Event): void {
    const t = (e.target as HTMLElement).closest('button');
    if (!t) return;
    const ds = t.dataset;
    if (ds.tab) {
      sfx.click();
      this.tab = ds.tab as Tab;
      this.renderPanel(true);
    } else if (ds.sector !== undefined) {
      sfx.click();
      this.select(Number(ds.sector));
    } else if (ds.deploy) {
      const u = deploy(this.s, ds.deploy as HumanKind, this.sector);
      if (u) {
        sfx.coin();
        track('deploy', { unit: u.kind, sector: SECTOR_DEFS[u.sector].short, in_battle: this.mode === 'battle', wave: this.s.wave + 1, days_left: Math.floor(this.s.days) });
        this.battle.deployed(u);
        this.changed();
      } else sfx.deny();
    } else if (ds.refit) {
      const was = [...this.s.orbit, ...this.s.fleet].find((x) => x.id === Number(ds.refit))?.kind;
      const u = refit(this.s, Number(ds.refit), ds.to as HumanKind);
      if (u) {
        track('upgrade', { from: was, to: u.kind, in_battle: this.mode === 'battle' });
        sfx.coin();
        this.battle.refitted(u);
        this.alert(`UPGRADED TO ${HUMAN[u.kind].name}`);
        this.onRefit?.(u);
        this.changed();
      } else sfx.deny();
    } else if (ds.refitAll) {
      const to = ds.refitAll as HumanKind;
      const us = this.s.orbit.filter((u) => u.sector === this.sector && bestRefit(this.s, u) === to);
      let n = 0;
      for (const x of us) {
        const u = refit(this.s, x.id, to);
        if (!u) break;
        this.battle.refitted(u);
        this.onRefit?.(u);
        n++;
      }
      if (n) {
        sfx.coin();
        track('upgrade_all', { to, count: n, in_battle: this.mode === 'battle' });
        this.alert(`${n} UPGRADED TO ${HUMAN[to].name}`);
        this.changed();
      } else sfx.deny();
    } else if (ds.move) {
      sfx.click();
      const id = Number(ds.move);
      this.moving = this.moving === id ? -1 : id;
      this.renderPanel(true);
    } else if (ds.pull) {
      // Pull a unit from another sector into this one.
      this.moving = Number(ds.pull);
      this.moveTo(this.sector);
    } else if (ds.act === 'pull-open' || ds.act === 'pull-close') {
      sfx.click();
      this.pullOpen = ds.act === 'pull-open';
      this.renderPanel(true);
    } else if (ds.act === 'move-cancel') {
      sfx.click();
      this.moving = -1;
      this.renderPanel(true);
    } else if (ds.scrap) {
      sfx.click();
      const id = Number(ds.scrap);
      track('scrap', { unit: this.s.orbit.find((x) => x.id === id)?.kind, in_battle: this.mode === 'battle' });
      this.battle.scrapped(id);
      scrap(this.s, id);
      this.changed();
    } else if (ds.research) {
      const before = new Set(HUMAN_KINDS.filter((k) => unlocked(this.s, k)));
      if (this.mode !== 'battle' && buyResearch(this.s, ds.research as never)) {
        sfx.coin();
        track('research', { field: ds.research, tier: this.s.research[ds.research as keyof Save['research']], wave: this.s.wave + 1 });
        for (const k of HUMAN_KINDS.filter((x) => !before.has(x) && unlocked(this.s, x))) {
          const n = refitCandidates(this.s, k).filter((u) => HUMAN[u.kind].gen === HUMAN[k].gen).length;
          this.alert(n ? `${HUMAN[k].name} READY. UPGRADE ${n} UNIT${n > 1 ? 'S' : ''} WITH ▲ IN THE SECTOR TAB` : `${HUMAN[k].name} READY TO DEPLOY`);
        }
        this.changed();
      } else sfx.deny();
    } else if (ds.ship) {
      sfx.click();
      this.battle.moveFleet(this.sector, [Number(ds.ship)]);
      this.changed();
    } else if (ds.speed !== undefined) {
      sfx.click();
      this.battle.speed = Number(ds.speed);
      this.renderBar();
    } else if (ds.act === 'fleet-here') {
      sfx.click();
      this.battle.moveFleet(this.sector);
      track('fleet_move', { to: SECTOR_DEFS[this.sector].short, ships: this.s.fleet.length, in_battle: this.mode === 'battle' });
      this.alert(`FLEET MOVING TO ${SECTOR_DEFS[this.sector].name}`);
      this.changed();
    } else if (ds.act === 'start') this.onStart?.();
    else if (ds.act === 'solar') this.onSolar?.();
    else if (ds.act === 'menu') this.onMenu?.();
  }

  private changed(): void {
    this.onChange?.();
    this.renderTop();
    this.renderPanel(true);
    this.renderBar();
  }
}
