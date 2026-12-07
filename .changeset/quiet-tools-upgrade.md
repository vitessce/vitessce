---
"vitessce": patch
"@vitessce/dev": patch
"@vitessce/comparative": patch
"@vitessce/icons": patch
"@vitessce/workers": patch
"@vitessce/radiology-workers": patch
"@vitessce/neuroglancer-workers": patch
"@vitessce/csv": patch
"@vitessce/glb": patch
"@vitessce/ome-tiff": patch
"@vitessce/gl": patch
"@vitessce/scatterplot": patch
---

Build the packages with Vite 8 (Rolldown and Oxc) and the worker packages with Rollup 4, and generate the type declarations with TypeScript 6, which fixes declaration files that referenced unresolvable paths.
