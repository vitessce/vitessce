---
"@vitessce/neuroglancer": patch

---

Fetches centroid annotation chunks even above meshLoadProjectionScaleThreshold when a selected set needs the centroid overlay (e.g. a lasso selection), so overlay points have positions. Meshes are still not loaded above the threshold.
Fix nested obsSets coloring: selecting a parent (checkbox or name, expanded or collapsed) now selects its leaf sets and fills in missing obsSetColor entries, so children keep their own colors instead of showing grey.
