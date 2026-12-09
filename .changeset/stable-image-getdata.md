---
"@vitessce/image-utils": patch
---

`ImageWrapper.getData()` returns the same array of stripped pixel sources on repeated calls until the loader data changes, so Viv layers that compare `loader` by identity (such as the bitmask segmentation layer of the `spatialBeta` view) keep their tile cache across renders instead of fetching and decoding every visible tile again.
