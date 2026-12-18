---
"@vitessce/config": patch
"@vitessce/sets-utils": patch
"@vitessce/spatial-utils": patch
---

Fix `VitessceConfigMetaCoordinationScope.useCoordination` throwing a `TypeError` on a new meta coordination scope, and fix the tabular export of sets without colors. Throw descriptive errors, instead of `TypeError`s, from `generateConfig` for file types without auto-config support, from `treeExportLevelZeroNode` and `treeExportSet` for missing paths, from `aggregateStratifiedExpressionData` for features without stratified values, from `hexToRgb` for values that are not hex colors, and from `coordinateTransformationsToMatrixForSpatialData` for metadata without axes.
