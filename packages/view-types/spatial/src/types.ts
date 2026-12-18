import type { RasterLayerMeta } from '@vitessce/spatial-utils';
import type { AbstractImageWrapper, MatrixResult, VivLoaderDataType } from '@vitessce/types';
import type { CoordinationValueOf } from '@vitessce/schemas';

/** The transform of an image of a raster.json file. */
export type ImageTransform = {
  matrix?: number[];
  scale?: number;
  translate?: { x: number; y: number };
};

/** A Viv pixel source. */
export type PixelSource = VivLoaderDataType[number];

/**
 * An image loader of the image file types that the spatial view reads:
 * the Viv pixel sources of an image, with its channel names.
 */
export type SpatialImageLoader = {
  data: PixelSource | PixelSource[];
  channels: string[];
  metadata?: { transform?: ImageTransform };
};

export type SpatialImageMeta = Pick<RasterLayerMeta, 'name' | 'metadata'>;

/** The image data of raster.json, OME-TIFF and OME-Zarr files. */
export type SpatialImageData = {
  loaders: SpatialImageLoader[];
  meta: SpatialImageMeta[];
  // An ImageWrapper, for OME-TIFF and OME-Zarr.
  instance?: AbstractImageWrapper;
};

export type PolygonSegmentations = { data: number[][][]; shape: number[] };

export type BitmaskSegmentations = {
  loaders?: SpatialImageLoader[];
  meta?: SpatialImageMeta[];
};

/** The obsSegmentations data that the spatial view reads. */
export type SpatialSegmentationsData = {
  obsIndex?: string[];
  obsSegmentations?: PolygonSegmentations | BitmaskSegmentations | null;
  obsSegmentationsType?: string | null;
};

/** The neighborhoods of a neighborhoods.json file, by name. */
export type Neighborhoods = Record<string, { poly: number[][] }>;

export type ImageLayerDef = NonNullable<CoordinationValueOf<'spatialImageLayer'>>[number];

export type SegmentationLayerDef = NonNullable<CoordinationValueOf<'spatialSegmentationLayer'>>;

export type { MatrixResult };

/** The viewport load callback of an image layer, set by the layer controller. */
export type LayerCallback = (() => void) | null;
