import { allocateDenseMatrix } from '@vitessce/abstract';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

type ObsFeatureMatrixCsvData = {
  obsIndex: string[];
  featureIndex: string[];
  obsFeatureMatrix: { data: Float32Array };
};

export default class ObsFeatureMatrixCsvLoader extends CsvLoader<
  unknown, ObsFeatureMatrixCsvData
> {
  loadFromCache(data: DSVRowArray): ObsFeatureMatrixCsvData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const obsIndex = data.map(d => String(d[data.columns[0]]));
    const featureIndex = [...data.columns];
    featureIndex.shift(); // Remove first element which is index colname.
    const shape = [obsIndex.length, featureIndex.length];
    const out = allocateDenseMatrix({
      source: `"${this.url?.split('?')[0]}"`,
      shape,
      allocate: () => new Float32Array(shape[0] * shape[1]),
    });
    data.forEach((row, obsI) => {
      const floatRow = featureIndex.map(
        featureId => parseFloat(row[featureId] ?? ''),
      );
      out.set(
        floatRow,
        obsI * shape[1],
      );
    });
    const obsFeatureMatrix = { data: out };
    this.cachedResult = { obsIndex, featureIndex, obsFeatureMatrix };
    return this.cachedResult;
  }
}
