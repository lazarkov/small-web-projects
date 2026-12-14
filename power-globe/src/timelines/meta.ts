import HISTORY_INDEX from './history-index.json';
import SOLAR_INDEX from './solar-index.json';
import TOKYO_INDEX from './tokyo-index.json';
import NEW_YORK_INDEX from './new-york-index.json';
import PARIS_INDEX from './paris-index.json';
import SHANGHAI_INDEX from './shanghai-index.json';
import SAN_FRANCISCO_INDEX from './san-francisco-index.json';
import LOS_ANGELES_INDEX from './los-angeles-index.json';
import LONDON_INDEX from './london-index.json';

/**
 * What each timeline is called and how it is found: the picker reads it, and
 * so does the build, which writes one indexable page per timeline
 * (scripts/seo-pages.ts). Keep it free of browser code - it runs in Node too.
 */

export interface TimelineMeta {
  id: string;
  /** Older ids that still open this timeline. */
  aliases?: string[];
  title: string;
  /** "1700–2025" */
  span: string;
  summary: string;
  /** Extra words the picker's search should match. */
  keywords: string;
}

export interface TimelineSeo {
  /** The page's path: /<slug>/. */
  slug: string;
  /** <title>: what a search result shows, about 60 characters. */
  titleTag: string;
  /** Meta description: 140-160 characters, written for a search result. */
  description: string;
  /** What the page is about, for structured data. */
  about: { name: string; wikipedia: string };
  /** Searches the page should answer, worked into its introduction. */
  intro: string;
}

export const POWER_META: TimelineMeta = {
  id: 'power',
  title: 'Power of Nations',
  span: '1700–2025',
  summary:
    'Each country’s share of world power - wealth, population, the military, nuclear arms, trade and technology - with empires, flags and borders as they were.',
  keywords: 'gdp economy military empire war countries geopolitics realist technology crash',
};

export const SCIENCE_META: TimelineMeta = {
  id: 'science',
  aliases: ['scientists', 'discoveries'],
  title: 'Science & Discovery',
  span: '3200 BC – today',
  summary:
    'The great discoveries of mathematics, science, medicine and engineering, and the people who made them - when they were born, when they lived, and what they found.',
  keywords:
    'stem science physics mathematics maths chemistry medicine biology astronomy scientists mathematicians physicists chemists astronomers doctors engineers inventors discoveries milestones greece egypt babylon newton einstein',
};

/** The Solar System: deep time, drawn as a solar system, not a globe (src/timelines/solar.ts). */
export const SOLAR_META = SOLAR_INDEX as unknown as TimelineMeta & { seo: TimelineSeo };
/**
 * The cities in 3D, grown through the years (src/timelines/city.ts; each
 * city's meta in src/timelines/<id>-index.json, written by its history build).
 */
export const CITY_IDS = ['tokyo', 'new-york', 'paris', 'shanghai', 'san-francisco', 'los-angeles', 'london'] as const;
export type CityId = (typeof CITY_IDS)[number];
export type CityMeta = TimelineMeta & { seo: TimelineSeo; view?: number[] };
export const CITY_META: Record<CityId, CityMeta> = {
  tokyo: TOKYO_INDEX as unknown as CityMeta,
  'new-york': NEW_YORK_INDEX as unknown as CityMeta,
  paris: PARIS_INDEX as unknown as CityMeta,
  shanghai: SHANGHAI_INDEX as unknown as CityMeta,
  'san-francisco': SAN_FRANCISCO_INDEX as unknown as CityMeta,
  'los-angeles': LOS_ANGELES_INDEX as unknown as CityMeta,
  london: LONDON_INDEX as unknown as CityMeta,
};
/** Tokyo: a city in 3D, grown through the years (src/timelines/tokyo.ts). */
export const TOKYO_META = CITY_META.tokyo;

export const HISTORY_META = HISTORY_INDEX as unknown as (TimelineMeta & {
  iso: string;
  polities: string[];
  view: [number, number];
  scale: number[];
  start: number;
  /** Thematic timelines carry their page's search fields with their data. */
  seo?: TimelineSeo;
})[];

/**
 * The timelines the picker lists before anything is typed; every other one
 * is found by searching (and still has its own page, linked from each page).
 */
export const FEATURED = ['usa', 'ww2', 'rome', 'presidents', 'power'];

/**
 * The picker's order: what US visitors are most likely to want first. Ids
 * not listed follow, in data order.
 */
export const PICKER_ORDER = [
  'usa', 'ww2', 'rome', 'presidents', 'civil-war', 'power', 'us-expansion', 'egypt', 'ww1',
  'space', 'solar', 'science', 'exploration', 'cold-war', 'empires', 'civil-rights', 'native-nations',
  'uk', 'china', 'russia', 'canada', 'germany',
];
export const byPickerOrder = <T extends { id: string }>(list: T[]): T[] => {
  const rank = (id: string) => {
    const i = PICKER_ORDER.indexOf(id);
    return i < 0 ? PICKER_ORDER.length : i;
  };
  return [...list].sort((a, b) => rank(a.id) - rank(b.id));
};

export const ALL_META: TimelineMeta[] = byPickerOrder([POWER_META, SCIENCE_META, SOLAR_META, ...CITY_IDS.map((id) => CITY_META[id]), ...HISTORY_META]);

export const SITE = {
  name: 'Timelines',
  titleTag: 'Timelines: Interactive History on a 3D Globe',
  description:
    'Travel through history on a realistic 3D globe: U.S. history, World War II, the Roman Empire, the presidents, space, the Solar System and more.',
  intro:
    'Timelines is a free, interactive time machine. Pick a story, drag the slider through the years and watch borders, empires and cities change on a realistic globe - or press Play for a guided tour that flies to each turning point and tells its story.',
};

export const SEO: Record<string, TimelineSeo> = {
  power: {
    slug: 'power-of-nations',
    titleTag: 'Power of Nations 1700–2025: Interactive World Power Map',
    description:
      'Which countries ruled the world? Watch world power shift from 1700 to today on a 3D globe: empires, GDP, armies, nuclear arms, trade and technology.',
    about: { name: 'Great power', wikipedia: 'https://en.wikipedia.org/wiki/Great_power' },
    intro:
      'An interactive map of the great powers from 1700 to 2025. Each country’s share of world power is scored every year from its economy, population, armed forces, military spending, nuclear arsenal, trade and technology, and empires are drawn with the colonies they ruled. Follow the rise and fall of the British Empire, the United States, Russia and the Soviet Union, Japan and China, with the wars, revolutions and stock market crashes that moved them.',
  },
  science: {
    slug: 'science-and-discovery',
    titleTag: 'History of Science Timeline: Great Discoveries and Scientists',
    description:
      'The history of science on a 3D globe: 81 great discoveries from Sumerian writing to AlphaFold, and the scientists who made them - when and where they lived.',
    about: { name: 'History of science', wikipedia: 'https://en.wikipedia.org/wiki/History_of_science' },
    intro:
      'A timeline of the history of science, mathematics, medicine and engineering, from the first writing in Sumer and the pyramids of Egypt through Greek geometry, the scientific revolution and the age of electricity to DNA, the transistor and artificial intelligence. Every scientist and mathematician is shown from birth to death, so you can see who was alive at the same time - and each discovery is placed where it was made.',
  },
  usa: {
    // Was /history-of-america/ (redirected in vercel.json).
    slug: 'us-history',
    titleTag: 'U.S. History Timeline: Interactive Map from 1050 to Today',
    description:
      'U.S. history on a 3D globe: from Cahokia to independence, the Civil War, the world wars and 9/11, with every president and the borders of each era.',
    about: { name: 'History of the United States', wikipedia: 'https://en.wikipedia.org/wiki/History_of_the_United_States' },
    intro:
      'An interactive timeline of American history: Native American civilisations, the colonies, the Revolution and the Declaration of Independence, westward expansion, the Civil War and the end of slavery, the world wars, civil rights, the Moon landing and the 21st century. Every US president is shown across their years in office, and the map shows the borders of each era.',
  },
  canada: {
    slug: 'history-of-canada',
    titleTag: 'History of Canada: Interactive Timeline, Map & Prime Ministers',
    description:
      'The history of Canada on a 3D globe: the Norse, New France, Confederation, Vimy Ridge and Nunavut, with every prime minister and the borders of each era.',
    about: { name: 'History of Canada', wikipedia: 'https://en.wikipedia.org/wiki/History_of_Canada' },
    intro:
      'An interactive timeline of Canadian history: Indigenous peoples and the Norse at L’Anse aux Meadows, New France and the fur trade, British rule, Confederation in 1867, the railway to the Pacific, the world wars, the Quiet Revolution and modern Canada. Every prime minister is shown across their years in office, and the map shows the borders of each era.',
  },
  uk: {
    slug: 'history-of-the-united-kingdom',
    titleTag: 'History of the UK: Interactive Timeline, Map, Monarchs & PMs',
    description:
      'The history of Britain on a 3D globe: Roman Britain, 1066, Magna Carta, the Tudors, empire, the world wars and Brexit, with its monarchs and prime ministers.',
    about: { name: 'History of the United Kingdom', wikipedia: 'https://en.wikipedia.org/wiki/History_of_the_United_Kingdom' },
    intro:
      'An interactive timeline of British history, from the Roman conquest and the Norman invasion of 1066 through Magna Carta, the Tudors, the Civil War, the union of England and Scotland, the Industrial Revolution and the British Empire to the world wars, the NHS and Brexit. The kings and queens of England and Britain and the major prime ministers are shown across their years in power.',
  },
  china: {
    slug: 'history-of-china',
    titleTag: 'History of China: Interactive Timeline, Map & Dynasties',
    description:
      '3,500 years of Chinese history on a 3D globe: the Shang, the first emperor, the Silk Road, the great dynasties, Mao and China’s rise, with historical borders.',
    about: { name: 'History of China', wikipedia: 'https://en.wikipedia.org/wiki/History_of_China' },
    intro:
      'An interactive timeline of Chinese history and its dynasties: the Shang and Zhou, Qin Shi Huang and the Great Wall, the Han and the Silk Road, the Tang, Song, Yuan, Ming and Qing, the Opium Wars, the Republic, Mao Zedong and the People’s Republic, and China’s reform and rise. The map shows the borders of each dynasty and era.',
  },
  russia: {
    slug: 'history-of-russia',
    titleTag: 'History of Russia: Interactive Timeline, Map & Rulers',
    description:
      'The history of Russia on a 3D globe: Kievan Rus’, the tsars, Peter the Great, the revolution and the Soviet Union, with every ruler from princes to presidents.',
    about: { name: 'History of Russia', wikipedia: 'https://en.wikipedia.org/wiki/History_of_Russia' },
    intro:
      'An interactive timeline of Russian history: Rurik and Kievan Rus’, the Mongol invasion, Muscovy and Ivan the Terrible, Peter the Great and Catherine the Great, Napoleon’s invasion, the 1917 revolution, Lenin and Stalin, the Soviet Union and the Cold War, and the Russian Federation. Every tsar, Soviet leader and president is shown across their years in power.',
  },
  germany: {
    slug: 'history-of-germany',
    titleTag: 'History of Germany: Interactive Timeline, Map & Leaders',
    description:
      'The history of Germany on a 3D globe: the Teutoburg Forest, Charlemagne, the Holy Roman Empire, Luther, Prussia, two world wars, division and reunification.',
    about: { name: 'History of Germany', wikipedia: 'https://en.wikipedia.org/wiki/History_of_Germany' },
    intro:
      'An interactive timeline of German history: the Germanic tribes and Rome, Charlemagne and the Holy Roman Empire, the Reformation and the Thirty Years’ War, Prussia and Frederick the Great, unification under Bismarck, the First World War, the Weimar Republic, Nazi Germany and the Second World War, the Berlin Wall and reunification. Its emperors, kings and chancellors are shown across their years in power.',
  },
};

// Thematic timelines bring their own search fields.
for (const m of HISTORY_META) if (m.seo) SEO[m.id] = m.seo;
SEO.solar = SOLAR_META.seo;
for (const id of CITY_IDS) SEO[id] = CITY_META[id].seo;

/**
 * Each event's path under its timeline: /world-war-2/1941-attack-on-pearl-harbor/.
 * The build writes a page per event and the app opens the card a page names,
 * so both must slug the same list the same way: in data order, a repeat gets
 * -2, -3.
 */
export function eventSlugs(events: readonly { year: number; title: string }[]): string[] {
  const seen = new Map<string, number>();
  return events.map((e) => {
    // Deep time (the Solar System) goes by its name alone: /the-moon-is-born/.
    const year = e.year < -100_000 ? '' : e.year < 0 ? `${-e.year}-bc` : String(e.year);
    const words = e.title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const base = (year ? `${year}-${words}` : words).slice(0, 80).replace(/-$/, '');
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}
