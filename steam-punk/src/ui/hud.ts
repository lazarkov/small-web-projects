import { Vector3, type PerspectiveCamera } from 'three';

import type { Dialogue, Game } from '../game/game';
import { XP_COLOR } from '../game/progress';
import { KIND, PLAYER_HP, ST, WEAPON, WEAPONS, type Char } from '../game/types';
import { C, FONT, gear, hexCss, INK, panel, PixelLayer, sprite, text, textC, textR, TINY, wrap } from './pixel';
import { facePortrait } from './creator';
import { hashStr, kindFace, portrait, type FaceSpec } from './portrait';

// ---------------------------------------------------------------- sprites

const STAR = [
  '.....#.....',
  '....###....',
  '....###....',
  '###########',
  '.#########.',
  '..#######..',
  '...#####...',
  '..###.###..',
  '..##...##..',
  '.##.....##.',
];
const starSprite = (fill: string, hi: string) => sprite(STAR.map((r, y) => (y < 4 ? r.replace(/#/g, y < 3 ? 'h' : '#') : r)), { '#': fill, h: hi });

const ICONS: Record<string, [string[], Record<string, string>]> = {
  fists: [['.wwww..', 'wwwwww.', 'wwwwwws', 'wwwwwws', '.wwwww.', '..www..'], { w: '#ffd8b8', s: '#e0aa80' }],
  knife: [['.......ww..', 'kkkssssssw.', 'kkkssssss..', '...........'], { k: '#2a2a30', s: '#d8dde6', w: '#ffffff' }],
  pistol: [['ccccccccw', 'ccccccccc', 'ddcc.....', '.dcc.....', '.dd......'], { c: '#5a5f6a', d: '#2a2c32', w: '#ffffff' }],
  smg: [['..ggggggggw', 'kgggggggggg', 'k.dd.dd....', '...d.dd....', '.....d.....'], { g: '#3a3e46', d: '#1e2026', k: '#3a3e46', w: '#ffffff' }],
  deagle: [['cccccccccw', 'cccccccccc', 'cccccccc..', 'ddcc......', '.dcc......', '.ddc......'], { c: '#c8ccd8', d: '#3a3a40', w: '#ffffff' }],
  shotgun: [['............w', 'bbbbbbbbbbbbb', 'dddb.pppp....', '.ddd.........', '..dd.........'], { b: '#3a3a40', d: '#2a2a30', p: '#8a5a3a', w: '#ffffff' }],
  ak47: [['....s.........', 'kkbbbbbbbbbbbw', 'kkkbb.mm......', '.kk...mm......', '.......m......'], { b: '#3a3a3e', k: '#9a5a2a', m: '#3a3a3e', s: '#9a5a2a', w: '#ffffff' }],
  m4: [['....hh........', 'kkbbbbbbbbbbbw', 'kkkbb.m.......', '.kk...m.......', '......m.......'], { b: '#2a2c30', k: '#2a2c30', m: '#3a3c42', h: '#4a4c52', w: '#ffffff' }],
  grenade: [['..ss.', '.gggg', 'ggggg', 'ggggg', '.ggg.'], { g: '#5a7a32', s: '#c8ccd8' }],
  rpg: [['..............', 'wwoooooooooo..', 'ooooooooooooww', '....dd..dd....', '....d...d.....'], { o: '#6a7040', d: '#5a3a1a', w: '#c84a2a' }],
  sniper: [['....sss........', 'bbbbbbbbbbbbbbw', 'ddddbb.........', '.ddd...........'], { b: '#4a6a3a', d: '#3a5a2a', s: '#1e2026', w: '#ffffff' }],
  gun: [['cccccccw', 'cccccccc', 'ddc.....', '.dc.....'], { c: '#ffffff', d: '#8a8a9a', w: '#ffffff' }],
  car: [['...cccc.....', '..cwwwwcc...', 'cccccccccccc', 'cccccccccccc', '.kk.....kk..'], { c: '#fff27a', w: '#9ed8ff', k: INK }],
};
const KIND_NAME: Record<number, string> = { [KIND.ped]: 'PEDESTRIAN', [KIND.cop]: 'POLICE', [KIND.yakuza]: 'YAKUZA', [KIND.biker]: 'BOSOZOKU', [KIND.player]: 'KAI', [KIND.swat]: 'RIOT POLICE', [KIND.soldier]: 'SOLDIER' };
const KIND_COLOR: Record<number, string> = { [KIND.ped]: '#ffffff', [KIND.cop]: C.cyan, [KIND.yakuza]: '#ffcc33', [KIND.biker]: C.hot, [KIND.player]: C.yellow, [KIND.swat]: '#8fb4ff', [KIND.soldier]: '#d8e070' };
const KIND_HP: Record<number, number> = { [KIND.ped]: 40, [KIND.cop]: 70, [KIND.yakuza]: 60, [KIND.biker]: 60, [KIND.player]: PLAYER_HP, [KIND.swat]: 150, [KIND.soldier]: 120 };
/** Damage-direction arrow colour per attacker kind. */
const HURT_COLOR: Record<number, string> = { [KIND.cop]: '#6a9aff', [KIND.yakuza]: '#ffcc33', [KIND.biker]: '#ff4fd8', [KIND.swat]: '#4a7aff', [KIND.soldier]: '#c8d050' };
const ICON_BY_ID: Record<number, string> = {
  [WEAPON.fists]: 'fists', [WEAPON.knife]: 'knife', [WEAPON.pistol]: 'pistol', [WEAPON.smg]: 'smg', [WEAPON.deagle]: 'deagle',
};
{
  const ids = WEAPON as Record<string, number>;
  for (const k in ids) if (!ICON_BY_ID[ids[k]] && ICONS[k]) ICON_BY_ID[ids[k]] = k;
}

const _v = new Vector3();

interface Sprites {
  starOn: HTMLCanvasElement; starOff: HTMLCanvasElement; starRed: HTMLCanvasElement; starBlue: HTMLCanvasElement;
  icons: HTMLCanvasElement[]; generic: HTMLCanvasElement; car: HTMLCanvasElement; gear: HTMLCanvasElement; gearSmall: HTMLCanvasElement;
}
let SPR: Sprites | null = null;
function sprites(): Sprites {
  if (!SPR) {
    const ic = (k: string) => sprite(ICONS[k][0], ICONS[k][1]);
    SPR = {
      starOn: starSprite(C.cyan, '#e8ffff'), starOff: starSprite('#3a2a5c', '#4a3a70'),
      starRed: starSprite('#ff4f7a', '#ffc0d0'), starBlue: starSprite('#4f8aff', '#c0d8ff'),
      icons: WEAPONS.map((_, i) => (ICON_BY_ID[i] ? ic(ICON_BY_ID[i]) : ic('gun'))), generic: ic('gun'), car: ic('car'),
      gear: gear(9), gearSmall: gear(7),
    };
  }
  return SPR;
}

/**
 * The arcade HUD, drawn into one low-res canvas each frame (simple fills and cached glyph blits).
 * Top left: a Cadillacs & Dinosaurs style profile (portrait, name, lives, score, long health bar,
 * thin brass armour bar) and, under it, the last character hit. Top centre: weapon or car.
 * Top right: wanted stars. Bottom: dialogue box with a typewriter and the speaker's portrait.
 * The bottom-right corner (~220 px) is left free for the minimap.
 */
export class Hud {
  readonly root: HTMLElement;
  private layer: PixelLayer;
  private last = performance.now();
  private clock = 0;
  // Damage trails that lag behind the bars.
  private hpLag = PLAYER_HP;
  private nMoney = -1; private sMoney = '';
  private tLag = 1;
  private tMax = 40;
  private target: Char | null = null;
  private targetFace: HTMLCanvasElement | null = null;
  private targetHostile = false;
  private playerFace: HTMLCanvasElement | null = null;
  private playerKey = '';
  private dlg: Dialogue | null = null;
  private dlgText = '';
  private dlgLines: string[] = [];
  private dlgFace: HTMLCanvasElement | null = null;
  // Cached strings (rebuilt only when the value changes).
  private nScore = -1; private sScore = '';
  private nLives = -99; private sLives = '';
  private nMult = -1; private sMult = '';
  private nAmmo = -1; private sAmmo = '';
  private nSpeed = -1; private sSpeed = '';
  private nFps = -1; private sFps = '';
  private nLevel = -1; private sLevel = '';
  private nLvUp = -1; private sLvUp = '';
  private nPts = -1; private sPts = '';
  private nLeft = -1; private sLeft = '';
  private nDist = -1; private sDist = '';

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'hud';
    parent.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'hud-layer');
  }

  show(on: boolean): void { this.root.style.display = on ? '' : 'none'; }

  update(g: Game, cam: PerspectiveCamera, fps: number | null): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt;
    const L = this.layer;
    L.fit();
    const c = L.ctx, W = L.w, H = L.h;
    c.clearRect(0, 0, W, H);
    const S = sprites();
    const p = g.player;
    const t = this.clock;

    // ------------------------------------------------ score popups (behind everything)
    for (let i = 0; i < g.popups.length && i < 16; i++) {
      const pop = g.popups[i];
      _v.set(pop.x, 2 + pop.t * 3, pop.z).project(cam);
      if (_v.z > 1) continue;
      c.globalAlpha = Math.max(0, Math.min(1, 2.2 - pop.t * 1.6));
      textC(c, FONT, pop.text, ((_v.x + 1) / 2) * innerWidth / L.k, ((1 - _v.y) / 2) * innerHeight / L.k - 4, pop.color);
    }
    c.globalAlpha = 1;

    // ------------------------------------------------ damage direction: a red chevron arc around the
    // player pointing at whoever hit you, fading over 1.5 s (and pinned to the screen edge if off-screen).
    if (g.hurtT < 1.5 && g.phase === 'play') {
      const ox = p.car ? p.car.x : p.x, oz = p.car ? p.car.z : p.z;
      _v.set(ox, 1, oz).project(cam);
      const sx = ((_v.x + 1) / 2) * innerWidth / L.k, sy = ((1 - _v.y) / 2) * innerHeight / L.k;
      _v.set(g.hurtX, 1, g.hurtZ).project(cam);
      const ax = ((_v.x + 1) / 2) * innerWidth / L.k, ay = ((1 - _v.y) / 2) * innerHeight / L.k;
      const dx = ax - sx, dy = ay - sy, dl = Math.hypot(dx, dy);
      if (dl > 2) {
        const a = Math.atan2(dy, dx);
        const fade = Math.min(1, (1.5 - g.hurtT) / 0.6);
        const col = (g.hurtFrom && HURT_COLOR[g.hurtFrom.kind]) || '#ff3a4a';
        c.globalAlpha = fade;
        const R = Math.min(34, Math.max(18, dl - 6));
        // Arc of blocky pixels around the player.
        for (let k = -6; k <= 6; k++) {
          const b = a + k * 0.07, rr = R + (Math.abs(k) < 2 ? 1 : 0);
          const qx = Math.round(sx + Math.cos(b) * rr), qy = Math.round(sy + Math.sin(b) * rr);
          c.fillStyle = INK; c.fillRect(qx - 2, qy - 2, 4, 4);
          c.fillStyle = Math.abs(k) < 3 ? '#ff2238' : col; c.fillRect(qx - 1, qy - 1, 2, 2);
        }
        // Arrow head beyond the arc.
        const tip = R + 9;
        const tx = sx + Math.cos(a) * tip, ty = sy + Math.sin(a) * tip;
        const lx = sx + Math.cos(a + 0.22) * (R + 3), ly = sy + Math.sin(a + 0.22) * (R + 3);
        const rx = sx + Math.cos(a - 0.22) * (R + 3), ry = sy + Math.sin(a - 0.22) * (R + 3);
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(lx, ly); c.lineTo(rx, ry); c.closePath();
        c.fillStyle = '#ff2238'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
        // Off-screen attacker: a marker on the screen edge.
        const m = 10;
        if (ax < m || ay < m || ax > W - m || ay > H - m) {
          const k = Math.min(Math.abs((dx > 0 ? W - m - sx : m - sx) / (dx || 1e-6)), Math.abs((dy > 0 ? H - m - sy : m - sy) / (dy || 1e-6)));
          const ex = Math.round(sx + dx * k), ey = Math.round(sy + dy * k);
          c.fillStyle = INK; c.fillRect(ex - 4, ey - 4, 9, 9);
          c.fillStyle = (t * 8 | 0) % 2 ? '#ff2238' : col; c.fillRect(ex - 3, ey - 3, 7, 7);
          c.fillStyle = '#ffffff'; c.fillRect(ex, ey - 2, 1, 3); c.fillRect(ex, ey + 2, 1, 1);
        }
        c.globalAlpha = 1;
      }
    }

    // ------------------------------------------------ jobs: givers nearby, the running job's targets, the waypoint
    if (g.phase === 'play' && !g.interior) this.drawJobs(c, g, cam, W, H, t);

    // ------------------------------------------------ player profile
    const pk = JSON.stringify(g.avatar);
    if (!this.playerFace || pk !== this.playerKey) {
      this.playerKey = pk;
      this.playerFace = facePortrait(22, g.avatar);
    }
    frame(c, 5, 5, 26, C.brass);
    c.drawImage(this.playerFace, 7, 7);
    if (p.hitT > 0 && (t * 20 | 0) % 2 === 0) { c.fillStyle = 'rgba(255,80,120,0.5)'; c.fillRect(7, 7, 22, 22); }
    const nameW = text(c, FONT, g.avatar.name || 'KAI', 35, 6, C.yellow);
    c.drawImage(S.gear, 38 + nameW, 5);
    const lives = Math.max(0, g.lives);
    if (lives !== this.nLives) { this.nLives = lives; this.sLives = `x${lives}`; }
    text(c, FONT, this.sLives, 50 + nameW, 6, C.peach);
    if (g.score !== this.nScore) { this.nScore = g.score; this.sScore = String(g.score).padStart(8, '0'); }
    textR(c, FONT, this.sScore, 186, 6, '#ffffff');
    const pr = g.progress, st = pr.stats;
    const maxHp = st.maxHp;
    const hp = Math.max(0, Math.min(maxHp, p.hp));
    this.hpLag = hp >= this.hpLag ? hp : Math.max(hp, this.hpLag - dt * 45);
    const low = hp < 30 && (t * 4 | 0) % 2 === 0;
    bar(c, 35, 17, 151, 6, hp / maxHp, this.hpLag / maxHp, low ? '#ff9a3c' : '#ffe14a', low ? '#ffd0a0' : '#fff8b8', low ? '#c05a1a' : '#d89a1a', '#4a1030', '#ff3a5a', 10);
    // XP: a thin cyan bar right under the health bar; armour (brass) under that.
    bar(c, 35, 26, 151, 2, pr.frac, 0, XP_COLOR, '#e8f8ff', XP_COLOR, '#1f2a5a', '', 0);
    if (p.armor > 0) bar(c, 35, 30, 151, 1, Math.min(1, p.armor / st.armorMax), 0, C.brass, '#fff2b0', C.brass, '#3a2a1a', '', 0);
    // Level badge under the portrait.
    if (pr.level !== this.nLevel) { this.nLevel = pr.level; this.sLevel = String(pr.level); }
    const lvUp = pr.levelUp && pr.levelUp.t < 2 && (t * 8 | 0) % 2 === 0;
    c.fillStyle = INK; c.fillRect(5, 33, 27, 10);
    c.fillStyle = lvUp ? C.yellow : XP_COLOR; c.fillRect(6, 34, 25, 8);
    text(c, TINY, 'LV', 8, 36, INK, 1, null);
    textR(c, FONT, this.sLevel, 30, 34, '#ffffff');
    const money = Math.max(0, Math.floor((g as unknown as { money?: number }).money ?? 0));
    if (money !== this.nMoney) { this.nMoney = money; this.sMoney = `\u00a5${money.toLocaleString('en-US')}`; }
    textR(c, FONT, this.sMoney, 186, 34, '#5dff7a');
    if (g.mult > 1 || g.combo > 0) {
      if (g.mult !== this.nMult) { this.nMult = g.mult; this.sMult = `x${g.mult}`; }
      const w = text(c, FONT, this.sMult, 35, 34, C.yellow);
      const f = Math.max(0, Math.min(1, g.comboT / 3.5));
      c.fillStyle = INK; c.fillRect(35 + w + 3, 36, 52, 4);
      c.fillStyle = C.pink; c.fillRect(36 + w + 3, 37, Math.round(50 * f), 2);
    }

    // ------------------------------------------------ last enemy hit (or whoever is hurting you)
    const hf = g.hurtFrom;
    const attacking = !!hf && hf.active && hf !== p && g.hurtT < 3 && hf.state !== ST.dead;
    const tg = g.target ?? (attacking ? hf : null);
    if (tg && tg.active) {
      if (tg !== this.target || tg.hostile !== this.targetHostile) {
        if (tg !== this.target) { this.tMax = Math.max(KIND_HP[tg.kind] ?? 40, tg.hp); this.tLag = Math.max(0, tg.hp) / this.tMax; }
        this.target = tg;
        this.targetHostile = tg.hostile;
        const spec: FaceSpec = { kind: tg.kind, skin: hexCss(tg.skin), hair: hexCss(tg.hair), shirt: hexCss(tg.shirt), seed: tg.seed % 1, hostile: tg.hostile };
        this.targetFace = portrait(16, spec);
      }
      const y = 46;
      frame(c, 5, y, 20, '#8a7ab8');
      c.drawImage(this.targetFace!, 7, y + 2);
      const named = (tg as unknown as { name?: unknown }).name;
      const name = typeof named === 'string' && named ? named : KIND_NAME[tg.kind] ?? 'STRANGER';
      const nw = text(c, FONT, name, 29, y + 1, KIND_COLOR[tg.kind] ?? '#ffffff');
      if (tg === hf && g.hurtT < 3 && (t * 6 | 0) % 2 === 0) text(c, FONT, '!', 29 + nw + 3, y + 1, '#ff3a4a');
      const f = Math.max(0, tg.hp) / this.tMax;
      this.tLag = f >= this.tLag ? f : Math.max(f, this.tLag - dt * 0.6);
      bar(c, 29, y + 12, 111, 4, f, this.tLag, '#ffe14a', '#fff8b8', '#d89a1a', '#4a1030', '#ff3a5a', 0);
    } else this.target = null;

    // ------------------------------------------------ weapon or car (top centre)
    const cx = Math.round((192 + W - 72) / 2);
    if (p.car) {
      const nm = p.car.spec.name;
      const iw = S.car.width;
      const w = iw + 4 + FONT.width(nm);
      c.drawImage(S.car, cx - (w >> 1), 6);
      text(c, FONT, nm, cx - (w >> 1) + iw + 4, 6, C.yellow);
      const kmh = Math.round(Math.hypot(p.car.vx, p.car.vz) * 3.6);
      if (kmh !== this.nSpeed) { this.nSpeed = kmh; this.sSpeed = `${kmh} KM/H`; }
      textC(c, FONT, this.sSpeed, cx, 17, C.cyan);
    } else {
      const spec = WEAPONS[p.weapon];
      const icon = S.icons[p.weapon] ?? S.generic;
      const w = icon.width + 4 + FONT.width(spec.name);
      c.drawImage(icon, cx - (w >> 1), 6 + ((8 - icon.height) >> 1) + 1);
      text(c, FONT, spec.name, cx - (w >> 1) + icon.width + 4, 6, spec.color);
      if (p.weapon >= WEAPON.pistol) {
        const a = g.ammo[p.weapon];
        if (a !== this.nAmmo) { this.nAmmo = a; this.sAmmo = String(a); }
        textC(c, FONT, this.sAmmo, cx, 17, a > 0 ? '#ffffff' : '#ff4f7a');
      }
    }

    // ------------------------------------------------ wanted stars (top right)
    const blinkOff = g.cooling && (t * 5 | 0) % 2 === 0;
    for (let i = 0; i < 5; i++) {
      const on = i < g.wanted && !blinkOff;
      let s = on ? S.starOn : S.starOff;
      if (on && g.wanted >= 3) s = ((t * 4 + i) | 0) % 2 ? S.starRed : S.starBlue;
      c.drawImage(s, W - 5 - (5 - i) * 13 + 1, 5);
    }
    if (fps !== null) {
      if (fps !== this.nFps) { this.nFps = fps; this.sFps = `${fps} FPS`; }
      textR(c, TINY, this.sFps, W - 6, 20, C.mint);
    }

    // ------------------------------------------------ objective (top centre, under the weapon) and unspent points
    const ms = pr.missions;
    if (ms.run && ms.objective) {
      const left = Math.ceil(ms.left);
      if (left !== this.nLeft) { this.nLeft = left; this.sLeft = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
      const col = ms.run.job.color;
      const ow = FONT.width(ms.objective), tw = FONT.width(this.sLeft);
      const oy = 30;
      const ox = Math.max(192, Math.min(W - 6 - ow - 8 - tw, Math.round(cx - (ow + 8 + tw) / 2)));
      text(c, FONT, ms.objective, ox, oy, col);
      text(c, FONT, this.sLeft, ox + ow + 8, oy, left <= 10 && (t * 4 | 0) % 2 === 0 ? '#ff4f7a' : '#ffffff');
    }
    if (pr.points > 0) {
      if (pr.points !== this.nPts) { this.nPts = pr.points; this.sPts = `K: SKILLS (${pr.points})`; }
      textR(c, FONT, this.sPts, W - 6, fps !== null ? 28 : 20, (t * 2 | 0) % 2 ? C.yellow : C.mint);
    }
    if (pr.gear.fresh) textR(c, FONT, 'I: NEW GEAR', W - 6, (fps !== null ? 28 : 20) + (pr.points > 0 ? 11 : 0), (t * 2 | 0) % 2 ? '#c25cff' : C.mint);

    // ------------------------------------------------ dialogue box
    const reserved = Math.ceil(224 / L.k);
    const d = g.dialogue;
    let boxTop = H - 6;
    if (d) {
      const bw = Math.min(330, W - reserved - 12), bh = 47;
      const bx = Math.max(5, Math.round((W - reserved - bw) / 2)), by = H - bh - 6;
      boxTop = by;
      const cols = Math.max(8, Math.floor((bw - 52) / 8));
      if (d !== this.dlg || d.text !== this.dlgText) {
        this.dlg = d;
        this.dlgText = d.text;
        this.dlgLines = wrap(d.text, cols);
        const face = d.portrait === KIND.player
          ? { kind: KIND.player, skin: hexCss(p.skin), hair: hexCss(p.hair), shirt: hexCss(p.shirt), seed: 0.5 }
          : kindFace(d.portrait >= 0 ? d.portrait : KIND.ped, hashStr(d.who));
        this.dlgFace = portrait(30, face);
      }
      // Slide up in steps on open.
      const rise = d.t < 0.12 ? Math.round((1 - d.t / 0.12) * 4) * 6 : 0;
      panel(c, bx, by + rise, bw, bh, d.color || C.lilac);
      frame(c, bx + 5, by + rise + 5, 34, C.brass);
      c.drawImage(this.dlgFace!, bx + 7, by + rise + 7);
      text(c, FONT, d.who, bx + 45, by + rise + 6, d.color || '#ffffff');
      const lines = this.dlgLines;
      const typed = Math.floor(d.t * 40);
      let total = 0;
      for (let i = 0; i < lines.length; i++) total += lines[i].length;
      // Three visible lines: scroll as the typewriter moves past the third.
      let li = 0, acc = 0;
      for (; li < lines.length - 1 && typed > acc + lines[li].length; li++) acc += lines[li].length;
      const first = Math.max(0, li - 2);
      let shown = typed;
      for (let i = 0; i < first; i++) shown -= lines[i].length;
      for (let i = first; i < lines.length && i < first + 3 && shown > 0; i++) {
        text(c, FONT, lines[i], bx + 45, by + rise + 17 + (i - first) * 9, '#ffffff', 1, INK, false, shown);
        shown -= lines[i].length;
      }
      if (typed >= total && (t * 3 | 0) % 2 === 0) {
        const ax = bx + bw - 12, ay = by + rise + bh - 10;
        c.fillStyle = C.yellow;
        c.fillRect(ax, ay, 5, 1); c.fillRect(ax + 1, ay + 1, 3, 1); c.fillRect(ax + 2, ay + 2, 1, 1);
      }
    } else this.dlg = null;

    // ------------------------------------------------ messages
    let my = boxTop - 12;
    for (let i = g.messages.length - 1; i >= 0; i--) {
      const m = g.messages[i];
      if (m.big) continue;
      textC(c, FONT, m.text, Math.round((W - reserved * 0.5) / 2), my, m.color);
      my -= 11;
    }

    // ------------------------------------------------ prompt (interiors, cars)
    const prm = g.prompt;
    if (prm && g.phase === 'play') {
      const locked = prm.includes('LOCKED');
      const w = FONT.width(prm) + 14;
      const px = Math.round(W / 2 - w / 2), py = Math.round(H / 2 + 26);
      panel(c, px, py, w, 16, locked ? '#ff6a6a' : (t * 2.5 | 0) % 2 ? C.yellow : C.pink);
      text(c, FONT, prm, px + 7, py + 4, locked ? '#ff9a9a' : C.yellow);
    }

    // ------------------------------------------------ big banners
    if (g.phase === 'wasted' || g.phase === 'busted') {
      const s = g.phaseT < 0.06 ? 8 : g.phaseT < 0.12 ? 6 : g.phaseT < 0.18 ? 5 : 4;
      const word = g.phase === 'wasted' ? 'WASTED' : 'BUSTED';
      const sc = Math.min(s, Math.max(2, Math.floor((W - 20) / (word.length * 8))));
      textC(c, FONT, word, W / 2, Math.round(H * 0.36 - sc * 4), g.phase === 'wasted' ? '#ff4f9a' : C.cyan, sc, INK, true);
    } else {
      const lu = pr.levelUp;
      if (lu && lu.t < 3) {
        const sc = lu.t < 0.05 ? 4 : lu.t < 0.1 ? 3 : 2;
        if (this.nLvUp !== lu.level) { this.nLvUp = lu.level; this.sLvUp = `LEVEL UP ${lu.level}`; }
        textC(c, FONT, this.sLvUp, W / 2, Math.round(H * 0.26), (t * 6 | 0) % 2 ? C.yellow : XP_COLOR, sc, INK, true);
      }
      if (lu && lu.lines.length && lu.t > 0.4) {
        // What just unlocked: a panel under the LEVEL UP banner, one line appearing at a time.
        const n = Math.min(lu.lines.length, Math.floor((lu.t - 0.4) / 0.15) + 1);
        let lw = 0;
        for (let i = 0; i < lu.lines.length; i++) lw = Math.max(lw, FONT.width(lu.lines[i]));
        const pw = lw + 16, ph = 12 + lu.lines.length * 10;
        const px = Math.round((W - pw) / 2), py = Math.round(H * 0.26) + 22;
        c.globalAlpha = lu.t > 5.4 ? Math.max(0, (6 - lu.t) / 0.6) : 1;
        panel(c, px, py, pw, ph, XP_COLOR);
        for (let i = 0; i < n; i++) textC(c, FONT, lu.lines[i], W / 2, py + 7 + i * 10, lu.lines[i].startsWith('+') ? C.yellow : '#ffffff');
        c.globalAlpha = 1;
      }
      for (let i = 0; i < g.messages.length && !(lu && lu.t < 3); i++) {
        const m = g.messages[i];
        if (!m.big) continue;
        let sc = m.t < 0.05 ? 4 : m.t < 0.1 ? 3 : 2;
        if (FONT.width(m.text) * sc > W - 20) sc = 1;
        textC(c, FONT, m.text, W / 2, Math.round(H * 0.26), m.color, sc, INK, true);
        break;
      }
    }
  }

  /** Projects a world point to HUD pixels into _sx/_sy; false if it is behind the camera. */
  private proj(cam: PerspectiveCamera, x: number, y: number, z: number, k: number): boolean {
    _v.set(x, y, z).project(cam);
    if (_v.z > 1) return false;
    _sx = ((_v.x + 1) / 2) * innerWidth / k; _sy = ((1 - _v.y) / 2) * innerHeight / k;
    return true;
  }

  private drawJobs(c: CanvasRenderingContext2D, g: Game, cam: PerspectiveCamera, W: number, H: number, t: number): void {
    const pr = g.progress, ms = pr.missions, p = g.player, k = this.layer.k;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    const bob = Math.round(Math.sin(t * 5) * 2);
    const R = g.viewR * 1.1;
    // Job givers in view: a diamond with a "!" (grey and a lock bar while locked).
    // (Job givers are 3D markers in the world: see the POIs.) Cash drops still on the ground, the next checkpoint.
    if (ms.run) {
      const run = ms.run, j = run.job;
      if (j.kind === 'cash') {
        for (let i = 0; i < run.taken.length; i++) {
          if (run.taken[i]) continue;
          const x = j.pts[i * 2], z = j.pts[i * 2 + 1];
          if (Math.abs(x - px) > R || Math.abs(z - pz) > R) continue;
          if (this.proj(cam, x, 1.6, z, k)) diamond(c, _sx, _sy + bob, 4, '#5dff7a');
        }
      } else if (j.kind === 'race' && run.idx + 1 < j.count) {
        const x = j.pts[run.idx * 2 + 2], z = j.pts[run.idx * 2 + 3];
        if (Math.abs(x - px) < R && Math.abs(z - pz) < R && this.proj(cam, x, 2, z, k)) diamond(c, _sx, _sy, 3, '#8a7ab8');
      }
    }
    // The waypoint (a job objective or a place clicked on the map): a marker on it, or an arrow at the screen edge.
    const w = pr.waypoint;
    if (!w) return;
    const col = w.poi === 'job' && ms.run ? ms.run.job.color : C.mint;
    if (!this.proj(cam, px, 1, pz, k)) return;
    const ox = _sx, oy = _sy;
    const vis = this.proj(cam, w.x, 2.4, w.z, k);
    const m = 12;
    if (vis && _sx > m && _sy > m && _sx < W - m && _sy < H - m) {
      // On screen: a bobbing down-arrow over the spot.
      const ax = Math.round(_sx), ay = Math.round(_sy) - 10 + bob;
      c.fillStyle = INK; c.fillRect(ax - 5, ay - 1, 11, 4); c.fillRect(ax - 3, ay + 3, 7, 2); c.fillRect(ax - 1, ay + 5, 3, 2);
      c.fillStyle = col; c.fillRect(ax - 4, ay, 9, 2); c.fillRect(ax - 2, ay + 2, 5, 2); c.fillRect(ax, ay + 4, 1, 2);
      return;
    }
    // Off screen: an arrow on a ring around the player (clear of the corners, the minimap and the dialogue
    // box), pointing the way in world space (the camera looks north, -z up the screen).
    let dx = w.x - px, dy = w.z - pz;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    const ring = Math.round(Math.min(W, H) * 0.36);
    const ex = ox + dx * ring, ey = oy + dy * ring * 0.8;
    const a = Math.atan2(dy, dx);
    const tx = ex + Math.cos(a) * 6, ty = ey + Math.sin(a) * 6;
    const lx = ex + Math.cos(a + 2.4) * 6, ly = ey + Math.sin(a + 2.4) * 6;
    const rx = ex + Math.cos(a - 2.4) * 6, ry = ey + Math.sin(a - 2.4) * 6;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(lx, ly); c.lineTo(rx, ry); c.closePath();
    c.fillStyle = (t * 3 | 0) % 2 ? col : '#ffffff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
    const dm = Math.round(dl / 10) * 10;
    if (dm !== this.nDist) { this.nDist = dm; this.sDist = dm >= 1000 ? `${(dm / 1000).toFixed(1)}KM` : `${dm}M`; }
    const lxp = Math.max(4, Math.min(W - 4 - TINY.width(this.sDist), Math.round(ex - Math.cos(a) * 12 - TINY.width(this.sDist) / 2)));
    text(c, TINY, this.sDist, lxp, Math.round(ey - Math.sin(a) * 12 - 2), col);
  }
}

let _sx = 0, _sy = 0;

/** A small pixel diamond (job markers). */
function diamond(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  x = Math.round(x); y = Math.round(y);
  c.fillStyle = INK;
  for (let i = -r - 1; i <= r + 1; i++) { const h = r + 1 - Math.abs(i); c.fillRect(x + i, y - h, 1, h * 2 + 1); }
  c.fillStyle = col;
  for (let i = -r; i <= r; i++) { const h = r - Math.abs(i); c.fillRect(x + i, y - h, 1, h * 2 + 1); }
}

/** Ink + coloured frame around a square portrait (outer size `s`). */
function frame(c: CanvasRenderingContext2D, x: number, y: number, s: number, rim: string): void {
  c.fillStyle = INK; c.fillRect(x + 1, y + 1, s, s); c.fillRect(x, y, s, s);
  c.fillStyle = rim; c.fillRect(x + 1, y + 1, s - 2, s - 2);
}

/** A brawler health bar: ink border, dark back, lagging damage trail, banded fill, tick marks. */
function bar(
  c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: number, lag: number,
  fg: string, hi: string, lo: string, back: string, trail: string, ticks: number,
): void {
  c.fillStyle = INK;
  c.fillRect(x - 1, y - 1, w + 2, h + 2);
  c.fillRect(x, y + h + 1, w + 2, 1);
  c.fillStyle = back;
  c.fillRect(x, y, w, h);
  if (trail && lag > f) { c.fillStyle = trail; c.fillRect(x, y, Math.round(w * lag), h); }
  const fw = Math.round(w * Math.max(0, Math.min(1, f)));
  if (fw > 0) {
    c.fillStyle = fg; c.fillRect(x, y, fw, h);
    if (h > 2) { c.fillStyle = hi; c.fillRect(x, y, fw, 1); c.fillStyle = lo; c.fillRect(x, y + h - 1, fw, 1); }
  }
  if (ticks) {
    c.fillStyle = 'rgba(27,15,58,0.45)';
    for (let i = 1; i < ticks; i++) c.fillRect(x + Math.round((w * i) / ticks), y, 1, h);
  }
}
