import { defineConfig, mergeConfig } from 'vitest/config';
import configShared from './vite.config.mjs';

// The shared config is kept separate from the list of projects,
// since each project's own vitest.config.mts extends the shared config.
export default mergeConfig(configShared, defineConfig({
  test: {
    projects: [
      // Top-level
      'packages/config',
      'packages/constants',
      'packages/constants-internal',
      'packages/gl',
      'packages/globals',
      'packages/icons',
      'packages/json-schema',
      'packages/launcher',
      'packages/legend',
      'packages/plugins',
      'packages/schemas',
      'packages/styles',
      'packages/tooltip',
      'packages/types',
      'packages/vega',
      'packages/vit-s',
      'packages/workers',
      // Second-level
      'packages/main/all',
      'packages/main/comparative',
      'packages/utils/*',
      'packages/file-types/*',
      'packages/view-types/*',
    ],
  },
}));
