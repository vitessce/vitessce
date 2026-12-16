import { describe, it, expect } from 'vitest';
import * as zarr from 'zarrita';
import { ZarritaPixelSource } from './load-ome-zarr.js';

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
