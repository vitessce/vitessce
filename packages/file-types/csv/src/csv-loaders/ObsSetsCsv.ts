import { LoaderResult } from '@vitessce/abstract';
import { initializeCellSetColor } from '@vitessce/sets-utils';
import type { z, obsSetsCsvSchema } from '@vitessce/schemas';
import type { ObsSetsData } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';
import { rowsToSets } from './sets.js';

export default class ObsSetsCsvLoader extends CsvLoader<
  z.infer<typeof obsSetsCsvSchema>, ObsSetsData
> {
  loadFromCache(data: DSVRowArray): ObsSetsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsSets: setsArr } = this.options;
    const { index, sets, membership } = rowsToSets(data, indexCol, setsArr);
    this.cachedResult = { obsIndex: index, obsSets: sets, obsSetsMembership: membership };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsSetsData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    const { tree } = result.obsSets;
    const newAutoSetSelectionParentName = tree[0].name;
    const coordinationValues = {
      // Create a list of set paths to initally select.
      obsSetSelection: tree[0].children.map(node => [
        newAutoSetSelectionParentName,
        node.name,
      ]),
      // Create a list of cell set objects with color mappings.
      obsSetColor: initializeCellSetColor(result.obsSets, []),
    };
    return new LoaderResult(result, url, coordinationValues);
  }
}
