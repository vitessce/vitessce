import type { ShaderModule } from '@luma.gl/shadertools'; // eslint-disable-line import/no-extraneous-dependencies
import { colormaps, colormapFunc } from './glsl/index.js';

/**
 * No change to the vertex shader from the base BitmapLayer.
 * Reference: https://github.com/visgl/deck.gl/blob/8.2-release/modules/layers/src/bitmap-layer/bitmap-layer-vertex.js
 */
export const vertexShader = `\
#version 300 es
#define SHADER_NAME heatmap-bitmap-layer-vertex-shader

in vec2 texCoords;
in vec3 positions;
in vec3 positions64Low;

out vec2 vTexCoord;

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

/**
 * Fragment shader adapted to perform aggregation and
 * take color scale functions + sliders into account.
 * Reference: https://github.com/visgl/deck.gl/blob/8.2-release/modules/layers/src/bitmap-layer/bitmap-layer-fragment.js
 * Reference: https://github.com/hms-dbmi/viv/blob/06231ae02cac1ff57ba458c71e9bc59ed2fc4f8b/src/layers/XRLayer/xr-layer-fragment-colormap.webgl1.glsl
 */
export const fragmentShader = `\
#version 300 es
#define SHADER_NAME heatmap-bitmap-layer-fragment-shader

#ifdef GL_ES
precision highp float;
#endif

${colormaps}
${colormapFunc}

// The texture (r8unorm & Uint8Array).
uniform sampler2D uBitmapTexture;

// The texture coordinate, varying (interpolated between values set by the vertex shader).
in vec2 vTexCoord;

out vec4 fragColor;

vec2 offsetvTexcoord(vec2 coord) {
  float xTileToDataRatio = heatmap.textureSize.x / heatmap.origDataSize.y;
  float yTileToDataRatio = heatmap.textureSize.y / heatmap.origDataSize.x;
  vec2 vTexCoordOffset = vec2(
    (heatmap.tileIJ.y * xTileToDataRatio) + (coord.x * xTileToDataRatio),
    (heatmap.tileIJ.x * yTileToDataRatio) + ((1. - coord.y) * yTileToDataRatio)
  );
  return vTexCoordOffset;
}

vec2 dataCoordinateFromvTexCoordOffset(vec2 vTexCoordOffset) {
  
  // True pixel coordinate on scale of heatmap.origDataSize
  vec2 viewCoord = vec2(floor(vTexCoordOffset.x * heatmap.origDataSize.y), floor(vTexCoordOffset.y * heatmap.origDataSize.x));
  return viewCoord;
}

float getIndexFromViewCoord(vec2 viewCoord) {
  return viewCoord.y * heatmap.origDataSize.y + viewCoord.x;
}

vec2 transformDataCoordinate(float index) {
  float textureX = (floor( index / heatmap.reshapedDataSize.x )) / heatmap.reshapedDataSize.x;
  float textureY = (index - (floor( index / heatmap.reshapedDataSize.x ) * heatmap.reshapedDataSize.x)) / heatmap.reshapedDataSize.y;
  vec2 texturedCoord = vec2(textureY, textureX);
  return texturedCoord;
}

void main(void) {
  // Compute 1 pixel in texture coordinates
  vec2 onePixel = vec2(1.0, 1.0) / heatmap.textureSize;
  vec2 vTexCoordOffset = offsetvTexcoord(vTexCoord);
  vec2 viewCoordTransformed = dataCoordinateFromvTexCoordOffset(vTexCoordOffset);
  // Compute (x % aggSizeX, y % aggSizeY).
  // These values will be the number of values to the left / above the current position to consider.
  vec2 modAggSize = vec2(-1.0 * mod(viewCoordTransformed.x, heatmap.aggSize.x), -1.0 * mod(viewCoordTransformed.y, heatmap.aggSize.y));
  // Take the sum of values along each axis.
  float intensitySum = 0.0;
  vec2 offsetPixels = vec2(0.0, 0.0);
  for(int i = 0; i < 16; i++) {
    // Check to break outer loop early.
    // Uniforms cannot be used as conditions in GLSL for loops.
    if(float(i) >= heatmap.aggSize.y) {
      // Done in the y direction.
      break;
    }

    offsetPixels = vec2(offsetPixels.x, (modAggSize.y + float(i)));

    for(int j = 0; j < 16; j++) {
      // Check to break inner loop early.
      // Uniforms cannot be used as conditions in GLSL for loops.
      if(float(j) >= heatmap.aggSize.x) {
        // Done in the x direction.
        break;
      }
      offsetPixels = vec2((modAggSize.x + float(j)), offsetPixels.y);
      float indexFull = getIndexFromViewCoord(viewCoordTransformed + offsetPixels);
      float index = indexFull - (floor(indexFull / (heatmap.reshapedDataSize.x * heatmap.reshapedDataSize.y)) * (heatmap.reshapedDataSize.x * heatmap.reshapedDataSize.y));
      vec2 vTexCoordTransformed = transformDataCoordinate(index);
      intensitySum += texture(uBitmapTexture, vTexCoordTransformed).r;
    }
  }
  
  // Compute the mean value.
  float intensityMean = intensitySum / (heatmap.aggSize.x * heatmap.aggSize.y);
  // Re-scale using the color scale slider values.
  float scaledIntensityMean = (intensityMean - heatmap.colorScaleRange[0]) / max(0.005, (heatmap.colorScaleRange[1] - heatmap.colorScaleRange[0]));

  fragColor = colormapFunc(clamp(scaledIntensityMean, 0.0, 1.0), heatmap.colormapIndex);
  fragColor.a *= layer.opacity;

  geometry.uv = vTexCoord;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

export const paddedHeatmapModule: ShaderModule = {
  name: 'heatmap',
  fs: `\
layout(std140) uniform heatmapUniforms {
  // height x width of the data matrix (i.e x and y are flipped compared to the graphics convention)
  vec2 origDataSize;
  vec2 reshapedDataSize;
  vec2 tileIJ;
  // What are the dimensions of the texture (width, height)?
  vec2 textureSize;
  // How many consecutive pixels should be aggregated together along each axis?
  vec2 aggSize;
  // What are the values of the color scale sliders?
  vec2 colorScaleRange;
  // Index into GLSL_COLORMAPS.
  highp int colormapIndex;
} heatmap;
`,
  uniformTypes: {
    origDataSize: 'vec2<f32>',
    reshapedDataSize: 'vec2<f32>',
    tileIJ: 'vec2<f32>',
    textureSize: 'vec2<f32>',
    aggSize: 'vec2<f32>',
    colorScaleRange: 'vec2<f32>',
    colormapIndex: 'i32',
  },
};
