import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsSpotsAnndataSchema } from '@vitessce/schemas';
import type { MatrixResult, ObsSpotsData } from '@vitessce/types';
import { CoordinationLevel as CL } from '@vitessce/config';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsSpotsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsSpotsAnndataSchema>;

  locations: MatrixResult | undefined;

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadSpots(): Promise<MatrixResult> {
    const { path, dims = [0, 1] } = this.options;
    if (!this.locations) {
      this.locations = await this.dataSource.loadNumericForDims(path, dims);
    }
    return this.locations;
  }

  async load(): Promise<LoaderResult<ObsSpotsData>> {
    const { path } = this.options;
    const coordinationValues = {
      spotLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'spot',
        // obsColorEncoding: 'spatialLayerColor',
        // spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 1.0,
        spatialSpotRadius: 10.0, // TODO: get this from adata.uns if possible.
        spatialSpotShape: null,
        // TODO: spatialSpotRadiusUnit: 'µm' or 'um'
        // after resolving https://github.com/vitessce/vitessce/issues/1760
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
        featureAggregationStrategy: null,
      }),
    };
    const [obsIndex, obsSpots] = await Promise.all([
      this.dataSource.loadObsIndex(path),
      this.loadSpots(),
    ]);
    return new LoaderResult(
      { obsIndex, obsSpots },
      null,
      coordinationValues,
    );
  }
}
