import { Color } from 'three';

import type { CityLayer } from '../../city/types';
import { smooth } from '../../city/layers/modern-kit';
import { landmarksLayer, type LandmarkPart } from '../../city/layers/landmarks';
import { RESERVED_MODERN } from './sites';
import { skytree, tokyoTower } from './modern-towers';
import { budokan, diet, rokumeikan, ryounkaku, tokyoStation, wako } from './modern-early';
import { bigSight, fujiTv, stadiums, tmg, yoyogi } from './modern-late';
import { rainbowBridge } from './modern-bridge';

/**
 * Modern Tokyo's landmarks, modelled at their true places and sizes: Tokyo
 * Station's red-brick Marunouchi building (1914; its domes burned in 1945,
 * restored in 2012), the Ginza Wakō clock tower, the National Diet, the
 * Asakusa Ryōunkaku (1890-1923) and the Rokumeikan, Tokyo Tower, the 1964
 * Olympic halls at Yoyogi and the Budokan, the Metropolitan Government's twin
 * towers, Fuji TV and Big Sight on the bay, the Rainbow Bridge, the Skytree
 * and the National Stadiums of 1958 and 2019.
 *
 * Built by the generic landmarks layer (src/city/layers/landmarks.ts): each
 * part rises through its construction years with cranes on top, falls when
 * it is destroyed or demolished, and lights up at night.
 * Moment 'skytree-2012': the Skytree's first light-up.
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export const RESERVED: [number, number, number, number, number | null][] = RESERVED_MODERN;

const IKI = new Color(0x7cc4ff), MIYABI = new Color(0xb37cff);

/** The Skytree's first light-up: a white sweep climbs the tower, then it glows Iki blue and Miyabi purple by turns. */
function lightUp(p: LandmarkPart, e: number, night: number): boolean {
  const sw = p.mats.sweep;
  const level = Math.max(0.85, night);
  if (e < 6) {
    const u = smooth(e / 6);
    if (sw) {
      sw.uSweep.value = -20 + 680 * u;
      sw.uSweepK.value = 3.2;
      sw.uSweepCol.value.set(0xffffff);
    }
    for (const [m, , k] of p.mats.glow) m.emissive.copy(IKI).multiplyScalar(k * level * 1.2);
    return true;
  }
  if (e < 20) {
    if (sw) {
      sw.uSweep.value = 1e5;
      sw.uSweepK.value = 0;
    }
    const phase = Math.floor((e - 6) / 2.2) % 2;
    const pulse = 0.85 + 0.35 * Math.sin((e - 6) * 6);
    const c = phase ? MIYABI : IKI;
    for (const [m, , k] of p.mats.glow) m.emissive.copy(c).multiplyScalar(k * level * 1.3 * pulse);
    for (const l of p.mats.lamps) l.color.setScalar(2.4 + Math.sin(e * 9) * 0.6);
    return true;
  }
  if (sw) {
    sw.uSweep.value = 1e5;
    sw.uSweepK.value = 0;
  }
  return false;
}

export function landmarksModern(): CityLayer {
  return landmarksLayer({
    id: 'landmarks-modern',
    models: (lite, frame) => [
      tokyoStation(lite, frame),
      wako(lite),
      diet(lite),
      ryounkaku(lite),
      rokumeikan(lite),
      tokyoTower(lite),
      yoyogi(lite, frame),
      budokan(lite),
      tmg(lite, frame),
      fujiTv(lite, frame),
      rainbowBridge(lite, frame),
      bigSight(lite, frame),
      skytree(lite, frame),
      stadiums(lite),
    ],
    moments: { 'skytree-2012': { site: 'skytree', tag: 'skytree', play: lightUp } },
  });
}
