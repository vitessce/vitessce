---
"@vitessce/zarr-utils": minor
"@vitessce/spatial-utils": major
"@vitessce/image-utils": minor
"@vitessce/types": minor
"@vitessce/spatial-zarr": minor
"@vitessce/json": patch
"@vitessce/radiology": patch
"@vitessce/config": patch
"@vitessce/schemas": minor
---

Support OME-NGFF v0.6 (named coordinate systems and transformations, as used by SpatialData). OME-NGFF metadata of every version is now normalized to the v0.6 shape when it is loaded. Adds the `coordinateSystem` option to the `image.ome-zarr` file type. Breaking for `@vitessce/spatial-utils`: removes `getNgffAxes`, `normalizeCoordinateTransformations`, `coordinateTransformationsToMatrixForSpatialData`, and `getSwapAxesMatrix`, in favor of `coordinateSystemTransformToMatrix`.
