---
"@vitessce/zarr": patch
"@vitessce/spatial-zarr": patch
---

Use `raw/var` (and `raw/obs`, if present) as the feature/observation index for elements within `adata.raw`, such as `raw/X` or `raw/layers/<name>`. When these raw-specific dataframes are missing, fall back to the root `var`/`obs` only if their lengths match the shape of the raw matrix. Matrices in the root `layers` continue to use the root `var`/`obs`.
