---
"@vitessce/vit-s": patch
"@vitessce/plugins": patch
"@vitessce/types": patch
"@vitessce/styles": patch
"@vitessce/utils": patch
"@vitessce/schemas": patch
"@vitessce/zarr": patch
---

Convert the vit-s package to TypeScript. Export the `ViewConfig`, `VitSProps`, data hook result, loader, and annotation editing types from `@vitessce/vit-s`. Export the coordination scope and coordination space types from `@vitessce/types`, the MUI theme augmentation and an `important()` style value helper from `@vitessce/styles`, the `DataLoaderResult` type from `@vitessce/plugins`, the `AnnotationStory` and `FeatureArray` types from `@vitessce/utils`, whose feature aggregation helpers now accept typed arrays. The schema builders return `z.never()` instead of `z.null()` when no file types or values are registered.
