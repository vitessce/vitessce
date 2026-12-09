---
"@vitessce/spatial-utils": patch
---

`initializeRasterLayersAndChannels` no longer reads channel statistics when the layer's channels already supply a slider for every default channel, or when the image is RGB, since those statistics were overwritten. The OME-Zarr loader always supplies sliders, so opening an OME-Zarr image no longer reads the lowest-resolution planes of its first channels before anything is drawn.
