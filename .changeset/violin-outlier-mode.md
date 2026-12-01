---
"@vitessce/statistical-plots": patch
"@vitessce/constants-internal": patch
"@vitessce/all": patch
---

Add the `featureValueOutlierMode` coordination type to configure outlier handling in the `obsSetFeatureValueDistribution` violin plot (`keepWithinChauvenetFences` (default), `keepWithinInnerTukeyFences`, or `keepAll`), exposed via a dropdown in the plot options.
