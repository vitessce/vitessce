import { ObsEmbeddingAnndataLoader } from '@vitessce/zarr';

/**
   * Loader for embedding arrays located in anndata.zarr stores.
   */
export default class SpatialDataObsEmbeddingLoader extends ObsEmbeddingAnndataLoader {
  tablePath: any;

  options: any;

  region: any;

  constructor(dataSource, params) {
    super(dataSource, params);
    this.region = this.options.region;
    this.tablePath = this.options.tablePath;
  }
}
