import { range } from 'lodash-es';

export type TileParams = {
  tileSize: number;
  tileI: number;
  tileJ: number;
  numCells: number;
  numGenes: number;
  cellOrdering: string[];
  expressionRowLookUp: Map<string, number>;
};

export function getGeneByCellTile(view: Uint8Array, {
  tileSize, tileI, tileJ, numCells, numGenes, cellOrdering, expressionRowLookUp,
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
          value = view[sortedCellI * numGenes + geneI];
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
            value = view[sortedCellI * numGenes + geneI];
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
