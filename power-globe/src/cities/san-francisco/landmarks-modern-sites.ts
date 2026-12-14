import type { Reserved } from '../../city/config';
import type { SiteSpec } from '../../city/layers/modern-sites';
import { NORTH_GRID, SOMA_GRID } from './landmarks-modern-kit';

/**
 * Where San Francisco's 20th- and 21st-century landmarks stand: positions
 * and axes from OpenStreetMap's footprints (the towers' outlines, the
 * bridges' ways and tower footprints, City Hall's, the Palace Hotel's and
 * Oracle Park's outlines). Lost ones stand where period maps put them: the
 * Panama-Pacific Exposition's Tower of Jewels in today's Marina, Candlestick
 * Park on Candlestick Point, the old Transbay Terminal under today's Transit
 * Center. heading: the compass bearing of each model's local -z axis.
 */

const g = (lon: number, lat: number, heading = NORTH_GRID): SiteSpec => ({ lon, lat, heading });

export const SITES = {
  // Bridges: local x runs along the bridge.
  goldenGate: g(-122.478511, 37.819778, -95.33), // main span's middle; x north to Marin
  bayWest: g(-122.37787, 37.79817, -49.7), // the central anchorage; x north-east to Yerba Buena Island
  bayEastOld: g(-122.3605, 37.8135, 0), // Yerba Buena Island's east end (the model follows the old span's line)
  bayEastNew: g(-122.35851, 37.81527, 0), // the self-anchored span's tower
  // Towers.
  transamerica: g(-122.402786, 37.795166),
  salesforce: g(-122.396877, 37.789776, SOMA_GRID),
  bofa: g(-122.403842, 37.792108),
  russ: g(-122.402936, 37.791392),
  hobart: g(-122.401655, 37.789526),
  sutro: g(-122.45286, 37.755242, 0),
  coit: g(-122.405844, 37.802399, 0),
  // Civic and grand buildings.
  cityHall: g(-122.41923, 37.77928),
  fineArts: g(-122.448384, 37.802925, 0),
  jewels: g(-122.4405, 37.803, 0),
  expo: g(-122.4405, 37.8043, 0),
  fairmont: g(-122.41008, 37.79218),
  palaceHotel: g(-122.40194, 37.78797, SOMA_GRID),
  grace: g(-122.413593, 37.791841),
  alcatraz: g(-122.42302, 37.82678, 30),
  // Venues and museums.
  candlestick: g(-122.38617, 37.7136, 60),
  oracle: g(-122.39025, 37.77812, 45), // home plate; -z toward centre field
  chase: g(-122.38745, 37.76785, 0),
  sfmoma: g(-122.40056, 37.78593, SOMA_GRID),
  deYoung: g(-122.46872, 37.7715, 0),
  transit: g(-122.39691, 37.78907, SOMA_GRID),
} satisfies Record<string, SiteSpec>;

/** Ground the modern landmarks hold: [lon, lat, radius m, from, to | null] - the city fabric and trees keep clear of it. */
export const RESERVED_MODERN: Reserved[] = [
  [-122.47695, 37.8104, 70, 1933, null], // Golden Gate Bridge: south anchorage and Fort Point arch
  [-122.4794, 37.8288, 60, 1933, null], // north anchorage
  [-122.3889, 37.7881, 45, 1933.5, null], // Bay Bridge: San Francisco anchorage
  [SITES.transamerica.lon, SITES.transamerica.lat, 45, 1969.5, null],
  [SITES.salesforce.lon, SITES.salesforce.lat, 40, 2013, null],
  [SITES.bofa.lon, SITES.bofa.lat, 50, 1966.5, null],
  [SITES.russ.lon, SITES.russ.lat, 50, 1926, null],
  [SITES.hobart.lon, SITES.hobart.lat, 22, 1913.4, null],
  [SITES.sutro.lon, SITES.sutro.lat, 45, 1971.3, null],
  [SITES.coit.lon, SITES.coit.lat, 40, 1932.2, null],
  [SITES.cityHall.lon, SITES.cityHall.lat, 85, 1913.2, null],
  [-122.41775, 37.77935, 75, 1913.2, null], // Civic Center Plaza, east of City Hall
  [SITES.fineArts.lon, SITES.fineArts.lat, 65, 1914, null],
  [-122.4498, 37.8027, 120, 1914, null], // the Palace of Fine Arts' hall behind the rotunda
  [-122.4405, 37.8038, 560, 1913.8, 1916.3], // the Panama-Pacific Exposition's palaces
  [SITES.fairmont.lon, SITES.fairmont.lat, 50, 1902.5, null],
  [SITES.palaceHotel.lon, SITES.palaceHotel.lat, 65, 1907.7, null],
  [SITES.grace.lon, SITES.grace.lat, 55, 1928, null],
  [SITES.alcatraz.lon, SITES.alcatraz.lat, 95, 1909.5, null], // the cellhouse, the lighthouse and the yard
  [-122.4245, 37.8277, 25, 1940.7, null], // the water tower
  [SITES.candlestick.lon, SITES.candlestick.lat, 170, 1958.5, 2015.5],
  [-122.38958, 37.77865, 130, 1997.9, null], // Oracle Park
  [SITES.chase.lon, SITES.chase.lat, 95, 2017, null],
  [SITES.sfmoma.lon, SITES.sfmoma.lat, 55, 1992.8, null],
  [SITES.deYoung.lon, SITES.deYoung.lat, 95, 1916.5, null],
  [SITES.transit.lon, SITES.transit.lat, 120, 1937.5, null],
  [-122.39955, 37.78755, 70, 1937.5, null], // the Transit Center's west end
  [-122.39455, 37.79058, 70, 1937.5, null], // and its east end
];
