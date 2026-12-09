import { describe, it, expect } from 'vitest';
import { root as zarrRoot } from 'zarrita';
import { lowercaseAxisNames, loadOmeZarr } from './load-ome-zarr.js';

describe('lowercaseAxisNames', () => {
  it('lowercases axis objects and keeps their other properties', () => {
    // As in Zebrahub ZSNS003.ome.zarr.
    const rootAttrs = {
      omero: {},
      multiscales: [{
        datasets: [{ path: '0' }],
        axes: [
          { name: 'T', type: 'time', unit: 'second' },
          { name: 'C', type: 'channel' },
          { name: 'Z', type: 'space', unit: 'micrometer' },
          { name: 'Y', type: 'space', unit: 'micrometer' },
          { name: 'X', type: 'space', unit: 'micrometer' },
        ],
      }],
    };
    const result = lowercaseAxisNames(rootAttrs);
    expect(result.multiscales[0].axes).toEqual([
      { name: 't', type: 'time', unit: 'second' },
      { name: 'c', type: 'channel' },
      { name: 'z', type: 'space', unit: 'micrometer' },
      { name: 'y', type: 'space', unit: 'micrometer' },
      { name: 'x', type: 'space', unit: 'micrometer' },
    ]);
    expect(result.multiscales[0].datasets).toBe(rootAttrs.multiscales[0].datasets);
    expect(result.omero).toBe(rootAttrs.omero);
    // The input is not mutated.
    expect(rootAttrs.multiscales[0].axes[0].name).toBe('T');
  });

  it('lowercases v0.3 string axes', () => {
    expect(lowercaseAxisNames({ multiscales: [{ axes: ['Z', 'Y', 'X'] }] }).multiscales[0].axes)
      .toEqual(['z', 'y', 'x']);
  });

  it('leaves names that would collide, and metadata without axes, unchanged', () => {
    const colliding = { multiscales: [{ axes: ['x', 'X'] }] };
    expect(lowercaseAxisNames(colliding).multiscales[0].axes).toEqual(['x', 'X']);
    const v02 = { multiscales: [{ datasets: [{ path: '0' }] }] };
    expect(lowercaseAxisNames(v02)).toEqual(v02);
  });
});

describe('loadOmeZarr', () => {
  function arrayMetadata(shape) {
    return {
      zarr_format: 3,
      node_type: 'array',
      shape,
      data_type: 'uint16',
      chunk_grid: { name: 'regular', configuration: { chunk_shape: [1, 64, 64] } },
      chunk_key_encoding: { name: 'default', configuration: { separator: '/' } },
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fill_value: 0,
      attributes: {},
      dimension_names: ['c', 'y', 'x'],
    };
  }

  const attributes = {
    ome: {
      version: '0.5',
      multiscales: [{
        axes: [
          { name: 'c', type: 'channel' },
          { name: 'y', type: 'space' },
          { name: 'x', type: 'space' },
        ],
        datasets: [
          { path: '0', coordinateTransformations: [{ type: 'scale', scale: [1, 1, 1] }] },
          { path: '1', coordinateTransformations: [{ type: 'scale', scale: [1, 2, 2] }] },
        ],
      }],
    },
  };

  function createStore(files, failing = []) {
    const encoder = new TextEncoder();
    const requested = [];
    return {
      requested,
      async get(key) {
        requested.push(key);
        if (failing.includes(key)) {
          throw new Error('Unexpected response status 500');
        }
        return key in files ? encoder.encode(JSON.stringify(files[key])) : undefined;
      },
    };
  }

  function v2ArrayMetadata(shape) {
    return {
      zarr_format: 2,
      shape,
      chunks: [1, 64, 64],
      dtype: '<u2',
      compressor: null,
      fill_value: 0,
      order: 'C',
      filters: null,
    };
  }

  const v2Image = {
    '.zgroup': { zarr_format: 2 },
    '.zattrs': {
      multiscales: [{
        version: '0.4',
        axes: attributes.ome.multiscales[0].axes,
        datasets: attributes.ome.multiscales[0].datasets,
      }],
    },
    '0/.zarray': v2ArrayMetadata([2, 128, 128]),
    '1/.zarray': v2ArrayMetadata([2, 64, 64]),
  };

  function under(prefix, files) {
    return Object.fromEntries(Object.entries(files).map(([k, v]) => [`${prefix}/${k}`, v]));
  }

  const levels = {
    '/0/zarr.json': arrayMetadata([2, 128, 128]),
    '/1/zarr.json': arrayMetadata([2, 64, 64]),
  };

  it('reads level metadata from v3 consolidated metadata in one request', async () => {
    const store = createStore({
      '/zarr.json': {
        zarr_format: 3,
        node_type: 'group',
        attributes,
        consolidated_metadata: {
          kind: 'inline',
          must_understand: false,
          metadata: {
            0: levels['/0/zarr.json'],
            1: levels['/1/zarr.json'],
          },
        },
      },
    });
    const { data, metadata } = await loadOmeZarr(zarrRoot(store));
    expect(store.requested).toEqual(['/zarr.json']);
    expect(data.map(source => source.shape)).toEqual([[2, 128, 128], [2, 64, 64]]);
    expect(metadata.multiscales[0].datasets).toHaveLength(2);
  });

  it('reads each level when the store has no consolidated metadata', async () => {
    const store = createStore({
      '/zarr.json': { zarr_format: 3, node_type: 'group', attributes },
      ...levels,
    });
    const { data } = await loadOmeZarr(zarrRoot(store));
    expect(store.requested).toContain('/0/zarr.json');
    expect(store.requested).toContain('/1/zarr.json');
    expect(data.map(source => source.shape)).toEqual([[2, 128, 128], [2, 64, 64]]);
  });

  it('opens a Zarr v2 image when reading the root zarr.json fails', async () => {
    const store = createStore(under('', v2Image), ['/zarr.json']);
    const { data } = await loadOmeZarr(zarrRoot(store));
    expect(data.map(source => source.shape)).toEqual([[2, 128, 128], [2, 64, 64]]);
  });

  it('opens a Zarr v2 element missing from the root consolidated metadata', async () => {
    const store = createStore({
      '/zarr.json': {
        zarr_format: 3,
        node_type: 'group',
        attributes: {},
        consolidated_metadata: { kind: 'inline', must_understand: false, metadata: {} },
      },
      ...under('/images/a', v2Image),
    });
    const { data } = await loadOmeZarr(zarrRoot(store).resolve('images/a'));
    expect(data.map(source => source.shape)).toEqual([[2, 128, 128], [2, 64, 64]]);
  });
});
