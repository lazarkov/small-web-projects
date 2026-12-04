import { firstFlight, goldenSpike, mayflower, teaParty } from './early';
import { september11, trinity } from './modern';
import { declaration, fortSumter, goldRush, jamestown } from './more';
import type { SceneBuilder } from './types';
import type { TourStop } from '../tour';

/**
 * Which events have a scene: matched on the card's title, in any timeline,
 * with the caption shown while it plays.
 */
export interface SceneEntry {
  build: SceneBuilder;
  caption: string;
}

const SCENES: { test: RegExp; build: SceneBuilder; caption: string }[] = [
  { test: /^jamestown$/i, build: jamestown, caption: 'Jamestown, Virginia · May 1607' },
  { test: /^the mayflower$/i, build: mayflower, caption: 'The Mayflower nears Cape Cod · November 1620' },
  { test: /\bboston tea party\b/i, build: teaParty, caption: 'Griffin’s Wharf, Boston · 16 December 1773' },
  { test: /^the declaration of independence$/i, build: declaration, caption: 'The State House, Philadelphia · July 1776' },
  { test: /\bcalifornia gold rush\b|\bsutter.s mill\b/i, build: goldRush, caption: 'Sutter’s Mill, Coloma, California · 24 January 1848' },
  { test: /\bcivil war begins\b|\bfort sumter\b/i, build: fortSumter, caption: 'Fort Sumter, Charleston Harbor · 12 April 1861, 4:30 a.m.' },
  { test: /\btranscontinental railroad\b|\bgolden spike\b/i, build: goldenSpike, caption: 'Promontory Summit, Utah · 10 May 1869' },
  { test: /\bfirst powered flight\b|\bwright brothers\b/i, build: firstFlight, caption: 'Kill Devil Hills, Kitty Hawk · 17 December 1903' },
  { test: /^the atomic age$|\btrinity\b/i, build: trinity, caption: 'The Trinity test, New Mexico · 16 July 1945, 5:29 a.m.' },
  {
    test: /^september 11$|\b9\/11\b/i,
    build: september11,
    caption: 'Lower Manhattan · 11 September 2001 · In memory of the 2,977 people who were killed',
  },
];

export function sceneFor(stop: TourStop): SceneEntry | null {
  const s = SCENES.find((x) => x.test.test(stop.title));
  return s ? { build: s.build, caption: s.caption } : null;
}
