---
"@vitessce/image-utils": patch
"@vitessce/ome-tiff": patch
"@vitessce/types": patch
"@vitessce/spatial-beta": patch
"@vitessce/spatial": patch
"@vitessce/layer-controller-beta": patch
---

Add `ImageWrapper.getChannelWindow`, which computes (and caches with React Query) the value range and IQR of an image channel. The `spatial` and `spatialBeta` views use it to initialize image channel windows that are missing from the image metadata to [q1, max], instead of the dtype range or [0, 255]. The OME-TIFF loader now leaves these windows null, like the OME-Zarr loader.
