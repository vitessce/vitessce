import { HeatmapWorker } from '@vitessce/workers';
import { Pool } from '@vitessce/utils';

/** The arguments of the heatmap worker's getTile function. */
type HeatmapTileArgs = {
  curr: string;
  tileI: number;
  tileJ: number;
  tileSize: number;
  cellOrdering: string[];
  cols: string[];
  transpose: boolean;
  data: ArrayBuffer;
  expressionRowLookUp: Map<string, number>;
  featureOrder: Int32Array | null;
};

/** The message that the heatmap worker sends back for a tile. */
export type HeatmapTileResult = {
  tile: Uint8Array;
  buffer: ArrayBuffer;
  curr: string;
};

// Reference: https://github.com/developit/jsdom-worker/issues/14#issuecomment-1268070123
function createWorker() {
  return new HeatmapWorker();
}

/**
 * Pool for workers to decode chunks of the images.
 * This is a line-for-line copy of GeoTIFFs old implementation: https://github.com/geotiffjs/geotiff.js/blob/v1.0.0-beta.6/src/pool.js
 */
export default class HeatmapPool extends Pool {
  constructor() {
    super(createWorker);
  }

  /**
   * Process each heatmap tile
   * @param params The arguments passed to the heatmap worker.
   * @param args.curr The current task uuid.
   * @param args.tileI The row index of the tile.
   * @param args.tileJ The column index of the tile.
   * @param args.tileSize How many entries along each tile axis?
   * @param args.cellOrdering The current ordering of cells.
   * @param args.cols The name of each column (gene ID).
   * Does not take transpose into account (always genes).
   * @param args.data The array buffer.
   * Need to transfer back to main thread when done.
   * @param args.transpose Is the heatmap transposed?
   * @param args.expressionRowLookUp The array index of each cell.
   * @param args.featureOrder The matrix column index of each displayed gene,
   * in display order. If null, the original column order is used.
   * @returns The tile, the returned buffer, and the task uuid.
   */
  async process(args: HeatmapTileArgs): Promise<HeatmapTileResult> {
    const currentWorker = await this.waitForWorker();
    return new Promise((resolve, reject) => {
      currentWorker.onmessage = (event: MessageEvent<HeatmapTileResult>) => {
        // this.workers.push(currentWorker);
        this.finishTask(currentWorker);
        resolve(event.data);
      };
      currentWorker.onerror = (error) => {
        // this.workers.push(currentWorker);
        this.finishTask(currentWorker);
        reject(error);
      };
      currentWorker.postMessage(['getTile', args], [args.data]);
    });
  }
}
