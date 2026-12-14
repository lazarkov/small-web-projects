import type { Reserved } from '../../city/config';
import type { SiteSpec } from '../../city/layers/modern-sites';
import { GRID } from './landmarks-modern-kit';

/**
 * Where Los Angeles's 20th- and 21st-century landmarks stand: positions and
 * axes from OpenStreetMap's footprints and building parts (City Hall's
 * stepped tower, the U.S. Bank Tower's and the Wilshire Grand's parts, the
 * Aon Center, the Coliseum, Dodger Stadium, the Rose Bowl, the Hollywood
 * Bowl, SoFi, the Forum, the Griffith Observatory, the Vincent Thomas and
 * Long Beach bridges' ways, the Santa Monica Pier...). Lost buildings stand
 * where period maps put them: the Richfield Tower on Flower Street (today's
 * City National Plaza), the Pan-Pacific Auditorium on Beverly Boulevard, the
 * Ambassador Hotel on Wilshire, the Gerald Desmond Bridge just south of its
 * successor. heading: the compass bearing of each model's local -z axis
 * (local +x points to heading + 90).
 */

const s = (lon: number, lat: number, heading: number): SiteSpec => ({ lon, lat, heading });

export const SITES = {
  // Downtown (the grid: x along the avenues when heading = GRID - 90).
  cityHall: s(-118.24277, 34.053691, GRID - 90), // the tower's centre; x north-east along Spring Street, -z toward Spring
  unionStation: s(-118.23635, 34.05612, -80), // the waiting room; x north along Alameda, -z west to Alameda
  library: s(-118.255346, 34.05055, GRID), // Goodhue's tower; -z toward 5th Street
  easternColumbia: s(-118.25621, 34.042745, GRID), // x along 9th Street, -z toward Broadway... (the grid)
  richfield: s(-118.25688, 34.05092, GRID), // 555 South Flower (1929-1969)
  aon: s(-118.25699, 34.049232, GRID - 90),
  usBank: s(-118.254427, 34.051067, GRID),
  wilshireGrand: s(-118.2599, 34.05008, 127 - 90), // x along Wilshire Boulevard (to the south-east)
  disneyHall: s(-118.24995, 34.05535, GRID - 90),
  cathedral: s(-118.2455, 34.05805, 45),
  arena: s(-118.267159, 34.04307, GRID - 90),
  // Exposition Park, Pasadena, Chavez Ravine, Inglewood.
  coliseum: s(-118.28785, 34.01406, 0), // x east; the peristyle at the east end
  roseBowl: s(-118.16768, 34.16131, 20 - 90), // x north-north-east along the field; the 1922 horseshoe open to the south
  dodger: s(-118.2402, 34.07318, 10), // home plate; -z toward centre field
  forum: s(-118.341972, 33.958216, 0),
  sofi: s(-118.339007, 33.953402, 153 - 90), // x along the field, south-south-east
  // Hollywood and the hills.
  griffith: s(-118.300372, 34.118213, 0), // front to the south (+z)
  capitolRecords: s(-118.326339, 34.103114, 0),
  chinese: s(-118.340963, 34.102027, 0), // front to Hollywood Boulevard (+z, south)
  hollywoodBowl: s(-118.3389, 34.11275, 194), // the shell; -z toward the seats
  panPacific: s(-118.3536, 34.0752, 0), // front to Beverly Boulevard (-z, north)
  ambassador: s(-118.2966, 34.0603, 0), // front to Wilshire (-z, north)
  bullocks: s(-118.28785, 34.06125, 0),
  getty: s(-118.4745, 34.078, 22),
  // The airport, Watts, the coast and the port.
  theme: s(-118.402493, 33.944142, GRID - 90),
  watts: s(-118.24103, 33.93872, 0),
  pier: s(-118.4961, 34.0104, 225), // the pier's landward end; -z out to sea
  queenMary: s(-118.18959, 33.75279, 204), // x toward the bow (west-north-west), along Pier J's shore
  // Bridges: local x runs along the bridge.
  sixthStreet: s(-118.2295, 34.03845, -3), // over the Los Angeles River; x east to Boyle Heights
  vincentThomas: s(-118.27158, 33.74949, 10), // the main span's middle; x east to Terminal Island
  desmond: s(-118.2208, 33.764, -26), // the old arch, just south of the new bridge
  gateway: s(-118.22125, 33.76483, -26), // the cable-stayed main span's middle; x east-north-east
} satisfies Record<string, SiteSpec>;

const r = (site: SiteSpec, radius: number, from: number, to: number | null = null): Reserved => [site.lon, site.lat, radius, from, to];

/** Ground the modern landmarks hold: [lon, lat, radius m, from, to | null] - the city fabric and trees keep clear of it. */
export const RESERVED_MODERN: Reserved[] = [
  r(SITES.cityHall, 75, 1926),
  r(SITES.unionStation, 120, 1937.5),
  r(SITES.library, 60, 1924.5),
  r(SITES.easternColumbia, 30, 1929.5),
  r(SITES.richfield, 35, 1928.6, 1969.5),
  r(SITES.aon, 35, 1971),
  r(SITES.usBank, 35, 1987),
  r(SITES.wilshireGrand, 65, 2014),
  r(SITES.disneyHall, 70, 1999.5),
  r(SITES.cathedral, 65, 1999),
  r(SITES.arena, 95, 1998),
  r(SITES.coliseum, 200, 1921.5),
  r(SITES.roseBowl, 150, 1921.5),
  [-118.2400, 34.0737, 230, 1959.5, null], // Dodger Stadium and its terraced car parks
  r(SITES.forum, 75, 1966.5),
  [-118.3405, 33.9532, 230, 2016.5, null], // SoFi Stadium and its canopy
  r(SITES.griffith, 60, 1933.3),
  r(SITES.capitolRecords, 30, 1955),
  r(SITES.chinese, 45, 1926),
  [-118.33925, 34.1121, 120, 1922, null], // the Hollywood Bowl's seats
  r(SITES.panPacific, 75, 1935, 1989.5),
  r(SITES.ambassador, 95, 1920.4, 2006.2),
  r(SITES.bullocks, 45, 1928.6),
  [-118.4752, 34.0778, 190, 1991.5, null], // the Getty Center
  r(SITES.theme, 45, 1960.5),
  r(SITES.watts, 25, 1921),
  // The Santa Monica Pier over the beach (1909): its landward end, the Hippodrome and Pacific Park.
  r(SITES.pier, 55, 1908.5),
  [-118.49656, 34.01002, 50, 1908.5, null],
  [-118.49725, 34.00945, 60, 1908.5, null],
];
