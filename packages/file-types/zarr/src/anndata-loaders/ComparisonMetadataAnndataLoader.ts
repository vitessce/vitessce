import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { ComparisonMetadata } from '@vitessce/types';
import { loadComparisonMetadata } from './comparative-utils.js';

/** @import AnnDataSource from '../AnnDataSource.js' */

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class ComparisonMetadataAnndataLoader<DataSourceType extends AnnDataSource> extends AbstractTwoStepLoader<DataSourceType> {
  async load(): Promise<LoaderResult<ComparisonMetadata>> {
    const { path } = /** @type */ (this.options);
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
