import { t } from '../i18n';
import { A, spellSide, type Front, type Pt, type Side, type Spell, type WarDef, type YMD } from './war';
import { drawLines } from './ww2-lines';

/**
 * World War II's two sides on the globe: the Allies in blue, the Axis and
 * the lands it held in red - by date, as countries were invaded, occupied,
 * liberated or changed sides - and the armies facing each other on the main
 * fronts, with their strengths.
 *
 * The border snapshots behind the globe are for 1938 and 1945, so a country
 * is coloured whole: occupied France is red from June 1940 to August 1944,
 * though Vichy governed the south until November 1942. Figures for armies
 * are approximate, from the campaigns' commonly cited strengths.
 */

const END: YMD = [1946, 1, 1];

const ALLY_FROM_39: Spell[] = [[[1939, 9, 3], END, 'allied']];
const BRITISH = ALLY_FROM_39;

/** By the snapshot's name for the state (normalised to lower case). */
const SPELLS: Record<string, Spell[]> = {
  // The Axis.
  germany: [[[1939, 9, 1], [1945, 5, 8], 'axis']],
  italy: [[[1940, 6, 10], [1943, 9, 8], 'axis'], [[1943, 10, 13], END, 'allied']],
  'empire of japan': [[[1937, 7, 7], [1945, 9, 2], 'axis']],
  hungary: [[[1940, 11, 20], [1945, 4, 4], 'axis']],
  romania: [[[1940, 11, 23], [1944, 8, 23], 'axis'], [[1944, 8, 23], END, 'allied']],
  bulgaria: [[[1941, 3, 1], [1944, 9, 8], 'axis'], [[1944, 9, 8], END, 'allied']],
  finland: [[[1941, 6, 25], [1944, 9, 19], 'axis']],
  siam: [[[1942, 1, 25], [1945, 8, 16], 'axis']],
  thailand: [[[1942, 1, 25], [1945, 8, 16], 'axis']],
  manchuria: [[[1937, 7, 7], [1945, 8, 20], 'axis']],
  libya: [[[1940, 6, 10], [1943, 2, 1], 'axis']],
  'eritrea (italy)': [[[1940, 6, 10], [1941, 11, 27], 'axis']],
  'ethiopia (italy)': [[[1940, 6, 10], [1941, 5, 5], 'axis'], [[1941, 5, 5], END, 'allied']],
  'italian somaliland': [[[1940, 6, 10], [1941, 2, 26], 'axis']],
  albania: [[[1939, 4, 7], [1944, 11, 29], 'axis']],
  // Occupied by the Axis, and the Allies before and after.
  czechoslovakia: [[[1939, 3, 15], [1945, 5, 8], 'axis']],
  poland: [[[1939, 9, 1], [1939, 10, 6], 'allied'], [[1939, 10, 6], [1945, 1, 17], 'axis'], [[1945, 1, 17], END, 'allied']],
  france: [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1944, 8, 25], 'axis'], [[1944, 8, 25], END, 'allied']],
  denmark: [[[1940, 4, 9], [1945, 5, 5], 'axis'], [[1945, 5, 5], END, 'allied']],
  norway: [[[1940, 4, 9], [1940, 6, 10], 'allied'], [[1940, 6, 10], [1945, 5, 8], 'axis'], [[1945, 5, 8], END, 'allied']],
  netherlands: [[[1940, 5, 10], [1940, 5, 15], 'allied'], [[1940, 5, 15], [1945, 5, 5], 'axis'], [[1945, 5, 5], END, 'allied']],
  belgium: [[[1940, 5, 10], [1940, 5, 28], 'allied'], [[1940, 5, 28], [1944, 9, 4], 'axis'], [[1944, 9, 4], END, 'allied']],
  luxembourg: [[[1940, 5, 10], [1944, 9, 10], 'axis'], [[1944, 9, 10], END, 'allied']],
  greece: [[[1940, 10, 28], [1941, 4, 30], 'allied'], [[1941, 4, 30], [1944, 10, 12], 'axis'], [[1944, 10, 12], END, 'allied']],
  yugoslavia: [[[1941, 4, 6], [1941, 4, 17], 'allied'], [[1941, 4, 17], [1944, 10, 20], 'axis'], [[1944, 10, 20], END, 'allied']],
  estonia: [[[1941, 7, 7], [1944, 9, 22], 'axis'], [[1944, 9, 22], END, 'allied']],
  latvia: [[[1941, 7, 10], [1944, 10, 13], 'axis'], [[1944, 10, 13], END, 'allied']],
  lithuania: [[[1941, 6, 24], [1944, 7, 13], 'axis'], [[1944, 7, 13], END, 'allied']],
  'french indo-china': [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  'cochin china': [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  cambodia: [[[1941, 7, 29], [1945, 8, 15], 'axis']],
  laos: [[[1941, 7, 29], [1945, 8, 15], 'axis']],
  'dutch east indies': [[[1941, 12, 8], [1942, 3, 8], 'allied'], [[1942, 3, 8], [1945, 8, 15], 'axis']],
  malaysia: [[[1939, 9, 3], [1942, 2, 15], 'allied'], [[1942, 2, 15], [1945, 9, 12], 'axis'], [[1945, 9, 12], END, 'allied']],
  philippines: [[[1941, 12, 8], [1942, 5, 6], 'allied'], [[1942, 5, 6], [1945, 3, 3], 'axis'], [[1945, 3, 3], END, 'allied']],
  'hong kong': [[[1939, 9, 3], [1941, 12, 25], 'allied'], [[1941, 12, 25], [1945, 8, 30], 'axis'], [[1945, 8, 30], END, 'allied']],
  burma: [[[1942, 5, 20], [1945, 5, 3], 'axis'], [[1945, 5, 3], END, 'allied']],
  // The Allies.
  'united kingdom': BRITISH,
  'british raj': BRITISH,
  india: BRITISH,
  canada: [[[1939, 9, 10], END, 'allied']],
  australia: ALLY_FROM_39,
  'new zealand': ALLY_FROM_39,
  'union of south africa': [[[1939, 9, 6], END, 'allied']],
  'south africa': [[[1939, 9, 6], END, 'allied']],
  'dominion of newfoundland': ALLY_FROM_39,
  ussr: [[[1941, 6, 22], END, 'allied']],
  'united states': [[[1941, 12, 8], END, 'allied']],
  'chinese warlords': [[[1937, 7, 7], END, 'allied']],
  china: [[[1937, 7, 7], END, 'allied']],
  mongolia: [[[1939, 5, 11], END, 'allied']],
  mexico: [[[1942, 5, 22], END, 'allied']],
  brazil: [[[1942, 8, 22], END, 'allied']],
  iran: [[[1941, 8, 25], END, 'allied']],
  ethiopia: [[[1941, 5, 5], END, 'allied']],
  'mandatory palestine (gb)': BRITISH,
  'mesopotamia (gb)': BRITISH,
  ceylon: BRITISH,
  kenya: BRITISH,
  nigeria: BRITISH,
  'gold coast': BRITISH,
  'british somaliland': [[[1939, 9, 3], [1940, 8, 19], 'allied'], [[1940, 8, 19], [1941, 3, 16], 'axis'], [[1941, 3, 16], END, 'allied']],
  sudan: BRITISH,
  'southern rhodesia': BRITISH,
  'northern rhodesia': BRITISH,
  'papua new guinea': [[[1939, 9, 3], END, 'allied']],
  'puerto rico': [[[1941, 12, 8], END, 'allied']],
  guam: [[[1941, 12, 8], [1941, 12, 10], 'allied'], [[1941, 12, 10], [1944, 8, 10], 'axis'], [[1944, 8, 10], END, 'allied']],
  egypt: [[[1940, 6, 10], END, 'allied']],
  'mesopotamia': [[[1941, 5, 31], END, 'allied']],
  iraq: [[[1941, 5, 31], END, 'allied']],
  // Vichy France's empire: with the Axis until the Allies (or the Free French) took it.
  'syria (france)': [[[1940, 6, 22], [1941, 7, 14], 'axis'], [[1941, 7, 14], END, 'allied']],
  'algeria (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 10], 'axis'], [[1942, 11, 10], END, 'allied']],
  'morocco (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 10], 'axis'], [[1942, 11, 10], END, 'allied']],
  tunisia: [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1943, 5, 13], 'axis'], [[1943, 5, 13], END, 'allied']],
  'french west africa': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 23], 'axis'], [[1942, 11, 23], END, 'allied']],
  'french equatorial africa': [[[1939, 9, 3], END, 'allied']],
  'french cameroons': [[[1939, 9, 3], END, 'allied']],
  'madagascar (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 6], 'axis'], [[1942, 11, 6], END, 'allied']],
  // Names in the 1945 snapshot.
  japan: [[[1937, 7, 7], [1945, 9, 2], 'axis']],
  korea: [[[1937, 7, 7], [1945, 8, 15], 'axis']],
  taiwan: [[[1937, 7, 7], [1945, 8, 15], 'axis']],
  indonesia: [[[1942, 3, 8], [1945, 8, 15], 'axis']],
  tonkin: [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  annam: [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  austria: [[[1938, 3, 12], [1945, 5, 8], 'axis']],
  'sri lanka': BRITISH,
  pakistan: BRITISH,
  bangladesh: BRITISH,
};

/** Each power in the side panel's lists, by side (the Soviet Union counted with the Allies throughout). */
const POWER_SIDE: Record<string, Side> = {
  'British Empire': 'allied', 'United Kingdom': 'allied', 'Soviet Union': 'allied', 'United States': 'allied',
  'Free China': 'allied', China: 'allied', Poland: 'allied', France: 'allied',
  'Empire of Japan': 'axis', Japan: 'axis', 'Nazi Germany': 'axis', Germany: 'axis', 'Fascist Italy': 'axis', Italy: 'axis',
};

/**
 * Where a country's change of side spread from - the invasion's first
 * ground, or the liberators' - by "name|new side". Without one, the change
 * grows out from the country's middle.
 */
const ORIGIN: Record<string, Pt> = {
  'poland|axis': [16.5, 52.5], 'france|axis': [5.5, 49.8], 'france|allied': [-0.6, 49.3],
  'belgium|axis': [6.1, 50.4], 'belgium|allied': [3, 50.7], 'netherlands|axis': [6.6, 52], 'netherlands|allied': [5.5, 51.4],
  'luxembourg|axis': [6.4, 49.8], 'denmark|axis': [9.4, 54.8], 'norway|axis': [10.7, 59.9], 'norway|allied': [10.7, 59.9],
  'greece|axis': [22.5, 41.3], 'greece|allied': [23.7, 38], 'yugoslavia|axis': [15.5, 46.3], 'yugoslavia|allied': [22.5, 44.2],
  'czechoslovakia|axis': [14.4, 50.1], 'albania|axis': [19.5, 41.3],
  'estonia|axis': [26, 57.6], 'latvia|axis': [22, 56.3], 'lithuania|axis': [22, 55], 'estonia|allied': [28, 59.4], 'latvia|allied': [27.5, 56.5], 'lithuania|allied': [26.5, 54.7],
  'italy|allied': [15.8, 38.2], 'romania|allied': [27.6, 47.2], 'bulgaria|allied': [27.9, 43.9],
  'philippines|axis': [120.5, 17], 'philippines|allied': [125, 11.2], 'malaysia|axis': [101.5, 6.5], 'malaysia|allied': [103.8, 1.3],
  'dutch east indies|axis': [117, 3], 'indonesia|axis': [117, 3], 'burma|axis': [98.5, 13], 'burma|allied': [94, 24],
  'hong kong|axis': [114.1, 22.5], 'french indo-china|axis': [106, 22.5], 'guam|axis': [144.8, 13.5],
  'libya|axis': [25, 31.6], 'tunisia|allied': [8.5, 36], 'algeria (france)|allied': [3, 36.7], 'morocco (france)|allied': [-7.6, 33.6],
  'ethiopia (italy)|allied': [36, 3.5], 'british somaliland|axis': [43.5, 10], 'syria (france)|allied': [35.5, 33],
};

// ------------------------------------------------------------ the fronts

/**
 * The main fronts, each followed through its key moments. Strengths are the
 * commonly cited figures for the armies engaged (men, not including air or
 * naval forces): e.g. Barbarossa 3.8 million Axis against 2.7 million Soviet
 * in the western districts; Kursk 780,000 German against 1.9 million Soviet;
 * Berlin 2.5 million Soviet against about 770,000 German.
 */
const FRONTS: Front[] = [
  {
    name: t('China'), allied: t('Chinese'), axis: t('Japanese'),
    keys: [
      [[1937, 7, 7], A(116.4, 38.2, 1_700_000), A(117.6, 39.6, 600_000)],
      [[1938, 10, 25], A(112.0, 29.4, 2_000_000), A(114.3, 30.9, 800_000)],
      [[1941, 6, 1], A(109.0, 29.5, 3_800_000), A(113.0, 31.0, 1_000_000)],
      [[1944, 6, 1], A(110.5, 26.0, 3_500_000), A(112.9, 28.2, 1_100_000)],
      [[1945, 8, 15], A(110.0, 27.0, 3_500_000), A(113.0, 28.5, 1_050_000)],
    ],
  },
  {
    name: t('Poland'), allied: t('Polish'), axis: t('German'),
    keys: [
      [[1939, 9, 1], A(19.5, 52.0, 950_000), A(17.2, 52.4, 1_500_000)],
      [[1939, 10, 6], A(21.5, 52.2, 300_000), A(20.4, 52.2, 1_500_000)],
    ],
  },
  {
    name: t('Western Front'), allied: t('Allied'), axis: t('German'),
    keys: [
      [[1939, 9, 7], A(5.6, 49.2, 2_800_000), A(7.4, 49.6, 2_000_000)],
      [[1940, 5, 10], A(4.4, 50.1, 3_300_000), A(6.4, 50.3, 3_350_000)],
      [[1940, 6, 22], A(2.0, 47.0, 1_500_000), A(3.0, 48.0, 3_000_000)],
    ],
  },
  {
    name: t('North Africa'), allied: t('British'), axis: t('Axis'),
    keys: [
      [[1940, 9, 13], A(27.2, 31.3, 36_000), A(25.6, 31.5, 150_000)],
      [[1941, 11, 18], A(23.8, 32.1, 118_000), A(22.6, 32.3, 119_000)],
      [[1942, 10, 23], A(29.3, 30.8, 195_000), A(28.6, 30.9, 116_000)],
      [[1943, 3, 1], A(10.2, 35.6, 500_000), A(9.6, 36.6, 250_000)],
      [[1943, 5, 13], A(10.5, 36.6, 500_000), A(10.2, 37.0, 230_000)],
    ],
  },
  {
    name: t('Eastern Front'), allied: t('Soviet'), axis: t('Axis'),
    keys: [
      [[1941, 6, 22], A(25.5, 52.5, 2_700_000), A(22.0, 52.0, 3_800_000)],
      [[1941, 12, 5], A(37.8, 55.7, 4_200_000), A(35.8, 55.3, 3_400_000)],
      [[1942, 11, 19], A(45.0, 48.6, 5_500_000), A(43.6, 49.0, 3_400_000)],
      [[1943, 7, 5], A(37.0, 51.7, 6_400_000), A(36.0, 51.3, 3_100_000)],
      [[1944, 6, 22], A(31.0, 54.4, 6_400_000), A(28.6, 54.0, 2_600_000)],
      [[1945, 1, 12], A(21.8, 52.0, 6_700_000), A(19.8, 52.2, 2_000_000)],
      [[1945, 4, 16], A(14.6, 52.5, 2_500_000), A(13.4, 52.5, 770_000)],
      [[1945, 5, 8], A(13.6, 52.5, 2_500_000), A(13.4, 52.5, 300_000)],
    ],
  },
  {
    name: t('Philippines'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1941, 12, 8], A(120.6, 14.6, 151_000), A(120.9, 15.4, 130_000)],
      [[1942, 5, 6], A(120.6, 14.4, 15_000), A(120.7, 14.7, 130_000)],
    ],
  },
  {
    name: t('Guadalcanal'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1942, 8, 7], A(160.2, -9.4, 11_000), A(159.8, -9.4, 2_800)],
      [[1942, 11, 15], A(160.1, -9.4, 40_000), A(159.9, -9.35, 30_000)],
      [[1943, 2, 9], A(160.0, -9.5, 60_000), A(159.9, -9.4, 10_000)],
    ],
  },
  {
    name: t('Saipan'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1944, 6, 15], A(145.72, 15.12, 71_000), A(145.78, 15.22, 31_000)],
      [[1944, 7, 9], A(145.75, 15.2, 71_000), A(145.82, 15.26, 3_000)],
    ],
  },
  {
    name: t('Leyte'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1944, 10, 20], A(125.1, 11.2, 200_000), A(124.7, 11.0, 55_000)],
      [[1944, 12, 26], A(124.9, 11.1, 250_000), A(124.5, 10.9, 60_000)],
    ],
  },
  {
    name: t('Iwo Jima'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1945, 2, 19], A(141.33, 24.75, 110_000), A(141.29, 24.79, 21_000)],
      [[1945, 3, 26], A(141.3, 24.78, 110_000), A(141.27, 24.8, 200)],
    ],
  },
  {
    name: t('Okinawa'), allied: t('American'), axis: t('Japanese'),
    keys: [
      [[1945, 4, 1], A(127.78, 26.35, 183_000), A(127.72, 26.2, 116_000)],
      [[1945, 6, 22], A(127.72, 26.15, 250_000), A(127.7, 26.1, 10_000)],
    ],
  },
  {
    name: t('Burma'), allied: t('Allied'), axis: t('Japanese'),
    keys: [
      [[1944, 3, 8], A(93.9, 24.8, 150_000), A(94.6, 24.4, 85_000)],
      [[1944, 7, 3], A(94.2, 24.5, 150_000), A(95.0, 24.0, 30_000)],
      [[1945, 5, 3], A(96.2, 16.9, 300_000), A(96.6, 17.6, 60_000)],
    ],
  },
  {
    name: t('Italy'), allied: t('Allied'), axis: t('German'),
    keys: [
      [[1943, 7, 10], A(14.4, 37.3, 160_000), A(14.8, 37.6, 230_000)],
      [[1943, 9, 9], A(14.8, 40.5, 190_000), A(14.9, 40.8, 100_000)],
      [[1944, 1, 22], A(13.9, 41.3, 400_000), A(13.7, 41.6, 400_000)],
      [[1944, 8, 25], A(11.3, 43.6, 600_000), A(11.2, 44.1, 400_000)],
      [[1945, 4, 9], A(11.6, 44.2, 600_000), A(11.4, 44.6, 400_000)],
      [[1945, 5, 2], A(11.4, 45.2, 600_000), A(11.3, 45.6, 250_000)],
    ],
  },
  {
    name: t('Western Front'), allied: t('Allied'), axis: t('German'),
    keys: [
      [[1944, 6, 6], A(-0.6, 49.3, 156_000), A(-0.4, 49.1, 380_000)],
      [[1944, 8, 25], A(2.3, 48.9, 2_000_000), A(3.5, 49.5, 300_000)],
      [[1944, 12, 16], A(5.4, 50.0, 3_700_000), A(6.0, 50.2, 1_000_000)],
      [[1945, 3, 7], A(6.9, 50.6, 4_000_000), A(7.6, 50.7, 800_000)],
      [[1945, 5, 8], A(10.5, 51.5, 4_500_000), A(11.5, 51.8, 300_000)],
    ],
  },
];


export const WW2: WarDef = {
  sideOf: (name, moment) => spellSide(SPELLS, name, moment),
  origin: ORIGIN,
  fronts: FRONTS,
  drawLines,
  powerSide: POWER_SIDE,
  key: { allied: t('the Allies, and lands they held'), axis: t('the Axis, and lands it occupied') },
  sources: [
    { label: t('Sides and occupations'), cite: t('Dates of entry, occupation, liberation and surrender from the campaigns’ standard histories; front lines approximate, from the campaign maps') },
    { label: t('Armies on the fronts'), cite: t('Commonly cited strengths of the forces engaged (Wikipedia campaign articles, after Glantz and others); approximate') },
    { label: t('Men under arms'), cite: t('Mark Harrison (ed.), The Economics of World War II (1998); China and pre-war years estimated') },
  ],
};
