import { range, sum } from 'lodash-es';
import { LoaderResult } from '@vitessce/abstract';
import { DEFAULT_MOLECULES_LAYER } from '@vitessce/spatial-utils';
import type { z } from '@vitessce/schemas';
import type { ObsLocationsData } from '@vitessce/types';
import { moleculesSchema } from './schemas/molecules.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

export default class MoleculesJsonAsObsLocationsLoader extends JsonLoader<typeof moleculesSchema> {
  schema = moleculesSchema;

  cachedResult: ObsLocationsData | undefined;

  loadFromCache(data: z.input<typeof moleculesSchema>): ObsLocationsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const moleculesValues = Object.values(data);
    const obsIndex = range(sum(moleculesValues.map(v => v.length))).map(i => String(i));
    const obsLocationsX = new Float32Array(obsIndex.length);
    const obsLocationsY = new Float32Array(obsIndex.length);
    let startAt = 0;
    moleculesValues.forEach((locations) => {
      obsLocationsX.set(locations.map(l => l[0]), startAt);
      obsLocationsY.set(locations.map(l => l[1]), startAt);
      startAt += locations.length;
    });
    const obsLocations = {
      data: [obsLocationsX, obsLocationsY],
      shape: [2, obsLocationsX.length],
    };
    this.cachedResult = { obsIndex, obsLocations };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsLocationsData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    const coordinationValues = {
      // TODO: do this for anndata segmentation loader
      spatialPointLayer: DEFAULT_MOLECULES_LAYER,
    };
    return new LoaderResult(result, url, coordinationValues);
  }
}
