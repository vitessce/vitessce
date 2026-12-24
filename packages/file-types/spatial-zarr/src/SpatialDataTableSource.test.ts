/* eslint-disable camelcase */
import { describe, it, expect, vi } from 'vitest';
import { createStoreFromMapContents } from '@vitessce/zarr-utils';
import { ObsFeatureMatrixAnndataLoader } from '@vitessce/zarr';
import { root as zarrRoot, create as zarrCreate, set as zarrSet } from 'zarrita';
import type { AsyncReadable, Location } from 'zarrita';
import { QueryClient } from '@tanstack/react-query';

import SpatialDataTableSource from './SpatialDataTableSource.js';
import spatialdata_0_3_Fixture from './json-fixtures/spatialdata-0.3/blobs.sdata.json';
import spatialdata_0_7_Fixture from './json-fixtures/spatialdata-0.7/blobs.sdata.json';

vi.mock('./parquet-query-utils.js', () => ({
  getParquetModule: vi.fn().mockResolvedValue({}),
  _loadParquetMetadataByPart: vi.fn(),
  _loadParquetRowGroupByGroupIndex: vi.fn(),
  _rectToRowGroupIndices: vi.fn(),
}));

type MapStore = Map<string, Uint8Array>;

const queryClient = new QueryClient();
const fileType = 'spatialdata.zarr';

function toAsyncStore(map: MapStore): AsyncReadable {
  return {
    get: async key => map.get(key),
  };
}

describe('sources/SpatialDataTableSource', () => {
  describe('SpatialData v0.3', () => {
    it('getJson returns json for table .zattrs', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const zAttrs = await dataSource.getJson('tables/table/.zattrs');
      expect(Object.keys(zAttrs).sort()).toEqual([
        'encoding-type',
        'encoding-version',
        'instance_key',
        'region',
        'region_key',
        'spatialdata-encoding-type',
        'version',
      ]);
    });

    it('loadSpatialDataObjectAttrs returns version info', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const attrs = await dataSource.loadSpatialDataObjectAttrs();
      expect(attrs).toEqual({ softwareVersion: '0.3.0', formatVersion: '0.1' });
    });

    it('loadObsIndex returns obs index for table', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadObsIndex('tables/table/obs/_index');
      expect(index).toEqual(['1', '2', '3', '4', '5', '6', '8', '9', '10', '11', '12', '13', '15', '16', '17', '18', '19', '20', '22', '23', '24', '25', '26', '27', '29', '30']);
    });

    it('loadVarIndex returns var index for table', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadVarIndex('tables/table/var/_index');
      expect(index).toEqual(['channel_0_sum', 'channel_1_sum', 'channel_2_sum']);
    });

    it('loadObsIndex returns obs index for table_points', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadObsIndex('tables/table_points/obs/_index');
      expect(index).toEqual([]);
    });

    it('loadVarIndex returns var index for table_points', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.3/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_3_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadVarIndex('tables/table_points/var/_index');
      expect(index).toEqual(['gene_b', 'gene_a']);
    });
  });

  describe('SpatialData v0.7', () => {
    it('getJson returns json for table .zattrs', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const zAttrs = await dataSource.getJson('tables/table/.zattrs');
      expect(Object.keys(zAttrs).sort()).toEqual([
        'encoding-type',
        'encoding-version',
        'instance_key',
        'region',
        'region_key',
        'spatialdata-encoding-type',
        'version',
      ]);
    });

    it('loadSpatialDataObjectAttrs returns version info', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const attrs = await dataSource.loadSpatialDataObjectAttrs();
      expect(attrs).toEqual({ softwareVersion: '0.7.3', formatVersion: '0.2' });
    });

    it('loadObsIndex returns obs index for table', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadObsIndex('tables/table/obs/_index');
      expect(index).toEqual(['1', '2', '3', '4', '5', '6', '8', '9', '10', '11', '12', '13', '15', '16', '17', '18', '19', '20', '22', '23', '24', '25', '26', '27', '29', '30']);
    });

    it('loadVarIndex returns var index for table', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadVarIndex('tables/table/var/_index');
      expect(index).toEqual(['channel_0_sum', 'channel_1_sum', 'channel_2_sum']);
    });

    it('loadObsIndex returns obs index for table_points', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadObsIndex('tables/table_points/obs/_index');
      expect(index).toEqual([]);
    });

    it('loadVarIndex returns var index for table_points', async () => {
      const dataSource = new SpatialDataTableSource({
        url: '@fixtures/zarr/spatialdata-0.7/blobs.sdata.zarr',
        store: createStoreFromMapContents(spatialdata_0_7_Fixture),
        fileType,
        queryClient,
      });
      const index = await dataSource.loadVarIndex('tables/table_points/var/_index');
      expect(index).toEqual(['gene_b', 'gene_a']);
    });
  });
});

describe('SpatialDataTableSource obs/var resolution for raw elements', () => {
  const TABLE = 'tables/table';
  const url = '@fixtures/zarr/generated/raw.sdata.zarr';

  // Write an integer-valued dataframe column, which _loadColumn stringifies.
  async function createColumn(root: Location<MapStore>, colPath: string, values: number[]) {
    const arr = await zarrCreate(root.resolve(colPath), {
      shape: [values.length],
      chunkShape: [values.length],
      dtype: 'int32',
      codecs: [{ name: 'bytes', configuration: { endian: 'little' } }],
      fillValue: 0,
    });
    await zarrSet(arr, null, {
      data: Int32Array.from(values), shape: [values.length], stride: [1],
    });
  }

  async function createDataFrame(
    root: Location<MapStore>, dfPath: string, indexValues: number[],
    extraColumns: Record<string, number[]> = {},
  ) {
    await zarrCreate(root.resolve(dfPath), { attributes: { _index: '_index' } });
    await createColumn(root, `${dfPath}/_index`, indexValues);
    await Promise.all(Object.entries(extraColumns).map(
      ([name, values]) => createColumn(root, `${dfPath}/${name}`, values),
    ));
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

  /**
   * Create a SpatialData-like store containing a table with 3 obs and 2 var,
   * whose obs index is defined by the "cell_id" instance_key column,
   * and a raw/X matrix with `numRawObs` (default 3) obs and `numRawVars` var.
   * When `hasRawObs` is true, raw/obs also has a "cell_id" instance_key column.
   */
  async function createStore({
    numRawObs = 3, numRawVars, hasRawObs = false, hasRawVar, rawLayers = {},
  }: {
    numRawObs?: number;
    numRawVars: number;
    hasRawObs?: boolean;
    hasRawVar: boolean;
    rawLayers?: Record<string, number[]>;
  }) {
    const store: MapStore = new Map();
    const root = zarrRoot(store);
    await zarrCreate(root);
    await zarrCreate(root.resolve('tables'));
    await zarrCreate(root.resolve(TABLE), {
      attributes: {
        'encoding-type': 'anndata',
        'encoding-version': '0.1.0',
        instance_key: 'cell_id',
        region: 'blobs_labels',
        region_key: 'region',
      },
    });
    await createDataFrame(root, `${TABLE}/obs`, [10, 11, 12], { cell_id: [1, 2, 3] });
    await createDataFrame(root, `${TABLE}/var`, [20, 21]);
    await createMatrix(root, `${TABLE}/X`, [3, 2]);
    await zarrCreate(root.resolve(`${TABLE}/raw`));
    await createMatrix(root, `${TABLE}/raw/X`, [numRawObs, numRawVars]);
    if (hasRawObs) {
      await createDataFrame(
        root,
        `${TABLE}/raw/obs`,
        Array.from({ length: numRawObs }, (_, i) => 40 + i),
        { cell_id: Array.from({ length: numRawObs }, (_, i) => 50 + i) },
      );
    }
    if (hasRawVar) {
      await createDataFrame(root, `${TABLE}/raw/var`, Array.from({ length: numRawVars }, (_, i) => 30 + i));
    }
    if (Object.keys(rawLayers).length > 0) {
      await zarrCreate(root.resolve(`${TABLE}/raw/layers`));
    }
    await Promise.all(Object.entries(rawLayers).map(
      ([name, shape]) => createMatrix(root, `${TABLE}/raw/layers/${name}`, shape),
    ));
    return store;
  }

  // Each store needs its own QueryClient, since cached queries are keyed by the URL.
  const createDataSource = (store: MapStore) => new SpatialDataTableSource({
    url, store: toAsyncStore(store), fileType, queryClient: new QueryClient(),
  });

  it('uses raw/var for raw/X when raw/var exists', async () => {
    const dataSource = createDataSource(await createStore({ numRawVars: 4, hasRawVar: true }));
    expect(await dataSource.loadVarIndex(`${TABLE}/raw/X`)).toEqual(['30', '31', '32', '33']);
    expect(await dataSource.loadVarIndex(`${TABLE}/X`)).toEqual(['20', '21']);
    expect(await dataSource.loadVarIndex(`${TABLE}/raw/var/_index`)).toEqual(['30', '31', '32', '33']);
  });

  it('uses the instance_key column of the root obs for raw/X', async () => {
    const dataSource = createDataSource(await createStore({ numRawVars: 4, hasRawVar: true }));
    const rawObsIndex = await dataSource.loadObsIndex(`${TABLE}/raw/X`);
    expect(rawObsIndex).toEqual(['1', '2', '3']);
    // The same cached index is shared with non-raw elements of the table.
    expect(await dataSource.loadObsIndex(`${TABLE}/X`)).toBe(rawObsIndex);
  });

  it('uses the instance_key column of raw/obs for raw/X when raw/obs exists', async () => {
    const dataSource = createDataSource(await createStore({
      numRawObs: 2, numRawVars: 4, hasRawObs: true, hasRawVar: true,
    }));
    expect(await dataSource.loadObsIndex(`${TABLE}/raw/X`)).toEqual(['50', '51']);
    expect(await dataSource.loadObsIndex(`${TABLE}/X`)).toEqual(['1', '2', '3']);
  });

  const createLoader = (dataSource: SpatialDataTableSource, path: string) => {
    const config = {
      url, type: 'obsFeatureMatrix', fileType: 'obsFeatureMatrix.spatialdata.zarr', options: { path },
    };
    return new ObsFeatureMatrixAnndataLoader(dataSource, config);
  };

  it('falls back to the root var when raw/var is missing', async () => {
    const dataSource = createDataSource(await createStore({ numRawVars: 2, hasRawVar: false }));
    expect(await dataSource.loadVarIndex(`${TABLE}/raw/X`)).toEqual(['20', '21']);
    const { data } = await createLoader(dataSource, `${TABLE}/raw/X`).loadAttrs();
    expect(data.cols).toEqual(['20', '21']);
  });

  it('throws when raw/var is missing and the root var length does not match', async () => {
    const dataSource = createDataSource(await createStore({ numRawVars: 4, hasRawVar: false }));
    await expect(createLoader(dataSource, `${TABLE}/raw/X`).loadAttrs())
      .rejects.toThrow(/number of columns \(4\) of the matrix at "tables\/table\/raw\/X"/);
  });

  it('throws when raw/obs is missing and the root obs length does not match', async () => {
    const dataSource = createDataSource(await createStore({
      numRawObs: 2, numRawVars: 4, hasRawVar: true,
    }));
    await expect(createLoader(dataSource, `${TABLE}/raw/X`).loadAttrs())
      .rejects.toThrow(/number of rows \(2\) of the matrix at "tables\/table\/raw\/X"/);
  });

  it('provides raw/obs rows to ObsFeatureMatrixAnndataLoader when raw/obs exists', async () => {
    const dataSource = createDataSource(await createStore({
      numRawObs: 2, numRawVars: 4, hasRawObs: true, hasRawVar: true,
    }));
    const { data } = await createLoader(dataSource, `${TABLE}/raw/X`).loadAttrs();
    expect(data).toEqual({ rows: ['50', '51'], cols: ['30', '31', '32', '33'] });
  });

  it('resolves layers within raw', async () => {
    const withRawVar = createDataSource(await createStore({
      numRawVars: 4, hasRawVar: true, rawLayers: { counts: [3, 4] },
    }));
    expect(await withRawVar.loadVarIndex(`${TABLE}/raw/layers/counts`)).toEqual(['30', '31', '32', '33']);
    const withoutRawVar = createDataSource(await createStore({
      numRawVars: 4, hasRawVar: false, rawLayers: { counts: [3, 2] },
    }));
    const { data } = await createLoader(withoutRawVar, `${TABLE}/raw/layers/counts`).loadAttrs();
    expect(data.cols).toEqual(['20', '21']);
  });

  it('uses raw/var for var aliases of raw/X', async () => {
    const dataSource = createDataSource(await createStore({ numRawVars: 2, hasRawVar: true }));
    expect(await dataSource.loadVarAlias(`${TABLE}/var/_index`, `${TABLE}/raw/X`))
      .toEqual(['20 (30)', '21 (31)']);
  });

  it('provides matching rows and columns to ObsFeatureMatrixAnndataLoader', async () => {
    const store = await createStore({
      numRawVars: 4, hasRawVar: true, rawLayers: { counts: [3, 4] },
    });
    const expected = {
      [`${TABLE}/X`]: ['20', '21'],
      [`${TABLE}/raw/X`]: ['30', '31', '32', '33'],
      [`${TABLE}/raw/layers/counts`]: ['30', '31', '32', '33'],
    };
    await Promise.all(Object.entries(expected).map(async ([path, cols]) => {
      const { data } = await createLoader(createDataSource(store), path).loadAttrs();
      expect(data).toEqual({ rows: ['1', '2', '3'], cols });
    }));
  });
});
