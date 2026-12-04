---
"@vitessce/neuroglancer": patch
"@vitessce/constants-internal": patch
"@vitessce/all": patch
"@vitessce/example-configs": patch
---

Fixed bugs in Neuroglancer on-demand mesh loading with glitches in mesh visibility and color-encoding not matching the scatterplots.
Added a local point-annotation overlay logic to handle the lasso selections for centroids - currently only works when zoomed in.
Added hide/show/auto options to display centroids.
Added an `on-demand` icon and text to show the view supports on-demand mesh loading.
Updated the mesh loading overlay logic to use chunk-statistics from the updated NG package.