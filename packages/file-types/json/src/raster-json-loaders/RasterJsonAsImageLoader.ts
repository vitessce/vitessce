import { LoaderResult } from '@vitessce/abstract';
import { log } from '@vitessce/globals';

import RasterLoader from './RasterJsonLoader.js';
import type { AutoImages } from './RasterJsonLoader.js';

type RasterJsonImageData = {
  image: { loaders: AutoImages[1]; meta: AutoImages[2] } | null;
};

export default class RasterJsonAsImageLoader extends RasterLoader {
  async load(): Promise<LoaderResult<RasterJsonImageData>> {
    const {
      autoImageLayers, loaders: allLoaders, meta: allMeta, urls,
    } = await this.loadRaster();

    const loaders: AutoImages[1] = [];
    const meta: AutoImages[2] = [];

    // Only include non-bitmask items.
    allMeta.forEach((layer, i) => {
      if (!layer?.metadata?.isBitmask) {
        loaders.push(allLoaders[i]);
        meta.push(allMeta[i]);
      }
    });

    if (!autoImageLayers) {
      log.warn('Could not initialize coordinationValues.spatialImageLayer in RasterJsonAsImageLoader. This may be an indicator that the image could not be loaded.');
    }

    return new LoaderResult(
      {
        image: (loaders.length > 0 && meta.length > 0 ? { loaders, meta } : null),
      },
      urls,
      {
        // Filter coordinationValues, keeping only non-bitmask layers.
        spatialImageLayer: autoImageLayers.filter(l => l.type !== 'bitmask')
          // Re-index since we removed the bitmask layers,
          // so the indices may have gaps.
          .map(layer => ({
            ...layer,
            index: meta.findIndex(metaItem => metaItem.name === allMeta[layer.index].name),
          })),
      },
    );
  }
}
