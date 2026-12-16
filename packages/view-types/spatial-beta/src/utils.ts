/* eslint-disable no-plusplus */
import { Matrix4 } from 'math.gl';
import type { LayerExtension } from '@deck.gl/core';
import {
  viv, BitmaskLayerBeta as BitmaskLayer, withTransparentColor,
} from '@vitessce/gl';
import { getPhysicalSizeScalingMatrix } from '@vitessce/spatial-utils';
import type { RasterSource } from '@vitessce/spatial-utils';
import type { VivLoaderDataType } from '@vitessce/types';
import { extent } from 'd3-array';
import type {
  ByChannel, ByLayer, HoverLayerType, ObsLocationsData, PointsLayerData, SegmentationsLayerData,
  SpotsLayerData, TileBbox,
} from './types.js';

/** A Viv pixel source. */
type PixelSource = VivLoaderDataType[number];

/** The parts of a pixel source that the view state computations use. */
type ImageSource = Pick<RasterSource, 'labels' | 'shape' | 'meta'>;

/** The image wrapper methods that getInitialSpatialTargets uses. */
type ImageExtent = {
  getData(): ImageSource | ImageSource[];
  getModelMatrix(): number[];
};

type InitialSpatialTargetsParams = {
  // Undefined until the canvas has been measured.
  width: number | undefined;
  height: number | undefined;
  obsPoints?: ByLayer<PointsLayerData> | null;
  obsSpots?: ByLayer<SpotsLayerData> | null;
  obsSegmentations?: ByLayer<
    Omit<SegmentationsLayerData, 'obsSegmentations'> & {
      obsSegmentations?: SegmentationsLayerData['obsSegmentations'] | { instance: ImageExtent };
    }
  > | null;
  obsSegmentationsLocations?: ByChannel<ObsLocationsData> | null;
  segmentationChannelScopesByLayer?: ByLayer<string[]> | null;
  images?: ByLayer<{ image?: { instance: ImageExtent } | null }> | null;
  is3dMode: boolean;
  isReady: boolean;
};

/** The props of a tile of the bitmask MultiscaleImageLayer, as Viv passes them. */
type BitmaskTileProps = {
  tile: {
    bbox: { left: number; top: number; right: number; bottom: number };
    index: { x: number; y: number; z: number };
    zoom: number;
  };
  data: { data: ArrayLike<number>[]; width: number; height: number } | null;
  id: string;
  loader: PixelSource[];
  maxZoom: number;
  minZoom: number;
  zoomOffset: number;
};

/** The [min, max] of values, or [NaN, NaN] when there are none. */
function extentOf(values: Iterable<number>): number[] {
  const [min = NaN, max = NaN] = extent(values);
  return [min, max];
}

/**
 * Get the modelMatrix to pass to viv's VolumeLayer for a given image.
 *
 * ImageWrapper.getModelMatrix() scales an image into absolute physical units
 * (micrometers), which is the space the rest of the beta spatial stack works in
 * (see ImageWrapper.getBoundingCube, which derives the clipping-plane ranges
 * from it). But viv's VolumeLayer independently computes its own physical size
 * scaling matrix from the same metadata, and the XR3DLayer vertex shader applies
 * both of them:
 *
 *   gl_Position = proj * view * model * scale * resolution * vec4(positions, 1.);
 *
 * Passing the physical model matrix straight through therefore squares the
 * anisotropy and stretches the volume along its coarsest axis by that ratio
 * (e.g. a 1x1x2 um voxel renders twice as deep as it should). Divide viv's
 * matrix out here so that `model * scale` still equals the physical model
 * matrix, and 3D stays consistent with getBoundingCube() and with the legacy
 * spatial view, which left modelMatrix as the identity and let viv do the
 * scaling on its own.
 *
 * Note: viv compares the raw `physicalSizes[*].size` numbers and ignores units,
 * whereas ImageWrapper normalizes them to micrometers. Deriving the inverse from
 * those same `meta.physicalSizes` values keeps the cancellation exact even when
 * the two disagree.
 *
 * @param data PixelSource | PixelSource[]
 * @param modelMatrix The image's physical model matrix.
 * @returns The modelMatrix to pass to viv.VolumeLayer.
 */
export function getVolumeModelMatrix(
  data: Pick<RasterSource, 'meta'> | Pick<RasterSource, 'meta'>[],
  modelMatrix: number[] | undefined,
): Matrix4 {
  const source = Array.isArray(data) ? data[0] : data;
  const vivPhysicalSizeScalingMatrix = getPhysicalSizeScalingMatrix(source);
  const base = Array.isArray(modelMatrix) && modelMatrix.length === 16
    ? new Matrix4(modelMatrix)
    : new Matrix4().identity();
  return base.multiplyRight(vivPhysicalSizeScalingMatrix.invert());
}

/** A viv extension. The 3D extensions carry the shader snippets of their rendering mode. */
export type VivLayerExtension = LayerExtension & {
  rendering?: { _BEFORE_RENDER: string; _RENDER: string; _AFTER_RENDER: string };
};

/**
 * Get the deck.gl extensions to pass to a viv image or volume layer.
 * @param use3d Whether the layer is a VolumeLayer.
 * @param colormap The layer's colormap, if any.
 * @param renderingMode The volumetric rendering algorithm.
 * @param useTransparentColor Whether "Zero Transparent" is on.
 * @returns The extension instances.
 */
export function getVivLayerExtensions(
  use3d: boolean,
  colormap: string | null | undefined,
  renderingMode: string | undefined,
  useTransparentColor: boolean,
): VivLayerExtension[] {
  if (use3d) {
    // Is 3d
    if (colormap) {
      // Colormap: use AdditiveColormap extensions
      // Viv types the options of its extensions as a required argument.
      if (renderingMode === 'minimumIntensityProjection') {
        return [
          new viv.AdditiveColormap3DExtensions.MinimumIntensityProjectionExtension(undefined),
        ];
      }
      if (renderingMode === 'maximumIntensityProjection') {
        return [
          new viv.AdditiveColormap3DExtensions.MaximumIntensityProjectionExtension(undefined),
        ];
      }
      return [new viv.AdditiveColormap3DExtensions.AdditiveBlendExtension(undefined)];
    }
    // No colormap: use ColorPalette extensions. The projections write an
    // opaque alpha everywhere, so "Zero Transparent" needs wrapped variants.
    const wrap = useTransparentColor
      ? withTransparentColor
      : (Extension: Parameters<typeof withTransparentColor>[0]) => Extension;
    if (renderingMode === 'minimumIntensityProjection') {
      const Extension = wrap(viv.ColorPalette3DExtensions.MinimumIntensityProjectionExtension);
      return [new Extension()];
    }
    if (renderingMode === 'maximumIntensityProjection') {
      const Extension = wrap(viv.ColorPalette3DExtensions.MaximumIntensityProjectionExtension);
      return [new Extension()];
    }
    return [new viv.ColorPalette3DExtensions.AdditiveBlendExtension(undefined)];
  }
  // Not 3d
  if (colormap) {
    return [new viv.AdditiveColormapExtension()];
  }
  return [new viv.ColorPaletteExtension()];
}

export function getInitialSpatialTargets({
  width: widthOrUndefined,
  height: heightOrUndefined,
  obsPoints,
  obsSpots,
  obsSegmentations,
  obsSegmentationsLocations,
  segmentationChannelScopesByLayer,
  images,
  is3dMode: use3d,
  isReady,
}: InitialSpatialTargetsParams) {
  // An unmeasured canvas has no size.
  const width = widthOrUndefined ?? NaN;
  const height = heightOrUndefined ?? NaN;
  let globalXMin: number | null = null;
  let globalXMax: number | null = null;
  let globalYMin: number | null = null;
  let globalYMax: number | null = null;
  let globalZMin: number | null = null;
  let globalZMax: number | null = null;

  // Some backoff from completely filling the screen.
  const zoomBackoff = use3d ? 1.5 : 0.1;

  Object.values(images || {}).forEach((layerData) => {
    const imageLayerLoader = layerData?.image?.instance.getData();
    const modelMatrix = layerData?.image?.instance.getModelMatrix();

    if (imageLayerLoader) {
      const viewSize = { height, width };
      // getDefaultInitialViewState composes modelMatrix with viv's own physical
      // size scaling matrix, exactly like the VolumeLayer render path, so in 3D
      // it needs the same corrected matrix or the camera will not frame the
      // volume that actually gets drawn.
      const viewStateModelMatrix = use3d
        ? getVolumeModelMatrix(imageLayerLoader, modelMatrix)
        : new Matrix4(modelMatrix);
      // No backoff here: it is applied once to the combined extent below.
      const { target, zoom: newViewStateZoom } = viv.getDefaultInitialViewState(
        imageLayerLoader,
        viewSize,
        0,
        use3d,
        viewStateModelMatrix,
      );

      const maxExtent = Math.max(
        width / (2 ** newViewStateZoom),
        height / (2 ** newViewStateZoom),
      );
      const xMin = target[0] - maxExtent / 2;
      const xMax = target[0] + maxExtent / 2;
      const yMin = target[1] - maxExtent / 2;
      const yMax = target[1] + maxExtent / 2;
      const zMin = target[2];
      const zMax = target[2];
      globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
      globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
      globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
      globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
      globalZMin = globalZMin === null ? zMin : Math.min(globalZMin, zMin);
      globalZMax = globalZMax === null ? zMax : Math.max(globalZMax, zMax);
    }
  });

  // Segmentations
  Object.entries(obsSegmentations || {}).forEach(([layerScope, layerData]) => {
    if (layerData?.obsSegmentations && layerData?.obsSegmentationsType) {
      const { obsSegmentationsType } = layerData;
      if (obsSegmentationsType === 'polygon') {
        // Use obsLocations if available.
        const firstChannel = segmentationChannelScopesByLayer?.[layerScope]?.[0];
        const { obsLocations } = (
          firstChannel !== undefined && obsSegmentationsLocations?.[layerScope]?.[firstChannel]
        ) || {};
        if (obsLocations) {
          const [xMin, xMax] = extentOf(obsLocations.data[0]);
          const [yMin, yMax] = extentOf(obsLocations.data[1]);
          // TODO: support Z axis for obsLocations?

          globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
          globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
          globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
          globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
        } else if ('data' in layerData.obsSegmentations) {
          const polygons = layerData.obsSegmentations.data;
          // The fall back is the cells' polygon coordinates, if the original range
          // is 0 i.e the centroids are all on the same axis.
          const [xMin, xMax] = extentOf(polygons.map(poly => poly[0][0]));

          // The fall back is the first cells' polygon coordinates, if the original range
          // is 0 i.e the centroids are all on the same axis.
          const [yMin, yMax] = extentOf(polygons.map(poly => poly[0][1]));

          // TODO: support Z axis for polygon segmentations?

          globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
          globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
          globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
          globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
        }
      } else if (obsSegmentationsType === 'bitmask') {
        const hasObsLocations = false;
        if (hasObsLocations) {
          // TODO: use obsLocations if available.
        } else {
          const { obsSegmentations: bitmask } = layerData;
          const imageLayerLoader = 'instance' in bitmask ? bitmask.instance.getData() : null;
          const modelMatrix = 'instance' in bitmask ? bitmask.instance.getModelMatrix() : undefined;
          if (imageLayerLoader) {
            const viewSize = { height, width };
            // No backoff here: it is applied once to the combined extent below.
            const { target, zoom: newViewStateZoom } = viv.getDefaultInitialViewState(
              imageLayerLoader,
              viewSize,
              0,
              use3d,
              new Matrix4(modelMatrix),
            );
            const maxExtent = Math.max(
              width / (2 ** newViewStateZoom),
              height / (2 ** newViewStateZoom),
            );
            const xMin = target[0] - maxExtent / 2;
            const xMax = target[0] + maxExtent / 2;
            const yMin = target[1] - maxExtent / 2;
            const yMax = target[1] + maxExtent / 2;
            const zMin = target[2];
            const zMax = target[2];
            globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
            globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
            globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
            globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
            globalZMin = globalZMin === null ? zMin : Math.min(globalZMin, zMin);
            globalZMax = globalZMax === null ? zMax : Math.max(globalZMax, zMax);
          }
        }
      }
    }
  });

  // Points
  Object.values(obsPoints || {}).forEach((layerData) => {
    if (layerData?.obsPoints) {
      const [xMin, xMax] = extentOf(layerData.obsPoints.data[0]);
      const [yMin, yMax] = extentOf(layerData.obsPoints.data[1]);
      // TODO: support Z axis for points?

      globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
      globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
      globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
      globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
    }
  });

  // Spots
  Object.values(obsSpots || {}).forEach((layerData) => {
    if (layerData?.obsSpots) {
      const [xMin, xMax] = extentOf(layerData.obsSpots.data[0]);
      const [yMin, yMax] = extentOf(layerData.obsSpots.data[1]);
      // TODO: support Z axis for spots?

      globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
      globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
      globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
      globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
    }
  });

  if (
    !isReady
    || globalXMin === null
    || globalXMax === null
    || globalYMin === null
    || globalYMax === null
  ) {
    return {
      initialTargetX: null,
      initialTargetY: null,
      initialTargetZ: null,
      initialZoom: null,
    };
  }

  const xRange = globalXMax - globalXMin;
  const yRange = globalYMax - globalYMin;

  const initialTargetX = globalXMin + xRange / 2;
  const initialTargetY = globalYMin + yRange / 2;
  const initialTargetZ = (globalZMin === null || globalZMax === null)
    ? null
    : (globalZMin + (globalZMax - globalZMin) / 2);
  const initialZoom = Math.log2(Math.min(width / xRange, height / yRange)) - zoomBackoff;

  return {
    initialTargetX, initialTargetY, initialZoom, initialTargetZ,
  };
}

/**
 * Whether a layer should be rendered, given its `spatialLayerVisible` coordination value.
 * An unset value counts as visible, matching the layer controller's own default.
 * @param spatialLayerVisible The coordination value.
 * @returns True if the layer should be rendered.
 */
export function isLayerVisible(spatialLayerVisible: boolean | undefined | null): boolean {
  return spatialLayerVisible !== false;
}

/**
 * Get the Viv layer class to render an image with, and its loader.
 * @param data The pixel source of each resolution of the image.
 * @param use3d Whether to render the image as a volume.
 * @returns [Layer, PixelSource | PixelSource[]] tuple.
 */
export function getLayerLoaderTuple<S>(
  data: S | S[], use3d: boolean,
): [typeof viv.VolumeLayer | typeof viv.MultiscaleImageLayer | typeof viv.ImageLayer, S | S[]] {
  const loader = ((Array.isArray(data) && data.length > 1) || !Array.isArray(data))
    ? data : data[0];
  if (use3d) {
    return [viv.VolumeLayer, Array.isArray(loader) ? loader : [loader]];
  }
  const Layer = (Array.isArray(data) && data.length > 1)
    ? viv.MultiscaleImageLayer
    : viv.ImageLayer;
  return [Layer, loader];
}

export function renderSubBitmaskLayers(props: BitmaskTileProps) {
  const {
    bbox: {
      left, top, right, bottom,
    },
    index: { x, y, z },
    zoom,
  } = props.tile;
  const {
    data, id, loader,
    maxZoom,
    minZoom,
    zoomOffset,
  } = props;
  // Only render in positive coorinate system
  if ([left, bottom, right, top].some(v => v < 0) || !data) {
    return null;
  }
  const base = loader[0];
  const [height, width] = loader[0].shape.slice(-2);
  // Tiles are exactly fitted to have height and width such that their bounds
  // match that of the actual image (not some padded version).
  // Thus the right/bottom given by deck.gl are incorrect since
  // they assume tiles are of uniform sizes, which is not the case for us.
  const bounds = [
    left,
    data.height < base.tileSize ? height : bottom,
    data.width < base.tileSize ? width : right,
    top,
  ];
  return new BitmaskLayer(props, {
    channelData: data,
    // Do not inherit the Viv extensions (e.g., ColorPaletteExtension)
    // that MultiscaleImageLayer passes to sublayers by default,
    // since the bitmask layers use their own shaders.
    extensions: [],
    // Uncomment to help debugging - shades the tile being hovered over.
    // autoHighlight: true,
    // highlightColor: [80, 80, 80, 50],
    // Shared props with BitmapLayer:
    bounds,
    id: `sub-layer-${bounds}-${id}`,
    tileId: { x, y, z },
    // The zoom/maxZoom values are used in the computation
    // of the scale factor for the stroke width.
    zoom,
    minZoom,
    maxZoom,
    zoomOffset, // TODO: figure out if this needs to be used or not
  });
}

/** The parts of a deck.gl picking info that getHoverData reads. */
export type HoverInfo = {
  coordinate?: number[] | null;
  // -1 when no object is picked.
  index: number;
  sourceLayer?: { id: string } | null;
  // Set by the tile layers.
  tile?: {
    content?: unknown;
    bbox: TileBbox | { west: number; north: number; east: number; south: number };
    index: { z: number };
  } | null;
};

/** The hovered point of a tile of a tiled points layer. */
export type TiledPointHoverData = {
  pointIndex: number;
  x?: number;
  y?: number;
  featureIndex?: number;
};

/**
 * The hovered data: the pixel values (one per channel) of image and bitmask layers,
 * the polygon index (as an array of one channel) of polygon layers,
 * the spot or point index, or the hovered point of a tiled points layer.
 */
export type HoverData = number[] | number | TiledPointHoverData | null;

/** The data of a tile of a tiled points layer. */
type PointsTileContent = {
  src?: {
    x?: ArrayLike<number>;
    y?: ArrayLike<number>;
    featureIndices?: ArrayLike<number> | null;
  };
};

/** The data of a tile of a multiscale image or bitmask layer: one array per channel. */
type PixelTileContent = { data: ArrayLike<number>[]; width: number };

export function getHoverData(hoverInfo: HoverInfo, layerType: HoverLayerType): HoverData {
  const {
    coordinate, sourceLayer: layer, tile, index,
  } = hoverInfo;
  if (layerType === 'segmentation-bitmask' || layerType === 'image' || layerType === 'point') {
    if (coordinate && layer && layer.id.startsWith('Tiled') && tile?.content) {
      if (layerType === 'point') {
        if (index < 0) {
          return null;
        }
        const { src } = tile.content as PointsTileContent;
        return {
          pointIndex: index,
          x: src?.x?.[index],
          y: src?.y?.[index],
          featureIndex: src?.featureIndices?.[index],
        };
      }
      // Adapted from https://github.com/hms-dbmi/viv/blob/2b28cc1db6ad1dacb44e6b1cd145ae90c46a2ef3/packages/viewers/src/VivViewer.jsx#L209
      const { data, width } = tile.content as PixelTileContent;
      if (!('left' in tile.bbox)) {
        return null;
      }
      const { left, top } = tile.bbox;
      // Tiled layer needs a custom layerZoomScale.
      // The zoomed out layer needs to use the fixed zoom at which it is rendered.
      const layerZoomScale = Math.max(1, 2 ** Math.round(-tile.index.z));
      const dataCoords = [
        Math.floor((coordinate[0] - left) / layerZoomScale),
        Math.floor((coordinate[1] - top) / layerZoomScale),
      ];
      const coords = dataCoords[1] * width + dataCoords[0];
      return data.map(d => d[coords]);
    }
  }
  if (layerType === 'segmentation-polygon' || layerType === 'spot' || layerType === 'point') {
    // Index 0 is the first polygon, spot, or point.
    if (index >= 0) {
      if (layerType === 'segmentation-polygon') {
        // To match 'segmentation-bitmask', we return an array of one index per channel.
        // For 'segmentation-polygon', we assume one channel per layer.
        return [index];
      }
      return index;
    }
  }
  return null;
}
