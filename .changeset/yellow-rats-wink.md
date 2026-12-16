---
"@vitessce/neuroglancer": patch
---

Point layers (i.e., transcripts) in Neuroglancer view don't show the cell count in the footer.
Points (transcripts) whose per-gene opacity is ≤ 0.01 are now discarded in the shader, so a gene at opacity 0 no longer leaves black holes hiding the points beneath it.