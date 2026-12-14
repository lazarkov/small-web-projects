// New York's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs new-york [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - rivers' widths (and the canals dug later), parks kept by name, railway lines with their
// opening years (subway trunk lines by segment, the commuter railroads, PATH, light rail, AirTrains),
// the lost elevated railways (els) drawn from street geometry with their closing years, expressways and
// arterials, the landmarks the landmark layers model themselves, and the years built of towers OSM does
// not date. See scripts/cities/README.md.
//
// Opening years are from general history: the IRT/BMT/IND line histories (opening dates of each segment,
// e.g. the original IRT subway 27 Oct 1904, the Dual Contracts lines 1915-1928, the IND 1932-1940),
// the railroads' charters and first trains (New York & Harlem 1832-1842, Hudson River RR 1849, the Brooklyn
// & Jamaica RR 1836, the New Jersey RR 1834-36, Penn Station's tunnels 1910, Hell Gate Bridge 1917), the
// Hudson & Manhattan tubes (1908-1912), and the parkway/expressway openings (Bronx River Parkway 1925 ...
// the Cross Bronx 1963, the Verrazzano 1964).

/** Same as src/cities/new-york/config.ts: [west, south, east, north] and the frame origin [lon, lat] (the Battery). */
export const bounds = [-74.37, 40.44, -73.65, 40.98];
export const origin = [-74.011, 40.706];
/** The inner area: Manhattan, the south and west Bronx, Brooklyn and western Queens, Hudson County. */
export const core = [-74.12, 40.56, -73.74, 40.92];
/** Tall-building queries: the core in 5 x 5 tiles (Manhattan alone has thousands of 12-storey buildings). */
export const tallTiles = [5, 5];
/** building:part queries over Lower Manhattan, Midtown and the Upper East/West Side. */
export const partTiles = { from: [-74.03, 40.69], size: [0.03, 0.04], n: [2, 3] };
/** Very tall buildings (80 m+ / 22+ levels) outside the core: downtown Newark, Yonkers. */
export const bigTiles = {
  newark: [-74.20, 40.70, -74.12, 40.76],
  yonkers: [-73.91, 40.92, -73.85, 40.98],
};

/**
 * Rivers drawn as lines: OSM name -> [English name, width m, year dug]. The Hudson, the East River,
 * the Harlem River and the kills are tidal: OSM's coastline already cuts them out of the land, so only
 * the inland rivers and the canals are lines here (the Harlem gets a line for its narrow upper reach).
 */
export const RIVERS = {
  'Harlem River': ['Harlem River', 180],
  'Spuyten Duyvil Creek': ['Spuyten Duyvil Creek', 90],
  'Harlem River Ship Canal': ['Harlem River Ship Canal', 120, 1895],
  'Bronx River': ['Bronx River', 25],
  'Hutchinson River': ['Hutchinson River', 60],
  'Westchester Creek': ['Westchester Creek', 60],
  'Newtown Creek': ['Newtown Creek', 70],
  'Dutch Kills': ['Dutch Kills', 30],
  'English Kills': ['English Kills', 30],
  'Gowanus Canal': ['Gowanus Canal', 30, 1869],
  'Flushing Creek': ['Flushing River', 80],
  'Coney Island Creek': ['Coney Island Creek', 40],
  'Passaic River': ['Passaic River', 130],
  'Hackensack River': ['Hackensack River', 220],
  'Saddle River': ['Saddle River', 15],
  'Second River': ['Second River', 10],
  'Third River': ['Third River', 8],
  'Overpeck Creek': ['Overpeck Creek', 40],
  'Berrys Creek': ['Berrys Creek', 25],
  'Rahway River': ['Rahway River', 25],
  'Elizabeth River': ['Elizabeth River', 15],
  'Fresh Kills': ['Fresh Kills', 80],
  'Richmond Creek': ['Richmond Creek', 25],
  'Mill River': ['Mill River', 10],
};

/** Parks to keep regardless of size (OSM names are English already). Other parks are kept above 6 ha. */
export const PARKS = Object.fromEntries([
  'Central Park', 'Prospect Park', 'Battery Park', 'Bowling Green', 'City Hall Park', 'Washington Square Park',
  'Union Square Park', 'Madison Square Park', 'Bryant Park', 'Gramercy Park', 'Tompkins Square Park', 'Stuyvesant Square',
  'Columbus Park', 'Collect Pond Park', 'Duane Park', 'Zuccotti Park', 'Paley Park', 'Greenacre Park', 'Seward Park',
  'Sara D. Roosevelt Park', 'Hamilton Fish Park', 'Corlears Hook Park', 'The High Line', 'Hudson River Park',
  'Nelson A. Rockefeller Park', 'Robert F. Wagner Jr. Park', 'Teardrop Park', 'Bella Abzug Park', 'Riverside Park',
  'Riverside Park South', 'Morningside Park', 'Marcus Garvey Memorial Park', 'Jackie Robinson Park', 'St. Nicholas Park',
  'Carl Schurz Park', 'Thomas Jefferson Park', 'Highbridge Park', 'Fort Tryon Park', 'Inwood Hill Park',
  'Theodore Roosevelt Park', 'FDR Four Freedoms State Park', 'Governors Island', 'Brooklyn Bridge Park', 'Fort Greene Park',
  'McCarren Park', 'Domino Park', 'Gantry Plaza State Park', 'Hunter’s Point South Waterfront Park', 'Liberty State Park',
  'Stevens Park', 'Lincoln Park', 'Branch Brook Park', 'Randalls Island Park', 'Wards Island Park',
].map((n) => [n, n]));

// ---------------------------------------------------------------- railways

const IRT_7 = '#ee352e', IRT_LEX = '#00933c', IRT_FL = '#b933ad', IND_8 = '#0039a6', IND_6 = '#ff6319', IND_G = '#6cbe45';
const BMT_BW = '#fccc0a', BMT_J = '#996633', BMT_L = '#a7a9ac', SHUTTLE = '#808183', SAS = '#00add0';

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not drawn again). The subway's
 * physical trunk lines come first (OSM maps them as route=railway relations, "IRT Lexington Avenue Line"
 * ...), so each track gets the year its own segment opened; the service routes (NYCS - 1 Train ...) only
 * pick up what is left. opened: a year, or a function of a track's midpoint [lon, lat].
 * Subway kinds claim only railway=subway tracks: PATH and the Staten Island Railway are mapped as subway.
 */
export const LINES = [
  // --- IRT
  {
    name: 'IRT Broadway–Seventh Avenue Line', match: /^IRT Broadway–Seventh Avenue Line$/, kind: 'subway', color: IRT_7, key: true,
    // Times Sq-145th St 27 Oct 1904, 157th St Nov 1904, Dyckman/215th St 1906, 225th St 1907, 242nd St 1908;
    // Seventh Ave south of Times Sq 1 Jul 1918 (the H system), the Clark Street tunnel to Brooklyn 1919.
    opened: ([x, y]) => (x > -74.0045 && y < 40.708 ? 1919 : y < 40.7555 ? 1918 : y < 40.832 ? 1904 : y < 40.871 ? 1906 : y < 40.877 ? 1907 : 1908),
  },
  {
    name: 'IRT Lexington Avenue Line', match: /^IRT Lexington Avenue Line$/, kind: 'subway', color: IRT_LEX, key: true,
    // City Hall-Grand Central (Lafayette St, Fourth and Park Avenues) 1904; Fulton St-Bowling Green 1905;
    // Lexington Avenue north of Grand Central and on into the Bronx 17 Jul 1918.
    opened: ([x, y]) => (y < 40.7115 ? 1905 : y < 40.7525 ? 1904 : 1918),
  },
  { name: 'IRT 42nd Street Shuttle', match: /^IRT 42nd Street Line$/, kind: 'subway', color: SHUTTLE, opened: 1904 },
  {
    name: 'IRT Lenox Avenue Line', match: /^IRT Lenox Avenue Line$/, kind: 'subway', color: IRT_7,
    // Lenox Ave to 145th St 1904, the tunnel under the Harlem River to the Bronx 1905, 148th St terminal 1968.
    opened: ([x, y]) => (x > -73.934 && y > 40.81 ? 1905 : y > 40.8215 ? 1968 : 1904),
  },
  {
    name: 'IRT White Plains Road Line', match: /^IRT White Plains Road Line$/, kind: 'subway', color: IRT_7,
    // The Westchester Ave el to West Farms (180th St) 1904-05; White Plains Road to 219th St 1917, 241st St 1920.
    opened: ([, y]) => (y < 40.842 ? 1905 : y < 40.884 ? 1917 : 1920),
  },
  { name: 'IRT Jerome Avenue Line', match: /^IRT Jerome Avenue Line$/, kind: 'subway', color: IRT_LEX, opened: ([, y]) => (y < 40.868 ? 1917 : 1918) },
  {
    name: 'IRT Pelham Line', match: /^IRT Pelham Line$/, kind: 'subway', color: IRT_LEX,
    // Third Ave-138th St 1918, Hunts Point Ave 1919, Westchester Square and Pelham Bay Park 1920.
    opened: ([x]) => (x < -73.895 ? 1918 : x < -73.885 ? 1919 : 1920),
  },
  {
    name: 'IRT Flushing Line', match: /^IRT Flushing Line$/, kind: 'subway', color: IRT_FL, key: true,
    // Steinway Tunnel (Grand Central-Vernon Blvd) 1915, Queensboro Plaza 1916, the Queens el to 103rd St 1917,
    // 111th St 1925, Willets Point 1927, Flushing-Main St 1928; Fifth Ave 1926, Times Sq 1927, Hudson Yards 2015.
    opened: ([x]) =>
      x < -73.9905 ? 2015 : x < -73.9845 ? 1927 : x < -73.979 ? 1926 : x < -73.95 ? 1915 : x < -73.938 ? 1916
        : x < -73.862 ? 1917 : x < -73.853 ? 1925 : x < -73.838 ? 1927 : 1928,
  },
  {
    name: 'IRT Eastern Parkway Line', match: /^IRT Eastern Parkway Line$/, kind: 'subway', color: IRT_LEX,
    // Joralemon St tunnel to Borough Hall and Atlantic Ave 1908; the Clark St branch 1919; Eastern Parkway to Utica Ave 1920.
    opened: ([x, y]) => (x < -73.9895 && y > 40.6945 ? 1919 : x < -73.976 ? 1908 : 1920),
  },
  { name: 'IRT Nostrand Avenue Line', match: /^IRT Nostrand Avenue Line$/, kind: 'subway', color: IRT_7, opened: 1920 },
  { name: 'IRT New Lots Line', match: /^IRT New Lots Line$/, kind: 'subway', color: IRT_7, opened: ([x]) => (x < -73.901 ? 1920 : 1922) },
  // The New York, Westchester & Boston's line of 1912, closed 1937, reopened as the subway in 1941.
  { name: 'IRT Dyre Avenue Line', match: /^IRT Dyre Avenue Line$/, kind: 'subway', color: IRT_LEX, opened: 1941 },
  // --- BMT
  {
    name: 'BMT Broadway Line', match: /^BMT Broadway Line$/, kind: 'subway', color: BMT_BW, key: true,
    // Canal-14th St 1917, Rector St-Canal and 14th-Times Sq 1918, 57th St 1919; the Montague St tunnel and the
    // 60th St tunnel to Queens 1920.
    opened: ([x, y]) => (y < 40.703 && x > -74.013 ? 1920 : y < 40.718 ? 1918 : y < 40.737 ? 1917 : y < 40.757 ? 1918 : x > -73.97 ? 1920 : 1919),
  },
  { name: 'BMT 63rd Street Line', match: /^BMT 63rd Street Line$/, kind: 'subway', color: BMT_BW, opened: 2017 },
  { name: 'BMT Astoria Line', match: /^BMT Astoria Line$/, kind: 'subway', color: BMT_BW, opened: 1917 },
  {
    name: 'BMT Fourth Avenue Line', match: /^BMT Fourth Avenue Line$/, kind: 'subway', color: BMT_BW,
    // DeKalb Ave-59th St (and over the Manhattan Bridge) 1915, 86th St 1916, 95th St 1925.
    opened: ([, y]) => (y > 40.6405 ? 1915 : y > 40.619 ? 1916 : 1925),
  },
  { name: 'BMT Sea Beach Line', match: /^BMT Sea Beach Line$/, kind: 'subway', color: BMT_BW, opened: 1915 },
  { name: 'BMT West End Line', match: /^BMT West End Line$/, kind: 'subway', color: IND_6, opened: ([, y]) => (y > 40.61 ? 1916 : 1917) },
  // The Brooklyn, Flatbush & Coney Island Railway of 1878 (rebuilt in cuts and on embankment 1907); the subway under
  // Flatbush Ave from Prospect Park to DeKalb Ave 1920.
  { name: 'BMT Brighton Line', match: /^BMT Brighton Line$/, kind: 'subway', color: BMT_BW, opened: ([, y]) => (y > 40.663 ? 1920 : 1878) },
  { name: 'BMT Franklin Avenue Line', match: /^BMT Franklin Avenue Line$/, kind: 'subway', color: SHUTTLE, opened: 1878 },
  // The Culver el (McDonald Ave) 1919, to Coney Island 1920.
  { name: 'BMT Culver Line', match: /^BMT Culver Line$/, kind: 'subway', color: IND_6, opened: ([, y]) => (y > 40.605 ? 1919 : 1920) },
  {
    name: 'BMT Jamaica Line', match: /^BMT Jamaica Line$/, kind: 'subway', color: BMT_J,
    // The Broadway el (Brooklyn) 1885, Cypress Hills 1893, over the Williamsburg Bridge 1908, the Jamaica Ave el
    // to 111th St 1917 and 121st St 1918, the Archer Ave subway 1988.
    opened: ([x]) => (x < -73.963 ? 1908 : x < -73.897 ? 1885 : x < -73.872 ? 1893 : x < -73.836 ? 1917 : x < -73.815 ? 1918 : 1988),
  },
  { name: 'BMT Nassau Street Line', match: /^BMT Nassau Street Line$/, kind: 'subway', color: BMT_J, opened: ([, y]) => (y < 40.7105 ? 1931 : 1913) },
  // The Myrtle Ave el from Broadway to Wyckoff Ave 1889, the Lutheran Cemetery line to Metropolitan Ave 1906.
  { name: 'BMT Myrtle Avenue Line', match: /^BMT Myrtle Avenue Line$/, kind: 'subway', color: IND_6, opened: ([x]) => (x < -73.912 ? 1889 : 1906) },
  {
    name: 'BMT Canarsie Line', match: /^BMT Canarsie Line$/, kind: 'subway', color: BMT_L,
    // The 14th St-Eastern District subway: Sixth Ave-Montrose Ave 1924, Broadway Junction 1928, Eighth Ave 1931;
    // the old Canarsie railroad joined to the els 1906.
    opened: ([x]) => (x < -74.0 ? 1931 : x < -73.94 ? 1924 : x < -73.905 ? 1928 : 1906),
  },
  { name: 'BMT Archer Avenue Line', match: /^BMT Archer Avenue Line$/, kind: 'subway', color: BMT_J, opened: 1988 },
  { name: 'Chrystie Street Connection', match: /^Chrystie Street Connection$/, kind: 'subway', color: IND_6, opened: 1967 },
  { name: '60th Street Tunnel Connection', match: /^60th Street Tunnel Connection$/, kind: 'subway', color: BMT_BW, opened: 1955 },
  // --- IND
  { name: 'IND Eighth Avenue Line', match: /^IND Eighth Avenue Line$/, kind: 'subway', color: IND_8, key: true, opened: ([, y]) => (y < 40.712 ? 1933 : 1932) },
  { name: 'IND Concourse Line', match: /^IND Concourse Line$/, kind: 'subway', color: IND_6, opened: 1933 },
  {
    name: 'IND Queens Boulevard Line', match: /^IND Queens Boulevard Line$/, kind: 'subway', color: IND_8, key: true,
    // 53rd St tunnel-Roosevelt Ave 1933, Union Turnpike 1936, 169th St 1937, 179th St 1950.
    opened: ([x]) => (x < -73.885 ? 1933 : x < -73.83 ? 1936 : x < -73.788 ? 1937 : 1950),
  },
  { name: 'IND Crosstown Line', match: /^IND Crosstown Line$/, kind: 'subway', color: IND_G, opened: ([, y]) => (y > 40.723 ? 1933 : 1937) },
  {
    name: 'IND Sixth Avenue Line', match: /^IND Sixth Avenue Line$/, kind: 'subway', color: IND_6, key: true,
    // Houston St and the Rutgers St tunnel 1936, Sixth Avenue 15 Dec 1940, 57th St 1968.
    opened: ([, y]) => (y < 40.7315 ? 1936 : y > 40.762 ? 1968 : 1940),
  },
  {
    name: 'IND Fulton Street Line', match: /^IND Fulton Street Line$/, kind: 'subway', color: IND_8,
    // Jay St-Rockaway Ave 1936, Broadway East NY 1946, Euclid Ave 1948, joined to the 1915 Liberty Ave el in 1956.
    opened: ([x]) => (x < -73.912 ? 1936 : x < -73.903 ? 1946 : x < -73.871 ? 1948 : x < -73.864 ? 1956 : 1915),
  },
  // The Long Island Rail Road's trestle across Jamaica Bay (1880), rebuilt as the subway in 1956; Far Rockaway 1958.
  { name: 'IND Rockaway Line', match: /^IND Rockaway Line$/, kind: 'subway', color: IND_8, opened: ([x, y]) => (y < 40.6 && x > -73.78 ? 1958 : 1956) },
  // Jay St-Church Ave 1933; the ramp up to the Culver el (McDonald Ave, 1919, Coney Island 1920) 1954.
  { name: 'IND Culver Line', match: /^IND Culver Line$/, kind: 'subway', color: IND_6, opened: ([, y]) => (y > 40.6425 ? 1933 : y > 40.635 ? 1954 : y > 40.605 ? 1919 : 1920) },
  { name: 'IND 63rd Street Line', match: /^IND 63rd Street Line$/, kind: 'subway', color: IND_6, opened: ([x]) => (x > -73.938 ? 2001 : 1989) },
  { name: 'IND Archer Avenue Line', match: /^IND Archer Avenue Line$/, kind: 'subway', color: IND_8, opened: 1988 },
  { name: 'IND Second Avenue Line', match: /^IND Second Avenue Line$/, kind: 'subway', color: SAS, key: true, opened: 2017 },
  // The Staten Island Railway: Clifton-Tottenville 1860, St. George 1886 (subway track in OSM).
  { name: 'Staten Island Railway', match: /^Staten Island Railway$|^NYCS - Staten Island Railway/, kind: 'subway', color: '#1d2e86', opened: ([, y]) => (y > 40.62 ? 1886 : 1860) },
  // Anything a service route still holds (yard leads, connections).
  { name: 'New York City Subway', match: /^NYCS - /, kind: 'subway', color: SHUTTLE, opened: 1920 },
  // --- PATH (the Hudson & Manhattan Railroad), mapped as subway track.
  {
    name: 'PATH', match: /^PATH \(rail system\)$|^PATH: /, kind: 'subway', color: '#0082c6', key: true,
    // Hoboken-19th St 1908 (the uptown tubes), 33rd St 1910; the downtown tubes to Hudson Terminal 1909;
    // Grove St 1910, on to Newark 1911; Journal Square 1912.
    opened: ([x, y]) => (x > -74.03 && y > 40.746 ? 1910 : y > 40.727 ? 1908 : x > -74.03 ? 1909 : x > -74.045 ? 1910 : x > -74.075 ? 1912 : 1911),
  },
  // --- Light rail and the AirTrains
  {
    name: 'Hudson–Bergen Light Rail', match: /^Hudson–Bergen Light Rail/, kind: 'tram', color: '#00a3e0',
    // 34th St (Bayonne) and West Side Ave-Exchange Place 2000, Newport 2000, Hoboken 2002, 22nd St 2003, Lincoln
    // Harbor 2004, Port Imperial 2005, Tonnelle Ave 2006, 8th St (Bayonne) 2011.
    opened: ([x, y]) => (x < -74.08 ? 2000 : y < 40.658 ? 2011 : y < 40.668 ? 2003 : y < 40.729 ? 2000 : y < 40.737 ? 2002 : y < 40.762 ? 2004 : y < 40.778 ? 2005 : 2006),
  },
  // The Newark City Subway in the bed of the Morris Canal 1935; Grove St 2002; the Broad Street extension 2006.
  {
    name: 'Newark Light Rail', match: /^Newark Light Rail/, kind: 'tram', color: '#f9a51b',
    opened: ([x, y]) => (y > 40.79 ? 2002 : x > -74.1725 && x < -74.162 && y > 40.737 && y < 40.75 ? 2006 : 1935),
  },
  { name: 'AirTrain Newark', match: /^AirTrain Newark/, kind: 'monorail', color: '#5a6e7f', opened: 1996 },
  { name: 'AirTrain JFK', match: /^AirTrain JFK \(railways\)$|^(All Terminals Loop|Howard Beach Route|Jamaica Station Route)$/, kind: 'elevated', color: '#5a6e7f', opened: 2003 },
  // --- Main lines and commuter railroads
  {
    name: 'Northeast Corridor (Hell Gate Line)', match: /^Northeast Corridor \(New York to New Rochelle\)$/, kind: 'mainline', color: '#1f5aa6',
    // Penn Station and the East River tunnels 1910, the New York Connecting Railroad and Hell Gate Bridge 1917,
    // the Harlem River & Port Chester line in the Bronx 1873.
    opened: ([x, y]) => (x < -73.95 ? 1910 : y > 40.802 ? 1873 : 1917),
  },
  {
    name: 'Northeast Corridor', match: /^Northeast Corridor \(New York to Philadelphia\)$|^Northeast Corridor$/, kind: 'mainline', color: '#1f5aa6',
    // The North River tunnels and the Meadows line to Harrison 1910; the New Jersey Railroad from Newark south 1835.
    opened: ([x]) => (x > -74.155 ? 1910 : 1835),
  },
  { name: 'Harlem River Branch', match: /^Harlem River Branch$/, kind: 'mainline', color: '#1f5aa6', opened: 1873 },
  { name: 'Grand Central Terminal', match: /^Grand Central Terminal$/, kind: 'commuter', color: '#0039a6', opened: 1871 },
  {
    name: 'Harlem Line', match: /^Harlem Line$|^Metro-North Harlem Line/, kind: 'commuter', color: '#0039a6',
    // The New York & Harlem Railroad: Manhattan to Harlem 1837, across the Harlem River to Fordham 1841, Williams Bridge 1842.
    opened: ([, y]) => (y < 40.81 ? 1837 : y < 40.865 ? 1841 : 1842),
  },
  {
    name: 'Hudson Line', match: /^Hudson Line$|^Metro-North Hudson Line/, kind: 'commuter', color: '#009b3a',
    // The Hudson River Railroad 1849; the Spuyten Duyvil & Port Morris link to Mott Haven 1871; the Empire Connection to Penn Station 1991.
    opened: ([x, y]) => (x > -73.925 && y < 40.88 ? 1871 : x < -73.95 && y < 40.758 ? 1991 : 1849),
  },
  { name: 'New Haven Line', match: /^New Haven Line$|^Metro-North New Haven Line/, kind: 'commuter', color: '#ee0034', opened: 1848 },
  { name: 'LIRR Penn Station Branch', match: /^LIRR Penn Station Branch$/, kind: 'commuter', color: '#0f6e4f', opened: 1910 },
  { name: 'LIRR Grand Central Branch', match: /^LIRR Grand Central Branch$/, kind: 'commuter', color: '#0f6e4f', opened: 2023 },
  // The Brooklyn & Jamaica Railroad down Atlantic Avenue, 1836.
  { name: 'LIRR Atlantic Branch', match: /^Atlantic Branch$/, kind: 'commuter', color: '#0f6e4f', opened: 1836 },
  // Hunters Point (Long Island City)-Jamaica 1861; Jamaica east 1837.
  { name: 'LIRR Main Line', match: /^Long Island Main Line$|^LIRR Long Island City Branch$/, kind: 'commuter', color: '#0f6e4f', opened: ([x]) => (x > -73.8 ? 1837 : 1861) },
  { name: 'LIRR Port Washington Branch', match: /^LIRR Port Washington Branch$/, kind: 'commuter', color: '#0f6e4f', opened: ([x]) => (x < -73.83 ? 1854 : 1866) },
  { name: 'LIRR Montauk Branch', match: /^Montauk Branch$/, kind: 'commuter', color: '#0f6e4f', opened: 1869 },
  { name: 'LIRR Far Rockaway Branch', match: /^Far Rockaway Branch$/, kind: 'commuter', color: '#0f6e4f', opened: 1869 },
  { name: 'Long Island Rail Road', match: /^LIRR /, kind: 'commuter', color: '#0f6e4f', opened: 1870 },
  // The Morris & Essex: Newark-Orange 1836, to Hoboken across the meadows 1862.
  { name: 'Morris & Essex Lines', match: /^Main Line \(Morris and Essex Railroad\)$|^NJ Transit (Morristown Line|Gladstone Branch)/, kind: 'commuter', color: '#00a94f', opened: ([x]) => (x > -74.17 ? 1862 : 1836) },
  { name: 'Montclair-Boonton Line', match: /^Boonton Branch$|^DL&W Mainline$|^NJ Transit Montclair-Boonton/, kind: 'commuter', color: '#e66b5b', opened: 1870 },
  { name: 'Main Line (Erie)', match: /^Paterson and Hudson River Railroad$|^NJ Transit Main Line/, kind: 'commuter', color: '#ffcf01', opened: 1833 },
  { name: 'Bergen County Line', match: /^Bergen County Branch$|^NJ Transit Bergen County/, kind: 'commuter', color: '#ffcf01', opened: 1881 },
  { name: 'Pascack Valley Line', match: /^NJ Transit Pascack Valley/, kind: 'commuter', color: '#8e258d', opened: 1870 },
  { name: 'Meadowlands Rail Line', match: /^NJ Transit Meadowlands/, kind: 'commuter', color: '#8e258d', opened: 2009 },
  { name: 'Central Railroad of New Jersey', match: /^Main Line \(Central Railroad of New Jersey\)$|^NJ Transit Raritan Valley/, kind: 'commuter', color: '#faa634', opened: ([x]) => (x < -74.2 ? 1839 : 1864) },
  { name: 'North Jersey Coast Line', match: /^Main Line \(Perth Amboy and Woodbridge Railroad\)$|^New York and Long Branch Railroad$|^NJ Transit North Jersey Coast/, kind: 'commuter', color: '#00a4e4', opened: ([, y]) => (y > 40.52 ? 1858 : 1875) },
  { name: 'Northeast Corridor Line', match: /^NJ Transit Northeast Corridor/, kind: 'commuter', color: '#ef3e42', opened: 1910 },
  { name: 'Amtrak', match: /^Amtrak /, kind: 'mainline', color: '#1f5aa6', opened: 1910 },
];

/**
 * The lost lines OSM no longer maps: Manhattan's, the Bronx's and Brooklyn's elevated railways ("els") and the
 * Brooklyn Bridge trains, kind 'elevated', with their opening and closing years. Traced along today's street
 * centre lines by new-york.els-build.mjs (which writes new-york.els.mjs); post() below appends them to rail.json.
 */
export { HISTORIC_RAIL } from './new-york.els.mjs';

// ---------------------------------------------------------------- roads

/** Expressways and parkways by OSM way name: English name and opening year (or a function of a segment's midpoint). */
export const EXPRESSWAYS = [
  // Manhattan
  { match: /FDR Drive/, name: 'FDR Drive', opened: ([, y]) => (y < 40.733 ? 1954 : y < 40.80 ? 1942 : 1955) },
  { match: /Harlem River Drive/, name: 'Harlem River Drive', opened: 1964 },
  { match: /Henry Hudson Parkway/, name: 'Henry Hudson Parkway', opened: 1937 },
  { match: /West Side Highway/, name: 'West Side Highway', opened: 1937 },
  { match: /Trans-Manhattan Expressway/, name: 'Trans-Manhattan Expressway', opened: 1962 },
  { match: /George Washington Bridge Lower Level/, name: 'George Washington Bridge (lower level)', opened: 1962 },
  { match: /George Washington Bridge/, name: 'George Washington Bridge', opened: 1931 },
  { match: /Alexander Hamilton Bridge/, name: 'Alexander Hamilton Bridge', opened: 1963 },
  { match: /Holland Tunnel/, name: 'Holland Tunnel', opened: 1927 },
  { match: /Lincoln Tunnel/, name: 'Lincoln Tunnel', opened: 1937 },
  { match: /Queens–Midtown Tunnel/, name: 'Queens–Midtown Tunnel', opened: 1940 },
  { match: /Brooklyn–Battery Tunnel|Hugh L\. Carey/, name: 'Brooklyn–Battery Tunnel', opened: 1950 },
  // The Bronx
  { match: /Cross Bronx Expressway/, name: 'Cross Bronx Expressway', opened: ([x]) => (x < -73.92 ? 1955 : x < -73.87 ? 1963 : 1961) },
  { match: /Major Deegan/, name: 'Major Deegan Expressway', opened: ([, y]) => (y < 40.82 ? 1939 : 1956) },
  { match: /Bruckner Expressway/, name: 'Bruckner Expressway', opened: ([x]) => (x < -73.87 ? 1973 : 1961) },
  { match: /Bronx River Parkway/, name: 'Bronx River Parkway', opened: ([, y]) => (y < 40.84 ? 1951 : 1925) },
  { match: /Hutchinson River Parkway/, name: 'Hutchinson River Parkway', opened: ([, y]) => (y < 40.85 ? 1941 : 1928) },
  { match: /Hutchinson River Expressway/, name: 'Hutchinson River Expressway', opened: 1961 },
  { match: /Mosholu Parkway/, name: 'Mosholu Parkway', opened: 1937 },
  { match: /Sheridan/, name: 'Sheridan Expressway', opened: 1962 },
  { match: /Throgs Neck/, name: 'Throgs Neck Expressway', opened: 1961 },
  { match: /New England Thruway/, name: 'New England Thruway', opened: 1958 },
  { match: /New York State Thruway/, name: 'New York State Thruway', opened: 1956 },
  { match: /Cross County Parkway/, name: 'Cross County Parkway', opened: 1931 },
  { match: /Saw Mill River Parkway/, name: 'Saw Mill River Parkway', opened: 1929 },
  { match: /Sprain Brook Parkway/, name: 'Sprain Brook Parkway', opened: 1958 },
  { match: /Bronx–Whitestone Bridge|Whitestone Expressway/, name: 'Whitestone Expressway', opened: 1939 },
  { match: /Robert F\. Kennedy Bridge|Triborough/, name: 'Triborough Bridge', opened: 1936 },
  // Brooklyn and Queens
  { match: /Brooklyn–Queens Expressway/, name: 'Brooklyn–Queens Expressway', opened: ([x, y]) => (y < 40.70 && x < -73.98 ? 1954 : x < -73.94 ? 1957 : 1964) },
  { match: /Gowanus Expressway/, name: 'Gowanus Expressway', opened: 1941 },
  { match: /Prospect Expressway/, name: 'Prospect Expressway', opened: 1962 },
  { match: /Belt Parkway/, name: 'Belt Parkway', opened: 1940 },
  { match: /Long Island Expressway/, name: 'Long Island Expressway', opened: ([x]) => (x < -73.92 ? 1940 : x < -73.85 ? 1955 : 1958) },
  { match: /Grand Central Parkway/, name: 'Grand Central Parkway', opened: 1936 },
  { match: /Jackie Robinson Parkway|Interborough/, name: 'Interborough Parkway', opened: 1935 },
  { match: /Van Wyck Expressway/, name: 'Van Wyck Expressway', opened: 1950 },
  { match: /Clearview Expressway/, name: 'Clearview Expressway', opened: 1963 },
  { match: /Cross Island Parkway/, name: 'Cross Island Parkway', opened: 1940 },
  { match: /Nassau Expressway/, name: 'Nassau Expressway', opened: 1971 },
  { match: /JFK Expressway/, name: 'JFK Expressway', opened: 1992 },
  { match: /Northern State Parkway/, name: 'Northern State Parkway', opened: 1931 },
  { match: /Southern State Parkway/, name: 'Southern State Parkway', opened: 1927 },
  // Staten Island
  { match: /Verrazzano/, name: 'Verrazzano–Narrows Bridge', opened: 1964 },
  { match: /Staten Island Expressway/, name: 'Staten Island Expressway', opened: 1964 },
  { match: /West Shore Expressway/, name: 'West Shore Expressway', opened: 1976 },
  { match: /Korean War Veterans Parkway|Richmond Parkway/, name: 'Korean War Veterans Parkway', opened: 1972 },
  { match: /Martin Luther King Jr\. Expressway/, name: 'Martin Luther King Jr. Expressway', opened: 1958 },
  { match: /Goethals Bridge/, name: 'Goethals Bridge', opened: 1928 },
  { match: /Outerbridge Crossing/, name: 'Outerbridge Crossing', opened: 1928 },
  { match: /Bayonne Bridge/, name: 'Bayonne Bridge', opened: 1931 },
  // New Jersey
  { match: /New Jersey Turnpike Newark Bay Extension/, name: 'Newark Bay Extension', opened: 1956 },
  { match: /New Jersey Turnpike Western Spur/, name: 'New Jersey Turnpike (Western Spur)', opened: 1970 },
  { match: /New Jersey Turnpike/, name: 'New Jersey Turnpike', opened: 1951 },
  { match: /Garden State Parkway/, name: 'Garden State Parkway', opened: 1955 },
  { match: /Pulaski Skyway/, name: 'Pulaski Skyway', opened: 1932 },
  { match: /Christopher Columbus Highway/, name: 'Interstate 80', opened: 1965 },
  { match: /Essex Freeway/, name: 'Interstate 280', opened: 1973 },
  { match: /Palisades Interstate Parkway/, name: 'Palisades Interstate Parkway', opened: 1958 },
  { match: /McCarter Highway/, name: 'McCarter Highway', opened: 1950 },
  { match: /McLean Boulevard/, name: 'McLean Boulevard', opened: 1932 },
  { match: /Larry Doby Highway/, name: 'Route 120', opened: 1976 },
  { match: /Newark-Jersey City Turnpike|New Wittpenn Bridge/, name: 'Newark Turnpike', opened: 1930 },
  { match: /12th Street Viaduct|14th Street Viaduct|NJ 139/, name: 'Route 139 (Holland Tunnel approach)', opened: 1927 },
  { match: /Port Jersey Boulevard/, name: 'Port Jersey Boulevard', opened: 1980 },
  // Unnamed motorways (the script matches names only; these are New Jersey's numbered routes - I-78 through
  // Newark 1989, NJ 21, NJ 3, NJ 440, US 1-9's freeway sections, I-280's ends ...): a rough date by place.
  { match: /^\s*$/, name: 'Expressway', opened: ([x, y]) => (x < -74.15 ? 1970 : y > 40.78 ? 1955 : 1965) },
];

/** Expressways tagged as trunk roads (fetched with the arterials). */
export const trunkExpressways = [
  { test: /^Nassau Expressway$/, road: { name: 'Nassau Expressway', opened: 1971 } },
];

/** Manhattan island, roughly: [lon, lat] ring. */
const MANHATTAN = [[-74.021, 40.699], [-74.011, 40.699], [-73.998, 40.707], [-73.972, 40.709], [-73.969, 40.728], [-73.957, 40.758],
  [-73.928, 40.795], [-73.934, 40.81], [-73.933, 40.836], [-73.907, 40.873], [-73.927, 40.881], [-73.95, 40.851], [-74.012, 40.758], [-74.021, 40.699]];
function inPoly([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * When a street was opened, by place: Manhattan's grid (the Commissioners' Plan of 1811) was cut and graded
 * northwards through the 19th century - below Chambers Street the colonial streets are older; elsewhere the
 * streets of Brooklyn, Hudson County, Queens and the Bronx were laid out as the city spread (roughly with
 * distance from the Battery); Newark's and the old villages' main roads are old routes (null).
 */
export const streetYear = ([x, y]) => {
  if (inPoly([x, y], MANHATTAN))
    return y < 40.712 ? null : y < 40.722 ? 1790 : y < 40.733 ? 1815 : y < 40.745 ? 1830 : y < 40.76 ? 1840 : y < 40.775 ? 1855
      : y < 40.79 ? 1865 : y < 40.805 ? 1875 : y < 40.83 ? 1885 : 1895;
  if (x < -74.135 && y > 40.69 && y < 40.79) return null; // Newark
  const km = Math.hypot((x - origin[0]) * 84.4, (y - origin[1]) * 110.95);
  return Math.min(1925, Math.max(1800, Math.round((1790 + km * 7.5) / 5) * 5));
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Old routes (there from the start): the Dutch and colonial roads, the turnpikes and post roads. */
const OLD_ROADS = /^(Broadway|Bowery|Park Row|Kings Highway|Jamaica Avenue|Flatbush Avenue|Fulton Street|Boston (Post )?Road|Northern Boulevard|Hillside Avenue|Bergen Turnpike|Paterson Plank Road|Newark-Jersey City Turnpike|Kingsbridge Road|Old Fulton Street|Hempstead Avenue|Main Street|Westchester Avenue|Williamsbridge Road|Richmond Road|Richmond Terrace|Amboy Road|Hylan Boulevard)$/;

/** Arterials by OSM name: English name and the year the road was cut or opened (null = an old route, there from the start). */
export const ARTERIALS = [
  { match: /^Brooklyn Bridge$/, name: 'Brooklyn Bridge', opened: 1883 },
  { match: /^Williamsburg Bridge$/, name: 'Williamsburg Bridge', opened: 1903 },
  { match: /^Manhattan Bridge$/, name: 'Manhattan Bridge', opened: 1909 },
  { match: /^Queensboro Bridge$/, name: 'Queensboro Bridge', opened: 1909 },
  { match: /^Willis Avenue Bridge$/, name: 'Willis Avenue Bridge', opened: 1901 },
  { match: /^Pulaski Bridge$/, name: 'Pulaski Bridge', opened: 1954 },
  { match: /^Marine Parkway/, name: 'Marine Parkway Bridge', opened: 1937 },
  { match: /^Cross Bay (Bridge|Boulevard|Parkway)$/, name: 'Cross Bay Boulevard', opened: 1925 },
  { match: /^FDR Drive$/, name: 'FDR Drive', opened: 1942 },
  { match: /^Grand Concourse$/, name: 'Grand Concourse', opened: 1909 },
  { match: /^Ocean Parkway$/, name: 'Ocean Parkway', opened: 1876 },
  { match: /^Eastern Parkway$/, name: 'Eastern Parkway', opened: 1874 },
  { match: /^Pelham Parkway$/, name: 'Pelham Parkway', opened: 1912 },
  { match: /^Mosholu Parkway$/, name: 'Mosholu Parkway', opened: 1937 },
  { match: /^Queens Boulevard$/, name: 'Queens Boulevard', opened: 1910 },
  { match: /^Woodhaven Boulevard$/, name: 'Woodhaven Boulevard', opened: 1920 },
  { match: /^Francis Lewis Boulevard$/, name: 'Francis Lewis Boulevard', opened: 1925 },
  { match: /^Union Turnpike$/, name: 'Union Turnpike', opened: 1925 },
  { match: /^Linden Boulevard$/, name: 'Linden Boulevard', opened: 1920 },
  { match: /^(North|South) Conduit (Avenue|Boulevard)$/, name: 'Conduit Avenue', opened: 1940 },
  { match: /^Horace Harding Expressway$/, name: 'Horace Harding Expressway', opened: 1955 },
  { match: /^Van Wyck Expressway$/, name: 'Van Wyck Expressway', opened: 1950 },
  { match: /^Hylan Boulevard$/, name: 'Hylan Boulevard', opened: 1925 },
  { match: /^Sheridan Boulevard$/, name: 'Sheridan Boulevard', opened: 1963 },
  { match: /^Bruckner Boulevard$/, name: 'Bruckner Boulevard', opened: 1920 },
  { match: /^Shore Road$/, name: 'Shore Road', opened: 1895 },
  { match: /^Tillary Street$/, name: 'Tillary Street', opened: 1950 },
  { match: /^Brooklyn Bridge Boulevard$|^Cadman Plaza West$/, name: 'Cadman Plaza', opened: 1950 },
  { match: /^McGuinness Boulevard/, name: 'McGuinness Boulevard', opened: 1954 },
  { match: /^Flatbush Avenue Extension$/, name: 'Flatbush Avenue Extension', opened: 1909 },
  { match: /^Delancey Street$/, name: 'Delancey Street', opened: 1903 },
  { match: /^(West Street|11th Avenue|12th Avenue)$/, name: 'West Street', opened: null },
  { match: /^Riverside Drive$/, name: 'Riverside Drive', opened: 1880 },
  { match: /^Port Imperial Boulevard$/, name: 'Port Imperial Boulevard', opened: 2000 },
  { match: /^John F\.? Kennedy Boulevard$/, name: 'Kennedy Boulevard', opened: 1895 },
  { match: /^Boulevard East$/, name: 'Boulevard East', opened: 1900 },
];
// Every other named trunk/primary road in the cache, dated by streetYear (the script keeps otherwise only those with a ref).
{
  const { existsSync, readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const file = fileURLToPath(new URL('../../data/raw/new-york/arterials.json', import.meta.url));
  if (existsSync(file)) {
    const names = new Set();
    for (const e of JSON.parse(readFileSync(file, 'utf8')).elements) if (e.tags?.name && /^(trunk|primary)$/.test(e.tags.highway)) names.add(e.tags.name);
    const have = (n) => ARTERIALS.some((A) => A.match.test(n));
    for (const n of names) if (!have(n)) ARTERIALS.push({ match: new RegExp(`^${esc(n)}$`), name: n, opened: OLD_ROADS.test(n) ? null : streetYear });
  }
}

// ---------------------------------------------------------------- towers

/**
 * Towers the landmark layers model themselves (src/cities/new-york/landmarks-*.ts): kept but flagged so the
 * towers layer skips them. By name, and by place: LANDMARK_SITES are their sites and RESERVED ground
 * (landmarks-modern-sites.ts SITES / RESERVED_MODERN, landmarks-early-sites.ts) for the buildings that still
 * stand - any footprint of 30 m+ within the radius belongs to the model. Re-run when those lists change.
 */
export const LANDMARKS = /(?:^|\|)(?:Empire State Building|Chrysler Building|One World Trade Center|1 World Trade Center|Woolworth Building|Flatiron Building|Metropolitan Life Insurance Company Tower|Met Life Tower|One Times Square|Municipal Building|David N\. Dinkins Municipal Building|Williamsburgh Savings Bank Tower|One Hanson Place|40 Wall Street|The Trump Building|30 Rockefeller Plaza|Comcast Building|United Nations Secretariat Building|Secretariat Building|Seagram Building|MetLife Building|Citigroup Center|601 Lexington Avenue|432 Park Avenue|One57|Central Park Tower|111 West 57th Street|Steinway Tower|One Vanderbilt|30 Hudson Yards|10 Hudson Yards|Grand Central Terminal|Madison Square Garden|Trinity Church|St\.? Patrick['’]s Cathedral|Cathedral of Saint Patrick|Saint Patrick['’]s Cathedral)(?:\||$)/;
/** Names that LANDMARKS would catch but are ordinary towers. */
export const NOT_LANDMARK = /^$/;
/** [[lon, lat], radius m, min height]: any tall footprint here belongs to a modelled landmark. */
export const LANDMARK_SITES = [
  [[-73.989579, 40.741032], 28, 30], // Flatiron Building
  [[-73.986495, 40.756214], 20, 30], // One Times Square
  [[-73.987359, 40.741267], 18, 30], // Met Life Tower
  [[-74.008335, 40.712454], 34, 30], // Woolworth Building
  [[-74.003646, 40.712961], 45, 30], // Municipal Building
  [[-73.977283, 40.752654], 60, 30], // Grand Central Terminal
  [[-73.993491, 40.750528], 60, 30], // Madison Square Garden
  [[-73.977718, 40.685512], 30, 30], // Williamsburgh Savings Bank Tower
  [[-73.975339, 40.751596], 32, 30], // Chrysler Building
  [[-74.009802, 40.707028], 34, 30], // 40 Wall Street
  [[-73.985659, 40.748442], 55, 30], // Empire State Building
  [[-73.979649, 40.759164], 45, 30], // 30 Rockefeller Plaza
  [[-73.968097, 40.748928], 45, 30], // United Nations Secretariat
  [[-73.972001, 40.758384], 36, 30], // Seagram Building
  [[-73.976658, 40.753506], 50, 30], // MetLife (Pan Am) Building
  [[-74.013189, 40.712999], 40, 30], // One World Trade Center
  [[-73.9699, 40.758316], 45, 30], // Citigroup Center
  [[-73.971851, 40.761695], 24, 30], // 432 Park Avenue
  [[-73.978953, 40.765538], 30, 30], // One57
  [[-73.981026, 40.766413], 32, 30], // Central Park Tower
  [[-73.977546, 40.764847], 22, 30], // 111 West 57th Street
  [[-73.978542, 40.752971], 36, 30], // One Vanderbilt
  [[-74.000573, 40.753938], 45, 30], // 30 Hudson Yards
  [[-74.001571, 40.752702], 42, 30], // 10 Hudson Yards
  [[-74.012188, 40.708083], 36, 30], // Trinity Church (landmarks-early-sites.ts)
  [[-73.97605, 40.758468], 58, 30], // St. Patrick's Cathedral
];

/** Towers often mapped only as parts: [[lon, lat], radius m, name, year]. */
export const SITES = [];

/** Year built for well-known towers lacking a start_date: [regexp on name, year]. */
export const KNOWN = [
  // Lower Manhattan
  [/^Park Row Building$/, 1899], [/^St\.? Paul Building$/, 1898], [/^American Surety Building$/, 1896], [/^Bowling Green Offices/, 1898],
  [/^Trinity (and|&) U\.?S\.? Realty|^Trinity Building$|^U\.S\. Realty Building$/, 1907], [/^Equitable Building$/, 1915],
  [/^Woolworth Building$/, 1913], [/^Municipal Building|^David N\. Dinkins Municipal Building$/, 1914],
  [/^40 Wall Street$|^The Trump Building$/, 1930], [/^70 Pine Street$|^American International Building$/, 1932],
  [/^20 Exchange Place$/, 1931], [/^One Wall Street$|^1 Wall Street$/, 1931], [/^Bank of New York Mellon Building$/, 1931],
  [/^120 Wall Street$/, 1930], [/^Downtown Athletic Club$/, 1930], [/^Standard Oil Building$|^26 Broadway$/, 1928],
  [/^Cunard Building$/, 1921], [/^Barclay[- ]Vesey Building$|^Verizon Building$|^140 West Street$/, 1927],
  [/^AT&T Long Distance Building$|^32 Sixth Avenue$/, 1932], [/^Western Union Building$|^60 Hudson Street$/, 1930],
  [/^One Chase Manhattan Plaza$|^28 Liberty Street$/, 1961], [/^One Liberty Plaza$/, 1973], [/^One New York Plaza$/, 1969],
  [/^55 Water Street$/, 1972], [/^Two(?: |-)?World Financial Center|^225 Liberty Street$/, 1987], [/^200 Liberty Street$|^One World Financial Center$/, 1986],
  [/^250 Vesey Street$|^Four World Financial Center$/, 1986], [/^Brookfield Place|^World Financial Center/, 1987],
  [/^200 West Street$|^Goldman Sachs/, 2009], [/^7 World Trade Center$/, 2006], [/^4 World Trade Center$/, 2013],
  [/^3 World Trade Center$/, 2018], [/^One World Trade Center$|^1 World Trade Center$/, 2014],
  [/^8 Spruce Street$|^New York by Gehry$/, 2011], [/^56 Leonard Street$/, 2017], [/^30 Park Place$/, 2016],
  [/^The Beekman/, 2016], [/^125 Greenwich Street$/, 2023], [/^One Manhattan Square$/, 2019], [/^Two Bridges Tower|^247 Cherry Street$/, 2021],
  [/^Silver Towers/, 1967], [/^Southbridge Towers$/, 1971], [/^Independence Plaza/, 1975],
  // Midtown
  [/^Flatiron Building$/, 1902], [/^Metropolitan Life Insurance Company Tower$|^Met Life Tower$/, 1909],
  [/^New York Life Building$/, 1928], [/^Empire State Building$/, 1931], [/^Chrysler Building$/, 1930],
  [/^Chanin Building$/, 1929], [/^Lincoln Building$|^One Grand Central Place$/, 1930], [/^Bowery Savings Bank|^110 East 42nd Street$/, 1923],
  [/^Daily News Building$|^220 East 42nd Street$/, 1930], [/^Tudor City/, 1928], [/^Fuller Building$/, 1929],
  [/^General Electric Building$|^570 Lexington Avenue$/, 1931], [/^Waldorf[- ]Astoria/, 1931], [/^Helmsley Building$|^230 Park Avenue$/, 1929],
  [/^MetLife Building$|^Pan Am Building$|^200 Park Avenue$/, 1963], [/^One Vanderbilt$/, 2020], [/^Grand Hyatt/, 1980],
  [/^Seagram Building$/, 1958], [/^Lever House$/, 1952], [/^Citigroup Center$|^601 Lexington Avenue$|^Citicorp Center$/, 1977],
  [/^432 Park Avenue$/, 2015], [/^Trump Tower$/, 1983], [/^IBM Building$|^590 Madison Avenue$/, 1983], [/^550 Madison Avenue$|^Sony Building$|^AT&T Building$/, 1984],
  [/^General Motors Building$/, 1968], [/^Solow Building$|^9 West 57th Street$/, 1974], [/^Carnegie Hall Tower$/, 1991],
  [/^One57$/, 2014], [/^Central Park Tower$/, 2020], [/^111 West 57th Street$|^Steinway Tower$/, 2021], [/^220 Central Park South$/, 2019],
  [/^53W53$|^53 West 53rd Street$/, 2019], [/^Metropolitan Tower$/, 1987], [/^CitySpire/, 1987], [/^Hearst Tower$/, 2006],
  [/^Time Warner Center$|^Deutsche Bank Center$/, 2003], [/^Trump International Hotel/, 1969],
  [/^Bank of America Tower$|^One Bryant Park$/, 2009], [/^The New York Times Building$/, 2007], [/^4 Times Square$|^One Five Seven/, 1999],
  [/^One Times Square$/, 1904], [/^Condé Nast Building$/, 1999], [/^Westin New York/, 2002], [/^Marriott Marquis/, 1985],
  [/^One Astor Plaza$/, 1972], [/^Paramount Building$/, 1927], [/^Worldwide Plaza$/, 1989], [/^Manhattan Plaza/, 1977],
  [/^New Yorker Hotel$|^The New Yorker/, 1930], [/^One Penn Plaza$/, 1972], [/^Two Penn Plaza$/, 1968], [/^Eleven Times Square$/, 2010],
  [/^3 Bryant Park$|^1095 Avenue of the Americas$/, 1974], [/^W\.? R\.? Grace Building$/, 1974], [/^1166 Avenue of the Americas$/, 1974],
  [/^Exxon Building$|^1251 Avenue of the Americas$/, 1971], [/^McGraw[- ]Hill Building$|^1221 Avenue of the Americas$/, 1972],
  [/^Time[- ]Life Building$|^1271 Avenue of the Americas$/, 1959], [/^Equitable Center|^787 Seventh Avenue$/, 1986],
  [/^AXA Equitable Center/, 1986], [/^CBS Building$|^Black Rock$/, 1964], [/^Burlington House|^1345 Avenue of the Americas$/, 1969],
  [/^30 Rockefeller Plaza$|^Comcast Building$|^GE Building$|^RCA Building$/, 1933], [/^International Building$/, 1935],
  [/^10 Rockefeller Plaza$|^1 Rockefeller Plaza$|^50 Rockefeller Plaza$/, 1937], [/^75 Rockefeller Plaza$/, 1947],
  [/^Rockefeller Center|^British Empire Building$|^La Maison Française$/, 1933], [/^Radio City Music Hall$/, 1932],
  [/^270 Park Avenue$|^JPMorgan Chase/, 2025], [/^Park Avenue Plaza$/, 1981], [/^Citigroup Building$|^399 Park Avenue$/, 1961],
  [/^Pierre Hotel$|^The Pierre$/, 1930], [/^Sherry[- ]Netherland/, 1927], [/^Hotel Pierre$/, 1930], [/^Essex House/, 1931],
  [/^Barbizon/, 1927], [/^Hampshire House$/, 1937], [/^Ritz Tower$/, 1926], [/^Beekman Tower$/, 1928], [/^River House$/, 1931],
  [/^Trump World Tower$/, 2001], [/^One United Nations Plaza$/, 1976], [/^United Nations Plaza/, 1966],
  [/^Manhattan West|^One Manhattan West$/, 2019], [/^Two Manhattan West$/, 2023], [/^The Spiral$|^66 Hudson Boulevard$/, 2022],
  [/^30 Hudson Yards$/, 2019], [/^35 Hudson Yards$/, 2019], [/^15 Hudson Yards$/, 2019], [/^10 Hudson Yards$/, 2016],
  [/^50 Hudson Yards$/, 2022], [/^55 Hudson Yards$/, 2018], [/^One Hudson Yards$/, 2017], [/^Hudson Commons$/, 2019],
  [/^One Madison$/, 2013], [/^Madison Square Park Tower|^45 East 22nd Street$/, 2017], [/^111 Murray Street$/, 2018],
  [/^Stuyvesant Town/, 1947], [/^Peter Cooper Village/, 1947], [/^Penn South|^Mutual Redevelopment Houses/, 1962],
  [/^London Terrace/, 1931], [/^Chelsea Hotel$|^Hotel Chelsea$/, 1884], [/^Starrett[- ]Lehigh Building$/, 1931],
  [/^Port Authority Building$|^111 Eighth Avenue$/, 1932], [/^Western Union Telegraph/, 1930],
  // Uptown
  [/^The Ansonia$|^Ansonia$/, 1904], [/^The Dakota$/, 1884], [/^San Remo/, 1930], [/^The Eldorado$|^Eldorado$/, 1931],
  [/^The Beresford$|^Beresford$/, 1929], [/^The Majestic$/, 1931], [/^The Century$/, 1931], [/^Riverside Church$/, 1930],
  [/^Columbia University Medical Center|^Presbyterian Hospital/, 1928], [/^Lincoln Towers/, 1964], [/^Riverside South|^Trump Place/, 1999],
  [/^Waterside Plaza/, 1974], [/^Kips Bay Towers/, 1963], [/^Bellevue/, 1973], [/^NYU Langone|^Tisch Hospital$/, 1963],
  // Brooklyn, Queens, New Jersey
  [/^Williamsburgh Savings Bank|^One Hanson Place$/, 1929], [/^The Brooklyn Tower$|^9 DeKalb Avenue$/, 2022], [/^Brooklyn Point$/, 2021],
  [/^Eleven Hoyt$/, 2020], [/^388 Bridge Street$/, 2014], [/^The Hub$|^333 Schermerhorn/, 2017], [/^Avalon Willoughby/, 2016],
  [/^MetroTech/, 1990], [/^Montague[- ]Court Building$|^16 Court Street$/, 1927], [/^Brooklyn Municipal Building$/, 1926],
  [/^One Court Square$|^Citigroup Building$|^Citicorp Building$/, 1990], [/^Skyline Tower$/, 2021], [/^Court Square City View Tower$/, 2017],
  [/^Galerie$/, 2019], [/^Sven$/, 2020], [/^Jackson Park/, 2019], [/^Eagle \+ West|^Greenpoint Landing/, 2019],
  [/^Goldman Sachs Tower$|^30 Hudson Street$/, 2004], [/^99 Hudson Street$/, 2019], [/^Trump Plaza Residences$/, 2008],
  [/^Urby/, 2016], [/^The Journal Squared|^Journal Squared/, 2017], [/^Newport Tower$/, 1990], [/^Harborside/, 1930],
  [/^Exchange Place Centre$|^10 Exchange Place$/, 1989], [/^101 Hudson Street$/, 1992], [/^Colgate/, 1985],
  [/^National Newark Building$/, 1931], [/^Eleven 80$|^1180 Raymond Boulevard$/, 1930], [/^Prudential Tower$/, 1960],
];

/** Condominium towers of the 2000s-2020s boom (names by brand): built [from, to]. */
export const CONDO = /^(The )?(Avalon|AvalonBay|Urby|Gotham West|Sky$|EOS$|Via 57|Ten23|The Eugene|Hudson Yards Tower|One Riverside Park|Waterline Square|Riverside Center)/;
export const condoYears = [2002, 2024];

/** District boxes [w, s, e, n] -> year range for towers in them without a date: tall (h >= split) / shorter. */
export const DISTRICTS = [
  { box: [-74.0055, 40.749, -73.994, 40.759], name: 'Hudson Yards / Manhattan West', tall: [2015, 2023], short: [1990, 2022], split: 100 },
  { box: [-74.0195, 40.703, -74.0125, 40.7185], name: 'Battery Park City', tall: [1985, 2010], short: [1982, 2012], split: 120 },
  { box: [-74.0185, 40.702, -74.0, 40.7125], name: 'Financial District', tall: [1915, 2018], short: [1900, 2010], split: 150 },
  { box: [-73.994, 40.748, -73.966, 40.766], name: 'Midtown', tall: [1925, 2021], short: [1910, 2015], split: 150 },
  { box: [-73.985, 40.762, -73.97, 40.769], name: 'Billionaires’ Row (57th Street)', tall: [2010, 2021], short: [1915, 2015], split: 200 },
  { box: [-74.045, 40.71, -74.028, 40.735], name: 'Jersey City waterfront', tall: [1988, 2023], short: [1986, 2022], split: 100 },
  { box: [-73.96, 40.738, -73.935, 40.76], name: 'Long Island City', tall: [2008, 2024], short: [2005, 2024], split: 100 },
  { box: [-73.995, 40.685, -73.975, 40.698], name: 'Downtown Brooklyn', tall: [2007, 2023], short: [1925, 2020], split: 120 },
  { box: [-73.965, 40.715, -73.94, 40.735], name: 'Williamsburg/Greenpoint waterfront', tall: [2008, 2024], short: [2005, 2024], split: 60 },
  { box: [-74.17, 40.725, -74.16, 40.745], name: 'Downtown Newark', tall: [1925, 1990], short: [1910, 2000], split: 100 },
];

/**
 * Years built for undated towers outside DISTRICTS, by height: [above m, from, to] (first match). Manhattan
 * built tall from the 1890s: its 12-20 storey lofts, hotels and apartment houses mostly date 1905-1931; the
 * outer boroughs' 12+ storey buildings are mostly post-war housing.
 */
export const heightYears = [[250, 1970, 2024], [150, 1928, 2022], [90, 1915, 2020], [-Infinity, 1910, 2020]];

/** Manhattan has more tall buildings than Tokyo: keep more (tallest first; landmarks always). */
export const maxTowers = 7000;

// ---------------------------------------------------------------- after the build

/**
 * Applied to each output before it is written. build-city-geo.mjs does not call a settings hook yet (see
 * the note at the end of this file), so the shim below runs it on the written files at exit.
 *   rail.json:   the lost els (HISTORIC_RAIL) are added; subway kind tracks at grade (the Brighton and Sea
 *                Beach cuts, the Rockaway trestle, PATH to Newark, the Staten Island Railway) become kind
 *                'subway-surface' (the stage draws subway class only where elevated); the Staten Island
 *                Railway is a 'commuter' line.
 *   towers.json: the stage reads years before 1901 as unknown, so the few 1890s towers count from 1901.
 */
const posted = new Set();
/** Subway-kind tracks at grade, on embankment or in open cut (a line's name and its midpoint). */
const SURFACE = (name, [x, y]) =>
  (name === 'BMT Brighton Line' && y < 40.66) || (name === 'BMT Franklin Avenue Line' && y < 40.68) || (name === 'BMT Sea Beach Line' && y < 40.632)
  || name === 'IRT Dyre Avenue Line' || (name === 'IND Rockaway Line' && y < 40.665) || (name === 'BMT Canarsie Line' && x > -73.902)
  || (name === 'BMT Myrtle Avenue Line' && x > -73.905) || (name === 'BMT West End Line' && y < 40.6) || (name === 'PATH' && x < -74.07);
/** The East River's centre line, the Battery to Hell Gate. */
const EAST_RIVER = [[-74.012, 40.698], [-73.99, 40.704], [-73.975, 40.708], [-73.965, 40.722], [-73.96, 40.74], [-73.953, 40.757], [-73.94, 40.775]];
/** Does a line cross the East River? */
export function overEastRiver(line) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  const x = (a, b, c, d) => o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  for (let k = 0; k < line.length - 1; k++) for (let m = 0; m < EAST_RIVER.length - 1; m++) if (x(line[k], line[k + 1], EAST_RIVER[m], EAST_RIVER[m + 1])) return true;
  return false;
}

export async function post(name, data) {
  posted.add(name);
  if (name === 'rail.json') {
    const { HISTORIC_RAIL } = await import('./new-york.els.mjs');
    const out = data.filter((e) => !e.lost);
    for (const e of out) {
      const mid = e.line[Math.floor(e.line.length / 2)];
      if (e.name === 'Staten Island Railway') { e.kind = 'commuter'; if (!e.elevated) delete e.tunnel; continue; }
      if (e.kind !== 'subway' || e.elevated || !SURFACE(e.name, mid)) continue;
      // The script reads every subway-kind track without a bridge tag as a tunnel; these run in the open.
      delete e.tunnel;
      e.kind = 'subway-surface';
    }
    // The engine lays every elevated line at a fixed 9 m on piers: across the East River that is a low viaduct far
    // below the bridge decks. Hide the spans on the Brooklyn, Manhattan, Williamsburg and Queensboro bridges (the
    // city's transport layer runs the Brooklyn Bridge's trains on the modelled deck itself).
    return [...out, ...HISTORIC_RAIL].map((e) => (e.elevated && overEastRiver(e.line) ? { ...e, tunnel: true } : e));
  }
  if (name === 'towers.json') {
    const years = await footprintYears();
    let dof = 0;
    const out = data.map((e) => {
      const r = { ...e };
      const known = r.name && KNOWN.find(([re]) => re.test(r.name));
      const at = KNOWN_AT.find(([p, rad]) => distM(centre(r.fp), p) < rad);
      const y = years(r);
      if (known) r.y = known[1];
      else if (at) r.y = at[2];
      else if (y) { r.y = y; dof++; }
      if (r.y < 1901) { r.built = r.y; r.y = 1901; }
      return r;
    });
    console.log(`  towers: ${dof} years from NYC's building footprints`);
    return out;
  }
  return data;
}

/** Towers OSM leaves unnamed whose footprint record keeps an older building's year: [[lon, lat], radius m, year]. */
const KNOWN_AT = [
  [[-73.9777, 40.7647], 40, 2021], // 111 West 57th Street (Steinway Tower) over the 1925 Steinway Hall
  // Footprint records that give the year work began:
  [[-74.0118, 40.7106], 45, 2013], // 4 World Trade Center
  [[-73.9789, 40.7656], 35, 2014], // One57
];

const centre = (fp) => { let x = 0, y = 0; for (const p of fp) { x += p[0]; y += p[1]; } return [x / fp.length, y / fp.length]; };
const M_LON = 111_320 * Math.cos((origin[1] * Math.PI) / 180);
const distM = (a, b) => Math.hypot((a[0] - b[0]) * M_LON, (a[1] - b[1]) * 110_950);
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Years built from NYC's Building Footprints (NYC Open Data, dataset 5zhs-2jue: every building in the five
 * boroughs with its roof height and construction year from the city's property records), for the buildings
 * 110 ft (33.5 m) and up; cached in data/raw/new-york/nyc-footprints.json. OSM's New York buildings were
 * imported from the same footprints but without the years. Returns tower -> year | null.
 */
async function footprintYears() {
  const { readFile, writeFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const file = fileURLToPath(new URL('../../data/raw/new-york/nyc-footprints.json', import.meta.url));
  let rows = await readFile(file, 'utf8').then(JSON.parse, () => null);
  if (!rows) {
    const url = 'https://data.cityofnewyork.us/resource/5zhs-2jue.json?$select=bin,name,construction_year,height_roof,the_geom&$where=height_roof>110&$limit=50000';
    console.log('fetch NYC building footprints');
    const res = await fetch(url, { headers: { 'User-Agent': 'timelines-build' } });
    if (!res.ok) { console.warn(`  NYC footprints: ${res.status} - towers keep their estimated years`); return () => null; }
    rows = await res.json();
    await writeFile(file, JSON.stringify(rows));
  }
  const CELL = 0.002;
  const grid = new Map();
  const cell = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  for (const r of rows) {
    const y = +r.construction_year;
    if (!(y >= 1700 && y <= 2026) || r.the_geom?.type !== 'MultiPolygon') continue;
    const rings = r.the_geom.coordinates.map((poly) => poly[0]);
    const c = centre(rings[0]);
    const f = { y, h: +r.height_roof * 0.3048, rings, c };
    const k = cell(c[0], c[1]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(f);
  }
  return (t) => {
    const p = centre(t.fp);
    const gx = Math.floor(p[0] / CELL), gy = Math.floor(p[1] / CELL);
    let best = null, bd = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const f of grid.get(`${gx + i},${gy + j}`) ?? []) {
          // the footprint holding the tower's centre (the one nearest its height if several), else one within 12 m
          const d = f.rings.some((r) => inRing(p, r)) ? Math.abs(f.h - t.h) / 1000 : distM(p, f.c) < 12 ? 1 + distM(p, f.c) : Infinity;
          if (d < bd) { bd = d; best = f; }
        }
    if (!best) return null;
    // A record keeping a low older building's year under a supertall (footprint lots reused) - not trusted.
    if (best.y < 1929 && t.h > 250) return null;
    return best.y;
  };
}

// Shim until build-city-geo.mjs calls `S.post(name, data)` itself in save(): when this module was loaded by
// the build script, rewrite the outputs it wrote in this run, once, at exit.
if (process.argv[1]?.endsWith('build-city-geo.mjs') && process.argv[2] === 'new-york') {
  const t0 = Date.now();
  process.once('beforeExit', async () => {
    const { readFile, writeFile, stat } = await import('node:fs/promises');
    const { fileURLToPath } = await import('node:url');
    for (const name of ['rail.json', 'towers.json']) {
      if (posted.has(name)) continue;
      const file = fileURLToPath(new URL(`../../public/data/new-york/${name}`, import.meta.url));
      const st = await stat(file).catch(() => null);
      if (!st || st.mtimeMs < t0) continue;
      const data = await post(name, JSON.parse(await readFile(file, 'utf8')));
      await writeFile(file, JSON.stringify(data));
      console.log(`post ${name}: ${data.length} entries`);
    }
  });
}
