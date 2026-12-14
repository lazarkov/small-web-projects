import { t } from '../../i18n';
import type { CityConfig, CityLand } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { newYorkLayers } from './layers';
import { fabricStyle, NY_FABRIC_RESERVED } from './fabric-style';
import { RESERVED_EARLY } from './landmarks-early';
import { RESERVED_MODERN } from './landmarks-modern';
import { transportConfig } from './transport';
import { AREA_FALLBACK, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { NY_HILLS, NY_TERRAIN_EXTENT, nyGround, nyTerrain } from './terrain';
import { NY_SKY, NY_WATER } from './sky';
import { NY_LABELS } from './labels';

/**
 * New York: from the Lenape island of Manahatta and Dutch New Amsterdam to
 * the five boroughs. The frame's origin is the Battery (Fort Amsterdam's
 * site at the tip of Manhattan); the map runs from the Watchung Mountains
 * beyond Newark to the Queens-Nassau line, and from Raritan Bay to Yonkers.
 */

/** The land layer: Manhattan drawn finely from the Battery to Inwood with Brooklyn's waterfront; the parks planted in the city's time. */
const NY_LAND: CityLand = {
  // Metres from the origin, x east, z south: Jersey City to Long Island City and Bushwick, Red Hook to Inwood.
  detail: [-8500, -19500, 10500, 5000],
  // Manhattan's landfill came in strips a block or two wide: roughen their outlines only slightly, or the Dutch town's shore floods.
  coastRoughen: 50,
  planted: [
    [/^bowling green/i, 1733],
    [/^washington square/i, 1827],
    [/^gramercy park/i, 1831],
    [/^tompkins square/i, 1834],
    [/^stuyvesant square/i, 1836],
    [/^union square/i, 1839],
    [/^madison square park/i, 1847],
    [/^fort greene park/i, 1847],
    [/^bryant park/i, 1847],
    [/^central park/i, 1858],
    [/^prospect park/i, 1867],
    [/^riverside park$/i, 1875],
    [/^morningside park/i, 1883],
    [/^(pelham bay|van cortlandt|bronx|crotona|claremont) park/i, 1888],
    [/^carl schurz/i, 1891],
    [/^columbus park/i, 1897],
    [/^(hamilton fish|seward) park/i, 1900],
    [/^highland park/i, 1903],
    [/^(kissena|corlears hook) park/i, 1904],
    [/^mccarren park/i, 1906],
    [/^astoria park/i, 1913],
    [/^cunningham park/i, 1928],
    [/^(marine park|sara d\. roosevelt park)/i, 1934],
    [/^fort tryon park/i, 1935],
    [/^randalls island/i, 1936],
    [/^jacob riis/i, 1937],
    [/^(flushing meadows|john v\. lindsay east river)/i, 1939],
    [/^(paley|zuccotti) park/i, 1967],
    [/^greenacre park/i, 1971],
    [/^liberty state park/i, 1976],
    [/^nelson a\. rockefeller park/i, 1992],
    [/^robert f\. wagner/i, 1996],
    [/^(hudson river park|gantry plaza)/i, 1998],
    [/^riverside park south/i, 2001],
    [/^teardrop park/i, 2004],
    [/^the high line/i, 2009],
    [/^brooklyn bridge park/i, 2010],
    [/^governors island/i, 2012],
    [/^(hunter’s point south|bush terminal park)/i, 2013],
    [/^domino park/i, 2018],
    [/^bella abzug park/i, 2019],
  ],
};

/** The city's name at the time: Manahatta, New Amsterdam, New York - and New Orange for the Dutch year of 1673-74. */
function name(year: number): string {
  if (year < 1625) return t('Manahatta');
  if (year < 1664.68) return t('New Amsterdam');
  if (year >= 1673.6 && year < 1674.86) return t('New Orange');
  return t('New York');
}

export const NEW_YORK_CITY: CityConfig = {
  id: 'new-york',
  name,
  origin: [-74.011, 40.706],
  bounds: [-74.37, 40.44, -73.65, 40.98],
  layers: newYorkLayers,
  eras: [
    { id: 'lenape', from: 1609, to: 1624, title: t('Manahatta'), detail: t('The Lenape’s island; Henry Hudson sails in, 1609') },
    { id: 'dutch', from: 1624, to: 1664, title: t('New Amsterdam'), detail: t('A Dutch trading town at the tip of Manhattan') },
    { id: 'british', from: 1664, to: 1783, title: t('British New York'), detail: t('A colonial port, taken by the English in 1664') },
    { id: 'republic', from: 1783, to: 1825, title: t('The early republic'), detail: t('The first capital, and the grid laid out in 1811') },
    { id: 'port', from: 1825, to: 1898, title: t('The Empire City'), detail: t('The Erie Canal, immigration, Central Park, the Brooklyn Bridge') },
    { id: 'greater', from: 1898, to: 1945, title: t('Greater New York'), detail: t('Five boroughs, the subway and the race for the sky') },
    { id: 'postwar', from: 1945, to: 2001, title: t('The world city'), detail: t('The United Nations, the World Trade Center, the 1970s crisis') },
    { id: 'today', from: 2001, to: null, title: t('The 21st-century city'), detail: t('After September 11: the rebuilding, the High Line, the supertalls') },
  ],
  reserved: () => [...RESERVED_EARLY, ...RESERVED_MODERN, ...NY_FABRIC_RESERVED],
  fabric: fabricStyle,
  // The engine layers' hooks: the land and the hills, the mountains on the horizon, the air and the harbour, the railways, ships and planes, the names.
  land: NY_LAND,
  // The Palisades, Washington Heights, the moraine, Todt Hill (terrain.ts). `?flat` turns them off.
  ground: NY_HILLS ? nyGround : undefined,
  terrain: nyTerrain,
  terrainExtent: NY_TERRAIN_EXTENT,
  water: NY_WATER,
  sky: NY_SKY,
  // Trains, traffic and ships keep to the right.
  transport: { ...transportConfig, drive: 'right' },
  labels: NY_LABELS,
  panel: {
    first: 1609,
    last: 2025,
    note: t('New Amsterdam, then the City of New York - Manhattan until 1898, then the five boroughs: the city as it was at the time. Figures before 1790 and areas are estimates.'),
    keyLabel: t('an era of New York’s history'),
    how: [
      t(`<p class="hint">Drag the slider from 1609 to today and the city grows with it: the Lenape’s island, Fort Amsterdam and the Dutch town at the tip of Manhattan, the colonial port and its landfill, the grid of 1811 filling the island, the brownstones and tenements, the bridges, the els and the subway, the skyscrapers and the towers of today. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      {
        label: t('The city’s extent and its shoreline over time'),
        cite: t('Traced approximately from historical maps of New York (the Castello Plan of 1660, the Ratzer map of 1767, the Commissioners’ Plan of 1811, 19th- and 20th-century survey maps) and histories of Manhattan’s landfill'),
      },
      { label: t('Population'), cite: t('Estimates for New Amsterdam and the colonial town; United States census figures from 1790 (Manhattan until 1890, the five boroughs from 1898), rounded') },
      imagesSource(),
    ],
    caveats: t(
      'The city before 1900 is a reconstruction from period maps; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Fires, storms and the attacks of 11 September 2001 are shown through their aftermath and memorials - smoke, darkness, the skyline before and after, the Tribute in Light - not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    // The list alone: towers.json lacks the buildings since demolished, and caps heights below the supertalls.
    buildingsFromFile: 9999,
    notBuilding: /statue of liberty|bridge|unisphere|parachute jump|vessel/i,
    // extent.json covers the whole map (Newark, Hudson County, Westchester, Nassau): the area of the city itself, to go with its population.
    areaFromExtent: false,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
  },
};
