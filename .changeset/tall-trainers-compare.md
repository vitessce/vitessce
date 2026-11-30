---
"@vitessce/neuroglancer": patch
"@vitessce/constants-internal": patch
"@vitessce/all": patch
"@vitessce/example-configs": patch
---

Added fixes for bugs in Neuroglancer on-demand mesh loading with glitches in mesh visibility and color-encoding not matching the scatterplots.
Added a local point-annotation overlay logic to handle the lasso selections for centroids.
Neuroglancer centroids are hidden while their on-demand meshes are shown, and shown again when the meshes are unloaded.