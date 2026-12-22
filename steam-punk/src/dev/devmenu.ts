/**
 * DEV ONLY test menu (` or F9 to toggle). main.ts imports this behind `import.meta.env.DEV`, so it never
 * ships in a production build. One click sets the run up for testing: a high-level character with
 * every skill, all jobs done, the whole map discovered, five stars, a full arsenal, a mountain of yen.
 * Progress changes are saved like normal play (hold R on the title, or ROOKIE here, to wipe them).
 */
import { makeItem } from '../game/gear';
import type { Game } from '../game/game';
import { JOB_KINDS } from '../game/missions';
import { MAX_LEVEL, pointsFor, type Progress } from '../game/progress';
import { SKILLS } from '../game/skills';
import { WEAPON, WEAPONS } from '../game/types';
import { ENTRY_NAMES } from '../map';

const CAPSTONES = SKILLS.filter((s) => s.capstone);

export function installDevMenu(g: Game): void {
  const root = document.createElement('div');
  root.style.cssText = [
    'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:50;display:none',
    'background:#1b1036ee;border:2px solid #ff7ad9;box-shadow:0 0 0 2px #000,4px 4px 0 #000',
    'color:#fff;font:12px/1.3 ui-monospace,Menlo,monospace;padding:8px 10px;width:560px;max-height:92vh;overflow:auto',
  ].join(';');
  document.body.appendChild(root);
  let status = '';

  const P = (): Progress => g.progress;
  const live = () => g.phase === 'play' && g.player.active;

  // ------------------------------------------------------------------ actions
  const setLevel = (l: number) => {
    const p = P();
    l = Math.max(1, Math.min(MAX_LEVEL, l));
    p.xp = p.xpForLevel(l);
    p.level = l;
    let pts = 0;
    for (let i = 2; i <= l; i++) pts += pointsFor(i);
    // Fresh points for the new level, minus what the owned skills already cost.
    p.points = Math.max(0, pts - SKILLS.filter((s) => p.owned.has(s.id)).reduce((a, s) => a + s.cost, 0));
    commit(`LEVEL ${l}`);
  };
  const allSkills = (capId: string) => {
    const p = P();
    for (const s of SKILLS) if (!s.capstone || s.id === capId) p.owned.add(s.id);
    for (const c of CAPSTONES) if (c.id !== capId) p.owned.delete(c.id);
    commit(`ALL SKILLS + ${SKILLS.find((s) => s.id === capId)?.name}`);
  };
  const clearSkills = () => { const p = P(); p.owned.clear(); setLevel(p.level); };
  const allJobs = (n: number) => {
    const p = P();
    for (const k of JOB_KINDS) { p.jobs[k.kind] = n; p.serial[k.kind] = n; }
    commit(n ? `ALL JOBS DONE x${n}` : 'JOB HISTORY CLEARED');
  };
  const discover = () => {
    const p = P();
    for (const d of g.map.districts) p.districts.add(d.name);
    ENTRY_NAMES.forEach((_, t) => p.visitedTypes.add(t));
    p.visitedTypes.add(100);
    g.map.buildings.forEach((b, i) => { if (b.entry) p.seen.add(i); });
    commit('MAP: EVERY AREA AND DOOR DISCOVERED');
  };
  const arsenal = () => {
    for (let w = 0; w < WEAPONS.length; w++) g.ammo[w] = WEAPONS[w].melee ? 1 : WEAPONS[w].ammo * 5;
    if (g.player.active) { g.player.weapon = WEAPON.sniper; g.player.armor = P().stats.armorMax; }
    status = 'ALL WEAPONS, 5x AMMO, FULL ARMOUR';
  };
  const money = (n: number) => { g.money += n; status = `+¥${n.toLocaleString()}`; };
  const stars = (n: number) => {
    if (!live()) { status = 'START OR RESUME A RUN FIRST (STARS ARE PER RUN)'; return; }
    g.setWanted(n);
    status = `${n} STARS`;
  };
  const heal = () => { const p = g.player; p.hp = P().stats.maxHp; p.armor = P().stats.armorMax; status = 'HEALED'; };
  const rookie = () => { P().reset(); g.money = 300; for (let w = 1; w < g.ammo.length; w++) g.ammo[w] = 0; g.player.weapon = WEAPON.fists; status = 'FRESH LEVEL 1, PROGRESS WIPED'; };
  const preset = (name: string, f: () => void) => { f(); status = `PRESET: ${name}`; };

  function commit(msg: string) {
    const p = P();
    p.recompute();
    p.missions.refresh();
    p.refreshPois();
    p.save();
    if (g.player.active) g.player.hp = p.stats.maxHp;
    status = msg;
  }

  // ------------------------------------------------------------------ layout
  type B = [string, () => void, string?];
  const rows = (): [string, B[]][] => [
    ['PRESETS', [
      ['ROOKIE', rookie, '#8a83aa'],
      ['VETERAN', () => preset('VETERAN', () => { setLevel(20); allJobs(3); arsenal(); money(20000); }), '#6af2ff'],
      ['LEGEND', () => preset('LEGEND', () => { setLevel(50); allSkills('cap_berserker'); allJobs(10); discover(); arsenal(); money(1_000_000); }), '#ffb02e'],
      ['MOST WANTED', () => preset('MOST WANTED', () => { setLevel(35); arsenal(); heal(); stars(5); }), '#ff4f6a'],
    ]],
    ['LEVEL', [1, 5, 10, 20, 30, 40, 50].map((l): B => [`${l}`, () => setLevel(l)]).concat([['+1', () => setLevel(P().level + 1)], ['+10 PTS', () => { P().points += 10; commit('+10 SKILL POINTS'); }]])],
    ['SKILLS', (CAPSTONES.map((c): B => [`ALL + ${c.name}`, () => allSkills(c.id)]) as B[]).concat([['CLEAR', clearSkills, '#8a83aa']])],
    ['JOBS', [['ALL DONE x1', () => allJobs(1)], ['ALL DONE x10', () => allJobs(10)], ['CLEAR', () => allJobs(0), '#8a83aa']]],
    ['MAP', [['DISCOVER ALL', discover]]],
    ['WANTED', [0, 1, 2, 3, 4, 5].map((s): B => [s ? '★'.repeat(s) : 'CLEAR', () => stars(s), s >= 4 ? '#ff4f6a' : undefined])],
    ['HEALTH', [['HEAL + ARMOUR', heal, '#8affc1'], ['GOD MODE ' + (g.god ? 'ON' : 'OFF'), () => { g.god = !g.god; if (g.god) heal(); status = g.god ? 'GOD MODE ON: NO DAMAGE TO YOU OR YOUR CAR' : 'GOD MODE OFF'; }, g.god ? '#ffe36a' : '#ff7ad9']]],
    ['WEAPONS', [['ALL + AMMO', arsenal]]],
    ['GEAR', [
      ['DROP 1 RANDOM', () => { const p = g.player; g.progress.gear.drop(g, p.x + 1.5, p.z, Math.floor(Math.random() * 5), P().level); status = 'LOOT DROPPED NEXT TO YOU'; }],
      ['DROP EPICS x4', () => { const p = g.player; for (let i = 0; i < 4; i++) g.progress.gear.drop(g, p.x + 1.5 + i, p.z + 1, 3, P().level + 2); status = '4 EPICS ON THE GROUND'; }, '#c25cff'],
      ['FULL LEGENDARY SET', () => { const gr = g.progress.gear; for (let s = 0; s < 8; s++) gr.worn[s] = makeItem(s, 4, Math.max(10, P().level)); gr.changed++; P().recompute(); P().save(); status = 'LEGENDARY SET WORN'; }, '#ff8c1a'],
      ['CLEAR', () => { g.progress.gear.clear(g); status = 'GEAR CLEARED'; }, '#8a83aa'],
    ]],
    ['MONEY', [['+¥10K', () => money(10_000)], ['+¥100K', () => money(100_000)], ['+¥1M', () => money(1_000_000)], ['ZERO', () => { g.money = 0; status = '¥0'; }, '#8a83aa']]],
  ];

  const render = () => {
    root.innerHTML = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;margin-bottom:6px;color:#ff7ad9;font-weight:bold';
    head.innerHTML = `<span>DEV TEST MENU</span><span style="color:#8a83aa">\` / F9 close</span>`;
    root.appendChild(head);
    const info = document.createElement('div');
    info.style.cssText = 'color:#c9b8ff;margin-bottom:6px';
    info.className = 'dev-info';
    info.textContent = infoText();
    root.appendChild(info);
    for (const [label, btns] of rows()) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:3px 0';
      const l = document.createElement('span');
      l.textContent = label;
      l.style.cssText = 'width:70px;color:#8affc1';
      row.appendChild(l);
      for (const [text, fn, col] of btns) {
        const b = document.createElement('button');
        b.textContent = text;
        b.style.cssText = `font:inherit;font-size:11px;padding:2px 6px;background:#2d1d5c;color:${col ?? '#fff'};border:1px solid ${col ?? '#6a5aa8'};cursor:pointer`;
        b.onclick = (e) => { e.stopPropagation(); fn(); render(); b.blur(); };
        row.appendChild(b);
      }
      root.appendChild(row);
    }
    if (status) {
      const s = document.createElement('div');
      s.style.cssText = 'margin-top:6px;color:#ffe36a';
      s.textContent = `> ${status}`;
      root.appendChild(s);
    }
  };

  function infoText(): string {
    const p = P();
    return `LV ${p.level}  PTS ${p.points}  SKILLS ${p.owned.size}/${SKILLS.length}  ¥${Math.round(g.money).toLocaleString()}  ★${g.wanted}  ${g.god ? 'GOD ' : ''}${live() ? 'IN RUN' : 'NOT IN A RUN (progress still applies)'}`;
  }

  const toggle = () => {
    const open = root.style.display === 'none';
    root.style.display = open ? '' : 'none';
    if (open) render();
  };
  addEventListener('keydown', (e) => { if (e.code === 'Backquote' || e.code === 'F9') { e.preventDefault(); toggle(); } });
  // Keep the header line fresh while open, and god mode topped up.
  setInterval(() => {
    if (g.god && g.player.active) { g.player.hp = P().stats.maxHp; g.player.armor = P().stats.armorMax; }
    const info = root.querySelector('.dev-info'); if (info && root.style.display !== 'none') info.textContent = infoText();
  }, 500);
  (window as unknown as { dev: unknown }).dev = { toggle, heal, god: () => { g.god = !g.god; return g.god; }, setLevel, allSkills, allJobs, discover, arsenal, money, stars };
}
