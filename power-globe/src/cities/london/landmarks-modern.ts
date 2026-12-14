import type { CityLayer } from '../../city/types';
import { groundAtLonLat } from '../../city/ground';
import { landmarksLayer } from '../../city/layers/landmarks';
import type { ModelDef } from '../../city/layers/modern-sites';
import { RESERVED_MODERN as RES } from './landmarks-modern-sites';
import { btTower, canadaSquare, centrePoint, cityHall, crystalMast, gherkin, leadenhall, lloyds, shard, walkieTalkie } from './landmarks-modern-towers';
import { bankside, battersea, domeOfDiscovery, festivalHall, londonEye, millenniumBridge, millenniumDome, skylon, thamesBarrier } from './landmarks-modern-river';
import { aquatics, emirates, olympicStadium, orbit, tottenham, wembley } from './landmarks-modern-stadia';

/**
 * London's landmarks of 1900 to today, modelled at their true places, sizes
 * and silhouettes (src/cities/london/landmarks-modern-*.ts): the power
 * stations at Battersea and Bankside (Tate Modern), the Empire Stadium and
 * the new Wembley, the Festival of Britain, the BT Tower, Centre Point,
 * Lloyd's, the Thames Barrier, One Canada Square, the Millennium Dome, the
 * London Eye and the Millennium Bridge, City Hall, the Gherkin, the Shard,
 * the Walkie-Talkie and the Cheesegrater, the Olympic Park and the
 * Emirates and Tottenham stadiums.
 *
 * Built by the generic landmarks layer (src/city/layers/landmarks.ts): each
 * part rises through its construction years with cranes on top and lights
 * up at night. What was pulled down (the Skylon and the Dome of Discovery in
 * 1952, the old Wembley in 2002-03, the 2012 Olympic roof and wings, the BT
 * Tower's horn aerials) is simply gone after its date - nothing collapses.
 * The layer claims no moments: the city's moments layer plays them.
 */

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export const RESERVED_MODERN: [number, number, number, number, number | null][] = RES;

/** OSM building names these models stand in for (the geo build marks them landmark: true so the towers layer skips them). */
export const MODELLED_OSM = [
  'The Shard', '30 St Mary Axe', 'One Canada Square', 'BT Tower', 'Sky Garden', '20 Fenchurch Street', 'The Leadenhall Building',
  'Centre Point Tower', "Lloyd's of London", 'City Hall', 'London Eye', 'The O2', 'Battersea Power Station', 'Tate Modern',
  'Wembley Stadium', 'London Stadium', 'ArcelorMittal Orbit', 'London Aquatics Centre', 'Emirates Stadium', 'Tottenham Hotspur Stadium',
  'Royal Festival Hall', 'Crystal Palace transmitter (way 4960820)',
];

export function landmarksModern(): CityLayer {
  return landmarksLayer({
    id: 'landmarks-modern',
    models: (lite, frame): ModelDef[] => [
      battersea(lite),
      bankside(lite, frame),
      wembley(lite),
      festivalHall(lite),
      skylon(lite),
      domeOfDiscovery(lite),
      crystalMast(lite),
      btTower(lite),
      centrePoint(lite),
      lloyds(lite),
      thamesBarrier(lite, frame),
      canadaSquare(lite),
      millenniumDome(lite),
      londonEye(lite),
      millenniumBridge(lite),
      cityHall(lite),
      gherkin(lite),
      shard(lite, frame),
      walkieTalkie(lite),
      leadenhall(lite),
      emirates(lite),
      olympicStadium(lite),
      orbit(lite),
      aquatics(lite),
      tottenham(lite),
    ],
    groundAt: (lon, lat) => groundAtLonLat(lon, lat) * 10,
  });
}
