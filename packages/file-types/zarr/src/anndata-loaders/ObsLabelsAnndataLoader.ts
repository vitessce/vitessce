import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsLabelsAnndataSchema } from '@vitessce/schemas';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class ObsLabelsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsLabelsAnndataSchema>;

  labels: string[] | undefined;

  /**
   * Class method for loading observation string labels.
   * @returns A promise for the array.
   */
  async loadLabels(): Promise<string[]> {
    const { path } = this.options;
    if (!this.labels) {
      // eslint-disable-next-line no-underscore-dangle
      this.labels = await this.dataSource._loadColumn(path);
    }
    return this.labels;
  }

  async load() {
    const { path } = this.options;
    const [obsIndex, obsLabels] = await Promise.all([
      this.dataSource.loadObsIndex(path),
      this.loadLabels(),
    ]);
    return new LoaderResult(
      { obsIndex, obsLabels },
      null,
    );
  }
}
