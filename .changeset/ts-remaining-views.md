---
"@vitessce/annotation-controller": patch
"@vitessce/biomarker-select": patch
"@vitessce/statistical-plots": patch
"@vitessce/neuroglancer": patch
"@vitessce/schemas": patch
"@vitessce/types": patch
"@vitessce/utils": patch
"@vitessce/sets-utils": patch
"@vitessce/vega": patch
"@vitessce/vit-s": patch
---

Convert the annotation-controller, biomarker-select, statistical-plots and neuroglancer packages to TypeScript. `@vitessce/schemas` exports the `AnnotationStory`, `AnnotationFrame` and `AnnotationFrameView` types. `VegaPlot` of `@vitessce/vega` is generic over the datum type, and the package exports the `VegaPlotProps` and `VegaColorScheme` types. `SampleSetsData` of `@vitessce/types` includes `sampleIndex` and `sampleSetsMembership`. `useColumnNameMapping` of `@vitessce/vit-s` accepts the loaders that `useMatchingLoader` returns. `pluralize` of `@vitessce/utils` and `stratifyExpressionData` of `@vitessce/sets-utils` accept missing input. The Neuroglancer view no longer contains the unused URL-hash and selection helpers of the vendored react-neuroglancer.
