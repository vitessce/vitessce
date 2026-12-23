import type { ShaderModule } from '@luma.gl/shadertools'; // eslint-disable-line import/no-extraneous-dependencies
import { colormaps, colormapFunc } from '../glsl/index.js';

/**
 *
 * Reference: https://github.com/visgl/deck.gl/blob/8.4-release/modules/layers/src/scatterplot-layer/scatterplot-layer-vertex.glsl.js
 * Reference: https://observablehq.com/@rreusser/selecting-the-right-opacity-for-2d-point-clouds
 * Reference: https://github.com/flekschas/regl-scatterplot/blob/5e3b03e/src/point.vs
 */
const vs = `
layout(std140) uniform scaledExpressionUniforms {
  vec2 colorScaleRange;
  float isExpressionMode;
  highp int colormapIndex;
} scaledExpression;

${colormaps}
${colormapFunc}

// Custom attributes for Vitessce:
in float expressionValue;
`;

const inject = {
  'vs:DECKGL_FILTER_COLOR': `
    if (scaledExpression.isExpressionMode > 0.5) {
      float normalizedExpressionValue = expressionValue / 255.0;
      vec2 range = scaledExpression.colorScaleRange;
      float scaledExpressionValue = (normalizedExpressionValue - range[0]) / max(0.005, (range[1] - range[0]));
      color.rgb = colormapFunc(clamp(scaledExpressionValue, 0.0, 1.0), scaledExpression.colormapIndex).rgb;
    }
  `,
};

const module: ShaderModule = {
  name: 'scaledExpression',
  vs,
  inject,
  uniformTypes: {
    colorScaleRange: 'vec2<f32>',
    isExpressionMode: 'f32',
    colormapIndex: 'i32',
  },
};

export default module;
