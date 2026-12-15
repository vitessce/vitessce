import { LoaderResult, AbstractTwoStepLoader, allocateDenseMatrix } from '@vitessce/abstract';
import type { z, obsFeatureColumnsAnndataSchema } from '@vitessce/schemas';
import type AnnDataSource from '../AnnDataSource.js';
import { basename } from '../utils.js';
import { bigInt64ToNumberArray, toNumericArray } from './utils.js';

type ObsFeatureColumnsData = {
  obsIndex: string[];
  featureIndex: string[];
  obsFeatureMatrix: { data: Float32Array };
};

/**
 * Loader for embedding arrays located in anndata.zarr stores.
 */
export default class ObsFeatureColumnsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsFeatureColumnsAnndataSchema>;

  obsFeatureColumns: ObsFeatureColumnsData | undefined;

  /**
   * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
   * @returns A promise for an array of columns.
   */
  async loadObsFeatureColumns(): Promise<ObsFeatureColumnsData> {
    if (!this.obsFeatureColumns) {
      const colPaths = this.options.obsFeatureColumns.map(({ path }) => path);
      const firstPath = colPaths[0];
      const obsIndex = await this.dataSource.loadObsIndex(firstPath);
      const featureIndex = colPaths.map(colPath => basename(colPath));
      const shape: [number, number] = [obsIndex.length, featureIndex.length];
      const out = allocateDenseMatrix({
        source: `the "obsFeatureColumns" of "${this.url?.split('?')[0]}"`,
        shape,
        allocate: () => new Float32Array(shape[0] * shape[1]),
      });

      const data = await Promise.all(
        colPaths.map(async (colPath) => {
          const { data: colData } = await this.dataSource.loadNumeric(colPath);
          return bigInt64ToNumberArray(toNumericArray(colData, colPath));
        }),
      );
      data.forEach((colData, featureI) => {
        for (let obsI = 0; obsI < shape[0]; obsI += 1) {
          out[obsI * shape[1] + featureI] = colData[obsI];
        }
      });
      this.obsFeatureColumns = { obsIndex, featureIndex, obsFeatureMatrix: { data: out } };
    }
    return this.obsFeatureColumns;
  }

  async load(): Promise<LoaderResult<ObsFeatureColumnsData>> {
    const { obsIndex, obsFeatureMatrix, featureIndex } = await this.loadObsFeatureColumns();
    return new LoaderResult(
      { obsIndex, obsFeatureMatrix, featureIndex },
      null,
    );
  }
}
