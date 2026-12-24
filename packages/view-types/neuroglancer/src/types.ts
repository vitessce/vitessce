import type { CoordinationSettersByScope, CoordinationValuesByScope } from '@vitessce/vit-s';
import type { AbstractImageWrapper, ObsSetsData } from '@vitessce/types';
import type {
  IMAGE_CHANNEL_PARAMETERS,
  IMAGE_LAYER_PARAMETERS,
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
} from './coordination-parameters.js';

/** Values by layer scope. */
export type ByLayer<T> = Record<string, T | undefined>;

/** Values by layer scope, then by channel scope. */
export type ByChannel<T> = ByLayer<ByLayer<T>>;

/** The [values, setters] by layer scope, as useComplexCoordination returns them. */
export type LayerCoordination<P extends readonly string[]> = [
  CoordinationValuesByScope<P>, CoordinationSettersByScope<P>,
];

/**
 * The [values, setters] by layer scope, then by channel scope,
 * as useComplexCoordinationSecondary returns them.
 */
export type ChannelCoordination<P extends readonly string[]> = [
  Record<string, CoordinationValuesByScope<P>>,
  Record<string, CoordinationSettersByScope<P>>,
];

export type SegmentationLayerCoordination = LayerCoordination<
  typeof SEGMENTATION_LAYER_PARAMETERS
>;
export type SegmentationChannelCoordination = ChannelCoordination<
  typeof SEGMENTATION_CHANNEL_PARAMETERS
>;
export type PointLayerCoordination = LayerCoordination<typeof POINT_LAYER_PARAMETERS>;
export type ImageLayerCoordination = LayerCoordination<typeof IMAGE_LAYER_PARAMETERS>;
export type ImageChannelCoordination = ChannelCoordination<typeof IMAGE_CHANNEL_PARAMETERS>;

/** The coordination values of one layer or channel. */
export type SegmentationLayerValues = SegmentationLayerCoordination[0][string];
export type SegmentationChannelValues = SegmentationChannelCoordination[0][string][string];
export type PointLayerValues = PointLayerCoordination[0][string];

/** NG coordinate space dimensions: axis name to [scale, unit]. */
export type NgDimensions = Record<string, [number, string]>;

/** The options of the Neuroglancer file types (fileDef.options). */
export type NgOptions = {
  transform?: { matrix?: number[][]; outputDimensions?: NgDimensions };
  source?: unknown;
  subsources?: Record<string, boolean>;
  enableDefaultSubsources?: boolean;
  featureIndexProp?: string;
  pointIndexProp?: string;
  quantitativeColorProp?: string;
  quantitativeColorMax?: number;
  projectionAnnotationSpacing?: number;
  segmentIdProp?: string;
  // Other options are passed through to the NG layer.
  [key: string]: unknown;
};

/** An annotation property, as declared in a precomputed annotation `info` JSON file. */
export type NgAnnotationProperty = {
  id: string;
  type?: string;
  enum_values?: number[];
  enum_labels?: (string | number)[];
};

/** The parts of a precomputed annotation `info` JSON file that are read here. */
export type NgAnnotationInfo = {
  properties?: NgAnnotationProperty[];
  lower_bound?: number[];
  upper_bound?: number[];
  spatial?: { key: string; grid_shape?: number[]; chunk_size?: number[] }[];
};

/** The parts of a precomputed segmentation `info` JSON file that are read here. */
export type NgSegmentationInfo = {
  scales?: { size?: number[]; voxel_offset?: number[]; resolution?: number[] }[];
};

/** The parts of an ImageWrapper (from @vitessce/image-utils) that are read here. */
export type NgImageWrapper = Pick<AbstractImageWrapper, 'getType' | 'getChannelIndex'> & {
  vivLoader?: {
    metadata?: unknown;
    data?: { labels?: string[]; shape?: number[] }[];
  };
};

/** An OME-Zarr image (or bitmask segmentation), as the OME-Zarr loaders return it. */
export type NgImage = {
  instance?: NgImageWrapper;
  // The URL of the OME-Zarr store, which Neuroglancer reads directly.
  storeUrl?: string;
};

// The data of one layer (or channel), as the loaders return it.
// The `info` JSON files are fetched as-is, so their contents are not validated.

export type ImageLayerData = {
  image?: NgImage;
};

export type SegmentationsLayerData = {
  obsSegmentationsType?: string;
  // Bitmask segmentations (obsSegmentations.ome-zarr).
  obsSegmentations?: NgImage;
  neuroglancerOptions?: NgOptions | null;
  neuroglancerInfo?: NgSegmentationInfo | null;
};

export type PointsLayerData = {
  // This is null for Neuroglancer annotations.
  obsIndex?: string[] | null;
  obsPointsTilingType?: string;
  neuroglancerOptions?: NgOptions | null;
  neuroglancerInfo?: NgAnnotationInfo | null;
};

export type ObsLocationsData = {
  // These are null for Neuroglancer annotations.
  obsIndex?: string[] | null;
  obsLocations?: unknown;
  obsLocationsTilingType?: string;
  neuroglancerUrl?: string;
  neuroglancerOptions?: NgOptions | null;
  neuroglancerInfo?: NgAnnotationInfo | null;
};

export type MatrixIndicesData = {
  obsIndex?: string[] | null;
  featureIndex?: string[] | null;
};

export type ObsColorsData = {
  obsIndex?: string[] | null;
  obsColors?: unknown;
  obsColorMap?: Map<string, number[]>;
};

/** One layer of the NG viewer state. */
export type NgLayerState = {
  type: string;
  name: string;
  source?: unknown;
  visible?: boolean;
  segments?: string[];
  shader?: string;
  projectionAnnotationSpacing?: number;
  [key: string]: unknown;
};

/** The NG viewer state (JSON), see https://neuroglancer-docs.web.app/json/api/index.html. */
export type NgViewerState = {
  // A layout name such as '3d' or '4panel', or a layout object from the config.
  layout?: unknown;
  position?: number[];
  projectionOrientation?: number[];
  projectionScale?: number;
  crossSectionScale?: number;
  dimensions?: NgDimensions;
  layers: NgLayerState[];
  showAxisLines?: boolean;
  selectedLayer?: { layer: string; visible?: boolean };
  [key: string]: unknown;
};

export type { ObsSetsData };
