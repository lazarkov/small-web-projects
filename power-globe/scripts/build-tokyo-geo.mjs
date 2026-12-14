#!/usr/bin/env node
// Tokyo's present-day geography for the "History of Tokyo" city stage: a thin wrapper over the generic
// builder with Tokyo's settings (scripts/cities/tokyo.geo.mjs). Same as
//   node scripts/build-city-geo.mjs tokyo [--no-fetch] [--only=land,rail,roads,towers] [--fetch-only]
// Outputs public/data/tokyo/{land,rail,roads,towers}.json; Overpass cache in data/raw/tokyo/.
// Data (c) OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).

import { main } from './build-city-geo.mjs';

await main('tokyo', process.argv.slice(2));
