---
"@vitessce/csv": patch
"@vitessce/glb": patch
"@vitessce/json": patch
"@vitessce/ome-tiff": patch
"@vitessce/zarr": patch
"@vitessce/spatial-zarr": patch
"@vitessce/all": patch
"@vitessce/plugins": patch
"@vitessce/schemas": patch
"@vitessce/types": patch
"@vitessce/utils": patch
"@vitessce/image-utils": patch
"@vitessce/spatial-utils": patch
"@vitessce/sets-utils": patch
"@vitessce/zarr-utils": patch
---

Convert the csv, glb, json, ome-tiff, zarr and spatial-zarr packages to TypeScript. Loaders type their options with the file definition schemas from `@vitessce/schemas`. `JsonLoader` is now an abstract base class, and neighborhoods JSON files use the new `NeighborhoodsJsonLoader`. The OME-TIFF and OME-Zarr segmentation loaders, and the SpatialData image and labels loaders, no longer extend the image loaders and share image loading through functions instead. Comparison metadata is validated when loaded. The `MatrixResult` type is split into `MatrixResult` (one array per dimension) and `ObsFeatureMatrixData`, and `@vitessce/types` exports the comparison metadata and statistics result types. `@vitessce/zarr` exports `toNumericArray` and `bigInt64ToNumberArray`, `@vitessce/sets-utils` exports `parseScore`, and `@vitessce/utils` exports `headersToRecord`. The unused `loadNumeric` method of `SpatialDataPointsSource` is removed.
