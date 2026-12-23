---
"@vitessce/annotation-controller": patch
"@vitessce/biomarker-select": patch
"@vitessce/statistical-plots": patch
"@vitessce/neuroglancer": patch
"@vitessce/schemas": patch
---

Fix `addAnnotationControllerView`, which gave a view without a width a `NaN` width. Fix the Back button of the biomarker selection steppers, which ignored its margin. In the statistical plots, the cell set expression plot options store the transform coefficient as a number, its label shrinks correctly, the treemap orders leaves by size, its hierarchy level label points at its input, and the expression histogram brush highlights the selected range again. The `obsColorEncoding` schema accepts `sampleSetSelection`, which the treemap sets, and the `spatialCameraSnapshot` schema keeps the `source` of the snapshot. In the Neuroglancer view, the `random` point color encoding no longer emits an invalid shader without `featureIndexProp`, selections without `featureIndexProp` fall back to the no-selection shader, gene expression colors of segmentations use each cell's row in the feature matrix, and the document wheel listener is removed on unmount.
