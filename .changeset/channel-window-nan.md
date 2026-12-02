---
"@vitessce/spatial-utils": patch
---

Ignore NaN pixel values when computing image channel statistics, so that initial channel windows of float images with NaN backgrounds are no longer set to the full float32 range.
