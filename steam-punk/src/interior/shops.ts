import type { Game, ShopItem } from '../game/game';
import { WEAPON, WEAPONS } from '../game/types';
import { ENTRY } from '../map';
import { track } from '../analytics';

/**
 * What each kind of counter sells, and what buying it does. Item ids: `hp:N` heals N, `full` heals
 * all, `ar:N` adds armour, `gun:W` the weapon with a full load, `ammo:W` one more load (you need the
 * gun), `token` an arcade token (points).
 */

const it = (name: string, price: number, desc: string, color: string, id: string): ShopItem => ({ name, price, desc, color, id });
const W = WEAPONS;

const KONBINI: ShopItem[] = [
  it('ONIGIRI', 120, '+25 HEALTH. TUNA MAYO.', '#ffffff', 'hp:25'),
  it('STEAM ENERGY DRINK', 220, '+60 HEALTH. TASTES LIKE BRASS.', '#6af2ff', 'hp:60'),
  it('KARAAGE BENTO', 480, '+120 HEALTH. WARMED UP.', '#ffb38a', 'hp:120'),
  it('BANDAGES', 650, 'BACK TO FULL HEALTH.', '#ff7ad9', 'full'),
  it('PADDED VEST', 900, '+50 ARMOUR.', '#e8b54a', 'ar:50'),
];
const CAFE: ShopItem[] = [
  it('DRIP COFFEE', 280, '+40 HEALTH.', '#c9a27a', 'hp:40'),
  it('MATCHA LATTE', 380, '+60 HEALTH.', '#8affc1', 'hp:60'),
  it('KATSU SANDO', 560, '+110 HEALTH.', '#ffe08a', 'hp:110'),
];
const RESTAURANT: ShopItem[] = [
  it('GYOZA', 400, '+70 HEALTH.', '#ffe08a', 'hp:70'),
  it('TONKOTSU RAMEN', 850, 'BACK TO FULL HEALTH.', '#ffb38a', 'full'),
];
const DEPARTMENT: ShopItem[] = [
  it('FIRST AID KIT', 700, 'BACK TO FULL HEALTH.', '#ff7ad9', 'full'),
  it('PADDED VEST', 900, '+50 ARMOUR.', '#e8b54a', 'ar:50'),
  it('BRASS ARMOUR', 1500, 'FULL ARMOUR.', '#e8b54a', 'ar:100'),
];
const SHOP: ShopItem[] = [
  it('LEATHER JACKET', 700, '+35 ARMOUR. LOOKS SHARP.', '#c9a27a', 'ar:35'),
  it('PADDED VEST', 900, '+50 ARMOUR.', '#e8b54a', 'ar:50'),
];
const KARAOKE: ShopItem[] = [
  it('MELON SODA', 250, '+40 HEALTH.', '#8affc1', 'hp:40'),
  it('FRIES PLATTER', 450, '+80 HEALTH.', '#fff27a', 'hp:80'),
];
const ARCADE: ShopItem[] = [
  it('GAME TOKEN', 100, 'ONE PLAY. +500 POINTS.', '#fff27a', 'token'),
  it('TOKEN CUP X10', 800, 'TEN PLAYS. +6000 POINTS.', '#fff27a', 'token10'),
];
const gun = (w: number, price: number, desc: string) => it(W[w].name, price, desc, W[w].color, `gun:${w}`);
const ammo = (w: number, name: string, price: number, unit: string) => it(name, price, `+${W[w].ammo} ${unit}.`, W[w].color, `ammo:${w}`);
const GUNS: ShopItem[] = [
  gun(WEAPON.pistol, 800, `SIDEARM. ${W[WEAPON.pistol].ammo} ROUNDS.`),
  gun(WEAPON.deagle, 1600, `HAND CANNON. ${W[WEAPON.deagle].ammo} ROUNDS. HITS HARD.`),
  gun(WEAPON.shotgun, 1800, `PUMP SHOTGUN. ${W[WEAPON.shotgun].ammo} SHELLS.`),
  gun(WEAPON.smg, 2500, `SMG. ${W[WEAPON.smg].ammo} ROUNDS.`),
  gun(WEAPON.grenade, 1500, `HE GRENADES x${W[WEAPON.grenade].ammo}. LOB AND RUN.`),
  gun(WEAPON.m4, 3100, `ASSAULT RIFLE. ${W[WEAPON.m4].ammo} ROUNDS. ACCURATE.`),
  gun(WEAPON.ak47, 2700, `ASSAULT RIFLE. ${W[WEAPON.ak47].ammo} ROUNDS. BRUTAL.`),
  gun(WEAPON.sniper, 4750, `SNIPER RIFLE. ${W[WEAPON.sniper].ammo} ROUNDS. ONE SHOT.`),
  gun(WEAPON.rpg, 6000, `ROCKET LAUNCHER. ${W[WEAPON.rpg].ammo} ROCKETS. DOWNS CHOPPERS.`),
  ammo(WEAPON.pistol, '9MM AMMO', 250, 'ROUNDS'),
  ammo(WEAPON.deagle, '.50 AE AMMO', 350, 'ROUNDS'),
  ammo(WEAPON.shotgun, 'BUCKSHOT', 400, 'SHELLS'),
  ammo(WEAPON.smg, 'SMG MAGS', 500, 'ROUNDS'),
  ammo(WEAPON.ak47, '7.62 AMMO', 600, 'ROUNDS'),
  ammo(WEAPON.m4, '5.56 AMMO', 600, 'ROUNDS'),
  ammo(WEAPON.sniper, '.338 AMMO', 700, 'ROUNDS'),
  ammo(WEAPON.grenade, 'GRENADE CRATE', 1200, 'GRENADES'),
  ammo(WEAPON.rpg, 'ROCKET CRATE', 2500, 'ROCKETS'),
  it('BRASS ARMOUR', 1200, 'FULL ARMOUR.', '#e8b54a', 'ar:100'),
];

export interface Catalog { title: string; items: ShopItem[]; tags: string[]; hello: string; }

/** The catalogue as this player sees it: prices scaled by stats.priceMul (rounded to 10 yen). */
export function pricedItems(g: Game, items: ShopItem[]): ShopItem[] {
  const m = g.progress.stats.priceMul;
  return m === 1 ? items : items.map((i) => ({ ...i, price: Math.max(10, Math.round((i.price * m) / 10) * 10) }));
}

/** The counter for an interior, or null where nothing is for sale. */
export function catalogFor(type: number, gun: boolean, name: string): Catalog | null {
  if (gun) return { title: name, items: GUNS, tags: ['clerk'], hello: 'Cash only, friend. What\'ll it be?' };
  switch (type) {
    case ENTRY.konbini: return { title: name, items: KONBINI, tags: ['clerk'], hello: 'Irasshaimase! Anything else?' };
    case ENTRY.cafe: return { title: name, items: CAFE, tags: ['clerk'], hello: 'What can I get you?' };
    case ENTRY.restaurant: return { title: name, items: RESTAURANT, tags: ['clerk', 'clerk2'], hello: 'Irasshai! What\'ll you have?' };
    case ENTRY.department: return { title: name, items: DEPARTMENT, tags: ['info', 'ba'], hello: 'May I help you find something?' };
    case ENTRY.shop: return { title: name, items: SHOP, tags: ['clerk', 'clerk2'], hello: 'Take your time!' };
    case ENTRY.karaoke: return { title: name, items: KARAOKE, tags: ['clerk'], hello: 'Food and drinks to your room?' };
    case ENTRY.arcade: return { title: name, items: ARCADE, tags: ['clerk'], hello: 'Tokens? Sure thing.' };
    default: return null;
  }
}

/** Why an item can't be bought right now, or null. */
export function blocked(g: Game, item: ShopItem): string | null {
  const p = g.player;
  const [kind, arg] = item.id.split(':');
  const n = Number(arg);
  const pr = g.progress, st = pr.stats;
  const lv = pr.itemLevel(item.id);
  if (pr.level < lv) return `UNLOCKS AT LEVEL ${lv}`;
  if ((kind === 'hp' || kind === 'full') && p.hp >= st.maxHp) return 'HEALTH FULL';
  if (kind === 'ar' && p.armor >= st.armorMax) return 'ARMOUR FULL';
  if (kind === 'ammo' && g.ammo[n] <= 0) return 'NEED THE GUN';
  if (kind === 'ammo' && g.ammo[n] >= W[n].ammo * 4 * st.ammoMul) return 'CARRYING MAX';
  if (kind === 'gun' && g.ammo[n] > 0) return 'OWNED';
  if (g.money < item.price) return 'NOT ENOUGH YEN';
  return null;
}

function apply(g: Game, item: ShopItem): void {
  const p = g.player;
  const [kind, arg] = item.id.split(':');
  const n = Number(arg);
  const st = g.progress.stats;
  if (kind === 'hp') p.hp = Math.min(st.maxHp, p.hp + n);
  else if (kind === 'full') p.hp = st.maxHp;
  else if (kind === 'ar') p.armor = Math.min(st.armorMax, p.armor + n);
  else if (kind === 'gun') { g.ammo[n] += Math.round(W[n].ammo * st.ammoMul); p.weapon = n; }
  else if (kind === 'ammo') g.ammo[n] += Math.round(W[n].ammo * st.ammoMul);
  else if (kind === 'token' || kind === 'token10') {
    const pts = kind === 'token' ? 500 : 6000;
    g.score += pts;
    g.popups.push({ x: p.x, z: p.z, text: `+${pts}`, color: '#fff27a', t: 0 });
  }
}

/** Menu keys while g.shop is open: Up/Down or W/S pick, E/Enter/Space buy, Esc or A/D (walk off) close. */
export function shopInput(g: Game): void {
  const s = g.shop, inp = g.input;
  if (!s) return;
  if (inp.hit('Escape', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Backspace')) { closeShop(g); return; }
  const n = s.items.length;
  if (inp.hit('KeyW', 'ArrowUp')) { s.sel = (s.sel + n - 1) % n; g.sfx.tick(); }
  if (inp.hit('KeyS', 'ArrowDown')) { s.sel = (s.sel + 1) % n; g.sfx.tick(); }
  if (inp.hit('KeyE', 'Enter', 'NumpadEnter', 'Space')) buy(g, s.items[s.sel]);
}

export function buy(g: Game, item: ShopItem): boolean {
  const why = blocked(g, item);
  if (why) { g.msg(why, '#ff6a6a', false); g.sfx.denied(); return false; }
  if (!g.spend(item.price)) return false;
  apply(g, item);
  track('shop_buy', { item: item.name, price: item.price, shop: g.interior?.name, money_left: g.money });
  g.progress.onShop(item.price, g.player.x, g.player.z);
  g.msg(`${item.name} -${item.price} YEN`, item.color, false);
  g.sfx.kaching();
  return true;
}

export function closeShop(g: Game): void {
  if (!g.shop) return;
  g.shop = null;
  g.sfx.tick();
}
