import type { z, obsLabelsCsvSchema } from '@vitessce/schemas';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

type ObsLabelsCsvData = { obsIndex: string[]; obsLabels: string[] };

export default class ObsLabelsCsvLoader extends CsvLoader<
  z.infer<typeof obsLabelsCsvSchema>, ObsLabelsCsvData
> {
  loadFromCache(data: DSVRowArray): ObsLabelsCsvData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsLabels: labelCol } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsLabels = data.map(d => String(d[labelCol]));
    this.cachedResult = { obsIndex, obsLabels };
    return this.cachedResult;
  }
}
