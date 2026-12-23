import { isEqual } from 'lodash-es';
import { Matrix4 } from 'math.gl';
import { divide, compare, unit } from 'mathjs';
import type { Unit } from 'mathjs';
import { VIEWER_PALETTE, getAllocationBudgetBytes } from '@vitessce/utils';
import { GLOBAL_LABELS, DEFAULT_RASTER_LAYER_PROPS } from '@vitessce/constants-internal';
import { log } from '@vitessce/globals';
import type { CoordinateTransformation, NgffAxis, NgffDataset } from '@vitessce/types';
import { getMultiSelectionStats } from './layer-controller.js';
import type { RasterSource } from './layer-controller.js';
import { DAG } from './dag.js';

export type ImageSource = RasterSource & { dtype: string };
export type ImageLoader = { data: ImageSource | ImageSource[] };

// For images/labels, multiscales[0] from .zattrs.
// For shapes/points, { axes, coordinateTransformations } from .zattrs.
export type SpatialDataNgffMetadata = {
  axes?: (string | NgffAxis)[];
  coordinateTransformations?: CoordinateTransformation[];
  datasets?: NgffDataset[];
  name?: string;
  version?: string;
};

export type RasterLayerMeta = {
  name: string;
  channels?: Record<string, unknown>[];
  metadata?: {
    isBitmask?: boolean;
    transform?: { matrix?: number[]; scale?: unknown; translate?: unknown };
  };
  loaderCreator: () => Promise<ImageLoader>;
};

type LayerChannel = {
  selection: Record<string, number>;
  color: number[];
  visible: boolean;
  slider: number[];
};

function getPhysicalSizes(source: ImageSource): Unit[] {
  const { x, y, z } = source.meta?.physicalSizes ?? {};
  const sizes = [
    unit(`${x?.size} ${x?.unit}`.replace('µ', 'u')),
    unit(`${y?.size} ${y?.unit}`.replace('µ', 'u')),
  ];
  if (z?.size) {
    sizes.push(unit(`${z.size} ${z.unit}`.replace('µ', 'u')));
  }
  return sizes;
}

/**
 * Get a representative PixelSource from a loader object returned from
 * the Vitessce imaging loaders
 * @param loader { data: (PixelSource[]|PixelSource), metadata, channels } object
 * @param level Level of the multiscale loader from which to get a PixelSource
 * @returns PixelSource object
 */
export function getSourceFromLoader(loader: ImageLoader, level?: number): ImageSource {
  const { data } = loader;
  const source = Array.isArray(data) ? data[(level || data.length - 1)] : data;
  return source;
}

export const getStatsForResolution = (loader: RasterSource[], resolution: number) => {
  const { shape, labels } = loader[resolution];
  const height = shape[labels.indexOf('y')];
  const width = shape[labels.indexOf('x')];
  const depth = shape[labels.indexOf('z')];

  const dims = Object.fromEntries(
    labels.map((label, i) => ([label, shape[i]])),
  );

  // eslint-disable-next-line no-bitwise
  const depthDownsampled = Math.max(1, depth >> resolution);
  // Check memory allocation limits for Float32Array (used in XR3DLayer for rendering)
  const totalBytes = 4 * height * width * depthDownsampled;
  return {
    height, width, depth, depthDownsampled, totalBytes, dims,
  };
};

export const canLoadResolution = (loader: RasterSource[], resolution: number) => {
  const {
    totalBytes, height, width, depthDownsampled,
  } = getStatsForResolution(
    loader,
    resolution,
  );
  const maxSize = getAllocationBudgetBytes();
  // 2048 is a normal texture size limit although some browsers go larger.
  return (
    totalBytes < maxSize
    && height <= 2048
    && width <= 2048
    && depthDownsampled <= 2048
  );
};

/**
 * Helper method to determine whether pixel data is interleaved and rgb or not.
 */
export function isRgb(loader: ImageLoader, channels: { color?: number[] }[] | null) {
  const source = getSourceFromLoader(loader);
  const { shape, dtype, labels } = source;
  const channelSize = shape[(labels.includes('channel') ? labels.indexOf('channel') : labels.indexOf('c'))];
  if (channelSize === 3 && dtype === 'Uint8') {
    return true;
  }
  if (channels && channels.length === 3
    && isEqual(channels[0].color, [255, 0, 0])
    && isEqual(channels[1].color, [0, 255, 0])
    && isEqual(channels[2].color, [0, 0, 255])
  ) {
    return true;
  }
  return false;
}

// From spatial/utils.js

export function physicalSizeToMatrix(
  xSize: number | undefined,
  ySize: number | undefined,
  zSize: number | undefined,
  xUnit: string | undefined,
  yUnit: string | undefined,
  zUnit: string | undefined,
) {
  const hasZPhyscialSize = Boolean(zSize) && Boolean(zUnit);
  const hasYPhyscialSize = Boolean(ySize) && Boolean(yUnit);
  const hasXPhyscialSize = Boolean(xSize) && Boolean(xUnit);
  if (!hasXPhyscialSize || !hasYPhyscialSize) {
    return (new Matrix4()).identity();
  }
  const sizes = [
    unit(`${xSize} ${xUnit}`.replace('µ', 'u')),
    unit(`${ySize} ${yUnit}`.replace('µ', 'u')),
  ];
  if (hasZPhyscialSize) {
    sizes.push(unit(`${zSize} ${zUnit}`.replace('µ', 'u')));
  }
  // Find the ratio of the sizes to get the scaling factor.
  // Dividing two lengths gives a number.
  const scale = sizes.map(i => divide(i, unit('1 um')) as number);

  // TODO: is this still needed
  // sizes are special objects with own equals method - see `unit` in declaration
  // This messess the dimensions when the x & y are little different (e.g., for the geomx data)
  // if (!sizes[0].equals(sizes[1])) {
  //   // Handle scaling in the Y direction for non-square pixels
  //   scale[1] = divide(sizes[1], sizes[0]);
  // }
  // END TODO: is this still needed

  // Add in z dimension needed for Matrix4 scale API.
  if (!scale[2]) {
    scale[2] = 1;
  }
  // no need to store/use identity scaling
  if (isEqual(scale, [1, 1, 1])) {
    return (new Matrix4()).identity();
  }
  return new Matrix4().scale([...scale]);
}

function getMetaWithTransformMatrices(
  imageMeta: RasterLayerMeta[],
  imageLoaders: ImageLoader[],
): RasterLayerMeta[] {
  // Do not fill in transformation matrices if any of the layers specify one.
  const sources = imageLoaders.map(loader => getSourceFromLoader(loader));
  if (
    imageMeta.map(meta => meta?.metadata?.transform?.matrix
      || meta?.metadata?.transform?.scale
      || meta?.metadata?.transform?.translate).some(Boolean)
    || sources.every(
      source => !source.meta?.physicalSizes?.x || !source.meta?.physicalSizes?.y,
    )
  ) {
    return imageMeta;
  }
  const sourceSizes = sources.map(getPhysicalSizes);
  // Get the minimum physical size of each axis among all the current images.
  const minPhysicalSize = [0, 1, 2].map(axis => sourceSizes.reduce<Unit | undefined>(
    (min, sizes) => {
      const size = sizes[axis];
      return (min === undefined || (size !== undefined && compare(size, min) === -1))
        ? size : min;
    },
    undefined,
  ));
  const imageMetaWithTransform = imageMeta.map((meta, j) => {
    const sizes = sourceSizes[j];
    // Find the ratio of the sizes to get the scaling factor.
    // Dividing two lengths gives a number.
    const scale = sizes.map((size, k) => divide(size, minPhysicalSize[k] ?? size) as number);
    // sizes are special objects with own equals method - see `unit` in declaration
    if (!sizes[0].equals(sizes[1])) {
      // Handle scaling in the Y direction for non-square pixels
      scale[1] = divide(sizes[1], sizes[0]) as number;
    }
    // Add in z dimension needed for Matrix4 scale API.
    if (!scale[2]) {
      scale[2] = 1;
    }
    // no need to store/use identity scaling
    if (isEqual(scale, [1, 1, 1])) {
      return meta;
    }
    // Make sure to scale the z direction by one.
    const matrix = new Matrix4().scale([...scale]);
    const newMeta = { ...meta };
    newMeta.metadata = {
      ...newMeta.metadata,
      // We don't want to store matrix objects in the view config.
      transform: { matrix: Array.from(matrix) },
    };
    return newMeta;
  });
  return imageMetaWithTransform;
}

/**
 * Return the midpoint of the global dimensions.
 * @param source PixelSource object from Viv
 * @returns The selection.
 */
function getDefaultGlobalSelection(source: RasterSource): Record<string, number> {
  const globalIndices = source.labels
    .filter(dim => GLOBAL_LABELS.includes(dim));
  const selection: Record<string, number> = {};
  globalIndices.forEach((dim) => {
    selection[dim] = Math.floor(
      (source.shape[source.labels.indexOf(dim)] || 0) / 2,
    );
  });
  return selection;
}

/**
 * Create a default selection using the midpoint of the available global dimensions,
 * and then the first four available selections from the first selectable channel.
 * @param source PixelSource object from Viv
 * @returns The selection.
 */
function buildDefaultSelection(source: RasterSource): Record<string, number>[] {
  const selection = [];
  const globalSelection = getDefaultGlobalSelection(source);
  // First non-global dimension with some sort of selectable values
  const firstNonGlobalDimension = source.labels.filter(
    dim => !GLOBAL_LABELS.includes(dim)
      && source.shape[source.labels.indexOf(dim)],
  )[0];
  for (let i = 0; i < Math.min(4, source.shape[
    source.labels.indexOf(firstNonGlobalDimension)
  ]); i += 1) {
    selection.push(
      {
        [firstNonGlobalDimension]: i,
        ...globalSelection,
      },
    );
  }
  return selection;
}

/**
 * @param shape loader shape
 */
export function isInterleaved(shape: Array<number>) {
  const lastDimSize = shape[shape.length - 1];
  return lastDimSize === 3 || lastDimSize === 4;
}

/**
 * Initialize the channel selections for an individual layer.
 * @param loader A viv loader instance with channel names appended by Vitessce loaders
 * of the form { data: (PixelSource[]|PixelSource), metadata: Object, channels }
 * @returns An array of selected channels with default
 * domain/slider settings.
 */
export async function initializeLayerChannels(
  loader: ImageLoader, use3d = false,
): Promise<LayerChannel[]> {
  const result: LayerChannel[] = [];
  const source = getSourceFromLoader(loader);
  // Add channel automatically as the first avaialable value for each dimension.
  let defaultSelection = buildDefaultSelection(source);
  defaultSelection = isInterleaved(source.shape)
    ? [{ ...defaultSelection[0], c: 0 }] : defaultSelection;
  const stats = await getMultiSelectionStats({
    loader: loader.data, selections: defaultSelection, use3d,
  });

  const domains = isRgb(loader, null)
    ? [[0, 255], [0, 255], [0, 255]]
    : stats.domains;
  const colors = isRgb(loader, null)
    ? [[255, 0, 0], [0, 255, 0], [0, 0, 255]]
    : null;
  const sliders = isRgb(loader, null)
    ? [[0, 255], [0, 255], [0, 255]]
    : stats.sliders;

  defaultSelection.forEach((selection, i) => {
    const domain = domains[i];
    const slider = sliders[i];
    const channel = {
      selection,
      // eslint-disable-next-line no-nested-ternary
      color: colors ? colors[i]
        : defaultSelection.length !== 1
          ? VIEWER_PALETTE[i] : [255, 255, 255],
      visible: true,
      slider: slider || domain,
    };
    result.push(channel);
  });
  return result;
}

/**
 * Given a set of image layer loader creator functions,
 * create loader objects for an initial layer or set of layers,
 * which will be selected based on default values predefined in
 * the image data file or otherwise by a heuristic
 * (the midpoint of the layers array).
 * @param rasterLayers A list of layer metadata objects with
 * shape { name, type, url, createLoader }.
 * @param rasterRenderLayers A list of default raster layers. Optional.
 */
/** A layer of the spatialImageLayer coordination value. */
type AutoImageLayerDef = {
  type: 'bitmask' | 'raster';
  /** The index of the image in the list of images. */
  index: number;
} & Record<string, unknown>;

export async function initializeRasterLayersAndChannels(
  rasterLayers: RasterLayerMeta[],
  rasterRenderLayers: (string[] | null),
  usePhysicalSizeScaling: boolean,
) {
  const nextImageLoaders: ImageLoader[] = [];
  let nextImageMetaAndLayers: RasterLayerMeta[] = [];
  const autoImageLayerDefPromises: Promise<AutoImageLayerDef>[] = [];

  // Start all loader creators immediately.
  // Reference: https://eslint.org/docs/rules/no-await-in-loop
  const loaders = await Promise.all(rasterLayers.map(layer => layer.loaderCreator()));

  for (let i = 0; i < rasterLayers.length; i++) {
    const layer = rasterLayers[i];
    const loader = loaders[i];
    nextImageLoaders[i] = loader;
    nextImageMetaAndLayers[i] = layer;
  }
  if (usePhysicalSizeScaling) {
    nextImageMetaAndLayers = getMetaWithTransformMatrices(nextImageMetaAndLayers, nextImageLoaders);
  }
  // No layers were pre-defined so set up the default image layers.
  if (!rasterRenderLayers) {
    // Midpoint of images list as default image to show.
    const layerIndex = Math.floor(rasterLayers.length / 2);
    const loader = nextImageLoaders[layerIndex];
    const autoImageLayerDefPromise = initializeLayerChannels(loader)
      .then((channels): AutoImageLayerDef => ({
        type: nextImageMetaAndLayers[layerIndex]?.metadata?.isBitmask ? 'bitmask' : 'raster',
        index: layerIndex,
        ...DEFAULT_RASTER_LAYER_PROPS,
        channels: channels.map((channel, j) => ({
          ...channel,
          ...(nextImageMetaAndLayers[layerIndex].channels
            ? nextImageMetaAndLayers[layerIndex].channels[j] : {}),
        })),
        modelMatrix: nextImageMetaAndLayers[layerIndex]?.metadata?.transform?.matrix,
        transparentColor: layerIndex > 0 ? [0, 0, 0] : null,
      }));
    autoImageLayerDefPromises.push(autoImageLayerDefPromise);
  } else {
    // The renderLayers parameter is a list of layer names to show by default.
    const globalIndicesOfRenderLayers = rasterRenderLayers
      .map(imageName => rasterLayers.findIndex(image => image.name === imageName));
    for (let i = 0; i < globalIndicesOfRenderLayers.length; i++) {
      const layerIndex = globalIndicesOfRenderLayers[i];
      const loader = nextImageLoaders[layerIndex];
      const autoImageLayerDefPromise = initializeLayerChannels(loader)
        // eslint-disable-next-line no-loop-func
        .then((channels): AutoImageLayerDef => ({
          type: nextImageMetaAndLayers[layerIndex]?.metadata?.isBitmask ? 'bitmask' : 'raster',
          index: layerIndex,
          ...DEFAULT_RASTER_LAYER_PROPS,
          channels: channels.map((channel, j) => ({
            ...channel,
            ...(nextImageMetaAndLayers[layerIndex].channels
              ? nextImageMetaAndLayers[layerIndex].channels[j] : {}),
          })),
          domainType: 'Min/Max',
          modelMatrix: nextImageMetaAndLayers[layerIndex]?.metadata?.transform?.matrix,
          transparentColor: i > 0 ? [0, 0, 0] : null,
        }));
      autoImageLayerDefPromises.push(autoImageLayerDefPromise);
    }
  }

  const autoImageLayerDefs = await Promise.all(autoImageLayerDefPromises);
  return [autoImageLayerDefs, nextImageLoaders, nextImageMetaAndLayers] as const;
}

function getDefaultAxisType(name: string) {
  if (name === 't') return 'time';
  if (name === 'c') return 'channel';
  return 'space';
}

// Reference: https://github.com/hms-dbmi/vizarr/blob/ade9d5d71bbedc8c20357c5310557ff9a0c59ac5/src/utils.ts#LL114-L142C2
export function getNgffAxes(
  firstMultiscalesAxes?: (string | NgffAxis)[] | null,
): { name: string; type: string }[] {
  // Returns axes in the latest v0.4+ format.
  // defaults for v0.1 & v0.2
  const defaultAxes = [
    { type: 'time', name: 't' },
    { type: 'channel', name: 'c' },
    { type: 'space', name: 'z' },
    { type: 'space', name: 'y' },
    { type: 'space', name: 'x' },
  ];
  let axes = defaultAxes;
  // v0.3 & v0.4+
  if (firstMultiscalesAxes) {
    axes = firstMultiscalesAxes.map((axis) => {
      // axis may be string 'x' (v0.3) or object
      if (typeof axis === 'string') {
        return { name: axis, type: getDefaultAxisType(axis) };
      }
      const { name, type } = axis;
      return { name, type: type ?? getDefaultAxisType(name) };
    });
  }
  return axes;
}

export function getNgffAxesForTiff(dimOrder: string) {
  return dimOrder
    .toLowerCase()
    .split('')
    .map(name => ({
      name,
      type: getDefaultAxisType(name),
    }));
}

/**
 * Get a 4x4 matrix that swaps axes.
 * TODO: add unit tests.
 * @return 4x4 matrix that swaps axes.
 */
export function getSwapAxesMatrix(inputAxes: string[], outputAxes: string[]): number[][] {
  const size = inputAxes.length;
  if (!(size === 2 || size === 3)) {
    throw new Error(`Expected input and output axes to have 2 or 3 elements, got ${size}.`);
  }

  // Initialize a 4x4 matrix.
  const matrix = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, (size === 2 ? 1 : 0), 0], // In 2D, leave Z unchanged.
    [0, 0, 0, 1],
  ];

  // Fill linear transformation (top-left 3x3)
  // Iterate over output rows.
  for (let outRow = 0; outRow < size; outRow++) {
    // Get the axis name for the current output row.
    const axis = outputAxes[outRow];
    const inCol = inputAxes.indexOf(axis);
    if (inCol === -1) {
      throw new Error(`Axis "${axis}" not found in inputAxes`);
    }
    matrix[outRow][inCol] = 1;
  }

  return matrix;
}

/**
 * Convert an array of coordinateTransformations objects to a 16-element
 * plain JS array using Matrix4 linear algebra transformation functions.
 * @param coordinateTransformations List of objects matching the
 * OME-NGFF v0.4 coordinateTransformations spec.
 * @param axes Axes in OME-NGFF v0.4 format, objects
 * with { type, name }.
 * @returns Array of 16 numbers representing the Matrix4.
 */
export function coordinateTransformationsToMatrix(
  coordinateTransformations: CoordinateTransformation[] | null | undefined,
  axes: NgffAxis[] | undefined,
): Matrix4 {
  let mat = (new Matrix4()).identity();
  if (coordinateTransformations && axes) {
    // Get the indices of the objects corresponding to  X, Y, and Z from `axes`.
    const xyzIndices = ['x', 'y', 'z'].map(name => axes.findIndex(axisObj => axisObj.type === 'space' && axisObj.name === name));
    // Apply each transformation sequentially and in order according to the OME-NGFF v0.4 spec.
    // Reference: https://ngff.openmicroscopy.org/0.4/#trafo-md
    coordinateTransformations.forEach((transform) => {
      if (transform.type === 'affine') {
        const { affine, input, output } = transform;

        // This is needed since axes can include "c" for example.
        const excludeEntries = input.axes
          .flatMap((axis, i) => (axis.type !== 'space' ? [i] : []));

        // We only want to keep the affine transformation entries for the spatial axes.
        const filteredAffine = affine
          .filter((_, i) => !excludeEntries.includes(i))
          .map(row => row.filter((_, i) => !excludeEntries.includes(i)));

        // TODO: if there was some affine transformation for the "c" axis, warn/error.

        const spatialInputAxes = input.axes.filter(axis => axis.type === 'space');
        const spatialOutputAxes = output.axes.filter(axis => axis.type === 'space');

        const inputAxisNames = spatialInputAxes.map(axis => axis.name);
        const outputAxisNames = spatialOutputAxes.map(axis => axis.name);

        if (spatialInputAxes.length === 3) { // 3D case
          const nextMat = (new Matrix4()).fromArray([
            ...filteredAffine[0],
            ...filteredAffine[1],
            ...filteredAffine[2],
            0, 0, 0, 1,
          ]);
          mat = mat.multiplyLeft(nextMat);

          if (!isEqual(inputAxisNames, outputAxisNames)) {
            // Handle 3D axis swapping.
            const swapMatNested = getSwapAxesMatrix(inputAxisNames, outputAxisNames);
            const swapMat = (new Matrix4()).fromArray(swapMatNested.flat());
            mat = mat.multiplyLeft(swapMat);
          }
        } else if (spatialOutputAxes.length === 2) { // 2D case
          const nextMat = (new Matrix4()).fromArray([
            filteredAffine[0][0], filteredAffine[0][1], 0, filteredAffine[0][2],
            filteredAffine[1][0], filteredAffine[1][1], 0, filteredAffine[1][2],
            0, 0, 1, 0,
            0, 0, 0, 1,
          ]);
          mat = mat.multiplyLeft(nextMat);

          if (!isEqual(inputAxisNames, outputAxisNames)) {
            // Handle 2D axis swapping.
            const swapMatNested = getSwapAxesMatrix(inputAxisNames, outputAxisNames);
            const swapMat = (new Matrix4()).fromArray(swapMatNested.flat());
            mat = mat.multiplyLeft(swapMat);
          }
          // TODO: is the transpose needed? why?
          // TODO: is transpose only needed when axis-swapping?
          // TODO: is it also needed in the 3D case? Why was it not needed before?
          mat = mat.transpose();
        } else {
          throw new Error('Affine transformation must have 2 or 3 rows.');
        }
      }
      if (transform.type === 'translation') {
        const { translation: axisOrderedTranslation } = transform;
        if (axisOrderedTranslation.length !== axes.length) {
          throw new Error('Length of translation array was expected to match length of axes.');
        }
        const defaultValue = 0;
        // Get the translation values for [x, y, z].
        const xyzTranslation = xyzIndices.map(axisIndex => (
          axisIndex >= 0
            ? axisOrderedTranslation[axisIndex]
            : defaultValue
        ));
        const nextMat = (new Matrix4()).translate(xyzTranslation);
        mat = mat.multiplyLeft(nextMat);

        // TODO: error if the user tries to use a translation on the "c" axis.
      }
      if (transform.type === 'scale') {
        const { scale: axisOrderedScale } = transform;
        // Add in z dimension needed for Matrix4 scale API.
        if (axisOrderedScale.length !== axes.length) {
          throw new Error('Length of scale array was expected to match length of axes.');
        }
        const defaultValue = 1;
        // Get the scale values for [x, y, z].
        const xyzScale = xyzIndices.map(axisIndex => (
          axisIndex >= 0
            ? axisOrderedScale[axisIndex]
            : defaultValue
        ));
        const nextMat = (new Matrix4()).scale(xyzScale);
        mat = mat.multiplyLeft(nextMat);

        // TODO: error if the user tries to use a scale on the "c" axis.
      }
    });
  }
  if (mat.some(value => Number.isNaN(value))) {
    throw new Error('Matrix contains NaN values');
  }
  return mat;
}

export function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([A-F\d]{2})([A-F\d]{2})([A-F\d]{2})$/i.exec(hex);
  if (!result) {
    throw new Error(`Expected a hex color like #FF0000, got "${hex}".`);
  }
  return [
    parseInt(result[1].toLowerCase(), 16),
    parseInt(result[2].toLowerCase(), 16),
    parseInt(result[3].toLowerCase(), 16),
  ];
}

// TODO: is this needed?
// In the spatialdata metadata the axis name/type/unit info are also listed in
// coordinateTransformations[].input|output.axes[] entries.
export function normalizeAxes(axes: (string | NgffAxis)[]): NgffAxis[] {
  // Normalize axes to OME-NGFF v0.4 format.
  return axes.map((axisInfo) => {
    if (typeof axisInfo === 'string') {
      // If the axis is a string, assume it is a name and set type to 'space'.
      return { name: axisInfo, type: 'space' };
    }
    return axisInfo;
  });
}

export function getIntrinsicCoordinateSystem(normAxes: NgffAxis[]) {
  // Get the intrinsic coordinate system from the axes.
  // TODO: is this correct?
  // See https://github.com/scverse/spatialdata/pull/963
  return normAxes.map(axis => axis.name).join('');
}

/**
 * Normalize coordinate transformations to the OME-NGFF v0.4 format,
 * despite potentially being in the new format proposed in
 * https://github.com/ome/ngff/pull/138 (As of 2023-09-02).
 * @param coordinateTransformations Value of
 * multiscales[0].coordinateTransformations in either OME-NGFF v0.4 format
 * or that proposed in https://github.com/ome/ngff/pull/138.
 * @param datasets Value of multiscales[0].datasets in OME-NGFF v0.4 format.
 * @returns Array of coordinateTransformations in OME-NGFF v0.4 format.
 */
export function normalizeCoordinateTransformations(
  coordinateTransformations: CoordinateTransformation[] | undefined,
  datasets: NgffDataset[] | null | undefined,
): CoordinateTransformation[] {
  // "The transformations in the list are applied sequentially and in order."
  // Reference: https://ngff.openmicroscopy.org/0.4/index.html#trafo-md
  let result: CoordinateTransformation[] = [];

  if (Array.isArray(coordinateTransformations)) {
    result = coordinateTransformations.flatMap((transform): CoordinateTransformation[] => {
      if (transform.input && transform.output) {
        // This is a new-style coordinate transformation.
        // (As proposed in https://github.com/ome/ngff/pull/138)
        const { type } = transform;
        if (type === 'sequence') {
          // Recursion to flatten the sequence of transformations.
          return normalizeCoordinateTransformations(transform.transformations, null);
        } if (type === 'affine' || type === 'translation' || type === 'scale' || type === 'identity') {
          // TODO: normalize the transform.input/transform.output if they are missing?
          // Old transformations did not specify them for translation/scale/identity.
          // But we are currently only using them for affine.
          return [transform];
        }
        // If the type is not recognized, log an error.
        log.error(`Coordinate transformation type "${type}" is not supported.`);
      }
      // Assume it was already an old-style (NGFF v0.4) coordinate transformation.
      return [transform];
    });
  }

  if (Array.isArray(datasets?.[0]?.coordinateTransformations)) {
    // "Datasets SHOULD define a transformation from array space
    // to their "native physical space."
    // This transformation SHOULD describe physical pixel spacing
    // and origin only, and therefore SHOULD consist of
    // `scale` and/or `translation` types only.""
    // Reference: https://github.com/ome/ngff/blob/b92f540dc95440f2d6b7012185b09c2b862aa744/latest/transform-details.bs#L99

    result = [
      ...datasets[0].coordinateTransformations,
      ...result,
    ];
  }
  return result;
}

/**
 * Scale of one OME-NGFF multiscales dataset (resolution level) per axis:
 * the product of its scale transformations, including those within
 * sequences (as proposed in https://github.com/ome/ngff/pull/138).
 * Translations do not change the scale; other types are not supported.
 * @param dataset An element of multiscales[0].datasets.
 * @returns One factor per axis, in the order of the
 * multiscales axes, or undefined when the dataset has no scale.
 */
export function getDatasetScale(dataset: NgffDataset | undefined): number[] | undefined {
  const scales = normalizeCoordinateTransformations(dataset?.coordinateTransformations, null)
    .flatMap(transform => (
      transform?.type === 'scale' && Array.isArray(transform.scale) ? [transform.scale] : []
    ));
  if (scales.length === 0) {
    return undefined;
  }
  return scales.reduce((product, scale) => product.map((factor, axis) => factor * scale[axis]));
}

/**
 * Convert coordinate transformations to a 4x4 matrix for SpatialData
 * spatial elements. This function is intended to be used with SpatialData
 * objects which have named coordinate systems. This function should
 * be compatible with any SpatialElement (shapes, points, labels, images).
 * @param ngffMetadata For images/labels, this is multiscales[0] from .zattrs.
 * For shapes/points, this is { axes, coordinateTransformations } from .zattrs.
 * @param targetCoordinateSystem A target coordinate system name.
 * @returns A 4x4 transformation matrix.
 * This can later be multiplied with other matrices if needed.
 */
export function coordinateTransformationsToMatrixForSpatialData(
  ngffMetadata: SpatialDataNgffMetadata, targetCoordinateSystem: string,
): Matrix4 {
  const {
    datasets,
    coordinateTransformations = [],
    axes,
  } = ngffMetadata; // In the image/labels case, this is multiscales[0].
  if (!axes) {
    throw new Error('The SpatialData element metadata does not define axes.');
  }

  // In case axes is an array of strings like ['x', 'y', 'z'],
  // we convert them to a consistent object format.
  const normAxes = normalizeAxes(axes);
  // We know the target coordinate system, but not yet the starting (intrinsic) one.
  const intrinsicCoordinateSystem = getIntrinsicCoordinateSystem(normAxes);
  // Create a DAG of coordinate transformations.
  // Only transformations with inline input and output coordinate systems
  // (rather than references by name) can be followed.
  const edges = coordinateTransformations.flatMap(ct => (
    typeof ct.input === 'object' && typeof ct.output === 'object'
      ? [{ from: ct.input.name, to: ct.output.name, attributes: ct }]
      : []
  ));
  const dag = new DAG(edges);
  const ctPath = dag.findPath(intrinsicCoordinateSystem, targetCoordinateSystem);
  if (!ctPath) {
    // For example, this can be the case if the targetCoordinateSystem
    // is "global" but the set of coordinate transformations does not
    // include one with output.name "global".
    if (!edges.some(edge => edge.to === targetCoordinateSystem)) {
      throw new Error(`No coordinate transformation found with output.name "${targetCoordinateSystem}".`);
    }
    throw new Error(`No path found from "${intrinsicCoordinateSystem}" to "${targetCoordinateSystem}".`);
  }
  const filteredTransformations = ctPath.map(ctEdge => ctEdge.attributes);
  // Normalize the coordinate transformations to OME-NGFF v0.4 format.
  const normalizedTransformations = normalizeCoordinateTransformations(
    filteredTransformations, datasets,
  );
  // Convert the coordinate transformations to a 4x4 matrix.
  return coordinateTransformationsToMatrix(normalizedTransformations, normAxes);
}
