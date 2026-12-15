// The source resolution levels of an image, and the region reader for its format.
import type { AbstractImageWrapper, ResolutionLevel } from '@vitessce/types';
import { createZarrRegionReader } from './volume-zarr.js';
import { createTiffRegionReader } from './volume-tiff.js';
import type { CreateRegionReader } from './types.js';

const REGION_READERS: Partial<Record<string, CreateRegionReader>> = {
  'ome-zarr': createZarrRegionReader,
  'ome-tiff': createTiffRegionReader,
};

/**
 * @param imageWrapper ImageWrapper of an OME-Zarr or OME-TIFF image.
 * @returns arrays are the source levels from
 * ImageWrapper.getResolutionLevels ({ shape, chunks, scale?, data }), finest
 * first; dtype is viv's, e.g. Uint16.
 */
export async function getVolumeSources(
  imageWrapper: Pick<
    AbstractImageWrapper, 'getType' | 'isInterleaved' | 'getResolutionLevels'
  > | null | undefined,
): Promise<{
  labels: string[]; dtype: string; arrays: ResolutionLevel[];
  createRegionReader: CreateRegionReader;
}> {
  const createRegionReader = imageWrapper ? REGION_READERS[imageWrapper.getType()] : undefined;
  if (!imageWrapper || !createRegionReader) {
    throw new Error('Invalid imageWrapper or not an OME-Zarr or OME-TIFF image');
  }
  if (imageWrapper.isInterleaved()) {
    throw new Error('Interleaved (RGB) images are not supported in the 3D view');
  }
  const arrays = await imageWrapper.getResolutionLevels();
  const { labels, dtype } = arrays[0];
  return {
    labels, dtype, arrays, createRegionReader,
  };
}
