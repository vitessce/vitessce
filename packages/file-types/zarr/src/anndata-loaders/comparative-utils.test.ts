/* eslint-disable no-underscore-dangle */
import { describe, it, expect } from 'vitest';
import AnnDataSource from '../AnnDataSource.js';
import { isEqualPathPair, loadComparisonMetadata } from './comparative-utils.js';

const pair = [['Disease', 'CKD'], ['Disease', 'Healthy']];

describe('isEqualPathPair', () => {
  it('matches pairs in either order', () => {
    expect(isEqualPathPair(pair, [['Disease', 'CKD'], ['Disease', 'Healthy']])).toBe(true);
    expect(isEqualPathPair(pair, [['Disease', 'Healthy'], ['Disease', 'CKD']])).toBe(true);
    expect(isEqualPathPair(pair, [['Disease', 'CKD'], ['Disease', 'AKI']])).toBe(false);
  });

  it('returns false when the second pair is missing', () => {
    expect(isEqualPathPair(pair, undefined)).toBe(false);
    expect(isEqualPathPair(pair, null)).toBe(false);
  });
});

// A data source whose string elements contain the given JSON.
class JsonStringSource extends AnnDataSource {
  json: unknown = null;

  async _loadString(): Promise<string> {
    return JSON.stringify(this.json);
  }
}

function createSource(json: unknown) {
  const dataSource = new JsonStringSource({
    url: 'comparisons.adata.zarr',
    fileType: 'comparisonMetadata.anndata.zarr',
    store: { get: async () => undefined },
  });
  dataSource.json = json;
  return dataSource;
}

describe('loadComparisonMetadata', () => {
  const result = {
    path: 'uns/__all__.samples',
    coordination_values: { obsType: 'sample' },
    analysis_type: 'samples',
    analysis_params: null,
  };

  it('accepts null values, as written from Python', async () => {
    const metadata = await loadComparisonMetadata(createSource({
      schema_version: '0.0.2',
      comparisons: { __all__: { results: [result] } },
    }), 'uns/comparison_metadata');
    expect(metadata.comparisons.__all__.results[0].analysis_params).toBe(null);
  });

  it('rejects metadata without results', async () => {
    await expect(loadComparisonMetadata(createSource({
      schema_version: '0.0.2',
      comparisons: { __all__: {} },
    }), 'uns/comparison_metadata')).rejects.toThrow(/Invalid comparison_metadata/);
  });

  it('rejects unsupported schema versions', async () => {
    await expect(loadComparisonMetadata(createSource({
      schema_version: '0.0.3',
      comparisons: {},
    }), 'uns/comparison_metadata')).rejects.toThrow(/Unsupported comparison_metadata schema version/);
  });
});
