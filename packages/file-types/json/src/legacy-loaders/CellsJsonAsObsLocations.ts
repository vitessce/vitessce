import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import type { ObsLocationsData } from '@vitessce/types';
import { cellsSchema } from './schemas/cells.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

export default class CellsJsonAsObsLocationsLoader extends JsonLoader<typeof cellsSchema> {
  schema = cellsSchema;

  cachedResult: ObsLocationsData | null | undefined;

  loadFromCache(data: z.input<typeof cellsSchema>): ObsLocationsData | null {
    if (this.cachedResult !== undefined) {
      return this.cachedResult;
    }
    const cellObjs = Object.values(data);
    if (cellObjs.length > 0 && !Array.isArray(cellObjs[0].xy)) {
      // This cells file does not contain xy coordinates.
      this.cachedResult = null;
    } else {
      const obsIndex = Object.keys(data);
      const obsLocationsX = Float32Array.from(cellObjs, cellObj => cellObj.xy?.[0] ?? NaN);
      const obsLocationsY = Float32Array.from(cellObjs, cellObj => cellObj.xy?.[1] ?? NaN);
      const obsLocations = {
        data: [obsLocationsX, obsLocationsY],
        shape: [2, obsLocationsX.length],
      };
      this.cachedResult = { obsIndex, obsLocations };
    }
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsLocationsData | null>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(
      result,
      url,
    );
  }
}
