import react from '@vitejs/plugin-react';
import serveStatic from 'serve-static';
import svgInlineLoader from "svg-inline-loader"
import { defineConfig, transformWithOxc } from 'vite';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const { getExtractedSVG } = svgInlineLoader;

/**
 * Inlines `import icon from './icon.svg'` as a string.
 * Originally needed for the @janelia-flyem/neuroglancer fork, whose production
 * bundle imported SVG icons without inlining them. Mainline neuroglancer imports
 * them as `./icon.svg?raw`, which Vite handles natively (this plugin only matches
 * ids ending in `.svg`, so it does not affect those).
 * @param {*} options 
 * @param {[string]} options.classPrefix
 * @param {[string]} options.idPrefix
 * @param {[boolean]} options.removeSVGTagAttrs
 * @param {[boolean]} options.warnTags
 * @param {[boolean]} options.removeTags
 * @param {[boolean]} options.warnTagAttrs
 * @param {[boolean]} options.removingTagAttrs
 */
export function svgLoaderForNeuroglancerIcons(options) {
  // Reference: https://github.com/vitejs/vite/issues/1204#issuecomment-846189641
  return {
    name: 'vite-svg-patch-plugin-for-neuroglancer-icons',
    transform: function (code, id) {
      if (id.endsWith('.svg')) {
        const extractedSvg = readFileSync(id, "utf8")
        return {
          code: `export default '${getExtractedSVG(extractedSvg, options)}'`,
          // Rolldown infers module types from file extensions.
          moduleType: 'js',
        };
      }
      return code;
    }
  };
};

const NEUROGLANCER_PATH_RE = /[\\/]node_modules[\\/]neuroglancer[\\/]/;
const CSS_RE = /\.css(\?|$)/;
const IGNORED_NEUROGLANCER_CSS_ID = '\0ignored-neuroglancer-css';

/**
 * Drops the CSS imported by Neuroglancer's modules (e.g. `import "#src/viewer.css"`).
 * Without this, the Vite dev server injects that CSS globally (unscoped),
 * while library builds extract it to a separate .css file that consumers
 * never load, so the dev demo and the published bundle would look different.
 * The styles that we need are defined in `@vitessce/neuroglancer` (see its `styles.js`).
 *
 * Covers both Vite's own module resolution (builds, non-prebundled modules)
 * and Rolldown dependency pre-bundling (`optimizeDeps`) in the dev server.
 */
export function ignoreNeuroglancerCss() {
  const hooks = {
    name: 'ignore-neuroglancer-css',
    resolveId(source, importer) {
      if (importer && CSS_RE.test(source) && NEUROGLANCER_PATH_RE.test(importer)) {
        return IGNORED_NEUROGLANCER_CSS_ID;
      }
      return null;
    },
    load(id) {
      return id === IGNORED_NEUROGLANCER_CSS_ID
        ? { code: 'export default "";', moduleType: 'js' }
        : null;
    },
  };
  return {
    ...hooks,
    enforce: 'pre',
    config() {
      return {
        optimizeDeps: {
          rolldownOptions: {
            plugins: [hooks],
          },
        },
      };
    },
  };
}

// Modules that library builds leave external, for use with
// `esmExternalRequirePlugin({ external: [...] })`.
// Rolldown keeps `require('react')` calls from bundled CommonJS dependencies
// as-is in ES output, where they throw at runtime; the plugin turns them into imports.
// Do not also list these in `build.rolldownOptions.external`, or the plugin skips them.
// Reference: https://rolldown.rs/builtin-plugins/esm-external-require
// React (including subpath imports like react/jsx-runtime).
export const REACT_EXTERNALS = [/^react(-dom)?(\/|$)/];
// react-three and three (including subpath imports like three/addons/...).
export const THREE_EXTERNALS = [/^@react-three\//, /^three(\/|$)/];

// Code splitting for the main bundles (@vitessce/all and friends).
// The modules that the entry loads up front (its static imports) go in one
// `index-[hash].js` chunk, and the entry file re-exports from it, as with Rollup (Vite 7).
// Otherwise Rolldown keeps them in the entry file, which has no hash in its name,
// or splits them into many small chunks. The hash busts caches when the code changes.
// Reference: https://rolldown.rs/in-depth/manual-code-splitting
export const MAIN_BUNDLE_CODE_SPLITTING = {
  groups: [{ name: 'index', tags: ['$initial'] }],
};

/**
 * Compiles JSX in .js files within src/ directories (using the classic JSX runtime),
 * since Vite (Oxc) only parses JSX in .jsx and .tsx files.
 * Used by Vitest tests and by sub-package bundles.
 * Reference: https://github.com/vitest-dev/vitest/issues/1564
 */
export function jsxInJs() {
  return {
    name: 'jsx-in-js',
    enforce: 'pre',
    transform: {
      filter: { id: /src\/.*\.js$/ },
      async handler(code, id) {
        const result = await transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'classic' } });
        return { code: result.code, map: result.map };
      },
    },
  };
}

/**
 * Vite plugins to serves contents of `packages/file-types/zarr/fixtures` during testing.
 * Reference: https://github.com/hms-dbmi/viv/blob/d8b0ae/sites/avivator/vite.config.js#L12
 */
export function serveTestFixtures() {
  const serveOptions = {
    setHeaders: (res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
    },
    dotfiles: 'allow',
    acceptRanges: true,
    immutable: true,
    index: false,
    maxAge: 1000 * 60 * 60 * 24, // 24 hours
  };
  const dirZarr = resolve(import.meta.dirname, './packages/file-types/zarr/fixtures');
  const serveZarr = serveStatic(dirZarr, serveOptions);
  const dirJson = resolve(import.meta.dirname, './packages/file-types/json/src/legacy-loaders/schemas/fixtures');
  const serveJson = serveStatic(dirJson, serveOptions);
  const dirVitS = resolve(import.meta.dirname, './packages/vit-s/src/schemas/fixtures');
  const serveVitS = serveStatic(dirVitS, serveOptions);
  return {
    name: 'serve-test-fixtures-dir',
    configureServer(server) {



      server.middlewares.use((req, res, next) => {
        if (/^\/@fixtures\/zarr\//.test(req.url)) {
          req.url = req.url.replace('/@fixtures/zarr/', '');
          serveZarr(req, res, next);
        } else if (/^\/@fixtures\/json-legacy\//.test(req.url)) {
          req.url = req.url.replace('/@fixtures/json-legacy/', '');
          serveJson(req, res, next);
        } else if (/^\/@fixtures\/vit-s\//.test(req.url)) {
          req.url = req.url.replace('/@fixtures/vit-s/', '');
          serveVitS(req, res, next);
        } else {
          next();
        }
      });
    }
  };
}

// For tests.
export default defineConfig({
  plugins: [
    jsxInJs(),
    react({
      jsxRuntime: 'classic',
    }),
    serveTestFixtures(),
    svgLoaderForNeuroglancerIcons(),
    ignoreNeuroglancerCss(),
  ],
  test: {
    api: 4204,
    passWithNoTests: true,
    testTimeout: 15000,
    globals: true,
    environment: 'jsdom',
    setupFiles: [resolve(import.meta.dirname, './vitest.setup.js')],
    deps: {
      optimizer: {
        client: {
          include: ['vitest-canvas-mock'],
        }
      }
    },
    environmentOptions: {
      jsdom: {
        resources: 'usable',
      },
    },
    // Only run test files that are within src/
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    // Coverage
    coverage: {
      enabled: true,
      reporter: ['text', 'json-summary', 'json', 'html'],
      provider: 'v8',
      include: [
        // Do not include hits from dist-tsc/ files
        // (e.g., from sibling sub-packages) in the coverage report.
        // Vitest 4 removed coverage.extensions, so list the extensions here.
        '**/src/**/*.{js,cjs,mjs,ts,cts,mts,jsx,tsx}',
      ],
      exclude: [
        // Exclude test fixtures.
        '**/*.{test,spec}.fixtures.?(c|m)[jt]s?(x)',
        // The Docusaurus site imports @theme/ and @docusaurus/ modules that Vite cannot resolve.
        'sites/docs/**',
      ]
    },
  },
});
