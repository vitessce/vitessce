import { MISSING_VALUE_PLACEHOLDER } from '@vitessce/utils';
import type { SetsTree, SetsTreeNode, SetsTreeNodeLeaf, SetsTreeNodeNonLeaf } from '@vitessce/types';
import {
  treeInitialize,
  nodeAppendChild,
} from './cell-set-utils.js';
import {
  SETS_DATATYPE_OBS,
} from './constants.js';

/** A decoded set value, i.e. the name of the set that an observation is in. */
type SetValue = string | null | undefined;

/** One set column, or one column per hierarchy level. */
type SetColumns = SetValue[] | SetValue[][];

/**
 * Whether a decoded set value is missing. A negative categorical code decodes to
 * categories[-1] === undefined on the string route; other sources may yield null.
 * @param value A decoded set value.
 * @returns True when the value is missing.
 */
function isMissing(value: SetValue): value is null | undefined {
  return value === undefined || value === null;
}

/**
 * Name a decoded set value. Missing values share one set named by the shared
 * placeholder, so the name is a real string that survives JSON serialization
 * (an undefined name would be dropped) and that every view renders identically.
 * @param value A decoded set value.
 * @returns The set name.
 */
function toSetName(value: SetValue): string {
  return isMissing(value) ? MISSING_VALUE_PLACEHOLDER : value;
}

/**
 * Build a cell sets tree from raw categorical codes, without materializing one
 * string per observation. Output is identical to what dataToCellSetsTree produces
 * for the equivalent single-level string columns: observed categories only, the
 * same child ordering (via the same plain-object construction), and a set named
 * MISSING_VALUE_PLACEHOLDER, ordered last, for observations with a negative
 * (missing) code.
 * @param params.obsIndex The observation index shared by all columns.
 * Raw codes and category names, one entry per obsSets option.
 * @param options The obsSets options, providing hierarchy names.
 * @returns A tree object.
 */
export function codesToCellSetsTree(
  { obsIndex, columns }: {
    obsIndex: string[];
    columns: { codes: ArrayLike<number>; categories: string[] }[];
  },
  options: { name: string }[],
): SetsTree {
  const cellSetsTree = treeInitialize(SETS_DATATYPE_OBS);
  columns.forEach(({ codes, categories }, j) => {
    const { name } = options[j];
    let levelZeroNode: SetsTreeNodeNonLeaf = {
      name,
      children: [],
    };
    // Determine which categories are observed, since dataToCellSetsTree only
    // creates sets for values that occur in the data.
    const seen = new Uint8Array(categories.length);
    let hasMissing = false;
    for (let i = 0; i < codes.length; i += 1) {
      const code = codes[i];
      if (code >= 0) {
        seen[code] = 1;
      } else {
        hasMissing = true;
      }
    }
    const uniqueCellSetIds = categories.filter((_, k) => seen[k]).sort();
    if (hasMissing) {
      // Observations with a negative (missing) code share one set, named by the
      // placeholder and ordered after every real category, as in dataToCellSetsTree.
      uniqueCellSetIds.push(MISSING_VALUE_PLACEHOLDER);
    }
    const clusters: Record<string, SetsTreeNodeLeaf> = {};
    // eslint-disable-next-line no-return-assign
    uniqueCellSetIds.forEach(id => (clusters[id] = { name: id, set: [] }));
    // Resolve each observed code to its cluster once, so the per-observation
    // loop is a typed-array read plus a push. Every code read below was marked
    // as seen above, as was the missing cluster.
    const clusterByCode = categories.map((cat, k) => (seen[k] ? clusters[cat] : null));
    const missingCluster = hasMissing ? clusters[MISSING_VALUE_PLACEHOLDER] : null;
    for (let i = 0; i < codes.length; i += 1) {
      const code = codes[i];
      const cluster = code >= 0 ? clusterByCode[code] : missingCluster;
      cluster?.set.push([obsIndex[i], null]);
    }
    Object.values(clusters).forEach(
      // eslint-disable-next-line no-return-assign
      cluster => (levelZeroNode = nodeAppendChild(levelZeroNode, cluster)),
    );
    cellSetsTree.tree.push(levelZeroNode);
  });
  return cellSetsTree;
}

/**
 * Whether the set columns of one hierarchy have one column per level.
 * @param cellSetIds The set columns.
 * @returns True for the multi-level case.
 */
function isMultiLevel(cellSetIds: SetColumns): cellSetIds is SetValue[][] {
  return cellSetIds.length > 0 && Array.isArray(cellSetIds[0]);
}

/**
 * Parse a set membership score, such as a CSV cell or a column value loaded as a string.
 * @param value The score text.
 * @returns The score, or null for a missing, empty or non-numeric value.
 */
export function parseScore(value: string | null | undefined): number | null {
  if (value === undefined || value === null || value.trim() === '') {
    return null;
  }
  const score = Number(value);
  return Number.isNaN(score) ? null : score;
}

/**
 * Build a cell sets tree from decoded set values.
 * @param data Per hierarchy: the observation IDs, the set
 * columns, and the optional confidence scores.
 * @param options The obsSets options, providing hierarchy names.
 * @returns A tree object.
 */
export function dataToCellSetsTree(
  data: [string[][], SetColumns[], (ArrayLike<number | null> | null | undefined)[]],
  options: { name: string }[],
): SetsTree {
  // obsIndex is an array of all cell IDs, for the purposes of set complement operations only.
  // cellNames is per-cellSets arrays of cell IDs.
  const [cellNames, cellSets, cellSetScores] = data;
  const cellSetsTree = treeInitialize(SETS_DATATYPE_OBS);
  cellSets.forEach((cellSetIds, j) => {
    const { name } = options[j];
    let levelZeroNode: SetsTreeNodeNonLeaf = {
      name,
      children: [],
    };
    if (isMultiLevel(cellSetIds)) {
      // Multi-level case.
      // TODO: throw a warning if the levels are not in order coarser->finer.
      // Keyed by the JSON of the path of set names, so that equal paths share an entry.
      const levelSets = new Map<string, { classes: string[]; set: [string, null][] }>();

      cellNames[j].forEach((id, i) => {
        const classes = cellSetIds.map(col => toSetName(col[i]));
        const key = JSON.stringify(classes);
        const levelSet = levelSets.get(key);
        if (levelSet) {
          levelSet.set.push([id, null]);
        } else {
          levelSets.set(key, { classes, set: [[id, null]] });
        }
      });

      const levels = Array.from(levelSets.values(), ({ classes }) => classes);
      const getLevelSet = (classes: string[]) => levelSets.get(JSON.stringify(classes))?.set ?? [];

      const getNextLevelNames = (levelSuffixes: string[][]) => {
        const nextLevelNames = Array.from(new Set(levelSuffixes.map(l => l[0])));
        return nextLevelNames.sort((a, b) => a.localeCompare(b));
      };

      // Recursive function to create nodes.
      const getNode = (
        parentLevelPrefixes: string[], currLevelName: string, childLevelSuffixes: string[][],
      ): SetsTreeNode => {
        const isLeaf = childLevelSuffixes.length === 0;
        if (isLeaf) {
          // Base case: this is a leaf node.
          return { name: currLevelName, set: getLevelSet([...parentLevelPrefixes, currLevelName]) };
        }
        // Are the remaining suffices redundant?
        // Consider ["Parent", "Child", "Child"]
        // where parentLevelPrefixes is ["Parent"] and currLevelName is "Child".
        const shouldBeLeaf = (
          childLevelSuffixes.length === 1
          && currLevelName === childLevelSuffixes[0][childLevelSuffixes[0].length - 1]
        );
        if (shouldBeLeaf) {
          return {
            name: currLevelName,
            set: getLevelSet([...parentLevelPrefixes, currLevelName, ...childLevelSuffixes[0]]),
          };
        }
        // Recursion, run getNode() on each of the unique names at the next level.
        const nextLevelNames = getNextLevelNames(childLevelSuffixes);
        return {
          name: currLevelName,
          children: nextLevelNames
            .map(nextLevelName => getNode(
              [...parentLevelPrefixes, currLevelName],
              nextLevelName,
              childLevelSuffixes
                .filter(l => l[0] === nextLevelName)
                .map(l => l.slice(1))
                .filter(v => v.length > 0),
            )),
        };
      };
      // Start the recursion.
      const levelOneNodes = getNextLevelNames(levels)
        .map(levelOneName => getNode(
          [],
          levelOneName,
          levels.filter(l => l[0] === levelOneName).map(l => l.slice(1)),
        ));

      levelZeroNode.children = levelOneNodes;
    } else {
      // Single-level case.
      // Check for the optional corresponding confidence score column name.
      // Missing values share one set, named by the placeholder and ordered last.
      const setNames = cellSetIds.map(toSetName);
      const hasMissing = cellSetIds.some(isMissing);
      const uniqueCellSetIds = Array.from(
        new Set(cellSetIds.filter(id => !isMissing(id))),
      ).sort();
      if (hasMissing) {
        uniqueCellSetIds.push(MISSING_VALUE_PLACEHOLDER);
      }
      const clusters: Record<string, SetsTreeNodeLeaf> = {};
      // eslint-disable-next-line no-return-assign
      uniqueCellSetIds.forEach(id => (clusters[id] = { name: id, set: [] }));
      const scores = cellSetScores[j];
      if (scores) {
        setNames.forEach((setName, i) => (
          clusters[setName].set.push([cellNames[j][i], scores[i]])
        ));
      } else {
        setNames.forEach((setName, i) => (
          clusters[setName].set.push([cellNames[j][i], null])
        ));
      }
      Object.values(clusters).forEach(
        // eslint-disable-next-line no-return-assign
        cluster => (levelZeroNode = nodeAppendChild(levelZeroNode, cluster)),
      );
    }
    cellSetsTree.tree.push(levelZeroNode);
  });
  return cellSetsTree;
}
