/* eslint-disable camelcase, no-underscore-dangle */
import { assert, describe, it, expect } from 'vitest';
import { root as zarrRoot, create as zarrCreate, set as zarrSet } from 'zarrita';
import type { AsyncReadable, Location } from 'zarrita';
import { createStoreFromMapContents } from '@vitessce/zarr-utils';
import AnnDataSource from './AnnDataSource.js';
import MuDataSource from './MuDataSource.js';
import ObsFeatureMatrixAnndataLoader from './anndata-loaders/ObsFeatureMatrixAnndataLoader.js';
import anndata_0_7_DenseFixture from './json-fixtures/anndata-0.7/anndata-dense.json';
import anndata_0_8_DenseFixture from './json-fixtures/anndata-0.8/anndata-dense.json';
import anndata_0_9_DenseFixture from './json-fixtures/anndata-0.9/anndata-dense.json';
import anndata_0_10_DenseFixture from './json-fixtures/anndata-0.10/anndata-dense.json';
import anndata_0_11_DenseFixture from './json-fixtures/anndata-0.11/anndata-dense.json';
import anndata_0_12_DenseFixture from './json-fixtures/anndata-0.12/anndata-dense.json';

type MapStore = Map<string, Uint8Array>;

// zarrita's Map store is synchronous, and data sources take an async store.
function toAsyncStore(map: MapStore, calls: string[] = []): AsyncReadable {
  return {
    get: async (key) => {
      calls.push(key);
      return map.get(key);
    },
  };
}

describe('sources/AnnDataSource', () => {
  Object.entries({ 0.7: anndata_0_7_DenseFixture, 0.8: anndata_0_8_DenseFixture, 0.9: anndata_0_9_DenseFixture, '0.10': anndata_0_10_DenseFixture, 0.11: anndata_0_11_DenseFixture, 0.12: anndata_0_12_DenseFixture }).forEach(([version, fixture]) => {
    describe(`AnnData v${version}`, () => {
      it('getJson returns json', async () => {
        const dataSource = new AnnDataSource({
          url: `@fixtures/zarr/anndata-${version}/anndata-dense.zarr`,
          fileType: 'anndata.zarr',
          store: createStoreFromMapContents(fixture),
        });
        const zAttrs = await dataSource.getJson('obs/.zattrs');
        expect(Object.keys(zAttrs).sort()).toEqual([
          '_index',
          'column-order',
          'encoding-type',
          'encoding-version',
        ].sort());
      });

      it('loadObsColumns returns ids for location in store', async () => {
        const dataSource = new AnnDataSource({
          url: `@fixtures/zarr/anndata-${version}/anndata-dense.zarr`,
          fileType: 'anndata.zarr',
          store: createStoreFromMapContents(fixture),
        });
        const ids = await dataSource.loadObsColumns(['obs/leiden']);
        expect(ids).toEqual([['1', '1', '2']]);
      });

      it('loadObsIndex returns names', async () => {
        const dataSource = new AnnDataSource({
          url: `@fixtures/zarr/anndata-${version}/anndata-dense.zarr`,
          fileType: 'anndata.zarr',
          store: createStoreFromMapContents(fixture),
        });
        const names = await dataSource.loadObsIndex();
        expect(names).toEqual(['CTG', 'GCA', 'ACG']);
      });
    });
  });
});

describe('AnnDataSource.loadNumericForDims', () => {
  // Wrap the fixture store so that every chunk read is counted.
  function createCountingStore(fixture: string[][]) {
    const inner = createStoreFromMapContents(fixture);
    const calls: string[] = [];
    const store: AsyncReadable = {
      get: (key, opts) => {
        calls.push(key);
        return inner.get(key, opts);
      },
    };
    return { calls, store };
  }

  it('reads each chunk once for contiguous dims', async () => {
    const { store, calls } = createCountingStore(anndata_0_12_DenseFixture);
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.12/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store,
    });
    const result = await dataSource.loadNumericForDims('obsm/X_umap', [0, 1]);
    expect(result.shape).toEqual([2, 3]);
    expect(Array.from(result.data[0])).toEqual([-1, 0, 1]);
    expect(Array.from(result.data[1])).toEqual([-1, 0, 1]);
    // Both dims live in the single chunk 0.0; the contiguous-slice path
    // must read it exactly once rather than once per dim.
    const chunkReads = calls.filter(key => /X_umap\/(c\/0\/0|0\.0)$/.test(key));
    expect(chunkReads.length).toEqual(1);
  });

  it('returns the same data for non-contiguous dims via the per-dim path', async () => {
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.12/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store: createStoreFromMapContents(anndata_0_12_DenseFixture),
    });
    // Both umap columns, requested in descending order: still a contiguous run.
    const descending = await dataSource.loadNumericForDims('obsm/X_umap', [1, 0]);
    expect(Array.from(descending.data[0])).toEqual([-1, 0, 1]);
    expect(Array.from(descending.data[1])).toEqual([-1, 0, 1]);
    // A single dim exercises the per-dim path (max - min + 1 === 1 === length,
    // so it takes the slice path; a duplicated dim forces per-dim).
    const duplicated = await dataSource.loadNumericForDims('obsm/X_umap', [1, 1]);
    expect(Array.from(duplicated.data[0])).toEqual([-1, 0, 1]);
    expect(Array.from(duplicated.data[1])).toEqual([-1, 0, 1]);
  });
});

describe('AnnDataSource.loadObsColumnCodes', () => {
  Object.entries({ 0.7: anndata_0_7_DenseFixture, 0.8: anndata_0_8_DenseFixture, 0.9: anndata_0_9_DenseFixture, '0.10': anndata_0_10_DenseFixture, 0.11: anndata_0_11_DenseFixture, 0.12: anndata_0_12_DenseFixture }).forEach(([version, fixture]) => {
    it(`decodes to the same strings as loadObsColumns for AnnData v${version}`, async () => {
      const dataSource = new AnnDataSource({
        url: `@fixtures/zarr/anndata-${version}/anndata-dense.zarr`,
        fileType: 'anndata.zarr',
        store: createStoreFromMapContents(fixture),
      });
      const result = await dataSource.loadObsColumnCodes('obs/leiden');
      assert(result);
      const { codes, categories } = result;
      const decoded = Array.from(codes).map(code => categories[code]);
      const [expected] = await dataSource.loadObsColumns(['obs/leiden']);
      expect(decoded).toEqual(expected);
    });
  });

  it('returns null for a non-categorical column', async () => {
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.8/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store: createStoreFromMapContents(anndata_0_8_DenseFixture),
    });
    expect(await dataSource.loadObsColumnCodes('obs/_index')).toEqual(null);
  });

  it('caches the promise per column path', async () => {
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.8/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store: createStoreFromMapContents(anndata_0_8_DenseFixture),
    });
    const first = dataSource.loadObsColumnCodes('obs/leiden');
    const second = dataSource.loadObsColumnCodes('obs/leiden');
    expect(first).toBe(second);
    expect((await first)?.codes).toBe((await second)?.codes);
  });
});

describe('AnnDataSource metadata caching', () => {
  // Wrap the fixture store so that every read is counted.
  function createCountingStore(fixture: string[][]) {
    const inner = createStoreFromMapContents(fixture);
    const calls: string[] = [];
    const store: AsyncReadable = {
      get: (key, opts) => {
        calls.push(key);
        return inner.get(key, opts);
      },
    };
    return { calls, store };
  }
  const isMetadataKey = (key: string) => /\.z(attrs|array|group)$/.test(key);

  it('reads each metadata document at most once per data source', async () => {
    const { store, calls } = createCountingStore(anndata_0_11_DenseFixture);
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.11/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store,
    });
    // Loading a categorical column both reads attributes and opens arrays on
    // the same nodes; through the per-path node cache each metadata document
    // is still requested only once.
    const column = await dataSource._loadColumn('obs/leiden');
    expect(column).toEqual(['1', '1', '2']);
    const metaAfterFirst = calls.filter(isMetadataKey);
    expect(new Set(metaAfterFirst).size).toEqual(metaAfterFirst.length);
    // Repeating the load, and re-reading attributes directly, adds no reads.
    await dataSource._loadColumn('obs/leiden');
    await dataSource.getJson('obs/leiden/.zattrs');
    expect(calls.filter(isMetadataKey).length).toEqual(metaAfterFirst.length);
  });

  it('does not cache a failed open, so a retry reaches the store again', async () => {
    const { store, calls } = createCountingStore(anndata_0_11_DenseFixture);
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/anndata-0.11/anndata-dense.zarr',
      fileType: 'anndata.zarr',
      store,
    });
    await expect(dataSource.getJson('obs/missing/.zattrs')).rejects.toThrow();
    const probesAfterFirst = calls.filter(key => key.includes('missing')).length;
    expect(probesAfterFirst).toBeGreaterThan(0);
    await expect(dataSource.getJson('obs/missing/.zattrs')).rejects.toThrow();
    expect(calls.filter(key => key.includes('missing')).length)
      .toBeGreaterThan(probesAfterFirst);
  });
});

describe('AnnDataSource.loadNumericForDims chunk-layout routing', () => {
  it('reads each chunk once and skips unrequested columns on a column-chunked array', async () => {
    const overlay: MapStore = new Map();
    const root = zarrRoot(overlay);
    const numRows = 6;
    const values = Float32Array.from({ length: numRows * 3 }, (_, i) => i);
    const arr = await zarrCreate(root.resolve('obsm/X_test'), {
      shape: [numRows, 3],
      // One column per chunk, three row-chunks per column: the layout where
      // the contiguous-slice route only adds 2D assembly overhead.
      chunkShape: [2, 1],
      dtype: 'float32',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: 0,
    });
    await zarrSet(arr, [null, null], {
      data: values, shape: [numRows, 3], stride: [3, 1],
    });
    const calls: string[] = [];
    const store = toAsyncStore(overlay, calls);
    const dataSource = new AnnDataSource({
      url: '@fixtures/zarr/generated/column-chunked.zarr',
      fileType: 'anndata.zarr',
      store,
    });
    const result = await dataSource.loadNumericForDims('obsm/X_test', [0, 1]);
    expect(result.shape).toEqual([2, numRows]);
    expect(Array.from(result.data[0])).toEqual([0, 3, 6, 9, 12, 15]);
    expect(Array.from(result.data[1])).toEqual([1, 4, 7, 10, 13, 16]);
    const chunkCalls = calls.filter(key => key.includes('/c/'));
    // Every requested chunk exactly once, and column 2 never touched.
    expect(new Set(chunkCalls).size).toEqual(chunkCalls.length);
    expect(chunkCalls.length).toEqual(6);
    expect(chunkCalls.filter(key => key.endsWith('/2')).length).toEqual(0);
  });
});

describe('AnnDataSource.loadNumericForDims with int64 values', () => {
  async function createInt64Source(chunkShape: number[]) {
    const store: MapStore = new Map();
    const root = zarrRoot(store);
    const arr = await zarrCreate(root.resolve('obsm/spatial'), {
      shape: [3, 2],
      chunkShape,
      dtype: 'int64',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: BigInt(0),
    });
    // Values above 2^31 would wrap if they were downcast to int32.
    await zarrSet(arr, [null, null], {
      data: BigInt64Array.from([1, 2, 3, 4, 2 ** 33, 6], BigInt),
      shape: [3, 2],
      stride: [2, 1],
    });
    return new AnnDataSource({
      url: '@fixtures/zarr/generated/int64.zarr',
      fileType: 'anndata.zarr',
      store: toAsyncStore(store),
    });
  }

  it('returns plain numbers from the sliced and per-dim reads', async () => {
    // A single chunk takes the sliced read; one column per chunk takes per-dim reads.
    await Promise.all([[3, 2], [3, 1]].map(async (chunkShape) => {
      const dataSource = await createInt64Source(chunkShape);
      const { data } = await dataSource.loadNumericForDims('obsm/spatial', [0, 1]);
      expect(data.map(col => Array.from(col))).toEqual([[1, 3, 2 ** 33], [2, 4, 6]]);
    }));
  });
});

describe('AnnDataSource nullable columns', () => {
  // AnnData stores a placeholder in `values` (0, false or '') where `mask` is true.
  async function createNullableSource() {
    const store: MapStore = new Map();
    const root = zarrRoot(store);
    const shape = [3];
    const createColumn = async (name: string, encodingType: string) => {
      await zarrCreate(root.resolve(`obs/${name}`), {
        attributes: { 'encoding-type': encodingType, 'encoding-version': '0.1.0' },
      });
      const mask = await zarrCreate(root.resolve(`obs/${name}/mask`), {
        shape, chunkShape: shape, dtype: 'bool', codecs: [{ name: 'bytes', configuration: {} }], fillValue: false,
      });
      await zarrSet(mask, [1], true);
    };

    await createColumn('n_genes', 'nullable-integer');
    const integers = await zarrCreate(root.resolve('obs/n_genes/values'), {
      shape,
      chunkShape: shape,
      dtype: 'int64',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: BigInt(0),
    });
    await zarrSet(integers, null, {
      data: BigInt64Array.from([3, 0, 1], BigInt), shape, stride: [1],
    });

    await createColumn('is_doublet', 'nullable-boolean');
    const booleans = await zarrCreate(root.resolve('obs/is_doublet/values'), {
      shape, chunkShape: shape, dtype: 'bool', codecs: [{ name: 'bytes', configuration: {} }], fillValue: false,
    });
    await zarrSet(booleans, [0], true);

    await createColumn('cell_type', 'nullable-string-array');
    await zarrCreate(root.resolve('obs/cell_type/values'), {
      shape, chunkShape: shape, dtype: 'string', codecs: [{ name: 'vlen-utf8', configuration: {} }], fillValue: '',
    });
    // Zarrita cannot encode vlen-utf8, so write the chunk for ['B', '', 'T'] directly:
    // the number of strings, then the byte length and bytes of each.
    store.set('/obs/cell_type/values/c/0', Uint8Array.from([
      3, 0, 0, 0, 1, 0, 0, 0, 66, 0, 0, 0, 0, 1, 0, 0, 0, 84,
    ]));

    return new AnnDataSource({
      url: '@fixtures/zarr/generated/nullable.zarr',
      fileType: 'anndata.zarr',
      store: toAsyncStore(store),
    });
  }

  Object.entries({
    n_genes: ['3', null, '1'],
    is_doublet: ['true', null, 'false'],
    cell_type: ['B', null, 'T'],
  }).forEach(([name, expected]) => {
    it(`loads masked values of ${name} as null`, async () => {
      const dataSource = await createNullableSource();
      expect(await dataSource.loadObsColumns([`obs/${name}`])).toEqual([expected]);
    });
  });

  it('loads masked integers as NaN in loadNumeric', async () => {
    const dataSource = await createNullableSource();
    const { data } = await dataSource.loadNumeric('obs/n_genes');
    expect(data).toEqual(Float64Array.from([3, NaN, 1]));
  });
});

describe('AnnDataSource obs/var resolution for raw elements', () => {
  // Write an integer-valued dataframe index, which _loadColumn stringifies.
  async function createDataFrame(root: Location<MapStore>, dfPath: string, indexValues: number[]) {
    await zarrCreate(root.resolve(dfPath), { attributes: { _index: '_index' } });
    const arr = await zarrCreate(root.resolve(`${dfPath}/_index`), {
      shape: [indexValues.length],
      chunkShape: [indexValues.length],
      dtype: 'int32',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: 0,
    });
    await zarrSet(arr, null, {
      data: Int32Array.from(indexValues), shape: [indexValues.length], stride: [1],
    });
  }

  async function createMatrix(root: Location<MapStore>, matrixPath: string, shape: number[]) {
    await zarrCreate(root.resolve(matrixPath), {
      shape,
      chunkShape: shape,
      dtype: 'float32',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: 0,
    });
  }

  // A sparse matrix is a group, whose shape is stored in its attributes.
  async function createSparseMatrix(root: Location<MapStore>, matrixPath: string, shape: number[]) {
    await zarrCreate(root.resolve(matrixPath), {
      attributes: { 'encoding-type': 'csr_matrix', 'encoding-version': '0.1.0', shape },
    });
  }

  /**
   * Create an AnnData-like store with 3 obs and 2 var,
   * and a raw/X matrix with `numRawObs` (default 3) obs and `numRawVars` var.
   * Optionally, add raw/obs and raw/var dataframes,
   * and layers to the root and to raw,
   * as `{ name: shape }` objects, with dense or sparse encodings.
   */
  async function createStore({
    prefix = '', numRawObs = 3, numRawVars, hasRawObs = false, hasRawVar = false,
    layers = {}, rawLayers = {}, isSparse = false,
  }: {
    prefix?: string;
    numRawObs?: number;
    numRawVars: number;
    hasRawObs?: boolean;
    hasRawVar?: boolean;
    layers?: Record<string, number[]>; rawLayers?: Record<string, number[]>; isSparse?: boolean;
  }): Promise<AsyncReadable> {
    const store: MapStore = new Map();
    const root = zarrRoot(store);
    await zarrCreate(root);
    if (prefix) {
      await zarrCreate(root.resolve(prefix.split('/')[0]));
      await zarrCreate(root.resolve(prefix));
    }
    const p = prefix ? `${prefix}/` : '';
    await createDataFrame(root, `${p}obs`, [10, 11, 12]);
    await createDataFrame(root, `${p}var`, [20, 21]);
    await createMatrix(root, `${p}X`, [3, 2]);
    await zarrCreate(root.resolve(`${p}raw`));
    await createMatrix(root, `${p}raw/X`, [numRawObs, numRawVars]);
    if (hasRawObs) {
      await createDataFrame(root, `${p}raw/obs`, Array.from({ length: numRawObs }, (_, i) => 40 + i));
    }
    if (hasRawVar) {
      await createDataFrame(root, `${p}raw/var`, Array.from({ length: numRawVars }, (_, i) => 30 + i));
    }
    const createLayer = isSparse ? createSparseMatrix : createMatrix;
    if (Object.keys(layers).length > 0) {
      await zarrCreate(root.resolve(`${p}layers`));
    }
    await Promise.all(Object.entries(layers).map(
      ([name, shape]) => createLayer(root, `${p}layers/${name}`, shape),
    ));
    if (Object.keys(rawLayers).length > 0) {
      await zarrCreate(root.resolve(`${p}raw/layers`));
    }
    await Promise.all(Object.entries(rawLayers).map(
      ([name, shape]) => createLayer(root, `${p}raw/layers/${name}`, shape),
    ));
    return toAsyncStore(store);
  }

  const url = '@fixtures/zarr/generated/raw.zarr';
  const createLoader = (dataSource: AnnDataSource, path: string) => {
    const config = {
      url, type: 'obsFeatureMatrix', fileType: 'obsFeatureMatrix.anndata.zarr', options: { path },
    };
    return new ObsFeatureMatrixAnndataLoader(dataSource, config);
  };

  it('uses raw/var for raw/X when raw/var exists', async () => {
    const store = await createStore({ numRawVars: 4, hasRawVar: true });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    expect(await dataSource.loadVarIndex('raw/X')).toEqual(['30', '31', '32', '33']);
    expect(await dataSource.loadVarIndex('X')).toEqual(['20', '21']);
    expect(await dataSource.loadVarIndex('raw/var/_index')).toEqual(['30', '31', '32', '33']);
    // AnnData stores no raw/obs, so raw falls back to the root obs.
    expect(await dataSource.loadObsIndex('raw/X')).toEqual(['10', '11', '12']);
  });

  it('uses raw/obs for raw/X when raw/obs exists', async () => {
    const store = await createStore({
      numRawObs: 2, numRawVars: 4, hasRawObs: true, hasRawVar: true,
    });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    expect(await dataSource.loadObsIndex('raw/X')).toEqual(['40', '41']);
    expect(await dataSource.loadObsIndex('X')).toEqual(['10', '11', '12']);
    expect(await dataSource.loadObsIndex('raw/obs/_index')).toEqual(['40', '41']);
    const { data } = await createLoader(dataSource, 'raw/X').loadAttrs();
    expect(data).toEqual({ rows: ['40', '41'], cols: ['30', '31', '32', '33'] });
  });

  it('throws when raw/obs is missing and the root obs length does not match', async () => {
    const store = await createStore({ numRawObs: 2, numRawVars: 4, hasRawVar: true });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    await expect(createLoader(dataSource, 'raw/X').loadAttrs())
      .rejects.toThrow(/number of observations \(3\) does not match the number of rows \(2\) of the matrix at "raw\/X"/);
    await expect(createLoader(dataSource, 'raw/X').load())
      .rejects.toThrow(/number of rows \(2\)/);
  });

  it('shares the root obs index between raw and non-raw elements', async () => {
    const store = await createStore({ numRawVars: 4, hasRawVar: true });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    const rawObsIndex = await dataSource.loadObsIndex('raw/X');
    const obsIndex = await dataSource.loadObsIndex('obsm/X_umap');
    expect(rawObsIndex).toBe(obsIndex);
  });

  it('falls back to the root var when raw/var is missing', async () => {
    const store = await createStore({ numRawVars: 2, hasRawVar: false });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    expect(await dataSource.loadVarIndex('raw/X')).toEqual(['20', '21']);
    const { data } = await createLoader(dataSource, 'raw/X').loadAttrs();
    expect(data).toEqual({ rows: ['10', '11', '12'], cols: ['20', '21'] });
  });

  it('throws when raw/var is missing and the root var length does not match', async () => {
    const store = await createStore({ numRawVars: 4, hasRawVar: false });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    await expect(createLoader(dataSource, 'raw/X').loadAttrs())
      .rejects.toThrow(/number of features \(2\) does not match the number of columns \(4\) of the matrix at "raw\/X"/);
  });

  it('uses raw/var for var aliases of raw/X', async () => {
    const store = await createStore({ numRawVars: 2, hasRawVar: true });
    const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
    expect(await dataSource.loadVarAlias('var/_index', 'raw/X')).toEqual(['20 (30)', '21 (31)']);
    expect(await dataSource.loadVarAlias('var/_index', 'X')).toEqual(['20 (20)', '21 (21)']);
  });

  it('resolves raw elements within a MuData modality', async () => {
    const store = await createStore({ prefix: 'mod/rna', numRawVars: 3, hasRawVar: true });
    const dataSource = new MuDataSource({ url, fileType: 'mudata.zarr', store });
    expect(await dataSource.loadVarIndex('mod/rna/raw/X')).toEqual(['30', '31', '32']);
    expect(await dataSource.loadVarIndex('mod/rna/X')).toEqual(['20', '21']);
    expect(await dataSource.loadObsIndex('mod/rna/raw/X')).toEqual(['10', '11', '12']);
  });

  it('uses raw/obs within a MuData modality when it exists', async () => {
    const store = await createStore({
      prefix: 'mod/rna', numRawObs: 2, numRawVars: 3, hasRawObs: true, hasRawVar: true,
    });
    const dataSource = new MuDataSource({ url, fileType: 'mudata.zarr', store });
    expect(await dataSource.loadObsIndex('mod/rna/raw/X')).toEqual(['40', '41']);
    expect(await dataSource.loadObsIndex('mod/rna/X')).toEqual(['10', '11', '12']);
  });

  describe('layers', () => {
    it('uses the root obs/var for layers, even when raw/var exists', async () => {
      const store = await createStore({
        numRawVars: 4, hasRawVar: true, layers: { counts: [3, 2] },
      });
      const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
      expect(await dataSource.loadVarIndex('layers/counts')).toEqual(['20', '21']);
      expect(await dataSource.loadObsIndex('layers/counts')).toEqual(['10', '11', '12']);
    });

    it('does not treat a layer named "raw" as part of raw', async () => {
      const store = await createStore({
        numRawVars: 4, hasRawVar: true, layers: { raw: [3, 2] },
      });
      const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
      expect(dataSource.getVarPath('layers/raw')).toEqual('var');
      expect(await dataSource.loadVarIndex('layers/raw')).toEqual(['20', '21']);
      const { data } = await createLoader(dataSource, 'layers/raw').loadAttrs();
      expect(data.cols).toEqual(['20', '21']);
    });

    [false, true].forEach((isSparse) => {
      const encoding = isSparse ? 'sparse' : 'dense';

      it(`uses raw/var for a ${encoding} layer within raw`, async () => {
        const store = await createStore({
          numRawVars: 4, hasRawVar: true, rawLayers: { counts: [3, 4] }, isSparse,
        });
        const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
        expect(await dataSource.loadVarIndex('raw/layers/counts')).toEqual(['30', '31', '32', '33']);
        expect(await dataSource.loadObsIndex('raw/layers/counts')).toEqual(['10', '11', '12']);
      });

      it(`falls back to the root var for a ${encoding} raw layer whose shape matches`, async () => {
        // raw/X does not match the root var, but the layer does,
        // so the fallback is validated against the layer itself.
        const store = await createStore({
          numRawVars: 4, hasRawVar: false, rawLayers: { counts: [3, 2] }, isSparse,
        });
        const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
        const { data } = await createLoader(dataSource, 'raw/layers/counts').loadAttrs();
        expect(data.cols).toEqual(['20', '21']);
        await expect(createLoader(dataSource, 'raw/X').loadAttrs()).rejects.toThrow(/"raw\/X"/);
      });

      it(`throws for a ${encoding} raw layer whose shape does not match the root var`, async () => {
        const store = await createStore({
          numRawVars: 2, hasRawVar: false, rawLayers: { counts: [3, 5] }, isSparse,
        });
        const dataSource = new AnnDataSource({ url, fileType: 'anndata.zarr', store });
        await expect(createLoader(dataSource, 'raw/layers/counts').loadAttrs())
          .rejects.toThrow(/number of columns \(5\) of the matrix at "raw\/layers\/counts"/);
        // raw/X matches, and is validated independently of the layer.
        const { data } = await createLoader(dataSource, 'raw/X').loadAttrs();
        expect(data.cols).toEqual(['20', '21']);
      });
    });

    it('resolves layers and raw layers within a MuData modality', async () => {
      const store = await createStore({
        prefix: 'mod/rna',
        numRawVars: 3,
        hasRawVar: true,
        layers: { counts: [3, 2] },
        rawLayers: { counts: [3, 3] },
      });
      const dataSource = new MuDataSource({ url, fileType: 'mudata.zarr', store });
      expect(await dataSource.loadVarIndex('mod/rna/layers/counts')).toEqual(['20', '21']);
      expect(await dataSource.loadVarIndex('mod/rna/raw/layers/counts')).toEqual(['30', '31', '32']);
    });

    it('provides matching rows and columns to ObsFeatureMatrixAnndataLoader', async () => {
      const store = await createStore({
        numRawVars: 4, hasRawVar: true, layers: { counts: [3, 2] }, rawLayers: { counts: [3, 4] },
      });
      const expected = {
        X: ['20', '21'],
        'layers/counts': ['20', '21'],
        'raw/X': ['30', '31', '32', '33'],
        'raw/layers/counts': ['30', '31', '32', '33'],
      };
      await Promise.all(Object.entries(expected).map(async ([path, cols]) => {
        const loader = createLoader(new AnnDataSource({ url, fileType: 'anndata.zarr', store }), path);
        const { data } = await loader.loadAttrs();
        expect(data).toEqual({ rows: ['10', '11', '12'], cols });
      }));
    });
  });
});
