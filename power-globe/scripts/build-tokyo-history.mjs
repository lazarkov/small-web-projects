#!/usr/bin/env node
// Builds the History of Tokyo from scripts/lib/tokyo.mjs: a thin wrapper over the generic builder, same as
//   node scripts/build-city-history.mjs tokyo [--no-fetch]
//
//   public/data/history/tokyo.json   its events, with image credits
//   public/history/tokyo/...         one thumbnail per event
//   src/timelines/tokyo-index.json   title, search and SEO fields

import { main } from './build-city-history.mjs';

await main('tokyo', process.argv.slice(2));
