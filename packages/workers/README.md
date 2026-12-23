We want to inline worker scripts to make the package more portable (i.e., not dependent on relative worker URLs).

Using typescript alone does not allow us to do this: we need a build step to do it for us.

Vite performs this build step: each worker is imported with the [`?worker&inline`](https://vite.dev/guide/features#web-workers) suffix, which inlines the worker bundle into `dist/index.js`. TypeScript emits only the declarations, to `dist-tsc`.

```sh
pnpm run build
```