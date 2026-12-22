/**
 * Fist fighting you learn. Bare-handed, the attack button runs a combo chain: keep pressing in rhythm
 * and each press throws the next move. Everyone can jab; every further link is a STREET MOVES skill,
 * learned in order with skill points once your level allows it (skills.ts, K).
 */
import { PFX } from '../render/fx';
import { angDiff } from '../util';
import { damageChar, damageCar } from './combat';
import type { Game } from './game';
import { SKILLS } from './skills';
import { ST, type Char } from './types';

export interface Move {
  name: string;
  dmg: number;
  range: number;
  /** Half-angle of the strike arc (radians); kicks sweep wider. */
  arc: number;
  /** How many people one strike can hit. */
  hits: number;
  /** Seconds before the next press counts, and the strike's animation length. */
  cd: number;
  /** Knockback multiplier; >= 3 always knocks down. */
  kb: number;
  color: string;
}

/** The chain, in order. Index + 1 is the char's `move` (0 = not a combo move). */
export const MOVES: Move[] = [
  { name: 'JAB', dmg: 10, range: 1.3, arc: 1.0, hits: 1, cd: 0.2, kb: 0.6, color: '#ffffff' },
  { name: 'CROSS', dmg: 13, range: 1.35, arc: 1.0, hits: 1, cd: 0.24, kb: 1, color: '#ffe36a' },
  { name: 'FRONT KICK', dmg: 18, range: 1.75, arc: 0.9, hits: 1, cd: 0.32, kb: 1.6, color: '#7dff6a' },
  { name: 'ROUNDHOUSE', dmg: 22, range: 1.9, arc: 1.6, hits: 3, cd: 0.36, kb: 1.4, color: '#6af2ff' },
  { name: 'SPINNING KICK', dmg: 28, range: 2.0, arc: Math.PI, hits: 4, cd: 0.42, kb: 1.8, color: '#ff7ad9' },
  { name: 'STEAM UPPERCUT', dmg: 42, range: 1.45, arc: 1.1, hits: 1, cd: 0.55, kb: 3, color: '#ffb02e' },
];

/** Seconds after a move's recovery in which the next press continues the chain. */
const WINDOW = 0.45;

/** How many links of the chain the player can throw: the jab plus each move learned, in order. */
export function chainLength(owned: Set<string>): number {
  let n = 1;
  for (const k of SKILLS.filter((x) => x.move).sort((x, y) => x.move! - y.move!)) { if (!owned.has(k.id)) break; n++; }
  return n;
}

/** Level-up lines for moves that become learnable exactly at this level. */
export const movesAt = (level: number) => SKILLS.filter((s) => s.move && s.minLevel === level).map((s) => `NEW MOVE TO LEARN: ${s.name}`);

/** One press of the attack button bare-handed. */
export function fistAttack(g: Game, p: Char): void {
  if (p.cooldown > 0) return;
  const len = chainLength(g.progress.owned);
  const step = p.comboT > 0 && p.combo < len ? p.combo : 0; // next link, or start over
  const m = MOVES[step];
  p.combo = step + 1;
  p.move = step + 1;
  p.cooldown = m.cd * g.progress.stats.fireRate;
  p.attackT = m.cd;
  p.comboT = p.cooldown + WINDOW;

  const st = g.progress.stats;
  const fx = Math.cos(p.heading), fz = Math.sin(p.heading);
  // Later links hit a little harder for keeping the rhythm.
  const dmg = m.dmg * st.meleeDmg * (1 + step * 0.04);
  const targets: [Char, number][] = [];
  for (const t of g.chars) {
    if (!t.active || t === p || t.state === ST.inCar || t.state === ST.dead) continue;
    const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
    if (d > m.range + 0.35 || d < 0.01) continue;
    if (m.arc < Math.PI && Math.abs(angDiff(p.heading, Math.atan2(dz, dx))) > m.arc) continue;
    targets.push([t, d]);
  }
  targets.sort((a, b) => a[1] - b[1]);
  const hit = targets.slice(0, m.hits).map((x) => x[0]);
  if (hit.length) {
    for (const t of hit) {
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
      const kx = m.arc >= 1.5 ? dx / d : fx, kz = m.arc >= 1.5 ? dz / d : fz;
      damageChar(g, t, dmg, p, kx * m.kb, kz * m.kb, true);
      if (m.kb >= 3 && t.state !== ST.dead) { t.state = ST.down; t.stateT = 0; }
    }
    g.sfx.punch();
    if (step >= 2) g.sfx.punch();
    if (step >= 1) {
      const t = hit[0];
      g.popups.push({ x: t.x, z: t.z, text: `x${step + 1} ${m.name}`, color: m.color, t: 0 });
      g.addScore(15 * step, t.x, t.z);
    }
    if (step === MOVES.length - 1) {
      g.shake = Math.min(1, g.shake + 0.4);
      g.fx.emit(PFX.steam, hit[0].x, 1.4, hit[0].z, 10);
    }
    return;
  }
  // Nobody there: a kick or punch into a car door dents it.
  for (const car of g.cars) {
    if (!car.active || Math.hypot(car.x - p.x, car.z - p.z) > car.spec.len / 2 + 1) continue;
    damageCar(g, car, dmg * 0.3, p);
    g.sfx.punch();
    return;
  }
  g.sfx.whoosh();
}

/** Per tick: the chain window runs out. */
export function tickCombo(p: Char, dt: number): void {
  if (p.comboT > 0 && (p.comboT -= dt) <= 0) { p.comboT = 0; p.combo = 0; }
  if (p.attackT <= 0) p.move = 0;
}
