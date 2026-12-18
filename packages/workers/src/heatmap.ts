import { range } from 'lodash-es';

export type TileParams = {
  tileSize: number;
  tileI: number;
  tileJ: number;
  numCells: number;
  numGenes: number;
  cellOrdering: string[];
  expressionRowLookUp: Map<string, number>;
  /**
   * The matrix column index of each displayed gene, in display order.
   * If null, the original column order is used.
   */
  featureOrder?: Int32Array | null;
};

export function getGeneByCellTile(view: Uint8Array, {
  tileSize, tileI, tileJ, numCells, numGenes, cellOrdering, expressionRowLookUp,
  featureOrder = null,
}: TileParams): Uint8Array {
  const tileData = new Uint8Array(tileSize * tileSize);
  let offset: number;
  let value: number;
  let cellI: number;
  let geneI: number;

  const tileSizeRange = range(tileSize);

  tileSizeRange.forEach((j) => {
    // Need to iterate over cells in the outer loop.
    cellI = (tileJ * tileSize) + j;
    if (cellI < numCells) {
      const sortedCellI = expressionRowLookUp.get(cellOrdering[cellI]);
      if (sortedCellI !== undefined) {
        tileSizeRange.forEach((i) => {
          geneI = (tileI * tileSize) + i;
          value = view[sortedCellI * numGenes + (featureOrder ? featureOrder[geneI] : geneI)];
          offset = ((tileSize - i - 1) * tileSize + j);
          tileData[offset] = value;
        });
      }
    }
  });
  return tileData;
}

export function getCellByGeneTile(view: Uint8Array, {
  tileSize, tileI, tileJ, numCells, numGenes, cellOrdering, expressionRowLookUp,
  featureOrder = null,
}: TileParams): Uint8Array {
  const tileData = new Uint8Array(tileSize * tileSize);
  let offset: number;
  let value: number;
  let cellI: number;
  let geneI: number;

  const tileSizeRange = range(tileSize);

  tileSizeRange.forEach((i) => {
    // Need to iterate over cells in the outer loop.
    cellI = (tileI * tileSize) + i;
    if (cellI < numCells) {
      const sortedCellI = expressionRowLookUp.get(cellOrdering[cellI]);
      if (sortedCellI !== undefined) {
        tileSizeRange.forEach((j) => {
          geneI = (tileJ * tileSize) + j;
          if (geneI < numGenes) {
            value = view[sortedCellI * numGenes + (featureOrder ? featureOrder[geneI] : geneI)];
          } else {
            value = 0;
          }
          offset = ((tileSize - i - 1) * tileSize + j);
          tileData[offset] = value;
        });
      }
    }
  });

  return tileData;
}
