---
"@vitessce/neuroglancer": patch

---

Fetches centroid annotation chunks even above meshLoadProjectionScaleThreshold when a selected set needs the centroid overlay (e.g. a lasso selection), so overlay points have positions. Meshes are still not loaded above the threshold.
