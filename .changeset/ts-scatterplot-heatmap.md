---
"@vitessce/scatterplot": patch
"@vitessce/scatterplot-embedding": patch
"@vitessce/scatterplot-gating": patch
"@vitessce/heatmap": patch
"@vitessce/gl": patch
"@vitessce/legend": patch
"@vitessce/tooltip": patch
"@vitessce/types": patch
"@vitessce/utils": patch
"@vitessce/vit-s": patch
"@vitessce/zarr": patch
---

Convert the scatterplot, scatterplot-embedding, scatterplot-gating and heatmap packages to TypeScript, including the vendored three.js camera and controls code. `Scatterplot` and `Heatmap` take `ref` as a prop instead of using `forwardRef`. `@vitessce/scatterplot` exports the `ScatterplotProps`, `AbstractSpatialOrScatterplotProps`, `AbstractSpatialOrScatterplotState`, `DeckRef`, `SpatialCameraSnapshot`, `ViewInfo`, `ViewState` and `ForceCollideRects` types, and `@vitessce/heatmap` exports the `HeatmapProps` type. `@vitessce/types` adds the `SampleSetsData` and `SampleEdgesData` types and types matrix data as iterable arrays. `@vitessce/zarr` returns a `MatrixResult` from `loadNumericForDims`. The legend and 2D tooltip accept `null` props. `@vitessce/gl` exports the `CircleInfo` and `ScaledExpressionExtensionProps` types. The `Pool` class of `@vitessce/utils` no longer has a `process` method that only threw an error, and the default hover callbacks of `createDefaultUpdateCellsHover` and `createDefaultUpdateGenesHover` take an ID.
