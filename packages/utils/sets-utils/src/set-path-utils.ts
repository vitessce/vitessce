import { isEqual } from 'lodash-es';
import type { SetsTree, SetsTreeNode } from '@vitessce/types';

/**
 * Depth-first search of cell set tree, starting from node.
 * @param node The node to start from.
 * @param currentPath The current path.
 * @param paths Accumulated paths so far.
 * @returns all paths from node to leaves.
 */
function getPaths(
  node: { children?: SetsTreeNode[] }, currentPath: string[] = [], paths: string[][] = [],
): string[][] {
  if (node.children) {
    node.children.forEach((child) => {
      const newPath = [...currentPath, child.name];
      paths.push(newPath);
      getPaths(child, newPath, paths);
    });
  }
  return paths;
}

/**
 * Finds either the longest subset or the longest superset of path in
 * arrOfPaths.
 * @param arrOfPaths An array of paths.
 * @param path An array of strings, representing a path.
 * @param isSubset A boolean flag that indicates whether we are
 * looking for the longest subset (true) or the longest superset (false).
 * @returns The longest subset or superset of path in arrOfPaths.
*/
function findLongestPath(
  arrOfPaths: string[][] | null, path: string[], isSubset: boolean,
): string[] {
  if (Array.isArray(arrOfPaths)) {
    let longest: string[] = [];
    let longestLength = 0;
    arrOfPaths.forEach((subArray) => {
      const matchCount = subArray.filter((v, i) => v === path[i]).length;
      if (
        matchCount === (isSubset ? subArray.length : path.length)
            && subArray.length > longestLength
      ) {
        longest = subArray;
        longestLength = subArray.length;
      }
    });
    if (longestLength > 0) {
      return longest;
    } if (isSubset) {
      return [];
    }
  }
  return [];
}

/**
 * Returns a path that belongs to cellSetSelection and is the longest path
 * found in at least one of the paths in arrOfPaths.
 * @param arrOfPaths contains all paths we are interested in
 * @param cellSetSelection contains the paths of the selected cell sets
 */
export function findLongestCommonPath(
  arrOfPaths: string[][], cellSetSelection: string[][],
): string[] {
  let maxCount = 0;
  let commonPath: string[] = [];

  cellSetSelection.forEach((currentCellSet) => {
    // Find the longest common path
    const longestPath = findLongestPath(arrOfPaths, currentCellSet, false);

    if (longestPath.length > maxCount) {
      maxCount = longestPath.length;
      commonPath = currentCellSet;
    }
  });

  return commonPath;
}

/**
 * Generates paths by doing DFS of tree and filters out the ones that are irrelevant.
 * Filtering is based on the hierarchy, currently expanded and currently selected cell sets.
 * @param mergedCellSets The current tree.
 * @param hierarchy Array of level-zero set names, like
 * `['Louvain Clustering']`.
 * @param cellSetExpansion An array of cell set paths that are expanded.
 * @param cellSetSelection An array of cell set paths that are selected.
 * @returns An array of paths that should be displayed.
 */
export function filterPathsByExpansionAndSelection(
  mergedCellSets: SetsTree,
  hierarchy: string[],
  cellSetExpansion: string[][] | null,
  cellSetSelection: string[][] | null,
): string[][] {
  const paths = getPaths({ children: mergedCellSets.tree });

  // returns true if path is contained in allPaths, false otherwise
  const contains = (allPaths: string[][] | null, path: string[]) => allPaths?.some(
    p => isEqual(p, path),
  );

  return paths.filter((clusterPath) => {
    // clusterPath is a parent of some selected cell set and is expanded. We should discard it.
    if (contains(cellSetExpansion, clusterPath)) return false;

    // clusterPath is not selected. Now we need to determine if we should keep it.
    if (!contains(cellSetSelection, clusterPath)) {
      /* This line checks if the longest super set of clusterPath in cellSetSelection is longer
            than clusterPath itself. If true, it means clusterPath is a parent of some selected cell
            set but not expanded and we should discard it. */
      if (findLongestPath(cellSetSelection, clusterPath, false).length > clusterPath.length) {
        return false;
      }

      if (cellSetExpansion) {
        // the clusterPath is too deep in the tree. We should discard it.
        if (cellSetExpansion.length === 0 && clusterPath.length > 2) return false;

        const longestSubset = findLongestPath(cellSetExpansion, clusterPath, true);
        // another case of the clusterPath being deep in the tree. We should discard it.
        if (cellSetExpansion.length > 0 && longestSubset.length + 1 < clusterPath.length) {
          return false;
        }
      }
    }
    return clusterPath[0] === hierarchy[0];
  });
}

/**
 * Finds the hierarchy, where cell sets were most recently selected/deselected.
 * @param prevSelectedPaths All selected cell sets prior to the modification.
 * @param currSelectedPaths All cell sets that are currently selected.
 * @returns The path of the hierarchy, within which the most recent change occured.
 * If nothing changed, returns null.
 */
export function findChangedHierarchy(
  prevSelectedPaths: string[][], currSelectedPaths: string[][],
): string[] | null {
  const unselectedPaths = prevSelectedPaths.filter(
    prevPath => !currSelectedPaths.find(currPath => isEqual(currPath, prevPath)),
  );
  const newlySelectedPaths = currSelectedPaths.filter(
    currPath => !prevSelectedPaths.find(prevPath => isEqual(currPath, prevPath)),
  );
  // nothing was selected or unselected, therefore hierarchy stays the same
  if (unselectedPaths.length === 0 && newlySelectedPaths.length === 0) {
    return null;
  }
  /*
   * Picks the first path from newlySelectedPathsStr, if there is one,
   * otherwise from unselectedPathsStr.
   * This is going to be used as the new hierarchy.
   */
  const changedPath = newlySelectedPaths.length > 0
    ? newlySelectedPaths[0] : unselectedPaths[0];

  // we assume that the last element of a path is the leaf node.
  // As leaf nodes do not hold hierarchy information, we can remove it.
  return changedPath.slice(0, -1);
}

/**
 * Filters the set paths that contain an observation, for display in a tooltip.
 * @param obsMembership The set paths that contain the observation.
 * @param obsSetSelection The currently selected set paths.
 * @param tooltipObsSetsMode When 'selected', only keep the
 * paths within the same top-level groups as the selected sets.
 * @returns The set paths to display.
 */
export function filterObsMembershipForTooltip(
  obsMembership: string[][],
  obsSetSelection: string[][] | null,
  tooltipObsSetsMode?: 'all' | 'selected',
): string[][] {
  if (tooltipObsSetsMode !== 'selected') {
    return obsMembership;
  }
  return obsMembership.filter(path => (
    obsSetSelection?.some(selectedPath => selectedPath[0] === path[0])
  ));
}
