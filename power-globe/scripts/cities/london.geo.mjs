// London's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs london [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - the Thames (its width by reach), the canals and docks with the years they were dug, parks kept
// by name, railway lines with their opening years (the Underground line by line and section, the main-line
// railways by their OSM infrastructure relations, the Overground, DLR, Tramlink and the Elizabeth line), the
// lost lines (the trams of 1870-1952, the Broad Street line), the motorways and the dated arterial streets and
// bridges, the landmarks the landmark layers model themselves, and the years built of towers OSM does not date.
// See scripts/cities/README.md.
//
// Opening years are from general history: the Underground's section openings (the Metropolitan Railway,
// Paddington-Farringdon, 10 January 1863, the world's first underground railway; the District 1868-1902;
// the City & South London Railway 1890, the first deep-level electric tube; the Central London 1900; the
// Yerkes tubes 1906-07; the Northern Heights and the Central's eastern extensions 1939-49; the Victoria line
// 1968-71; the Jubilee 1979 and its extension 1999), the main-line railways' first trains (London & Greenwich
// 1836, London & Birmingham 1837, Great Western and London & Southampton 1838, London & Croydon and Eastern
// Counties 1839, Northern & Eastern 1840, Great Northern 1850, Midland to St Pancras 1868, Great Central 1899),
// the Docklands Light Railway (1987-2011), Tramlink (2000), the Elizabeth line's central tunnels (24 May 2022),
// and the motorways' openings (M4 1965, M1 to Staples Corner 1967-77, M11 1977, M25 1975-86).
//
// London has no sea coast inside the frame (OSM's coastline stops in the estuary), so post() below makes the
// land the whole frame, with the Thames, the docks, lakes and reservoirs as water.

/** Same as src/cities/london/config.ts: [west, south, east, north] and the frame origin [lon, lat] (the City). */
export const bounds = [-0.52, 51.29, 0.34, 51.73];
export const origin = [-0.0918, 51.513];
/** The inner area (Hammersmith to Woolwich, Hampstead to Brixton): water, parks, arterials and tall buildings are fetched here. */
export const core = [-0.3, 51.43, 0.1, 51.58];
/** Tall-building queries: the core in 3 x 3 tiles. */
export const tallTiles = [3, 3];
/** building:part queries over the City, the South Bank and Canary Wharf. */
export const partTiles = { from: [-0.14, 51.49], size: [0.08, 0.035], n: [2, 1] };
/** Very tall buildings (80 m+ / 22+ levels) outside the core. */
export const bigTiles = {
  croydon: [-0.14, 51.35, -0.05, 51.43],
  northwest: [-0.46, 51.5, -0.3, 51.62],
  north: [-0.3, 51.58, 0.1, 51.7],
  east: [0.1, 51.44, 0.26, 51.6],
};
/** Parks fetched by name wherever they are tagged (royal parks and gardens are not always leisure=park). */
export const parkNames = ['Hyde Park', "The Regent's Park", "Regent's Park", 'Kensington Gardens', 'The Green Park', 'Green Park', "St James's Park", 'Hampstead Heath', 'Greenwich Park', 'Richmond Park', 'Victoria Park', 'Battersea Park', 'Queen Elizabeth Olympic Park', 'Royal Botanic Gardens, Kew', 'Kew Gardens', 'Buckingham Palace Garden', 'Holland Park', 'Primrose Hill', 'Clapham Common', 'Wimbledon Common', 'Bushy Park', 'Home Park'];
/** Moats: the Tower of London's (drained 1843, a lawn today, so mostly not mapped as water). */
export const moat = /Moat/;

/**
 * Rivers drawn as lines: OSM name -> [English name, width m, year dug]. The Thames' width changes along its
 * course (post() sets it by reach, 60 m at Hampton to 700 m at Purfleet); the docks are added in post() too.
 * The canals: the Grand Junction's Paddington Arm 1801, the Regent's Canal 1820, the Hertford Union 1830,
 * the Limehouse Cut 1770, the Lee Navigation's Hackney Cut 1770, the New River 1613, the Lee Flood Relief
 * Channel 1976, Bow Creek's Prescott Channel 1935.
 */
export const RIVERS = {
  'River Thames': ['River Thames', 250],
  'River Lea': ['River Lea', 25],
  'Bow Creek': ['Bow Creek', 60],
  'River Lee Navigation': ['Lee Navigation', 18, 1770],
  'Lee Navigation': ['Lee Navigation', 18, 1770],
  'River Lee Flood Relief Channel': ['Lee Flood Relief Channel', 25, 1976],
  'Prescott Channel': ['Prescott Channel', 25, 1935],
  "Regent's Canal": ["Regent's Canal", 15, 1820],
  'Hertford Union Canal': ['Hertford Union Canal', 12, 1830],
  'Limehouse Cut': ['Limehouse Cut', 14, 1770],
  'Grand Union Canal': ['Grand Union Canal', 15, 1801],
  'New River': ['New River', 7, 1613],
  'River Brent': ['River Brent', 10],
  'River Wandle': ['River Wandle', 9],
  'River Roding': ['River Roding', 14],
  'River Ravensbourne': ['River Ravensbourne', 9],
  'River Crane': ['River Crane', 7],
  'Beverley Brook': ['Beverley Brook', 5],
  'River Colne': ['River Colne', 14],
  Darent: ['River Darent', 10],
  'River Darent': ['River Darent', 10],
  'River Ingrebourne': ['River Ingrebourne', 6],
  'River Mole': ['River Mole', 14],
  'River Wey': ['River Wey', 15],
  'River Cray': ['River Cray', 6],
  'River Quaggy': ['River Quaggy', 5],
  'Pymmes Brook': ['Pymmes Brook', 4],
  'Dollis Brook': ['Dollis Brook', 4],
  'River Pinn': ['River Pinn', 4],
  'Hogsmill River': ['Hogsmill River', 6],
};

/** 20th-century channels: their water areas are left out of the land's holes (the river lines carry an `opened` year). */
export const young = /^(River Lee Flood Relief Channel|Prescott Channel)$/;

/** Parks to keep regardless of size: OSM name -> English name. */
export const PARKS = Object.fromEntries([
  'Hyde Park', "The Regent's Park", "Regent's Park", 'Kensington Gardens', 'The Green Park', 'Green Park', "St James's Park",
  'Hampstead Heath', 'Greenwich Park', 'Richmond Park', 'Victoria Park', 'Battersea Park', 'Queen Elizabeth Olympic Park',
  'Royal Botanic Gardens, Kew', 'Kew Gardens', 'Buckingham Palace Garden', 'Holland Park', 'Primrose Hill', 'Clapham Common',
  'Wimbledon Common', 'Bushy Park', 'Home Park', 'Burgess Park', 'Southwark Park', 'Finsbury Park', 'Clissold Park',
  'Highbury Fields', 'Hackney Marshes', 'Springfield Park', 'Wandsworth Common', 'Tooting Common', 'Brockwell Park',
  'Peckham Rye Park', 'Dulwich Park', 'Crystal Palace Park', 'Blackheath', 'Mile End Park', 'Kennington Park',
  'Ravenscourt Park', 'Gunnersbury Park', 'Alexandra Park', 'Hampstead Heath Extension', 'Golders Hill Park',
  'Waterlow Park', 'Thames Barrier Park', 'Mudchute Park and Farm', 'Russell Square', 'Lincoln\'s Inn Fields',
  'Victoria Embankment Gardens', 'Victoria Tower Gardens', 'Coram\'s Fields', 'Archbishop\'s Park', 'Jubilee Gardens',
  'Bishops Park', 'Hurlingham Park', 'Wormwood Scrubs', 'Wanstead Flats', 'Wanstead Park', 'Epping Forest',
  'Hainault Forest', 'Trent Park', 'Osterley Park', 'Syon Park', 'Morden Hall Park', 'Nonsuch Park', 'Hampton Court Park',
].map((n) => [n, n.replace(/^The /, '')]));

// ---------------------------------------------------------------- railways

/** Underground line colours (TfL's). */
const U = {
  bakerloo: '#b36305', central: '#e32017', circle: '#ffd300', district: '#00782a', hc: '#f3a9bb', jubilee: '#a0a5a9',
  met: '#9b0056', northern: '#000000', piccadilly: '#003688', victoria: '#0098d4', wc: '#95cdba',
};
const OVERGROUND = { liberty: '#61686b', lioness: '#faa61a', mildmay: '#006fe6', suffragette: '#5ba763', weaver: '#9b0058', windrush: '#dc241f' };

// Track-year functions take a track's midpoint [lon, lat]. Stations quoted as (lon, lat).

/** Metropolitan: Paddington-Farringdon 1863, Moorgate 1865, Liverpool Street 1875, Aldgate 1876; Baker Street-Swiss Cottage 1868, West Hampstead/Willesden Green 1879, Harrow 1880, Pinner 1885, Rickmansworth 1887; Uxbridge branch 1904; Watford 1925. */
const metYear = ([x, y]) => (y < 51.526 ? (x < -0.105 ? 1863 : x < -0.089 ? 1865 : x < -0.081 ? 1875 : 1876)
  : y < 51.546 && x > -0.185 ? 1868 : x > -0.24 ? 1879 : y < 51.578 && x < -0.345 ? 1904 : y > 51.635 && x > -0.455 ? 1925
    : y < 51.586 ? 1880 : y < 51.6 ? 1885 : 1887);
/** The Hammersmith & City Railway 1864, on the Metropolitan's 1863-76 line, the East London link 1884 and the Whitechapel & Bow 1902. */
const hcYear = ([x, y]) => (x < -0.18 ? 1864 : x < -0.105 ? 1863 : x < -0.089 ? 1865 : x < -0.077 ? 1875 : x < -0.06 ? 1884 : 1902);
/** The Circle: the Metropolitan 1863-76 (north), Praed Street-South Kensington 1868 (west), the District 1868-71 (south), closed into a ring through Tower Hill in 1884; its Hammersmith branch 1864. */
const circleYear = ([x, y]) => (x < -0.18 && (x < -0.198 || y > 51.516) ? 1864
  : y > 51.514 ? (x < -0.105 ? 1863 : x < -0.089 ? 1865 : x < -0.081 ? 1875 : 1876)
    : x < -0.17 ? 1868 : x < -0.125 ? 1868 : x < -0.104 ? 1870 : x < -0.094 ? 1871 : 1884);
/** The District: South Kensington-Westminster 24 Dec 1868, Blackfriars 1870, Mansion House 1871, Tower Hill/Whitechapel 1884, Upminster 1902; Earl's Court 1869, Hammersmith 1874, Richmond 1877, Ealing 1879, Putney Bridge 1880, Wimbledon 1889. */
const districtYear = ([x, y]) => (x > -0.066 ? 1902 : x > -0.094 ? 1884 : x > -0.104 ? 1871 : x > -0.125 ? 1870 : x > -0.178 ? 1868
  : x > -0.215 && y > 51.497 ? 1868 : y < 51.47 && x > -0.23 ? (y > 51.462 ? 1880 : 1889) : x > -0.215 ? (y < 51.485 ? 1880 : 1869)
    : x > -0.255 ? 1874 : y < 51.496 ? 1877 : 1879);
/** The Bakerloo: Baker Street-Lambeth North 10 Mar 1906, Elephant & Castle 1906, Edgware Road 1907, Paddington 1913, Queen's Park 1915, Watford 1917. */
const bakerlooYear = ([x, y]) => (y < 51.5 ? 1906 : x > -0.168 && y < 51.524 ? 1906 : x > -0.172 ? 1907 : x > -0.178 ? 1913 : y < 51.536 ? 1915 : 1917);
/**
 * The Central: Shepherd's Bush-Bank 30 Jul 1900, Wood Lane 1908, Liverpool Street 1912, Ealing Broadway 1920, Stratford 1946,
 * the Wanstead tunnels 1947, West Ruislip 1947-48; east of Stratford on the Eastern Counties' Loughton branch (1856), Epping (1865)
 * and the Fairlop loop (1903), which the tube took over 1947-49.
 */
const centralYear = ([x, y]) => (x > -0.012 && y > 51.538
  ? (y > 51.645 ? 1865 : x > 0.02 && x < 0.085 && y < 51.582 ? 1947 : x > 0.04 && y < 51.622 ? 1903 : 1856)
  : x > -0.083 ? 1946 : x > -0.089 ? 1912 : x > -0.222 ? 1900 : x > -0.24 ? 1908 : y < 51.522 ? 1920 : x > -0.346 ? 1947 : 1948);
/**
 * The Northern: the City & South London (Stockwell-King William Street 1890, Bank and Moorgate/Clapham 1900, Angel 1901, Euston 1907,
 * Morden 1926), the Hampstead tube (Charing Cross-Golders Green/Archway 1907, Hendon 1923, Edgware 1924, Kennington 1926),
 * the Northern Heights (Archway-East Finchley tunnels 1939, on the Great Northern's 1867 Edgware/Finchley and 1872 High Barnet line),
 * the Battersea extension 2021.
 */
const northernYear = ([x, y]) => {
  if (y < 51.462) return 1926;
  if (x < -0.128 && y > 51.474 && y < 51.487) return 2021;
  if (y < 51.474) return 1900;
  if (y < 51.489) return 1890;
  if (x > -0.1 && y < 51.506) return 1890;
  if (x > -0.098 && y < 51.533) return y < 51.519 ? 1900 : 1901;
  if (x < -0.1 && y < 51.508) return 1926;
  if (y < 51.566 && x > -0.18) return 1907;
  if (y < 51.575 && x < -0.17) return 1907;
  if (y < 51.62 && x < -0.2 && (x < -0.22 || y < 51.58)) return y < 51.585 ? 1923 : 1924;
  if (y < 51.587) return 1939;
  if (x < -0.2) return 1867;
  return y > 51.615 ? 1872 : 1867;
};
/** The Piccadilly: Finsbury Park-Hammersmith 15 Dec 1906, Arnos Grove 1932, Cockfosters 1933; west on the District's 1879 Ealing line, the South Harrow branch (1903) and the Hounslow branch (1883); Hatton Cross 1975, Heathrow 1977, Terminal 4 1986, Terminal 5 2008. */
const piccadillyYear = ([x, y]) => (y > 51.566 && x > -0.16 ? (y > 51.617 ? 1933 : 1932)
  : x > -0.2246 ? 1906
    : y < 51.49 && x < -0.3 ? (x < -0.46 ? 2008 : x < -0.425 ? (y < 51.465 ? 1986 : 1977) : x < -0.41 ? 1975 : 1884)
      : x < -0.29 && y < 51.505 ? 1883
        : x < -0.28 && y > 51.512 ? (y > 51.565 && x < -0.36 ? 1904 : 1903)
          : x > -0.255 ? 1874 : 1879);
/** The Victoria line: Walthamstow-Highbury 1 Sep 1968, Warren Street Dec 1968, Victoria Mar 1969, Brixton 1971. */
const victoriaYear = ([, y]) => (y > 51.495 ? (y > 51.524 ? 1968 : 1969) : 1971);
/** The Jubilee: Stanmore branch 1932, the Bakerloo's Baker Street-Finchley Road tunnels 1939, on the Metropolitan's 1879-80 tracks to Wembley Park, Charing Cross 1979, the extension to Stratford 1999. */
const jubileeYear = ([x, y]) => ((x > -0.145 && y < 51.508) || x > -0.1 ? 1999 : y < 51.523 ? 1979 : y < 51.548 ? 1939 : x > -0.235 ? 1879 : y < 51.566 ? 1880 : 1932);

/** Docklands Light Railway: Tower Gateway/Stratford-Island Gardens 31 Aug 1987, Bank 1991, Beckton 1994, Lewisham 1999, London City Airport 2005, Woolwich Arsenal 2009, Stratford International 2011. */
const dlrYear = ([x, y]) => (x < -0.077 ? 1991 : y < 51.488 ? 1999
  : x > 0.0 ? (y < 51.507 ? (x > 0.064 || y < 51.499 ? 2009 : 2005) : y > 51.52 ? 2011 : 1994)
    : 1987);

/** The Elizabeth line: the GWR's 1838 line, the Heathrow branch 1998, the central tunnels and Abbey Wood branch 24 May 2022, the Eastern Counties' 1839 line to Shenfield. */
const elizabethYear = ([x, y]) => (x < -0.4 && y < 51.5 ? 1998 : x < -0.19 ? 1838 : x < -0.065 ? 2022 : y > 51.525 ? 1839 : 2022);

/** Mildmay (the North London line): Islington-Bow 1850, Camden 1851, Hampstead Junction 1860, Willesden-Kew 1853, Richmond 1869, Victoria Park-Stratford 1854; the West London line 1844 (Olympia) and 1863 (Clapham). */
const nllYear = ([x, y]) => (x > -0.03 ? 1854 : x > -0.155 ? 1850 : x > -0.235 && y > 51.53 ? 1860
  : y < 51.53 && x > -0.225 ? (y > 51.497 ? 1844 : 1863) : y < 51.5 ? 1869 : 1853);
/** Windrush: Highbury 2011, Dalston-Shoreditch 2010 (on the Broad Street viaduct), the East London Railway 1869-76 through Brunel's Thames Tunnel (1843), the London & Croydon 1839, Crystal Palace 1854, the South London line 1866. */
const windrushYear = ([x, y]) => (y > 51.545 ? 2011 : y > 51.522 ? 2010 : y > 51.49 ? (y > 51.515 ? 1876 : 1869)
  : y < 51.43 && x < -0.055 ? 1854 : x < -0.05 ? 1866 : y > 51.47 ? 1869 : 1839);
/** Weaver (the Lea Valley lines): Bethnal Green-Hackney Downs-Enfield Town 1872, Walthamstow 1870, Chingford 1873, the Southbury loop to Cheshunt 1891. */
const weaverYear = ([x, y]) => (y > 51.627 && x > -0.06 ? 1891 : y > 51.552 && x > -0.06 ? (y > 51.59 ? 1873 : 1870) : 1872);
/** Suffragette (Gospel Oak-Barking): the Tottenham & Hampstead Junction 1868, the Tottenham & Forest Gate 1894, Barking Riverside 2022. */
const suffragetteYear = ([x, y]) => (x > 0.075 && y < 51.535 ? 2022 : x < -0.07 ? 1868 : 1894);

/** The main lines by their OSM infrastructure relations. */
const ML = 'mainline';
/**
 * Lines kept, in priority order (a track claimed by an earlier line is not drawn again). The Underground first (it claims
 * the railway=subway track); then the main lines by infrastructure relation, dated by their first trains; then the
 * Overground, Elizabeth line, DLR and trams for the track left; and last the Underground again for its stretches on
 * main-line track (kind 'underground', drawn as subway).
 */
export const LINES = [
  // ------------------------------------------------ the Underground
  { name: 'Metropolitan line', match: /^Metropolitan line/, kind: 'subway', color: U.met, key: true, opened: metYear },
  { name: 'District line', match: /^District line/, kind: 'subway', color: U.district, key: true, opened: districtYear },
  { name: 'Circle line', match: /^Circle line/, kind: 'subway', color: U.circle, key: true, opened: circleYear },
  { name: 'Hammersmith & City line', match: /^Hammersmith & City line/, kind: 'subway', color: U.hc, key: true, opened: hcYear },
  { name: 'Bakerloo line', match: /^Bakerloo line/, kind: 'subway', color: U.bakerloo, key: true, opened: bakerlooYear },
  { name: 'Central line', match: /^Central [lL]ine/, kind: 'subway', color: U.central, key: true, opened: centralYear },
  { name: 'Northern line', match: /^Northern line/, kind: 'subway', color: U.northern, key: true, opened: northernYear },
  { name: 'Piccadilly line', match: /^Piccadilly line/, kind: 'subway', color: U.piccadilly, key: true, opened: piccadillyYear },
  { name: 'Victoria line', match: /^Victoria line/, kind: 'subway', color: U.victoria, key: true, opened: victoriaYear },
  { name: 'Jubilee line', match: /^Jubilee line/, kind: 'subway', color: U.jubilee, key: true, opened: jubileeYear },
  { name: 'Waterloo & City line', match: /^Waterloo & City line/, kind: 'subway', color: U.wc, opened: 1898 },

  // ------------------------------------------------ high speed
  { name: 'High Speed 1', match: /^Channel Tunnel Rail Link$/, kind: 'highspeed', color: '#3a4a8c', opened: 2007 },

  // ------------------------------------------------ the main lines (OSM route=railway relations)
  { name: 'London & Greenwich Railway', match: /^Greenwich Line$/, kind: ML, color: null, opened: ([x]) => (x > -0.03 ? 1838 : 1836) },
  {
    name: 'South Eastern Main Line', match: /^(Southeastern Main Line|South Eastern Main Line)/, kind: ML, color: null,
    // the Greenwich viaduct 1836 into London Bridge, Charing Cross 1864, Cannon Street 1866, the Orpington cut-off 1865-68
    opened: ([x, y]) => (x < -0.088 ? 1864 : y > 51.47 ? 1836 : 1865),
  },
  { name: 'North Kent Line', match: /^North Kent Line$|^Dart A/, kind: ML, color: null, opened: 1849 },
  { name: 'Bexleyheath Line', match: /^Bexleyheath Line$|^Dart B/, kind: ML, color: null, opened: 1895 },
  { name: 'Dartford Loop Line', match: /^Dart C/, kind: ML, color: null, opened: 1866 },
  { name: 'Mid-Kent Line', match: /^Mid-Kent Line$/, kind: ML, color: null, opened: ([, y]) => (y < 51.39 ? 1882 : 1857) },
  { name: 'Catford Loop', match: /^Catford Loop$/, kind: ML, color: null, opened: 1892 },
  { name: 'Chatham Main Line', match: /^Chatham Main Line$/, kind: ML, color: null, opened: ([x]) => (x < -0.1 ? 1860 : 1862) },
  { name: 'Maidstone East Line', match: /^Maidstone East Line$/, kind: ML, color: null, opened: 1862 },
  { name: 'Blackfriars-Herne Hill line', match: /^Blackfriars to Herne Hill Line$|^Herne Hill to Tulse Hill/, kind: ML, color: null, opened: ([, y]) => (y > 51.5 ? 1864 : 1862) },
  { name: 'Greenwich Park branch', match: /^Greenwich Park Branch Line$/, kind: ML, color: null, opened: 1871 },
  {
    name: 'Brighton Main Line', match: /^Brighton Main Line$|^BML2$/, kind: ML, color: null,
    // over the Greenwich viaduct 1836, the London & Croydon 1839, the London & Brighton beyond Croydon 1841
    opened: ([, y]) => (y > 51.49 ? 1836 : y < 51.37 ? 1841 : 1839),
  },
  { name: 'Brighton Main Line (Victoria)', match: /^Brighton Main Line \(Victoria Branch\)$/, kind: ML, color: null, opened: ([, y]) => (y > 51.43 ? 1860 : 1862) },
  { name: 'Crystal Palace line', match: /^Crystal Palace Line$|^Balham to Beckenham Junction Line$/, kind: ML, color: null, opened: 1856 },
  { name: 'South London line', match: /^South London Line$/, kind: ML, color: null, opened: 1866 },
  { name: 'Sutton lines', match: /^Norwood to Sutton Line$|^Sutton and Mole Valley Line$/, kind: ML, color: null, opened: 1847 },
  { name: 'Tattenham Corner line', match: /^Tattenham Corner Line$/, kind: ML, color: null, opened: 1897 },
  { name: 'South Western Main Line', match: /^South West Main Line$/, kind: ML, color: null, opened: ([x]) => (x > -0.125 ? 1848 : 1838) },
  { name: 'Windsor lines', match: /^Windsor Line$/, kind: ML, color: null, opened: 1846 },
  { name: 'Hounslow Loop', match: /^Hounslow Loop$/, kind: ML, color: null, opened: 1850 },
  { name: 'Kingston Loop', match: /^Kingston Loop Line$/, kind: ML, color: null, opened: 1863 },
  { name: 'Shepperton branch', match: /^Shepperton Branch$/, kind: ML, color: null, opened: 1864 },
  { name: 'New Guildford Line', match: /^New Guildford Line$/, kind: ML, color: null, opened: 1885 },
  { name: 'Chessington branch', match: /^Chessington Branch Line$/, kind: ML, color: null, opened: 1938 },
  { name: 'Mole Valley line', match: /^Mole Valley Line$|^Bookham Branch$/, kind: ML, color: null, opened: 1859 },
  { name: 'Nine Elms-Linford Street', match: /^Nine Elms Junction to Linford Street Junction$/, kind: ML, color: null, opened: 1862 },
  { name: 'West London line', match: /^West London Line$/, kind: ML, color: null, opened: ([, y]) => (y > 51.497 ? 1844 : 1863) },
  { name: 'Great Western Main Line', match: /^(Great Western Main Line|Paddington to Reading|Paddington to Didcot|Reading Main Line)$/, kind: ML, color: null, opened: 1838 },
  { name: 'Heathrow branch', match: /^Heathrow Link Line$|^Heathrow Express/, kind: ML, color: '#532e63', opened: 1998 },
  { name: 'New North Main Line', match: /^Acton and Northolt Line$|^Paddington - Greenford/, kind: ML, color: null, opened: 1904 },
  { name: 'Chiltern Main Line', match: /^Chiltern Main Line/, kind: ML, color: null, opened: ([x]) => (x > -0.27 ? 1899 : 1906) },
  { name: 'West Coast Main Line', match: /^West Coast Main Line$/, kind: ML, color: null, opened: 1837 },
  { name: 'Midland Main Line', match: /^Midland Main Line|^EMR|^Thameslink/, kind: ML, color: null, opened: 1868 },
  { name: 'Dudding Hill line', match: /^Dudding Hill|^Brent Curve|^Acton Wells/, kind: ML, color: null, opened: 1868 },
  { name: 'ECML-Thameslink link', match: /^ECML-Thameslink Link$/, kind: ML, color: null, opened: 2018 },
  { name: 'East Coast Main Line', match: /^East Coast (Main|Relief) Line$/, kind: ML, color: null, opened: 1850 },
  { name: 'Hertford Loop', match: /^Hertford Loop/, kind: ML, color: null, opened: ([, y]) => (y > 51.665 ? 1910 : 1871) },
  { name: 'Northern City line', match: /^Northern City Line$/, kind: ML, color: null, opened: ([, y]) => (y > 51.553 ? 1976 : 1904) },
  { name: 'Alexandra Palace branch', match: /^Alexandra Palace Branch$/, kind: ML, color: null, opened: 1871 },
  { name: 'North London line', match: /^North London Line$/, kind: ML, color: OVERGROUND.mildmay, opened: nllYear },
  { name: 'Gospel Oak-Barking line', match: /^Gospel Oak to Barking Line$/, kind: ML, color: OVERGROUND.suffragette, opened: suffragetteYear },
  {
    name: 'Great Eastern Main Line', match: /^(Great Eastern Main Line|Shenfield Metro|SRS 07\.01)/, kind: ML, color: null,
    // Mile End-Romford 20 Jun 1839, Shoreditch (Bishopsgate) 1840, Liverpool Street 1874
    opened: ([x]) => (x < -0.075 ? 1874 : x < -0.06 ? 1840 : 1839),
  },
  { name: 'Lea Valley lines', match: /^Bethnal Green and King's Lynn Line$|^Lea Valley Lines/, kind: ML, color: OVERGROUND.weaver, opened: weaverYear },
  { name: 'West Anglia Main Line', match: /^West Anglia Main Line$|^Angel Road to Edmonton/, kind: ML, color: null, opened: ([x, y]) => (x < -0.05 && y < 51.56 ? 1872 : 1840) },
  {
    name: 'London, Tilbury & Southend line', match: /^London, Tilbury & Southend Line$|^c2c/, kind: ML, color: null,
    // the London & Blackwall's viaduct into Fenchurch Street 1840-41, the LT&SR 1854, the Upminster line 1885
    opened: ([x, y]) => (x < -0.03 ? 1840 : x < 0.07 ? 1854 : y > 51.535 ? 1885 : 1854),
  },
  { name: 'Upminster-Grays line', match: /^Upminster to Grays Line$/, kind: ML, color: null, opened: 1892 },
  { name: 'Shenfield-Southend line', match: /^Shenfield to Southend Victoria Line$/, kind: ML, color: null, opened: 1889 },
  { name: 'Felixstowe gauge corridor', match: /^Felixstowe W10/, kind: ML, color: null, opened: 1850 },

  // ------------------------------------------------ the Overground, Elizabeth line, DLR, trams (service relations, for the track left)
  { name: 'Mildmay line', match: /^Mildmay Line/, kind: 'commuter', color: OVERGROUND.mildmay, opened: nllYear },
  { name: 'Windrush line', match: /^Windrush Line/, kind: 'commuter', color: OVERGROUND.windrush, opened: windrushYear },
  { name: 'Weaver line', match: /^Weaver Line/, kind: 'commuter', color: OVERGROUND.weaver, opened: weaverYear },
  { name: 'Suffragette line', match: /^Suffragette Line/, kind: 'commuter', color: OVERGROUND.suffragette, opened: suffragetteYear },
  // the Watford DC lines: Willesden-Watford 1912-13, Euston-Queen's Park 1922
  { name: 'Lioness line', match: /^Lioness Line/, kind: 'commuter', color: OVERGROUND.lioness, opened: ([x, y]) => (y < 51.54 && x > -0.2 ? 1922 : y > 51.58 ? 1913 : 1917) },
  { name: 'Liberty line', match: /^Liberty Line/, kind: 'commuter', color: OVERGROUND.liberty, opened: 1893 },
  { name: 'Elizabeth line', match: /^Elizabeth line|^Crossrail$/, kind: 'commuter', color: '#6950a1', key: true, opened: elizabethYear },
  { name: 'Docklands Light Railway', match: /^DLR/, kind: 'dlr', color: '#00a4a7', key: true, opened: dlrYear },
  { name: 'Tramlink', match: /^London Trams/, kind: 'tram', color: '#6fc42a', opened: 2000 },
  // service relations for main-line track no infrastructure relation took
  { name: 'Southern', match: /^Southern:|^Gatwick Express/, kind: ML, color: null, opened: 1839 },
  { name: 'Southeastern', match: /^Southeastern:|^London Charing Cross|^Dartford =>|^Sevenoaks =>|^South Eastern Metro/, kind: ML, color: null, opened: 1865 },
  { name: 'South Western Railway', match: /^(South Western Railway|SWR|SWT):|Waterloo/, kind: ML, color: null, opened: 1848 },
  { name: 'Great Northern', match: /^Great Northern:|King's Cross/, kind: ML, color: null, opened: 1850 },
  { name: 'GWR', match: /^GWR/, kind: ML, color: null, opened: 1838 },
  { name: 'Greater Anglia', match: /^Greater Anglia|^Stansted Express|Liverpool Street/, kind: ML, color: null, opened: 1840 },
  { name: 'Chiltern Railways', match: /^CH:|^CH /, kind: ML, color: null, opened: 1906 },
  { name: 'Euston lines', match: /^LNWR|^AWC|Euston/, kind: ML, color: null, opened: 1837 },

  // ------------------------------------------------ the Underground on main-line track (drawn as subway)
  { name: 'Bakerloo line', match: /^Bakerloo line/, kind: 'underground', color: U.bakerloo, key: true, opened: bakerlooYear },
  { name: 'District line', match: /^District line/, kind: 'underground', color: U.district, key: true, opened: districtYear },
  { name: 'Metropolitan line', match: /^Metropolitan line/, kind: 'underground', color: U.met, key: true, opened: metYear },
  { name: 'Piccadilly line', match: /^Piccadilly line/, kind: 'underground', color: U.piccadilly, key: true, opened: piccadillyYear },
];

/**
 * The lost lines, added in post():
 *  - the trams: the horse trams of 1870-1900 and the electric trams of 1901-1952 ran along these arterial streets
 *    (outside the West End and the City, which never let them in; the Victoria Embankment from 1906 and the Kingsway
 *    subway, 1906-08, the exceptions). North and west London's routes became trolleybuses 1935-40; south London's ran
 *    until 5 July 1952. [OSM street name, opened, closed].
 *  - the North London Railway's Broad Street line (Dalston-Broad Street 1865-1986), whose viaduct the Windrush line reused in 2010.
 *  - the cable car across the river (the Emirates Air Line, 28 Jun 2012), which OSM maps as an aerialway.
 */
export const TRAM_STREETS = [
  // south London (LCC; horse trams from 1870, electric 1903-1910, the last trams 1952)
  ...['Kennington Road', 'Kennington Park Road', 'Clapham Road', 'Brixton Road', 'Brixton Hill', 'Streatham Hill', 'Streatham High Road',
    'Camberwell Road', 'Camberwell New Road', 'Walworth Road', 'Old Kent Road', 'New Kent Road', 'Westminster Bridge Road',
    'Westminster Bridge', 'Blackfriars Road', 'Blackfriars Bridge', 'Southwark Bridge Road', 'Lambeth Road', "St George's Road",
    'Vauxhall Bridge Road', 'Vauxhall Bridge', 'Wandsworth Road', 'Lavender Hill', 'Wandsworth High Street', 'Garratt Lane',
    'Tooting High Street', 'Balham High Road', 'Upper Tooting Road', 'Peckham Road', 'Peckham High Street', 'Queens Road',
    'Lewisham High Street', 'Lewisham Way', 'New Cross Road', 'Evelyn Street', 'Lower Road', 'Jamaica Road', 'Tower Bridge Road',
    'Woolwich Road', 'Greenwich High Road', 'Trafalgar Road', 'Albert Embankment', 'Lambeth Palace Road', 'Denmark Hill',
    'Coldharbour Lane', 'Herne Hill', 'Norwood Road', 'Rye Lane', 'Old Kent Road', 'Borough High Street', 'Great Dover Street',
    'Newington Butts', 'Elephant and Castle', 'London Road', 'York Road', 'Battersea Park Road', 'Falcon Road', 'Kennington Lane',
    'Harleyford Road', 'South Lambeth Road', 'Stockwell Road', 'Acre Lane', 'Clapham High Street', 'Clapham Park Road',
    'Brixton Water Lane', 'Dulwich Road', 'Peckham Rye', 'Lordship Lane', 'Rushey Green', 'Bromley Road', 'Lee High Road',
    'Eltham Road', 'Plumstead Road', 'Powis Street', 'Beresford Street', 'Woolwich High Street'].map((n) => [n, 1872, 1952]),
  ['Victoria Embankment', 1906, 1952],
  // north and east London (North Metropolitan, LCC, MET, London United; horse trams from 1870, trolleybuses 1935-40)
  ...['Holloway Road', 'Upper Street', 'Essex Road', 'Kingsland Road', 'Kingsland High Street', 'Stoke Newington Road',
    'Stoke Newington High Street', 'Stamford Hill', 'High Road', 'Seven Sisters Road', 'Hackney Road', 'Mare Street',
    'Cambridge Heath Road', 'Whitechapel Road', 'Whitechapel High Street', 'Mile End Road', 'Bow Road', 'Stratford High Street',
    'Commercial Road', 'East India Dock Road', 'Barking Road', 'Romford Road', 'Lea Bridge Road', 'Kentish Town Road',
    'Camden High Street', 'Hampstead Road', 'Caledonian Road', 'Pentonville Road', 'City Road', 'Goswell Road',
    "St John Street", 'Gray\'s Inn Road', 'Theobalds Road', 'Rosebery Avenue', 'Farringdon Road', 'Clerkenwell Road',
    'Old Street', 'Great Eastern Street', 'Shoreditch High Street', 'Bethnal Green Road', 'Commercial Street',
    'Green Lanes', 'Archway Road', 'Junction Road', 'Highgate Hill', 'Fortess Road', 'Chalk Farm Road', 'Haverstock Hill',
    'Harrow Road', 'Edgware Road', 'Kilburn High Road', 'Shoot Up Hill', 'Cricklewood Broadway', 'Uxbridge Road',
    'Goldhawk Road', 'King Street', 'Chiswick High Road', 'Hammersmith Road', 'Shepherd\'s Bush Road', 'Askew Road',
    'Hackney Road', 'Graham Road', 'Amhurst Road', 'Clapton Road', 'Lower Clapton Road', 'Upper Clapton Road',
    'High Road Leyton', 'Leytonstone Road', 'Hoe Street', 'Forest Road', 'Tottenham High Road'].map((n) => [n, 1872, 1938]),
  ['Kingsway', 1906, 1952, 'tunnel'],
];
/** Where trams were electric only (no horse trams): beyond ~7 km from the City the lines opened 1901-1910. */
export const TRAM_OUTER = { km: 7, opened: 1905 };

// ---------------------------------------------------------------- roads

/** Motorways are tagged by ref only in London; post() names and dates them by the ref of the OSM way beneath (REFS). */
export const EXPRESSWAYS = [];
/**
 * Motorways by ref: [ref, name, opened]. The M1 opened 2 Nov 1959 (Watford-Crick), reached Elstree 1966 and Staples Corner 1967;
 * the M4 Chiswick-Langley 24 Mar 1965 (its Heathrow spur with it); the M11 1977; the M3 1974; the M20 1977; the M26 1980;
 * the M40 1967; the A1(M) Barnet bypass 1979; the M25 by section, from South Mimms-Potters Bar (Sep 1975) to its completion
 * (29 Oct 1986): Godstone-Reigate 1976, Swanley-Dartford 1977, Swanley-Sevenoaks 1979-80, Egham-Chertsey 1980-82,
 * the Essex sections 1982-83, Waltham Cross 1984, Heathrow and Leatherhead 1985, Hertfordshire 1986.
 */
export const REFS = [
  ['M1', 'M1', ([, y]) => (y > 51.665 ? 1959 : y > 51.62 ? 1966 : 1967)],
  ['M4', 'M4', 1965],
  ['M11', 'M11', 1977],
  ['M3', 'M3', 1974],
  ['M20', 'M20', 1977],
  ['M26', 'M26', 1980],
  ['M40', 'M40', 1967],
  ['A1(M)', 'A1(M) Barnet bypass', 1979],
  ['M25', 'M25 London Orbital', ([x, y]) => (y > 51.64
    ? (x < -0.225 ? 1986 : x < -0.16 ? 1975 : x < 0.05 ? 1984 : 1983)
    : x > 0.15 ? (y > 51.48 ? 1982 : 1977)
      : y < 51.36 ? (x > 0.08 ? 1979 : x > -0.1 ? 1976 : 1985)
        : x < -0.4 ? (y < 51.43 ? 1981 : y < 51.55 ? 1985 : 1986) : 1983)],
];

/** Expressways tagged as trunk roads: the urban motorways of 1967-73, the Docklands roads of the 1990s, the river tunnels. */
export const trunkExpressways = [
  { test: /^Westway( Roundabout)?$/, road: { name: 'Westway', opened: 1970 } },
  { test: /^West Cross Route$/, road: { name: 'West Cross Route', opened: 1970 } },
  { test: /^East Cross Route$/, road: { name: 'East Cross Route', opened: 1973 } },
  { test: /^Blackwall Tunnel Northern Approach$/, road: { name: 'Blackwall Tunnel Northern Approach', opened: 1970 } },
  { test: /^Blackwall Tunnel Southern Approach$/, road: { name: 'Blackwall Tunnel Southern Approach', opened: 1967 } },
  { test: /^Limehouse Link$/, road: { name: 'Limehouse Link', opened: 1993 } },
  { test: /^Aspen Way$/, road: { name: 'Aspen Way', opened: 1993 } },
  { test: /^Silvertown Tunnel( Approach)?$/, road: { name: 'Silvertown Tunnel', opened: 2025 } },
];

/**
 * Arterials by OSM name, with the year the street was cut or the bridge opened. Unlisted trunk and numbered primary roads are
 * old routes (opened null: there from the start - the Roman roads and the medieval highways out of the City).
 */
const STREETS = [
  // the bridges (the present bridge's first predecessor on the site)
  [1729, 'Putney Bridge'], [1750, 'Westminster Bridge'], [1759, 'Kew Bridge'], [1769, 'Blackfriars Bridge'], [1771, 'Battersea Bridge'],
  [1816, 'Vauxhall Bridge'], [1817, 'Waterloo Bridge'], [1819, 'Southwark Bridge'], [1827, 'Hammersmith Bridge'], [1858, 'Chelsea Bridge'],
  [1862, 'Lambeth Bridge'], [1873, 'Albert Bridge'], [1873, 'Wandsworth Bridge'], [1894, 'Tower Bridge'], [1894, 'Tower Bridge Approach'],
  [1933, 'Chiswick Bridge'], [1831, 'London Bridge'],
  // the river tunnels
  [1897, 'Blackwall Tunnel'], [1908, 'Rotherhithe Tunnel'],
  // Georgian roads: the New Road (1756), the City Road (1761), the roads to the new bridges, Nash's Regent Street (1825)
  [1756, 'Euston Road', 'Marylebone Road', 'Pentonville Road'], [1761, 'City Road'], [1750, 'Westminster Bridge Road'], [1751, 'Kennington Road'],
  [1769, 'Blackfriars Road'], [1816, 'Vauxhall Bridge Road'], [1817, 'Waterloo Road'], [1819, 'Southwark Bridge Road'], [1818, 'Camberwell New Road'],
  [1825, 'Regent Street'], [1813, 'Archway Road'], [1830, 'Finchley Road'], [1835, 'King William Street'],
  [1810, 'Commercial Road'], [1812, 'East India Dock Road'],
  // Victorian improvements
  [1845, 'Commercial Street'], [1847, 'New Oxford Street'], [1846, 'Farringdon Road'], [1851, 'Victoria Street'], [1855, 'Cromwell Road'],
  [1864, 'Southwark Street'], [1869, 'Holborn Viaduct'], [1869, 'Albert Embankment'], [1870, 'Victoria Embankment'], [1871, 'Queen Victoria Street'],
  [1874, 'Chelsea Embankment'], [1876, 'Northumberland Avenue'], [1876, 'Great Eastern Street'], [1878, 'Clerkenwell Road'], [1878, 'Theobalds Road'],
  [1886, 'Shaftesbury Avenue'], [1887, 'Charing Cross Road'], [1892, 'Rosebery Avenue'], [1905, 'Kingsway', 'Aldwych'],
  // the arterial roads of the 1920s-30s
  [1925, 'Great West Road'], [1930, 'Western Avenue'], [1930, 'North Circular Road'], [1924, 'Eastern Avenue'], [1926, 'Sidcup By-pass'],
  [1927, 'Kingston By-pass'], [1925, 'Purley Way'], [1927, 'Watford Way'], [1927, 'Hendon Way'], [1934, 'Silvertown Way'], [1925, 'Woodford Avenue'],
  [1927, 'Rochester Way'], [1935, 'East Rochester Way'], [1926, 'Gunnersbury Avenue'],
  // Docklands and late roads
  [1983, 'Newham Way'], [1990, 'Royal Albert Way'], [1997, 'Woolwich Manor Way'],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const ARTERIALS = STREETS.flatMap(([opened, ...names]) => names.map((name) => ({ match: new RegExp(`^${esc(name)}$`), name, opened })));

// ---------------------------------------------------------------- towers

/**
 * Buildings the landmark layers model themselves (landmark: true; the towers layer skips them). Kept in step with the
 * RESERVED lists of src/cities/london/landmarks-*.ts.
 */
export const LANDMARKS = /^(The Shard|Shard London Bridge|30 St Mary Axe|The Gherkin|One Canada Square|St Paul's Cathedral|Cathedral Church of St Paul|Elizabeth Tower|Big Ben|Palace of Westminster|Houses of Parliament|Victoria Tower|Westminster Abbey|Tower Bridge|The Monument|Monument to the Great Fire of London|BT Tower|British Telecom Tower|Post Office Tower|20 Fenchurch Street|The Walkie-Talkie|Sky Garden|Battersea Power Station|The O2|Millennium Dome|The London Eye|London Eye|Tower of London|White Tower|ArcelorMittal Orbit)$/i;
export const NOT_LANDMARK = /Shard Place|Monument Place|St Pauls Churchyard|Tower Bridge (House|Court|Road|Wharf)|Centre Point House/i;
/** Sites where any tall footprint is part of a modelled landmark: [[lon, lat], radius m, min height m]. */
export const LANDMARK_SITES = [
  [[-0.0865, 51.5045], 45, 40], // the Shard
  [[-0.0803, 51.5145], 30, 40], // the Gherkin
  [[-0.0195, 51.5049], 40, 60], // One Canada Square
  [[-0.0983, 51.5138], 90, 30], // St Paul's
  [[-0.1246, 51.5007], 40, 40], // Elizabeth Tower
  [[-0.1253, 51.4987], 40, 40], // the Victoria Tower
  [[-0.1388, 51.5214], 35, 40], // BT Tower
  [[-0.0836, 51.5112], 35, 40], // 20 Fenchurch Street
  [[-0.1447, 51.4817], 90, 70], // Battersea Power Station's chimneys
  [[-0.0754, 51.5055], 80, 30], // Tower Bridge
  [[0.0030, 51.5030], 200, 40], // the O2
  [[-0.1196, 51.5033], 70, 40], // the London Eye
  [[-0.0749, 51.4242], 40, 40], // the Crystal Palace transmitter (a lattice mast, not a building)
  // Modelled by src/cities/london/landmarks-modern*.ts and landmarks-early*.ts (QA): their OSM boxes would stand inside the models.
  [[-0.0823, 51.5139], 20, 40], // the Leadenhall Building
  [[-0.1297, 51.5162], 15, 40], // Centre Point
  [[-0.08245, 51.51302], 22, 30], // Lloyd's building
  [[-0.0787, 51.5047], 22, 30], // City Hall
  [[-0.0998, 51.5075], 70, 30], // Bankside power station / Tate Modern and the Switch House (not NEO Bankside)
  [[-0.01301, 51.53829], 15, 30], // the ArcelorMittal Orbit
  [[-0.2796, 51.556], 150, 30], // Wembley Stadium and its arch
  [[-0.016516, 51.538674], 140, 25], // the Olympic (London) Stadium
  [[-0.010586, 51.540152], 80, 15], // the Aquatics Centre
  [[-0.108388, 51.555044], 125, 25], // the Emirates Stadium
  [[-0.06623, 51.604207], 125, 25], // Tottenham Hotspur Stadium
  [[-0.1273, 51.4994], 35, 30], // Westminster Abbey
  [[-0.1247, 51.4994], 15, 40], // the Palace of Westminster's central tower
];
/** Towers often mapped only as parts (first match): [[lon, lat], radius m, name, year]. */
export const SITES = [
  [[-0.0865, 51.5045], 30, 'The Shard', 2012],
  [[-0.0823, 51.5140], 15, 'The Leadenhall Building', 2014],
  [[-0.0835, 51.5139], 12, '8 Bishopsgate', 2022],
  [[-0.0829, 51.5145], 40, '22 Bishopsgate', 2020],
  [[-0.0810, 51.5162], 25, 'Heron Tower', 2011],
  [[-0.0811, 51.5132], 20, 'The Scalpel', 2018],
  [[-0.0803, 51.5145], 20, '30 St Mary Axe', 2004],
  [[-0.0838, 51.5152], 20, 'Tower 42', 1980],
  [[-0.0836, 51.5112], 30, '20 Fenchurch Street', 2014],
  [[-0.0795, 51.5216], 45, 'Broadgate Tower', 2008],
  [[-0.0815, 51.5157], 25, '100 Bishopsgate', 2019],
  [[-0.0788, 51.5222], 20, 'Principal Tower', 2019],
  [[-0.0195, 51.5049], 30, 'One Canada Square', 1991],
  [[-0.0175, 51.5055], 30, '8 Canada Square', 2002],
  [[-0.0180, 51.5040], 20, '25 Canada Square', 2001],
  [[-0.1388, 51.5214], 25, 'BT Tower', 1964],
  [[-0.1045, 51.5079], 30, 'One Blackfriars', 2018],
];
/** Corrections for towers OSM tags wrongly or by levels only: [[lon, lat], radius m, { name?, h?, y? }]. */
export const FIXES = [
  [[-0.0255, 51.5027], 30, { name: 'Landmark Pinnacle', h: 233, y: 2020 }], // 75 levels -> 264 m by the levels rule; 233 m
  [[-0.1272, 51.4843], 30, { h: 200, y: 2016 }], // River Park Tower (One Nine Elms City Tower), 200 m
];

/** Years for well-known towers OSM does not date: [/name/, year completed]. */
export const KNOWN = [
  [/^8 Canada Square|HSBC Tower/i, 2002], [/^25 Canada Square|Citigroup Centre/i, 2001], [/One Churchill Place/i, 2004], [/^40 Bank Street/i, 2003],
  [/^10 Upper Bank Street/i, 2003], [/^25 Bank Street/i, 2003], [/^One Canada Square/i, 1991], [/Landmark Pinnacle/i, 2020], [/Newfoundland/i, 2020],
  [/^One Park Drive/i, 2021], [/Wardian/i, 2019], [/Pan Peninsula/i, 2008], [/Dollar Bay/i, 2017], [/Baltimore Tower/i, 2017], [/South Quay Plaza/i, 2021],
  [/Broadgate Tower/i, 2008], [/Heron Tower|110 Bishopsgate/i, 2011], [/^22 Bishopsgate/i, 2020], [/^100 Bishopsgate/i, 2019], [/^99 Bishopsgate/i, 1976],
  [/Tower 42|NatWest Tower/i, 1980], [/Leadenhall Building/i, 2014], [/^52 Lime Street|Scalpel/i, 2018], [/^20 Fenchurch Street/i, 2014],
  [/30 St Mary Axe|Gherkin/i, 2004], [/Willis Building/i, 2008], [/^6 Bevis Marks/i, 2014], [/Lloyd's/i, 1986], [/CityPoint|City Point/i, 1967],
  [/^St Helen's|Aviva Tower|Commercial Union/i, 1969], [/Stock Exchange Tower|125 Old Broad Street/i, 1970], [/Alban Gate/i, 1992], [/Moor House/i, 2005],
  [/Angel Court/i, 2017], [/^1 Undershaft/i, 2030], [/^8 Bishopsgate/i, 2022], [/^40 Leadenhall/i, 2023], [/^One Blackfriars/i, 2018],
  [/South Bank Tower|King's Reach Tower/i, 1972], [/St George Wharf Tower|The Tower, One St George/i, 2014], [/Strata/i, 2010], [/Guy's Tower/i, 1974],
  [/Shard/i, 2012], [/Shell Centre/i, 1961], [/Millbank Tower/i, 1963], [/Portland House/i, 1962], [/Centre Point/i, 1966], [/BT Tower|Post Office Tower/i, 1964],
  [/Euston Tower/i, 1970], [/Empress State/i, 1961], [/Trellick Tower/i, 1972], [/Balfron Tower/i, 1967], [/Hilton.*Park Lane|London Hilton/i, 1963],
  [/Cromwell Tower|Shakespeare Tower|Lauderdale Tower/i, 1973], [/Manhattan Loft Gardens/i, 2019], [/Stratford Halo|Halo/i, 2012], [/Hertsmere|Vertex/i, 2021],
  [/Royal Garden Hotel/i, 1965], [/Lancaster London|Royal Lancaster/i, 1967], [/Park Plaza Westminster/i, 2010], [/Vauxhall Tower/i, 2014], [/Corniche/i, 2018],
  [/Elephant Park|One the Elephant/i, 2016], [/Strata SE1/i, 2010], [/Kings Gate|Kingsgate/i, 2015], [/^Ontario Tower/i, 2007], [/Charrington Tower/i, 2016],
  [/Amory Tower|The Madison/i, 2020], [/St George Wharf|Saint George Wharf/i, 2014], [/Atlas Building/i, 2018], [/Principal Tower/i, 2019], [/Spire London|Valiant Tower/i, 2024], [/One Nine Elms/i, 2023], [/Damac Tower/i, 2020],
];

/** The years for undated towers by district: tall (at or above `split` m) and short ones. */
export const DISTRICTS = [
  { name: 'Canary Wharf', box: [-0.035, 51.495, -0.005, 51.51], tall: [1991, 2023], short: [1995, 2023], split: 100 },
  { name: 'Isle of Dogs south', box: [-0.035, 51.485, 0.0, 51.495], tall: [2005, 2024], short: [1990, 2022], split: 100 },
  { name: 'Greenwich Peninsula', box: [-0.01, 51.49, 0.02, 51.505], tall: [2005, 2024], short: [2000, 2024], split: 0 },
  { name: 'Stratford', box: [-0.03, 51.53, 0.01, 51.555], tall: [2008, 2024], short: [1965, 2024], split: 70 },
  { name: 'Nine Elms', box: [-0.15, 51.474, -0.12, 51.488], tall: [2012, 2024], short: [2010, 2024], split: 0 },
  { name: 'The City', box: [-0.112, 51.505, -0.072, 51.524], tall: [1970, 2022], short: [1960, 2020], split: 120 },
  { name: 'Barbican', box: [-0.1, 51.517, -0.09, 51.522], tall: [1971, 1976], short: [1962, 1982], split: 0 },
  { name: 'Elephant & Castle', box: [-0.106, 51.49, -0.094, 51.499], tall: [2010, 2023], short: [1962, 2020], split: 100 },
  { name: 'Paddington Basin', box: [-0.18, 51.515, -0.165, 51.522], tall: [2000, 2023], short: [1995, 2022], split: 0 },
  { name: "King's Cross", box: [-0.13, 51.53, -0.118, 51.54], tall: [2010, 2024], short: [2010, 2024], split: 0 },
  { name: 'Croydon', box: [-0.11, 51.365, -0.085, 51.385], tall: [2016, 2024], short: [1962, 1975], split: 90 },
];
/** Other undated towers: [above m, from, to] (first match). Twelve-storey council blocks are mostly 1955-1975. */
export const heightYears = [[200, 2008, 2024], [140, 1995, 2024], [90, 1965, 2024], [-Infinity, 1955, 2022]];
export const maxTowers = 5000;

// ---------------------------------------------------------------- after the build

/**
 * Applied to each output before it is written (build-city-geo.mjs does not call it yet: the shim at the end of this file
 * runs it on the written files at exit, as Paris's does).
 *   land.json:   the land is the whole frame; the Thames' river lines get their width by reach; the docks are added as
 *                river lines dated by the year each was dug (OSM tags them water=basin, which the script drops).
 *   rail.json:   the Underground is underground only where OSM says tunnel (the script takes every subway track for
 *                a tunnel); 'underground' becomes 'subway'; the lost lines are added.
 *   roads.json:  motorway pieces are named and dated by the ref of the OSM way beneath them (REFS).
 *   towers.json: landmark flags refreshed from the landmark files' reserved ground.
 */
const posted = new Set();
const ROOT = new URL('../..', import.meta.url);
const RAW = new URL('data/raw/london/', ROOT);
const M_LON = 111_320 * Math.cos((origin[1] * Math.PI) / 180), M_LAT = 110_950;
const toM = ([x, y]) => [x * M_LON, y * M_LAT];
const segDist = (p, a, b) => {
  const [px, py] = toM(p), [ax, ay] = toM(a), [bx, by] = toM(b);
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
};
const q6 = (v) => Math.round(v * 1e6) / 1e6;
const distM = (a, b) => Math.hypot(...toM([a[0] - b[0], a[1] - b[1]]));

async function readRaw(name) {
  const { readFile } = await import('node:fs/promises');
  return JSON.parse(await readFile(new URL(name, RAW), 'utf8'));
}

/** A grid index over polylines (each {pts, ...}) for nearest-segment queries within `r` metres. */
function lineIndex(lines, cell = 0.004) {
  const grid = new Map();
  for (const l of lines)
    for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1], b = l.pts[i];
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++)
        for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
          const kk = `${gx},${gy}`;
          if (!grid.has(kk)) grid.set(kk, []);
          grid.get(kk).push([l, a, b]);
        }
    }
  return (p, r) => {
    let best = null, bd = r;
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [l, a, b] of grid.get(`${gx + i},${gy + j}`) ?? []) {
          const d = segDist(p, a, b);
          if (d < bd) { bd = d; best = l; }
        }
    return best;
  };
}

/** Split a polyline into runs by a key of each segment's midpoint; runs share their joining points. Key null drops the segment. */
function runsBySeg(line, key) {
  const runs = [];
  let cur = null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const k = key([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a, b);
    if (k === null) { cur = null; continue; }
    if (cur && cur.k === k) cur.pts.push(b);
    else { cur = { k, pts: [a, b] }; runs.push(cur); }
  }
  return runs;
}

/** Join polylines end to end where their ends meet (within ~1 m). */
function chainLines(lines) {
  const key = (p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
  const left = lines.map((l) => l.slice());
  const out = [];
  while (left.length) {
    let cur = left.pop();
    let grown = true;
    while (grown) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const l = left[i];
        const a = key(cur[0]), b = key(cur[cur.length - 1]), c = key(l[0]), d = key(l[l.length - 1]);
        if (b === c) cur = cur.concat(l.slice(1));
        else if (b === d) cur = cur.concat(l.slice(0, -1).reverse());
        else if (a === d) cur = l.concat(cur.slice(1));
        else if (a === c) cur = l.slice().reverse().concat(cur.slice(1));
        else continue;
        left.splice(i, 1);
        grown = true;
        break;
      }
    }
    out.push(cur);
  }
  return out;
}
/** Drop points closer than `m` metres to the last kept one (ends kept), then Douglas-Peucker-light: drop near-collinear points. */
function thin(line, m) {
  const out = [line[0]];
  for (let i = 1; i < line.length - 1; i++) if (distM(out[out.length - 1], line[i]) >= m) out.push(line[i]);
  out.push(line[line.length - 1]);
  return out.map(([x, y]) => [q6(x), q6(y)]);
}

// ------------------------------------------------ land

/** The Thames' width (m) by reach: tidal above Teddington only from Richmond down; ~700 m by Purfleet. */
const thamesWidth = ([x]) => (x < -0.33 ? 70 : x < -0.27 ? 90 : x < -0.21 ? 150 : x < -0.13 ? 220 : x < -0.06 ? 250 : x < 0.02 ? 330 : x < 0.1 ? 420 : x < 0.2 ? 550 : 700);

/**
 * The docks, by OSM name: [English name, year dug]. Greenland Dock began as the Howland Great Wet Dock (1696); the West India
 * Docks 1802 (the South Dock, once the City Canal, 1805); the East India Docks 1806; St Katharine Docks 1828; the London Docks'
 * Shadwell basins 1858; the Royal Victoria Dock 1855; Millwall Dock 1868; the Royal Albert Dock 1880; King George V Dock 1921.
 * Those filled in since (the London Docks, most of the Surrey Docks, the East India import dock) are gone from OSM.
 */
export const DOCKS = {
  'Greenland Dock': ['Greenland Dock', 1696], 'South Dock': ['South Dock', 1805], 'North Dock': ['West India Import Dock', 1802],
  'Middle Dock': ['West India Export Dock', 1806], 'West India Docks': ['West India Docks', 1802], 'Blackwall Basin': ['Blackwall Basin', 1802],
  'Poplar Dock': ['Poplar Dock', 1852], 'Millwall Inner Dock': ['Millwall Dock', 1868], 'Millwall Outer Dock': ['Millwall Dock', 1868],
  'East India Dock Basin': ['East India Dock Basin', 1806], 'Royal Victoria Dock': ['Royal Victoria Dock', 1855], 'Royal Albert Dock': ['Royal Albert Dock', 1880],
  'Royal Albert Basin': ['Royal Albert Basin', 1880], 'King George V Dock': ['King George V Dock', 1921], 'Shadwell Basin': ['Shadwell Basin', 1858],
  'Hermitage Basin': ['Hermitage Basin', 1805], 'Tobacco Dock': ['Tobacco Dock', 1805], 'Limehouse Basin': ['Regent\'s Canal Dock', 1820],
  'Surrey Water': ['Surrey Water', 1807], 'Canada Water': ['Canada Water', 1876], 'South Dock (Rotherhithe)': ['South Dock', 1811],
  'Pontoon Dock': ['Pontoon Dock', 1855], 'St Katharine Docks': ['St Katharine Docks', 1828], 'East Dock': ['St Katharine Docks', 1828],
  'West Dock': ['St Katharine Docks', 1828], 'Central Basin': ['St Katharine Docks', 1828], 'Paddington Basin': ['Paddington Basin', 1801],
  'City Road Basin': ['City Road Basin', 1820], 'Battlebridge Basin': ['Battlebridge Basin', 1822], 'Wenlock Basin': ['Wenlock Basin', 1826],
  'Kingsland Basin': ['Kingsland Basin', 1822], 'Cumberland Turn Basin': ['Cumberland Basin', 1816], 'Eden Dock': ['Eden Dock', 1811],
  'Nelson Docks': ['Nelson Dock', 1700], 'Limekiln Dock': ['Limekiln Dock', 1700], 'Graving Dock': ['Graving Dock', 1820], 'Tower Dock': ['Tower Dock', 1600],
};

/** The docks named on the map (the basins and canal wharves stay unnamed: `dock` keeps their name). */
const NAMED_DOCKS = new Set(['Greenland Dock', 'West India Import Dock', 'West India Export Dock', 'South Dock', 'Millwall Dock', 'Royal Victoria Dock',
  'Royal Albert Dock', 'King George V Dock', 'St Katharine Docks', 'Shadwell Basin', 'Canada Water', 'East India Dock Basin', "Regent's Canal Dock"]);

/**
 * A dock as dated river lines: the area's medial strip. Each closed ring is cut into strips across its long axis (every ~`step`
 * metres); each strip's midpoint and width make a polyline with the strip's width (per run of similar widths).
 */
function dockLines(ring, name, opened) {
  const m = ring.map(toM);
  // principal axis
  let cx = 0, cy = 0;
  for (const [x, y] of m) { cx += x; cy += y; }
  cx /= m.length; cy /= m.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of m) { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
  const loc = m.map(([x, y]) => [(x - cx) * ux + (y - cy) * uy, (x - cx) * vx + (y - cy) * vy]);
  const s0 = Math.min(...loc.map((p) => p[0])), s1 = Math.max(...loc.map((p) => p[0]));
  const len = s1 - s0;
  if (len < 40) return [];
  const n = Math.max(2, Math.min(40, Math.round(len / 40)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + (len * (i + 0.5)) / (n + 1);
    // crossings of the line u = s with the ring
    const xs = [];
    for (let a = 0, b = loc.length - 1; a < loc.length; b = a++) {
      const [ua, va] = loc[a], [ub, vb] = loc[b];
      if ((ua > s) !== (ub > s)) xs.push(va + ((s - ua) * (vb - va)) / (ub - ua));
    }
    if (xs.length < 2) continue;
    xs.sort((p, q) => p - q);
    // the widest water interval
    let best = null;
    for (let k = 0; k + 1 < xs.length; k += 2) if (!best || xs[k + 1] - xs[k] > best[1] - best[0]) best = [xs[k], xs[k + 1]];
    const w = best[1] - best[0], v = (best[0] + best[1]) / 2;
    const X = cx + s * ux + v * vx, Y = cy + s * uy + v * vy;
    pts.push({ p: [q6(X / M_LON), q6(Y / M_LAT)], w });
  }
  if (pts.length < 2) return [];
  const out = [];
  let run = null;
  for (const q of pts) {
    const w = Math.round(q.w / 10) * 10;
    if (run && Math.abs(run.w - w) <= 20) { run.line.push(q.p); run.ws.push(q.w); continue; }
    run = { w, ws: [q.w], line: run ? [run.line[run.line.length - 1], q.p] : [q.p] };
    out.push(run);
  }
  return out.filter((r) => r.line.length >= 2).map((r) => ({
    name: NAMED_DOCKS.has(name) ? name : '', dock: name, ja: name, width: Math.max(10, Math.round(r.ws.reduce((a, b) => a + b, 0) / r.ws.length * 0.92)), line: r.line, opened, from: opened,
  }));
}

async function postLand(data) {
  const [w, s, e, n] = bounds;
  data.land = [[[w, s], [e, s], [e, n], [w, n]]];
  // The Thames by reach.
  const rivers = [];
  for (const r of data.rivers) {
    if (r.dock) continue;
    if (r.ja !== 'River Thames') { rivers.push(r); continue; }
    for (const run of runsBySeg(r.line, (p) => thamesWidth(p))) rivers.push({ ...r, width: run.k, line: run.pts });
  }
  // The docks (OSM water=basin, left out by the script), relative to the frame origin.
  const water = await readRaw('water.json');
  const docks = [];
  const seen = new Set();
  for (const el of water.elements) {
    const nm = el.tags?.name;
    if (!nm || !(nm in DOCKS)) continue;
    const pts = el.type === 'way' ? el.geometry.map((p) => [p.lon, p.lat])
      : chainLines((el.members ?? []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat])))[0];
    if (!pts || pts.length < 4) continue;
    const k = `${pts[0][0].toFixed(5)},${pts[0][1].toFixed(5)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const [en, year] = DOCKS[nm];
    docks.push(...dockLines(pts, en, year));
  }
  console.log(`  post land: whole-frame land, ${rivers.length} river lines (the Thames by reach), ${docks.length} dock lines`);
  // Canals and docks are named on the map only once dug (the labels read `from`).
  for (const r of rivers) if (r.opened) r.from = r.opened;
  data.rivers = [...rivers, ...docks];
  return data;
}

// ------------------------------------------------ rail

let lastRail = [];
async function postRail(data) {
  lastRail = data;
  const raw = await readRaw('railways.json');
  const subways = raw.elements.filter((e) => e.type === 'way' && /^(subway|rail|light_rail)$/.test(e.tags?.railway ?? ''))
    .map((e) => ({ pts: e.geometry.map((p) => [p.lon, p.lat]), tunnel: !!e.tags.tunnel && e.tags.tunnel !== 'no', sub: e.tags.railway === 'subway' }));
  const nearSub = lineIndex(subways.filter((w) => w.sub));
  const out = [];
  let opened = 0;
  for (const r of data) {
    if (r.lost) continue;
    if (r.kind === 'underground') r.kind = 'subway';
    if (r.kind !== 'subway' || !r.tunnel) { out.push(r); continue; }
    // The script takes all subway track for tunnel: split by the OSM tunnel tag of the nearest track.
    for (const run of runsBySeg(r.line, (p) => { const w = nearSub(p, 15); return w ? w.tunnel : true; })) {
      const e = { ...r, line: run.pts };
      if (run.k) e.tunnel = true; else { delete e.tunnel; opened++; }
      out.push(e);
    }
  }
  console.log(`  post rail: ${opened} Underground pieces in the open`);
  return [...out, ...(await lostRail())];
}

/** The tram network (1870-1952) along its streets, from the arterial roads' geometry; the Broad Street line; the cable car. */
async function lostRail() {
  const art = await readRaw('arterials.json');
  const byName = new Map(TRAM_STREETS.map(([n, o, c, t]) => [n, { o, c, tunnel: t === 'tunnel' }]));
  const pieces = new Map();
  for (const el of art.elements) {
    const nm = el.tags?.name;
    const T = nm && byName.get(nm);
    if (!T || el.type !== 'way') continue;
    if (el.tags.tunnel && el.tags.tunnel !== 'no' && !T.tunnel) continue;
    if (!pieces.has(nm)) pieces.set(nm, []);
    pieces.get(nm).push(el.geometry.map((p) => [p.lon, p.lat]));
  }
  const out = [];
  const R = TRAM_OUTER.km * 1000;
  for (const [nm, lines] of pieces) {
    const T = byName.get(nm);
    // Dual carriageways come as two parallel ways: keep the longest chains, dropping those within 30 m of a kept one.
    const chains = chainLines(lines).map((l) => thin(l, 12)).sort((a, b) => b.length - a.length);
    const kept = [];
    for (const c of chains) {
      const idx = lineIndex(kept.map((pts) => ({ pts })));
      const near = c.filter((p) => idx(p, 30)).length;
      if (near > c.length * 0.6) continue;
      kept.push(c);
    }
    for (const line of kept) {
      if (line.length < 2) continue;
      // Horse trams in the inner districts; the outer lines were electric from the start.
      for (const run of runsBySeg(line, (p) => (distM(p, origin) > R ? Math.max(T.o, TRAM_OUTER.opened) : T.o))) {
        const e = { name: 'London tramways', kind: 'tram', opened: run.k, closed: T.c, line: run.pts, color: '#8a2a1e', elevated: false, lost: true };
        if (T.tunnel) e.tunnel = true;
        out.push(e);
      }
    }
  }
  // The Broad Street line: Dalston Junction-Shoreditch on the viaduct the Windrush line reuses, then on to Broad Street.
  const bs = [];
  for (const r of lastRail) if (r.name === 'Windrush line') for (const run of runsBySeg(r.line, ([, y]) => (y > 51.5235 && y < 51.546 ? 1 : null))) if (run.pts.length > 1) bs.push(run.pts);
  for (const line of chainLines(bs)) out.push({ name: 'Broad Street line', kind: 'commuter', opened: 1865, closed: 1986, line, color: null, elevated: true, lost: true });
  out.push({ name: 'Broad Street line', kind: 'commuter', opened: 1865, closed: 1986, line: [[-0.0755, 51.5236], [-0.0779, 51.5216], [-0.0801, 51.5199], [-0.0818, 51.5188]], color: null, elevated: true, lost: true });
  // The cable car (Greenwich Peninsula-Royal Victoria Dock, 28 June 2012).
  out.push({ name: 'IFS Cloud Cable Car', kind: 'cablecar', opened: 2012, closed: null, line: [[0.00838, 51.49988], [0.01206, 51.50279], [0.01617, 51.50581], [0.01858, 51.50774]], color: '#dc241f', elevated: true, lost: true, tunnel: true }); // tunnel: no rails on the ground (the cabins are transport-extra's)
  console.log(`  post rail: ${out.length} lost-line pieces (trams on ${pieces.size} streets, the Broad Street line, the cable car)`);
  return out;
}

// ------------------------------------------------ roads

async function postRoads(data) {
  const mw = await readRaw('motorways.json');
  const ways = mw.elements.filter((e) => e.type === 'way' && e.tags?.highway === 'motorway' && e.tags?.ref)
    .map((e) => ({ ref: e.tags.ref.split(';')[0].trim(), pts: e.geometry.map((p) => [p.lon, p.lat]) }));
  const near = lineIndex(ways);
  const out = [];
  let dated = 0;
  for (const r of data) {
    if (r.kind !== 'expressway' || r.opened != null) { out.push(r); continue; }
    for (const run of runsBySeg(r.line, (p) => {
      const w = near(p, 25);
      const R = w && REFS.find(([ref]) => ref === w.ref);
      if (!R) return 'x|Motorway|1975';
      const y = typeof R[2] === 'function' ? R[2](p) : R[2];
      return `${R[0]}|${R[1]}|${y}`;
    })) {
      const [, name, y] = run.k.split('|');
      out.push({ ...r, name, opened: +y, line: run.pts });
      dated++;
    }
  }
  console.log(`  post roads: ${dated} motorway pieces dated by ref`);
  return out;
}

// ------------------------------------------------ towers

/**
 * The landmark layers' reserved ground, read from src/cities/london/landmarks*.ts: every [lon, lat, radius m, ...] tuple
 * (lon -0.6..0.4, lat 51.2..51.8) up to 200 m. Tall footprints there are the landmark models' and get landmark: true.
 */
async function reservedGround() {
  const { readdir, readFile } = await import('node:fs/promises');
  const dir = new URL('src/cities/london/', ROOT);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^(landmarks|reserved).*\.ts$/.test(f));
  const out = [];
  for (const f of files) {
    const text = await readFile(new URL(f, dir), 'utf8');
    // [lon, lat, r, from, to]: only ground still held when today's towers stand (to null, or a late year) counts - not the Roman forum's.
    for (const m of text.matchAll(/\[\s*(-?0\.\d+)\s*,\s*(51\.\d+)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*([^,\]]+)(?:,\s*([^\]]+))?\]/g)) {
      const to = m[5] == null ? null : /^\s*(\d+(?:\.\d+)?)\s*$/.test(m[5]) ? +m[5] : /null|INF|NEVER/.test(m[5]) ? null : 0;
      if (+m[3] <= 200 && (to == null || to > 1950)) out.push([+m[1], +m[2], +m[3]]);
    }
  }
  console.log(`  post towers: ${out.length} reserved landmark sites read from ${files.length} landmark files`);
  return out;
}

const centre = (fp) => { let cx = 0, cy = 0; for (const [x, y] of fp) { cx += x; cy += y; } return [cx / fp.length, cy / fp.length]; };
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

async function postTowers(data) {
  // Names OSM keeps elsewhere (addr:housename, alt_name...) and years for undated towers from KNOWN and SITES:
  // the raw element is found by the footprint's first point (the script keeps it).
  const { readdir } = await import('node:fs/promises');
  const tags = new Map();
  for (const f of (await readdir(RAW)).filter((f) => /^(tall|parts)-/.test(f)))
    for (const el of (await readRaw(f)).elements) {
      const g = el.type === 'way' ? el.geometry : (el.members ?? []).find((m) => m.role !== 'inner' && m.geometry)?.geometry;
      if (g?.length) tags.set(`${q6(g[0].lon)},${q6(g[0].lat)}`, el.tags ?? {});
    }
  let renamed = 0, redated = 0;
  for (const t of data) {
    const tg = tags.get(`${t.fp[0][0]},${t.fp[0][1]}`);
    if (!tg) continue;
    if (!t.name) {
      const nm = tg['addr:housename'] ?? tg['name:en'] ?? tg.alt_name ?? tg.old_name ?? tg.official_name;
      if (nm) { t.name = nm; renamed++; }
    }
    if (tg.start_date || tg.construction_date || tg.opening_date || tg['building:start_date']) continue;
    const c = centre(t.fp);
    const site = SITES.find(([q, r]) => distM(c, q) < r);
    const k = t.name && KNOWN.find(([re]) => re.test(t.name));
    const y = site?.[3] ?? k?.[1];
    if (y && y !== t.y) { t.y = y; redated++; }
    if (site && !t.name) t.name = site[2];
  }
  console.log(`  post towers: ${renamed} named from other OSM name tags, ${redated} re-dated from KNOWN/SITES`);
  // Unnamed parts take the name, year (and landmark flag) of the named footprint they stand in.
  let inherited = 0, fixed = 0;
  const named = data.filter((t) => t.name);
  for (const t of data) {
    if (t.name) continue;
    const c = centre(t.fp);
    const host = named.find((o) => o !== t && inRing(c, o.fp));
    if (!host) continue;
    t.name = host.name; t.y = host.y;
    if (host.landmark) t.landmark = true;
    inherited++;
  }
  for (const t of data) {
    const c = centre(t.fp);
    const f = FIXES.find(([p, r]) => distM(c, p) < r);
    if (f) { Object.assign(t, f[2]); if (f[2].h) delete t.est; fixed++; }
  }
  // Unnamed parts close together (a tower's crown pieces) share the year of the tallest of them.
  const loose = data.filter((t) => !t.name).sort((a, b) => b.h - a.h);
  for (let i = 0; i < loose.length; i++) {
    const a = loose[i], ca = centre(a.fp);
    for (let j = i + 1; j < loose.length; j++) if (distM(ca, centre(loose[j].fp)) < 40) loose[j].y = a.y;
  }
  console.log(`  post towers: ${inherited} unnamed parts named by their building, ${fixed} fixed`);
  const res = await reservedGround();
  let n = 0;
  for (const t of data) {
    if (t.landmark) continue;
    const c = centre(t.fp);
    if (res.some(([x, y, r]) => distM(c, [x, y]) < r)) { t.landmark = true; n++; }
  }
  console.log(`  post towers: ${n} more footprints on reserved landmark ground`);
  data.sort((a, b) => b.h - a.h);
  return data;
}

export async function post(name, data) {
  posted.add(name);
  if (name === 'land.json') return postLand(data);
  if (name === 'rail.json') return postRail(data);
  if (name === 'roads.json') return postRoads(data);
  if (name === 'towers.json') return postTowers(data);
  return data;
}

// Shim until build-city-geo.mjs calls `S.post(name, data)` itself in save(): when this module was loaded by the build script for
// London, rewrite the outputs it wrote in this run, once, at exit.
if (process.argv[1]?.endsWith('build-city-geo.mjs') && process.argv[2] === 'london') {
  const t0 = Date.now();
  process.once('beforeExit', async () => {
    const { readFile, writeFile, stat } = await import('node:fs/promises');
    for (const name of ['land.json', 'rail.json', 'roads.json', 'towers.json']) {
      if (posted.has(name)) continue;
      const file = new URL(`public/data/london/${name}`, ROOT);
      const st = await stat(file).catch(() => null);
      if (!st || st.mtimeMs < t0) continue;
      const data = await post(name, JSON.parse(await readFile(file, 'utf8')));
      await writeFile(file, JSON.stringify(data));
      console.log(`post ${name}: ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
    }
  });
}
