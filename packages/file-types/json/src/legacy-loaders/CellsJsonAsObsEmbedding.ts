import { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import type { ObsEmbeddingData } from '@vitessce/types';
import { cellsSchema } from './schemas/cells.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

export default class CellsJsonAsObsEmbeddingLoader extends JsonLoader<typeof cellsSchema> {
  schema = cellsSchema;

  cachedResult: ObsEmbeddingData | null | undefined;

  loadFromCache(data: z.input<typeof cellsSchema>): ObsEmbeddingData | null {
    if (this.cachedResult !== undefined) {
      return this.cachedResult;
    }
    const embeddingType = String(this.coordinationValues?.embeddingType);
    const cellObjs = Object.values(data);
    const mappings = cellObjs.map(cellObj => cellObj.mappings?.[embeddingType]);
    if (cellObjs.length > 0 && !Array.isArray(mappings[0])) {
      // The cells file does not contain this embedding.
      this.cachedResult = null;
    } else {
      const obsIndex = Object.keys(data);
      const obsEmbeddingX = Float32Array.from(mappings, mapping => mapping?.[0] ?? NaN);
      const obsEmbeddingY = Float32Array.from(mappings, mapping => mapping?.[1] ?? NaN);
      const obsEmbedding = {
        data: [obsEmbeddingX, obsEmbeddingY],
        shape: [2, obsEmbeddingX.length],
      };
      this.cachedResult = { obsIndex, obsEmbedding };
    }
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsEmbeddingData | null>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(
      result,
      url,
    );
  }
}
