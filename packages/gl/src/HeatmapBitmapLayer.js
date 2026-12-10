/* eslint-disable import/no-extraneous-dependencies */
import { Layer, project32, picking } from '@deck.gl/core';
import { BitmapLayer } from '@deck.gl/layers';
import { Texture } from '@luma.gl/core';
import { PIXELATED_TEXTURE_PARAMETERS, TILE_SIZE } from './heatmap-constants.js';
import { GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from './constants.js';
import { vertexShader, fragmentShader, heatmapModule } from './heatmap-bitmap-layer-shaders.js';

const defaultProps = {
  image: { type: 'object', value: null, async: true },
  colormap: { type: 'string', value: GLSL_COLORMAP_DEFAULT, compare: true },
  bounds: { type: 'array', value: [1, 0, 0, 1], compare: true },
  aggSizeX: { type: 'number', value: 8.0, compare: true },
  aggSizeY: { type: 'number', value: 8.0, compare: true },
  colorScaleLo: { type: 'number', value: 0.0, compare: true },
  colorScaleHi: { type: 'number', value: 1.0, compare: true },
};

/**
 * Create a single-channel texture for heatmap data,
 * unless the image is already a texture.
 * @param {object} layer The layer, used for its device.
 * @param {Uint8Array|Texture} image The data.
 * @param {number} size The texture width and height.
 * @returns {{ texture: Texture, isOwned: boolean }|null} The texture,
 * and whether the layer created it (and is responsible for destroying it).
 */
function getHeatmapTexture(layer, image, size) {
  if (image instanceof Texture) {
    return { texture: image, isOwned: false };
  }
  if (!image) {
    return null;
  }
  return {
    texture: layer.context.device.createTexture({
      data: image,
      sampler: PIXELATED_TEXTURE_PARAMETERS,
      format: 'r8unorm',
      width: size,
      height: size,
    }),
    isOwned: true,
  };
}

/**
 * A BitmapLayer that performs aggregation in the fragment shader,
 * and renders its texture from a Uint8Array rather than an ImageData.
 */
export default class HeatmapBitmapLayer extends BitmapLayer {
  /**
   * Need to override to provide custom shaders.
   * Skip BitmapLayer.getShaders, which would add its own shaders and modules.
   */
  getShaders() {
    return Layer.prototype.getShaders.call(this, {
      vs: vertexShader,
      fs: fragmentShader,
      modules: [project32, picking, heatmapModule],
    });
  }

  updateState(args) {
    super.updateState(args);
    const { props, oldProps } = args;
    if (props.image !== oldProps.image) {
      this.loadTexture(props.image);
    }
  }

  finalizeState(context) {
    super.finalizeState(context);
    this.loadTexture(null);
  }

  /**
   * Need to override to provide additional uniform values.
   * Simplified by removing video-related code.
   * Reference: https://github.com/visgl/deck.gl/blob/v9.4.2/modules/layers/src/bitmap-layer/bitmap-layer.ts
   */
  draw() {
    const { heatmapTexture, model } = this.state;
    const {
      aggSizeX, aggSizeY, colorScaleLo, colorScaleHi, colormap,
    } = this.props;

    // Render the image
    if (heatmapTexture && model) {
      model.shaderInputs.setProps({
        heatmap: {
          uBitmapTexture: heatmapTexture.texture,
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
    return TILE_SIZE;
  }

  /**
   * @param {Uint8Array|Texture|null} image
   */
  loadTexture(image) {
    const { heatmapTexture } = this.state;
    if (heatmapTexture?.isOwned) {
      heatmapTexture.texture.destroy();
    }
    this.setState({ heatmapTexture: getHeatmapTexture(this, image, this.getTextureSize()) });
  }
}
HeatmapBitmapLayer.layerName = 'HeatmapBitmapLayer';
HeatmapBitmapLayer.defaultProps = defaultProps;
