import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';

import type { z, featureLabelsAnndataSchema } from '@vitessce/schemas';
import type { FeatureLabelsData } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class FeatureLabelsAnndataLoader<
  DataSourceType extends AnnDataSource = AnnDataSource,
> extends AbstractTwoStepLoader<DataSourceType> {
  declare options: z.infer<typeof featureLabelsAnndataSchema>;

  labels: Promise<string[]> | undefined;

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadLabels(): Promise<string[]> {
    const { path } = this.options;
    if (!this.labels) {
      // eslint-disable-next-line no-underscore-dangle
      this.labels = this.dataSource._loadColumn(path);
    }
    return this.labels;
  }

  async load(): Promise<LoaderResult<FeatureLabelsData>> {
    const { path } = this.options;
    const [featureIndex, featureLabels] = await Promise.all([
      // Pass in the obsEmbedding path,
      // to handle the MuData case where the obsIndex is located at
      // `mod/rna/index` rather than `index`.
      this.dataSource.loadVarIndex(path),
      this.loadLabels(),
    ]);
    return new LoaderResult(
      {
        featureIndex,
        featureLabels,
        featureLabelsMap: new Map(featureIndex.map((key, i) => ([key, featureLabels?.[i]]))),
      },
      null,
    );
  }
}
