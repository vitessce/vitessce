import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, sampleEdgesAnndataSchema } from '@vitessce/schemas';
import type AnnDataSource from '../AnnDataSource.js';

/**
   * Loader for string arrays located in anndata.zarr stores.
   */
export default class SampleEdgesAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof sampleEdgesAnndataSchema>;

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
    const [obsIndex, sampleIds] = await Promise.all([
      this.dataSource.loadObsIndex(path),
      this.loadLabels(),
    ]);
    const sampleEdges = new Map(obsIndex.map((obsId, i) => ([obsId, sampleIds[i]])));
    return new LoaderResult(
      { sampleEdges },
      null,
    );
  }
}
