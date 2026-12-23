---
"@vitessce/csv": patch
"@vitessce/json": patch
"@vitessce/ome-tiff": patch
"@vitessce/zarr": patch
"@vitessce/spatial-zarr": patch
"@vitessce/schemas": patch
"@vitessce/all": patch
"@vitessce/sets-utils": patch
---

Fix the `scoreColumn` option of `obsSets.csv` and `sampleSets.csv`, and parse their scores as numbers. Fix `JsonLoader` subclasses failing when `load()` is called more than once. Fix OME-TIFF request headers given as a `Headers` object or as an array of pairs. Fix the tile size of non-pyramidal zarr images in `raster.json`. Convert int64 coordinates from AnnData `obsm` arrays and SpatialData points to plain numbers, instead of wrapping values above 2^31. Keep the `analysisType` option of `featureStats.anndata.zarr`, which schema validation previously stripped. Fix the legacy `anndata-cell-sets.zarr` file type, whose expanded options had the wrong shape. Read differential expression p-values as 64-bit floats, so that small values no longer round to zero. Fix a `TypeError` when comparison metadata lacks a sample set filter. Return `obsSets` scores from AnnData as numbers instead of strings. Fix loading single-file SpatialData Parquet tables, whose schema bytes were overwritten. Fix SpatialData shapes that are multipolygons, whose vertices were decoded as `NaN`.
