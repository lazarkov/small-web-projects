import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { parisLayers } from './layers';
import { fabricStyle, PARIS_FABRIC_RESERVED } from './fabric-style';
import { RESERVED_EARLY } from './landmarks-early';
import { RESERVED_MODERN } from './landmarks-modern';
import { AREA_FALLBACK, NOT_BUILDING, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { PARIS_LABELS } from './labels';
import { PARIS_SKY, PARIS_WATER } from './sky';
import { parisGround } from './terrain';
import { transportConfig } from './transport';

/**
 * Paris: from the Parisii's island and Roman Lutetia to the city of today.
 * The frame's origin is Notre-Dame, on the Île de la Cité; the map runs
 * from Saint-Germain-en-Laye and Versailles to Marne-la-Vallée, and from
 * Évry to Charles-de-Gaulle.
 *
 * Wired by contract name from the city's own files: fabricStyle
 * (fabric-style.ts), landmarksEarly (landmarks-early.ts), landmarksModern
 * (landmarks-modern.ts), transportConfig and transportExtra (transport.ts),
 * moments (moments.ts); the ground and its hill ponds (terrain.ts,
 * terrain-ponds.ts), the air and the water (sky.ts), the names (labels.ts),
 * the panel's facts (panel-data.ts). The land layer runs on land.json,
 * reclaim.json and extent.json (Paris has no reclaimed sea shore, so only
 * the parks' planting years are set here).
 */
export const PARIS_CITY: CityConfig = {
  id: 'paris',
  // Lutetia (Lutetia Parisiorum) until the late Roman town took its people's name - "Parisius", Paris - in the 4th century.
  name: (year) => (year < 360 ? t('Lutetia') : t('Paris')),
  origin: [2.3488, 48.8534],
  bounds: [1.94, 48.58, 2.76, 49.12],
  layers: parisLayers,
  eras: [
    { id: 'roman', from: -52, to: 486, title: t('Roman Lutetia'), detail: t('A Gallo-Roman town on the island and the Left Bank: the forum, the baths, the arena') },
    { id: 'frankish', from: 486, to: 987, title: t('Frankish Paris'), detail: t('Clovis’s capital, the abbeys, the Vikings’ sieges') },
    { id: 'medieval', from: 987, to: 1515, title: t('Medieval Paris'), detail: t('The Capetian kings: Notre-Dame, the Louvre fortress, the city walls') },
    { id: 'royal', from: 1515, to: 1789, title: t('Royal Paris'), detail: t('The Renaissance and the Bourbons: the Pont Neuf, the squares, Les Invalides') },
    { id: 'revolution', from: 1789, to: 1852, title: t('Revolution and Empire'), detail: t('The Bastille falls; Napoleon; the July Monarchy and the Thiers wall') },
    { id: 'haussmann', from: 1852, to: 1914, title: t('Haussmann and the Belle Époque'), detail: t('The boulevards, the Commune, the Eiffel Tower, the Métro') },
    { id: 'wars', from: 1914, to: 1945, title: t('The World Wars'), detail: t('The Great War, the Années folles, the occupation and the Liberation') },
    { id: 'postwar', from: 1945, to: 2000, title: t('Postwar Paris'), detail: t('La Défense, the périphérique, the Tour Montparnasse, the Grands Projets') },
    { id: 'today', from: 2000, to: null, title: t('Paris today'), detail: t('Notre-Dame burns and is rebuilt; the 2024 Olympics') },
  ],
  // The ground the landmarks hold, and the renovations' cleared ground (1959-1980): kept clear of the ordinary blocks.
  reserved: () => [...RESERVED_EARLY, ...RESERVED_MODERN, ...PARIS_FABRIC_RESERVED],
  fabric: fabricStyle,
  // The buttes and plateaux, in metres above the Seine (no mountains beyond the map: see terrain.ts).
  ground: parisGround,
  // Parks made within the city's history: their trees grow in from then (the old woods - Boulogne, Vincennes, Meudon - were always there).
  land: {
    planted: [
      [/tuileries/i, 1564], [/luxembourg/i, 1612], [/palais-royal/i, 1633], [/jardin des plantes/i, 1635], [/parc de saint-cloud/i, 1658],
      [/gardens of versailles|trianon/i, 1661], [/parc de sceaux/i, 1670], [/esplanade des invalides/i, 1704], [/champ de mars/i, 1765],
      [/parc monceau/i, 1778], [/buttes-chaumont/i, 1867], [/trocadéro/i, 1878], [/montsouris/i, 1878], [/cité universitaire/i, 1925],
      [/kellermann/i, 1937], [/georges-valbon/i, 1960], [/parc floral/i, 1969], [/créteil lake/i, 1977], [/parc du sausset/i, 1981],
      [/georges brassens/i, 1985], [/parc de la villette/i, 1987], [/parc de belleville/i, 1988], [/andré-citroën/i, 1992],
      [/parc de bercy/i, 1994], [/clichy-batignolles/i, 2007], [/docks de saint-ouen/i, 2013],
    ],
  },
  water: PARIS_WATER,
  sky: PARIS_SKY,
  // The cap keeps a mis-tagged mast out; Paris's tallest building is Tour The Link (241 m, 2025).
  towers: { maxHeight: 320 },
  // Trains, traffic and ships keep to the right.
  transport: { ...transportConfig, drive: 'right' },
  labels: PARIS_LABELS,
  panel: {
    first: -52,
    last: 2025,
    note: t('Lutetia, then Paris within its walls, then the twenty arrondissements (from 1860): the city as it was at the time. Figures before 1800 and areas are estimates.'),
    keyLabel: t('an era of the history of Paris'),
    how: [
      t(`<p class="hint">Drag the slider from 52 BC to today and the city grows with it: the island town of the Parisii and Roman Lutetia, Notre-Dame and the walled medieval city, the Louvre and the squares of the kings, the Revolution, Haussmann’s boulevards, the Eiffel Tower and the towers of La Défense. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of Paris (the walls of Philippe Auguste, Charles V and Louis XIII, the Turgot and Verniquet plans, the Farmers-General and Thiers walls) and of its suburbs') },
      { label: t('Population'), cite: t('Historians’ estimates before 1800, then the census (INSEE) for the city of Paris; rounded') },
      { label: t('The ground'), cite: t('Heights of the buttes and plateaux from IGN maps, rounded and smoothed') },
      imagesSource(),
    ],
    caveats: t(
      'The city before 1800 is a reconstruction from period maps and plans; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Revolutions, fires and war are shown as smoke, light and their aftermath, not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 1950,
    notBuilding: NOT_BUILDING,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
    // The area of the city counted in the population (the walled town, then the twenty arrondissements), not extent.json's whole built-up region with its suburbs.
    areaFromExtent: false,
  },
};
