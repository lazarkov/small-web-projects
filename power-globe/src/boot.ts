/**
 * The page's entry: the language first (its strings, and the timelines'
 * translated titles and panels merged over the English), then the app -
 * so everything the app builds is built in the page's language.
 */
import HISTORY_INDEX from './timelines/history-index.json';
import SOLAR_INDEX from './timelines/solar-index.json';
import TOKYO_INDEX from './timelines/tokyo-index.json';
import { POWER_META, SCIENCE_META } from './timelines/meta';
import { loadLanguage } from './i18n';

void loadLanguage([HISTORY_INDEX as { id: string }[], [SOLAR_INDEX as { id: string }, TOKYO_INDEX as { id: string }], [POWER_META, SCIENCE_META]]).then(() => import('./shell'));
