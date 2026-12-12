import { AdditiveBlending, Group, Mesh, MeshStandardMaterial, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3 } from 'three';

import { sfx } from '../audio';
import { dateOf, lockedBecause, strikeText, targets, type Mission, type Save } from '../game/state';
import { HUMAN } from '../game/units';
import { assaultIntel, planBattle } from '../game/waves';
import { WORLDS, WORLD_OF_PLANET, world, type WorldId } from '../game/worlds';
import { drawDistance, SolarStage } from '../solar/stage';
import { glowTexture } from '../solar/textures';

/**
 * The Solar System as it is today (the timeline's stage), with the war
 * marked on it: which worlds are theirs, which are free, which the fleet
 * can reach. Pick one and send the fleet.
 */
export class SolarMap {
  readonly el: HTMLElement;
  private host: HTMLElement;
  private stage: SolarStage | null = null;
  private markers = new Map<WorldId, HTMLButtonElement>();
  private mothership = new Group();
  private selected: WorldId = 'moon';
  private s!: Save;
  private raf = 0;
  onAssault: ((m: Mission) => void) | null = null;
  onBack: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.host = document.createElement('div');
    this.host.className = 'map-stage';
    root.append(this.host);
    this.el = document.createElement('div');
    this.el.className = 'map-ui';
    root.append(this.el);
    this.host.hidden = true;
    this.el.hidden = true;
  }

  private ensure(): SolarStage {
    if (this.stage) return this.stage;
    const st = new SolarStage(this.host);
    this.stage = st;
    st.onPick = (id) => {
      const w = WORLD_OF_PLANET[id];
      if (w) this.select(w);
    };
    const hull = new Mesh(new SphereGeometry(0.7, 48, 32), new MeshStandardMaterial({ color: 0x2b3038, emissive: 0x551108, roughness: 0.5, metalness: 0.7 }));
    const ring = new Mesh(new TorusGeometry(1.1, 0.06, 8, 64), new MeshStandardMaterial({ color: 0xff3322, emissive: 0xff3322, emissiveIntensity: 2 }));
    ring.rotation.x = Math.PI / 2 - 0.3;
    const glow = new Sprite(new SpriteMaterial({ map: glowTexture(), color: 0xff3322, blending: AdditiveBlending, transparent: true, depthWrite: false }));
    glow.scale.setScalar(4);
    this.mothership.add(hull, ring, glow);
    const a = drawDistance(55);
    this.mothership.position.set(Math.cos(2.2) * a, 3, Math.sin(2.2) * a);
    st.scene.add(this.mothership);
    for (const w of WORLDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'marker';
      b.addEventListener('click', () => this.select(w.id));
      this.el.append(b);
      this.markers.set(w.id, b);
    }
    const panel = document.createElement('div');
    panel.className = 'panel solar-panel';
    this.el.append(panel);
    panel.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.w) this.select(b.dataset.w as WorldId);
      if (b.dataset.act === 'back') this.onBack?.();
      if (b.dataset.act === 'go') {
        const m = targets(this.s).find((t) => t.world === this.selected);
        if (m) this.onAssault?.(m);
      }
    });
    return st;
  }

  open(s: Save): void {
    this.s = s;
    const st = this.ensure();
    st.paused = false;
    st.setYear(new Date(dateOf(s)).getFullYear());
    this.host.hidden = false;
    this.el.hidden = false;
    const t = targets(s)[0];
    this.select(t ? t.world : 'earth');
    cancelAnimationFrame(this.raf);
    const loop = () => {
      this.place();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  close(): void {
    cancelAnimationFrame(this.raf);
    if (this.stage) this.stage.paused = true;
    this.host.hidden = true;
    this.el.hidden = true;
  }

  private pos(id: WorldId): Vector3 {
    const st = this.stage!;
    const w = world(id);
    const v = new Vector3();
    if (w.near === 'beyond') return v.copy(this.mothership.position);
    if (w.near === 'moon') return st.position('moon', v);
    if (w.near === 'belt') {
      const a = performance.now() / 60000 + 1.1;
      const r = drawDistance(2.77);
      return v.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
    return st.position(w.near, v);
  }

  private select(id: WorldId): void {
    sfx.click();
    this.selected = id;
    const st = this.stage!;
    const w = world(id);
    if (w.near === 'moon') void st.fly('earth', 1400);
    else if (w.near === 'belt') void st.fly('belt', 1400);
    else if (w.near === 'beyond') {
      st.cancel();
      const p = this.mothership.position;
      st.controls.target.copy(p);
      st.camera.position.set(p.x * 1.25, 14, p.z * 1.25);
    } else void st.fly(w.near, 1400);
    this.render();
  }

  private status(id: WorldId): { text: string; cls: string } {
    const st = this.s.worlds[id];
    if (id === 'earth') return { text: 'HOME', cls: 'dim' };
    if (st.human) return { text: 'FREED', cls: 'dim' };
    if (targets(this.s).some((t) => t.world === id)) return { text: st.progress ? `STAGE ${st.progress}/${world(id).stages}` : 'IN REACH', cls: 'reach' };
    return { text: 'ALIEN', cls: 'red' };
  }

  private render(): void {
    const s = this.s;
    for (const [id, b] of this.markers) {
      const st = this.status(id);
      b.className = `marker ${st.cls}${id === this.selected ? ' sel' : ''}`;
      b.innerHTML = `${world(id).name}<small>${st.text}</small>`;
    }
    const id = this.selected;
    const w = world(id);
    const st = this.status(id);
    const lock = lockedBecause(s, id);
    const m = targets(s).find((t) => t.world === id);
    // The scouts size up the next stage of a world on the road to victory even before the fleet can reach it.
    const next: Mission | null = m ?? (id !== 'earth' && !w.optional && !s.worlds[id].human && (!w.after || s.worlds[w.after].human) ? { kind: 'assault', world: id, stage: s.worlds[id].progress } : null);
    const fleet = s.fleet.reduce((a, u) => a + HUMAN[u.kind].cost, 0);
    const action = m && s.fleet.length
      ? `<button type="button" class="go" data-act="go">▶ SEND THE FLEET<small>${s.fleet.length} SHIPS · STAGE ${m.stage + 1} OF ${w.stages}</small></button>`
      : lock ? `<p class="red">${lock}</p>` : '';
    this.el.querySelector('.solar-panel')!.innerHTML = `
      <h2>${w.name}</h2><div class="${st.cls}">${st.text}</div>
      <p>${w.story.toUpperCase()}</p>
      ${id !== 'earth' && id !== 'mothership' ? `<p><span class="dim">FREE IT FOR:</span> ${w.station}</p>` : ''}
      ${w.stages ? `<p><span class="dim">ASSAULT:</span> ${w.stages} BATTLE${w.stages > 1 ? 'S' : ''}${w.optional ? ' (OPTIONAL)' : ''}</p>` : ''}
      ${m ? `<p><span class="dim">SCOUTS:</span> ${assaultIntel(planBattle(s, m))}</p>` : ''}
      ${next ? `<p><span class="dim">STRIKE FORECAST, STAGE ${next.stage + 1}:</span> ${strikeText(s, planBattle(s, next))}</p>` : ''}
      ${id === 'mothership' || !w.optional ? '' : '<p class="dim">A SIDE WAR: THE ROAD TO VICTORY IS THE MOON, MARS, THEN THE MOTHERSHIP.</p>'}
      <p class="dim">FLEET STRENGTH: ${fleet} · ONLY THE FLEET TRAVELS. EARTH KEEPS ITS SATELLITES AND PLATFORMS.</p>
      ${action}
      <h3>WORLDS</h3>
      <div class="worlds">${WORLDS.map((x) => `<button type="button" data-w="${x.id}" class="${this.status(x.id).cls} ${x.id === id ? 'sel' : ''}">${x.name}</button>`).join('')}</div>
      <button type="button" class="buy wide plain" data-act="back">← BACK TO EARTH</button>`;
  }

  private place(): void {
    const st = this.stage;
    if (!st) return;
    const w = st.renderer.domElement.clientWidth;
    const h = st.renderer.domElement.clientHeight;
    const c = new Vector3();
    this.mothership.rotation.y += 0.004;
    for (const [id, b] of this.markers) {
      c.copy(this.pos(id)).project(st.camera);
      const on = c.z < 1 && Math.abs(c.x) < 1.05 && Math.abs(c.y) < 1.05;
      b.hidden = !on;
      if (on) b.style.transform = `translate(${((c.x + 1) / 2) * w}px, ${((1 - c.y) / 2) * h - 14}px) translate(-50%, -100%)`;
    }
  }
}
