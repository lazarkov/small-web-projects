import { QUALITY } from './game/gear';
import './style.css';
import { initAnalytics, setScreen, track, trackErrors, watchGame } from './analytics';
import { versioned } from './versioned';
import { shareGame, shareNote } from './share';
import { isWebGLError, LIGHT_GL, LITE, NoWebGL, retryLite, showNo3D, showPhone, touchOnly, webgl2Works } from './no3d';

import {
  Color, ColorManagement, DirectionalLight, HemisphereLight, LinearSRGBColorSpace, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three';

import { Sfx } from './audio';
import { Game } from './game/game';
import { buildGraphs } from './graph';
import { Grid } from './grid';
import { Input } from './input';
import { loadMap } from './map';
import { PAL } from './palette';
import { ActorRenderer } from './render/actors';
import { ArmyRenderer } from './render/army';
import { buildCity } from './render/city';
import { Fx } from './render/fx';
import { Markers } from './render/markers';
import { Lighting } from './render/lighting';
import { cityUniforms } from './render/materials';
import { Post } from './render/post';
import { Rain } from './render/rain';
import { signAtlas } from './render/signs';
import { Hud } from './ui/hud';
import { Minimap } from './ui/minimap';
import { ShopMenu } from './ui/shop';
import { WorldMap } from './ui/worldmap';
import { SkillTree } from './ui/skilltree';
import { Inventory } from './ui/inventory';
import { qualifies, saveScore } from './ui/scores';
import { Screens } from './ui/screens';
import { CharCreator } from './ui/creator';
import { applyAvatar, clearAvatar, loadAvatar, PRESETS, saveAvatar, TAUNTS } from './game/avatar';

// Colours are authored as display hex values; keep them exactly as written.
ColorManagement.enabled = false;

const app = document.getElementById('app')!;
const screens = new Screens(app);
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

trackErrors();
void initAnalytics();
setScreen('loading');

async function boot(): Promise<void> {
  let t0 = performance.now();
  // Touch only: it needs a keyboard, so say so before downloading the city (unless they have one).
  if (touchOnly()) {
    screens.hide();
    await showPhone({ name: 'STEAM PUNK', image: `${import.meta.env.BASE_URL}og.jpg` });
    t0 = performance.now();
  }
  // No 3D at all: say so before downloading the city.
  if (!webgl2Works()) throw new NoWebGL('WebGL 2 unavailable (checked before loading)');
  screens.loading(0, 'LOADING SHIBUYA');
  const map = await loadMap(versioned(`${import.meta.env.BASE_URL}data/shibuya.json`), (f) => screens.loading(f * 0.5, 'LOADING SHIBUYA'));
  screens.loading(0.55, 'PAVING THE STREETS'); await nextFrame();
  const grid = new Grid(map);
  const { drive, walk, degree } = buildGraphs(map);
  screens.loading(0.7, 'RAISING THE TOWERS'); await nextFrame();

  // ?lite: the retry after 3D failed to start - the lightest settings.
  const dpr = LITE ? 1 : Math.min(devicePixelRatio, 1.5);
  // The night look draws through post (bloom, wet reflections, grade); ?lite draws straight to screen.
  const usePost = !LITE;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer(LITE ? { ...LIGHT_GL } : { antialias: !usePost && dpr < 1.25, powerPreference: 'high-performance', stencil: false });
  } catch (err) {
    // Once more at once with the lightest settings before the reload-and-retry.
    track('webgl_retry_light', { description: String((err as Error)?.message ?? err).slice(0, 100) });
    renderer = new WebGLRenderer({ ...LIGHT_GL });
  }
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(new Color(PAL.night.bg));
  app.prepend(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', () => track('webgl_context_lost'));
  renderer.domElement.addEventListener('webglcontextrestored', () => track('webgl_context_restored'));

  const scene = new Scene();
  // People, cars and interiors use these; outside at night they are a cool moonlit dim, indoors the
  // old bright daylight values come back.
  const hemi = new HemisphereLight('#ffffff', '#8a8478', 2.4);
  scene.add(hemi);
  const sun = new DirectionalLight('#fff4e8', 1.6);
  sun.position.set(-0.35, 0.8, 0.5);
  scene.add(sun);
  const setLights = (night: boolean) => {
    hemi.color.set(night ? '#9aa4ff' : '#ffffff'); hemi.groundColor.set(night ? '#2a1c3a' : '#8a8478'); hemi.intensity = night ? 1.5 : 2.4;
    sun.color.set(night ? '#b8c4ff' : '#fff4e8'); sun.intensity = night ? 0.7 : 1.6;
  };
  setLights(true);
  cityUniforms.uSigns.value = signAtlas();
  const city = buildCity(map, grid, degree);
  scene.add(city);
  const lighting = new Lighting();
  const post = usePost ? new Post(renderer, dpr < 1.25) : null;
  const rain = new Rain(scene, LITE ? 1500 : 4000);
  screens.loading(0.95, 'STOKING THE BOILERS'); await nextFrame();

  // A long lens from high up: little perspective stretch, so nearby rooftops keep their scale.
  const camera = new PerspectiveCamera(26, innerWidth / innerHeight, 4, 1200);
  const actors = new ActorRenderer(scene);
  const army = new ArmyRenderer(scene);
  const fx = new Fx(scene);
  const markers = new Markers(scene);
  const sfx = new Sfx();
  const input = new Input();
  const game = new Game(map, grid, walk, drive, fx, sfx, input);
  const hud = new Hud(app);
  hud.show(false);
  const minimap = new Minimap(app, map, grid);
  const shopMenu = new ShopMenu(app);
  const worldMap = new WorldMap(app);
  const skillTree = new SkillTree(app);
  const inventory = new Inventory(app);
  const creator = new CharCreator(app);
  creator.onBlip = () => sfx.tick();
  minimap.show(false);
  // Interiors live in the same scene, far outside the district; the city is hidden while inside.
  scene.add(game.indoor.root);
  const bgCity = new Color(PAL.night.bg), bgIndoor = new Color('#0b0714');
  let wasInside = false;
  let boltT = 12 + Math.random() * 20, bolt = 99;
  // Door transitions: a black sheet over the canvas, driven by game.fade.
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:5';
  app.appendChild(fade);

  fx.onLight = (x, z, hex, radius, life) => lighting.flash(x, z, new Color(hex), radius, life);
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    post?.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });
  addEventListener('keydown', () => sfx.unlock(), { once: true });
  addEventListener('pointerdown', () => sfx.unlock(), { once: true });

  // ---------------------------------------------------------------- screen flow
  type Mode = 'title' | 'create' | 'play' | 'paused' | 'over';
  let mode: Mode = 'title';
  /** A run is in progress behind the title (quit from pause): RESUME goes back into it. */
  let runActive = false;
  /** Where the creator was opened from: the title (then a new game starts) or the pause menu (edit, keep playing). */
  let createFrom: 'title' | 'pause' = 'title';
  let resetArmed = false;
  /** What the title asked for: a new fighter or continuing the saved one (for analytics). */
  let startKind: 'new' | 'quick' | 'continue' = 'new';
  type Item = { id: 'resume' | 'new' | 'create' | 'continue' | 'reset' | 'edit' | 'share' | 'quit'; label: string };
  let titleSel = 0, pauseSel = 0;
  const titleItems = (): Item[] => {
    const items: Item[] = [];
    if (runActive) items.push({ id: 'resume', label: 'RESUME' });
    const saved = loadAvatar();
    if (saved) items.push({ id: 'continue', label: `CONTINUE AS ${saved.name} · LV ${game.progress.level}` });
    items.push({ id: 'new', label: saved ? 'NEW GAME (RANDOM FIGHTER)' : 'NEW GAME' });
    items.push({ id: 'create', label: 'CREATE YOUR FIGHTER' });
    items.push({ id: 'reset', label: resetArmed ? 'SURE? ENTER WIPES ALL' : 'RESET PROGRESS' });
    return items;
  };
  const PAUSE_ITEMS: Item[] = [{ id: 'resume', label: 'RESUME' }, { id: 'edit', label: 'EDIT FIGHTER' }, { id: 'share', label: 'SHARE THE GAME' }, { id: 'quit', label: 'QUIT TO TITLE' }];
  /** Share sheet or clipboard, then a line on screen saying what happened. */
  const share = (text: string, from: string) => {
    void shareGame(text, from).then((r) => { const n = shareNote(r); if (n) screens.note(n); });
  };
  const showTitle = () => { const it = titleItems(); titleSel = Math.min(titleSel, it.length - 1); screens.title(it.map((x) => x.label), titleSel); };
  const showPause = () => screens.paused(PAUSE_ITEMS.map((x) => x.label), pauseSel);
  /** Up/down on a menu; returns the new selection. */
  const navigate = (sel: number, n: number) => {
    if (input.hit('ArrowUp', 'KeyW')) { sfx.tick(); return (sel + n - 1) % n; }
    if (input.hit('ArrowDown', 'KeyS')) { sfx.tick(); return (sel + 1) % n; }
    return sel;
  };
  game.attract();
  showTitle();
  track('app_loaded', { load_ms: Math.round(performance.now() - t0), returning: !!loadAvatar(), level: game.progress.level });

  const resume = () => { track('game_resume', { from: mode }); game.phase = 'play'; mode = 'play'; screens.hide(); hud.show(true); minimap.show(true); };
  const startGame = () => {
    sfx.unlock(); sfx.coin();
    runActive = true;
    game.start(); mode = 'play'; screens.hide(); hud.show(true); minimap.show(true);
    track('game_start', { start: startKind, level: game.progress.level, skills: game.progress.owned.size });
    game.msg(`${game.avatar.name}: "${TAUNTS[game.avatar.taunt] ?? TAUNTS[8]}"`, '#fff27a', false);
  };
  const openCreator = (from: 'title' | 'pause') => {
    createFrom = from; mode = 'create'; screens.hide(); hud.show(false); minimap.show(false);
    creator.show(loadAvatar() ?? (from === 'pause' ? game.avatar : null), from === 'pause' ? 'BACK TO THE GAME!' : 'START THE GAME!');
    sfx.coin();
  };
  /** Back to the title. `keepRun`: the run stays frozen behind it so RESUME can return. */
  const toTitle = (keepRun = false) => {
    if (mode === 'paused') track('quit_to_title', { level: game.progress.level, score: game.score });
    game.overlay = null; mode = 'title'; hud.show(false); minimap.show(false);
    runActive = keepRun;
    if (keepRun) game.phase = 'paused'; else game.attract();
    titleSel = 0; resetArmed = false; showTitle();
  };
  /** First use of the title menu this visit, and with what. */
  let titleUsed = false;
  const titleInput = (method: 'key' | 'click' | 'touch') => {
    if (titleUsed) return;
    titleUsed = true;
    track('title_input', { method });
  };
  /** A random ready-made fighter in a random outfit, so a new player is in the game at once. */
  const quickFighter = () => {
    const p = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    const a = { ...p.a };
    saveAvatar(a);
    return a;
  };
  const pickTitle = (i: number) => {
    sfx.unlock();
    const it = titleItems()[i];
    if (!it) return;
    if (it.id === 'resume') resume();
    else if (it.id === 'new') { startKind = 'quick'; game.avatar = quickFighter(); startGame(); }
    else if (it.id === 'create') { startKind = 'new'; openCreator('title'); }
    else if (it.id === 'continue') { startKind = 'continue'; game.avatar = loadAvatar() ?? game.avatar; startGame(); }
    else if (it.id === 'reset') {
      if (!resetArmed) { resetArmed = true; sfx.denied(); showTitle(); }
      else {
        track('progress_reset', { level: game.progress.level });
        game.progress.reset(); clearAvatar(); resetArmed = false; sfx.explosion();
        if (runActive) { runActive = false; game.attract(); }
        titleSel = 0; showTitle();
      }
    }
  };
  const pickPause = (i: number) => {
    const id = PAUSE_ITEMS[i]?.id;
    if (id === 'resume') resume();
    else if (id === 'edit') openCreator('pause');
    else if (id === 'share') share(`I'm level ${game.progress.level} in STEAM PUNK, a free top-down Tokyo crime game you play in the browser. Come and play:`, 'pause');
    else if (id === 'quit') toTitle(true);
  };
  const shareScore = () => share(`I scored ${game.score.toLocaleString('en-US')} in STEAM PUNK (level ${game.progress.level}), a free top-down Tokyo crime game. Can you beat it?`, 'game_over');
  // Mouse and touch on the screens: hover selects, click or tap picks.
  screens.onPick = (id, pick, how) => {
    if (mode === 'title' && typeof id === 'number') {
      if (id !== titleSel) { titleSel = id; resetArmed = resetArmed && pick; sfx.tick(); showTitle(); }
      if (pick) { titleInput(how); pickTitle(id); }
    } else if (mode === 'paused' && typeof id === 'number') {
      if (id !== pauseSel) { pauseSel = id; sfx.tick(); showPause(); }
      if (pick) pickPause(id);
    } else if (mode === 'over' && pick) {
      if (id === 'share') shareScore(); else toTitle(false);
    }
  };
  const handleKeys = () => {
    // Not while typing a fighter's name.
    if (mode !== 'create') {
      if (input.hit('KeyV')) { sfx.toggleMute(); track('sound_toggle', { what: 'all' }); }
      if (input.hit('KeyN')) { sfx.toggleMusic(); track('sound_toggle', { what: 'music' }); }
      if (input.hit('KeyF')) showFps = !showFps;
    }
    switch (mode) {
      case 'title': {
        const items = titleItems();
        const sel = navigate(titleSel, items.length);
        if (sel !== titleSel) { titleSel = sel; resetArmed = false; showTitle(); }
        if (sel !== titleSel || input.hit('KeyC') || input.hit('Enter', 'Space', 'NumpadEnter')) titleInput('key');
        if (input.hit('KeyC')) { sfx.unlock(); startKind = 'new'; openCreator('title'); break; }
        if (input.hit('Enter', 'Space', 'NumpadEnter')) pickTitle(titleSel);
        break;
      }
      case 'create': {
        const r = creator.handle(input);
        if (r === 'start') {
          const a = creator.avatar; saveAvatar(a); game.avatar = a; creator.hide();
          // The look only, never the name.
          track('character_create', { from: createFrom, sex: a.sex, height: a.height, build: a.build, muscle: a.muscle, hair: a.hair, face: a.face, detail: a.detail, pose: a.pose });
          if (createFrom === 'pause') {
            // New look mid-run: re-dress the player and re-derive the hidden stats, keep everything else.
            applyAvatar(game.player, a); game.progress.recompute(); resume();
          } else startGame();
        } else if (r === 'cancel') {
          track('character_cancel', { from: createFrom });
          creator.hide();
          if (createFrom === 'pause') { mode = 'paused'; hud.show(true); minimap.show(true); showPause(); }
          else toTitle(runActive);
        }
        break;
      }
      case 'play':
        // Overlays: M world map, K skill tree, I character and bags (Esc or the same key closes). Not while shopping.
        if (game.phase === 'play' && !game.shop) {
          if (input.hit('KeyM')) { game.overlay = game.overlay === 'map' ? null : 'map'; break; }
          if (input.hit('KeyK')) { game.overlay = game.overlay === 'skills' ? null : 'skills'; break; }
          if (input.hit('KeyI')) { game.overlay = game.overlay === 'inventory' ? null : 'inventory'; break; }
          if (game.overlay && input.hit('Escape')) { game.overlay = null; break; }
        }
        if (game.overlay) break;
        if (input.hit('KeyP', 'Escape') && game.phase === 'play') { track('game_pause'); game.phase = 'paused'; mode = 'paused'; pauseSel = 0; showPause(); }
        else if (game.phase === 'over') {
          runActive = false;
          hud.show(false); minimap.show(false);
          // The score goes on the table under the fighter's name, no initials to type.
          mode = 'over';
          if (qualifies(game.score)) { const r = saveScore(game.avatar.name, game.score); track('high_score', { score: game.score, rank: r.rank + 1 }); screens.gameOver(game.score, game.avatar.name, r.top, r.rank); }
          else screens.gameOver(game.score, game.avatar.name);
        }
        break;
      case 'paused': {
        const sel = navigate(pauseSel, PAUSE_ITEMS.length);
        if (sel !== pauseSel) { pauseSel = sel; showPause(); }
        if (input.hit('KeyP', 'Escape')) { resume(); break; }
        if (input.hit('Enter', 'Space', 'NumpadEnter')) pickPause(pauseSel);
        break;
      }
      case 'over':
        if (input.hit('KeyS')) shareScore();
        if (input.hit('Enter', 'Space', 'NumpadEnter')) toTitle(false);
        break;
    }
  };

  // ---------------------------------------------------------------- loop
  let camX = 0, camZ = 40, camH = 80;
  let showFps = false;
  let frames = 0, fpsT = 0, fps = 0;
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    frames++; fpsT += dt;
    if (fpsT >= 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }

    // Keys pressed this frame are seen by the first simulation step, then cleared.
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      if (steps === 0) handleKeys();
      game.update(STEP);
      input.endFrame();
      acc -= STEP;
      steps++;
    }
    if (acc > STEP) acc = 0;

    // Camera: fixed angle, follows the player, zooms out with speed and looks ahead of the car.
    const p = game.player;
    let tx = game.focusX, tz = game.focusZ;
    if (p.car && game.phase !== 'attract') { tx += p.car.vx * 0.55; tz += p.car.vz * 0.55; }
    // Through a door: jump the camera instead of flying it across town.
    if (Math.abs(tx - camX) + Math.abs(tz - camZ) > 150) { camX = tx; camZ = tz; camH = game.viewR * 1.3; }
    const k = Math.min(1, dt * (game.phase === 'attract' ? 1 : 5));
    camX += (tx - camX) * k;
    camZ += (tz - camZ) * k;
    camH += (game.viewR * 1.3 - camH) * Math.min(1, dt * 2);
    const sh = game.shake * 0.5;
    camera.position.set(camX + (Math.random() - 0.5) * sh, camH, camZ + camH * 0.36 + (Math.random() - 0.5) * sh);
    camera.lookAt(camX, 0, camZ - 1.5);

    const inside = !!game.interior;
    if (inside !== wasInside) {
      wasInside = inside;
      city.visible = !inside;
      renderer.setClearColor(inside ? bgIndoor : bgCity);
      setLights(!inside);
    }
    fade.style.opacity = game.fade > 0.001 ? game.fade.toFixed(3) : '0';

    cityUniforms.uCam.value.copy(camera.position);
    if (game.phase === 'attract') cityUniforms.uPlayer.value.set(camX, 0, camZ);
    else if (!inside) cityUniforms.uPlayer.value.set(p.car ? p.car.x : p.x, 0, p.car ? p.car.z : p.z);
    cityUniforms.uClip.value = Math.min(camH * 0.6, 52);
    cityUniforms.uSee.value = p.car ? 15 : 9;
    cityUniforms.uTime.value = game.time;

    actors.update(game.chars, game.cars, p, game.time, game); fx.chars = game.chars;
    army.update(game.army, game.time, inside);
    fx.pickups(game.pickups, game.time);
    fx.loot(game.progress.gear.loot, QUALITY.map((q) => q.color), inside, game.time);
    markers.update(game, now / 1000);
    const pxScale = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    fx.update(dt, pxScale);
    rain.visible = !inside;
    rain.update(game.time, camera.position, camX, camZ, 1 / pxScale);
    const driving = mode === 'play' && p.car && p.car.driver === p;
    const siren = game.cars.some((c) => c.active && c.siren && Math.hypot(c.x - camX, c.z - camZ) < 90);
    sfx.update(driving ? Math.hypot(p.car!.vx, p.car!.vz) : null, siren && mode !== 'paused', mode === 'play');
    // Lightning every half minute or so: a double flicker over the city, thunder a moment later.
    if (!inside && mode !== 'paused') {
      boltT -= dt;
      if (boltT <= 0) { boltT = 20 + Math.random() * 40; bolt = 0; sfx.thunder(Math.random() < 0.35); }
    }
    bolt += dt;
    const flash = bolt < 0.07 ? 0.9 : bolt < 0.14 ? 0.1 : bolt < 0.22 ? 0.6 : Math.max(0, 0.6 - (bolt - 0.22) * 2.5);
    cityUniforms.uFlash.value = inside ? 0 : flash;
    hemi.intensity = inside ? 2.4 : 2.0 + flash * 2.5;
    sfx.weather(1, inside);
    if (!inside) lighting.update(renderer, camX, camZ, game.cars, game.time, dt, game.phase === 'attract' ? null : p);
    if (post) post.render(scene, camera, game.time);
    else renderer.render(scene, camera);
    if (mode === 'play' || mode === 'paused') { hud.update(game, camera, showFps ? fps : null); minimap.update(game); }
    shopMenu.update(game);
    worldMap.update(game);
    skillTree.update(game);
    inventory.update(game);
    setScreen(mode === 'play' ? game.overlay ?? (game.shop ? 'shop' : game.interior ? 'indoors' : 'play') : mode);
    watchGame(game, dt);
  };
  requestAnimationFrame(frame);
  // Console handle for tinkering: `game.player.hp = 100`, `game.heat = 900`...
  (window as unknown as { game: Game }).game = game;
  // Test menu (` or F9): dev server only, never in a production build.
  if (import.meta.env.DEV) void import('./dev/devmenu').then((m) => m.installDevMenu(game));
  // Dev: tune the night look live from the console (`look.post.look.uniforms.uBloom.value = 1`).
  if (import.meta.env.DEV) (window as unknown as { look: unknown }).look = { cityUniforms, post, lighting };
}

// After a deploy, an open tab may ask for code files that no longer exist (new hashed names): reload once.
const STALE = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Unable to preload CSS|Failed to fetch|Load failed|NetworkError/i;
const STALE_KEY = 'steampunk:stale-reload';
function reloadOnceIfStale(err: unknown): boolean {
  const description = String((err as Error)?.message ?? err);
  if (!STALE.test(description)) return false;
  try {
    if (sessionStorage.getItem(STALE_KEY)) return false;
    sessionStorage.setItem(STALE_KEY, '1');
  } catch {
    return false;
  }
  track('stale_reload', { description });
  setTimeout(() => location.reload(), 300);
  return true;
}
addEventListener('vite:preloadError', (e) => {
  if (reloadOnceIfStale((e as Event & { payload?: unknown }).payload)) e.preventDefault();
});

boot()
  .then(() => {
    try { sessionStorage.removeItem(STALE_KEY); } catch { /* storage blocked */ }
  })
  .catch((err) => {
    if (reloadOnceIfStale(err)) return;
    console.error(err);
    const description = String(err?.message ?? err);
    // The browser refused 3D (hardware acceleration off, a blocklisted GPU, too many 3D tabs):
    // one retry at low settings, then a screen that says what to do (src/no3d.ts).
    if (isWebGLError(err)) {
      if (retryLite(err)) return;
      screens.hide();
      showNo3D(err, { name: 'STEAM PUNK', image: `${import.meta.env.BASE_URL}og.jpg` });
      return;
    }
    track('load_error', { description });
    screens.loading(0, `ERROR: ${description.toUpperCase()}`);
  });
