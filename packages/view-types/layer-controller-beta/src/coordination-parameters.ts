import { CoordinationType } from '@vitessce/constants-internal';
import { baseCoordinationTypeDefs } from '@vitessce/schemas';
import type {
  CoordinationSettersFor, CoordinationValueOf, CoordinationValuesFor,
} from '@vitessce/schemas';

// The coordination types of each kind of layer and channel of the layer controller.

export const SEGMENTATION_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.SEGMENTATION_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_LABEL,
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
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.LEGEND_VISIBLE,
] as const;

export const IMAGE_LAYER_PARAMETERS = [
  CoordinationType.FILE_UID,
  CoordinationType.IMAGE_CHANNEL,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_LABEL,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_COLORMAP,
  CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR,
  CoordinationType.SPATIAL_LAYER_MODEL_MATRIX,
  CoordinationType.PHOTOMETRIC_INTERPRETATION,
  CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM,
  CoordinationType.SPATIAL_TARGET_RESOLUTION,
  CoordinationType.SPATIAL_LOD_FACTOR,
  CoordinationType.SPATIAL_SLICE_X,
  CoordinationType.SPATIAL_SLICE_Y,
  CoordinationType.SPATIAL_SLICE_Z,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_LABELS_VISIBLE,
  CoordinationType.SPATIAL_CHANNEL_LABELS_ORIENTATION,
  CoordinationType.SPATIAL_CHANNEL_LABEL_SIZE,
  CoordinationType.SPATIAL_CHANNELS_SORT_ORDER,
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
  CoordinationType.SPATIAL_LAYER_LABEL,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_SPOT_RADIUS,
  CoordinationType.SPATIAL_SPOT_FILLED,
  CoordinationType.SPATIAL_SPOT_STROKE_WIDTH,
  CoordinationType.OBS_COLOR_ENCODING,
  CoordinationType.FEATURE_SELECTION,
  CoordinationType.FEATURE_AGGREGATION_STRATEGY,
  CoordinationType.FEATURE_VALUE_COLORMAP,
  CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
  CoordinationType.SPATIAL_LAYER_COLOR,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.LEGEND_VISIBLE,
] as const;

export const POINT_LAYER_PARAMETERS = [
  CoordinationType.OBS_TYPE,
  CoordinationType.SPATIAL_LAYER_VISIBLE,
  CoordinationType.SPATIAL_LAYER_LABEL,
  CoordinationType.SPATIAL_LAYER_OPACITY,
  CoordinationType.SPATIAL_LAYER_OPACITY_UNSELECTED,
  CoordinationType.SPATIAL_SPOT_RADIUS,
  CoordinationType.OBS_COLOR_ENCODING,
  CoordinationType.FEATURE_COLOR,
  CoordinationType.FEATURE_FILTER_MODE,
  CoordinationType.FEATURE_SELECTION,
  CoordinationType.FEATURE_VALUE_COLORMAP,
  CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
  CoordinationType.SPATIAL_LAYER_COLOR,
  CoordinationType.TOOLTIPS_VISIBLE,
  CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
  CoordinationType.LEGEND_VISIBLE,
  CoordinationType.SPATIAL_POINT_STROKE_WIDTH,
  CoordinationType.SPATIAL_POINT_RADIUS,
] as const;

export type SegmentationLayerValues = CoordinationValuesFor<typeof SEGMENTATION_LAYER_PARAMETERS>;
export type SegmentationLayerSetters = CoordinationSettersFor<
  typeof SEGMENTATION_LAYER_PARAMETERS
>;
export type SegmentationChannelValues = CoordinationValuesFor<
  typeof SEGMENTATION_CHANNEL_PARAMETERS
>;
export type SegmentationChannelSetters = CoordinationSettersFor<
  typeof SEGMENTATION_CHANNEL_PARAMETERS
>;
export type ImageLayerValues = CoordinationValuesFor<typeof IMAGE_LAYER_PARAMETERS>;
export type ImageLayerSetters = CoordinationSettersFor<typeof IMAGE_LAYER_PARAMETERS>;
export type ImageChannelValues = CoordinationValuesFor<typeof IMAGE_CHANNEL_PARAMETERS>;
export type ImageChannelSetters = CoordinationSettersFor<typeof IMAGE_CHANNEL_PARAMETERS>;
export type SpotLayerValues = CoordinationValuesFor<typeof SPOT_LAYER_PARAMETERS>;
export type SpotLayerSetters = CoordinationSettersFor<typeof SPOT_LAYER_PARAMETERS>;
export type PointLayerValues = CoordinationValuesFor<typeof POINT_LAYER_PARAMETERS>;
export type PointLayerSetters = CoordinationSettersFor<typeof POINT_LAYER_PARAMETERS>;

/** The value of a coordination type. */
export type Value<K extends string> = CoordinationValueOf<K>;

/** The setter of the value of a coordination type. */
export type Setter<K extends string> = (value: CoordinationValueOf<K>) => void;

/** Whether the value of a color encoding selector is an obsColorEncoding. */
export function isObsColorEncoding(value: string): value is Value<'obsColorEncoding'> {
  const { schema } = baseCoordinationTypeDefs[CoordinationType.OBS_COLOR_ENCODING];
  return schema.safeParse(value).success;
}
