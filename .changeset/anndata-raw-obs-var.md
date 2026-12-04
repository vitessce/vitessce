---
"@vitessce/zarr": patch
"@vitessce/spatial-zarr": patch
---

Use `raw/obs` and `raw/var` as the observation and feature indices for elements within `adata.raw`, such as `raw/X` or `raw/layers/<name>`, for AnnData, MuData, and SpatialData tables. When `raw/obs` or `raw/var` is missing, the root `obs` or `var` is used instead, and an error is raised if its length does not match the number of rows or columns (respectively) of the raw matrix.
