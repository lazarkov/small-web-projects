import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { losAngelesLayers } from './layers';
import { fabricStyle } from './fabric-style';
import { RESERVED_EARLY } from './landmarks-early';
import { RESERVED_MODERN } from './landmarks-modern';
import { AREA_FALLBACK, NOT_BUILDING, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { LA_LABELS } from './labels';
import { LA_SKY, LA_WATER } from './sky';
import { BALDY, LA_HILLS, LA_TERRAIN_EXTENT, laGround, laTerrain } from './terrain';
import { transportConfig } from './transport';

/**
 * Los Angeles: from the Tongva village of Yaanga and the Spanish pueblo of
 * 1781 to the metropolis of today. The frame's origin is the Plaza (El
 * Pueblo); the map covers the basin, about 60 km each way: from Malibu's
 * edge and the San Fernando Valley to Pasadena and Whittier, and from the
 * San Gabriels' front down to the twin ports of Los Angeles and Long Beach
 * and the Palos Verdes peninsula.
 *
 * Wired by contract name from the city's own files: fabricStyle
 * (fabric-style.ts), landmarksEarly (landmarks-early.ts), landmarksModern
 * (landmarks-modern.ts), transportConfig (transport.ts) and transportExtra
 * (transport-extra.ts), moments (moments.ts) - see layers.ts; the ground
 * and the horizon (terrain.ts), the air and the water (sky.ts), the names
 * (labels.ts), the panel's facts (panel-data.ts). The land layer runs on
 * land.json, reclaim.json (the port's fills, the marinas and canals) and
 * extent.json.
 */
export const LOS_ANGELES_CITY: CityConfig = {
  id: 'los-angeles',
  // Yaanga, the Tongva village by the river; the pueblo founded on 4 September 1781; the City of Los Angeles incorporated on 4 April 1850.
  name: (year) => (year < 1781.67 ? t('Yaanga') : year < 1850.26 ? t('El Pueblo de Los Ángeles') : t('Los Angeles')),
  origin: [-118.239, 34.056],
  bounds: [-118.62, 33.72, -117.95, 34.3],
  layers: losAngelesLayers,
  eras: [
    { id: 'spanish', from: 1769, to: 1821, title: t('Spanish Los Angeles'), detail: t('Portolá at Yaanga (1769), the missions, the pueblo founded by forty-four settlers (1781)') },
    { id: 'mexican', from: 1821, to: 1848, title: t('Mexican Los Angeles'), detail: t('The ranchos, the Plaza Church, California’s largest town and its capital') },
    { id: 'cowtown', from: 1848, to: 1876, title: t('The American cow town'), detail: t('Statehood, the cattle boom and the great drought, the first railroad to San Pedro') },
    { id: 'boom', from: 1876, to: 1913, title: t('Railroads, oranges and oil'), detail: t('The Southern Pacific and the Santa Fe, the boom of the eighties, the oil field, the Red Cars, the port') },
    { id: 'hollywood', from: 1913, to: 1945, title: t('Water, Hollywood and the Games'), detail: t('The aqueduct, the studios, City Hall, the 1932 Olympics, Union Station, the war plants') },
    { id: 'freeway', from: 1945, to: 1990, title: t('The freeway metropolis'), detail: t('Freeways, suburbs and smog, the Dodgers, Watts, Bunker Hill’s towers, the 1984 Olympics') },
    { id: 'today', from: 1990, to: null, title: t('Los Angeles today'), detail: t('Metro rail, Northridge, the Getty and Disney Hall, the Wilshire Grand, the fires of 2025') },
  ],
  // The ground the landmarks hold: kept clear of the ordinary blocks.
  reserved: () => [...RESERVED_EARLY, ...RESERVED_MODERN],
  fabric: fabricStyle,
  // The Santa Monica Mountains and the Hollywood Hills, the San Gabriels' front, the Verdugos, the Baldwin and Palos Verdes Hills - in metres (terrain.ts). `?flat` turns them off.
  ground: LA_HILLS ? laGround : undefined,
  // The San Gabriels' high country and snowy Mount Baldy, the Santa Monicas on to Point Mugu, the Santa Ana Mountains, Catalina on the horizon.
  terrain: laTerrain,
  terrainExtent: LA_TERRAIN_EXTENT,
  peaks: [BALDY],
  land: {
    // Parks planted on dry ground within the city's history: their trees grow in from then.
    planted: [
      [/^griffith park$/i, 1896], [/elysian park/i, 1886], [/exposition park/i, 1913], [/macarthur park|westlake park/i, 1890],
      [/echo park/i, 1892], [/pershing square/i, 1866], [/lincoln park/i, 1881], [/hollenbeck park/i, 1892],
      [/hancock park/i, 1916], [/kenneth hahn/i, 1984], [/grand park/i, 2012], [/los angeles state historic park/i, 2006],
      [/rancho park|cheviot hills/i, 1940], [/palisades park/i, 1892],
      // The Plaza was the pueblo's bare square; its Moreton Bay figs were planted in the 1870s.
      [/^the plaza\b/i, 1871], [/el dorado/i, 1962], [/bixby park/i, 1895], [/recreation park/i, 1924], [/sepulveda basin|balboa/i, 1970],
    ],
    // San Pedro Bay before the harbour: the mudflats and the Wilmington lagoon, Rattlesnake (Terminal) Island's sandbar. Today's port land inside it that
    // reclaim.json does not list was made with its nearest dated fill (from the harbour works of 1899 on), or else by 1912.
    oldShore: {
      ring: [
        [-118.287, 33.722], [-118.284, 33.738], [-118.281, 33.752], [-118.278, 33.765], [-118.272, 33.773], [-118.255, 33.776], [-118.235, 33.781],
        [-118.218, 33.784], [-118.206, 33.778], [-118.199, 33.768], [-118.17, 33.763], [-118.14, 33.758], [-118.14, 33.722],
      ],
      floor: 1899,
      late: 1912,
    },
    // Single oaks, sycamores and palms, not clumps of woods: the parks here are wide and wild (Griffith Park's chaparral, the Sepulveda Basin).
    treeMax: 9,
    // The finer ground mesh west to the Getty's hilltop (21 km out): coarser cells there flatten the ridges under the hill landmarks, which then float.
    detail: [-23_000, -10_000, 10_000, 10_000],
    // The narrow wharves and slips of the port and the marinas, not a bay's broad fills.
    coastRoughen: 120,
  },
  water: LA_WATER,
  sky: LA_SKY,
  // The Wilshire Grand (335 m) is the tallest; the cap keeps mis-tagged masts out.
  towers: { maxHeight: 340 },
  // Trains, traffic and ships keep to the right.
  transport: { ...transportConfig, drive: 'right' },
  labels: LA_LABELS,
  panel: {
    first: 1781,
    last: 2025,
    note: t('The pueblo, then the City of Los Angeles (1850) within its limits of the day: the rest of the basin is drawn but not counted. Figures before 1850 and areas are estimates.'),
    keyLabel: t('an era of Los Angeles’s history'),
    how: [
      t(`<p class="hint">Drag the slider from 1769 to today and the city grows with it: the Tongva village and the Spanish pueblo by the river, the missions and the ranchos, the cow town round the Plaza, the railroads and the boom of the eighties, the oil derricks, the port, the Red Cars, Hollywood and City Hall, the freeways and the suburbs filling the basin, and the towers of downtown. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of Los Angeles (the 1849 Ord survey, the USGS and Sanborn maps, the annexation maps of the City of Los Angeles) and of the basin') },
      { label: t('Population'), cite: t('Spanish and Mexican padrones and estimates before 1850, then the US census for the City of Los Angeles; rounded') },
      { label: t('The ground'), cite: t('Heights of the mountains and hills around the basin from USGS topographic maps, rounded and smoothed') },
      imagesSource(),
    ],
    caveats: t(
      'The early city is a reconstruction from period maps and accounts; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. The basin floor is drawn level, and the hills stand on it at their height above it. Earthquakes, fires and unrest are shown as smoke, light and their aftermath, not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 1968,
    notBuilding: NOT_BUILDING,
    // The map's extent covers the whole basin, the population only the City of Los Angeles.
    areaFromExtent: false,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
  },
};
