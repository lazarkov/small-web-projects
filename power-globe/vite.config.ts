import { defineConfig } from 'vite';

import { seoPages } from './scripts/seo-pages';

export default defineConfig({
  // Relative base so the built site works from a subdirectory
  // (GitHub Pages project sites, S3 prefixes) as well as from a domain root.
  base: './',
  // Keys the browser cache of prepared timelines: a new build has new data.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  // One indexable page per timeline, plus sitemap.xml and robots.txt.
  plugins: [seoPages()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
