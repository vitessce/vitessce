---
"@vitessce/gl": major
"@vitessce/heatmap": major
"@vitessce/json": major
"@vitessce/layer-controller": major
"@vitessce/scatterplot": major
"@vitessce/spatial": major
"@vitessce/spatial-beta": major
"@vitessce/spatial-utils": major
"@vitessce/utils": major
"@vitessce/vit-s": major
---

Breaking: upgrade to deck.gl v9.4, luma.gl v9.4, and Viv v0.23, and replace nebula.gl with @deck.gl-community/editable-layers. Applications that use deck.gl or luma.gl on the same page as Vitessce must also use v9.4. Removes the `DEFAULT_GL_OPTIONS` export and the `luma.Texture2D` export of `@vitessce/gl`.
