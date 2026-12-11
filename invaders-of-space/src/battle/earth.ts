import {
  AdditiveBlending,
  BackSide,
  DataTexture,
  Group,
  Mesh,
  NoColorSpace,
  RGBAFormat,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  type Vector3,
} from 'three';

import { ATMOSPHERE_FRAGMENT, ATMOSPHERE_VERTEX, CLOUDS_FRAGMENT, EARTH_FRAGMENT, EARTH_VERTEX } from './earth-shaders';

/**
 * Earth as the power-globe history timelines draw it (the WW2 timeline's
 * globe): the day and night maps, relief and shiny oceans from the
 * bump-roughness-clouds map, drifting clouds with their shadows, and a
 * scattering atmosphere at the limb. Set to today: full electric night
 * lights, no aged tint, no power-ranking overlay.
 */

/** Seconds for the clouds to drift once round the world. */
const CLOUD_TURN_S = 2400;

const loader = new TextureLoader();
function load(url: string, srgb: boolean): Texture {
  const t = loader.load(url);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 8;
  return t;
}

let maps: { day: Texture; night: Texture; brc: Texture; none: DataTexture } | null = null;

export interface GlobeEarth {
  group: Group;
  update(dt: number): void;
}

/** `sun`: a unit vector toward the Sun in world space, shared and kept current by the caller. */
export function globeEarth(radius: number, sun: Vector3): GlobeEarth {
  maps ??= {
    day: load('textures/earth_day_4096.jpg', true),
    night: load('textures/earth_night_4096.jpg', true),
    brc: load('textures/earth_bump_roughness_clouds_4096.jpg', false),
    // No power tint: a single clear pixel.
    none: Object.assign(new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat), { needsUpdate: true }),
  };
  const sunU = { value: sun };
  const era = { value: 0 };
  const drift = { value: 0 };
  const sphere = new Mesh(
    new SphereGeometry(radius, 160, 100),
    new ShaderMaterial({
      uniforms: {
        uDay: { value: maps.day },
        uNight: { value: maps.night },
        uBrc: { value: maps.brc },
        uData: { value: maps.none },
        uSun: sunU,
        uNightLights: { value: 1 },
        uEra: era,
        uTexel: { value: new Vector2(1 / 4096, 1 / 2048) },
        uDrift: drift,
      },
      vertexShader: EARTH_VERTEX,
      fragmentShader: EARTH_FRAGMENT,
    })
  );
  const clouds = new Mesh(
    new SphereGeometry(radius * 1.006, 120, 80),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uBrc: { value: maps.brc }, uSun: sunU, uEra: era, uDrift: drift, uOpacity: { value: 0.8 } },
      vertexShader: EARTH_VERTEX,
      fragmentShader: CLOUDS_FRAGMENT,
    })
  );
  const air = new Mesh(
    new SphereGeometry(radius * 1.07, 96, 64),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: BackSide,
      uniforms: { uSun: sunU, uEra: era },
      vertexShader: ATMOSPHERE_VERTEX,
      fragmentShader: ATMOSPHERE_FRAGMENT,
    })
  );
  const group = new Group();
  group.add(sphere, clouds, air);
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      drift.value = (t / CLOUD_TURN_S) % 1;
    },
  };
}
