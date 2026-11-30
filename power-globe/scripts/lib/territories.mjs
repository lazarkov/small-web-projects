// Which power controlled which modern territory, and when.
//
// The globe draws modern borders, so every polygon needs an owner for every
// year. Each row is [territory, ruler, fromYear, toYear] where `territory` is
// the modern ISO3 polygon being painted and `ruler` is the entity whose power
// score colours it. Both ends inclusive.
//
// Resolution order when ranges overlap: the SHORTEST span wins. That lets a
// brief occupation (Japan in Indonesia, 1942-45) sit on top of a long colonial
// span (the Netherlands, 1700-1949) without having to split the long row.
//
// Dates are the conventional start of effective control and the year
// sovereignty transferred, not treaty-signing minutiae. Necessarily simplified:
// partitions, condominiums and nominal suzerainty are collapsed to one ruler.
export const TERRITORIES = [
  // ======================= British Empire =======================
  ['IRL', 'GBR', 1801, 1922],
  // The subcontinent came under British rule in stages, and because its GDP and
  // population are so large, collapsing them to one date visibly rewrites the
  // 18th century. Bengal from Plassey (1757), the rest of India once the
  // Marathas fell (1818), the Punjab and Sindh last (1849).
  ['BGD', 'GBR', 1757, 1947],
  ['IND', 'GBR', 1818, 1947],
  ['PAK', 'GBR', 1849, 1947],
  // Before that, Bengal and the Punjab/Sindh were Mughal provinces; after
  // partition, Bangladesh was East Pakistan until 1971.
  ['BGD', 'IND', 1700, 1756],
  ['PAK', 'IND', 1700, 1757],
  ['BGD', 'PAK', 1948, 1971],
  ['MMR', 'GBR', 1824, 1948],
  ['LKA', 'GBR', 1796, 1948],
  ['MDV', 'GBR', 1887, 1965],
  ['BTN', 'GBR', 1910, 1949],
  ['MYS', 'GBR', 1786, 1957],
  ['SGP', 'GBR', 1819, 1963],
  ['SGP', 'MYS', 1963, 1965],
  ['BRN', 'GBR', 1888, 1984],
  ['AUS', 'GBR', 1788, 1920],
  ['NZL', 'GBR', 1840, 1920],
  ['CAN', 'GBR', 1763, 1920],
  ['ZAF', 'GBR', 1806, 1920],
  ['CYP', 'GBR', 1878, 1960],
  ['MLT', 'GBR', 1800, 1964],
  // Africa
  ['EGY', 'GBR', 1882, 1922],
  ['SDN', 'GBR', 1899, 1956],
  ['SSD', 'GBR', 1899, 1956],
  ['SSD', 'SDN', 1956, 2011],
  ['NGA', 'GBR', 1861, 1960],
  ['GHA', 'GBR', 1874, 1957],
  ['SLE', 'GBR', 1808, 1961],
  ['GMB', 'GBR', 1821, 1965],
  ['KEN', 'GBR', 1895, 1963],
  ['UGA', 'GBR', 1894, 1962],
  ['TZA', 'GBR', 1919, 1961],
  ['ZMB', 'GBR', 1911, 1964],
  ['ZWE', 'GBR', 1890, 1965],
  ['MWI', 'GBR', 1891, 1964],
  ['BWA', 'GBR', 1885, 1966],
  ['LSO', 'GBR', 1868, 1966],
  ['SWZ', 'GBR', 1903, 1968],
  ['MUS', 'GBR', 1810, 1968],
  ['SYC', 'GBR', 1814, 1976],
  ['SOM', 'GBR', 1884, 1960],
  // Caribbean & Americas
  ['JAM', 'GBR', 1700, 1962],
  ['TTO', 'GBR', 1797, 1962],
  ['GUY', 'GBR', 1814, 1966],
  ['BLZ', 'GBR', 1862, 1981],
  ['BHS', 'GBR', 1718, 1973],
  ['BRB', 'GBR', 1700, 1966],
  ['DMA', 'GBR', 1763, 1978],
  ['GRD', 'GBR', 1763, 1974],
  ['LCA', 'GBR', 1814, 1979],
  ['VCT', 'GBR', 1763, 1979],
  ['ATG', 'GBR', 1700, 1981],
  ['KNA', 'GBR', 1713, 1983],
  // Middle East
  ['ISR', 'GBR', 1920, 1948],
  ['PSE', 'GBR', 1920, 1948],
  ['JOR', 'GBR', 1921, 1946],
  ['IRQ', 'GBR', 1920, 1932],
  ['KWT', 'GBR', 1899, 1961],
  ['BHR', 'GBR', 1861, 1971],
  ['QAT', 'GBR', 1916, 1971],
  ['ARE', 'GBR', 1892, 1971],
  ['OMN', 'GBR', 1891, 1971],
  ['YEM', 'GBR', 1839, 1967],
  // Pacific
  ['FJI', 'GBR', 1874, 1970],
  ['PNG', 'GBR', 1884, 1920],
  ['PNG', 'AUS', 1921, 1975],
  ['SLB', 'GBR', 1893, 1978],
  ['KIR', 'GBR', 1892, 1979],
  ['TUV', 'GBR', 1892, 1978],
  ['VUT', 'GBR', 1906, 1980],
  ['TON', 'GBR', 1900, 1970],
  ['NRU', 'AUS', 1920, 1968],
  ['WSM', 'NZL', 1920, 1962],

  // ======================= French Empire =======================
  ['DZA', 'FRA', 1830, 1962],
  ['TUN', 'FRA', 1881, 1956],
  ['MAR', 'FRA', 1912, 1956],
  ['SEN', 'FRA', 1700, 1960],
  ['MLI', 'FRA', 1892, 1960],
  ['NER', 'FRA', 1890, 1960],
  ['BFA', 'FRA', 1896, 1960],
  ['CIV', 'FRA', 1893, 1960],
  ['GIN', 'FRA', 1891, 1958],
  ['BEN', 'FRA', 1894, 1960],
  ['TGO', 'FRA', 1920, 1960],
  ['CMR', 'FRA', 1920, 1960],
  ['TCD', 'FRA', 1900, 1960],
  ['CAF', 'FRA', 1894, 1960],
  ['COG', 'FRA', 1882, 1960],
  ['GAB', 'FRA', 1885, 1960],
  ['MRT', 'FRA', 1904, 1960],
  ['DJI', 'FRA', 1884, 1977],
  ['MDG', 'FRA', 1896, 1960],
  ['COM', 'FRA', 1886, 1975],
  ['VNM', 'FRA', 1858, 1954],
  ['LAO', 'FRA', 1893, 1953],
  ['KHM', 'FRA', 1863, 1953],
  ['SYR', 'FRA', 1920, 1946],
  ['LBN', 'FRA', 1920, 1943],
  ['HTI', 'FRA', 1700, 1804],

  // ======================= Dutch Empire =======================
  ['IDN', 'NLD', 1700, 1949],
  ['SUR', 'NLD', 1700, 1975],
  ['ZAF', 'NLD', 1700, 1806],
  ['LKA', 'NLD', 1700, 1796],

  // ======================= Spanish Empire =======================
  ['MEX', 'ESP', 1700, 1821],
  ['GTM', 'ESP', 1700, 1821],
  ['HND', 'ESP', 1700, 1821],
  ['SLV', 'ESP', 1700, 1821],
  ['NIC', 'ESP', 1700, 1821],
  ['CRI', 'ESP', 1700, 1821],
  ['PAN', 'ESP', 1700, 1821],
  ['PAN', 'COL', 1821, 1903],
  ['COL', 'ESP', 1700, 1819],
  ['VEN', 'ESP', 1700, 1821],
  ['ECU', 'ESP', 1700, 1822],
  ['PER', 'ESP', 1700, 1821],
  ['BOL', 'ESP', 1700, 1825],
  ['CHL', 'ESP', 1700, 1818],
  ['ARG', 'ESP', 1700, 1816],
  ['PRY', 'ESP', 1700, 1811],
  ['URY', 'ESP', 1700, 1825],
  ['CUB', 'ESP', 1700, 1898],
  ['DOM', 'ESP', 1700, 1821],
  ['PHL', 'ESP', 1700, 1898],
  ['GNQ', 'ESP', 1778, 1968],

  // ======================= Portuguese Empire =======================
  ['BRA', 'PRT', 1700, 1822],
  ['AGO', 'PRT', 1700, 1975],
  ['MOZ', 'PRT', 1700, 1975],
  ['GNB', 'PRT', 1700, 1974],
  ['CPV', 'PRT', 1700, 1975],
  ['STP', 'PRT', 1700, 1975],
  ['TLS', 'PRT', 1702, 1975],
  ['TLS', 'IDN', 1976, 2002],

  // ======================= Belgian Empire =======================
  ['COD', 'BEL', 1885, 1960],
  ['RWA', 'BEL', 1916, 1962],
  ['BDI', 'BEL', 1916, 1962],

  // ======================= German Empire =======================
  ['TZA', 'DEU', 1885, 1918],
  ['NAM', 'DEU', 1884, 1915],
  // Annexed or occupied by Nazi Germany.
  ['AUT', 'DEU', 1938, 1945],
  ['CZE', 'DEU', 1939, 1945],
  ['POL', 'DEU', 1939, 1944],
  ['NAM', 'ZAF', 1915, 1990],
  ['TGO', 'DEU', 1884, 1914],
  ['CMR', 'DEU', 1884, 1914],
  ['RWA', 'DEU', 1885, 1916],
  ['BDI', 'DEU', 1885, 1916],
  ['WSM', 'DEU', 1900, 1914],
  ['NRU', 'DEU', 1888, 1914],

  // ======================= Italian Empire =======================
  ['LBY', 'ITA', 1911, 1951],
  ['SOM', 'ITA', 1889, 1941],
  ['ERI', 'ITA', 1890, 1941],
  ['ERI', 'GBR', 1941, 1952],
  ['ERI', 'ETH', 1952, 1993],
  ['ETH', 'ITA', 1936, 1941],

  // ======================= Russia / USSR =======================
  ['FIN', 'RUS', 1809, 1917],
  ['POL', 'RUS', 1795, 1918],
  ['POL', 'RUS', 1945, 1989],
  ['EST', 'RUS', 1721, 1918],
  ['EST', 'RUS', 1940, 1991],
  ['LVA', 'RUS', 1721, 1918],
  ['LVA', 'RUS', 1940, 1991],
  ['LTU', 'RUS', 1795, 1918],
  ['LTU', 'RUS', 1940, 1991],
  ['UKR', 'RUS', 1700, 1991],
  ['BLR', 'RUS', 1795, 1991],
  ['MDA', 'RUS', 1812, 1917],
  ['MDA', 'RUS', 1940, 1991],
  ['GEO', 'RUS', 1801, 1918],
  ['GEO', 'RUS', 1921, 1991],
  ['ARM', 'RUS', 1828, 1918],
  ['ARM', 'RUS', 1920, 1991],
  ['AZE', 'RUS', 1813, 1918],
  ['AZE', 'RUS', 1920, 1991],
  ['KAZ', 'RUS', 1860, 1991],
  ['UZB', 'RUS', 1868, 1991],
  ['TKM', 'RUS', 1881, 1991],
  ['TJK', 'RUS', 1868, 1991],
  ['KGZ', 'RUS', 1876, 1991],

  // ======================= Ottoman Empire (CoW: TUR) =======================
  ['GRC', 'TUR', 1700, 1828],
  ['BGR', 'TUR', 1700, 1908],
  ['ROU', 'TUR', 1700, 1878],
  ['SRB', 'TUR', 1700, 1878],
  ['MNE', 'TUR', 1700, 1878],
  ['MKD', 'TUR', 1700, 1913],
  ['ALB', 'TUR', 1700, 1912],
  ['XKX', 'TUR', 1700, 1913],
  ['BIH', 'TUR', 1700, 1878],
  ['CYP', 'TUR', 1700, 1878],
  ['EGY', 'TUR', 1700, 1855],
  ['LBY', 'TUR', 1700, 1911],
  ['TUN', 'TUR', 1700, 1825],
  ['DZA', 'TUR', 1700, 1830],
  ['IRQ', 'TUR', 1700, 1920],
  ['SYR', 'TUR', 1700, 1920],
  ['LBN', 'TUR', 1700, 1920],
  ['ISR', 'TUR', 1700, 1920],
  ['PSE', 'TUR', 1700, 1920],
  ['JOR', 'TUR', 1700, 1921],
  ['SAU', 'TUR', 1700, 1916],
  ['YEM', 'TUR', 1700, 1918],

  // ======================= Austria-Hungary (CoW: AUT) =======================
  ['HUN', 'AUT', 1700, 1918],
  ['CZE', 'AUT', 1700, 1918],
  ['SVK', 'AUT', 1700, 1918],
  ['SVN', 'AUT', 1700, 1918],
  ['HRV', 'AUT', 1700, 1918],
  ['BIH', 'AUT', 1878, 1918],

  // ======================= Successor federations =======================
  ['SVK', 'CZE', 1918, 1992],
  ['HRV', 'SRB', 1918, 1991],
  ['SVN', 'SRB', 1918, 1991],
  ['BIH', 'SRB', 1918, 1992],
  ['MKD', 'SRB', 1918, 1991],
  ['MNE', 'SRB', 1918, 2006],
  ['XKX', 'SRB', 1913, 2008],

  // ======================= Qing China =======================
  ['MNG', 'CHN', 1700, 1911],
  ['TWN', 'CHN', 1683, 1895],

  // ======================= Imperial Japan =======================
  ['TWN', 'JPN', 1895, 1945],
  ['KOR', 'JPN', 1910, 1945],
  ['PRK', 'JPN', 1910, 1945],
  ['PRK', 'KOR', 1700, 1910],
  // Short WWII occupations - these win over the longer colonial rows above.
  ['IDN', 'JPN', 1942, 1945],
  ['MYS', 'JPN', 1942, 1945],
  ['SGP', 'JPN', 1942, 1945],
  ['PHL', 'JPN', 1942, 1945],
  ['MMR', 'JPN', 1942, 1945],
  ['VNM', 'JPN', 1942, 1945],

  // ======================= United States =======================
  ['PHL', 'USA', 1898, 1946],
  ['CUB', 'USA', 1898, 1902],
  ['MHL', 'USA', 1947, 1986],
  ['FSM', 'USA', 1947, 1986],
  ['PLW', 'USA', 1947, 1994],
];

/**
 * Build a year -> (territory -> ruler) resolver.
 * Shorter spans take precedence so occupations override colonial rule.
 */
export function buildTerritoryIndex() {
  const byTerritory = new Map();
  for (const [territory, ruler, from, to] of TERRITORIES) {
    if (!byTerritory.has(territory)) byTerritory.set(territory, []);
    byTerritory.get(territory).push({ ruler, from, to, span: to - from });
  }
  for (const rows of byTerritory.values()) rows.sort((a, b) => a.span - b.span);
  return byTerritory;
}

/** Ruler of `territory` in `year`, or null if it was not ruled by another power. */
export function rulerOf(index, territory, year) {
  const rows = index.get(territory);
  if (!rows) return null;
  for (const r of rows) {
    if (year >= r.from && year <= r.to) return r.ruler;
  }
  return null;
}
