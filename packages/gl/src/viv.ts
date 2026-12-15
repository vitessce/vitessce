import type { Matrix4 } from '@math.gl/core';
import { getDefaultInitialViewState as vivGetDefaultInitialViewState } from '@hms-dbmi/viv';

export {
  TiffPixelSource,
  ZarrPixelSource,
  loadOmeTiff,
  XRLayer,
  getChannelStats,
  RENDERING_MODES,
  MAX_CHANNELS,
  ScaleBarLayer,
  MultiscaleImageLayer,
  AdditiveColormapExtension,
  ColorPaletteExtension,
  ImageLayer,
  VolumeLayer,
  AdditiveColormap3DExtensions,
  ColorPalette3DExtensions,
  getImageSize,
  // TODO: deprecated
  DTYPE_VALUES,
} from '@hms-dbmi/viv';

/**
 * Get a view state that centers the image in a view of the given size.
 * Viv's declaration types `modelMatrix` as a boolean and the result as Object,
 * so this re-export has the types of its implementation.
 */
export const getDefaultInitialViewState = vivGetDefaultInitialViewState as unknown as (
  loader: unknown,
  viewSize: { height: number; width: number },
  zoomBackOff?: number,
  use3d?: boolean,
  modelMatrix?: Matrix4,
) => { target: number[]; zoom: number };
