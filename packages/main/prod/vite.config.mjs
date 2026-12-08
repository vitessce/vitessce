// References:
// - https://github.com/gosling-lang/gosling.js/blob/master/vite.config.js
// - https://github.com/gosling-lang/gosling.js/blob/master/scripts/build-embed.js
// - https://github.com/gosling-lang/gosling.js/blob/master/scripts/build-umd.js
// - https://github.com/hms-dbmi/viv/blob/master/scripts/bundle.mjs
import { defineConfig, esmExternalRequirePlugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import {
  ignoreNeuroglancerCss, MAIN_BUNDLE_CODE_SPLITTING, REACT_EXTERNALS, THREE_EXTERNALS,
} from '../../../vite.config.mjs';
import { visualizer } from "rollup-plugin-visualizer";

const isProduction = process.env.APP_ENV === 'production';

export default defineConfig({
  build: {
    emptyOutDir: false,
    minify: isProduction ? 'oxc' : false,
    sourcemap: false,
    target: 'es2020', // portal-ui cannot handle the nullish coalescing output by ESNext
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.js'),
      fileName: isProduction ? 'index.min' : 'index',
      formats: ['es'],
      // name: 'vitessce', // Used for UMD builds
    },
    rolldownOptions: {
      output: {
        codeSplitting: MAIN_BUNDLE_CODE_SPLITTING,
        // Lazy-loaded workspace packages all have index.js entries; name their chunks
        // after the package dir so names stay unique once CI strips hashes.
        // Rolldown names them after the parent dir (`dist-tsc` or `dist`) instead.
        chunkFileNames: ({ name, facadeModuleId }) => {
          const pkgDir = facadeModuleId?.match(/([^/]+)\/dist(-tsc)?\/index\.js$/)?.[1];
          return `${pkgDir ?? name}-[hash].js`;
        },
      },
      // output.globals required for UMD builds
      // (e.g., no longer used since only generating ESM build)
      /*
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
        },
      },
      */
    },
  },
  define: {
    'process.env.NODE_ENV': `"${process.env.APP_ENV}"`,
  },
  plugins: [
    react(),
    visualizer(),
    ignoreNeuroglancerCss(),
    esmExternalRequirePlugin({ external: [...REACT_EXTERNALS, ...THREE_EXTERNALS] }),
  ],
});
