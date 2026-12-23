import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsPointsAnndataSchema } from '@vitessce/schemas';
import type { MatrixResult, ObsPointsData } from '@vitessce/types';
import { CoordinationLevel as CL } from '@vitessce/config';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsPointsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsPointsAnndataSchema>;

  locations: MatrixResult | undefined;

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadPoints(): Promise<MatrixResult> {
    const { path, dims = [0, 1] } = this.options;
    if (!this.locations) {
      this.locations = await this.dataSource.loadNumericForDims(path, dims);
    }
    return this.locations;
  }

  async load(): Promise<LoaderResult<ObsPointsData>> {
    const { path } = this.options;
    const coordinationValues = {
      pointLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'point',
        // obsColorEncoding: 'spatialLayerColor',
        // spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 1.0,
        // TODO: support a point radius?
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
        // obsLabelsType: null,
      }),
    };
    const [obsIndex, obsPoints] = await Promise.all([
      this.dataSource.loadObsIndex(path),
      this.loadPoints(),
    ]);
    return new LoaderResult(
      { obsIndex, obsPoints, obsPointsTilingType: 'full' },
      null,
      coordinationValues,
    );
  }
}
