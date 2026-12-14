// The history of Tokyo: from Edo's castle to the megacity. Events as for the
// history timelines (scripts/lib/histories.mjs), plus, for the city stage:
//   view    [lon, lat, distance (10 m units), heading (deg, 0 = camera looking north), pitch (deg above the horizon)]
//           where the camera goes for the card
//   moment  an id the stage's layers act out (e.g. 'meireki-fire'), optional
//   when    [month, day, UTC hour] (Japan is UTC+9; dates before 1873 converted to the Gregorian calendar)
// The side panel gets `panel`: population, city area and the tallest structure by year.
export const TOKYO = {
  id: 'tokyo',
  title: 'History of Tokyo',
  span: '1457 – today',
  summary: 'From Ōta Dōkan’s castle and the Tokugawa capital of Edo to the fires, the earthquake, the war, the Olympics and the world’s largest metropolis - in 3D.',
  keywords: 'tokyo edo history japan city shogun tokugawa castle meiji ginza earthquake 1923 air raid 1945 olympics 1964 shinkansen tokyo tower skytree skyline',
  seo: {
    slug: 'history-of-tokyo',
    titleTag: 'History of Tokyo: Interactive 3D City Timeline from Edo to Today',
    description: 'Watch Tokyo grow in 3D, from Edo Castle and the Tokugawa city through Meiji, the 1923 earthquake and the war to the 1964 Olympics, the Skytree and the skyline of today.',
    about: { name: 'History of Tokyo', wikipedia: 'https://en.wikipedia.org/wiki/History_of_Tokyo' },
    intro: 'An interactive 3D history of Tokyo. It starts with the castle Ōta Dōkan built above a marshy inlet in 1457 and follows the Tokugawa capital of Edo, a city of a million people, through fire, earthquake and war to the megacity of 37 million.',
  },
  leaders: [
    ['Ōta Dōkan', 'Lord of Edo Castle', 1457, 1486],
    ['The Later Hōjō clan', 'Lords of Edo (ruling from Odawara)', 1524, 1590],
    ['Tokugawa Ieyasu', 'Lord of Edo, shōgun from 1603', 1590, 1605],
    ['Tokugawa Hidetada', 'Shōgun', 1605, 1623], ['Tokugawa Iemitsu', 'Shōgun', 1623, 1651],
    ['Tokugawa Ietsuna', 'Shōgun', 1651, 1680], ['Tokugawa Tsunayoshi', 'Shōgun', 1680, 1709],
    ['Tokugawa Ienobu', 'Shōgun', 1709, 1712], ['Tokugawa Ietsugu', 'Shōgun', 1713, 1716],
    ['Tokugawa Yoshimune', 'Shōgun', 1716, 1745], ['Tokugawa Ieshige', 'Shōgun', 1745, 1760],
    ['Tokugawa Ieharu', 'Shōgun', 1760, 1786], ['Tokugawa Ienari', 'Shōgun', 1787, 1837],
    ['Tokugawa Ieyoshi', 'Shōgun', 1837, 1853], ['Tokugawa Iesada', 'Shōgun', 1853, 1858],
    ['Tokugawa Iemochi', 'Shōgun', 1858, 1866], ['Tokugawa Yoshinobu', 'Shōgun', 1867, 1867],
    ['Matsuda Hideo', 'Mayor of Tokyo City', 1898, 1903], ['Ozaki Yukio', 'Mayor of Tokyo City', 1903, 1912],
    ['Sakatani Yoshirō', 'Mayor of Tokyo City', 1912, 1915], ['Okuda Yoshito', 'Mayor of Tokyo City', 1915, 1917],
    ['Tajiri Inajirō', 'Mayor of Tokyo City', 1918, 1920], ['Gotō Shinpei', 'Mayor of Tokyo City', 1920, 1923],
    ['Nagata Hidejirō', 'Mayor of Tokyo City', 1923, 1924],
    ['Ōdachi Shigeo', 'Governor of Tokyo (appointed)', 1943, 1944],
    ['Seiichirō Yasui', 'Governor of Tokyo', 1947, 1959], ['Ryōtarō Azuma', 'Governor of Tokyo', 1959, 1967],
    ['Ryōkichi Minobe', 'Governor of Tokyo', 1967, 1979], ['Shunichi Suzuki', 'Governor of Tokyo', 1979, 1995],
    ['Yukio Aoshima', 'Governor of Tokyo', 1995, 1999], ['Shintaro Ishihara', 'Governor of Tokyo', 1999, 2012],
    ['Naoki Inose', 'Governor of Tokyo', 2012, 2013], ['Yōichi Masuzoe', 'Governor of Tokyo', 2014, 2016],
    ['Yuriko Koike', 'Governor of Tokyo', 2016, null],
  ],
  // For the side panel. population: Edo, then Tokyo City (15 wards, 35 from 1932), Tokyo Metropolis from 1943 (the
  // Greater Tokyo area, about 37 million today, is told in the cards). area: the city proper (Edo within the
  // 1818 vermilion line, Tokyo City, then the 23 special wards, which grow with reclaimed land).
  panel: {
    population: [
      [1457, 10000], [1590, 30000], [1600, 150000], [1657, 500000], [1695, 800000], [1721, 1000000], [1800, 1150000],
      [1850, 1150000], [1873, 600000], [1880, 1100000], [1900, 1500000], [1920, 2170000], [1932, 5300000],
      [1940, 6780000], [1945, 3490000], [1950, 6280000], [1955, 8040000], [1960, 9680000], [1970, 11410000],
      [1980, 11620000], [1990, 11860000], [2000, 12060000], [2010, 13160000], [2020, 14050000], [2025, 14200000],
    ],
    area: [
      [1590, 2], [1640, 30], [1670, 44], [1720, 70], [1818, 79], [1889, 81], [1920, 81], [1932, 551], [1936, 571],
      [1947, 570], [1970, 577], [1990, 617], [2025, 628],
    ],
    tallest: [
      [1457, 15, 'Edo Castle tower'], [1607, 48, 'Edo Castle keep (Keichō)'],
      [1638, 58, 'Edo Castle keep (Kan’ei), on its stone base'], [1657, 36, 'Kan’ei-ji five-storey pagoda, Ueno'],
      [1890, 52, 'Ryōunkaku, Asakusa'], [1923, 36, 'Kan’ei-ji five-storey pagoda, Ueno'],
      [1936, 65, 'National Diet Building'], [1958, 333, 'Tokyo Tower'], [2012, 634, 'Tokyo Skytree'],
    ],
  },
  events: [
    { year: 1457, title: 'Ōta Dōkan builds Edo Castle', place: 'Edo', lon: 139.754, lat: 35.688, article: 'Ōta Dōkan', story: 'The samurai and poet Ōta Dōkan built a castle on a bluff above the marshy Hibiya inlet, where a fishing village called Edo, "estuary", stood at the mouth of the rivers.', view: [139.754, 35.688, 220, 200, 32] },
    { year: 1590, title: 'Tokugawa Ieyasu enters Edo', place: 'Edo Castle', lon: 139.754, lat: 35.688, article: 'Tokugawa Ieyasu', story: 'Toyotomi Hideyoshi gave Tokugawa Ieyasu the eight provinces of the Kantō. He chose the run-down castle of Edo as his seat and began draining marshes and cutting canals.', when: [8, 30, 1], view: [139.758, 35.684, 500, 220, 35] },
    { year: 1592, title: 'Filling the Hibiya inlet', place: 'Hibiya', lon: 139.757, lat: 35.675, article: 'Hibiya Park', story: 'Ieyasu’s men cut down the Kanda hill and dumped the earth into the Hibiya inlet below the castle. The new flat land became the merchant and samurai quarters of the growing town.', view: [139.76, 35.677, 450, 330, 35] },
    { year: 1603, title: 'The Tokugawa shogunate', place: 'Edo', lon: 139.754, lat: 35.688, article: 'Tokugawa shogunate', story: 'The emperor named Ieyasu shōgun. From Edo the Tokugawa ruled Japan in peace for 265 years, while the emperor stayed in Kyoto.', when: [3, 24, 3], view: [139.765, 35.682, 900, 250, 40] },
    { year: 1603, title: 'Nihonbashi', place: 'Nihonbashi', lon: 139.7745, lat: 35.684, article: 'Nihonbashi', story: 'A wooden bridge was thrown over the new Nihonbashi canal. It became the point from which all distances in Japan were measured and the start of the Tōkaidō and the other Five Routes.', view: [139.7745, 35.684, 110, 200, 30] },
    { year: 1607, title: 'The great keep of Edo Castle', place: 'Edo Castle', lon: 139.7545, lat: 35.6884, article: 'Edo Castle', story: 'A towering keep rose over the castle in 1607; the third shōgun, Iemitsu, raised a new one in 1638, the tallest keep in Japan, in the middle of the largest castle in the world.', view: [139.7545, 35.6884, 160, 300, 25] },
    { year: 1617, title: 'The Yoshiwara', place: 'Nihonbashi', lon: 139.783, lat: 35.686, article: 'Yoshiwara', story: 'The shogunate licensed a walled pleasure quarter, the Yoshiwara. After the fire of 1657 it moved north of Asakusa, where its teahouses, courtesans and fashions inspired a century of prints and plays.', view: [139.783, 35.686, 200, 30, 35] },
    { year: 1635, title: 'Sankin-kōtai', place: 'Edo', lon: 139.762, lat: 35.682, article: 'Sankin-kōtai', story: 'Iemitsu ordered every daimyō to live in Edo every other year and to leave his family there. Their great walled mansions around the castle and their processions filled the city with samurai.', view: [139.762, 35.682, 450, 300, 35] },
    { year: 1649, title: 'Sensō-ji and Asakusa', place: 'Asakusa', lon: 139.7967, lat: 35.7148, article: 'Sensō-ji', story: 'Iemitsu rebuilt the main hall of Sensō-ji, Edo’s oldest temple, founded in 645. Pilgrims, stalls and theatres made Asakusa the city’s favourite place of fun.', view: [139.7967, 35.7135, 140, 0, 28] },
    { year: 1657, title: 'The Great Fire of Meireki', place: 'Edo', lon: 139.765, lat: 35.688, article: 'Great Fire of Meireki', story: 'Over three days a wind-driven fire burned most of Edo and its castle. Tens of thousands died, perhaps 100,000. The keep was never rebuilt; the city was replanned with firebreaks and spread across the Sumida.', when: [3, 2, 5], view: [139.765, 35.69, 1600, 220, 42], moment: 'meireki-fire' },
    { year: 1721, title: 'A city of a million', place: 'Edo', lon: 139.775, lat: 35.69, article: 'Edo', story: 'The shogunate’s first census counted about 500,000 townspeople; with the samurai, Edo had a million people, likely the largest city in the world.', view: [139.775, 35.69, 2200, 200, 45] },
    { year: 1831, title: 'Hokusai’s Great Wave', place: 'Honjo', lon: 139.799, lat: 35.697, article: 'The Great Wave off Kanagawa', story: 'Katsushika Hokusai, born in Honjo across the Sumida, published his Thirty-six Views of Mount Fuji. Cheap colour woodblock prints of actors, beauties and landscapes were Edo’s popular art.', view: [139.795, 35.697, 300, 250, 25] },
    { year: 1853, title: 'The Black Ships', place: 'Uraga, mouth of Edo Bay', lon: 139.72, lat: 35.24, article: 'Perry Expedition', story: 'Commodore Perry’s four American warships anchored off Uraga and demanded that Japan open its ports. He returned with more ships in 1854, and the shogunate signed a treaty at Kanagawa.', when: [7, 8, 8], view: [139.77, 35.6, 2600, 190, 25], moment: 'black-ships' },
    { year: 1853, title: 'The Odaiba batteries', place: 'Shinagawa', lon: 139.771, lat: 35.634, article: 'Odaiba', story: 'To keep foreign ships away from Edo, the shogunate built square island forts, the daiba, off Shinagawa in months. Two survive today among the reclaimed land of Odaiba.', view: [139.768, 35.636, 400, 160, 35] },
    { year: 1855, title: 'The Ansei Edo earthquake', place: 'Edo', lon: 139.8, lat: 35.69, article: '1855 Edo earthquake', story: 'A strong earthquake struck at night under Edo. Fires broke out across the low-lying east of the city, and some 7,000 to 10,000 people died.', when: [11, 11, 13], view: [139.795, 35.69, 1400, 260, 40], moment: 'ansei-quake' },
    { year: 1868, title: 'Edo becomes Tokyo', place: 'Edo Castle', lon: 139.7528, lat: 35.6852, article: 'Meiji Restoration', story: 'The last shōgun gave up power and Edo Castle was surrendered without a fight. In September the new government renamed the city Tokyo, "eastern capital".', when: [9, 3, 3], view: [139.7528, 35.6852, 1200, 200, 40] },
    { year: 1869, title: 'The emperor moves to Tokyo', place: 'Imperial Palace', lon: 139.7528, lat: 35.6852, article: 'Emperor Meiji', story: 'The young Emperor Meiji left Kyoto and made the shōgun’s castle his palace. Tokyo became the capital of modern Japan.', when: [5, 9, 3], view: [139.752, 35.682, 400, 340, 32] },
    { year: 1872, title: 'Japan’s first railway', place: 'Shinbashi', lon: 139.7618, lat: 35.6648, article: 'Shimbashi Station', story: 'Steam trains built and run with British help began running the 29 km between Shinbashi and Yokohama, cutting the trip from a day’s walk to under an hour.', when: [10, 14, 1], view: [139.7618, 35.6648, 260, 220, 30] },
    { year: 1872, title: 'Ginza Bricktown', place: 'Ginza', lon: 139.767, lat: 35.6717, article: 'Ginza', story: 'After a fire burned Ginza, the government rebuilt it in brick, with Western-style arcades, gaslights and a wide avenue - the showcase of the new Japan.', view: [139.767, 35.6717, 180, 30, 30] },
    { year: 1883, title: 'The Rokumeikan', place: 'Hibiya', lon: 139.7575, lat: 35.6715, article: 'Rokumeikan', story: 'A European-style hall for balls and banquets opened near Hibiya, where Japan’s leaders hosted foreign diplomats in Western dress to win equal treaties.', when: [11, 28, 9], view: [139.7575, 35.6715, 120, 300, 25] },
    { year: 1890, title: 'The Ryōunkaku', place: 'Asakusa', lon: 139.7935, lat: 35.7155, article: 'Ryōunkaku', story: 'Asakusa’s "Twelve Storeys", a brick tower with Japan’s first electric lift, became the city’s tallest building and best view. It was wrecked in the 1923 earthquake.', view: [139.7935, 35.715, 160, 330, 22] },
    { year: 1914, title: 'Tokyo Station', place: 'Marunouchi', lon: 139.7671, lat: 35.6812, article: 'Tokyo Station', story: 'Tatsuno Kingo’s red-brick station opened facing the palace, at the heart of the new Marunouchi business district on former daimyō land.', when: [12, 20, 1], view: [139.7655, 35.6812, 220, 90, 25] },
    { year: 1923, title: 'The Great Kantō earthquake', place: 'Tokyo', lon: 139.79, lat: 35.69, article: 'Great Kantō Earthquake', story: 'A magnitude-7.9 earthquake struck just before noon, as fires were lit for lunch. The fires that followed burned for two days and destroyed much of Tokyo and Yokohama; about 105,000 people died.', when: [9, 1, 3], view: [139.785, 35.69, 1600, 240, 45], moment: 'kanto-1923' },
    { year: 1927, title: 'Asia’s first subway', place: 'Ueno to Asakusa', lon: 139.785, lat: 35.712, article: 'Ginza Line', story: 'A 2.2 km underground line opened between Ueno and Asakusa; it grew into today’s Ginza Line. Crowds queued for hours to ride it.', when: [12, 30, 1], view: [139.785, 35.712, 300, 90, 35] },
    { year: 1932, title: 'Greater Tokyo', place: 'Tokyo', lon: 139.72, lat: 35.69, article: 'Tokyo City', story: 'Tokyo City absorbed 82 surrounding towns and villages, growing from 15 wards to 35 and from 2 million people to more than 5 million.', when: [10, 1, 0], view: [139.72, 35.69, 3200, 0, 55] },
    { year: 1936, title: 'The National Diet Building', place: 'Nagatachō', lon: 139.7449, lat: 35.6759, article: 'National Diet Building', story: 'Japan’s parliament moved into its granite building with a stepped central tower, finished after 17 years of work.', when: [11, 7, 1], view: [139.7449, 35.6745, 180, 0, 22] },
    { year: 1945, title: 'The air raids on Tokyo', place: 'Shitamachi', lon: 139.8, lat: 35.69, article: 'Bombing of Tokyo', story: 'On the night of 9-10 March, US bombers dropped incendiaries on the wooden east of the city. About 100,000 people were killed and a million left homeless; further raids by August burned half of Tokyo.', when: [3, 9, 16], view: [139.79, 35.69, 2200, 230, 45], moment: 'air-raids-1945' },
    { year: 1945, title: 'The occupation', place: 'Hibiya', lon: 139.7612, lat: 35.6784, article: 'Douglas MacArthur', story: 'After Japan’s surrender, General MacArthur ran the Allied occupation from the Dai-ichi building facing the palace. A new constitution in 1947 made the emperor a symbol and the people sovereign.', when: [9, 17, 1], view: [139.7612, 35.6784, 160, 270, 25] },
    { year: 1958, title: 'Tokyo Tower', place: 'Shiba', lon: 139.7454, lat: 35.6586, article: 'Tokyo Tower', story: 'An orange-and-white lattice tower, 333 m tall, opened in Shiba Park to broadcast television across the Kantō plain - a symbol of postwar recovery.', when: [12, 23, 1], view: [139.7454, 35.6586, 600, 330, 18] },
    { year: 1962, title: 'The Shuto Expressway', place: 'Kyōbashi', lon: 139.7705, lat: 35.676, article: 'Hamazakibashi Junction', story: 'The first elevated expressway opened. To build fast for the Olympics, roads were run over rivers and canals - even above the Nihonbashi bridge.', when: [12, 20, 1], view: [139.773, 35.678, 300, 220, 35] },
    { year: 1964, title: 'The first shinkansen', place: 'Tokyo Station', lon: 139.7671, lat: 35.6812, article: 'Tokaido Shinkansen', story: 'The world’s first high-speed line opened between Tokyo and Osaka, nine days before the Olympics, at 210 km/h.', when: [9, 30, 21], view: [139.764, 35.674, 500, 30, 25], moment: 'shinkansen-1964' },
    { year: 1964, title: 'The Tokyo Olympics', place: 'Kasumigaoka', lon: 139.7146, lat: 35.678, article: 'Yoyogi National Stadium', story: 'The first Olympics in Asia opened at the National Stadium, with Tange Kenzō’s Yoyogi gymnasium nearby. They showed the world a rebuilt, modern Japan.', when: [10, 10, 5], view: [139.7146, 35.678, 450, 30, 35], moment: 'olympics-1964' },
    { year: 1968, title: 'The first skyscraper', place: 'Kasumigaseki', lon: 139.7494, lat: 35.6714, article: 'Kasumigaseki Building', story: 'New engineering for earthquakes let the 147 m Kasumigaseki Building rise far above the old 31 m height limit, opening the way for Tokyo’s towers.', view: [139.7494, 35.6714, 450, 320, 20] },
    { year: 1989, title: 'The bubble', place: 'Kabutochō', lon: 139.7787, lat: 35.6828, article: 'Japanese asset price bubble', story: 'Share prices peaked on the last trading day of 1989, and land in central Tokyo was said to be worth more than all of California. The crash that followed brought a "lost decade".', when: [12, 29, 6], view: [139.765, 35.68, 1400, 250, 35] },
    { year: 1991, title: 'The Metropolitan Government Building', place: 'Nishi-Shinjuku', lon: 139.6917, lat: 35.6896, article: 'Tokyo Metropolitan Government Building', story: 'The city government moved to Tange Kenzō’s twin-towered 243 m city hall, the tallest of the skyscrapers that had risen in Nishi-Shinjuku since 1971.', when: [4, 1, 0], view: [139.6917, 35.6896, 700, 290, 22] },
    { year: 1993, title: 'The Rainbow Bridge', place: 'Odaiba', lon: 139.7634, lat: 35.6365, article: 'Rainbow Bridge (Tokyo)', story: 'A suspension bridge linked the city to the new waterfront on reclaimed land at Odaiba, planned as a new city centre in the bay.', when: [8, 26, 1], view: [139.772, 35.626, 600, 320, 20] },
    { year: 1995, title: 'The subway sarin attack', place: 'Kasumigaseki', lon: 139.7512, lat: 35.6738, article: 'Tokyo subway sarin attack', story: 'Members of the Aum Shinrikyo cult released nerve gas on five rush-hour trains converging on Kasumigaseki, killing 14 people and injuring thousands.', when: [3, 19, 23], view: [139.7512, 35.6738, 350, 0, 40] },
    { year: 2003, title: 'Roppongi Hills', place: 'Roppongi', lon: 139.7292, lat: 35.6604, article: 'Roppongi Hills', story: 'Mori Building opened a "city within a city" of offices, homes, shops and a museum around the 238 m Mori Tower, built over a district of small lanes.', when: [4, 25, 1], view: [139.7292, 35.6604, 450, 30, 22] },
    { year: 2011, title: 'The Tōhoku earthquake', place: 'Tokyo', lon: 139.76, lat: 35.68, article: '2011 Tōhoku earthquake and tsunami', story: 'The magnitude-9.0 earthquake off northeast Japan swayed Tokyo’s towers for minutes. Trains stopped, millions walked home, and the nuclear disaster brought months of power saving.', when: [3, 11, 5], view: [139.76, 35.675, 1800, 200, 35], moment: 'tohoku-2011' },
    { year: 2012, title: 'Tokyo Skytree', place: 'Oshiage', lon: 139.8107, lat: 35.7101, article: 'Tokyo Skytree', story: 'The 634 m broadcasting tower opened in the old east of the city, the tallest tower in the world.', when: [5, 22, 1], view: [139.8107, 35.7101, 900, 250, 18], moment: 'skytree-2012' },
    { year: 2021, title: 'The Tokyo Olympics', place: 'Kasumigaoka', lon: 139.7145, lat: 35.6781, article: 'Japan National Stadium', story: 'Postponed a year by the COVID-19 pandemic, the Games opened in Kuma Kengo’s new National Stadium, with almost no spectators.', when: [7, 23, 11], view: [139.7145, 35.6781, 450, 30, 30], moment: 'olympics-2021' },
    { year: 2025, title: 'Tokyo today', place: 'Greater Tokyo', lon: 139.75, lat: 35.68, article: 'Greater Tokyo Area', story: 'About 37 million people live in Greater Tokyo, long counted the largest metropolitan area in the world, linked by the busiest rail network on Earth.', view: [139.75, 35.68, 3500, 250, 35] },
  ],
};

/** The shape scripts/build-city-history.mjs reads: META (index fields), EVENTS, LEADERS. */
export const { events: EVENTS, leaders: LEADERS, ...META } = TOKYO;
