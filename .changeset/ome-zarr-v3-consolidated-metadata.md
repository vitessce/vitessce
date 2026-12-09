---
"@vitessce/spatial-utils": patch
---

`loadOmeZarr` reads Zarr v3 consolidated metadata (`consolidated_metadata` in the root `zarr.json`) when the store has it, and opens the image group and its resolution levels from it, instead of probing for Zarr v2 metadata files and requesting each level's `zarr.json`.
