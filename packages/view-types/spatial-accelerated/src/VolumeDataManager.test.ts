import { describe, it, expect } from 'vitest';
import { isEqual } from 'lodash-es';
import { Data3DTexture } from 'three';
import type { AbstractImageWrapper } from '@vitessce/types';
import { planVolumeLevels } from './volume-zarr.js';
import type { BrickAddress, NumericArray, VolumeLevel } from './types.js';
import {
  _initMRMCPT,
  _getPageTableLayout,
  _planLevelsWithinPageTable,
  MAX_LEVEL_SHAPE,
  _resolutionStatsToBrickLayout,
  _packPT,
  _ptToZarr,
  _requestBufferToRequestObjects,
  _pixelStride,
  _forEachSampledPixel,
  _groupBySourceChunk,
  _pickWarmUpLevel,
  _widenDataRange,
  _hasBrickRequests,
  _getDataRange,
  _toUint8,
  _zarrToPt,
  DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS,
  MIN_BRICKS_PER_BATCH,
  MAX_BRICKS_PER_BATCH,
  _getBricksPerBatch,
  MAX_CHUNK_DOWNLOADS,
  _getMaxChunkDownloads,
  VolumeDataManager,
} from './VolumeDataManager.js';
import type { BrickLoad, PtCoord } from './VolumeDataManager.js';

type BrickSource = NonNullable<VolumeDataManager['brickSource']>;
type ChunkKeysOf = Parameters<typeof _pickWarmUpLevel>[1];

// A brick as readBrick gives it, with every voxel valid.
const brickOf = (data: NumericArray) => ({ data, valid: [32, 32, 32] });

// A brick source that reads empty bricks, from chunks that are never cached.
function fakeBrickSource(overrides: Partial<BrickSource> = {}): BrickSource {
  return {
    readBrick: async () => brickOf(new Uint8Array(32 ** 3)),
    brickChunkKeys: () => [],
    isChunkCached: () => false,
    cache: {
      stats: () => ({ entries: 0, bytes: 0, loadedBytes: 0 }),
      clear() { /* nothing is cached */ },
    },
    ...overrides,
  };
}

// A brick load in flight, as _startBrickLoad records it.
function fakeBrickLoad(ptCoord: PtCoord, isAbortable = true): BrickLoad {
  return {
    ptCoord,
    chunkKeys: null,
    controller: new AbortController(),
    isAbortable,
    missedRequests: 0,
    batch: 0,
    result: undefined,
    promise: Promise.resolve(null),
  };
}

// idr0062A logical levels: several bricks per level, and level 0 stacked along z.
function createManager() {
  const arrays = [[236, 275, 271], [236, 137, 135], [236, 68, 67]].map(s => ({
    shape: [1, 2, ...s], chunks: [1, 1, 1, s[1], s[2]],
  }));
  const levels = planVolumeLevels({ arrays, labels: ['t', 'c', 'z', 'y', 'x'] });
  const brickLayout = levels.map(l => l.shape.map(n => Math.ceil(n / 32)));
  const { PT } = _initMRMCPT(brickLayout, 2);
  const writes: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  // The few WebGL calls that page table updates make.
  const gl = {
    getParameter: () => 2048,
    TEXTURE_3D: 1,
    TEXTURE0: 0,
    activeTexture() { /* one texture unit */ },
    bindTexture() { /* no textures to bind */ },
    isContextLost: () => false,
    texSubImage3D: (
      target: number, level: number, x: number, y: number, z: number,
      w: number, h: number, d: number,
    ) => writes.push({ x, y, z, w, h, d }),
  };
  const manager = new VolumeDataManager(gl as unknown as WebGL2RenderingContext);
  manager.ptTHREE = new Data3DTexture();
  manager.PT = PT;
  manager.zarrStore.resolutions = brickLayout.length;
  manager.zarrStore.brickLayout = brickLayout;
  manager.channels.zarrMappings = [0, 1];
  // XYZ ratios to level 0, as init sets them.
  const scales = levels.map(level => [...level.ratio].reverse());
  return {
    manager, writes, brickLayout, PT, scales,
  };
}

describe('spatial-accelerated data utils', () => {
  describe('initialization of page table and brick cache', () => {
    it('Can compute brick layout per resolution', () => {
      // TODO: also add test for calculation of brick layout from zarr metadata

      const multiResolutionStats = [
        {
          height: 3181,
          width: 4045,
          depth: 194,
        },
        {
          height: 1590,
          width: 2022,
          depth: 194,
        },
        {
          height: 795,
          width: 1011,
          depth: 194,
        },
        {
          height: 398,
          width: 506,
          depth: 194,
        },
        {
          height: 199,
          width: 253,
          depth: 194,
        },
        {
          height: 99,
          width: 126,
          depth: 97,
        },
        {
          height: 50,
          width: 63,
          depth: 48,
        },
        {
          height: 25,
          width: 32,
          depth: 24,
        },
      ];
      const zarrStoreBrickLayout = [
        [7, 100, 127],
        [7, 50, 64],
        [7, 25, 32],
        [7, 13, 16],
        [7, 7, 8],
        [4, 4, 4],
        [2, 2, 2],
        [1, 1, 1],
      ];
      const result = _resolutionStatsToBrickLayout(multiResolutionStats);
      expect(result).toEqual(zarrStoreBrickLayout);
    });

    it('Initializes page table based on data extent', () => {
      const zarrStoreBrickLayout = [
        [7, 100, 127],
        [7, 50, 64],
        [7, 25, 32],
        [7, 13, 16],
        [7, 7, 8],
        [4, 4, 4],
        [2, 2, 2],
        [1, 1, 1],
      ];
      const channelsZarrMappingsLength = 7;

      const { PT, ptTHREE, bcTHREE } = _initMRMCPT(
        zarrStoreBrickLayout,
        channelsZarrMappingsLength,
      );

      expect(PT).toEqual({
        channelOffsets: [
          [0, 0, 1],
          [0, 1, 0],
          [0, 1, 1],
          [1, 0, 0],
          [1, 0, 1],
          [1, 1, 0],
          [1, 1, 1],
        ],
        anchors: [
          [0, 0, 36],
          [64, 53, 29],
          [32, 28, 22],
          [16, 15, 15],
          [8, 8, 8],
          [4, 4, 4],
          [2, 2, 2],
          [1, 1, 1],
        ],
        offsets: [],
        xExtent: 128,
        yExtent: 103,
        zExtent: 36,
        z0Extent: 7,
        zTotal: 85,
        lowestDataRes: 7,
      });

      expect(ptTHREE.isTexture).toEqual(true);
      expect(ptTHREE.source.data.width).toEqual(128);
      expect(ptTHREE.source.data.height).toEqual(103);
      expect(ptTHREE.source.data.depth).toEqual(85);
      expect(ptTHREE.source.data.data).toBeInstanceOf(Uint32Array);
      expect(ptTHREE.source.data.data.length).toEqual(1120640);

      expect(bcTHREE.isTexture).toEqual(true);
      expect(bcTHREE.source.data.width).toEqual(2048);
      expect(bcTHREE.source.data.height).toEqual(2048);
      expect(bcTHREE.source.data.depth).toEqual(128);
      expect(bcTHREE.source.data.data).toBeInstanceOf(Uint8Array);
      expect(bcTHREE.source.data.data.length).toEqual(536870912);
    });

    it.each([
      ['f8ii', [[7, 100, 127], [7, 50, 64], [7, 25, 32], [7, 13, 16], [7, 7, 8], [4, 4, 4], [2, 2, 2], [1, 1, 1]]],
      ['idr0062A logical levels', [[8, 9, 9], [8, 5, 5], [4, 3, 3]]],
      ['XY-only, Z not reduced', [[2, 64, 64], [2, 32, 32], [2, 16, 16], [2, 8, 8], [2, 4, 4], [2, 2, 2]]],
    ])('Places every brick of every channel uniquely and decodes it (%s)', (name, layout) => {
      const channelCount = 7;
      const { PT } = _initMRMCPT(layout, channelCount);
      const ptInfo = { PT_zExtent: PT.zExtent, PT_z0Extent: PT.z0Extent, PT_anchors: PT.anchors };
      const seen = new Set<number>();
      const failures: unknown[] = [];
      layout.forEach(([zBricks, yBricks, xBricks], resolution) => {
        for (let channel = 0; channel < channelCount; channel++) {
          for (let z = 0; z < zBricks; z++) {
            for (let y = 0; y < yBricks; y++) {
              for (let x = 0; x < xBricks; x++) {
                const { x: ptx, y: pty, z: ptz } = _zarrToPt(channel, resolution, x, y, z, PT);
                const key = ptx + PT.xExtent * (pty + PT.yExtent * ptz);
                const decoded = _ptToZarr(ptx, pty, ptz, ptInfo);
                if (ptx >= PT.xExtent || pty >= PT.yExtent || ptz >= PT.zTotal || seen.has(key)
                  || !isEqual(decoded, { channel, resolution, x, y, z })) {
                  failures.push({ resolution, channel, x, y, z, decoded });
                }
                seen.add(key);
              }
            }
          }
        }
      });
      expect(failures.slice(0, 3)).toEqual([]);
    });

    it('requests the one-brick overview of every mapped channel at its channel mask', () => {
      // idr0062A logical levels plus the one-brick overview.
      const brickLayout = [[8, 9, 9], [8, 5, 5], [4, 3, 3], [1, 1, 1]];
      const { PT } = _initMRMCPT(brickLayout, 3);
      const manager = {
        zarrStore: { brickLayout },
        channels: { zarrMappings: [0, undefined, 1] },
        overviewBricks: new Map([[2, [5]]]), // slot 2 already has its overview
        overviewAttempts: new Map(),
        PT,
      };
      // eslint-disable-next-line no-underscore-dangle
      const overviewRequests = () => VolumeDataManager.prototype._overviewRequests.call(manager);
      // The coarsest level is anchored at [1, 1, 1], so each slot sits at its channel mask.
      expect(overviewRequests()).toEqual([{ x: 0, y: 0, z: 1 }]); // slot 0: 001
      manager.overviewBricks.clear();
      // slot 2: 011
      expect(overviewRequests()).toEqual([{ x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 1 }]);
    });
  });
  describe('_planLevelsWithinPageTable', () => {
    const labels = ['c', 'z', 'y', 'x'];
    // XY-only halving pyramid with one-plane chunks, like idr0048A 9846152.
    const pyramid = (
      depth: number, height: number, width: number, count: number,
    ) => Array.from({ length: count }, (_, i) => ({
      shape: [3, depth, Math.ceil(height / (2 ** i)), Math.ceil(width / (2 ** i))],
      chunks: [1, 1, 1024, 1024],
    }));
    const extentsOf = (levels: Pick<VolumeLevel, 'shape'>[]) => {
      const brickLayout = levels.map(l => l.shape.map(n => Math.ceil(n / 32)));
      const { xExtent, yExtent, zTotal } = _getPageTableLayout(brickLayout, 3);
      return [xExtent, yExtent, zTotal];
    };

    it('keeps every level when level 0 is within the address limit', () => {
      const arrays = pyramid(91, 13350, 16384, 9);
      const { levels, firstSource, spacing } = _planLevelsWithinPageTable({
        arrays, labels, channelCount: 3,
      });
      expect(firstSource).toBe(0);
      expect(spacing).toEqual([1, 1, 1]);
      expect(levels).toEqual(planVolumeLevels({ arrays, labels }));
    });

    it('drops level 0 when it is over the 16k x 16k x 4k address limit (idr0048A 9846152)', () => {
      expect([...MAX_LEVEL_SHAPE].reverse()).toEqual([16384, 16384, 4096]);
      const arrays = pyramid(91, 13350, 19120, 9);
      const { levels, firstSource, spacing } = _planLevelsWithinPageTable({
        arrays, labels, channelCount: 3,
      });
      expect(firstSource).toBe(1);
      expect(spacing).toEqual([1, 2, 2]);
      expect(levels[0]).toMatchObject({ source: 0, dataShape: [91, 6675, 9560] });
    });

    it('drops the finest levels of an image wider than requests can address', () => {
      // Sources 0 and 1 are wider than 16384 voxels.
      const arrays = pyramid(64, 30000, 40000, 6);
      const {
        levels, arrays: planned, firstSource, spacing,
      } = _planLevelsWithinPageTable({
        arrays, labels, spacing: [2, 0.5, 0.5], channelCount: 3,
      });
      expect(firstSource).toBe(2);
      expect(planned).toEqual(arrays.slice(2));
      expect(levels[0]).toMatchObject({ source: 0, zFactor: 1, dataShape: [64, 7500, 10000] });
      // Level 0 is now source 2, with four times the XY voxel size: same physical extent.
      expect(spacing).toEqual([2, 2, 2]);
      expect(levels[0].dataShape.map((size, axis) => size * spacing[axis]))
        .toEqual([128, 15000, 20000]);
      extentsOf(levels).forEach((extent, axis) => {
        expect(extent).toBeLessThanOrEqual([1024, 1024, 4096][axis]);
      });
    });

    it('bins Z at full XY resolution when a stack is deeper than 4096 planes', () => {
      const arrays = pyramid(5000, 1024, 1024, 3);
      const { levels, firstSource, spacing } = _planLevelsWithinPageTable({
        arrays, labels, spacing: [1, 0.5, 0.5], channelCount: 3,
      });
      expect(firstSource).toBe(0);
      expect(levels[0]).toMatchObject({
        source: 0, zFactor: 2, zMode: 'sample', dataShape: [2500, 1024, 1024], ratio: [1, 1, 1],
      });
      // Level-0 voxels span two planes: same physical extent.
      expect(spacing).toEqual([2, 0.5, 0.5]);
      expect(levels[0].dataShape[0] * spacing[0]).toBe(5000);
      // Coarser levels are never finer in Z than level 0.
      levels.forEach((level, i) => {
        expect(level.ratio[0]).toBeGreaterThanOrEqual(i === 0 ? 1 : levels[i - 1].ratio[0]);
        expect(level.shape[0]).toBeLessThanOrEqual(4096);
      });
    });

    it('bins Z of a deep stack even without Z reduction', () => {
      const { levels } = _planLevelsWithinPageTable({
        arrays: pyramid(5000, 1024, 1024, 3), labels, channelCount: 3, mode: 'none',
      });
      expect(levels.map(level => level.zFactor).slice(0, 3)).toEqual([2, 2, 2]);
      expect(levels.map(level => level.ratio[0]).slice(0, 3)).toEqual([1, 1, 1]);
    });

    it('also respects the GPU 3D texture size', () => {
      const arrays = pyramid(91, 13350, 19120, 9);
      const { levels, firstSource } = _planLevelsWithinPageTable({
        arrays, labels, channelCount: 3, max3DTextureSize: 256,
      });
      expect(firstSource).toBe(2);
      expect(Math.max(...extentsOf(levels))).toBeLessThanOrEqual(256);
    });

    it('rejects an image whose coarsest level does not fit', () => {
      expect(() => _planLevelsWithinPageTable({
        arrays: pyramid(32, 40000, 40000, 1), labels, channelCount: 3,
      })).toThrow(/page table/);
    });
  });

  describe('switching the channel of a page table slot', () => {
    it('_purgeChannel clears exactly the page table entries of its slot', () => {
      const { manager, writes, brickLayout, PT } = createManager();
      // eslint-disable-next-line no-underscore-dangle
      manager._purgeChannel(1);
      const cleared = new Set<string>();
      writes.forEach(({ x, y, z, w, h, d }) => {
        for (let k = 0; k < d; k++) {
          for (let j = 0; j < h; j++) {
            for (let i = 0; i < w; i++) cleared.add(`${x + i},${y + j},${z + k}`);
          }
        }
      });
      const slotEntries = (slot: number) => brickLayout.flatMap((
        [zBricks, yBricks, xBricks], r,
      ) => {
        const keys: string[] = [];
        for (let z = 0; z < zBricks; z++) {
          for (let y = 0; y < yBricks; y++) {
            for (let x = 0; x < xBricks; x++) {
              const pt = _zarrToPt(slot, r, x, y, z, PT);
              keys.push(`${pt.x},${pt.y},${pt.z}`);
            }
          }
        }
        return keys;
      });
      expect(slotEntries(1).filter(key => !cleared.has(key))).toHaveLength(0); // none missed
      expect(slotEntries(0).filter(key => cleared.has(key))).toHaveLength(0); // other slot intact
      expect(writes.filter(({ x, y, z, w, h, d }) => x + w > PT.xExtent
        || y + h > PT.yExtent || z + d > PT.zTotal)).toHaveLength(0);
    });

    it('ends the batch in flight for a new channel overview, aborting all but overview bricks', () => {
      const { manager } = createManager();
      const regular = fakeBrickLoad({ x: 0, y: 0, z: 0 }, true);
      const overview = fakeBrickLoad({ x: 0, y: 0, z: 0 }, false);
      manager.brickLoads.set('regular', regular).set('overview', overview);
      manager.overviewAttempts.set(0, 3); // slot 0 is done with its overview
      manager.isBusy = true;
      manager.updateChannels({ A: { spatialTargetC: 0 }, B: { spatialTargetC: 5 } });
      expect(manager.needsBailout).toBe(true);
      expect(regular.controller.signal.aborted).toBe(true);
      expect(overview.controller.signal.aborted).toBe(false);
    });

    it('maps the new channel when all slots are in use', () => {
      const { manager } = createManager();
      // Both slots are used; channel 5 replaces channel 1, which is no longer requested.
      manager.updateChannels({ A: { spatialTargetC: 0 }, B: { spatialTargetC: 5 } });
      expect(manager.channels.zarrMappings).toEqual([0, 5]);
    });

    it('maps channels given by name to their Zarr channels', () => {
      const { manager } = createManager();
      const channelNames = ['DAPI', 'CD31'];
      // Only channel lookup is reached; the rest of the image wrapper is not.
      const instance = {
        getChannelIndex: (channel: string | number) => (
          typeof channel === 'number' ? channel : channelNames.indexOf(channel)
        ),
      } as Partial<AbstractImageWrapper> as AbstractImageWrapper;
      manager.initImages({ image: { image: { instance } } }, ['image']);
      manager.updateChannels({ A: { spatialTargetC: 'CD31' }, B: { spatialTargetC: 'DAPI' } });
      // Channels 0 and 1 are already in slots 0 and 1, so nothing is purged.
      expect(manager.channels.zarrMappings).toEqual([0, 1]);
      expect(manager.channels.colorMappings.slice(0, 2)).toEqual([1, 0]);
    });
  });

  describe('uint8 storage range of other dtypes', () => {
    it('_toUint8 maps [min, max] to 0-255, clamping, with NaN as 0', () => {
      expect(Array.from(_toUint8(new Uint16Array([0, 50, 800, 900]), 50, 800)))
        .toEqual([0, 0, 255, 255]);
      expect(Array.from(_toUint8(new Float32Array([0, 33, 66, NaN, -1]), 0, 66)))
        .toEqual([0, 127, 255, 0, 0]);
    });

    it('_getDataRange ignores NaN and widens a constant range', () => {
      expect(_getDataRange(new Float32Array([NaN, 2.5, 7, NaN]))).toEqual([2.5, 7]);
      expect(_getDataRange(new Float32Array([3, 3]))).toEqual([3, 4]);
      expect(_getDataRange(new Float32Array([NaN]))).toEqual([0, 1]);
    });

    it('_getStorageRange gives the channel window from the image metadata', () => {
      const storageRange = (
        manager: Pick<VolumeDataManager, 'channelWindows'>,
        // eslint-disable-next-line no-underscore-dangle
      ) => VolumeDataManager.prototype._getStorageRange.call(manager, 1);
      expect(storageRange({ channelWindows: [undefined, [50, 800]] })).toEqual([50, 800]);
      expect(storageRange({ channelWindows: [[0, 66], undefined] })).toBeUndefined();
      expect(storageRange({ channelWindows: [] })).toBeUndefined();
    });

    it('takes an integer channel range from its overview brick too, within dtype limits', async () => {
      const { manager, brickLayout, PT } = createManager();
      manager.channelWindows = []; // OME-TIFF without a recorded range
      manager.channels.downsampleMin = [undefined, undefined];
      manager.channels.downsampleMax = [undefined, undefined];
      // Values 200-900, as a camera offset under dim uint16 signal (WashU kidney).
      const data = Uint16Array.from({ length: 32 ** 3 }, (_, i) => 200 + (i % 701));
      manager.brickSource = fakeBrickSource({ readBrick: async () => brickOf(data) });
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._fetchBrick(_zarrToPt(1, 0, 0, 0, 0, PT))).toBeNull();
      // eslint-disable-next-line no-underscore-dangle
      const brick = await manager._fetchBrick(_zarrToPt(1, brickLayout.length - 1, 0, 0, 0, PT));
      // 200-900 widened by 700 on each side, cut at 0.
      expect([manager.channels.downsampleMin[1], manager.channels.downsampleMax[1]])
        .toEqual([0, 1600]);
      expect([brick?.min, brick?.max]).toEqual([31, 143]);
    });

    it('reads the restored channel when a brick finds its slot unmapped', async () => {
      const { manager, PT } = createManager();
      const readChannels: (number | undefined)[] = [];
      manager.brickSource = fakeBrickSource({
        async readBrick(brick) {
          readChannels.push(brick.c);
          return brickOf(new Uint8Array(32 ** 3));
        },
      });
      // As after a context loss: the slots are unmapped, the last config is kept.
      // eslint-disable-next-line no-underscore-dangle
      manager._lastChannelConfig = {
        zarrMappings: [0, 1], colorMappings: [0, 1], downsampleMin: [], downsampleMax: [],
      };
      manager.channels.zarrMappings = [undefined, undefined];
      // eslint-disable-next-line no-underscore-dangle
      const brick = await manager._fetchBrick(_zarrToPt(1, 0, 0, 0, 0, PT));
      expect(readChannels).toEqual([1]);
      expect(brick?.zarrChannel).toBe(1);
    });

    it('gives the storage range of each UI channel, uint8 as is', () => {
      // eslint-disable-next-line no-underscore-dangle
      const storageRanges = (manager: {
        zarrStore: { dtype: string };
        channels: Pick<VolumeDataManager['channels'], 'colorMappings' | 'downsampleMin' | 'downsampleMax'>;
      }) => VolumeDataManager.prototype.getStorageRanges.call(manager);
      const channels = {
        colorMappings: [1, 0, -1], downsampleMin: [0, undefined], downsampleMax: [66, undefined],
      };
      expect(storageRanges({ zarrStore: { dtype: 'float32' }, channels }))
        .toEqual([null, [0, 66], null]);
      expect(storageRanges({ zarrStore: { dtype: 'Uint8' }, channels }))
        .toEqual([[0, 255], [0, 255], null]);
    });

    it('takes a float channel range from its overview brick, before any other brick', async () => {
      const { manager, brickLayout, PT } = createManager();
      manager.channelWindows = []; // OME-TIFF without a recorded range
      manager.channels.downsampleMin = [undefined, undefined];
      manager.channels.downsampleMax = [undefined, undefined];
      // Float values 0-66, as in LuCa-7color_3x3component_data.ome.tif.
      const data = Float32Array.from({ length: 32 ** 3 }, (_, i) => (i % 67));
      manager.brickSource = fakeBrickSource({ readBrick: async () => brickOf(data) });
      const overview = brickLayout.length - 1;
      // A finer brick of channel 1 waits for the channel's overview.
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._fetchBrick(_zarrToPt(1, 0, 0, 0, 0, PT))).toBeNull();
      // eslint-disable-next-line no-underscore-dangle
      const brick = await manager._fetchBrick(_zarrToPt(1, overview, 0, 0, 0, PT));
      // Widened by the whole range on each side: finer levels reach further.
      expect(manager.channels.downsampleMin[1]).toBe(-66);
      expect(manager.channels.downsampleMax[1]).toBe(132);
      expect(brick?.chunk).toBeInstanceOf(Uint8Array);
      expect([brick?.min, brick?.max]).toEqual([85, 170]);
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._fetchBrick(_zarrToPt(1, 0, 0, 0, 0, PT))).not.toBeNull();
    });
  });

  describe('_hasBrickRequests', () => {
    it('finds a request among empty pixels', () => {
      const buffer = new Uint8Array(4 * 16);
      expect(_hasBrickRequests(buffer, 4)).toBe(false);
      buffer.set([0, 0, 0, 7], 0);
      expect(_hasBrickRequests(buffer, 4)).toBe(true);
    });
  });

  describe('_widenDataRange', () => {
    it('widens by the whole range on each side, within integer limits', () => {
      expect(_widenDataRange([0, 66], new Float32Array(1))).toEqual([-66, 132]);
      expect(_widenDataRange([100, 900], new Uint16Array(1))).toEqual([0, 1700]);
      expect(_widenDataRange([200, 65000], new Uint16Array(1))).toEqual([0, 65535]);
    });
  });

  describe('_packPT packs page table properties for a brick', () => {
    it('correctly packs the properties', () => {
      expect(_packPT(0, 80, 1, 0, 0)).toEqual(3223847936);
      expect(_packPT(0, 56, 2, 0, 0)).toEqual(3223062528);
      expect(_packPT(0, 0, 27, 0, 0)).toEqual(3221253120);
      expect(_packPT(0, 111, 61, 0, 0)).toEqual(3224957952);
      expect(_packPT(0, 3, 14, 1, 0)).toEqual(3221370896);
      expect(_packPT(0, 41, 60, 1, 0)).toEqual(3222663184);
    });

    it('rounds the 7-bit min down and max up, so empty and full tests are conservative', () => {
      const min7 = (packed: number) => Math.floor(packed / (2 ** 23)) % 128;
      const max7 = (packed: number) => Math.floor(packed / (2 ** 16)) % 128;
      expect(max7(_packPT(0, 1, 0, 0, 0))).toBe(1);
      expect(min7(_packPT(255, 255, 0, 0, 0))).toBe(127);
      expect(min7(_packPT(3, 3, 0, 0, 0))).toBe(1);
      expect(max7(_packPT(3, 3, 0, 0, 0))).toBe(2);
      // 254/255 is below 127/127: a window ending at 254 is not constant full.
      expect(min7(_packPT(254, 254, 0, 0, 0))).toBe(126);
    });
  });
  describe('_ptToZarr returns channel, res., xyz coordinates for a page table coord.', () => {
    it('correctly converts page table coordinates to image pyramid chunk keys', () => {
      const ptInfo = {
        PT_zExtent: 36,
        PT_z0Extent: 7,
        PT_anchors: [
          [0, 0, 36],
          [64, 53, 29],
          [32, 28, 22],
          [16, 15, 15],
          [8, 8, 8],
          [4, 4, 4],
          [2, 2, 2],
          [1, 1, 1],
        ],
      };
      expect(_ptToZarr(4, 1, 13, ptInfo)).toEqual({ channel: 0, resolution: 4, x: 4, y: 1, z: 5 });
      expect(_ptToZarr(7, 1, 14, ptInfo)).toEqual({ channel: 0, resolution: 4, x: 7, y: 1, z: 6 });
      expect(_ptToZarr(2, 1, 4, ptInfo)).toEqual({ channel: 0, resolution: 5, x: 2, y: 1, z: 0 });
      expect(_ptToZarr(0, 4, 14, ptInfo)).toEqual({ channel: 0, resolution: 4, x: 0, y: 4, z: 6 });
    });
  });
  describe('_requestBufferToRequestObjects', () => {
    it('correctly converts a buffer to request objects without optsForWeighting', () => {
      const buffer = new Uint8Array([
        0, 0, 0, 0,
        0, 0, 0, 0,
        0, 128, 16, 13,
        0, 0, 0, 0,
      ]);
      const k = 40;
      const { requests: result } = _requestBufferToRequestObjects(buffer, k, {
        width: undefined,
        height: undefined,
        sigmaNormalized: undefined,
      });
      expect(result).toEqual([
        { x: 2, y: 1, z: 13 },
      ]);
    });
    it('correctly converts a buffer to request objects with optsForWeighting', () => {
      const buffer = new Uint8Array([
        0, 0, 0, 0,
        0, 0, 0, 0,
        0, 128, 16, 13,
        0, 0, 0, 0,
      ]);
      const k = 40;
      const { requests: result } = _requestBufferToRequestObjects(buffer, k, {
        width: 1,
        height: 1,
        sigmaNormalized: 0.25,
      });
      expect(result).toEqual([
        { x: 2, y: 1, z: 13 },
      ]);
    });
  });

  describe('_forEachSampledPixel', () => {
    it('visits every pixel of a small buffer', () => {
      expect(_pixelStride(1024, 512)).toEqual(1);
      const visited: (number | undefined)[][] = [];
      _forEachSampledPixel(new Uint8Array(3 * 2 * 4), 3, (i, x, y) => visited.push([i, x, y]));
      expect(visited).toEqual([
        [0, 0, 0], [4, 1, 0], [8, 2, 0],
        [12, 0, 1], [16, 1, 1], [20, 2, 1],
      ]);
    });
    it('samples a grid of a large buffer', () => {
      const [width, height] = [3840, 2160];
      expect(_pixelStride(width, height)).toEqual(4);
      // One assertion at the end: an expect per pixel (half a million) is slow.
      let count = 0;
      let mismatches = 0;
      _forEachSampledPixel(new Uint8Array(width * height * 4), width, (i, x, y) => {
        if (x === undefined || y === undefined
          || i !== (y * width + x) * 4 || x % 4 !== 0 || y % 4 !== 0) mismatches += 1;
        count += 1;
      });
      expect(mismatches).toEqual(0);
      expect(count).toEqual((width / 4) * (height / 4));
    });
  });

  describe('progressive loading', () => {
    // A manager whose fake source records the level of each brick read.
    function setUpRequests() {
      const { manager, PT, brickLayout } = createManager();
      manager.initStatus = 'complete';
      // No overview loads left to try, so the batch goes to the regular requests.
      manager.overviewAttempts.set(0, 3).set(1, 3);
      const reads: number[] = [];
      const brickSource = fakeBrickSource({
        async readBrick(brick) {
          reads.push(brick.level);
          return brickOf(new Uint8Array(32 ** 3));
        },
      });
      manager.brickSource = brickSource;
      // eslint-disable-next-line no-underscore-dangle
      manager._writeBrick = (ptCoord, slot) => {
        manager.bc2pt[slot.bcIndex] = ptCoord;
        return true;
      };
      // Requests as the shader packs them: x:10 | y:10 | z:12, big-endian RGBA8.
      const bufferOf = (pixels: PtCoord[]) => {
        const buffer = new DataView(new ArrayBuffer(pixels.length * 4));
        pixels.forEach(({ x, y, z }, i) => {
          buffer.setUint32(i * 4, x * (2 ** 22) + y * (2 ** 12) + z);
        });
        return new Uint8Array(buffer.buffer);
      };
      return {
        manager, PT, brickLayout, reads, bufferOf, brickSource,
      };
    }

    it('requests bricks of every level when disabled, and loads them directly', async () => {
      const {
        manager, PT, reads, bufferOf,
      } = setUpRequests();
      expect(manager.isProgressiveLoadingEnabled).toBe(false);
      expect(manager.getMinRequestLevel()).toBe(0);
      await manager.processRequestData(bufferOf([_zarrToPt(0, 0, 4, 5, 3, PT)]), {});
      expect(reads).toEqual([0]);
    });

    it('starts at the coarsest level, and moves one level finer after two empty reads', async () => {
      const { manager, brickLayout, bufferOf } = setUpRequests();
      const coarsest = brickLayout.length - 1;
      manager.setProgressiveLoading(true);
      expect(manager.getMinRequestLevel()).toBe(coarsest);
      // One read that finds nothing missing could have missed a sampled brick.
      await manager.processRequestData(bufferOf([]), {});
      expect(manager.getMinRequestLevel()).toBe(coarsest);
      await manager.processRequestData(bufferOf([]), {});
      expect(manager.getMinRequestLevel()).toBe(coarsest - 1);
      // Finer levels are left, so loading is not done.
      expect(manager.noNewRequests).toBe(false);
    });

    it('stays at a level while any brick at or above it is requested', async () => {
      const {
        manager, PT, brickLayout, reads, bufferOf,
      } = setUpRequests();
      const coarsest = brickLayout.length - 1;
      manager.setProgressiveLoading(true);
      manager.progressiveLevel = coarsest - 1;
      // The shader requests a brick of the current level (here, level coarsest - 1).
      const brick = _zarrToPt(0, coarsest - 1, 0, 0, 0, PT);
      await manager.processRequestData(bufferOf([brick]), {});
      expect(reads).toEqual([coarsest - 1]);
      await manager.processRequestData(bufferOf([]), {});
      // A missing brick resets the count: two more empty reads are needed.
      expect(manager.getMinRequestLevel()).toBe(coarsest - 1);
      await manager.processRequestData(bufferOf([]), {});
      expect(manager.getMinRequestLevel()).toBe(coarsest - 2);
    });

    it('stays at a level while a brick at or above it is still loading', async () => {
      const {
        manager, PT, brickLayout, bufferOf,
      } = setUpRequests();
      const coarsest = brickLayout.length - 1;
      manager.setProgressiveLoading(true);
      manager.progressiveLevel = coarsest - 1;
      // A brick of the current level, still loading from a batch that bailed out.
      const ptCoord = _zarrToPt(0, coarsest - 1, 0, 0, 0, PT);
      manager.brickLoads.set(`${ptCoord.x},${ptCoord.y},${ptCoord.z}`, fakeBrickLoad(ptCoord));
      await manager.processRequestData(bufferOf([]), {});
      await manager.processRequestData(bufferOf([]), {});
      expect(manager.getMinRequestLevel()).toBe(coarsest - 1);
    });

    it('does not wait for a brick that keeps failing', async () => {
      const {
        manager, PT, brickLayout, bufferOf, brickSource,
      } = setUpRequests();
      const coarsest = brickLayout.length - 1;
      manager.setProgressiveLoading(true);
      manager.progressiveLevel = coarsest - 1;
      brickSource.readBrick = async () => { throw new Error('network'); };
      const failing = bufferOf([_zarrToPt(0, coarsest - 1, 0, 0, 0, PT)]);
      for (let i = 0; i < 3; i++) {
        // eslint-disable-next-line no-await-in-loop
        await manager.processRequestData(failing, {});
      }
      expect(manager.getMinRequestLevel()).toBe(coarsest - 1);
      // The shader keeps requesting it, but finer levels no longer wait for it.
      await manager.processRequestData(failing, {});
      await manager.processRequestData(failing, {});
      expect(manager.getMinRequestLevel()).toBe(coarsest - 2);
    });

    it('is done only once nothing is missing at level 0', async () => {
      const { manager, bufferOf } = setUpRequests();
      manager.setProgressiveLoading(true);
      manager.progressiveLevel = 0;
      await manager.processRequestData(bufferOf([]), {});
      expect(manager.noNewRequests).toBe(true);
      expect(manager.getMinRequestLevel()).toBe(0);
    });

    it('starts over from the coarsest level when the view changes', () => {
      const { manager, brickLayout } = setUpRequests();
      manager.setProgressiveLoading(true);
      manager.progressiveLevel = 0;
      manager.resetProgressiveLevel();
      expect(manager.getMinRequestLevel()).toBe(brickLayout.length - 1);
      // Turning it off requests every level again.
      manager.setProgressiveLoading(false);
      expect(manager.getMinRequestLevel()).toBe(0);
    });
  });

  describe('loading bricks that share source chunks', () => {
    // Bricks of one level and z slab share their chunk, as with one-plane chunks
    // that cover the whole XY extent. Uncached reads take a moment.
    function withBrickSource(
      manager: VolumeDataManager, { cached = [] }: { cached?: string[] } = {},
    ) {
      const ready = new Set(cached);
      const reads: string[] = [];
      const keyOf = ({ level, c, bz }: BrickAddress) => `${level}:${c}:${bz}`;
      const brickSource = fakeBrickSource({
        brickChunkKeys: brick => [keyOf(brick)],
        isChunkCached: key => ready.has(key),
        async readBrick(brick) {
          reads.push(`${brick.level}:${brick.c}:${brick.bz}:${brick.by}:${brick.bx}`);
          if (!ready.has(keyOf(brick))) {
            await new Promise((resolve) => { setTimeout(resolve, 1); });
            ready.add(keyOf(brick));
          }
          return brickOf(new Uint8Array(32 ** 3).fill(9));
        },
      });
      // eslint-disable-next-line no-param-reassign
      manager.brickSource = brickSource;
      // eslint-disable-next-line no-underscore-dangle, no-param-reassign
      manager._writeBrick = () => true;
      return { reads, brickSource };
    }

    describe('_pickWarmUpLevel', () => {
      // Halving levels of 32^3 bricks: 16^3, 8^3, 4^3, 2^3, 1.
      const brickLayout = [16, 8, 4, 2, 1].map(n => [n, n, n]);

      it('picks the finest level within the chunk reads, short of the overview', () => {
        // One chunk per brick, as with 32^3 chunks: 4^3 = 64 bricks fit.
        const perBrick: ChunkKeysOf = (level, x, y, z) => [`${level}:${x},${y},${z}`];
        expect(_pickWarmUpLevel(brickLayout, perBrick)).toBe(2);
        expect(_pickWarmUpLevel(brickLayout, perBrick, { maxChunkReads: 63 })).toBe(3);
      });

      it('counts chunks that bricks share once', () => {
        // One chunk per z slab of bricks, as with one-plane chunks spanning a coarse plane.
        const perSlab: ChunkKeysOf = (level, x, y, z) => [`${level}:${z}`];
        expect(_pickWarmUpLevel(brickLayout, perSlab)).toBe(1); // 512 bricks, 8 chunks
        expect(_pickWarmUpLevel(brickLayout, perSlab, { maxBricks: 64 })).toBe(2);
      });

      it('returns null when no level fits', () => {
        const manyChunks: ChunkKeysOf = (level, x, y, z) => Array.from({ length: 100 }, (_, i) => `${level}:${x},${y},${z}:${i}`);
        expect(_pickWarmUpLevel(brickLayout, manyChunks)).toBe(null);
        expect(_pickWarmUpLevel([[1, 1, 1]], manyChunks)).toBe(null);
      });
    });

    it('loads every brick of the warm-up level once per channel', async () => {
      const { manager, brickLayout } = createManager();
      const { reads } = withBrickSource(manager);
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._loadWarmUps()).toBe(true);
      // Level 0 has more than 512 bricks, so level 1 (one chunk per z slab here).
      expect(manager.warmUpLevel).toBe(1);
      const [zBricks, yBricks, xBricks] = brickLayout[1];
      expect(reads).toHaveLength(2 * zBricks * yBricks * xBricks);
      expect(reads.every(read => read.startsWith('1:'))).toBe(true);
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._loadWarmUps()).toBe(false);
    });

    it('loads no warm-up level when init ruled it out (volumeZReduction mean or max)', async () => {
      const { manager } = createManager();
      const { reads } = withBrickSource(manager);
      manager.warmUpLevel = null;
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._loadWarmUps()).toBe(false);
      expect(reads).toHaveLength(0);
    });

    it('_groupBySourceChunk puts requests for the same chunk next to each other', () => {
      const keys: Record<string, string[] | null> = {
        a: ['s0'], b: ['s1'], c: ['s0'], d: null, e: ['s1', 's2'],
      };
      expect(_groupBySourceChunk(['a', 'b', 'c', 'd', 'e'], item => keys[item]))
        .toEqual(['a', 'c', 'b', 'e', 'd']);
    });

    it('fetches cached bricks first, groups the rest by chunk, and skips resident ones', async () => {
      const { manager, PT } = createManager();
      const { reads } = withBrickSource(manager, { cached: ['0:0:2'] });
      const pt = (bx: number, by: number, bz: number) => _zarrToPt(0, 0, bx, by, bz, PT);
      // eslint-disable-next-line prefer-destructuring
      manager.bc2pt[3] = pt(5, 5, 5); // already resident
      const uploaded = await manager.handleBrickRequests([
        pt(0, 0, 0), pt(0, 0, 1), pt(1, 0, 0), pt(0, 0, 2), pt(0, 0, 0), pt(5, 5, 5),
      ]);
      expect(reads).toEqual(['0:0:2:0:0', '0:0:0:0:0', '0:0:0:0:1', '0:0:1:0:0']);
      // Slots are taken per uploaded brick.
      expect(uploaded).toHaveLength(4);
      expect(manager.BCUnusedIndex).toBe(4);
    });

    it('loads overview bricks that failed again, up to three loads per channel', async () => {
      const { manager, brickLayout } = createManager();
      const { reads, brickSource } = withBrickSource(manager);
      // eslint-disable-next-line no-underscore-dangle
      manager._writeBrick = (ptCoord, slot) => {
        manager.bc2pt[slot.bcIndex] = ptCoord;
        return true;
      };
      const overview = brickLayout.length - 1;
      const isFailing = (brick: BrickAddress) => brick.level === overview && brick.c === 0
        && brick.bx === 0 && brick.by === 0 && brick.bz === 0;
      const { readBrick } = brickSource;
      let failedReads = 0;
      brickSource.readBrick = async (brick) => {
        if (isFailing(brick)) {
          failedReads += 1;
          throw new Error('network');
        }
        return readBrick(brick);
      };
      // eslint-disable-next-line no-underscore-dangle
      const [failing] = manager._overviewRequests();
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._loadOverviews()).toBe(true);
      // Only the failed brick is left, and only for its channel.
      // eslint-disable-next-line no-underscore-dangle
      expect(manager._overviewRequests()).toEqual([failing]);
      // eslint-disable-next-line no-underscore-dangle
      await manager._loadOverviews();
      // eslint-disable-next-line no-underscore-dangle
      await manager._loadOverviews();
      // Then the regular requests take over.
      // eslint-disable-next-line no-underscore-dangle
      expect(await manager._loadOverviews()).toBe(false);
      expect(failedReads).toBe(3);
      // The other bricks loaded once each.
      expect(new Set(reads).size).toBe(reads.length);
    });

    it('pins overview bricks that are already resident instead of loading them', async () => {
      const { manager } = createManager();
      const { reads } = withBrickSource(manager);
      // eslint-disable-next-line no-underscore-dangle
      const [resident, ...others] = manager._overviewRequests();
      manager.bc2pt[7] = resident;
      // eslint-disable-next-line no-underscore-dangle
      await manager._loadOverviews();
      expect(reads).toHaveLength(others.length);
      expect(manager.overviewBricks.get(0)).toContain(7);
    });

    it('reports the bricks of a batch per level while it loads', async () => {
      const { manager, PT } = createManager();
      withBrickSource(manager);
      manager.initStatus = 'complete';
      const requests = [
        _zarrToPt(0, 0, 0, 0, 0, PT), _zarrToPt(0, 0, 0, 0, 1, PT), _zarrToPt(1, 1, 0, 0, 0, PT),
      ];
      const handled = manager.handleBrickRequests(requests);
      expect(manager.getQueueStatus()?.queuedByLevel.slice(0, 2)).toEqual([2, 1]);
      await handled;
      expect(manager.getQueueStatus()?.queuedByLevel.every(count => count === 0)).toBe(true);
    });

    it('downloads one slab of one-plane chunks at a time, then its bricks from the cache', async () => {
      const { manager, PT } = createManager();
      // Each brick reads 32 one-plane chunks, shared by the bricks of its z slab.
      const ready = new Set<string>();
      const inFlight = new Set<string>();
      let maxInFlight = 0;
      const reads: string[] = [];
      const planesOf = ({ level, bz }: BrickAddress) => Array.from({ length: 32 }, (_, z) => `${level}:${bz * 32 + z}`);
      manager.brickSource = fakeBrickSource({
        brickChunkKeys: planesOf,
        isChunkCached: key => ready.has(key),
        async readBrick(brick) {
          reads.push(`${brick.bz}:${brick.bx}`);
          const missing = planesOf(brick).filter(key => !ready.has(key));
          missing.forEach(key => inFlight.add(key));
          maxInFlight = Math.max(maxInFlight, inFlight.size);
          if (missing.length > 0) await new Promise((resolve) => { setTimeout(resolve, 1); });
          missing.forEach((key) => { inFlight.delete(key); ready.add(key); });
          return brickOf(new Uint8Array(32 ** 3).fill(9));
        },
      });
      // eslint-disable-next-line no-underscore-dangle
      manager._writeBrick = () => true;
      const requests = [0, 1, 2].flatMap(bz => [0, 1, 2].map(bx => _zarrToPt(0, 0, bx, 0, bz, PT)));
      const uploaded = await manager.handleBrickRequests(requests);
      expect(uploaded).toHaveLength(9);
      // Never more than one slab of planes downloading; each slab's first brick, then the rest.
      expect(maxInFlight).toBe(32);
      expect(reads.slice(0, 3)).toEqual(['0:0', '0:1', '0:2']);
    });

    it('counts the chunk downloads of bricks still loading from earlier batches', async () => {
      const { manager, PT } = createManager();
      const planesOf = ({ level, bz }: BrickAddress) => Array.from({ length: 32 }, (_, z) => `${level}:${bz * 32 + z}`);
      const releases = new Map<string, () => void>();
      const started: string[] = [];
      manager.brickSource = fakeBrickSource({
        brickChunkKeys: planesOf,
        readBrick: brick => new Promise((resolve) => {
          started.push(`${brick.bz}:${brick.bx}`);
          releases.set(`${brick.bz}:${brick.bx}`, () => resolve(brickOf(new Uint8Array(32 ** 3))));
        }),
      });
      // eslint-disable-next-line no-underscore-dangle
      manager._writeBrick = () => true;
      const pt = (bx: number, bz: number) => _zarrToPt(0, 0, bx, 0, bz, PT);
      const tick = () => new Promise((resolve) => { setTimeout(resolve, 0); });
      const first = manager.handleBrickRequests([pt(0, 0)]);
      manager.requestBailout(); // as when the camera moves mid-batch
      await first;
      // Slab 0 is still downloading: a brick of slab 1 waits for it, while
      // another brick of slab 0 shares its downloads and starts.
      const second = manager.handleBrickRequests([pt(0, 1), pt(1, 0)]);
      await tick();
      expect(started).toEqual(['0:0', '0:1']);
      releases.get('0:0')?.();
      await tick();
      expect(started).toEqual(['0:0', '0:1']);
      releases.get('0:1')?.();
      await tick();
      expect(started).toEqual(['0:0', '0:1', '1:0']);
      releases.get('1:0')?.();
      expect(await second).toHaveLength(2);
    });

    it('scales the chunk download budget with the fetch limit', () => {
      expect(_getMaxChunkDownloads(DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS))
        .toBe(MAX_CHUNK_DOWNLOADS);
      expect(_getMaxChunkDownloads(12)).toBe(2 * MAX_CHUNK_DOWNLOADS);
      expect(_getMaxChunkDownloads(Infinity)).toBe(Infinity);
    });

    it('takes no cache slots for bricks a bail-out never fetched', async () => {
      const { manager, PT } = createManager();
      const { reads } = withBrickSource(manager);
      const requests = Array.from({ length: 8 }, (_, bz) => _zarrToPt(0, 0, 0, 0, bz, PT));
      const handled = manager.handleBrickRequests(requests);
      manager.requestBailout(); // as when the camera moves mid-batch
      // The batch ends without waiting for the bricks in flight, which still upload.
      expect(await handled).toEqual([]);
      await Promise.all(Array.from(manager.brickLoads.values(), ({ promise }) => promise));
      expect(reads).toHaveLength(6);
      expect(manager.BCUnusedIndex).toBe(6);
    });

    describe('aborting bricks that are no longer requested', () => {
      // Reads that wait until released or aborted.
      function withPendingBrickSource(manager: VolumeDataManager) {
        // Brick bz -> its read.
        const reads = new Map<number, { signal?: AbortSignal; release: () => void }>();
        const read = (bz: number) => {
          const pending = reads.get(bz);
          if (!pending) throw new Error(`Brick ${bz} was not read`);
          return pending;
        };
        const counts = { started: 0 };
        // eslint-disable-next-line no-param-reassign
        manager.brickSource = fakeBrickSource({
          readBrick(brick, { signal } = {}) {
            counts.started += 1;
            return new Promise((resolve, reject) => {
              reads.set(brick.bz, {
                signal,
                release: () => resolve(brickOf(new Uint8Array(32 ** 3))),
              });
              signal?.addEventListener('abort', () => reject(signal.reason));
            });
          },
        });
        // eslint-disable-next-line no-underscore-dangle, no-param-reassign
        manager._writeBrick = (ptCoord, slot) => {
          // eslint-disable-next-line no-param-reassign
          manager.bc2pt[slot.bcIndex] = ptCoord;
          return true;
        };
        const settled = () => Promise.all(
          Array.from(manager.brickLoads.values(), ({ promise }) => promise),
        );
        return {
          reads, read, counts, settled,
        };
      }

      it('aborts bricks of a bailed-out batch that the next request reads omit', async () => {
        const { manager, PT } = createManager();
        const { read, settled } = withPendingBrickSource(manager);
        const pt = (bz: number) => _zarrToPt(0, 0, 0, 0, bz, PT);
        const handled = manager.handleBrickRequests([pt(0), pt(1), pt(2)]);
        manager.requestBailout();
        expect(await handled).toEqual([]);
        expect(manager.brickLoads.size).toBe(3);
        // The view has changed and requests brick 0 only. Requests are sampled,
        // so the first read that omits a brick does not abort it yet.
        // eslint-disable-next-line no-underscore-dangle
        manager._abortUnrequestedBrickLoads([pt(0)]);
        expect([0, 1, 2].map(bz => read(bz).signal?.aborted)).toEqual([false, false, false]);
        // eslint-disable-next-line no-underscore-dangle
        manager._abortUnrequestedBrickLoads([pt(0), pt(2)]);
        expect([0, 1, 2].map(bz => read(bz).signal?.aborted)).toEqual([false, true, false]);
        // The abort says why, and is still an AbortError.
        expect(read(1).signal?.reason).toMatchObject({
          name: 'AbortError',
          message: expect.stringMatching(/no longer requests this brick/),
        });
        read(0).release();
        read(2).release();
        await settled();
        expect(manager.brickLoads.size).toBe(0);
        // The aborted brick took no cache slot and is not counted as loaded.
        expect(manager.BCUnusedIndex).toBe(2);
        expect(manager.bricksEverLoaded.has(`${pt(1).x},${pt(1).y},${pt(1).z}`)).toBe(false);
      });

      it('joins a brick still loading from a bailed-out batch instead of fetching it again', async () => {
        const { manager, PT } = createManager();
        const { read } = withPendingBrickSource(manager);
        const pt = (bz: number) => _zarrToPt(0, 0, 0, 0, bz, PT);
        const first = manager.handleBrickRequests([pt(0)]);
        manager.requestBailout();
        await first;
        const firstSignal = read(0).signal;
        const second = manager.handleBrickRequests([pt(0), pt(1)]);
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(read(0).signal).toBe(firstSignal);
        read(0).release();
        read(1).release();
        expect((await second).map(({ ptCoord }) => ptCoord)).toEqual([pt(0), pt(1)]);
        expect(manager.BCUnusedIndex).toBe(2);
      });

      it('keeps overview bricks loading, and stopLoading aborts the others', async () => {
        const { manager, PT } = createManager();
        const { read, settled } = withPendingBrickSource(manager);
        const pt = (bz: number) => _zarrToPt(0, 0, 0, 0, bz, PT);
        const overview = manager.handleBrickRequests([pt(0)], { canBailOut: false });
        const regular = manager.handleBrickRequests([pt(1)]);
        manager.stopLoading();
        await regular;
        // eslint-disable-next-line no-underscore-dangle
        manager._abortUnrequestedBrickLoads([]);
        // eslint-disable-next-line no-underscore-dangle
        manager._abortUnrequestedBrickLoads([]);
        expect(read(0).signal?.aborted).toBe(false);
        expect(read(1).signal?.aborted).toBe(true);
        expect(read(1).signal?.reason).toMatchObject({
          name: 'AbortError',
          message: expect.stringMatching(/loading was stopped/),
        });
        read(0).release();
        await settled();
        expect(await overview).toEqual([{ ptCoord: pt(0), bcIndex: 0 }]);
      });

      it('starts no more fetches than the limit while bricks of earlier batches load', async () => {
        const { manager, PT } = createManager();
        const { reads, read } = withPendingBrickSource(manager);
        const pt = (bz: number) => _zarrToPt(0, 0, 0, 0, bz, PT);
        const first = manager.handleBrickRequests([0, 1, 2, 3, 4, 5].map(pt));
        manager.requestBailout();
        await first;
        const second = manager.handleBrickRequests([6, 7].map(pt));
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(reads.size).toBe(6);
        // A free fetch slot goes to the next batch.
        read(0).release();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(reads.size).toBe(7);
        manager.requestBailout();
        await second;
      });

      it('fetches as many bricks at once as maxConcurrentBrickRequests allows', async () => {
        const { manager, PT } = createManager();
        const { counts } = withPendingBrickSource(manager);
        // Level 0 has 9 x 9 x 8 bricks.
        const requests = Array.from(
          { length: 20 }, (_, i) => _zarrToPt(0, 0, i % 9, Math.floor(i / 9), 0, PT),
        );
        manager.setMaxConcurrentBrickRequests(10);
        const limited = manager.handleBrickRequests(requests.slice(0, 15));
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(counts.started).toBe(10);
        manager.stopLoading();
        await limited;
        manager.restartLoading();
        counts.started = 0;
        // No limit: every brick of the batch starts at once.
        manager.setMaxConcurrentBrickRequests(Infinity);
        const unlimited = manager.handleBrickRequests(requests);
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(counts.started).toBe(20);
        manager.stopLoading();
        await unlimited;
      });

      it('falls back to the default limit for unset or invalid values', () => {
        const { manager } = createManager();
        const values: unknown[] = [undefined, null, 0, -1, 2.5, Number.NaN, '8'];
        values.forEach((value) => {
          manager.setMaxConcurrentBrickRequests(32);
          // @ts-expect-error: JavaScript callers can pass any value.
          manager.setMaxConcurrentBrickRequests(value);
          expect(manager.maxConcurrentBrickRequests).toBe(DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS);
          expect(manager.k).toBe(MIN_BRICKS_PER_BATCH);
        });
      });

      it('sizes batches to the fetch limit, within the brick cache bounds', () => {
        expect(_getBricksPerBatch(DEFAULT_MAX_CONCURRENT_BRICK_REQUESTS))
          .toBe(MIN_BRICKS_PER_BATCH);
        expect(_getBricksPerBatch(100)).toBe(100);
        expect(_getBricksPerBatch(Infinity)).toBe(MAX_BRICKS_PER_BATCH);
        const { manager } = createManager();
        expect(manager.k).toBe(MIN_BRICKS_PER_BATCH);
        manager.setMaxConcurrentBrickRequests(100);
        expect(manager.k).toBe(100);
        manager.setMaxConcurrentBrickRequests(Infinity);
        expect(manager.k).toBe(MAX_BRICKS_PER_BATCH);
        manager.setMaxConcurrentBrickRequests(undefined);
        expect(manager.k).toBe(MIN_BRICKS_PER_BATCH);
      });

      it('fetches more than the default batch at once when the limit allows', async () => {
        const { manager, PT } = createManager();
        const { counts } = withPendingBrickSource(manager);
        manager.initStatus = 'complete';
        // No overview loads left to try, so the batch goes to the regular requests.
        manager.overviewAttempts.set(0, 3).set(1, 3);
        // One pixel for each of 60 distinct level-0 bricks.
        const pixels = Array.from(
          { length: 60 }, (_, i) => _zarrToPt(0, 0, i % 9, Math.floor(i / 9), 0, PT),
        );
        const buffer = new DataView(new ArrayBuffer(pixels.length * 4));
        pixels.forEach(({ x, y, z }, i) => {
          buffer.setUint32(i * 4, x * (2 ** 22) + y * (2 ** 12) + z);
        });
        manager.setMaxConcurrentBrickRequests(Infinity);
        const handled = manager.processRequestData(new Uint8Array(buffer.buffer), {});
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(counts.started).toBe(60);
        manager.stopLoading();
        await handled;
      });
    });

    it('also loads requests beyond the top k whose chunks are cached', async () => {
      const { manager, PT } = createManager();
      const { reads } = withBrickSource(manager, { cached: ['0:0:3'] });
      manager.initStatus = 'complete';
      manager.k = 1;
      // No overview loads left to try, so the batch goes to the regular requests.
      manager.overviewAttempts.set(0, 3).set(1, 3);
      // Weighted by pixel count: the top request, an uncached one, a cached one.
      const pixels = [[0, 0, 0, 3], [0, 0, 1, 2], [0, 0, 3, 1]].flatMap(
        ([bx, by, bz, count]) => Array(count).fill(_zarrToPt(0, 0, bx, by, bz, PT)),
      );
      // Requests as the shader packs them: x:10 | y:10 | z:12, big-endian RGBA8.
      const buffer = new DataView(new ArrayBuffer(pixels.length * 4));
      pixels.forEach(({ x, y, z }, i) => {
        buffer.setUint32(i * 4, x * (2 ** 22) + y * (2 ** 12) + z);
      });
      await manager.processRequestData(new Uint8Array(buffer.buffer), {});
      expect(reads).toEqual(['0:0:3:0:0', '0:0:0:0:0']);
    });
  });
});
