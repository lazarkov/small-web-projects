// San Francisco's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs san-francisco [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - creeks and channels with their widths, parks kept by name, railway lines with their opening
// years (the cable cars, Muni Metro by tunnel and extension, BART by segment, Caltrain and the Bayshore
// Cutoff, the East Bay main lines, SMART, the airport people movers), the lost lines OSM no longer maps
// (the closed cable car lines, the Market Street streetcars, the Key System and the Bay Bridge railway,
// the Northwestern Pacific's Marin electric line, the State Belt Railroad) with their closing years,
// freeways and arterials with their opening years, the landmarks the landmark layers model themselves,
// and the years built of towers OSM does not date. See scripts/cities/README.md.
//
// Opening years are from general history: the cable car companies' charters and first runs (Clay Street
// Hill Railroad 2 Aug 1873, California Street 1878, Powell Street 1888, O'Farrell, Jones & Hyde 1891), Muni's
// own lines (Geary 1912, the Twin Peaks Tunnel 1918, the Sunset Tunnel 1928, the Market Street subway 1980,
// the Muni Metro Extension 1998, the T Third Street 2007, the Central Subway Nov 2022), BART's openings
// (Fremont-MacArthur 11 Sep 1972, Richmond Jan 1973, Concord May 1973, Daly City-Montgomery Nov 1973, the
// Transbay Tube 16 Sep 1974, Colma 1996, SFO/Millbrae 22 Jun 2003, the Oakland Airport Connector Nov 2014),
// the San Francisco & San Jose Railroad (Oct 1863) and the Bayshore Cutoff (1907), the Key System (1903-1958)
// and the Bay Bridge railway (15 Jan 1939 - 20 Apr 1958), the Bay Bridge (12 Nov 1936) and its new east span
// (2 Sep 2013), the Golden Gate Bridge (27 May 1937), and Caltrans' freeway openings.
//
// Lost lines are traced along today's street centre lines from OpenStreetMap (data (c) OpenStreetMap
// contributors, ODbL), cached in data/raw/san-francisco/lost-streets.json and abandoned-rail.json.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Same as src/cities/san-francisco/config.ts: [west, south, east, north] and the frame origin [lon, lat] (Market Street and the Civic Center). */
export const bounds = [-122.62, 37.56, -122.12, 38];
export const origin = [-122.4194, 37.7793];
/** The inner area: San Francisco, Treasure Island, Oakland, Emeryville, Alameda and south Berkeley, Sausalito. */
export const core = [-122.53, 37.70, -122.20, 37.88];
/** Tall-building queries: the core in 3 x 2 tiles. */
export const tallTiles = [3, 2];
/** building:part queries over the Financial District, SoMa, Rincon Hill and Nob Hill. */
export const partTiles = { from: [-122.43, 37.765], size: [0.03, 0.025], n: [2, 2] };
export const bigTiles = {};
/** Parks fetched by name wherever they are tagged (the Presidio is a national park, Crissy Field a common). */
export const parkNames = ['Presidio of San Francisco', 'The Presidio', 'Presidio', 'Lands End', 'Fort Mason', 'Crissy Field', 'Angel Island State Park', 'Sutro Heights Park', 'Yerba Buena Gardens'];

const RAW = fileURLToPath(new URL('../../data/raw/san-francisco/', import.meta.url));
const readRaw = (n) => (existsSync(RAW + n) ? JSON.parse(readFileSync(RAW + n, 'utf8')) : { elements: [] });

/**
 * Creeks and channels drawn as lines: OSM name -> [English name, width m, year dug]. The Bay, the Oakland
 * Estuary, Mission Creek and Islais Creek are tidal: OSM's coastline already cuts them out of the land.
 */
export const RIVERS = {
  'Colma Creek': ['Colma Creek', 14],
  'San Bruno Creek': ['San Bruno Creek', 8],
  'San Leandro Creek': ['San Leandro Creek', 14],
  'Corte Madera Creek': ['Corte Madera Creek', 35],
  'Larkspur Creek': ['Larkspur Creek', 10],
  'Sulphur Creek': ['Sulphur Creek', 8],
  'Alameda Creek': ['Alameda Creek', 60],
  'Elmhurst Creek': ['Elmhurst Creek', 10],
  'Lake Merritt-Oakland Estuary Channel': ['Lake Merritt Channel', 40],
  // The Tidal Canal cut Alameda off from Oakland in 1902 (dug 1882-1902).
  'Tidal Canal': ['Tidal Canal', 90, 1902],
};

/** Parks kept whatever their size (OSM names are English already). Other parks are kept above 6 ha. */
export const PARKS = Object.fromEntries([
  'Golden Gate Park', 'Presidio of San Francisco', 'Panhandle', 'Mission Dolores Park', 'Alamo Square', 'Washington Square', 'Union Square',
  'Portsmouth Square', 'Huntington Park', 'Lafayette Park', 'Alta Plaza Park', 'Buena Vista Park', 'Corona Heights Park', 'Duboce Park',
  'Marina Green', 'Crissy Field', 'Yerba Buena Gardens', 'Jefferson Square', 'Civic Center Plaza', 'South Park', 'Pioneer Park',
  'Sutro Heights Park', 'Fort Mason', 'Aquatic Park', 'Lands End', 'Lincoln Park', 'Bernal Heights Park', 'Mount Davidson Park',
  'Sigmund Stern Recreation Grove', 'Glen Canyon Park', 'John McLaren Park', 'Lake Merced Park', 'Twin Peaks', 'Presidio Tunnel Tops',
  'Salesforce Park', 'Rincon Park', 'Mission Creek Park', 'China Basin Park', 'Crane Cove Park', 'Angel Island State Park',
  'Lakeside Park', 'Frank H. Ogawa Plaza', 'Lafayette Square', 'Jefferson Square Park', 'Mosswood Park', 'de Fremery Park',
  'Joaquin Miller Park', 'César Chávez Park', 'Middle Harbor Shoreline Park',
].map((n) => [n, n]));

// ---------------------------------------------------------------- railways

/** OSM's railway ways by their midpoint (the point build-city-geo.mjs passes to `opened`), so a year can read the way's own tags. */
let WAYS = null;
const wayAt = (mid) => {
  if (!WAYS) {
    WAYS = new Map();
    for (const e of readRaw('railways.json').elements) {
      const g = e.geometry ?? [];
      if (g.length) WAYS.set(`${g[g.length >> 1].lon},${g[g.length >> 1].lat}`, e.tags ?? {});
    }
  }
  return WAYS.get(`${mid[0]},${mid[1]}`) ?? {};
};
const tunnelTag = (t) => !!t.tunnel && t.tunnel !== 'no';

/**
 * A Muni Metro track's year: the tunnels and extensions by name or place, else the line's own first year.
 * The Twin Peaks Tunnel 3 Feb 1918; the Sunset Tunnel 21 Oct 1928; the Market Street subway 18 Feb 1980;
 * the Muni Metro Extension (Embarcadero and King Street to Caltrain) Jan 1998; the T Third Street 7 Apr 2007;
 * the Central Subway 19 Nov 2022; the F Market 1 Sep 1995, along the Embarcadero to Fisherman's Wharf 4 Mar 2000.
 */
const muni = (own, extra) => ([x, y]) => {
  const t = wayAt([x, y]), nm = t.name ?? '';
  if (/Central Subway/.test(nm)) return 2022;
  if (/Twin Peaks Tunnel/.test(nm)) return 1918;
  if (/Sunset Tunnel/.test(nm)) return 1928;
  if (tunnelTag(t) && x > -122.395) return 1998;
  if (tunnelTag(t) && x > -122.437 && y > 37.76) return 1980;
  if (x > -122.40 && y < 37.79 && y > 37.774) return 1998;
  return extra?.([x, y]) ?? own;
};
const CABLE = '#913108';
const BART_BLUE = '#0099d8';

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not drawn again). BART is mapped by its
 * physical lines (A-Line ... Y-Line, railway=subway); post() below marks only the real tunnels as tunnels
 * and renames the kind 'bart' (the stage draws subway class only in the air).
 */
export const LINES = [
  // --- the cable cars (railway=tram, cable_tram=cable)
  { name: 'California Street Cable Car', match: /^Muni California Cable Car/, kind: 'cablecar', color: CABLE, opened: 1878 },
  { name: 'Powell–Mason Cable Car', match: /^Muni Powell\/Mason Cable Car/, kind: 'cablecar', color: CABLE, opened: 1888 },
  // Powell Street and the Jackson Street loop 1888 (the Ferries & Cliff House Railway); Hyde Street 1891 (O'Farrell,
  // Jones & Hyde); joined as the Powell-Hyde line in 1957.
  { name: 'Powell–Hyde Cable Car', match: /^Muni Powell\/Hyde Cable Car/, kind: 'cablecar', color: CABLE, opened: ([x]) => (x < -122.4165 ? 1891 : 1888) },
  // --- Muni Metro (railway=light_rail / tram)
  { name: 'Muni Metro T Third Street', match: /^Muni Metro T /, kind: 'tram', color: '#d40843', opened: muni(2007) },
  { name: 'Muni Metro N Judah', match: /^Muni Metro N /, kind: 'tram', color: '#004988', key: true, opened: muni(1928) },
  // J Church 11 Aug 1917; on to Balboa Park 1991.
  { name: 'Muni Metro J Church', match: /^Muni Metro J /, kind: 'tram', color: '#e18813', opened: muni(1917, ([, y]) => (y < 37.742 ? 1991 : null)) },
  { name: 'Muni Metro K Ingleside', match: /^Muni Metro K /, kind: 'tram', color: '#549dbf', opened: muni(1918) },
  // L Taraval 1919; on to the zoo 1937.
  { name: 'Muni Metro L Taraval', match: /^Muni Metro L /, kind: 'tram', color: '#932290', opened: muni(1919, ([x, y]) => (x < -122.497 && y < 37.742 ? 1937 : null)) },
  { name: 'Muni Metro M Ocean View', match: /^Muni Metro M /, kind: 'tram', color: '#008851', opened: muni(1925) },
  { name: 'Muni Metro S Shuttle', match: /^Muni Metro S /, kind: 'tram', color: '#ffcc00', opened: muni(1980) },
  { name: 'F Market & Wharves', match: /^Muni Streetcar F /, kind: 'tram', color: '#f0e68c', opened: ([x, y]) => (y > 37.7952 || (x > -122.3945 && y > 37.7935) ? 2000 : 1995) },
  { name: 'Central Subway', match: /^Central Subway$/, kind: 'tram', color: '#d40843', opened: 2022 },
  // --- BART (physical lines)
  { name: 'BART (Market Street and the Transbay Tube)', match: /^M-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: ([x]) => (x > -122.395 ? 1974 : 1973) },
  { name: 'BART (Oakland Wye-MacArthur)', match: /^K-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: 1972 },
  { name: 'BART (Fremont line)', match: /^A-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: 1972 },
  { name: 'BART (Richmond line)', match: /^R-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: 1973 },
  { name: 'BART (Concord line)', match: /^C-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: 1973 },
  { name: 'BART (Dublin line)', match: /^L-Line$/, kind: 'subway', color: BART_BLUE, opened: 1997 },
  // Daly City-Colma 24 Feb 1996; Colma-SFO-Millbrae 22 Jun 2003.
  { name: 'BART (Peninsula line)', match: /^W-Line$/, kind: 'subway', color: BART_BLUE, key: true, opened: ([, y]) => (y > 37.682 ? 1996 : 2003) },
  { name: 'BART (SFO wye)', match: /^Y-Line$/, kind: 'subway', color: BART_BLUE, opened: 2003 },
  { name: 'BART Oakland Airport Connector', match: /^H-Line$|^BART Oakland Airport Connector/, kind: 'monorail', color: '#b0bdc6', opened: 2014 },
  { name: 'SFO AirTrain', match: /^AirTrain /, kind: 'monorail', color: '#6aa9d8', opened: 2003 },
  // --- main lines
  // The San Francisco & San Jose Railroad (Oct 1863) came in over the hills west of San Bruno Mountain; the
  // Bayshore Cutoff along the Bay shore (tunnels under Potrero and Bayview) replaced it in 1907.
  { name: 'Caltrain (Peninsula line)', match: /^Peninsula Subdivision$|^4th & King Subdivision$|^Local$|^Limited$|^Express$/, kind: 'commuter', color: '#e31837', opened: ([x, y]) => (y > 37.635 && x > -122.425 ? 1907 : 1863) },
  // The Northern Railway, Oakland-Richmond-Martinez (1878); the Central Pacific into Oakland via Niles (Sep 1869);
  // the South Pacific Coast through Alameda (1878); the Western Pacific (1910); the Santa Fe to Richmond (1900).
  { name: 'Martinez Subdivision', match: /^Martinez Subdivision$/, kind: 'mainline', color: '#8a8a8a', opened: 1878 },
  { name: 'Niles Subdivision', match: /^Niles Subdivision$/, kind: 'mainline', color: '#8a8a8a', opened: 1869 },
  { name: 'Coast Subdivision', match: /^Coast Subdivision$/, kind: 'mainline', color: '#8a8a8a', opened: 1878 },
  { name: 'South Pacific Coast Railroad', match: /^South Pacific Coast Railroad$/, kind: 'mainline', color: '#8a8a8a', opened: 1878 },
  { name: 'Oakland Subdivision', match: /^Oakland Subdivision$/, kind: 'mainline', color: '#8a8a8a', opened: 1910 },
  { name: 'Stockton Subdivision', match: /^Stockton Subdivision$/, kind: 'mainline', color: '#8a8a8a', opened: 1900 },
  // SMART: Santa Rosa-San Rafael Aug 2017, Larkspur Dec 2019 (on the old Northwestern Pacific's line).
  { name: 'SMART', match: /^Sonoma-Marin Area Rail Transit|^Larkspur to Cloverdale$/, kind: 'commuter', color: '#114533', opened: ([, y]) => (y < 37.967 ? 2019 : 2017) },
  { name: 'Amtrak', match: /^Amtrak /, kind: 'mainline', color: '#1f5aa6', opened: 1869 },
];

// ---------------------------------------------------------------- the lost lines

const KEY = '#d9822b', OLD_CABLE = '#7a3b22', STREETCAR = '#6e7f3a';
/**
 * Lines OSM no longer maps, traced along today's streets. Each leg runs along one street from a point to a
 * point ([lon, lat], or { x: 'Other Street', near: [lon, lat] }: where the two streets cross, nearest `near`).
 * kind, opened, closed: from the lines' histories (closing = the last run, or the conversion to another kind).
 */
const LOST = [
  // The Clay Street Hill Railroad, the world's first street cable railway: Kearny to Leavenworth 2 Aug 1873,
  // on to Van Ness 1877; closed 1942.
  { name: 'Clay Street Hill Railroad', kind: 'cablecar', color: OLD_CABLE, opened: 1873, closed: 1942, legs: [['Clay Street', [-122.4043, 37.7945], [-122.4160, 37.7930]]] },
  { name: 'Clay Street Hill Railroad', kind: 'cablecar', color: OLD_CABLE, opened: 1877, closed: 1942, legs: [['Clay Street', [-122.4160, 37.7930], [-122.4226, 37.7922]]] },
  // The Sutter Street Railway: horse cars 1866, cable from 1877 (Market to Larkin), west to Central Avenue
  // (Presidio Avenue) 1879; electric streetcars after the 1906 earthquake, buses from 1949.
  { name: 'Sutter Street Railway', kind: 'cablecar', color: OLD_CABLE, opened: 1877, closed: 1906, legs: [['Sutter Street', [-122.4011, 37.7898], [-122.4189, 37.7875]]] },
  { name: 'Sutter Street Railway', kind: 'cablecar', color: OLD_CABLE, opened: 1879, closed: 1906, legs: [['Sutter Street', [-122.4189, 37.7875], [-122.4462, 37.7845]]] },
  { name: 'Sutter Street streetcar', kind: 'tram', color: STREETCAR, opened: 1906, closed: 1949, legs: [['Sutter Street', [-122.4011, 37.7898], [-122.4462, 37.7845]]] },
  // The Geary Street, Park & Ocean Railroad (cable, 1880-1912), then Muni's first line, the Geary streetcar
  // (28 Dec 1912 - 1956), out to 33rd Avenue.
  { name: 'Geary Street, Park & Ocean Railroad', kind: 'cablecar', color: OLD_CABLE, opened: 1880, closed: 1912, legs: [['Geary Street|Geary Boulevard', [-122.4036, 37.7877], [-122.4590, 37.7814]]] },
  { name: 'Geary streetcar (Muni)', kind: 'tram', color: STREETCAR, opened: 1912, closed: 1956, legs: [['Geary Street|Geary Boulevard', [-122.4036, 37.7877], [-122.4930, 37.7804]]] },
  // The Market Street Railroad's steam dummies: along Market and Valencia Streets to Mission Dolores, 4 Jul 1860;
  // horse cars from 1867; the Market Street Cable Railway from 1883.
  { name: 'Market Street Railroad', kind: 'tram', color: STREETCAR, opened: 1860, closed: 1883, legs: [['Market Street', [-122.4035, 37.7880], { x: 'Valencia Street', near: [-122.4223, 37.7724] }], ['Valencia Street', { x: 'Market Street', near: [-122.4223, 37.7724] }, [-122.4219, 37.7650]]] },
  // The Market Street Cable Railway (1883-1906): Market Street from the Ferry to Castro, the Valencia and Haight
  // Street lines. After the earthquake: the Market Street streetcars (1906 - the Muni Metro subway, 1982),
  // the Haight streetcar (1906-1948).
  { name: 'Market Street Cable Railway', kind: 'cablecar', color: OLD_CABLE, opened: 1883, closed: 1906, legs: [['Market Street', [-122.3945, 37.7950], [-122.4350, 37.7626]]] },
  { name: 'Market Street Cable Railway (Valencia)', kind: 'cablecar', color: OLD_CABLE, opened: 1883, closed: 1906, legs: [['Valencia Street', { x: 'Market Street', near: [-122.4223, 37.7724] }, [-122.4208, 37.7470]]] },
  { name: 'Market Street Cable Railway (Haight)', kind: 'cablecar', color: OLD_CABLE, opened: 1883, closed: 1906, legs: [['Haight Street', { x: 'Market Street', near: [-122.4222, 37.7725] }, [-122.4535, 37.7693]]] },
  { name: 'Market Street streetcars', kind: 'tram', color: STREETCAR, opened: 1906, closed: 1982, legs: [['Market Street', [-122.3945, 37.7950], [-122.4350, 37.7626]]] },
  { name: 'Haight Street streetcar', kind: 'tram', color: STREETCAR, opened: 1906, closed: 1948, legs: [['Haight Street', { x: 'Market Street', near: [-122.4222, 37.7725] }, [-122.4535, 37.7693]]] },
  // The Castro Street cable line (1887-1941).
  { name: 'Castro Street Cable Railway', kind: 'cablecar', color: OLD_CABLE, opened: 1887, closed: 1941, legs: [['Castro Street', { x: 'Market Street', near: [-122.4350, 37.7626] }, [-122.4336, 37.7489]]] },
  // The Washington-Jackson line west of Hyde (the Ferries & Cliff House Railway, 1888-1956).
  { name: 'Washington–Jackson Cable Car', kind: 'cablecar', color: OLD_CABLE, opened: 1888, closed: 1956, legs: [['Jackson Street', [-122.4176, 37.7944], { x: 'Steiner Street', near: [-122.4365, 37.7922] }]] },
  // The O'Farrell, Jones & Hyde line's O'Farrell, Jones and Pine Street stretch (1891-1954; Hyde Street survives).
  { name: "O'Farrell, Jones & Hyde Cable Car", kind: 'cablecar', color: OLD_CABLE, opened: 1891, closed: 1954, legs: [
    ["O'Farrell Street", [-122.4053, 37.7864], { x: 'Jones Street', near: [-122.4133, 37.7853] }],
    ['Jones Street', { x: "O'Farrell Street", near: [-122.4133, 37.7853] }, { x: 'Pine Street', near: [-122.4138, 37.7899] }],
    ['Pine Street', { x: 'Jones Street', near: [-122.4138, 37.7899] }, [-122.4170, 37.7895]],
  ] },
  // The Presidio & Ferries Railroad's Union Street cable line (1880-1906).
  { name: 'Union Street Cable Railway', kind: 'cablecar', color: OLD_CABLE, opened: 1880, closed: 1906, legs: [['Union Street', [-122.4100, 37.8004], { x: 'Steiner Street', near: [-122.4370, 37.7970] }]] },
  // The Key System (26 Oct 1903 - 20 Apr 1958): the trunk along 40th Street and the F line up Adeline Street and
  // Shattuck Avenue to Berkeley. The Bay Bridge railway (bridge and Transbay Terminal) is added in post().
  { name: 'Key System (40th Street and the F line)', kind: 'interurban', color: KEY, opened: 1903, closed: 1958, legs: [
    ['40th Street', [-122.2893, 37.8291], { x: 'Adeline Street', near: [-122.2790, 37.8325] }],
    ['Adeline Street', { x: '40th Street', near: [-122.2790, 37.8325] }, { x: 'Shattuck Avenue', near: [-122.2690, 37.8560] }],
    ['Shattuck Avenue', { x: 'Adeline Street', near: [-122.2690, 37.8560] }, [-122.2681, 37.8716]],
  ] },
];

/** Abandoned railways OSM still maps: [name RegExp, box [w, s, e, n], line]. */
const ABANDONED = [
  // The North Pacific Coast Railroad from the Sausalito ferry (1875), the Mill Valley branch (1889), electrified
  // by the Northwestern Pacific 1903; the last interurban ran 28 Feb 1941.
  [/^(Mill Valley - Sausalito Path|Larkspur Path|Corte Madera Pathway|Corte Madera - Larkspur Path|Alto Tunnel|Mahon Creek Path)$/, [-122.56, 37.85, -122.45, 38],
    { name: 'Northwestern Pacific (Sausalito line)', kind: 'interurban', color: '#5d6b4a', opened: 1875, closed: 1941 }],
  // The State Belt Railroad along the Embarcadero (1889-1993).
  [/^State Belt Railroad$/, [-122.43, 37.76, -122.38, 37.81], { name: 'State Belt Railroad', kind: 'mainline', color: '#7d6a55', opened: 1890, closed: 1993 }],
];

// ---------------------------------------------------------------- roads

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
/** A freeway's year by its route number (for the ways OSM leaves unnamed). */
const REF_YEARS = [[/I 980/, 1985], [/I 380/, 1975], [/I 238/, 1965], [/CA 24/, 1960], [/CA 13/, 1966], [/CA 92/, 1967], [/CA 77/, 1970], [/CA 4/, 1960], [/I 880/, 1952], [/I 580/, 1965], [/I 280/, 1966], [/US 101/, 1955], [/I 80/, 1957], [/CA 1/, 1965]];
const byRef = (fallback) => (mid) => {
  const ref = motorwayAt(mid).ref ?? '';
  return REF_YEARS.find(([re]) => re.test(ref))?.[1] ?? fallback;
};

/** Freeways by OSM way name: English name and opening year (or a function of a segment's midpoint). */
export const EXPRESSWAYS = [
  // The Bay Bridge (12 Nov 1936): its San Francisco approach, the west spans, the Yerba Buena Island tunnel,
  // the new east span (2 Sep 2013); the San Francisco skyway west of 5th Street to the Central Freeway (1955).
  { match: /^Dwight D\. Eisenhower Highway|^Route 80 /, name: 'Bay Bridge (I-80)', opened: ([x]) => (x < -122.40 ? 1955 : x > -122.362 && x < -122.323 ? 2013 : 1936) },
  { match: /^Golden Gate Bridge/, name: 'Golden Gate Bridge', opened: 1937 },
  { match: /^Presidio Parkway|^Richardson Avenue/, name: 'Presidio Parkway', opened: 1937 }, // Doyle Drive 1936-37, rebuilt as the parkway 2015
  { match: /^General Douglas MacArthur Tunnel/, name: 'MacArthur Tunnel', opened: 1940 },
  { match: /^James Lick Freeway/, name: 'James Lick Freeway (US 101)', opened: ([, y]) => (y > 37.75 ? 1955 : 1950) },
  { match: /^Central Freeway/, name: 'Central Freeway', opened: 1955 },
  { match: /^Bayshore Freeway/, name: 'Bayshore Freeway (US 101)', opened: 1953 },
  { match: /^Southern Embarcadero Freeway/, name: 'I-280 (Southern Embarcadero Freeway)', opened: 1971 },
  { match: /^John F Foran Freeway/, name: 'I-280 (Southern Freeway)', opened: 1964 },
  { match: /^Junipero Serra Freeway/, name: 'I-280 (Junipero Serra Freeway)', opened: 1966 },
  { match: /^Quentin L\. Kopp Freeway/, name: 'I-380', opened: 1975 },
  { match: /^Cabrillo Highway|^Veterans Boulevard/, name: 'Cabrillo Highway (CA 1)', opened: 1965 },
  { match: /^Redwood Highway/, name: 'Redwood Highway (US 101)', opened: 1955 },
  { match: /^Richmond-San Rafael Bridge/, name: 'Richmond–San Rafael Bridge', opened: 1956 },
  { match: /^John T\. Knox Freeway/, name: 'John T. Knox Freeway (I-580)', opened: 1990 },
  { match: /^Eastshore Freeway/, name: 'Eastshore Freeway (I-80)', opened: 1957 },
  { match: /^MacArthur Freeway/, name: 'MacArthur Freeway (I-580)', opened: 1965 },
  // The Nimitz: Oakland-San Leandro 1949-53, south to San Jose by 1958; the rebuilt Cypress section in West
  // Oakland (after the Cypress Street Viaduct fell in 1989) 1997.
  { match: /^Nimitz Freeway/, name: 'Nimitz Freeway (I-880)', opened: ([x, y]) => (x < -122.285 && y > 37.80 && y < 37.835 ? 1997 : y > 37.79 ? 1955 : y > 37.68 ? 1952 : 1957) },
  { match: /^Grove Shafter Freeway/, name: 'Grove Shafter Freeway', opened: (mid) => (/I 980/.test(motorwayAt(mid).ref ?? "") ? 1985 : 1970) },
  { match: /^John B\. Williams Freeway/, name: 'I-980', opened: 1985 },
  { match: /^Warren Freeway/, name: 'Warren Freeway (CA 13)', opened: 1966 },
  { match: /^Caldecott Tunnel/, name: 'Caldecott Tunnel', opened: 1937 },
  { match: /^Castro Valley Freeway/, name: 'I-238', opened: 1965 },
  { match: /^J Arthur Younger Freeway/, name: 'J. Arthur Younger Freeway (CA 92)', opened: 1968 },
  { match: /^San Mateo - Hayward Bridge/, name: 'San Mateo Bridge', opened: 1967 },
  { match: /^Junipero Serra Boulevard/, name: 'Junipero Serra Boulevard', opened: 1938 },
  // Unnamed ways: by route number.
  { match: /.?/, name: 'Freeway', opened: byRef(1960) },
];

const ARTERIAL_YEARS = [
  // San Francisco. Market Street was laid out in Jasper O'Farrell's survey of 1847; the Mission plank road 1851.
  ['Market Street', 1847], ['Mission Street', 1851], ['Kearny Street', 1839], ['3rd Street', ([, y]) => (y > 37.765 ? 1850 : 1890)],
  ['Geary Boulevard', ([x]) => (x > -122.43 ? 1855 : x > -122.46 ? 1880 : 1905)], ['Van Ness Avenue', 1858], ['South Van Ness Avenue', 1870],
  ['Lombard Street', 1890], ['Bay Street', 1870], ['The Embarcadero', 1890], ['King Street', 1870], ['Oak Street', 1870], ['Fell Street', 1870],
  ['Octavia Boulevard', 2005], ['5th Street', 1855], ['7th Street', 1860], ['11th Street', 1865], ['Guerrero Street', 1865], ["O'Farrell Street", 1855],
  ['Cesar Chavez Street', 1870], ['Pennsylvania Avenue', 1880], ['Evans Avenue', 1900], ['Industrial Street', 1920], ['Bayshore Boulevard', 1925],
  ['San Jose Avenue', 1870], ['Alemany Boulevard', 1935], ['Geneva Avenue', 1890], ['Lincoln Way', 1880], ['Kezar Drive', 1910],
  ['John F Kennedy Drive', 1880], ['Point Lobos Avenue', 1863], ['Great Highway', 1929], ['Sloat Boulevard', 1920], ['Portola Drive', 1925],
  ['19th Avenue', 1925], ['Park Presidio Boulevard', 1937], ['Park Presidio Bypass Drive', 1937], ['Crossover Drive', 1937],
  ['Junipero Serra Boulevard', 1930], ['Skyline Boulevard', 1930], ['John Daly Boulevard', 1950], ['Airport Access Road', 1954],
  // Oakland, Alameda, Berkeley. Broadway, San Pablo Avenue and East 14th Street (International Boulevard) are older than the cities.
  ['Broadway', null], ['San Pablo Avenue', null], ['International Boulevard', null], ['12th Street', 1860], ['West Grand Avenue', 1870],
  ['Lake Merritt Boulevard', 1910], ['Ashby Avenue', 1890], ['Tunnel Road', 1903], ['Webster Street', 1870], ['Encinal Avenue', 1870],
  ['Central Avenue', 1870], ['Otis Drive', 1930], ['Doolittle Drive', 1928], ['Hegenberger Road', 1930], ['Airport Drive', 1962],
  ['Bay Farm Island Bridge', 1953], ['Posey Tube', 1928], ['Webster Street Tube', 1963], ['98th Avenue', 1900], ['Shoreline Highway', 1930],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Arterials by OSM name: English name and the year the road was cut or opened (null = an old route, there from the start). */
export const ARTERIALS = ARTERIAL_YEARS.map(([n, y]) => ({ match: new RegExp(`^${esc(n)}$`), name: n, opened: y }));

/**
 * The freeways San Francisco tore down, with their closing years (hand-traced; elevated). The stage draws roads
 * until 1e4 today (src/city/layers/transport-roads.ts sets closed: 1e4), so these are only written to roads.json
 * once it reads a road's `closed` - it does now.
 */
export const ROADS_CLOSED = true;
export const LOST_ROADS = [
  // The Embarcadero Freeway (SR 480): opened 1959, closed by the Loma Prieta earthquake 1989, torn down 1991.
  { kind: 'expressway', name: 'Embarcadero Freeway', opened: 1959, closed: 1991, elevated: true, lost: true,
    line: [[-122.3935, 37.7868], [-122.3912, 37.7890], [-122.3905, 37.7912], [-122.3920, 37.7932], [-122.3940, 37.7950], [-122.3960, 37.7970], [-122.3988, 37.7992]] },
  // The Central Freeway's spur north of Market Street to Fell and Oak (1959; closed after 1989, torn down 1996-2003; Octavia Boulevard 2005).
  { kind: 'expressway', name: 'Central Freeway (north of Market)', opened: 1959, closed: 2003, elevated: true, lost: true,
    line: [[-122.4212, 37.7708], [-122.4234, 37.7720], [-122.4239, 37.7739], [-122.4243, 37.7756], [-122.4228, 37.7762]] },
  // The Cypress Street Viaduct (I-880, 1957), which fell in the 1989 earthquake.
  { kind: 'expressway', name: 'Cypress Street Viaduct', opened: 1957, closed: 1989.8, elevated: true, lost: true,
    line: [[-122.2957, 37.8045], [-122.2927, 37.8130], [-122.2905, 37.8200], [-122.2885, 37.8262]] },
  // The Bay Bridge's old east span (cantilever and truss, 1936), replaced by the self-anchored span 2 Sep 2013 and taken down by 2017.
  { kind: 'expressway', name: 'Bay Bridge (old east span)', opened: 1936, closed: 2013.7, elevated: true, lost: true,
    line: [[-122.3605, 37.8135], [-122.3450, 37.8180], [-122.3300, 37.8210], [-122.3230, 37.8222]] },
];

// ---------------------------------------------------------------- towers

/**
 * Buildings the landmark layers model themselves (src/cities/san-francisco/landmarks-*.ts RESERVED lists):
 * RESERVED_MODERN (landmarks-modern-sites.ts) and RESERVED_EARLY (landmarks-early-sites.ts).
 * flagged landmark:true so the towers layer skips them. Names joined as "name|name:en|name:ja".
 */
export const LANDMARKS = /(?:^|\|)(?:Transamerica Pyramid|Salesforce Tower|555 California Street|Bank of America Center|Russ Building|Hobart Building|Sutro Tower|Coit Tower|San Francisco City Hall|City Hall|Palace of Fine Arts|Grace Cathedral|Palace Hotel|The Palace Hotel|Fairmont San Francisco|Fairmont Hotel|de Young Museum|San Francisco Museum of Modern Art|SFMOMA|Chase Center|Oracle Park|Salesforce Transit Center|Mills Building|Ferry Building|San Francisco Ferry Building|Old St\. Mary.s Cathedral|Old Saint Mary.s Cathedral|Old United States Mint|San Francisco Mint|Mission Dolores|Mission San Francisco de As[ií]s|Pacific-Union Club|Conservatory of Flowers)(?:\||$)/;
export const NOT_LANDMARK = /^$/;
/** Any tall footprint here is a modelled landmark: [[lon, lat], radius m, min height m]. */
export const LANDMARK_SITES = [
  [[-122.4028, 37.7952], 45, 60], // Transamerica Pyramid
  [[-122.3969, 37.7897], 45, 100], // Salesforce Tower
  [[-122.403842, 37.792108], 30, 40], // 555 California Street (its 237 m outline is mapped twice)
  [[-122.41923, 37.77928], 40, 40], // City Hall's dome (unnamed outline)
  [[-122.38958, 37.77865], 110, 40], // Oracle Park's stands and light towers
  [[-122.39360, 37.79544], 20, 30], // Ferry Building clock tower (unnamed outline; modelled by landmarks-early)
  // The Bay Bridge's towers, mapped as buildings (the bridge is the landmark layers' model): the west spans' four
  // towers and the new east span's tower.
  [[-122.3858, 37.7908], 50, 60], [[-122.3806, 37.7956], 50, 60], [[-122.3751, 37.8008], 50, 60], [[-122.3699, 37.8056], 50, 60], [[-122.3585, 37.8153], 60, 60],
];
export const SITES = [];

/**
 * Years built of well-known towers: [name RegExp, year] (first match). post() applies them over OSM's start_date
 * too, which for several downtown towers holds a renovation's year (Embarcadero Center 1 "2017" ...).
 */
export const KNOWN = [
  [/Transamerica Pyramid/, 1972], [/Salesforce Tower/, 2018], [/181 Fremont/, 2018], [/^(555 California|Bank of America Center)/, 1969],
  [/^California Center$|345 California/, 1986], [/Millennium Tower|301 Mission/, 2009], [/One Rincon Hill/, 2008], [/^(Two |2 )Rincon Hill|^Two Rincon/, 2014],
  [/^(One )?Embarcadero Center 1$|^One Embarcadero Center/, 1971], [/^Embarcadero Center 2$|^Two Embarcadero Center/, 1974],
  [/^Embarcadero Center 3$|^Three Embarcadero Center/, 1977], [/^Embarcadero Center 4$|^Four Embarcadero Center/, 1982], [/^Embarcadero Center West/, 1989],
  [/101 California/, 1982], [/^Wells Fargo Center$|^333 Market/, 1979], [/^44 Montgomery/, 1967], [/^One Montgomery Tower/, 1982], [/^333 Bush/, 1986],
  [/^50 Fremont/, 1983], [/^45 Fremont/, 1979], [/^Spear Tower|^One Market Plaza/, 1976], [/^Steuart Tower/, 1976], [/^Russ Building/, 1927],
  [/^Shell Building/, 1929], [/^Four Fifty Sutter|^450 Sutter/, 1929], [/^140 New Montgomery|Pacific Telephone/, 1925], [/^Hobart Building/, 1914],
  [/^Mills Tower/, 1931], [/^Mills Building/, 1891], [/^Fairmont Hotel Tower/, 1961], [/^Fairmont/, 1907], [/Mark Hopkins/, 1926],
  [/^Hilton San Francisco Tower 2/, 1971], [/^Hilton San Francisco Tower 3/, 1988], [/^Hilton San Francisco Union Square/, 1964],
  [/^Hilton San Francisco Financial District/, 1971], [/Marriott Marquis/, 1989], [/^San Francisco Marriott Union Square/, 1971],
  [/St\.? Regis/, 2005], [/^Four Seasons Private Residences/, 2019], [/Four Seasons/, 2001], [/^Intercontinental San Francisco|^InterContinental San Francisco$/i, 2008],
  [/^535 Mission/, 2014], [/^350 Mission/, 2015], [/^Park Tower at Transbay/, 2019], [/^MIRA$/i, 2020], [/^The Avery/, 2019], [/^LUMINA/i, 2015],
  [/^One Sansome/, 1984], [/^650 California|^Hartford Building/, 1964], [/^388 Market/, 1986], [/^Chevron Tower|^575 Market/, 1975],
  [/^50 California/, 1972], [/^Pacific Gas & Electric Building|^77 Beale/, 1971], [/^Providian Financial Building|^201 Mission/, 1981],
  [/^One California Street/, 1969], [/^JPMorgan Chase Building|^560 Mission/, 2002], [/^McKesson Plaza|^One Post/, 1969],
  [/^First Market Tower|^525 Market/, 1973], [/^425 Market/, 1973], [/^One Front Street/, 1979], [/^100 Pine/, 1972], [/^Parc 55/, 1984],
  [/^555 Mission/, 2008], [/^Hyatt Regency San Francisco Downtown SOMA/, 1984], [/^Hyatt Regency San Francisco$/, 1973], [/^101 Montgomery/, 1984],
  [/^Paramount$/, 2002], [/^The Infinity I$/, 2008], [/^The Infinity II$/, 2009], [/^199 Fremont/, 2000], [/^340 Fremont/, 2016], [/^399 Fremont/, 2016],
  [/^500 Folsom/, 2021], [/^1550 Mission/, 2020], [/^The Harrison$/, 2009], [/^Stevenson Place/, 1986], [/^50 Beale/, 1967], [/^555 Market/, 1964],
  [/^The Metropolitan Tower/, 2007], [/^225 Bush/, 1922], [/^Crown-Zellerbach/, 1959], [/^Grand Hyatt San Francisco/, 1972], [/^Hunter-Dulin|^111 Sutter/, 1927],
  [/^Central Tower|^Call Building|^703 Market/, 1898], [/^DeYoung Building|^de Young Building|^Chronicle Building|^690 Market/, 1890],
  [/^Hotel Nikko/, 1987], [/^Federal Reserve Bank of San Francisco/, 1983], [/^Phillip Burton Federal Building/, 1964], [/^San Francisco Federal Building/, 2007],
  [/^Fox Plaza/, 1966], [/^Hearst Building/, 1909], [/^Flood Building/, 1904], [/^The Westin St\. Francis Tower/, 1972], [/^The Westin St\. Francis|^Westin St\.? Francis/, 1904],
  [/^Sir Francis Drake/, 1928], [/^The Clift|^Clift/, 1913], [/^Hotel Whitcomb/, 1911], [/^Merchants Exchange/, 1904], [/^Kohl Building/, 1901],
  [/^Royal Insurance/, 1907], [/^Matson Building/, 1924], [/^Pacific Gas and Electric Company General Office Building/, 1925],
  [/^Grace Cathedral/, 1964], [/^Louise M\. Davies/, 1980], [/^War Memorial Opera House/, 1932], [/^Asian Art Museum/, 1917], [/^Saint Patrick Catholic Church/, 1872],
  [/^The Huntington Hotel/, 1924], [/^UC Law San Francisco McAllister Tower/, 1930], [/^LinkedIn$/, 2015], [/^Coit Tower/, 1933], [/^Palace of Fine Arts/, 1915],
  [/^San Francisco City Hall|^City Hall$/, 1915], [/^Ferry Building|^San Francisco Ferry Building/, 1898], [/^Sutro Tower/, 1973],
  // Oakland and Berkeley
  [/^Ordway/, 1970], [/^Kaiser Center/, 1960], [/^Oakland Tribune|^Tribune Tower/, 1923], [/^Oakland City Hall/, 1914], [/^Lake Merritt Plaza/, 1985],
  [/^1111 Broadway/, 1990], [/^Clorox/, 1976], [/^Cathedral Building/, 1914], [/^Elihu M\. Harris/, 1998], [/^Ronald V\. Dellums/, 1993],
  [/^601 City Center/, 1993], [/^555 City Center/, 2002], [/^Financial Center Building/, 1929], [/^Latham Square/, 1928], [/^Atlas Apartments/, 2022],
  [/^1200 Lakeshore/, 1964], [/^Oakland Marriott City Center/, 1983], [/^René C\. Davidson/, 1935], [/^The Campanile|^Sather Tower/, 1914],
];
export const CONDO = /^(The )?(Avalon|AVA |Fifteen Fifty|Jasper|Rincon Green|NEMA|Onyx|Arterra|Infinity|The Infinity|Hayes|Trinity Place|One Steuart|Lumina|The Harrison|Blu|Watermark|The Paramount)/;
export const condoYears = [2002, 2024];

/**
 * The years for undated towers in a district: { box, tall: [from, to] (height >= split), short: [from, to] }.
 * First match. San Francisco rebuilt its downtown after 1906 (the 12-20 storey offices and hotels of 1907-1931),
 * then "Manhattanized" in 1965-1990 until Proposition M (1986) slowed it; Rincon Hill, Transbay and Mission Bay
 * are 21st-century districts.
 */
export const DISTRICTS = [
  { box: [-122.400, 37.783, -122.386, 37.792], name: 'Rincon Hill / Transbay', tall: [2005, 2023], short: [1995, 2021], split: 80 },
  { box: [-122.400, 37.762, -122.384, 37.778], name: 'Mission Bay', tall: [2004, 2023], short: [2002, 2023], split: 60 },
  { box: [-122.410, 37.783, -122.392, 37.799], name: 'Financial District', tall: [1964, 2018], short: [1907, 1990], split: 100 },
  { box: [-122.412, 37.775, -122.396, 37.787], name: 'South of Market', tall: [1975, 2021], short: [1922, 2018], split: 90 },
  { box: [-122.425, 37.775, -122.405, 37.789], name: 'Civic Center / Tenderloin', tall: [1965, 2018], short: [1910, 1985], split: 80 },
  { box: [-122.425, 37.789, -122.405, 37.806], name: 'Nob Hill / Russian Hill', tall: [1958, 1975], short: [1912, 1970], split: 75 },
  { box: [-122.285, 37.795, -122.255, 37.815], name: 'Downtown Oakland', tall: [1960, 2022], short: [1912, 2010], split: 80 },
];
/** Years built for other undated towers, by height: [above m, from, to] (first match). */
export const heightYears = [[150, 1968, 2020], [80, 1960, 2020], [-Infinity, 1925, 2020]];
export const maxTowers = 4000;

// ---------------------------------------------------------------- after the build

const M_LON = 111_320 * Math.cos((origin[1] * Math.PI) / 180), M_LAT = 110_950;
const toM = ([x, y]) => [x * M_LON, y * M_LAT];
const distM = (a, b) => Math.hypot((a[0] - b[0]) * M_LON, (a[1] - b[1]) * M_LAT);
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const pkey = (p) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;

/** Join line pieces that share end points (either direction). */
function joinPieces(pieces) {
  const lines = pieces.map((p) => [...p]);
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++) {
        const a = lines[i], b = lines[j];
        const [as, ae, bs, be] = [pkey(a[0]), pkey(a[a.length - 1]), pkey(b[0]), pkey(b[b.length - 1])];
        let c = null;
        if (ae === bs) c = a.concat(b.slice(1));
        else if (be === as) c = b.concat(a.slice(1));
        else if (ae === be) c = a.concat([...b].reverse().slice(1));
        else if (as === bs) c = [...a].reverse().concat(b.slice(1));
        if (c) { lines[i] = c; lines.splice(j, 1); merged = true; break outer; }
      }
  }
  return lines;
}
/** Nearest point on a polyline: { i (segment), t, p, d (m) }. */
function nearestOn(line, q) {
  const [qx, qy] = toM(q);
  let best = null;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = toM(line[i - 1]), [bx, by] = toM(line[i]);
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / L)) : 0;
    const d = Math.hypot(ax + t * dx - qx, ay + t * dy - qy);
    if (!best || d < best.d) best = { i, t, d, p: [line[i - 1][0] + t * (line[i][0] - line[i - 1][0]), line[i - 1][1] + t * (line[i][1] - line[i - 1][1])] };
  }
  return best;
}
/** The part of a polyline between two points on it (in the order given). */
function between(line, a, b) {
  const na = nearestOn(line, a), nb = nearestOn(line, b);
  const fa = na.i - 1 + na.t, fb = nb.i - 1 + nb.t;
  const [lo, hi, rev] = fa <= fb ? [na, nb, false] : [nb, na, true];
  const out = [lo.p];
  for (let k = lo.i; k < hi.i; k++) out.push(line[k]);
  out.push(hi.p);
  return rev ? out.reverse() : out;
}

let STREETS = null;
/** A street's chains (OSM ways merged), carriageways and links skipped. Names may be "A|B" (one street under two names). */
function streetChains(names) {
  if (!STREETS) {
    STREETS = new Map();
    for (const e of readRaw('lost-streets.json').elements) {
      if (/^(footway|cycleway|service|steps|path|pedestrian|busway|.*_link)$/.test(e.tags?.highway ?? '')) continue;
      const n = e.tags.name;
      if (!STREETS.has(n)) STREETS.set(n, []);
      STREETS.get(n).push(e.geometry.map((p) => [p.lon, p.lat]));
    }
  }
  const pieces = names.split('|').flatMap((n) => STREETS.get(n) ?? []);
  if (!pieces.length) throw new Error(`lost lines: no street ${names}`);
  return joinPieces(pieces);
}
/** Where two streets cross, nearest a hint. */
function crossing(a, b, near) {
  let best = null;
  for (const ca of streetChains(a))
    for (const cb of streetChains(b)) {
      // walk A's vertices and segment points near the hint; take the point of A closest to B
      for (let i = 0; i < ca.length; i++) {
        if (distM(ca[i], near) > 400) continue;
        const nb = nearestOn(cb, ca[i]);
        const pa = nearestOn(ca, nb.p);
        const score = pa.d + distM(pa.p, near) * 0.05;
        if (!best || score < best.score) best = { score, p: pa.p };
      }
    }
  if (!best) throw new Error(`lost lines: ${a} and ${b} do not meet near ${near}`);
  return best.p;
}
/** The street's ways as a graph: nodes by position, edges along the ways (undirected), short gaps bridged. */
const GRAPHS = new Map();
function streetGraph(names) {
  if (GRAPHS.has(names)) return GRAPHS.get(names);
  const pts = [], idx = new Map(), adj = [];
  const id = (p) => { const k = pkey(p); if (!idx.has(k)) { idx.set(k, pts.length); pts.push(p); adj.push([]); } return idx.get(k); };
  const link = (a, b) => { const d = distM(pts[a], pts[b]); adj[a].push([b, d]); adj[b].push([a, d]); };
  const pieces = streetChains(names);
  const ends = [];
  for (const c of pieces) {
    for (let i = 1; i < c.length; i++) link(id(c[i - 1]), id(c[i]));
    ends.push(id(c[0]), id(c[c.length - 1]));
  }
  // carriageways that stop short of each other at junctions: bridge end points within 120 m (at a cost)
  for (const a of ends) for (const b of ends) if (a < b && distM(pts[a], pts[b]) < 120) { const d = distM(pts[a], pts[b]) * 3; adj[a].push([b, d]); adj[b].push([a, d]); }
  const g = { pts, adj };
  GRAPHS.set(names, g);
  return g;
}
/** One leg along a street: the shortest way along its graph between the nodes nearest the two ends. */
function leg(street, from, to) {
  const at = (e) => (Array.isArray(e) ? e : crossing(street, e.x, e.near));
  const a = at(from), b = at(to);
  const { pts, adj } = streetGraph(street);
  const near = (q) => { let bi = -1, bd = Infinity; pts.forEach((p, i) => { const d = distM(p, q); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  const [sa, da] = near(a), [sb, db] = near(b);
  if (Math.max(da, db) > 60) console.warn(`  lost lines: ${street} passes ${Math.max(da, db).toFixed(0)} m from its end points`);
  const dist = new Float64Array(pts.length).fill(Infinity), prev = new Int32Array(pts.length).fill(-1), done = new Uint8Array(pts.length);
  dist[sa] = 0;
  for (;;) {
    let u = -1, ud = Infinity;
    for (let i = 0; i < pts.length; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
    if (u < 0 || u === sb) break;
    done[u] = 1;
    for (const [v, w] of adj[u]) if (ud + w < dist[v]) { dist[v] = ud + w; prev[v] = u; }
  }
  if (!Number.isFinite(dist[sb])) { console.warn(`  lost lines: ${street} has no path between its end points`); return [a, b]; }
  const path = [];
  for (let u = sb; u >= 0; u = prev[u]) path.push(pts[u]);
  path.reverse();
  return path;
}
/** Douglas-Peucker in metres. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let bd = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = nearestOn([pts[a], pts[b]], pts[i]).d;
      if (d > bd) { bd = d; bi = i; }
    }
    if (bd > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const q6 = (l) => l.map(([x, y]) => [r6(x), r6(y)]);

/** The Bay Bridge's lower (eastbound) deck from OSM's motorways: San Francisco anchorage to the Oakland toll plaza. */
function bayBridgeDeck() {
  const pieces = [];
  for (const e of readRaw('motorways.json').elements) {
    const t = e.tags ?? {};
    if (t.highway !== 'motorway' || !/I 80/.test(t.ref ?? '')) continue;
    const g = e.geometry.map((p) => [p.lon, p.lat]);
    if (g[g.length - 1][0] <= g[0][0]) continue; // eastbound only
    const m = g[g.length >> 1];
    if (m[0] < -122.393 || m[0] > -122.298 || m[1] < 37.78 || m[1] > 37.83) continue;
    pieces.push(g);
  }
  const chains = joinPieces(pieces).map((c) => ({ c, span: c[c.length - 1][0] - c[0][0] }));
  chains.sort((a, b) => b.span - a.span);
  return chains[0]?.c ?? [];
}

/** The lost lines as rail.json records. */
function lostLines() {
  const out = [];
  for (const L of LOST) {
    let line = [];
    for (const [street, from, to] of L.legs) {
      const part = leg(street, from, to);
      line = line.length ? line.concat(part.slice(1)) : part;
    }
    out.push({ name: L.name, kind: L.kind, opened: L.opened, closed: L.closed, line: q6(simplify(line, 4)), color: L.color, elevated: false, lost: true });
  }
  // The Key System's ferry pier (the "mole", 1903-1939) and the Bay Bridge railway (15 Jan 1939 - 20 Apr 1958):
  // Key System, Southern Pacific (to 1941) and Sacramento Northern (to 1941) trains on the bridge's lower deck
  // to the Transbay Terminal (First and Mission).
  const deck = bayBridgeDeck();
  if (deck.length > 2) {
    const shore = [-122.2893, 37.8291]; // the foot of 40th Street
    const plaza = deck[deck.length - 1];
    const terminal = [[-122.3965, 37.7896], [-122.3935, 37.7885]];
    const bridge = [...terminal, ...deck, [plaza[0] + 0.003, plaza[1] + 0.002], shore];
    out.push({ name: 'Bay Bridge Railway (Key System)', kind: 'interurban', opened: 1939, closed: 1958, line: q6(simplify(bridge, 4)), color: KEY, elevated: true, lost: true });
    const pierHead = nearestOn(deck, [-122.338, 37.8222]).p;
    const mole = [pierHead, ...deck.filter((p) => p[0] > pierHead[0]), [plaza[0] + 0.003, plaza[1] + 0.002], shore];
    out.push({ name: 'Key System Pier', kind: 'interurban', opened: 1903, closed: 1939, line: q6(simplify(mole, 4)), color: KEY, elevated: true, lost: true });
  } else console.warn('  lost lines: no Bay Bridge deck in motorways.json');
  // The Oakland Airport Connector.
  const oac = readRaw('oac.json').elements.filter((el) => el.type === 'way' && !/platform/.test(el.tags?.railway ?? '') && el.geometry?.length > 1);
  for (const c of joinPieces(oac.map((el) => el.geometry.map((p) => [p.lon, p.lat])))) {
    const l = simplify(c, 4);
    if (l.length >= 2 && l.length > 2 || distM(l[0], l[l.length - 1]) > 60) out.push({ name: 'BART Oakland Airport Connector', kind: 'monorail', opened: 2014, closed: null, line: q6(l), color: '#b0bdc6', elevated: true });
  }
  // Abandoned railways that OSM still maps.
  const ab = readRaw('abandoned-rail.json').elements;
  for (const [re, [w, s, e, n], rec] of ABANDONED) {
    const pieces = ab.filter((el) => re.test(el.tags?.name ?? '')).map((el) => el.geometry.map((p) => [p.lon, p.lat]))
      .filter((g) => { const m = g[g.length >> 1]; return m[0] >= w && m[0] <= e && m[1] >= s && m[1] <= n; });
    for (const c of joinPieces(pieces)) {
      const l = simplify(c, 5);
      if (l.length < 2) continue;
      out.push({ ...rec, line: q6(l), elevated: false, lost: true });
    }
  }
  return out;
}
/** Fetches the street centre lines and abandoned railways the lost lines are traced along (once; cached). */
async function fetchLost() {
  const q = {
    'lost-streets.json': `[out:json][timeout:180];(way["highway"]["name"~"^(Clay Street|Sutter Street|Geary Street|Geary Boulevard|Market Street|Valencia Street|Haight Street|Castro Street|Jackson Street|O.Farrell Street|Jones Street|Pine Street|Union Street|Steiner Street)$"](37.70,-122.52,37.81,-122.38);way["highway"]["name"~"^(40th Street|Adeline Street|Shattuck Avenue)$"](37.80,-122.31,37.88,-122.25););out tags geom;`,
    // BART's Oakland Airport Connector (a cable-hauled people mover, 22 Nov 2014): its ways are not railway=monorail in OSM.
    'oac.json': `[out:json][timeout:60];rel["name"="H-Line"](${bounds[1]},${bounds[0]},${bounds[3]},${bounds[2]});way(r);out tags geom;`,
    'abandoned-rail.json': `[out:json][timeout:120];way["railway"~"^(abandoned|razed|disused|historic)$"](${bounds[1]},${bounds[0]},${bounds[3]},${bounds[2]});out tags geom;`,
  };
  for (const [file, query] of Object.entries(q)) {
    if (existsSync(RAW + file)) continue;
    for (let i = 0; i < 20; i++) {
      const api = i % 2 ? 'https://maps.mail.ru/osm/tools/overpass/api/interpreter' : 'https://overpass-api.de/api/interpreter';
      const res = await fetch(api, { method: 'POST', headers: { 'User-Agent': 'timelines-build', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(query) }).catch(() => null);
      if (res?.ok) {
        const text = await res.text();
        if (JSON.parse(text).elements?.length) { writeFileSync(RAW + file, text); console.log(`  fetched ${file}`); break; }
      }
      console.log(`  ${file}: retry (${res?.status ?? 'error'})`);
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }
}

/**
 * BART tracks: the build reads every subway track without a bridge tag as a tunnel. Split each BART line where
 * OSM's own tunnel tags change, and rename the kind 'bart' (drawn as a commuter train in the open).
 */
function bartTunnels(rail) {
  const node = new Map(); // node -> 'T' (only tunnels), 'S' (only open track), 'P' (a portal)
  for (const e of readRaw('railways.json').elements) {
    if (e.tags?.railway !== 'subway') continue;
    const tun = tunnelTag(e.tags);
    for (const p of e.geometry ?? []) {
      const k = `${r6(p.lon)},${r6(p.lat)}`;
      const was = node.get(k), now = tun ? 'T' : 'S';
      node.set(k, was && was !== now ? 'P' : now);
    }
  }
  const out = [];
  for (const e of rail) {
    if (!/^BART \(/.test(e.name)) { out.push(e); continue; }
    const cls = e.line.map((p) => node.get(`${p[0]},${p[1]}`));
    let prev = 'S';
    const segT = [];
    for (let i = 1; i < e.line.length; i++) {
      const a = cls[i - 1], b = cls[i];
      let t;
      if (!a && !b) t = prev;
      else if (a === 'S' || b === 'S') t = 'S';
      else if (a === 'T' || b === 'T') t = 'T';
      else t = prev; // portal to portal, or unknown
      segT.push(t);
      prev = t;
    }
    let i = 0;
    while (i < segT.length) {
      let j = i;
      while (j + 1 < segT.length && segT[j + 1] === segT[i]) j++;
      const r = { ...e, kind: 'bart', line: e.line.slice(i, j + 2) };
      if (segT[i] === 'T') r.tunnel = true; else delete r.tunnel;
      out.push(r);
      i = j + 1;
    }
  }
  return out;
}

const posted = new Set();
/**
 * Applied to each output before it is written:
 *   rail.json:   BART's real tunnels (kind 'bart'), plus the lost lines (lost: true, with closing years).
 *   roads.json:  the torn-down freeways (LOST_ROADS), once the stage reads `closed` (ROADS_CLOSED).
 *   towers.json: the stage reads years before 1901 as unknown, so the few 1890s towers count from 1901 (built: the real year).
 */
export async function post(name, data) {
  posted.add(name);
  if (name === 'rail.json') {
    await fetchLost();
    const lost = lostLines();
    console.log(`  + ${lost.length} lost lines`);
    const own = data.filter((e) => !e.lost && e.name !== 'BART Oakland Airport Connector');
    return [...bartTunnels(own), ...lost];
  }
  if (name === 'roads.json') return ROADS_CLOSED ? [...data.filter((e) => !e.lost), ...LOST_ROADS] : data.filter((e) => !e.lost);
  if (name === 'towers.json') {
    let fixed = 0;
    const out = data.map((e) => {
      const r = { ...e };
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
if (process.argv[1]?.endsWith('build-city-geo.mjs') && process.argv[2] === 'san-francisco' && !process.argv.includes('--fetch-only')) {
  const t0 = Date.now();
  process.once('beforeExit', async () => {
    const { readFile, writeFile, stat } = await import('node:fs/promises');
    for (const name of ['rail.json', 'roads.json', 'towers.json']) {
      if (posted.has(name)) continue;
      const file = fileURLToPath(new URL(`../../public/data/san-francisco/${name}`, import.meta.url));
      const st = await stat(file).catch(() => null);
      if (!st || st.mtimeMs < t0) continue;
      const data = await post(name, JSON.parse(await readFile(file, 'utf8')));
      await writeFile(file, JSON.stringify(data));
      console.log(`post ${name}: ${data.length} entries`);
    }
  });
}
