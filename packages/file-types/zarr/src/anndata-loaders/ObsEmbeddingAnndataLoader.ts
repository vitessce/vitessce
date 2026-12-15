import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsEmbeddingAnndataSchema } from '@vitessce/schemas';
import type { ObsEmbeddingData, MatrixResult } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsEmbeddingAnndataLoader<
  DataSourceType extends AnnDataSource = AnnDataSource,
> extends AbstractTwoStepLoader<DataSourceType> {
  declare options: z.infer<typeof obsEmbeddingAnndataSchema>;

  embedding: MatrixResult | undefined;

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadEmbedding(): Promise<MatrixResult> {
    const { path, dims = [0, 1] } = this.options;
    if (!this.embedding) {
      this.embedding = await this.dataSource.loadNumericForDims(path, dims);
    }
    return this.embedding;
  }

  async load(): Promise<LoaderResult<ObsEmbeddingData>> {
    const { path } = this.options;
    const [obsIndex, obsEmbedding] = await Promise.all([
      // Pass in the obsEmbedding path,
      // to handle the MuData case where the obsIndex is located at
      // `mod/rna/index` rather than `index`.
      this.dataSource.loadObsIndex(path),
      this.loadEmbedding(),
    ]);
    return new LoaderResult(
      { obsIndex, obsEmbedding },
      null,
    );
  }
}
