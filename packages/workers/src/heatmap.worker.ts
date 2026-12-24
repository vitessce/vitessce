/* eslint-disable no-restricted-globals */
import { getGeneByCellTile, getCellByGeneTile } from './heatmap.js';
import type { TileParams } from './heatmap.js';

type GetTileParams = Omit<TileParams, 'numCells' | 'numGenes'> & {
  curr: string;
  cols: string[];
  data: ArrayBuffer;
  transpose: boolean;
};

/**
 * Map a gene expression matrix onto multiple square array tiles,
 * taking into account the ordering/selection of cells.
 * @param params.curr The current task uuid.
 * @param params.tileI The row index of the tile.
 * @param params.tileJ The column index of the tile.
 * @param params.tileSize How many entries along each tile axis?
 * @param params.cellOrdering The current ordering of cells.
 * @param params.cols The name of each column (gene ID).
 * Does not take transpose into account (always genes).
 * @param params.data The array buffer.
 * Need to transfer back to main thread when done.
 * @param params.transpose Is the heatmap transposed?
 * @param params.expressionRowLookUp A lookup table for the array index of a given cell.
 * This is needed for performance reasons instead of calling `indexOf` repeatedly.
 * @param params.featureOrder The matrix column index of each displayed gene,
 * in display order. If null, the original column order is used.
 * @returns [message, transfers]
 */
function getTile({
  curr,
  tileI,
  tileJ,
  tileSize,
  cellOrdering,
  cols,
  data,
  transpose,
  expressionRowLookUp,
  featureOrder,
}: GetTileParams): [message: unknown, transfers: Transferable[]] {
  const view = new Uint8Array(data);

  const numGenes = cols.length;
  const numCells = cellOrdering.length;

  const getTileFunction = (transpose ? getGeneByCellTile : getCellByGeneTile);

  const result = getTileFunction(
    view,
    {
      tileSize,
      tileI,
      tileJ,
      numCells,
      numGenes,
      cellOrdering,
      expressionRowLookUp,
      featureOrder,
    },
  );
  return [{ tile: result, buffer: data, curr }, [data]];
}

/**
 * Worker message passing logic.
 */
if (typeof self !== 'undefined') {
  // The DOM lib types `self` as a Window, but in a worker it is a
  // DedicatedWorkerGlobalScope, whose methods have the same signatures as Worker's.
  const scope = self as unknown as Pick<Worker, 'addEventListener' | 'postMessage'>;
  const nameToFunction = {
    getTile,
  };

  scope.addEventListener('message', (event: MessageEvent<[keyof typeof nameToFunction, GetTileParams]>) => {
    try {
      if (Array.isArray(event.data)) {
        const [name, args] = event.data;
        const [message, transfers] = nameToFunction[name](args);
        scope.postMessage(message, transfers);
      }
    } catch (e) {
      console.warn(e);
    }
  });
}
