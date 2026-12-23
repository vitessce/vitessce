/* eslint-disable camelcase */
import { describe, it, expect } from 'vitest';
import { root as zarrRoot } from 'zarrita';
import { createStoreFromMapContents } from '@vitessce/zarr-utils';
import { loadOmeZarr } from '@vitessce/spatial-utils';
import { ImageWrapper } from '@vitessce/image-utils';
import type { ImageOptions } from '@vitessce/types';
import type { NgffMultiscale } from '@vitessce/zarr-utils';

import omeNgff_0_6_Fixture from '../json-fixtures/ome-ngff-0.6/image.ome.json';
import spatialdata_0_7_Fixture from '../json-fixtures/spatialdata-0.7/blobs.sdata.json';
import spatialdata_0_9_Fixture from '../json-fixtures/spatialdata-0.9/blobs.sdata.json';

// Column-major 4x4 matrices.
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function getRoot(fixture: string[][]) {
  return zarrRoot(createStoreFromMapContents(fixture));
}

async function loadImage(fixture: string[][], path?: string | null, options: ImageOptions = {}) {
  const root = getRoot(fixture);
  const loader = await loadOmeZarr(path ? root.resolve(path) : root);
  const [multiscale] = loader.metadata.multiscales as NgffMultiscale[];
  return { loader, multiscale, imageWrapper: new ImageWrapper(loader, options) };
}

describe('OME-NGFF metadata of different versions', () => {
  // Written by yaozarrs, which validates against the v0.6 specification.
  // See packages/file-types/zarr/fixtures/ome-ngff-0.6/create-fixtures.py
  describe('OME-NGFF v0.6', () => {
    it('loads the image with the axes of the intrinsic coordinate system', async () => {
      const { loader, multiscale } = await loadImage(omeNgff_0_6_Fixture);
      expect(loader.metadata.version).toBe('0.6');
      expect(multiscale.coordinateSystems.map(cs => cs.name)).toEqual(['physical', 'global']);
      expect(loader.data.map(source => source.labels)).toEqual([['c', 'y', 'x'], ['c', 'y', 'x']]);
      expect(loader.data.map(source => source.shape)).toEqual([[3, 16, 16], [3, 8, 8]]);
    });

    it('displays the image in the intrinsic coordinate system by default', async () => {
      const { imageWrapper } = await loadImage(omeNgff_0_6_Fixture);
      expect(Array.from(imageWrapper.getModelMatrix())).toEqual([
        0.5, 0, 0, 0,
        0, 0.5, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      expect(imageWrapper.getSpatialUnit()).toBe('micrometer');
      expect(imageWrapper.getChannelNames()).toEqual(['red', 'green', 'blue']);
    });

    it('displays the image in a named coordinate system', async () => {
      const { imageWrapper } = await loadImage(omeNgff_0_6_Fixture, null, { coordinateSystem: 'global' });
      // physical to global: scale by 2, then translate by (y: 10, x: 20).
      expect(Array.from(imageWrapper.getModelMatrix())).toEqual([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        20, 10, 0, 1,
      ]);
    });

    it('gives the scale of each resolution level, including those of sequences', async () => {
      const { imageWrapper } = await loadImage(omeNgff_0_6_Fixture);
      const levels = await imageWrapper.getResolutionLevels();
      expect(levels.map(level => level.scale)).toEqual([[1, 0.5, 0.5], [1, 1, 1]]);
    });

    it('loads a child label image', async () => {
      const { loader } = await loadImage(omeNgff_0_6_Fixture, 'labels/cells');
      expect(loader.metadata).toHaveProperty(['image-label', 'colors'], [
        { 'label-value': 1, rgba: [255, 0, 0, 255] },
      ]);
      expect(loader.data[0].labels).toEqual(['c', 'y', 'x']);
    });
  });

  describe.each([
    ['0.7', spatialdata_0_7_Fixture],
    ['0.9', spatialdata_0_9_Fixture],
  ])('SpatialData v%s (OME-NGFF 0.5-dev-spatialdata)', (_version, fixture) => {
    it('normalizes the image element metadata to named coordinate systems', async () => {
      const { loader, multiscale, imageWrapper } = await loadImage(fixture, 'images/blobs_multiscale_image');
      expect(multiscale.coordinateSystems.map(cs => cs.name)).toEqual(['cyx', 'global']);
      expect(multiscale.datasets[0].coordinateTransformations[0].output).toEqual({ name: 'cyx' });
      expect(multiscale.coordinateTransformations).toEqual([{
        type: 'identity',
        input: { name: 'cyx' },
        output: { name: 'global' },
      }]);
      expect(loader.data[0].labels).toEqual(['c', 'y', 'x']);
      // Displayed in the "global" coordinate system by default.
      expect(Array.from(imageWrapper.getModelMatrix())).toEqual(identity);
      const levels = await imageWrapper.getResolutionLevels();
      expect(levels.map(level => level.scale)).toEqual([[1, 1, 1], [1, 2, 2], [1, 4, 4]]);
    });

    it('normalizes the labels element metadata to named coordinate systems', async () => {
      const { loader, multiscale, imageWrapper } = await loadImage(fixture, 'labels/blobs_labels');
      expect(multiscale.coordinateSystems.map(cs => cs.name)).toEqual(['yx', 'global']);
      expect(loader.data[0].labels).toEqual(['y', 'x']);
      expect(Array.from(imageWrapper.getModelMatrix())).toEqual(identity);
    });

    it('throws for an unknown coordinate system', async () => {
      const { imageWrapper } = await loadImage(fixture, 'images/blobs_image', { coordinateSystem: 'other' });
      expect(() => imageWrapper.getModelMatrix()).toThrow('No coordinate system named "other" was found.');
    });
  });
});
