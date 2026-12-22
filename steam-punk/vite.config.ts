import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Tags the map data URL (src/versioned.ts): browsers keep it for a day (vercel.json), a new deploy still gets a fresh copy.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Analytics (Firebase) as one file rather than three small ones: fewer requests.
        manualChunks: (id) => (id.includes('node_modules/firebase/') || id.includes('node_modules/@firebase/') ? 'analytics' : undefined),
      },
    },
  },
});
