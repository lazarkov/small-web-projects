import { tickCombo } from './combo';
import { PAL } from '../palette';
import { angDiff } from '../util';
import { driveCar } from './cars';
import { moveChar } from './chars';
import { attack } from './combat';
import type { Game } from './game';
import { shopInput } from '../interior/shops';
import { fireShell } from './army';
import { AI, CAR, isLaw, isLawCar, KIND, ST, WEAPON, WEAPONS, type Car, strideRate } from './types';

/** Out of trouble for this long (s), health creeps back, but only up to REGEN_CAP of the bar. */
const REGEN_AFTER = 6;
const REGEN_CAP = 0.5;

/**
 * Controls. On foot: WASD/arrows move in screen directions, Shift sprints, Space/J attacks,
 * Q/Tab cycles weapons, E/Enter gets in the nearest car. Driving: W/S throttle and brake,
 * A/D steer, Space handbrake, H horn, E gets out.
 */
export function updatePlayer(g: Game, dt: number): void {
  const p = g.player;
  const inp = g.input;
  if (!p.active || p.state === ST.dead) return;
  p.stateT += dt;
  p.hitT = Math.max(0, p.hitT - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.attackT = Math.max(0, p.attackT - dt);
  tickCombo(p, dt);

  // Catching your breath: a slow top-up when nobody has hurt you for a while.
  const st = g.progress.stats;
  if (g.hurtT > REGEN_AFTER && p.hp < st.maxHp * REGEN_CAP) p.hp = Math.min(st.maxHp * REGEN_CAP, p.hp + st.regen * dt);

  // Walking through a door: hold still while the screen fades.
  if (g.indoor.busy) { p.vx = p.vz = 0; return; }
  // At a shop counter: the menu has the keys.
  if (g.shop) { p.vx = p.vz = 0; moveChar(g, p, dt); shopInput(g); return; }

  if (inp.hit('KeyQ', 'Tab')) cycleWeapon(g);

  if (p.state === ST.inCar && p.car) {
    const car = p.car;
    const [, ay] = inp.axes();
    const steer = (inp.down('KeyD', 'ArrowRight') ? 1 : 0) - (inp.down('KeyA', 'ArrowLeft') ? 1 : 0);
    // In a tank, Space fires the cannon instead of the handbrake.
    const tank = car.type === CAR.tank;
    driveCar(g, car, -ay, steer, !tank && inp.down('Space'), dt);
    if (tank && car.hp > 0 && car.gunT <= 0 && inp.down('Space', 'KeyJ')) { fireShell(g, car); car.gunT = 1.3; }
    p.x = car.x; p.z = car.z; p.heading = car.heading;
    if (inp.hit('KeyH')) g.sfx.horn();
    if (inp.hit('KeyE', 'Enter') && !g.progress.missions.tryStart() && Math.hypot(car.vx, car.vz) < 7) exitCar(g, car);
    return;
  }

  if (p.state === ST.enter) {
    p.vx = p.vz = 0;
    const car = p.car;
    if (!car || !car.active) { p.state = ST.walk; p.car = null; return; }
    if (p.stateT > 0.35) enterCar(g, car);
    return;
  }

  // Knocked down (by a car or a big hit): get up after a moment.
  if (p.state === ST.down) {
    p.vx *= 0.9; p.vz *= 0.9;
    moveChar(g, p, dt);
    if (p.stateT > 1.2) { p.state = ST.walk; p.stateT = 0; }
    return;
  }

  let [ax, ay] = inp.axes();
  let sprint = inp.down('ShiftLeft', 'ShiftRight');
  // Being escorted out by security: your feet go where they're told.
  if (g.indoor.auto) { ax = g.indoor.autoX; ay = g.indoor.autoZ; sprint = false; }
  const len = Math.hypot(ax, ay);
  const speed = (sprint ? 7 : 4.6) * Math.min(1, len) * (g.indoor.auto ? 1 : st.moveSpeed);
  const dvx = len ? (ax / len) * speed : 0, dvz = len ? (ay / len) * speed : 0;
  const k = Math.min(1, dt * 14);
  p.vx += (dvx - p.vx) * k;
  p.vz += (dvz - p.vz) * k;
  if (len) p.heading += angDiff(p.heading, Math.atan2(dvz, dvx)) * Math.min(1, dt * 16);
  p.anim += strideRate(Math.hypot(p.vx, p.vz)) * dt;
  moveChar(g, p, dt);

  const spec = WEAPONS[p.weapon];
  if (spec.melee || spec.projectile ? inp.hit('Space', 'KeyJ') : inp.down('Space', 'KeyJ')) attack(g, p);
  if (inp.hit('KeyE', 'Enter')) {
    const car = nearestCar(g, p.x, p.z, 3.6);
    const door = g.indoor.near;
    // Doors win when they are closer than the nearest car.
    if (g.progress.missions.tryStart()) { /* started a job (or was told why not) */ }
    else if (door && !g.interior && (!car || g.indoor.nearD < carD)) g.indoor.tryEnter(door);
    else if (g.interior) g.indoor.tryShop();
    else if (car) { p.state = ST.enter; p.stateT = 0; p.car = car; }
  }
}

let carD = Infinity;

function nearestCar(g: Game, x: number, z: number, r: number): Car | null {
  let best: Car | null = null, bd = r;
  for (const c of g.cars) {
    if (!c.active || c.hp <= -999) continue;
    const d = Math.hypot(c.x - x, c.z - z) - c.spec.wid / 2;
    if (d < bd) { bd = d; best = c; }
  }
  carD = bd;
  return best;
}

function enterCar(g: Game, car: Car): void {
  const p = g.player;
  if (car.driver && car.driver !== p) {
    // Car jack: the driver is thrown onto the street.
    const d = car.driver;
    car.driver = null;
    d.car = null;
    d.x = car.x - Math.sin(car.heading) * 1.8;
    d.z = car.z + Math.cos(car.heading) * 1.8;
    if (g.grid.blocked(d.x, d.z, 0.3)) { d.x = car.x + Math.sin(car.heading) * 1.8; d.z = car.z - Math.cos(car.heading) * 1.8; }
    d.state = ST.down;
    d.stateT = 0;
    d.edge = -1;
    if (isLaw(d.kind) || d.kind === KIND.yakuza || d.kind === KIND.biker) d.hostile = true;
    const law = isLawCar(car.type), tank = car.type === CAR.tank;
    g.addScore(tank ? 2000 : law ? 200 : 50, car.x, car.z, 'JACKED');
    g.progress.addXp(tank ? 50 : law ? 20 : 4, car.x, car.z - 1);
    g.crime(tank ? 400 : law ? 220 : 30, car.x, car.z);
    g.sfx.jack();
  } else if (car.ai === AI.parked) g.crime(8, car.x, car.z);
  car.driver = p;
  car.ai = AI.none;
  car.siren = false;
  p.car = car;
  p.state = ST.inCar;
  p.stateT = 0;
  g.msg(car.spec.name, PAL.neon[Math.floor(car.seed * 6)], false);
}

function exitCar(g: Game, car: Car): void {
  const p = g.player;
  // Out of the driver's door (the right side: Japan), else the left.
  for (const side of [1, -1]) {
    const x = car.x - Math.sin(car.heading) * (car.spec.wid / 2 + 0.6) * side;
    const z = car.z + Math.cos(car.heading) * (car.spec.wid / 2 + 0.6) * side;
    if (!g.grid.blocked(x, z, 0.3)) { p.x = x; p.z = z; break; }
  }
  car.driver = null;
  car.ai = AI.parked;
  p.car = null;
  p.state = ST.walk;
  p.stateT = 0;
  p.vx = car.vx * 0.3; p.vz = car.vz * 0.3;
}

function cycleWeapon(g: Game): void {
  const p = g.player;
  for (let k = 1; k <= WEAPONS.length; k++) {
    const w = (p.weapon + k) % WEAPONS.length;
    if (w === WEAPON.fists || g.ammo[w] > 0) { p.weapon = w; g.msg(WEAPONS[w].name, WEAPONS[w].color, false); return; }
  }
}
