/* eslint-disable no-underscore-dangle */
import { get as zarrGet, slice as zarrSlice } from 'zarrita';
import { log } from '@vitessce/globals';
import type { DataSourceParams, MatrixResult } from '@vitessce/types';
import type { DataType, Chunk } from 'zarrita';
import {
  dirname,
  getDataFramePath,
  getNonRawDataFramePath,
  isNodeNotFoundError,
} from './utils.js';
import ZarrDataSource from './ZarrDataSource.js';
import {
  maybeDowncastInt64, toNumericArray, takeStridedColumn, bigInt64ToNumberArray,
} from './anndata-loaders/utils.js';

/** Paths to dataframe columns; an array of paths loads one column per level. */
export type ColumnPaths = (string | string[] | null | undefined)[];

/**
 * Whether a zarr dtype holds Python objects (for AnnData, strings).
 * @param dtype The dtype.
 */
function isObjectDtype(dtype: string): boolean {
  return dtype === 'v2:object' || dtype === '|O';
}

/** Groups with `values` and `mask` arrays, where the mask is true for missing values. */
const NULLABLE_ENCODING_TYPES = ['nullable-integer', 'nullable-boolean', 'nullable-string-array'];

/** A categorical column as positional codes plus category names. */
export type ColumnCodes = { codes: ArrayLike<number>; categories: string[] };

function prependSlash(path: string): string {
  if (typeof path === 'string' && path.length >= 1) {
    if (path.charAt(0) === '/') {
      // No prepending needed.
      return path;
    }
    return `/${path}`;
  }
  return path;
}

/**
 * A base AnnData loader which has all shared methods for more comlpex laoders,
 * like loading cell names and ids. It inherits from AbstractLoader.
 */
export default class AnnDataSource extends ZarrDataSource {
  codesPromises: Map<string, Promise<ColumnCodes | null>>;

  varAliases: Map<string, Promise<string[]>>;

  /** Dataframe indices, keyed by dataframe path. */
  dataFrameIndices: Map<string, Promise<string[]>>;

  promises: Map<string, Promise<string[]>>;

  constructor(params: DataSourceParams) {
    super(params);
    this.promises = new Map();
    this.dataFrameIndices = new Map();
    this.varAliases = new Map();
    this.codesPromises = new Map();
  }

  /**
   *
   * @param paths Paths to multiple string-valued columns
   * within the obs dataframe.
   * @returns Returns
   * each column as an array of strings,
   * ordered the same as the paths.
   */
  loadObsColumns(paths: ColumnPaths): Promise<(undefined | string[] | string[][])[]> {
    return this._loadColumns(paths);
  }

  /**
   *
   * @param paths Paths to multiple string-valued columns
   * within the var dataframe.
   * @returns Returns
   * each column as an array of strings,
   * ordered the same as the paths.
   */
  loadVarColumns(paths: ColumnPaths): Promise<(undefined | string[] | string[][])[]> {
    return this._loadColumns(paths);
  }

  /**
   * Class method for loading obs variables.
   * Takes the location as an argument because this is shared across objects,
   * which have different ways of specifying location.
   * @param paths An array of strings like
   * "obs/leiden" or "obs/bulk_labels."
   * @returns A promise
   * for an array of ids with one per cell.
   */
  _loadColumns(paths: ColumnPaths): Promise<(undefined | string[] | string[][])[]> {
    const getCol = (col: string): Promise<string[]> => {
      const cached = this.promises.get(col);
      if (cached) {
        return cached;
      }
      const obsPromise = this._loadColumn(col).catch((err) => {
        // clear from cache if promise rejects
        this.promises.delete(col);
        // propagate error
        throw err;
      });
      this.promises.set(col, obsPromise);
      return obsPromise;
    };
    const promises = paths.map((path): Promise<undefined | string[] | string[][]> => {
      if (!path) {
        return Promise.resolve(undefined);
      }
      if (Array.isArray(path)) {
        return Promise.all(path.map(getCol));
      }
      return getCol(path);
    });
    return Promise.all(promises);
  }

  /**
   * Inspect a dataframe column's encoding and resolve where its data lives,
   * without materializing per-observation values. Shared by the string-decoding
   * path (_loadColumn) and the raw-codes path (loadObsColumnCodes).
   * @returns For 'nullable', path is the group with the values and the mask.
   * For 'codes', categoriesValues is undefined when the column is numeric or
   * when its categories could not be decoded; codes are then stringified directly.
   */
  async _getColumnSpec(pathOrig: string): Promise<{ kind: 'stringArray'; valuesPath: string; }
  | { kind: 'nullable'; path: string; }
  | { kind: 'codes'; codesPath: string; categoriesValues: string[] | undefined; }> {
    const path = prependSlash(pathOrig);
    const prefixOrig = dirname(path);
    const prefix = prependSlash(prefixOrig);
    const { categories, 'encoding-type': encodingType } = await this.getJson(`${path}/.zattrs`);
    let categoriesValues: string[] | undefined;
    let codesPath: undefined | string;
    if (categories) {
      // AnnData 0.7-style: the column holds codes, and a sibling array
      // (named by the `categories` attribute) holds the category strings.
      const { dtype } = await this.openArray(`${prefix}/${categories}`);
      if (isObjectDtype(dtype)) {
        categoriesValues = await this.getFlatStringArr(`${prefix}/${categories}`);
      }
    } else if (encodingType === 'categorical') {
      // AnnData 0.8+ style: the column is a group with codes/ and categories/.
      const categoriesZattrs = await this.getJson(`${path}/categories/.zattrs`);
      const categoriesEncodingType = categoriesZattrs?.['encoding-type'];
      if (categoriesEncodingType === 'nullable-string-array') {
        categoriesValues = await this.getFlatStringArr(`${path}/categories/values`);
      } else if (categoriesEncodingType === 'string-array') {
        categoriesValues = await this.getFlatStringArr(`${path}/categories`);
      } else {
        const { dtype } = await this.openArray(`${path}/categories`);
        if (isObjectDtype(dtype)) {
          categoriesValues = await this.getFlatStringArr(`${path}/categories`);
        }
      }
      codesPath = `${path}/codes`;
    } else if (typeof encodingType === 'string' && NULLABLE_ENCODING_TYPES.includes(encodingType)) {
      return { kind: 'nullable', path };
    } else if (encodingType === 'string-array') {
      return { kind: 'stringArray', valuesPath: path };
    } else {
      const { dtype } = await this.openArray(path);
      if (isObjectDtype(dtype)) {
        return { kind: 'stringArray', valuesPath: path };
      }
    }
    return { kind: 'codes', codesPath: codesPath || path, categoriesValues };
  }

  async _loadColumn(pathOrig: string): Promise<string[]> {
    const spec = await this._getColumnSpec(pathOrig);
    if (spec.kind === 'stringArray') {
      return this.getFlatStringArr(spec.valuesPath);
    }
    if (spec.kind === 'nullable') {
      const [values, mask] = await Promise.all([
        this.getFlatArrDecompressed(`${spec.path}/values`),
        this.getFlatArrDecompressed(`${spec.path}/mask`),
      ]);
      // Missing values are null, as in getFlatStringArr.
      return values.map((value, i) => (mask[i] ? null : String(value))) as string[];
    }
    const { codesPath, categoriesValues } = spec;
    const arr = await this.openArray(codesPath);
    const { data } = await zarrGet(arr, [null]);
    const values: Iterable<unknown> = data;
    return Array.from(
      values,
      i => (!categoriesValues ? String(i) : categoriesValues[Number(i)]),
    );
  }

  /**
   * Load a categorical column as its raw integer codes plus the (small) list of
   * category strings, skipping the per-observation string materialization that
   * _loadColumn performs. Codes are positional along the column's dataframe axis;
   * a negative code means the value is missing.
   * @param path A path to a dataframe column, like "obs/leiden".
   * @returns Null when the column is not categorical (callers should fall back
   * to the string-based path).
   */
  loadObsColumnCodes(path: string): Promise<ColumnCodes | null> {
    const cached = this.codesPromises.get(path);
    if (cached) {
      return cached;
    }
    const promise = (async () => {
      const spec = await this._getColumnSpec(path);
      if (spec.kind !== 'codes' || !spec.categoriesValues) {
        return null;
      }
      const arr = await this.openArray(spec.codesPath);
      const { data } = await zarrGet(arr, [null]);
      // Codes index into a small category list, so int64 codes (BigInt64Array)
      // are safely downcast for plain numeric indexing.
      // Unsigned 64-bit codes are converted to numbers.
      return {
        codes: bigInt64ToNumberArray(maybeDowncastInt64(toNumericArray(data, spec.codesPath))),
        categories: spec.categoriesValues,
      };
    })().catch((err) => {
      // Clear from cache if the promise rejects, then propagate.
      this.codesPromises.delete(path);
      throw err;
    });
    this.codesPromises.set(path, promise);
    return promise;
  }

  /**
   * Class method for loading general numeric arrays.
   * Missing values of a nullable integer column are NaN.
   * @param path A string like obsm.X_pca.
   * @returns A promise for a zarr array containing the data.
   */
  async loadNumeric(path: string): Promise<Chunk<DataType>> {
    const { 'encoding-type': encodingType } = await this.getJson(`${path}/.zattrs`);
    if (encodingType === 'nullable-integer') {
      const [values, mask] = await Promise.all([
        this.openArray(`${path}/values`).then(arr => zarrGet(arr)),
        this.getFlatArrDecompressed(`${path}/mask`),
      ]);
      const data = Float64Array.from(
        bigInt64ToNumberArray(toNumericArray(values.data, `${path}/values`)),
        (value, i) => (mask[i] ? NaN : value),
      );
      return { ...values, data };
    }
    return this.openArray(path)
      .then(arr => zarrGet(arr));
  }

  /**
   * Class method for loading specific columns of numeric arrays.
   * @param path A string like obsm.X_pca.
   * @param dims The column indices to load.
   * @returns A promise for a zarr array containing the data.
   */
  async loadNumericForDims(path: string, dims: number[]): Promise<MatrixResult> {
    const loadedArr = await this.openArray(path);
    const minDim = Math.min(...dims);
    const maxDim = Math.max(...dims);
    const isContiguous = maxDim - minDim + 1 === dims.length;
    // A sliced read only helps when at least two requested dims live in the
    // same chunk, where per-dim reads would fetch and decompress that chunk
    // once per dim (e.g. chunks like [129578, 4]). When every dim maps to its
    // own chunk column (e.g. chunks like [160497, 1]), per-dim reads fetch the
    // same chunks but skip the sliced read's interleaved 2D assembly and
    // per-column extraction, which cost ~0.5 s at millions of observations.
    const chunkWidth = loadedArr.chunks[1] ?? 1;
    const dimsShareChunks = new Set(
      dims.map(dim => Math.floor(dim / chunkWidth)),
    ).size < dims.length;
    if (isContiguous && dimsShareChunks) {
      // The dims form a contiguous run (the common case, e.g. [0, 1]), so a single
      // sliced read covers all of them without fetching any shared chunk twice.
      const { data, shape, stride } = await zarrGet(
        loadedArr, [null, zarrSlice(minDim, maxDim + 1)],
      );
      const numRows = shape[0];
      const numericData = toNumericArray(data, path);
      // int64 values become plain numbers, which the views can render.
      const cols = dims.map(dim => bigInt64ToNumberArray(takeStridedColumn(
        numericData, numRows, (dim - minDim) * stride[1], stride[0],
      )));
      return {
        data: cols,
        shape: [dims.length, numRows],
      };
    }
    // Per-dim reads: chunk-disjoint dims fetch every chunk exactly once, and
    // for non-contiguous dims the store-level cache still coalesces concurrent
    // reads of any shared chunks.
    return Promise.all(
      dims.map(dim => zarrGet(loadedArr, [null, dim])),
    ).then(cols => ({
      data: cols.map(col => bigInt64ToNumberArray(toNumericArray(col.data, path))),
      shape: [dims.length, cols[0].shape[0]],
    }));
  }

  /**
   * A common method for loading flattened data
   * i.e that which has shape [n] where n is a natural number.
   * @param path A path to a flat array location, like obs/_index
   * @returns The data from the zarr array.
   */
  async getFlatArrDecompressed(path: string): Promise<unknown[]> {
    const arr = await this.openArray(path);
    if (arr.shape[0] === 0) {
      return [];
    }
    // Zarrita supports decoding vlen-utf8-encoded string arrays.
    const { data } = await zarrGet(arr);
    const values: Iterable<unknown> = data;
    return Array.from(values);
  }

  /**
   * Load a flat string-valued array, like a string column or categories.
   * @param path A path to a flat array location, like obs/_index
   * @returns The strings.
   */
  async getFlatStringArr(path: string): Promise<string[]> {
    // Missing values (null) pass through as they are, since consumers such as
    // the sets utilities treat null as a missing value.
    return this.getFlatArrDecompressed(path) as Promise<string[]>;
  }

  /**
   * Get the path to the obs dataframe for an element,
   * like "obs" for "obsm/X_umap" or "raw/obs" for "raw/X".
   * Subclasses override this to support AnnData objects nested within
   * a larger store (e.g., MuData modalities or SpatialData tables).
   * @param path A path to an element, like "obsm/X_umap".
   * @returns The path to the obs dataframe.
   */
  // eslint-disable-next-line class-methods-use-this
  getObsPath(path: string | undefined): string {
    return getDataFramePath(path, 'obs');
  }

  /**
   * Get the path to the var dataframe for an element,
   * like "var" for "X" or "raw/var" for "raw/X".
   * Subclasses override this to support nested AnnData objects.
   * @param path A path to an element, like "X".
   * @returns The path to the var dataframe.
   */
  // eslint-disable-next-line class-methods-use-this
  getVarPath(path: string | undefined): string {
    return getDataFramePath(path, 'var');
  }

  /**
   * Load (and cache) the index of the dataframe located at a path.
   * @param dfPath A path to a dataframe, like "obs" or "raw/var".
   * @returns A promise for the index values.
   */
  _loadDataFrameIndexAt(dfPath: string): Promise<string[]> {
    const key = dfPath.replace(/^\/+/, '');
    if (!this.dataFrameIndices.has(key)) {
      const promise = this.getJson(`${key}/.zattrs`)
        .then(({ _index }) => this._loadColumn(`/${key}/${_index}`))
        .catch((err) => {
          this.dataFrameIndices.delete(key);
          throw err;
        });
      this.dataFrameIndices.set(key, promise);
    }
    return this.dataFrameIndices.get(key) ?? Promise.reject(new Error(`No index promise for ${key}`));
  }

  /**
   * Class method for loading the obs index.
   * @param path The path to the element for which the
   * obs index is being loaded, like "obsm/X_umap" or "raw/X".
   * @returns An promise for a zarr array
   * containing the indices.
   */
  loadObsIndex(path: string | undefined = undefined): Promise<string[]> {
    return this._loadDataFrameIndexWithRawFallback(this.getObsPath(path));
  }

  /**
   * Load the index of a dataframe. For a dataframe within `raw`
   * (like "raw/obs" or "raw/var") which does not exist, fall back to
   * the corresponding dataframe of the parent AnnData object.
   * AnnData writes raw/var alongside raw/X but does not write raw/obs,
   * and other writers may write neither.
   * ObsFeatureMatrixAnndataLoader checks that the length of the fallback
   * index matches the corresponding dimension of the raw matrix.
   * @param dfPath A path to a dataframe, like "obs" or "raw/var".
   * @returns A promise for the index values.
   */
  async _loadDataFrameIndexWithRawFallback(dfPath: string): Promise<string[]> {
    try {
      return await this._loadDataFrameIndexAt(dfPath);
    } catch (e) {
      const rootDfPath = getNonRawDataFramePath(dfPath);
      if (!rootDfPath || !isNodeNotFoundError(e)) {
        throw e;
      }
      return this._loadDataFrameIndexAt(rootDfPath);
    }
  }

  /**
   * Class method for loading the obs index.
   * @param path Used by subclasses.
   * @returns An promise for a zarr array
   * containing the indices.
   */
  loadDataFrameIndex(
    // eslint-disable-next-line no-unused-vars
    path: string | undefined = undefined,
  ): Promise<string[]> {
    const dfPath = path ? dirname(path) : '';
    return this.getJson(`${dfPath}/.zattrs`)
      .then(({ _index }) => this._loadColumn(`${dfPath.length > 0 ? '/' : ''}${dfPath}/${_index}`));
  }

  /**
   * Class method for loading the var index.
   * @param path The path to the element for which the
   * var index is being loaded, like "X" or "raw/X".
   * @returns An promise for a zarr array containing the indices.
   */
  loadVarIndex(path: string | undefined = undefined): Promise<string[]> {
    return this._loadDataFrameIndexWithRawFallback(this.getVarPath(path));
  }

  /**
   * Class method for loading the var alias.
   * @param varPath The path to the var column containing the aliases.
   * @param matrixPath The path to the matrix whose
   * columns are being aliased.
   * @returns An promise for a zarr array containing the aliased names.
   */
  loadVarAlias(varPath: string, matrixPath: string | undefined = undefined): Promise<string[]> {
    const key = `${varPath}::${matrixPath}`;
    const cached = this.varAliases.get(key);
    if (cached) {
      return cached;
    }
    const promise = Promise.all([
      this.loadVarColumns([varPath]),
      this.loadVarIndex(matrixPath ?? varPath),
    ]).then(([[varAliasData = []], index]) => (
      varAliasData.map((val, ind) => (
        typeof val === 'string' && val ? `${val} (${index[ind]})` : index[ind]
      ))
    )).catch((err) => {
      this.varAliases.delete(key);
      throw err;
    });
    this.varAliases.set(key, promise);
    return promise;
  }

  async _loadAttrs(path: string): Promise<Record<string, unknown>> {
    return this.getJson(`${path}/.zattrs`);
  }

  async _loadString(path: string): Promise<string> {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const {
        'encoding-type': encodingType,
        'encoding-version': encodingVersion,
      } = zattrs;

      if (encodingType === 'string' && encodingVersion === '0.2.0') {
        const arr = await this.openArray(path);
        // TODO: Use zarrGet once it supports zero-dimensional array access.
        const { data } = await arr.getChunk([]);
        const [value]: Iterable<unknown> = data;
        return String(value);
      }
      throw new Error(`Unsupported encoding type ${encodingType} and version ${encodingVersion} in AnnDataSource._loadString`);
    }
    throw new Error('Keys for encoding-type or encoding-version not found in AnnDataSource._loadString');
  }

  async _loadStringArray(path: string): Promise<string[]> {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const { 'encoding-type': encodingType, 'encoding-version': encodingVersion } = zattrs;

      if (encodingType === 'string-array' && encodingVersion === '0.2.0') {
        return this.getFlatStringArr(path);
      }
      throw new Error(`Unsupported encoding type ${encodingType} and version ${encodingVersion} in AnnDataSource._loadStringArray`);
    }
    throw new Error('Keys for encoding-type or encoding-version not found in AnnDataSource._loadString');
  }

  async _loadElement(path: string) {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs) {
      const { 'encoding-type': encodingType } = zattrs;
      if (encodingType === 'string') {
        return this._loadString(path);
      } if (encodingType === 'string-array') {
        return this._loadStringArray(path);
      }
    }
    // TODO: support more elements
    return null;
  }

  async _loadDict(path: string, keys: string[]) {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const {
        'encoding-type': encodingType,
        'encoding-version': encodingVersion,
      } = zattrs;

      if (encodingType === 'dict' && encodingVersion === '0.1.0') {
        const result: { [k: string]: string | string[] | null | undefined; } = {};
        await Promise.all(keys.map(async (key) => {
          let val;
          try {
            val = await this._loadElement(`${path}/${key}`);
          } catch (e) {
            log.error(`Error in _loadDict: could not load ${key}`);
          }
          result[key] = val;
        }));
        return result;
      }
      throw new Error(`Unsupported encoding type ${encodingType} and version ${encodingVersion} in AnnDataSource._loadDict`);
    }
    throw new Error('Keys for encoding-type or encoding-version not found in AnnDataSource._loadString');
  }
}
