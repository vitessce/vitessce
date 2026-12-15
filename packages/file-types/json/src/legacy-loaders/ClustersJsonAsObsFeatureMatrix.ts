import { extent } from 'd3-array';
import { range } from 'lodash-es';
import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import { clustersSchema } from './schemas/clusters.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

export type JsonObsFeatureMatrixData = {
  obsIndex: string[];
  featureIndex: string[];
  obsFeatureMatrix: { data: Uint8Array };
};

export default class ClustersJsonAsObsFeatureMatrixLoader extends JsonLoader<
  typeof clustersSchema
> {
  schema = clustersSchema;

  cachedResult: JsonObsFeatureMatrixData | undefined;

  loadFromCache(data: z.input<typeof clustersSchema>): JsonObsFeatureMatrixData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { rows: featureIndex, cols: obsIndex, matrix } = data;
    const attrs = {
      rows: obsIndex,
      cols: featureIndex,
    };
    const shape = [attrs.rows.length, attrs.cols.length];
    // Normalize values by converting to one-byte integers.
    // Normalize for each gene (column) independently.
    const normalizedMatrix = matrix.map((col) => {
      const [min = 0, max = 0] = extent(col);
      const normalize = (d: number) => Math.floor(((d - min) / (max - min)) * 255);
      return col.map(normalize);
    });
    // Transpose the normalized matrix.
    const tNormalizedMatrix = range(shape[0])
      .map(i => range(shape[1]).map(j => normalizedMatrix[j][i]));
    // Flatten the transposed matrix.
    const normalizedFlatMatrix = tNormalizedMatrix.flat();
    // Need to wrap the NestedArray to mock the HTTPStore-based array
    // which returns promises.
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
