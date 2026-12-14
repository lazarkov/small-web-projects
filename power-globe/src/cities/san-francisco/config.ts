import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { sanFranciscoLayers } from './layers';
import { fabricStyle } from './fabric-style';
import { RESERVED_EARLY } from './landmarks-early';
import { RESERVED_MODERN } from './landmarks-modern';
import { AREA_FALLBACK, NOT_BUILDING, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { SF_LABELS } from './labels';
import { SF_SKY, SF_WATER } from './sky';
import { SF_HILLS, SF_TERRAIN_EXTENT, sfGround, sfTerrain } from './terrain';
import { transportConfig } from './transport';

/**
 * San Francisco: from the Spanish presidio and Mission Dolores among the
 * Yelamu Ohlone to the city of today. The frame's origin is the Civic
 * Center by Market Street; the map runs from the Pacific to the Oakland
 * hills' crest and from Millbrae and SFO to San Rafael and Richmond - the
 * city, the bay with its islands and bridges, southern Marin with Mount
 * Tamalpais, and the East Bay shore.
 *
 * Wired by contract name from the city's own files: fabricStyle
 * (fabric-style.ts), landmarksEarly (landmarks-early.ts), landmarksModern
 * (landmarks-modern.ts), transportConfig (transport.ts) and transportExtra
 * (transport-extra.ts), moments (moments.ts) - see layers.ts; the ground
 * and the horizon (terrain.ts), the air, the water (sky.ts) and the fog
 * bank (fog.ts), the names (labels.ts), the panel's facts (panel-data.ts).
 * The land layer runs on land.json, reclaim.json (the Gold Rush cove and
 * the bay fills) and extent.json.
 */
export const SAN_FRANCISCO_CITY: CityConfig = {
  id: 'san-francisco',
  // The Presidio and the Mission of San Francisco (1776); Yerba Buena, the cove's trading village (from 1835), until the alcalde's order of 30 January 1847 named the town for the bay.
  name: (year) => (year >= 1835 && year < 1847.08 ? t('Yerba Buena') : t('San Francisco')),
  origin: [-122.4194, 37.7793],
  bounds: [-122.62, 37.56, -122.12, 38],
  layers: sanFranciscoLayers,
  eras: [
    { id: 'spanish', from: 1776, to: 1821, title: t('Spanish San Francisco'), detail: t('The Presidio by the Golden Gate and Mission Dolores, among the Yelamu Ohlone') },
    { id: 'mexican', from: 1821, to: 1848, title: t('Mexican Yerba Buena'), detail: t('A trading village on the cove; the Stars and Stripes in 1846, renamed San Francisco in 1847') },
    { id: 'gold', from: 1848, to: 1856, title: t('The Gold Rush'), detail: t('A forest of masts in the cove, the fires of 1849-51, the cove filled in') },
    { id: 'victorian', from: 1856, to: 1906, title: t('The Victorian city'), detail: t('Cable cars on the hills, rows of Victorians, the Palace Hotel, the Ferry Building') },
    { id: 'rebuilt', from: 1906, to: 1936, title: t('The earthquake and the rebuilt city'), detail: t('The 1906 earthquake and fire, the Panama-Pacific Exposition, City Hall, Coit Tower, Alcatraz') },
    { id: 'bridges', from: 1936, to: 1945, title: t('The bridges and the war'), detail: t('The Bay Bridge and the Golden Gate Bridge, Treasure Island, the wartime port, the UN Charter') },
    { id: 'postwar', from: 1945, to: 1989, title: t('Postwar San Francisco'), detail: t('The Beats, the freeway revolt, the Summer of Love, BART and the Transamerica Pyramid') },
    { id: 'today', from: 1989, to: null, title: t('San Francisco today'), detail: t('Loma Prieta, the reopened waterfront, the dot-com and AI booms, Salesforce Tower') },
  ],
  // The ground the landmarks hold: kept clear of the ordinary blocks.
  reserved: () => [...RESERVED_EARLY, ...RESERVED_MODERN],
  fabric: fabricStyle,
  // Twin Peaks, Mount Davidson, Nob, Russian and Telegraph Hills, the Headlands, Mount Tamalpais, the East Bay hills - in metres (terrain.ts). `?flat` turns them off.
  ground: SF_HILLS ? sfGround : undefined,
  // Mount Diablo, the Santa Cruz Mountains, Point Reyes and the Diablo Range on the horizon.
  terrain: sfTerrain,
  terrainExtent: SF_TERRAIN_EXTENT,
  // Parks planted on the dunes and hills within the city's history: their trees grow in from then.
  land: {
    planted: [
      [/golden gate park/i, 1871], [/buena vista park/i, 1867], [/alamo square/i, 1892], [/lafayette park/i, 1867],
      [/alta plaza/i, 1888], [/dolores park|mission dolores park/i, 1905], [/sutro heights/i, 1885],
      [/mount sutro|sutro forest/i, 1886], [/mount davidson/i, 1886], [/lincoln park/i, 1909], [/mclaren park/i, 1927],
      [/stern grove/i, 1931], [/presidio/i, 1883], [/sigmund stern/i, 1931], [/glen canyon/i, 1922],
      [/corona heights/i, 1941], [/bernal heights park/i, 1936], [/crissy field/i, 2001], [/yerba buena gardens/i, 1993],
      [/salesforce park/i, 2018], [/tilden/i, 1936], [/lake merritt/i, 1870], [/mission bay/i, 2005],
    ],
    // Before the parks the peninsula was dunes, grass and scrub (countryside.ts): park lawns and woods are painted only from Golden Gate Park's first planting (1871), fading in over the next twenty years; their trees keep the years above.
    lateGardens: { parks: /./, trees: /(?!)/, from: 1871 },
  },
  water: SF_WATER,
  sky: SF_SKY,
  // Salesforce Tower (326 m) is the city's tallest; the cap keeps a mis-tagged mast out (Sutro Tower, 298 m, is a mast and is modelled as a landmark).
  towers: { maxHeight: 335 },
  // Trains, traffic and ships keep to the right.
  transport: { ...transportConfig, drive: 'right' },
  labels: SF_LABELS,
  panel: {
    first: 1776,
    last: 2025,
    note: t('The presidio and the mission, Yerba Buena, then the city (1850) and the City and County of San Francisco (1856): the city as it was at the time. Figures before 1850 and areas are estimates.'),
    keyLabel: t('an era of San Francisco’s history'),
    how: [
      t(`<p class="hint">Drag the slider from 1776 to today and the city grows with it: the presidio and the mission among the dunes, the village on Yerba Buena Cove, the Gold Rush port and its landfill, the cable cars and Victorians on the hills, the earthquake and fire of 1906 and the rebuilt city, the great bridges, and the towers of today. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of San Francisco (the 1847 O’Farrell survey, the US Coast Survey charts of 1853-69, the Sanborn maps, the 1906 burned district) and of the Bay Area') },
      { label: t('Population'), cite: t('Mission and town records and estimates before 1850, then the US census for the city and county (from 1856); rounded') },
      { label: t('The ground'), cite: t('Heights of the hills and mountains around the bay from USGS topographic maps, rounded and smoothed') },
      imagesSource(),
    ],
    caveats: t(
      'The early city is a reconstruction from period maps and accounts; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Fires and earthquakes are shown as smoke, light and their aftermath, not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 1960,
    notBuilding: NOT_BUILDING,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
    // extent.json covers the whole shore in view (the East Bay, Marin, the Peninsula); the panel counts the city and county, as the population does.
    areaFromExtent: false,
  },
};
