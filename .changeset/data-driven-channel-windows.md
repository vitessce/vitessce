---
"@vitessce/image-utils": patch
"@vitessce/ome-tiff": patch
"@vitessce/spatial-zarr": patch
"@vitessce/types": patch
"@vitessce/spatial-beta": patch
---

Initialize image channel windows for OME-TIFF images, and for OME-Zarr channels without an OMERO window, from the lowest-resolution pixel data instead of the dtype range or [0, 255].
