import { XRLayer } from '@hms-dbmi/viv';
import { range } from 'lodash-es';
import {
  fs, vs, bitmaskModule, NUM_CHANNELS as MAX_CHANNELS,
} from './bitmask-layer-beta-shaders.js';
import {
  GLSL_COLORMAPS,
  GLSL_COLORMAP_DEFAULT,
} from './constants.js';
import { multiSetsToTextureData } from './bitmask-utils.js';
import { createFloatTexture, getXRLayerSubclassShaders } from './BitmaskLayer.js';

const MULTI_FEATURE_TEX_SIZE = 2048;

function padWithDefault(arr, defaultValue, padWidth) {
  const newArr = [...arr];
  for (let i = 0; i < padWidth; i += 1) {
    newArr.push(defaultValue);
  }
  return newArr;
}

function getColor(arr) {
  return arr ? arr.map(v => v / 255) : [0, 0, 0];
}

function isEqualShallow(prevArr, nextArr) {
  if (prevArr === nextArr) {
    return true;
  }
  if (Array.isArray(prevArr) && Array.isArray(nextArr)) {
    if (prevArr.length === nextArr.length) {
      return !prevArr.some((v, i) => (v !== nextArr[i] && (
        (!Array.isArray(v) && !Array.isArray(nextArr[i]))
        || (v.length > 0 || nextArr[i].length > 0)
      )
      ));
    }
  }
  return prevArr === nextArr;
}

const defaultProps = {
  channelStrokeWidths: { type: 'array', value: null, compare: true },
  channelsFilled: { type: 'array', value: null, compare: true },
  channelOpacities: { type: 'array', value: null, compare: true },
  channelColors: { type: 'array', value: null, compare: true },
  hoveredCell: { type: 'number', value: null, compare: true },
  colormap: { type: 'string', value: GLSL_COLORMAP_DEFAULT, compare: true },
  expressionData: { type: 'object', value: null, compare: true },
  multiFeatureValues: { type: 'array', value: null, compare: true },
  multiMatrixObsIndex: { type: 'array', value: null, compare: true },
  setColorValues: { type: 'array', value: null, compare: true },
  channelFeatureValueColormaps: { type: 'array', value: null, compare: true },
  channelFeatureValueColormapRanges: { type: 'array', value: null, compare: true },
  channelIsStaticColorMode: { type: 'array', value: null, compare: true },
  channelIsSetColorMode: { type: 'array', value: null, compare: true },
};

/**
 * A BitmapLayer that performs aggregation in the fragment shader,
 * and renders its texture from a Uint8Array rather than an ImageData.
 */
export default class BitmaskLayer extends XRLayer {
  static BitmaskLayer: { channelStrokeWidths: { type: string; value: null; compare: boolean; }; channelsFilled: { type: string; value: null; compare: boolean; }; channelOpacities: { type: string; value: null; compare: boolean; }; channelColors: { type: string; value: null; compare: boolean; }; hoveredCell: { type: string; value: null; compare: boolean; }; colormap: { type: string; value: string; compare: boolean; }; expressionData: { type: string; value: null; compare: boolean; }; multiFeatureValues: { type: string; value: null; compare: boolean; }; multiMatrixObsIndex: { type: string; value: null; compare: boolean; }; setColorValues: { type: string; value: null; compare: boolean; }; channelFeatureValueColormaps: { type: string; value: null; compare: boolean; }; channelFeatureValueColormapRanges: { type: string; value: null; compare: boolean; }; channelIsStaticColorMode: { type: string; value: null; compare: boolean; }; channelIsSetColorMode: { type: string; value: null; compare: boolean; }; };

  static BitmaskLayer: { channelStrokeWidths: { type: string; value: null; compare: boolean; }; channelsFilled: { type: string; value: null; compare: boolean; }; channelOpacities: { type: string; value: null; compare: boolean; }; channelColors: { type: string; value: null; compare: boolean; }; hoveredCell: { type: string; value: null; compare: boolean; }; colormap: { type: string; value: string; compare: boolean; }; expressionData: { type: string; value: null; compare: boolean; }; multiFeatureValues: { type: string; value: null; compare: boolean; }; multiMatrixObsIndex: { type: string; value: null; compare: boolean; }; setColorValues: { type: string; value: null; compare: boolean; }; channelFeatureValueColormaps: { type: string; value: null; compare: boolean; }; channelFeatureValueColormapRanges: { type: string; value: null; compare: boolean; }; channelIsStaticColorMode: { type: string; value: null; compare: boolean; }; channelIsSetColorMode: { type: string; value: null; compare: boolean; }; };

  static BitmaskLayer: { channelStrokeWidths: { type: string; value: null; compare: boolean; }; channelsFilled: { type: string; value: null; compare: boolean; }; channelOpacities: { type: string; value: null; compare: boolean; }; channelColors: { type: string; value: null; compare: boolean; }; hoveredCell: { type: string; value: null; compare: boolean; }; colormap: { type: string; value: string; compare: boolean; }; expressionData: { type: string; value: null; compare: boolean; }; multiFeatureValues: { type: string; value: null; compare: boolean; }; multiMatrixObsIndex: { type: string; value: null; compare: boolean; }; setColorValues: { type: string; value: null; compare: boolean; }; channelFeatureValueColormaps: { type: string; value: null; compare: boolean; }; channelFeatureValueColormapRanges: { type: string; value: null; compare: boolean; }; channelIsStaticColorMode: { type: string; value: null; compare: boolean; }; channelIsSetColorMode: { type: string; value: null; compare: boolean; }; };

  // eslint-disable-next-line class-methods-use-this
  getNumChannels() {
    return MAX_CHANNELS;
  }

  getShaders() {
    return getXRLayerSubclassShaders(this, { fs, vs, modules: [bitmaskModule] }, MAX_CHANNELS);
  }

  updateState({ props, oldProps, changeFlags }) {
    super.updateState({ props, oldProps, changeFlags });
    if (
      !isEqualShallow(props.multiFeatureValues, oldProps.multiFeatureValues)
      || !isEqualShallow(props.multiMatrixObsIndex, oldProps.multiMatrixObsIndex)
      || !isEqualShallow(props.setColorValues, oldProps.setColorValues)
      || !isEqualShallow(props.channelIsSetColorMode, oldProps.channelIsSetColorMode)
    ) {
      const {
        multiFeatureValues, multiMatrixObsIndex, setColorValues, channelIsSetColorMode,
      } = this.props;
      // Use one expressionTex for all channels,
      // using an offset mechanism.
      const [
        valueTex,
        colorTex,
        valueTexOffsets,
        colorTexOffsets,
        valueTexHeight,
        colorTexHeight,
      ] = this.multiSetsToTexture(
        multiFeatureValues,
        multiMatrixObsIndex,
        setColorValues,
        channelIsSetColorMode,
      );
      this.state.valueTex?.destroy();
      this.state.colorTex?.destroy();
      this.setState({
        valueTex,
        colorTex,
        valueTexOffsets,
        colorTexOffsets,
        valueTexHeight,
        colorTexHeight,
      });
    }
  }

  finalizeState() {
    super.finalizeState();
    this.state.valueTex?.destroy();
    this.state.colorTex?.destroy();
  }

  draw() {
    const {
      channelStrokeWidths,
      channelsFilled,
      channelOpacities,
      channelColors,
      channelsVisible,
      channelFeatureValueColormaps,
      channelFeatureValueColormapRanges,
      channelIsStaticColorMode,
      channelIsSetColorMode,
      hoveredCell,
      zoom,
      maxZoom,
    } = this.props;
    const {
      textures,
      model,
      // Expression and set index (and colors) textures with offsets
      valueTex,
      colorTex,
      valueTexOffsets,
      colorTexOffsets,
      valueTexHeight,
      colorTexHeight,
    } = this.state;
    // Render the image
    if (textures && model && valueTex && colorTex) {
      const scaleFactor = 1 / (2 ** (maxZoom - zoom));
      const pad = (arr, defaultValue) => padWithDefault(
        arr, defaultValue, MAX_CHANNELS - arr.length,
      );
      model.shaderInputs.setProps({
        bitmask: {
          hovered: hoveredCell || 0,
          multiFeatureTexSize: MULTI_FEATURE_TEX_SIZE,
          valueTexHeight,
          colorTexHeight,
          scaleFactor,
          channelsVisible: pad(channelsVisible.map(Number), 0),
          channelOpacities: pad(channelOpacities, 0.0),
          channelIsStaticColorMode: pad(channelIsStaticColorMode.map(Number), 1),
          channelIsSetColorMode: pad(channelIsSetColorMode.map(Number), 0),
          channelColormapFuncIndices: pad(
            channelFeatureValueColormaps.map(d => GLSL_COLORMAPS.indexOf(d)),
            0,
          ),
          channelColormapRangeStarts: pad(
            channelFeatureValueColormapRanges.map(r => r?.[0] || 0.0),
            0.0,
          ),
          channelColormapRangeEnds: pad(
            channelFeatureValueColormapRanges.map(r => r?.[1] || 1.0),
            1.0,
          ),
          valueTexOffsets: pad(valueTexOffsets, 0),
          colorTexOffsets: pad(colorTexOffsets, 0),
          channelColors: range(MAX_CHANNELS).map(i => getColor(channelColors[i])),
          channelsFilled: pad(channelsFilled.map(Number), 1),
          channelStrokeWidths: pad(channelStrokeWidths, 1.0),
        },
      });
      model.setBindings({ valueTex, colorTex });
      model.draw(this.context.renderPass);
    }
  }

  /**
   * This function creates textures from the data
   */
  dataToTexture(data, width, height) {
    return createFloatTexture(this.context.device, data, width, height);
  }

  multiSetsToTexture(
    multiFeatureValues,
    multiMatrixObsIndex,
    setColorValues,
    channelIsSetColorMode,
  ) {
    const [
      totalData,
      valueTexHeight,
      indicesOffsets,
      totalColors,
      colorTexHeight,
      colorsOffsets,
    ] = multiSetsToTextureData(
      multiFeatureValues,
      multiMatrixObsIndex,
      setColorValues,
      channelIsSetColorMode,
      MULTI_FEATURE_TEX_SIZE,
    );
    const { device } = this.context;
    return [
      // Color indices texture
      createFloatTexture(device, totalData, MULTI_FEATURE_TEX_SIZE, valueTexHeight),
      // Colors texture
      createFloatTexture(device, totalColors, MULTI_FEATURE_TEX_SIZE, colorTexHeight),
      // Offsets
      indicesOffsets,
      colorsOffsets,
      // Texture heights
      valueTexHeight,
      colorTexHeight,
    ];
  }
}
BitmaskLayer.layerName = 'BitmaskLayer';
BitmaskLayer.defaultProps = defaultProps;
