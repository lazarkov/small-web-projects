import { byPickerOrder } from './meta';
import { HISTORY_TIMELINES } from './history';
import { POWER } from './power';
import { SCIENCE } from './science';
import { SOLAR } from './solar';
import type { TimelineDef } from './types';

/** Every timeline the picker offers, in the order it lists them. */
export const TIMELINES: TimelineDef[] = byPickerOrder([POWER, SCIENCE, SOLAR, ...HISTORY_TIMELINES]);
