/* eslint-disable no-underscore-dangle */
import { open as zarrOpen, get as zarrGet, slice } from 'zarrita';
import { createZarrArrayAdapter, UNCACHED_READ, getBytesPerElement } from '@vitessce/zarr-utils';
import type { ReadOptions } from '@vitessce/zarr-utils';
import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import type { z, obsFeatureMatrixAnndataSchema } from '@vitessce/schemas';
import { MatrixTooLargeError } from '@vitessce/error';
import { log } from '@vitessce/globals';
import {
  commaNumber,
  formatBytes,
  exceedsAllocationBudget,
  getAllocationBudgetBytes,
} from '@vitessce/utils';
import type AnnDataSource from '../AnnDataSource.js';
import type { ZarrSourceArray } from '../ZarrDataSource.js';
import {
  maybeDowncastInt64,
  concatenateColumnVectors,
  bigInt64ToNumberArray,
  extractCsrColumns,
  createLimiter,
  toNumericArray,
} from './utils.js';
import type { NumberTypedArray } from './utils.js';

const SPARSE_DOCS_URL = 'https://vitessce.io/docs/data-troubleshooting/#anndata-zarr-obsfeaturematrix-with-sparse-matrices';
const TOO_LARGE_DOCS_URL = 'https://vitessce.io/docs/data-troubleshooting/#my-obsfeaturematrix-is-too-large-to-render-everything';

// Above this estimated download, a CSR feature selection logs a warning (once per
// loader), so that a permitted-but-slow scan is not silent.
const CSR_SCAN_WARN_BYTES = 256 * (2 ** 20);
// Chunk reads kept in flight while scanning a CSR matrix.
const CSR_SCAN_PREFETCH = 4;
// Concurrent slice reads when selecting many features from a CSC matrix.
const CSC_READ_CONCURRENCY = 8;
// A scan visits each chunk once, so its reads bypass the store-level cache rather
// than pinning the whole array in it.
const SCAN_READ_OPTS: ReadOptions = { [UNCACHED_READ]: true };

// Put array of data into an object,
// to match the expected format of the
// value returned from the load function.
const toObject = <T>(data: T): { data: T } => ({ data });

// Matches paths to elements within the raw attribute of an AnnData object,
// like "raw/X", "raw/layers/counts", or "mod/rna/raw/X".
const RAW_PATH_REGEX = /(^|\/)raw\//;

const describeShape = (shape: number[]) => `[${shape.join(', ')}]`;
const describeBytes = (bytes: number) => (
  Number.isFinite(bytes) ? formatBytes(bytes) : 'more memory than can be addressed'
);

function fullMatrixMessage({
  path, shape, description, bytes,
}: { path: string; shape: number[]; description: string; bytes: number }): string {
  return `Loading the full observation-by-feature matrix at "${path}" (shape ${describeShape(shape)}, ${description}) needs about ${describeBytes(bytes)} of memory, more than this browser's ~${formatBytes(getAllocationBudgetBytes())} budget. Load a subset of features with the "initialFeatureFilterPath" option (or a smaller subset, if one is already set), or point "path" at a smaller matrix, for example in obsm, together with "featureFilterPath". See ${TOO_LARGE_DOCS_URL}`;
}

function csrScanMessage({
  path, shape, nnz, bytes,
}: { path: string; shape: number[]; nnz: number; bytes: number }): string {
  return `Selecting features from the csr_matrix at "${path}" (shape ${describeShape(shape)}, ${commaNumber(nnz)} stored values) requires scanning about ${describeBytes(bytes)} of "indices" and "data" per selection, more than this browser's ~${formatBytes(getAllocationBudgetBytes())} budget. Store the matrix as csc_matrix (adata.X = scipy.sparse.csc_matrix(adata.X)) so that individual features can be read without scanning the whole matrix. See ${SPARSE_DOCS_URL}`;
}

/**
 * Whether an error is the RangeError thrown for a typed array that is too large
 * or whose buffer could not be allocated. Checked by name as well as by class,
 * since the error may originate in another realm.
 * @param e A caught error.
 * @returns True for an allocation failure.
 */
function isAllocationFailure(e: unknown): e is Error {
  // Not instanceof Object, which is false for an object from another realm.
  return e instanceof RangeError
    || (typeof e === 'object' && e !== null && 'name' in e && e.name === 'RangeError');
}

/**
 * Run an allocation, converting an allocation failure into a
 * MatrixTooLargeError that explains which matrix was being loaded and what to
 * do about it.
 * @param allocate A function performing the allocation.
 * @param message The descriptive message to use on failure.
 * @returns The allocation result.
 */
function allocateOrThrow<T>(allocate: () => T, message: string): T {
  try {
    return allocate();
  } catch (e) {
    if (isAllocationFailure(e)) {
      throw new MatrixTooLargeError(`${message} (${e.message})`);
    }
    throw e;
  }
}

/**
 * Get a two-dimensional shape.
 * @param value A shape from zarr attributes or an array.
 * @returns The shape, or undefined when the value is not a 2D shape.
 */
function toMatrixShape(value: unknown): [number, number] | undefined {
  if (Array.isArray(value) && value.length === 2) {
    const [numRows, numCols] = value;
    if (typeof numRows === 'number' && typeof numCols === 'number') {
      return [numRows, numCols];
    }
  }
  return undefined;
}

type MatrixZattrs = {
  encodingType: string | undefined;
  /** From the attributes of a sparse matrix group. */
  shape: [number, number] | undefined;
};

type SparseArrays = [indptr: ZarrSourceArray, indices: ZarrSourceArray, data: ZarrSourceArray];

/** The values that ObsFeatureMatrixAnndataLoader memoizes, by key. */
type MemoValues = {
  filteredGeneNames: string[];
  obsIndex: string[];
  matrixZattrs: MatrixZattrs;
  sparseArrays: SparseArrays;
  denseArray: ZarrSourceArray;
  indptr: ArrayLike<number>;
  sparseMatrix: Float32Array;
  denseMatrix: NumberTypedArray;
  cellXGene: { data: NumberTypedArray };
};

type CsrRequest = {
  promise: Promise<Float32Array>;
  resolve: (column: Float32Array) => void;
  reject: (reason: unknown) => void;
};

/**
 * Loader for converting zarr into the a cell x gene matrix for use in Genes/Heatmap components.
 */
export default class ObsFeatureMatrixAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  // geneAlias is not in the schema. It is read for configs that skip validation.
  declare options: z.infer<typeof obsFeatureMatrixAnndataSchema> & { geneAlias?: string };

  memos: { [K in keyof MemoValues]?: Promise<MemoValues[K]> } = {};

  _csrScanning = false;

  _csrFlushScheduled = false;

  _csrPending = new Set<number>();

  _csrInflight = new Map<number, CsrRequest>();

  _warned = new Set<string>();

  getOptions(): ObsFeatureMatrixAnndataLoader['options'] {
    return this.options;
  }

  /**
   * Memoize the promise returned by `factory` on this loader under `key`. A
   * rejected promise is dropped again, so that a later call (for example a
   * react-query retry) re-runs the work instead of re-awaiting a dead promise.
   * @param key The key to store the promise under.
   * @param factory Creates the promise on first use.
   * @returns The memoized promise.
   */
  _memoized<K extends keyof MemoValues>(
    key: K, factory: () => Promise<MemoValues[K]>,
  ): Promise<MemoValues[K]> {
    const memo = this.memos[key];
    if (memo) {
      return memo;
    }
    const promise = Promise.resolve().then(factory).catch((err) => {
      delete this.memos[key];
      throw err;
    });
    // A mapped type over K lets TypeScript relate memos[key] to MemoValues[K].
    const { memos }: { memos: { [P in K]?: Promise<MemoValues[P]> } } = this;
    memos[key] = promise;
    return promise;
  }

  /**
   * Log a warning at most once per loader for a given topic.
   * @param topic A key identifying the warning.
   * @param message The warning message.
   */
  _warnOnce(topic: string, message: string): void {
    if (!this._warned.has(topic)) {
      this._warned.add(topic);
      log.warn(message);
    }
  }

  /**
   * Class method for loading the genes list from AnnData.var,
   * filtered if a there is a `geneFilterZarr` present in the view config.
   * @returns A promise for the zarr array contianing the gene names.
   */
  loadFilteredGeneNames(): Promise<string[]> {
    return this._memoized('filteredGeneNames', async () => {
      const { path, featureFilterPath: geneFilterZarr, geneAlias } = this.getOptions();
      const [geneNames, geneFilter] = await Promise.all([
        geneAlias
          ? this.dataSource.loadVarAlias(geneAlias, path)
          : this.dataSource.loadVarIndex(path),
        geneFilterZarr ? this.dataSource.getFlatArrDecompressed(geneFilterZarr) : null,
      ]);
      const filteredGeneNames = geneFilter
        ? geneNames.filter((_, j) => geneFilter[j])
        : geneNames;
      if (RAW_PATH_REGEX.test(path)) {
        // A raw matrix can have different features than X. When raw/var is
        // missing, the root var is used, which is only valid if it matches.
        const [, numCols] = await this._loadMatrixShape();
        if (filteredGeneNames.length !== numCols) {
          throw new Error(`The number of features (${filteredGeneNames.length}) does not match the number of columns (${numCols}) of the matrix at "${path}". Note: when "raw/var" is missing, the root "var" is used for matrices within "raw".`);
        }
      }
      return filteredGeneNames;
    });
  }

  /**
   * Load the obs index for the matrix.
   * @returns A promise for the obs index.
   */
  loadObsIndex(): Promise<string[]> {
    return this._memoized('obsIndex', async () => {
      const { path } = this.getOptions();
      const obsIndex = await this.dataSource.loadObsIndex(path);
      if (RAW_PATH_REGEX.test(path)) {
        // A raw matrix can have different observations than X. When raw/obs is
        // missing, the root obs is used, which is only valid if it matches.
        const [numRows] = await this._loadMatrixShape();
        if (obsIndex.length !== numRows) {
          throw new Error(`The number of observations (${obsIndex.length}) does not match the number of rows (${numRows}) of the matrix at "${path}". Note: when "raw/obs" is missing, the root "obs" is used for matrices within "raw".`);
        }
      }
      return obsIndex;
    });
  }

  /**
   * Load the shape of the matrix, from the attributes of a sparse
   * matrix group (AnnData 0.8+ uses "shape", 0.7 uses "h5sparse_shape"),
   * or from the dense array itself.
   * @returns The shape.
   */
  async _loadMatrixShape(): Promise<[number, number]> {
    const { shape } = await this._loadMatrixZattrs();
    if (shape) {
      return shape;
    }
    const denseShape = toMatrixShape((await this._openDenseArray()).shape);
    if (!denseShape) {
      throw new Error(`Expected a two-dimensional matrix at "${this.getOptions().path}".`);
    }
    return denseShape;
  }

  /**
   * Class method for loading a filtered subset of the genes list
   * @param filterZarr A location in the zarr store to fetch a boolean array from.
   * @returns A list of filtered genes.
   */
  async _getFilteredGenes(filterZarr: string): Promise<string[]> {
    const filter = await this.dataSource.getFlatArrDecompressed(filterZarr);
    const geneNames = await this.loadFilteredGeneNames();
    const genes = geneNames.filter((_, i) => filter[i]);
    return genes;
  }

  /**
   * Class method for getting the integer indices of a selection of genes within a list.
   * @param selection A list of gene names.
   * @returns A list of integer indices (-1 for genes that are not present).
   */
  async _getGeneIndices(selection: string[]): Promise<number[]> {
    const geneNames = await this.loadFilteredGeneNames();
    return selection.map(gene => geneNames.indexOf(gene));
  }

  /**
   * Class method for getting the number of cells i.e entries in `obs`.
   * @returns The number of cells.
   */
  async _getNumCells(): Promise<number> {
    const cells = await this.loadObsIndex();
    return cells.length;
  }

  /**
   * Load the attributes of the matrix group or array (encoding type, and the
   * shape for sparse encodings).
   * @returns The attributes.
   */
  _loadMatrixZattrs(): Promise<MatrixZattrs> {
    return this._memoized('matrixZattrs', async () => {
      const { path: matrix } = this.getOptions();
      const {
        'encoding-type': encodingType,
        shape,
        h5sparse_shape: h5sparseShape,
      } = await this.dataSource.getJson(`${matrix}/.zattrs`);
      return {
        encodingType: typeof encodingType === 'string' ? encodingType : undefined,
        // AnnData 0.8+ uses "shape", 0.7 uses "h5sparse_shape".
        shape: toMatrixShape(shape) ?? toMatrixShape(h5sparseShape),
      };
    });
  }

  /**
   * Class method for opening the sparse matrix arrays in zarr.
   * @returns The opened indptr, indices, and data arrays.
   */
  _openSparseArrays(): Promise<SparseArrays> {
    return this._memoized('sparseArrays', async () => {
      const { path: matrix } = this.getOptions();
      const { storeRoot } = this.dataSource;
      const [indptr, indices, data] = await Promise.all(
        ['indptr', 'indices', 'data'].map(name => zarrOpen(
          storeRoot.resolve(`${matrix}/${name}`), { kind: 'array' },
        )),
      );
      return [indptr, indices, data];
    });
  }

  /**
   * Open the dense matrix array in zarr.
   * @returns The opened zarr array.
   */
  _openDenseArray(): Promise<ZarrSourceArray> {
    return this._memoized('denseArray', () => {
      const { path: matrix } = this.getOptions();
      const { storeRoot } = this.dataSource;
      return zarrOpen(storeRoot.resolve(matrix), { kind: 'array' });
    });
  }

  /**
   * Load the sparse `indptr` array once, as plain numbers. Its values are
   * bounded by nnz and can exceed 2^31, so int64 is converted without truncation.
   * @returns The row (CSR) or column (CSC) pointers.
   */
  _loadIndptr(): Promise<ArrayLike<number>> {
    return this._memoized('indptr', async () => {
      const [indptrArr] = await this._openSparseArrays();
      const { data } = await zarrGet(indptrArr);
      return bigInt64ToNumberArray(toNumericArray(data, indptrArr.path));
    });
  }

  /**
   * The column to report for a feature that is not in the matrix: zeros, with
   * a warning. This matches what the CSC route always did, and keeps a feature
   * selection shared across datasets from failing in the ones that lack a gene.
   * @param name The feature name.
   * @param numRows The number of observations.
   * @returns An all-zero column.
   */
  _missingFeatureColumn(name: string, numRows: number): Float32Array {
    const { path } = this.getOptions();
    log.warn(`Feature "${name}" was not found in the observation-by-feature matrix at "${path}"; its values are reported as zeros.`);
    return new Float32Array(numRows);
  }

  /**
   * Class method for loading a gene selection from a CSC matrix.
   * @param selection A list of gene names whose data should be fetched.
   * @returns A Promise.all array of promises containing Float32Arrays, one per selection.
   */
  async _loadCSCGeneSelection(selection: string[]): Promise<Float32Array[]> {
    const indices = await this._getGeneIndices(selection);
    const [, indexArr, dataArr] = await this._openSparseArrays();
    const [indptr, shape] = await Promise.all([
      this._loadIndptr(),
      this._loadMatrixShape(),
    ]);
    const numRows = shape[0];
    const limit = createLimiter(CSC_READ_CONCURRENCY);
    return Promise.all(
      indices.map(async (index, i) => {
        if (index < 0) {
          return this._missingFeatureColumn(selection[i], numRows);
        }
        const start = indptr[index];
        const end = indptr[index + 1];
        const geneData = new Float32Array(numRows);
        // If there is no change in the column pointer, then the column is all zeros.
        if (start === end) {
          return geneData;
        }
        const [{ data: rowIndices }, { data: values }] = await Promise.all([
          limit(() => zarrGet(indexArr, [slice(start, end)])),
          limit(() => zarrGet(dataArr, [slice(start, end)])),
        ]);
        const rows = bigInt64ToNumberArray(toNumericArray(rowIndices, indexArr.path));
        const vals = bigInt64ToNumberArray(toNumericArray(values, dataArr.path));
        for (let r = 0; r < rows.length; r += 1) {
          geneData[rows[r]] = vals[r];
        }
        return geneData;
      }),
    );
  }

  /**
   * Class method for loading a gene selection from a CSR matrix.
   *
   * CSR has no per-column slice, so the requested columns are gathered by one
   * chunk-wise scan of `indices`/`data` (see extractCsrColumns); the matrix is
   * never densified. Concurrent selections on this loader share a single scan.
   * @param selection A list of gene names whose data should be fetched.
   * @returns A Promise.all array of promises containing Float32Arrays, one per selection.
   */
  async _loadCSRGeneSelection(selection: string[]): Promise<Float32Array[]> {
    const indices = await this._getGeneIndices(selection);
    const [, indexArr, dataArr] = await this._openSparseArrays();
    const shape = await this._loadMatrixShape();
    const { path } = this.getOptions();
    const nnz = indexArr.shape[0];
    const bytesPerEntry = getBytesPerElement(indexArr.dtype) + getBytesPerElement(dataArr.dtype);
    // Every selection reads all of `indices` and most of `data`; refuse when that
    // is beyond what a browser can reasonably move, before reading any chunk.
    const scanBytes = nnz * bytesPerEntry;
    if (exceedsAllocationBudget(scanBytes)) {
      throw new MatrixTooLargeError(csrScanMessage({
        path, shape, nnz, bytes: scanBytes,
      }));
    }
    const numRows = shape[0];
    const numRequested = new Set(indices.filter(index => index >= 0)).size;
    // Memory held during the scan: chunks in flight, the pointers, and the outputs.
    const workingSetBytes = CSR_SCAN_PREFETCH * indexArr.chunks[0] * bytesPerEntry
      + (numRows + 1) * 8
      + numRows * 4 * numRequested;
    if (exceedsAllocationBudget(workingSetBytes)) {
      throw new MatrixTooLargeError(csrScanMessage({
        path, shape, nnz, bytes: workingSetBytes,
      }));
    }
    if (scanBytes > CSR_SCAN_WARN_BYTES) {
      this._warnOnce('csrScan', `Selecting features from the csr_matrix at "${path}" scans about ${formatBytes(scanBytes)} of "indices" and "data" per selection. Store the matrix as csc_matrix so that individual features can be read directly. See ${SPARSE_DOCS_URL}`);
    }
    return Promise.all(
      indices.map((index, i) => (
        index < 0
          ? this._missingFeatureColumn(selection[i], numRows)
          : this._requestCsrColumn(index)
      )),
    );
  }

  /**
   * Request one CSR column. Requests are collected and served by a single scan
   * per batch, so that the one-query-per-feature pattern of the data hooks does
   * not scan the matrix once per feature.
   * @param col The column index.
   * @returns The column.
   */
  _requestCsrColumn(col: number): Promise<Float32Array> {
    const existing = this._csrInflight.get(col);
    if (existing) {
      return existing.promise;
    }
    const { promise, resolve, reject } = Promise.withResolvers<Float32Array>();
    this._csrInflight.set(col, { promise, resolve, reject });
    this._csrPending.add(col);
    this._scheduleCsrFlush();
    return promise;
  }

  _scheduleCsrFlush(): void {
    if (this._csrFlushScheduled || this._csrScanning) {
      return;
    }
    this._csrFlushScheduled = true;
    // A macrotask, so that every caller in the same burst has enqueued its columns
    // regardless of how many awaits it went through to get here.
    setTimeout(() => {
      this._csrFlushScheduled = false;
      this._flushCsrScan();
    }, 0);
  }

  async _flushCsrScan(): Promise<void> {
    if (this._csrScanning || this._csrPending.size === 0) {
      return;
    }
    const cols = Array.from(this._csrPending);
    this._csrPending.clear();
    this._csrScanning = true;
    try {
      const columns = await this._scanCsrColumns(cols);
      cols.forEach((col, i) => this._csrInflight.get(col)?.resolve(columns[i]));
    } catch (err) {
      cols.forEach(col => this._csrInflight.get(col)?.reject(err));
    } finally {
      cols.forEach(col => this._csrInflight.delete(col));
      this._csrScanning = false;
      if (this._csrPending.size > 0) {
        // Columns requested while this scan ran form the next one.
        this._scheduleCsrFlush();
      }
    }
  }

  /**
   * Scan the CSR `indices`/`data` arrays once for the given columns.
   * @param cols Unique column indices.
   * @returns One column per entry of cols.
   */
  async _scanCsrColumns(cols: number[]): Promise<Float32Array[]> {
    const [, indexArr, dataArr] = await this._openSparseArrays();
    const [indptr, shape] = await Promise.all([
      this._loadIndptr(),
      this._loadMatrixShape(),
    ]);
    const nnz = indexArr.shape[0];
    const chunkSize = indexArr.chunks[0];
    const getIndicesChunk = (c: number) => indexArr.getChunk([c], SCAN_READ_OPTS)
      .then(chunk => toNumericArray(chunk.data, indexArr.path));
    // AnnData writes `data` with the same chunks as `indices`; if a store does not,
    // read the matching element range instead of a chunk.
    const getDataChunk = dataArr.chunks[0] === chunkSize
      ? (c: number) => dataArr.getChunk([c], SCAN_READ_OPTS)
        .then(chunk => toNumericArray(chunk.data, dataArr.path))
      : (c: number) => zarrGet(
        dataArr,
        [slice(c * chunkSize, Math.min(nnz, (c + 1) * chunkSize))],
        { opts: SCAN_READ_OPTS },
      ).then(chunk => toNumericArray(chunk.data, dataArr.path));
    return extractCsrColumns({
      indptr,
      numRows: shape[0],
      numCols: shape[1],
      colIndices: cols,
      nnz,
      chunkSize,
      getIndicesChunk,
      getDataChunk,
      prefetch: CSR_SCAN_PREFETCH,
    });
  }

  /**
   * Class method for loading a full sparse (CSR or CSC) matrix from zarr into a
   * dense row-major Float32Array.
   * @param encodingType Either 'csr_matrix' or 'csc_matrix'.
   * @returns The dense matrix.
   */
  _loadSparseCellXGene(encodingType: string): Promise<Float32Array> {
    return this._memoized('sparseMatrix', async () => {
      const { path } = this.getOptions();
      const [[indptrArr, indexArr, dataArr], shape] = await Promise.all([
        this._openSparseArrays(),
        this._loadMatrixShape(),
      ]);
      const nnz = indexArr.shape[0];
      const bytes = 4 * shape[0] * shape[1]
        + nnz * (getBytesPerElement(indexArr.dtype) + getBytesPerElement(dataArr.dtype))
        + indptrArr.shape[0] * getBytesPerElement(indptrArr.dtype);
      const message = fullMatrixMessage({
        path, shape, description: encodingType, bytes,
      });
      if (exceedsAllocationBudget(bytes)) {
        // Attempt anyway: the budget is a heuristic, and a failed allocation is
        // reported descriptively below.
        this._warnOnce('fullMatrix', message);
      }
      const numCols = shape[1];
      // Allocate before downloading, so that a matrix too large to hold fails
      // right away instead of after fetching every stored value.
      const matrix = allocateOrThrow(() => new Float32Array(shape[0] * numCols), message);
      const [indptr, indices, values] = await Promise.all([
        this._loadIndptr(),
        zarrGet(indexArr)
          .then(({ data }) => bigInt64ToNumberArray(toNumericArray(data, indexArr.path))),
        zarrGet(dataArr)
          .then(({ data }) => bigInt64ToNumberArray(toNumericArray(data, dataArr.path))),
      ]);
      const numPointers = indptr.length - 1;
      if (encodingType === 'csr_matrix') {
        const numRows = Math.min(shape[0], numPointers);
        for (let row = 0; row < numRows; row += 1) {
          for (let k = indptr[row]; k < indptr[row + 1]; k += 1) {
            matrix[row * numCols + indices[k]] = values[k];
          }
        }
      } else {
        const numStoredCols = Math.min(numCols, numPointers);
        for (let col = 0; col < numStoredCols; col += 1) {
          for (let k = indptr[col]; k < indptr[col + 1]; k += 1) {
            matrix[indices[k] * numCols + col] = values[k];
          }
        }
      }
      return matrix;
    });
  }

  /**
   * Class method for loading a full dense matrix from zarr.
   * @returns The matrix, in the array's own dtype
   * (int64 downcast to int32).
   */
  _loadDenseCellXGene(): Promise<NumberTypedArray> {
    return this._memoized('denseMatrix', async () => {
      const { path } = this.getOptions();
      const z = await this._openDenseArray();
      const bytes = getBytesPerElement(z.dtype) * z.shape[0] * z.shape[1];
      const message = fullMatrixMessage({
        path, shape: z.shape, description: `dense ${z.dtype}`, bytes,
      });
      if (exceedsAllocationBudget(bytes)) {
        this._warnOnce('fullMatrix', message);
      }
      let data: unknown;
      try {
        // zarrita allocates the whole selection up front.
        ({ data } = await createZarrArrayAdapter(z).getRaw(null));
      } catch (e) {
        if (isAllocationFailure(e)) {
          throw new MatrixTooLargeError(`${message} (${e.message})`);
        }
        throw e;
      }
      return bigInt64ToNumberArray(maybeDowncastInt64(toNumericArray(data, path)));
    });
  }

  /**
   * Class method for loading the cell x gene matrix.
   * @returns A promise for the zarr array contianing the cell x gene data.
   */
  loadCellXGene(): Promise<{ data: NumberTypedArray }> {
    return this._memoized('cellXGene', () => this._loadCellXGeneUncached());
  }

  async _loadCellXGeneUncached(): Promise<{ data: NumberTypedArray }> {
    const { path, initialFeatureFilterPath: matrixGeneFilter } = this.getOptions();
    const { encodingType } = await this._loadMatrixZattrs();
    if (matrixGeneFilter) {
      // Only the filtered features are needed, so read them as columns whatever
      // the encoding; this never densifies the full matrix.
      const genes = await this._getFilteredGenes(matrixGeneFilter);
      if (genes.length === 0) {
        return toObject(new Float32Array(0));
      }
      const numRows = await this._getNumCells();
      // The per-feature columns plus their interleaved copy.
      const bytes = 2 * 4 * numRows * genes.length;
      const message = fullMatrixMessage({
        path,
        shape: [numRows, genes.length],
        description: `${encodingType || 'dense'}, ${genes.length} filtered features`,
        bytes,
      });
      if (exceedsAllocationBudget(bytes)) {
        this._warnOnce('fullMatrix', message);
      }
      const { data } = await this.loadGeneSelection({ selection: genes });
      return toObject(allocateOrThrow(() => concatenateColumnVectors(data), message));
    }
    if (encodingType === 'csr_matrix' || encodingType === 'csc_matrix') {
      return toObject(await this._loadSparseCellXGene(encodingType));
    }
    return toObject(await this._loadDenseCellXGene());
  }

  /**
   * Class method for loading a gene selection.
   * @param args.selection A list of gene names whose data should be fetched.
   * @returns An object whose data is an array of gene expression data.
   */
  async loadGeneSelection(
    { selection }: { selection: string[]; },
  ): Promise<{ data: NumberTypedArray[]; url: null }> {
    const { encodingType } = await this._loadMatrixZattrs();
    let genes: NumberTypedArray[];
    if (encodingType === 'csc_matrix') {
      genes = await this._loadCSCGeneSelection(selection);
    } else if (encodingType === 'csr_matrix') {
      genes = await this._loadCSRGeneSelection(selection);
    } else {
      const [z, indices] = await Promise.all([
        this._openDenseArray(),
        this._getGeneIndices(selection),
      ]);
      // We can index directly into a normal dense array zarr store via `get`.
      genes = await Promise.all(
        indices.map(async (index, i) => {
          if (index < 0) {
            return this._missingFeatureColumn(selection[i], z.shape[0]);
          }
          const { data } = await zarrGet(z, [null, index]);
          return bigInt64ToNumberArray(maybeDowncastInt64(toNumericArray(data, z.path)));
        }),
      );
    }
    return { data: genes, url: null };
  }

  /**
   * Class method for loading only attributes i.e rows and columns
   * @param selection A list of gene names whose data should be fetched.
   * @returns A result whose data contains the row and col labels for the matrix.
   */
  loadAttrs(): Promise<{ data: { rows: string[]; cols: string[] }; url: null }> {
    return Promise.all([this.loadObsIndex(), this.loadFilteredGeneNames()])
      .then((d) => {
        const [cellNames, geneNames] = d;
        const attrs = { rows: cellNames, cols: geneNames };
        return {
          data: attrs,
          url: null,
        };
      });
  }

  async loadInitialFilteredGeneNames(): Promise<string[]> {
    const filteredGeneNames = await this.loadFilteredGeneNames();
    const {
      initialFeatureFilterPath: matrixGeneFilterZarr,
    } = this.getOptions();
    // In order to return the correct gene list with the heatmap data,
    // we need to filter the columns of attrs so it matches the cellXGene data.
    if (matrixGeneFilterZarr) {
      const matrixGeneFilter = await this.dataSource.getFlatArrDecompressed(
        matrixGeneFilterZarr,
      );
      return filteredGeneNames.filter((_, i) => matrixGeneFilter[i]);
    }
    return filteredGeneNames;
  }

  async load(): Promise<LoaderResult<{
    obsIndex: string[];
    featureIndex: string[];
    obsFeatureMatrix: { data: NumberTypedArray };
  }>> {
    const [obsIndex, featureIndex, obsFeatureMatrix] = await Promise.all([
      this.loadObsIndex(),
      this.loadInitialFilteredGeneNames(),
      this.loadCellXGene(),
    ]);
    return new LoaderResult(
      { obsIndex, featureIndex, obsFeatureMatrix },
      null,
    );
  }
}
