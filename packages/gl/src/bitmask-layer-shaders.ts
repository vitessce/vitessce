import type { ShaderModule } from '@luma.gl/shadertools'; // eslint-disable-line import/no-extraneous-dependencies
import { colormaps, colormapFunc } from './glsl/index.js';

// Number of channel textures in the fragment shader.
export const NUM_CHANNELS = 6;

export const vs = `\
#version 300 es
#define SHADER_NAME bitmask-layer-vertex-shader

in vec2 texCoords;
in vec3 positions;
in vec3 positions64Low;

out vec2 vTexCoord;

// Non-instanced layer, so use a constant picking color (as in BitmapLayer).
const vec3 pickingColor = vec3(1.0, 0.0, 0.0);

void main(void) {
  geometry.worldPosition = positions;
  geometry.uv = texCoords;
  geometry.pickingColor = pickingColor;
  gl_Position = project_position_to_clipspace(positions, positions64Low, vec3(0.0), geometry.position);
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vTexCoord = texCoords;
  vec4 color = vec4(0.0);
  DECKGL_FILTER_COLOR(color, geometry);
}
`;

export const fs = `\
#version 300 es
#define SHADER_NAME bitmask-layer-fragment-shader
precision highp float;

${colormaps}
${colormapFunc}

// Data (mask) texture
uniform sampler2D channel0;
uniform sampler2D channel1;
uniform sampler2D channel2;
uniform sampler2D channel3;
uniform sampler2D channel4;
uniform sampler2D channel5;

// Color texture
uniform sampler2D colorTex;

// Expression mapping
uniform sampler2D expressionTex;

in vec2 vTexCoord;

out vec4 fragColor;

vec4 sampleAndGetColor(sampler2D dataTex, vec2 coord, float isOn){
  float sampledData = texture(dataTex, coord).r;
  float hovered = bitmask.hovered;
  vec4 hoveredColor = float(sampledData == hovered && sampledData > 0. && hovered > 0.) * vec4(0., 0., 1., 1.);
  // Colors are laid out corresponding to ids in row-major order in the texture.  So if width of the texture is 10, and you want ID 25,
  // you need coordinate (1, 4) (i.e 2 rows down, and 5 columns over indexed from 0 for a total of 25 units covered in row major order).
  float colorTexWidth = bitmask.colorTexWidth;
  vec2 colorTexCoord = vec2(mod(sampledData, colorTexWidth) / colorTexWidth, floor(sampledData / colorTexWidth) / (bitmask.colorTexHeight - 1.));
  float expressionValue = texture(expressionTex, colorTexCoord).r / 255.;
  vec2 range = bitmask.colorScaleRange;
  float scaledExpressionValue = (expressionValue - range[0]) / max(0.005, (range[1] - range[0]));
  float isExpressionMode = bitmask.isExpressionMode;
  vec4 sampledColor = isExpressionMode * colormapFunc(clamp(scaledExpressionValue, 0.0, 1.0), bitmask.colormapIndex) +  (1. - isExpressionMode) * vec4(texture(colorTex, colorTexCoord).rgb, 1.);
  // Only return a color if the data is non-zero.
  return max(0., min(sampledData, 1.)) * isOn * (sampledColor + hoveredColor);
}

void main() {

  fragColor = sampleAndGetColor(channel0, vTexCoord, bitmask.channelsVisible[0]);

  // If the sampled color and the currently stored color (fragColor) are identical, don't blend and use the sampled color,
  // otherwise just use the currently stored color.  Repeat this for all channels.
  vec4 sampledColor = sampleAndGetColor(channel1, vTexCoord, bitmask.channelsVisible[1]);
  fragColor = (sampledColor == fragColor || sampledColor == vec4(0.)) ? fragColor : sampledColor;
  sampledColor = sampleAndGetColor(channel2, vTexCoord, bitmask.channelsVisible[2]);
  fragColor = (sampledColor == fragColor || sampledColor == vec4(0.)) ? fragColor : sampledColor;
  sampledColor = sampleAndGetColor(channel3, vTexCoord, bitmask.channelsVisible[3]);
  fragColor = (sampledColor == fragColor || sampledColor == vec4(0.)) ? fragColor : sampledColor;
  sampledColor = sampleAndGetColor(channel4, vTexCoord, bitmask.channelsVisible[4]);
  fragColor = (sampledColor == fragColor || sampledColor == vec4(0.)) ? fragColor : sampledColor;
  sampledColor = sampleAndGetColor(channel5, vTexCoord, bitmask.channelsVisible[5]);
  fragColor = (sampledColor == fragColor || sampledColor == vec4(0.)) ? fragColor : sampledColor;
  // Apply the opacity if there is pixel data, and if the pixel data is empty i.e no segmentation, use 0 opacity.
  fragColor = vec4(fragColor.rgb, (fragColor.rgb == vec3(0., 0., 0.)) ? 0.0 : layer.opacity);

  geometry.uv = vTexCoord;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

export const bitmaskModule: ShaderModule = {
  name: 'bitmask',
  fs: `\
layout(std140) uniform bitmaskUniforms {
  float colorTexHeight;
  float colorTexWidth;
  float hovered;
  float channelsVisible[${NUM_CHANNELS}];
  vec2 colorScaleRange;
  float isExpressionMode;
  highp int colormapIndex;
} bitmask;
`,
  uniformTypes: {
    colorTexHeight: 'f32',
    colorTexWidth: 'f32',
    hovered: 'f32',
    channelsVisible: ['f32', NUM_CHANNELS],
    colorScaleRange: 'vec2<f32>',
    isExpressionMode: 'f32',
    colormapIndex: 'i32',
  },
};
