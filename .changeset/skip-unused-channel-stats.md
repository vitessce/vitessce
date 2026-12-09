---
"@vitessce/spatial-utils": patch
---

`initializeRasterLayersAndChannels` skips reading channel statistics for a layer whose own channels supply a slider for every default channel.
