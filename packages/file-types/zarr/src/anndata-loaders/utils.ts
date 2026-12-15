import type { TypedArray, NumberDataType, BigintDataType } from 'zarrita';
import type AnnDataSource from '../AnnDataSource.js';

/** The typed arrays of zarr arrays with a numeric dtype. */
export type NumericTypedArray = (
  TypedArray<NumberDataType> | TypedArray<BigintDataType> | Float16Array
);

/** The numeric typed arrays whose values are numbers rather than bigints. */
export type NumberTypedArray = TypedArray<NumberDataType> | Float16Array;

export class IncorrectDataTypeError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'IncorrectDataTypeError';
  }
}

/**
 * Narrow the data of a zarr array to a numeric typed array.
 * @param data The data of a zarr chunk.
 * @param path The array path, for the error message.
 * @returns The same data.
 * @throws IncorrectDataTypeError when the values are strings, booleans or objects.
 */
export function toNumericArray(data: unknown, path: string): NumericTypedArray {
  if (
    data instanceof Int8Array || data instanceof Uint8Array
    || data instanceof Int16Array || data instanceof Uint16Array
    || data instanceof Int32Array || data instanceof Uint32Array
    || data instanceof Float32Array || data instanceof Float64Array
    || data instanceof BigInt64Array || data instanceof BigUint64Array
    // Float16Array is not available in every browser.
    || (typeof Float16Array !== 'undefined' && data instanceof Float16Array)
  ) {
    return data;
  }
  throw new IncorrectDataTypeError(`Expected numeric values in the zarr array at ${path}.`);
}

/**
 * Copy one column out of strided data, keeping the typed array type.
 * @param data The data.
 * @param numRows The number of values to copy.
 * @param offset The position of the first value.
 * @param step The distance between consecutive values.
 * @returns The column.
 */
export function takeStridedColumn(
  data: NumericTypedArray, numRows: number, offset: number, step: number,
): NumericTypedArray {
  // slice() allocates an array of the same type; every value is then overwritten.
  if (data instanceof BigInt64Array || data instanceof BigUint64Array) {
    const col = data.slice(0, numRows);
    for (let i = 0; i < numRows; i += 1) {
      col[i] = data[i * step + offset];
    }
    return col;
  }
  const col = data.slice(0, numRows);
  for (let i = 0; i < numRows; i += 1) {
    col[i] = data[i * step + offset];
  }
  return col;
}

export function convertBigInt64ArrayToInt32Array(arr: unknown): Int32Array {
  if (!(arr instanceof BigInt64Array)) {
    throw new IncorrectDataTypeError('Expected a BigInt64Array');
  }
  const out = new Int32Array(arr.length);
  // Create a view of the BigInt64Array buffer as a Int32Array (2x elements of out)
  const view = new Int32Array(arr.buffer);
  for (let i = 0; i < arr.length; i++) {
    /**
     * Get the lower 32 bits of each 64-bit value.
     *
     * Since each 64-bit value takes up 2 slots in the Int32Array view, we
     * multiply the index by 2 to get the correct position (assuming
     * little-endian).  Note that we are ignoring the upper bits because
     * data will never actually need 64 bits of integer precision.
     * If this comes up someone can open an issue.
     */
    out[i] = view[i * 2];
  }
  return out;
}

/**
 * Downcast int64 values to int32, leaving other arrays unchanged.
 * @param data A typed array.
 * @returns The data, with int64 values as int32.
 */
export function maybeDowncastInt64<T>(data: T): T | Int32Array {
  return data instanceof BigInt64Array ? convertBigInt64ArrayToInt32Array(data) : data;
}

/**
 * Interleave columns into one row-major array.
 * @param arr The columns, each with one value per row.
 * @returns The row-major values.
 */
export function concatenateColumnVectors(arr: ArrayLike<number>[]): Float32Array {
  const numCols = arr.length;
  const numRows = arr[0].length;
  const out = new Float32Array(numCols * numRows);
  for (let i = 0; i < numCols; i += 1) {
    for (let j = 0; j < numRows; j += 1) {
      out[j * numCols + i] = arr[i][j];
    }
  }
  return out;
}

/**
 * Convert a 64-bit integer array to a Float64Array of plain numbers, exact
 * below 2^53. Unlike maybeDowncastInt64 this keeps the high bits, so it is safe
 * for values that can exceed 2^31, such as sparse `indptr` entries (bounded by
 * nnz). Other arrays pass through unchanged.
 * @param data A typed array.
 * @returns A number-valued array.
 */
export function bigInt64ToNumberArray<T extends NumberTypedArray | ArrayLike<number>>(
  data: T | TypedArray<BigintDataType>,
): T | Float64Array {
  if (data instanceof BigInt64Array || data instanceof BigUint64Array) {
    const out = new Float64Array(data.length);
    for (let i = 0; i < data.length; i += 1) {
      out[i] = Number(data[i]);
    }
    return out;
  }
  return data;
}

/**
 * Load a numeric dataframe column as a Float64Array.
 * Float64 keeps small values, such as p-values, from rounding to zero
 * when a transformation is inverted.
 * @param dataSource The AnnData source.
 * @param path The path to the column.
 * @returns The values.
 */
export async function loadNumericColumn(
  dataSource: AnnDataSource, path: string,
): Promise<Float64Array> {
  const { data } = await dataSource.loadNumeric(path);
  return Float64Array.from(bigInt64ToNumberArray(toNumericArray(data, path)));
}

/**
 * Create a function that runs async tasks with bounded concurrency.
 * @param concurrency Maximum number of tasks in flight.
 * @returns A scheduler.
 */
export function createLimiter(concurrency: number): <T>(task: () => Promise<T>) => Promise<T> {
  let active = 0;
  const queue: {
    task: () => Promise<unknown>;
    resolve: (value: unknown) => void;
    reject: (reason: unknown) => void;
  }[] = [];
  const next = () => {
    if (active >= concurrency || queue.length === 0) {
      return;
    }
    const item = queue.shift();
    if (!item) {
      return;
    }
    active += 1;
    const { task, resolve, reject } = item;
    task().then(resolve, reject).finally(() => {
      active -= 1;
      next();
    });
  };
  return <T>(task: () => Promise<T>) => new Promise<T>((resolve, reject) => {
    queue.push({
      task,
      // Each task resolves its own promise, so the value has the task's type.
      resolve: value => resolve(value as T),
      reject,
    });
    next();
  });
}

/**
 * Extract dense columns from a CSR matrix without densifying it.
 *
 * CSR has no per-column index, so the `indices` array is streamed once, chunk by
 * chunk, and every stored value whose column was requested is placed by row.
 * Rows are recovered with a pointer that moves forward over `indptr` as the
 * position in `indices` increases, so the whole pass is O(nnz + numRows). The
 * `data` chunk is fetched only for chunks that contained a hit. Peak memory is a
 * few chunks plus the output columns, independent of nnz.
 *
 * I/O is injected so the traversal can be tested without a store.
 *
 * @param params.indptr Row pointers, number-valued, length numRows + 1.
 * @param params.numRows Number of rows (observations).
 * @param params.numCols Number of columns (features).
 * @param params.colIndices Requested columns, unique and within [0, numCols).
 * @param params.nnz Number of stored values (length of indices/data).
 * @param params.chunkSize Chunk length of the indices and data arrays.
 * Reads one chunk of `indices`; may be padded past nnz, as zarr chunks are.
 * Reads the corresponding chunk of `data`.
 * @param [params.prefetch=4] How many chunk reads to keep in flight.
 * @returns One column per entry of colIndices, length numRows.
 */
export async function extractCsrColumns({
  indptr, numRows, numCols, colIndices, nnz, chunkSize,
  getIndicesChunk, getDataChunk, prefetch = 4,
}: {
  indptr: ArrayLike<number>;
  numRows: number;
  numCols: number;
  colIndices: number[];
  nnz: number;
  chunkSize: number;
  getIndicesChunk: (chunkIndex: number) => Promise<ArrayLike<number | bigint>>;
  getDataChunk: (chunkIndex: number) => Promise<ArrayLike<number | bigint>>;
  prefetch?: number;
}): Promise<Float32Array[]> {
  const out = colIndices.map(() => new Float32Array(numRows));
  if (colIndices.length === 0 || nnz === 0) {
    return out;
  }
  // Column -> output slot, so membership is a typed-array read per stored value.
  const slotByCol = new Int32Array(numCols).fill(-1);
  colIndices.forEach((col, slot) => {
    slotByCol[col] = slot;
  });
  const numChunks = Math.ceil(nnz / chunkSize);
  const limit = createLimiter(Math.max(1, prefetch));
  const pending = new Map<number, Promise<ArrayLike<number | bigint>>>();
  const prefetchChunk = (c: number) => {
    if (c < numChunks && !pending.has(c)) {
      pending.set(c, limit(() => getIndicesChunk(c)));
    }
  };
  for (let c = 0; c < Math.min(prefetch, numChunks); c += 1) {
    prefetchChunk(c);
  }
  const fills: Promise<void>[] = [];
  let row = 0;
  for (let c = 0; c < numChunks; c += 1) {
    prefetchChunk(c + prefetch);
    // eslint-disable-next-line no-await-in-loop
    const idx = await (pending.get(c) ?? getIndicesChunk(c));
    pending.delete(c);
    const base = c * chunkSize;
    // The trailing chunk is padded with the fill value (typically 0, which is
    // also a valid column index), so only positions below nnz are stored values.
    const validLen = Math.min(chunkSize, nnz - base);
    const hitPos: number[] = [];
    const hitRow: number[] = [];
    const hitSlot: number[] = [];
    for (let j = 0; j < validLen; j += 1) {
      const slot = slotByCol[Number(idx[j])];
      if (slot >= 0) {
        const k = base + j;
        // k only increases, so the row pointer never moves backwards.
        while (indptr[row + 1] <= k) {
          row += 1;
        }
        hitPos.push(j);
        hitRow.push(row);
        hitSlot.push(slot);
      }
    }
    if (hitPos.length > 0) {
      fills.push(limit(() => getDataChunk(c)).then((values) => {
        for (let h = 0; h < hitPos.length; h += 1) {
          out[hitSlot[h]][hitRow[h]] = Number(values[hitPos[h]]);
        }
      }));
    }
  }
  await Promise.all(fills);
  return out;
}
