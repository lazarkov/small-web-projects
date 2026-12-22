import { PFX } from '../render/fx';
import { angDiff, rand } from '../util';
import { damageHeli, fireRocket, throwGrenade, type Heli } from './army';
import { PICK_CASH, type Game } from './game';
import { fistAttack } from './combo';
import { lookTrim } from './looks';
import { AI, CAR, isLaw, KIND, ST, WEAPON, WEAPONS, type Car, type Char } from './types';

/** Points for what the player does to whom (by KIND). */
const KILL_POINTS = [0, 100, 500, 250, 250, 800, 1000];

/**
 * One swing or shot with the character's current weapon, in the direction they face.
 * The player gets a gentle auto-aim (nearest target in a 25 degree cone).
 */
export function attack(g: Game, c: Char): void {
  const spec = WEAPONS[c.weapon];
  if (c.cooldown > 0) return;
  // The player's bare fists run the level-based combo chain.
  if (c.kind === KIND.player && c.weapon === WEAPON.fists) { fistAttack(g, c); return; }
  // NPCs fire slower than the player, automatics much slower: a gunfight should be survivable.
  const isPlayer = c.kind === KIND.player;
  const st = g.progress.stats;
  c.cooldown = spec.cooldown * (isPlayer ? st.fireRate : spec.cooldown < 0.2 ? 2.6 : 1.8);
  c.attackT = 0.25;
  const gunMul = isPlayer ? st.gunDmg : 1, spread = spec.spread * (isPlayer ? st.accuracy : 1);

  if (spec.melee) {
    let best: Char | null = null, bd = Infinity;
    for (const t of g.chars) {
      if (!t.active || t === c || t.state === ST.inCar || t.state === ST.dead) continue;
      const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
      if (d > spec.range + 0.35 || d < 0.01) continue;
      if (Math.abs(angDiff(c.heading, Math.atan2(dz, dx))) > 1.0) continue;
      if (d < bd) { bd = d; best = t; }
    }
    if (best) {
      damageChar(g, best, spec.damage * (isPlayer ? st.meleeDmg : 1), c, Math.cos(c.heading), Math.sin(c.heading), true);
      g.sfx.punch();
    } else {
      // Swing at a car door: dents, no glory.
      for (const car of g.cars) {
        if (!car.active || Math.hypot(car.x - c.x, car.z - c.z) > car.spec.len / 2 + 1) continue;
        damageCar(g, car, spec.damage * 0.3 * (isPlayer ? st.meleeDmg : 1), c);
        g.sfx.punch();
        return;
      }
      if (isPlayer) g.sfx.whoosh();
    }
    return;
  }

  if (isPlayer) {
    if (g.ammo[c.weapon] <= 0) { c.weapon = WEAPON.fists; return; }
    g.ammo[c.weapon]--;
  }
  let ang = c.heading;
  if (isPlayer) ang = autoAim(g, c, spec.range) ?? ang;
  else {
    const p = g.player;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    // Aim gets worse with distance and when the target is moving fast (driving).
    const dist = Math.hypot(px - c.x, pz - c.z), mov = p.car ? Math.hypot(p.car.vx, p.car.vz) : Math.hypot(p.vx, p.vz);
    ang = Math.atan2(pz - c.z, px - c.x) + (rand() - 0.5) * (0.22 + dist * 0.012 + mov * 0.02);
  }
  const muzzleX = c.x + Math.cos(ang) * 0.7, muzzleZ = c.z + Math.sin(ang) * 0.7;

  if (spec.projectile) {
    // Grenades are lobbed at the auto-aim target (or 14 m ahead); rockets fly straight.
    let ok: boolean;
    if (spec.projectile === 'grenade') {
      const t = isPlayer ? nearestInCone(g, c, spec.range) : g.player;
      const d = t ? Math.hypot(t.x - c.x, t.z - c.z) : 14;
      ok = throwGrenade(g, c, c.x + Math.cos(ang) * d, c.z + Math.sin(ang) * d);
    } else ok = fireRocket(g, c, ang);
    if (!ok && isPlayer) g.ammo[c.weapon]++;
    if (isPlayer) { g.shake = Math.min(1, g.shake + (spec.kick ?? 0)); alarm(g, c.x, c.z, 35, 1); g.crime(4, c.x, c.z); }
    return;
  }

  const n = spec.pellets ?? 1;
  for (let k = 0; k < n; k++) bullet(g, c, ang + (rand() - 0.5) * spread * 2, muzzleX, muzzleZ, spec, n > 1, gunMul);
  g.fx.emit(PFX.flash, muzzleX, 1.25, muzzleZ, n > 1 ? 3 : 1, 0);
  g.sfx.shot(c.weapon);
  if (isPlayer) {
    if (spec.kick) g.shake = Math.min(1, g.shake + spec.kick);
    alarm(g, c.x, c.z, 35, 1); g.crime(1.5, c.x, c.z);
  }
}

/** One bullet or pellet along `ang` from the muzzle: the first person, car or wall in the way. */
function bullet(g: Game, c: Char, ang: number, muzzleX: number, muzzleZ: number, spec: typeof WEAPONS[number], pellet: boolean, mul: number): void {
  const isPlayer = c.kind === KIND.player;
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let reach = spec.range * g.grid.ray(muzzleX, muzzleZ, muzzleX + dx * spec.range, muzzleZ + dz * spec.range);
  let hitChar: Char | null = null, hitCar: Car | null = null;
  for (const t of g.chars) {
    if (!t.active || t === c || t.state === ST.inCar || (t.state === ST.dead && !isPlayer)) continue;
    const tx = t.x - muzzleX, tz = t.z - muzzleZ;
    const along = tx * dx + tz * dz;
    if (along < 0 || along > reach) continue;
    const r = t.state === ST.down || t.state === ST.dead ? 0.35 : 0.45;
    if (Math.abs(tx * dz - tz * dx) < r) { reach = along; hitChar = t; hitCar = null; }
  }
  for (const car of g.cars) {
    if (!car.active || car === c.car) continue;
    const along = rayCar(car, muzzleX, muzzleZ, dx, dz, reach);
    if (along >= 0 && along < reach) { reach = along; hitCar = car; hitChar = null; }
  }
  // Helicopters fly over the walls: the player's shots reach them wherever the ray passes beneath.
  let hitHeli: Heli | null = null;
  if (isPlayer) {
    const full = Math.max(reach, spec.range);
    for (const h of g.army.helis) {
      if (!h.active || h.down) continue;
      const tx = h.x - muzzleX, tz = h.z - muzzleZ;
      const along = tx * dx + tz * dz;
      if (along < 0 || along > full || (along > reach && (hitChar || hitCar))) continue;
      if (Math.abs(tx * dz - tz * dx) < 2.4) { reach = along; hitHeli = h; hitChar = null; hitCar = null; }
    }
  }
  const ex = muzzleX + dx * reach, ez = muzzleZ + dz * reach;
  if (hitHeli) {
    g.fx.tracer(muzzleX, muzzleZ, ex, ez, spec.color, c.kind, 1.2, hitHeli.y);
    damageHeli(g, hitHeli, spec.damage * mul, c);
    return;
  }
  g.fx.tracer(muzzleX, muzzleZ, ex, ez, spec.color, c.kind);
  if (hitChar) damageChar(g, hitChar, spec.damage * mul, c, dx * (pellet ? 1.6 : 1), dz * (pellet ? 1.6 : 1), false);
  else if (hitCar) { damageCar(g, hitCar, spec.damage * mul, c); g.fx.emit(PFX.spark, ex, 1, ez, pellet ? 2 : 5); }
  else g.fx.emit(PFX.spark, ex, 1.1, ez, pellet ? 1 : 4);
}

/** Distance along a ray to a car's box, or -1. */
function rayCar(car: Car, ox: number, oz: number, dx: number, dz: number, max: number): number {
  const ca = Math.cos(car.heading), sa = Math.sin(car.heading);
  const rx = ox - car.x, rz = oz - car.z;
  const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
  const ldx = dx * ca + dz * sa, ldz = -dx * sa + dz * ca;
  const hx = car.spec.len / 2, hz = car.spec.wid / 2;
  let t0 = 0, t1 = max;
  for (const [o, d, h] of [[lx, ldx, hx], [lz, ldz, hz]]) {
    if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return -1; continue; }
    let a = (-h - o) / d, b = (h - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return -1;
  }
  return t0;
}

/** The person the player's auto-aim would pick (for lobbing a grenade at them). */
function nearestInCone(g: Game, c: Char, range: number): Char | null {
  let best: Char | null = null, bs = Infinity;
  for (const t of g.chars) {
    if (!t.active || t === c || t.state === ST.inCar || t.state === ST.dead) continue;
    const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
    if (d > range) continue;
    const off = Math.abs(angDiff(c.heading, Math.atan2(dz, dx)));
    if (off > 0.42) continue;
    const sc = d * (1 + off * 3) * (t.hostile ? 0.5 : 1);
    if (sc < bs) { bs = sc; best = t; }
  }
  return best;
}

function autoAim(g: Game, c: Char, range: number): number | null {
  let best: number | null = null, bs = Infinity;
  for (const t of g.chars) {
    if (!t.active || t === c || t.state === ST.inCar || t.state === ST.dead) continue;
    const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
    if (d > range) continue;
    const a = Math.atan2(dz, dx);
    const off = Math.abs(angDiff(c.heading, a));
    if (off > 0.42) continue;
    const s = d * (1 + off * 3) * (t.hostile ? 0.5 : 1);
    if (s < bs && g.grid.ray(c.x, c.z, t.x, t.z) >= 1) { bs = s; best = a; }
  }
  for (const h of g.army.helis) {
    if (!h.active || h.down) continue;
    const dx = h.x - c.x, dz = h.z - c.z, d = Math.hypot(dx, dz);
    if (d > range + 2) continue;
    const a = Math.atan2(dz, dx), off = Math.abs(angDiff(c.heading, a));
    if (off > 0.42) continue;
    const s = d * (1 + off * 3) * 0.5;
    if (s < bs) { bs = s; best = a; }
  }
  return best;
}

/** People within r of (x, z) run away (gunfire, explosions, mayhem). */
export function alarm(g: Game, x: number, z: number, r: number, chance: number): void {
  for (const t of g.chars) {
    if (!t.active || t.kind !== KIND.ped || t.hostile || t.state === ST.dead || t.state === ST.down || t.state === ST.inCar) continue;
    if (Math.hypot(t.x - x, t.z - z) > r || rand() > chance) continue;
    t.state = ST.flee; t.stateT = 0; t.fx = x; t.fz = z;
  }
}

export function damageChar(g: Game, t: Char, dmg: number, from: Char | null, dx: number, dz: number, melee: boolean): void {
  if (t.state === ST.dead || !t.active) return;
  const byPlayer = from?.kind === KIND.player;
  if (t.kind === KIND.player) {
    if (g.phase !== 'play' || g.god) return;
    dmg *= g.progress.stats.damageTaken;
    if (t.armor > 0) { const a = Math.min(t.armor, dmg * 0.6); t.armor -= a; dmg -= a; }
    g.shake = Math.min(1, g.shake + 0.25);
    // NPC guns hit the player softer than the player hits them (arcade fairness, GTA II style).
    if (from && from.kind !== KIND.player) dmg *= melee ? 0.55 : 0.4;
    g.hurtFrom = from; g.hurtT = 0;
    g.hurtX = from ? (from.car ? from.car.x : from.x) : t.x - dx; g.hurtZ = from ? (from.car ? from.car.z : from.z) : t.z - dz;
    g.sfx.hurt();
  }
  // Riot shields: shots from the front mostly ring off the duralumin.
  if (t.kind === KIND.swat && lookTrim(t) === 1 && !melee && t.state !== ST.down && Math.cos(t.heading) * -dx + Math.sin(t.heading) * -dz > 0.5) {
    dmg *= 0.25;
    g.fx.emit(PFX.spark, t.x + Math.cos(t.heading) * 0.5, 1.1, t.z + Math.sin(t.heading) * 0.5, 3);
  }
  t.hp -= dmg;
  t.hitT = 0.12;
  if (byPlayer) { g.target = t; g.targetT = 0; }
  g.fx.emit(PFX.hit, t.x, 1.2, t.z, melee ? 4 : 6);
  // Knockback.
  const kb = melee ? 1.6 : 0.6;
  t.vx += dx * kb * 3; t.vz += dz * kb * 3;

  if (t.hp <= 0) {
    t.state = ST.dead;
    t.stateT = 0;
    t.vx = t.vz = 0;
    g.fx.decal(t.x + dx * 0.6, t.z + dz * 0.6, 0.7 + rand() * 0.4, '#c2307a');
    if (t.kind === KIND.player) { g.wasted(); return; }
    if (byPlayer) {
      g.addScore(KILL_POINTS[t.kind], t.x, t.z);
      g.progress.onKill(t.kind, t.x, t.z, true);
      g.crime(isLaw(t.kind) ? 320 : t.kind === KIND.ped ? 60 : 30, t.x, t.z);
      // Gangsters always carry a roll of yen; cops and peds sometimes a wallet.
      const gang = t.kind === KIND.yakuza || t.kind === KIND.biker;
      const chance = gang ? 1 : isLaw(t.kind) ? 0.6 : 0.4;
      if (rand() < chance) dropCash(g, t, gang ? 80 + rand() * 140 : isLaw(t.kind) ? 40 + rand() * 80 : 20 + rand() * 70);
    }
    alarm(g, t.x, t.z, 25, 0.8);
    // Weapon drop: gangs usually drop theirs.
    if (t.weapon >= WEAPON.pistol && rand() < (t.kind === KIND.yakuza || t.kind === KIND.biker ? 0.75 : 0.5)) {
      g.drop(t.weapon, t.x - dz * 0.8, t.z + dx * 0.8, Math.ceil(WEAPONS[t.weapon].ammo * 0.5));
    }
    return;
  }

  if (t.kind === KIND.player) return;
  if (byPlayer) {
    g.addScore(10, t.x, t.z);
    g.crime(isLaw(t.kind) ? 120 : t.kind === KIND.ped ? 12 : 4, t.x, t.z);
  }
  if (melee && t.state !== ST.down && (dmg >= 25 || t.hp < 20 || rand() < 0.25)) {
    t.state = ST.down;
    t.stateT = 0;
    if (byPlayer) {
      g.addScore(40, t.x, t.z);
      g.progress.onKill(t.kind, t.x, t.z, false);
      // Mugging: knock someone down and their wallet may fall out.
      const gang = t.kind === KIND.yakuza || t.kind === KIND.biker;
      if (!isLaw(t.kind) && rand() < (gang ? 0.35 : 0.2)) dropCash(g, t, gang ? 20 + rand() * 60 : 10 + rand() * 45);
    }
  }
  if (from && from !== t) provoke(g, t, from);
}

/** How someone reacts to being hit by `from`. */
function provoke(g: Game, t: Char, from: Char): void {
  if (from.kind !== KIND.player) {
    // Friendly fire between NPCs: the victim just runs.
    if (t.kind === KIND.ped) { t.state = t.state === ST.down ? ST.down : ST.flee; t.fx = from.x; t.fz = from.z; }
    return;
  }
  const scare = g.progress.stats.intimidate;
  if (t.kind === KIND.ped) {
    if (!t.hostile && rand() < 0.18 * (1 - scare)) t.hostile = true;
    if (!t.hostile && t.state !== ST.down) { t.state = ST.flee; t.stateT = 0; t.fx = from.x; t.fz = from.z; }
  } else {
    t.hostile = true;
    if (t.state !== ST.down) t.state = ST.chase;
    if (t.kind === KIND.yakuza || t.kind === KIND.biker) {
      // The whole crew within earshot joins in.
      for (const o of g.chars) {
        if (o.active && o.kind === t.kind && o.state !== ST.dead && Math.hypot(o.x - t.x, o.z - t.z) < 30 && (o === t || rand() >= scare)) { o.hostile = true; if (o.state !== ST.down && o.state !== ST.inCar) o.state = ST.chase; }
      }
    }
  }
}

/** Yen on the ground next to t, more with a wanted level and a combo running. */
function dropCash(g: Game, t: Char, base: number): void {
  const amount = Math.round(base * cashScale(g) / 10) * 10;
  g.drop(PICK_CASH, t.x + (rand() - 0.5) * 1.2, t.z + (rand() - 0.5) * 1.2, Math.max(10, amount));
}

/** Rewards grow with heat (x1..x2.25) and the score multiplier (x1..x1.7). */
export function cashScale(g: Game): number {
  return (1 + g.wanted * 0.25) * (1 + (g.mult - 1) * 0.1);
}

export function damageCar(g: Game, car: Car, dmg: number, from: Char | null): void {
  if (!car.active || car.hp <= -999) return;
  if (g.god && car === g.player.car) return;
  const was = car.hp;
  car.hp -= dmg;
  if (from?.kind === KIND.player && car.driver && isLaw(car.driver.kind) && was > 0) g.crime(dmg * 0.6, car.x, car.z);
  if (from) car.lastHit = from;
  if (was > 0 && car.hp <= 0) {
    car.burnT = 3.5 + rand() * 1.5;
    car.ai = car.driver && car.driver !== g.player ? AI.wreck : car.ai;
    // The driver bails out of a burning car.
    if (car.driver && car.driver !== g.player) {
      const d = car.driver;
      car.driver = null;
      d.car = null;
      d.state = ST.flee;
      d.stateT = 0;
      d.x = car.x + Math.sin(car.heading) * 2;
      d.z = car.z - Math.cos(car.heading) * 2;
      d.fx = car.x; d.fz = car.z;
    }
    car.lastHit = from;
  }
}

/** Points, XP, heat and scrap yen for blowing up a car of each type. */
const BOOM = (t: number): [number, number, number, number] =>
  t === CAR.tank ? [5000, 60, 600, 900] : t === CAR.swatVan ? [2000, 30, 400, 400] : t === CAR.police ? [1500, 25, 300, 300]
    : [1000, 10, 80, t === CAR.gang ? 250 : t === CAR.rocket ? 200 : 100];

export function explode(g: Game, car: Car): void {
  const x = car.x, z = car.z;
  car.hp = -1000;
  car.burnT = 0;
  car.ai = AI.wreck;
  car.vx *= 0.2; car.vz *= 0.2;
  const big = car.type === CAR.tank;
  if (big) { g.fx.emit(PFX.fire, x, 1.5, z, 50, 5); g.fx.emit(PFX.spark, x, 1.5, z, 30, 2); g.sfx.explosion(); }
  g.fx.emit(PFX.fire, x, 1, z, 40, 3);
  g.fx.emit(PFX.smoke, x, 2, z, 18, 3);
  g.fx.emit(PFX.spark, x, 1, z, 24, 1);
  g.fx.decal(x, z, 3.2, '#2a1f45');
  g.sfx.explosion();
  g.shake = 1;
  const from = car.lastHit;
  if (from?.kind === KIND.player) {
    const [pts, xp, heat, scrap] = BOOM(car.type);
    g.addScore(pts, x, z, big ? 'TANK DOWN' : 'BOOM');
    g.progress.addXp(xp, x, z - 1.5);
    g.crime(heat, x, z);
    // Scrap value: brass, gears, whatever was in the glovebox.
    g.earn(scrap * cashScale(g), x + 1.5, z, 'WRECK');
  }
  // Whoever is still inside.
  if (car.driver) {
    const d = car.driver;
    car.driver = null;
    d.car = null;
    d.state = ST.walk;
    d.x = x; d.z = z;
    damageChar(g, d, 999, from, 0, 0, false);
  }
  blast(g, x, z, from, big ? 9 : 7, 90, big ? 10 : 8, 80, car);
}

/** The blast of an explosion at (x, z): people within r and cars within carR are hurt and thrown. */
export function blast(g: Game, x: number, z: number, from: Char | null, r: number, dmg: number, carR: number, carDmg: number, skip: Car | null): void {
  for (const t of g.chars) {
    if (!t.active || t.state === ST.inCar) continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < r) damageChar(g, t, dmg * (1 - d / r) + 10, from, (t.x - x) / (d || 1), (t.z - z) / (d || 1), false);
  }
  for (const o of g.cars) {
    if (!o.active || o === skip || o.hp <= -999) continue;
    const d = Math.hypot(o.x - x, o.z - z);
    if (d < carR) {
      damageCar(g, o, carDmg * (1 - d / carR) + 10, from);
      const shove = o.type === CAR.tank ? 1 : 6;
      o.vx += ((o.x - x) / (d || 1)) * shove; o.vz += ((o.z - z) / (d || 1)) * shove;
    }
  }
  alarm(g, x, z, 50, 1);
}
