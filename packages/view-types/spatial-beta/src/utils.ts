/* eslint-disable no-plusplus */
import { Matrix4 } from 'math.gl';
import {
  viv, BitmaskLayerBeta as BitmaskLayer, withTransparentColor,
} from '@vitessce/gl';
import { getPhysicalSizeScalingMatrix } from '@vitessce/spatial-utils';
import { extent } from 'd3-array';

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
export function getVolumeModelMatrix(data: Record<string, unknown> | Record<string, unknown>[], modelMatrix: number[] | undefined): Matrix4 {
  const source = Array.isArray(data) ? data[0] : data;
  const vivPhysicalSizeScalingMatrix = getPhysicalSizeScalingMatrix(source);
  const base = Array.isArray(modelMatrix) && modelMatrix.length === 16
    ? new Matrix4(modelMatrix)
    : new Matrix4().identity();
  return base.multiplyRight(vivPhysicalSizeScalingMatrix.invert());
}

/**
 * Get the deck.gl extensions to pass to a viv image or volume layer.
 * @param {boolean} use3d Whether the layer is a VolumeLayer.
 * @param {string|null} colormap The layer's colormap, if any.
 * @param {string} renderingMode The volumetric rendering algorithm.
 * @param {boolean} useTransparentColor Whether "Zero Transparent" is on.
 * @returns {object[]} The extension instances.
 */
export function getVivLayerExtensions(use3d, colormap, renderingMode, useTransparentColor) {
  if (use3d) {
    // Is 3d
    if (colormap) {
      // Colormap: use AdditiveColormap extensions
      if (renderingMode === 'minimumIntensityProjection') {
        return [new viv.AdditiveColormap3DExtensions.MinimumIntensityProjectionExtension()];
      }
      if (renderingMode === 'maximumIntensityProjection') {
        return [new viv.AdditiveColormap3DExtensions.MaximumIntensityProjectionExtension()];
      }
      return [new viv.AdditiveColormap3DExtensions.AdditiveBlendExtension()];
    }
    // No colormap: use ColorPalette extensions. The projections write an
    // opaque alpha everywhere, so "Zero Transparent" needs wrapped variants.
    const wrap = useTransparentColor ? withTransparentColor : (Extension => Extension);
    if (renderingMode === 'minimumIntensityProjection') {
      const Extension = wrap(viv.ColorPalette3DExtensions.MinimumIntensityProjectionExtension);
      return [new Extension()];
    }
    if (renderingMode === 'maximumIntensityProjection') {
      const Extension = wrap(viv.ColorPalette3DExtensions.MaximumIntensityProjectionExtension);
      return [new Extension()];
    }
    return [new viv.ColorPalette3DExtensions.AdditiveBlendExtension()];
  }
  // Not 3d
  if (colormap) {
    return [new viv.AdditiveColormapExtension()];
  }
  return [new viv.ColorPaletteExtension()];
}

export function getInitialSpatialTargets({
  width,
  height,
  obsPoints,
  obsSpots,
  obsSegmentations,
  obsSegmentationsLocations,
  segmentationChannelScopesByLayer,
  images,
  is3dMode: use3d,
  isReady,
}) {
  let globalXMin = null;
  let globalXMax = null;
  let globalYMin = null;
  let globalYMax = null;
  let globalZMin = null;
  let globalZMax = null;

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
        const { obsLocations } = obsSegmentationsLocations?.[layerScope]?.[firstChannel] || {};
        const hasObsLocations = Boolean(obsLocations);
        if (hasObsLocations) {
          const [xMin, xMax] = extent(obsLocations.data[0]);
          const [yMin, yMax] = extent(obsLocations.data[1]);
          // TODO: support Z axis for obsLocations?

          globalXMin = globalXMin === null ? xMin : Math.min(globalXMin, xMin);
          globalXMax = globalXMax === null ? xMax : Math.max(globalXMax, xMax);
          globalYMin = globalYMin === null ? yMin : Math.min(globalYMin, yMin);
          globalYMax = globalYMax === null ? yMax : Math.max(globalYMax, yMax);
        } else {
          // The fall back is the cells' polygon coordinates, if the original range
          // is 0 i.e the centroids are all on the same axis.
          const [xMin, xMax] = extent(layerData.obsSegmentations.data, poly => poly[0][0]);

          // The fall back is the first cells' polygon coordinates, if the original range
          // is 0 i.e the centroids are all on the same axis.
          const [yMin, yMax] = extent(layerData.obsSegmentations.data, poly => poly[0][1]);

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
          const imageLayerLoader = layerData?.obsSegmentations?.instance.getData();
          const modelMatrix = layerData?.obsSegmentations?.instance.getModelMatrix();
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
      const [xMin, xMax] = extent(layerData.obsPoints.data[0]);
      const [yMin, yMax] = extent(layerData.obsPoints.data[1]);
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
      const [xMin, xMax] = extent(layerData.obsSpots.data[0]);
      const [yMin, yMax] = extent(layerData.obsSpots.data[1]);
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
  const zRange = globalZMax - globalZMin;

  const initialTargetX = globalXMin + xRange / 2;
  const initialTargetY = globalYMin + yRange / 2;
  const initialTargetZ = (globalZMin === null || globalZMax === null)
    ? null
    : (globalZMin + zRange / 2);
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
 * Make a subtitle for the spatial component.
 * @param data PixelSource | PixelSource[]
 * @returns [Layer, PixelSource | PixelSource[]] tuple.
 */
export function getLayerLoaderTuple(data: Record<string, unknown>, use3d): unknown[] {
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

export function renderSubBitmaskLayers(props) {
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
