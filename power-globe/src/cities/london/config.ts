import { t } from '../../i18n';
import type { CityConfig } from '../../city/config';
import { howItIsDrawn, howToMove, imagesSource, osmSource } from '../../city/panel-text';
import { londonLayers } from './layers';
import { fabricStyle, LONDON_FABRIC_RESERVED } from './fabric-style';
import { RESERVED_EARLY } from './landmarks-early';
import { RESERVED_MODERN } from './landmarks-modern';
import { AREA_FALLBACK, NOT_BUILDING, POPULATION_FALLBACK, TALLEST_BUILDING_FALLBACK, TALLEST_LANDMARK } from './panel-data';
import { LONDON_LABELS } from './labels';
import { LONDON_SKY, LONDON_WATER } from './sky';
import { LONDON_HILLS, LONDON_TERRAIN_EXTENT, londonGround, londonTerrain } from './terrain';
import { transportConfig } from './transport';

/**
 * London: from Roman Londinium at the first bridge over the Thames to the
 * city of today. The frame's origin is the City, by St Paul's and Cheapside;
 * the map runs from Heathrow and Uxbridge to Dartford and the Thames at
 * Purfleet, and from Croydon and the Downs' dip slope to Barnet and Epping
 * Forest.
 *
 * Wired by contract name from the city's own files: fabricStyle
 * (fabric-style.ts), landmarksEarly (landmarks-early.ts), landmarksModern
 * (landmarks-modern.ts), transportConfig and transportExtra (transport.ts),
 * moments (moments.ts); the ground and the horizon (terrain.ts), the air
 * and the water (sky.ts), the names (labels.ts), the panel's facts
 * (panel-data.ts). The land layer runs on land.json, reclaim.json (the
 * Victorian embankments) and extent.json; London has no sea shore in the
 * map, so only the parks' planting years are set here.
 */
export const LONDON_CITY: CityConfig = {
  id: 'london',
  // Londinium, the Roman town (and its empty walls until the Saxons' Lundenwic grew up in the 600s); Lundenwic, the Saxon trading town along the Strand, until Alfred moved the people back inside the old walls (886).
  name: (year) => (year < 600 ? t('Londinium') : year < 886 ? t('Lundenwic') : t('London')),
  origin: [-0.0918, 51.513],
  bounds: [-0.52, 51.29, 0.34, 51.73],
  layers: londonLayers,
  eras: [
    { id: 'roman', from: 47, to: 410, title: t('Roman Londinium'), detail: t('The bridge, the forum and basilica, the amphitheatre, the London Wall - and Boudica’s burning') },
    { id: 'saxon', from: 410, to: 1066, title: t('Saxon London'), detail: t('The walled town empty, Lundenwic along the Strand, Alfred’s restored City, the first Westminster Abbey') },
    { id: 'medieval', from: 1066, to: 1485, title: t('Medieval London'), detail: t('The Tower, Old London Bridge with its houses, Old St Paul’s, the Black Death') },
    { id: 'tudor', from: 1485, to: 1714, title: t('Tudor and Stuart London'), detail: t('The Globe, the Great Plague and the Great Fire, Wren’s St Paul’s and the Monument') },
    { id: 'georgian', from: 1714, to: 1837, title: t('Georgian London'), detail: t('The squares of the West End, Westminster Bridge, the enclosed docks') },
    { id: 'victorian', from: 1837, to: 1901, title: t('Victorian London'), detail: t('The largest city in the world: Parliament and Big Ben, the Embankment, the Underground, Tower Bridge') },
    { id: 'twentieth', from: 1901, to: 1981, title: t('War and rebuilding'), detail: t('The suburbs and the Tube, the Blitz, the Festival of Britain, the Barbican, the docks’ decline') },
    { id: 'modern', from: 1981, to: null, title: t('London today'), detail: t('Canary Wharf, the millennium, the Gherkin and the Shard, the 2012 Olympics, the Elizabeth line') },
  ],
  // The ground the landmarks hold and the planned estates' cleared ground: kept clear of the ordinary blocks.
  reserved: () => [...RESERVED_EARLY, ...RESERVED_MODERN, ...LONDON_FABRIC_RESERVED],
  fabric: fabricStyle,
  // The Northern Heights, Crystal Palace's ridge, Shooters Hill... in metres (terrain.ts). `?flat` turns them off.
  ground: LONDON_HILLS ? londonGround : undefined,
  // The North Downs, the Greensand Ridge and the Chilterns on the horizon.
  terrain: londonTerrain,
  terrainExtent: LONDON_TERRAIN_EXTENT,
  // Parks laid out within the city's history: their trees grow in from then (the commons, heaths and old royal parks were always there).
  land: {
    planted: [
      [/st\.? james.s park/i, 1603], [/^(the )?green park/i, 1668], [/kensington gardens/i, 1728], [/kew/i, 1759],
      [/regent.s park/i, 1811], [/victoria park/i, 1845], [/battersea park/i, 1858], [/finsbury park/i, 1869],
      [/southwark park/i, 1869], [/clissold park/i, 1889], [/dulwich park/i, 1890], [/brockwell park/i, 1892],
      [/ruskin park/i, 1907], [/gunnersbury park/i, 1926], [/mile end park/i, 1952], [/burgess park/i, 1974],
      [/beckton district park/i, 1983], [/thames barrier park/i, 2000], [/olympic park/i, 2012],
    ],
  },
  water: LONDON_WATER,
  sky: LONDON_SKY,
  // The cap keeps a mis-tagged mast out; the Shard (310 m) is London's tallest, then 22 Bishopsgate (278 m).
  towers: { maxHeight: 320 },
  // Trains, traffic and ships keep to the left.
  transport: { ...transportConfig, drive: 'left' },
  labels: LONDON_LABELS,
  panel: {
    first: 47,
    last: 2025,
    note: t('Londinium, then the City and Westminster and their suburbs, then the County of London (1889) and Greater London (1965): the city as it was at the time. Figures before 1801 and areas are estimates.'),
    keyLabel: t('an era of London’s history'),
    how: [
      t(`<p class="hint">Drag the slider from AD 47 to today and the city grows with it: Roman Londinium at its bridge, the walled medieval City and royal Westminster, the Tower and Old St Paul’s, the Great Fire and Wren’s rebuilding, the Georgian squares and the docks, the Victorian railways and embankments, the Blitz, and the towers of the City and Canary Wharf. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
      howToMove(),
      howItIsDrawn(),
    ],
    sources: [
      osmSource(),
      { label: t('The city’s extent over time'), cite: t('Traced approximately from archaeological plans of Londinium and Lundenwic and from historical maps of London (the Agas and Wenceslaus Hollar maps, John Rocque’s 1746 survey, Horwood’s 1799 plan, the Ordnance Survey from the 1860s)') },
      { label: t('Population'), cite: t('Historians’ estimates before 1801, then the census for the area of today’s Greater London (Great Britain Historical GIS, “A Vision of Britain”); rounded') },
      { label: t('The ground'), cite: t('Heights of the hills around London from Ordnance Survey maps, rounded and smoothed') },
      imagesSource(),
    ],
    caveats: t(
      'The city before 1800 is a reconstruction from archaeology and period maps; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Fires, plague and war are shown as smoke, light and their aftermath, not as harm to people.'
    ),
    landmarks: TALLEST_LANDMARK,
    buildingsFallback: TALLEST_BUILDING_FALLBACK,
    buildingsFromFile: 1960,
    notBuilding: NOT_BUILDING,
    populationFallback: POPULATION_FALLBACK,
    areaFallback: AREA_FALLBACK,
  },
};
