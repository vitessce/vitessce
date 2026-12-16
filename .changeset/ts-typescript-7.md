---
"@vitessce/styles": patch
"@vitessce/config": patch
"@vitessce/gl": patch
"@vitessce/spatial-three": patch
"@vitessce/spatial-utils": patch
"@vitessce/sets-utils": patch
"@vitessce/neuroglancer": patch
"@vitessce/neuroglancer-workers": patch
---

Build the packages with TypeScript 7.1. `@vitessce/styles` exports the tss-react `Css` and `Cx` types, `@vitessce/config` exports the `FileDefinition` and `VitessceConfigDataset` types, `@vitessce/gl` exports the `SelectionLayer` type, `@vitessce/spatial-three` exports the `SpatialThreeProps` type, and `@vitessce/spatial-utils` exports the math.gl `Matrix4` type. `@vitessce/neuroglancer-workers` ships type declarations for `ChunkWorker`.
