// List of the GLSL colormaps available.
// Shaders select one via its index in this array (see colormapFunc in ./glsl/index.js).
export const GLSL_COLORMAPS = [
  // NOTE: the ordering of these is important,
  // as colormapFunc in ./glsl/index.js hardcodes their indices.
  'plasma',
  'viridis',
  'jet',
  'greys',
];
export const GLSL_COLORMAP_DEFAULT = 'plasma';

// Previously exported by nebula.gl; @deck.gl-community/editable-layers does not export it.
export const SELECTION_TYPE = {
  NONE: null,
  RECTANGLE: 'rectangle',
  POLYGON: 'polygon',
};
