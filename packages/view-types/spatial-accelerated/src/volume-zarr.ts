import { get, slice } from 'zarrita';
import type * as zarr from 'zarrita';
import { createSharedAbort, raceAbortSignal } from '@vitessce/zarr-utils';
import type { SharedAbort } from '@vitessce/zarr-utils';
import type { ResolutionLevel } from '@vitessce/types';
import { BRICK_SIZE } from './brick-constants.js';
import type {
  BrickAddress, BrickLevel, CachedChunk, ChunkCache, CreateRegionReader, NumericArray,
  ReadOptions, Region, RegionResult, SourceArray, VolumeLevel, VolumeZReduction,
  ZMode,
} from './types.js';

const SPATIAL_AXES = ['z', 'y', 'x'];

// Virtual levels appended when the coarsest stored level spans several bricks:
// each halves every axis that still spans more than one brick, since the shader
// picks levels as if each were twice as coarse as the one before. The last is a
// single brick (the overview), loaded first for every channel, so something is
// on screen after one read per channel. All read the coarsest stored level's
// source. XY is reduced by block mean (whole chunks are decoded anyway). Z is
// sampled whatever the volumeZReduction, since they are only shown until finer
// bricks load: a mean or max over every source plane takes one request per plane
// with one-plane chunks (1402 for idr0048A). Mean is used only when a chunk
// already spans each bin. Sampled planes nest: each level reads the plane of the
// first coarsest-level voxel of its bins, so finer levels reuse what coarser ones
// downloaded (planes 0, 16, 32 are among 0, 8, 16, which are among 0, 4, 8).
function planVirtualLevels(
  coarsest: VolumeLevel, shape0: number[], chunkZ: number,
): VolumeLevel[] {
  const sourceShape = [coarsest.sourceDepth, coarsest.dataShape[1], coarsest.dataShape[2]];
  const sourceFactors = [coarsest.zFactor, coarsest.yFactor ?? 1, coarsest.xFactor ?? 1];
  // The source plane of the first coarsest-level voxel in a bin.
  const zSampleOffset = coarsest.zMode === 'sample' ? Math.floor(coarsest.zFactor / 2) : 0;
  const halvings = [0, 0, 0];
  const levels: VolumeLevel[] = [];
  let { shape } = coarsest;
  while (shape.some(size => size > BRICK_SIZE)) {
    shape.forEach((size, axis) => {
      if (size > BRICK_SIZE) halvings[axis] += 1;
    });
    const scales = halvings.map(count => 2 ** count);
    const [zFactor, yFactor, xFactor] = sourceFactors.map((factor, axis) => factor * scales[axis]);
    const ratio = coarsest.ratio.map((r, axis) => r * scales[axis]);
    const factors = [zFactor, yFactor, xFactor];
    const dataShape = sourceShape.map((size, axis) => Math.ceil(size / factors[axis]));
    // The shader extent (level-0 size / ratio) can exceed the data.
    shape = dataShape.map((size, axis) => Math.max(
      size, Math.ceil(shape0[axis] / ratio[axis] - 1e-6),
    ));
    let zMode: ZMode = chunkZ >= zFactor ? 'mean' : 'sample';
    if (zFactor === 1) zMode = 'native';
    levels.push({
      source: coarsest.source,
      sourceDepth: coarsest.sourceDepth,
      dataShape,
      shape,
      ratio,
      zFactor,
      yFactor,
      xFactor,
      zMode,
      zSampleOffset,
      isVirtual: true,
    });
  }
  levels[levels.length - 1].isOverview = true;
  return levels;
}

// Logical voxels cover integer bins of source planes. In particular, the last
// partial bin must not change the scale used by the shader (extent / scale).
// With minZFactor > 1, level 0 is binned in Z too (a stack too deep to address),
// and ratios are relative to its binned voxels.
// arrays are source levels as ImageWrapper.getResolutionLevels gives them:
// { shape, chunks, scale? }. Their scales (e.g. OME-Zarr dataset scales) give
// the ratios between levels when every level has one; else their shapes do.
export function planVolumeLevels({
  arrays, labels, spacing = [1, 1, 1], mode = 'auto', maxLevels = 10,
  minZFactor = 1,
}: {
  arrays: Pick<ResolutionLevel, 'shape' | 'chunks' | 'scale'>[];
  labels: string[];
  spacing?: number[];
  mode?: VolumeZReduction;
  maxLevels?: number;
  minZFactor?: number;
}): VolumeLevel[] {
  // The mode comes from the view config, which is not checked against these values.
  if (!['auto', 'none', 'sample', 'mean', 'max'].includes(mode)) {
    throw new Error(`Unknown volumeZReduction: ${mode}`);
  }
  if (!SPATIAL_AXES.every(axis => labels.includes(axis))
    || labels.some(axis => !['t', 'c', ...SPATIAL_AXES].includes(axis))) {
    throw new Error('Expected Zarr axes z, y, x, with optional t and c');
  }
  const shapes = arrays.map(array => SPATIAL_AXES.map(axis => array.shape[labels.indexOf(axis)]));
  // NaN for a level without a scale, so that the shapes give the ratios.
  const scales = arrays.map(array => SPATIAL_AXES.map(
    axis => array.scale?.[labels.indexOf(axis)] ?? NaN,
  ));
  const hasScales = scales.every(scale => scale.every(
    value => Number.isFinite(value) && value > 0,
  ));
  const isXYOnly = shapes.every(shape => shape[0] === shapes[0][0]);
  const isReducingZ = mode !== 'none' && (mode !== 'auto' || isXYOnly);
  let previousRatioZ = 1;
  const levels = shapes.slice(0, maxLevels).map((shape, source): VolumeLevel => {
    // Relative to source 0 voxels, unbinned.
    const ratio = shape.map((size, axis) => (hasScales
      ? scales[source][axis] / scales[0][axis] : shapes[0][axis] / size));
    let zFactor = source === 0 ? minZFactor : 1;
    if (source > 0) {
      // Never finer in Z than the previous level, which a binned level 0 can be.
      const coarserFactor = Math.ceil(previousRatioZ / ratio[0] - 1e-9);
      let factor = 1;
      if (isReducingZ) {
        const physicalRatio = Math.min(spacing[1] * ratio[1], spacing[2] * ratio[2])
          / (spacing[0] * ratio[0]);
        // Shape ratios can be just below an integer, e.g. 4045 / 2023.
        const rounded = Math.round(physicalRatio);
        factor = Math.abs(physicalRatio - rounded) < 0.05
          ? rounded : Math.floor(physicalRatio);
      }
      zFactor = Math.min(
        Math.max(1, Math.floor(shape[0] / BRICK_SIZE)),
        Math.max(1, factor, coarserFactor),
      );
    }
    // Auto filters with mean only when the source chunk already spans the bin.
    // Without Z reduction, only a binned level 0 (and coarser) bins, the same way.
    let zMode: ZMode;
    if (zFactor === 1) zMode = 'native';
    else if (mode === 'auto' || mode === 'none') {
      zMode = arrays[source].chunks[labels.indexOf('z')] >= zFactor ? 'mean' : 'sample';
    } else {
      zMode = mode;
    }
    ratio[0] *= zFactor;
    [previousRatioZ] = ratio;
    // Readable voxels, with Z in bins of zFactor planes.
    const dataShape = [Math.ceil(shape[0] / zFactor), shape[1], shape[2]];
    return {
      source,
      sourceDepth: shape[0],
      dataShape,
      // The shader addresses level-0 extent / ratio voxels. Rounded pyramid sizes
      // (65 -> 32 at scale 2 gives 32.5) can exceed the data; voxels beyond it
      // repeat the edge, so the page table covers every brick the shader requests.
      shape: dataShape.map((size, axis) => Math.max(
        size, Math.ceil(shapes[0][axis] / ratio[axis] - 1e-6),
      )),
      // ZYX, relative to level 0; reverse only when setting the shader's XYZ scales.
      ratio: [ratio[0] / minZFactor, ratio[1], ratio[2]],
      zFactor,
      yFactor: 1,
      xFactor: 1,
      zMode,
    };
  });
  const coarsest = levels[levels.length - 1];
  if (levels.length < maxLevels && coarsest.shape.some(size => size > BRICK_SIZE)) {
    const chunkZ = arrays[coarsest.source].chunks[labels.indexOf('z')];
    // Level-0 extent in its own (binned) voxels.
    const extent0 = [shapes[0][0] / minZFactor, shapes[0][1], shapes[0][2]];
    const virtualLevels = planVirtualLevels(coarsest, extent0, chunkZ);
    // Within maxLevels, the finest virtual levels and the overview.
    const room = maxLevels - levels.length;
    levels.push(...(virtualLevels.length > room
      ? [...virtualLevels.slice(0, room - 1), virtualLevels[virtualLevels.length - 1]]
      : virtualLevels));
  }
  return levels;
}

// Conservative maximum for any brick, including unaligned source chunks.
export function decodedBytesPerBrick(
  level: Pick<VolumeLevel, 'zFactor' | 'zMode' | 'dataShape'>
    & Partial<Pick<VolumeLevel, 'yFactor' | 'xFactor' | 'zSampleOffset'>>,
  array: Pick<ResolutionLevel, 'shape' | 'chunks'>,
  labels: string[],
  bytesPerElement: number,
): number {
  const counts = SPATIAL_AXES.map((axis, dimension) => {
    const chunkSize = array.chunks[labels.indexOf(axis)];
    const factor = [level.zFactor, level.yFactor ?? 1, level.xFactor ?? 1][dimension];
    const sourceSize = array.shape[labels.indexOf(axis)];
    let maximum = 0;
    for (let start = 0; start < level.dataShape[dimension]; start += BRICK_SIZE) {
      const end = Math.min(start + BRICK_SIZE, level.dataShape[dimension]);
      let count: number;
      if (axis === 'z' && level.zMode === 'sample') {
        const chunks = new Set<number>();
        for (let z = start; z < end; z++) {
          const plane = Math.min(
            sourceSize - 1, z * factor + (level.zSampleOffset ?? Math.floor(factor / 2)),
          );
          chunks.add(Math.floor(plane / chunkSize));
        }
        count = chunks.size;
      } else {
        count = Math.floor((Math.min(sourceSize, end * factor) - 1) / chunkSize)
          - Math.floor(start * factor / chunkSize) + 1;
      }
      maximum = Math.max(maximum, count);
    }
    return maximum;
  });
  return counts.reduce((product, count) => product * count, bytesPerElement)
    * array.chunks.reduce((product, size) => product * size, 1);
}

// Room for several 32-plane stacks of large one-plane chunks, e.g. eight of
// idr0048A's 1024 x 1024 uint16 chunks (64 MiB each), so neighboring bricks
// can reuse a stack before it is evicted.
const DECODED_CHUNK_CACHE_BYTES = 512 * (2 ** 20);

// When no chunk finishes loading for this long while some are loading, those
// loads count as stalled (e.g. requests a server never answers) and fail. Their
// bricks fail and are requested again later, with new requests, and the bricks
// waiting for them can go ahead. The stalled requests themselves are not cancelled.
const CHUNK_STALL_MS = 30000;

// Decoded-chunk LRU shared by all levels and neighboring bricks (Zarr chunks
// or TIFF tiles). Entries hold promises, so concurrent reads of the same chunk
// share one decode. Failures, including stalls and aborts, are retryable.
// A read in flight is aborted only once every brick waiting for it has aborted;
// a brick that aborts stops waiting right away. When no chunk has arrived for
// stallMs while some are loading, the server is taken to have stopped answering:
// the loads in flight fail and their requests are aborted, so that their bricks
// fail and free their fetch slots instead of holding them indefinitely.
type CacheEntry = {
  bytes: number;
  isReady: boolean;
  shared: SharedAbort;
  promise: Promise<CachedChunk>;
};

export function createChunkCache(
  maxBytes = DECODED_CHUNK_CACHE_BYTES, { stallMs = CHUNK_STALL_MS } = {},
): ChunkCache {
  const cache = new Map<string, CacheEntry>();
  let bytes = 0;
  // Decoded bytes of every chunk loaded so far, including chunks loaded again
  // after eviction: what the view has read from the source.
  let loadedBytes = 0;
  // Entries loading, with a function that fails them.
  const loading = new Map<CacheEntry, (error: Error) => void>();
  let lastLoadTime = Date.now();
  let watchdog: ReturnType<typeof setTimeout> | null = null;
  function stopWatchdogWhenIdle() {
    if (loading.size === 0 && watchdog) {
      clearTimeout(watchdog);
      watchdog = null;
    }
  }
  function checkStalled() {
    watchdog = null;
    if (loading.size === 0) return;
    const idle = Date.now() - lastLoadTime;
    if (idle < stallMs) {
      watchdog = setTimeout(checkStalled, stallMs - idle);
      return;
    }
    const error = new Error(`No chunk loaded for ${stallMs / 1000} s`);
    Array.from(loading.values()).forEach(fail => fail(error));
  }
  // A chunk finished loading, or failed: either way, the server answered.
  function loaded(entry: CacheEntry) {
    loading.delete(entry);
    lastLoadTime = Date.now();
    stopWatchdogWhenIdle();
  }
  /**
   * Reads the chunk; its signal aborts once all of the chunk's readers have,
   * or when the load stalls.
   * @param options The reader's signal.
   */
  // A key always names the same chunk, so its entry holds the loader's type.
  function load<T extends CachedChunk>(
    key: string, loader: (signal: AbortSignal) => Promise<T>, { signal }: ReadOptions = {},
  ): Promise<T> {
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      if (!cached.isReady) cached.shared.attach(signal);
      return raceAbortSignal(cached.promise as Promise<T>, signal);
    }
    // The shared abort and the promise are set below, before the entry is used.
    const entry = { bytes: 0, isReady: false } as CacheEntry;
    // Forget the entry when it fails or is aborted, so the next read starts anew.
    const forget = () => {
      if (cache.get(key) === entry) cache.delete(key);
    };
    // Aborted once every reader has aborted (then no longer awaited, so it
    // cannot stall), or when it stalls.
    const controller = new AbortController();
    entry.shared = createSharedAbort(() => {
      forget();
      loading.delete(entry);
      stopWatchdogWhenIdle();
    });
    entry.shared.signal.addEventListener(
      'abort', () => controller.abort(entry.shared.signal.reason), { once: true },
    );
    // Idle time before this load is not a stall.
    if (loading.size === 0) lastLoadTime = Date.now();
    const stalled = new Promise<never>((_, reject) => {
      loading.set(entry, (error) => {
        loading.delete(entry);
        forget();
        controller.abort(error);
        reject(error);
      });
    });
    if (!watchdog) watchdog = setTimeout(checkStalled, stallMs);
    const promise = Promise.race([loader(controller.signal), stalled]).then((chunk) => {
      entry.shared.release();
      loaded(entry);
      loadedBytes += chunk.data.byteLength;
      if (cache.get(key) === entry) {
        entry.isReady = true;
        entry.bytes = chunk.data.byteLength;
        bytes += entry.bytes;
        // Evict least recently used decoded chunks; in-flight entries have 0 bytes.
        // Oversized chunks are returned but not retained beyond the budget.
        Array.from(cache.entries()).some(([oldKey, oldEntry]) => {
          if (bytes <= maxBytes) return true;
          if (oldEntry.bytes > 0) {
            cache.delete(oldKey);
            bytes -= oldEntry.bytes;
          }
          return false;
        });
      }
      return chunk;
    }, (error: unknown) => {
      entry.shared.release();
      if (loading.has(entry)) loaded(entry);
      forget();
      throw error;
    });
    entry.promise = promise;
    cache.set(key, entry);
    entry.shared.attach(signal);
    return raceAbortSignal(promise, signal);
  }
  return {
    load,
    // Whether a chunk is decoded and retained, without touching its recency.
    isReady: key => cache.get(key)?.isReady === true,
    stats: () => ({ entries: cache.size, bytes, loadedBytes }),
    clear: () => { cache.clear(); bytes = 0; },
  };
}

// Chunk indices along one axis covering an index or a [start, end) range.
function chunkIndices(selection: number | [number, number], chunkSize: number): number[] {
  const [start, end] = Array.isArray(selection) ? selection : [selection, selection + 1];
  const first = Math.floor(start / chunkSize);
  return Array.from({ length: Math.floor((end - 1) / chunkSize) - first + 1 }, (_, i) => first + i);
}

/**
 * Region reader for OME-Zarr levels ({ shape, chunks, data }), whose data is a
 * zarrita array (or the Vitessce adapter proxy).
 * readRegion(source, { t, c, z, y, x }, { signal }) takes [start, end) ranges
 * for z, y, x and returns { data, stride } with strides in ZYX order. Aborting
 * the signal aborts the store requests of chunks that no other read waits for.
 * readRegion.chunkKeys(source, region) lists the cache keys of the chunks it reads.
 */
type ZarrArray = zarr.Array<zarr.DataType>;
// Volumes have numeric data types.
type NumericChunk = zarr.Chunk<zarr.NumberDataType>;

export const createZarrRegionReader: CreateRegionReader = ({ arrays, labels, cache }) => {
  // Zarrita assembles selections through getChunk, so caching getChunk lets
  // neighboring bricks reuse decoded chunks. Zarrita passes the signal of get
  // in the store options of getChunk; the store request gets the shared one.
  const cachedArrays = arrays.map(({ data }, source) => new Proxy(data as ZarrArray, {
    get(target, property) {
      if (property !== 'getChunk') return Reflect.get(target, property);
      return (
        coordinates: number[],
        storeOptions?: Parameters<ZarrArray['getChunk']>[1],
        ...options: unknown[]
      ) => cache.load(
        `${source}:${coordinates.join(',')}`,
        signal => target.getChunk(
          coordinates, { ...storeOptions, signal },
          ...options as [Parameters<ZarrArray['getChunk']>[2]],
        ) as Promise<NumericChunk>,
        { signal: storeOptions?.signal },
      );
    },
  }));
  const spatialLabels = labels.filter(axis => SPATIAL_AXES.includes(axis));
  async function readRegion(source: number, {
    t, c, z, y, x,
  }: Region, { signal }: ReadOptions = {}): Promise<RegionResult> {
    const selections: Record<string, number | zarr.Slice> = {
      t, c, z: slice(...z), y: slice(...y), x: slice(...x),
    };
    const result = await get(
      cachedArrays[source], labels.map(axis => selections[axis]), { signal },
    );
    return {
      data: result.data as NumericArray,
      stride: SPATIAL_AXES.map(axis => result.stride[spatialLabels.indexOf(axis)]),
    };
  }
  const chunkKeys = (source: number, region: Region) => {
    const { chunks } = arrays[source];
    // Same coordinates as zarrita's getChunk calls, so the same keys as load().
    const perAxis = labels.map((axis, i) => chunkIndices(
      region[axis as keyof Region] ?? 0, chunks[i],
    ));
    return perAxis
      .reduce<number[][]>((products, indices) => products.flatMap(
        prefix => indices.map(index => [...prefix, index]),
      ), [[]])
      .map(coordinates => `${source}:${coordinates.join(',')}`);
  };
  return Object.assign(readRegion, { chunkKeys });
};

/**
 * Reads logical 32^3 bricks of the planned levels.
 * @param options.arrays Per source level, { shape, chunks, data }, as
 * ImageWrapper.getResolutionLevels gives them; data is what the region reader reads.
 * @param options.levels From planVolumeLevels.
 * @param options.labels Axis labels of the arrays.
 * @param options.cacheBytes Budget of the decoded-chunk cache.
 * @param options.createRegionReader Factory ({ arrays, labels, cache })
 * => readRegion; defaults to reading zarrita arrays.
 */
export function createVolumeBrickSource({
  arrays, levels, labels, cacheBytes = DECODED_CHUNK_CACHE_BYTES,
  createRegionReader = createZarrRegionReader,
}: {
  arrays: SourceArray[];
  levels: BrickLevel[];
  labels: string[];
  cacheBytes?: number;
  createRegionReader?: CreateRegionReader;
}) {
  const cache = createChunkCache(cacheBytes);
  const readRegion = createRegionReader({ arrays, labels, cache });

  // The source regions one logical brick reads, and where they land.
  function planBrickReads({ level: levelIndex, bx, by, bz }: BrickAddress) {
    const level = levels[levelIndex];
    const origin = [bz, by, bx].map(value => value * BRICK_SIZE);
    if (origin.some((start, axis) => !Number.isInteger(start) || start < 0
      || start >= level.shape[axis])) {
      throw new Error(`Brick outside logical level ${levelIndex}: ${bz},${by},${bx}`);
    }
    // Read only existing data. A brick starting beyond it (see shape vs dataShape)
    // reads the last voxel, which padding then repeats.
    const [z0, y0, x0] = origin.map((start, axis) => Math.min(start, level.dataShape[axis] - 1));
    const valid = origin.map((start, axis) => Math.min(start + BRICK_SIZE, level.dataShape[axis])
      - [z0, y0, x0][axis]);
    const [nz, ny, nx] = valid;
    const { zFactor, zMode, sourceDepth } = level;
    const { yFactor = 1, xFactor = 1 } = level;
    const isSample = zMode === 'sample';
    const sourceEnd = Math.min(sourceDepth, (z0 + nz) * zFactor);
    const [sourceHeight, sourceWidth] = ['y', 'x'].map(
      axis => arrays[level.source].shape[labels.indexOf(axis)],
    );
    const yRange: [number, number] = [y0 * yFactor, Math.min(sourceHeight, (y0 + ny) * yFactor)];
    const xRange: [number, number] = [x0 * xFactor, Math.min(sourceWidth, (x0 + nx) * xFactor)];
    // Sample one plane per bin; stepped slices in zarrita also read skipped chunks.
    // At most one brick depth of source planes is in flight: 32 single-plane
    // samples, or one 32-plane slab at a time for native and filtered reads.
    const step = isSample ? zFactor : BRICK_SIZE;
    const ranges: [number, number][] = [];
    for (let start = z0 * zFactor; start < sourceEnd; start += step) {
      const readStart = isSample
        ? Math.min(sourceDepth - 1, start + (level.zSampleOffset ?? Math.floor(zFactor / 2)))
        : start;
      ranges.push([readStart, isSample ? readStart + 1 : Math.min(sourceEnd, start + step)]);
    }
    return {
      level,
      origin: [z0, y0, x0],
      valid,
      yRange,
      xRange,
      ranges,
      sourceHeight,
      sourceWidth,
      concurrency: isSample ? BRICK_SIZE : 1,
    };
  }

  // Cache keys of every source chunk a brick reads.
  function brickChunkKeys(brick: BrickAddress) {
    const { level, yRange, xRange, ranges } = planBrickReads(brick);
    const { t = 0, c = 0 } = brick;
    return ranges.flatMap(z => readRegion.chunkKeys(level.source, {
      t, c, z, y: yRange, x: xRange,
    }));
  }

  /**
   * @param brick { level, t, c, bx, by, bz }
   * @param options Aborting rejects with the signal's
   * reason and aborts the reads of source chunks that no other brick waits for.
   */
  async function readBrick(brick: BrickAddress, { signal }: ReadOptions = {}) {
    signal?.throwIfAborted();
    const { t = 0, c = 0 } = brick;
    const {
      level, origin: [z0, y0, x0], valid, yRange, xRange, ranges,
      sourceHeight, sourceWidth, concurrency,
    } = planBrickReads(brick);
    const [nz, ny, nx] = valid;
    const { zFactor, zMode, sourceDepth } = level;
    const { yFactor = 1, xFactor = 1 } = level;
    const isMean = zMode === 'mean';
    const isMax = zMode === 'max';
    // Logical voxels average blocks of source voxels for mean Z and for XY factors.
    const isSum = !isMax && (isMean || yFactor > 1 || xFactor > 1);
    const values = new Float64Array(BRICK_SIZE ** 3);
    if (isMax) values.fill(-Infinity);
    // Output voxel of each source row and column in the read region.
    const yOut = Array.from({ length: yRange[1] - yRange[0] },
      (_, i) => Math.floor((yRange[0] + i) / yFactor) - y0);
    const xOut = Array.from({ length: xRange[1] - xRange[0] },
      (_, i) => Math.floor((xRange[0] + i) / xFactor) - x0);
    let DataType: (new (length: number) => NumericArray) | null = null;
    // Fold each result into values as it arrives, so results are not retained.
    const accumulate = (result: RegionResult, [readStart, readEnd]: [number, number]) => {
      DataType = result.data.constructor as new (length: number) => NumericArray;
      const [sz, sy, sx] = result.stride;
      for (let z = 0; z < readEnd - readStart; z++) {
        const outputZ = Math.floor((readStart + z) / zFactor) - z0;
        for (let y = 0; y < yOut.length; y++) {
          const row = (outputZ * BRICK_SIZE + yOut[y]) * BRICK_SIZE;
          for (let x = 0; x < xOut.length; x++) {
            const value = result.data[z * sz + y * sy + x * sx];
            const index = row + xOut[x];
            if (isSum) values[index] += value;
            else values[index] = isMax ? Math.max(values[index], value) : value;
          }
        }
      }
    };
    let nextRead = 0;
    const readNext = async () => {
      // Once aborted, or once another read has failed, start no further reads.
      while (nextRead < ranges.length && !signal?.aborted) {
        const range = ranges[nextRead];
        nextRead += 1;
        // eslint-disable-next-line no-await-in-loop
        const result = await readRegion(level.source, {
          t, c, z: range, y: yRange, x: xRange,
        }, { signal });
        accumulate(result, range);
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(concurrency, ranges.length) }, readNext));
    } catch (error) {
      nextRead = ranges.length;
      throw error;
    }
    signal?.throwIfAborted();
    // At least one range is read, which sets the data type.
    const data = new (DataType as unknown as new (length: number) => NumericArray)(BRICK_SIZE ** 3);
    const isInteger = !(data instanceof Float32Array || data instanceof Float64Array);
    // Source voxels per logical voxel; edge bins may be partial.
    const binSize = (start: number, factor: number, size: number) => Math.min(
      factor, size - start * factor,
    );
    for (let z = 0; z < nz; z++) {
      const zCount = isMean ? binSize(z0 + z, zFactor, sourceDepth) : 1;
      for (let y = 0; y < ny; y++) {
        const zyCount = zCount * binSize(y0 + y, yFactor, sourceHeight);
        for (let x = 0; x < nx; x++) {
          const index = (z * BRICK_SIZE + y) * BRICK_SIZE + x;
          const count = isSum ? zyCount * binSize(x0 + x, xFactor, sourceWidth) : 1;
          const value = values[index] / count;
          data[index] = isInteger ? Math.round(value) : value;
        }
      }
    }
    // Padding is storage only: never rescale a partial brick to fill 32 voxels.
    // Replication prevents filtering toward zero at the volume boundary.
    if (valid.some(size => size < BRICK_SIZE)) {
      for (let z = 0; z < BRICK_SIZE; z++) {
        for (let y = 0; y < BRICK_SIZE; y++) {
          for (let x = 0; x < BRICK_SIZE; x++) {
            data[(z * BRICK_SIZE + y) * BRICK_SIZE + x] = data[
              (Math.min(z, nz - 1) * BRICK_SIZE + Math.min(y, ny - 1)) * BRICK_SIZE
              + Math.min(x, nx - 1)
            ];
          }
        }
      }
    }
    return { data, valid };
  }

  return {
    readBrick,
    brickChunkKeys,
    // Whether a chunk from brickChunkKeys is decoded, so reading it fetches nothing.
    isChunkCached: cache.isReady,
    cache: { stats: cache.stats, clear: cache.clear },
  };
}
