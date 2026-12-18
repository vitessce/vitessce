// Dataset description for the volume info panel: source levels as stored, the
// render levels planned from them, and the source levels too large to render.
import { getBytesPerElement } from '@vitessce/zarr-utils';
import type { ResolutionLevel } from '@vitessce/types';
import { BRICK_SIZE } from './brick-constants.js';
import type { VolumeLevel, ZMode } from './types.js';

export type SourceLevelInfo = {
  shape: number[];
  chunks: number[];
  brickReadFactor: number;
  channelBytes: number;
  bytes: number;
  isRendered: boolean;
  isOverMaxXY: boolean;
  isOverMaxZ: boolean;
};

export type RenderLevelInfo = {
  source: number;
  shape: number[];
  zFactor: number;
  zMode: ZMode;
  xyFactor: number;
};

export type VolumeInfo = {
  dtype: string;
  channelCount: number;
  spacing: number[];
  spacingUnit: string;
  firstSource: number;
  maxShape: number[];
  sourceLevels: SourceLevelInfo[];
  renderLevels: RenderLevelInfo[];
};

const DTYPE_KINDS: Record<string, string> = { u: 'uint', i: 'int', f: 'float' };
// Chunk sizes recommended for loading bricks: at least a brick deep, and at
// most this along every axis.
const MAX_RECOMMENDED_CHUNK = 256;
// NGFF units are spelled out; OME-XML ones are already symbols.
const UNIT_SYMBOLS: Record<string, string> = {
  nanometer: 'nm', micrometer: 'µm', millimeter: 'mm', centimeter: 'cm', meter: 'm',
};

/**
 * @param [unit] E.g. 'micrometer' (NGFF) or 'µm' (OME-XML).
 * @returns The symbol, or '' without a unit.
 */
export function formatUnit(unit: string | null | undefined): string {
  if (!unit) return '';
  return UNIT_SYMBOLS[String(unit).toLowerCase()] ?? String(unit);
}

/**
 * @param dtype As ImageWrapper.getDtype gives it (viv's Uint16), or
 * a zarrita (uint16) or Zarr v2 (<u2) dtype.
 * @returns E.g. 'uint16', 'float32'.
 */
export function formatDtype(dtype: string): string {
  const name = String(dtype).toLowerCase();
  const [, kind, bytes] = name.match(/^[<>|=]?([uif])(\d+)$/) ?? [];
  return kind ? `${DTYPE_KINDS[kind]}${Number(bytes) * 8}` : name;
}

/**
 * How many times its own size one brick at full resolution of a source level
 * reads in source chunks, with bricks aligned to chunks.
 * @param shape ZYX.
 * @param chunks ZYX.
 */
function getBrickReadFactor(shape: number[], chunks: number[]): number {
  const brick = shape.map(size => Math.min(BRICK_SIZE, size));
  const read = brick.map((size, i) => Math.min(Math.ceil(size / chunks[i]) * chunks[i], shape[i]));
  const voxels = (sizes: number[]) => sizes.reduce((product, size) => product * size, 1);
  return voxels(read) / voxels(brick);
}

/**
 * @param options.sourceArrays Every source level, with shape and chunks.
 * @param options.dtype Data type of the image, e.g. viv's Uint16.
 * @param options.labels Axis labels of the arrays.
 * @param options.levels Render levels from _planLevelsWithinPageTable.
 * @param options.firstSource The finest source level that is rendered.
 * @param [options.maxShape] Largest loadable level, ZYX voxels.
 * @param options.spacing Level-0 voxel size, ZYX.
 * @param [options.spacingUnit] Unit of the voxel size, as in the metadata.
 * @returns sourceLevels and renderLevels with ZYX shapes; render level
 * sources index sourceLevels. Sizes in bytes are for the one timepoint the view
 * shows: channelBytes for one channel, bytes for all channels. A source level
 * isOverMaxXY (dropped) or isOverMaxZ (binned in Z) when larger than maxShape.
 * brickReadFactor: see getBrickReadFactor.
 */
export function getVolumeInfo({
  sourceArrays, dtype, labels, levels, firstSource, maxShape = [Infinity, Infinity, Infinity],
  spacing, spacingUnit,
}: {
  sourceArrays: Pick<ResolutionLevel, 'shape' | 'chunks'>[];
  dtype: string;
  labels: string[];
  levels: (Pick<VolumeLevel, 'source' | 'dataShape' | 'zFactor' | 'zMode'>
    & Partial<Pick<VolumeLevel, 'yFactor' | 'xFactor'>>)[];
  firstSource: number;
  maxShape?: number[];
  spacing: number[];
  spacingUnit?: string | null;
}): VolumeInfo {
  const zyx = (values: number[]) => ['z', 'y', 'x'].map(axis => (
    labels.includes(axis) ? values[labels.indexOf(axis)] : 1
  ));
  const [array0] = sourceArrays;
  const channelCount = labels.includes('c') ? array0.shape[labels.indexOf('c')] : 1;
  const bytesPerElement = getBytesPerElement(dtype);
  return {
    dtype: formatDtype(dtype),
    channelCount,
    spacing,
    spacingUnit: formatUnit(spacingUnit),
    firstSource,
    maxShape,
    sourceLevels: sourceArrays.map((array, index) => {
      const shape = zyx(array.shape);
      const chunks = zyx(array.chunks);
      const channelBytes = shape.reduce((product, size) => product * size, 1) * bytesPerElement;
      return {
        shape,
        chunks,
        brickReadFactor: getBrickReadFactor(shape, chunks),
        channelBytes,
        bytes: channelBytes * channelCount,
        isRendered: index >= firstSource,
        isOverMaxXY: shape[1] > maxShape[1] || shape[2] > maxShape[2],
        isOverMaxZ: shape[0] > maxShape[0],
      };
    }),
    renderLevels: levels.map(level => ({
      source: level.source + firstSource,
      shape: level.dataShape,
      zFactor: level.zFactor,
      zMode: level.zMode,
      // Block mean in XY, for virtual levels below the coarsest stored one.
      xyFactor: Math.max(level.yFactor ?? 1, level.xFactor ?? 1),
    })),
  };
}

/**
 * @returns X × Y × Z, the order people read image sizes in.
 */
export function formatExtent([z, y, x]: number[]): string {
  return `${x} × ${y} × ${z}`;
}

/**
 * Warning for channels without a value range in the metadata (OMERO window or
 * min/max, or an OME-TIFF sample range), which the brick cache then stores over
 * a fallback range (see VolumeDataManager._loadBrick).
 * @param channels Channel indices without a range.
 * @returns Null when every channel has a range.
 */
export function formatRangeWarning(channels: number[], channelCount: number): string | null {
  if (!channels?.length) return null;
  let which = `channel ${channels.join(', ')}`;
  if (channels.length === channelCount) which = channelCount === 1 ? 'the channel' : 'any channel';
  return `No value range in the metadata for ${which}: stored over the range of its overview ± 100%`;
}

/**
 * Hint for chunks outside the recommended sizes that make every brick read
 * more than it needs, e.g. one-plane chunks or TIFF tiles (32 planes of a whole
 * chunk each). Chunks are compared as clipped to the volume.
 * @param sourceLevel From getVolumeInfo: the finest one rendered.
 * @returns Null when the chunks are within the recommended sizes.
 */
export function formatChunkWarning({
  shape, chunks, brickReadFactor,
}: Pick<SourceLevelInfo, 'shape' | 'chunks' | 'brickReadFactor'>): string | null {
  const clipped = chunks.map((size, i) => Math.min(size, shape[i]));
  const isTooShallow = clipped[0] < Math.min(BRICK_SIZE, shape[0]);
  const isTooLarge = clipped.some(size => size > MAX_RECOMMENDED_CHUNK);
  if (brickReadFactor <= 1 || !(isTooShallow || isTooLarge)) return null;
  return `Slow loading: each brick downloads and decodes ${Math.round(brickReadFactor)}×`
    + ` the data it needs (chunks ${formatExtent(chunks)});`
    + ` chunks with Z ≥ ${BRICK_SIZE} and X, Y, Z ≤ ${MAX_RECOMMENDED_CHUNK}, or a lower LOD,`
    + ' load faster';
}
