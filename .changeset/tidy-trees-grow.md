---
"@vitessce/obs-sets-manager": minor
"@vitessce/styles": minor
"@vitessce/utils": patch
---

Rebuild the cell sets manager tree on MUI X Tree View, replacing the patched rc-tree 2.1. Rows now show a checkbox, the number of observations, and a color swatch (which opens the color picker) for each set, and a droplet button to color by each hierarchy; coloring by deeper levels (e.g. subclusters) moved to the hierarchy menu. The hierarchy checkbox checks or unchecks all of its sets. In narrow views, rows use less padding and spacing and show shortened set sizes (e.g. 3K, with the exact size on hover). Collapsing a set now also collapses its expanded descendants, so that a hierarchy can be collapsed after expanding a set in it. Fixes dragging a set before a later sibling. `@vitessce/styles` now exports `SimpleTreeView`, `TreeItem`, `WaterDrop`, and `WaterDropOutlined`.
