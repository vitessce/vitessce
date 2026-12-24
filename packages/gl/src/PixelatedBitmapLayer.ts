/* eslint-disable import/no-extraneous-dependencies */
import { BitmapLayer } from '@deck.gl/layers';
import type { BitmapLayerProps } from '@deck.gl/layers';
import { CompositeLayer } from '@deck.gl/core';
import type { DefaultProps, Layer } from '@deck.gl/core';
import { PIXELATED_TEXTURE_PARAMETERS } from './heatmap-constants.js';

// These are the same defaultProps as for BitmapLayer.
const defaultProps: DefaultProps<BitmapLayerProps> = {
  ...BitmapLayer.defaultProps,
  image: { type: 'object', value: null, async: true },
  bounds: { type: 'array', value: [1, 0, 0, 1], compare: true },
  desaturate: {
    type: 'number', min: 0, max: 1, value: 0,
  },
  transparentColor: { type: 'color', value: [0, 0, 0, 0] },
  tintColor: { type: 'color', value: [255, 255, 255] },
};

export default class PixelatedBitmapLayer extends CompositeLayer<Required<BitmapLayerProps>> {
  static layerName = 'PixelatedBitmapLayer';

  static defaultProps = defaultProps;

  renderLayers(): Layer {
    const { image } = this.props;
    return new BitmapLayer(this.props, {
      id: `${this.props.id}-wrapped`,
      image,
      textureParameters: PIXELATED_TEXTURE_PARAMETERS,
    });
  }
}
