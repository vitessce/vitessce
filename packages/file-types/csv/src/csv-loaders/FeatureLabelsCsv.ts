import type { z, featureLabelsCsvSchema } from '@vitessce/schemas';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

type FeatureLabelsCsvData = { featureIndex: string[]; featureLabels: string[] };

export default class FeatureLabelsCsvLoader extends CsvLoader<
  z.infer<typeof featureLabelsCsvSchema>, FeatureLabelsCsvData
> {
  loadFromCache(data: DSVRowArray): FeatureLabelsCsvData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { featureIndex: indexCol, featureLabels: labelCol } = this.options;
    const featureIndex = data.map(d => String(d[indexCol]));
    const featureLabels = data.map(d => String(d[labelCol]));
    this.cachedResult = { featureIndex, featureLabels };
    return this.cachedResult;
  }
}
