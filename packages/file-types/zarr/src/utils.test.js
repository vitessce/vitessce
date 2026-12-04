import { describe, it, expect } from 'vitest';
import { getDataFramePath, getNonRawDataFramePath } from './utils.js';

describe('getDataFramePath', () => {
  it('uses the root obs and var for non-raw elements', () => {
    expect(getDataFramePath('X', 'var')).toEqual('var');
    expect(getDataFramePath('obsm/X_umap', 'obs')).toEqual('obs');
    expect(getDataFramePath('layers/counts', 'var')).toEqual('var');
    expect(getDataFramePath(undefined, 'var')).toEqual('var');
  });

  it('uses raw/obs and raw/var for raw elements', () => {
    expect(getDataFramePath('raw/X', 'var')).toEqual('raw/var');
    expect(getDataFramePath('/raw/X', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/layers/counts', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/var/symbol', 'var')).toEqual('raw/var');
    expect(getDataFramePath('raw/X', 'obs')).toEqual('raw/obs');
    expect(getDataFramePath('raw/obs/_index', 'obs')).toEqual('raw/obs');
  });

  it('does not treat a layer named "raw" as part of raw', () => {
    expect(getDataFramePath('layers/raw', 'var')).toEqual('var');
    expect(getDataFramePath('layers/raw', 'obs')).toEqual('obs');
  });

  it('resolves paths relative to a nested AnnData object', () => {
    expect(getDataFramePath('mod/rna/raw/X', 'var', 'mod/rna/')).toEqual('mod/rna/raw/var');
    expect(getDataFramePath('mod/rna/X', 'var', 'mod/rna/')).toEqual('mod/rna/var');
    expect(getDataFramePath('tables/table/raw/X', 'obs', 'tables/table/')).toEqual('tables/table/raw/obs');
    expect(getDataFramePath('tables/table/raw/X', 'var', '/tables/table/')).toEqual('tables/table/raw/var');
  });
});

describe('getNonRawDataFramePath', () => {
  it('maps dataframes within raw to those of the parent AnnData object', () => {
    expect(getNonRawDataFramePath('raw/obs')).toEqual('obs');
    expect(getNonRawDataFramePath('raw/var')).toEqual('var');
    expect(getNonRawDataFramePath('/raw/var')).toEqual('/var');
    expect(getNonRawDataFramePath('mod/rna/raw/obs')).toEqual('mod/rna/obs');
    expect(getNonRawDataFramePath('tables/table/raw/var')).toEqual('tables/table/var');
  });

  it('returns null for dataframes not within raw', () => {
    expect(getNonRawDataFramePath('obs')).toBeNull();
    expect(getNonRawDataFramePath('mod/rna/var')).toBeNull();
    expect(getNonRawDataFramePath('notraw/var')).toBeNull();
  });
});
