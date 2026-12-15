import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsLocationsAnndataSchema } from '@vitessce/schemas';
import type { MatrixResult, ObsLocationsData } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsLocationsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsLocationsAnndataSchema>;

  locations: MatrixResult | undefined;

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadLocations(): Promise<MatrixResult> {
    const { path, dims = [0, 1] } = this.options;
    if (!this.locations) {
      this.locations = await this.dataSource.loadNumericForDims(path, dims);
    }
    return this.locations;
  }

  async load(): Promise<LoaderResult<ObsLocationsData>> {
    const { path } = this.options;
    const [obsIndex, obsLocations] = await Promise.all([
      this.dataSource.loadObsIndex(path),
      this.loadLocations(),
    ]);
    return new LoaderResult(
      { obsIndex, obsLocations },
      null,
    );
  }
}
