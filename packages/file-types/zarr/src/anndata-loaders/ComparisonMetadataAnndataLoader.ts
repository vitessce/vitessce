import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, comparisonMetadataAnndataSchema } from '@vitessce/schemas';
import type { ComparisonMetadata } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';
import { loadComparisonMetadata } from './comparative-utils.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class ComparisonMetadataAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof comparisonMetadataAnndataSchema>;

  async load(): Promise<LoaderResult<ComparisonMetadata>> {
    const { path } = this.options;
    const metadata = await loadComparisonMetadata(this.dataSource, path);
    return new LoaderResult(
      {
        // Should a more complex class be wrapping this
        // JSON object to help with downstream querying?
        comparisonMetadata: metadata,
      },
      null,
    );
  }
}
