---
"@vitessce/zarr": patch
"@vitessce/spatial-zarr": patch
---

Use `raw/var` as the feature index for elements within `adata.raw`, such as `raw/X` or `raw/layers/<name>`, for AnnData, MuData, and SpatialData tables. The root `obs` continues to be used, since `raw` shares `obs` with its parent AnnData object. When `raw/var` is missing, the root `var` is used instead, and an error is raised if its length does not match the number of columns of the raw matrix.
