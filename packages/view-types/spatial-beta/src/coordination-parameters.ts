import { CoordinationType } from '@vitessce/constants-internal';

// The coordination types of each kind of layer and channel of the spatial view.

export const SEGMENTATION_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.SEGMENTATION_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
] as const;

export const SEGMENTATION_CHANNEL_PARAMETERS = [
  CoordinationType.OBS_TYPE,
  CoordinationType.SPATIAL_TARGET_C,
  CoordinationType.SPATIAL_CHANNEL_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_OPACITY,
  CoordinationType.SPATIAL_CHANNEL_COLOR,
  CoordinationType.SPATIAL_SEGMENTATION_FILLED,
  CoordinationType.SPATIAL_SEGMENTATION_STROKE_WIDTH,
  CoordinationType.OBS_COLOR_ENCODING,
  CoordinationType.FEATURE_SELECTION,
  CoordinationType.FEATURE_AGGREGATION_STRATEGY,
  CoordinationType.FEATURE_VALUE_COLORMAP,
  CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
  CoordinationType.OBS_SET_COLOR,
  CoordinationType.OBS_SET_SELECTION,
  CoordinationType.ADDITIONAL_OBS_SETS,
  CoordinationType.OBS_HIGHLIGHT,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.TOOLTIP_OBS_SETS_MODE,
  CoordinationType.LEGEND_VISIBLE,
] as const;

export const IMAGE_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.IMAGE_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_COLORMAP,
  CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR,
  CoordinationType.SPATIAL_LAYER_MODEL_MATRIX,
  CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM,
  CoordinationType.SPATIAL_TARGET_RESOLUTION,
  CoordinationType.SPATIAL_LOD_FACTOR,
  CoordinationType.SPATIAL_SLICE_X,
  CoordinationType.SPATIAL_SLICE_Y,
  CoordinationType.SPATIAL_SLICE_Z,
  CoordinationType.PHOTOMETRIC_INTERPRETATION,
  CoordinationType.PIXEL_HIGHLIGHT,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_LABELS_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_LABELS_ORIENTATION,
  CoordinationType.SPATIAL_CHANNEL_LABEL_SIZE,
] as const;

export const IMAGE_CHANNEL_PARAMETERS = [
  CoordinationType.SPATIAL_TARGET_C,
  CoordinationType.SPATIAL_CHANNEL_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_COLOR,
  CoordinationType.SPATIAL_CHANNEL_WINDOW,
  CoordinationType.SPATIAL_MAX_RESOLUTION,
] as const;

export const SPOT_LAYER_PARAMETERS = [
  CoordinationType.OBS_TYPE,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_SPOT_RADIUS,
  CoordinationType.SPATIAL_SPOT_SHAPE,
  CoordinationType.SPATIAL_SPOT_FILLED,
  CoordinationType.SPATIAL_SPOT_STROKE_WIDTH,
  CoordinationType.OBS_COLOR_ENCODING,
  CoordinationType.FEATURE_SELECTION,
  CoordinationType.FEATURE_AGGREGATION_STRATEGY,
  CoordinationType.FEATURE_VALUE_COLORMAP,
  CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
  CoordinationType.OBS_SET_COLOR,
  CoordinationType.OBS_SET_SELECTION,
  CoordinationType.ADDITIONAL_OBS_SETS,
  CoordinationType.SPATIAL_LAYER_COLOR,
  CoordinationType.OBS_HIGHLIGHT,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.LEGEND_VISIBLE,
] as const;

export const POINT_LAYER_PARAMETERS = [
  CoordinationType.OBS_TYPE,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_OPACITY_UNSELECTED,
  CoordinationType.OBS_COLOR_ENCODING,
  CoordinationType.FEATURE_COLOR,
  CoordinationType.FEATURE_FILTER_MODE,
  CoordinationType.FEATURE_SELECTION,
  CoordinationType.FEATURE_VALUE_COLORMAP,
  CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
  CoordinationType.SPATIAL_LAYER_COLOR,
  CoordinationType.OBS_HIGHLIGHT,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.LEGEND_VISIBLE,
  CoordinationType.SPATIAL_POINT_RADIUS,
  CoordinationType.SPATIAL_POINT_STROKE_WIDTH,
] as const;
