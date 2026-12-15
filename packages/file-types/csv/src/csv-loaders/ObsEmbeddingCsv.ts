import type { z, obsEmbeddingCsvSchema } from '@vitessce/schemas';
import type { ObsEmbeddingData } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

export default class ObsEmbeddingCsvLoader extends CsvLoader<
  z.infer<typeof obsEmbeddingCsvSchema>, ObsEmbeddingData
> {
  loadFromCache(data: DSVRowArray): ObsEmbeddingData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsEmbedding: [xCol, yCol] } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsEmbeddingX = Float32Array.from(data, d => Number(d[xCol]));
    const obsEmbeddingY = Float32Array.from(data, d => Number(d[yCol]));
    const obsEmbedding = {
      data: [obsEmbeddingX, obsEmbeddingY],
      shape: [2, obsEmbeddingX.length],
    };
    this.cachedResult = { obsIndex, obsEmbedding };
    return this.cachedResult;
  }
}
