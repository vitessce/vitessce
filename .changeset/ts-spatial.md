---
"@vitessce/spatial": patch
"@vitessce/spatial-beta": patch
"@vitessce/spatial-accelerated": patch
"@vitessce/spatial-three": patch
"@vitessce/layer-controller-beta": patch
"@vitessce/scatterplot": patch
"@vitessce/scatterplot-embedding": patch
"@vitessce/scatterplot-gating": patch
"@vitessce/gl": patch
"@vitessce/legend": patch
"@vitessce/schemas": patch
"@vitessce/types": patch
"@vitessce/utils": patch
"@vitessce/spatial-utils": patch
"@vitessce/vit-s": patch
---

Convert the spatial, spatial-beta, spatial-accelerated and layer-controller-beta packages to TypeScript. The coordination values of each kind of spatial layer and channel are typed from shared parameter lists. The legend and spatial-three components accept the nullable coordination values that they receive. `SpotLayer` of `@vitessce/gl` takes a type parameter for extension props, and `@vitessce/gl` exports the `DataFilterExtensionProps` type. `AbstractImageWrapper` of `@vitessce/types` declares `hasDimC`, `getClampedZIndex` and `getNumResolutions`.
