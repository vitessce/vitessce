/* eslint-disable import/no-extraneous-dependencies */
import { Matrix4 } from '@math.gl/core';
import { ScaleBarLayer as VivScaleBarLayer } from '@hms-dbmi/viv';

/**
 * Get the matrix that maps screen pixels to world coordinates
 * in an OrthographicView (with the default flipY: true).
 * @param viewState The view state, with target and zoom.
 * @param width The view width in pixels.
 * @param height The view height in pixels.
 * @returns The model matrix.
 */
export function getScreenToWorldMatrix({ target, zoom }: Record<string, unknown>, width: number, height: number): Matrix4 {
  const scale = 2 ** zoom;
  return new Matrix4()
    .translate([target[0] - width / 2 / scale, target[1] - height / 2 / scale, 0])
    .scale([1 / scale, 1 / scale, 1]);
}

/**
 * Viv's ScaleBarLayer draws in screen pixels, and expects to be rendered
 * in a separate, fixed view. This layer draws it in the image's view instead,
 * by mapping the screen pixels to world coordinates. A second, full-size view
 * would become the viewport that deck.gl uses for pointer coordinates
 * (e.g., for empty picks and editable layers such as the lasso).
 */
export default class ScaleBarLayer extends VivScaleBarLayer {
  static layerName: string;

  renderLayers() {
    const { imageViewState, width, height } = this.props;
    const modelMatrix = getScreenToWorldMatrix(imageViewState, width, height);
    return super.renderLayers().map(layer => layer.clone({ modelMatrix }));
  }
}
ScaleBarLayer.layerName = 'VitessceScaleBarLayer';
