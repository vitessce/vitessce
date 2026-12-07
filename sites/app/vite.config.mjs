import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { serveTestFixtures, svgLoaderForNeuroglancerIcons, ignoreNeuroglancerCss } from '../../vite.config.mjs';


export default defineConfig({
  base: './',
  plugins: [
    react({
      jsxRuntime: 'classic',
    }),
    serveTestFixtures(),
    svgLoaderForNeuroglancerIcons(),
    ignoreNeuroglancerCss(),
  ],
  define: {
    // References:
    // - https://github.com/smnhgn/vite-plugin-package-version/blob/master/src/index.ts#L10
    // - https://stackoverflow.com/a/70524430
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(process.env.npm_package_version),
  },
  resolve: {
    // Use a single copy of React, even though this site and the workspace packages
    // can resolve different React versions. (@vitejs/plugin-react v4 used to do this.)
    dedupe: ['react', 'react-dom'],
  },
  server: {
    fs: {
      // Without this, Vite blocks data-URI query parameters,
      // such as http://localhost:3000/?url=data:,{}
      strict: false,
    },
  },
});


