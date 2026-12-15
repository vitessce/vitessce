/* eslint-disable no-bitwise */
/* eslint-disable no-underscore-dangle */
/* eslint-disable max-len */
/* eslint-disable no-unused-vars */
/* eslint-disable camelcase */
import {
  Data3DTexture,
  RedFormat,
  RedIntegerFormat,
  UnsignedByteType,
  UnsignedIntType,
  LinearFilter,
  NearestFilter,
} from 'three';
import type { WebGLRenderer } from 'three';
import type { AbstractImageWrapper, ChannelWindow, ResolutionLevel } from '@vitessce/types';
import { log, atLeastLogLevel, LogLevel } from '@vitessce/globals';
import { createAbortReason, getBytesPerElement } from '@vitessce/zarr-utils';
import {
  planVolumeLevels,
  decodedBytesPerBrick,
  createVolumeBrickSource,
} from './volume-zarr.js';
import { getVolumeSources } from './volume-sources.js';
import { getVolumeInfo, formatDtype } from './volume-info.js';
import { BRICK_SIZE } from './brick-constants.js';
import type { VolumeInfo } from './volume-info.js';
import type {
  ChannelCoordinationValues, NumericArray, Vec3, VolumeImages, VolumeLevel, VolumeZReduction,
} from './types.js';

/** A page table coordinate, in bricks. */
export type PtCoord = { x: number; y: number; z: number };

/** The page table fields that _ptToZarr reads. */
type PtInfo = { PT_zExtent: number; PT_z0Extent: number; PT_anchors: number[][] };

type PageTableLayout = {
  anchors: number[][];
  xExtent: number;
  yExtent: number;
  zExtent: number;
  z0Extent: number;
  zTotal: number;
  lowestDataRes: number;
};

/** The page table extents and the placement of its channel copies. */
export type PageTable = PageTableLayout & {
  channelOffsets: number[][];
  offsets: number[][];
};

/** Logical levels of the loaded image, with their source arrays. */
export type ZarrStore = {
  resolutions: number;
  levels?: VolumeLevel[];
  chunkSize: number[];
  /** TCZYX, per level. */
  shapes: number[][];
  arrays: ResolutionLevel[];
  dtype: string;
  physicalSizeTotal: number[];
  physicalSizeVoxel: number[];
  /** Bricks per level, ZYX. */
  brickLayout: number[][];
  channelCount: number;
  /** XYZ ratios to level 0, per level. */
  scales: number[][];
  /** Finest renderable level. */
  finestLevel?: number;
};

type ChannelMappings = {
  /** The Zarr channel of each page table slot. */
  zarrMappings: (number | undefined)[];
  /** The page table slot of each UI channel, or -1. */
  colorMappings: number[];
  /** The value range stored as 0-255, per slot. */
  downsampleMin: (number | undefined)[];
  downsampleMax: (number | undefined)[];
};


export type DeviceLimits = {
  maxTextureSize: number;
  max3DTextureSize: number;
  maxRenderbufferSize: number;
  maxUniformBufferBindings: number;
};

export type InitResult = {
  success: boolean;
  pending?: boolean;
  error: string | null;
  deviceLimits?: DeviceLimits;
  zarrStore?: ZarrStore;
  physicalSizeTotal?: number[];
  physicalSizeVoxel?: number[];
};

type BrickSource = ReturnType<typeof createVolumeBrickSource>;

type FetchedBrick = {
  chunk: Uint8Array; min: number; max: number; channel: number; zarrChannel: number;
};

/** A slot of the brick cache, in bricks. */
type BrickCacheSlot = { bcIndex: number; x: number; y: number; z: number };

/** A brick written to the brick cache. */
export type UploadedBrick = { ptCoord: PtCoord; bcIndex: number };

export type BrickLoad = {
  ptCoord: PtCoord;
  chunkKeys: string[] | null;
  controller: AbortController;
  isAbortable: boolean;
  missedRequests: number;
  batch: number;
  result: UploadedBrick | null | undefined;
  /** Never rejects. */
  promise: Promise<UploadedBrick | null>;
};

export type LoadingProgress = {
  bricksLoaded: number;
  currentRequestCount: number;
  totalBricksRequested: number;
  isLoading: boolean;
  percentage: number;
  noNewRequests: boolean;
  isManuallyStopped: boolean;
};

type ResolutionStats = { height: number; width: number; depth: number };

// NOTES:
// 2048 x 2048 x 32 = 4096 bricks, around 134 MB
// 2048 x 2048 x 64 = 8192 bricks, around 268 MB
// 2048 x 2048 x 128 = 16384 bricks, around 537 MB **
// 2048 x 2048 x 256 = 32768 bricks, around 1.074 GB
// 2048 x 2048 x 512 = 65536 bricks, around 2.148 GB
// 2048 x 2048 x 1024 = 131072 bricks, around 4.295 GB

// Default chunk sizes
// const CHUNK_SIZE = 32;
// const CHUNK_TOTAL_SIZE = 32768; // 32*32*32 = 32768
const BRICK_CACHE_SIZE_X = 64;
const BRICK_CACHE_SIZE_Y = 64;
const BRICK_CACHE_SIZE_Z = 4;
const TOTAL_NUM_BRICKS = BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y * BRICK_CACHE_SIZE_Z;

const BRICK_CACHE_SIZE_VOXELS_X = BRICK_CACHE_SIZE_X * BRICK_SIZE;
const BRICK_CACHE_SIZE_VOXELS_Y = BRICK_CACHE_SIZE_Y * BRICK_SIZE;
const BRICK_CACHE_SIZE_VOXELS_Z = BRICK_CACHE_SIZE_Z * BRICK_SIZE;

const PAGE_TABLE_ADDRESS_SIZE = 'uint32';
const BRICK_CACHE_ADDRESS_SIZE = 'uint16';

const MAX_RESOLUTION_LEVELS = 10; // [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const MAX_CHANNELS = 7; // [0, 1, 2, 3, 4, 5, 6]
// Bits per axis (XYZ) of a brick request: the fragment shader packs page table
// coordinates into 32 bits as x:10 | y:10 | z:12 (packPTCoordToRGBA8).
const PT_REQUEST_BITS = [10, 10, 12];
// Page table extents (XYZ, in bricks) that brick requests can address.
const PAGE_TABLE_MAX_EXTENT = PT_REQUEST_BITS.map(bits => 2 ** bits);
// Largest level (ZYX, in voxels) whose page table addresses can be encoded:
// 16k × 16k × 4k (X × Y × Z). Finer source levels are not loaded.
export const MAX_LEVEL_SHAPE = [4096, 16384, 16384];
// Bricks fetched at once, unless set with setMaxConcurrentBrickRequests. Each
// keeps at most 32 source planes in flight. Bricks still loading from a batch
// that bailed out count toward this limit.
export const DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS = 6;
// Source chunks that bricks loading (from any batch) may download at once, at
// the default fetch limit: about one brick's worth with one-plane chunks (32
// planes). Six such bricks would share the six connections a browser opens to an
// HTTP/1.1 server (e.g. the IDR), so none would finish until almost all of their
// chunks arrived. One at a time, it finishes sooner and the bricks reading the
// same planes follow from the cache. With one chunk per brick (e.g. 32^3
// chunks), all six still fetch at once. Scales with the fetch limit, which is
// raised for servers that allow more requests at once (see _getMaxChunkDownloads).
export const MAX_CHUNK_DOWNLOADS = 32;

/**
 * Chunk downloads allowed at once for a fetch limit.
 * @param maxConcurrentBrickRequests A positive integer or Infinity.
 */
export function _getMaxChunkDownloads(maxConcurrentBrickRequests: number): number {
  return Math.ceil(
    (MAX_CHUNK_DOWNLOADS * maxConcurrentBrickRequests) / DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS,
  );
}
// Bricks per batch (k): the top requests by weight. A batch must hold at least
// as many bricks as may be fetched at once, or the fetch limit could never be
// reached; it follows the limit above this minimum. A batch waits for all of its
// bricks before the request buffer is read again, so smaller batches
// reprioritize sooner.
export const MIN_BRICKS_PER_BATCH = 40;
// Upper bound of k, so that one batch cannot evict much of what is in view from
// the brick cache, e.g. with no fetch limit at all.
export const MAX_BRICKS_PER_BATCH = TOTAL_NUM_BRICKS / 4;

/**
 * Bricks per batch for a fetch limit.
 * @param maxConcurrentBrickRequests A positive integer or Infinity.
 */
export function _getBricksPerBatch(maxConcurrentBrickRequests: number): number {
  return Math.min(MAX_BRICKS_PER_BATCH, Math.max(MIN_BRICKS_PER_BATCH, maxConcurrentBrickRequests));
}
// Consecutive request buffer reads that may omit a brick still loading from an
// earlier batch before its load is aborted. Requests are sampled (one channel and
// one brick per pixel and frame), so a single read can miss a brick in view.
const MISSED_REQUESTS_BEFORE_ABORT = 2;
// Requested bricks beyond the top k that a batch also loads when all their source
// chunks are already decoded: they cost a copy and an upload, but no fetch.
const MAX_CACHED_BRICKS_PER_BATCH = 256;
// Loads of a channel's overview before its missing bricks are left to the
// regular requests, so that a brick that keeps failing cannot block them.
const MAX_OVERVIEW_ATTEMPTS = 3;
// Right after its overview, each channel loads every brick of one coarse level
// (the warm-up level) in the same turn, before the request loop starts: the finest
// level whose bricks read at most WARM_UP_MAX_CHUNK_READS source chunks (about one
// request each). Counting chunks rather than bricks favors levels whose bricks
// share chunks, e.g. one-plane chunks spanning a whole coarse plane. About 2-4
// times what the overview reads (e.g. idr0077: 17 planes, then 65 for 12 bricks).
const WARM_UP_MAX_CHUNK_READS = 80;
// Bricks are cheap once their chunks are decoded, but each takes a cache slot.
// Without a warm-up under volumeZReduction mean or max (see init).
const WARM_UP_MAX_BRICKS = 512;
// With progressive loading, failed loads of a brick before finer levels stop
// waiting for it, so that a brick that keeps failing cannot block them.
const MAX_PROGRESSIVE_BRICK_FAILURES = 3;
// With progressive loading, consecutive request reads that must find nothing
// missing at or above the current level before the next finer level may load.
// Requests are sampled (one channel per pixel and frame), so one empty read
// could miss a brick that is still needed.
const EMPTY_READS_BEFORE_FINER_LEVEL = 2;

// const manualChannelSelection = 0;

// Add a constant for initialization status
export const INIT_STATUS = {
  NOT_STARTED: 'not_started',
  IN_PROGRESS: 'in_progress',
  COMPLETE: 'complete',
  FAILED: 'failed',
} as const;

type InitStatus = typeof INIT_STATUS[keyof typeof INIT_STATUS];

function logWithColor(message: string) {
  if (atLeastLogLevel(LogLevel.DEBUG)) {
    console.warn(`%cDM: ${message}`, 'background: blue; color: white; padding: 2px; border-radius: 3px;');
  }
}

/* Begin extracted functions */
/**
 * Range of the finite values of a brick, as a uint8 storage range fallback.
 * @returns [min, max], with max > min.
 */
export function _getDataRange(data: NumericArray): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  return max > min ? [min, max] : [min, min + 1];
}

// Margin added on each side of a value range measured from the overview brick,
// as a fraction of the range: its block means and sampled planes leave out the
// extremes of finer levels, which would otherwise be clipped.
const DATA_RANGE_MARGIN = 1;

// Value limits of integer typed arrays, which a widened range must stay within.
const INTEGER_LIMITS = new Map<unknown, [number, number]>([
  [Int8Array, [-128, 127]],
  [Uint8Array, [0, 255]],
  [Int16Array, [-32768, 32767]],
  [Uint16Array, [0, 65535]],
  [Int32Array, [-(2 ** 31), (2 ** 31) - 1]],
  [Uint32Array, [0, (2 ** 32) - 1]],
]);

/**
 * A value range measured from the overview brick, widened by DATA_RANGE_MARGIN
 * on each side, within the limits of the data type.
 * @param range [min, max] of the overview brick.
 * @param data The overview brick, for its data type.
 */
export function _widenDataRange(
  [min, max]: [number, number], data: NumericArray,
): [number, number] {
  const margin = (max - min) * DATA_RANGE_MARGIN;
  const [lowest, highest] = INTEGER_LIMITS.get(data.constructor) ?? [-Infinity, Infinity];
  return [Math.max(lowest, min - margin), Math.min(highest, max + margin)];
}

/**
 * Map values to uint8: clamp to [min, max], then scale to 0-255.
 * NaN maps to 0.
 */
export function _toUint8(data: NumericArray, min: number, max: number): Uint8Array {
  const out = new Uint8Array(data.length);
  const range = (max - min) || 1;
  for (let i = 0; i < data.length; i++) {
    const clamped = Math.max(min, Math.min(max, data[i]));
    // Same operation order as before for uint16, so max maps to exactly 255.
    out[i] = ((clamped - min) * 255 / range) | 0; // NaN | 0 is 0
  }
  return out;
}

export function _resolutionStatsToShapes(
  multiResolutionStats: { dims: Record<string, number> }[],
): number[][] {
  return multiResolutionStats.map((stats) => {
    const { dims } = stats;
    const shape = [
      // Other spatial-accelerated code assumes TCZYX dimension order
      dims.t, // TODO: standardize lowercase/uppercase dim names at store-level
      dims.c, // TODO: handle case when dimension(s) are missing
      dims.z,
      dims.y,
      dims.x,
    ];
    return shape;
  });
}
export function _resolutionStatsToBrickLayout(multiResolutionStats: ResolutionStats[]): number[][] {
  return multiResolutionStats.map((stats) => {
    const shape = [
      stats.depth, // z
      stats.height, // y
      stats.width, // x
    ];
    // TODO: abstract chunkSize to always be 32x32x32 at store-level
    // const chunkSize = array0.chunks || [BRICK_SIZE, BRICK_SIZE, BRICK_SIZE];
    return [
      Math.ceil((shape[0] || 1) / BRICK_SIZE),
      Math.ceil((shape[1] || 1) / BRICK_SIZE),
      Math.ceil((shape[2] || 1) / BRICK_SIZE),
    ];
  });
}

/**
 * Page table extents, in bricks, and the anchor of each level's channel copies.
 * Coarser levels are packed next to each other; level 0 channels are stacked
 * along z above them.
 * @param brickLayout Bricks per level, ZYX.
 * @param channelCount Channel slots in the page table.
 */
export function _getPageTableLayout(
  brickLayout: number[][], channelCount: number,
): PageTableLayout {
  let xExtent = 1;
  let yExtent = 1;
  let zExtent = 1;
  const anchors: number[][] = [];
  // Sum up the extents from all resolution levels excluding the l0.
  // Channel copies of a level sit at 0 or at the anchor on each axis, so each
  // anchor must be at least the level's own extent; otherwise copies overlap
  // and _ptToZarr decodes the wrong channel. Halving pyramids ending in a single
  // brick already satisfy this; logical levels (e.g. XY-only pyramids) may not.
  for (let i = brickLayout.length - 1; i > 0; i--) {
    const [zBricks, yBricks, xBricks] = brickLayout[i];
    const anchor = [
      Math.max(xExtent, xBricks),
      Math.max(yExtent, yBricks),
      Math.max(zExtent, zBricks),
    ];
    anchors.push(anchor);
    xExtent = anchor[0] + xBricks;
    yExtent = anchor[1] + yBricks;
    zExtent = anchor[2] + zBricks;
  }
  anchors.push([0, 0, zExtent]);
  anchors.reverse();
  const [z0Extent, y0Bricks, x0Bricks] = brickLayout[0];
  return {
    anchors,
    // Level 0 channels are stacked along z from x = y = 0; the table must fit them.
    xExtent: Math.max(xExtent, x0Bricks),
    yExtent: Math.max(yExtent, y0Bricks),
    zExtent,
    z0Extent,
    zTotal: zExtent + channelCount * z0Extent,
    lowestDataRes: brickLayout.length - 1,
  };
}

/**
 * Volume levels whose page table fits what brick requests can address and the
 * GPU allows, and whose finest level is within MAX_LEVEL_SHAPE. When the full
 * pyramid does not fit, the finest source levels are
 * dropped and the levels are planned as if the pyramid started at the first
 * source that fits, with its voxel spacing, so the physical size is unchanged.
 * A source deeper than the Z limit is not dropped: level 0 bins its planes.
 * @param options planVolumeLevels options, plus:
 * @param options.channelCount Channel slots in the page table.
 * @param [options.max3DTextureSize] GPU limit for the page table texture.
 * arrays and level sources start at firstSource; spacing is its voxel size, ZYX.
 */
export function _planLevelsWithinPageTable<
  A extends Pick<ResolutionLevel, 'shape' | 'chunks' | 'scale'>,
>({
  arrays, labels, spacing = [1, 1, 1], mode, maxLevels,
  channelCount, max3DTextureSize = Infinity,
}: {
  arrays: A[];
  labels: string[];
  spacing?: number[];
  mode?: VolumeZReduction;
  maxLevels?: number;
  channelCount: number;
  max3DTextureSize?: number;
}): { levels: VolumeLevel[]; arrays: A[]; spacing: number[]; firstSource: number } {
  const maxExtent = PAGE_TABLE_MAX_EXTENT.map(extent => Math.min(extent, max3DTextureSize));
  let sourceSpacing = spacing;
  for (let firstSource = 0; firstSource < arrays.length; firstSource++) {
    const sourceArrays = arrays.slice(firstSource);
    const depth = sourceArrays[0].shape[labels.indexOf('z')];
    const minZFactor = Math.max(1, Math.ceil(depth / MAX_LEVEL_SHAPE[0]));
    const levels = planVolumeLevels({
      arrays: sourceArrays,
      labels,
      spacing: sourceSpacing,
      mode,
      maxLevels,
      minZFactor,
    });
    const brickLayout = levels.map(level => level.shape.map(size => Math.ceil(size / BRICK_SIZE)));
    const { xExtent, yExtent, zTotal } = _getPageTableLayout(brickLayout, channelCount);
    const isWithinMaxShape = levels[0].dataShape
      .every((size, axis) => size <= MAX_LEVEL_SHAPE[axis]);
    if (isWithinMaxShape
      && [xExtent, yExtent, zTotal].every((extent, axis) => extent <= maxExtent[axis])) {
      return {
        levels,
        arrays: sourceArrays,
        // Level-0 voxels span minZFactor planes.
        spacing: [sourceSpacing[0] * minZFactor, sourceSpacing[1], sourceSpacing[2]],
        firstSource,
      };
    }
    // The next source's voxels, relative to this one's, before any Z binning.
    const next = levels.find(level => level.source === 1);
    if (!next) break;
    sourceSpacing = sourceSpacing.map((size, axis) => size
      * (axis === 0 ? (next.ratio[0] * minZFactor) / next.zFactor : next.ratio[axis]));
  }
  throw new Error(`Even the coarsest level is larger than ${MAX_LEVEL_SHAPE[2]} x ${MAX_LEVEL_SHAPE[1]} voxels in XY or needs a page table larger than ${maxExtent.join(' x ')} bricks`);
}

export function _initMRMCPT(zarrStoreBrickLayout: number[][], channelsZarrMappingsLength: number): {
  PT: PageTable; ptTHREE: Data3DTexture; bcTHREE: Data3DTexture;
} {
  log.debug('_initMRMCPT', zarrStoreBrickLayout, channelsZarrMappingsLength);
  // Page table
  const PT: PageTable = {
    channelOffsets: [
      [0, 0, 1],
      [0, 1, 0],
      [0, 1, 1],
      [1, 0, 0],
      [1, 0, 1],
      [1, 1, 0],
      [1, 1, 1],
    ],
    offsets: [],
    // xExtent, yExtent and zExtent include the offset; zTotal is the z extent
    // plus the l0 z extent times the channel count.
    ..._getPageTableLayout(zarrStoreBrickLayout, channelsZarrMappingsLength),
  };
  // log.debug('number of PT channels', channelsZarrMappingsLength);

  // log.debug('Page Table Extents:', {
  //   x: PT.xExtent,
  //   y: PT.yExtent,
  //   z: PT.zExtent,
  //   z0: PT.z0Extent,
  //   zTotal: PT.zTotal,
  // });

  // Initialize the BrickCache as a 3D texture (uint8)
  const brickCacheData = new Uint8Array(
    BRICK_CACHE_SIZE_VOXELS_X
      * BRICK_CACHE_SIZE_VOXELS_Y
      * BRICK_CACHE_SIZE_VOXELS_Z,
  );
  brickCacheData.fill(0);

  // Initialize the PageTable data using calculated extents
  const pageTableData = new Uint32Array(
    PT.xExtent * PT.yExtent * PT.zTotal,
  );
  pageTableData.fill(0);

  const bcTHREE = new Data3DTexture(
    brickCacheData,
    BRICK_CACHE_SIZE_VOXELS_X,
    BRICK_CACHE_SIZE_VOXELS_Y,
    BRICK_CACHE_SIZE_VOXELS_Z,
  );
  bcTHREE.format = RedFormat;
  bcTHREE.type = UnsignedByteType;
  bcTHREE.internalFormat = 'R8';
  // bcTHREE.minFilter = NearestFilter;
  // bcTHREE.magFilter = NearestFilter;
  bcTHREE.minFilter = LinearFilter;
  bcTHREE.magFilter = LinearFilter;
  bcTHREE.generateMipmaps = false;
  bcTHREE.needsUpdate = true;

  const ptTHREE = new Data3DTexture(
    pageTableData,
    PT.xExtent,
    PT.yExtent,
    PT.zTotal,
  );
  ptTHREE.format = RedIntegerFormat;
  ptTHREE.type = UnsignedIntType;
  ptTHREE.internalFormat = 'R32UI';
  ptTHREE.minFilter = NearestFilter;
  ptTHREE.magFilter = NearestFilter;
  ptTHREE.generateMipmaps = false;
  ptTHREE.needsUpdate = true;

  log.debug('_initMRMCPT', PT, ptTHREE, bcTHREE);

  return {
    PT,
    ptTHREE,
    bcTHREE,
  };
}

/* ------------------------------------------------------------- *
 * 3. Pack PT entry (flags | min | max | bcX | bcY | bcZ)        *
 * ------------------------------------------------------------- */
// A brick's uint8 min and max, scaled to 7 bits (0-127), which the shader reads
// as fractions of 127. The min rounds down and the max up, so its empty test
// (max at or below the window) and constant full test (min at or above it)
// only fire when every voxel of the brick would: with a wide storage range,
// dim bricks have a max of 1.
const clamp7 = (v: number) => Math.max(0, Math.min(127, v));
const _toMin7 = (v: number) => clamp7(Math.floor((v * 127) / 255));
const _toMax7 = (v: number) => clamp7(Math.ceil((v * 127) / 255));

export function _packPT(min: number, max: number, bcX: number, bcY: number, bcZ: number): number {
  return (
    (1 << 31) // bit‑31 = resident
    | (1 << 30) // bit‑30 = init‑done
    | (_toMin7(min) << 23) // 7 bits
    | (_toMax7(max) << 16) // 7 bits
    | ((bcX & 0x3F) << 10) // 6 bits
    | ((bcY & 0x3F) << 4) // 6 bits
    | (bcZ & 0x0F) // 4 bits
  ) >>> 0; // keep unsigned
}

// Pack PT entry indicating "not resident but init" with min/max preserved
// Note: this is not used anywhere?
/*
export function _packPTNotResident(min, max, bcX, bcY, bcZ) {
  // Scale down to 7-bit range (0-127) by dividing by 2
  const clamp7 = v => Math.max(0, Math.min(127, Math.floor(v / 2)));

  return (
    (0 << 31) // bit-31 = NOT resident
    | (1 << 30) // bit-30 = init-done
    | (clamp7(min) << 23) // 7 bits
    | (clamp7(max) << 16) // 7 bits
    | ((bcX & 0x3F) << 10) // 6 bits
    | ((bcY & 0x3F) << 4) // 6 bits
    | (bcZ & 0x0F) // 4 bits
  ) >>> 0; // keep unsigned
}
*/

/**
 * Page table coordinate of a brick; the inverse of _ptToZarr. Matches the
 * placement in the shader's getBrickLocation and setBrickRequest.
 * @param channel Page table channel slot.
 * @param resolution Logical resolution level.
 * @param x Brick x index within the level.
 * @param y Brick y index within the level.
 * @param z Brick z index within the level.
 * @param PT Page table info from _initMRMCPT.
 */
export function _zarrToPt(
  channel: number, resolution: number, x: number, y: number, z: number,
  PT: Pick<PageTable, 'zExtent' | 'z0Extent' | 'anchors' | 'channelOffsets'>,
): PtCoord {
  if (resolution === 0) {
    // Level 0 channels are stacked along z after the coarser levels.
    return { x, y, z: PT.zExtent + PT.z0Extent * channel + z };
  }
  const anchor = PT.anchors[resolution];
  const mask = PT.channelOffsets[channel];
  return {
    x: anchor[0] * mask[0] + x,
    y: anchor[1] * mask[1] + y,
    z: anchor[2] * mask[2] + z,
  };
}

export function _ptToZarr(ptx: number, pty: number, ptz: number, ptInfo: PtInfo): {
  channel: number; resolution: number; x: number; y: number; z: number;
} {
  const { PT_zExtent, PT_z0Extent, PT_anchors } = ptInfo;
  let channel = -1;
  let resolution = -1;
  let x = -1;
  let y = -1;
  let z = -1;
  // log.debug('pt', ptx, pty, ptz);
  // log.debug('pt', ptx, pty, ptz);
  // log.debug('ptz', this.PT.z, this.PT.l0z);
  if (ptz >= PT_zExtent) {
    // log.debug('ptz >= this.PT.zExtent');
    resolution = 0;
    x = ptx;
    y = pty;
    z = (ptz - PT_zExtent) % PT_z0Extent;
    channel = Math.floor((ptz - PT_zExtent) / PT_z0Extent);
  } else {
    // log.debug('ptz < this.PT.zExtent');
    // log.debug('this.PT.anchors', this.PT.anchors);
    for (let i = 1; i < PT_anchors.length; i++) {
      if (ptx < PT_anchors[i][0] && pty < PT_anchors[i][1] && ptz < PT_anchors[i][2]) {
        // all PT coordinates are less than the anchor -> one res lower
        // log.debug('all PT coordinates are less than the anchor -> one res lower');
      } else {
        // log.debug('not all PT coordinates are less than the anchor ', this.PT.anchors[i]);
        resolution = i;
        const channelMask = [0, 0, 0];
        // log.debug('ptx', ptx);
        // log.debug('pty', pty);
        // log.debug('ptz', ptz);
        // log.debug('this.PT.anchors[i]', this.PT.anchors[i]);
        if (ptx >= PT_anchors[i][0]) { channelMask[0] = 1; }
        if (pty >= PT_anchors[i][1]) { channelMask[1] = 1; }
        if (ptz >= PT_anchors[i][2]) { channelMask[2] = 1; }
        const binaryChannel = (channelMask[0] << 2) | (channelMask[1] << 1) | channelMask[2];
        channel = Math.max(1, Math.min(7, binaryChannel)) - 1;
        // log.debug('channel', channel);
        const thisOffset = channelMask.map((v, j) => v * PT_anchors[i][j]);
        // log.debug('thisOffset', thisOffset);
        x = ptx - thisOffset[0];
        y = pty - thisOffset[1];
        z = ptz - thisOffset[2];
        // log.debug('x', x);
        // log.debug('y', y);
        // log.debug('z', z);
        break;
      }
    }
  }
  // log.debug(channel, resolution, x, y, z);

  return {
    channel,
    resolution,
    x,
    y,
    z,
  };
}

// sigmaNormalized: fraction of half-dimension that determines Gaussian spread
export const DEFAULT_SIGMA_NORMALIZED = 0.25;

// Request and usage buffers are scanned on a pixel grid of at most about this
// many samples. A brick covers many pixels, so large screens lose nothing.
const MAX_SAMPLED_PIXELS = 512 * 1024;

/**
 * The step between sampled pixels, in both X and Y, for a buffer of this size.
 * @returns 1 for buffers within MAX_SAMPLED_PIXELS.
 */
export function _pixelStride(width: number, height: number): number {
  return Math.max(1, Math.ceil(Math.sqrt((width * height) / MAX_SAMPLED_PIXELS)));
}

/**
 * Call callback(i, x, y) for the sampled pixels of an RGBA buffer, where i is
 * the index of the pixel's first byte. Rows follow from the buffer's length.
 * Without a valid width, every pixel is visited and x and y are undefined.
 */
export function _forEachSampledPixel(
  buffer: ArrayLike<number>,
  width: number | undefined,
  callback: (i: number, x?: number, y?: number) => void,
) {
  const maxPixels = Math.floor(buffer.length / 4);
  if (width === undefined || !(Number.isInteger(width) && width > 0)) {
    for (let pix = 0; pix < maxPixels; pix += 1) {
      callback(pix * 4);
    }
    return;
  }
  const height = Math.ceil(maxPixels / width);
  const stride = _pixelStride(width, height);
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const pix = y * width + x;
      if (pix < maxPixels) callback(pix * 4, x, y);
    }
  }
}

/**
 * Whether a request buffer asks for any brick, sampled like the request reads.
 * @param buffer The request buffer, RGBA per pixel.
 * @param width The width of the render target.
 */
export function _hasBrickRequests(buffer: Uint8Array, width: number): boolean {
  let hasRequests = false;
  _forEachSampledPixel(buffer, width, (i) => {
    if ((buffer[i] | buffer[i + 1] | buffer[i + 2] | buffer[i + 3]) !== 0) hasRequests = true;
  });
  return hasRequests;
}

export function _requestBufferToRequestObjects(
  buffer: ArrayLike<number>,
  k: number,
  optsForWeighting: { width?: number; height?: number; sigmaNormalized?: number },
): { requests: PtCoord[]; remaining: PtCoord[]; origRequestCount: number } {
  const counts = new Map<number, number>();

  const { width, height, sigmaNormalized } = optsForWeighting;

  const useWeighting = (
    width !== undefined && height !== undefined
    && Number.isInteger(width) && Number.isInteger(height)
    && width > 0 && height > 0
    && typeof sigmaNormalized === 'number'
  );
  if (!useWeighting) {
    log.warn('_requestBufferToRequestObjects: proceeding without weighting');
  }

  _forEachSampledPixel(buffer, width, (i, x, y) => {
    const r = buffer[i];
    const g = buffer[i + 1];
    const b = buffer[i + 2];
    const a = buffer[i + 3];
    if ((r | g | b | a) === 0) return;
    const packed = ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;

    let weight = 1.0;
    // x and y are set whenever the width is valid, which weighting requires.
    if (useWeighting && x !== undefined && y !== undefined) {
      const dx = x - (width / 2);
      const dy = y - (height / 2);
      // normalized distance relative to full width/height to be resolution-independent
      const nd = Math.sqrt((dx * dx) / (width * width) + (dy * dy) / (height * height));
      const norm = nd / sigmaNormalized;
      weight = Math.exp(-0.5 * norm * norm);
    }

    counts.set(packed, (counts.get(packed) || 0) + weight);
  });

  // Get the top K (potentially fewer than K) page table requests by weighted count.
  const sorted = Array.from(counts.entries()).toSorted((a, b) => b[1] - a[1]);
  const toRequest = ([packed]: [number, number]): PtCoord => ({
    x: (packed >> 22) & 0x3FF,
    y: (packed >> 12) & 0x3FF,
    z: packed & 0xFFF,
  });
  const requests = sorted.slice(0, k).map(toRequest);
  // The rest, still by weight: loaded too when their source chunks are cached.
  const remaining = sorted.slice(k).map(toRequest);

  return { requests, remaining, origRequestCount: counts.size };
}

// Key of a page table coordinate, for sets and maps of bricks.
function _ptKey({ x, y, z }: PtCoord): string {
  return `${x},${y},${z}`;
}

/**
 * The warm-up level: the finest level, short of the coarsest (the overview),
 * whose bricks all load within the budgets.
 * @param brickLayout Bricks per level, ZYX.
 * @param chunkKeysOf (level, bx, by, bz) => keys of the chunks a brick reads.
 * @returns The level index, or null when no level fits.
 */
export function _pickWarmUpLevel(
  brickLayout: number[][],
  chunkKeysOf: (level: number, bx: number, by: number, bz: number) => string[],
  {
    maxBricks = WARM_UP_MAX_BRICKS,
    maxChunkReads = WARM_UP_MAX_CHUNK_READS,
  }: { maxBricks?: number; maxChunkReads?: number } = {},
): number | null {
  let warmUpLevel: number | null = null;
  // Finer levels have more bricks and chunks, so stop at the first that does not fit.
  for (let level = brickLayout.length - 2; level >= 0; level--) {
    const [zBricks, yBricks, xBricks] = brickLayout[level];
    if (zBricks * yBricks * xBricks > maxBricks) break;
    const keys = new Set<string>();
    for (let z = 0; z < zBricks; z++) {
      for (let y = 0; y < yBricks; y++) {
        for (let x = 0; x < xBricks; x++) {
          chunkKeysOf(level, x, y, z).forEach(key => keys.add(key));
        }
      }
    }
    if (keys.size > maxChunkReads) break;
    warmUpLevel = level;
  }
  return warmUpLevel;
}

/**
 * Order requests so that bricks reading the same source chunk are adjacent and
 * fetched together, sharing one download and decode. Groups keep the order of
 * their first request, and requests keep their order within a group.
 * @param items Requests, highest priority first.
 * @param chunkKeysOf Source chunk keys of an item.
 */
export function _groupBySourceChunk<T>(
  items: T[], chunkKeysOf: (item: T) => string[] | null | undefined,
): T[] {
  const groups = new Map<string, T[]>();
  items.forEach((item, i) => {
    // Without known chunks, an item is a group of its own.
    const groupKey = chunkKeysOf(item)?.[0] ?? `#${i}`;
    const group = groups.get(groupKey) ?? [];
    group.push(item);
    groups.set(groupKey, group);
  });
  return Array.from(groups.values()).flat();
}

/* End extracted functions */

export class VolumeDataManager {
  imageLayerScopes: string[] | undefined;

  images: VolumeImages | undefined;

  brickSource: BrickSource | undefined;

  volumeInfo: (VolumeInfo & { channelsWithoutRange?: number[] }) | null;

  brickFailures: Map<string, number>;

  emptyProgressiveReads: number;

  progressiveLevel: number | null;

  isProgressiveLoadingEnabled: boolean;

  maxConcurrentBrickRequests: number;

  batchCount: number;

  _onBailout: (() => void) | null;

  brickLoads: Map<string, BrickLoad>;

  brickQueue: PtCoord[];

  totalBricksRequested: number;

  currentRequestCount: number;

  _lastChannelConfig: ChannelMappings | null;

  initError: string | null;

  initStatus: InitStatus;

  needsBailout: boolean;

  manuallyStopped: boolean;

  noNewRequests: boolean;

  k: number;

  timeStamp: number;

  triggerRequest: boolean;

  triggerUsage: boolean;

  LRUStack: number[];

  warmedUpSlots: Set<number>;

  warmUpLevel: number | null | undefined;

  overviewAttempts: Map<number, number>;

  overviewBricks: Map<number, number[]>;

  bc2pt: (PtCoord | null)[];

  BCUnusedIndex: number;

  BCFull: boolean;

  BCMinMax: [number, number][];

  BCTimeStamps: number[];

  isBusy: boolean;

  uploadCount: number;

  bricksEverLoaded: Set<string>;

  PT: PageTable;

  channels: ChannelMappings & {
    /** Lower when the dataset has fewer; dictates the page table size. */
    maxChannels: number;
  };

  bcTHREE: Data3DTexture | null;

  ptTHREE: Data3DTexture | null;

  channelWindows: ChannelWindow[];

  zarrStore: ZarrStore;

  deviceLimits: DeviceLimits;

  _contextRestoredCallbacks: (() => void)[];

  _isContextLost: boolean;

  _originalGlParam: WebGLRenderer | WebGL2RenderingContext;

  /** Null when constructed with a WebGL context instead of a renderer. */
  renderer: WebGLRenderer | null;

  gl: WebGL2RenderingContext;

  /**
   * @param glParam The renderer of the view, or a WebGL 2 context (in tests).
   */
  constructor(glParam: WebGLRenderer | WebGL2RenderingContext) {
    logWithColor('CLASS INITIALIZING');

    const isRenderer = 'getContext' in glParam && typeof glParam.getContext === 'function';
    log.debug('VolumeDataManager constructor', { glParam, isRenderer });

    // The volume shaders need WebGL 2 (3D textures).
    this.gl = (isRenderer ? glParam.getContext() : glParam) as WebGL2RenderingContext;
    this.renderer = isRenderer ? glParam : null;

    // Create a mock context if we couldn't get a real one
    if (!this.gl || typeof this.gl.getParameter !== 'function') {
      log.debug('Unable to get WebGL context, using mock context');
      const defaults: Record<string, number> = {
        MAX_TEXTURE_SIZE: 4096,
        MAX_3D_TEXTURE_SIZE: 256,
        MAX_RENDERBUFFER_SIZE: 4096,
        MAX_UNIFORM_BUFFER_BINDINGS: 16,
      };
      const mockContext = {
        // Return reasonable defaults
        getParameter: (param: string) => defaults[param] || 0,
        isContextLost: () => false,
        MAX_TEXTURE_SIZE: 'MAX_TEXTURE_SIZE',
        MAX_3D_TEXTURE_SIZE: 'MAX_3D_TEXTURE_SIZE',
        MAX_RENDERBUFFER_SIZE: 'MAX_RENDERBUFFER_SIZE',
        MAX_UNIFORM_BUFFER_BINDINGS: 'MAX_UNIFORM_BUFFER_BINDINGS',
      };
      this.gl = mockContext as unknown as WebGL2RenderingContext;
    }

    // Store references for context loss handling
    this._originalGlParam = glParam;
    this._isContextLost = false;
    this._contextRestoredCallbacks = [];

    // Add context loss event listeners if we have a real WebGL context
    if (this.gl && this.gl.canvas) {
      this.gl.canvas.addEventListener('webglcontextlost', this._handleContextLost.bind(this));
      this.gl.canvas.addEventListener('webglcontextrestored', this._handleContextRestored.bind(this));
    }

    log.debug('GL CONSTANTS');
    log.debug(this.gl);
    log.debug(this.gl.TEXTURE0);
    log.debug('RENDERER');
    log.debug(this.renderer);

    this.deviceLimits = {
      maxTextureSize: this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE),
      max3DTextureSize: this.gl.getParameter(this.gl.MAX_3D_TEXTURE_SIZE),
      maxRenderbufferSize: this.gl.getParameter(this.gl.MAX_RENDERBUFFER_SIZE),
      maxUniformBufferBindings: this.gl.getParameter(this.gl.MAX_UNIFORM_BUFFER_BINDINGS),
    };

    this.zarrStore = {
      resolutions: 0, // 6 (the number of resolutions aka. pyramid levels in the file)
      chunkSize: [], // [32, 32, 32]
      shapes: [], // [[795, 1024, 1024], ..., [64, 64, 64], [32, 32, 32]]
      arrays: [], // [array0, array1, array2, array3, array4, array5]
      dtype: '', // 'uint8'
      physicalSizeTotal: [], // [795 x 0.0688, 1024 x 0.03417, 1024 x 0.03417]
      physicalSizeVoxel: [], // [0.0688, 0.03417, 0.03417]
      brickLayout: [], // [[25, 32, 32],[13, 16, 16], ..., [2,2,2],[1,1,1]]
      // store: '', // ref to this.store
      // group: '', // ref to this.group
      channelCount: 1, // MAX 7 TODO: get from zarr metadata
      scales: [], // downsample ratios, [x,y,z] per resolution level
    };

    // Value range of each Zarr channel from the image metadata, or undefined.
    this.channelWindows = [];

    this.ptTHREE = null;
    this.bcTHREE = null;

    this.channels = {
      maxChannels: 7, // lower when dataset has fewer, dictates page table size
      zarrMappings: [], // stores the zarr channel index for every one of the up to 7 channels
      colorMappings: [], // stores the PT slot for every color
      downsampleMin: [], // stores the downsample min for every one of the up to 7 channels
      downsampleMax: [], // stores the downsample max for every one of the up to 7 channels
    };

    this.PT = {
      channelOffsets: [
        [0, 0, 1],
        [0, 1, 0],
        [0, 1, 1],
        [1, 0, 0],
        [1, 0, 1],
        [1, 1, 0],
        [1, 1, 1],
      ],
      anchors: [],
      offsets: [],
      xExtent: 0, // includes the offset inclusive
      yExtent: 0, // includes the offset inclusive
      zExtent: 0, // includes the offset inclusive
      z0Extent: 0, // l0 z extent
      zTotal: 0, // original z extent plus the l0 z extent times the channel count
      lowestDataRes: 0,
    };

    // this.minimumMin = 255;
    // this.maximumMin = 0;
    // this.minimumMax = 255;
    // this.maximumMax = 0;

    // this.bricksAllocated = 0;
    this.bricksEverLoaded = new Set();
    // Bricks written to the brick cache, so that the view can tell whether a
    // frame it holds is missing any.
    this.uploadCount = 0;

    // Properties for volume rendering
    // this.originalScale = [1, 1, 1]; // Original dimensions
    // this.physicalScale = [{ size: 1 }, { size: 1 }, { size: 2.1676 }]; // Physical size scaling
    // this.physicalScale = [{ size: 1 }, { size: 1 }, { size: 1 }]; // Physical size scaling
    // this.testArray = [];
    // this.ptArray = [];
    // this.ptManOffsets = [];

    // top k page table addresses
    // this.requestsStack = [];
    this.isBusy = false;

    // brick cache structure for internal calculations
    this.BCTimeStamps = new Array(TOTAL_NUM_BRICKS).fill(0);
    this.BCMinMax = new Array<[number, number]>(TOTAL_NUM_BRICKS).fill([0, 0]);
    this.BCFull = false;
    this.BCUnusedIndex = 0;

    // brick cache to page table mapping
    this.bc2pt = new Array(TOTAL_NUM_BRICKS).fill(null);

    // Bricks of the coarsest level, per channel slot. They load first for every
    // channel and are never evicted, so each channel always has something to show.
    this.overviewBricks = new Map(); // slot -> brick cache indices
    this.overviewAttempts = new Map(); // slot -> overview loads tried
    // The warm-up level (see WARM_UP_MAX_CHUNK_READS): undefined until picked,
    // null when no level fits. Slots that loaded it are not loaded again.
    this.warmUpLevel = undefined;
    this.warmedUpSlots = new Set();

    // top k unused brick cache addresses
    this.LRUStack = [];
    // this.LRUReady = false;
    this.triggerUsage = true;
    this.triggerRequest = false;
    this.timeStamp = 0;
    // Bricks per batch, and the minimum length of LRUStack. Follows the fetch
    // limit (see setMaxConcurrentBrickRequests and _getBricksPerBatch).
    this.k = _getBricksPerBatch(DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS);
    this.noNewRequests = false;
    this.manuallyStopped = false; // Flag to track if user manually stopped loading

    this.needsBailout = false; // Flag to indicate if we need to bail out of processing requests

    // Add initialization status
    this.initStatus = INIT_STATUS.NOT_STARTED;
    this.initError = null;

    // Store the last known configuration for context restoration
    this._lastChannelConfig = null;

    // Track loading progress
    this.currentRequestCount = 0; // Number of requests currently being processed
    this.totalBricksRequested = 0; // Total number of bricks requested in current batch
    // Page table coordinates of the current batch that have not started loading.
    this.brickQueue = [];
    // Bricks being fetched, by page table key, including those of earlier batches
    // that bailed out: { ptCoord, chunkKeys, controller, isAbortable, missedRequests,
    // promise }.
    this.brickLoads = new Map();
    // Ends the current batch's wait early; set while a batch that can bail out runs.
    this._onBailout = null;
    // Batches started, so that bricks of earlier batches do not count as progress.
    this.batchCount = 0;
    this.maxConcurrentBrickRequests = DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS;
    // Progressive loading (see setProgressiveLoading): the finest level bricks
    // may be requested at (the shader's minRequestRes), or null to start from the
    // coarsest level, and the request reads in a row that found nothing missing.
    this.isProgressiveLoadingEnabled = false;
    this.progressiveLevel = null;
    this.emptyProgressiveReads = 0;
    // Failed loads per page table key, until the brick loads.
    this.brickFailures = new Map();

    // Dataset description for the info panel, set by init.
    this.volumeInfo = null;

    logWithColor('VolumeDataManager constructor complete');
  }

  /**
   * Get loading progress information
   * @returns Loading progress with bricksLoaded, totalBricks, isLoading, and percentage
   */
  getLoadingProgress(): LoadingProgress {
    const bricksLoaded = this.bricksEverLoaded.size;
    const isLoading = !this.noNewRequests && this.currentRequestCount > 0;
    const percentage = this.totalBricksRequested > 0
      ? ((this.totalBricksRequested - this.currentRequestCount) / this.totalBricksRequested) * 100
      : 0;

    return {
      bricksLoaded,
      currentRequestCount: this.currentRequestCount,
      totalBricksRequested: this.totalBricksRequested,
      isLoading,
      percentage,
      noNewRequests: this.noNewRequests,
      // Unlike noNewRequests, which is also set once nothing is left to load.
      isManuallyStopped: this.manuallyStopped === true,
    };
  }

  /**
   * Decoded bytes of the source chunks read so far, for the volume info panel.
   * Chunks read again after leaving the chunk cache count again.
   */
  getLoadedBytes(): number {
    return this.brickSource?.cache?.stats().loadedBytes ?? 0;
  }

  /**
   * Bricks of the current batch, waiting or being fetched, per render level.
   * For the volume info panel.
   */
  getQueueStatus(): { queuedByLevel: number[]; } | null {
    if (this.initStatus !== INIT_STATUS.COMPLETE) return null;
    const ptInfo = { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors };
    const queuedByLevel = new Array(this.zarrStore.resolutions).fill(0);
    const loading = Array.from(this.brickLoads.values(), ({ ptCoord }) => ptCoord);
    [...this.brickQueue, ...loading].forEach(({ x, y, z }) => {
      queuedByLevel[_ptToZarr(x, y, z, ptInfo).resolution] += 1;
    });
    return { queuedByLevel };
  }

  /**
   * Manually stop loading and render at highest resolution
   */
  stopLoading() {
    log.debug('Manually stopping data loading');
    this.noNewRequests = true;
    this.manuallyStopped = true;
    this.requestBailout();
    // Overview loads are kept, so that every channel still has something to show.
    this._abortBrickLoads(() => true, 'Brick load aborted: loading was stopped');
    // Reset progress counters to reflect stopped state
    this.currentRequestCount = 0;
    this.totalBricksRequested = 0;
  }

  /**
   * Set how many bricks may be fetched at once, and with it the bricks per
   * batch (k), so that a batch can use every fetch slot. Takes effect for
   * fetches and batches not yet started. Higher limits help with servers that
   * allow many parallel requests (e.g. over HTTP/2), at the cost of more decoded
   * chunks held in memory at once.
   * @param value A positive integer, or Infinity for no
   * limit. null or undefined restores the default.
   */
  setMaxConcurrentBrickRequests(value: number | null | undefined) {
    let limit = value ?? DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS;
    if (!(limit === Infinity || (Number.isInteger(limit) && limit > 0))) {
      log.warn('Expected a positive integer or Infinity for the maximum number of '
        + `concurrent brick requests, got ${value}; using ${DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS}`);
      limit = DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS;
    }
    this.maxConcurrentBrickRequests = limit;
    this.k = _getBricksPerBatch(limit);
  }

  /**
   * Stop the batch in flight early, e.g. when the view has changed: it starts
   * no further bricks and stops waiting for those still loading, so that the
   * buffers are read again for the current view. Bricks still loading finish
   * and upload, unless the next request read finds that they are no longer
   * needed (see _abortUnrequestedBrickLoads).
   */
  requestBailout() {
    this.needsBailout = true;
    this._onBailout?.();
  }

  /**
   * Abort the loads of bricks from batches that can bail out (not overviews).
   * @param reason Why, for the AbortError that the brick's reads reject with.
   */
  _abortBrickLoads(shouldAbort: (load: BrickLoad) => boolean, reason: string) {
    this.brickLoads.forEach((load) => {
      if (load.isAbortable && shouldAbort(load)) {
        log.debug('aborting brick load', load.ptCoord, reason);
        const { x, y, z } = load.ptCoord;
        load.controller.abort(createAbortReason(`${reason} (page table ${x},${y},${z})`));
      }
    });
  }

  /**
   * Opt in to progressive loading: the view refines one level at a time, from
   * the coarsest level down. No brick of a level loads until every brick the
   * view needs at the next coarser level has loaded (or failed repeatedly).
   * Shows progress sooner, but reaching the requested level takes longer and
   * loads more bricks.
   *
   * The shader enforces this: it requests no brick finer than
   * getMinRequestLevel(), and requests the brick at that level instead. Since
   * the brick at that level is then resident, rays continue past it, so bricks
   * further back are requested too, which they would not be while each pixel
   * requests only the first brick it misses at the finest level.
   */
  setProgressiveLoading(isEnabled: boolean) {
    const isChanged = this.isProgressiveLoadingEnabled !== (isEnabled === true);
    this.isProgressiveLoadingEnabled = isEnabled === true;
    if (isChanged) this.resetProgressiveLevel();
  }

  /**
   * Restart progressive loading from the coarsest level, e.g. when the view has
   * changed and newly visible regions need their coarse levels first. Levels
   * whose bricks are all resident are passed again within a few request reads.
   */
  resetProgressiveLevel() {
    this.progressiveLevel = null;
    this.emptyProgressiveReads = 0;
  }

  /**
   * The finest level that bricks may be requested at, for the shader's
   * minRequestRes uniform.
   * @returns 0 without progressive loading.
   */
  getMinRequestLevel(): number {
    if (!this.isProgressiveLoadingEnabled || !this.zarrStore.resolutions) return 0;
    return this.progressiveLevel ?? this.zarrStore.resolutions - 1;
  }

  /**
   * With progressive loading, move on to the next finer level once request
   * reads in a row find nothing missing at or above the current level, and no
   * brick at those levels is still loading.
   * @param requested All bricks in the
   * request buffer; the shader requests none finer than getMinRequestLevel().
   * @returns Whether a finer level is left to load.
   */
  _advanceProgressiveLevel(requested: { x: number; y: number; z: number; }[]): boolean {
    const level = this.getMinRequestLevel();
    if (!this.isProgressiveLoadingEnabled || level === 0) return false;
    const ptInfo = { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors };
    const levelOf = ({ x, y, z }: PtCoord) => _ptToZarr(x, y, z, ptInfo).resolution;
    // A brick that keeps failing no longer holds back finer levels.
    const isOutstanding = (ptCoord: PtCoord) => (this.brickFailures.get(_ptKey(ptCoord)) ?? 0)
      < MAX_PROGRESSIVE_BRICK_FAILURES;
    const isMissing = requested.some(isOutstanding)
      || Array.from(this.brickLoads.values()).some(({ ptCoord }) => levelOf(ptCoord) >= level);
    this.emptyProgressiveReads = isMissing ? 0 : this.emptyProgressiveReads + 1;
    if (this.emptyProgressiveReads >= EMPTY_READS_BEFORE_FINER_LEVEL) {
      this.progressiveLevel = level - 1;
      this.emptyProgressiveReads = 0;
      log.debug('progressive loading: requesting bricks down to level', this.progressiveLevel);
    }
    return true;
  }

  /**
   * Abort loads of bricks that the current view no longer requests, once the
   * request buffer has omitted them MISSED_REQUESTS_BEFORE_ABORT times in a row,
   * so that their downloads stop taking bandwidth and fetch slots.
   * @param requested Page table
   * coordinates of all bricks in the current request buffer.
   */
  _abortUnrequestedBrickLoads(requested: { x: number; y: number; z: number; }[]) {
    const requestedKeys = new Set(requested.map(_ptKey));
    this._abortBrickLoads((load) => {
      if (requestedKeys.has(_ptKey(load.ptCoord))) {
        // eslint-disable-next-line no-param-reassign
        load.missedRequests = 0;
        return false;
      }
      // eslint-disable-next-line no-param-reassign
      load.missedRequests += 1;
      return load.missedRequests >= MISSED_REQUESTS_BEFORE_ABORT;
    }, 'Brick load aborted: the view no longer requests this brick');
  }

  /**
   * Manually restart loading
   */
  restartLoading() {
    log.debug('Manually restarting data loading');
    this.noNewRequests = false;
    this.manuallyStopped = false;
    this.needsBailout = false;
    this.triggerUsage = true;
    // Reset progress counters
    this.currentRequestCount = 0;
    this.totalBricksRequested = 0;
  }

  /**
   * Handle WebGL context loss
   */
  _handleContextLost(event: Event) {
    logWithColor('CONTEXT LOST');
    log.warn('WebGL context lost, preventing default and setting flag');
    event.preventDefault();
    this._isContextLost = true;

    // Store current channel configuration for restoration
    if (this.channels && this.channels.zarrMappings) {
      this._lastChannelConfig = {
        zarrMappings: [...this.channels.zarrMappings],
        colorMappings: [...this.channels.colorMappings],
        downsampleMin: [...this.channels.downsampleMin],
        downsampleMax: [...this.channels.downsampleMax],
      };
    }
  }

  /**
   * Handle WebGL context restoration
   */
  _handleContextRestored() {
    logWithColor('CONTEXT RESTORED');
    log.warn('WebGL context restored, reinitializing textures');
    this._isContextLost = false;

    // Reinitialize WebGL context reference
    if (this.renderer) {
      this.gl = this.renderer.getContext() as WebGL2RenderingContext;
    }

    // Restore channel configuration if available
    if (this._lastChannelConfig) {
      this.channels.zarrMappings = [...this._lastChannelConfig.zarrMappings];
      this.channels.colorMappings = [...this._lastChannelConfig.colorMappings];
      this.channels.downsampleMin = [...this._lastChannelConfig.downsampleMin];
      this.channels.downsampleMax = [...this._lastChannelConfig.downsampleMax];
      log.debug('Restored channel configuration after context loss');
    }

    // Reinitialize textures if they were previously created
    if (this.PT && this.zarrStore && this.zarrStore.brickLayout) {
      try {
        this.initMRMCPT();
        log.debug('Successfully reinitialized MRMCPT after context restoration');
      } catch (error) {
        log.error('Failed to reinitialize MRMCPT after context restoration:', error);
      }
    }

    // Call any registered restoration callbacks
    this._contextRestoredCallbacks.forEach((callback) => {
      try {
        callback();
      } catch (error) {
        log.error('Error in context restored callback:', error);
      }
    });
  }

  /**
   * Check if WebGL context is lost
   */
  isContextLost() {
    if (this._isContextLost) return true;
    if (this.gl && typeof this.gl.isContextLost === 'function') {
      return this.gl.isContextLost();
    }
    return false;
  }

  /**
   * Register a callback to be called when context is restored
   */
  onContextRestored(callback: () => void) {
    if (typeof callback === 'function') {
      this._contextRestoredCallbacks.push(callback);
    }
  }

  initImages(images: VolumeImages | undefined, imageLayerScopes: string[] | undefined) {
    logWithColor('INIT IMAGES');
    this.images = images;
    this.imageLayerScopes = imageLayerScopes;
  }

  /** The image wrapper of the first image layer. */
  _getImageWrapper(): AbstractImageWrapper | undefined {
    const firstScope = this.imageLayerScopes?.[0];
    return firstScope ? this.images?.[firstScope]?.image?.instance : undefined;
  }

  /**
   * The Zarr channel of a spatialTargetC value, which may be a channel name.
   * @returns -1 for a name the image does not have.
   */
  _toZarrChannel(targetC: number | string | null | undefined): number | undefined {
    if (targetC === null || targetC === undefined) return undefined;
    if (typeof targetC === 'number') return targetC;
    return this._getImageWrapper()?.getChannelIndex(targetC) ?? -1;
  }

  /**
   * Initialize the VolumeDataManager with Zarr store details and device limits
   * This should be called ONCE at website initialization
   * TODO(mark): merge this with the constructor?
   * @param config Channel coordination of the first image layer.
   * @param loadingOptions Fixed for the loaded image, since they change the page table.
   * @returns Object with Zarr store details and device limits
   */
  async init(
    config: ChannelCoordinationValues,
    loadingOptions: { zReduction?: VolumeZReduction } = {},
  ): Promise<InitResult> {
    logWithColor('INIT()');
    // Prevent multiple initializations
    if (this.initStatus !== INIT_STATUS.NOT_STARTED) {
      log.debug('VolumeDataManager init() was called more than once!');

      if (this.initStatus === INIT_STATUS.COMPLETE) {
        // Return existing initialized data
        return {
          success: true,
          deviceLimits: this.deviceLimits,
          zarrStore: this.zarrStore,
          // physicalScale: this.physicalScale,
          physicalSizeTotal: this.zarrStore.physicalSizeTotal,
          physicalSizeVoxel: this.zarrStore.physicalSizeVoxel,
          error: null,
        };
      }

      if (this.initStatus === INIT_STATUS.FAILED) {
        return {
          success: false,
          error: this.initError || 'Unknown initialization error',
        };
      }

      // Still in progress, return a pending state
      return {
        success: false,
        pending: true,
        error: 'Initialization in progress',
      };
    }

    this.initStatus = INIT_STATUS.IN_PROGRESS;
    logWithColor('INIT() IN PROGRESS');
    try {
      // Query Zarr store details

      // Get all resolution levels
      const imageWrapper = this._getImageWrapper();

      // OME-Zarr or OME-TIFF levels, plus the matching region reader.
      const {
        labels, arrays: sourceArrays, dtype, createRegionReader,
      } = await getVolumeSources(imageWrapper);

      // Try to load each resolution level in order
      /*
      const loadPromises = [];
      for (let i = 0; i < resolutions; i++) {
        loadPromises.push(this.tryLoadResolution(i, arrays));
      }

      const results = await Promise.all(loadPromises);

      log.debug('results', results);

      // Verify all resolutions were loaded successfully
      const failedResolutions = results.filter(r => !r.success);
      if (failedResolutions.length > 0) {
        throw new Error(`Failed to load ${failedResolutions.length} resolution levels: ${failedResolutions.map(r => r.level).join(', ')}`);
      }

      console.info(`Successfully loaded ${resolutions} resolution levels.`);
      */

      // console.info('shapes', shapes);
      // console.info('arrays', arrays);

      // Get the first array for metadata
      if (imageWrapper && sourceArrays.length > 0) {
        const sourceAxisSize = (axis: string) => (labels.includes(axis)
          ? sourceArrays[0].shape[labels.indexOf(axis)] : 1);
        // In the units of imageWrapper.getSpatialUnit().
        const sourceSpacing = imageWrapper.getVoxelSpacing();

        // Render levels are logical: a source array plus a Z reduction factor.
        // Bricks are 32^3 regions read independently of the source chunk shape.
        // Source levels too large for the page table are dropped, so arrays and
        // spacing start at the finest source that fits.
        const {
          levels, arrays, spacing, firstSource,
        } = _planLevelsWithinPageTable({
          arrays: sourceArrays,
          labels,
          spacing: sourceSpacing,
          mode: loadingOptions.zReduction,
          maxLevels: MAX_RESOLUTION_LEVELS,
          channelCount: Math.min(sourceAxisSize('c'), MAX_CHANNELS),
          max3DTextureSize: this.deviceLimits?.max3DTextureSize || Infinity,
        });
        if (firstSource > 0) {
          log.warn(`Volume too large for the page table: rendering from source level ${firstSource}, skipping the ${firstSource} finest`);
        }
        this.volumeInfo = getVolumeInfo({
          sourceArrays,
          dtype,
          labels,
          levels,
          firstSource,
          maxShape: MAX_LEVEL_SHAPE,
          spacing: sourceSpacing,
          spacingUnit: imageWrapper.getSpatialUnit(),
        });
        const array0 = arrays[0];
        log.debug('volume levels [source, zFactor, zMode, shape ZYX]', levels.map(
          level => [level.source, level.zFactor, level.zMode, level.shape],
        ));

        // Every level is rendered, however much source data its bricks decode
        // (e.g. whole-plane chunks at full resolution make them slow).
        const bytesPerElement = getBytesPerElement(dtype);
        log.debug('volume levels: MiB decoded per brick', levels.map(level => decodedBytesPerBrick(
          level, arrays[level.source], labels, bytesPerElement,
        ) / (2 ** 20)));

        const axisSize = (axis: string) => (labels.includes(axis) ? array0.shape[labels.indexOf(axis)] : 1);
        const shapes = levels.map(level => [axisSize('t'), axisSize('c'), ...level.shape]);

        // Update store information. Shapes, brick layout, and scales describe logical levels.
        this.zarrStore = {
          resolutions: levels.length,
          levels,
          chunkSize: array0.chunks,
          shapes, // TCZYX
          arrays,
          dtype,
          physicalSizeTotal: levels[0].shape.map((size, axis) => size * spacing[axis]),
          physicalSizeVoxel: spacing,
          brickLayout: levels.map(level => level.shape.map(size => Math.ceil(size / BRICK_SIZE))),
          channelCount: shapes[0][1],
          // XYZ ratios relative to level-0 voxels, as the shader expects (extent / scale).
          scales: levels.map(level => [...level.ratio].reverse()),
          finestLevel: 0, // finest renderable level
        };
        this.brickSource = createVolumeBrickSource({
          arrays, levels, labels, createRegionReader,
        });
        // A mean or max read covers every source plane of a bin: no warm-up level.
        if (loadingOptions.zReduction === 'mean' || loadingOptions.zReduction === 'max') {
          this.warmUpLevel = null;
        }

        // initializing channel mappings and slots as empty
        this.channels.colorMappings = new Array(Math.min(this.zarrStore.channelCount, 7)).fill(-1);
        this.channels.zarrMappings = new Array(Math.min(this.zarrStore.channelCount, 7)).fill(undefined);
        this.channels.downsampleMin = new Array(Math.min(this.zarrStore.channelCount, 7)).fill(undefined);
        this.channels.downsampleMax = new Array(Math.min(this.zarrStore.channelCount, 7)).fill(undefined);

        // log.debug('zarrMappings in init', this.channels.zarrMappings);
        // log.debug('downsampleMin in init', this.channels.downsampleMin);
        // log.debug('downsampleMax in init', this.channels.downsampleMax);

        // log.debug('zarrStore', this.zarrStore);

        // init channel mappings
        // log.debug('initializing channel mappings');
        log.debug('config', config);
        // for each key in config, add to channel mappings
        // Value ranges from the metadata: OMERO windows (OME-Zarr), or the
        // sample range an OME-TIFF writer recorded.
        this.channelWindows = await imageWrapper.getChannelWindows();
        log.debug('channelWindows', this.channelWindows);
        // Channels stored over a fallback range, for a warning in the info panel.
        // uint8 is stored as is, so needs no range.
        this.volumeInfo.channelsWithoutRange = this.volumeInfo.dtype === 'uint8' ? []
          : Array.from({ length: this.volumeInfo.channelCount }, (_, zarrChannel) => zarrChannel)
            .filter(zarrChannel => !this._getStorageRange(zarrChannel));

        Object.keys(config).forEach((key, i) => {
          const configChannel = this._toZarrChannel(config[key]?.spatialTargetC);
          this.channels.zarrMappings[i] = configChannel;
          this.channels.colorMappings[i] = i;
          // Undefined until the overview brick loads, when there is no range in the metadata.
          [this.channels.downsampleMin[i], this.channels.downsampleMax[i]] = this
            ._getStorageRange(configChannel) ?? [];
        });
        log.debug('zarrMappings after init', this.channels.zarrMappings);
        log.debug('colorMappings after init', this.channels.colorMappings);
        log.debug('downsampleMin after init', this.channels.downsampleMin);
        log.debug('downsampleMax after init', this.channels.downsampleMax);

        // Initialize MRMCPT textures after we have all the necessary information
        this.initMRMCPT();
        // this.populateMRMCPT();
        // this.testTexture();
      }

      this.initStatus = INIT_STATUS.COMPLETE;
      logWithColor('INIT() COMPLETE');

      // log.debug(this.zarrStore);

      // Return data that can be displayed in the HUD
      return {
        success: true,
        deviceLimits: this.deviceLimits,
        zarrStore: this.zarrStore,
        // physicalScale: this.physicalScale,
        physicalSizeTotal: this.zarrStore.physicalSizeTotal,
        physicalSizeVoxel: this.zarrStore.physicalSizeVoxel,
        error: null,
      };
    } catch (error) {
      logWithColor('INIT() FAILED');
      log.error('Error initializing VolumeDataManager:', error);
      this.initStatus = INIT_STATUS.FAILED;
      this.initError = (error instanceof Error && error.message) || 'Unknown error';

      return {
        success: false,
        error: this.initError,
      };
    }
  }

  /**
   * Value range of a channel mapped to 0-255 in the uint8 brick cache: from
   * ImageWrapper.getChannelWindows, the OMERO window (OME-Zarr), or the sample
   * range recorded in an OME-TIFF.
   * @returns Undefined when the metadata has no range;
   * the first brick then sets it (see _loadBrick).
   */
  _getStorageRange(zarrChannel: number | undefined): [number, number] | undefined {
    return zarrChannel === undefined ? undefined : this.channelWindows?.[zarrChannel];
  }

  /**
   * The value range stored as 0-255 in the brick cache, per UI channel (in the
   * order of channels.colorMappings), so that contrast windows in data values
   * can be mapped to the shader's 0-1. Null while a channel's range is unknown.
   */
  getStorageRanges(): Array<[number, number] | null> {
    const isUint8 = formatDtype(this.zarrStore.dtype) === 'uint8';
    return this.channels.colorMappings.map((slot) => {
      if (slot < 0) return null;
      // Stored as is (see _loadBrick).
      if (isUint8) return [0, 255];
      const min = this.channels.downsampleMin[slot];
      const max = this.channels.downsampleMax[slot];
      return min === undefined || max === undefined ? null : [min, max];
    });
  }

  /**
   * Initialize the BrickCache and PageTable
   * MRMCPT: multi-resolution multi-channel page table
   *
   * Depends on:
   *   - zarrStore.brickLayout
   *   - zarrMappings.length (zarrMappings: the zarr channel index for every one of the up to 7 channels)
   *   -
   */
  initMRMCPT() {
    logWithColor('initMRMCPT');

    // log.debug('initMRMCPT', this.zarrStore.shapes[0]);
    // log.debug('initMRMCPT', this.zarrStore.channelCount);
    // log.debug('initMRMCPT', this.channels.zarrMappings);
    // log.debug('initMRMCPT', this.channels.colorMappings);

    const { PT, ptTHREE, bcTHREE } = _initMRMCPT(
      this.zarrStore.brickLayout,
      this.channels.zarrMappings.length,
    );

    this.PT = PT;
    this.ptTHREE = ptTHREE;
    this.bcTHREE = bcTHREE;

    logWithColor('initMRMCPT() COMPLETE');
  }

  async initTexture() {
    if (this.isBusy) return;
    logWithColor('initTexture - loading the overview brick of each channel');
    this.isBusy = true;
    await this._loadOverviews();
    await this._loadWarmUps();
    this.isBusy = false;
  }

  /**
   * Page table requests for every brick of the warm-up level, for the given
   * channel slots. Picks the warm-up level on the first call.
   * @param slots Mapped channel slots.
   */
  _warmUpRequests(slots: number[]): PtCoord[] {
    const { brickLayout } = this.zarrStore;
    const { brickSource } = this;
    if (this.warmUpLevel === undefined && brickSource) {
      // The same for every channel, which share the chunk layout.
      const zarrChannel = this.channels.zarrMappings[slots[0]];
      this.warmUpLevel = _pickWarmUpLevel(brickLayout, (level, bx, by, bz) => brickSource
        .brickChunkKeys({
          level, t: 0, c: zarrChannel, bx, by, bz,
        }));
      log.debug('warm-up level', this.warmUpLevel);
    }
    const level = this.warmUpLevel;
    if (level === null || level === undefined) return [];
    const [zBricks, yBricks, xBricks] = brickLayout[level];
    return slots.flatMap((slot) => {
      const requests: PtCoord[] = [];
      for (let z = 0; z < zBricks; z++) {
        for (let y = 0; y < yBricks; y++) {
          for (let x = 0; x < xBricks; x++) {
            requests.push(_zarrToPt(slot, level, x, y, z, this.PT));
          }
        }
      }
      return requests;
    });
  }

  /**
   * Load the warm-up level of mapped channels that have not loaded it yet.
   * Tried once per channel slot: bricks that fail are left to the regular requests.
   * @returns Whether any warm-up requests were made.
   */
  async _loadWarmUps(): Promise<boolean> {
    if (!this.brickSource?.brickChunkKeys) return false;
    const slots = this.channels.zarrMappings
      .map((zarrChannel, slot) => ((zarrChannel === undefined || zarrChannel === -1) ? null : slot))
      .filter((slot): slot is number => slot !== null && !this.warmedUpSlots.has(slot));
    if (slots.length === 0) return false;
    slots.forEach(slot => this.warmedUpSlots.add(slot));
    const requests = this._warmUpRequests(slots);
    if (requests.length === 0) return false;
    logWithColor(`loading ${requests.length} bricks of warm-up level ${this.warmUpLevel}`);
    await this.handleBrickRequests(requests, { canBailOut: false });
    return true;
  }

  /**
   * Page table requests for the bricks of the coarsest level (one brick when it
   * is the overview level) that are not pinned yet, for each mapped channel slot
   * with overview loads left to try.
   */
  _overviewRequests(): PtCoord[] {
    const resolution = this.zarrStore.brickLayout.length - 1;
    const [zBricks, yBricks, xBricks] = this.zarrStore.brickLayout[resolution];
    return this.channels.zarrMappings.flatMap((zarrChannel, slot) => {
      const pinnedIndices = this.overviewBricks.get(slot) ?? [];
      if (zarrChannel === undefined
        || pinnedIndices.length >= zBricks * yBricks * xBricks
        || (this.overviewAttempts.get(slot) ?? 0) >= MAX_OVERVIEW_ATTEMPTS) {
        return [];
      }
      const pinned = new Set(pinnedIndices.map(bcIndex => this.bc2pt[bcIndex])
        .filter(pt => pt !== null).map(_ptKey));
      const requests: PtCoord[] = [];
      for (let z = 0; z < zBricks; z++) {
        for (let y = 0; y < yBricks; y++) {
          for (let x = 0; x < xBricks; x++) {
            const ptCoord = _zarrToPt(slot, resolution, x, y, z, this.PT);
            if (!pinned.has(_ptKey(ptCoord))) requests.push(ptCoord);
          }
        }
      }
      return requests;
    });
  }

  /**
   * Load and pin the overview bricks of channels that do not have them all yet.
   * Bricks that fail are requested again by the next call, up to
   * MAX_OVERVIEW_ATTEMPTS loads per channel slot.
   * @returns Whether any overview requests were made.
   */
  async _loadOverviews(): Promise<boolean> {
    const requests = this._overviewRequests();
    if (requests.length === 0) return false;
    const ptInfo = { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors };
    const slotOf = ({ x, y, z }: PtCoord) => _ptToZarr(x, y, z, ptInfo).channel;
    new Set(requests.map(slotOf)).forEach((slot) => {
      if (!this.overviewBricks.has(slot)) this.overviewBricks.set(slot, []);
      this.overviewAttempts.set(slot, (this.overviewAttempts.get(slot) ?? 0) + 1);
    });
    // Pin bricks that the regular requests already loaded, so they count as done.
    const residentIndices = new Map<string, number>();
    this.bc2pt.forEach((pt, bcIndex) => {
      if (pt) residentIndices.set(_ptKey(pt), bcIndex);
    });
    const toFetch = requests.filter((ptCoord) => {
      const bcIndex = residentIndices.get(_ptKey(ptCoord));
      if (bcIndex === undefined) return true;
      this.overviewBricks.get(slotOf(ptCoord))?.push(bcIndex);
      return false;
    });
    const uploaded = await this.handleBrickRequests(toFetch, { canBailOut: false });
    uploaded.forEach(({ ptCoord, bcIndex }) => {
      this.overviewBricks.get(slotOf(ptCoord))?.push(bcIndex);
    });
    return true;
  }

  updateChannels(channelProps: ChannelCoordinationValues) {
    logWithColor('updateChannels');
    log.debug('channelProps', channelProps);

    // log.error('TODO: init channel mappings first ');
    log.debug('this.channels.zarrMappings', this.channels.zarrMappings);
    log.debug('this.channels.colorMappings', this.channels.colorMappings);
    log.debug('this.channels.downsampleMin', this.channels.downsampleMin);
    log.debug('this.channels.downsampleMax', this.channels.downsampleMax);

    if (this.channels.zarrMappings.length === 0) {
      log.debug('channels not initialized yet');
      return;
    }

    // Early exit check: compare requested mappings with current mappings
    const requestedZarrChannels = Object.values(channelProps)
      .map(channelData => this._toZarrChannel(channelData?.spatialTargetC))
      .filter(targetC => targetC !== undefined);

    const currentZarrChannels = this.channels.zarrMappings
      .filter(mapping => mapping !== undefined);
    const isRequested = (mapping: number | undefined) => (
      mapping !== undefined && requestedZarrChannels.includes(mapping)
    );

    // Create sorted arrays for comparison
    const requestedSorted = [...new Set(requestedZarrChannels)].sort((a, b) => a - b);
    const currentSorted = [...new Set(currentZarrChannels)].sort((a, b) => a - b);

    // Early exit if mappings haven't changed
    if (requestedSorted.length === currentSorted.length
        && requestedSorted.every((val, index) => val === currentSorted[index])) {
      log.debug('Channel mappings unchanged, skipping update');
      // return;
    }

    log.debug('Channel mappings changed:', {
      current: currentSorted,
      requested: requestedSorted,
    });

    // Instead of for...of loop, use Object.entries() with forEach
    Object.entries(channelProps).forEach(([uiChannelKey, channelData]) => {
      const targetZarrChannel = this._toZarrChannel(channelData?.spatialTargetC);

      log.debug(`UI channel "${uiChannelKey}" wants zarr channel ${targetZarrChannel}`);

      // Check if this zarr channel is already mapped
      const existingSlotIndex = this.channels.zarrMappings.indexOf(targetZarrChannel);

      if (existingSlotIndex === -1) {
        // Need to allocate a new slot for this zarr channel
        const nextFreeSlot = this.channels.zarrMappings.findIndex(slot => slot === undefined);
        if (nextFreeSlot !== -1) {
          this.channels.zarrMappings[nextFreeSlot] = targetZarrChannel;
          log.debug('channelData', channelData);
          log.debug('channelWindows', this.channelWindows);
          log.debug('targetZarrChannel', targetZarrChannel);
          [this.channels.downsampleMin[nextFreeSlot], this.channels.downsampleMax[nextFreeSlot]] = this._getStorageRange(targetZarrChannel) ?? [];
          log.debug(`Mapped zarr channel ${targetZarrChannel} to slot ${nextFreeSlot}`);
          log.debug('channels', this.channels);
        } else {
          log.debug('No free slots found, looking for unused mapped channels');

          // Find zarr channels that are currently mapped but no longer requested
          const unusedMappedChannels = currentZarrChannels.filter(mapping => !isRequested(mapping));

          log.debug('Currently mapped:', currentZarrChannels);
          log.debug('Still requested:', requestedZarrChannels);
          log.debug('Unused mapped channels:', unusedMappedChannels);

          if (unusedMappedChannels.length > 0) {
            // Find the first slot that maps to an unused zarr channel
            const slotToReuse = this.channels.zarrMappings.findIndex(
              mapping => mapping !== undefined && !isRequested(mapping),
            );

            if (slotToReuse !== -1) {
              const oldZarrChannel = this.channels.zarrMappings[slotToReuse];
              // Purge first: it resets the slot's mapping and window.
              this._purgeChannel(slotToReuse);
              this.channels.zarrMappings[slotToReuse] = targetZarrChannel;
              [this.channels.downsampleMin[slotToReuse], this.channels.downsampleMax[slotToReuse]] = this._getStorageRange(targetZarrChannel) ?? [];
              log.debug(`Reused slot ${slotToReuse}: ${oldZarrChannel} -> ${targetZarrChannel}`);
            } else {
              log.error('Could not find slot to reuse - this should not happen');
            }
          } else {
            log.error('All slots are full and all mapped channels are still in use');
          }
        }
      } else {
        log.debug(`Zarr channel ${targetZarrChannel} already mapped to slot ${existingSlotIndex}`);
      }
    });

    const newColorMappings = Object.values(channelProps).map((ch) => {
      const slot = this.channels.zarrMappings.indexOf(this._toZarrChannel(ch?.spatialTargetC));
      return slot !== -1 ? slot : -1;
    });

    while (newColorMappings.length < 7) {
      newColorMappings.push(-1);
    }

    log.debug('newColorMappings', newColorMappings);
    this.channels.colorMappings = newColorMappings;

    // Resume requests so that newly mapped channels load their overview bricks,
    // and end the batch in flight so that the overview goes next. Its bricks
    // still loading are aborted: they would hold fetch slots and connections (a
    // slab of large chunks) until they arrive. They are requested again later.
    // Overview and warm-up bricks cannot be aborted, and are left to finish.
    if (this._overviewRequests().length > 0 && !this.manuallyStopped) {
      this.noNewRequests = false;
      if (this.isBusy) this.requestBailout();
      this._abortBrickLoads(() => true, 'Brick load aborted: a new channel loads its overview first');
    }

    log.debug('updatedChannels', this.channels);

    // Store the updated configuration for context restoration
    this._lastChannelConfig = {
      zarrMappings: [...this.channels.zarrMappings],
      colorMappings: [...this.channels.colorMappings],
      downsampleMin: [...this.channels.downsampleMin],
      downsampleMax: [...this.channels.downsampleMax],
    };
  }

  /**
   * Try to load a resolution level
   * @param resolutionIndex - The resolution level to load
   * @param arrays - Array to store the loaded arrays
   * @returns Promise resolving when the resolution is loaded or rejected
   */
  /*
  async tryLoadResolution(resolutionIndex, arrays) {
    logWithColor('tryLoadResolution');
    log.debug(resolutionIndex, arrays);
    try {
      const array = await zarrita.open(this.group.resolve(String(resolutionIndex)));
      // Create new arrays to avoid modifying parameters directly
      const newArrays = [...arrays];
      newArrays[resolutionIndex] = array;
      // Update the original arrays
      Object.assign(arrays, newArrays);
      logWithColor('tryLoadResolution() COMPLETE');
      return { success: true, level: resolutionIndex };
    } catch (err) {
      log.error(`Failed to load resolution ${resolutionIndex}:`, err);
      return { success: false, level: resolutionIndex, error: err.message };
    }
  }
  */

  /**
   * Get physical dimensions
   * @returns Physical dimensions [X, Y, Z]
   */
  getPhysicalDimensionsXYZ(): number[] {
    log.debug('getPhysicalDimensionsXYZ');
    log.debug('this.zarrStore.physicalSizeTotal', this.zarrStore.physicalSizeTotal);
    const out = [this.zarrStore.physicalSizeTotal[2],
      this.zarrStore.physicalSizeTotal[1],
      this.zarrStore.physicalSizeTotal[0]];
    log.debug('out', out);
    return out;
  }

  /**
   * Get the maximum resolution
   * @returns Maximum resolution
   */
  getMaxResolutionXYZ(): number[] {
    log.debug('getMaxResolutionXYZ');
    log.debug('this.zarrStore.shapes', this.zarrStore.shapes);
    const out = [this.zarrStore.shapes[0][4],
      this.zarrStore.shapes[0][3],
      this.zarrStore.shapes[0][2]];
    log.debug('out', out);
    return out;
  }

  getOriginalScaleXYZ() {
    logWithColor('getOriginalScaleXYZ');
    log.debug('this.zarrStore.physicalSizeVoxel', this.zarrStore.physicalSizeVoxel);
    const out = [this.zarrStore.physicalSizeVoxel[2],
      this.zarrStore.physicalSizeVoxel[1],
      this.zarrStore.physicalSizeVoxel[0]];
    log.debug('out', out);
    return out;
  }

  getNormalizedScaleXYZ() {
    log.debug('getNormalizedScaleXYZ');
    const out = [
      1.0,
      this.zarrStore.physicalSizeVoxel[1] / this.zarrStore.physicalSizeVoxel[2],
      this.zarrStore.physicalSizeVoxel[0] / this.zarrStore.physicalSizeVoxel[0],
    ];
    log.debug('out', out);
    return out;
  }

  getBoxDimensionsXYZ(): Vec3 {
    log.debug('getBoxDimensionsXYZ');
    log.debug('this.zarrStore.shapes', this.zarrStore.shapes);
    const out: Vec3 = [1,
      this.zarrStore.shapes[0][3] / this.zarrStore.shapes[0][4],
      this.zarrStore.shapes[0][2] / this.zarrStore.shapes[0][4],
    ];
    log.debug('out', out);
    return out;
  }

  /**
   * Load one logical 32^3 brick, for debugging. Coordinates are brick
   * indices in the logical level, not source Zarr chunk indices.
   * @param t - Time point (default 0)
   * @param c - Channel (default 0)
   * @param z - Brick Z coordinate
   * @param y - Brick Y coordinate
   * @param x - Brick X coordinate
   * @param resolution - Logical resolution level
   * @returns 32x32x32 brick data in the source dtype
   */
  async loadZarrChunk(
    t: number, c: number, z: number, y: number, x: number, resolution: number,
  ): Promise<NumericArray> {
    if (!this.brickSource) {
      throw new Error('Zarr store not initialized');
    }
    const { data } = await this.brickSource.readBrick({
      level: resolution, t, c, bx: x, by: y, bz: z,
    });
    return data;
  }

  /**
   * Process the buffer of brick requests from the shader, turning them into
   * actual Promises for Zarr chunks on the JS side.
   * @param buffer The bufRequest (of length width*height*4)
   * containing the brick requests from the shader.
   * @param optsForWeighting.width The width of the render target.
   * @param optsForWeighting.height The height of the render target.
   * @param optsForWeighting.sigmaNormalized The normalized sigma value
   * to use for weighting the brick requests based on their distance from
   * the center of the render target.
   */
  async processRequestData(
    buffer: Uint8Array,
    optsForWeighting: Parameters<typeof _requestBufferToRequestObjects>[2],
  ) {
    if (this.initStatus !== INIT_STATUS.COMPLETE) {
      log.debug('processRequestData: not yet initialized, skipping');
      return;
    }

    if (this.isBusy) {
      log.debug('processRequestData: already busy, skipping');
      return;
    }

    // Check if loading has been manually stopped
    if (this.noNewRequests) {
      log.debug('processRequestData: loading stopped by user, skipping');
      return;
    }

    // Check for context loss
    if (this.isContextLost()) {
      log.debug('processRequestData: WebGL context is lost, skipping');
      return;
    }

    this.isBusy = true;
    this.triggerRequest = false;

    // A channel without its overview loads that first, e.g. one added after init,
    // and its warm-up level in the same turn.
    if (await this._loadOverviews()) {
      await this._loadWarmUps();
      this.triggerUsage = true;
      this.isBusy = false;
      return;
    }

    const {
      requests: shaderRequests, remaining: shaderRemaining, origRequestCount,
    } = _requestBufferToRequestObjects(buffer, this.k, optsForWeighting);

    const requested = [...shaderRequests, ...shaderRemaining];
    // With progressive loading, nothing missing may only mean that the current
    // level is done, with finer levels still to load.
    const hasFinerLevels = this._advanceProgressiveLevel(requested);
    if (shaderRequests.length === 0 && !hasFinerLevels) {
      this.noNewRequests = true;
    }
    const requests = shaderRequests;
    const remaining = shaderRemaining;
    // Bricks still loading from a batch that bailed out, e.g. because the camera
    // moved, are aborted once the current view stops requesting them.
    this._abortUnrequestedBrickLoads(requested);
    // Requests past the top k whose source chunks are already decoded come along.
    const cachedRequests = [];
    for (let i = 0; i < remaining.length
      && cachedRequests.length < MAX_CACHED_BRICKS_PER_BATCH; i++) {
      if (this._isRequestCached(remaining[i])) cachedRequests.push(remaining[i]);
    }
    log.debug(`processRequestData: handling ${requests.length} requests of ${origRequestCount}`
      + ` and ${cachedRequests.length} more from cached chunks`);
    await this.handleBrickRequests([...requests, ...cachedRequests]);

    // We want processRequestData to alternate with processUsageData.
    this.triggerUsage = true;
    this.isBusy = false;
  }

  /**
   * @param buffer The usage buffer, RGBA per pixel.
   * @param size.width The width of the render target.
   * Without it, every pixel is scanned.
   */
  async processUsageData(buffer: Uint8Array, { width }: { width?: number } = {}) {
    if (this.isBusy) {
      log.debug('processUsageData: already busy, skipping');
      this.requestBailout();
      return;
    }

    // Check for context loss
    if (this.isContextLost()) {
      log.debug('processUsageData: WebGL context is lost, skipping');
      return;
    }

    this.isBusy = true;
    this.triggerUsage = false;

    const now = ++this.timeStamp;
    const usedBricks = new Set<number>();

    // Process buffer to identify used bricks
    _forEachSampledPixel(buffer, width, (i) => {
      const x = buffer[i];
      const y = buffer[i + 1];
      const z = buffer[i + 2];

      // Skip empty entries
      if ((x | y | z) === 0) return;

      // Calculate brick index
      const bcIndex = z * BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y + y * BRICK_CACHE_SIZE_X + x;

      // Only add valid indices
      if (bcIndex < this.BCTimeStamps.length) {
        usedBricks.add(bcIndex);
      }
    });
    // Update timestamps for all used bricks at once
    Array.from(usedBricks).forEach((bcIndex) => {
      this.BCTimeStamps[bcIndex] = now;
    });

    // Check if brick cache is full based on allocation index
    // this.BCFull = this.BCUnusedIndex >= this.BCTimeStamps.length;
    // If cache is full or we want to always maintain the LRU list
    // if (this.BCFull || this.BCUnusedIndex >= this.BCTimeStamps.length - this.k) { // Always update LRU list

    // do NOT overwrite BCFull; it is latched in _allocateBCSlots()
    if (this.BCFull) this._buildLRU(); // The brick cache is full, so update the list of least recently used bricks, as it will be needed for eviction during the next _allocateBCSlots

    // log.debug('this.BCTimeStamps', this.BCTimeStamps);
    // log.debug('this.timeStamp', this.timeStamp);

    // We want processRequestData to alternate with processUsageData.
    this.triggerRequest = true;
    this.isBusy = false;
  }

  // Helper method to update PT entries for evicted bricks
  _evictBrick(bcIndex: number) {
    const pt = this.bc2pt[bcIndex];
    if (!pt) return; // brick was never resident

    const [min, max] = this.BCMinMax[bcIndex] || [0, 0];
    const ptVal = (
      (0 << 31) // not-resident
        | (1 << 30) // init-done
        | (_toMin7(min) << 23)
        | (_toMax7(max) << 16)
    ) >>> 0;

    this._updatePTEntry(pt.x, pt.y, pt.z, ptVal); // ← PT coord!
    this.bc2pt[bcIndex] = null; // slot now free
  }

  _purgeChannel(ptChannelIndex: number) {
    log.debug('purging channel', ptChannelIndex);
    log.debug('corresponding zarr channel', this.channels.zarrMappings[ptChannelIndex]);

    if (!this.ptTHREE) {
      log.error('pagetable texture not initialized');
      return;
    }

    // Check for context loss before proceeding
    if (this.isContextLost()) {
      log.warn('WebGL context is lost, skipping channel purge');
      return;
    }

    // Unpin the slot's overview and forget its resident bricks, so that evicting
    // them later cannot clear page table entries of the next channel in this slot.
    this.overviewBricks.delete(ptChannelIndex);
    this.overviewAttempts.delete(ptChannelIndex);
    this.warmedUpSlots.delete(ptChannelIndex);
    // The slot's page table keys now stand for another channel's bricks.
    this.brickFailures.clear();
    const ptInfo = { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors };
    this.bc2pt.forEach((pt, bcIndex) => {
      if (pt && _ptToZarr(pt.x, pt.y, pt.z, ptInfo).channel === ptChannelIndex) {
        this.bc2pt[bcIndex] = null;
        this.BCTimeStamps[bcIndex] = 0;
      }
    });

    this.channels.downsampleMin[ptChannelIndex] = undefined;
    this.channels.downsampleMax[ptChannelIndex] = undefined;
    this.channels.zarrMappings[ptChannelIndex] = undefined;

    const { gl } = this;
    const texPT = this._getWebGLTexture(this.ptTHREE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, texPT);

    // Each (slot, level) block is contiguous; _zarrToPt gives its origin (x, y, z),
    // including level 0, where channels are stacked along z. brickLayout is [z, y, x].
    for (let r = 0; r < this.zarrStore.resolutions; r++) {
      const origin = _zarrToPt(ptChannelIndex, r, 0, 0, 0, this.PT);
      const [zBricks, yBricks, xBricks] = this.zarrStore.brickLayout[r];
      gl.texSubImage3D(
        gl.TEXTURE_3D, 0,
        origin.x, origin.y, origin.z,
        xBricks, yBricks, zBricks,
        gl.RED_INTEGER, gl.UNSIGNED_INT,
        new Uint32Array(xBricks * yBricks * zBricks),
      );
    }
    gl.bindTexture(gl.TEXTURE_3D, null);
  }

  /** The WebGL texture of a texture that the renderer has initialized. */
  _getWebGLTexture(texture: Data3DTexture | null): WebGLTexture | null {
    if (!this.renderer || !texture) return null;
    const properties = this.renderer.properties.get(texture) as { __webglTexture?: WebGLTexture };
    return properties.__webglTexture ?? null;
  }

  // Update a PT entry
  _updatePTEntry(ptX: number, ptY: number, ptZ: number, ptVal: number) {
    if (!this.ptTHREE) return;

    // Check for context loss before proceeding
    if (this.isContextLost()) {
      log.warn('WebGL context is lost, skipping PT entry update');
      return;
    }

    const { gl } = this;
    const texPT = this._getWebGLTexture(this.ptTHREE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, texPT);
    gl.texSubImage3D(
      gl.TEXTURE_3D, 0,
      ptX, ptY, ptZ,
      1, 1, 1,
      gl.RED_INTEGER, gl.UNSIGNED_INT,
      new Uint32Array([ptVal]),
    );
    gl.bindTexture(gl.TEXTURE_3D, null);
  }

  /* ------------------------------------------------------------- *
 * 2. Allocate the next n free bricks in the brick cache         *
 * ------------------------------------------------------------- */
  /**
   *
   * @param n The number of slots to allocate
   * @returns Array of brick cache coordinates for the allocated slots.
   */
  _allocateBCSlots(n: number): BrickCacheSlot[] {
    let slots: BrickCacheSlot[] = [];
    if (n <= 0) return slots;
    const total = BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y * BRICK_CACHE_SIZE_Z;

    if (!this.BCFull && this.BCUnusedIndex + n > total) {
      // The brick cache was not already full,
      // but allocating N more bricks will put us over the limit.
      this.BCFull = true;
      log.debug('BRICK CACHE FULL');
    }
    // Do the allocation.
    if (!this.BCFull) {
      for (let i = 0; i < n; ++i) {
        const bcIndex = (this.BCUnusedIndex + i) % total; // wrap for now
        const z = Math.floor(bcIndex / (BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y));
        const rem = bcIndex - z * BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y;
        const y = Math.floor(rem / BRICK_CACHE_SIZE_X);
        const x = rem % BRICK_CACHE_SIZE_X;

        slots.push({ bcIndex, x, y, z });
      }
      this.BCUnusedIndex += n;
    } else { // ---- BC already full ----
      // Before proceeding to choose old slots from the LRU stack,
      // we need to ensure that the LRU stack is at least as long as N
      // (since N is the number of new brick slots to allocate).
      if (this.LRUStack.length < n) this._buildLRU(n); // top-up list
      // Use the LRU stack to evict the least-recently-used bricks
      // and return their coordinates for the new bricks to use.
      slots = this.LRUStack.splice(0, n).map((bcIndex) => {
        this._evictBrick(bcIndex);
        const z = Math.floor(bcIndex / (BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y));
        const rem = bcIndex - z * BRICK_CACHE_SIZE_X * BRICK_CACHE_SIZE_Y;
        const y = Math.floor(rem / BRICK_CACHE_SIZE_X);
        const x = rem % BRICK_CACHE_SIZE_X;
        return { bcIndex, x, y, z };
      });
    }
    return slots;
  }

  /* ------------------------------------------------------------- *
 * 4. Fetch one brick, then upload it + its PT entry             *
 * ------------------------------------------------------------- */
  /**
   * Read and convert one brick. Safe to run concurrently.
   * @param options Aborts the brick's source reads.
   * The brick, or null if it cannot be loaded.
   */
  async _fetchBrick(
    ptCoord: PtCoord, { signal }: { signal?: AbortSignal } = {},
  ): Promise<FetchedBrick | null> {
    log.debug('fetching brick', ptCoord);

    // Check for context loss before proceeding
    if (this.isContextLost()) {
      log.warn('WebGL context is lost, skipping brick upload');
      return null;
    }

    if (ptCoord.x >= this.PT.xExtent
      || ptCoord.y >= this.PT.yExtent
      || ptCoord.z >= this.PT.zTotal
      || ptCoord.x < 0
      || ptCoord.y < 0
      || ptCoord.z < 0
    ) {
      log.error('this.PT', this.PT);
      log.error('ptCoord out of bounds', ptCoord);
      return null;
    }

    // log.debug('ptCoord', ptCoord);
    // log.debug('this.PT', this.PT);

    /* 4.1 fetch chunk from Zarr */
    const { channel, resolution, x, y, z } = _ptToZarr(
      ptCoord.x, ptCoord.y, ptCoord.z,
      { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors },
    );

    // Check if channel mappings are valid
    if (!this.channels || !this.channels.zarrMappings || this.channels.zarrMappings.length === 0) {
      log.error('Channel mappings not initialized, skipping brick upload');
      return null;
    }

    if (channel < 0 || channel >= this.channels.zarrMappings.length) {
      log.error('Channel index out of bounds', { channel, mappingsLength: this.channels.zarrMappings.length });
      return null;
    }

    let zarrChannel = this.channels.zarrMappings[channel];

    if (zarrChannel === undefined || zarrChannel === -1) {
      log.warn('zarrChannel is undefined or -1', {
        zarrChannel,
        channel,
        ptCoord,
        channelMappings: this.channels.zarrMappings,
        contextLost: this.isContextLost(),
      });

      // If this happens due to context loss, try to restore from last known config
      if (this._lastChannelConfig && this._lastChannelConfig.zarrMappings[channel] !== undefined) {
        log.warn('Attempting to use last known channel config');
        this.channels.zarrMappings = [...this._lastChannelConfig.zarrMappings];
        this.channels.colorMappings = [...this._lastChannelConfig.colorMappings];
        this.channels.downsampleMin = [...this._lastChannelConfig.downsampleMin];
        this.channels.downsampleMax = [...this._lastChannelConfig.downsampleMax];

        // Retry with restored config
        zarrChannel = this.channels.zarrMappings[channel];
        if (zarrChannel !== undefined && zarrChannel !== -1) {
          log.debug('Successfully restored channel mapping, continuing with upload');
        } else {
          log.error('Could not restore valid channel mapping, aborting brick upload');
          return null;
        }
      } else {
        log.error('No fallback channel config available, aborting brick upload');
        return null;
      }
    }

    log.debug('starting to load zarr chunk', { resolution, z, y, x, zarrChannel });
    if (!this.brickSource) {
      throw new Error('Zarr store not initialized');
    }
    // A logical brick: padded to 32^3 by edge replication, Z reduced per level.
    const { data } = await this.brickSource.readBrick({
      level: resolution, t: 0, c: zarrChannel, bx: x, by: y, bz: z,
    }, { signal });
    log.debug('chunk', data);

    // The brick cache is uint8: map other dtypes (uint16, float32, ...) from the
    // channel's storage range to 0-255.
    let chunk: Uint8Array;
    if (data instanceof Uint8Array) {
      chunk = data;
    } else {
      let storageMin = this.channels.downsampleMin[channel];
      let storageMax = this.channels.downsampleMax[channel];
      if (storageMin === undefined || storageMax === undefined) {
        // Without a range from the metadata, the channel's overview brick sets it.
        // Not the full dtype range: 8 bits over 0-65535 leave most uint16 data
        // with a few steps, and everything below 257 at 0.
        const isOverview = resolution === this.zarrStore.resolutions - 1;
        const range = this._getStorageRange(zarrChannel)
          ?? (isOverview ? _widenDataRange(_getDataRange(data), data) : null);
        if (!range) {
          log.debug('No storage range yet for channel slot; waiting for its overview', channel);
          return null;
        }
        [storageMin, storageMax] = range;
        [this.channels.downsampleMin[channel], this.channels.downsampleMax[channel]] = range;
      }
      chunk = _toUint8(data, storageMin, storageMax);
    }

    let min = 255;
    let max = 0;

    for (let i = 0; i < chunk.length; ++i) {
      const v = chunk[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return {
      chunk, min, max, channel, zarrChannel,
    };
  }

  /**
   * Upload a fetched brick to its brick cache slot and point its PT entry at it.
   * Synchronous, so uploads of concurrently fetched bricks never interleave.
   * @returns Whether the brick was uploaded.
   */
  _writeBrick(ptCoord: PtCoord, bcSlot: BrickCacheSlot, brick: FetchedBrick): boolean {
    if (this.isContextLost()) {
      log.warn('WebGL context is lost, skipping brick upload');
      return false;
    }
    const { chunk, channel } = brick;
    let { min, max } = brick;
    // The slot was given to another channel while this brick was in flight.
    if (this.channels.zarrMappings[channel] !== brick.zarrChannel) return false;

    /* 4.3 brick‑cache upload */
    const { gl } = this;
    const texBC = this._getWebGLTexture(this.bcTHREE);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_3D, texBC);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(
      gl.TEXTURE_3D, 0,
      bcSlot.x * BRICK_SIZE,
      bcSlot.y * BRICK_SIZE,
      bcSlot.z * BRICK_SIZE,
      BRICK_SIZE, BRICK_SIZE, BRICK_SIZE,
      gl.RED, gl.UNSIGNED_BYTE, chunk,
    );
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.bindTexture(gl.TEXTURE_3D, null);
    // log.debug('uploaded brick');

    // getError waits for the GPU to catch up, so only check while debugging.
    const isCheckingErrors = atLeastLogLevel(LogLevel.DEBUG);
    if (isCheckingErrors) {
      const error = gl.getError();
      if (error !== gl.NO_ERROR) {
        log.error('WebGL error during brick upload:', error, chunk);
      }
    }

    /* 4.4 PT entry upload */
    if (channel >= this.channels.zarrMappings.length) {
      log.debug('channel is out of bounds', channel);
      min = 255;
      max = 255;
    }

    const ptVal = _packPT(min, max, bcSlot.x, bcSlot.y, bcSlot.z);
    const texPT = this._getWebGLTexture(this.ptTHREE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, texPT);
    gl.texSubImage3D(
      gl.TEXTURE_3D, 0,
      ptCoord.x, ptCoord.y, ptCoord.z,
      1, 1, 1,
      gl.RED_INTEGER, gl.UNSIGNED_INT,
      new Uint32Array([ptVal]),
    );
    gl.bindTexture(gl.TEXTURE_3D, null);
    // log.debug('uploaded PT entry');
    // log.debug('ptVal', ptVal);
    // log.debug('min', min);
    // log.debug('max', max);
    // log.debug('bcSlot', bcSlot);
    // log.debug('channel', channel);
    // log.debug('resolution', resolution);
    // log.debug('x', x);
    // log.debug('y', y);
    // log.debug('z', z);
    // log.debug('ptCoord', ptCoord);

    if (isCheckingErrors) {
      const error2 = gl.getError();
      if (error2 !== gl.NO_ERROR) {
        log.error('WebGL error during pagetable upload:', error2, chunk);
      }
    }

    /* 4.5 bookkeeping */
    // const now = ++this.timeStamp;
    this.BCTimeStamps[bcSlot.bcIndex] = this.timeStamp;
    this.BCMinMax[bcSlot.bcIndex] = [min, max];
    this.bc2pt[bcSlot.bcIndex] = ptCoord;
    this.uploadCount += 1;
    // log.debug('bookkeeping');
    return true;
  }

  /**
   * Cache keys of the source chunks a requested brick reads.
   * @returns null if the request does not map to a readable brick.
   */
  _requestChunkKeys(ptCoord: PtCoord): string[] | null {
    const { channel, resolution, x, y, z } = _ptToZarr(
      ptCoord.x, ptCoord.y, ptCoord.z,
      { PT_zExtent: this.PT.zExtent, PT_z0Extent: this.PT.z0Extent, PT_anchors: this.PT.anchors },
    );
    const zarrChannel = this.channels.zarrMappings[channel];
    if (zarrChannel === undefined || zarrChannel === -1 || !this.brickSource?.brickChunkKeys) {
      return null;
    }
    try {
      return this.brickSource.brickChunkKeys({
        level: resolution, t: 0, c: zarrChannel, bx: x, by: y, bz: z,
      });
    } catch {
      return null; // Outside its level; _fetchBrick reports it.
    }
  }

  // Whether all of a brick's source chunks are decoded, so it needs no fetch.
  _areChunksCached(chunkKeys: string[] | null | undefined): boolean {
    const { brickSource } = this;
    return !!brickSource && !!chunkKeys && chunkKeys.length > 0
      && chunkKeys.every(key => brickSource.isChunkCached(key));
  }

  _isRequestCached(ptCoord: PtCoord): boolean {
    return this._areChunksCached(this._requestChunkKeys(ptCoord));
  }

  /**
   * Source chunks that bricks loading, from this batch or earlier ones, still
   * download (or are about to). A chunk that only aborted bricks read is no
   * longer counted once they settle, which an abort makes them do right away.
   */
  _downloadingChunkKeys(): Set<string> {
    const keys = new Set<string>();
    this.brickLoads.forEach(({ chunkKeys }) => chunkKeys?.forEach((key) => {
      if (!this.brickSource?.isChunkCached(key)) keys.add(key);
    }));
    return keys;
  }

  /* ------------------------------------------------------------- *
 * 5. Public: handle a batch of PT requests (array of {x,y,z})   *
 * ------------------------------------------------------------- */
  /**
   * Fetch one brick, then upload it to a brick cache slot. The load stays in
   * brickLoads until it settles, so that later batches join it instead of
   * fetching the brick again, and can abort it once it is no longer requested.
   * @param options.isAbortable Whether the load may be aborted when the
   * view no longer requests the brick; overview bricks are not.
   * @param options.chunkKeys The source chunks the brick reads
   * (see _requestChunkKeys), for the chunk download budget.
   * @returns The load. Its promise never rejects: it resolves to
   * { ptCoord, bcIndex } once uploaded, or null.
   */
  _startBrickLoad(
    ptCoord: PtCoord,
    { isAbortable, chunkKeys = null }: { isAbortable: boolean; chunkKeys?: string[] | null },
  ): BrickLoad {
    const key = _ptKey(ptCoord);
    const controller = new AbortController();
    // The promise is set below: it needs the load itself.
    const load = {
      ptCoord,
      chunkKeys,
      controller,
      isAbortable,
      missedRequests: 0,
      batch: this.batchCount,
      result: undefined,
    } as BrickLoad;
    this.brickLoads.set(key, load);
    load.promise = (async () => {
      let result: UploadedBrick | null = null;
      try {
        const brick = await this._fetchBrick(ptCoord, { signal: controller.signal });
        // A brick that arrived although aborted meanwhile is still worth keeping.
        if (brick) {
          const [slot] = this._allocateBCSlots(1);
          if (slot && this._writeBrick(ptCoord, slot, brick)) {
            result = { ptCoord, bcIndex: slot.bcIndex };
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) log.error('Failed to fetch brick', ptCoord, error);
      }
      // A load that was aborted may already have been replaced by a new one.
      if (this.brickLoads.get(key) === load) this.brickLoads.delete(key);
      // Bricks of earlier batches do not count toward the progress of this one.
      // stopLoading zeroes the count while fetches are in flight.
      if (load.batch === this.batchCount) {
        this.currentRequestCount = Math.max(0, this.currentRequestCount - 1);
      }
      if (controller.signal.aborted) {
        log.debug('brick load aborted', ptCoord);
      } else {
        if (result) {
          this.brickFailures.delete(key);
        } else {
          this.brickFailures.set(key, (this.brickFailures.get(key) ?? 0) + 1);
        }
        const loadedCount = this.bricksEverLoaded.size;
        this.bricksEverLoaded.add(key);
        if (loadedCount === this.bricksEverLoaded.size) {
          log.debug('DUPLICATE BRICK LOADED', ptCoord);
        }
      }
      load.result = result;
      return result;
    })();
    return load;
  }

  /**
   * @param requests Page table coordinates.
   * @param options.canBailOut Whether a bail-out (requestBailout or
   * needsBailout) may end the batch early. Its bricks still loading then keep
   * loading, but may be aborted once no longer requested. Bricks of batches that
   * cannot bail out, the overviews, are never aborted.
   * @returns The bricks
   * uploaded before the batch ended.
   */
  async handleBrickRequests(
    requests: PtCoord[], { canBailOut = true }: { canBailOut?: boolean } = {},
  ): Promise<UploadedBrick[]> {
    // Skip duplicates and bricks that are already resident. Bricks still loading,
    // from a batch that bailed out, are joined instead of fetched again.
    const skipped = new Set(this.bc2pt.filter(pt => pt !== null).map(_ptKey));
    const joined: BrickLoad[] = [];
    const unique = requests.filter((ptCoord) => {
      const key = _ptKey(ptCoord);
      if (skipped.has(key)) return false;
      skipped.add(key);
      const load = this.brickLoads.get(key);
      if (load && !load.controller.signal.aborted) {
        load.missedRequests = 0;
        if (!canBailOut) load.isAbortable = false;
        joined.push(load);
        return false;
      }
      return true;
    });
    if (unique.length === 0 && joined.length === 0) return [];
    // A bail-out asked for while an earlier batch ran was meant for that batch,
    // e.g. one that could not bail out; this batch comes from the current view.
    if (canBailOut) this.needsBailout = false;

    this.batchCount += 1;
    joined.forEach((load) => {
      // eslint-disable-next-line no-param-reassign
      load.batch = this.batchCount;
    });

    // Bricks that read the same source chunk run together and share its download.
    const chunkKeys = new Map(unique.map(ptCoord => [ptCoord, this._requestChunkKeys(ptCoord)]));
    const pending = _groupBySourceChunk(unique, ptCoord => chunkKeys.get(ptCoord));

    // Track loading progress
    this.totalBricksRequested = pending.length + joined.length;
    this.currentRequestCount = this.totalBricksRequested;
    this.brickQueue = pending;

    log.debug('Handling brick requests:', { requestCount: pending.length, joined: joined.length });

    // A bail-out ends every wait of the batch at once, including waits for
    // fetches in flight, so that the next request read is not held up by them.
    let isBailingOut = false;
    let onBailout: (() => void) | null = null;
    const bailedOut = new Promise<void>((resolve) => {
      if (!canBailOut) return; // Never settles.
      onBailout = () => {
        log.debug('Bailing out of handleBrickRequests early due to needsBailout flag');
        isBailingOut = true;
        this.needsBailout = false;
        resolve();
      };
      this._onBailout = onBailout;
    });

    // Fetch up to maxConcurrentBrickRequests bricks at once. A brick whose source
    // chunks are already decoded goes first, since it needs no fetch. Otherwise the
    // next brick whose new chunk downloads fit within the chunk download budget
    // (_getMaxChunkDownloads), counting those of bricks still loading from earlier
    // batches, or else wait for a brick to finish. Each brick takes a cache slot
    // and is uploaded as soon as its fetch completes, so a bail-out evicts nothing
    // for bricks that were never fetched.
    const loads = [...joined];
    const maxChunkDownloads = _getMaxChunkDownloads(this.maxConcurrentBrickRequests);
    const nextIndex = () => {
      const cachedIndex = pending.findIndex(
        ptCoord => this._areChunksCached(chunkKeys.get(ptCoord)),
      );
      if (cachedIndex !== -1) return cachedIndex;
      const downloading = this._downloadingChunkKeys();
      if (downloading.size === 0) return 0;
      return pending.findIndex((ptCoord) => {
        const newKeys = (chunkKeys.get(ptCoord) ?? []).filter(
          key => !this.brickSource?.isChunkCached(key) && !downloading.has(key),
        );
        return downloading.size + newKeys.length <= maxChunkDownloads;
      });
    };
    const fetchNext = async () => {
      while (pending.length > 0 && !isBailingOut) {
        const index = this.brickLoads.size < this.maxConcurrentBrickRequests ? nextIndex() : -1;
        if (index === -1) {
          // Wait for a free fetch slot or chunk downloads, e.g. held by a brick of
          // an earlier batch.
          // eslint-disable-next-line no-await-in-loop
          await Promise.race([
            ...Array.from(this.brickLoads.values(), ({ promise }) => promise),
            bailedOut,
          ]);
        } else {
          const [ptCoord] = pending.splice(index, 1);
          const load = this._startBrickLoad(ptCoord, {
            isAbortable: canBailOut, chunkKeys: chunkKeys.get(ptCoord),
          });
          loads.push(load);
          // eslint-disable-next-line no-await-in-loop
          await Promise.race([load.promise, bailedOut]);
        }
        // Also bail out when needsBailout was set directly.
        if (canBailOut && this.needsBailout && !isBailingOut) onBailout?.();
      }
    };
    await Promise.all(Array.from(
      { length: Math.min(this.maxConcurrentBrickRequests, pending.length) },
      fetchNext,
    ));
    // Bricks still loading, including those joined from earlier batches.
    await Promise.race([Promise.all(loads.map(({ promise }) => promise)), bailedOut]);
    if (this._onBailout === onBailout) this._onBailout = null;

    // Reset progress when complete
    this.currentRequestCount = 0;
    // After a bail-out, the bricks never started are no longer queued.
    this.brickQueue = [];

    log.debug('this.bricksEverLoaded', this.bricksEverLoaded);
    return loads.map(({ result }) => result).filter(result => !!result);
  }

  /* --------------------------------------------------------- *
   * Rebuild the LRUStack with the k least-recently-used bricks *
   * --------------------------------------------------------- */
  _buildLRU(count = this.k) {
    // Update this.LRUStack based on BCTimeStamps.
    // BCTimeStamps is updated during both initial brick upload and processUsageData.
    // However it is not until _buildLRU is called that the timestamps are sorted
    // to update this.LRUStack.
    // Overview bricks are pinned: never candidates for eviction.
    const pinned = new Set(Array.from(this.overviewBricks.values()).flat());
    const brickIndicesWithTimes = this.BCTimeStamps
      .map((time, index) => ({ index, time }))
      .filter(({ index }) => !pinned.has(index));
    this.LRUStack = brickIndicesWithTimes
      .sort((a, b) => a.time - b.time)
      .slice(0, Math.max(count, this.k))
      .map(item => item.index);
  }
}
