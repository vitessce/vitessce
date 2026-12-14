---
"vitessce": major
"@vitessce/all": major
"@vitessce/annotation-controller": major
"@vitessce/biomarker-select": major
"@vitessce/comparative": major
"@vitessce/description": major
"@vitessce/dev": major
"@vitessce/error": major
"@vitessce/feature-list": major
"@vitessce/genomic-profiles": major
"@vitessce/heatmap": major
"@vitessce/json": major
"@vitessce/json-schema": major
"@vitessce/launcher": major
"@vitessce/layer-controller": major
"@vitessce/layer-controller-beta": major
"@vitessce/legend": major
"@vitessce/link-controller": major
"@vitessce/neuroglancer": major
"@vitessce/obs-sets-manager": major
"@vitessce/scatterplot": major
"@vitessce/scatterplot-embedding": major
"@vitessce/scatterplot-gating": major
"@vitessce/schemas": major
"@vitessce/spatial": major
"@vitessce/spatial-accelerated": major
"@vitessce/spatial-beta": major
"@vitessce/spatial-three": major
"@vitessce/statistical-plots": major
"@vitessce/status": major
"@vitessce/styles": major
"@vitessce/tooltip": major
"@vitessce/vega": major
"@vitessce/vit-s": major
---

Breaking: require React 19 (with `@react-three/fiber` v9 and `@react-three/drei` v10), and upgrade Zod to v4. The `z` export is now Zod 4, so plugin schemas must follow the Zod 4 API (for example, `z.record()` requires a key schema). JSON schemas in `@vitessce/json-schema` are now generated with Zod's `z.toJSONSchema`.
