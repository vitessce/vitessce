import type { z, obsLocationsCsvSchema } from '@vitessce/schemas';
import type { ObsLocationsData } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

export default class ObsLocationsCsvLoader extends CsvLoader<
  z.infer<typeof obsLocationsCsvSchema>, ObsLocationsData
> {
  loadFromCache(data: DSVRowArray): ObsLocationsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsLocations: [xCol, yCol] } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsLocationsX = Float32Array.from(data, d => Number(d[xCol]));
    const obsLocationsY = Float32Array.from(data, d => Number(d[yCol]));
    const obsLocations = {
      data: [obsLocationsX, obsLocationsY],
      shape: [2, obsLocationsX.length],
    };
    this.cachedResult = { obsIndex, obsLocations };
    return this.cachedResult;
  }
}
