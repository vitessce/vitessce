import { defineConfig } from 'vite';

// The workers are imported with ?worker&inline, which inlines the worker bundle
// into dist/index.js, so that the worker does not depend on a relative URL.
export default defineConfig({
  build: {
    // Vite uses this setting for the worker bundles too, where a source map URL
    // would be resolved relative to the worker's blob URL.
    sourcemap: false,
    minify: false,
    lib: {
      entry: 'src/index.ts',
      fileName: 'index',
      formats: ['es'],
    },
  },
});
