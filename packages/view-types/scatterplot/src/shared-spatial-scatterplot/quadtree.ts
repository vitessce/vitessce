import { quadtree } from 'd3-quadtree';
import type { Quadtree } from 'd3-quadtree';
import { range } from 'lodash-es';
import type { MatrixResult } from '@vitessce/types';

/**
 * Create a d3-quadtree object for cells data points.
 * @param cellsEntries Array of [cellId, cell] tuples,
 * resulting from running Object.entries on the cells object.
 * @param getCellCoords Given a cell object, return the
 * spatial/scatterplot coordinates [x, y].
 * @returns Quadtree instance.
 */
export function createQuadTree(
  obsEmbedding: Pick<MatrixResult, 'shape'> | null | undefined,
  getCellCoords: (obsI: number) => ArrayLike<number>,
): Quadtree<number> | null {
  // Use the cellsEntries variable since it is already
  // an array, converted by Object.entries().
  // Only use cellsEntries in quadtree calculation if there is
  // centroid data in the cells (i.e not just ids).
  // eslint-disable-next-line no-unused-vars
  if (!obsEmbedding) {
    // Abort if the cells data is not yet available.
    return null;
  }
  const tree = quadtree<number>()
    .x(i => getCellCoords(i)[0])
    .y(i => getCellCoords(i)[1])
    .addAll(range(obsEmbedding.shape[1]));
  return tree;
}
