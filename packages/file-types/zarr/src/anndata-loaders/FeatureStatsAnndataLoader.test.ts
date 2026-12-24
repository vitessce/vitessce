import { describe, it, expect } from 'vitest';
import type { Chunk, DataType } from 'zarrita';
import AnnDataSource from '../AnnDataSource.js';
import FeatureStatsAnndataLoader from './FeatureStatsAnndataLoader.js';

// A data source whose numeric columns contain one float32 value.
class SingleValueSource extends AnnDataSource {
  value = 0;

  async loadNumeric(): Promise<Chunk<DataType>> {
    return { data: Float32Array.of(this.value), shape: [1], stride: [1] };
  }
}

function createLoader(value: number) {
  const dataSource = new SingleValueSource({
    url: 'stats.adata.zarr',
    fileType: 'featureStats.anndata.zarr',
    store: { get: async () => undefined },
  });
  dataSource.value = value;
  return new FeatureStatsAnndataLoader(dataSource, {
    type: 'featureStats',
    fileType: 'featureStats.anndata.zarr',
    url: 'stats.adata.zarr',
    options: {
      metadataPath: 'uns/comparison_metadata',
      pValueColumn: 'pvals',
      pValueTransformation: 'minuslog10',
      foldChangeColumn: 'logfoldchanges',
      foldChangeTransformation: 'log2',
    },
  });
}

describe('FeatureStatsAnndataLoader', () => {
  it('keeps small p-values when inverting the minus log10 transformation', async () => {
    // 10^-50 is below the smallest float32 value, so it would round to zero.
    const significances = await createLoader(50).loadSignificances('uns/df');
    expect(significances[0]).toBe(10 ** -50);
  });
});
