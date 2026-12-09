---
"@vitessce/spatial-utils": patch
---

`initializeRasterLayersAndChannels` reads channel statistics only for default channels whose layer channel supplies no slider, since the layer's sliders overwrite the statistics of the others.
