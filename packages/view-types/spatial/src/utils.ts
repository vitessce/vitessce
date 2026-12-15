/* eslint-disable no-plusplus */
import shortNumber from 'short-number';
import { Matrix4 } from 'math.gl';
import { viv, BitmaskLayer } from '@vitessce/gl';
import { DEFAULT_LAYER_TYPE_ORDERING } from '@vitessce/spatial-utils';
import { extent } from 'd3-array';
import {
  pluralize as plur,
  commaNumber,
} from '@vitessce/utils';
import type {
  MatrixResult, PixelSource, SpatialImageLoader, SpatialSegmentationsData,
} from './types.js';

type SpatialTargets = {
  initialTargetX: number | null;
  initialTargetY: number | null;
  initialTargetZ: number | null;
  initialZoom: number | null;
};

/** The props of a tile of the bitmask MultiscaleImageLayer, as Viv passes them. */
type BitmaskTileProps = {
  tile: {
    bbox: { left: number; top: number; right: number; bottom: number };
    index: { x: number; y: number; z: number };
  };
  data: { data: ArrayLike<number>[]; width: number; height: number } | null;
  id: string;
  loader: PixelSource[];
};

/** The [min, max] of values, or [NaN, NaN] when there are none. */
function extentOf(values: Iterable<number>): number[] {
  const [min = NaN, max = NaN] = extent(values);
  return [min, max];
}

/**
 * Sort spatial layer definition array,
 * to keep the ordering in the layer controller
 * consistent.
 * Intended to be used with auto-initialized layer
 * definition arrays only, as a pre-defined layer array
 * should not be re-ordered.
 * @param layers Array of layer definition objects.
 * Object must have a .type property.
 */
export function sortLayers<L extends { type: string }>(layers: L[]) {
  return layers.sort((a, b) => (
    DEFAULT_LAYER_TYPE_ORDERING.indexOf(a.type) - DEFAULT_LAYER_TYPE_ORDERING.indexOf(b.type)
  ));
}

/**
 * Make a subtitle for the spatial component.
 * @returns The subtitle string,
 * with info about items with zero counts omitted.
 */
export function makeSpatialSubtitle({
  observationsCount, observationsLabel,
  subobservationsCount, subobservationsLabel,
  locationsCount,
}: {
  observationsCount: number;
  observationsLabel: string;
  subobservationsCount: number;
  subobservationsLabel: string;
  locationsCount: number;
}): string {
  const parts = [];
  if (subobservationsCount > 0) {
    let part = `${commaNumber(subobservationsCount)} ${plur(subobservationsLabel, subobservationsCount)}`;
    if (locationsCount > 0) {
      part += ` at ${shortNumber(locationsCount)} locations`;
    }
    parts.push(part);
  }
  if (observationsCount > 0) {
    parts.push(`${commaNumber(observationsCount)} ${plur(observationsLabel, observationsCount)}`);
  }
  return parts.join(', ');
}

export function getInitialSpatialTargets({
  width,
  height,
  obsCentroids,
  obsSegmentations,
  obsSegmentationsType,
  imageLayerLoaders,
  useRaster,
  use3d,
  modelMatrices,
}: {
  // Undefined until the canvas is measured.
  width: number | undefined;
  height: number | undefined;
  obsCentroids: MatrixResult | null | undefined;
  obsSegmentations: SpatialSegmentationsData['obsSegmentations'];
  obsSegmentationsType: string | null | undefined;
  imageLayerLoaders: SpatialImageLoader[];
  useRaster: boolean;
  use3d: boolean | undefined;
  modelMatrices: (number[] | undefined)[];
}): SpatialTargets {
  let initialTargetX = -Infinity;
  let initialTargetY = -Infinity;
  let initialTargetZ: number | null = -Infinity;
  let initialZoom = -Infinity;
  // NaN until the canvas is measured, as with undefined in the math below.
  const viewWidth = width ?? NaN;
  const viewHeight = height ?? NaN;
  const polygons = (obsSegmentations && 'data' in obsSegmentations)
    ? obsSegmentations.data
    : null;
  // Some backoff from completely filling the screen.
  const zoomBackoff = use3d ? 1.5 : 0.1;
  if (imageLayerLoaders.length > 0 && useRaster) {
    for (let i = 0; i < imageLayerLoaders.length; i += 1) {
      const viewSize = { height: viewHeight, width: viewWidth };
      const { target, zoom: newViewStateZoom } = viv.getDefaultInitialViewState(
        imageLayerLoaders[i].data,
        viewSize,
        zoomBackoff,
        use3d,
        new Matrix4(modelMatrices[i]),
      );
      if (target[0] > initialTargetX) {
        // eslint-disable-next-line prefer-destructuring
        initialTargetX = target[0];
        initialZoom = newViewStateZoom;
      }
      if (target[1] > initialTargetY) {
        // eslint-disable-next-line prefer-destructuring
        initialTargetY = target[1];
        initialZoom = newViewStateZoom;
      }
      if (initialTargetZ !== null && target[2] > initialTargetZ) {
        // eslint-disable-next-line prefer-destructuring
        initialTargetZ = target[2];
        initialZoom = newViewStateZoom;
      } else {
        initialTargetZ = null;
      }
    }
  } else if (!useRaster && (
    (obsSegmentationsType === 'polygon' && obsSegmentations)
    || (!obsSegmentations && obsCentroids) // For backwards compatibility (diamond case).
  )) {
    // Without data, NaN, as with undefined extents in the math below.
    let xExtent = [NaN, NaN];
    let yExtent = [NaN, NaN];
    let xRange = NaN;
    let yRange = NaN;
    if (obsCentroids) {
      xExtent = extentOf(obsCentroids.data[0]);
      yExtent = extentOf(obsCentroids.data[1]);
      xRange = xExtent[1] - xExtent[0];
      yRange = yExtent[1] - yExtent[0];
    }
    if (polygons && (!obsCentroids || xRange === 0)) {
      // The fall back is the cells' polygon coordinates, if the original range
      // is 0 i.e the centroids are all on the same axis.
      xExtent = extentOf(polygons.map(poly => poly[0][0]));
      xRange = xExtent[1] - xExtent[0];
    }
    if (polygons && (!obsCentroids || yRange === 0)) {
      // The fall back is the first cells' polygon coordinates, if the original range
      // is 0 i.e the centroids are all on the same axis.
      yExtent = extentOf(polygons.map(poly => poly[0][1]));
      yRange = yExtent[1] - yExtent[0];
    }
    initialTargetX = xExtent[0] + xRange / 2;
    initialTargetY = yExtent[0] + yRange / 2;
    initialTargetZ = null;
    initialZoom = Math.log2(Math.min(viewWidth / xRange, viewHeight / yRange)) - zoomBackoff;
  } else {
    return {
      initialTargetX: null, initialTargetY: null, initialTargetZ: null, initialZoom: null,
    };
  }
  return {
    initialTargetX, initialTargetY, initialZoom, initialTargetZ,
  };
}

export function renderSubBitmaskLayers(props: BitmaskTileProps) {
  const {
    bbox: {
      left, top, right, bottom,
    },
    index: { x, y, z },
  } = props.tile;
  const {
    data, id, loader,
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
  });
}

export const HOVER_MODE = {
  CELL_LAYER: 'cell_layer_hover',
  MOLECULE_LAYER: 'molecule_layer_hover',
} as const;

export type HoverMode = typeof HOVER_MODE[keyof typeof HOVER_MODE];

/**
 * Get the obs ID from the hover data of a layer.
 * Polygon and molecule layers hover the obs ID, while bitmask layers hover
 * the pixel value of each channel, which is the obs ID as a number
 * (or zero for the background).
 * @param hoverData The hovered values.
 * @returns The obs ID, or null.
 */
export function getObsIdFromHoverData(hoverData: (string | number)[] | null): string | null {
  // TODO: When there is support for multiple segmentation channels that may
  // contain different obsTypes, then do not hard-code the zeroth channel.
  const obsId = hoverData?.[0];
  return obsId ? String(obsId) : null;
}
