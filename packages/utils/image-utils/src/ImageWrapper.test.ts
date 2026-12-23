/* eslint-disable no-underscore-dangle */
import { describe, it, expect } from 'vitest';
import type { VivLoaderType } from '@vitessce/types';
import ImageWrapper from './ImageWrapper.js';
import { readTiffSampleRange, type TiffPixelSourceLike } from './tiff-metadata.js';

// Mimics viv's TiffPixelSource: _indexer gives the TIFF directory of one plane.
// tileSize is what viv reports (level 0's for every level); tileShape
// [height, width] is the level's real TIFF tile.
function createTiffPixelSource({
  labels = ['t', 'c', 'z', 'y', 'x'],
  shape,
  tileShape = [64, 64],
  fileDirectory = {},
}: {
  labels?: string[];
  shape: number[];
  tileShape?: [number, number];
  fileDirectory?: Record<string, unknown>;
}) {
  return {
    labels,
    shape,
    tileSize: 64,
    dtype: 'Uint16',
    async _indexer(selection: Record<string, number>) {
      // Only the first plane is read for metadata.
      expect(Object.values(selection).every(v => v === 0)).toBe(true);
      return {
        getTileHeight: () => tileShape[0],
        getTileWidth: () => tileShape[1],
        fileDirectory,
      };
    },
  };
}

// The fake pixel sources and metadata implement only what the tests use,
// so they are cast to the full viv loader type.
function createTiffWrapper(pixelSources: unknown[], pixels: Record<string, unknown> = {}) {
  return new ImageWrapper({
    data: pixelSources,
    metadata: {
      Pixels: {
        DimensionOrder: 'XYZCT',
        Channels: [{ Name: 'A' }, { Name: 'B' }],
        ...pixels,
      },
    },
  } as unknown as VivLoaderType, {});
}

function createZarrWrapper(rootAttrs: Record<string, unknown>, pixelSources: unknown[] = []) {
  return new ImageWrapper(
    { data: pixelSources, metadata: rootAttrs } as unknown as VivLoaderType,
    {},
  );
}

const zarrAxes = [
  { name: 'c', type: 'channel' },
  { name: 'z', type: 'space', unit: 'micrometer' },
  { name: 'y', type: 'space', unit: 'micrometer' },
  { name: 'x', type: 'space', unit: 'micrometer' },
];

// A multiscale as loadOmeZarr gives it: in the OME-NGFF v0.6 shape.
// Each dataset has a scale (or an identity transformation, without one).
function createMultiscale(axes: object[], datasetScales: (number[] | undefined)[] = [undefined]) {
  return {
    coordinateSystems: [{ name: 'intrinsic', axes }],
    datasets: datasetScales.map((scale, i) => ({
      path: String(i),
      coordinateTransformations: [{
        ...(scale ? { type: 'scale', scale } : { type: 'identity' }),
        input: { path: String(i) },
        output: { name: 'intrinsic' },
      }],
    })),
  };
}

describe('ImageWrapper', () => {
  describe('getSpatialUnit', () => {
    it('gives µm for OME-TIFF, whatever unit the physical sizes are in', () => {
      // The model matrix converts 100 nm to 0.1 scene units, i.e. µm.
      const wrapper = createTiffWrapper([createTiffPixelSource({ shape: [1, 2, 4, 64, 64] })], {
        PhysicalSizeX: 100,
        PhysicalSizeXUnit: 'nm',
        PhysicalSizeY: 100,
        PhysicalSizeYUnit: 'nm',
      });
      expect(wrapper.getSpatialUnit()).toBe('µm');
      expect(wrapper.getSceneMetersPerUnit()).toBe(1e-6);
      expect(wrapper.getVoxelSpacing()[2]).toBeCloseTo(0.1);
    });

    it('gives null for OME-TIFF without physical sizes', () => {
      const wrapper = createTiffWrapper([createTiffPixelSource({ shape: [1, 2, 4, 64, 64] })]);
      expect(wrapper.getSpatialUnit()).toBeNull();
      expect(wrapper.getSceneMetersPerUnit()).toBeNull();
    });

    it('gives the unit of the NGFF x axis for OME-Zarr', () => {
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes)],
        omero: { channels: [] },
      });
      expect(wrapper.getSpatialUnit()).toBe('micrometer');
      expect(wrapper.getSceneMetersPerUnit()).toBe(1e-6);
      const withoutUnits = createZarrWrapper({
        multiscales: [createMultiscale(['c', 'z', 'y', 'x'].map(name => ({ name, type: name === 'c' ? 'channel' : 'space' })))],
        omero: { channels: [] },
      });
      expect(withoutUnits.getSpatialUnit()).toBeNull();
    });
  });

  describe('getVoxelSpacing', () => {
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const withModelMatrix = (rootAttrs: Record<string, unknown>, modelMatrix: number[]) => {
      const wrapper = createZarrWrapper(rootAttrs);
      wrapper.modelMatrix = modelMatrix;
      return wrapper;
    };

    it('uses the model matrix for NGFF dataset scales', () => {
      // idr0101A: datasets[0] scale in micrometers, no root-level transform.
      const matrix = [0.108335, 0, 0, 0, 0, 0.108335, 0, 0, 0, 0, 0.4, 0, 0, 0, 0, 1];
      expect(withModelMatrix({}, matrix).getVoxelSpacing()).toEqual([0.4, 0.108335, 0.108335]);
      expect(withModelMatrix({}, identity).getVoxelSpacing()).toEqual([1, 1, 1]);
    });

    it('applies the root-level scale of converted datasets', () => {
      // kingsnake: datasets[0] scale is 1, root-level scale doubles Z.
      expect(withModelMatrix({
        coordinateTransformations: [{ type: 'scale', scale: [1, 1, 2, 1, 1] }],
      }, identity).getVoxelSpacing()).toEqual([2, 1, 1]);
      // f8ii, melanoma
      expect(withModelMatrix({
        coordinateTransformations: [{ type: 'scale', scale: [1, 1, 0.28, 0.14, 0.14] }],
      }, identity).getVoxelSpacing()).toEqual([0.28, 0.14, 0.14]);
    });

    it('computes the model matrix from the NGFF metadata', () => {
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes, [[1, 2, 0.5, 0.5]])],
        omero: { channels: [] },
      });
      expect(wrapper.getVoxelSpacing()).toEqual([2, 0.5, 0.5]);
    });
  });

  describe('getResolutionLevels', () => {
    it('gives each OME-TIFF level its own tile shape as chunks', async () => {
      // As in LS_20x_5_Stitched.pyramid.ome.tiff, coarse levels have smaller
      // tiles, while viv reports level 0's tileSize for all.
      const pixelSources = [
        { yx: [128, 100], tileShape: [64, 64] },
        { yx: [64, 50], tileShape: [48, 48] },
        { yx: [32, 25], tileShape: [20, 12] },
      ].map(({ yx, tileShape }) => createTiffPixelSource({
        shape: [1, 2, 40, ...yx], tileShape: tileShape as [number, number],
      }));
      const levels = await createTiffWrapper(pixelSources).getResolutionLevels();
      expect(levels.map(level => level.chunks)).toEqual([
        [1, 1, 1, 64, 64],
        [1, 1, 1, 48, 48],
        [1, 1, 1, 20, 12],
      ]);
      expect(levels[1]).toMatchObject({
        shape: [1, 2, 40, 64, 50], labels: ['t', 'c', 'z', 'y', 'x'], dtype: 'Uint16',
      });
      expect(levels[1].data).toBe(pixelSources[1]);
      expect(levels[1].scale).toBeUndefined();
    });

    it('gives the zarrita array and dataset scale of each OME-Zarr level', async () => {
      const arrays = [
        { shape: [2, 64, 64, 64], chunks: [1, 32, 64, 64], dtype: '<u2' },
        { shape: [2, 64, 32, 32], chunks: [1, 32, 32, 32], dtype: '<u2' },
      ];
      const pixelSources = arrays.map(array => ({
        labels: ['c', 'z', 'y', 'x'], shape: array.shape, dtype: 'Uint16', _data: array,
      }));
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes, [[1, 2, 0.5, 0.5], [1, 2, 1, 1]])],
        omero: { channels: [] },
      }, pixelSources);
      const levels = await wrapper.getResolutionLevels();
      expect(levels[0]).toEqual({
        shape: arrays[0].shape,
        labels: ['c', 'z', 'y', 'x'],
        chunks: arrays[0].chunks,
        dtype: 'Uint16',
        scale: [1, 2, 0.5, 0.5],
        data: arrays[0],
      });
      expect(levels[1].scale).toEqual([1, 2, 1, 1]);
    });

    it('leaves the scale undefined when the metadata has none', async () => {
      const array = { shape: [64, 64, 64], chunks: [64, 64, 64] };
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(['z', 'y', 'x'].map(name => ({ name, type: 'space' })))],
        omero: { channels: [] },
      }, [{ labels: ['z', 'y', 'x'], shape: array.shape, dtype: 'Uint8', _data: array }]);
      const [level] = await wrapper.getResolutionLevels();
      expect(level.scale).toBeUndefined();
    });
  });

  describe('getChannelWindows', () => {
    it('prefers the OMERO window, then the min/max range', async () => {
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes)],
        omero: {
          channels: [
            { label: 'A', window: { start: 50, end: 800, min: 0, max: 65535 } },
            { label: 'B', window: { min: 0, max: 4095 } },
            { label: 'C' },
            { label: 'D', window: { start: 0, end: 0 } },
          ],
        },
      });
      expect(await wrapper.getChannelWindows())
        .toEqual([[50, 800], [0, 4095], undefined, undefined]);
      expect(wrapper.getChannelObjects()[1].defaultWindow).toEqual([0, 4095]);
    });

    it('uses the sample range recorded in an OME-TIFF for every channel', async () => {
      const pixelSource = createTiffPixelSource({
        shape: [1, 2, 4, 64, 64],
        fileDirectory: { SMinSampleValue: [0, 2], SMaxSampleValue: [50, 66] },
      });
      expect(await createTiffWrapper([pixelSource]).getChannelWindows())
        .toEqual([[0, 66], [0, 66]]);
      const withoutRange = createTiffPixelSource({ shape: [1, 2, 4, 64, 64] });
      expect(await createTiffWrapper([withoutRange]).getChannelWindows())
        .toEqual([undefined, undefined]);
    });
  });

  describe('getChannelWindow', () => {
    // Pixel source with one Float32Array per channel. Records the selections read.
    function createRasterSource(labels: string[], shape: number[], channelData: number[][]) {
      const selections: Record<string, number>[] = [];
      return {
        selections,
        source: {
          labels,
          shape,
          async getRaster({ selection }: { selection: Record<string, number> }) {
            selections.push(selection);
            return { data: Float32Array.from(channelData[selection.c]) };
          },
        },
      };
    }

    // Minimal stand-in for a react-query QueryClient: caches by query key.
    function createQueryClient() {
      const cache = new Map<string, Promise<unknown>>();
      return {
        fetchQuery({ queryKey, queryFn }: {
          queryKey: unknown[], queryFn: () => Promise<unknown>,
        }) {
          const key = JSON.stringify(queryKey);
          if (!cache.has(key)) {
            cache.set(key, queryFn());
          }
          return cache.get(key) as Promise<unknown>;
        },
      };
    }

    const ramp = (lo: number, hi: number) => (
      Array.from({ length: 100 }, (_, i) => lo + (i * (hi - lo)) / 99)
    );

    it('returns the data range and IQR of a float channel', async () => {
      const { source, selections } = createRasterSource(
        ['t', 'c', 'z', 'y', 'x'], [1, 2, 1, 10, 10], [ramp(28, 601), ramp(412, 5453)],
      );
      const wrapper = createTiffWrapper([source], { Type: 'float' });
      const stats = await wrapper.getChannelWindow(createQueryClient(), 1, null, null, false);
      expect(stats?.minMax[0]).toBeCloseTo(412, 0);
      expect(stats?.minMax[1]).toBeCloseTo(5453, 0);
      expect(stats?.iqr[0]).toBeGreaterThan(412);
      expect(stats?.iqr[1]).toBeLessThan(5453);
      expect(stats?.iqr[1]).toBeGreaterThan(stats?.iqr[0] as number);
      expect(selections).toEqual([{ t: 0, c: 1, z: 0 }]);
    });

    it('accepts a channel name and clamps Z', async () => {
      const { source, selections } = createRasterSource(
        ['t', 'c', 'z', 'y', 'x'], [1, 2, 1, 10, 10], [ramp(0, 1), ramp(5, 9)],
      );
      const wrapper = createTiffWrapper([source]);
      const stats = await wrapper.getChannelWindow(createQueryClient(), 'B', 7, 0, false);
      expect(stats?.minMax).toEqual([5, 9]);
      expect(selections).toEqual([{ t: 0, c: 1, z: 0 }]);
    });

    it('reads the pixels once for repeated requests', async () => {
      const { source, selections } = createRasterSource(
        ['c', 'y', 'x'], [1, 10, 10], [ramp(1, 100)],
      );
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes)],
      }, [source]);
      const queryClient = createQueryClient();
      const [first, second] = await Promise.all([
        wrapper.getChannelWindow(queryClient, 0, 0, null, false),
        wrapper.getChannelWindow(queryClient, 0, 0, 0, false),
      ]);
      expect(second).toBe(first);
      expect(selections).toEqual([{ c: 0 }]);
    });

    it('falls back to the dtype extent when the quartiles are not finite', async () => {
      const { source } = createRasterSource(
        ['c', 'y', 'x'], [1, 10, 10], [new Array(100).fill(NaN)],
      );
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes)],
      }, [{ ...source, dtype: 'Uint16' }]);
      expect(await wrapper.getChannelWindow(createQueryClient(), 0, 0, 0, false))
        .toEqual({ minMax: [0, 65535], iqr: [0, 65535] });
    });

    it('falls back to the dtype extent for interleaved images', async () => {
      const rgb = createTiffPixelSource({ labels: ['t', 'c', 'z', 'y', 'x', '_c'], shape: [1, 1, 1, 64, 64, 3] });
      const wrapper = createTiffWrapper([{ ...rgb, dtype: 'Uint8' }]);
      expect(await wrapper.getChannelWindow(createQueryClient(), 0, 0, 0, false))
        .toEqual({ minMax: [0, 255], iqr: [0, 255] });
    });

    it('is null when the dtype extent is unknown', async () => {
      const { source } = createRasterSource(
        ['c', 'y', 'x'], [1, 10, 10], [new Array(100).fill(NaN)],
      );
      const wrapper = createZarrWrapper({
        multiscales: [createMultiscale(zarrAxes)],
      }, [source]);
      expect(await wrapper.getChannelWindow(createQueryClient(), 0, 0, 0, false)).toBeNull();
    });
  });

  describe('getData', () => {
    function createSourceWithPhysicalSizes() {
      return {
        ...createTiffPixelSource({ shape: [1, 2, 4, 64, 64] }),
        meta: { physicalSizes: { x: { size: 0.5, unit: 'µm' } } },
      };
    }

    it('returns the same stripped array on repeated calls', () => {
      const source = createSourceWithPhysicalSizes();
      const wrapper = createTiffWrapper([source]);
      const first = wrapper.getData();
      expect(wrapper.getData()).toBe(first);
      expect(first[0]).not.toBe(source);
      expect(first[0]).toHaveProperty('meta.physicalSizes', undefined);
      expect(source.meta.physicalSizes).toBeDefined();
    });

    it('returns the same array for sources without physical sizes', () => {
      const source = createTiffPixelSource({ shape: [1, 2, 4, 64, 64] });
      const wrapper = createTiffWrapper([source]);
      const first = wrapper.getData();
      expect(wrapper.getData()).toBe(first);
      expect(first[0]).toBe(source);
    });

    it('strips again when the loader data changes', () => {
      const wrapper = createTiffWrapper([createSourceWithPhysicalSizes()]);
      const first = wrapper.getData();
      wrapper.vivLoader = {
        ...wrapper.vivLoader, data: [createSourceWithPhysicalSizes()],
      } as unknown as VivLoaderType;
      expect(wrapper.getData()).not.toBe(first);
    });

    it('returns the unstripped data when asked', () => {
      const wrapper = createTiffWrapper([createSourceWithPhysicalSizes()]);
      expect(wrapper.getData(false)).toBe(wrapper.vivLoader.data);
    });
  });

  describe('without omero channel metadata', () => {
    const emSource = { labels: ['z', 'y', 'x'], shape: [64, 32, 128], dtype: 'Uint8' };
    const emAttrs = {
      multiscales: [{
        axes: [
          { name: 'z', type: 'space', unit: 'nanometer' },
          { name: 'y', type: 'space', unit: 'nanometer' },
          { name: 'x', type: 'space', unit: 'nanometer' },
        ],
        datasets: [{ path: 's0' }],
        version: '0.4',
      }],
    };

    it('gets one default channel for an OME-NGFF image without a c axis', () => {
      const wrapper = createZarrWrapper(emAttrs, [emSource]);
      expect(wrapper.getType()).toBe('ome-zarr');
      expect(wrapper.getChannelNames()).toEqual(['Channel 0']);
      expect(wrapper.vivLoader.metadata).toHaveProperty(
        'omero.channels.0.window', { min: 0, max: 255, start: 0, end: 255 },
      );
    });

    it('gets one default channel per index of the c axis', () => {
      const source = { labels: ['c', 'z', 'y', 'x'], shape: [3, 8, 8, 8], dtype: 'Uint16' };
      const wrapper = createZarrWrapper(emAttrs, [source]);
      expect(wrapper.getChannelNames()).toEqual(['Channel 0', 'Channel 1', 'Channel 2']);
      expect(wrapper.vivLoader.metadata).toHaveProperty('omero.channels.2.window.end', 65535);
    });

    it('keeps existing omero metadata and leaves SpatialData elements unchanged', () => {
      const omero = { channels: [{ label: 'DAPI', color: '0000FF', window: { start: 0, end: 10 } }] };
      const withOmero = createZarrWrapper({ ...emAttrs, omero }, [emSource]);
      const { metadata } = withOmero.vivLoader;
      expect('omero' in metadata && metadata.omero).toBe(omero);
      const labels = createZarrWrapper({ ...emAttrs, 'image-label': {} }, [emSource]);
      expect('omero' in labels.vivLoader.metadata).toBe(false);
    });
  });

  describe('isInterleaved', () => {
    it('detects viv\'s interleaved _c dimension', () => {
      const rgb = createTiffPixelSource({ labels: ['t', 'c', 'z', 'y', 'x', '_c'], shape: [1, 1, 1, 64, 64, 3] });
      expect(createTiffWrapper([rgb]).isInterleaved()).toBe(true);
    });

    it('is false for images 3 or 4 pixels wide', () => {
      const narrow = createTiffPixelSource({ shape: [1, 2, 4, 64, 3] });
      expect(createTiffWrapper([narrow]).isInterleaved()).toBe(false);
    });
  });
});

describe('readTiffSampleRange', () => {
  const labels = ['t', 'z', 'c', 'y', 'x'];
  const withDirectory = (fileDirectory: Record<string, unknown>) => ({
    labels,
    _indexer: async (selection: Record<string, number>) => (
      Object.values(selection).every(v => v === 0) ? { fileDirectory } : null
    ),
  }) as unknown as TiffPixelSourceLike;

  it('reads the SMinSampleValue / SMaxSampleValue tags', async () => {
    const source = withDirectory({ SMinSampleValue: [0, 2], SMaxSampleValue: [50, 66] });
    expect(await readTiffSampleRange(source)).toEqual([0, 66]);
  });

  it('falls back to the same keys in the OME-XML original metadata', async () => {
    // As in LuCa-7color_3x3component_data.ome.tif.
    const xml = '<OME><StructuredAnnotations><XMLAnnotation><Value><OriginalMetadata>'
      + '<Key>SMinSampleValue</Key><Value>0</Value></OriginalMetadata></Value></XMLAnnotation>'
      + '<XMLAnnotation><Value><OriginalMetadata><Key>SMaxSampleValue</Key><Value>66</Value>'
      + '</OriginalMetadata></Value></XMLAnnotation></StructuredAnnotations></OME>';
    expect(await readTiffSampleRange(withDirectory({ ImageDescription: xml }))).toEqual([0, 66]);
  });

  it('returns null when no range is recorded or reading fails', async () => {
    expect(await readTiffSampleRange(withDirectory({ ImageDescription: '<OME/>' }))).toBeNull();
    expect(await readTiffSampleRange({
      labels,
      _indexer: async () => { throw new Error('network'); },
    })).toBeNull();
  });
});
