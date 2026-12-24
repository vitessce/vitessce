---
"@vitessce/schemas": patch
"@vitessce/all": patch
---

Fix `upgradeAndParse(null)` throwing a `TypeError` instead of a version error, and keep the top-level `tablePath` and `region` options of `spatialdata.zarr` file definitions, which schema validation previously stripped.
