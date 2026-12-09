---
"@vitessce/zarr-utils": patch
---

Bump `zarrita` to 0.7.7 and `@zarrita/storage` to 0.2.1. `FetchStore` now rejects a range request answered with a full `200` response instead of decoding the whole file as the range, and aborting one read no longer fails other reads coalesced into the same request, so the retry that `withQueryClientCache` did for those reads is removed.
