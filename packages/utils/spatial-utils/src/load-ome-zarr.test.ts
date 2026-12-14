import { describe, it, expect } from 'vitest';
import * as zarr from 'zarrita';
import { lowercaseAxisNames, ZarritaPixelSource } from './load-ome-zarr.js';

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

describe('ZarritaPixelSource', () => {
  it('reads tiles and rasters from a Zarrita array with non-square chunks', async () => {
    const [height, width] = [6, 10];
    const values = Uint16Array.from({ length: height * width }, (_, i) => i);
    const arr = await zarr.create(zarr.root(new Map()).resolve('0'), {
      shape: [1, height, width],
      chunkShape: [1, 4, 3],
      dtype: 'uint16',
    });
    await zarr.set(arr, null, {
      data: values, shape: [1, height, width], stride: [height * width, width, 1],
    });

    const source = new ZarritaPixelSource(arr, ['c', 'y', 'x'], 4);
    expect(source.dtype).toBe('Uint16');

    const raster = await source.getRaster({ selection: { c: 0 } });
    expect([raster.width, raster.height]).toEqual([width, height]);
    expect(Array.from(raster.data)).toEqual(Array.from(values));

    // The tile at x = 2, y = 1 spans columns 8-9 and rows 4-5,
    // which cross the chunk boundaries in both dimensions.
    const tile = await source.getTile({ x: 2, y: 1, selection: { c: 0 } });
    expect([tile.width, tile.height]).toEqual([2, 2]);
    expect(Array.from(tile.data)).toEqual([48, 49, 58, 59]);
  });
});
