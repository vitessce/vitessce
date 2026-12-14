/* eslint-disable import/no-extraneous-dependencies */
import { LayerExtension } from '@deck.gl/core';
import type { Accessor, DefaultProps, Layer } from '@deck.gl/core';
import { GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from '../constants.js';
import module from './shader-module.js';

export type ScaledExpressionExtensionProps<DataT = unknown> = {
  colormap?: string;
  colorScaleLo?: number;
  colorScaleHi?: number;
  isExpressionMode?: boolean;
  getExpressionValue?: Accessor<DataT, number>;
  getSelectionState?: Accessor<DataT, number>;
};

const defaultProps: DefaultProps<ScaledExpressionExtensionProps> = {
  colormap: GLSL_COLORMAP_DEFAULT,
  colorScaleLo: { type: 'number', value: 0.0 },
  colorScaleHi: { type: 'number', value: 1.0 },
  isExpressionMode: false,
  getExpressionValue: { type: 'accessor', value: 0 },
  getSelectionState: { type: 'accessor', value: 0.0 },
};

export default class ScaledExpressionExtension extends LayerExtension {
  static extensionName = 'ScaledExpressionExtension';

  static defaultProps = defaultProps;

  // eslint-disable-next-line class-methods-use-this
  getShaders() {
    return { modules: [module] };
  }

  initializeState(this: Layer) {
    const layer = this.getCurrentLayer();
    // No need to run this on layers that don't have a `draw` call.
    if (layer?.isComposite) {
      return;
    }
    const attributeManager = this.getAttributeManager();
    if (attributeManager) {
      // This attributes is the array of expression data needed for
      // coloring cells against the colormap.
      attributeManager.add({
        expressionValue: {
          size: 1,
          // Instanced for ScatterplotLayer and PolygonLayer strokes,
          // per-vertex for PolygonLayer fills.
          stepMode: 'dynamic',
          transition: true,
          accessor: 'getExpressionValue',
          defaultValue: 1,
        },
      });
    }
  }

  draw(this: Layer<Required<ScaledExpressionExtensionProps>>) {
    const {
      colormap,
      colorScaleLo,
      colorScaleHi,
      isExpressionMode,
    } = this.props;
    this.setShaderModuleProps({
      scaledExpression: {
        colorScaleRange: [colorScaleLo, colorScaleHi],
        isExpressionMode: isExpressionMode ? 1 : 0,
        colormapIndex: GLSL_COLORMAPS.indexOf(colormap),
      },
    });
  }
}
