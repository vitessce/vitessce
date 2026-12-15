import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';

/**
   * Loader for string arrays located in anndata.zarr stores.
   */
export default class SampleEdgesAnndataLoader extends AbstractTwoStepLoader {
  dataSource: any;

  labels: any;

  options: { path: any; };

  /**
     * Class method for loading observation string labels.
     * @returns A promise for the array.
     */
  async loadLabels(): Promise<unknown> {
    const { path } = this.options;
    if (this.labels) {
      return this.labels;
    }
    if (!this.labels) {
      // eslint-disable-next-line no-underscore-dangle
      this.labels = await this.dataSource._loadColumn(path);
      return this.labels;
    }
    this.labels = Promise.resolve(null);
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
