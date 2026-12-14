import { byPickerOrder } from './meta';
import { HISTORY_TIMELINES } from './history';
import { POWER } from './power';
import { SCIENCE } from './science';
import { SOLAR } from './solar';
import { TOKYO } from './tokyo';
import { NEW_YORK } from './new-york';
import { PARIS } from './paris';
import { SHANGHAI } from './shanghai';
import { SAN_FRANCISCO } from './san-francisco';
import { LOS_ANGELES } from './los-angeles';
import { LONDON } from './london';
import type { TimelineDef } from './types';

/** The cities in 3D (src/timelines/city.ts), in CITY_IDS order (meta.ts). */
export const CITY_TIMELINES: TimelineDef[] = [TOKYO, NEW_YORK, PARIS, SHANGHAI, SAN_FRANCISCO, LOS_ANGELES, LONDON];

/** Every timeline the picker offers, in the order it lists them. */
export const TIMELINES: TimelineDef[] = byPickerOrder([POWER, SCIENCE, SOLAR, ...CITY_TIMELINES, ...HISTORY_TIMELINES]);
