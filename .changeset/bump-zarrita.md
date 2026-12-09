---
"@vitessce/zarr-utils": patch
---

Bump `zarrita` to 0.7.7 and `@zarrita/storage` to 0.2.1, so that a range read answered with the whole file fails with an error and an aborted read no longer fails other reads coalesced into its request.
