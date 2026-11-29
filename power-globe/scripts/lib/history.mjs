// What each entity was called, and which flag it flew, in a given year.
//
// Entities are keyed by modern ISO3 because the polygons and the data are, but
// "India" in 1700 was the Mughal Empire and "Russia" in 1945 was the Soviet
// Union. Rows are [iso, value, fromYear, toYear], both ends inclusive; years
// no row covers fall back to the modern name and flag.
//
// Simplified: the major regime changes, not every revision - the US keeps one
// flag whatever its star count, and Revolutionary France's variants are one
// tricolour.

export const NAMES = [
  ['IND', 'Mughal Empire', 1700, 1757],
  ['IND', 'Maratha & Indian states', 1758, 1817],
  ['PAK', 'Punjab & Sindh', 1758, 1798],
  ['PAK', 'Sikh Empire', 1799, 1848],
  ['RUS', 'Tsardom of Russia', 1700, 1720],
  ['RUS', 'Russian Empire', 1721, 1917],
  ['RUS', 'Soviet Russia', 1918, 1921],
  ['RUS', 'Soviet Union', 1922, 1991],
  ['TUR', 'Ottoman Empire', 1700, 1922],
  ['AUT', 'Habsburg Monarchy', 1700, 1803],
  ['AUT', 'Austrian Empire', 1804, 1866],
  ['AUT', 'Austria-Hungary', 1867, 1918],
  ['DEU', 'German states', 1700, 1870],
  ['DEU', 'German Empire', 1871, 1918],
  ['DEU', 'West & East Germany', 1949, 1990],
  ['GBR', 'England', 1700, 1706],
  ['GBR', 'Great Britain', 1707, 1800],
  ['CHN', 'Qing China', 1700, 1911],
  ['CHN', 'Republic of China', 1912, 1949],
  ['JPN', 'Tokugawa Japan', 1700, 1867],
  ['JPN', 'Empire of Japan', 1868, 1946],
  ['IRN', 'Persia', 1700, 1934],
  ['ITA', 'Italian states', 1700, 1860],
  ['ITA', 'Kingdom of Italy', 1861, 1945],
  ['NLD', 'Dutch Republic', 1700, 1794],
  ['POL', 'Polish–Lithuanian Commonwealth', 1700, 1795],
  ['SRB', 'Yugoslavia', 1918, 1991],
  ['SRB', 'Serbia and Montenegro', 1992, 2005],
  ['CZE', 'Czechoslovakia', 1918, 1992],
  ['KOR', 'Joseon Korea', 1700, 1896],
  ['KOR', 'Korean Empire', 1897, 1910],
  ['KOR', 'Korea', 1945, 1947],
  ['THA', 'Siam', 1700, 1938],
  ['MMR', 'Burma', 1700, 1988],
  ['LKA', 'Ceylon', 1948, 1971],
  ['SAU', 'Nejd & Hejaz', 1917, 1931],
  ['EGY', 'United Arab Republic', 1958, 1971],
  ['COD', 'Zaire', 1971, 1996],
  ['DNK', 'Denmark–Norway', 1700, 1814],
  ['BRA', 'Empire of Brazil', 1822, 1889],
  ['ETH', 'Ethiopian Empire', 1700, 1974],
];

/**
 * Flags. A lowercase two-letter value is a modern flag from the flag-icons
 * package; anything else is a Wikimedia Commons file name. Verified to exist
 * on Commons; very heavy files (the 1.3 MB French royal standard) are swapped
 * for a lighter flag of the same state or left out.
 *
 * Germany 1933-1945 deliberately has no flag. The Maratha and Sikh flags
 * are left out because Commons kept rate-limiting their download, and the
 * Polish-Lithuanian Commonwealth's because its only SVG is 2.75 MB.
 */
export const FLAGS = [
  ['GBR', 'Flag_of_England.svg', 1700, 1706],
  ['GBR', 'Flag_of_Great_Britain_(1707–1800).svg', 1707, 1800],
  ['GBR', 'gb', 1801, 2025],
  ['FRA', 'Flag_of_the_Kingdom_of_France_(1814-1830).svg', 1700, 1789],
  ['FRA', 'fr', 1790, 1814],
  ['FRA', 'Flag_of_the_Kingdom_of_France_(1814-1830).svg', 1815, 1829],
  ['FRA', 'fr', 1830, 2025],
  ['ESP', 'Flag_of_Cross_of_Burgundy.svg', 1700, 1784],
  ['ESP', 'es', 1785, 1930],
  ['ESP', 'Flag_of_Spain_(1931–1939).svg', 1931, 1939],
  ['ESP', 'es', 1940, 2025],
  ['PRT', 'Flag_Portugal_(1830).svg', 1700, 1910],
  ['PRT', 'pt', 1911, 2025],
  ['NLD', 'Statenvlag.svg', 1700, 1794],
  ['NLD', 'nl', 1795, 2025],
  ['RUS', 'ru', 1700, 1857],
  ['RUS', 'Flag_of_the_Russian_Empire_(black-yellow-white).svg', 1858, 1882],
  ['RUS', 'ru', 1883, 1917],
  ['RUS', 'Flag_of_the_Russian_Soviet_Federative_Socialist_Republic_(1918–1937).svg', 1918, 1922],
  ['RUS', 'Flag_of_the_Soviet_Union.svg', 1923, 1991],
  ['RUS', 'ru', 1992, 2025],
  ['TUR', 'Flag_of_the_Ottoman_Empire_(1844–1922).svg', 1700, 1922],
  ['TUR', 'tr', 1923, 2025],
  ['AUT', 'Flag_of_the_Habsburg_Monarchy.svg', 1700, 1866],
  ['AUT', 'Flag_of_Austria-Hungary_(1869-1918).svg', 1867, 1918],
  ['AUT', 'at', 1919, 2025],
  ['DEU', 'Banner_of_the_Holy_Roman_Emperor_(after_1400).svg', 1700, 1805],
  ['DEU', 'Flag_of_the_Kingdom_of_Prussia_(1803-1892).svg', 1806, 1866],
  ['DEU', 'Flag_of_the_German_Empire.svg', 1867, 1918],
  ['DEU', 'de', 1919, 1932],
  ['DEU', 'de', 1949, 2025],
  ['ITA', 'Flag_of_Italy_(1861–1946).svg', 1861, 1945],
  ['ITA', 'it', 1946, 2025],
  ['POL', 'pl', 1918, 2025],
  ['CHN', 'Flag_of_China_(1862–1889).svg', 1862, 1888],
  ['CHN', 'Flag_of_China_(1889–1912).svg', 1889, 1911],
  ['CHN', 'Flag_of_China_(1912–1928).svg', 1912, 1927],
  ['CHN', 'Flag_of_the_Republic_of_China.svg', 1928, 1949],
  ['CHN', 'cn', 1950, 2025],
  ['JPN', 'jp', 1870, 2025],
  ['IND', 'Flag_of_the_Mughal_Empire.svg', 1700, 1757],
  ['IND', 'in', 1947, 2025],
  ['PAK', 'pk', 1947, 2025],
  ['IRN', 'Flag_of_Persia_(1910).svg', 1907, 1963],
  ['IRN', 'Flag_of_Iran_(1964–1980).svg', 1964, 1979],
  ['IRN', 'ir', 1980, 2025],
  ['KOR', 'Flag_of_Korea_(1899).svg', 1883, 1910],
  ['KOR', 'kr', 1948, 2025],
  ['THA', 'Flag_of_Siam_(1855).svg', 1855, 1916],
  ['THA', 'th', 1917, 2025],
  ['EGY', 'Flag_of_Egypt_(1922–1958).svg', 1922, 1957],
  ['EGY', 'Flag_of_the_United_Arab_Republic.svg', 1958, 1971],
  ['EGY', 'eg', 1972, 2025],
  ['SRB', 'rs', 1878, 1917],
  ['SRB', 'Flag_of_the_Kingdom_of_Yugoslavia.svg', 1918, 1944],
  ['SRB', 'Flag_of_Yugoslavia_(1946-1992).svg', 1945, 1991],
  ['SRB', 'Flag_of_Serbia_and_Montenegro.svg', 1992, 2005],
  ['SRB', 'rs', 2006, 2025],
  ['CZE', 'cz', 1918, 2025],
  ['DNK', 'dk', 1700, 2025],
  ['ETH', 'Flag_of_Ethiopia_(1897–1974).svg', 1897, 1974],
  ['ETH', 'et', 1975, 2025],
  ['USA', 'us', 1777, 2025],
  ['SAU', 'sa', 1932, 2025],
];
