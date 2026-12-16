// Utilities for constructing shaders that
// handle the coloring of Neuroglancer point annotation layers.
// References:
// - https://github.com/vitessce/vitessce/issues/2359#issuecomment-3572906947
// - https://chanzuckerberg.github.io/cryoet-data-portal/stable/neuroglancer_quickstart.html
import { PALETTE, getDefaultColor, type Theme } from '@vitessce/utils';
import { colormaps, GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from '@vitessce/gl';
import type { CoordinationValueOf } from '@vitessce/schemas';

/** One rule per selected obsSet, see getObsSetRulesShader. */
export type ObsSetRule = { prop: string; codes: number[]; color: number[]; };

/** The parameters of getPointsShader. */
export type PointsShaderParams = {
  theme: Theme;
  featureIndex?: string[] | null;
  spatialLayerOpacity?: number | null;
  spatialLayerOpacityUnselected?: number | null;
  obsColorEncoding?: CoordinationValueOf<'obsColorEncoding'>;
  spatialLayerColor?: number[] | null;
  featureSelection?: string[] | null;
  featureFilterMode?: CoordinationValueOf<'featureFilterMode'>;
  featureColor?: CoordinationValueOf<'featureColor'>;
  pointMarkerBorderWidth?: number;
  pointMarkerSize?: number;
  featureIndexProp?: string;
  pointIndexProp?: string;
  quantitativeColorProp?: string;
  featureValueColormap?: string | null;
  featureValueColormapRange?: number[];
  obsSetRules?: ObsSetRule[] | null;
  quantitativeColorMax?: number;
  pointsAreSegmentationCentroids?: boolean;
};

// Points at or below this opacity are discarded rather than drawn: in NG, a
// (nearly) fully transparent point still hides the points under it (it is
// drawn into the depth buffer), leaving dark holes. Applies to unselected
// points and to per-feature opacities (e.g. a gene's opacity slider at 0).
const OPACITY_DISCARD_THRESHOLD = 0.01;
const OPACITY_DISCARD_THRESHOLD_GLSL = OPACITY_DISCARD_THRESHOLD.toFixed(4);

/**
 * Normalize an RGB color array from [0, 255] to [0, 1].
 */
function normalizeColor(rgbColor: number[]): number[] {
  if (!Array.isArray(rgbColor)) {
    return [0, 0, 0];
  }
  return rgbColor.map(c => c / 255);
}

/**
 * GLSL call to set point marker border width.
 * Set to 0.0 to remove the outline.
 */
function borderWidthGlsl(borderWidth = 0.0): string {
  // must be decimal/float value
  return `setPointMarkerBorderWidth(${borderWidth.toFixed(1)});`;
}

// Neuroglancer's default point marker diameter
export const DEFAULT_POINT_MARKER_SIZE = 5.0;

/**
 * GLSL call to set the point marker diameter.
 */
function pointMarkerSizeGlsl(size: number = DEFAULT_POINT_MARKER_SIZE): string {
  // must be decimal/float value
  return `setPointMarkerSize(${size.toFixed(1)});`;
}

/**
 * Format a normalized color as a GLSL vec3 literal.
 */
function toVec3(normalizedColor: number[]): string {
  return `vec3(${normalizedColor.join(', ')})`;
}

/**
 * Format a normalized color as a GLSL vec4 literal.
 */
function toVec4(normalizedColor: number[], alpha: number | string): string {
  return `vec4(${normalizedColor.join(', ')}, ${alpha})`;
}

// ============================================================
// Case 1: spatialLayerColor
// ============================================================

/**
 * Generate a shader for spatialLayerColor encoding with no feature selection.
 * All points get the static color.
 * @param staticColor RGB (0-255).
 * @param opacity Opacity (0-1).
 * @returns A GLSL shader string.
 */
export function getSpatialLayerColorShader(
  staticColor: number[], opacity: number, borderWidth = 0.0,
): string {
  const norm = normalizeColor(staticColor);
  // lang: glsl
  return `
        void main() {
            setColor(${toVec4(norm, opacity)});
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

/**
 * Generate a shader for spatialLayerColor encoding with feature selection.
 * Selected features get the static color; unselected get the default color.
 * @param staticColor RGB (0-255).
 * @param opacity Opacity (0-1).
 * @param featureIndices Numeric indices of selected features.
 * @param defaultColor RGB (0-255) for unselected points.
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getSpatialLayerColorWithSelectionShader(
  staticColor: number[], opacity: number, featureIndices: number[], defaultColor: number[],
  featureIndexProp: string, borderWidth = 0.0,
  unselectedOpacity = opacity,
): string {
  const normStatic = normalizeColor(staticColor);
  const normDefault = normalizeColor(defaultColor);
  const numFeatures = featureIndices.length;
  const indicesArr = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${indicesArr}
            bool isSelected = false;
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                }
            }
            if (isSelected) {
                setColor(${toVec4(normStatic, opacity)});
                ${borderWidthGlsl(borderWidth)}
            } else {
                setColor(${toVec4(normDefault, unselectedOpacity.toFixed(4))});
                ${borderWidthGlsl(borderWidth)}
            }
        }
    `;
}

/**
 * Generate a shader for spatialLayerColor encoding with feature selection
 * and featureFilterMode='featureSelection' (hide unselected points).
 * @param staticColor RGB (0-255).
 * @param opacity Opacity (0-1).
 * @param featureIndices Numeric indices of selected features.
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getSpatialLayerColorFilteredShader(
  staticColor: number[], opacity: number, featureIndices: number[], featureIndexProp: string,
  borderWidth = 0.0,
): string {
  const normStatic = normalizeColor(staticColor);
  const numFeatures = featureIndices.length;
  const indicesArr = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${indicesArr}
            bool isSelected = false;
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                }
            }
            if (!isSelected) {
                discard;
            }
            setColor(${toVec4(normStatic, opacity)});
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

// ============================================================
// Case 2: geneSelection
// ============================================================

/**
 * Generate a shader for geneSelection encoding with no feature selection.
 * All points get the static color (since no features are selected to
 * determine per-feature colors).
 * @param staticColor RGB (0-255).
 * @param opacity Opacity (0-1).
 * @returns A GLSL shader string.
 */
export function getGeneSelectionNoSelectionShader(
  staticColor: number[], opacity: number, borderWidth = 0.0,
): string {
  const norm = normalizeColor(staticColor);
  // lang: glsl
  return `
        void main() {
            setColor(${toVec4(norm, opacity)});
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

/**
 * Generate a shader for geneSelection encoding with feature selection.
 * Each selected feature gets its color from featureColor; unselected
 * points get the default color.
 * @param featureIndices Numeric indices of selected features.
 * @param featureColors RGB (0-255) for each
 *   selected feature, in the same order as featureIndices.
 * @param staticColor Fallback RGB (0-255)
 *   for selected features without a specified color.
 * @param defaultColor RGB (0-255) for
 *   unselected points.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getGeneSelectionWithSelectionShader(
  featureIndices: number[],
  featureOpacities: number[],
  featureColors: number[][],
  staticColor: number[],
  defaultColor: number[],
  opacity: number,
  featureIndexProp: string,
  borderWidth = 0.0,
  unselectedOpacity = opacity,
): string {
  const numFeatures = featureIndices.length;
  const normDefault = normalizeColor(defaultColor);
  const normColors = featureColors.map(c => normalizeColor(c));
  const normStatic = normalizeColor(staticColor);

  const colorArr = normColors.map(
    c => (c ? toVec3(c) : toVec3(normStatic)),
  );
  const opacityArr = featureOpacities.map(o => o.toFixed(4));

  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;
  const colorsDecl = `vec3 featureColors[${numFeatures}] = vec3[${numFeatures}](${colorArr.join(', ')});`;
  const opacitiesDecl = `float featureOpacities[${numFeatures}] = float[${numFeatures}](${opacityArr.join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${indicesDecl}
            ${colorsDecl}
            ${opacitiesDecl}
            vec4 color = ${toVec4(normDefault, unselectedOpacity.toFixed(4))};
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    color = vec4(featureColors[i], featureOpacities[i]);
                }
            }
            if (color.a <= ${OPACITY_DISCARD_THRESHOLD_GLSL}) discard;
            setColor(color);
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

/**
 * Generate a shader for geneSelection encoding with feature selection
 * and featureFilterMode='featureSelection' (hide unselected points).
 * @param featureIndices Numeric indices of selected features.
 * @param featureColors RGB (0-255) for each
 *   selected feature.
 * @param staticColor Fallback RGB (0-255).
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getGeneSelectionFilteredShader(
  featureIndices: number[], featureColors: number[][], featureOpacities: number[],
  staticColor: number[], opacity: number, featureIndexProp: string,
  borderWidth = 0.0,
): string {
  const numFeatures = featureIndices.length;
  const normColors = featureColors.map(c => normalizeColor(c));
  const normStatic = normalizeColor(staticColor);

  const colorArr = normColors.map(
    c => (c ? toVec3(c) : toVec3(normStatic)),
  );
  const opacityArr = featureOpacities.map(o => o.toFixed(4));

  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;
  const colorsDecl = `vec3 featureColors[${numFeatures}] = vec3[${numFeatures}](${colorArr.join(', ')});`;
  const opacitiesDecl = `float featureOpacities[${numFeatures}] = float[${numFeatures}](${opacityArr.join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${indicesDecl}
            ${colorsDecl}
            ${opacitiesDecl}
            bool isSelected = false;
            vec3 matchedColor = vec3(0.0);
            float matchedOpacity = ${opacity.toFixed(4)}; 
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                    matchedColor = featureColors[i];
                    matchedOpacity = featureOpacities[i];
                }
            }
            if (!isSelected) {
                discard;
            }
            if (matchedOpacity <= ${OPACITY_DISCARD_THRESHOLD_GLSL}) discard;
            setColor(vec4(matchedColor, matchedOpacity));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

// ============================================================
// Case 3: randomByFeature
// ============================================================

/**
 * Generate a shader for randomByFeature encoding with no feature selection.
 * Each feature gets a deterministic color from PALETTE based on its index.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @param featureIndices Numeric indices of features with
 *   a per-feature opacity override.
 * @param featureOpacities Opacity (0-1) for each feature,
 *   in the same order as featureIndices.
 * @returns A GLSL shader string.
 */
export function getRandomByFeatureShader(
  opacity: number, featureIndexProp: string, borderWidth = 0.0, featureIndices: number[] = [],
  featureOpacities: number[] = [],
): string {
  const paletteSize = PALETTE.length;
  const normPalette = PALETTE.map(c => normalizeColor(c));
  const paletteDecl = `vec3 palette[${paletteSize}] = vec3[${paletteSize}](${normPalette.map(c => toVec3(c)).join(', ')});`;

  const numFeatures = featureIndices.length;
  if (numFeatures === 0) {
    // lang: glsl
    return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${paletteDecl}
            int colorIdx = geneIndex - (geneIndex / ${paletteSize}) * ${paletteSize};
            if (colorIdx < 0) { colorIdx = -colorIdx; }
            vec3 color = palette[colorIdx];
            setColor(vec4(color, ${opacity}));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
  }

  const indicesDecl = `int featureIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;
  const opacitiesDecl = `float featureOpacities[${numFeatures}] = float[${numFeatures}](${featureOpacities.map(o => o.toFixed(4)).join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${paletteDecl}
            ${indicesDecl}
            ${opacitiesDecl}
            float matchedOpacity = ${opacity.toFixed(4)};
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == featureIndices[i]) {
                    matchedOpacity = featureOpacities[i];
                }
            }
            int colorIdx = geneIndex - (geneIndex / ${paletteSize}) * ${paletteSize};
            if (colorIdx < 0) { colorIdx = -colorIdx; }
            vec3 color = palette[colorIdx];
            if (matchedOpacity <= ${OPACITY_DISCARD_THRESHOLD_GLSL}) discard;
            setColor(vec4(color, matchedOpacity));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

/**
 * Generate a shader for randomByFeature encoding with feature selection.
 * Selected features get their deterministic palette color; unselected
 * points get the default color.
 * @param featureIndices Numeric indices of selected features.
 * @param featureOpacities Opacity (0-1) for each selected
 *   feature, in the same order as featureIndices.
 * @param defaultColor RGB (0-255) for unselected.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getRandomByFeatureWithSelectionShader(
  featureIndices: number[], featureOpacities: number[], defaultColor: number[], opacity: number,
  featureIndexProp: string, borderWidth = 0.0,
  unselectedOpacity = opacity,
): string {
  const paletteSize = PALETTE.length;
  const normPalette = PALETTE.map(c => normalizeColor(c));
  const normDefault = normalizeColor(defaultColor);
  const numFeatures = featureIndices.length;

  const paletteDecl = `vec3 palette[${paletteSize}] = vec3[${paletteSize}](${normPalette.map(c => toVec3(c)).join(', ')});`;
  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;
  const opacitiesDecl = `float featureOpacities[${numFeatures}] = float[${numFeatures}](${featureOpacities.map(o => o.toFixed(4)).join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${paletteDecl}
            ${indicesDecl}
            ${opacitiesDecl}
            bool isSelected = false;
            float matchedOpacity = ${opacity.toFixed(4)};
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                    matchedOpacity = featureOpacities[i];
                }
            }
            if (isSelected) {
                int colorIdx = geneIndex - (geneIndex / ${paletteSize}) * ${paletteSize};
                if (colorIdx < 0) { colorIdx = -colorIdx; }
                if (matchedOpacity <= ${OPACITY_DISCARD_THRESHOLD_GLSL}) discard;
                setColor(vec4(palette[colorIdx], matchedOpacity));
                ${borderWidthGlsl(borderWidth)}
            } else {
                setColor(${toVec4(normDefault, unselectedOpacity.toFixed(4))});
                ${borderWidthGlsl(borderWidth)}
            }
        }
    `;
}

/**
 * Generate a shader for randomByFeature encoding with feature selection
 * and featureFilterMode='featureSelection' (hide unselected points).
 * @param featureIndices Numeric indices of selected features.
 * @param featureOpacities Opacity (0-1) for each selected
 *   feature, in the same order as featureIndices.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @returns A GLSL shader string.
 */
export function getRandomByFeatureFilteredShader(
  featureIndices: number[],
  featureOpacities: number[],
  opacity: number,
  featureIndexProp: string,
  borderWidth = 0.0,
): string {
  const paletteSize = PALETTE.length;
  const normPalette = PALETTE.map(c => normalizeColor(c));
  const numFeatures = featureIndices.length;

  const paletteDecl = `vec3 palette[${paletteSize}] = vec3[${paletteSize}](${normPalette.map(c => toVec3(c)).join(', ')});`;
  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;
  const opacitiesDecl = `float featureOpacities[${numFeatures}] = float[${numFeatures}](${featureOpacities.map(o => o.toFixed(4)).join(', ')});`;

  // lang: glsl
  return `
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            ${paletteDecl}
            ${indicesDecl}
            ${opacitiesDecl}
            bool isSelected = false;
            float matchedOpacity = ${opacity.toFixed(4)};
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                    matchedOpacity = featureOpacities[i];
                }
            }
            if (!isSelected) {
                discard;
            }
            int colorIdx = geneIndex - (geneIndex / ${paletteSize}) * ${paletteSize};
            if (colorIdx < 0) { colorIdx = -colorIdx; }
            if (matchedOpacity <= ${OPACITY_DISCARD_THRESHOLD_GLSL}) discard;
            setColor(vec4(palette[colorIdx], matchedOpacity));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

// ============================================================
// Case 4: random (per point)
// ============================================================

/**
 * GLSL helper function that produces a pseudo-random float in [0, 1]
 * from an integer value and a seed. Shared across random-per-point shaders.
 * @returns GLSL function source.
 */
function hashToFloatGlsl(): string {
  return `
        float hashToFloat(int v, int seed) {
            int h = v ^ (seed * 16777619);
            h = h * 747796405 + 2891336453;
            h = ((h >> 16) ^ h) * 2654435769;
            h = ((h >> 16) ^ h);
            return float(h & 0x7FFFFFFF) / float(0x7FFFFFFF);
        }
    `;
}

/**
 * Generate a shader for random-per-point encoding with no feature selection.
 * Each point gets a pseudo-random color based on its index.
 * @param opacity Opacity (0-1).
 * @param pointIndexProp The property name for the point index in the shader.
 * @returns A GLSL shader string.
 */
export function getRandomPerPointShader(
  opacity: number,
  pointIndexProp: string,
  borderWidth = 0.0,
): string {
  // lang: glsl
  return `
        ${hashToFloatGlsl()}
        void main() {
            int pointIndex = prop_${pointIndexProp}();
            float r = hashToFloat(pointIndex, 0);
            float g = hashToFloat(pointIndex, 1);
            float b = hashToFloat(pointIndex, 2);
            setColor(vec4(r, g, b, ${opacity}));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

// ============================================================
// Case 5: quantitativeColormap (continuous/numeric coloring)
// ============================================================

/**
 * Generate a shader for quantitative colormap encoding.
 * Colors each point by mapping a numeric annotation property through a colormap.
 * @param quantitativeColorProp - Annotation property name holding the numeric value.
 * @param colormap - Must be a value from GLSL_COLORMAPS e.g. 'viridis', 'plasma'
 * @param colormapRange - [low, high] raw value range to normalize
 */
export function getQuantitativeColormapShader(
  quantitativeColorProp: string,
  opacity: number,
  colormap: string | null = GLSL_COLORMAP_DEFAULT,
  colormapRange: number[] = [0.0, 1.0],
  borderWidth = 0.0,
  quantitativeColorMax = 1.0,
) {
  const [low, high] = colormapRange;
  const resolvedColormap = colormap && GLSL_COLORMAPS.includes(colormap)
    ? colormap
    : GLSL_COLORMAP_DEFAULT;

  // lang: glsl
  return `
    #define COLORMAP_FUNC ${resolvedColormap}
    ${colormaps}
    void main() {
      float rawVal = float(prop_${quantitativeColorProp}());
      float normalizedVal = rawVal / ${quantitativeColorMax.toFixed(4)};
      float t = (normalizedVal - ${low.toFixed(4)}) / max(${(high - low).toFixed(4)}, 0.0001);
      t = clamp(t, 0.0, 1.0);
      vec4 col = COLORMAP_FUNC(t);
      setColor(vec4(col.rgb, ${opacity.toFixed(4)}));
      ${borderWidthGlsl(borderWidth)}
    }
  `;
}
/**
 * Generate a shader for random-per-point encoding with feature selection.
 * Selected points get a pseudo-random color; unselected get the default color.
 * @param featureIndices Numeric indices of selected features.
 * @param defaultColor RGB (0-255) for unselected.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @param pointIndexProp The property name for the point index in the shader.
 * @returns A GLSL shader string.
 */
export function getRandomPerPointWithSelectionShader(
  featureIndices: number[], defaultColor: number[], opacity: number, featureIndexProp: string,
  pointIndexProp: string, borderWidth = 0.0,
  unselectedOpacity = opacity,
): string {
  const normDefault = normalizeColor(defaultColor);
  const numFeatures = featureIndices.length;
  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;

  // lang: glsl
  return `
        ${hashToFloatGlsl()}
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            int pointIndex = prop_${pointIndexProp}();
            ${indicesDecl}
            bool isSelected = false;
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                }
            }
            if (isSelected) {
                float r = hashToFloat(pointIndex, 0);
                float g = hashToFloat(pointIndex, 1);
                float b = hashToFloat(pointIndex, 2);
                setColor(vec4(r, g, b, ${opacity}));
                ${borderWidthGlsl(borderWidth)}
            } else {
                setColor(${toVec4(normDefault, unselectedOpacity.toFixed(4))});
                ${borderWidthGlsl(borderWidth)}
            }
        }
    `;
}

/**
 * Generate a shader for random-per-point encoding with feature selection
 * and featureFilterMode='featureSelection' (hide unselected points).
 * @param featureIndices Numeric indices of selected features.
 * @param opacity Opacity (0-1).
 * @param featureIndexProp The property name for the feature index in the shader.
 * @param pointIndexProp The property name for the point index in the shader.
 * @returns A GLSL shader string.
 */
export function getRandomPerPointFilteredShader(
  featureIndices: number[], opacity: number, featureIndexProp: string, pointIndexProp: string,
  borderWidth = 0.0,
): string {
  const numFeatures = featureIndices.length;
  const indicesDecl = `int selectedIndices[${numFeatures}] = int[${numFeatures}](${featureIndices.join(', ')});`;

  // lang: glsl
  return `
        ${hashToFloatGlsl()}
        void main() {
            int geneIndex = prop_${featureIndexProp}();
            int pointIndex = prop_${pointIndexProp}();
            ${indicesDecl}
            bool isSelected = false;
            for (int i = 0; i < ${numFeatures}; ++i) {
                if (geneIndex == selectedIndices[i]) {
                    isSelected = true;
                }
            }
            if (!isSelected) {
                discard;
            }
            float r = hashToFloat(pointIndex, 0);
            float g = hashToFloat(pointIndex, 1);
            float b = hashToFloat(pointIndex, 2);
            setColor(vec4(r, g, b, ${opacity}));
            ${borderWidthGlsl(borderWidth)}
        }
    `;
}

/**
 * Generate a shader for obsSet-based (cellSetSelection) coloring of points,
 * driven by categorical (enum) annotation properties.
 * Rules are applied in order, so a later rule overrides an earlier one
 * for points matching both (same precedence as the mesh coloring).
 * One rule per selected obsSet: the annotation property to read and the
 * enum values (codes) of that property which belong to the set.
 * @param params.opacity Opacity of points in a selected set.
 * @param params.unselectedOpacity Opacity of the remaining points.
 * @param params.defaultColor RGB (0-255) of the remaining points.
 * @param params.shouldDiscardUnselected Hide points not in any selected set.
 * @returns A GLSL shader string.
 */
export function getObsSetRulesShader(rules: ObsSetRule[], {
  opacity,
  unselectedOpacity,
  defaultColor,
  shouldDiscardUnselected,
  borderWidth = 0.0,
}: {
  opacity: number; unselectedOpacity: number; defaultColor: number[];
  shouldDiscardUnselected: boolean; borderWidth: number;
}): string {
  const ruleBlocks = rules.map(({ prop, codes, color }) => {
    const condition = codes.map(code => `v == ${Math.trunc(code)}`).join(' || ');
    return `
      {
        int v = int(prop_${prop}());
        if (${condition}) {
          color = ${toVec3(normalizeColor(color))};
          isSelected = true;
        }
      }`;
  }).join('');
  return `
    void main() {
      vec3 color = ${toVec3(normalizeColor(defaultColor))};
      bool isSelected = false;
      ${ruleBlocks}
      ${shouldDiscardUnselected ? 'if (!isSelected) { discard; }' : ''}
      setColor(vec4(color, isSelected ? ${opacity.toFixed(4)} : ${unselectedOpacity.toFixed(4)}));
      ${borderWidthGlsl(borderWidth)}
    }
  `;
}

/**
* Builds the GLSL shader for a Neuroglancer point annotation layer.
* It dispatches to one of the case-specific shader generators above,
* all of which accept a `borderWidth` param and emit `setPointMarkerBorderWidth(...)`.
* The point *size* is not threaded through each of those generators
* individually (there are ~15 of them) — instead,
* `getPointsShader` below post-processes whatever string comes back and appends
* a `setPointMarkerSize(...)` call right after every `setPointMarkerBorderWidth(...)`.
*/
function getPointsShaderInner(layerCoordination: PointsShaderParams) {
  const {
    theme,
    featureIndex,
    spatialLayerOpacity,
    obsColorEncoding,
    spatialLayerColor,
    featureSelection,
    featureFilterMode,
    featureColor,
    pointMarkerBorderWidth = 0.0,
    featureIndexProp,
    pointIndexProp,
    quantitativeColorProp,
    featureValueColormap,
    featureValueColormapRange,
    obsSetRules,
    quantitativeColorMax,
    pointsAreSegmentationCentroids,
    spatialLayerOpacityUnselected,
  } = layerCoordination;

  const defaultColor = getDefaultColor(theme);
  const opacity = spatialLayerOpacity ?? 1.0;
  const unselectedOpacity = opacity * (spatialLayerOpacityUnselected ?? 0.25);
  const staticColor = (
    Array.isArray(spatialLayerColor) && spatialLayerColor.length === 3
      ? spatialLayerColor
      : defaultColor
  );

  const hasFeatureSelection = (
    Array.isArray(featureSelection) && featureSelection.length > 0
  );
  const isFiltered = featureFilterMode === 'featureSelection';
  // When unselected points would be (nearly) fully transparent, discard them
  // entirely (via the filtered shaders) rather than rendering them.
  const shouldDiscardUnselected = (
    isFiltered || unselectedOpacity <= OPACITY_DISCARD_THRESHOLD
  );

  // Resolve selected feature names to numeric indices.
  let featureIndices: number[] = [];
  if (hasFeatureSelection && Array.isArray(featureIndex)) {
    featureIndices = featureSelection
      .map(name => featureIndex.indexOf(name))
      .filter(i => i >= 0);
  }
  const hasResolvedIndices = featureIndices.length > 0;

  // The selected features with an index, in the same order as featureIndices.
  const resolvedFeatures = hasResolvedIndices && featureSelection
    ? featureSelection.filter(name => featureIndex?.includes(name))
    : [];

  // Resolve per-feature colors (in the same order as featureIndices).
  const resolvedFeatureColors = resolvedFeatures.map((name) => {
    const match = Array.isArray(featureColor)
      ? featureColor.find(fc => fc.name === name)?.color
      : null;
    return match || staticColor;
  });

  const resolvedFeatureOpacities = resolvedFeatures.map((name) => {
    const match = Array.isArray(featureColor)
      ? featureColor.find(fc => fc.name === name)
      : null;
    return opacity * (match?.opacity ?? 1.0);
  });

  // Points coloring cases:
  // (See `createPointLayer` in spatial-beta/Spatial.js for more background.)

  // Coloring cases:
  // - spatialLayerColor: one color for all points.
  //   consider all as selected when featureSelection is null.
  // - spatialLayerColor with featureSelection: one color for
  //   all selected points, default color for unselected points
  // - spatialLayerColor with featureSelection and
  //   featureFilterMode 'featureSelection': one color for selected points,
  //   do not show unselected points

  // - geneSelection: use colors from "featureColor".
  //   consider all as selected when featureSelection is null.
  // - geneSelection with featureSelection: use colors from
  //   "featureColor" (array of { name, color: [r, g, b] }) for
  //   selected features, default color for unselected points
  // - geneSelection with featureFilterMode 'featureSelection': use colors
  //   from "featureColor" for selected features,
  //   do not show unselected points

  // - randomByFeature: random color for each feature
  //   (deterministic based on feature index).
  //   consider all as selected when featureSelection is null.
  // - randomByFeature with preferFeatureColor: use colors from
  //   "featureColor" (array of { name, color: [r, g, b] }) where
  //   available, and random colors otherwise.
  // - randomByFeature with featureSelection: random color for
  //   selected features, default color for unselected points
  // - randomByFeature with featureSelection and
  //   featureFilterMode 'featureSelection': random color for
  //   selected features, do not show unselected points

  // - random: random color for each point
  //   (deterministic based on point index).
  //   consider all as selected when featureSelection is null.
  // - random with preferFeatureColor: use colors from "featureColor"
  //   (array of { name, color: [r, g, b] }) where available,
  //   and random colors otherwise.
  // - random with featureSelection: random color for selected points,
  //   default color for unselected points
  // - random with featureSelection and
  //   featureFilterMode 'featureSelection': random color for selected
  //   points, do not show unselected points

  // ---- spatialLayerColor ----
  if (obsColorEncoding === 'spatialLayerColor') {
    // Without featureIndexProp, the shader cannot tell which points are selected.
    if (!hasFeatureSelection || !hasResolvedIndices || !featureIndexProp) {
      return getSpatialLayerColorShader(staticColor, opacity, pointMarkerBorderWidth);
    }
    if (shouldDiscardUnselected) {
      return getSpatialLayerColorFilteredShader(
        staticColor, opacity, featureIndices, featureIndexProp, pointMarkerBorderWidth,
      );
    }
    return getSpatialLayerColorWithSelectionShader(
      staticColor, opacity, featureIndices, defaultColor, featureIndexProp, pointMarkerBorderWidth,
      unselectedOpacity,
    );
  }

  // ---- geneSelection ----
  if (obsColorEncoding === 'geneSelection' && !pointsAreSegmentationCentroids) {
    if (!featureIndexProp) {
      throw new Error('In order to use gene-based color encoding for Neuroglancer Points, options.featureIndexProp must be specified for the obsPoints.ng-annotations fileType in the Vitessce configuration.');
    }
    if (!hasFeatureSelection || !hasResolvedIndices) {
      return getGeneSelectionNoSelectionShader(staticColor, opacity, pointMarkerBorderWidth);
    }
    if (shouldDiscardUnselected) {
      return getGeneSelectionFilteredShader(
        featureIndices, resolvedFeatureColors, resolvedFeatureOpacities,
        staticColor, opacity, featureIndexProp, pointMarkerBorderWidth,
      );
    }
    return getGeneSelectionWithSelectionShader(
      featureIndices, resolvedFeatureOpacities, resolvedFeatureColors,
      staticColor, defaultColor, opacity, featureIndexProp, pointMarkerBorderWidth,
      unselectedOpacity,
    );
  }

  // ---- randomByFeature ----
  if (obsColorEncoding === 'randomByFeature') {
    if (!featureIndexProp) {
      throw new Error('In order to use gene-based color encoding for Neuroglancer Points, options.featureIndexProp must be specified for the obsPoints.ng-annotations fileType in the Vitessce configuration.');
    }
    if (!hasFeatureSelection || !hasResolvedIndices) {
      // All features are shown, so apply any per-feature opacity
      // values from featureColor (not only those of selected features).
      const featureNames = Array.isArray(featureIndex) ? featureIndex : [];
      const featuresWithOpacity = (Array.isArray(featureColor) ? featureColor : [])
        .flatMap(({ name, opacity: featureOpacity }) => (
          typeof featureOpacity === 'number' && featureNames.includes(name)
            ? [{ name, opacity: featureOpacity }]
            : []
        ));
      return getRandomByFeatureShader(
        opacity, featureIndexProp, pointMarkerBorderWidth,
        featuresWithOpacity.map(fc => featureNames.indexOf(fc.name)),
        featuresWithOpacity.map(fc => opacity * fc.opacity),
      );
    }
    if (shouldDiscardUnselected) {
      return getRandomByFeatureFilteredShader(
        featureIndices, resolvedFeatureOpacities, opacity, featureIndexProp,
        pointMarkerBorderWidth,
      );
    }
    return getRandomByFeatureWithSelectionShader(
      featureIndices, resolvedFeatureOpacities, defaultColor, opacity, featureIndexProp,
      pointMarkerBorderWidth, unselectedOpacity,
    );
  }

  // ---- random (per point) ----
  if (obsColorEncoding === 'random') {
    if (!pointIndexProp) {
      throw new Error('In order to use per-point color encoding for Neuroglancer Points, options.pointIndexProp must be specified for the obsPoints.ng-annotations fileType in the Vitessce configuration.');
    }
    // Without featureIndexProp, the shader cannot tell which points are selected.
    if (!hasFeatureSelection || !hasResolvedIndices || !featureIndexProp) {
      return getRandomPerPointShader(
        opacity,
        pointIndexProp,
        pointMarkerBorderWidth,
      );
    }
    if (shouldDiscardUnselected) {
      return getRandomPerPointFilteredShader(
        featureIndices, opacity, featureIndexProp, pointIndexProp, pointMarkerBorderWidth,
      );
    }
    return getRandomPerPointWithSelectionShader(
      featureIndices,
      defaultColor,
      opacity,
      featureIndexProp,
      pointIndexProp,
      pointMarkerBorderWidth,
      unselectedOpacity,
    );
  }

  // Quantitative color encoding for points when
  // pointsAreSegmentationCentroids is true (e.g., for segmentation centroids).
  if (obsColorEncoding === 'geneSelection' && pointsAreSegmentationCentroids) {
    if (!quantitativeColorProp) {
      console.warn(
        'In order to use quantitative colormap encoding for Neuroglancer Points, '
        + 'options.quantitativeColorProp must be specified for the '
        + 'obsPoints.ng-annotations fileType in the Vitessce configuration. '
        + 'Falling back to static color.',
      );
      return getSpatialLayerColorShader(staticColor, opacity, pointMarkerBorderWidth);
    }
    return getQuantitativeColormapShader(
      quantitativeColorProp,
      opacity,
      featureValueColormap,
      featureValueColormapRange,
      pointMarkerBorderWidth,
      quantitativeColorMax,
    );
  }

  if (obsColorEncoding === 'cellSetSelection') {
    // obsSetRules are resolved by the caller (see obsSetRulesFromCodes),
    // which maps the selected obsSets onto enum annotation properties.
    if (!Array.isArray(obsSetRules)) {
      // Fall back to static color until obs sets / annotation info load.
      return getSpatialLayerColorShader(staticColor, opacity, pointMarkerBorderWidth);
    }
    if (obsSetRules.length === 0 && shouldDiscardUnselected) {
      // Nothing selected (or nothing resolvable) — hide all points.
      return 'void main() { discard; }';
    }
    return getObsSetRulesShader(obsSetRules, {
      opacity,
      unselectedOpacity,
      defaultColor,
      shouldDiscardUnselected,
      borderWidth: pointMarkerBorderWidth,
    });
  }
  // Fallback: static color.
  return getSpatialLayerColorShader(staticColor, opacity, pointMarkerBorderWidth);
}

export function getPointsShader(layerCoordination: PointsShaderParams) {
  const { pointMarkerSize = DEFAULT_POINT_MARKER_SIZE } = layerCoordination;
  const shader = getPointsShaderInner(layerCoordination);
  // Append a setPointMarkerSize(...) call right after every
  // setPointMarkerBorderWidth(...) call, so every branch above picks up the
  // point size without each one needing its own pointSize parameter.
  // (A shader with no setPointMarkerBorderWidth call at all, renders nothing).
  return shader.replace(
    /setPointMarkerBorderWidth\([^)]*\);/g,
    match => `${match}\n            ${pointMarkerSizeGlsl(pointMarkerSize)}`,
  );
}
