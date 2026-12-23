import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import type { DSVRowArray } from 'd3-dsv';
import type CsvSource from '../CsvSource.js';

/**
 * A loader of one data type from a CSV file.
 * Subclasses convert the parsed rows in loadFromCache.
 */
export default abstract class CsvLoader<Options, Data> extends AbstractTwoStepLoader<CsvSource> {
  /** The options of the file definition, validated by the file type's schema. */
  declare options: Options;

  cachedResult: Data | undefined;

  abstract loadFromCache(data: DSVRowArray): Data;

  async getSourceData(): Promise<LoaderResult<DSVRowArray>> {
    return new LoaderResult(await this.dataSource.loadCsv(), this.url);
  }

  async load(): Promise<LoaderResult<Data>> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    return new LoaderResult(
      result,
      url,
    );
  }
}
