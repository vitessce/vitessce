import { describe, expect, it } from 'vitest';
import { featureStatsAnndataSchema } from './file-def-options.js';

describe('file definition options', () => {
  it('keeps the analysisType of featureStats.anndata.zarr', () => {
    const options = featureStatsAnndataSchema.parse({
      metadataPath: 'uns/comparison_metadata',
      pValueColumn: 'pvals_adj',
      foldChangeColumn: 'logfoldchanges',
      analysisType: 'rank_genes_groups',
    });
    expect(options.analysisType).toEqual('rank_genes_groups');
  });
});
