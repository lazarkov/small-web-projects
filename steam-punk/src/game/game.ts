import type { Sfx } from '../audio';
import { laneOffset, type Graph } from '../graph';
import type { Grid } from '../grid';
import type { Input } from '../input';
import { RC, type CityMap } from '../map';
import { PAL } from '../palette';
import type { Fx } from '../render/fx';
import { hash1, pick, rand } from '../util';
import { carBlocked, kerbParking, parkingSpot, updateCars } from './cars';
import { _free, freePoint, pedDensity, startWalk, updateChars, walled } from './chars';
import { updatePlayer } from './player';
import { applyAvatar, DEFAULT_AVATAR, loadAvatar, type Avatar } from './avatar';
import { Indoor } from '../interior/indoor';
import { dress } from './looks';
import { Progress } from './progress';
import { Army } from './army';
import { AI, CAR, CARS, isLaw, isLawCar, KIND, noAmmo, ST, WEAPON, WEAPONS, type Car, type Char, type WorldGrid } from './types';

const hex = (s: string) => parseInt(s.slice(1), 16);
const MAX_CHARS = 200;
const MAX_CARS = 60;

/**
 * A gem on the ground. `temp` > 0: a drop (cash, a dropped gun) that vanishes after that many seconds
 * instead of respawning. `amount`: yen for cash, rounds for a dropped gun (0 = the weapon's default).
 */
export interface Pickup { x: number; z: number; type: number; active: boolean; respawn: number; color: string; temp: number; amount: number; }
/** Pickup types: weapons use their WEAPON id; these are extra. */
export const PICK_HEALTH = 100;
export const PICK_ARMOR = 101;
export const PICK_CASH = 102;
/** Armour is always out of 100 (the HUD's brass bar). */
export const ARMOR_MAX = 100;
const MAX_DROPS = 16;

export interface Turf { kind: number; x: number; z: number; r: number; }
export interface Popup { x: number; z: number; text: string; color: string; t: number; }
export interface Message { text: string; color: string; big: boolean; t: number; }

/** A line of speech shown in the dialogue box (pixel UI). `portrait` is a KIND, or -1 for staff/strangers. */
export interface Dialogue { who: string; text: string; color: string; portrait: number; t: number; }

export interface ShopItem { name: string; price: number; desc: string; color: string; id: string; }

export type Phase = 'attract' | 'play' | 'wasted' | 'busted' | 'over' | 'paused';

/** Heat for each star. One comes quickly for a real crime in front of a cop; five take a sustained rampage. */
export const WANTED_AT = [40, 260, 800, 1900, 3600];
/** Least time (s) spent at a star before the next can come, so stars climb one at a time. */
const STAR_DWELL = [0, 8, 20, 40, 60, 0];
/** Crime counts for less the hotter it already is. */
const HEAT_GAIN = [1, 1, 0.8, 0.65, 0.5, 0.4];

export class Game {
  readonly chars: Char[] = [];
  readonly cars: Car[] = [];
  readonly player: Char;
  /** The player's look from character creation (src/game/avatar.ts); applied on every respawn. */
  avatar: Avatar = loadAvatar() ?? { ...DEFAULT_AVATAR };
  readonly pickups: Pickup[] = [];
  readonly turfs: Turf[] = [];
  readonly popups: Popup[] = [];
  readonly messages: Message[] = [];
  /** Player's ammo by weapon id (fists and knife: 1 = owned). */
  readonly ammo = noAmmo();

  phase: Phase = 'attract';
  phaseT = 0;
  time = 0;
  score = 0;
  mult = 1;
  comboT = 0;
  combo = 0;
  lives = 3;
  nextLife = 50_000;
  heat = 0;
  wanted = 0;
  unseenT = 0;
  /** Seconds at the current wanted level. */
  starT = 0;
  /** Where the law last saw the player (helicopters search there once they lose you). */
  seenX = 0;
  seenZ = 0;
  /** Five stars: helicopters and tank shells (src/game/army.ts). */
  readonly army = new Army();
  shake = 0;
  focusX = 0;
  focusZ = 0;
  /** View radius in metres: grows when driving fast (the camera zooms out). */
  viewR = 70;
  district = '';
  /** Current dialogue line, or null. Set with say(). */
  dialogue: Dialogue | null = null;
  /** The last character the player hit and how long ago (for the enemy health bar), like a brawler HUD. */
  target: Char | null = null;
  targetT = 0;
  /** Set while the player is inside a building (owned by src/interior). */
  interior: {
    building: number; type: number; name: string;
    /** Interior size in metres and its world origin (it is built far outside the district), the street door in world coords. */
    w: number; d: number; x0: number; z0: number; public: boolean; doorX: number; doorZ: number;
  } | null = null;
  /** XP, level, skills, unlocks, points of interest, waypoint (src/game/progress.ts). Survives game over. */
  readonly progress = new Progress();
  /** A full-screen overlay is open (world map / skill tree): the simulation is frozen meanwhile. */
  overlay: 'map' | 'skills' | 'inventory' | null = null;
  /** Yen in the player's pocket. Change it with earn()/spend(). */
  money = 0;
  /** Who last hurt the player, how long ago (s) and from where: for the HUD's damage indicator. */
  hurtFrom: Char | null = null;
  hurtT = 99;
  /** Dev menu god mode: the player and their car take no damage. */
  god = false;
  hurtX = 0;
  hurtZ = 0;
  /** An open shop menu (src/ui/shop.ts draws it, the economy code drives it), or null. */
  shop: { title: string; keeper: string; items: ShopItem[]; sel: number } | null = null;
  /** Hint for the HUD when the player stands at a door, e.g. 'E: ENTER LIBRARY'; null otherwise. */
  prompt: string | null = null;
  /** Black-out for door transitions, 0..1 (main.ts draws it). */
  fade = 0;
  /** Which room is simulated: 0 the city, 1 the current interior (see Char.room). */
  room = 0;
  /** The collision grid in use: the city grid, or the interior's while inside. */
  grid: WorldGrid;
  readonly indoor: Indoor;
  private spawnT = 0;
  private scratch: number[] = [];
  private hospitals: { x: number; z: number }[];
  private stations: { x: number; z: number }[];

  constructor(
    readonly map: CityMap,
    readonly cityGrid: Grid,
    readonly walk: Graph,
    readonly drive: Graph,
    readonly fx: Fx,
    readonly sfx: Sfx,
    readonly input: Input,
  ) {
    this.grid = cityGrid;
    for (let i = 0; i < MAX_CHARS; i++) this.chars.push(blankChar(i));
    for (let i = 0; i < MAX_CARS; i++) this.cars.push(blankCar(i));
    this.player = this.chars[0];
    const d = (n: string) => map.districts.find((x) => x.name === n) ?? { x: 0, z: 0 };
    const gear = d('CENTER GAI'), ronin = d('TAKESHITA STREET');
    this.turfs.push({ kind: KIND.yakuza, x: gear.x + 20, z: gear.z - 20, r: 190 }, { kind: KIND.biker, x: ronin.x, z: ronin.z, r: 210 });
    this.hospitals = map.pois.filter((p) => p.kind === 'hospital' || p.kind === 'clinic');
    this.stations = map.pois.filter((p) => p.kind === 'police');
    if (!this.hospitals.length) this.hospitals = [{ x: 0, z: 0 }];
    if (!this.stations.length) this.stations = [{ x: 0, z: 0 }];
    this.placePickups();
    this.indoor = new Indoor(this);
    this.progress.bind(this);
  }

  // ------------------------------------------------------------ lifecycle

  /** Attract mode: the city runs on its own behind the title screen. */
  attract(): void {
    this.indoor.reset();
    this.phase = 'attract';
    this.player.active = false;
    this.focusX = 0; this.focusZ = 40;
  }

  start(): void {
    this.indoor.reset();
    this.dialogue = null; this.prompt = null;
    for (const c of this.chars) c.active = false;
    for (const c of this.cars) c.active = false;
    this.money = 300; this.hurtFrom = null; this.hurtT = 99; this.shop = null;
    this.score = 0; this.mult = 1; this.combo = 0; this.lives = 3; this.nextLife = 50_000;
    this.heat = 0; this.wanted = 0; this.starT = 0; this.army.reset();
    this.popups.length = 0; this.messages.length = 0;
    for (const p of this.pickups) p.active = p.temp === 0;
    this.progress.missions.cancel(); this.progress.onRespawn();
    // A different corner of the city every run.
    const st = this.randomStart();
    this.respawnPlayer(st.x, st.z, false, true);
    this.phase = 'play';
    this.populate();
    this.msg(`WELCOME TO ${st.name}`, PAL.neon[1], true);
  }

  /**
   * Where a new run begins: a random named neighbourhood inside the map (not on its fenced edge), then a
   * random ordinary street there - no footpaths or steps, not walled in, not gang turf, not inside a
   * wall. Falls back to the Scramble if nothing fits.
   */
  private randomStart(): { x: number; z: number; name: string } {
    const [x0, z0, x1, z1] = this.map.extent;
    const mx = (x1 - x0) * 0.12, mz = (z1 - z0) * 0.12;
    const inside = (x: number, z: number) => x > x0 + mx && x < x1 - mx && z > z0 + mz && z < z1 - mz;
    const areas = this.map.districts.filter((d) => inside(d.x, d.z));
    const g = this.walk;
    for (let tries = 0; tries < 40 && areas.length; tries++) {
      const d = areas[Math.floor(rand() * areas.length)];
      const edges = g.near(d.x, d.z, 0, 70, this.scratch).filter((e) => g.cls[e] < RC.foot && g.len[e] > 8);
      for (let k = 0; k < 6 && edges.length; k++) {
        const e = edges[Math.floor(rand() * edges.length)];
        if (walled(this, e)) continue;
        const [x, z] = this.sidewalkPoint(e, 0.25 + rand() * 0.5, rand() < 0.5 ? 1 : -1);
        if (!inside(x, z) || this.turfAt(x, z) >= 0 || this.cityGrid.blocked(x, z, 0.4)) continue;
        return { x, z, name: d.name };
      }
    }
    return { x: 5, z: 50, name: 'SHIBUYA' };
  }

  private respawnPlayer(x: number, z: number, keepWeapons: boolean, exact = false): void {
    const p = this.player;
    this.progress.recompute(); // the avatar's hidden physique may have changed
    Object.assign(p, blankChar(0));
    p.active = true;
    p.kind = KIND.player;
    p.hp = this.progress.stats.maxHp;
    applyAvatar(p, this.avatar);
    const e = exact ? -1 : this.walk.closest(x, z);
    if (e >= 0) {
      const [sx, sz] = this.sidewalkPoint(e, 0.5, 1);
      p.x = sx; p.z = sz;
    } else { p.x = x; p.z = z; }
    if (!keepWeapons) { this.ammo.fill(0); this.ammo[0] = 1; }
    p.weapon = WEAPON.fists;
    this.focusX = p.x; this.focusZ = p.z;
  }

  // ------------------------------------------------------------ the frame

  update(dt: number): void {
    this.time += dt;
    this.phaseT += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.phase === 'paused' || this.phase === 'over' || this.overlay) return;

    const p = this.player;
    if (this.phase !== 'attract') this.indoor.update(dt);
    if (this.phase === 'play') this.progress.update(dt);
    if (this.phase === 'play') updatePlayer(this, dt);
    updateChars(this, dt);
    // Inside, the street is frozen as you left it.
    if (!this.interior) { updateCars(this, dt); this.army.update(this, dt); }
    this.updatePickups(dt);
    this.progress.gear.update(this, dt);
    this.updateWanted(dt);

    // Camera focus and spawn radius.
    if (this.phase === 'attract') {
      const t = this.time * 0.035;
      this.focusX = Math.sin(t) * 260 - 60;
      this.focusZ = Math.cos(t * 0.7) * 340 - 260;
      this.viewR = 80;
    } else if (p.active) {
      const car = p.car;
      this.focusX = car ? car.x : p.x;
      this.focusZ = car ? car.z : p.z;
      const I = this.interior;
      if (I) {
        // Keep the room on screen: don't show the void past the walls when the room is big enough.
        const hx = this.viewR * 0.62, hz = this.viewR * 0.3;
        this.focusX = I.w > hx * 2 ? Math.min(I.x0 + I.w - hx, Math.max(I.x0 + hx, p.x)) : I.x0 + I.w / 2;
        this.focusZ = I.d > hz * 2 ? Math.min(I.z0 + I.d - hz, Math.max(I.z0 + hz, p.z)) : I.z0 + I.d / 2;
      }
      const sp = car ? Math.hypot(car.vx, car.vz) : 0;
      const want = this.indoor.plan ? this.indoor.plan.view : car ? 80 + sp * 2.2 : 62;
      this.viewR += (want - this.viewR) * Math.min(1, dt * 1.5);
    }

    this.hurtT += dt;
    this.targetT += dt;
    if (this.target && (this.targetT > 4 || !this.target.active)) this.target = null;
    if (this.dialogue && (this.dialogue.t += dt) > 2.5 + this.dialogue.text.length * 0.05) this.dialogue = null;
    this.comboT -= dt;
    if (this.comboT <= 0 && this.combo > 0) { this.progress.onCombo(this.combo, this.focusX, this.focusZ); this.combo = 0; this.mult = 1; }

    for (let i = this.popups.length - 1; i >= 0; i--) if ((this.popups[i].t += dt) > 1.3) this.popups.splice(i, 1);
    for (let i = this.messages.length - 1; i >= 0; i--) if ((this.messages[i].t += dt) > (this.messages[i].big ? 2.6 : 2)) this.messages.splice(i, 1);

    this.spawnT -= dt;
    if (this.spawnT <= 0 && !this.interior) { this.spawnT = 0.2; this.spawn(); }

    this.updateDistrict();

    if (this.phase === 'wasted' || this.phase === 'busted') {
      if (this.phaseT > 3.2) {
        const wasted = this.phase === 'wasted';
        // Caught or killed indoors: back out on the street first, then off to the hospital or koban.
        if (this.interior) this.indoor.leave(null);
        if (wasted) this.lives--;
        if (this.lives < 0) { this.phase = 'over'; this.phaseT = 0; return; }
        const list = wasted ? this.hospitals : this.stations;
        let best = list[0], bd = Infinity;
        for (const s of list) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
        if (p.car) { p.car.driver = null; p.car = null; }
        // A hospital bill or a fine, before the slate is wiped.
        const cost = Math.min(this.money, wasted ? 200 + Math.floor(this.money * 0.1) : 250 + 250 * Math.max(1, this.wanted));
        this.money -= cost;
        this.heat = 0; this.wanted = 0; this.starT = 0; this.mult = 1; this.combo = 0;
        // Clear the area of the cops (riot squad, army) that caught you.
        for (const c of this.chars) if (c.active && c !== p && isLaw(c.kind)) c.active = false;
        for (const c of this.cars) if (c.active && isLawCar(c.type) && (c.ai === AI.chase || c.type === CAR.tank)) { c.active = false; if (c.driver) c.driver.active = false; }
        this.army.reset();
        this.respawnPlayer(best.x, best.z, false);
        this.progress.onRespawn();
        this.phase = 'play';
        this.phaseT = 0;
        this.msg(wasted ? `LIVES LEFT ${this.lives}` : 'WEAPONS CONFISCATED', PAL.neon[2], false);
        if (cost > 0) this.msg(wasted ? `HOSPITAL BILL -${cost} YEN` : `FINE -${cost} YEN`, '#ff6a6a', false);
      }
    }
  }

  // ------------------------------------------------------------ score, wanted, messages

  addScore(points: number, x: number, z: number, label?: string): void {
    if (this.phase !== 'play') return;
    this.combo++;
    this.comboT = 3.5;
    this.mult = Math.min(8, 1 + Math.floor(this.combo / 3));
    const pts = points * this.mult;
    this.score += pts;
    this.popups.push({ x, z, text: label ? `${label} ${pts}` : `${pts}`, color: pick([PAL.neon[0], PAL.neon[1], PAL.neon[2], PAL.neon[3]]), t: 0 });
    if (this.score >= this.nextLife) {
      this.nextLife += 50_000;
      this.lives++;
      this.msg('EXTRA LIFE!', PAL.neon[3], true);
      this.sfx.oneUp();
    }
  }

  /** How easily cops pick the player out (hidden rule from the avatar's looks); a car hides most of it. */
  lookFactor(): number {
    const n = this.progress.stats.noticed;
    return this.player.car ? 1 + (n - 1) * 0.3 : n;
  }

  /** A crime by the player at (x, z): heat rises, twice as fast if a cop is watching. */
  crime(amount: number, x: number, z: number): void {
    if (this.phase !== 'play') return;
    let seen = false;
    for (const c of this.chars) {
      if (!c.active || !isLaw(c.kind) || c.state === ST.dead || c.state === ST.down) continue;
      if (Math.hypot(c.x - x, c.z - z) < 35 * this.lookFactor() && this.grid.ray(c.x, c.z, x, z) >= 1) { seen = true; break; }
    }
    if (!seen && !this.interior) seen = this.army.spotted(this, x, z, this.lookFactor());
    this.heat += amount * (seen ? 2 : 1) * this.progress.stats.heatMul * HEAT_GAIN[this.wanted];
    if (seen) this.unseenT = 0;
    // Witnesses call it in: the police know where it happened, if not where you went.
    this.seenX = x; this.seenZ = z;
    if (seen && this.heat < WANTED_AT[0]) this.heat = WANTED_AT[0];
    // Bank at most the next star's worth: the one after has to be earned at its own level.
    const w = this.wanted;
    this.heat = Math.min(this.heat, w >= 4 ? WANTED_AT[4] * 1.5 : WANTED_AT[w + 1] - 1);
  }

  /** Straight to `stars` (a job that starts with the police on you). */
  setWanted(stars: number): void {
    const s = Math.max(0, Math.min(5, stars));
    this.heat = s ? WANTED_AT[s - 1] + 20 : 0;
    if (s > this.wanted) this.sfx.wanted();
    this.wanted = s; this.starT = 0; this.unseenT = 0;
  }

  private updateWanted(dt: number): void {
    const p = this.player;
    if (this.phase !== 'play' || !p.active) return;
    const before = this.wanted;
    let seen = false;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    const look = this.lookFactor(), range = 45 * look;
    if (this.heat > 0) {
      for (const c of this.chars) {
        if (!c.active || !isLaw(c.kind) || c.state === ST.dead) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        // A patrol not yet on the case only notices you close up.
        const onCase = c.hostile || (c.car !== null && c.car.ai === AI.chase);
        if (d < (onCase ? range : range * 0.5) && this.grid.ray(c.x, c.z, px, pz) >= 1) { seen = true; break; }
      }
      if (!seen && !this.interior) seen = this.army.spotted(this, px, pz, look);
    }
    this.unseenT = seen ? 0 : this.unseenT + dt;
    if (seen) { this.seenX = px; this.seenZ = pz; }
    if (this.unseenT > 7 * look) this.heat = Math.max(0, this.heat - dt * (25 + this.heat * 0.05) * this.progress.stats.wantedDecay);
    let w = 0;
    while (w < WANTED_AT.length && this.heat >= WANTED_AT[w]) w++;
    // One star at a time, and not before the current one has had its time.
    if (w > before) w = this.starT >= STAR_DWELL[before] ? before + 1 : before;
    this.starT = w === before ? this.starT + dt : 0;
    this.wanted = w;
    if (w > before) {
      this.sfx.wanted();
      if (w === 4) { this.msg('RIOT SQUAD DEPLOYED', '#8fb4ff', true); this.say('KIDOTAI', 'Riot police! Drop it and get on the ground!', '#8fb4ff', KIND.swat); }
      if (w === 5) { this.msg('THE ARMY IS COMING', '#e8f070', true); this.say('JSDF', 'All units: armour and air support moving in.', '#e8f070', KIND.soldier); this.sfx.klaxon(); }
    }
  }

  /** Wanted level is flashing (cops have lost sight, heat is draining). */
  get cooling(): boolean { return this.wanted > 0 && this.unseenT > 7; }

  say(who: string, text: string, color = '#ffffff', portrait = -1): void {
    this.dialogue = { who, text, color, portrait, t: 0 };
  }

  /** Adds yen (with a green popup at x, z). */
  earn(amount: number, x: number, z: number, label?: string): void {
    if (amount <= 0) return;
    amount *= this.progress.stats.cashMul;
    this.money += Math.round(amount);
    this.popups.push({ x, z, text: `${label ? label + ' ' : ''}¥${Math.round(amount)}`, color: '#7dff6a', t: 0 });
  }

  /** Takes yen if the player has enough; false (and nothing taken) otherwise. */
  spend(amount: number): boolean {
    if (this.money < amount) return false;
    this.money -= amount;
    return true;
  }

  msg(text: string, color: string, big: boolean): void {
    this.messages.push({ text, color, big, t: 0 });
    if (this.messages.length > 4) this.messages.shift();
  }

  wasted(): void {
    if (this.phase !== 'play') return;
    this.phase = 'wasted';
    this.phaseT = 0;
    this.progress.onCaught('WASTED');
    this.sfx.wasted();
  }

  busted(): void {
    if (this.phase !== 'play') return;
    this.phase = 'busted';
    this.phaseT = 0;
    this.progress.onCaught('BUSTED');
    this.sfx.busted();
  }

  private updateDistrict(): void {
    let best = '', bd = 260;
    for (const d of this.map.districts) {
      const dd = Math.hypot(d.x - this.focusX, d.z - this.focusZ);
      if (dd < bd) { bd = dd; best = d.name; }
    }
    if (best && best !== this.district) {
      this.district = best;
      if (this.phase === 'play') { this.msg(best, PAL.neon[Math.floor(hash1(best.length * 7) * 6)], false); this.progress.onDistrict(best, this.focusX, this.focusZ); }
    }
  }

  turfAt(x: number, z: number): number {
    for (const t of this.turfs) if (Math.hypot(x - t.x, z - t.z) < t.r) return t.kind;
    return -1;
  }

  // ------------------------------------------------------------ pickups

  private placePickups(): void {
    const R = (k: number) => hash1(k * 131 + 7);
    // A dozen kinds, cycled so every neighbourhood gets a mix: health, armour, cash and every gun.
    const types = [
      PICK_HEALTH, WEAPON.pistol, PICK_CASH, WEAPON.shotgun, PICK_HEALTH, WEAPON.smg, PICK_ARMOR, PICK_CASH,
      WEAPON.knife, WEAPON.pistol, PICK_HEALTH, WEAPON.sniper, PICK_CASH, WEAPON.deagle, PICK_ARMOR, WEAPON.shotgun,
      WEAPON.ak47, PICK_HEALTH, WEAPON.grenade, PICK_CASH, WEAPON.m4, PICK_ARMOR, WEAPON.pistol, WEAPON.rpg,
    ];
    const pts: { x: number; z: number }[] = [];
    for (let k = 0; k < 6000 && pts.length < 56; k++) {
      const e = Math.floor(R(k) * this.walk.count);
      if (this.walk.cls[e] > RC.foot) continue;
      const [x, z] = this.sidewalkPoint(e, 0.5, R(k + 1) < 0.5 ? 1 : -1);
      if (this.cityGrid.blocked(x, z, 0.6)) continue;
      if (pts.some((p) => Math.hypot(p.x - x, p.z - z) < 70)) continue;
      pts.push({ x, z });
    }
    pts.forEach((p, i) => {
      const type = types[i % types.length];
      this.pickups.push({ ...p, type, active: true, respawn: 0, color: pickupColor(type), temp: 0, amount: type === PICK_CASH ? 150 + Math.floor(R(i + 77) * 4) * 50 : 0 });
    });
    // Slots for drops (cash, dropped guns), reused.
    for (let i = 0; i < MAX_DROPS; i++) this.pickups.push({ x: 0, z: 0, type: PICK_CASH, active: false, respawn: 1e9, color: '', temp: -1, amount: 0 });
  }

  /** Drops a temporary pickup at (x, z): yen (PICK_CASH) or a weapon with `amount` rounds. */
  drop(type: number, x: number, z: number, amount: number): void {
    let slot: Pickup | null = null, oldest = Infinity;
    for (const k of this.pickups) {
      if (k.temp === 0) continue;
      if (!k.active) { slot = k; break; }
      if (k.temp < oldest) { oldest = k.temp; slot = k; }
    }
    if (!slot) return;
    // Nudge it off walls so it can be reached.
    let px = x, pz = z;
    for (let a = 0; a < 6 && this.grid.blocked(px, pz, 0.3); a++) { px = x + Math.cos(a) * 0.9; pz = z + Math.sin(a) * 0.9; }
    slot.x = px; slot.z = pz; slot.type = type; slot.amount = amount; slot.color = pickupColor(type);
    slot.active = true; slot.temp = 25; slot.respawn = 1e9;
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (const k of this.pickups) {
      if (!k.active) {
        if (k.temp !== 0) continue;
        k.respawn -= dt;
        if (k.respawn <= 0) k.active = true;
        continue;
      }
      if (k.temp > 0 && (k.temp -= dt) <= 0) { k.temp = -1; k.active = false; continue; }
      if (this.phase !== 'play' || !p.active) continue;
      const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
      if (Math.abs(px - k.x) > 3 || Math.abs(pz - k.z) > 3) continue;
      if (Math.hypot(px - k.x, pz - k.z) > (p.car ? 2.6 : 1.2)) continue;
      if (k.type === PICK_HEALTH) {
        const maxHp = this.progress.stats.maxHp;
        if (p.hp >= maxHp) continue;
        p.hp = Math.min(maxHp, p.hp + maxHp / 2);
        this.msg('HEALTH', PAL.neon[0], false);
      } else if (k.type === PICK_ARMOR) {
        const am = this.progress.stats.armorMax;
        if (p.armor >= am) continue;
        p.armor = am;
        this.msg('BRASS ARMOUR', PAL.brass, false);
      } else if (k.type === PICK_CASH) {
        this.earn(k.amount, k.x, k.z);
        this.sfx.coin();
      } else {
        const w = WEAPONS[k.type];
        this.ammo[k.type] = w.melee ? 1 : this.ammo[k.type] + Math.round((k.amount || w.ammo) * this.progress.stats.ammoMul);
        if (p.weapon === WEAPON.fists || !p.car) p.weapon = k.type;
        this.msg(w.name, w.color, false);
      }
      k.active = false;
      k.respawn = k.type === PICK_CASH ? 75 : 40;
      if (k.temp !== 0) k.temp = -1;
      if (k.type !== PICK_CASH) this.sfx.pickup();
      this.fx.emit(6, k.x, 1, k.z, 16);
    }
  }

  // ------------------------------------------------------------ spawning

  /** A point on edge e at fraction t, on the sidewalk on `side` (+1 left, -1 right of travel). */
  sidewalkPoint(e: number, t: number, side: number): [number, number] {
    const g = this.walk;
    const l = g.len[e] || 1;
    // Pulled in toward the centre line until clear of the walls (never inside a building on a narrow street).
    freePoint(this, e, l * t, side, g.cls[e] >= RC.foot ? 0.5 : g.width[e] / 2 + 0.9);
    return [_free[0], _free[1]];
  }

  /** Lane point on drive edge e at fraction t. */
  lanePoint(e: number, t: number): [number, number, number] {
    const g = this.drive;
    const a = g.from[e], b = g.to[e];
    const ax = g.x(a), az = g.z(a), bx = g.x(b), bz = g.z(b);
    const l = g.len[e] || 1;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    const off = laneOffset(g, e);
    return [ax + (bx - ax) * t + dz * off, az + (bz - az) * t - dx * off, Math.atan2(dz, dx)];
  }

  newChar(kind: number): Char | null {
    for (let i = 1; i < this.chars.length; i++) {
      const c = this.chars[i];
      if (c.active) continue;
      Object.assign(c, blankChar(i));
      c.active = true;
      c.kind = kind;
      c.seed = rand();
      dress(c, kind);
      c.speed = kind === KIND.ped ? 1.2 + rand() * 0.6 : 1.4;
      return c;
    }
    return null;
  }

  newCar(type: number): Car | null {
    for (const c of this.cars) {
      if (c.active) continue;
      Object.assign(c, blankCar(c.id));
      c.active = true;
      c.type = type;
      c.spec = CARS[type];
      c.hp = c.spec.hp;
      c.seed = rand();
      c.turret = rand() * 7;
      c.color = type === CAR.swatVan ? hex('#22304e') : type === CAR.tank ? hex('#5e6a3c') : type === CAR.police ? 0xf4f2ff : type === CAR.taxi ? hex(rand() < 0.5 ? '#fff19e' : '#a0f0e4')
        : type === CAR.gang ? hex(rand() < 0.5 ? PAL.brass : PAL.neon[0]) : type === CAR.rocket ? hex(rand() < 0.5 ? '#ff7ad9' : '#6af2ff') : type === CAR.kei || type === CAR.keiTruck ? hex(pick(type === CAR.keiTruck && rand() < 0.7 ? PAL.carColors.slice(0, 4) : PAL.keiColors)) : hex(pick(PAL.carColors));
      return c;
    }
    return null;
  }

  /** Puts a driver of `kind` in a car. */
  seat(car: Car, kind: number): Char | null {
    const d = this.newChar(kind);
    if (!d) return null;
    d.state = ST.inCar;
    d.car = car;
    car.driver = d;
    d.x = car.x; d.z = car.z;
    return d;
  }

  /** Fills the visible streets at once (spawning normally happens just off-screen). */
  private populate(): void {
    const fx = this.focusX, fz = this.focusZ;
    for (let k = 0; k < 75; k++) this.spawnPed(fx, fz, 4, this.viewR * 1.2, -1);
    for (let k = 0; k < 16; k++) this.spawnTraffic(fx, fz, 12, this.viewR * 1.2, -1);
    for (let k = 0; k < 6; k++) this.spawnParked(fx, fz, 8, this.viewR);
  }

  /** Truly stuck traffic removed out of view, as a last resort (counted: it should stay near zero). */
  stuckDespawns = 0;

  private spawn(): void {
    const fx = this.focusX, fz = this.focusZ;
    const rIn = this.viewR * 0.95, rOut = this.viewR * 1.5, rKill = this.viewR * 2.1;
    const p = this.player;

    // Despawn what has drifted far away.
    for (const c of this.chars) {
      if (!c.active || c === p || c.state === ST.inCar) continue;
      const d = Math.hypot(c.x - fx, c.z - fz);
      if (d > rKill || (c.state === ST.dead && c.stateT > 25 && d > rIn)) c.active = false;
    }
    for (const car of this.cars) {
      if (!car.active || car === p.car) continue;
      const d = Math.hypot(car.x - fx, car.z - fz);
      const keep = car.touched < 40 && d < 250;
      if ((d > rKill && !keep) || ((car.stuckT > 12 || car.fails >= 5) && car.driver && d > rIn)) {
        if (d <= rKill) this.stuckDespawns++;
        car.active = false;
        if (car.driver) { car.driver.active = false; car.driver = null; }
      }
    }

    let peds = 0, cops = 0, swat = 0, soldiers = 0, traffic = 0, parked = 0, police = 0, vans = 0, tanks = 0;
    for (const c of this.chars) {
      if (!c.active || c === p || c.state === ST.inCar) continue;
      if (c.kind === KIND.cop && c.hostile) cops++;
      else if (c.kind === KIND.swat && c.hostile) swat++;
      else if (c.kind === KIND.soldier && c.hostile) soldiers++;
      else peds++;
    }
    for (const c of this.cars) {
      if (!c.active) continue;
      if (c.type === CAR.tank && c.hp > 0) tanks++;
      else if (c.ai === AI.parked) parked++;
      else if (c.type === CAR.police && c.ai === AI.chase) police++;
      else if (c.type === CAR.swatVan && c.ai === AI.chase) vans++;
      else traffic++;
    }

    const central = Math.hypot(fx, fz) < 750;
    // Busiest around the Scramble Crossing.
    const wantPeds = Math.round((central ? 96 : 62) * (1 + 0.45 * Math.exp(-Math.hypot(fx, fz) / 300)));
    const wantTraffic = central ? 24 : 18;
    // Reinforcements only while the law has eyes on the player; out of sight, those already out search
    // where you were last seen.
    const w = this.phase === 'play' && this.unseenT <= 2 ? this.wanted : 0;
    // Who comes for you: patrol cops, then the riot squad (4 stars), then the army (5 stars).
    const wantCops = [0, 3, 4, 5, 4, 3][w];
    const wantPolice = [0, 0, 2, 3, 3, 2][w];
    const wantSwat = [0, 0, 0, 0, 4, 2][w], wantVans = [0, 0, 0, 0, 2, 1][w];
    const wantSoldiers = w === 5 ? 6 : 0;
    const wantTanks = w === 5 ? (this.starT > 40 ? 2 : this.starT > 6 ? 1 : 0) : 0;
    const wantHelis = w === 5 ? (this.starT > 50 ? 2 : 1) : 0;

    for (let k = 0; k < 6 && peds < wantPeds; k++, peds++) this.spawnPed(fx, fz, rIn, rOut, -1);
    for (let k = 0; k < 2 && cops < wantCops; k++, cops++) this.spawnPed(fx, fz, rIn * 0.9, rOut, KIND.cop);
    for (let k = 0; k < 2 && swat < wantSwat; k++, swat++) this.spawnPed(fx, fz, rIn * 0.9, rOut, KIND.swat);
    for (let k = 0; k < 2 && soldiers < wantSoldiers; k++, soldiers++) this.spawnPed(fx, fz, rIn * 0.9, rOut, KIND.soldier);
    for (let k = 0; k < 2 && traffic < wantTraffic; k++, traffic++) this.spawnTraffic(fx, fz, rIn, rOut, -1);
    for (let k = 0; k < 1 && police < wantPolice; k++, police++) this.spawnTraffic(fx, fz, rIn, rOut, CAR.police);
    if (vans < wantVans) this.spawnTraffic(fx, fz, rIn, rOut, CAR.swatVan);
    if (tanks < wantTanks) this.spawnTraffic(fx, fz, rIn, rOut * 1.15, CAR.tank);
    if (this.army.hunting() < wantHelis && !this.interior) this.army.spawnHeli(this, fx, fz);
    if (parked < 7) this.spawnParked(fx, fz, rIn, rOut);
  }

  private spawnPed(fx: number, fz: number, rIn: number, rOut: number, force: number): void {
    const edges = this.walk.near(fx, fz, rIn, rOut, this.scratch);
    if (!edges.length) return;
    // Weighted by how busy each street is (shops, the Scramble): best of a few random picks, kept by chance.
    let e = edges[Math.floor(rand() * edges.length)];
    for (let k = 0; k < 3; k++) {
      const o = edges[Math.floor(rand() * edges.length)];
      if (pedDensity(this, o) * rand() > pedDensity(this, e) * rand()) e = o;
    }
    if (force < 0 && rand() * 1.2 > pedDensity(this, e)) return;
    if (walled(this, e)) return;
    const side = rand() < 0.5 ? 1 : -1;
    const [x, z] = this.sidewalkPoint(e, rand(), side);
    if (this.cityGrid.blocked(x, z, 0.3)) return;
    let kind: number = force;
    if (kind < 0) {
      const turf = this.turfAt(x, z);
      const r = rand();
      kind = turf >= 0 && r < 0.3 ? turf : r > 0.95 ? KIND.cop : KIND.ped;
    }
    const c = this.newChar(kind);
    if (!c) return;
    c.x = x; c.z = z; c.edge = e; c.side = side;
    c.heading = Math.atan2(this.walk.z(this.walk.to[e]) - this.walk.z(this.walk.from[e]), this.walk.x(this.walk.to[e]) - this.walk.x(this.walk.from[e]));
    if (force === KIND.cop) { c.hostile = true; c.state = ST.chase; c.weapon = this.wanted >= 4 ? WEAPON.smg : this.wanted >= 3 ? WEAPON.pistol : WEAPON.fists; return; }
    if (force === KIND.swat || force === KIND.soldier) { c.hostile = true; c.state = ST.chase; return; }
    // Walking pace: most stroll 1.1-1.5 m/s, some dawdle, some hurry.
    const r = rand();
    if (kind === KIND.ped) c.speed = r < 0.12 ? 0.85 + rand() * 0.25 : r > 0.88 ? 1.7 + rand() * 0.3 : 1.1 + rand() * 0.45;
    startWalk(this, c);
    // Company: a friend walking alongside, or a little group stood chatting.
    const g2 = rand();
    if (g2 < 0.28) {
      const n = g2 < 0.08 ? 2 : 1;
      const chat = g2 < 0.12;
      if (chat) { c.state = ST.idle; c.pause = 4 + rand() * 10; c.fx = c.x + Math.cos(c.heading); c.fz = c.z + Math.sin(c.heading); }
      for (let i = 0; i < n; i++) {
        const ang = c.heading + (chat ? (i + 1) * 2.1 : Math.PI / 2 * (i ? -1 : 1));
        const fx2 = x + Math.cos(ang) * (chat ? 1.0 : 0.7), fz2 = z + Math.sin(ang) * (chat ? 1.0 : 0.7);
        if (this.cityGrid.blocked(fx2, fz2, 0.3)) continue;
        const f = this.newChar(kind);
        if (!f) break;
        f.x = fx2; f.z = fz2; f.edge = e; f.side = side; f.heading = c.heading; f.speed = c.speed;
        startWalk(this, f);
        if (chat) { f.state = ST.idle; f.pause = c.pause + rand() * 3; f.fx = x; f.fz = z; c.fx = fx2; c.fz = fz2; }
      }
    }
  }

  private carFits(x: number, z: number, minGap: number): boolean {
    for (const c of this.cars) if (c.active && Math.hypot(c.x - x, c.z - z) < minGap) return false;
    return !this.cityGrid.blocked(x, z, 1.2);
  }

  private spawnTraffic(fx: number, fz: number, rIn: number, rOut: number, force: number): void {
    if (!this.drive.solid) { const cg = this.cityGrid; this.drive.fitAll((x, z) => cg.solid(x, z)); }
    const edges = this.drive.near(fx, fz, rIn, rOut, this.scratch);
    if (!edges.length) return;
    const e = edges[Math.floor(rand() * edges.length)];
    if ((this.drive.cls[e] === RC.service && rand() < 0.85) || this.drive.dead[e]) return;
    // Tanks keep to the big roads (they would wedge in a back street).
    if (force === CAR.tank && (this.drive.cls[e] > RC.tertiary || this.drive.roomL[e] + this.drive.roomR[e] < 7.5 || this.drive.tight[e])) return;
    const [x, z, h] = this.lanePoint(e, 0.15 + rand() * 0.7);
    if (!this.carFits(x, z, force === CAR.tank ? 12 : 9)) return;
    let type: number = force;
    const turf = this.turfAt(x, z);
    if (type < 0) {
      const r = rand();
      type = turf >= 0 && r < 0.25 ? CAR.gang : r < 0.22 ? CAR.taxi : r < 0.38 ? CAR.kei : r < 0.44 ? CAR.keiTruck : r < 0.58 ? CAR.hatch : r < 0.67 ? CAR.van : r < 0.72 ? CAR.rocket : r < 0.75 ? CAR.police : CAR.sedan;
    }
    const car = this.newCar(type);
    if (!car) return;
    car.x = x; car.z = z; car.heading = h; car.edge = e;
    if (carBlocked(this, car, x, z, h)) { car.active = false; return; }
    const law = force >= 0 && isLawCar(force);
    car.ai = law ? AI.chase : AI.traffic;
    car.siren = force === CAR.police || force === CAR.swatVan;
    car.turret = h;
    const kind = type === CAR.police ? KIND.cop : type === CAR.swatVan ? KIND.swat : type === CAR.tank ? KIND.soldier : type === CAR.gang ? (turf >= 0 ? turf : KIND.yakuza) : KIND.ped;
    // Already rolling: traffic that pops into being from a standstill looks spawned.
    const v0 = force === CAR.tank ? 4 : law ? 8 : 4 + rand() * 4;
    if (!this.seat(car, kind)) car.active = false;
    else { car.vx = Math.cos(h) * v0; car.vz = Math.sin(h) * v0; }
  }

  private spawnParked(fx: number, fz: number, rIn: number, rOut: number): void {
    // Car parks first; else the kerb of a street wide enough (or a service road) that the lane stays clear.
    let x: number, z: number, h: number, e = -1;
    const lot = rand() < 0.6 ? parkingSpot(this, fx, fz, rIn, rOut) : null;
    if (lot) [x, z, h] = lot;
    else {
      const edges = this.drive.near(fx, fz, rIn, rOut, this.scratch);
      if (!edges.length) return;
      e = edges[Math.floor(rand() * edges.length)];
      const g = this.drive;
      const off = kerbParking(this, e);
      const l = g.len[e];
      if (off < 0 || l < 12) return;
      const t = 0.2 + rand() * 0.6;
      const a = g.from[e], b = g.to[e];
      const dx = (g.x(b) - g.x(a)) / l, dz = (g.z(b) - g.z(a)) / l;
      x = g.x(a) + (g.x(b) - g.x(a)) * t + dz * off; z = g.z(a) + (g.z(b) - g.z(a)) * t - dx * off;
      h = Math.atan2(dz, dx);
    }
    if (!this.carFits(x, z, 7)) return;
    const r = rand();
    const car = this.newCar(r < 0.08 ? CAR.rocket : r < 0.3 ? CAR.kei : r < 0.38 ? CAR.keiTruck : r < 0.5 ? CAR.van : r < 0.68 ? CAR.hatch : CAR.sedan);
    if (!car) return;
    car.x = x; car.z = z; car.heading = h; car.edge = e; car.ai = AI.parked;
    if (carBlocked(this, car, x, z, car.heading)) car.active = false;
  }
}

export function pickupColor(type: number): string {
  if (type === PICK_HEALTH) return '#ff4f9a';
  if (type === PICK_ARMOR) return PAL.brass;
  if (type === PICK_CASH) return '#4dffb0';
  return WEAPONS[type].color;
}

function blankChar(id: number): Char {
  return {
    id, active: false, kind: KIND.ped, state: ST.walk, stateT: 0, x: 0, z: 0, vx: 0, vz: 0, heading: 0, hp: 40, armor: 0,
    speed: 1.4, edge: -1, side: 1, tx: 0, tz: 0, weapon: WEAPON.fists, ammo: 0, cooldown: 0, attackT: 0, move: 0, combo: 0, comboT: 0, anim: 0, hitT: 0,
    shirt: 0xffffff, pants: 0x333333, skin: 0xffd8b8, hair: 0x222222, hat: false, car: null, hostile: false, fx: 0, fz: 0, grabT: 0, seed: 0, room: 0, name: '', look: 0, look2: 0, pause: 0, leg: 0,
  };
}

function blankCar(id: number): Car {
  return {
    id, active: false, type: CAR.sedan, spec: CARS[CAR.sedan], x: 0, z: 0, heading: 0, vx: 0, vz: 0, angVel: 0, steer: 0, hp: 100,
    driver: null, ai: AI.none, edge: -1, color: 0xffffff, burnT: 0, stuckT: 0, reverseT: 0, siren: false, seed: 0, touched: 999, lastHit: null, next: -1, pass: 0, passShift: 0, fails: 0, yieldT: 0, waitT: 0, turret: 0, gunT: 2,
  };
}
