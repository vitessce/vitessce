/* eslint-disable import/no-extraneous-dependencies */
import { LayerExtension } from '@deck.gl/core';
import { GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from '../constants.js';
import module from './shader-module.js';

const defaultProps = {
  colormap: { type: 'string', value: GLSL_COLORMAP_DEFAULT, compare: true },
  colorScaleLo: { type: 'number', value: 0.0, compare: true },
  colorScaleHi: { type: 'number', value: 1.0, compare: true },
  isExpressionMode: false,
  getExpressionValue: { type: 'accessor', value: 0 },
  getSelectionState: { type: 'accessor', value: 0.0 },
};

export default class ScaledExpressionExtension extends LayerExtension {
  props: { colormap: any; colorScaleLo: any; colorScaleHi: any; isExpressionMode: any; };

  // eslint-disable-next-line class-methods-use-this
  getShaders() {
    return { modules: [module] };
  }

  initializeState() {
    const layer = this.getCurrentLayer();
    // No need to run this on layers that don't have a `draw` call.
    if (layer.isComposite) {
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

  getAttributeManager() {
    throw new Error('Method not implemented.');
  }

  getCurrentLayer() {
    throw new Error('Method not implemented.');
  }

  draw() {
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

  setShaderModuleProps(arg0: { scaledExpression: { colorScaleRange: any[]; isExpressionMode: number; colormapIndex: number; }; }) {
    throw new Error('Method not implemented.');
  }
}

ScaledExpressionExtension.extensionName = 'ScaledExpressionExtension';
ScaledExpressionExtension.defaultProps = defaultProps;
