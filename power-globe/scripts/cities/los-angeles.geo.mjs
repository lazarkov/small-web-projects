// Los Angeles's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs los-angeles [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - rivers and channels with their widths (the Venice and Naples canals with the years they were
// dug), parks kept by name, railway lines with their opening years (the Southern Pacific, Santa Fe and Salt
// Lake routes, the Alameda Corridor, Metrolink, Metro Rail by segment), the lost lines OSM no longer maps (the
// Pacific Electric "Red Cars" and the Los Angeles Railway "Yellow Cars", the Santa Fe's Pasadena line, the
// Los Angeles & San Pedro Railroad, the original Angels Flight) with their closing years, the freeways and
// arterials with their opening years, the landmarks the landmark layers model themselves, and the years built
// of towers OSM does not date. See scripts/cities/README.md.
//
// Opening years are from general history: the Los Angeles & San Pedro Railroad (26 Oct 1869), the Los Angeles
// & Independence Railroad to Santa Monica (1875), the Southern Pacific to San Fernando (Sep 1876) and east to
// Spadra (1874), the Santa Fe's Los Angeles & San Gabriel Valley Railroad to Pasadena (1885) and its line to
// Fullerton (1888), the Los Angeles Terminal Railway (1891) and the San Pedro, Los Angeles & Salt Lake (1905),
// Union Station (7 May 1939), the Pacific Electric (Long Beach line 4 Jul 1902 ... the last Red Car 9 Apr 1961),
// the Los Angeles Railway (horse cars 1874, electric 1887, the last Yellow Cars 31 Mar 1963), Metrolink
// (26 Oct 1992), Metro Rail (Blue Line 14 Jul 1990 and 15 Feb 1991, Red Line 30 Jan 1993, 13 Jul 1996,
// 12 Jun 1999, 24 Jun 2000, Green Line 12 Aug 1995, Gold Line 26 Jul 2003, Eastside 15 Nov 2009, Foothill
// 5 Mar 2016, Expo 28 Apr 2012 and 20 May 2016, Crenshaw/K Line 7 Oct 2022 and Nov 2024, the Regional
// Connector 16 Jun 2023, the D Line extension 2025-27), the Alameda Corridor (15 Apr 2002), and Caltrans'
// freeway openings (the Arroyo Seco Parkway 30 Dec 1940, the Cahuenga Pass 1940, the four-level interchange
// 1953, the Hollywood Freeway 1954, the Santa Monica Freeway Jan 1966, the Century Freeway 14 Oct 1993 ...).
//
// Lost lines are traced along today's street centre lines and abandoned railways from OpenStreetMap
// (data (c) OpenStreetMap contributors, ODbL), cached in data/raw/los-angeles/lost-streets.json and
// abandoned-rail.json, or follow today's Metro lines that reuse their rights of way.
//
// Note: OSM's Metro route relations carry only a ref ("A", "B" ...), and the build matches lines by relation
// name, so this module names them "Metro A Line" ... in the cached routes.json (patchRoutes() below).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Same as src/cities/los-angeles/config.ts: [west, south, east, north] and the frame origin [lon, lat] (the Plaza, El Pueblo). */
export const bounds = [-118.62, 33.72, -117.95, 34.3];
export const origin = [-118.239, 34.056];
/** The inner area: the basin from Santa Monica and the Valley to Pasadena, Long Beach and San Pedro. */
export const core = [-118.56, 33.72, -118.0, 34.25];
/** Tall-building queries: the core in 3 x 3 tiles. */
export const tallTiles = [3, 3];
/** building:part queries over Downtown (Bunker Hill, the Financial District, South Park). */
export const partTiles = { from: [-118.275, 34.035], size: [0.02, 0.02], n: [2, 2] };
export const bigTiles = {};
/** Parks fetched by name wherever they are tagged (Griffith Park is not leisure=park in OSM). */
export const parkNames = [
  'Griffith Park', 'Elysian Park', 'Kenneth Hahn State Recreation Area', 'Ernest E. Debs Regional Park', 'Los Angeles State Historic Park',
  'Will Rogers State Historic Park', 'Runyon Canyon Park', 'Sepulveda Basin Recreation Area', 'Hansen Dam Recreation Area',
  'Whittier Narrows Recreation Area', 'Exposition Park', 'El Dorado Regional Park', 'Santa Fe Dam Recreation Area', 'Franklin Canyon Park',
  'Point Fermin Park', 'Baldwin Hills Scenic Overlook', 'Topanga State Park', 'Eaton Canyon Natural Area', 'Gloria Molina Grand Park',
  'Pershing Square', 'Plaza de Los Ángeles', 'El Pueblo de Los Ángeles Historical Monument', 'Rancho Park', 'Hahamongna Watershed Park',
];

const RAW = fileURLToPath(new URL('../../data/raw/los-angeles/', import.meta.url));
const readRaw = (n) => (existsSync(RAW + n) ? JSON.parse(readFileSync(RAW + n, 'utf8')) : { elements: [] });

/** Name the Metro route relations by their ref (OSM leaves their name empty) so LINES can match them. */
function patchRoutes() {
  const f = RAW + 'routes.json';
  if (!existsSync(f)) return;
  const j = JSON.parse(readFileSync(f, 'utf8'));
  let n = 0;
  for (const e of j.elements) {
    const t = e.tags ?? {};
    if (!t.name && t.ref && /^(light_rail|subway)$/.test(t.route)) { t.name = `Metro ${t.ref} Line`; n++; }
  }
  if (n) writeFileSync(f, JSON.stringify(j));
}
patchRoutes();

/**
 * Rivers and channels drawn as lines: OSM name -> [English name, width m, year dug]. The Los Angeles River was
 * lined with concrete from 1938; its course is today's. The Venice canals were dug with Abbot Kinney's
 * "Venice of America" (1905), the Naples canals in Long Beach 1905-1910.
 */
export const RIVERS = {
  'Los Angeles River': ['Los Angeles River', 60],
  'Rio Hondo': ['Rio Hondo', 40],
  'Rio Hondo Channel': ['Rio Hondo', 40],
  'San Gabriel River': ['San Gabriel River', 50],
  'Dominguez Channel': ['Dominguez Channel', 30],
  'Compton Creek': ['Compton Creek', 20],
  'Los Cerritos Channel': ['Los Cerritos Channel', 35],
  'Alamitos Bay Channel': ['Alamitos Bay Channel', 40],
  'Big Tujunga River': ['Big Tujunga Wash', 25],
  'Grand Canal': ['Grand Canal', 14, 1905],
  'Carroll Canal': ['Carroll Canal', 12, 1905],
  'Eastern Canal': ['Eastern Canal', 12, 1905],
  'Howland Canal': ['Howland Canal', 12, 1905],
  'Linnie Canal': ['Linnie Canal', 12, 1905],
  'Sherman Canal': ['Sherman Canal', 12, 1905],
  'Rivo Alto Canal': ['Rivo Alto Canal', 20, 1907],
  'East Naples Canal': ['Naples Canal', 20, 1907],
};
/** The canals dug in the 20th century: their water areas are left to the river lines, which date them. */
export const young = /^(Grand|Carroll|Eastern|Howland|Linnie|Sherman|Rivo Alto|East Naples) Canal$/;
/** Streams OSM tags waterway=stream (not fetched by the build): added in post() from extra-waterways.json. */
const EXTRA_RIVERS = {
  // Ballona Creek: the old outlet of the Los Angeles River (until 1825), channelled 1935-38.
  'Ballona Creek': ['Ballona Creek', 35],
  'Arroyo Seco': ['Arroyo Seco', 15],
  'Tujunga Wash': ['Tujunga Wash', 30],
};

/** Parks kept whatever their size: OSM name -> English name. Other parks are kept above 6 ha. */
export const PARKS = Object.fromEntries([
  ['Plaza de Los Ángeles', 'The Plaza'],
  ['El Pueblo de Los Ángeles Historical Monument', 'El Pueblo de Los Ángeles'],
  ['Pershing Square', 'Pershing Square'],
  ['Gloria Molina Grand Park', 'Grand Park'],
  ['MacArthur Park', 'MacArthur Park'],
  ['Douglas MacArthur Park', 'MacArthur Park'],
  ['Echo Park', 'Echo Park'],
  ['Echo Park Recreation Center', 'Echo Park'],
  ['Exposition Park', 'Exposition Park'],
  ['Exposition Park Rose Garden', 'Exposition Park Rose Garden'],
  ['Hollenbeck Park', 'Hollenbeck Park'],
  ['Lincoln Park', 'Lincoln Park'],
  ['Palisades Park', 'Palisades Park'],
  ['Leimert Plaza Park', 'Leimert Plaza Park'],
  ['California Plaza Park', 'California Plaza'],
  ['Griffith Park', 'Griffith Park'],
  ['Elysian Park', 'Elysian Park'],
  ['Hancock Park', 'Hancock Park (La Brea Tar Pits)'],
  ['Los Angeles State Historic Park', 'Los Angeles State Historic Park'],
  ['Runyon Canyon Park', 'Runyon Canyon Park'],
  ['Bixby Park', 'Bixby Park'],
  ['Point Fermin Park', 'Point Fermin Park'],
  ['Brand Park', 'Brand Park'],
  ['Kenneth Hahn State Recreation Area', 'Kenneth Hahn State Recreation Area'],
]);

// ---------------------------------------------------------------- railways

const METRO = { A: '#0072bc', B: '#e3131b', C: '#58a738', D: '#a05da5', E: '#f7b618', K: '#e96bb0' };
const FREIGHT = '#8a8a8a';

/**
 * The A Line: the Blue Line, Long Beach-Pico 14 Jul 1990 and up Flower Street to 7th St/Metro Center 15 Feb 1991;
 * the Regional Connector under 2nd Street and Flower Street 16 Jun 2023; Little Tokyo-Union Station (the Eastside
 * extension, 15 Nov 2009); the Gold Line, Union Station-Sierra Madre Villa 26 Jul 2003 on the Santa Fe's old
 * Pasadena line; the Foothill extension east of Sierra Madre Villa 5 Mar 2016.
 */
const aLine = ([x, y]) => {
  if (y < 34.033) return 1990;
  if (x < -118.2545 && y < 34.0495) return 1991;
  if (x < -118.2385 && y < 34.0575) return 2023;
  if (y < 34.0555) return 2009;
  return x > -118.083 ? 2016 : 2003;
};
/** The E Line: the Eastside (Gold Line) extension 15 Nov 2009; Expo to La Cienega/Culver City Apr-Jun 2012, to Santa Monica 20 May 2016. */
const eLine = ([x, y]) => (x > -118.24 && y > 34.02 ? 2009 : x > -118.2685 ? 1991 : x > -118.392 ? 2012 : 2016);
/** The B Line: Union Station-Westlake/MacArthur Park 30 Jan 1993, Wilshire/Vermont 13 Jul 1996, Hollywood/Vine 12 Jun 1999, North Hollywood 24 Jun 2000. */
const bLine = ([x, y]) => (x > -118.2755 ? 1993 : y < 34.066 ? 1996 : y < 34.104 && x > -118.33 ? 1999 : 2000);
/** The D Line: Wilshire/Vermont-Wilshire/Western 13 Jul 1996; the extension to La Cienega 2025, Century City 2026, Westwood 2027. */
const dLine = ([x]) => (x > -118.2755 ? 1993 : x > -118.3095 ? 1996 : x > -118.377 ? 2025 : x > -118.415 ? 2026 : 2027);
/** The C Line (Green Line, 12 Aug 1995); its link north along Aviation to the Crenshaw line (Nov 2024). */
const cLine = ([x, y]) => (y > 33.935 && x > -118.39 && x < -118.36 ? 2024 : 1995);
/**
 * The K Line: Expo/Crenshaw-Westchester 7 Oct 2022; south to Aviation/Century and the C Line Nov 2024; on south over
 * the Green Line's El Segundo-Redondo Beach branch (12 Aug 1995).
 */
const kLine = ([, y]) => (y > 33.958 ? 2022 : y > 33.935 ? 2024 : 1995);
/** Within r m of Union Station (opened 7 May 1939, with its approach tracks). */
const nearUnion = ([x, y], r = 1500) => Math.hypot((x + 118.2365) * 92_000, (y - 34.0562) * 110_950) < r;

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not drawn again). Metro's light rail is
 * kind 'lightrail' (drawn as a commuter train unless CityConfig.transport.kinds maps it), the subway 'subway',
 * the freight and intercity routes 'mainline', Metrolink 'commuter'.
 */
export const LINES = [
  // --- Metro Rail (route relations named by patchRoutes())
  { name: 'Metro B Line', match: /^Metro B Line$/, kind: 'subway', color: METRO.B, key: true, opened: bLine },
  { name: 'Metro D Line', match: /^Metro D Line$/, kind: 'subway', color: METRO.D, key: true, opened: dLine },
  { name: 'Metro A Line', match: /^Metro A Line$/, kind: 'lightrail', color: METRO.A, key: true, opened: aLine },
  { name: 'Metro E Line', match: /^Metro E Line$/, kind: 'lightrail', color: METRO.E, key: true, opened: eLine },
  { name: 'Metro C Line', match: /^Metro C Line$/, kind: 'lightrail', color: METRO.C, opened: cLine },
  { name: 'Metro K Line', match: /^Metro K Line$/, kind: 'lightrail', color: METRO.K, opened: kLine },
  // The LAX Automated People Mover (opened 2026).
  { name: 'LAX Automated People Mover', match: /^SkyLink$/, kind: 'monorail', color: '#08a4cf', opened: 2026 },
  // --- main lines (the freight subdivisions carry Metrolink and Amtrak too)
  // The Alameda Corridor (15 Apr 2002): the freight line to the ports, in a trench through Vernon and Compton.
  { name: 'Alameda Corridor', match: /^Alameda Corridor Subdivision$|^PHL Alameda Corridor Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 2002 },
  // The Southern Pacific out of River Station along the Los Angeles River (1876); Union Station's approach 1939.
  { name: 'Southern Pacific (River line)', match: /^River Subdivision$/, kind: 'mainline', color: FREIGHT, opened: (p) => (nearUnion(p, 900) ? 1939 : 1876) },
  // The Southern Pacific to San Fernando and the San Fernando Tunnel (5 Sep 1876).
  { name: 'Southern Pacific (San Fernando line)', match: /^SCRRA Valley Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1876 },
  // Burbank-Chatsworth (1893), on through the Santa Susana tunnels as the Coast Line (1904).
  { name: 'Southern Pacific (Coast Line)', match: /^Ventura Subdivision$/, kind: 'mainline', color: FREIGHT, opened: ([x]) => (x > -118.60 ? 1893 : 1904) },
  // The Southern Pacific east to Spadra via Alhambra and the San Gabriel Valley (1874).
  { name: 'Southern Pacific (Alhambra line)', match: /^Alhambra Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1874 },
  { name: 'Southern Pacific (San Gabriel line)', match: /^San Gabriel Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1874 },
  // The Santa Fe from Los Angeles to Fullerton and San Diego (1888).
  { name: 'Santa Fe (San Bernardino Subdivision)', match: /^San Bernardino Subdivision$/, kind: 'mainline', color: FREIGHT, opened: (p) => (nearUnion(p, 900) ? 1939 : 1888) },
  // The San Pedro, Los Angeles & Salt Lake Railroad (1905; its Los Angeles Terminal Railway predecessor 1891).
  { name: 'Union Pacific (Los Angeles Subdivision)', match: /^Los Angeles Subdivision$/, kind: 'mainline', color: FREIGHT, opened: ([x]) => (x > -118.20 ? 1891 : 1905) },
  // The Los Angeles & San Pedro Railroad (1869) and the Southern Pacific's Wilmington line.
  { name: 'Union Pacific (San Pedro Subdivision)', match: /^UP San Pedro Subdivision$|^PHL San Pedro Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1869 },
  { name: 'Union Pacific (Wilmington Subdivision)', match: /^Wilmington Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1891 },
  // The Santa Fe's Redondo and Harbor line (1888).
  { name: 'Santa Fe (Harbor Subdivision)', match: /^old Harbor Subdivision$|^Redondo Beach Branch$|^Alla to Redondo Beach$|^Inglewood Branch$|^El Segundo Branch$/, kind: 'mainline', color: FREIGHT, opened: 1888 },
  // The Southern Pacific's Santa Ana branch (1875) and the Pacific Electric's freight lines.
  { name: 'Los Nietos Subdivision', match: /^Los Nietos Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1875 },
  { name: 'La Habra Subdivision', match: /^La Habra Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1908 },
  { name: 'Long Beach Subdivision', match: /^Long Beach Subdivision$/, kind: 'mainline', color: FREIGHT, opened: 1902 },
  { name: 'Pacific Electric (Santa Ana Branch)', match: /^West Santa Ana Branch$|^Santa Ana Industrial Lead$/, kind: 'mainline', color: FREIGHT, opened: 1905 },
  { name: 'Freight spurs', match: /Industrial Lead$|^West Basin Lead$|^Torrance Loop$/, kind: 'mainline', color: FREIGHT, opened: 1912 },
  // Metrolink (26 Oct 1992) on what the freight lines left: the approaches to Union Station (1939) and older track.
  { name: 'Metrolink', match: /^Metrolink /, kind: 'commuter', color: '#0171ce', opened: (p) => (nearUnion(p) ? 1939 : 1888) },
  { name: 'Amtrak', match: /^Amtrak |^Coast Starlight/, kind: 'mainline', color: '#1f5aa6', opened: (p) => (nearUnion(p) ? 1939 : 1888) },
  // The Waterfront Red Car, a heritage line in San Pedro (2003; suspended 2015).
  { name: 'Waterfront Red Car', match: /^Waterfront Red Car Line$/, kind: 'tram', color: '#b22222', opened: 2003 },
];

// ---------------------------------------------------------------- the lost lines

const RED = '#b0302a', YELLOW = '#d6a823', SANTA_FE = '#7d6a55';
const PFX = '(?:(?:North|South|East|West) )?';
/**
 * Lines OSM no longer maps, traced along today's streets. Each leg runs along one street (a name RegExp source,
 * without the North/South/East/West prefix) from the point nearest `from` to the point nearest `to`.
 * kind, opened, closed: from the lines' histories (closing = the last passenger run).
 */
const LOST = [
  // --- the Pacific Electric (the Red Cars)
  // The Hollywood line: Los Angeles Pacific to Hollywood (1904) along Sunset and Hollywood Boulevards; last run 1954.
  { name: 'Pacific Electric (Hollywood line)', kind: 'interurban', color: RED, opened: 1904, closed: 1954, legs: [
    ['Sunset Boulevard', [-118.2440, 34.0610], [-118.2870, 34.0975]],
    ['Hollywood Boulevard', [-118.2870, 34.0975], [-118.3650, 34.1015]],
  ] },
  // The Santa Monica Boulevard line to Sherman (West Hollywood), Beverly Hills, Sawtelle and Santa Monica (1896-1954).
  { name: 'Pacific Electric (Santa Monica Boulevard line)', kind: 'interurban', color: RED, opened: 1896, closed: 1954, legs: [
    ['Santa Monica Boulevard', [-118.2870, 34.0905], [-118.4950, 34.0170]],
  ] },
  // The Venice Short Line along the Venice Boulevard median (1902-1950).
  { name: 'Pacific Electric (Venice Short Line)', kind: 'interurban', color: RED, opened: 1902, closed: 1950, legs: [
    ['Venice Boulevard', [-118.2687, 34.0370], [-118.4700, 33.9880]],
  ] },
  // The Glendale-Burbank line: Glendale Boulevard to Glendale (1904), Brand Boulevard; to Burbank 1911; last run 1955.
  { name: 'Pacific Electric (Glendale-Burbank line)', kind: 'interurban', color: RED, opened: 1904, closed: 1955, legs: [
    ['Glendale Boulevard', [-118.2580, 34.0630], [-118.2600, 34.1220]],
    ['Brand Boulevard', [-118.2550, 34.1250], [-118.2555, 34.1650]],
  ] },
  // The Monrovia-Glendora line in the Huntington Drive median (1903-1951).
  { name: 'Pacific Electric (Monrovia-Glendora line)', kind: 'interurban', color: RED, opened: 1903, closed: 1951, legs: [
    ['Huntington Drive', [-118.1937, 34.0781], [-117.9550, 34.1395]],
  ] },
  // The San Fernando Valley line: Chandler Boulevard, Van Nuys (1911), Sherman Way to Owensmouth (1912); last run 1952.
  { name: 'Pacific Electric (San Fernando Valley line)', kind: 'interurban', color: RED, opened: 1911, closed: 1952, legs: [
    ['Chandler Boulevard', [-118.3770, 34.1685], [-118.4480, 34.1685]],
    ['Van Nuys Boulevard', [-118.4485, 34.1690], [-118.4485, 34.2010]],
    ['Sherman Way', [-118.4485, 34.2010], [-118.6000, 34.2010]],
  ] },
  // The San Vicente Boulevard line to Beverly Hills (1906? the Sherman-Beverly route), last run 1954.
  { name: 'Pacific Electric (Beverly Hills line)', kind: 'interurban', color: RED, opened: 1906, closed: 1954, legs: [
    ['San Vicente Boulevard', [-118.3478, 34.0517], [-118.3852, 34.0866]],
  ] },
  // --- the Los Angeles Railway (the Yellow Cars)
  // The Spring & Sixth Street Railroad, the first horse cars (1874), along Main Street; electric from the 1890s; to 1963.
  { name: 'Los Angeles Railway (Main Street)', kind: 'tram', color: YELLOW, opened: 1874, closed: 1963, legs: [
    ['Main Street', [-118.2390, 34.0580], [-118.2700, 34.0100]],
  ] },
  // The first electric line, along Pico Street (1887); the P line to 1963.
  { name: 'Los Angeles Railway (P line)', kind: 'tram', color: YELLOW, opened: 1887, closed: 1963, legs: [
    ['Pico Boulevard', [-118.2620, 34.0390], [-118.3440, 34.0470]],
  ] },
  // The J line down Broadway (1895-1963), the V line along Vermont Avenue (1895-1963), the 7th Street line (1890s-1955).
  { name: 'Los Angeles Railway (J line)', kind: 'tram', color: YELLOW, opened: 1895, closed: 1963, legs: [
    ['Broadway', [-118.2420, 34.0580], [-118.2785, 33.9600]],
  ] },
  { name: 'Los Angeles Railway (V line)', kind: 'tram', color: YELLOW, opened: 1895, closed: 1963, legs: [
    ['Vermont Avenue', [-118.2915, 34.1020], [-118.2915, 33.9300]],
  ] },
  { name: 'Los Angeles Railway (7th Street line)', kind: 'tram', color: YELLOW, opened: 1895, closed: 1955, legs: [
    ['7th Street', [-118.2390, 34.0380], [-118.2900, 34.0590]],
  ] },
];
const LOST_STREETS = [...new Set(LOST.flatMap((L) => L.legs.map(([s]) => s)))];

/**
 * Abandoned railways OSM still maps (railway=abandoned|razed|disused): [name RegExp, line]. The empty name catches
 * the unnamed abandoned rights of way (chains of 800 m or more), most of them the Pacific Electric's, dated by its
 * heyday (1905) and its abandonments (about 1955).
 */
const ABANDONED = [
  [/Pacific Electric|Red Car/, { name: 'Pacific Electric', kind: 'interurban', color: RED, opened: 1905, closed: 1958 }],
  // The Santa Ana line (1905; last passenger run 1950).
  [/^West Santa Ana Branch$/, { name: 'Pacific Electric (Santa Ana line)', kind: 'interurban', color: RED, opened: 1905, closed: 1950 }],
  // The Southern Pacific's Burbank Branch through the Valley (1893; abandoned 1991), now the G Line busway (2005).
  [/^Metro G Line (Busway|Bikeway)$/, { name: 'Southern Pacific (Burbank Branch)', kind: 'mainline', color: SANTA_FE, opened: 1893, closed: 1991 }],
  // The Mount Lowe Railway: the Great Incline to Echo Mountain and the line to Ye Alpine Tavern (1893-1938).
  [/^Mount Lowe Railway$/, { name: 'Mount Lowe Railway', kind: 'tram', color: RED, opened: 1893, closed: 1938 }],
  // The Santa Fe's Redondo, Inglewood and El Segundo branches (1888).
  [/^(Alla to Redondo Beach|Harbor Subdivision|Inglewood Branch|El Segundo Branch)$/, { name: 'Santa Fe (Redondo branch)', kind: 'mainline', color: SANTA_FE, opened: 1888, closed: 1990 }],
  [/^$/, { name: 'Old railway right of way', kind: 'interurban', color: RED, opened: 1905, closed: 1955, min: 800, only: /^(abandoned|razed)$/ }],
];
/** Lost lines that OSM keeps as route relations of abandoned ways: [relation name, line]. */
const ABANDONED_ROUTES = [
  // The Pacific Electric's San Pedro line via Gardena (1905? last run 1940).
  ['San Pedro-Via Gardena Line', { name: 'Pacific Electric (San Pedro via Gardena)', kind: 'interurban', color: RED, opened: 1905, closed: 1940 }],
];

/**
 * Lost lines along today's Metro tracks (their rights of way were reused): [Metro line name, test([lon, lat]), record].
 */
const REUSED = [
  // The Pacific Electric's Long Beach line (4 Jul 1902 - 9 Apr 1961), now the A Line south of downtown.
  ['Metro A Line', ([, y]) => y < 34.03, { name: 'Pacific Electric (Long Beach line)', kind: 'interurban', color: RED, opened: 1902, closed: 1961 }],
  // The Santa Fe's Pasadena line (the Los Angeles & San Gabriel Valley Railroad, 1885; abandoned 1994), now the A Line north of Union Station.
  ['Metro A Line', ([, y]) => y > 34.058, { name: 'Santa Fe (Pasadena line)', kind: 'mainline', color: SANTA_FE, opened: 1885, closed: 1994 }],
  // The Los Angeles & Independence Railroad to Santa Monica (1875), electrified as the Pacific Electric's Santa Monica
  // Air Line (1908; last passenger run 1953), now the E Line west of Flower Street.
  ['Metro E Line', ([x, y]) => x < -118.272 && y < 34.04, { name: 'Los Angeles & Independence Railroad', kind: 'mainline', color: SANTA_FE, opened: 1875, closed: 1908 }],
  ['Metro E Line', ([x, y]) => x < -118.272 && y < 34.04, { name: 'Pacific Electric (Santa Monica Air Line)', kind: 'interurban', color: RED, opened: 1908, closed: 1953 }],
  // The Los Angeles & San Pedro Railroad (26 Oct 1869) and the Southern Pacific's tracks along Alameda Street, replaced by the Alameda Corridor (2002).
  ['Alameda Corridor', () => true, { name: 'Los Angeles & San Pedro Railroad', kind: 'mainline', color: SANTA_FE, opened: 1869, closed: 2002 }],
];

/** Angels Flight, the funicular up Bunker Hill (31 Dec 1901 - 1969 on Third Street; rebuilt half a block south, 1996). */
const ANGELS = [
  { name: 'Angels Flight (Third Street)', kind: 'cablecar', color: '#f28c28', opened: 1901, closed: 1969, line: [[-118.24985, 34.05187], [-118.25088, 34.05250]], elevated: false, lost: true },
  { name: 'Angels Flight', kind: 'cablecar', color: '#f28c28', opened: 1996, closed: null, line: [[-118.24962, 34.05107], [-118.25060, 34.05168]], elevated: false },
];

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const q6 = (pts) => pts.map(([x, y]) => [r6(x), r6(y)]);
const M_LON = 111_320 * Math.cos((origin[1] * Math.PI) / 180), M_LAT = 110_950;
const distM = (a, b) => Math.hypot((a[0] - b[0]) * M_LON, (a[1] - b[1]) * M_LAT);

/** Douglas-Peucker in metres. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const m = pts.map(([x, y]) => [x * M_LON, y * M_LAT]);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = m[a], [bx, by] = m[b];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      let t = L ? ((m[i][0] - ax) * dx + (m[i][1] - ay) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const d = (ax + t * dx - m[i][0]) ** 2 + (ay + t * dy - m[i][1]) ** 2;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol * tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Join pieces sharing end points into chains (pieces may be reversed). */
function joinPieces(pieces) {
  const k = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
  const left = pieces.filter((p) => p.length >= 2).map((p) => [...p]);
  const out = [];
  while (left.length) {
    let c = left.pop(), grew = true;
    while (grew) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const p = left[i];
        if (k(p[0]) === k(c[c.length - 1])) c = c.concat(p.slice(1));
        else if (k(p[p.length - 1]) === k(c[c.length - 1])) c = c.concat([...p].reverse().slice(1));
        else if (k(p[p.length - 1]) === k(c[0])) c = p.concat(c.slice(1));
        else if (k(p[0]) === k(c[0])) c = [...p].reverse().concat(c.slice(1));
        else continue;
        left.splice(i, 1); grew = true; break;
      }
    }
    out.push(c);
  }
  return out;
}

let GRAPHS = null;
/** A street's graph (its ways' nodes, joined where they share a node). */
function streetGraph(name) {
  GRAPHS ??= new Map();
  if (GRAPHS.has(name)) return GRAPHS.get(name);
  const re = new RegExp(`^${PFX}(?:${name})$`);
  const nodes = [], index = new Map(), adj = [];
  const id = (p) => {
    const key = `${p.lon.toFixed(7)},${p.lat.toFixed(7)}`;
    let i = index.get(key);
    if (i === undefined) { i = nodes.length; index.set(key, i); nodes.push([p.lon, p.lat]); adj.push([]); }
    return i;
  };
  for (const el of readRaw('lost-streets.json').elements) {
    if (el.type !== 'way' || !re.test(el.tags?.name ?? '')) continue;
    const g = el.geometry ?? [];
    for (let i = 1; i < g.length; i++) {
      const a = id(g[i - 1]), b = id(g[i]), d = distM(nodes[a], nodes[b]);
      adj[a].push([b, d]); adj[b].push([a, d]);
    }
  }
  // Bridge small gaps (a carriageway that stops short of a junction): link nodes within 35 m that no way joins.
  const cell = 0.0005, grid = new Map();
  nodes.forEach(([x, y], i) => { const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  nodes.forEach(([x, y], i) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const j of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (j <= i || adj[i].some(([v]) => v === j)) continue;
          const d = distM(nodes[i], nodes[j]);
          if (d < 35) { adj[i].push([j, d * 3]); adj[j].push([i, d * 3]); }
        }
  });
  const G = { nodes, adj };
  GRAPHS.set(name, G);
  return G;
}
/** The shortest path along one street between the nodes nearest two points (Dijkstra). */
function leg(street, from, to, depth = 0) {
  const { nodes, adj } = streetGraph(street);
  if (!nodes.length) { console.warn(`  lost lines: no street ${street}`); return [from, to]; }
  const near = (q) => { let bi = 0, bd = Infinity; nodes.forEach((p, i) => { const d = distM(p, q); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  const [s, ds] = near(from), [t, dt] = near(to);
  if (ds > 400 || dt > 400) console.warn(`  lost lines: ${street} is ${Math.round(Math.max(ds, dt))} m from a leg end`);
  const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1);
  dist[s] = 0;
  const heap = [[0, s]];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  while (heap.length) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    if (u === t) break;
    for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; push([d + w, v]); }
  }
  let end = t;
  if (!Number.isFinite(dist[t])) {
    // A gap in the street's mapping: go as far as it reaches towards `to`, jump the gap, carry on from there.
    let bd = Infinity;
    dist.forEach((d, i) => { if (Number.isFinite(d)) { const e = distM(nodes[i], nodes[t]); if (e < bd) { bd = e; end = i; } } });
    if (depth > 3) { console.warn(`  lost lines: ${street} not connected between its leg ends`); return [nodes[s], nodes[t]]; }
  }
  const path = [];
  for (let u = end; u !== -1; u = prev[u]) path.push(nodes[u]);
  path.reverse();
  if (end === t) return path;
  // the nearest node of another piece, beyond the gap
  let nb = -1, nd = Infinity;
  nodes.forEach((p, i) => { if (!Number.isFinite(dist[i])) { const d = distM(p, nodes[end]) + 0.3 * distM(p, nodes[t]); if (d < nd) { nd = d; nb = i; } } });
  return nb < 0 || distM(nodes[nb], nodes[end]) > 1500 ? path : path.concat(leg(street, nodes[nb], to, depth + 1));
}

/** The lost lines as rail.json records. */
function lostLines(rail) {
  const out = [];
  for (const L of LOST) {
    let line = [];
    for (const [street, from, to] of L.legs) {
      const part = leg(street, from, to);
      line = line.length ? line.concat(part) : part;
    }
    const s = simplify(line, 4);
    if (s.length >= 2) out.push({ name: L.name, kind: L.kind, opened: L.opened, closed: L.closed, line: q6(s), color: L.color, elevated: false, lost: true });
  }
  for (const [metro, test, rec] of REUSED) {
    for (const e of rail) {
      if (e.name !== metro || e.lost) continue;
      // split each line into runs where the test holds
      let run = [];
      const flush = () => { if (run.length >= 2) out.push({ ...rec, line: q6(run), elevated: false, lost: true }); run = []; };
      for (const p of e.line) { if (test(p)) run.push(p); else flush(); }
      flush();
    }
  }
  const ab = readRaw('abandoned-rail.json').elements.filter((el) => el.type === 'way' && el.geometry?.length > 1);
  const used = new Set();
  const emit = (ways, { min = 300, only, ...rec }) => {
    for (const el of ways) used.add(el.id);
    for (const c of joinPieces(ways.map((el) => el.geometry.map((p) => [p.lon, p.lat])))) {
      const l = simplify(c, 5);
      let len = 0;
      for (let i = 1; i < l.length; i++) len += distM(l[i - 1], l[i]);
      if (len >= min) out.push({ ...rec, line: q6(l), elevated: false, lost: true });
    }
  };
  const rels = readRaw('routes.json').elements.filter((e) => e.type === 'relation');
  for (const [rn, rec] of ABANDONED_ROUTES) {
    const ids = new Set(rels.filter((r) => r.tags?.name === rn).flatMap((r) => r.members.filter((m) => m.type === 'way').map((m) => m.ref)));
    emit(ab.filter((el) => ids.has(el.id)), rec);
  }
  for (const [re, rec] of ABANDONED)
    emit(ab.filter((el) => !used.has(el.id) && re.test(el.tags?.name ?? '') && (!rec.only || rec.only.test(el.tags?.railway ?? ''))), rec);
  out.push(...ANGELS);
  return out;
}

/** Fetches what the lost lines and the extra streams are traced along (once; cached). */
async function fetchExtra() {
  const box = `${bounds[1]},${bounds[0]},${bounds[3]},${bounds[2]}`;
  const names = LOST_STREETS.join('|');
  const q = {
    'lost-streets.json': `[out:json][timeout:180];way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|residential)$"]["name"~"^((North|South|East|West) )?(${names})$"](${box});out tags geom;`,
    'abandoned-rail.json': `[out:json][timeout:120];way["railway"~"^(abandoned|razed|disused|historic)$"](${box});out tags geom;`,
    'extra-waterways.json': `[out:json][timeout:120];way["waterway"]["name"~"^(${Object.keys(EXTRA_RIVERS).join('|')})$"](${box});out tags geom;`,
  };
  for (const [file, query] of Object.entries(q)) {
    if (existsSync(RAW + file)) continue;
    for (let i = 0; i < 30; i++) {
      const api = i % 3 === 2 ? 'https://maps.mail.ru/osm/tools/overpass/api/interpreter' : 'https://overpass-api.de/api/interpreter';
      const res = await fetch(api, { method: 'POST', headers: { 'User-Agent': 'timelines-build', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(query) }).catch(() => null);
      if (res?.ok) {
        const text = await res.text();
        try { if (JSON.parse(text).elements?.length) { writeFileSync(RAW + file, text); console.log(`  fetched ${file}`); break; } } catch { /* retry */ }
      }
      console.log(`  ${file}: retry (${res?.status ?? 'error'})`);
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }
}

/** The extra streams (waterway=stream, which the build does not fetch) as land.json river lines. */
function extraRivers() {
  const by = new Map();
  for (const el of readRaw('extra-waterways.json').elements) {
    const nm = el.tags?.name;
    if (el.type !== 'way' || !(nm in EXTRA_RIVERS) || !el.geometry?.length) continue;
    if (!by.has(nm)) by.set(nm, []);
    by.get(nm).push(el.geometry.map((p) => [p.lon, p.lat]));
  }
  const out = [];
  for (const [nm, pieces] of by) {
    const [en, width, dug] = EXTRA_RIVERS[nm];
    for (const c of joinPieces(pieces)) {
      const l = simplify(c.filter(([x, y]) => x >= bounds[0] && x <= bounds[2] && y >= bounds[1] && y <= bounds[3]), Math.max(4, width / 8));
      let len = 0;
      for (let i = 1; i < l.length; i++) len += distM(l[i - 1], l[i]);
      if (len < 300) continue;
      const r = { name: en, ja: nm, width, line: q6(l) };
      if (dug) r.opened = dug;
      out.push(r);
    }
  }
  return out;
}

// ---------------------------------------------------------------- roads

/** A freeway's year by its route number (for ways without a known name). */
const REF_YEARS = [[/I 405/, 1962], [/I 105/, 1993], [/I 110/, 1952], [/CA 110/, 1952], [/I 10/, 1961], [/I 5/, 1958], [/US 101/, 1954],
  [/I 710/, 1958], [/CA 91/, 1968], [/CA 47/, 1963], [/CA 103/, 1948], [/CA 170/, 1965], [/CA 134/, 1971], [/CA 2/, 1962], [/CA 60/, 1965],
  [/I 605/, 1967], [/I 210/, 1972], [/CA 118/, 1972], [/CA 90/, 1971], [/CA 22/, 1967]];
let MWAYS = null;
const motorwayAt = (mid) => {
  if (!MWAYS) {
    MWAYS = new Map();
    for (const e of readRaw('motorways.json').elements) {
      const g = e.geometry ?? [];
      if (g.length) MWAYS.set(`${g[g.length >> 1].lon},${g[g.length >> 1].lat}`, e.tags ?? {});
    }
  }
  return MWAYS.get(`${mid[0]},${mid[1]}`) ?? {};
};
const byRef = (fallback) => (mid) => {
  const ref = motorwayAt(mid).ref ?? '';
  if (/EXPR/.test(ref)) return expr(mid);
  return REF_YEARS.find(([re]) => re.test(ref))?.[1] ?? fallback;
};
/** Express and HOV lanes: the El Monte Busway (1973), the Harbor Transitway (1996), the Century's (1993), the rest about 2000. */
const expr = (mid) => {
  const ref = motorwayAt(mid).ref ?? '';
  return /I 10/.test(ref) ? 1973 : /I 110/.test(ref) ? 1996 : /I 105/.test(ref) ? 1993 : /I 405/.test(ref) ? ((mid[1] > 34.07 && mid[1] < 34.16) ? 2014 : 2000) : 1998;
};

/** Freeways by OSM way name: English name and opening year (or a function of a segment's midpoint [lon, lat]). */
export const EXPRESSWAYS = [
  // Express lanes and busways first (they share the freeways' names).
  { match: /ExpressLanes|Transitway|^Artesia Tollway|^East Aliso Street|^East Arcadia Street/, name: 'Express lanes', opened: expr },
  // The Arroyo Seco Parkway, the West's first freeway: Pasadena-Avenue 22 (30 Dec 1940), south past the Figueroa
  // Street tunnels (1943), into the four-level interchange (1953).
  { match: /^Arroyo Seco Parkway/, name: 'Arroyo Seco Parkway', opened: ([, y]) => (y > 34.083 ? 1940 : y > 34.065 ? 1943 : 1953) },
  // The Hollywood Freeway: the Cahuenga Pass (1940), downtown and the four-level (1950-53), Hollywood (27 Apr 1954),
  // the Valley (1955-60); SR 170 north to the Golden State (1960s).
  { match: /^Hollywood Freeway/, name: 'Hollywood Freeway', opened: (mid) => {
    const [x, y] = mid;
    if (/CA 170/.test(motorwayAt(mid).ref ?? '')) return 1965;
    if (y > 34.115 && y < 34.142 && x < -118.33) return 1940;
    if (y > 34.142) return 1955;
    return x > -118.255 ? 1951 : 1954;
  } },
  // The Santa Ana Freeway: from the four-level east (1947-52), through East Los Angeles (1950s), to Orange County (1956).
  { match: /^Santa Ana Freeway/, name: 'Santa Ana Freeway', opened: ([x, y]) => (x < -118.205 && y > 34.03 ? 1951 : y > 33.98 ? 1953 : 1956) },
  // The San Bernardino Freeway: the Ramona Parkway (1944), to El Monte and beyond (1950s).
  { match: /^San Bernardino Freeway/, name: 'San Bernardino Freeway', opened: ([x]) => (x < -118.17 ? 1944 : x < -118.05 ? 1954 : 1956) },
  // The Harbor Freeway: downtown (1952-53), south to 42nd Street (1954), Manchester (1956), Gardena (1962), San Pedro (1970).
  { match: /^Harbor Freeway/, name: 'Harbor Freeway', opened: ([, y]) => (y > 34.055 ? 1953 : y > 34.03 ? 1952 : y > 33.99 ? 1954 : y > 33.955 ? 1956 : y > 33.87 ? 1962 : 1970) },
  // The Golden State Freeway: the East LA interchange (1961-65), Glendale and Burbank (1958-60), the Valley to Sylmar (1963-64).
  { match: /^Golden State Freeway/, name: 'Golden State Freeway', opened: ([, y]) => (y < 34.075 ? 1962 : y < 34.20 ? 1959 : 1964) },
  // The Santa Monica Freeway: from the East LA interchange (1961), downtown and Crenshaw (1962-64), to Santa Monica (5 Jan 1966).
  { match: /^Santa Monica Freeway/, name: 'Santa Monica Freeway', opened: ([x]) => (x > -118.27 ? 1961 : x > -118.345 ? 1962 : x > -118.40 ? 1964 : 1966) },
  // The San Diego Freeway: West LA and the airport (1961), the Sepulveda Pass (1962), the Valley (1963), the South Bay and Long Beach (1964), Orange County (1967).
  { match: /^San Diego Freeway/, name: 'San Diego Freeway', opened: ([x, y]) => (y > 34.16 ? 1963 : y > 34.07 ? 1962 : y > 33.93 ? 1961 : x > -118.12 ? 1967 : 1964) },
  // The Ventura Freeway: US 101 through the Valley (1958-60); SR 134 from North Hollywood to Pasadena (1960-71).
  { match: /^Ventura Freeway/, name: 'Ventura Freeway', opened: (mid) => (/CA 134/.test(motorwayAt(mid).ref ?? '') ? (mid[0] < -118.33 ? 1960 : 1971) : 1960) },
  // The Long Beach Freeway: Long Beach (1952), north to the Santa Ana Freeway (1958), to the Pomona Freeway and Valley Boulevard (1965).
  { match: /^Long Beach Freeway/, name: 'Long Beach Freeway', opened: ([, y]) => (y < 33.85 ? 1952 : y < 33.99 ? 1958 : 1965) },
  // The Seaside Freeway: the Vincent Thomas Bridge (1963), the Gerald Desmond Bridge (1968), replaced by the Long Beach International Gateway (Oct 2020).
  { match: /^Seaside Freeway/, name: 'Seaside Freeway', opened: ([x, y]) => (x < -118.25 ? 1963 : x > -118.2265 && x < -118.2125 && y > 33.762 ? 2020 : 1968) },
  { match: /^Terminal Island Freeway/, name: 'Terminal Island Freeway', opened: 1948 },
  { match: /^Century Freeway/, name: 'Century Freeway', opened: 1993 },
  { match: /^Artesia Freeway|^Riverside Freeway/, name: 'Artesia Freeway', opened: 1968 },
  { match: /^Gardena Freeway/, name: 'Gardena Freeway', opened: 1968 },
  { match: /^Pomona Freeway/, name: 'Pomona Freeway', opened: ([x]) => (x < -118.10 ? 1965 : 1971) },
  { match: /^Glendale Freeway/, name: 'Glendale Freeway', opened: ([, y]) => (y < 34.12 ? 1962 : 1964) },
  { match: /^San Gabriel River Freeway/, name: 'San Gabriel River Freeway', opened: ([, y]) => (y < 33.90 ? 1965 : y < 34.04 ? 1967 : 1971) },
  // The Foothill Freeway: east of Pasadena (1968), Pasadena (1971), La Cañada (1972-76), Sunland-Sylmar (1981).
  { match: /^Foothill Freeway/, name: 'Foothill Freeway', opened: ([x]) => (x < -118.32 ? 1981 : x < -118.155 ? 1974 : x < -118.10 ? 1971 : 1968) },
  { match: /^Ronald Reagan Freeway/, name: 'Ronald Reagan Freeway', opened: 1972 },
  { match: /^Marina Freeway/, name: 'Marina Freeway', opened: 1971 },
  { match: /^Garden Grove Freeway/, name: 'Garden Grove Freeway', opened: 1967 },
  { match: /^Colorado Street Freeway Extension/, name: 'Colorado Street Freeway', opened: 1976 },
  { match: /^Shoreline Drive|^(South )?Harbor Scenic Drive/, name: 'Shoreline Drive', opened: 1977 },
  // Unnamed ways: by route number.
  { match: /.?/, name: 'Freeway', opened: byRef(1965) },
];
/** Freeways tagged as trunk roads. */
export const trunkExpressways = [
  { test: /^Marina Expressway$/, road: { name: 'Marina Freeway', opened: 1971 } },
  { test: /^Santa Monica Freeway$/, road: { name: 'Santa Monica Freeway', opened: 1966 } },
];

/**
 * Arterials: the year a road was laid out or reached about its present course, from the towns' histories (the
 * pueblo's roads and El Camino Real are there from the start: null). Each entry: [name, year | (mid) => year].
 */
const ARTERIAL_YEARS = [
  ['Main Street', ([x, y]) => (Math.abs(x + 118.245) < 0.03 && Math.abs(y - 34.045) < 0.03 ? null : undefined)],
  ['Alameda Street', null], ['San Fernando Road', null], ['Ventura Boulevard', null], ['Mission Road', null], ['Valley Boulevard', null],
  ['Cahuenga Boulevard', null], ['Cahuenga Boulevard West', null], ['Telegraph Road', 1860], ['Spring Street', null], ['Broadway', ([, y]) => (y > 34.03 ? null : 1895)],
  ['Figueroa Street', ([, y]) => (y > 34.0 ? null : 1890)], ['Cesar E Chavez Avenue', 1870], ['Sunset Boulevard', ([x]) => (x > -118.27 ? 1850 : x > -118.33 ? 1904 : x > -118.42 ? 1911 : x > -118.50 ? 1925 : 1934)],
  ['Wilshire Boulevard', ([x, y]) => (x > -118.274 ? 1895 : x > -118.284 && y > 34.05 ? 1934 : x > -118.35 ? 1910 : 1925)],
  ['Santa Monica Boulevard', 1875], ['Pacific Coast Highway', ([x]) => (x < -118.48 ? 1929 : 1926)], ['Vermont Avenue', 1886], ['Western Avenue', 1890],
  ['Crenshaw Boulevard', ([, y]) => (y > 33.98 ? 1904 : 1925)], ['La Brea Avenue', 1905], ['La Cienega Boulevard', 1923], ['Sepulveda Boulevard', 1915],
  ['Olympic Boulevard', ([x]) => (x > -118.30 ? 1880 : 1932)], ['Venice Boulevard', 1902], ['Pico Boulevard', ([x]) => (x > -118.30 ? 1870 : 1905)],
  ['Washington Boulevard', ([x]) => (x > -118.30 ? 1890 : 1905)], ['Jefferson Boulevard', ([x]) => (x > -118.30 ? 1890 : 1910)], ['Adams Boulevard', 1885],
  ['Slauson Avenue', 1910], ['Florence Avenue', 1900], ['Manchester Avenue', 1912], ['Manchester Boulevard', 1912], ['Century Boulevard', 1920],
  ['Imperial Highway', 1930], ['Rosecrans Avenue', 1920], ['El Segundo Boulevard', 1911], ['Artesia Boulevard', 1920], ['Hawthorne Boulevard', 1920],
  ['Firestone Boulevard', 1930], ['Whittier Boulevard', 1910], ['Garvey Avenue', 1910], ['Huntington Drive', 1903], ['Colorado Boulevard', 1886],
  ['Foothill Boulevard', 1913], ['Long Beach Boulevard', 1902], ['Central Avenue', 1890], ['Atlantic Boulevard', 1905], ['Atlantic Avenue', 1895],
  ['Lakewood Boulevard', 1950], ['Del Amo Boulevard', 1955], ['Carson Street', 1920], ['Torrance Boulevard', 1912], ['Anaheim Street', 1900],
  ['Ocean Boulevard', 1895], ['7th Street', 1890], ['Willow Street', 1910], ['Sherman Way', 1911], ['Van Nuys Boulevard', 1911], ['Reseda Boulevard', 1925],
  ['Victory Boulevard', 1926], ['Burbank Boulevard', 1925], ['Lankershim Boulevard', 1888], ['Laurel Canyon Boulevard', 1924], ['Roscoe Boulevard', 1930],
  ['Nordhoff Street', 1930], ['Balboa Boulevard', 1930], ['Woodman Avenue', 1930], ['Tampa Avenue', 1940], ['Sunland Boulevard', 1920],
  ['Riverside Drive', 1925], ['Los Feliz Boulevard', 1920], ['Glendale Boulevard', 1904], ['Brand Boulevard', 1904], ['Barham Boulevard', 1925],
  ['Highland Avenue', 1900], ['Fairfax Avenue', 1922], ['Beverly Boulevard', 1910], ['San Vicente Boulevard', 1906], ['Lincoln Boulevard', 1920],
  ['Avenue of the Stars', 1963], ['Martin Luther King Junior Boulevard', 1895], ['Normandie Avenue', 1900], ['Hoover Street', 1890], ['Alvarado Street', 1885],
  ['Soto Street', 1885], ['Stadium Way', 1962], ['World Way', 1961], ['Howard Hughes Parkway', 1990], ['L. A. Live Way', 2007], ['Vista Del Mar', 1930],
  ['Palos Verdes Drive North', 1925], ['Palos Verdes Drive South', 1925], ['Palos Verdes Drive West', 1925], ['Gaffey Street', 1895], ['Avalon Boulevard', 1905],
  ['Rosemead Boulevard', 1925], ['Santa Anita Avenue', 1900], ['Angeles Crest Highway', 1934], ['Colima Road', 1920], ['Harry Bridges Boulevard', 1955],
  ['John S. Gibson Boulevard', 1965], ['Aviation Boulevard', 1928], ['Fair Oaks Avenue', 1880], ['Arroyo Parkway', 1890], ['Lincoln Avenue', 1890],
  ['Seaside Avenue', 1948], ['Seaside Boulevard', 1948], ['Hollywood Way', 1925], ['Grand Avenue', null], ['Olive Street', null], ['1st Street', null],
  ['Leimert Boulevard', 1927], ['Culver Boulevard', 1915], ['Obama Boulevard', 1925], ['Stocker Street', 1950],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KNOWN_ARTERIALS = new Map(ARTERIAL_YEARS.map(([n, y]) => [n, y]));

/** Where the towns started: [lon, lat, year] - other arterials date from the nearest town's growth (3.5 years a km). */
const TOWNS = [[-118.245, 34.05, 1849], [-118.144, 34.147, 1886], [-118.19, 33.77, 1897], [-118.49, 34.015, 1880], [-118.29, 33.74, 1888],
  [-118.255, 34.146, 1905], [-118.31, 34.18, 1910], [-118.03, 33.975, 1895], [-118.45, 34.19, 1911], [-118.35, 33.96, 1905], [-118.12, 34.09, 1903],
  [-118.33, 34.10, 1903], [-118.40, 34.02, 1915], [-118.34, 33.84, 1912]];
const townYear = ([x, y]) => {
  let best = 1965;
  for (const [tx, ty, yr] of TOWNS) best = Math.min(best, yr + (distM([x, y], [tx, ty]) / 1000) * 3.5);
  return Math.max(1850, Math.min(1965, Math.round(best)));
};
const base = (n) => n.replace(/^(North|South|East|West) /, '');
const arterialNames = [...new Set(readRaw('arterials.json').elements.map((e) => e.tags?.name).filter(Boolean))];
/** Arterials by OSM name: English name and the year the road was cut or opened (null = an old route, there from the start). */
export const ARTERIALS = arterialNames.map((n) => {
  const k = KNOWN_ARTERIALS.has(base(n)) ? KNOWN_ARTERIALS.get(base(n)) : undefined;
  const opened = typeof k === 'function' ? (mid) => { const y = k(mid); return y === undefined ? townYear(mid) : y; } : k === undefined ? townYear : k;
  return { match: new RegExp(`^${esc(n)}$`), name: base(n), opened };
});

// ---------------------------------------------------------------- towers

/**
 * Buildings the landmark layers model themselves (src/cities/los-angeles/landmarks-*.ts RESERVED lists), flagged
 * landmark:true so the towers layer skips them. Names joined as "name|name:en|name:ja".
 */
export const LANDMARKS = /(?:^|\|)(?:Los Angeles City Hall|City Hall|Wilshire Grand Center|Wilshire Grand Building|U\.?S\.? Bank Tower|Library Tower|Aon Center|Capitol Records( Building| Tower)?|Griffith Observatory|Los Angeles Union Station|Union Station|Walt Disney Concert Hall|Los Angeles Memorial Coliseum|Dodger Stadium|Getty Center|Theme Building|Bullocks Wilshire|I\. Magnin Bullocks Wilshire|Eastern Columbia Building|Eastern Columbia Lofts|Hollywood Bowl|TCL Chinese Theatre|Grauman's Chinese Theatre|Crypto\.com Arena|Staples Center|SoFi Stadium|Rose Bowl|(Kia )?Forum|Cathedral of Our Lady of the Angels|Los Angeles Central Library|Richard J\. Riordan Central Library|Watts Towers|Queen Mary|Santa Monica Pier)(?:\||$)/;
export const NOT_LANDMARK = /^$/;
/**
 * [[lon, lat], radius m, min height]: any tall footprint here is a modelled landmark - the sites of
 * src/cities/los-angeles/landmarks-modern-sites.ts (RESERVED_MODERN) that stand today, with radii kept tight
 * enough to leave the neighbouring towers alone (the lost Richfield Tower's site is City National Plaza's now).
 */
export const LANDMARK_SITES = [
  [[-118.24277, 34.053691], 75, 30], // City Hall
  [[-118.23635, 34.05612], 120, 20], // Union Station
  [[-118.255346, 34.05055], 50, 20], // the Central Library
  [[-118.25621, 34.042745], 30, 30], // the Eastern Columbia Building
  [[-118.25699, 34.049232], 35, 60], // the Aon Center
  [[-118.254427, 34.051067], 35, 60], // the U.S. Bank Tower
  [[-118.2599, 34.05008], 65, 60], // the Wilshire Grand Center
  [[-118.24995, 34.05535], 70, 20], // Walt Disney Concert Hall
  [[-118.2455, 34.05805], 65, 20], // the Cathedral of Our Lady of the Angels
  [[-118.267159, 34.04307], 95, 20], // Crypto.com Arena
  [[-118.28785, 34.01406], 200, 20], // the Coliseum
  [[-118.16768, 34.16131], 150, 20], // the Rose Bowl
  [[-118.2400, 34.0737], 230, 20], // Dodger Stadium
  [[-118.341972, 33.958216], 75, 20], // the Forum
  [[-118.3405, 33.9532], 230, 20], // SoFi Stadium
  [[-118.300372, 34.118213], 60, 10], // the Griffith Observatory
  [[-118.326339, 34.103114], 30, 30], // the Capitol Records Building
  [[-118.340963, 34.102027], 45, 20], // the Chinese Theatre
  [[-118.33925, 34.1121], 120, 15], // the Hollywood Bowl
  [[-118.28785, 34.06125], 45, 30], // Bullocks Wilshire
  [[-118.4752, 34.0778], 190, 10], // the Getty Center
  [[-118.402493, 33.944142], 45, 10], // the Theme Building
  [[-118.24103, 33.93872], 25, 10], // the Watts Towers
  [[-118.1897, 33.7527], 180, 20], // the Queen Mary
  [[-118.27158, 33.74949], 260, 60], // the Vincent Thomas Bridge's towers (111 m)
  [[-118.22125, 33.76483], 200, 80], // the Long Beach International Gateway's towers (157 m)
];
export const SITES = [];

/** [name RegExp, year built] for towers without an OSM start_date (or with a wrong one). */
export const KNOWN = [
  // Downtown: Bunker Hill, the Financial District and South Park.
  [/^Wilshire Grand( Center)?$/, 2017], [/^(U\.?S\.? Bank Tower|Library Tower)$/, 1989], [/^Aon Center$/, 1973], [/^Two California Plaza$/, 1992],
  [/^One California Plaza$/, 1985], [/^(Gas Company Tower|555 West Fifth Street)$/, 1991], [/^Bank of America Plaza$/, 1974], [/^777 Tower$/, 1991],
  [/^Wells Fargo (Center )?North Tower$|^Wells Fargo Center$/, 1983], [/^Wells Fargo (Center )?South Tower$|^KPMG Tower$/, 1982],
  [/^(FourFortyFour South Flower|Citigroup Center|444 South Flower)/, 1981], [/^(Ernst & Young Plaza|EY Plaza|FIGat7th)/, 1985],
  [/^(City National Plaza|City National Tower|Paul Hastings Tower|ARCO Tower)/, 1972], [/^Figueroa at Wilshire$/, 1990], [/^1100 Wilshire$/, 1987],
  [/^400 South Hope$/, 1982], [/^(Union Bank Plaza|445 South Figueroa)/, 1968], [/^(611 Place|Crocker)/, 1969], [/^Westin Bonaventure/, 1976],
  [/^Sheraton Grand/, 1983], [/^The Bloc$|^Macy's Plaza/, 1973], [/^1000 Wilshire$/, 1987], [/^(Oceanwide Plaza)/, 2019], [/^Circa/, 2018],
  [/^Metropolis/, 2018], [/^(The Ritz-Carlton|JW Marriott|Ritz-Carlton)/, 2010], [/^Ten Thousand$/, 2017], [/^(Hall of Records)/, 1962],
  [/^(Kenneth Hahn Hall of Administration)/, 1960], [/^(John Ferraro Building|Department of Water and Power)/, 1965], [/^(Edward R\. Roybal Federal Building)/, 1992],
  [/^Hall of Justice/, 1925], [/^Los Angeles Times/, 1935], [/^(Biltmore|Millennium Biltmore)/, 1923], [/^Oviatt Building$/, 1928],
  [/^Title Guarantee/, 1930], [/^(Park La Brea)/, 1950], [/^Equitable/, 1969], [/^(The Wilshire|Wilshire Colonnade)/, 1970],
  // Century City, Hollywood, the Westside.
  [/^Century Plaza Towers?( I| II)?$|^(2029|2049) Century Park East$/, 1975], [/^Park Elm at Century Plaza/, 2021], [/^Fox Plaza$/, 1987], [/^1999 Avenue of the Stars$/, 1990],
  [/^1901 Avenue of the Stars$/, 1968], [/^(Constellation Place|MGM Tower)/, 2003],
  [/^Sunset Tower/, 1931], [/^(Hollywood Roosevelt)/, 1927], [/^Taft Building$/, 1923], [/^(Sunset[ -]Vine Tower)/, 1964],
  [/^(Black Tower|MCA Tower|Universal Tower)/, 1964], [/^Sheraton Universal/, 1969], [/^Hilton (Los Angeles\/)?Universal/, 1983],
  [/^Beverly Wilshire/, 1928], [/^(Occidental|Hammer)/, 1966], [/^Marina City Club/, 1971],
  // Long Beach.
  [/^Villa Riviera$/, 1928], [/^Landmark Square$/, 1991], [/^(One )?World Trade Center/, 1989], [/^Shoreline Square/, 1988], [/^Ocean Center/, 1929],
];
/** Towers OSM names after a tenant: [name RegExp, the building's name]. */
const RENAME = [[/^Phoenix Construction & Management$/, 'Paul Hastings Tower'], [/^Wilshire Grand Building$/, 'Wilshire Grand Center']];
KNOWN.push([/^Paul Hastings Tower$/, 1972]);

/** Condominium tower brands (their years spread over condoYears). */
export const CONDO = /^(The )?(AVA |Avalon|Hanover|Watermarke|Glass Tower|8th & Hope|Eighth & Grand|Atelier|Aven|Olympia|Element|Apex|Vero|Hope \+ Flower|Level|The Emerson)/;
export const condoYears = [2005, 2024];

/** Undated towers by district: box [w, s, e, n], years for towers taller ('tall') and shorter ('short') than `split` m. */
export const DISTRICTS = [
  // The Historic Core (Broadway, Spring and Main): the 150-foot limit's beaux-arts blocks, 1905-31.
  { box: [-118.2560, 34.0400, -118.2440, 34.0520], name: 'Historic Core', tall: [1965, 2010], short: [1905, 1931], split: 60 },
  // Bunker Hill and the Financial District: cleared from 1959, towers 1965-92.
  { box: [-118.2650, 34.0450, -118.2480, 34.0600], name: 'Bunker Hill', tall: [1968, 1992], short: [1962, 2010], split: 120 },
  // South Park: the towers of the 2000s and 2010s.
  { box: [-118.2750, 34.0330, -118.2550, 34.0480], name: 'South Park', tall: [2006, 2023], short: [2002, 2024], split: 80 },
  // Century City (from 1963).
  { box: [-118.4250, 34.0500, -118.4080, 34.0650], name: 'Century City', tall: [1966, 1992], short: [1966, 2010], split: 120 },
  // Wilshire Center and Koreatown: the 1920s-30s Wilshire towers and the office slabs of the 1960s-80s.
  { box: [-118.3200, 34.0540, -118.2800, 34.0700], name: 'Wilshire Center', tall: [1965, 1990], short: [1926, 1990], split: 60 },
  // Hollywood: the 1920s towers and the new ones of the 2010s.
  { box: [-118.3450, 34.0900, -118.3100, 34.1100], name: 'Hollywood', tall: [2006, 2023], short: [1924, 1990], split: 55 },
  // The Wilshire corridor in Westwood: condominiums of the 1960s-2000s.
  { box: [-118.4500, 34.0550, -118.4180, 34.0700], name: 'Wilshire corridor', tall: [1970, 2010], short: [1962, 2010], split: 90 },
  // Downtown Long Beach.
  { box: [-118.2000, 33.7600, -118.1800, 33.7750], name: 'Long Beach', tall: [1980, 2020], short: [1925, 2020], split: 60 },
  // Warner Center and Marina del Rey.
  { box: [-118.6100, 34.1700, -118.5900, 34.1900], name: 'Warner Center', tall: [1980, 2010], short: [1975, 2015], split: 60 },
  { box: [-118.4650, 33.9700, -118.4400, 33.9900], name: 'Marina del Rey', tall: [1968, 2010], short: [1966, 2015], split: 60 },
];
/**
 * Other undated towers by height ([above m, from, to], first match). Los Angeles kept a 150-foot height limit (save
 * City Hall) until 1957, so the tall ones are all later.
 */
export const heightYears = [[150, 1968, 2020], [60, 1960, 2022], [-Infinity, 1925, 2022]];
export const maxTowers = 4000;

// ---------------------------------------------------------------- post-processing

const posted = new Set();
/**
 * Applied to each output before it is written:
 *   land.json:   the streams the build does not fetch (Ballona Creek, the Arroyo Seco, the Tujunga Wash).
 *   rail.json:   the lost lines (lost: true, with closing years) and Angels Flight.
 *   towers.json: the named list's years over OSM's; the stage reads years before 1901 as unknown, so those count from 1901 (built: the real year).
 */
export async function post(name, data) {
  posted.add(name);
  if (name === 'land.json') {
    await fetchExtra();
    const extra = extraRivers();
    console.log(`  + ${extra.length} stream lines`);
    return { ...data, rivers: [...data.rivers.filter((r) => !(r.ja in EXTRA_RIVERS)), ...extra] };
  }
  if (name === 'rail.json') {
    await fetchExtra();
    const own = data.filter((e) => !e.lost && !/^Angels Flight/.test(e.name));
    const lost = lostLines(own);
    console.log(`  + ${lost.length} lost lines`);
    return [...own, ...lost];
  }
  if (name === 'towers.json') {
    let fixed = 0;
    const out = data.map((e) => {
      const r = { ...e };
      const rn = r.name && RENAME.find(([re]) => re.test(r.name));
      if (rn) r.name = rn[1];
      const k = r.name && KNOWN.find(([re]) => re.test(r.name));
      if (k && k[1] !== r.y) { r.y = k[1]; fixed++; }
      if (r.y < 1901) { r.built = r.y; r.y = 1901; }
      return r;
    });
    console.log(`  towers: ${fixed} years from the named list over OSM's`);
    return out;
  }
  return data;
}

// Shim until build-city-geo.mjs calls `S.post(name, data)` itself in save(): when this module was loaded by the
// build script, rewrite the outputs it wrote in this run, once, at exit.
if (process.argv[1]?.endsWith('build-city-geo.mjs') && process.argv[2] === 'los-angeles' && !process.argv.includes('--fetch-only')) {
  const t0 = Date.now();
  process.once('beforeExit', async () => {
    const { readFile, writeFile, stat } = await import('node:fs/promises');
    for (const name of ['land.json', 'rail.json', 'towers.json']) {
      if (posted.has(name)) continue;
      const file = fileURLToPath(new URL(`../../public/data/los-angeles/${name}`, import.meta.url));
      const st = await stat(file).catch(() => null);
      if (!st || st.mtimeMs < t0) continue;
      const data = await post(name, JSON.parse(await readFile(file, 'utf8')));
      await writeFile(file, JSON.stringify(data));
      console.log(`post ${name}: ${Array.isArray(data) ? data.length : Object.keys(data).length} entries`);
    }
  });
}
