// The Netherlands, from the Batavians to today. Format as in ../histories.mjs.
export default {
  id: 'netherlands',
  // Polities that are this country (or its colonies) in the historical border snapshots (by name or 'part of').
  // (Suriname and Indonesia appear under those names after independence too, so only their colonial names are listed.)
  polities: [
    'Frisians', 'Habsburg Netherlands', 'Dutch Republic', 'Dutch East Indies', 'Netherlands Indies', 'Ceylon (Dutch)',
    'Dutch Brazil', 'New Amsterdam', 'Dutch Formosa', 'Dutch Guiana', 'Guyana (Netherlands)', 'Dutch Guinea',
    'Dutch settlements', 'Netherlands Antilles', 'Batavian Republic', 'United Kingdom of Netherlands', 'Netherlands',
  ],
  // Until the Habsburg Netherlands the snapshots draw the Low Countries only as
  // part of the Carolingian and Holy Roman empires: the provinces of the later
  // Netherlands are tinted within them - with Flanders and Brabant from the
  // Burgundian union of the late 1300s.
  areas: [
    { snapshots: [800, 900, 1000, 1100, 1200, 1279, 1300], within: [[3.3, 51.4], [4.2, 51.4], [5.0, 51.2], [5.9, 50.8], [6.1, 51.2], [6.2, 51.8], [7.1, 52.3], [7.2, 53.3], [6.8, 53.5], [4.8, 53.3], [4.0, 52.0]], states: ['Carolingian Empire', 'Holy Roman Empire', 'Frisians'] },
    { snapshots: [1400, 1492, 1500], within: [[2.5, 51.1], [2.6, 50.8], [4.0, 50.3], [5.7, 49.6], [6.1, 50.2], [6.0, 51.0], [6.2, 51.8], [7.1, 52.3], [7.2, 53.3], [6.8, 53.5], [4.8, 53.3], [4.0, 52.0], [3.3, 51.4]] },
  ],
  title: 'History of the Netherlands',
  iso: 'NLD',
  view: [5.3, 52.2],
  span: 'AD 69 – today',
  summary: 'From the Batavian revolt and the floods through the Dutch Revolt, the VOC and the Golden Age to empire, occupation, liberation and the Delta Works.',
  keywords: 'netherlands dutch holland amsterdam golden age voc revolt william of orange rembrandt tulip empire indonesia delta works',
  scale: [[69, 0], [1200, 0.12], [1568, 0.3], [1700, 0.45], [1815, 0.58], [1945, 0.8], [2025, 1]],
  start: 1568,
  leaders: [
    ['Gaius Julius Civilis', 'Leader of the Batavian revolt', 69, 70], ['Redbad', 'King of the Frisians', 680, 719],
    ['Philip the Good', 'Duke of Burgundy, Count of Holland', 1433, 1467], ['Charles the Bold', 'Duke of Burgundy', 1467, 1477],
    ['Mary of Burgundy', 'Duchess', 1477, 1482], ['Philip the Handsome', 'Lord of the Netherlands', 1482, 1506],
    ['Charles V', 'Lord of the Netherlands, Emperor', 1506, 1555], ['Philip II', 'King of Spain, Lord of the Netherlands', 1555, 1581],
    ['William the Silent', 'Stadtholder', 1572, 1584], ['Johan van Oldenbarnevelt', 'Land’s Advocate of Holland', 1586, 1618],
    ['Maurice of Orange', 'Stadtholder', 1585, 1625], ['Frederick Henry', 'Stadtholder', 1625, 1647],
    ['William II of Orange', 'Stadtholder', 1647, 1650], ['Johan de Witt', 'Grand Pensionary', 1653, 1672],
    ['William III', 'Stadtholder (King of England from 1689)', 1672, 1702], ['William IV', 'Stadtholder', 1747, 1751],
    ['William V', 'Stadtholder', 1751, 1795], ['Rutger Jan Schimmelpenninck', 'Grand Pensionary', 1805, 1806],
    ['Louis Bonaparte', 'King of Holland', 1806, 1810],
    ['William I', 'Sovereign Prince, King from 1815', 1813, 1840], ['William II', 'King', 1840, 1849],
    ['William III', 'King', 1849, 1890], ['Wilhelmina', 'Queen', 1890, 1948], ['Juliana', 'Queen', 1948, 1980],
    ['Beatrix', 'Queen', 1980, 2013], ['Willem-Alexander', 'King', 2013, null],
    ['Johan Rudolph Thorbecke', 'Head of government', 1849, 1853], ['Johan Rudolph Thorbecke', 'Head of government', 1862, 1866],
    ['Johan Rudolph Thorbecke', 'Head of government', 1871, 1872], ['Abraham Kuyper', 'Prime Minister', 1901, 1905],
    ['Charles Ruijs de Beerenbrouck', 'Prime Minister', 1918, 1925], ['Hendrikus Colijn', 'Prime Minister', 1925, 1926],
    ['Dirk Jan de Geer', 'Prime Minister', 1926, 1929], ['Charles Ruijs de Beerenbrouck', 'Prime Minister', 1929, 1933],
    ['Hendrikus Colijn', 'Prime Minister', 1933, 1939], ['Dirk Jan de Geer', 'Prime Minister', 1939, 1940],
    ['Pieter Gerbrandy', 'Prime Minister (in exile)', 1940, 1945], ['Willem Schermerhorn', 'Prime Minister', 1945, 1946],
    ['Louis Beel', 'Prime Minister', 1946, 1948], ['Willem Drees', 'Prime Minister', 1948, 1958],
    ['Louis Beel', 'Prime Minister', 1958, 1959], ['Jan de Quay', 'Prime Minister', 1959, 1963],
    ['Victor Marijnen', 'Prime Minister', 1963, 1965], ['Jo Cals', 'Prime Minister', 1965, 1966],
    ['Jelle Zijlstra', 'Prime Minister', 1966, 1967], ['Piet de Jong', 'Prime Minister', 1967, 1971],
    ['Barend Biesheuvel', 'Prime Minister', 1971, 1973], ['Joop den Uyl', 'Prime Minister', 1973, 1977],
    ['Dries van Agt', 'Prime Minister', 1977, 1982], ['Ruud Lubbers', 'Prime Minister', 1982, 1994],
    ['Wim Kok', 'Prime Minister', 1994, 2002], ['Jan Peter Balkenende', 'Prime Minister', 2002, 2010],
    ['Mark Rutte', 'Prime Minister', 2010, 2024], ['Dick Schoof', 'Prime Minister', 2024, null],
  ],
  events: [
    { year: 69, title: 'The Batavian revolt', place: 'Nijmegen', lon: 5.86, lat: 51.84, article: 'Revolt of the Batavi', story: 'The Batavians of the Rhine delta, led by Julius Civilis, rose against Rome and destroyed its forts along the river before making peace in 70.' },
    { year: 754, title: 'Boniface at Dokkum', place: 'Dokkum', lon: 6.0, lat: 53.33, article: 'Saint Boniface', story: 'The English missionary Boniface was killed by Frisians at Dokkum while trying to convert them; Frisia was brought into the Frankish, Christian world within a generation.', when: [6, 5, 9] },
    { year: 1275, title: 'Amsterdam', place: 'Amsterdam', lon: 4.9, lat: 52.37, article: 'History of Amsterdam', story: 'Count Floris V freed the people living by the dam in the Amstel from tolls - the first record of Amsterdam, then a fishing village.', when: [10, 27, 11] },
    { year: 1287, title: 'St. Lucia’s flood', place: 'Zuiderzee', lon: 5.4, lat: 52.6, article: "St. Lucia's flood", story: 'A North Sea storm surge broke through the dunes, killing perhaps 50,000 people and turning a lake into the Zuiderzee, an arm of the sea.', when: [12, 14, 4] },
    { year: 1421, title: 'St. Elizabeth’s flood', place: 'Dordrecht', lon: 4.67, lat: 51.81, article: "St. Elizabeth's flood (1421)", story: 'Dykes failed in a November storm and the Grote Waard polder near Dordrecht drowned; dozens of villages were lost, and the Biesbosch marshes formed.', when: [11, 19, 1] },
    { year: 1433, title: 'The Burgundian Netherlands', place: 'The Hague', lon: 4.3, lat: 52.08, article: 'Burgundian Netherlands', story: 'Philip the Good, Duke of Burgundy, took Holland, Zeeland and Hainaut, gathering most of the Low Countries under one ruler and one States General.' },
    { year: 1511, title: 'Erasmus', place: 'Rotterdam', lon: 4.48, lat: 51.92, article: 'Erasmus', story: 'Desiderius Erasmus of Rotterdam published The Praise of Folly, and in 1516 his Greek New Testament - the leading scholar of the northern Renaissance.' },
    { year: 1566, title: 'The Iconoclastic Fury', abroad: true, place: 'Antwerp', lon: 4.4, lat: 51.22, article: 'Beeldenstorm', story: 'Calvinist crowds stripped and smashed images in hundreds of churches across the Low Countries; Philip II sent the Duke of Alba with an army to punish them.', when: [8, 20, 18] },
    { year: 1568, title: 'The Dutch Revolt', place: 'Heiligerlee', lon: 7.01, lat: 53.17, article: "Eighty Years' War", story: 'William of Orange’s forces won a first battle against Spain at Heiligerlee - the start of the Eighty Years’ War for the northern provinces’ independence.', when: [5, 23, 12] },
    { year: 1572, title: 'The Sea Beggars take Brielle', place: 'Brielle', lon: 4.16, lat: 51.9, article: 'Capture of Brielle', story: 'Rebel privateers seized the port of Brielle; town after town in Holland and Zeeland went over to the revolt.', when: [4, 1, 14] },
    { year: 1574, title: 'The relief of Leiden', place: 'Leiden', lon: 4.49, lat: 52.16, article: 'Siege of Leiden', story: 'The rebels cut the dykes and sailed flat-bottomed boats over the flooded fields to the starving city; the Spanish fled, and the Leideners were fed herring and white bread.', when: [10, 3, 9] },
    { year: 1579, title: 'The Union of Utrecht', place: 'Utrecht', lon: 5.12, lat: 52.09, article: 'Union of Utrecht', story: 'The northern provinces bound themselves in a union for common defence - in effect the founding charter of the Dutch Republic.', when: [1, 23, 11] },
    { year: 1581, title: 'The Act of Abjuration', place: 'The Hague', lon: 4.3, lat: 52.08, article: 'Act of Abjuration', story: 'The States General declared that Philip II, as a tyrant, had forfeited his rule over them - a declaration of independence.', when: [7, 26, 11] },
    { year: 1584, title: 'William the Silent', place: 'Delft', lon: 4.36, lat: 52.01, article: 'William the Silent', story: 'William of Orange, leader of the revolt and "Father of the Fatherland", was shot dead at his house in Delft by a Catholic who sought Philip II’s reward.', when: [7, 10, 12] },
    { year: 1602, title: 'The Dutch East India Company', place: 'Amsterdam', lon: 4.9, lat: 52.37, article: 'Dutch East India Company', story: 'The States General chartered the VOC with a monopoly of Asian trade; the first company to sell shares to the public, it fought wars and ran colonies for two centuries.', when: [3, 20, 11] },
    { year: 1619, title: 'Batavia', abroad: true, place: 'Jakarta', lon: 106.81, lat: -6.13, article: 'Batavia, Dutch East Indies', story: 'Jan Pieterszoon Coen razed Jayakarta and built Batavia, the VOC’s capital in Asia; two years later he had most of the people of the Banda Islands killed or enslaved to control nutmeg.', when: [5, 30, 4] },
    { year: 1626, title: 'New Amsterdam', abroad: true, place: 'Manhattan', lon: -74.01, lat: 40.7, article: 'New Amsterdam', story: 'Peter Minuit bought Manhattan from the Lenape for goods worth 60 guilders; New Amsterdam grew there until the English took it in 1664 and renamed it New York.', when: [5, 24, 16] },
    { year: 1637, title: 'Tulip mania', place: 'Haarlem', lon: 4.64, lat: 52.38, article: 'Tulip mania', story: 'Prices of rare tulip bulbs, traded in tavern auctions, rose to more than a craftsman’s yearly wage - then collapsed in Haarlem in February 1637.', when: [2, 3, 19] },
    { year: 1642, title: 'The Night Watch', place: 'Amsterdam', lon: 4.9, lat: 52.36, article: 'The Night Watch', story: 'Rembrandt finished his huge group portrait of Amsterdam’s civic guard, at the height of a Golden Age of painters from Vermeer to Frans Hals.' },
    { year: 1648, title: 'The Peace of Münster', abroad: true, place: 'Münster', lon: 7.63, lat: 51.96, article: 'Peace of Münster', story: 'Spain recognised the independence of the Dutch Republic, ending the Eighty Years’ War.', when: [5, 15, 11] },
    { year: 1652, title: 'The Cape Colony', abroad: true, place: 'Cape Town', lon: 18.42, lat: -33.92, article: 'Dutch Cape Colony', story: 'Jan van Riebeeck set up a VOC supply station at the Cape of Good Hope; its settlers became the Afrikaners, and the Khoikhoi lost their land.', when: [4, 6, 12] },
    { year: 1667, title: 'The Raid on the Medway', abroad: true, place: 'Chatham, England', lon: 0.53, lat: 51.39, article: 'Raid on the Medway', story: 'Michiel de Ruyter’s fleet broke the chain across the Medway, burned English warships at anchor and towed away the flagship Royal Charles.', when: [6, 22, 12] },
    { year: 1672, title: 'The Disaster Year', place: 'The Hague', lon: 4.31, lat: 52.08, article: 'Rampjaar', story: 'France, England and two German bishoprics attacked at once; the Dutch flooded the Water Line to save Holland, a mob lynched Johan de Witt, and William III took power.', when: [8, 20, 16] },
    { year: 1688, title: 'The Glorious Revolution', abroad: true, place: 'Torbay, England', lon: -3.53, lat: 50.43, article: 'Glorious Revolution', story: 'William III sailed with about 450 ships and landed in England; James II fled, and William and Mary took the English throne.', when: [11, 5, 12] },
    { year: 1795, title: 'The Batavian Republic', place: 'Amsterdam', lon: 4.9, lat: 52.37, article: 'Batavian Republic', story: 'French revolutionary armies crossed the frozen rivers, the stadtholder fled to England and Dutch Patriots proclaimed the Batavian Republic; Napoleon later annexed the country to France.', when: [1, 19, 11] },
    { year: 1815, title: 'The Kingdom of the Netherlands', place: 'The Hague', lon: 4.31, lat: 52.08, article: 'United Kingdom of the Netherlands', story: 'After Napoleon’s fall, William I of Orange was proclaimed king of a United Kingdom of the Netherlands that included today’s Belgium and Luxembourg.', when: [3, 16, 11] },
    { year: 1830, title: 'Belgium breaks away', abroad: true, place: 'Brussels', lon: 4.35, lat: 50.85, article: 'Belgian Revolution', story: 'After a riot at an opera in Brussels, the southern provinces rose and declared Belgium independent; William I accepted it only in 1839.', when: [8, 25, 19] },
    { year: 1848, title: 'Thorbecke’s constitution', place: 'The Hague', lon: 4.31, lat: 52.08, article: 'Constitution of the Netherlands', story: 'Frightened by the revolutions of 1848, William II accepted Johan Thorbecke’s constitution, which made ministers answerable to parliament - the basis of Dutch democracy.', when: [11, 3, 11] },
    { year: 1863, title: 'Slavery abolished', abroad: true, place: 'Paramaribo, Suriname', lon: -55.2, lat: 5.85, article: 'Keti Koti', story: 'The Netherlands abolished slavery in Suriname and the Antilles on 1 July, among the last European states to do so; the freed had to work ten more years on the plantations.', when: [7, 1, 12] },
    { year: 1932, title: 'The Afsluitdijk', place: 'Den Oever', lon: 5.04, lat: 52.94, article: 'Afsluitdijk', story: 'The 32-km Enclosure Dam closed off the Zuiderzee, turning it into the freshwater IJsselmeer; new polders, among them Flevoland, were drained from it.', when: [5, 28, 13] },
    { year: 1940, title: 'The Rotterdam Blitz', place: 'Rotterdam', lon: 4.48, lat: 51.92, article: 'Rotterdam Blitz', story: 'Germany invaded the neutral Netherlands; when the Luftwaffe bombed the heart of Rotterdam, killing some 850 people, the country surrendered. The queen ruled from London.', when: [5, 14, 12] },
    { year: 1941, title: 'The February strike', place: 'Amsterdam', lon: 4.9, lat: 52.37, article: 'February strike', story: 'Amsterdammers struck against the first round-ups of Jews - the only mass protest against the persecution in occupied Europe. 102,000 of the country’s 140,000 Jews were murdered.', when: [2, 25, 7] },
    { year: 1944, title: 'Anne Frank', place: 'Prinsengracht, Amsterdam', lon: 4.88, lat: 52.38, article: 'Anne Frank', story: 'After two years hidden in a secret annexe, the Frank family was betrayed and arrested; Anne died in Bergen-Belsen months later. Her diary is read the world over.', when: [8, 4, 9] },
    { year: 1944, title: 'The Hunger Winter', place: 'Amsterdam', lon: 4.9, lat: 52.37, article: 'Dutch famine of 1944–1945', story: 'After the Allies were stopped at Arnhem and a rail strike, the Germans cut food to the western cities; some 20,000 people died of hunger and cold, many eating tulip bulbs.', when: [11, 15, 12] },
    { year: 1945, title: 'The Liberation of the Netherlands', place: 'Wageningen', lon: 5.66, lat: 51.97, article: 'Liberation Day (Netherlands)', story: 'Canadian, British and Polish troops freed the last occupied provinces; the Germans signed their surrender at Wageningen, and Allied planes dropped food over Holland.', when: [5, 5, 12] },
    { year: 1949, title: 'Indonesia’s independence', place: 'Amsterdam', lon: 4.89, lat: 52.37, article: 'Indonesian National Revolution', story: 'After four years of war, including two large Dutch offensives, the Netherlands transferred sovereignty to Indonesia at the Royal Palace in Amsterdam.', when: [12, 27, 10] },
    { year: 1953, title: 'The North Sea flood', place: 'Zeeland', lon: 3.9, lat: 51.6, article: 'North Sea flood of 1953', story: 'A storm surge on a spring tide broke the dykes of Zeeland and South Holland in the night; 1,836 people drowned, and the Delta Plan was drawn up to make it never happen again.', when: [2, 1, 3] },
    { year: 1986, title: 'The Delta Works', place: 'Oosterschelde', lon: 3.69, lat: 51.65, article: 'Delta Works', story: 'Queen Beatrix opened the Oosterschelde storm surge barrier, 9 km long, its 62 steel gates left open for the tides and closed only in storms.', when: [10, 4, 11] },
    { year: 1992, title: 'The Maastricht Treaty', place: 'Maastricht', lon: 5.69, lat: 50.85, article: 'Maastricht Treaty', story: 'Twelve countries signed the treaty founding the European Union and its single currency in Maastricht; euro notes and coins replaced the guilder in 2002.', when: [2, 7, 11] },
    { year: 2001, title: 'The first same-sex marriages', place: 'Amsterdam', lon: 4.89, lat: 52.37, article: 'Same-sex marriage in the Netherlands', story: 'Just after midnight, the mayor of Amsterdam married four couples - the world’s first legal same-sex marriages.', when: [4, 1, 0] },
  ],
  seo: {
    slug: 'history-of-the-netherlands',
    titleTag: 'History of the Netherlands Timeline: Interactive Map from the Batavians to Today',
    description: 'The Netherlands on an interactive 3D globe: the Dutch Revolt, the VOC and the Golden Age, the empire, the floods, occupation, liberation and the Delta Works.',
    about: { name: 'History of the Netherlands', wikipedia: 'https://en.wikipedia.org/wiki/History_of_the_Netherlands' },
    intro: 'Follow the history of the Netherlands on a 3D globe: the Batavian revolt against Rome, the Frisians and the Vikings at Dorestad, the great floods, the Burgundian Low Countries, Erasmus, the Dutch Revolt of William the Silent and the Eighty Years’ War, the Dutch East India Company and the Golden Age of Rembrandt and tulip mania, New Amsterdam, Batavia and the Cape, William III and the Glorious Revolution, the Batavian Republic and the Kingdom of 1815, the split with Belgium, the German occupation, Anne Frank, the Hunger Winter and the liberation of 1945, Indonesia’s independence, the 1953 flood and the Delta Works - with its stadtholders, kings, queens and prime ministers, its empire and its population.',
  },
  /**
   * The panel. The Netherlands' area includes the colonies it ruled; for the
   * Dutch East Indies that is the area under Dutch control, which grew from
   * coastal posts to all of Indonesia by about 1910 (1,900,000 km²). After
   * 1949, Western New Guinea (to 1962), Suriname (to 1975) and the
   * Caribbean islands. Rivals with their empires; Britain without its
   * dominions after 1945.
   */
  territory: {
    unit: 'sq mi',
    note: 'Land ruled, including colonies. Early colonial areas (trading posts, the expanding control of the Indies) are rough estimates; later ones from Wikipedia. Britain is counted without its dominions after 1945.',
    years: [1581, 1602, 1650, 1700, 1795, 1815, 1830, 1880, 1914, 1938, 1942, 1945, 1949, 1962, 1975, 2024],
    powers: [
      { name: 'Netherlands', values: [13000, 13000, 100000, 150000, 250000, 400000, 380000, 600000, 811000, 811000, 64000, 811000, 237000, 76700, 13500, 13500] },
      { name: 'Spain', values: [4000000, 4200000, 4000000, 4600000, 5300000, 5200000, 357000, 360000, 316000, 316000, 316000, 316000, 316000, 316000, 200000, 195400] },
      { name: 'England / Britain', values: [85000, 90000, 200000, 300000, 2000000, 3000000, 3500000, 8500000, 12600000, 13000000, 12600000, 13000000, 3000000, 1000000, 100000, 94400] },
      { name: 'France', values: [180000, 190000, 400000, 1500000, 220000, 220000, 400000, 1000000, 4400000, 4800000, 4600000, 4700000, 4600000, 260000, 250000, 248600] },
    ],
  },
  /** Population within today's borders: Maddison Project estimates to 1950, censuses and UN figures after. */
  population: {
    unit: 'people',
    note: 'People living within each country’s present-day borders (the UK for Britain), without colonies: Maddison Project estimates before 1950, censuses and UN figures after. Early figures are rough.',
    years: [1500, 1600, 1700, 1820, 1870, 1900, 1913, 1938, 1950, 1970, 1990, 2010, 2024],
    powers: [
      { name: 'Netherlands', values: [950000, 1500000, 1900000, 2330000, 3600000, 5100000, 6160000, 8700000, 10100000, 13000000, 14950000, 16600000, 17900000] },
      { name: 'Spain', values: [6800000, 8200000, 8800000, 12200000, 16200000, 18600000, 20300000, 25300000, 28000000, 33900000, 38900000, 46600000, 48600000] },
      { name: 'England / Britain', values: [3900000, 6200000, 8600000, 21200000, 31400000, 41200000, 45600000, 47500000, 50100000, 55600000, 57200000, 62800000, 69100000] },
      { name: 'France', values: [15000000, 18500000, 21500000, 31200000, 38400000, 40600000, 41500000, 42000000, 41800000, 50800000, 56700000, 62800000, 66400000] },
    ],
  },
};
