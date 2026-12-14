import type { ShaderModule } from '@luma.gl/shadertools'; // eslint-disable-line import/no-extraneous-dependencies
import { colormaps, colormapFunc } from './glsl/index.js';

// Number of channel textures in the fragment shader.
export const NUM_CHANNELS = 7;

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

// Note: can have a maximum of 16 textures in most browsers
// Reference: https://webglreport.com/

// Data (mask) texture
uniform sampler2D channel0;
uniform sampler2D channel1;
uniform sampler2D channel2;
uniform sampler2D channel3;
uniform sampler2D channel4;
uniform sampler2D channel5;
uniform sampler2D channel6;

// Use one valueTex for all channels, using an offset mechanism.
uniform sampler2D valueTex;

// Textures for set colors, using the same offset mechanism.
uniform sampler2D colorTex;

in vec2 vTexCoord;

out vec4 fragColor;

vec3 sampleAndGetData(sampler2D dataTex, vec2 coord, float isFilled, float strokeWidth, float isOn) {
  float sampledData = texture(dataTex, coord).r;
  float clampedSampledData = max(0., min(sampledData, 1.));

  bool isEdge = true;

  if(isFilled < 0.5) {
    vec2 uTextureSize = vec2(2048.0, 2048.0);
    vec2 onePixel = vec2(1.0, 1.0) / uTextureSize;

    // Vary the edgeSize based on user-defined stroke width.
    float edgeSize = 150.0 * strokeWidth * bitmask.scaleFactor;

    float pixN = texture(dataTex, coord + vec2(0.0, onePixel.y * edgeSize)).r;
    float pixS = texture(dataTex, coord - vec2(0.0, onePixel.y * edgeSize)).r;
    float pixW = texture(dataTex, coord + vec2(onePixel.x * edgeSize, 0.0)).r;
    float pixE = texture(dataTex, coord - vec2(onePixel.x * edgeSize, 0.0)).r;

    float pixNW = texture(dataTex, coord + vec2(onePixel.y * edgeSize, onePixel.y * edgeSize)).r;
    float pixNE = texture(dataTex, coord + vec2(-1.0 * onePixel.x * edgeSize, onePixel.y * edgeSize)).r;
    float pixSW = texture(dataTex, coord - vec2(onePixel.x * edgeSize, onePixel.y * edgeSize)).r;
    float pixSE = texture(dataTex, coord - vec2(-1.0 * onePixel.x * edgeSize, onePixel.y * edgeSize)).r;

    isEdge = (pixN != sampledData || pixS != sampledData || pixW != sampledData || pixE != sampledData || pixNW != sampledData || pixNE != sampledData || pixSW != sampledData || pixSE != sampledData);
  }
  // Return a tuple of (sampledData, isEdge)
  return vec3(clampedSampledData * isOn, sampledData, float(isEdge));
}

vec4 dataToColor(vec3 sampledDataAndIsEdge, float isStaticColorMode, vec3 channelColor, float channelOpacity, float valueOffset, int colormapFuncIndex, float rangeStart, float rangeEnd, float isSetColorMode, float setColorOffset) {
  float clampedSampledDataAndIsOn = sampledDataAndIsEdge.x;
  float sampledData = sampledDataAndIsEdge.y;
  float isEdge = sampledDataAndIsEdge.z;
  

  vec4 hoveredColor = float(sampledData == bitmask.hovered && sampledData > 0. && bitmask.hovered > 0.) * vec4(0., 0., 1., 1.);
  
  // Colors are laid out corresponding to ids in row-major order in the texture.  So if width of the texture is 10, and you want ID 25,
  // you need coordinate (1, 4) (i.e 2 rows down, and 5 columns over indexed from 0 for a total of 25 units covered in row major order).
  float offsetSampledData = sampledData + valueOffset - 1.0;
  vec2 colorTexCoord = vec2(mod(offsetSampledData, bitmask.multiFeatureTexSize) / bitmask.multiFeatureTexSize, floor(offsetSampledData / bitmask.multiFeatureTexSize) / (bitmask.valueTexHeight - 1.));

  // Get expression value
  float expressionValue = texture(valueTex, colorTexCoord).r / 255.;
  float scaledExpressionValue = (expressionValue - rangeStart) / max(0.005, (rangeEnd - rangeStart));

  // Get set color index value
  vec2 setIndicesTexCoord = vec2(mod(offsetSampledData, bitmask.multiFeatureTexSize) / bitmask.multiFeatureTexSize, floor(offsetSampledData / bitmask.multiFeatureTexSize) / (bitmask.valueTexHeight - 1.));
  float setColorIndex = texture(valueTex, setIndicesTexCoord).r;

  // Initialize to the default "null" color.
  vec3 setColor = vec3(200. / 255., 200. / 255., 200. / 255.);
  if(setColorIndex != 0.) {
    // Subtract one from setColorIndex because we have already checked for the "null" value.
    setColorIndex = setColorIndex - 1.;

    float setColorOffsetR = (setColorIndex + setColorOffset) * 3.0 + 0.0;
    vec2 setColorTexCoordR = vec2(mod(setColorOffsetR, bitmask.multiFeatureTexSize) / bitmask.multiFeatureTexSize, floor(setColorOffsetR / bitmask.multiFeatureTexSize) / (bitmask.colorTexHeight - 1.));
    float setColorR = texture(colorTex, setColorTexCoordR).r / 255.;

    float setColorOffsetG = (setColorIndex + setColorOffset) * 3.0 + 1.0;
    vec2 setColorTexCoordG = vec2(mod(setColorOffsetG, bitmask.multiFeatureTexSize) / bitmask.multiFeatureTexSize, floor(setColorOffsetG / bitmask.multiFeatureTexSize) / (bitmask.colorTexHeight - 1.));
    float setColorG = texture(colorTex, setColorTexCoordG).r / 255.;

    float setColorOffsetB = (setColorIndex + setColorOffset) * 3.0 + 2.0;
    vec2 setColorTexCoordB = vec2(mod(setColorOffsetB, bitmask.multiFeatureTexSize) / bitmask.multiFeatureTexSize, floor(setColorOffsetB / bitmask.multiFeatureTexSize) / (bitmask.colorTexHeight - 1.));
    float setColorB = texture(colorTex, setColorTexCoordB).r / 255.;

    setColor = vec3(setColorR, setColorG, setColorB);
  }

  
  vec4 sampledColor = (1. - (isStaticColorMode + isSetColorMode)) * vec4(colormapFunc(clamp(scaledExpressionValue, 0.0, 1.0), colormapFuncIndex).rgb, channelOpacity) + isStaticColorMode * vec4(channelColor.rgb, channelOpacity) + isSetColorMode * vec4(setColor, channelOpacity);
  // Only return a color if the data is non-zero.
  
  return clampedSampledDataAndIsOn * isEdge * sampledColor;
}

void main() {

  // Get the color and alpha value for each channel.
  vec3 dat0 = sampleAndGetData(channel0, vTexCoord, bitmask.channelsFilled[0], bitmask.channelStrokeWidths[0], bitmask.channelsVisible[0]);
  vec3 dat1 = sampleAndGetData(channel1, vTexCoord, bitmask.channelsFilled[1], bitmask.channelStrokeWidths[1], bitmask.channelsVisible[1]);
  vec3 dat2 = sampleAndGetData(channel2, vTexCoord, bitmask.channelsFilled[2], bitmask.channelStrokeWidths[2], bitmask.channelsVisible[2]);
  vec3 dat3 = sampleAndGetData(channel3, vTexCoord, bitmask.channelsFilled[3], bitmask.channelStrokeWidths[3], bitmask.channelsVisible[3]);
  vec3 dat4 = sampleAndGetData(channel4, vTexCoord, bitmask.channelsFilled[4], bitmask.channelStrokeWidths[4], bitmask.channelsVisible[4]);
  vec3 dat5 = sampleAndGetData(channel5, vTexCoord, bitmask.channelsFilled[5], bitmask.channelStrokeWidths[5], bitmask.channelsVisible[5]);
  vec3 dat6 = sampleAndGetData(channel6, vTexCoord, bitmask.channelsFilled[6], bitmask.channelStrokeWidths[6], bitmask.channelsVisible[6]);

  vec4 val0 = dataToColor(dat0, bitmask.channelIsStaticColorMode[0], bitmask.channelColors[0], bitmask.channelOpacities[0], bitmask.valueTexOffsets[0], bitmask.channelColormapFuncIndices[0], bitmask.channelColormapRangeStarts[0], bitmask.channelColormapRangeEnds[0], bitmask.channelIsSetColorMode[0], bitmask.colorTexOffsets[0]);
  vec4 val1 = dataToColor(dat1, bitmask.channelIsStaticColorMode[1], bitmask.channelColors[1], bitmask.channelOpacities[1], bitmask.valueTexOffsets[1], bitmask.channelColormapFuncIndices[1], bitmask.channelColormapRangeStarts[1], bitmask.channelColormapRangeEnds[1], bitmask.channelIsSetColorMode[1], bitmask.colorTexOffsets[1]);
  vec4 val2 = dataToColor(dat2, bitmask.channelIsStaticColorMode[2], bitmask.channelColors[2], bitmask.channelOpacities[2], bitmask.valueTexOffsets[2], bitmask.channelColormapFuncIndices[2], bitmask.channelColormapRangeStarts[2], bitmask.channelColormapRangeEnds[2], bitmask.channelIsSetColorMode[2], bitmask.colorTexOffsets[2]);
  vec4 val3 = dataToColor(dat3, bitmask.channelIsStaticColorMode[3], bitmask.channelColors[3], bitmask.channelOpacities[3], bitmask.valueTexOffsets[3], bitmask.channelColormapFuncIndices[3], bitmask.channelColormapRangeStarts[3], bitmask.channelColormapRangeEnds[3], bitmask.channelIsSetColorMode[3], bitmask.colorTexOffsets[3]);
  vec4 val4 = dataToColor(dat4, bitmask.channelIsStaticColorMode[4], bitmask.channelColors[4], bitmask.channelOpacities[4], bitmask.valueTexOffsets[4], bitmask.channelColormapFuncIndices[4], bitmask.channelColormapRangeStarts[4], bitmask.channelColormapRangeEnds[4], bitmask.channelIsSetColorMode[4], bitmask.colorTexOffsets[4]);
  vec4 val5 = dataToColor(dat5, bitmask.channelIsStaticColorMode[5], bitmask.channelColors[5], bitmask.channelOpacities[5], bitmask.valueTexOffsets[5], bitmask.channelColormapFuncIndices[5], bitmask.channelColormapRangeStarts[5], bitmask.channelColormapRangeEnds[5], bitmask.channelIsSetColorMode[5], bitmask.colorTexOffsets[5]);
  vec4 val6 = dataToColor(dat6, bitmask.channelIsStaticColorMode[6], bitmask.channelColors[6], bitmask.channelOpacities[6], bitmask.valueTexOffsets[6], bitmask.channelColormapFuncIndices[6], bitmask.channelColormapRangeStarts[6], bitmask.channelColormapRangeEnds[6], bitmask.channelIsSetColorMode[6], bitmask.colorTexOffsets[6]);

  // If all of the channels are "empty", then discard this pixel so that it is not considered during picking.
  float emptyDat = 0.;
  if(dat0.x == emptyDat && dat1.x == emptyDat && dat2.x == emptyDat && dat3.x == emptyDat && dat4.x == emptyDat && dat5.x == emptyDat && dat6.x == emptyDat) {
    discard;
  }
  
  // If the next channel color and the currently stored color (fragColor) are identical,
  // or the next channel color is transparent black,
  // just use the currently stored color. Repeat this for all channels.

  // Mix colors where necessary, using the alpha value of the next channel as the weight.
  // Use the maximum alpha value as the resulting alpha value.
  fragColor = val0;
  fragColor = (val1 == fragColor || val1 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val1, val1.a).rgb, max(fragColor.a, val1.a));
  fragColor = (val2 == fragColor || val2 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val2, val2.a).rgb, max(fragColor.a, val2.a));
  fragColor = (val3 == fragColor || val3 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val3, val3.a).rgb, max(fragColor.a, val3.a));
  fragColor = (val4 == fragColor || val4 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val4, val4.a).rgb, max(fragColor.a, val4.a));
  fragColor = (val5 == fragColor || val5 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val5, val5.a).rgb, max(fragColor.a, val5.a));
  fragColor = (val6 == fragColor || val6 == vec4(0.)) ? fragColor : vec4(mix(fragColor, val6, val6.a).rgb, max(fragColor.a, val6.a));

  

  // TODO: multiply the resulting channel-level opacity value by the layer-level opacity value.

  geometry.uv = vTexCoord;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

export const bitmaskModule: ShaderModule = {
  name: 'bitmask',
  fs: `\
layout(std140) uniform bitmaskUniforms {
  float hovered;
  float multiFeatureTexSize;
  float valueTexHeight;
  float colorTexHeight;
  // Info for edge-only mode
  float scaleFactor;
  // Channel-specific properties
  float channelsVisible[${NUM_CHANNELS}];
  float channelOpacities[${NUM_CHANNELS}];
  float channelIsStaticColorMode[${NUM_CHANNELS}];
  float channelIsSetColorMode[${NUM_CHANNELS}];
  highp int channelColormapFuncIndices[${NUM_CHANNELS}];
  float channelColormapRangeStarts[${NUM_CHANNELS}];
  float channelColormapRangeEnds[${NUM_CHANNELS}];
  // Offsets into valueTex and colorTex.
  float valueTexOffsets[${NUM_CHANNELS}];
  float colorTexOffsets[${NUM_CHANNELS}];
  // Static colors
  vec3 channelColors[${NUM_CHANNELS}];
  // Info for edge-only mode
  float channelsFilled[${NUM_CHANNELS}];
  float channelStrokeWidths[${NUM_CHANNELS}];
} bitmask;
`,
  uniformTypes: {
    hovered: 'f32',
    multiFeatureTexSize: 'f32',
    valueTexHeight: 'f32',
    colorTexHeight: 'f32',
    scaleFactor: 'f32',
    channelsVisible: ['f32', NUM_CHANNELS],
    channelOpacities: ['f32', NUM_CHANNELS],
    channelIsStaticColorMode: ['f32', NUM_CHANNELS],
    channelIsSetColorMode: ['f32', NUM_CHANNELS],
    channelColormapFuncIndices: ['i32', NUM_CHANNELS],
    channelColormapRangeStarts: ['f32', NUM_CHANNELS],
    channelColormapRangeEnds: ['f32', NUM_CHANNELS],
    valueTexOffsets: ['f32', NUM_CHANNELS],
    colorTexOffsets: ['f32', NUM_CHANNELS],
    channelColors: ['vec3<f32>', NUM_CHANNELS],
    channelsFilled: ['f32', NUM_CHANNELS],
    channelStrokeWidths: ['f32', NUM_CHANNELS],
  },
};
