import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { shanghaiLayers } from './layers';
import { SHANGHAI_FABRIC } from './fabric-style';
import { SHANGHAI_LABELS } from './labels';
import { AREA_FALLBACK, NOT_BUILDING, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { RESERVED_MODERN, RESERVED_OLD } from './sites';
import { SHANGHAI_SKY, SHANGHAI_WATER } from './sky';
import { SHANGHAI_TRANSPORT } from './transport';

/**
 * Shanghai: from the county town on the Huangpu (1291) to the megacity. The
 * frame's origin is between the Old City and the Bund; the map runs from
 * Songjiang and Hongqiao to Pudong Airport and the Yangtze, and from
 * Minhang to Wusong. The delta is flat: no ground or distant terrain.
 *
 * Wired from the city's own files: the fabric (fabric-style.ts), the old and
 * modern landmarks (landmarks-old.ts, landmarks-modern*.ts, sites.ts), the
 * moments (moments.ts), the transport hooks (transport.ts), the air and
 * water (sky.ts), the names (labels.ts) and the panel's facts
 * (panel-data.ts). Data in public/data/shanghai/ (scripts/build-city-geo.mjs
 * shanghai, scripts/build-city-history.mjs shanghai).
 */
export const SHANGHAI_CITY: CityConfig = {
  id: 'shanghai',
  name: () => t('Shanghai'),
  origin: [121.49, 31.2304],
  bounds: [121.17, 30.96, 121.95, 31.5],
  layers: shanghaiLayers,
  eras: [
    { id: 'county', from: 1291, to: 1843, title: t('The county town'), detail: t('A market town on the Huangpu: the wall against the pirates, Yu Garden, the City God Temple, the junks of the coast trade') },
    { id: 'treaty', from: 1843, to: 1937, title: t('The treaty port'), detail: t('The British and French concessions, the International Settlement, the banks of the Bund, the shikumen lanes, the mills') },
    { id: 'war', from: 1937, to: 1949, title: t('War and civil war'), detail: t('The Battle of Shanghai, the occupation, the refugees of Hongkou, the Communist victory') },
    { id: 'prc', from: 1949, to: 1990, title: t('The People’s Republic'), detail: t('An industrial city: the workers’ new villages, the Exhibition Centre, the Cultural Revolution') },
    { id: 'pudong', from: 1990, to: null, title: t('Pudong and the megacity'), detail: t('The towers of Lujiazui, the bridges and the Metro, the Expo, the Shanghai Tower') },
  ],
  reserved: () => [...RESERVED_OLD, ...RESERVED_MODERN],
  fabric: SHANGHAI_FABRIC,
  land: {
    planted: [
      [/people.s park/i, 1952], [/century park/i, 2000], [/zhongshan park/i, 1914], [/fuxing park/i, 1909], [/lu xun park/i, 1905],
      [/gongqing/i, 1986], [/binjiang/i, 2007], [/huangpu park/i, 1868], [/expo park/i, 2010], [/houtan/i, 2010], [/yanzhong/i, 2000],
      [/xujiahui park/i, 2000], [/changfeng/i, 1959], [/lujiazui central/i, 1997], [/jing.an park/i, 1955], [/daning/i, 2002],
      [/heping park/i, 1959], [/yangpu park/i, 1958], [/zhabei park/i, 1946], [/botanical/i, 1974],
    ],
  },
  water: SHANGHAI_WATER,
  sky: SHANGHAI_SKY,
  // The cap keeps a mis-tagged mast out; the Shanghai Tower (632 m) is modelled as a landmark.
  towers: { maxHeight: 640 },
  // Trains, traffic and ships keep to the right.
  transport: { ...SHANGHAI_TRANSPORT, drive: 'right' },
  labels: SHANGHAI_LABELS,
  panel: {
    first: 1291,
    last: 2025,
    note: t('The walled town and its suburbs, then the city with its foreign settlements, then the municipality (enlarged in 1958): the city as it was at the time. Early figures and areas are estimates.'),
    keyLabel: t('an era of Shanghai’s history'),
    how: [
      t(`<p class="hint">Drag the slider from 1291 to today and the city grows with it: the walled county town on the Huangpu, the treaty port and the banks of the Bund, the shikumen lanes, war and revolution, the workers’ villages, and the towers of Lujiazui rising on the farmland of Pudong. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of Shanghai (the county gazetteers’ plans, the settlements’ maps of 1855-1937) and the city’s statistics') },
      { label: t('Population'), cite: t('Historians’ estimates before 1850, then the settlements’ and the city’s censuses, then the municipality’s statistics; rounded') },
      imagesSource(),
    ],
    caveats: t('The early city is a reconstruction; its extent, areas and population figures are approximate. Ordinary buildings are representative, not individual houses. War is shown as smoke, light and its aftermath, not as harm to people.'),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 2100,
    notBuilding: NOT_BUILDING,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
  },
};
