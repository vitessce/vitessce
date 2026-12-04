import { describe, it, expect } from 'vitest';
import { getDataFramePath } from './utils.js';

describe('getDataFramePath', () => {
  it('uses the root obs and var for non-raw elements', () => {
    expect(getDataFramePath('X', 'var')).toEqual('var');
    expect(getDataFramePath('obsm/X_umap', 'obs')).toEqual('obs');
    expect(getDataFramePath('layers/counts', 'var')).toEqual('var');
    expect(getDataFramePath(undefined, 'var')).toEqual('var');
  });

  it('uses raw/var but the root obs for raw elements', () => {
    expect(getDataFramePath('raw/X', 'var')).toEqual('raw/var');
    expect(getDataFramePath('/raw/X', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/layers/counts', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/var/symbol', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/X', 'obs')).toEqual('obs');
  });

  it('does not treat a layer named "raw" as part of raw', () => {
    expect(getDataFramePath('layers/raw', 'var')).toEqual('var');
  });

  it('resolves paths relative to a nested AnnData object', () => {
    expect(getDataFramePath('mod/rna/raw/X', 'var', 'mod/rna/')).toEqual('mod/rna/raw/var');
    expect(getDataFramePath('mod/rna/X', 'var', 'mod/rna/')).toEqual('mod/rna/var');
    expect(getDataFramePath('tables/table/raw/X', 'obs', 'tables/table/')).toEqual('tables/table/obs');
    expect(getDataFramePath('tables/table/raw/X', 'var', '/tables/table/')).toEqual('tables/table/raw/var');
  });
});
