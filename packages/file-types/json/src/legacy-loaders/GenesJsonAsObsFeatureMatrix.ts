import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import { genesSchema } from './schemas/genes.js';
import JsonLoader from '../json-loaders/JsonLoader.js';
import type { JsonObsFeatureMatrixData } from './ClustersJsonAsObsFeatureMatrix.js';

export default class GenesJsonAsObsFeatureMatrixLoader extends JsonLoader<typeof genesSchema> {
  schema = genesSchema;

  cachedResult: JsonObsFeatureMatrixData | undefined;

  loadFromCache(data: z.input<typeof genesSchema>): JsonObsFeatureMatrixData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const cols = Object.keys(data);
    const rows = (cols.length > 0 ? Object.keys(data[cols[0]].cells) : []);

    const normalizedFlatMatrix = rows
      .flatMap(cellId => cols.map(
        geneId => (data[geneId].cells[cellId] / data[geneId].max) * 255,
      ));
    // Need to wrap the NestedArray to mock the HTTPStore-based array
    // which returns promises.
    const featureIndex = cols;
    const obsIndex = rows;
    const obsFeatureMatrix = { data: Uint8Array.from(normalizedFlatMatrix) };
    this.cachedResult = { obsIndex, featureIndex, obsFeatureMatrix };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<JsonObsFeatureMatrixData>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(
      result,
      url,
    );
  }
}
