import { type Group, Quaternion, Vector3 } from 'three';

import { sfx } from '../audio';
import { CITY_FALL_CAP, DUG_IN_HP } from '../game/config';
import { CITIES, ORBIT, R, SECTOR_DEFS, onSphere, type SectorId } from '../game/sectors';
import { maxHp, mods, unitCost, type BattleResult, type Mods, type Save, type Unit } from '../game/state';
import { ALIEN, HUMAN, type AlienKind, type HumanKind, type Weapon } from '../game/units';
import type { BattlePlan } from '../game/waves';
import { alienModel, droneModel, humanModel } from './models';
import type { Theater } from './theater';

/**
 * A battle round a world, played out in real time. Our satellites and
 * platforms hold their places in orbit and fire at whatever comes in
 * range; fleets hold over a sector and close with enemies near it; the
 * aliens come in groups over chosen sectors and go for our units or for
 * the cities below. The player deploys and moves fleets; the guns are
 * automatic.
 *
 * With no plan (between waves) the battle is just the picture: our
 * forces in orbit, nothing coming.
 */

type Side = 'us' | 'them';

interface Ent {
  id: number;
  side: Side;
  kind: HumanKind | AlienKind | 'drone';
  pos: Vector3;
  vel: Vector3;
  hp: number;
  max: number;
  range: number;
  dmg: number;
  rate: number;
  speed: number;
  weapon: Weapon;
  cool: number;
  obj: Group;
  alive: boolean;
  /** Ours: the save's unit, kept up to date. */
  unit?: Unit;
  /** Where it sits or holds (ours), or heads (theirs). */
  home: Vector3;
  sector: SectorId;
  /** Seconds until it is in place (a deploy rising from the ground). */
  arriving: number;
  launch?: Vector3;
  target: Ent | null;
  /** Theirs: the city it is bombing. */
  city: number;
  /** Mines left; drones launched. */
  charges: number;
  owner?: Ent;
  spawnT: number;
  phase: number;
  /** A satellite moving between sectors: where it set off, and how far along. */
  travel?: { from: Vector3; t: number; dur: number };
}

interface Shot {
  from: Vector3;
  pos: Vector3;
  target: Ent | null;
  city: number;
  speed: number;
  dmg: number;
  color: number;
  missile: boolean;
  side: Side;
  life: number;
}

const COLOR = { gun: 0x9fe8ff, laser: 0x66ffcc, rail: 0xc9e6ff, missile: 0xffcc66, ion: 0x66aaff, alien: 0xff3355, bomb: 0xd060ff };

/** How wide a unit's energy bar is: about the size of the unit. */
function barWidth(e: Ent): number {
  if (e.side === 'them') return 0.9 + ALIEN[e.kind as AlienKind].size * 1.5;
  const d = HUMAN[e.kind as HumanKind];
  return d.gen === 1 ? 1.3 : d.gen === 2 ? 1.9 : d.cost > 150 ? 3 : 2.3;
}

/** Where satellites, platforms and fleets sit in a sector. */
export function slotPos(sector: SectorId, layer: 'low' | 'high', slot: number, out = new Vector3()): Vector3 {
  const d = SECTOR_DEFS[sector];
  const sgn = d.north ? 1 : -1;
  if (layer === 'low') {
    const lat = sgn * (slot < 3 ? 20 : 50);
    const lon = d.lon0 + (d.width * (0.2 + (slot % 3) * 0.3 + (slot < 3 ? 0 : 0.14)));
    return onSphere(lat, lon, R * ORBIT.low, out);
  }
  return onSphere(sgn * 34, d.lon0 + d.width * (0.22 + slot * 0.28), R * ORBIT.high, out);
}

function fleetPos(sector: SectorId, index: number, out = new Vector3()): Vector3 {
  const d = SECTOR_DEFS[sector];
  const row = Math.floor(index / 3);
  const col = (index % 3) - 1;
  return onSphere(d.lat + (d.north ? -1 : 1) * row * 6, d.lon + col * 9, R * (ORBIT.fleet + row * 0.15), out);
}

export interface BattleEvents {
  /** A kill bought days: `n` at a theatre point. */
  onDays?: (n: number, at: Vector3) => void;
  onCity?: (name: string) => void;
  onEnd?: (r: BattleResult) => void;
  onAlert?: (text: string) => void;
  /** A group has arrived over a sector. */
  onArrive?: (sector: SectorId) => void;
}

export class Battle {
  private ents: Ent[] = [];
  private shots: Shot[] = [];
  private nextId = 1;
  private time = 0;
  private groupIdx = 0;
  private ended = false;
  private endT = -1;
  private mods: Mods;
  private result: BattleResult = { won: false, killDays: 0, points: 0, kills: 0, citiesFallen: [], unitsLost: 0, lostValue: 0 };
  /** Shield left over each sector's cities. */
  private shields = new Array(8).fill(0);
  /** Sectors whose cities have all fallen, announced once. */
  private razed = new Set<SectorId>();
  private shieldsMax = new Array(8).fill(0);
  /** Fleet order: where each ship should hold. */
  private fleetIndex = new Map<number, number>();
  speed = 1;

  constructor(
    private readonly th: Theater,
    private readonly s: Save,
    readonly plan: BattlePlan | null,
    private readonly ev: BattleEvents = {},
  ) {
    th.clearUnits();
    this.mods = mods(s);
    const atEarth = th.worldId === 'earth';
    if (atEarth) for (const u of s.orbit) this.addOurs(u, 0);
    // Fleets come along wherever the battle is.
    s.fleet.forEach((u) => this.addOurs(u, 0));
    this.layoutFleet();
    if (plan) {
      for (const sec of plan.spires) this.addFixed('turret', sec);
      if (plan.core) this.addFixed(plan.core, plan.coreSector);
    }
    this.countShields();
  }

  /** Days bought so far in this battle. */
  get earned(): number {
    return this.result.killDays;
  }

  get elapsed(): number {
    return this.time;
  }

  get running(): boolean {
    return !!this.plan && !this.ended;
  }

  /** Aliens in the sky now, and still to come. */
  get enemies(): { now: number; coming: number } {
    const now = this.ents.filter((e) => e.alive && e.side === 'them').length;
    const coming = this.plan ? this.plan.groups.slice(this.groupIdx).reduce((a, g) => a + g.ships.length, 0) : 0;
    return { now, coming };
  }

  /** Groups arriving within `secs`, with the time left. */
  incoming(secs: number): { sector: SectorId; in: number; n: number }[] {
    if (!this.plan) return [];
    return this.plan.groups.slice(this.groupIdx).filter((g) => g.at - this.time <= secs).map((g) => ({ sector: g.sector, in: Math.max(0, g.at - this.time), n: g.ships.length }));
  }

  /** Where the fighting is: sectors with aliens in or over them. */
  hotSectors(): Set<SectorId> {
    const out = new Set<SectorId>();
    for (const e of this.ents) if (e.alive && e.side === 'them' && e.pos.length() < R * 3.6) out.add(e.sector);
    for (const g of this.incoming(10)) out.add(g.sector);
    return out;
  }

  shieldOf(sec: SectorId): [number, number] {
    return [this.shields[sec], this.shieldsMax[sec]];
  }

  // --------------------------------------------------------- our side

  private addOurs(u: Unit, arrive: number): Ent {
    const d = HUMAN[u.kind];
    const obj = humanModel(u.kind);
    const home = d.layer === 'fleet' ? fleetPos(u.sector, 0) : slotPos(u.sector, d.layer, u.slot);
    const e: Ent = {
      id: this.nextId++, side: 'us', kind: u.kind, pos: home.clone(), vel: new Vector3(), hp: u.hp, max: maxHp(this.s, u.kind),
      range: d.range * this.rangeMult(u.sector), dmg: d.dmg * this.mods.dmg(u.kind) * this.mods.vsAlien, rate: d.rate * this.mods.rate(u.kind),
      speed: d.speed, weapon: d.weapon, cool: Math.random(), obj, alive: true, unit: u, home, sector: u.sector,
      arriving: arrive, target: null, city: -1, charges: u.kind === 'mines' ? 6 : 0, spawnT: 2, phase: Math.random() * 10,
    };
    if (arrive > 0) {
      // A deploy rises from the ground below its sector.
      const d0 = SECTOR_DEFS[u.sector];
      e.launch = onSphere(d0.lat, d0.lon, R * 1.01);
      e.pos.copy(e.launch);
    }
    const scale = d.layer === 'fleet' ? 1.7 : d.gen === 2 ? 1.6 : 1.9;
    obj.scale.setScalar(scale);
    obj.position.copy(e.pos);
    this.th.units.add(obj);
    this.ents.push(e);
    return e;
  }

  private rangeMult(sec: SectorId): number {
    return this.s.orbit.some((u) => u.kind === 'sensor' && u.sector === sec) ? 1.25 : 1;
  }

  private countShields(): void {
    for (let i = 0; i < 8; i++) {
      const n = this.ents.filter((e) => e.alive && e.side === 'us' && e.kind === 'shsat' && e.sector === i).length;
      this.shieldsMax[i] = n * 60;
      this.shields[i] = Math.min(this.shields[i] || n * 60, n * 60);
    }
  }

  /** A unit just bought: launch it (in a battle) or place it (between). */
  deployed(u: Unit): void {
    this.addOurs(u, this.running ? this.mods.deployTime : 0);
    if (HUMAN[u.kind].layer === 'fleet') this.layoutFleet();
    // Sensors stretch the range of everything in their sector.
    if (u.kind === 'sensor') for (const e of this.ents) if (e.side === 'us' && e.sector === u.sector && e.unit) e.range = HUMAN[e.unit.kind].range * 1.25;
    this.countShields();
    if (this.running) sfx.launch();
  }

  /** A unit rebuilt in place as a new kind: it swaps over with a flash. */
  refitted(u: Unit): void {
    this.scrapped(u.id);
    const e = this.addOurs(u, 0);
    if (u.kind === 'sensor' || HUMAN[u.kind].layer === 'fleet') this.layoutFleet();
    for (const o of this.ents) if (o.side === 'us' && o.unit && o.sector === u.sector && this.ents.some((x) => x.alive && x.unit?.kind === 'sensor' && x.sector === o.sector)) o.range = HUMAN[o.unit.kind].range * 1.25;
    this.countShields();
    this.th.flash(e.pos, 0x9fe8ff, 3, 0.5);
    this.th.burst(e.pos, 0x9fe8ff, 24, 3);
    sfx.launch();
  }

  /** A satellite or platform sent to another sector: it flies there round its orbit. */
  moved(u: Unit): void {
    const e = this.ents.find((x) => x.alive && x.unit?.id === u.id);
    if (!e) return;
    const from = e.pos.clone();
    e.home = slotPos(u.sector, HUMAN[u.kind].layer as 'low' | 'high', u.slot);
    e.sector = u.sector;
    const angle = from.angleTo(e.home);
    e.travel = { from, t: 0, dur: this.running ? 2 + angle * 2.5 : 1.2 };
    for (const o of this.ents) if (o.alive && o.side === 'us' && o.unit) o.range = HUMAN[o.unit.kind].range * this.rangeMult(o.sector);
    this.countShields();
    if (this.running) sfx.launch();
  }

  scrapped(id: number): void {
    const e = this.ents.find((x) => x.unit?.id === id);
    if (!e) return;
    e.alive = false;
    this.th.units.remove(e.obj);
    this.countShields();
  }

  /** Send fleet ships (all, by default) to hold over a sector. */
  moveFleet(sector: SectorId, ids?: number[]): void {
    for (const e of this.ents) {
      if (!e.alive || e.side !== 'us' || !e.unit || HUMAN[e.unit.kind].layer !== 'fleet') continue;
      if (ids && !ids.includes(e.unit.id)) continue;
      e.unit.sector = sector;
      e.sector = sector;
    }
    this.layoutFleet();
  }

  private layoutFleet(): void {
    const by = new Map<SectorId, Ent[]>();
    for (const e of this.ents) {
      if (!e.alive || e.side !== 'us' || !e.unit || HUMAN[e.unit.kind].layer !== 'fleet') continue;
      const l = by.get(e.sector) ?? [];
      l.push(e);
      by.set(e.sector, l);
    }
    for (const [sec, list] of by) {
      // Big ships at the centre of the formation.
      list.sort((a, b) => HUMAN[b.kind as HumanKind].hp - HUMAN[a.kind as HumanKind].hp);
      list.forEach((e, i) => {
        this.fleetIndex.set(e.id, i);
        fleetPos(sec, i, e.home);
      });
    }
  }

  // ------------------------------------------------------- their side

  private addAlien(kind: AlienKind, at: Vector3, sector: SectorId): Ent {
    const d = ALIEN[kind];
    const obj = alienModel(kind);
    const tough = this.plan?.toughness ?? 1;
    const hp = d.hp * tough;
    const e: Ent = {
      id: this.nextId++, side: 'them', kind, pos: at.clone(), vel: new Vector3(), hp, max: hp, range: d.range, dmg: d.dmg, rate: d.rate,
      speed: d.speed, weapon: 'gun', cool: Math.random() * 2, obj, alive: true, home: at.clone(), sector, arriving: 0, target: null, city: -1,
      charges: 0, spawnT: 4, phase: Math.random() * 10,
    };
    obj.scale.setScalar(1.6);
    obj.position.copy(at);
    this.th.units.add(obj);
    this.ents.push(e);
    return e;
  }

  /** The target world's fixed defences: spires on the ground, the core. */
  private addFixed(kind: AlienKind, sector: SectorId): void {
    const d = SECTOR_DEFS[sector];
    const at = onSphere(d.lat, d.lon, R * 1.0);
    const e = this.addAlien(kind, at, sector);
    if (kind === 'core') e.hp = e.max = e.max * (this.plan?.coreScale ?? 1);
    // Stand up off the surface.
    e.obj.lookAt(this.th.toWorld(at.clone().multiplyScalar(2)));
    e.obj.rotateX(Math.PI / 2);
    const s = kind === 'mother' ? 2.2 : kind === 'core' ? 1.4 : 1.3;
    e.obj.scale.setScalar(s);
    e.range = ALIEN[kind].range;
  }

  private spawnGroup(): void {
    const g = this.plan!.groups[this.groupIdx++];
    const d = SECTOR_DEFS[g.sector];
    const center = onSphere(d.lat + g.tilt * 40, d.lon, R * 8);
    g.ships.forEach((k, i) => {
      const jitter = new Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4).addScaledVector(center.clone().normalize(), i * 0.4);
      this.addAlien(k, center.clone().add(jitter), g.sector);
    });
    sfx.alarm();
    this.ev.onAlert?.(`${g.ships.length} HOSTILES OVER ${d.name}`);
    this.ev.onArrive?.(g.sector);
  }

  // ------------------------------------------------------------- tick

  update(dt0: number): void {
    const dt = dt0 * this.speed;
    if (dt <= 0) {
      this.draw(0);
      return;
    }
    this.time += dt;
    if (this.plan && !this.ended) {
      while (this.groupIdx < this.plan.groups.length && this.plan.groups[this.groupIdx].at <= this.time) this.spawnGroup();
    }
    for (const e of this.ents) {
      if (!e.alive) continue;
      if (e.side === 'us') this.thinkOurs(e, dt);
      else this.thinkTheirs(e, dt);
    }
    this.moveShots(dt);
    this.ents = this.ents.filter((e) => e.alive || e.obj.parent);
    this.checkEnd(dt);
    this.draw(dt);
  }

  private nearest(from: Vector3, side: Side, within: number, pred?: (e: Ent) => boolean): Ent | null {
    let best: Ent | null = null;
    let bd = within * within;
    for (const e of this.ents) {
      if (!e.alive || e.side !== side || e.arriving > 0) continue;
      if (pred && !pred(e)) continue;
      const d = e.pos.distanceToSquared(from);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private thinkOurs(e: Ent, dt: number): void {
    const def = e.kind === 'drone' ? null : HUMAN[e.kind as HumanKind];
    // Rising from the ground.
    if (e.arriving > 0) {
      e.arriving -= dt;
      const k = 1 - Math.max(0, e.arriving) / this.mods.deployTime;
      const ease = k * k * (3 - 2 * k);
      e.pos.lerpVectors(e.launch!, e.home, ease);
      if (Math.random() < 0.5) this.th.burst(e.pos, 0xffaa55, 2, 0.6, 0.18);
      return;
    }
    if (e.kind === 'drone') return this.thinkDrone(e, dt);
    const fleet = def!.layer === 'fleet';
    if (!fleet && e.travel) {
      // On the move: round the orbit from where it was to its new place.
      const tr = e.travel;
      tr.t = Math.min(1, tr.t + dt / tr.dur);
      const k = tr.t * tr.t * (3 - 2 * tr.t);
      const r = tr.from.length() + (e.home.length() - tr.from.length()) * k;
      // A great-circle turn, so even a sector on the far side is reached round the planet.
      const turn = new Quaternion().setFromUnitVectors(tr.from.clone().normalize(), e.home.clone().normalize());
      e.pos.copy(tr.from).normalize().applyQuaternion(new Quaternion().slerp(turn, k)).multiplyScalar(r);
      if (tr.t >= 1) e.travel = undefined;
    } else if (!fleet) {
      // Satellites drift a little round their place.
      const wob = Math.sin(this.time * 0.4 + e.phase) * 0.15;
      e.pos.copy(e.home).addScaledVector(new Vector3(Math.cos(e.phase), 0, Math.sin(e.phase)), wob);
    }
    if (!this.plan) {
      if (fleet) this.steer(e, e.home, dt, 0.5);
      return;
    }
    if (e.kind === 'mines') {
      const near = this.nearest(e.pos, 'them', e.range);
      e.cool -= dt;
      if (near && e.cool <= 0 && e.charges > 0) {
        e.cool = 1 / e.rate;
        e.charges--;
        this.th.flash(e.pos, 0xffaa33, 3, 0.4);
        this.th.burst(e.pos, 0xffaa33, 30, 4);
        sfx.boom();
        for (const t of this.ents) if (t.alive && t.side === 'them' && t.pos.distanceTo(e.pos) < e.range * 1.2) this.hurt(t, e.dmg);
        if (e.charges <= 0) this.kill(e);
      }
      return;
    }
    if (e.kind === 'hive' || e.kind === 'carrier') {
      e.spawnT -= dt;
      const mine = this.ents.filter((d) => d.alive && d.owner === e).length;
      if (e.spawnT <= 0 && mine < (e.kind === 'hive' ? 4 : 3) && this.nearest(e.pos, 'them', 18)) {
        e.spawnT = 4;
        this.addDrone(e);
      }
      if (e.kind === 'carrier') {
        for (const f of this.ents) if (f.alive && f.side === 'us' && f !== e && f.unit && f.pos.distanceTo(e.pos) < 7 && f.hp < f.max) f.hp = Math.min(f.max, f.hp + 5 * dt);
      }
    }
    if (fleet) {
      // Close with anything near our station, or dive on the ground targets
      // (spires, a core) under it; otherwise hold the formation.
      const foe = this.nearest(e.home, 'them', e.range + 9)
        ?? this.nearest(e.home, 'them', R * 2.4, (x) => x.kind === 'turret' || x.kind === 'core' || x.kind === 'mother')
        // On an assault a fleet with nothing near it goes for the nearest target still standing.
        ?? (this.plan.mission.kind === 'assault' ? this.nearest(e.pos, 'them', 999, (x) => x.kind === 'turret' || x.kind === 'core' || x.kind === 'mother') : null);
      if (foe) {
        const to = foe.pos.clone().sub(e.pos);
        const want = foe.pos.clone().addScaledVector(to.normalize(), -e.range * 0.75);
        this.steer(e, want, dt, 1);
      } else this.steer(e, e.home, dt, 0.7);
    }
    if (e.weapon === 'none' || !e.dmg) return;
    e.cool -= dt;
    if (e.target && (!e.target.alive || e.target.pos.distanceTo(e.pos) > e.range)) e.target = null;
    if (!e.target) e.target = this.nearest(e.pos, 'them', e.range);
    if (!e.target) return;
    if (e.weapon === 'laser' || e.weapon === 'ion') {
      // Beams: drawn every frame they hold, damage in ticks.
      this.th.line(e.pos, e.target.pos, e.weapon === 'ion' ? COLOR.ion : COLOR.laser, e.weapon === 'ion' ? 1.6 : 1);
      if (e.cool <= 0) {
        e.cool = 1 / e.rate;
        this.hurt(e.target, e.dmg);
        if (Math.random() < 0.3) this.th.flash(e.target.pos, e.weapon === 'ion' ? COLOR.ion : COLOR.laser, 0.6, 0.12);
      }
      return;
    }
    if (e.cool > 0) return;
    e.cool = (1 / e.rate) * (0.85 + Math.random() * 0.3);
    if (e.weapon === 'rail') {
      this.th.line(e.pos, e.target.pos, COLOR.rail, 3);
      this.th.flash(e.pos, COLOR.rail, 1.2, 0.2);
      this.hurt(e.target, e.dmg);
      this.th.flash(e.target.pos, COLOR.rail, 2, 0.3);
      sfx.rail();
      return;
    }
    this.shoot(e, e.target, e.weapon === 'missile');
  }

  private addDrone(owner: Ent): void {
    const obj = droneModel();
    const e: Ent = {
      id: this.nextId++, side: 'us', kind: 'drone', pos: owner.pos.clone(), vel: new Vector3(), hp: 8, max: 8, range: 2.5, dmg: 2 * this.mods.vsAlien, rate: 2.5,
      speed: 7.5, weapon: 'gun', cool: 0, obj, alive: true, home: owner.pos, sector: owner.sector, arriving: 0, target: null, city: -1, charges: 0,
      owner, spawnT: 0, phase: Math.random() * 10,
    };
    obj.position.copy(e.pos);
    this.th.units.add(obj);
    this.ents.push(e);
  }

  private thinkDrone(e: Ent, dt: number): void {
    if (!e.owner!.alive) return this.kill(e);
    if (!e.target?.alive) e.target = this.nearest(e.owner!.pos, 'them', 16);
    if (!e.target) {
      this.steer(e, e.owner!.pos.clone().add(new Vector3(Math.sin(this.time + e.phase), 0.5, Math.cos(this.time + e.phase))), dt, 1);
      return;
    }
    const orbit = new Vector3(Math.sin(this.time * 2 + e.phase), Math.cos(this.time * 1.7 + e.phase), Math.cos(this.time * 2 + e.phase)).multiplyScalar(1.5);
    this.steer(e, e.target.pos.clone().add(orbit), dt, 1);
    e.cool -= dt;
    if (e.cool <= 0 && e.pos.distanceTo(e.target.pos) < e.range + 1) {
      e.cool = 1 / e.rate;
      this.shoot(e, e.target, false);
    }
  }

  private thinkTheirs(e: Ent, dt: number): void {
    const d = ALIEN[e.kind as AlienKind];
    const fixed = d.speed === 0;
    e.cool -= dt;
    // Brood carriers hang back and pour out swarmers.
    if (e.kind === 'brood') {
      e.spawnT -= dt;
      if (e.spawnT <= 0) {
        e.spawnT = 6;
        for (let i = 0; i < 3; i++) this.addAlien('swarmer', e.pos.clone().add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), e.sector);
      }
      const hold = e.pos.clone().normalize().multiplyScalar(R * 3.8);
      this.steer(e, hold, dt, 0.6);
      return;
    }
    if (e.kind === 'mother' || e.kind === 'core') {
      e.spawnT -= dt;
      if (e.spawnT <= 0) {
        e.spawnT = e.kind === 'mother' ? 9 : 14;
        const up = e.pos.clone().normalize().multiplyScalar(R * 1.6);
        for (let i = 0; i < (e.kind === 'mother' ? 5 : 3); i++) this.addAlien(e.kind === 'mother' && this.time > 60 ? 'raider' : 'swarmer', up.clone().add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2)), e.sector);
      }
    }
    // Choose what to go for.
    const wantsUnits = d.goes === 'units' || d.goes === 'both';
    const wantsCities = (d.goes === 'cities' || d.goes === 'both') && this.th.worldId === 'earth';
    if (e.target && (!e.target.alive || e.target.arriving > 0)) e.target = null;
    // A battle station draws the fire of the hunters over its sector (swarmers, gunships, cruisers): they go for it before the satellites.
    if ((d.goes === 'units' || e.kind === 'cruiser') && !fixed && e.target?.kind !== 'station') {
      const ring = this.nearest(e.pos, 'us', 999, (x) => x.kind === 'station' && x.sector === e.sector);
      if (ring) e.target = ring;
    }
    if (wantsUnits && !e.target) e.target = this.nearest(e.pos, 'us', fixed ? e.range : d.goes === 'both' ? 9 : 40);
    if (!e.target && wantsCities && e.city < 0) e.city = this.pickCity(e);
    if (!e.target && (!wantsCities || e.city < 0) && wantsUnits && !fixed) e.target = this.nearest(e.pos, 'us', 999);

    if (!fixed) {
      if (e.target) {
        const to = e.target.pos.clone().sub(e.pos);
        const dist = to.length();
        // Close to range, then circle.
        const side = new Vector3().crossVectors(to, e.pos).normalize().multiplyScalar(dist < e.range ? 1 : 0);
        const want = dist > e.range * 0.8 ? e.target.pos : e.pos.clone().add(side.multiplyScalar(3)).addScaledVector(to.normalize(), -1);
        this.steer(e, want, dt, 1);
      } else if (e.city >= 0) {
        const c = onSphere(CITIES[e.city].lat, CITIES[e.city].lon, R * (e.kind === 'siege' ? 2.6 : 1.12));
        this.steer(e, c, dt, 1);
      } else this.steer(e, e.home.clone().normalize().multiplyScalar(R * 2.7), dt, 0.6);
    }
    if (e.cool > 0) return;
    if (e.target && e.target.pos.distanceTo(e.pos) <= e.range) {
      e.cool = (1 / e.rate) * (0.8 + Math.random() * 0.4);
      this.shoot(e, e.target, false);
    } else if (e.city >= 0) {
      const c = onSphere(CITIES[e.city].lat, CITIES[e.city].lon, R);
      if (c.distanceTo(e.pos) <= Math.max(e.range, 3) + 1.5) {
        e.cool = (1 / e.rate) * (0.8 + Math.random() * 0.4);
        this.bomb(e, e.city);
      }
    }
  }

  /**
   * A standing city to attack, only ever in the sector the alien came in
   * over: a wave cannot reach cities in sectors it was not sent to. Once
   * a sector is razed, its attackers turn on our satellites or hang back.
   */
  private pickCity(e: Ent): number {
    const here = CITIES.map((c, i) => ({ c, i })).filter(({ c, i }) => c.sector === e.sector && this.s.cities[i] > 0);
    if (!here.length) {
      if (!this.razed.has(e.sector)) {
        this.razed.add(e.sector);
        this.ev.onAlert?.(`${SECTOR_DEFS[e.sector].name} IS RAZED: ITS ATTACKERS TURN ON OUR SATELLITES`);
      }
      return -1;
    }
    return here[Math.floor(Math.random() * here.length)].i;
  }

  /** Fly toward a point at the ship's speed, never through the planet. */
  private steer(e: Ent, to: Vector3, dt: number, throttle: number): void {
    const want = to.clone().sub(e.pos);
    const dist = want.length();
    if (dist > 0.01) want.multiplyScalar(Math.min(e.speed * throttle, dist * 2) / dist);
    // Keep clear of the ground.
    const alt = e.pos.length();
    const floor = R * (e.kind === 'bomber' || e.side === 'us' ? 1.08 : 1.15);
    if (alt < floor + 1.5) want.addScaledVector(e.pos.clone().normalize(), (floor + 1.5 - alt) * e.speed);
    e.vel.lerp(want, Math.min(1, dt * 2.5));
    e.pos.addScaledVector(e.vel, dt);
  }

  private shoot(from: Ent, to: Ent, missile: boolean): void {
    const color = from.side === 'them' ? COLOR.alien : missile ? COLOR.missile : COLOR.gun;
    this.shots.push({ from: from.pos.clone(), pos: from.pos.clone(), target: to, city: -1, speed: missile ? 11 : 24, dmg: from.dmg, color, missile, side: from.side, life: 3 });
    if (from.side === 'us' && from.kind !== 'drone' && Math.random() < 0.35) sfx.shoot();
  }

  private bomb(from: Ent, city: number): void {
    const c = onSphere(CITIES[city].lat, CITIES[city].lon, R);
    this.shots.push({ from: from.pos.clone(), pos: from.pos.clone(), target: null, city, speed: from.kind === 'siege' ? 14 : 8, dmg: from.dmg, color: COLOR.bomb, missile: true, side: 'them', life: 4 });
    void c;
  }

  private moveShots(dt: number): void {
    for (const s of this.shots) {
      s.life -= dt;
      const goal = s.target ? s.target.pos : onSphere(CITIES[s.city].lat, CITIES[s.city].lon, R);
      const to = goal.clone().sub(s.pos);
      const dist = to.length();
      const step = s.speed * dt;
      const tail = s.pos.clone();
      if (dist <= step + 0.15) {
        s.life = -1;
        if (s.target) {
          if (s.target.alive) {
            this.hurt(s.target, s.dmg);
            if (s.missile) this.th.flash(goal, COLOR.missile, 1, 0.2);
          }
        } else this.hitCity(s.city, s.dmg, goal);
        continue;
      }
      s.pos.addScaledVector(to, step / dist);
      // A streak behind the shot.
      const back = s.pos.clone().addScaledVector(to.normalize(), s.missile ? -0.5 : -0.9);
      this.th.line(back, s.pos, s.color, s.missile ? 1.4 : 1.1);
      if (s.missile && Math.random() < 0.3) this.th.burst(tail, s.color, 1, 0.3, 0.12);
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  private hitCity(i: number, dmg: number, at: Vector3): void {
    const sec = CITIES[i].sector;
    this.th.flash(at, COLOR.bomb, 1.6, 0.4);
    if (this.shields[sec] > 0) {
      // The sector's shield takes it.
      const took = Math.min(this.shields[sec], dmg);
      this.shields[sec] -= took;
      dmg -= took;
      this.th.flash(at.clone().multiplyScalar(1.06), 0x66ccff, 2.4, 0.3);
      sfx.shield();
    }
    if (dmg <= 0 || this.s.cities[i] <= 0) return;
    // Civil defence: after CITY_FALL_CAP cities fall in one wave, the rest dig in and cannot fall.
    const dugIn = this.result.citiesFallen.length >= CITY_FALL_CAP;
    const floor = dugIn ? Math.min(this.s.cities[i], DUG_IN_HP) : 0;
    this.s.cities[i] = Math.max(floor, this.s.cities[i] - dmg);
    this.th.burst(at, 0xff8844, 10, 1.5);
    if (this.s.cities[i] <= 0) {
      this.result.citiesFallen.push(CITIES[i].name);
      this.ev.onCity?.(CITIES[i].name);
      sfx.bigBoom();
      this.th.flash(at, 0xff6633, 5, 1);
      for (const e of this.ents) if (e.city === i) e.city = -1;
      if (this.result.citiesFallen.length === CITY_FALL_CAP) this.ev.onAlert?.(`${CITY_FALL_CAP} CITIES LOST: CIVIL DEFENCE, THE REST DIG IN AND NONE CAN FALL THIS WAVE`);
    }
    this.th.paintCities(this.s.cities);
  }

  private hurt(e: Ent, dmg: number): void {
    if (!e.alive) return;
    const core = e.kind === 'core' || e.kind === 'mother';
    e.hp -= dmg * (core ? this.mods.vsCore : 1);
    if (e.unit) e.unit.hp = Math.max(0, e.hp);
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Ent): void {
    if (!e.alive) return;
    e.alive = false;
    this.th.units.remove(e.obj);
    const big = e.side === 'them' ? ALIEN[e.kind as AlienKind]?.size ?? 0.5 : e.kind === 'drone' ? 0.3 : 1;
    this.th.burst(e.pos, e.side === 'them' ? 0xff5533 : 0x88ccff, Math.round(16 + big * 20), 2 + big * 2, 0.2 + big * 0.1);
    this.th.flash(e.pos, e.side === 'them' ? 0xffaa55 : 0x99ccff, 1.5 + big * 2, 0.35 + big * 0.1);
    if (big > 1.2) sfx.bigBoom();
    else sfx.hit();
    if (e.side === 'them') {
      const d = ALIEN[e.kind as AlienKind];
      this.result.kills++;
      this.result.killDays += d.days;
      this.result.points += d.days * 10;
      this.ev.onDays?.(d.days, e.pos.clone());
    } else if (e.unit) {
      this.result.unitsLost++;
      this.result.lostValue += unitCost(this.s, e.unit.kind);
      const list = HUMAN[e.unit.kind].layer === 'fleet' ? this.s.fleet : this.s.orbit;
      const i = list.indexOf(e.unit);
      if (i >= 0) list.splice(i, 1);
      this.ev.onAlert?.(`${HUMAN[e.unit.kind].name} LOST OVER ${SECTOR_DEFS[e.sector].name}`);
      if (e.unit.kind === 'shsat') this.countShields();
    }
  }

  private checkEnd(dt: number): void {
    if (!this.plan || this.ended) return;
    if (this.endT >= 0) {
      this.endT -= dt;
      if (this.endT < 0) {
        this.ended = true;
        // Whatever is left of them pulls out.
        for (const e of this.ents) if (e.alive && e.side === 'them') {
          e.alive = false;
          this.th.units.remove(e.obj);
        }
        this.ev.onEnd?.(this.result);
      }
      return;
    }
    const them = this.ents.filter((e) => e.alive && e.side === 'them');
    const assault = this.plan.mission.kind === 'assault';
    if (assault) {
      const targets = them.filter((e) => e.kind === 'turret' || e.kind === 'core' || e.kind === 'mother');
      const ours = this.ents.some((e) => e.alive && e.side === 'us' && e.unit);
      if (!targets.length) return this.finish(true, 'TARGET DESTROYED');
      if (!ours) return this.finish(false, 'THE FLEET IS LOST');
      if (this.time >= this.plan.limit) {
        const left = this.objectives().map((o) => `${o.kind === 'turret' ? 'SPIRE' : 'CORE'} ${SECTOR_DEFS[o.sector].short} ${Math.round(o.hp * 100)}%`);
        return this.finish(false, `OUT OF TIME: FALLING BACK. STILL STANDING: ${left.join(', ')}`);
      }
      return;
    }
    const done = this.groupIdx >= this.plan.groups.length;
    if (done && !them.length) return this.finish(true, 'WAVE DEFEATED');
    if (this.time >= this.plan.limit) return this.finish(true, 'THE SURVIVORS RETREAT');
  }

  private finish(won: boolean, why: string): void {
    this.result.won = won;
    this.endT = 2.5;
    this.ev.onAlert?.(why);
    if (won) sfx.fanfare();
    else sfx.alarm();
  }

  /** Testing: end the battle now. */
  debugEnd(won: boolean): void {
    if (!this.plan) return;
    if (won) {
      for (const e of this.ents) if (e.alive && e.side === 'them') this.kill(e);
      this.groupIdx = this.plan.groups.length;
    } else this.finish(false, 'TEST');
  }

  // ------------------------------------------------------------ draw

  private draw(dt: number): void {
    const c = this.th.center;
    const look = new Vector3();
    const bars = this.th.bars;
    bars.begin();
    for (const e of this.ents) {
      if (!e.alive) continue;
      e.obj.position.copy(e.pos);
      if (e.kind !== 'drone' && e.arriving <= 0) bars.add(e.pos, e.hp / e.max, e.side === 'them', barWidth(e));
      const fixed = e.side === 'them' && ALIEN[e.kind as AlienKind].speed === 0;
      if (fixed) continue;
      if (e.vel.lengthSq() > 0.01) {
        look.copy(e.pos).add(e.vel).add(c);
        e.obj.lookAt(look);
      } else if (e.side === 'us' && e.unit && HUMAN[e.unit.kind].layer !== 'fleet') {
        // Satellites face out from the planet, slowly turning.
        look.copy(e.pos).multiplyScalar(2).add(c);
        e.obj.lookAt(look);
        e.obj.rotateZ(this.time * 0.2 + e.phase);
      }
      // Health shows in a flicker when low.
      e.obj.visible = e.hp > e.max * 0.25 || Math.floor(this.time * 8 + e.phase) % 4 !== 0;
    }
    bars.end();
    void dt;
  }

  /** An assault's targets still standing: kind, sector, share of hull left. */
  objectives(): { kind: AlienKind; sector: SectorId; hp: number }[] {
    return this.ents
      .filter((e) => e.alive && e.side === 'them' && (e.kind === 'turret' || e.kind === 'core' || e.kind === 'mother'))
      .map((e) => ({ kind: e.kind as AlienKind, sector: e.sector, hp: e.hp / e.max }));
  }

  /** Health of our units, for the panels. */
  unitHp(id: number): number | null {
    const e = this.ents.find((x) => x.alive && x.unit?.id === id);
    return e ? e.hp / e.max : null;
  }

  dispose(): void {
    this.th.clearUnits();
    this.ents = [];
    this.shots = [];
  }
}

