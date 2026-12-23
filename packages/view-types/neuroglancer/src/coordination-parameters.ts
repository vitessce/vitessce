import { CoordinationType } from '@vitessce/constants-internal';

// The coordination types of each kind of layer and channel of the Neuroglancer view.

export const SEGMENTATION_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.SEGMENTATION_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_LABEL,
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
  CoordinationType.LEGEND_VISIBLE,
  CoordinationType.FEATURE_TYPE,
  CoordinationType.FEATURE_VALUE_TYPE,
  CoordinationType.SPATIAL_LAYER_OPACITY_UNSELECTED,
  CoordinationType.SPATIAL_POINT_PROJECTION_SPACING,
  CoordinationType.SPATIAL_POINT_STROKE_WIDTH,
  CoordinationType.SPATIAL_POINT_RADIUS,
  CoordinationType.SPATIAL_CENTROIDS_VISIBLE,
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
  CoordinationType.SPATIAL_POINT_STROKE_WIDTH,
  CoordinationType.SPATIAL_POINT_RADIUS,
  CoordinationType.SPATIAL_LAYER_LABEL,
  CoordinationType.SPATIAL_POINT_PROJECTION_SPACING,
  CoordinationType.OBS_SET_COLOR,
  CoordinationType.OBS_SET_SELECTION,
  CoordinationType.ADDITIONAL_OBS_SETS,
] as const;

export const IMAGE_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.IMAGE_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_LABEL,
  CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR,
  CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM,
] as const;

export const IMAGE_CHANNEL_PARAMETERS = [
  CoordinationType.SPATIAL_TARGET_C,
  CoordinationType.SPATIAL_CHANNEL_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_COLOR,
  CoordinationType.SPATIAL_CHANNEL_WINDOW,
  CoordinationType.SPATIAL_CHANNEL_OPACITY,
] as const;
