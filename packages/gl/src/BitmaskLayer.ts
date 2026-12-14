/* eslint-disable import/no-extraneous-dependencies */
import { Layer, project32, picking } from '@deck.gl/core';
import type { DefaultProps, UpdateParameters } from '@deck.gl/core';
import type { Device, SamplerProps, Texture } from '@luma.gl/core';
import type { Model } from '@luma.gl/engine';
import type { ShaderModule } from '@luma.gl/shadertools';
import { XRLayer } from '@hms-dbmi/viv';
import {
  fs, vs, bitmaskModule, NUM_CHANNELS,
} from './bitmask-layer-shaders.js';
import { GLSL_COLORMAPS, GLSL_COLORMAP_DEFAULT } from './constants.js';

// Viv declares the static defaultProps of XRLayer with the literal types of its
// values (such as a null colormap), which the defaults of subclasses cannot match.
export const XRLayerBase: { new (...propObjects: object[]): XRLayer } = XRLayer;

// Nearest for integer data, clamp to edge to remove tile artifacts.
export const NEAREST_SAMPLER: SamplerProps = {
  minFilter: 'nearest',
  magFilter: 'nearest',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
};

/**
 * Create a single-channel float texture.
 * Only use Float32 so we don't have to write two shaders.
 * @param device The luma.gl device.
 * @returns The luma.gl texture.
 */
export function createFloatTexture(
  device: Device, data: ArrayLike<number>, width: number, height: number,
): Texture {
  return device.createTexture({
    width,
    height,
    data: new Float32Array(data),
    sampler: NEAREST_SAMPLER,
    format: 'r32float',
  });
}

/**
 * Get the shaders for a subclass of Viv's XRLayer that uses its own shaders.
 * @param layer The layer.
 * @param shaders The vs, fs, and modules.
 * @param numChannels The number of channel textures in the shaders.
 * @returns The merged shaders.
 */
export function getXRLayerSubclassShaders(
  layer: Layer,
  { modules, ...shaders }: { vs: string; fs: string; modules: ShaderModule[] },
  numChannels: number,
) {
  // Skip XRLayer.getShaders, which would add Viv's shaders.
  return Layer.prototype.getShaders.call(layer, {
    ...shaders,
    modules: [project32, picking, ...modules],
    // XRLayer builds its model with Viv's shader assembler,
    // which declares hook functions that use NUM_CHANNELS.
    defines: { NUM_CHANNELS: numChannels },
  });
}

export function padWithDefault<T>(arr: T[], defaultValue: T, padWidth: number): T[] {
  const newArr = [...arr];
  for (let i = 0; i < padWidth; i += 1) {
    newArr.push(defaultValue);
  }
  return newArr;
}

type BitmaskLayerProps = {
  channelsVisible: boolean[];
  hoveredCell?: number | null;
  // RGB colors, one byte per component, in a texture of cellTexWidth x cellTexHeight.
  cellColorData?: Uint8Array | null;
  cellTexWidth: number;
  cellTexHeight: number;
  colormap?: string;
  colorScaleLo: number;
  colorScaleHi: number;
  isExpressionMode: boolean;
  expressionData?: ArrayLike<number> | null;
};

export type BitmaskLayerState = {
  // Set by XRLayer.
  textures?: unknown;
  model?: Model;
};

const defaultProps = {
  hoveredCell: null,
  // We do not want to deep-compare cellColorData,
  // as it is potentially a TypedArray with millions of elements.
  // For `compare`: "if a number is supplied, indicates the maximum depth to deep-compare,
  // where 0 is shallow comparison and -1 is infinite depth. true is equivalent to 1."
  // Reference: https://deck.gl/docs/developer-guide/custom-layers/prop-types#array
  cellColorData: { type: 'object', value: null, compare: 0 },
  colormap: GLSL_COLORMAP_DEFAULT,
  // Same as with cellColorData, we do not want to deep-compare expressionData.
  expressionData: { type: 'object', value: null, compare: 0 },
} satisfies DefaultProps<BitmaskLayerProps>;

/**
 * A BitmapLayer that performs aggregation in the fragment shader,
 * and renders its texture from a Uint8Array rather than an ImageData.
 */
export default class BitmaskLayer extends XRLayerBase {
  static layerName = 'BitmaskLayer';

  static defaultProps = defaultProps;

  // Viv types the props and state of XRLayer as any.
  declare props: Layer<Required<BitmaskLayerProps>>['props'];

  declare state: BitmaskLayerState & { colorTex?: Texture | null; expressionTex?: Texture };

  // eslint-disable-next-line class-methods-use-this
  getNumChannels() {
    return NUM_CHANNELS;
  }

  getShaders() {
    return getXRLayerSubclassShaders(this, { fs, vs, modules: [bitmaskModule] }, NUM_CHANNELS);
  }

  updateState(
    { props, oldProps, changeFlags }: UpdateParameters<Layer<Required<BitmaskLayerProps>>>,
  ) {
    super.updateState({ props, oldProps, changeFlags });
    // Check the cellColorData to determine whether
    // to update the texture.
    if (props.cellColorData !== oldProps.cellColorData) {
      this.setColorTexture();
    }
    // Check the expressionData to determine whether
    // to update the texture.
    if (props.expressionData !== oldProps.expressionData) {
      const { expressionData, cellTexHeight, cellTexWidth } = this.props;
      this.state.expressionTex?.destroy();
      // The shader always samples expressionTex, so bind a placeholder when there is no data.
      const expressionTex = expressionData
        ? createFloatTexture(this.context.device, expressionData, cellTexWidth, cellTexHeight)
        : createFloatTexture(this.context.device, [0], 1, 1);
      this.setState({ expressionTex });
    }
  }

  finalizeState() {
    super.finalizeState();
    this.state.colorTex?.destroy();
    this.state.expressionTex?.destroy();
  }

  setColorTexture() {
    const {
      cellColorData: data,
      cellTexHeight: height,
      cellTexWidth: width,
    } = this.props;
    this.state.colorTex?.destroy();
    const colorTex = data ? this.context.device.createTexture({
      width,
      height,
      // RGB, one byte per component.
      data,
      sampler: NEAREST_SAMPLER,
      format: 'rgb8unorm-webgl',
    }) : null;
    this.setState({ colorTex });
  }

  draw() {
    const {
      channelsVisible,
      hoveredCell,
      colorScaleLo,
      colorScaleHi,
      isExpressionMode,
      colormap,
    } = this.props;
    const {
      textures, model, colorTex, expressionTex,
    } = this.state;
    // Render the image
    if (textures && model && colorTex && expressionTex) {
      model.shaderInputs.setProps({
        bitmask: {
          colorTexHeight: colorTex.height,
          colorTexWidth: colorTex.width,
          hovered: hoveredCell || 0,
          channelsVisible: padWithDefault(
            channelsVisible.map(Number),
            0,
            NUM_CHANNELS - channelsVisible.length,
          ),
          colorScaleRange: [colorScaleLo, colorScaleHi],
          isExpressionMode: isExpressionMode ? 1 : 0,
          colormapIndex: GLSL_COLORMAPS.indexOf(colormap),
        },
      });
      model.setBindings({ colorTex, expressionTex });
      model.draw(this.context.renderPass);
    }
  }

  /**
   * This function creates textures from the data
   */
  dataToTexture(data: ArrayLike<number>, width: number, height: number) {
    return createFloatTexture(this.context.device, data, width, height);
  }
}
