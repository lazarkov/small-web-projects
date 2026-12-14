import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { tokyoLayers } from './layers';
import { TOKYO_FABRIC } from './fabric-style';
import { RESERVED as RESERVED_OLD } from './landmarks-old';
import { RESERVED as RESERVED_MODERN } from './landmarks-modern';
import { AREA_FALLBACK, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { TOKYO_LAND } from './land';
import { TOKYO_LABELS } from './labels';
import { TOKYO_SKY } from './sky';
import { FUJI, TOKYO_TERRAIN_EXTENT, tokyoTerrain } from './terrain';
import { tokyoFallbackTowers } from './towers';
import { TOKYO_TRANSPORT } from './transport';

/**
 * Tokyo: Edo's castle town to the megacity. The frame's origin is the
 * Imperial Palace (Edo Castle's keep site); the map runs from the Tama hills
 * to Tokyo Bay.
 */
export const TOKYO_CITY: CityConfig = {
  id: 'tokyo',
  name: (year) => (year < 1868.7 ? t('Edo') : t('Tokyo')),
  origin: [139.7528, 35.6852],
  bounds: [139.45, 35.45, 140.1, 35.85],
  layers: tokyoLayers,
  eras: [
    { id: 'muromachi', from: 1457, to: 1573, title: t('Sengoku period'), detail: t('Edo is a castle and a fishing village') },
    { id: 'azuchi', from: 1573, to: 1603, title: t('Azuchi–Momoyama period'), detail: t('Tokugawa Ieyasu takes Edo, 1590') },
    { id: 'edo', from: 1603, to: 1868, title: t('Edo period'), detail: t('The shōguns’ capital: a million people by 1720') },
    { id: 'meiji', from: 1868, to: 1912, title: t('Meiji era'), detail: t('Edo becomes Tokyo, the emperor’s capital') },
    { id: 'taisho', from: 1912, to: 1926, title: t('Taishō era'), detail: t('Department stores, trams - and the 1923 earthquake') },
    { id: 'showa', from: 1926, to: 1989, title: t('Shōwa era'), detail: t('War, ruin, recovery and the economic miracle') },
    { id: 'heisei', from: 1989, to: 2019, title: t('Heisei era'), detail: t('The bubble, the lost decades, the tallest tower') },
    { id: 'reiwa', from: 2019, to: null, title: t('Reiwa era'), detail: t('The 2020 Games, held in 2021') },
  ],
  reserved: () => [...RESERVED_OLD, ...RESERVED_MODERN],
  // The districts meet as they always have (plain cells, a gap along their edges): Tokyo's look is kept.
  fabric: { ...TOKYO_FABRIC, edges: 'gap' },
  // The engine layers' hooks: the land and the bay, the mountains on the horizon, the towers until towers.json, the air, the railways, ships and planes, the names.
  land: TOKYO_LAND,
  terrain: tokyoTerrain,
  terrainExtent: TOKYO_TERRAIN_EXTENT,
  peaks: [FUJI],
  towers: { fallback: tokyoFallbackTowers, maxHeight: 400 },
  sky: TOKYO_SKY,
  // Trains, traffic and ships keep to the left.
  transport: { ...TOKYO_TRANSPORT, drive: 'left' },
  labels: TOKYO_LABELS,
  panel: {
    first: 1457,
    last: 2025,
    note: t('Edo, then Tokyo City, then the Metropolis: the city as it was at the time. Figures before 1870 and areas are estimates.'),
    keyLabel: t('an era of Tokyo’s history'),
    how: [
      t(`<p class="hint">Drag the slider from 1457 to today and the city grows with it: Edo Castle and its moats, the castle town of the shōguns, the Meiji capital and its railways, the city rebuilt after the 1923 earthquake and again after 1945, the expressways and skyscrapers. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of Edo and Tokyo (Edo-zu, Meiji survey maps, post-war maps); land reclamation dates from the Tokyo Metropolitan Government’s port histories') },
      { label: t('Population'), cite: t('Estimates for Edo (townspeople counts plus samurai), Tokyo City and Tokyo Metropolis census figures, rounded') },
      imagesSource(),
    ],
    caveats: t(
      'The city before 1900 is a reconstruction from period maps; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Disasters and war are shown as their aftermath - burned ground and rebuilding - not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 1960,
    notBuilding: /tokyo tower|skytree|東京タワー|スカイツリー/i,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
  },
};
