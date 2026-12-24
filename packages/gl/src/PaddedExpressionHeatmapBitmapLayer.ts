/* eslint-disable import/no-extraneous-dependencies */
import { Layer, project32, picking } from '@deck.gl/core';
import { TILE_SIZE, DATA_TEXTURE_SIZE } from './heatmap-constants.js';
import { GLSL_COLORMAPS } from './constants.js';
import HeatmapBitmapLayer from './HeatmapBitmapLayer.js';
import { vertexShader, fragmentShader, paddedHeatmapModule } from './padded-expression-heatmap-bitmap-layer-shaders.js';

/**
 * A HeatmapBitmapLayer whose image is the full (padded) expression matrix,
 * shared by every tile, rather than a per-tile image.
 */
type PaddedExpressionHeatmapBitmapLayerProps = {
  // The [width, height] of the expression matrix before padding.
  origDataSize: [number, number];
  tileI: number;
  tileJ: number;
};

export default class PaddedExpressionHeatmapBitmapLayer
  extends HeatmapBitmapLayer<PaddedExpressionHeatmapBitmapLayerProps> {
  static layerName = 'PaddedExpressionHeatmapBitmapLayer';

  getShaders() {
    return Layer.prototype.getShaders.call(this, {
      vs: vertexShader,
      fs: fragmentShader,
      modules: [project32, picking, paddedHeatmapModule],
    });
  }

  draw() {
    const { heatmapTexture, model } = this.state;
    const {
      aggSizeX,
      aggSizeY,
      colorScaleLo,
      colorScaleHi,
      colormap,
      origDataSize,
      tileI,
      tileJ,
    } = this.props;
    // Render the image
    if (heatmapTexture && model) {
      model.shaderInputs.setProps({
        heatmap: {
          uBitmapTexture: heatmapTexture.texture,
          origDataSize,
          reshapedDataSize: [DATA_TEXTURE_SIZE, DATA_TEXTURE_SIZE],
          tileIJ: [tileI, tileJ],
          textureSize: [TILE_SIZE, TILE_SIZE],
          aggSize: [aggSizeX, aggSizeY],
          colorScaleRange: [colorScaleLo, colorScaleHi],
          colormapIndex: GLSL_COLORMAPS.indexOf(colormap),
        },
      });
      model.draw(this.context.renderPass);
    }
  }

  // eslint-disable-next-line class-methods-use-this
  getTextureSize() {
    return DATA_TEXTURE_SIZE;
  }
}
