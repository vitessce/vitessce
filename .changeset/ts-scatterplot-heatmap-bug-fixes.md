---
"@vitessce/scatterplot": patch
"@vitessce/scatterplot-gating": patch
"@vitessce/heatmap": patch
"@vitessce/vit-s": patch
---

Fix three scatterplot bugs: each filled contour band ended at infinity instead of the next threshold, hovering the first point did not highlight it, and the "Static Color" contour color option set an invalid `contourColorEncoding` value. Fix the gating scatterplot, which stored the transform coefficient as a string, computed an invalid zoom before the canvas was measured, and failed when another view highlighted an observation before its data loaded. Fix two heatmap bugs: clicking a cell set color track set an invalid `obsColorEncoding` value, and a matrix with exactly 4096² values failed to render. Fix `useUint8FeatureSelection`, which failed when a feature other than the first had not loaded.
