import { ENTRY } from '../map';
import type { Game } from './game';
import type { Poi } from './progress';
import { KIND } from './types';

/** Door type -> POI kind. Hotels and offices are staff-only and not worth a marker. */
const DOOR_KIND: Record<number, string> = {
  [ENTRY.konbini]: 'konbini', [ENTRY.shop]: 'shop', [ENTRY.department]: 'department', [ENTRY.cafe]: 'food',
  [ENTRY.restaurant]: 'food', [ENTRY.library]: 'library', [ENTRY.station]: 'station', [ENTRY.shrine]: 'shrine',
  [ENTRY.karaoke]: 'karaoke', [ENTRY.arcade]: 'arcade', [ENTRY.museum]: 'museum',
};

/** Named places in map.districts that are sights rather than neighbourhoods. */
const LANDMARKS = new Set([
  'SCRAMBLE CROSSING', 'SHIBUYA 109', 'MIYASHITA PARK', 'SHIBUYA HIKARIE', 'SHIBUYA STREAM', 'YOYOGI PARK', 'NHK HALL',
  'YOYOGI STADIUM', 'MEIJI JINGU', 'CAT STREET', 'OMOTESANDO',
]);

const ascii = (s: string) => /^[\x20-\x7e]+$/.test(s);

/**
 * Static points of interest from the map (shops, gun shops, stations, hospitals, koban, landmarks,
 * gang turfs…), with unlockLevel taken from g.progress.doorUnlockLevel for doors.
 * Owned by the world-map agent. The progression agent adds mission POIs on top (Progress.refreshPois).
 */
export function buildPois(g: Game): Poi[] {
  const out: Poi[] = [];
  const pr = g.progress;
  for (const d of g.indoor.doors) {
    const kind = d.gun ? 'gunshop' : DOOR_KIND[d.type];
    if (!kind) continue;
    out.push({ id: `door:${d.b}`, kind, name: d.name, x: d.x, z: d.z, unlockLevel: pr.doorUnlockLevel(d.type, d.gun), building: d.b });
  }
  const near = (x: number, z: number, kind: string, r: number) =>
    out.some((p) => p.kind === kind && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r);
  g.map.pois.forEach((p, i) => {
    let kind = '', name = '';
    if (p.kind === 'hospital' || p.kind === 'clinic') { kind = 'hospital'; name = p.kind === 'clinic' ? 'CLINIC' : 'HOSPITAL'; }
    else if (p.kind === 'police') { kind = 'police'; name = 'KOBAN'; }
    else if (p.kind === 'station') { kind = 'station'; name = 'STATION'; }
    else return;
    if (p.name && ascii(p.name)) name = p.name.toUpperCase();
    if (kind === 'station') { if (near(p.x, p.z, 'station', 90)) return; name = name.endsWith('STATION') ? name : `${name} STATION`; }
    if (near(p.x, p.z, kind, 12)) return; // the same place mapped twice
    out.push({ id: `map:${i}`, kind, name, x: p.x, z: p.z, unlockLevel: 1, building: -1 });
  });
  for (const d of g.map.districts) {
    if (!LANDMARKS.has(d.name)) continue;
    out.push({ id: `lm:${d.name}`, kind: 'landmark', name: d.name, x: d.x, z: d.z, unlockLevel: 1, building: -1 });
  }
  g.turfs.forEach((t, i) => {
    const yak = t.kind === KIND.yakuza;
    out.push({
      id: `gang:${i}`, kind: 'gang', name: yak ? 'YAKUZA TURF' : 'BOSOZOKU TURF', x: t.x, z: t.z, unlockLevel: 1, building: -1,
    });
  });
  return out;
}
