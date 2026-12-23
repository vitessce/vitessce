---
"@vitessce/spatial": patch
"@vitessce/spatial-beta": patch
"@vitessce/spatial-accelerated": patch
"@vitessce/layer-controller-beta": patch
"@vitessce/scatterplot": patch
"@vitessce/schemas": patch
"@vitessce/vit-s": patch
---

Fix three accelerated volume rendering bugs: the camera snapshot schema dropped `metersPerUnit`, a named `spatialTargetC` was used as a Zarr index, and restoring a lost WebGL context read the wrong channel. Fix three legacy spatial view bugs: it did not render at the device pixel ratio, the neighborhood layer did not update when its definition changed, and bitmask tooltips used a numeric observation ID. Fix spatial-beta bugs: the static color of polygon segmentations was mutated, spot colors were recomputed on every update, points threw when getting their line color for color encodings without a fill color, the first polygon, spot or point had no hover highlight or tooltip, and points without feature IDs threw when updating their data or when colored by `randomByFeature`. Fix `useMultiCoordinationScopesNonNull`, which returned `[undefined]` for views without a scope. In the beta layer controller, choosing "Auto" volume resolution now sets `null` instead of `NaN`, and the point layer options menu button has an accessible name.
