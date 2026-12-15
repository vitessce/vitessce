import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import { CoordinationLevel as CL } from '@vitessce/config';

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsPointsAnndataLoader extends AbstractTwoStepLoader {
  coordinationValues: any;

  dataSource: any;

  locations: any;

  options: { path: any; dims?: number[] | undefined; };

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadPoints(): Promise<unknown> {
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
