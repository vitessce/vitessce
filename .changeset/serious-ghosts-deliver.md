---
"@vitessce/spatial-zarr": minor
"@vitessce/neuroglancer": minor
"@vitessce/constants-internal": minor
"@vitessce/all": minor
"@vitessce/example-configs": minor
---

Adds support for ome-zarr images and segmentations (2D) in Neuroglancer view. Volume rendering follows the `volumetricRenderingAlgorithm` coordination type in 3D rendering mode. OME-NGFF images without `omero` channel metadata are now supported (default channels are added by `ImageWrapper`).
