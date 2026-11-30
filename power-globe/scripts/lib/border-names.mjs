// Historical state names in the historical-basemaps snapshots, mapped to the
// entities (modern ISO3 codes) the power index scores. The snapshot gives each
// polygon's controller (SUBJECTO) - "United Kingdom of Great Britain and
// Ireland" for British India - so empires assemble themselves; this table
// only has to say which modern entity that controller's figures belong to.
// Names not listed fall back to an exact match with a modern country name.

export const HISTORIC_ISO = {
  // Russia
  'ussr': 'RUS', 'russian empire': 'RUS', 'tsardom of muscovy': 'RUS', 'grand duchy of moscow': 'RUS',
  'russia': 'RUS', 'far eastern ssr': 'RUS', 'white russia': 'RUS', 'south russia': 'RUS',
  // China
  'manchu empire': 'CHN', 'qing empire': 'CHN', 'chinese warlords': 'CHN', 'post-ming warlords': 'CHN',
  'ming chinese empire': 'CHN', 'ming empire': 'CHN', 'china': 'CHN', 'xinjiang': 'CHN',
  // Britain and its colonies
  'united kingdom of great britain and ireland': 'GBR', 'united kingdom': 'GBR', 'uk': 'GBR',
  'great britain': 'GBR', 'england and ireland': 'GBR', 'england': 'GBR', 'british empire': 'GBR',
  'british east india company': 'GBR', "rupert's land": 'GBR', 'cape colony': 'GBR', 'british raj': 'GBR',
  // Others
  'united states of america': 'USA', 'usa': 'USA', 'united states': 'USA',
  'ottoman empire': 'TUR', 'republic of turkey': 'TUR', 'algiers': 'TUR',
  'persia': 'IRN', 'safavid empire': 'IRN',
  'mughal empire': 'IND', 'maratha confederacy': 'IND', 'mahratta states': 'IND',
  'spanish habsburg': 'ESP', 'viceroyalty of the río de la plata': 'ESP', 'viceroyalty of new spain': 'ESP',
  'viceroyalty of peru': 'ESP', 'viceroyalty of new granada': 'ESP',
  'kingdom of brazil': 'BRA',
  'dutch east indies': 'NLD', 'netherlands indies': 'NLD', 'neterlands': 'NLD', 'dutch republic': 'NLD',
  'united kingdom of netherlands': 'NLD',
  'denmark-norway': 'DNK', 'sweden–norway': 'SWE', 'sweden-norway': 'SWE',
  'empire of japan': 'JPN', 'imperial japan': 'JPN', 'tokugawa shogunate': 'JPN',
  'austrian empire': 'AUT', 'austria hungary': 'AUT', 'austro-hungarian empire': 'AUT', 'habsburg monarchy': 'AUT',
  'german empire': 'DEU', 'prussia': 'DEU', 'germany': 'DEU', 'holy roman empire': 'DEU',
  'west germany': 'DEU', 'east germany': 'DEU', 'kamerun': 'DEU', 'german south-west africa': 'DEU',
  'german e. africa (tanganyika)': 'DEU',
  'polish–lithuanian commonwealth': 'POL', 'poland-lithuania': 'POL',
  'yugoslavia': 'SRB', 'czechoslovakia': 'CZE', 'abyssinia': 'ETH', 'ceylon': 'LKA', 'byelarus': 'BLR',
  'malaya': 'MYS', 'french indo-china': 'FRA', 'french indochina': 'FRA', 'annam': 'VNM', 'đại việt': 'VNM',
  'portuguese east africa': 'PRT', 'union of south africa': 'ZAF', 'transvaal': 'ZAF', 'zaire': 'COD',
  'tanzania, united republic of': 'TZA', "korea, democratic people's republic of": 'PRK', 'korea': 'KOR',
  'burma': 'MMR', 'siam': 'THA', 'rattanakosin kingdom': 'THA', 'ayutthaya': 'THA',
  'nejd': 'SAU', 'arabia (nejd)': 'SAU', 'hejaz': 'SAU', "emirate of bin shal'an": 'SAU',
  'roman empire': 'ITA',
};

/** "Jamaica (UK)", "Madagascar (France)": a colony named with its ruler. */
export const RULER_SUFFIX = {
  uk: 'GBR', france: 'FRA', spain: 'ESP', portugal: 'PRT', netherlands: 'NLD', germany: 'DEU',
  italy: 'ITA', belgium: 'BEL', denmark: 'DNK', usa: 'USA', japan: 'JPN', russia: 'RUS',
  soviet: 'RUS', ussr: 'RUS', 'ottoman empire': 'TUR', 'british raj': 'GBR', 'uk lybia': 'GBR',
};
