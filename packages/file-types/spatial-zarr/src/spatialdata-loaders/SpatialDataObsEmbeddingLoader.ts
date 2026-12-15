import { ObsEmbeddingAnndataLoader } from '@vitessce/zarr';
import type { z, obsEmbeddingSpatialdataSchema } from '@vitessce/schemas';
import type SpatialDataTableSource from '../SpatialDataTableSource.js';

/**
   * Loader for embedding arrays located in anndata.zarr stores.
   */
export default class SpatialDataObsEmbeddingLoader
  extends ObsEmbeddingAnndataLoader<SpatialDataTableSource> {
  declare options: z.infer<typeof obsEmbeddingSpatialdataSchema>;
}
