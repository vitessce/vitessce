/* eslint-disable import/no-extraneous-dependencies */
import { Layer, project32, picking } from '@deck.gl/core';
import type { DefaultProps, LayerContext, UpdateParameters } from '@deck.gl/core';
import { BitmapLayer } from '@deck.gl/layers';
import type { BitmapLayerProps } from '@deck.gl/layers';
import { Texture } from '@luma.gl/core';
import { PIXELATED_TEXTURE_PARAMETERS, TILE_SIZE } from './heatmap-constants.js';
import { GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from './constants.js';
import { vertexShader, fragmentShader, heatmapModule } from './heatmap-bitmap-layer-shaders.js';

type HeatmapImage = Uint8Array | Texture;

type _HeatmapBitmapLayerProps = {
  image?: HeatmapImage | null;
  colormap?: string;
  aggSizeX?: number;
  aggSizeY?: number;
  colorScaleLo?: number;
  colorScaleHi?: number;
};
export type HeatmapBitmapLayerProps = Omit<BitmapLayerProps, 'image'> & _HeatmapBitmapLayerProps;

type HeatmapTexture = { texture: Texture; isOwned: boolean };

// Typed with the BitmapLayer image prop, which the static defaultProps must match.
// The image is an object rather than an image prop, so that deck.gl does not
// convert it to a texture.
const defaultProps: DefaultProps<BitmapLayerProps & Omit<_HeatmapBitmapLayerProps, 'image'>> = {
  image: { type: 'object', value: null, async: true },
  colormap: GLSL_COLORMAP_DEFAULT,
  bounds: { type: 'array', value: [1, 0, 0, 1], compare: true },
  aggSizeX: { type: 'number', value: 8.0 },
  aggSizeY: { type: 'number', value: 8.0 },
  colorScaleLo: { type: 'number', value: 0.0 },
  colorScaleHi: { type: 'number', value: 1.0 },
};

/**
 * Create a single-channel texture for heatmap data,
 * unless the image is already a texture.
 * @param layer The layer, used for its device.
 * @param image The data.
 * @param size The texture width and height.
 * @returns The texture,
 * and whether the layer created it (and is responsible for destroying it).
 */
function getHeatmapTexture(
  layer: Layer, image: HeatmapImage | null, size: number,
): HeatmapTexture | null {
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
export default class HeatmapBitmapLayer<ExtraPropsT extends object = object>
  extends BitmapLayer<ExtraPropsT & Required<_HeatmapBitmapLayerProps>> {
  static layerName = 'HeatmapBitmapLayer';

  static defaultProps = defaultProps;

  declare state: BitmapLayer['state'] & { heatmapTexture?: HeatmapTexture | null };

  // The image is a heatmap image, which the BitmapLayer image prop type does not include.
  constructor(...propObjects: Partial<ExtraPropsT & HeatmapBitmapLayerProps>[]) {
    super(...propObjects as ConstructorParameters<typeof BitmapLayer<
      ExtraPropsT & Required<_HeatmapBitmapLayerProps>
    >>);
  }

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

  updateState(args: UpdateParameters<this>) {
    super.updateState(args);
    const { props, oldProps } = args;
    if (props.image !== oldProps.image) {
      this.loadTexture(props.image);
    }
  }

  finalizeState(context: LayerContext) {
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

  loadTexture(image: HeatmapImage | null) {
    const { heatmapTexture } = this.state;
    if (heatmapTexture?.isOwned) {
      heatmapTexture.texture.destroy();
    }
    this.setState({ heatmapTexture: getHeatmapTexture(this, image, this.getTextureSize()) });
  }
}
