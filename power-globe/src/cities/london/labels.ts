import type { CityLabels, LabelPlace, LabelRiver } from '../../city/config';

/**
 * London's names: districts.json carries the boroughs, the quarters and the
 * landmarks with their years; this completes it - the landmarks' heights
 * (named at their tops), those named from across the city, a few names the
 * file lacks, the river names until land.json has them, and the canals and
 * docks dug in the city's time.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

/** Names districts.json lacks (and end dates it does not give). */
const PLACES: LabelPlace[] = [
  { name: 'One Canada Square', lon: -0.0195, lat: 51.5049, from: 1991, kind: 'landmark', h: 235 },
  { name: 'Hampstead Heath', lon: -0.165, lat: 51.5605, from: 1871, kind: 'district' },
];

/** Until land.json has rivers. */
const RIVERS: LabelRiver[] = [
  {
    name: 'River Thames',
    line: [[-0.3, 51.462], [-0.225, 51.482], [-0.18, 51.475], [-0.14, 51.484], [-0.122, 51.5], [-0.11, 51.509], [-0.088, 51.508], [-0.06, 51.502], [-0.03, 51.505], [-0.01, 51.485], [0.0, 51.505], [0.03, 51.496], [0.08, 51.502], [0.15, 51.51]],
  },
  { name: 'River Lea', line: [[-0.05, 51.62], [-0.04, 51.57], [-0.02, 51.54], [0.0, 51.515], [0.008, 51.508]] },
];

/** Landmarks named at their tops (metres) when districts.json gives no height. */
const HEIGHTS: Record<string, number> = {
  "St Paul's Cathedral": 111,
  "Old St Paul's": 149,
  'Big Ben': 96,
  'Houses of Parliament': 98,
  'Westminster Abbey': 69,
  'Tower of London': 27,
  'Tower Bridge': 65,
  'The Monument': 62,
  'BT Tower': 177,
  'London Eye': 135,
  '30 St Mary Axe': 180,
  'The Shard': 310,
  'Battersea Power Station': 101,
  'Bankside Power Station': 99,
  'Tate Modern': 99,
  'Wembley Stadium': 133,
  'Millennium Dome': 52,
  'The O2': 52,
  'Royal Albert Hall': 41,
  'St Pancras': 82,
  'Natural History Museum': 59,
  'Southwark Cathedral': 55,
  'Guildhall': 27,
  'Westminster Hall': 28,
  'Royal Festival Hall': 22,
  'London Stadium': 60,
  'Olympic Stadium': 60,
  'Royal Observatory': 50,
  'Alexandra Palace': 30,
  'Buckingham Palace': 24,
  'Thames Barrier': 20,
  'Crystal Palace': 40,
};

/** Named from across the city. */
const MAJOR = /^(st paul's cathedral|old st paul's|big ben|houses of parliament|westminster abbey|tower of london|tower bridge|london bridge|the shard|30 st mary axe|london eye|bt tower|one canada square|crystal palace|millennium dome|the o2|wembley stadium|battersea power station|buckingham palace|london stadium|olympic stadium)$/i;

/** Canals and docks dug in the city's time: named from then (land.json's years, for the labels). */
const RIVER_FROM: [RegExp, number][] = [
  [/^new river$/i, 1613],
  [/greenland dock/i, 1696],
  [/lee navigation|limehouse cut/i, 1770],
  [/grand union canal/i, 1801],
  [/west india/i, 1802],
  [/south dock/i, 1805],
  [/east india dock/i, 1806],
  [/regent.s canal/i, 1820],
  [/st katharine/i, 1828],
  [/hertford union/i, 1830],
  [/royal victoria dock/i, 1855],
  [/shadwell basin/i, 1858],
  [/millwall dock/i, 1868],
  [/canada water/i, 1876],
  [/royal albert dock/i, 1880],
  [/king george v dock/i, 1921],
  [/prescott channel/i, 1935],
  [/lee flood relief/i, 1976],
];

export const LONDON_LABELS: CityLabels = { places: PLACES, rivers: RIVERS, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };
