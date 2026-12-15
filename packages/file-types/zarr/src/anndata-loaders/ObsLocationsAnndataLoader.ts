import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsLocationsAnndataLoader extends AbstractTwoStepLoader {
  dataSource: any;

  locations: any;

  options: { path: any; dims?: number[] | undefined; };

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadLocations(): Promise<unknown> {
    const { path, dims = [0, 1] } = this.options;
    if (this.locations) {
      return this.locations;
    }
    if (!this.locations) {
      this.locations = await this.dataSource.loadNumericForDims(path, dims);
      return this.locations;
    }
    this.locations = Promise.resolve(null);
    return this.locations;
  }

  async load() {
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
