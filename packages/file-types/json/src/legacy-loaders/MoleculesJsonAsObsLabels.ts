import { range, sum } from 'lodash-es';
import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import { moleculesSchema } from './schemas/molecules.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

type MoleculesJsonObsLabelsData = { obsIndex: string[]; obsLabels: string[] };

export default class MoleculesJsonAsObsLabelsLoader extends JsonLoader<typeof moleculesSchema> {
  schema = moleculesSchema;

  cachedResult: MoleculesJsonObsLabelsData | undefined;

  loadFromCache(data: z.input<typeof moleculesSchema>): MoleculesJsonObsLabelsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const obsIndex = range(sum(Object.values(data).map(v => v.length))).map(i => String(i));
    const obsLabels = Object.entries(data)
      .flatMap(([gene, locations]) => locations.map(() => gene));
    this.cachedResult = { obsIndex, obsLabels };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<MoleculesJsonObsLabelsData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(result, url);
  }
}
