import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';

import type { Clock } from './clock';
import { lonLatToVec3, type Globe } from './globe';
import { apolloModel, LunarFlight, lunarMission } from './lunar';
import { craftName, OrbitFlight, orbitalMission } from './orbits';
import { englishText, type Tour, type TourStop } from './tour';

/**
 * What is above the globe: the Moon, and - from 1957 - the satellites.
 *
 * The Moon sits where it really was for the clock's moment (its sub-lunar
 * point, from the standard low-precision lunar formulas, good to about a
 * degree), lit by the same sun as the Earth so its phase is right. It is drawn
 * about 4 Earth radii out rather than 60, so it fits in the picture.
 *
 * Satellites appear with the space age: a swarm of points that grows with the
 * year, and the famous craft as small models in the years they flew - Skylab,
 * Mir, Hubble, the ISS, Tiangong.
 *
 * And when an open card is about something in space - the Moon, Mars,
 * Sputnik, a space station, a telescope, a capsule, a shuttle - that object
 * slides into view beside the globe with a label. Cards about the Moon or
 * Mars also pull the camera back, so there is room for them.
 */

const DEG = Math.PI / 180;
/** The Moon's drawn distance and size, in Earth radii (really ~60 and 0.27). */
const MOON_DISTANCE = 4.2;
const MOON_RADIUS = 0.27;
/** Low orbit, drawn: the ISS really flies at ~1.06 Earth radii. */
const ORBIT = { min: 1.05, max: 1.16 };
/** Seconds per drawn orbit: real orbits take 90 minutes. */
const ORBIT_S = 26;

interface Craft {
  name: string;
  shape: Shape;
  from: number;
  to: number;
  radius: number;
  inclination: number;
}
type Shape = 'satellite' | 'sputnik' | 'capsule' | 'station' | 'telescope' | 'shuttle' | 'apollo';

/** The famous ones, in the years they were in orbit. */
const CRAFT: Craft[] = [
  { name: 'Sputnik 1', shape: 'sputnik', from: 1957.76, to: 1958.01, radius: 1.12, inclination: 65 },
  { name: 'Skylab', shape: 'station', from: 1973.37, to: 1979.53, radius: 1.07, inclination: 50 },
  { name: 'Mir', shape: 'station', from: 1986.13, to: 2001.22, radius: 1.06, inclination: 52 },
  { name: 'Hubble', shape: 'telescope', from: 1990.31, to: 9999, radius: 1.085, inclination: 28.5 },
  { name: 'ISS', shape: 'station', from: 1998.88, to: 9999, radius: 1.065, inclination: 51.6 },
  { name: 'Tiangong', shape: 'station', from: 2021.32, to: 9999, radius: 1.062, inclination: 41.5 },
];

/** Satellites in orbit by year, roughly (drawn as points; thousands today, capped). */
const SWARM: [number, number][] = [
  [1957, 0], [1958, 3], [1960, 10], [1965, 40], [1970, 70], [1980, 110], [1990, 140], [2000, 160],
  [2015, 180], [2020, 230], [2025, 300],
];

/** What a card's text names, and what to show for it. */
interface Mention {
  test: RegExp;
  kind: 'moon' | 'mars' | 'craft';
  label: string | ((m: RegExpMatchArray) => string);
  shape?: Shape;
}
const MENTIONS: Mention[] = [
  { test: /\b(moon|lunar|artemis|chang[’']?e|chandrayaan)\b/i, kind: 'moon', label: 'The Moon' },
  { test: /\b(mars|martian|perseverance|ingenuity|viking 1)\b/i, kind: 'mars', label: 'Mars' },
  { test: /\bapollo[\s–-]+(soyuz)?\s*(\d+)?/i, kind: 'craft', shape: 'apollo', label: (m) => (m[1] ? 'Apollo–Soyuz' : m[2] ? `Apollo ${m[2]}` : 'Apollo') },
  { test: /\binternational space station\b|\bISS\b/, kind: 'craft', shape: 'station', label: 'International Space Station' },
  { test: /\bskylab\b/i, kind: 'craft', shape: 'station', label: 'Skylab' },
  { test: /\bmir\b/i, kind: 'craft', shape: 'station', label: 'Mir' },
  { test: /\btiangong\b/i, kind: 'craft', shape: 'station', label: 'Tiangong' },
  { test: /\bhubble\b/i, kind: 'craft', shape: 'telescope', label: 'Hubble Space Telescope' },
  { test: /\bjames webb|\bJWST\b/i, kind: 'craft', shape: 'telescope', label: 'James Webb Space Telescope' },
  { test: /\bsputnik\b/i, kind: 'craft', shape: 'sputnik', label: 'Sputnik 1' },
  { test: /\bexplorer 1\b/i, kind: 'craft', shape: 'satellite', label: 'Explorer 1' },
  { test: /\btelstar\b/i, kind: 'craft', shape: 'satellite', label: 'Telstar' },
  { test: /\bvoyager\b/i, kind: 'craft', shape: 'satellite', label: 'Voyager 1' },
  { test: /\bvostok\b|\bgagarin\b/i, kind: 'craft', shape: 'capsule', label: 'Vostok 1' },
  { test: /\bfriendship 7\b|\bglenn\b/i, kind: 'craft', shape: 'capsule', label: 'Friendship 7' },
  { test: /\bfreedom 7\b|\bshepard\b/i, kind: 'craft', shape: 'capsule', label: 'Freedom 7' },
  { test: /\bshenzhou\b/i, kind: 'craft', shape: 'capsule', label: 'Shenzhou 5' },
  { test: /\bcrew dragon\b|\bdemo-2\b/i, kind: 'craft', shape: 'capsule', label: 'Crew Dragon' },
  { test: /\bsoyuz\b/i, kind: 'craft', shape: 'capsule', label: 'Soyuz' },
  { test: /\b(space )?shuttle\b|\bSTS-\d/i, kind: 'craft', shape: 'shuttle', label: 'Space Shuttle' },
  { test: /\bsatellites?\b/i, kind: 'craft', shape: 'satellite', label: 'Satellite' },
];

/** The space objects a stop's text names (at most two crafts, plus the Moon or Mars). */
export function mentions(stop: TourStop): { kind: Mention['kind']; label: string; shape?: Shape }[] {
  const text = englishText(stop);
  const out: { kind: Mention['kind']; label: string; shape?: Shape }[] = [];
  for (const m of MENTIONS) {
    const hit = text.match(m.test);
    if (!hit) continue;
    const label = typeof m.label === 'string' ? m.label : m.label(hit);
    // "Soyuz" adds nothing next to "Apollo–Soyuz".
    if (out.some((o) => o.label.includes(label) || label.includes(o.label))) continue;
    if (m.kind === 'craft' && out.filter((o) => o.kind === 'craft').length >= 2) continue;
    // A generic "satellite" only when nothing more specific was found.
    if (label === 'Satellite' && out.some((o) => o.kind === 'craft')) continue;
    out.push({ kind: m.kind, label, shape: m.shape });
  }
  return out;
}

// ------------------------------------------------------------ the Moon

/** The Moon's sub-lunar point [lon, lat] for a moment. */
export function sublunarPoint(t: Date): [number, number] {
  const d = t.getTime() / 86_400_000 - 10957.5; // days since J2000.0
  const L = 218.316 + 13.176396 * d;
  const M = (134.963 + 13.064993 * d) * DEG;
  const F = (93.272 + 13.22935 * d) * DEG;
  const lambda = (L + 6.289 * Math.sin(M)) * DEG;
  const beta = 5.128 * Math.sin(F) * DEG;
  const eps = 23.439 * DEG;
  const ra = Math.atan2(Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps), Math.cos(lambda));
  const dec = Math.asin(Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda));
  const gmst = (280.46061837 + 360.98564736629 * d) % 360;
  const lon = ((((ra / DEG - gmst) % 360) + 540) % 360) - 180;
  return [lon, dec / DEG];
}

/** A sphere lit by the sun, sharp terminator, a little earthshine on the dark side. */
function litSphere(texture: string, radius: number): Mesh<SphereGeometry, ShaderMaterial> {
  const map = new TextureLoader().load(texture);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(
    new SphereGeometry(radius, 48, 32),
    new ShaderMaterial({
      uniforms: { uMap: { value: map }, uSun: { value: new Vector3(1, 0, 0) } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormal;
        void main() {
          vUv = uv;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uSun;
        varying vec2 vUv; varying vec3 vNormal;
        void main() {
          vec3 c = texture2D(uMap, vUv).rgb;
          float light = smoothstep(-0.04, 0.12, dot(normalize(vNormal), uSun));
          gl_FragColor = vec4(c * (0.035 + 1.05 * light), 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
}

// ----------------------------------------------------------- the crafts

const metal = new MeshStandardMaterial({ color: '#d9d4c7', metalness: 0.7, roughness: 0.35 });
const gold = new MeshStandardMaterial({ color: '#c9a24a', metalness: 0.8, roughness: 0.3 });
const panel = new MeshStandardMaterial({ color: '#1d3b78', metalness: 0.3, roughness: 0.45, emissive: '#0a1630' });

/** A small model, about 1 unit across. */
function model(shape: Shape): Group {
  if (shape === 'apollo') return apolloModel();
  const g = new Group();
  const add = (o: Object3D) => g.add(o);
  if (shape === 'sputnik') {
    add(new Mesh(new SphereGeometry(0.28, 20, 14), metal));
    for (const [y, z] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]]) {
      const a = new Mesh(new CylinderGeometry(0.012, 0.012, 1.1), metal);
      a.rotation.z = Math.PI / 2 + 0.25 * Math.sign(y);
      a.rotation.y = 0.25 * Math.sign(z);
      a.position.set(-0.55, y, z);
      add(a);
    }
  } else if (shape === 'capsule') {
    const c = new Mesh(new ConeGeometry(0.32, 0.55, 20), metal);
    c.rotation.z = -Math.PI / 2;
    add(c);
    const s = new Mesh(new CylinderGeometry(0.22, 0.22, 0.45, 18), gold);
    s.rotation.z = Math.PI / 2;
    s.position.x = -0.45;
    add(s);
  } else if (shape === 'station') {
    add(new Mesh(new BoxGeometry(1.6, 0.06, 0.06), metal));
    const hub = new Mesh(new CylinderGeometry(0.09, 0.09, 0.7, 14), metal);
    hub.rotation.x = Math.PI / 2;
    add(hub);
    for (const x of [-0.7, -0.4, 0.4, 0.7]) {
      const p = new Mesh(new BoxGeometry(0.22, 0.01, 0.7), panel);
      p.position.x = x;
      add(p);
    }
  } else if (shape === 'telescope') {
    const t = new Mesh(new CylinderGeometry(0.16, 0.16, 0.9, 20), metal);
    t.rotation.z = Math.PI / 2;
    add(t);
    for (const z of [-0.32, 0.32]) {
      const p = new Mesh(new BoxGeometry(0.6, 0.01, 0.22), panel);
      p.position.z = z;
      add(p);
    }
  } else if (shape === 'shuttle') {
    const body = new Mesh(new CylinderGeometry(0.1, 0.12, 0.9, 16), metal);
    body.rotation.z = Math.PI / 2;
    add(body);
    const nose = new Mesh(new ConeGeometry(0.1, 0.22, 16), metal);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 0.56;
    add(nose);
    const wing = new Mesh(new BoxGeometry(0.5, 0.02, 0.6), metal);
    wing.position.x = -0.15;
    add(wing);
  } else {
    add(new Mesh(new BoxGeometry(0.32, 0.32, 0.32), gold));
    for (const x of [-0.55, 0.55]) {
      const p = new Mesh(new BoxGeometry(0.7, 0.01, 0.3), panel);
      p.position.x = x;
      add(p);
    }
  }
  return g;
}

/** A point on a circular orbit at time `s` seconds. */
function orbitPoint(radius: number, inclination: number, node: number, phase: number, s: number, out: Vector3): Vector3 {
  const u = phase + ((2 * Math.PI) / ORBIT_S) * s * (1.1 / radius) ** 1.5;
  const i = inclination * DEG;
  const x = Math.cos(u);
  const y = Math.sin(u) * Math.sin(i);
  const z = Math.sin(u) * Math.cos(i);
  return out.set(x * Math.cos(node) - z * Math.sin(node), y, x * Math.sin(node) + z * Math.cos(node)).multiplyScalar(radius);
}

const lerpTo = (v: Vector3, target: Vector3, k: number) => v.lerp(target, k);

export function setupSpace(opts: { globe: Globe; clock: Clock; tour: Tour; year: () => number }): void {
  const { globe, clock, tour, year } = opts;
  const scene = globe.scene;
  const camera = globe.camera;

  // Light for the craft models only; the Earth and Moon have their own shaders.
  const sunLight = new DirectionalLight('#fff6e8', 2.4);
  scene.add(sunLight, sunLight.target, new AmbientLight('#8090b0', 0.35));

  const moon = litSphere('textures/moon_1024.jpg', MOON_RADIUS);
  const mars = litSphere('textures/mars_512.jpg', MOON_RADIUS * 0.8);
  mars.visible = false;
  scene.add(moon, mars);

  // The swarm: points on random orbits, as many as the year had satellites.
  const SWARM_MAX = SWARM[SWARM.length - 1][1];
  const swarmGeo = new BufferGeometry();
  const swarmPos = new Float32Array(SWARM_MAX * 3);
  swarmGeo.setAttribute('position', new BufferAttribute(swarmPos, 3));
  const swarm = new Points(
    swarmGeo,
    new PointsMaterial({ color: new Color('#e8eeff'), size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })
  );
  swarm.frustumCulled = false;
  scene.add(swarm);
  const orbits = Array.from({ length: SWARM_MAX }, (_, k) => ({
    radius: ORBIT.min + ((k * 0.618) % 1) * (ORBIT.max - ORBIT.min),
    inclination: [0, 28, 51, 65, 82, 98][k % 6] + (k % 7),
    node: k * 2.39996,
    phase: k * 1.3,
  }));

  // The famous craft, each on its own orbit.
  const fleet = CRAFT.map((c, k) => {
    const g = model(c.shape);
    g.scale.setScalar(0.018);
    g.visible = false;
    scene.add(g);
    return { ...c, g, node: k * 1.7, phase: k * 2.1 };
  });

  // Focus: what the open card names, brought into view with a label.
  const labelHost = document.getElementById('space-labels')!;
  type Focus = { label: string; obj: Object3D; el: HTMLElement; slot: number; kind: Mention['kind'] };
  let focus: Focus[] = [];
  let focusFor: TourStop | null = null;
  const focusModels = new Map<string, Group>();

  // A card about a Moon journey launches its ship; leaving the card brings it home.
  const flight = new LunarFlight(scene, camera, labelHost);
  const orbiter = new OrbitFlight(scene, camera, labelHost);
  // Dev only: lets tests and the console read the flight's state.
  if (import.meta.env.DEV) Object.assign(window, { __flight: flight, __orbiter: orbiter });

  function setFocus(stop: TourStop | null): void {
    focusFor = stop;
    const mission = stop ? lunarMission(stop) : null;
    if (mission) flight.launch(mission);
    else flight.recall();
    // Gagarin, Glenn, Sputnik...: a flight around the Earth.
    const orbital = !mission && stop ? orbitalMission(stop) : null;
    if (orbital) orbiter.launch(orbital);
    else orbiter.recall();
    for (const f of focus) {
      f.el.remove();
      if (f.kind === 'craft') f.obj.visible = false;
    }
    focus = [];
    if (!stop) return;
    let slot = 0;
    for (const m of mentions(stop)) {
      // The flying ship replaces a static model of the same craft.
      if ((mission || orbital) && m.kind === 'craft') continue;
      let obj: Object3D;
      if (m.kind === 'moon') obj = moon;
      else if (m.kind === 'mars') {
        obj = mars;
        mars.visible = true;
      } else {
        const key = `${m.shape}:${m.label}`;
        let g = focusModels.get(key);
        if (!g) {
          g = model(m.shape ?? 'satellite');
          scene.add(g);
          focusModels.set(key, g);
        }
        g.visible = true;
        obj = g;
      }
      const el = document.createElement('div');
      el.className = 'space-label';
      el.textContent = craftName(m.label);
      labelHost.append(el);
      focus.push({ label: m.label, obj, el, slot: m.kind === 'craft' ? slot++ : -1, kind: m.kind });
    }
  }

  // Cards about the Moon or Mars pull the camera back to the whole globe.
  const widen = (): void => {
    for (const s of tour.allStops) {
      // ...and so do flights around the Earth, to show the whole orbit.
      if (mentions(s).some((m) => m.kind !== 'craft') || orbitalMission(s)) s.zoom = 1;
    }
  };
  widen();

  const tmp = new Vector3();
  const target = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const fwd = new Vector3();
  let last = performance.now();

  /** A point in view: screen position (x, y in -1..1), `dist` in front of the camera. */
  function inView(x: number, y: number, dist: number, out: Vector3): Vector3 {
    const half = Math.tan((camera.fov * DEG) / 2) * dist;
    camera.getWorldDirection(fwd);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    return out
      .copy(camera.position)
      .addScaledVector(fwd, dist)
      .addScaledVector(right, x * half * camera.aspect)
      .addScaledVector(up, y * half);
  }

  globe.onFrame(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    const k = Math.min(1, (now - last) / 220);
    last = now;
    const s = (now / 1000) % 100000;
    const sun = globe.sunDirection;
    sunLight.position.copy(sun).multiplyScalar(10);
    moon.material.uniforms.uSun.value.copy(sun);
    mars.material.uniforms.uSun.value.copy(sun);

    const open = tour.openStop;
    if (open !== focusFor) setFocus(open);

    // Brought into view just in front of the globe's nearest point, so the
    // Earth never hides it; crafts halfway between the camera and the ground.
    const camDist = camera.position.length();
    const front = Math.max(0.6, camDist - 0.9);
    const low = Math.max(0.04, (camDist - 1) * 0.5);

    // The Moon: at its real bearing, unless a card brings it into view.
    // The Moon stays in view while a ship is out there or on its way home.
    const moonFocus = focus.find((f) => f.kind === 'moon') ?? (flight.holdsMoon ? { kind: 'moon' as const } : undefined);
    if (moonFocus) lerpTo(moon.position, inView(0.6, 0.48, front, target), k);
    else lerpTo(moon.position, lonLatToVec3(...sublunarPoint(clock.date), MOON_DISTANCE), moon.position.lengthSq() ? k : 1);
    moon.scale.setScalar(moon.scale.x + ((moonFocus ? 0.75 : 1) - moon.scale.x) * k);
    moon.rotation.y = Math.atan2(moon.position.x, moon.position.z) + Math.PI;
    const marsFocus = focus.find((f) => f.kind === 'mars');
    if (marsFocus) lerpTo(mars.position, inView(-0.6, 0.52, front, target), mars.position.lengthSq() ? k : 1);
    else mars.visible = false;

    flight.update(dt, moon, globe.renderer.domElement.clientWidth, globe.renderer.domElement.clientHeight);
    orbiter.update(dt, globe.renderer.domElement.clientWidth, globe.renderer.domElement.clientHeight);

    // Crafts a card names: small, in front of the globe, near the top.
    const crafts = focus.filter((f) => f.kind === 'craft');
    crafts.forEach((f, i) => {
      const spot = inView(crafts.length > 1 ? (i ? 0.42 : -0.3) : 0.32, 0.42, low, target);
      if (f.obj.position.lengthSq() < 1e-6) f.obj.position.copy(spot);
      else lerpTo(f.obj.position, spot, k);
      // About a fiftieth of the screen's height, whatever the zoom.
      f.obj.scale.setScalar(low * Math.tan((camera.fov * DEG) / 2) * 0.04);
      f.obj.rotation.y += 0.006;
      f.obj.rotation.x = 0.35;
    });

    // The swarm and the famous craft, by year.
    const y = year();
    let n = 0;
    for (let j = 1; j < SWARM.length; j++) {
      const [y0, n0] = SWARM[j - 1];
      const [y1, n1] = SWARM[j];
      if (y >= y0 && y <= y1) n = Math.round(n0 + ((n1 - n0) * (y - y0)) / (y1 - y0));
      else if (y > y1) n = n1;
    }
    for (let j = 0; j < SWARM_MAX; j++) {
      const o = orbits[j];
      if (j < n) orbitPoint(o.radius, o.inclination, o.node, o.phase, s, tmp);
      else tmp.set(0, 0, 0);
      swarmPos.set([tmp.x, tmp.y, tmp.z], j * 3);
    }
    swarmGeo.attributes.position.needsUpdate = true;
    swarmGeo.setDrawRange(0, n);
    for (const c of fleet) {
      c.g.visible = y >= Math.floor(c.from) && y < c.to && !focus.some((f) => f.label.includes(c.name));
      if (!c.g.visible) continue;
      orbitPoint(c.radius, c.inclination, c.node, c.phase, s, c.g.position);
      c.g.lookAt(0, 0, 0);
    }

    // Labels under the focused objects.
    const w = globe.renderer.domElement.clientWidth;
    const h = globe.renderer.domElement.clientHeight;
    for (const f of focus) {
      tmp.copy(f.obj.position).project(camera);
      const behind = tmp.z > 1;
      f.el.hidden = behind;
      const below = f.kind === 'craft' ? 26 : 0.11 * h;
      f.el.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h + below}px) translate(-50%, 0)`;
    }
  });
}
