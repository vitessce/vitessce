/* eslint-disable import/no-extraneous-dependencies */
import { ScatterplotLayer } from '@deck.gl/layers';
import type { ScatterplotLayerProps } from '@deck.gl/layers';
import type { DefaultProps } from '@deck.gl/core';
import { log } from '@vitessce/globals';

// The ScatterplotLayer fragment shader computes the distance from
// the fragment to the center of the circle using the Euclidean norm.
// For square spots, we instead use the Chebyshev (L-infinity) norm,
// so that the fragments with distance <= radius form a square
// with side length 2 * radius (and the stroke follows the square outline).
const DIST_TO_CENTER_ORIGINAL = 'float distToCenter = length(unitPosition) * outerRadiusPixels;';
const DIST_TO_CENTER_REPLACEMENT = `\
float distToCenter = (
    spot.isSquare > 0.5
    ? max(abs(unitPosition.x), abs(unitPosition.y))
    : length(unitPosition)
  ) * outerRadiusPixels;`;

const spotUniforms = {
  name: 'spot',
  fs: `\
layout(std140) uniform spotUniforms {
  float isSquare;
} spot;
`,
  uniformTypes: {
    isSquare: 'f32',
  },
};

type _SpotLayerProps = {
  spotShape?: 'circle' | 'square';
};
export type SpotLayerProps<DataT = unknown> = ScatterplotLayerProps<DataT> & _SpotLayerProps;

const defaultProps: DefaultProps<SpotLayerProps> = {
  spotShape: 'circle',
};

/**
 * A ScatterplotLayer which can render each point as
 * either a circle or a square, via the spotShape prop.
 * ExtraPropsT are the props of its extensions.
 */
export default class SpotLayer<DataT = unknown, ExtraPropsT extends object = object>
  extends ScatterplotLayer<DataT, Required<_SpotLayerProps> & ExtraPropsT> {
  static layerName = 'SpotLayer';

  static defaultProps = defaultProps;

  getShaders() {
    const shaders = super.getShaders();
    if (!shaders.fs.includes(DIST_TO_CENTER_ORIGINAL)) {
      log.warn('SpotLayer: unable to modify ScatterplotLayer fragment shader; spots will be rendered as circles.');
      return shaders;
    }
    return {
      ...shaders,
      modules: [...shaders.modules, spotUniforms],
      fs: shaders.fs.replace(DIST_TO_CENTER_ORIGINAL, DIST_TO_CENTER_REPLACEMENT),
    };
  }

  draw(opts: Parameters<ScatterplotLayer['draw']>[0]) {
    const { spotShape } = this.props;
    this.state.model?.shaderInputs.setProps({
      spot: { isSquare: spotShape === 'square' ? 1 : 0 },
    });
    super.draw(opts);
  }
}
