import { Color, Fog, MathUtils, Vector3 } from 'three';

import type { CityAir } from '../config';
import type { CityContext, CityLayer } from '../types';
import { makeMountains, type Mountains } from './atmo-terrain';
import { makePost, type Post } from './atmo-post';
import { horizonColour, makeSky, type SkyParams } from './atmo-sky';
import { makeClouds, type Clouds } from './atmo-clouds';

/**
 * The sky, the light and the final image. The stage's night level (0..1) is
 * the clock: 0 a clear spring afternoon, ~0.35 golden hour, ~0.5 sunset
 * (Tokyo: behind Fuji), 1 a moonlit night. The sun, the hemisphere light and
 * the fog follow the sky; the air follows the year (CityConfig.sky.air:
 * clear over the old city, coal smoke in the industrial one, the smog of the
 * 1960s, clearer again today) - and so does the night sky: the Milky Way
 * over the old city, a glow on the horizon and only the brightest stars over
 * the modern one. Colours, the sun's path and the moon: CityConfig.sky.
 */

/** Smoothstep from edge a to edge b (either way round). */
const smooth = (x: number, a: number, b: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const ramp = (a: number, b: number, x: number) => MathUtils.clamp((x - a) / (b - a), 0, 1);
const bump = (a: number, b: number, c: number, d: number, x: number) => smooth(x, a, b) * (1 - smooth(x, c, d));

/** Keyframes over the night level: [n, sun elevation deg, compass azimuth deg] (default; CityConfig.sky.clock). */
const DEFAULT_CLOCK: [number, number, number][] = [
  [0, 50, 200],
  [0.22, 28, 225],
  [0.38, 8, 243],
  [0.5, 1.2, 249],
  [0.58, -2.5, 254],
  [0.72, -8, 262],
  [1, -22, 275],
];
function clock(CLOCK: [number, number, number][], n: number): [number, number] {
  for (let i = 1; i < CLOCK.length; i++) {
    const [n1, e1, a1] = CLOCK[i];
    const [n0, e0, a0] = CLOCK[i - 1];
    if (n <= n1) {
      const u = (n - n0) / (n1 - n0);
      return [e0 + (e1 - e0) * u, a0 + (a1 - a0) * u];
    }
  }
  return [CLOCK[CLOCK.length - 1][1], CLOCK[CLOCK.length - 1][2]];
}
function compass(elevDeg: number, azDeg: number, out: Vector3): Vector3 {
  const e = MathUtils.degToRad(elevDeg), a = MathUtils.degToRad(azDeg);
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

/** The air by year (default; CityConfig.sky.air): an industrial city's coal smoke, 1960s smog, cleaner air since. */
export function industrialAir(y: number): CityAir {
  const haze = 0.62 + 0.28 * ramp(1870, 1915, y) + 0.7 * bump(1948, 1960, 1972, 1990, y) - 0.15 * ramp(1985, 2015, y);
  const smog = 0.14 * bump(1885, 1915, 1940, 1955, y) + 0.6 * bump(1950, 1961, 1971, 1988, y);
  const lightPol = MathUtils.clamp(0.03 + 0.22 * ramp(1885, 1935, y) + 0.75 * ramp(1950, 1990, y), 0, 1);
  return { haze, smog, lightPol };
}
export { bump as airBump, ramp as airRamp };
const GLOW = new Color().setRGB(0.05, 0.04, 0.036); // linear: sodium and LED light on the haze

export function atmosphere(): CityLayer {
  let ctx: CityContext;
  let CLOCK = DEFAULT_CLOCK;
  let era: (y: number) => CityAir = industrialAir;
  const SMOG = new Color(0x8a7656);
  const DAY_SKY = new Color(0xb9d0ee);
  const GOLD_SKY = new Color(0xe0b9a0);
  const NIGHT_SKY = new Color(0x34466e);
  const DAY_GROUND = new Color(0x6d6254);
  const NIGHT_GROUND = new Color(0x101218);
  const CITY_GROUND = new Color(0x4a3422);
  const MOON_LIGHT = new Color(0x9db4e6);
  const FOG_TINT = new Color(0xffffff);
  let sky: ReturnType<typeof makeSky>;
  let hills: Mountains;
  let clouds: Clouds | null = null;
  let post: Post | null = null;
  let year = 2024;
  const params: SkyParams = { sun: new Vector3(), turbidity: 2.5, rayleigh: 1.2, mie: 0.005, mieG: 0.8, scale: 0.5 };
  const moon = new Vector3();
  const lightDir = new Vector3();
  const fogCol = new Color();
  const tmp = new Color();
  const ext = new Color();
  const hit = new Vector3();
  const fwd = new Vector3();

  function frame(t: number): void {
    const n = ctx.night();
    const [elev, az] = clock(CLOCK, n);
    const sun = compass(elev, az, params.sun);
    const air = era(year);
    const nb = smooth(n, 0.5, 0.85);

    const low = smooth(elev, 22, 3) * smooth(elev, -4, 1);
    params.turbidity = 2.2 + 2.2 * (air.haze - 0.62) + 4 * air.smog + 4 * low;
    params.rayleigh = 1.7 - 0.5 * air.smog;
    params.mie = 0.005 + 0.004 * air.smog;
    params.scale = 0.46;

    // The fog is the sky at the horizon, browned by smog, then night's own horizon.
    horizonColour(params, 0.035, fogCol).multiplyScalar(1 - 0.92 * nb);
    const warm = low * (1 - nb);
    fogCol.r *= 1 + 0.3 * warm * 0.8;
    fogCol.g *= 1 - 0.03 * warm * 0.8;
    fogCol.b *= 1 - 0.28 * warm * 0.8;
    const lum = fogCol.r * 0.3 + fogCol.g * 0.55 + fogCol.b * 0.15;
    fogCol.lerp(tmp.copy(SMOG).multiplyScalar(lum * 1.6), air.smog * 0.85);
    const u = sky.mat.uniforms;
    const nh = u.uNightHorizon.value as Color;
    fogCol.r += (nh.r + GLOW.r * air.lightPol) * nb;
    fogCol.g += (nh.g + GLOW.g * air.lightPol) * nb;
    fogCol.b += (nh.b + GLOW.b * air.lightPol) * nb;
    fogCol.multiply(FOG_TINT);
    const fog = ctx.scene.fog as Fog;
    fog.color.copy(fogCol);
    if (ctx.scene.background instanceof Color) ctx.scene.background.copy(fogCol);

    u.uSun.value.copy(sun);
    u.uTurb.value = params.turbidity;
    u.uRay.value = params.rayleigh;
    u.uMie.value = params.mie;
    u.uScale.value = params.scale;
    (u.uFog.value as Color).copy(fogCol);
    u.uBand.value = 0.05 + 0.07 * air.haze + 0.06 * air.smog;
    u.uNight.value = nb;
    u.uWarm.value = warm;
    u.uLightPol.value = air.lightPol;
    (u.uGlow.value as Color).copy(GLOW);
    u.uMoon.value.copy(moon);
    u.uTime.value = t;
    u.uCloud.value = 0.3 + 0.08 * air.smog;

    // The sun through the air: reddened by the path it takes, gone below the horizon; the moon by night.
    const e = Math.max(elev, -1);
    const mass = 1 / (Math.sin(MathUtils.degToRad(Math.max(e, 0))) + 0.15 * Math.pow(Math.max(e, 0) + 3.885, -1.253));
    const tk = 1 + 0.5 * (air.haze - 0.62) + air.smog;
    ext.setRGB(Math.exp(-0.035 * tk * (mass - 1)), Math.exp(-0.075 * tk * (mass - 1)), Math.exp(-0.17 * tk * (mass - 1)));
    const sunI = 3.1 * smooth(elev, -1, 9) * (1 - 0.18 * air.smog);
    const moonI = 0.45 * smooth(elev, -1, -7);
    if (sunI >= moonI) {
      lightDir.copy(sun);
      ctx.sun.color.copy(ext);
      ctx.sun.intensity = sunI;
    } else {
      lightDir.copy(moon);
      ctx.sun.color.copy(MOON_LIGHT);
      ctx.sun.intensity = moonI;
    }
    const tg = ctx.sun.target.position;
    const len = Math.max(400, ctx.sun.position.distanceTo(tg));
    ctx.sun.position.copy(tg).addScaledVector(lightDir, len);

    const day = smooth(elev, -7, 12);
    const gold = smooth(elev, 26, 6) * smooth(elev, -5, 2);
    ctx.sky.color.copy(NIGHT_SKY).lerp(DAY_SKY, day).lerp(GOLD_SKY, gold * 0.6).lerp(tmp.copy(SMOG).multiplyScalar(1.4), air.smog * 0.35 * day);
    ctx.sky.groundColor.copy(NIGHT_GROUND).lerp(CITY_GROUND, air.lightPol * 0.6).lerp(DAY_GROUND, day);
    ctx.sky.intensity = 0.3 + 0.8 * day;

    // Fog by distance to what the camera looks at, thicker in hazier years.
    const cam = ctx.camera;
    cam.getWorldDirection(fwd);
    let d = cam.position.y * 3 + 500;
    if (fwd.y < -0.01) d = Math.min(d, hit.copy(fwd).multiplyScalar(-cam.position.y / fwd.y).length());
    d = Math.max(d, cam.position.y, 30);
    const hz = air.haze + 0.5 * air.smog;
    fog.near = (d * 0.5) / Math.sqrt(hz);
    fog.far = (d * 1.3 + 9500) / hz;
    hills.uniforms.uAirLen.value = 10000 / Math.pow(hz, 1.6);

    sky.mesh.position.copy(cam.position);
    if (clouds) clouds.update(t, cam, sun, ctx.sun.color, ctx.sun.intensity * (1 - nb), ctx.sky.color, ctx.sky.intensity, fogCol, nb, air.lightPol);
    post?.setNight(nb);
  }

  return {
    id: 'atmosphere',
    init(c: CityContext) {
      ctx = c;
      const k = c.city.sky ?? {};
      CLOCK = k.clock ?? DEFAULT_CLOCK;
      era = k.air ?? industrialAir;
      const [me, ma] = k.moon ?? [34, 140];
      compass(me, ma, moon);
      if (k.smog != null) SMOG.setHex(k.smog);
      if (k.daySky != null) DAY_SKY.setHex(k.daySky);
      if (k.goldSky != null) GOLD_SKY.setHex(k.goldSky);
      if (k.nightSky != null) NIGHT_SKY.setHex(k.nightSky);
      if (k.dayGround != null) DAY_GROUND.setHex(k.dayGround);
      if (k.nightGround != null) NIGHT_GROUND.setHex(k.nightGround);
      if (k.cityGround != null) CITY_GROUND.setHex(k.cityGround);
      if (k.moonLight != null) MOON_LIGHT.setHex(k.moonLight);
      if (k.fogTint != null) FOG_TINT.setHex(k.fogTint);
      if (!(c.scene.fog instanceof Fog)) c.scene.fog = new Fog(0xa9c4e0, 6000, 26000);
      sky = makeSky();
      c.root.add(sky.mesh);
      // Another layer may shade the fog as the frame is drawn (smoke over the city): the sky follows it.
      sky.mesh.onBeforeRender = () => {
        const f = c.scene.fog;
        if (!f) return;
        const lum = (k: Color) => k.r * 0.3 + k.g * 0.55 + k.b * 0.15 + 1e-5;
        sky.mat.uniforms.uDim.value = Math.min(1, lum(f.color) / lum(fogCol));
        (sky.mat.uniforms.uFog.value as Color).copy(f.color);
      };
      hills = makeMountains(c.lite, c.city);
      for (const m of hills.meshes) c.root.add(m);
      clouds = makeClouds(c.lite);
      c.root.add(clouds.mesh);
      post = makePost(c.renderer, c.scene, c.camera, c.lite);
      c.setRender((r, s, cam) => post!.render(r, s, cam));
      year = c.year();
      if (!Number.isFinite(year)) year = 2024;
      frame(0);
    },
    setYear(y: number) {
      year = y;
    },
    update(t: number) {
      frame(t);
    },
    dispose() {
      ctx.setRender(null);
      post?.dispose();
    },
  };
}
