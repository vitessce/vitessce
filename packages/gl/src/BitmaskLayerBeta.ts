/* eslint-disable import/no-extraneous-dependencies */
import type { DefaultProps, Layer, UpdateParameters } from '@deck.gl/core';
import type { Texture } from '@luma.gl/core';
import { range } from 'lodash-es';
import {
  fs, vs, bitmaskModule, NUM_CHANNELS as MAX_CHANNELS,
} from './bitmask-layer-beta-shaders.js';
import {
  GLSL_COLORMAPS,
  GLSL_COLORMAP_DEFAULT,
} from './constants.js';
import { multiSetsToTextureData, isEqualShallow } from './bitmask-utils.js';
import type { SetColorValues } from './bitmask-utils.js';
import {
  createFloatTexture, getXRLayerSubclassShaders, padWithDefault, XRLayerBase,
} from './BitmaskLayer.js';
import type { BitmaskLayerState } from './BitmaskLayer.js';

const MULTI_FEATURE_TEX_SIZE = 2048;

function getColor(arr: number[] | null | undefined): number[] {
  return arr ? arr.map(v => v / 255) : [0, 0, 0];
}

type FeatureValues = Parameters<typeof multiSetsToTextureData>[0][number];

type BitmaskLayerBetaProps = {
  channelsVisible: boolean[];
  channelStrokeWidths: number[];
  channelsFilled: boolean[];
  channelOpacities: number[];
  channelColors: (number[] | null | undefined)[];
  hoveredCell: number | null;
  colormap: string;
  expressionData: unknown;
  multiFeatureValues: FeatureValues[];
  multiMatrixObsIndex: (string[] | null)[];
  setColorValues: (SetColorValues | null | undefined)[];
  channelFeatureValueColormaps: string[];
  channelFeatureValueColormapRanges: ([number, number] | null | undefined)[];
  channelIsStaticColorMode: boolean[];
  channelIsSetColorMode: boolean[];
  // Set by Viv's MultiscaleImageLayer.
  zoom: number;
  maxZoom: number;
};

type BitmaskLayerBetaState = BitmaskLayerState & {
  valueTex?: Texture;
  colorTex?: Texture;
  valueTexOffsets?: number[];
  colorTexOffsets?: number[];
  valueTexHeight?: number;
  colorTexHeight?: number;
};

const defaultProps = {
  channelStrokeWidths: { type: 'array', value: null, compare: true },
  channelsFilled: { type: 'array', value: null, compare: true },
  channelOpacities: { type: 'array', value: null, compare: true },
  channelColors: { type: 'array', value: null, compare: true },
  hoveredCell: null,
  colormap: GLSL_COLORMAP_DEFAULT,
  expressionData: { type: 'object', value: null, compare: true },
  multiFeatureValues: { type: 'array', value: null, compare: true },
  multiMatrixObsIndex: { type: 'array', value: null, compare: true },
  setColorValues: { type: 'array', value: null, compare: true },
  channelFeatureValueColormaps: { type: 'array', value: null, compare: true },
  channelFeatureValueColormapRanges: { type: 'array', value: null, compare: true },
  channelIsStaticColorMode: { type: 'array', value: null, compare: true },
  channelIsSetColorMode: { type: 'array', value: null, compare: true },
// The views always pass the per-channel props, so their null defaults are never used.
} satisfies DefaultProps<{ [K in keyof BitmaskLayerBetaProps]: BitmaskLayerBetaProps[K] | null }>;

/**
 * A BitmapLayer that performs aggregation in the fragment shader,
 * and renders its texture from a Uint8Array rather than an ImageData.
 */
export default class BitmaskLayer extends XRLayerBase {
  static layerName = 'BitmaskLayer';

  static defaultProps = defaultProps;

  // Viv types the props and state of XRLayer as any.
  declare props: Layer<BitmaskLayerBetaProps>['props'];

  declare state: BitmaskLayerBetaState;

  // eslint-disable-next-line class-methods-use-this
  getNumChannels() {
    return MAX_CHANNELS;
  }

  getShaders() {
    return getXRLayerSubclassShaders(this, { fs, vs, modules: [bitmaskModule] }, MAX_CHANNELS);
  }

  updateState(
    { props, oldProps, changeFlags }: UpdateParameters<Layer<BitmaskLayerBetaProps>>,
  ) {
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
      const pad = <T, >(arr: T[], defaultValue: T) => padWithDefault(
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
          valueTexOffsets: pad(valueTexOffsets ?? [], 0),
          colorTexOffsets: pad(colorTexOffsets ?? [], 0),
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
  dataToTexture(data: ArrayLike<number>, width: number, height: number) {
    return createFloatTexture(this.context.device, data, width, height);
  }

  multiSetsToTexture(
    multiFeatureValues: BitmaskLayerBetaProps['multiFeatureValues'],
    multiMatrixObsIndex: BitmaskLayerBetaProps['multiMatrixObsIndex'],
    setColorValues: BitmaskLayerBetaProps['setColorValues'],
    channelIsSetColorMode: BitmaskLayerBetaProps['channelIsSetColorMode'],
  ): [Texture, Texture, number[], number[], number, number] {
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
