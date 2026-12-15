import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import { cellsSchema } from './schemas/cells.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

type CellsJsonObsLabelsData = { obsIndex: string[]; obsLabels: (string | undefined)[] };

export default class CellsJsonAsObsLabelsLoader extends JsonLoader<typeof cellsSchema> {
  schema = cellsSchema;

  cachedResult: CellsJsonObsLabelsData | undefined;

  loadFromCache(data: z.input<typeof cellsSchema>): CellsJsonObsLabelsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const obsLabelsType = String(this.coordinationValues?.obsLabelsType);
    const obsIndex = Object.keys(data);
    const obsLabels = Object.values(data).map(cellObj => cellObj.factors?.[obsLabelsType]);
    this.cachedResult = { obsIndex, obsLabels };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<CellsJsonObsLabelsData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(result, url);
  }
}
