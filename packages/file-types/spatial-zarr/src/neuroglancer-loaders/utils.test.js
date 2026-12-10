import { describe, it, expect } from 'vitest';
import { zarrMetadataToNgInfo } from './utils.js';

const multiscale = {
  axes: [
    { name: 'z', type: 'space', unit: 'micrometer' },
    { name: 'y', type: 'space', unit: 'micrometer' },
    { name: 'x', type: 'space', unit: 'micrometer' },
  ],
  datasets: [{
    path: '0',
    coordinateTransformations: [
      { type: 'scale', scale: [2.0, 0.5, 0.25] },
      { type: 'translation', translation: [0, 0, 0] },
    ],
  }],
};
const expected = {
  scales: [{ size: [20, 16, 6], resolution: [250, 500, 2000], voxel_offset: [0, 0, 0] }],
};

describe('zarrMetadataToNgInfo', () => {
  it('reads OME-Zarr v0.5 (attributes.ome) in x, y, z order and nm', () => {
    const rootAttrs = { ome: { version: '0.5', multiscales: [multiscale] } };
    expect(zarrMetadataToNgInfo(rootAttrs, [6, 16, 20])).toEqual(expected);
  });

  it('reads OME-Zarr v0.4 (multiscales)', () => {
    const rootAttrs = { multiscales: [{ ...multiscale, version: '0.4' }] };
    expect(zarrMetadataToNgInfo(rootAttrs, [6, 16, 20])).toEqual(expected);
  });

  it('skips a channel axis', () => {
    const withChannel = {
      ...multiscale,
      axes: [{ name: 'c', type: 'channel' }, ...multiscale.axes],
      datasets: [{
        path: '0',
        coordinateTransformations: [{ type: 'scale', scale: [1, 2.0, 0.5, 0.25] }],
      }],
    };
    expect(zarrMetadataToNgInfo({ ome: { multiscales: [withChannel] } }, [3, 6, 16, 20]))
      .toEqual(expected);
  });

  it('falls back to z, y, x and resolution 1 for plain arrays', () => {
    expect(zarrMetadataToNgInfo(null, [2131, 927, 929])).toEqual({
      scales: [{ size: [929, 927, 2131], resolution: [1, 1, 1], voxel_offset: [0, 0, 0] }],
    });
  });

  it('returns null without a 3D shape', () => {
    expect(zarrMetadataToNgInfo(null, null)).toBeNull();
    expect(zarrMetadataToNgInfo(null, [16, 20])).toBeNull();
  });
});
