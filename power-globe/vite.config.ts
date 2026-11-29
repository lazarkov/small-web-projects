import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built site works from a subdirectory
  // (GitHub Pages project sites, S3 prefixes) as well as from a domain root.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
