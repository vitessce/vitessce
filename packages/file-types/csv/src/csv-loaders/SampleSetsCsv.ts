import { LoaderResult } from '@vitessce/abstract';
import { initializeCellSetColor } from '@vitessce/sets-utils';
import type { z, sampleSetsCsvSchema } from '@vitessce/schemas';
import type { ObsSetsMembership, SetsTree } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';
import { rowsToSets } from './sets.js';

type SampleSetsCsvData = {
  sampleIndex: string[];
  sampleSets: SetsTree;
  sampleSetsMembership: ObsSetsMembership;
};

export default class SampleSetsCsvLoader extends CsvLoader<
  z.infer<typeof sampleSetsCsvSchema>, SampleSetsCsvData
> {
  loadFromCache(data: DSVRowArray): SampleSetsCsvData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { sampleIndex: indexCol, sampleSets: setsArr } = this.options;
    const { index, sets, membership } = rowsToSets(data, indexCol, setsArr);
    this.cachedResult = {
      sampleIndex: index,
      sampleSets: sets,
      sampleSetsMembership: membership,
    };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<SampleSetsCsvData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    const coordinationValues = {
      // Create a list of sample set objects with color mappings.
      sampleSetColor: initializeCellSetColor(result.sampleSets, []),
    };
    return new LoaderResult(result, url, coordinationValues);
  }
}
