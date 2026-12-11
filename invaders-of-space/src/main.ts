import '@fontsource/press-start-2p';
import './style.css';

import { setQuiet, unlockAudio } from './audio';
import { Battle } from './battle/sim';
import { Theater } from './battle/theater';
import { TITLE } from './game/config';
import { SECTORS } from './game/sectors';
import { DEFEND, clearSave, deploy, finishBattle, hiScore, load, newGame, store, type Mission, type Save } from './game/state';
import type { HumanKind } from './game/units';
import { planBattle } from './game/waves';
import { Command } from './ui/command';
import { clearScreen, debriefScreen, endScreen, menuScreen, pauseScreen, storyScreen, titleScreen } from './ui/screens';
import { SolarMap } from './ui/solarmap';
import { Tutorial } from './ui/tutorial';

/**
 * The game's flow: title -> story -> command (deploy, research) -> wave ->
 * debrief -> command ... with assaults on other worlds once the fleet
 * exists, until the mothership falls or Earth does.
 */

document.title = TITLE;
const app = document.getElementById('app')!;
const host = document.createElement('div');
host.className = 'theater';
app.append(host);
const th = new Theater(host);
const cmd = new Command(app, th);
cmd.hide();
const solar = new SolarMap(app);
const tut = new Tutorial(app, cmd);
tut.onChange = () => save && store(save);

let save: Save | null = null;
let battle: Battle | null = null;
let demo = false;
let last = performance.now();
let frames = 0;

function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!host.hidden) {
    battle?.update(dt);
    th.render(dt);
    cmd.update();
    if (++frames % 6 === 0) tut.update();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------------------------------------------------------- attract mode

/** The title's backdrop: a defended Earth under a mid-war attack. */
function startDemo(): void {
  const s = newGame('normal');
  s.days = 99999;
  s.research = { orbital: 3, platforms: 4, fleet: 4, propulsion: 0, industry: 0, intel: 0 };
  const put = (k: HumanKind, n: number, sectors: number[]) => sectors.forEach((sec) => { for (let i = 0; i < n; i++) deploy(s, k, sec); });
  put('ksat', 3, [...Array(SECTORS).keys()]);
  put('lsat', 2, [0, 2, 4, 6]);
  put('station', 1, [1, 3, 5, 7]);
  put('rail', 1, [0, 2]);
  put('frigate', 2, [0]);
  put('destroyer', 1, [0]);
  put('wing', 2, [0]);
  s.wave = 9;
  s.alienTech = 13;
  demo = true;
  setQuiet(true);
  th.setWorld('earth');
  battle?.dispose();
  battle = new Battle(th, s, planBattle(s, DEFEND), { onEnd: () => demo && startDemo() });
  th.controls.autoRotate = true;
  th.controls.autoRotateSpeed = 0.35;
}

// ------------------------------------------------------------------ flow

async function title(): Promise<void> {
  solar.close();
  cmd.hide();
  host.hidden = false;
  th.home();
  tut.bind(null);
  startDemo();
  const choice = await titleScreen(hiScore(), load());
  setQuiet(false);
  demo = false;
  th.controls.autoRotate = false;
  clearScreen();
  battle?.dispose();
  battle = null;
  if (choice.action === 'continue') {
    save = load()!;
    command();
    return;
  }
  clearSave();
  save = newGame(choice.difficulty);
  store(save);
  await storyScreen(save.start);
  command();
}

/** Between battles, at Earth: deploy, research, plan. */
function command(): void {
  const s = save!;
  solar.close();
  host.hidden = false;
  th.setWorld('earth');
  th.paintCities(s.cities);
  battle?.dispose();
  battle = new Battle(th, s, null);
  cmd.bind(s, battle, 'plan');
  tut.bind(s);
}

function fight(m: Mission): void {
  const s = save!;
  solar.close();
  host.hidden = false;
  th.setWorld(m.world);
  th.paintCities(s.cities);
  const plan = planBattle(s, m);
  // An assault: the fleet arrives over the sector opposite the core.
  const arrive = (plan.coreSector + 4) % SECTORS;
  if (m.kind === 'assault') for (const u of s.fleet) u.sector = arrive;
  battle?.dispose();
  battle = new Battle(th, s, plan, {
    onDays: (n, at) => {
      const p = th.toScreen(at);
      if (p) cmd.popup(`+${n}`, p.x, p.y);
    },
    onCity: (name) => cmd.alert(`${name} HAS FALLEN`, 'red'),
    onAlert: (t) => cmd.alert(t, /LOST|FALLEN|HOSTILES/.test(t) ? 'red' : ''),
    // Swing round to where they arrive, unless the player is looking somewhere on purpose.
    onArrive: (sec) => {
      if (performance.now() - th.touched > 8000) cmd.select(sec, true);
    },
    onEnd: async (r) => {
      const d = finishBattle(s, m, r);
      store(s);
      cmd.hide();
      await debriefScreen(d, s, r.won);
      clearScreen();
      if (s.over) {
        clearSave();
        await endScreen(s, hiScore(s.score));
        void title();
      } else command();
    },
  });
  cmd.bind(s, battle, 'battle');
  tut.bind(s);
  cmd.alert(`${plan.title}: ${plan.subtitle}`);
  th.home();
  if (m.kind === 'assault') cmd.select(arrive, true);
}

cmd.onStart = () => {
  unlockAudio();
  fight(DEFEND);
};
cmd.onChange = () => save && store(save);
cmd.onSolar = () => {
  host.hidden = true;
  cmd.hide();
  solar.open(save!);
};
solar.onBack = () => command();
solar.onAssault = (m) => fight(m);
cmd.onMenu = async () => {
  if (battle?.running) return pause();
  const a = await menuScreen();
  if (a === 'tutorial') tut.restart();
  if (a === 'title') {
    store(save!);
    void title();
  }
};

let pausedSpeed = 1;
async function pause(): Promise<void> {
  if (!battle?.running) return;
  pausedSpeed = battle.speed || 1;
  battle.speed = 0;
  const a = await pauseScreen();
  if (!battle) return;
  battle.speed = pausedSpeed;
  if (a === 'retreat') battle.debugEnd(false);
}

addEventListener('keydown', (e) => {
  if (!battle?.running || demo || document.querySelector('.screen')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (battle.speed) {
      pausedSpeed = battle.speed;
      battle.speed = 0;
    } else battle.speed = pausedSpeed;
  } else if (e.code === 'Escape' || e.code === 'KeyP') void pause();
  else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') battle.speed = pausedSpeed = Number(e.code.slice(5));
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && battle?.running && !demo && battle.speed) void pause();
});

// Testing hooks, in development only.
if (import.meta.env.DEV) {
  Object.assign(window, {
    ios: {
      win: () => battle?.debugEnd(true),
      lose: () => battle?.debugEnd(false),
      save: () => save,
      /** Give the fleet some ships and attack a world: ios.jump('moon', 1). */
      jump: (world: Mission['world'], stage = 0, tech = 10) => {
        demo = false;
        setQuiet(false);
        th.controls.autoRotate = false;
        save = save ?? newGame('normal');
        save.wave = 12;
        save.alienTech = tech;
        save.days = 99999;
        save.research.fleet = 5;
        for (const k of ['frigate', 'frigate', 'ion', 'destroyer', 'carrier', 'wing'] as HumanKind[]) deploy(save, k, 0);
        clearScreen();
        fight({ kind: 'assault', world, stage });
      },
    },
  });
}

void title();
