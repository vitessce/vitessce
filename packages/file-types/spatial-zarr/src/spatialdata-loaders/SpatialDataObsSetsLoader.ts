import { ObsSetsAnndataLoader } from '@vitessce/zarr';
import type { z, obsSetsSpatialdataSchema } from '@vitessce/schemas';
import type { LoaderParams } from '@vitessce/types';
import type SpatialDataTableSource from '../SpatialDataTableSource.js';

/**
   * Loader for embedding arrays located in anndata.zarr stores.
   */
export default class SpatialDataObsSetsLoader extends ObsSetsAnndataLoader<SpatialDataTableSource> {
  declare options: z.infer<typeof obsSetsSpatialdataSchema>;

  constructor(dataSource: SpatialDataTableSource, params: LoaderParams) {
    super(dataSource, params);
    this.region = this.options.region;
    this.tablePath = this.options.tablePath;
  }
}
