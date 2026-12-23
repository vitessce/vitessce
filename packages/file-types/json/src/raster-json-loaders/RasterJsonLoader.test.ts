import { describe, it, expect } from 'vitest';
import RasterJsonAsImageLoader from './RasterJsonAsImageLoader.js';
import JsonSource from '../JsonSource.js';

function createLoader(imageUrl: string) {
  const params = { type: 'image', fileType: 'image.raster.json', url: 'http://example.com/raster.json' };
  const source = new JsonSource(params);
  // Skip the fetch: the loader only reads the parsed JSON.
  // eslint-disable-next-line no-underscore-dangle
  source._data = {
    schemaVersion: '0.0.2',
    images: [{ name: 'My image', type: 'ome-zarr', url: imageUrl }],
  };
  return new RasterJsonAsImageLoader(source, params);
}

describe('loaders/RasterJsonLoader', () => {
  describe('channel names of OME-Zarr images', () => {
    it('uses string labels as they are', async () => {
      const loader = createLoader('http://localhost:4204/@fixtures/zarr/ome-ngff-0.6/image.ome.zarr');
      const { data } = await loader.load();
      expect(data.image?.loaders[0]).toMatchObject({ channels: ['red', 'green', 'blue'] });
    });

    it('supports the integer labels of SpatialData images', async () => {
      const loader = createLoader('http://localhost:4204/@fixtures/zarr/spatialdata-0.9/blobs.sdata.zarr/images/blobs_image');
      const { data } = await loader.load();
      expect(data.image?.loaders[0]).toMatchObject({
        channels: ['Channel 0', 'Channel 1', 'Channel 2'],
      });
    });
  });
});
