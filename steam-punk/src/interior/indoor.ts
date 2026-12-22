import { Group } from 'three';

import { moveChar } from '../game/chars';
import type { Game } from '../game/game';
import { VIP_LEVEL } from '../game/progress';
import { KIND, ST, WEAPON, WEAPONS, type Char, strideRate } from '../game/types';
import { ENTRY, ENTRY_NAMES, ENTRY_PUBLIC } from '../map';
import { PAL } from '../palette';
import { PFX } from '../render/fx';
import { angDiff, rand } from '../util';
import { makePlan } from './layouts';
import { animateBlinks, buildMesh, ROLE, type Built, type Plan } from './plan';
import { RoomGrid } from './room-grid';
import { catalogFor, closeShop, pricedItems, type Catalog } from './shops';

/** An enterable door in the city. */
/** `gun`: one of the few shop entries that is a gun shop instead (see pickGunShops). */
export interface Door { b: number; x: number; z: number; angle: number; type: number; name: string; pub: boolean; gun: boolean; }

/** How many shops sell guns, and their names. */
const GUN_SHOPS = 7;
const GUN_NAMES = ['COGWORKS GUN SHOP', 'BRASS BARREL GUNS', 'IRON KETTLE ARMS', 'PISTON & POWDER', 'GEARSMITH ARMS', 'STEAMWORKS GUNS', 'COPPER COIL ARMS'];
/** Shopkeepers serve you within this distance (across a counter). */
const SHOP_R = 3.0;

interface Npc {
  c: Char;
  role: number;
  tag: string;
  name: string;
  color: string;
  lines: string[];
  li: number;
  hx: number; hz: number; hh: number;
  /** Spot being walked to (customers) or destination (commuters: spot index, -1 exit). */
  spot: number;
  wait: number;
  talkT: number;
  /** 0 normal, 1 walking up to the player, 2 escorting the player out. */
  mode: number;
}

/** Where interiors are built: far outside the district, so city distance checks never reach them. */
const OX = 5000, OZ = 5000;
const DOOR_R = 1.6;
/** What a locked door tells you (# = the level). */
const LOCKED_LINES = [
  'Sorry, members only. Come back when you\'re somebody. (LEVEL #)',
  'Closed to you, kid. Make a name for yourself first. (LEVEL #)',
  'The door won\'t budge. Word is they let in LEVEL # and up.',
];
const FADE_OUT = 0.25, FADE_IN = 0.3;
const MAX_NPC = 48;

const YELLS: Record<number, string[]> = {
  [ENTRY.konbini]: ['Kyaa! Somebody call the police!', 'Take the money, just go!'],
  [ENTRY.library]: ['Shhh-- HELP! Security!', 'Not the rare books!'],
  [ENTRY.station]: ['Police! Police!', 'Everyone stay calm!'],
  [ENTRY.hotel]: ['Security! Call the police!', 'Not in the lobby!'],
  [ENTRY.office]: ['Code red in the lobby!', 'Call the police!'],
  [ENTRY.shrine]: ['Have you no respect?!', 'The kami are watching you!'],
  [ENTRY.arcade]: ['Hey! Game over, pal!', 'Call the cops!'],
};
const YELL_DEFAULT = ['Kyaa!', 'Somebody call the police!'];
const SHUSH = ['Shhh!', 'Shhhh! This is a library.', 'No running in the library, please.', 'Last warning. QUIET.'];
const BUMP = ['Sumimasen.', 'Oh! Excuse me.', 'Hey, watch it.', '...'];
/** Music/ambience per type: 0 none, 1 arcade, 2 karaoke, 3 station, 4 shop muzak, 5 hush. */
const AMBIENCE = [4, 4, 4, 4, 0, 5, 3, 4, 5, 5, 2, 1, 5];

const hx = (s: string) => parseInt(s.slice(1), 16);

/**
 * Going inside buildings: door detection in the city, a fade, a procedural interior built in its own
 * little world (its own grid, far from the city) with staff and customers, the scripts that make a
 * hotel or an office throw you out, and the way back to the street.
 */
export class Indoor {
  /** Added to the scene by main.ts; holds the current interior's meshes. */
  readonly root = new Group();
  doors: Door[] = [];
  /** The door in reach (outside), and its distance. */
  near: Door | null = null;
  nearD = Infinity;
  private lockedFor: Door | null = null;
  private lockedText = '';
  /** Player autopilot while being escorted (screen axes). */
  auto = false;
  autoX = 0;
  autoZ = 0;
  plan: Plan | null = null;

  private g: Game;
  private grid: RoomGrid | null = null;
  private built: Built | null = null;
  private door: Door | null = null;
  private farDoor: Door | null = null;
  private exitField: Uint16Array = new Uint16Array(0);
  private playerField: Uint16Array = new Uint16Array(0);
  private playerFieldT = 0;
  private spotFields: Uint16Array[] = [];
  private spotUsed: Uint8Array = new Uint8Array(0);
  private npcs: Npc[] = [];
  private nNpc = 0;
  private tmp = [0, 0];
  // Transition.
  private trans = 0;
  private transTo: Door | null = null;
  private transIn = false;
  private swapped = false;
  private thrown = false;
  // Scripts.
  private t = 0;
  private stage = 0;
  private stageT = 0;
  private alarmed = false;
  private alarmT = 0;
  private called = false;
  private copT = 0;
  private copsIn = 0;
  private shushN = 0;
  private shushT = 0;
  private gateSide = 1;
  private gateWarned = false;
  private blessed = false;
  private escortT = 0;
  private fxT = 0;

  constructor(g: Game) {
    this.g = g;
    this.root.visible = false;
    for (let i = 0; i < MAX_NPC; i++) {
      this.npcs.push({ c: null as unknown as Char, role: 0, tag: '', name: '', color: '', lines: [], li: 0, hx: 0, hz: 0, hh: 0, spot: -1, wait: 0, talkT: 0, mode: 0 });
    }
    this.refreshDoors();
  }

  /** Re-reads Building.entry from the map (call after editing entries by hand). */
  refreshDoors(): void {
    this.doors = [];
    this.g.map.buildings.forEach((b, i) => {
      const e = b.entry;
      if (!e) return;
      // The pixel font is ASCII only: names in Japanese script fall back to the type's label.
      const raw = e.name && /^[\x20-\x7e]+$/.test(e.name) ? e.name : '';
      const name = (raw || ENTRY_NAMES[e.type] || 'BUILDING').toUpperCase();
      this.doors.push({ b: i, x: e.x, z: e.z, angle: e.angle, type: e.type, name, pub: e.public ?? ENTRY_PUBLIC[e.type] ?? true, gun: false });
    });
    this.pickGunShops();
  }

  /**
   * Turns a handful of public shops into gun shops, spread across the map: the first is the shop
   * nearest the starting point (but not on top of it), each next one the shop farthest from those
   * already picked. Deterministic: depends only on the map. The entry's name is changed too, so
   * anything reading the map (door prompts, labels) sees the gun shop.
   */
  private pickGunShops(): void {
    const shops = this.doors.filter((d) => d.type === ENTRY.shop && d.pub);
    if (!shops.length) return;
    const picked: Door[] = [];
    let first = shops[0], fd = Infinity;
    for (const d of shops) { const dist = Math.hypot(d.x - 5, d.z - 50); if (dist > 60 && dist < fd) { fd = dist; first = d; } }
    picked.push(first);
    while (picked.length < Math.min(GUN_SHOPS, shops.length)) {
      let best: Door | null = null, bd = -1;
      for (const d of shops) {
        if (picked.includes(d)) continue;
        let m = Infinity;
        for (const q of picked) m = Math.min(m, Math.hypot(d.x - q.x, d.z - q.z));
        if (m > bd) { bd = m; best = d; }
      }
      if (!best) break;
      picked.push(best);
    }
    picked.forEach((d, k) => {
      d.gun = true;
      d.name = GUN_NAMES[k % GUN_NAMES.length];
      const e = this.g.map.buildings[d.b].entry;
      if (e) e.name = d.name;
    });
  }

  /** The current interior's counter, if it has one. */
  catalog: Catalog | null = null;
  private keeper: Npc | null = null;

  /** Player pressed E indoors: open the shop if a shopkeeper is in reach. */
  tryShop(): boolean {
    const g = this.g, k = this.keeper;
    if (!this.catalog || !k || g.shop || this.alarmed || this.auto) return false;
    const cat = this.catalog;
    g.shop = { title: cat.title, keeper: k.name, items: pricedItems(g, cat.items), sel: 0 };
    g.say(k.name, cat.hello, k.color, -1);
    k.talkT = 8;
    g.sfx.tick();
    return true;
  }

  /** Finds the shopkeeper in reach (sets the prompt), and closes the menu when it no longer makes sense. */
  private updateShop(): void {
    const g = this.g, p = g.player;
    this.keeper = null;
    const cat = this.catalog;
    if (!cat || this.alarmed || g.phase !== 'play' || p.state === ST.dead) { closeShop(g); return; }
    for (let i = 0; i < this.nNpc; i++) {
      const n = this.npcs[i], c = n.c;
      if (!c.active || c.hostile || c.state === ST.dead || c.state === ST.down || c.state === ST.flee || !cat.tags.includes(n.tag)) continue;
      if (Math.abs(c.x - p.x) > SHOP_R || Math.abs(c.z - p.z) > SHOP_R || Math.hypot(c.x - p.x, c.z - p.z) > SHOP_R) continue;
      this.keeper = n;
      break;
    }
    if (!this.keeper) { closeShop(g); return; }
    if (p.hitT > 0) { closeShop(g); return; }
    if (!g.shop && !this.busy) g.prompt = `E: SHOP - ${this.keeper.name}`;
  }

  get inside(): boolean { return this.plan !== null; }
  /** True during the fade: the player can't act. */
  get busy(): boolean { return this.trans > 0; }

  // ------------------------------------------------------------------ per step

  update(dt: number): void {
    const g = this.g, p = g.player;
    if (this.trans > 0) this.stepTransition(dt);
    if (!this.plan) {
      this.findDoor();
      return;
    }
    if (g.phase !== 'play' && g.phase !== 'wasted' && g.phase !== 'busted') return;
    this.t += dt;
    this.updateNpcs(dt);
    if (g.phase === 'play' && p.state !== ST.dead) this.scripts(dt);
    this.fxT += dt;
    if (this.fxT > 0.12 && this.built) {
      this.fxT = 0;
      animateBlinks(this.built, g.time);
      const s = this.plan.steam;
      for (let k = 0; k + 2 < s.length; k += 3) if (rand() < 0.5) g.fx.emit(PFX.steam, OX + s[k], s[k + 1], OZ + s[k + 2], 1, 0.15);
    }
    g.prompt = null;
    this.updateShop();
    this.checkExits();
  }

  private findDoor(): void {
    const g = this.g, p = g.player;
    this.near = null; this.nearD = Infinity;
    if (g.phase === 'play' && p.active && !p.car && (p.state === ST.walk || p.state === ST.idle)) {
      for (const d of this.doors) {
        const dx = d.x - p.x, dz = d.z - p.z;
        if (dx > DOOR_R || dx < -DOOR_R || dz > DOOR_R || dz < -DOOR_R) continue;
        const dd = Math.hypot(dx, dz);
        if (dd < DOOR_R && dd < this.nearD) { this.nearD = dd; this.near = d; }
      }
    }
    const n = this.near;
    let pr = '';
    if (n && !this.busy) {
      const lv = g.progress.doorUnlockLevel(n.type, n.gun);
      if (g.progress.level < lv) {
        if (n !== this.lockedFor) { this.lockedFor = n; this.lockedText = `LOCKED - LEVEL ${lv}`; }
        pr = this.lockedText;
      } else pr = g.wanted >= 4 ? `${n.name}: LOCKED` : `E: ENTER ${n.name}`;
    }
    g.prompt = pr || null;
  }

  /** Player pressed E next to a door. */
  tryEnter(d: Door): void {
    const g = this.g;
    if (this.busy) return;
    const lv = g.progress.doorUnlockLevel(d.type, d.gun);
    if (g.progress.level < lv) {
      g.say(d.name, LOCKED_LINES[(d.b + lv) % LOCKED_LINES.length].replace('#', String(lv)), '#ffb38a', -1);
      g.sfx.denied();
      return;
    }
    if (g.wanted >= 4) { g.msg('DOORS LOCKED - TOO HOT', PAL.neon[2], false); g.sfx.hurt(); return; }
    this.trans = 1e-6; this.transTo = d; this.transIn = true; this.swapped = false;
    const p = g.player;
    p.vx = p.vz = 0;
  }

  private startExit(to: Door, thrown = false): void {
    if (this.busy) return;
    this.trans = 1e-6; this.transTo = to; this.transIn = false; this.swapped = false; this.thrown = thrown;
    this.auto = false;
  }

  private stepTransition(dt: number): void {
    const g = this.g;
    this.trans += dt;
    if (!this.swapped) {
      g.fade = Math.min(1, this.trans / FADE_OUT);
      if (this.trans >= FADE_OUT) {
        this.swapped = true;
        if (this.transIn && this.transTo) this.enter(this.transTo);
        else if (this.transTo) this.leave(this.transTo, this.thrown);
      }
    } else {
      g.fade = Math.max(0, 1 - (this.trans - FADE_OUT) / FADE_IN);
      if (this.trans >= FADE_OUT + FADE_IN) { this.trans = 0; g.fade = 0; }
    }
  }

  // ------------------------------------------------------------------ building and leaving

  private enter(d: Door): void {
    const g = this.g, p = g.player;
    if (g.phase !== 'play') return;
    const b = g.map.buildings[d.b];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < b.ring.length; i += 2) { x0 = Math.min(x0, b.ring[i]); x1 = Math.max(x1, b.ring[i]); z0 = Math.min(z0, b.ring[i + 1]); z1 = Math.max(z1, b.ring[i + 1]); }
    const plan = makePlan(d.type, d.name, Math.max(x1 - x0, z1 - z0), Math.min(x1 - x0, z1 - z0), d.b, d.gun);
    this.catalog = catalogFor(d.type, d.gun, d.name);
    this.keeper = null;
    this.plan = plan;
    this.door = d;
    this.farDoor = plan.farX >= 0 ? this.otherStation(d) : null;

    // Collision: everything walls, then the floor, the door gaps, and each solid box.
    const grid = new RoomGrid(OX - 1, OZ - 1.5, plan.w + 2, plan.d + 3);
    grid.rect(OX, OZ, OX + plan.w, OZ + plan.d, 0);
    grid.rect(OX + plan.doorX - plan.doorW / 2, OZ + plan.d - 0.1, OX + plan.doorX + plan.doorW / 2, OZ + plan.d + 0.4, 0);
    if (plan.farX >= 0) grid.rect(OX + plan.farX - 1.5, OZ - 0.6, OX + plan.farX + 1.5, OZ + 0.1, 0);
    const bx = plan.boxes;
    for (let k = 0; k < bx.length; k += 8) {
      if (!(bx[k + 7] & 1)) continue;
      grid.rect(OX + bx[k], OZ + bx[k + 2], OX + bx[k + 3], OZ + bx[k + 5], 1);
    }
    grid.finish();
    this.grid = grid;
    this.exitField = grid.field(OX + plan.doorX, OZ + plan.d + 0.1);
    this.playerField = new Uint16Array(grid.w * grid.h);
    this.spotFields = plan.spots.map((s) => grid.field(OX + s.x, OZ + s.z));
    this.spotUsed = new Uint8Array(plan.spots.length);

    this.built = buildMesh(plan);
    this.built.group.position.set(OX, 0, OZ);
    this.root.add(this.built.group);
    this.root.visible = true;

    // Free up people far away outside so the interior has characters to use.
    for (const c of g.chars) {
      if (!c.active || c === p || c.state === ST.inCar || c.room !== 0) continue;
      if (Math.hypot(c.x - d.x, c.z - d.z) > 60) c.active = false;
    }

    g.grid = grid;
    g.room = 1;
    g.interior = { building: d.b, type: d.type, name: d.name, w: plan.w, d: plan.d, x0: OX, z0: OZ, public: d.pub, doorX: OX + plan.doorX, doorZ: OZ + plan.d };
    p.room = 1;
    p.x = OX + plan.doorX; p.z = OZ + plan.d - 2.0;
    g.progress.onEnter(d.type, d.gun, d.b, p.x, p.z - 1);
    p.vx = p.vz = 0; p.heading = -Math.PI / 2;
    p.state = ST.walk; p.stateT = 0;
    g.focusX = p.x; g.focusZ = p.z;
    g.viewR = plan.view;
    g.target = null;
    g.dialogue = null;

    this.t = 0; this.stage = 0; this.stageT = 0; this.alarmed = false; this.alarmT = 0; this.called = false;
    this.copT = 0; this.copsIn = 0; this.shushN = 0; this.shushT = 0; this.gateWarned = false; this.blessed = false;
    this.gateSide = 1; this.auto = false; this.escortT = 0;
    this.nNpc = 0;
    for (const s of plan.staff) {
      const c = g.newChar(KIND.ped);
      if (!c) break;
      c.room = 1;
      c.x = OX + s.x; c.z = OZ + s.z; c.heading = s.h; c.state = ST.idle;
      c.shirt = s.shirt; c.pants = s.pants; if (s.hair !== undefined) c.hair = s.hair;
      c.name = s.name;
      c.hp = s.hp ?? 40; c.weapon = s.weapon ?? WEAPON.fists;
      const n = this.addNpc(c, s.role);
      if (!n) break;
      n.tag = s.tag; n.name = s.name; n.color = s.color; n.lines = s.lines;
      n.hx = c.x; n.hz = c.z; n.hh = s.h;
      n.talkT = s.tag === 'clerk' || s.tag === 'reception' || s.tag === 'gate' || s.tag === 'guard' ? 1.5 : 0;
    }
    for (let k = 0; k < plan.crowd; k++) this.spawnCustomer(true);

    g.sfx.door();
    g.sfx.indoor(AMBIENCE[d.type] ?? 0);
    if (d.gun) this.sayTag('clerk', 'Welcome. Look, don\'t touch. Talk to me to buy.');
    else if (d.type === ENTRY.konbini) this.sayTag('clerk', 'Irasshaimase!');
    else if (d.type === ENTRY.restaurant) this.sayTag('clerk', 'Irasshai!!');
    else if (d.type === ENTRY.karaoke || d.type === ENTRY.cafe || d.type === ENTRY.shop) this.sayTag('clerk', d.type === ENTRY.cafe ? 'Hi! Welcome in!' : 'Irasshaimase!');
    g.msg(d.name, PAL.neon[Math.floor((d.b * 0.618) % 1 * 6)], false);
  }

  /** Back to the street at `to` (pass null to use the door we came in by). */
  leave(to: Door | null, thrown = false): void {
    const g = this.g, p = g.player;
    const d = to ?? this.door;
    for (const c of g.chars) if (c.active && c.room !== 0 && c !== p) { c.active = false; c.room = 0; }
    if (this.built) { this.root.remove(this.built.group); this.built.dispose(); this.built = null; }
    this.root.visible = false;
    this.plan = null; this.grid = null; this.nNpc = 0; this.auto = false;
    this.catalog = null; this.keeper = null; g.shop = null;
    this.spotFields = [];
    g.grid = g.cityGrid;
    g.room = 0;
    g.interior = null;
    g.prompt = null;
    g.dialogue = null;
    p.room = 0;
    g.sfx.indoor(0);
    if (!d) return;
    // Just outside the door, facing out.
    const ca = Math.cos(d.angle), sa = Math.sin(d.angle);
    let px = d.x + ca * 0.8, pz = d.z + sa * 0.8;
    outer: for (const r of [0.8, 1.2, 1.8, 2.6]) {
      for (const side of [0, 0.6, -0.6, 1.2, -1.2]) {
        const x = d.x + ca * r - sa * side, z = d.z + sa * r + ca * side;
        if (!g.cityGrid.blocked(x, z, 0.35)) { px = x; pz = z; break outer; }
      }
    }
    p.x = px; p.z = pz; p.heading = d.angle;
    p.vx = p.vz = 0;
    if (p.state !== ST.dead) { p.state = ST.walk; p.stateT = 0; }
    if (thrown && p.state !== ST.dead) {
      p.state = ST.down; p.stateT = 0; p.vx = ca * 4; p.vz = sa * 4;
      g.msg('THROWN OUT', PAL.neon[2], false);
    }
    g.focusX = p.x; g.focusZ = p.z;
    g.viewR = 62;
    g.sfx.door();
  }

  /** Drops everything (new game, title screen). */
  reset(): void {
    if (this.plan) this.leave(null);
    this.trans = 0; this.g.fade = 0; this.near = null;
  }

  private otherStation(d: Door): Door | null {
    let best: Door | null = null, bd = Infinity;
    for (const o of this.doors) {
      if (o.type !== ENTRY.station || o.b === d.b) continue;
      const dist = Math.hypot(o.x - d.x, o.z - d.z);
      if (dist > 60 && dist < bd) { bd = dist; best = o; }
    }
    if (!best) for (const o of this.doors) if (o.type === ENTRY.station && o !== d && Math.hypot(o.x - d.x, o.z - d.z) > 15) { best = o; break; }
    return best;
  }

  // ------------------------------------------------------------------ people

  private addNpc(c: Char, role: number): Npc | null {
    if (this.nNpc >= MAX_NPC) { c.active = false; return null; }
    const n = this.npcs[this.nNpc++];
    n.c = c; n.role = role; n.tag = ''; n.name = ''; n.color = '#ffffff'; n.lines = BUMP; n.li = 0;
    n.hx = c.x; n.hz = c.z; n.hh = c.heading; n.spot = -1; n.wait = 0; n.talkT = 0; n.mode = 0;
    return n;
  }

  private spawnCustomer(initial: boolean): void {
    const plan = this.plan!, g = this.g;
    if (!plan.spots.length) return;
    const commuter = plan.sources.length > 0 && (plan.type === ENTRY.station || plan.type === ENTRY.office);
    const c = g.newChar(KIND.ped);
    if (!c) return;
    c.room = 1;
    if (plan.suits && rand() < 0.75) { c.shirt = hx(rand() < 0.5 ? '#2b2f3a' : '#3a3f4e'); c.pants = hx('#22252e'); }
    const n = this.addNpc(c, commuter ? ROLE.commuter : ROLE.customer);
    if (!n) return;
    let s = -1;
    if (commuter) {
      // Commuters come from the door or a source (stairs, lifts) and head for another.
      const fromDoor = !initial && rand() < 0.5;
      const src = plan.sources[Math.floor(rand() * plan.sources.length)];
      const sp = plan.spots[src];
      if (initial) { const any = plan.spots[Math.floor(rand() * plan.spots.length)]; c.x = OX + any.x + (rand() - 0.5) * 2; c.z = OZ + any.z + (rand() - 0.5) * 2; }
      else if (fromDoor) { c.x = OX + plan.doorX + (rand() - 0.5) * 1.5; c.z = OZ + plan.d - 0.5; }
      else { c.x = OX + sp.x; c.z = OZ + sp.z; }
      if (this.grid!.blocked(c.x, c.z, 0.3)) { const f = this.grid!.nearestFree(c.x, c.z); if (f >= 0) { c.x = this.grid!.x0 + (f % this.grid!.w + 0.5) * 0.5; c.z = this.grid!.z0 + (Math.floor(f / this.grid!.w) + 0.5) * 0.5; } }
      n.spot = fromDoor || rand() < 0.4 ? plan.sources[Math.floor(rand() * plan.sources.length)] : -1;
      if (n.spot === src && !fromDoor) n.spot = -1;
      c.speed = 1.3 + rand() * 0.6;
      c.state = ST.walk;
      return;
    }
    for (let k = 0; k < 8; k++) {
      const i = Math.floor(rand() * plan.spots.length);
      if (!this.spotUsed[i]) { s = i; break; }
    }
    if (s < 0) s = Math.floor(rand() * plan.spots.length);
    const sp = plan.spots[s];
    if (initial) {
      c.x = OX + sp.x; c.z = OZ + sp.z; c.heading = sp.h; c.state = ST.idle;
      n.wait = (sp.seat ? 15 : 3) + rand() * (sp.seat ? 30 : 8);
    } else {
      c.x = OX + plan.doorX + (rand() - 0.5); c.z = OZ + plan.d - 0.5; c.state = ST.walk;
    }
    this.spotUsed[s] = 1;
    n.spot = s;
    c.speed = 1.0 + rand() * 0.5;
  }

  private steer(c: Char, tx: number, tz: number, speed: number, dt: number): void {
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1;
    const sp = Math.min(speed, d * 4);
    const k = Math.min(1, dt * 8);
    c.vx += ((dx / d) * sp - c.vx) * k;
    c.vz += ((dz / d) * sp - c.vz) * k;
    if (sp > 0.1) c.heading += angDiff(c.heading, Math.atan2(dz, dx)) * Math.min(1, dt * 10);
    c.anim += strideRate(Math.hypot(c.vx, c.vz)) * dt;
    moveChar(this.g, c, dt);
  }

  /** Walks down a flow field; returns the remaining distance in cells. */
  private walkField(c: Char, f: Uint16Array, speed: number, dt: number): number {
    const rem = this.grid!.next(f, c.x, c.z, this.tmp);
    this.steer(c, this.tmp[0], this.tmp[1], speed, dt);
    return rem;
  }

  private idle(c: Char, h: number, dt: number): void {
    const k = Math.min(1, dt * 8);
    c.vx -= c.vx * k; c.vz -= c.vz * k;
    c.heading += angDiff(c.heading, h) * Math.min(1, dt * 5);
    moveChar(this.g, c, dt);
  }

  private updateNpcs(dt: number): void {
    const g = this.g, p = g.player, plan = this.plan!;
    let cops = 0;
    for (let i = 0; i < this.nNpc; i++) {
      const n = this.npcs[i], c = n.c;
      if (!c.active || c.room !== 1) { this.dropNpc(i--); continue; }
      if (n.role === ROLE.cop) cops++;
      n.talkT -= dt;
      if (c.hitT > 0 && c.state !== ST.dead) this.violence(c.x, c.z);
      if (c.state === ST.dead) this.violence(c.x, c.z);
      if (c.state === ST.down || c.state === ST.dead || c.state === ST.chase || c.state === ST.inCar) continue;
      if (c.hostile && (c.state === ST.walk || c.state === ST.idle)) { c.state = ST.chase; c.stateT = 0; continue; }
      const dp = Math.hypot(p.x - c.x, p.z - c.z);

      if (c.state === ST.flee) {
        // Out of the building, the quickest way.
        if (this.walkField(c, this.exitField, 4.6, dt) <= 1 || Math.abs(c.z - (OZ + plan.d)) < 0.3) { c.active = false; this.dropNpc(i--); }
        continue;
      }

      switch (n.role) {
        case ROLE.staff:
        case ROLE.guard: {
          if (n.mode === 1 || n.mode === 2) { this.followPlayer(n, dt); break; }
          const dh = Math.hypot(n.hx - c.x, n.hz - c.z);
          if (dh > 0.35) { c.state = ST.walk; this.steer(c, n.hx, n.hz, 1.4, dt); break; }
          c.state = ST.idle;
          // Staff turn to look at you when you come close.
          this.idle(c, dp < 4 ? Math.atan2(p.z - c.z, p.x - c.x) : n.hh, dt);
          if (dp < 1.8 && n.talkT <= 0 && !this.alarmed && (!g.dialogue || g.dialogue.t > 1.5)) {
            g.say(n.name, n.lines[n.li++ % n.lines.length], n.color, -1);
            n.talkT = 7;
          }
          break;
        }
        case ROLE.customer: {
          if (this.alarmed) { c.state = ST.flee; c.stateT = 0; c.fx = p.x; c.fz = p.z; break; }
          if (c.state === ST.walk) {
            const f = this.spotFields[n.spot];
            const sp = plan.spots[n.spot];
            const rem = f ? this.walkField(c, f, c.speed, dt) : 0;
            if (rem <= 1 || Math.hypot(OX + sp.x - c.x, OZ + sp.z - c.z) < 0.45) {
              c.state = ST.idle; c.stateT = 0;
              n.wait = (sp.seat ? 15 : 3) + rand() * (sp.seat ? 30 : 9);
            } else if (c.stateT > 25) { c.state = ST.idle; n.wait = 2; }
          } else {
            const sp = plan.spots[n.spot];
            if (sp && Math.hypot(OX + sp.x - c.x, OZ + sp.z - c.z) < 0.8) this.steer(c, OX + sp.x, OZ + sp.z, 0.6, dt);
            this.idle(c, sp ? sp.h : c.heading, dt);
            n.wait -= dt;
            if (n.wait <= 0) {
              this.spotUsed[n.spot] = 0;
              let s = n.spot;
              for (let k = 0; k < 6 && (s === n.spot || this.spotUsed[s]); k++) s = Math.floor(rand() * plan.spots.length);
              n.spot = s; this.spotUsed[s] = 1;
              c.state = ST.walk; c.stateT = 0;
            }
          }
          if (dp < 0.75 && n.talkT <= 0 && Math.hypot(p.vx, p.vz) > 2 && rand() < 0.3 && (!g.dialogue || g.dialogue.t > 1.5)) {
            g.say('CUSTOMER', BUMP[Math.floor(rand() * BUMP.length)], '#d8d0ff', -1);
            n.talkT = 10;
          }
          break;
        }
        case ROLE.commuter: {
          if (this.alarmed) { c.state = ST.flee; c.stateT = 0; break; }
          c.state = ST.walk;
          const f = n.spot >= 0 ? this.spotFields[n.spot] : this.exitField;
          const rem = this.walkField(c, f, c.speed, dt);
          if (rem <= 1 || c.stateT > 40) { c.active = false; this.dropNpc(i--); this.spawnCustomer(false); }
          break;
        }
        case ROLE.cop: {
          // A cop who has given up walks back out.
          c.state = ST.walk;
          if (this.walkField(c, this.exitField, 2.2, dt) <= 1) { c.active = false; this.dropNpc(i--); }
          break;
        }
      }
    }
    this.copsIn = cops;
  }

  private dropNpc(i: number): void {
    const n = this.npcs[i];
    if (n.role === ROLE.customer && n.spot >= 0 && n.spot < this.spotUsed.length) this.spotUsed[n.spot] = 0;
    if (this.auto && n.mode === 2) this.auto = false;
    const last = this.npcs[this.nNpc - 1];
    this.npcs[i] = last;
    this.npcs[this.nNpc - 1] = n;
    this.nNpc--;
  }

  /** Walk up to the player (mode 1) or alongside them (mode 2), around obstacles. */
  private followPlayer(n: Npc, dt: number): void {
    const g = this.g, p = g.player, c = n.c, grid = this.grid!;
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    c.state = ST.walk;
    if (d < (n.mode === 2 ? 1.0 : 1.4)) { this.idle(c, Math.atan2(p.z - c.z, p.x - c.x), dt); return; }
    const speed = n.mode === 2 ? 3.4 : 2.2;
    if (grid.ray(c.x, c.z, p.x, p.z) >= 1) { this.steer(c, p.x, p.z, speed, dt); return; }
    this.playerFieldT -= dt;
    if (this.playerFieldT <= 0) { grid.field(p.x, p.z, this.playerField); this.playerFieldT = 0.4; }
    this.walkField(c, this.playerField, speed, dt);
  }

  private findTag(tag: string): Npc | null {
    for (let i = 0; i < this.nNpc; i++) {
      const n = this.npcs[i];
      if (n.tag === tag && n.c.active && n.c.state !== ST.dead && n.c.state !== ST.down && n.c.state !== ST.flee && !n.c.hostile) return n;
    }
    return null;
  }

  private sayTag(tag: string, text: string): boolean {
    const n = this.findTag(tag);
    if (!n) return false;
    this.g.say(n.name, text, n.color, -1);
    n.talkT = 6;
    return true;
  }

  /** Someone got hurt or a gun went off: people panic, staff yell, guards step in. */
  private violence(x: number, z: number): void {
    const g = this.g;
    if (this.alarmed) return;
    this.alarmed = true;
    this.alarmT = 0;
    this.auto = false;
    const yells = YELLS[this.plan!.type] ?? YELL_DEFAULT;
    for (let i = 0; i < this.nNpc; i++) {
      const n = this.npcs[i], c = n.c;
      if (!c.active || c.state === ST.dead) continue;
      if (n.role === ROLE.guard) { c.hostile = true; c.state = ST.chase; n.mode = 0; }
      else if (n.role === ROLE.customer || n.role === ROLE.commuter) { if (c.state !== ST.down) { c.state = ST.flee; c.stateT = 0; c.fx = x; c.fz = z; } }
    }
    for (let i = 0; i < this.nNpc; i++) {
      const n = this.npcs[i];
      if ((n.role === ROLE.staff || n.role === ROLE.guard) && n.c.active && n.c.state !== ST.dead) {
        g.say(n.name, yells[n.role === ROLE.guard ? 1 % yells.length : 0], '#ff6a6a', -1);
        break;
      }
    }
  }

  // ------------------------------------------------------------------ scripts

  private scripts(dt: number): void {
    const g = this.g, p = g.player, plan = this.plan!;
    const lz = p.z - OZ, lx = p.x - OX;
    const gun = p.attackT > 0.2 && !WEAPONS[p.weapon].melee;
    if (gun) this.violence(p.x, p.z);

    // Staff phone the police a moment after trouble starts.
    if (this.alarmed) {
      // Staff are witnesses: the heat doesn't cool while they're watching.
      if (this.alarmT < 14) g.unseenT = 0;
    }
    if (this.alarmed && this.called) this.alarmT += dt;
    if (this.alarmed && !this.called) {
      this.alarmT += dt;
      if (this.alarmT > 2.5) { this.called = true; this.alarmT = 2.5; g.crime(50, p.x, p.z); g.msg('POLICE CALLED', PAL.neon[2], false); }
    }

    // Wanted? The cops follow you in.
    if (g.wanted >= 1) {
      this.copT += dt;
      const want = Math.min(5, g.wanted + 1);
      if (this.copT > Math.max(2, 7 - g.wanted) && this.copsIn < want) {
        this.copT = this.copsIn === 0 ? 0 : 1.2 * (Math.max(2, 7 - g.wanted) - 1.5);
        const c = g.newChar(KIND.cop);
        if (c) {
          c.room = 1;
          c.x = OX + plan.doorX + (rand() - 0.5) * 1.2; c.z = OZ + plan.d - 0.4;
          c.hostile = true; c.state = ST.chase; c.heading = -Math.PI / 2; c.name = 'POLICE';
          c.weapon = g.wanted >= 4 ? WEAPON.smg : g.wanted >= 3 ? WEAPON.pistol : WEAPON.fists;
          if (this.addNpc(c, ROLE.cop)) {
            this.copsIn++;
            if (this.copsIn === 1) { g.msg('COPS COMING IN!', PAL.neon[2], false); g.say('POLICE', 'Police! Nobody move!', '#9ad0ff', KIND.cop); }
          }
        }
      }
    } else this.copT = 0;

    // Gate lines (station, office).
    if (plan.gateZ >= 0) {
      const side = lz < plan.gateZ ? -1 : 1;
      if (side !== this.gateSide) {
        this.gateSide = side;
        if (side < 0 && plan.type === ENTRY.station && !this.gateWarned) {
          this.gateWarned = true;
          this.sayTag('gate', 'Excuse me! Please touch your IC card at the gate!');
        }
        if (side < 0 && plan.type === ENTRY.office) {
          if (this.stage < 2) this.officeWarn();
          else if (this.stage === 2) this.escortOut('Right. That\'s it. Out you go.');
        }
      }
    }

    // Hotels and offices: who are you, then out you go.
    const vip = plan.type === ENTRY.hotel ? g.progress.level >= VIP_LEVEL.hotel : g.progress.level >= VIP_LEVEL.office;
    if (vip && this.stage === 0 && this.t > 0.7 && (plan.type === ENTRY.hotel || plan.type === ENTRY.office)) {
      // Big enough in this town to be waved through.
      this.stage = 5;
      if (plan.type === ENTRY.hotel) this.sayTag('reception', `Welcome back to the ${plan.name}. Your usual suite is ready.`);
      else this.sayTag('guard', 'Good to see you again. Go right on up.');
    }
    if (!vip && !this.alarmed && (plan.type === ENTRY.hotel || plan.type === ENTRY.office)) {
      this.stageT += dt;
      const guard = this.findTag('guard');
      if (plan.type === ENTRY.hotel) {
        if (this.stage === 0 && this.t > 0.7) { this.stage = 1; this.stageT = 0; this.sayTag('reception', `Welcome to the ${plan.name}... are you a guest here?`); }
        else if (this.stage === 1 && this.stageT > 11) {
          this.stage = 2; this.stageT = 0;
          if (guard) { guard.mode = 1; this.g.say(guard.name, 'Excuse me. The lobby is for hotel guests only.', guard.color, -1); }
        } else if (this.stage === 2 && this.stageT > 8) this.escortOut('I\'ll have to ask you to leave. This way, please.');
      } else {
        if (this.stage === 0 && this.t > 0.6) {
          this.stage = 1; this.stageT = 0;
          if (guard) { guard.mode = 1; g.say(guard.name, 'Excuse me, what are you doing here?', guard.color, -1); }
        } else if (this.stage === 1 && this.stageT > 8) this.officeWarn();
        else if (this.stage === 2 && this.stageT > 7) this.escortOut('Right. Out you go.');
      }
      // Resisting: swinging at anyone (or the air) once you've been warned.
      if (this.stage >= 2 && p.attackT > 0.2 && guard) {
        guard.c.hostile = true; guard.c.state = ST.chase; guard.mode = 0; this.auto = false;
        g.say(guard.name, 'Right, that\'s it! You asked for it!', '#ff6a6a', -1);
        g.crime(20, p.x, p.z);
        this.stage = 4;
      }
    }

    // Libraries: no running, no fighting.
    if (plan.type === ENTRY.library && !this.alarmed && this.stage < 3) {
      this.shushT -= dt;
      const sprint = Math.hypot(p.vx, p.vz) > 5.6;
      if ((sprint || p.attackT > 0.2) && this.shushT <= 0) {
        this.shushT = 2.2;
        this.shushN++;
        if (this.shushN >= 5) this.escortOut('That\'s it. Please leave the library.', 'librarian');
        else this.sayTag('librarian', SHUSH[Math.min(SHUSH.length - 1, this.shushN - 1)]);
      }
    }

    // The offering box: a coin, two claps, a little luck.
    if (plan.offering && !this.blessed && Math.hypot(lx - plan.offering[0], lz - plan.offering[1]) < 1.3) {
      this.blessed = true;
      const mh = g.progress.stats.maxHp;
      p.hp = Math.min(mh, p.hp + mh / 4);
      g.say('OFFERING BOX', 'You toss in a coin, bow twice, clap twice, bow once.', '#ffe08a', -1);
      g.msg('BLESSED +HEALTH', PAL.neon[3], false);
      g.sfx.clap();
    }

    // Being escorted: walk to the door.
    if (this.auto) {
      this.escortT += dt;
      const rem = this.grid!.next(this.exitField, p.x, p.z, this.tmp);
      const dx = this.tmp[0] - p.x, dz = this.tmp[1] - p.z, dl = Math.hypot(dx, dz) || 1;
      this.autoX = rem === 65535 ? 0 : dx / dl * 0.65; this.autoZ = rem === 65535 ? 1 : dz / dl * 0.65;
      if (this.escortT > 10 && this.door) this.startExit(this.door, true);
    }
  }

  private officeWarn(): void {
    this.stage = 2; this.stageT = 0;
    const guard = this.findTag('guard');
    if (guard) { guard.mode = 1; this.g.say(guard.name, 'This is a private building. Visitors sign in at reception. Please leave.', guard.color, -1); }
  }

  private escortOut(line: string, tag = 'guard'): void {
    const n = this.findTag(tag) ?? this.findTag('guard');
    this.stage = 3; this.stageT = 0;
    if (n) { n.mode = 2; this.g.say(n.name, line, n.color, -1); }
    this.auto = true; this.escortT = 0;
    this.g.msg('ESCORTED OUT', PAL.neon[2], false);
  }

  private checkExits(): void {
    const g = this.g, p = g.player, plan = this.plan!;
    if (this.busy || g.phase !== 'play' || p.state === ST.dead) return;
    const lx = p.x - OX, lz = p.z - OZ;
    if (lz > plan.d - 0.35 && Math.abs(lx - plan.doorX) < plan.doorW / 2) {
      const thrown = this.auto && plan.type === ENTRY.office;
      this.startExit(this.door!, thrown);
    } else if (plan.farX >= 0 && lz < 0.35 && Math.abs(lx - plan.farX) < 1.5) {
      this.startExit(this.farDoor ?? this.door!);
      if (this.farDoor) g.msg(`EXIT TO ${this.farDoor.name}`, PAL.neon[3], false);
    }
  }
}
