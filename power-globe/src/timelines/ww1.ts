import { t } from '../i18n';
import type { SurfacePainter } from '../texture';
import { A, fillWithin, frontLine, lineAt, shapeAt, spellSide, type Front, type Pt, type Side, type Spell, type WarDef, type YMD } from './war';

/**
 * World War I on the globe: the Allies (the Entente, and those who joined
 * them) in blue, the Central Powers in red - by date, as each country
 * entered the war, was occupied or left it - with the ground each side truly
 * held along the fronts: the trench line in France and Belgium, the great
 * swings of the Eastern Front to the occupation of 1918, the Alps and the
 * Piave, and the British advances through Mesopotamia and Palestine.
 *
 * The 1914 border snapshot stands for the whole war, so a country is
 * coloured whole: Serbia red from its occupation late in 1915 to its
 * liberation in 1918. Front lines are approximate, from the campaign maps.
 */

const END: YMD = [1919, 7, 1];
const WAR: YMD = [1918, 11, 11];
const ally = (from: YMD, to: YMD = END): Spell[] => [[from, to, 'allied']];
const axis = (from: YMD, to: YMD = WAR): Spell[] => [[from, to, 'axis']];
const BRITISH = ally([1914, 8, 4]);
const FRENCH = ally([1914, 8, 3]);

/** By the 1914 snapshot's name for the state (lower case). */
const SPELLS: Record<string, Spell[]> = {
  // The Central Powers and their colonies.
  'german empire': axis([1914, 8, 1]),
  'austro-hungarian empire': axis([1914, 7, 28], [1918, 11, 3]),
  'ottoman empire': axis([1914, 10, 29], [1918, 10, 30]),
  bulgaria: axis([1915, 10, 14], [1918, 9, 29]),
  'german e. africa (tanganyika)': axis([1914, 8, 4], [1918, 11, 25]),
  'german south-west africa': [[[1914, 8, 4], [1915, 7, 9], 'axis'], [[1915, 7, 9], END, 'allied']],
  kamerun: [[[1914, 8, 4], [1916, 2, 18], 'axis'], [[1916, 2, 18], END, 'allied']],
  togoland: [[[1914, 8, 4], [1914, 8, 26], 'axis'], [[1914, 8, 26], END, 'allied']],
  samoa: [[[1914, 8, 4], [1914, 8, 29], 'axis'], [[1914, 8, 29], END, 'allied']],
  'papua new guinea': [[[1914, 8, 4], [1914, 9, 17], 'axis'], [[1914, 9, 17], END, 'allied']],
  // Occupied by the Central Powers.
  belgium: [[[1914, 8, 4], [1914, 8, 20], 'allied'], [[1914, 8, 20], WAR, 'axis'], [WAR, END, 'allied']],
  luxembourg: axis([1914, 8, 2]),
  serbia: [[[1914, 7, 28], [1915, 11, 25], 'allied'], [[1915, 11, 25], [1918, 11, 1], 'axis'], [[1918, 11, 1], END, 'allied']],
  montenegro: [[[1914, 8, 6], [1916, 1, 25], 'allied'], [[1916, 1, 25], [1918, 11, 1], 'axis'], [[1918, 11, 1], END, 'allied']],
  // Romania: most of it occupied after December 1916; out of the war with the Treaty of Bucharest, back in on 10 November 1918.
  romania: [[[1916, 8, 27], [1918, 5, 7], 'allied'], [[1918, 11, 10], END, 'allied']],
  // The Allies.
  'russian empire': ally([1914, 8, 1], [1918, 3, 3]),
  'grand duchy of finland': ally([1914, 8, 1], [1917, 12, 6]),
  georgia: ally([1914, 8, 1], [1918, 3, 3]),
  armenia: ally([1914, 8, 1], [1918, 3, 3]),
  azerbaijan: ally([1914, 8, 1], [1918, 3, 3]),
  'sakhalin (ru)': ally([1914, 8, 1], [1918, 3, 3]),
  france: FRENCH,
  'algeria': FRENCH,
  'french west africa': FRENCH,
  'french equatorial africa': FRENCH,
  'french indochina': FRENCH,
  'madagascar (france)': FRENCH,
  'french guiana': FRENCH,
  morocco: FRENCH,
  tunisia: FRENCH,
  djibouti: FRENCH,
  'united kingdom of great britain and ireland': BRITISH,
  'british raj': BRITISH,
  canada: BRITISH,
  australia: BRITISH,
  'new zealand': BRITISH,
  'south africa': BRITISH,
  egypt: ally([1914, 11, 5]),
  'anglo-egyptian sudan': BRITISH,
  'british east africa': BRITISH,
  uganda: BRITISH,
  nigeria: BRITISH,
  'gold coast': BRITISH,
  'sierra leone': BRITISH,
  'gambia, the': BRITISH,
  rhodesia: BRITISH,
  malawi: BRITISH,
  botswana: BRITISH,
  lesotho: BRITISH,
  swaziland: BRITISH,
  'british somaliland': BRITISH,
  malaya: BRITISH,
  ceylon: BRITISH,
  'hong kong': BRITISH,
  brunei: BRITISH,
  belize: BRITISH,
  guyana: BRITISH,
  fiji: BRITISH,
  malta: BRITISH,
  kuwait: ally([1914, 11, 3]),
  'british protectorate': BRITISH,
  'empire of japan': ally([1914, 8, 23]),
  'kingdom of italy': ally([1915, 5, 23]),
  italy: ally([1915, 5, 23]),
  libya: ally([1915, 5, 23]),
  eritrea: ally([1915, 5, 23]),
  'italian somaliland': ally([1915, 5, 23]),
  portugal: ally([1916, 3, 9]),
  angola: ally([1916, 3, 9]),
  mozambique: ally([1916, 3, 9]),
  'portuguese guinea': ally([1916, 3, 9]),
  'united states': ally([1917, 4, 6]),
  philippines: ally([1917, 4, 6]),
  'puerto rico': ally([1917, 4, 6]),
  cuba: ally([1917, 4, 7]),
  panama: ally([1917, 4, 7]),
  greece: ally([1917, 6, 30]),
  'rattanakosin kingdom': ally([1917, 7, 22]),
  liberia: ally([1917, 8, 4]),
  'manchu empire': ally([1917, 8, 14]),
  brazil: ally([1917, 10, 26]),
  guatemala: ally([1918, 4, 23]),
  nicaragua: ally([1918, 5, 8]),
  'costa rica': ally([1918, 5, 23]),
  haiti: ally([1918, 7, 12]),
  honduras: ally([1918, 7, 19]),
};

/** Each power in the panel's lists, by side. */
const POWER_SIDE: Record<string, Side> = {
  'British Empire': 'allied', France: 'allied', 'Russian Empire': 'allied', Italy: 'allied', 'United States': 'allied',
  'Empire of Japan': 'allied', Serbia: 'allied', Romania: 'allied', Belgium: 'allied',
  'German Empire': 'axis', 'Austria-Hungary': 'axis', 'Ottoman Empire': 'axis', Bulgaria: 'axis',
};

/** Where a change of side spread from: the invasion's first ground. */
const ORIGIN: Record<string, Pt> = {
  'belgium|axis': [5.9, 50.65], 'luxembourg|axis': [6.2, 49.8], 'belgium|allied': [2.8, 51.0],
  'serbia|axis': [20.5, 44.9], 'serbia|allied': [21.9, 42.0], 'montenegro|axis': [18.85, 42.4], 'montenegro|allied': [19.25, 42.45],
  'german south-west africa|allied': [15.2, -26.65], 'kamerun|allied': [9.7, 4.05], 'togoland|allied': [1.2, 6.13],
  'samoa|allied': [-171.8, -13.8], 'papua new guinea|allied': [152.2, -4.2], 'romania|allied': [26.1, 44.4],
};

// ------------------------------------------------------------ the armies

/**
 * The main fronts' armies, with the commonly cited strengths of the forces
 * engaged (men; approximate) - the whole front in the years of the trenches,
 * the battle's in its days.
 */
const FRONTS: Front[] = [
  {
    name: t('Western Front'), allied: t('Allied'), axis: t('German'),
    keys: [
      [[1914, 8, 20], A(3.6, 50.0, 1_300_000), A(5.6, 50.4, 1_600_000)],
      [[1914, 9, 6], A(2.9, 48.85, 1_071_000), A(3.6, 49.25, 1_485_000)],
      [[1914, 11, 22], A(2.5, 50.2, 2_000_000), A(3.4, 50.1, 1_700_000)],
      [[1916, 2, 21], A(5.2, 49.1, 2_900_000), A(5.5, 49.35, 2_300_000)],
      [[1916, 7, 1], A(2.5, 49.95, 3_600_000), A(3.0, 50.1, 2_400_000)],
      [[1917, 4, 9], A(2.55, 50.35, 3_900_000), A(3.05, 50.45, 2_500_000)],
      [[1917, 7, 31], A(2.75, 50.85, 4_000_000), A(3.2, 50.95, 2_500_000)],
      [[1918, 3, 21], A(2.8, 49.75, 3_900_000), A(3.5, 49.9, 4_000_000)],
      [[1918, 7, 15], A(3.3, 48.95, 4_500_000), A(3.6, 49.25, 3_600_000)],
      [[1918, 9, 26], A(4.8, 49.15, 5_500_000), A(5.2, 49.4, 3_000_000)],
      [[1918, 11, 11], A(4.0, 50.2, 5_500_000), A(5.0, 50.4, 2_500_000)],
    ],
  },
  {
    name: t('Eastern Front'), allied: t('Russian'), axis: t('Central Powers'),
    keys: [
      [[1914, 8, 20], A(23.2, 52.2, 2_700_000), A(19.6, 51.6, 1_600_000)],
      [[1915, 5, 2], A(22.0, 50.0, 2_000_000), A(20.8, 49.8, 2_200_000)],
      [[1915, 9, 30], A(27.2, 52.6, 1_800_000), A(25.4, 52.6, 1_900_000)],
      [[1916, 6, 4], A(25.9, 50.5, 1_732_000), A(24.9, 50.4, 1_061_000)],
      [[1917, 7, 1], A(25.4, 49.4, 1_500_000), A(24.6, 49.4, 1_100_000)],
      [[1917, 12, 15], A(26.3, 50.3, 1_000_000), A(25.2, 50.3, 1_100_000)],
    ],
  },
  {
    name: t('Italian Front'), allied: t('Italian'), axis: t('Austro-Hungarian'),
    keys: [
      [[1915, 6, 23], A(13.4, 45.95, 225_000), A(13.8, 46.0, 115_000)],
      [[1917, 10, 24], A(13.45, 46.15, 874_000), A(13.75, 46.25, 353_000)],
      [[1917, 11, 12], A(12.1, 45.7, 700_000), A(12.45, 45.85, 400_000)],
      [[1918, 6, 15], A(12.2, 45.7, 1_000_000), A(12.5, 45.85, 946_000)],
      [[1918, 10, 24], A(12.2, 45.75, 1_400_000), A(12.55, 45.9, 1_800_000)],
      [[1918, 11, 4], A(12.6, 46.1, 1_400_000), A(13.0, 46.3, 500_000)],
    ],
  },
  {
    name: t('Gallipoli'), allied: t('Allied'), axis: t('Ottoman'),
    keys: [
      [[1915, 4, 25], A(26.2, 40.1, 75_000), A(26.45, 40.3, 84_000)],
      [[1915, 8, 6], A(26.25, 40.25, 150_000), A(26.5, 40.35, 135_000)],
      [[1916, 1, 9], A(26.2, 40.1, 100_000), A(26.45, 40.3, 150_000)],
    ],
  },
  {
    name: t('Palestine'), allied: t('British'), axis: t('Ottoman'),
    keys: [
      [[1917, 10, 31], A(34.4, 31.25, 88_000), A(34.75, 31.5, 40_000)],
      [[1917, 12, 9], A(35.0, 31.7, 90_000), A(35.35, 31.85, 30_000)],
      [[1918, 9, 19], A(34.9, 32.2, 69_000), A(35.25, 32.45, 35_000)],
      [[1918, 10, 1], A(36.0, 33.4, 69_000), A(36.35, 33.6, 20_000)],
    ],
  },
  {
    name: t('Mesopotamia'), allied: t('British'), axis: t('Ottoman'),
    keys: [
      [[1915, 11, 22], A(44.65, 32.95, 14_000), A(44.65, 33.2, 18_000)],
      [[1915, 12, 3], A(45.75, 32.45, 13_000), A(45.6, 32.75, 25_000)],
    ],
  },
  {
    name: t('Macedonian Front'), allied: t('Allied'), axis: t('Bulgarian'),
    keys: [
      [[1918, 9, 15], A(21.9, 40.85, 650_000), A(21.9, 41.25, 450_000)],
      [[1918, 9, 29], A(22.3, 41.6, 650_000), A(22.6, 42.0, 300_000)],
    ],
  },
];

// ------------------------------------------------------------ the front lines

// The Western Front, North Sea to Switzerland (ten points): German-held east of it.
const WEST: [YMD, Pt[]][] = [
  [[1914, 8, 4], [[6.0, 51.5], [6.0, 50.8], [6.1, 50.3], [6.1, 50.0], [6.4, 49.5], [6.7, 49.15], [7.0, 48.9], [7.0, 48.6], [7.1, 48.2], [7.4, 47.6]]],
  [[1914, 8, 24], [[3.8, 51.0], [3.7, 50.6], [4.0, 50.3], [4.4, 50.0], [5.0, 49.7], [5.6, 49.4], [6.3, 49.0], [6.6, 48.6], [7.0, 48.2], [7.2, 47.6]]],
  [[1914, 9, 5], [[3.0, 51.0], [2.8, 50.4], [2.5, 49.8], [2.6, 49.0], [3.5, 48.8], [4.5, 48.8], [5.3, 49.0], [6.0, 48.8], [6.9, 48.3], [7.2, 47.6]]],
  [[1914, 9, 15], [[3.3, 51.0], [3.0, 50.5], [2.9, 49.9], [3.0, 49.45], [3.6, 49.38], [4.1, 49.28], [5.0, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1914, 11, 22], [[2.75, 51.13], [2.9, 50.85], [2.8, 50.3], [2.85, 49.9], [3.0, 49.5], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1917, 2, 20], [[2.75, 51.13], [2.9, 50.85], [2.8, 50.3], [2.85, 49.9], [3.0, 49.5], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1917, 3, 20], [[2.75, 51.13], [2.9, 50.85], [2.85, 50.3], [3.1, 49.85], [3.3, 49.55], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 3, 20], [[2.75, 51.13], [2.95, 50.85], [2.85, 50.3], [3.1, 49.85], [3.3, 49.55], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 4, 30], [[2.75, 51.13], [2.7, 50.75], [2.6, 50.25], [2.4, 49.85], [2.9, 49.5], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 7, 15], [[2.75, 51.13], [2.7, 50.75], [2.6, 50.25], [2.4, 49.85], [3.2, 49.08], [3.9, 49.1], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 8, 7], [[2.75, 51.13], [2.7, 50.75], [2.6, 50.25], [2.45, 49.85], [3.4, 49.35], [4.0, 49.25], [5.4, 49.2], [5.6, 48.9], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 9, 26], [[2.9, 51.0], [2.9, 50.6], [3.1, 50.2], [3.25, 49.85], [3.4, 49.5], [4.3, 49.35], [5.1, 49.25], [5.8, 49.0], [7.0, 48.2], [7.1, 47.5]]],
  [[1918, 11, 11], [[3.9, 51.2], [3.8, 50.6], [4.0, 50.45], [4.4, 50.0], [4.9, 49.75], [5.3, 49.5], [5.8, 49.2], [6.1, 48.9], [7.0, 48.2], [7.1, 47.5]]],
];

// The Eastern Front, Baltic to the Romanian border (ten points): the Central Powers west of it.
const EAST: [YMD, Pt[]][] = [
  [[1914, 8, 17], [[21.2, 55.3], [22.8, 54.4], [20.5, 53.2], [19.0, 52.8], [18.1, 51.8], [19.2, 50.3], [21.5, 50.5], [23.0, 50.4], [25.5, 49.6], [26.6, 48.3]]],
  [[1914, 9, 20], [[21.5, 55.4], [22.9, 54.4], [20.5, 53.2], [19.0, 52.8], [18.1, 51.8], [19.6, 50.3], [21.3, 50.0], [22.0, 49.4], [23.5, 48.6], [25.3, 47.9]]],
  [[1914, 12, 31], [[21.5, 55.4], [22.6, 54.0], [20.8, 53.1], [20.0, 52.3], [20.2, 51.6], [20.4, 50.3], [21.0, 49.8], [21.8, 49.4], [23.2, 48.8], [25.3, 47.9]]],
  [[1915, 5, 1], [[21.5, 55.4], [22.6, 54.0], [20.8, 53.1], [20.0, 52.3], [20.2, 51.6], [20.4, 50.3], [21.0, 49.8], [21.8, 49.4], [23.0, 48.9], [25.3, 47.9]]],
  [[1915, 9, 30], [[23.9, 56.8], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.6, 51.2], [25.3, 50.7], [25.8, 50.3], [25.6, 49.5], [25.9, 48.3]]],
  [[1916, 6, 4], [[23.9, 56.8], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.6, 51.2], [25.3, 50.7], [25.8, 50.3], [25.6, 49.5], [25.9, 48.3]]],
  [[1916, 9, 20], [[23.9, 56.8], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.0, 51.2], [24.7, 50.6], [24.6, 49.8], [24.6, 49.0], [24.8, 47.8]]],
  [[1917, 7, 1], [[23.9, 56.8], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.0, 51.2], [24.7, 50.6], [24.6, 49.8], [24.6, 49.0], [24.8, 47.8]]],
  [[1917, 9, 3], [[24.8, 57.0], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.0, 51.2], [25.0, 50.6], [25.8, 49.8], [26.1, 49.0], [25.9, 48.3]]],
  [[1918, 2, 17], [[24.8, 57.0], [26.5, 55.9], [26.8, 54.8], [26.0, 53.5], [26.1, 52.1], [25.0, 51.2], [25.0, 50.6], [25.8, 49.8], [26.1, 49.0], [25.9, 48.3]]],
  // Operation Faustschlag, then the occupation of Ukraine: Narva, Pskov, Orsha, Kharkiv, Rostov.
  [[1918, 3, 3], [[28.0, 59.4], [28.3, 57.8], [28.8, 55.5], [30.4, 54.5], [30.3, 53.9], [31.0, 52.4], [31.5, 51.0], [32.0, 49.5], [31.5, 47.5], [31.0, 46.6]]],
  [[1918, 5, 15], [[28.0, 59.4], [28.3, 57.8], [28.8, 55.5], [30.4, 54.5], [30.3, 53.9], [31.0, 52.4], [33.0, 51.5], [36.2, 50.0], [39.7, 47.2], [38.5, 46.0]]],
  [[1918, 11, 11], [[28.0, 59.4], [28.3, 57.8], [28.8, 55.5], [30.4, 54.5], [30.3, 53.9], [31.0, 52.4], [33.0, 51.5], [36.2, 50.0], [39.7, 47.2], [38.5, 46.0]]],
];

// The Italian Front, the Stelvio to the Adriatic (ten points): the Austro-Hungarians north and east of it.
const ITALY: [YMD, Pt[]][] = [
  [[1915, 5, 24], [[10.45, 46.53], [10.6, 46.25], [10.85, 45.85], [11.5, 45.95], [12.3, 46.6], [12.9, 46.6], [13.55, 46.5], [13.58, 46.25], [13.65, 45.95], [13.55, 45.78]]],
  [[1916, 8, 9], [[10.45, 46.53], [10.6, 46.25], [10.85, 45.85], [11.5, 45.85], [12.3, 46.6], [12.9, 46.6], [13.55, 46.5], [13.58, 46.25], [13.7, 45.95], [13.62, 45.78]]],
  [[1917, 10, 23], [[10.45, 46.53], [10.6, 46.25], [10.85, 45.85], [11.5, 45.85], [12.3, 46.6], [12.9, 46.6], [13.55, 46.5], [13.65, 46.15], [13.72, 45.95], [13.62, 45.78]]],
  [[1917, 11, 12], [[10.45, 46.53], [10.6, 46.25], [10.85, 45.85], [11.5, 45.85], [11.9, 45.83], [12.15, 45.83], [12.35, 45.75], [12.5, 45.65], [12.6, 45.55], [12.65, 45.5]]],
  [[1918, 10, 24], [[10.45, 46.53], [10.6, 46.25], [10.85, 45.85], [11.5, 45.85], [11.9, 45.83], [12.15, 45.83], [12.35, 45.75], [12.5, 45.65], [12.6, 45.55], [12.65, 45.5]]],
  [[1918, 11, 4], [[10.5, 46.85], [11.0, 46.8], [11.3, 46.6], [11.6, 46.6], [12.2, 46.7], [12.9, 46.6], [13.55, 46.5], [13.7, 46.2], [13.8, 45.95], [13.75, 45.6]]],
];

// The British advances on the Ottoman fronts, each shape held from its date.
const MESOPOTAMIA: [YMD, Pt[][]][] = [
  [[1914, 11, 22], [[[47.2, 31.0], [48.6, 30.0], [48.0, 29.9], [47.0, 30.3]]]],
  [[1915, 11, 22], [[[44.6, 33.0], [45.8, 32.5], [47.0, 31.0], [48.6, 30.0], [47.6, 29.9], [46.5, 30.2], [45.5, 31.2], [44.4, 32.4]]]],
  [[1916, 4, 29], [[[46.0, 32.4], [47.0, 31.6], [48.6, 30.0], [47.6, 29.9], [46.0, 30.6], [45.6, 31.6]]]],
  [[1917, 3, 11], [[[44.0, 33.6], [44.8, 34.0], [45.6, 33.4], [46.5, 32.5], [48.6, 30.0], [47.6, 29.9], [46.0, 30.6], [44.3, 32.2]]]],
  [[1918, 10, 30], [[[43.0, 36.2], [44.5, 36.0], [45.4, 35.0], [46.0, 34.0], [46.5, 32.5], [48.6, 30.0], [47.6, 29.9], [46.0, 30.6], [44.0, 32.0], [42.0, 34.0]]]],
];
const PALESTINE: [YMD, Pt[][]][] = [
  [[1917, 11, 16], [[[34.3, 31.3], [34.75, 32.05], [35.0, 31.9], [35.0, 31.2], [34.9, 30.6], [34.3, 30.9]]]],
  [[1917, 12, 9], [[[34.3, 31.3], [34.8, 32.1], [35.3, 31.9], [35.45, 31.4], [35.2, 30.8], [34.5, 30.5]]]],
  [[1918, 10, 1], [[[34.3, 31.3], [35.0, 33.0], [35.5, 33.9], [36.4, 33.6], [36.7, 32.5], [36.0, 31.0], [35.0, 29.6], [34.6, 30.0]]]],
  [[1918, 10, 26], [[[34.3, 31.3], [35.8, 34.5], [36.0, 36.0], [37.3, 36.3], [37.5, 35.0], [37.0, 32.0], [36.0, 30.0], [35.0, 29.6], [34.6, 30.0]]]],
];
/** Russia's advance into eastern Anatolia: Erzurum, Trabzon, Erzincan - lost again after it left the war. */
const ANATOLIA: [YMD, Pt[][]][] = [
  [[1916, 2, 16], [[[41.3, 41.4], [43.5, 40.8], [43.6, 39.8], [42.0, 39.6], [41.0, 39.9], [40.8, 40.8]]]],
  [[1916, 7, 25], [[[39.5, 41.0], [41.5, 41.2], [43.5, 40.8], [43.8, 39.8], [42.5, 38.8], [39.5, 39.6], [38.8, 40.5]]]],
];

/** The ground beyond a line, toward `far`: the line, out to the far side, and round. */
const beyond = (line: Pt[], far: number, axisLon: boolean): Pt[] => {
  const n = line[0];
  const s = line[line.length - 1];
  return axisLon
    ? [...line, [far, s[1]], [far, n[1]]] // across a north-south line, toward a longitude
    : [...line, [s[0], far], [n[0], far]]; // across a west-east line, toward a latitude
};

function drawLines(_canvas: HTMLCanvasElement, m: number, color: Record<Side, string>, painter: SurfacePainter): void {
  const ctx = painter.canvas.getContext('2d');
  if (!ctx) return;
  const west = lineAt(WEST, m);
  if (west && m < 1918.87) {
    // German-held France east of the trenches; the corner of Belgium the Allies kept, west of them.
    fillWithin(painter, ['France'], beyond(west, 12, true), color.axis);
    fillWithin(painter, ['Belgium'], beyond(west, -6, true), color.allied);
    frontLine(ctx, west);
  }
  const east = lineAt(EAST, m);
  if (east && m < 1918.87) {
    // Russian land the Central Powers held; and German and Austrian land the Russians held.
    fillWithin(painter, ['Russian Empire', 'Georgia', 'Armenia', 'Azerbaijan'], beyond(east, 5, true), color.axis);
    if (m < 1918.17) fillWithin(painter, ['German Empire', 'Austro-Hungarian Empire'], beyond(east, 45, true), color.allied);
    frontLine(ctx, east);
  }
  const italy = lineAt(ITALY, m);
  if (italy && m < 1918.85) {
    fillWithin(painter, ['Kingdom of Italy'], [...italy, [14.5, italy[italy.length - 1][1]], [14.5, 48], [9.5, 48], [9.5, italy[0][1]]], color.axis);
    fillWithin(painter, ['Austro-Hungarian Empire'], [...italy, [13.6, 45.2], [9.5, 45.2], [9.5, italy[0][1]]], color.allied);
    frontLine(ctx, italy);
  }
  for (const shape of shapeAt(MESOPOTAMIA, [1918, 11, 11], m) ?? []) fillWithin(painter, ['Ottoman Empire'], shape, color.allied);
  for (const shape of shapeAt(PALESTINE, [1918, 11, 11], m) ?? []) fillWithin(painter, ['Ottoman Empire'], shape, color.allied);
  for (const shape of shapeAt(ANATOLIA, [1918, 3, 3], m) ?? []) fillWithin(painter, ['Ottoman Empire'], shape, color.allied);
}

export const WW1: WarDef = {
  sideOf: (name, moment) => spellSide(SPELLS, name, moment),
  origin: ORIGIN,
  fronts: FRONTS,
  drawLines,
  powerSide: POWER_SIDE,
  key: { allied: t('the Allies, and lands they held'), axis: t('the Central Powers, and lands they occupied') },
  sources: [
    { label: t('Sides and occupations'), cite: t('Dates of entry, occupation and armistice from the war’s standard histories; front lines approximate, from the campaign maps') },
    { label: t('Armies on the fronts'), cite: t('Commonly cited strengths of the forces engaged (Wikipedia campaign and battle articles); approximate') },
    { label: t('Men under arms, deaths and territory'), cite: t('Mid-range estimates after Wikipedia’s World War I casualties and mobilisation tables; approximate') },
  ],
};
