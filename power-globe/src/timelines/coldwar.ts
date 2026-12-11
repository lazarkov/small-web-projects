import { t } from '../i18n';
import type { SurfacePainter } from '../texture';
import { A, fillWithin, frontLine, lineAt, spellSide, type Front, type Pt, type Side, type Spell, type WarDef, type YMD } from './war';

/**
 * The Cold War on the globe: NATO in blue from the day each member joined,
 * the Warsaw Pact in red (and, from 1948, the Soviet bloc that became it) -
 * West Berlin a blue island inside East Germany - and the hot wars of the
 * Cold War fought out along their fronts: Korea's line sweeping from Pusan to
 * the Yalu and back to the 38th parallel, Vietnam to the fall of Saigon, the
 * Soviet war in Afghanistan.
 */

const END: YMD = [1992, 1, 1];
const nato = (from: YMD): Spell[] => [[from, END, 'allied']];
const bloc = (from: YMD, to: YMD): Spell[] => [[from, to, 'axis']];
const FOUNDED: YMD = [1949, 4, 4];
const PACT_ENDS: YMD = [1991, 7, 1];
/** The Soviet bloc from the Czechoslovak coup of February 1948, the Pact from May 1955. */
const BLOC: YMD = [1948, 2, 25];

/** By the border snapshots' names (1945 until 1960, then 1960), lower case. */
const SPELLS: Record<string, Spell[]> = {
  'united states': nato(FOUNDED),
  canada: nato(FOUNDED),
  'united kingdom': nato(FOUNDED),
  france: nato(FOUNDED),
  italy: nato(FOUNDED),
  netherlands: nato(FOUNDED),
  belgium: nato(FOUNDED),
  luxembourg: nato(FOUNDED),
  denmark: nato(FOUNDED),
  norway: nato(FOUNDED),
  iceland: nato(FOUNDED),
  portugal: nato(FOUNDED),
  greece: nato([1952, 2, 18]),
  turkey: nato([1952, 2, 18]),
  'west germany': nato([1955, 5, 9]),
  'germany (usa)': nato([1955, 5, 9]),
  'germany (uk)': nato([1955, 5, 9]),
  'germany (france)': nato([1955, 5, 9]),
  spain: nato([1982, 5, 30]),
  ussr: bloc(BLOC, [1991, 12, 25]),
  poland: bloc(BLOC, PACT_ENDS),
  czechoslovakia: bloc(BLOC, PACT_ENDS),
  hungary: bloc(BLOC, PACT_ENDS),
  romania: bloc(BLOC, PACT_ENDS),
  bulgaria: bloc(BLOC, PACT_ENDS),
  albania: bloc(BLOC, [1968, 9, 13]),
  // East Germany left the Pact in September 1990 and joined NATO with reunification on 3 October.
  'east germany': [[BLOC, [1990, 9, 24], 'axis'], [[1990, 10, 3], END, 'allied']],
  'germany (soviet)': bloc(BLOC, [1990, 9, 24]),
  // 1991, on the 1994 borders: united Germany in NATO; the Soviet republics leave the Union -
  // the Baltic states recognised independent on 6 September, the rest on 25 December, when Gorbachev resigned and the Soviet flag came down.
  germany: nato([1990, 10, 3]),
  'czech republic': bloc(BLOC, PACT_ENDS),
  slovakia: bloc(BLOC, PACT_ENDS),
  russia: bloc(BLOC, [1991, 12, 25]),
  ...Object.fromEntries(
    ['ukraine', 'belarus', 'moldova', 'georgia', 'armenia', 'azerbaijan', 'kazakhstan', 'uzbekistan', 'turkmenistan', 'kyrgyzstan', 'tajikistan']
      .map((n) => [n, bloc(BLOC, [1991, 12, 25])])
  ),
  ...Object.fromEntries(['estonia', 'latvia', 'lithuania'].map((n) => [n, bloc(BLOC, [1991, 9, 6])])),
};

const POWER_SIDE: Record<string, Side> = {
  'United States': 'allied', 'United Kingdom': 'allied', France: 'allied', 'West Germany': 'allied', Italy: 'allied', Canada: 'allied',
  'Soviet Union': 'axis', Poland: 'axis', 'East Germany': 'axis',
};

/** Where joining spread from: the capital that signed. */
const ORIGIN: Record<string, Pt> = {
  'greece|allied': [23.7, 37.98], 'turkey|allied': [32.85, 39.93], 'west germany|allied': [7.1, 50.73], 'spain|allied': [-3.7, 40.42],
  'east germany|allied': [13.4, 52.52], 'germany (usa)|allied': [7.1, 50.73], 'germany (uk)|allied': [7.1, 50.73], 'germany (france)|allied': [7.1, 50.73],
  'czechoslovakia|axis': [14.42, 50.09],
  'germany|allied': [13.4, 52.52],
};

// ------------------------------------------------------------ the hot wars' armies

const FRONTS: Front[] = [
  {
    name: t('Korean War'), allied: t('UN Command'), axis: t('Communist'),
    keys: [
      [[1950, 6, 25], A(127.0, 37.3, 98_000), A(127.0, 38.3, 135_000)],
      [[1950, 9, 15], A(128.7, 35.6, 140_000), A(128.3, 36.1, 98_000)],
      [[1950, 11, 24], A(126.2, 39.9, 300_000), A(126.4, 40.6, 300_000)],
      [[1951, 1, 15], A(127.3, 36.9, 365_000), A(127.3, 37.4, 486_000)],
      [[1951, 7, 10], A(127.3, 37.95, 554_000), A(127.3, 38.6, 900_000)],
      [[1953, 7, 27], A(127.3, 37.95, 932_000), A(127.3, 38.6, 1_340_000)],
    ],
  },
  {
    name: t('Vietnam War'), allied: t('US & South Vietnamese'), axis: t('North Vietnamese & Viet Cong'),
    keys: [
      [[1965, 3, 8], A(107.3, 15.6, 600_000), A(106.4, 16.9, 230_000)],
      [[1968, 1, 30], A(107.3, 15.6, 1_400_000), A(106.4, 16.9, 450_000)],
      [[1973, 3, 29], A(107.3, 14.0, 1_100_000), A(106.6, 15.0, 300_000)],
      [[1975, 4, 30], A(106.9, 10.8, 400_000), A(106.4, 11.4, 300_000)],
    ],
  },
  {
    name: t('Soviet-Afghan War'), allied: t('Mujahideen'), axis: t('Soviet'),
    keys: [
      [[1979, 12, 27], A(70.4, 34.9, 100_000), A(69.0, 34.4, 80_000)],
      [[1985, 6, 1], A(70.4, 34.9, 200_000), A(69.0, 34.4, 115_000)],
      [[1988, 5, 15], A(70.4, 34.9, 200_000), A(69.0, 34.4, 100_000)],
      [[1989, 2, 15], A(70.4, 34.9, 150_000), A(69.0, 34.4, 10_000)],
    ],
  },
];

// ------------------------------------------------------------ the fronts

// Korea, west to east: the North (and from November 1950 China) north of the line.
const KOREA: [YMD, Pt[]][] = [
  [[1950, 6, 25], [[124.6, 38.0], [125.8, 38.0], [126.8, 38.0], [127.8, 38.1], [128.6, 38.3]]],
  [[1950, 8, 1], [[127.9, 34.8], [128.4, 35.3], [128.5, 36.0], [128.9, 36.25], [129.4, 36.05]]],
  [[1950, 9, 15], [[127.9, 34.8], [128.4, 35.3], [128.5, 36.0], [128.9, 36.25], [129.4, 36.05]]],
  [[1950, 9, 30], [[124.6, 38.0], [125.8, 38.0], [126.8, 38.0], [127.8, 38.1], [128.6, 38.3]]],
  [[1950, 11, 24], [[124.3, 39.9], [125.6, 40.1], [126.6, 40.7], [128.5, 41.4], [129.7, 41.4]]],
  [[1951, 1, 15], [[126.6, 37.0], [127.2, 37.0], [127.8, 37.1], [128.5, 37.2], [129.3, 37.3]]],
  [[1951, 4, 1], [[126.4, 37.8], [127.0, 38.0], [127.6, 38.2], [128.2, 38.3], [128.7, 38.4]]],
  [[1953, 7, 27], [[126.1, 37.75], [126.7, 37.95], [127.5, 38.3], [128.1, 38.3], [128.6, 38.6]]],
];
const KOREA_NAMES = ['Korea (USA)', 'Korea (USSR)', 'Korea, Republic of', "Korea, Democratic People's Republic of"];

// Vietnam, west to east: the North north of the line - the 17th parallel, then the spring offensive of 1975.
const VIETNAM: [YMD, Pt[]][] = [
  [[1965, 3, 8], [[100, 17.0], [110, 17.0]]],
  [[1975, 3, 10], [[100, 17.0], [110, 17.0]]],
  [[1975, 3, 31], [[100, 15.2], [110, 15.2]]],
  [[1975, 4, 15], [[100, 11.8], [110, 11.8]]],
  [[1975, 4, 30], [[100, 8.3], [110, 8.3]]],
];

/** West Berlin: an island of the West inside East Germany. */
const WEST_BERLIN: Pt[] = [[13.09, 52.42], [13.5, 52.4], [13.47, 52.62], [13.15, 52.62]];

const at = (d: YMD) => d[0] + ((d[1] - 1) * 30.44 + d[2] - 1) / 365.25;

function drawLines(_canvas: HTMLCanvasElement, m: number, color: Record<Side, string>, painter: SurfacePainter): void {
  const ctx = painter.canvas.getContext('2d');
  if (!ctx) return;
  if (m >= at(FOUNDED) && m < at([1990, 10, 3])) fillWithin(painter, ['East Germany', 'Germany (Soviet)'], WEST_BERLIN, color.allied);
  const korea = lineAt(KOREA, m);
  if (korea) {
    const w = korea[0];
    const e = korea[korea.length - 1];
    fillWithin(painter, KOREA_NAMES, [...korea, [131, e[1]], [131, 43.5], [123, 43.5], [123, w[1]]], color.axis);
    fillWithin(painter, KOREA_NAMES, [...korea, [131, e[1]], [131, 33], [123, 33], [123, w[1]]], color.allied);
    frontLine(ctx, korea);
  }
  const vietnam = lineAt(VIETNAM, m);
  if (vietnam && m < at([1975, 4, 30])) {
    const lat = vietnam[0][1];
    fillWithin(painter, ['Vietnam'], [[100, lat], [110, lat], [110, 24], [100, 24]], color.axis);
    fillWithin(painter, ['Vietnam'], [[100, lat], [110, lat], [110, 8], [100, 8]], color.allied);
    frontLine(ctx, vietnam);
  }
  // Afghanistan under Soviet occupation.
  if (m >= at([1979, 12, 27]) && m < at([1989, 2, 15])) fillWithin(painter, ['Afghanistan'], [[59, 28], [76, 28], [76, 39.5], [59, 39.5]], color.axis);
}

export const COLD_WAR: WarDef = {
  sideOf: (name, moment) => spellSide(SPELLS, name, moment),
  origin: ORIGIN,
  fronts: FRONTS,
  drawLines,
  powerSide: POWER_SIDE,
  key: { allied: t('NATO, from the day each member joined'), axis: t('the Warsaw Pact (from 1955), and the Soviet bloc before it') },
  sources: [
    { label: t('NATO and the Warsaw Pact'), cite: t('Dates of accession and withdrawal from the treaties; each country coloured whole') },
    { label: t('Fronts and armies'), cite: t('Korea, Vietnam and Afghanistan from the campaign maps and commonly cited troop strengths (Wikipedia); approximate') },
    { label: t('Population and GDP'), cite: t('Maddison Project, in 1990 international (Geary-Khamis) dollars; UN population estimates') },
  ],
};
