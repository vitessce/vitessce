import type { Matrix4 } from 'math.gl';
import type { PickingInfo } from '@deck.gl/core';
import type { CoordinationSettersByScope, CoordinationValuesByScope } from '@vitessce/vit-s';
import type {
  AbstractImageWrapper, MatrixResult, ObsSegmentationsData, ObsSetsData,
} from '@vitessce/types';
import type {
  IMAGE_CHANNEL_PARAMETERS,
  IMAGE_LAYER_PARAMETERS,
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
  SPOT_LAYER_PARAMETERS,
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
export type ImageLayerCoordination = LayerCoordination<typeof IMAGE_LAYER_PARAMETERS>;
export type ImageChannelCoordination = ChannelCoordination<typeof IMAGE_CHANNEL_PARAMETERS>;
export type SpotLayerCoordination = LayerCoordination<typeof SPOT_LAYER_PARAMETERS>;
export type PointLayerCoordination = LayerCoordination<typeof POINT_LAYER_PARAMETERS>;

/** The coordination values of one layer or channel. */
export type SegmentationLayerValues = SegmentationLayerCoordination[0][string];
export type SegmentationChannelValues = SegmentationChannelCoordination[0][string][string];
export type ImageLayerValues = ImageLayerCoordination[0][string];
export type ImageChannelValues = ImageChannelCoordination[0][string][string];
export type SpotLayerValues = SpotLayerCoordination[0][string];
export type PointLayerValues = PointLayerCoordination[0][string];

// The data of one layer (or channel), as the image, obsSegmentations,
// obsSpots and obsPoints loaders return it.

export type ImageLayerData = {
  image?: {
    instance: AbstractImageWrapper;
    // The legacy loaders, which the 3D views read the channels of.
    loaders?: { channels?: unknown }[];
  };
};

export type SegmentationsLayerData = Partial<ObsSegmentationsData> & {
  obsIndex?: string[] | null;
};

export type SpotsLayerData = {
  obsIndex?: string[] | null;
  obsSpots?: MatrixResult | null;
};

/** The bounds of a tile of a TileLayer. */
export type TileBbox = { left: number; top: number; right: number; bottom: number };

/** The points of a tile, by column. */
export type PointsInRect = {
  data: { x: Float32Array; y: Float32Array; featureIndices: Uint32Array };
  shape: [number, number];
};

export type PointsLayerData = {
  // These are null when the points are tiled.
  obsIndex?: string[] | null;
  obsPoints?: MatrixResult | null;
  featureIds?: ArrayLike<unknown> | null;
  obsPointsModelMatrix?: Matrix4 | null;
  obsPointsTilingType?: 'tiled' | 'full' | 'neuroglancer';
  loadPointsInRect?: (bounds: TileBbox, signal?: AbortSignal) => Promise<PointsInRect>;
};

export type ObsLocationsData = {
  obsIndex?: string[] | null;
  obsLocations?: MatrixResult | null;
};

export type ObsLabelsData = {
  obsIndex?: string[] | null;
  obsLabels?: string[] | null;
};

export type MatrixIndicesData = {
  obsIndex?: string[] | null;
  featureIndex?: string[] | null;
};

/** The (normalized) expression data of the selected features. */
export type ExpressionData = (ArrayLike<number> | null | undefined)[];

/** The kinds of layers that delegateHover distinguishes. */
export type HoverLayerType = 'segmentation-polygon' | 'segmentation-bitmask' | 'spot' | 'point' | 'image';

/**
 * The onHover callback of the layers of the spatial view.
 * It returns false so that the hover event is not marked as handled.
 */
export type DelegateHover = (
  info: PickingInfo, layerType: HoverLayerType, layerScope: string,
) => boolean;

export type { ObsSetsData };
