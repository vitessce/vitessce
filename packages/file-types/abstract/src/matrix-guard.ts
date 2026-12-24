import { log } from '@vitessce/globals';
import { MatrixTooLargeError } from '@vitessce/error';
import {
  exceedsAllocationBudget,
  getAllocationBudgetBytes,
  formatBytes,
} from '@vitessce/utils';

type AllocateParams<T> = {
  source: string;
  shape: number[];
  bytesPerElement?: number;
  allocate: () => T;
};

// Checked by name as well as by class: the error may come from another realm.
function isRangeError(e: unknown): e is RangeError {
  return e instanceof RangeError
    || (typeof e === 'object' && e !== null && 'name' in e && e.name === 'RangeError');
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null
    && 'then' in value && typeof value.then === 'function';
}

const TOO_LARGE_DOCS_URL = 'https://vitessce.io/docs/data-troubleshooting/#my-obsfeaturematrix-is-too-large-to-render-everything';

const describeBytes = (bytes: number) => (
  Number.isFinite(bytes) ? formatBytes(bytes) : 'more memory than can be addressed'
);

/**
 * Run a dense observation-by-feature allocation with a size warning and a
 * descriptive failure. When the estimate exceeds the browser's allocation
 * budget a warning is logged and the allocation is still attempted; if the
 * allocation then fails, the RangeError is converted into a MatrixTooLargeError
 * that names the matrix, instead of surfacing far from its cause.
 * @param params.source Where the matrix comes from, e.g. a quoted URL
 * or path (without credentials).
 * @param params.shape [numObservations, numFeatures].
 * @param [params.bytesPerElement=4] Bytes per matrix element.
 * @param params.allocate Performs the allocation, or work (such as a
 * read) that allocates internally. May return a promise.
 * @returns Whatever allocate returns: a value for synchronous callers, a
 * promise for asynchronous ones.
 */
export function allocateDenseMatrix<T>(params: AllocateParams<Promise<T>>): Promise<T>;
export function allocateDenseMatrix<T>(params: AllocateParams<T>): T;
export function allocateDenseMatrix({
  source, shape, bytesPerElement = 4, allocate,
}: AllocateParams<unknown>): unknown {
  const bytes = shape[0] * shape[1] * bytesPerElement;
  const message = `Loading the full observation-by-feature matrix from ${source} (shape [${shape.join(', ')}]) needs about ${describeBytes(bytes)} of memory, more than this browser's ~${formatBytes(getAllocationBudgetBytes())} budget. Consider pointing at a smaller matrix or filtering features. See ${TOO_LARGE_DOCS_URL}`;
  if (exceedsAllocationBudget(bytes)) {
    // Attempt anyway: the budget is a heuristic, and a failed allocation is
    // reported descriptively below.
    log.warn(message);
  }
  const toError = (e: unknown) => (
    isRangeError(e)
      ? new MatrixTooLargeError(`${message} (${e.message})`)
      : e
  );
  try {
    const result = allocate();
    if (isPromiseLike(result)) {
      return result.then(undefined, (e) => { throw toError(e); });
    }
    return result;
  } catch (e) {
    throw toError(e);
  }
}
