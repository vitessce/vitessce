/* eslint-disable no-underscore-dangle */
import { get as zarrGet, slice as zarrSlice, Array as ZarrArray } from 'zarrita';
import { log } from '@vitessce/globals';
import { dirname } from './utils.js';
import ZarrDataSource from './ZarrDataSource.js';
import { maybeDowncastInt64 } from './anndata-loaders/utils.js';
/** @import { DataSourceParams } from '@vitessce/types' */
/** @import { TypedArray as ZarrTypedArray, Chunk, ByteStringArray } from 'zarrita' */

const RAW_PREFIX = 'raw/';
// Matches a layer within raw, like "raw/layers/counts" (or a sub-path of one).
const RAW_LAYER_REGEX = /^raw\/layers\/[^/]+/;

/**
 * @param {string} path
 * @returns {string}
 */
function stripLeadingSlash(path) {
  return path.replace(/^\/+/, '');
}

/**
 * Whether an error indicates that a zarr node does not exist.
 * Depending on the zarrita version, the error may be named
 * NotFoundError or NodeNotFoundError, and ZarrDataSource.getJson
 * may have re-thrown it as a ZarrNodeNotFoundError.
 * @param {any} e
 * @returns {boolean}
 */
function isNodeNotFoundError(e) {
  return ['NotFoundError', 'NodeNotFoundError', 'ZarrNodeNotFoundError'].includes(e?.name);
}

function prependSlash(path) {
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
  /**
   *
   * @param {DataSourceParams} params
   */
  constructor(params) {
    super(params);
    /** @type {Map<string, Promise<(undefined | string[] | string[][])>>} */
    this.promises = new Map();
    /** @type {Map<string, Promise<string[]>>} Dataframe indices, keyed by dataframe path. */
    this.dataFrameIndices = new Map();
    /** @type {Map<string, Promise<string>>} Resolved raw dataframe paths. */
    this.dataFramePaths = new Map();
    /** @type {Map<string, Promise<string[]>>} */
    this.varAliases = new Map();
  }

  /**
   *
   * @param {string[]} paths Paths to multiple string-valued columns
   * within the obs dataframe.
   * @returns {Promise<(undefined | string[] | string[][])[]>} Returns
   * each column as an array of strings,
   * ordered the same as the paths.
   */
  loadObsColumns(paths) {
    return this._loadColumns(paths);
  }

  /**
   *
   * @param {string[]} paths Paths to multiple string-valued columns
   * within the var dataframe.
   * @returns {Promise<(undefined | string[] | string[][])[]>} Returns
   * each column as an array of strings,
   * ordered the same as the paths.
   */
  loadVarColumns(paths) {
    return this._loadColumns(paths);
  }

  /**
   * Class method for loading obs variables.
   * Takes the location as an argument because this is shared across objects,
   * which have different ways of specifying location.
   * @param {string[] | string[][]} paths An array of strings like
   * "obs/leiden" or "obs/bulk_labels."
   * @returns {Promise<(undefined | string[] | string[][])[]>} A promise
   * for an array of ids with one per cell.
   */
  _loadColumns(paths) {
    const promises = paths.map((path) => {
      /** @type {(a: string) => Promise<string[]>} */
      const getCol = (col) => {
        if (!this.promises.has(col)) {
          const obsPromise = this._loadColumn(col).catch((err) => {
            // clear from cache if promise rejects
            this.promises.delete(col);
            // propagate error
            throw err;
          });
          this.promises.set(col, obsPromise);
        }
        return /** @type {Promise<string[]>} */ (this.promises.get(col));
      };
      if (!path) {
        return Promise.resolve(undefined);
      }
      if (Array.isArray(path)) {
        return Promise.resolve(Promise.all(path.map(getCol)));
      }
      return getCol(path);
    });
    return Promise.all(promises);
  }

  /**
   * Inspect a dataframe column's encoding and resolve where its data lives,
   * without materializing per-observation values. Shared by the string-decoding
   * path (_loadColumn) and the raw-codes path (loadObsColumnCodes).
   * @param {string} pathOrig
   * @returns {Promise<
   *   { kind: 'stringArray', valuesPath: string }
   *   | { kind: 'codes', codesPath: string, categoriesValues: string[] | undefined }
   * >} For 'codes', categoriesValues is undefined when the column is numeric or
   * when its categories could not be decoded; codes are then stringified directly.
   */
  async _getColumnSpec(pathOrig) {
    const path = prependSlash(pathOrig);
    const prefixOrig = dirname(path);
    const prefix = prependSlash(prefixOrig);
    const { categories, 'encoding-type': encodingType } = await this.getJson(`${path}/.zattrs`);
    /** @type {string[] | undefined} */
    let categoriesValues;
    /** @type {undefined | string} */
    let codesPath;
    if (categories) {
      // AnnData 0.7-style: the column holds codes, and a sibling array
      // (named by the `categories` attribute) holds the category strings.
      const { dtype } = await this.openArray(`${prefix}/${categories}`);
      if (dtype === 'v2:object' || dtype === '|O') {
        categoriesValues = await this.getFlatArrDecompressed(
          `${prefix}/${categories}`,
        );
      }
    } else if (encodingType === 'categorical') {
      // AnnData 0.8+ style: the column is a group with codes/ and categories/.
      const categoriesZattrs = await this.getJson(`${path}/categories/.zattrs`);
      const categoriesEncodingType = categoriesZattrs?.['encoding-type'];
      if (categoriesEncodingType === 'nullable-string-array') {
        categoriesValues = await this.getFlatArrDecompressed(`${path}/categories/values`);
      } else if (categoriesEncodingType === 'string-array') {
        categoriesValues = await this.getFlatArrDecompressed(`${path}/categories`);
      } else {
        const { dtype } = await this.openArray(`${path}/categories`);
        if (dtype === 'v2:object' || dtype === '|O') {
          categoriesValues = await this.getFlatArrDecompressed(`${path}/categories`);
        }
      }
      codesPath = `${path}/codes`;
    } else if (encodingType === 'nullable-string-array') {
      return { kind: 'stringArray', valuesPath: `${path}/values` };
    } else if (encodingType === 'string-array') {
      return { kind: 'stringArray', valuesPath: path };
    } else {
      const { dtype } = await this.openArray(path);
      if (dtype === 'v2:object' || dtype === '|O') {
        return { kind: 'stringArray', valuesPath: path };
      }
    }
    return { kind: 'codes', codesPath: codesPath || path, categoriesValues };
  }

  /**
   *
   * @param {string} pathOrig
   * @returns
   */
  async _loadColumn(pathOrig) {
    const spec = await this._getColumnSpec(pathOrig);
    if (spec.kind === 'stringArray') {
      return this.getFlatArrDecompressed(spec.valuesPath);
    }
    const { codesPath, categoriesValues } = spec;
    const arr = await this.openArray(codesPath);
    const values = await zarrGet(arr, [null]);
    const { data } = values;
    const mappedValues = Array.from(data).map(
      i => (!categoriesValues ? String(i) : categoriesValues[/** @type {number} */ (i)]),
    );
    return mappedValues;
  }

  /**
   * Load a categorical column as its raw integer codes plus the (small) list of
   * category strings, skipping the per-observation string materialization that
   * _loadColumn performs. Codes are positional along the column's dataframe axis;
   * a negative code means the value is missing.
   * @param {string} path A path to a dataframe column, like "obs/leiden".
   * @returns {Promise<{
   *   codes: ZarrTypedArray<any>, categories: string[],
   * } | null>} Null when the column is not categorical (callers should fall back
   * to the string-based path).
   */
  loadObsColumnCodes(path) {
    if (!this.codesPromises) {
      /** @type {Map<string, Promise<any>>} */
      this.codesPromises = new Map();
    }
    if (!this.codesPromises.has(path)) {
      const promise = (async () => {
        const spec = await this._getColumnSpec(path);
        if (spec.kind !== 'codes' || !spec.categoriesValues) {
          return null;
        }
        const arr = await this.openArray(spec.codesPath);
        const { data } = await zarrGet(arr, [null]);
        // Codes index into a small category list, so int64 codes (BigInt64Array)
        // are safely downcast for plain numeric indexing.
        return { codes: maybeDowncastInt64(data), categories: spec.categoriesValues };
      })().catch((err) => {
        // Clear from cache if the promise rejects, then propagate.
        this.codesPromises.delete(path);
        throw err;
      });
      this.codesPromises.set(path, promise);
    }
    return this.codesPromises.get(path);
  }

  /**
   * Class method for loading general numeric arrays.
   * @param {string} path A string like obsm.X_pca.
   * @returns {Promise<Chunk<any>>} A promise for a zarr array containing the data.
   */
  async loadNumeric(path) {
    return this.openArray(path)
      .then(arr => zarrGet(arr));
  }

  /**
   * Class method for loading specific columns of numeric arrays.
   * @param {string} path A string like obsm.X_pca.
   * @param {[number, number]} dims The column indices to load.
   * @returns {Promise<{
   *  data: [ZarrTypedArray<any>, ZarrTypedArray<any>],
   *  shape: [number, number],
   * }>} A promise for a zarr array containing the data.
   */
  async loadNumericForDims(path, dims) {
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
      const cols = dims.map((dim) => {
        const colIndex = dim - minDim;
        const col = new /** @type {any} */ (data.constructor)(numRows);
        for (let i = 0; i < numRows; i += 1) {
          col[i] = data[i * stride[0] + colIndex * stride[1]];
        }
        return col;
      });
      return {
        data: /** @type {[ZarrTypedArray<any>, ZarrTypedArray<any>]} */ (cols),
        shape: [dims.length, numRows],
      };
    }
    // Per-dim reads: chunk-disjoint dims fetch every chunk exactly once, and
    // for non-contiguous dims the store-level cache still coalesces concurrent
    // reads of any shared chunks.
    return Promise.all(
      dims.map(dim => zarrGet(loadedArr, [null, dim])),
    ).then(cols => ({
      data: /** @type {[ZarrTypedArray<any>, ZarrTypedArray<any>]} */ (
        cols.map(col => col.data)
      ),
      shape: [dims.length, cols[0].shape[0]],
    }));
  }

  /**
   * A common method for loading flattened data
   * i.e that which has shape [n] where n is a natural number.
   * @param {string} path A path to a flat array location, like obs/_index
   * @returns {Promise<string[]>} The data from the zarr array.
   */
  async getFlatArrDecompressed(path) {
    const arr = await this.openArray(path);
    if (arr.shape[0] === 0) {
      return [];
    }
    // Zarrita supports decoding vlen-utf8-encoded string arrays.
    const data = await zarrGet(arr);
    if (data.data?.[Symbol.iterator]) {
      return /** @type {string[]} */ (Array.from(data.data));
    }
    return /** @type {string[]} */ (data.data);
  }

  /**
   * Get the location of the AnnData object which contains the element at
   * a given path, relative to the store root. Subclasses override this to
   * support AnnData objects nested within a larger store (e.g., MuData
   * modalities or SpatialData tables).
   * @param {string|undefined} path A path to an element, like "obsm/X_umap".
   * @returns {string} The AnnData prefix, either empty or with a trailing slash.
   */
  // eslint-disable-next-line class-methods-use-this, no-unused-vars
  getAnnDataPrefix(path) {
    return '';
  }

  /**
   * Determine whether the element at a path lives within the `raw`
   * attribute of its AnnData object (e.g., "raw/X" or "raw/var/symbol").
   * @param {string|undefined} path A path to an element.
   * @returns {boolean}
   */
  isRawPath(path) {
    return this._getPathWithinAnnData(path).startsWith(RAW_PREFIX);
  }

  /**
   * Get the path of an element relative to its AnnData object,
   * e.g., "raw/X" for "mod/rna/raw/X" within a MuData store.
   * @param {string|undefined} path A path to an element.
   * @returns {string} The relative path, or empty if no path is provided.
   */
  _getPathWithinAnnData(path) {
    if (typeof path !== 'string') {
      return '';
    }
    const prefix = stripLeadingSlash(this.getAnnDataPrefix(path));
    return stripLeadingSlash(path).substring(prefix.length);
  }

  /**
   * For an element within `raw`, get the path to the matrix whose shape
   * determines whether the root obs/var dataframes can be used in place of
   * missing raw-specific ones. This is the element itself for raw layers
   * (e.g., "raw/layers/counts"), or "raw/X" otherwise
   * (e.g., for "raw/X" itself or for a column like "raw/var/symbol").
   * @param {string} path A path to an element within `raw`.
   * @returns {string} The path to the matrix, relative to the store root.
   */
  _getRawMatrixPath(path) {
    const prefix = stripLeadingSlash(this.getAnnDataPrefix(path));
    const layerMatch = this._getPathWithinAnnData(path).match(RAW_LAYER_REGEX);
    if (layerMatch) {
      return `${prefix}${layerMatch[0]}`;
    }
    return `${prefix}${RAW_PREFIX}X`;
  }

  /**
   * Load (and cache) the index of the dataframe located at a path.
   * @param {string} dfPath A path to a dataframe, like "obs" or "raw/var".
   * @returns {Promise<string[]>} A promise for the index values.
   */
  _loadDataFrameIndexAt(dfPath) {
    const key = stripLeadingSlash(dfPath);
    if (!this.dataFrameIndices.has(key)) {
      const promise = this.getJson(`${key}/.zattrs`)
        .then(({ _index }) => this._loadColumn(`/${key}/${_index}`))
        .catch((err) => {
          this.dataFrameIndices.delete(key);
          throw err;
        });
      this.dataFrameIndices.set(key, promise);
    }
    return /** @type {Promise<string[]>} */ (this.dataFrameIndices.get(key));
  }

  /**
   * Get the shape of the matrix at a path, for either a dense array or
   * a sparse (csr/csc) group.
   * @param {string} matrixPath
   * @returns {Promise<number[]|undefined>}
   */
  async _loadMatrixShape(matrixPath) {
    const node = await this.openNode(matrixPath);
    if (node instanceof ZarrArray) {
      return node.shape;
    }
    // Sparse matrices: AnnData 0.8+ uses "shape", 0.7 uses "h5sparse_shape".
    return node.attrs?.shape ?? node.attrs?.h5sparse_shape;
  }

  /**
   * Resolve the path to the obs or var dataframe which corresponds to the
   * element at a path. For elements within `raw` (e.g., "raw/X"), the
   * raw-specific dataframe (e.g., "raw/var") is preferred.
   * If it does not exist, the root dataframe (e.g., "var") is used instead,
   * but only if its length matches the corresponding dimension of the raw
   * matrix (`raw/X`, or the layer itself for raw layers like
   * `raw/layers/counts`). Non-raw layers (e.g., `layers/counts`) share the
   * shape of `X`, so they always use the root dataframes.
   * @param {string|undefined} path A path to an element.
   * @param {'obs'|'var'} axis
   * @returns {Promise<string>} The path to the dataframe.
   */
  resolveDataFramePath(path, axis) {
    const prefix = stripLeadingSlash(this.getAnnDataPrefix(path));
    const rootDfPath = `${prefix}${axis}`;
    if (!this.isRawPath(path)) {
      return Promise.resolve(rootDfPath);
    }
    const rawDfPath = `${prefix}${RAW_PREFIX}${axis}`;
    const rawMatrixPath = this._getRawMatrixPath(/** @type {string} */ (path));
    // The fallback is validated against a specific matrix,
    // so the resolution is cached per dataframe and matrix.
    const cacheKey = `${rawDfPath}::${rawMatrixPath}`;
    if (!this.dataFramePaths.has(cacheKey)) {
      const promise = (async () => {
        try {
          await this.getJson(`${rawDfPath}/.zattrs`);
          return rawDfPath;
        } catch (e) {
          if (!isNodeNotFoundError(e)) {
            throw e;
          }
        }
        // The raw-specific dataframe does not exist,
        // so try to fall back to the root dataframe.
        // Note: AnnData does not store raw/obs, since raw shares obs with the
        // root AnnData object, so this is the typical case for obs.
        const [rawShape, rootIndex] = await Promise.all([
          this._loadMatrixShape(rawMatrixPath),
          this._loadDataFrameIndexAt(rootDfPath),
        ]);
        const axisLength = rawShape?.[axis === 'obs' ? 0 : 1];
        if (axisLength !== rootIndex.length) {
          throw new Error(`Unable to determine the ${axis} index for "${path}": "${rawDfPath}" does not exist, and the length of "${rootDfPath}" (${rootIndex.length}) does not match the ${axis === 'obs' ? 'number of rows' : 'number of columns'} of "${rawMatrixPath}" (${axisLength}).`);
        }
        return rootDfPath;
      })().catch((err) => {
        this.dataFramePaths.delete(cacheKey);
        throw err;
      });
      this.dataFramePaths.set(cacheKey, promise);
    }
    return /** @type {Promise<string>} */ (this.dataFramePaths.get(cacheKey));
  }

  /**
   * Class method for loading the obs index.
   * @param {string|undefined} path The path to the element for which the
   * obs index is being loaded, like "obsm/X_umap" or "raw/X".
   * @returns {Promise<string[]>} An promise for a zarr array
   * containing the indices.
   */
  async loadObsIndex(path = undefined) {
    const dfPath = await this.resolveDataFramePath(path, 'obs');
    return this._loadDataFrameIndexAt(dfPath);
  }

  /**
   * Class method for loading the obs index.
   * @param {string|undefined} path Used by subclasses.
   * @returns {Promise<string[]>} An promise for a zarr array
   * containing the indices.
   */
  loadDataFrameIndex(
    // eslint-disable-next-line no-unused-vars
    path = undefined,
  ) {
    const dfPath = path ? dirname(path) : '';
    return this.getJson(`${dfPath}/.zattrs`)
      .then(({ _index }) => this._loadColumn(`${dfPath.length > 0 ? '/' : ''}${dfPath}/${_index}`));
  }

  /**
   * Class method for loading the var index.
   * @param {string|undefined} path The path to the element for which the
   * var index is being loaded, like "X" or "raw/X".
   * @returns {Promise<string[]>} An promise for a zarr array containing the indices.
   */
  async loadVarIndex(path = undefined) {
    const dfPath = await this.resolveDataFramePath(path, 'var');
    return this._loadDataFrameIndexAt(dfPath);
  }

  /**
   * Class method for loading the var alias.
   * @param {string} varPath The path to the var column containing the aliases.
   * @param {string|undefined} matrixPath The path to the matrix whose
   * columns are being aliased.
   * @returns {Promise<string[]>} An promise for a zarr array containing the aliased names.
   */
  loadVarAlias(varPath, matrixPath = undefined) {
    const key = `${varPath}::${matrixPath}`;
    if (!this.varAliases.has(key)) {
      const promise = Promise.all([
        this.loadVarColumns([varPath]),
        this.loadVarIndex(matrixPath ?? varPath),
      ]).then(([[varAliasData], index]) => (
        /** @type {string[]} */ (varAliasData).map(
          /** @type {(val: string, ind: number) => string} */
          (val, ind) => (val ? val.concat(` (${index[ind]})`) : index[ind]),
        )
      )).catch((err) => {
        this.varAliases.delete(key);
        throw err;
      });
      this.varAliases.set(key, promise);
    }
    return /** @type {Promise<string[]>} */ (this.varAliases.get(key));
  }

  /**
   *
   * @param {string} path
   * @returns {Promise<object>}
   */
  async _loadAttrs(path) {
    return this.getJson(`${path}/.zattrs`);
  }

  /**
   *
   * @param {string} path
   * @returns {Promise<string>}
   */
  async _loadString(path) {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const {
        'encoding-type': encodingType,
        'encoding-version': encodingVersion,
      } = zattrs;

      if (encodingType === 'string' && encodingVersion === '0.2.0') {
        const arr = await this.openArray(path);
        // TODO: Use zarrGet once it supports zero-dimensional array access.
        const { data } = /** @type {{ data: ByteStringArray }} */ (await arr.getChunk([]));
        return data.get(0);
      }
      throw new Error(`Unsupported encoding type ${encodingType} and version ${encodingVersion} in AnnDataSource._loadString`);
    }
    throw new Error('Keys for encoding-type or encoding-version not found in AnnDataSource._loadString');
  }

  /**
   *
   * @param {string} path
   * @returns {Promise<string[]>}
   */
  async _loadStringArray(path) {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const { 'encoding-type': encodingType, 'encoding-version': encodingVersion } = zattrs;

      if (encodingType === 'string-array' && encodingVersion === '0.2.0') {
        return this.getFlatArrDecompressed(path);
      }
      throw new Error(`Unsupported encoding type ${encodingType} and version ${encodingVersion} in AnnDataSource._loadStringArray`);
    }
    throw new Error('Keys for encoding-type or encoding-version not found in AnnDataSource._loadString');
  }

  /**
   *
   * @param {string} path
   * @returns
   */
  async _loadElement(path) {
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

  /**
   *
   * @param {string} path
   * @param {string[]} keys
   * @returns
   */
  async _loadDict(path, keys) {
    const zattrs = await this._loadAttrs(path);
    if ('encoding-type' in zattrs && 'encoding-version' in zattrs) {
      const {
        'encoding-type': encodingType,
        'encoding-version': encodingVersion,
      } = zattrs;

      if (encodingType === 'dict' && encodingVersion === '0.1.0') {
        /** @type {{ [k: string]: string|string[]|null|undefined }} */
        const result = {};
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
