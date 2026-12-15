---
"@vitessce/link-controller": patch
"@vitessce/feature-list": patch
"@vitessce/genomic-profiles": patch
"@vitessce/obs-sets-manager": patch
"@vitessce/layer-controller": patch
---

Fix the link controller, which created loaders without a query client when it received a config. Restore the checkbox style of the feature list's alternate ID option. Fix the genomic profiles view, which removed every HiGlass `viewConfig` listener and never removed its `mouseleave` listener. Fix three obs sets manager bugs: CSV imports ignored the dark theme, importing a hierarchy gave sets duplicate colors, and renaming, deleting or importing sets failed when the dataset had no obs sets. Fix six layer controller bugs: adding a channel failed when the domain type was not set, switching an image from 3D to 2D produced an invalid layer, the opacity value label lost its style, long layer names wrapped instead of being truncated with an ellipsis, bitmask layers called the image layer callbacks, and the layer controller did not pass the help view types of plugins to its title bar.
