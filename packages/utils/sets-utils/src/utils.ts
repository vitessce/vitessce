import tinycolor from 'tinycolor2';
import { isEqual } from 'lodash-es';
import { PALETTE } from '@vitessce/utils';
import type { SetColor, SetsTree } from '@vitessce/types';
import {
  SETS_DATATYPE_OBS,
  HIERARCHICAL_SCHEMAS,
} from './constants.js';

/**
 * Execute a callback function based on a keypress event.
 * @param event The event from onKeyPress
 * @param key The key identifier to match.
 * @param callback The function to execute.
 */
export function callbackOnKeyPress(
  event: { key: string; preventDefault(): void }, key: string, callback: () => void,
) {
  if (event.key === key) {
    event.preventDefault();
    callback();
  }
}

/**
 * Convert an array of [r, g, b] numbers to a hex color.
 * @param rgbArray The color [r, g, b] array.
 * @returns The hex color as a string.
 */
export function colorArrayToString(rgbArray: number[]): string {
  return tinycolor({ r: rgbArray[0], g: rgbArray[1], b: rgbArray[2] }).toHexString();
}

/**
 * Convert a string color representation to an array of [r,g,b].
 * @param colorString The color as a string.
 * @returns The color as an array.
 */
export function colorStringToArray(colorString: string): number[] {
  const colorObj = tinycolor(colorString).toRgb();
  return [colorObj.r, colorObj.g, colorObj.b];
}

/**
 * Get a string of help text for coloring a particular hierarchy level.
 * @param i The level. 1 for cluster, 2 for subcluster, etc.
 * @returns The tooltip text for coloring the level.
 */
export function getLevelTooltipText(i: number): string {
  if (i === 0) return 'Color by hierarchy';
  if (i <= 2) {
    const subs = (j: number) => ('sub'.repeat(j));
    return `Color by ${subs(i - 1)}cluster`;
  }
  return `Color by cluster level ${i}`;
}

export function isEqualOrPrefix(targetPath: string[], testPath: string[]): boolean {
  if (targetPath.length <= testPath.length) {
    return isEqual(targetPath, testPath.slice(0, targetPath.length));
  }
  return false;
}

export function tryRenamePath(
  targetPath: string[], testPath: string[], nextTargetPath: string[],
): string[] {
  if (isEqualOrPrefix(targetPath, testPath)) {
    return [...nextTargetPath, ...testPath.slice(nextTargetPath.length)];
  }
  return testPath;
}

export const PATH_SEP = '___';

export function pathToKey(path: string[]): string {
  return path.join(PATH_SEP);
}

// Moved from src/components/utils.js

export function getNextNumberedNodeName(
  nodes: { name: string }[] | undefined, prefix: string, suffix: string,
): string {
  let i = 1;
  if (nodes) {
    // eslint-disable-next-line no-loop-func
    while (nodes.find(n => n.name.includes(`${prefix}${i}`))) {
      // eslint-disable-next-line no-plusplus
      i++;
    }
  }
  return `${prefix}${i}${suffix}`;
}

/**
 * Create a new selected cell set based on a cell selection.
 * @param cellSelection An array of cell IDs.
 * @param additionalCellSets The previous tree of user-defined cell sets.
 * @param cellSetColor The previous cell set colors.
 * @param setCellSetSelection The setter function for cell set selections.
 * @param setAdditionalCellSets The setter function for user-defined cell sets.
 * @param setCellSetColor The setter function for cell set colors.
 * @param setCellColorEncoding The setter function for the cell color encoding.
 * @param prefix The prefix of the new set name.
 * @param suffix The suffix of the new set name.
 */
export function setObsSelection(
  cellSelection: string[],
  additionalCellSets: SetsTree | null,
  cellSetColor: SetColor[] | null,
  setCellSetSelection: (paths: string[][]) => void,
  setAdditionalCellSets: (tree: SetsTree) => void,
  setCellSetColor: (colors: SetColor[]) => void,
  setCellColorEncoding: (encoding: 'cellSetSelection') => void,
  prefix = 'Selection ',
  suffix = '',
) {
  const CELL_SELECTIONS_LEVEL_ZERO_NAME = 'My Selections';

  const selectionsLevelZeroNode = additionalCellSets?.tree.find(
    n => n.name === CELL_SELECTIONS_LEVEL_ZERO_NAME,
  );
  const nextAdditionalCellSets: SetsTree = {
    version: HIERARCHICAL_SCHEMAS.latestVersion,
    datatype: SETS_DATATYPE_OBS,
    tree: [...(additionalCellSets ? additionalCellSets.tree : [])],
  };

  const nextName = getNextNumberedNodeName(selectionsLevelZeroNode?.children, prefix, suffix);

  let colorIndex = 0;
  if (selectionsLevelZeroNode) {
    colorIndex = selectionsLevelZeroNode.children.length;
    selectionsLevelZeroNode.children.push({
      name: nextName,
      set: cellSelection.map((d): [string, null] => [d, null]),
    });
  } else {
    nextAdditionalCellSets.tree.push({
      name: CELL_SELECTIONS_LEVEL_ZERO_NAME,
      children: [
        {
          name: nextName,
          set: cellSelection.map((d): [string, null] => [d, null]),
        },
      ],
    });
  }
  setAdditionalCellSets(nextAdditionalCellSets);
  const nextPath = ['My Selections', nextName];
  setCellSetColor([
    ...(cellSetColor || []),
    {
      path: nextPath,
      color: PALETTE[colorIndex % PALETTE.length],
    },
  ]);
  setCellSetSelection([nextPath]);
  setCellColorEncoding('cellSetSelection');
}

export function mergeObsSets(
  cellSets: SetsTree | null | undefined, additionalCellSets: SetsTree | null,
): SetsTree {
  return {
    version: HIERARCHICAL_SCHEMAS.latestVersion,
    datatype: SETS_DATATYPE_OBS,
    tree: [
      ...(cellSets ? cellSets.tree : []),
      ...(additionalCellSets ? additionalCellSets.tree : []),
    ],
  };
}

export function getObsInfoFromDataWithinRange(
  range: [number, number], data: { value: number; cellId: string }[],
): string[] {
  const [lowerBound, upperBound] = range;

  const cellIds = data
    .filter(item => item.value >= lowerBound && item.value <= upperBound)
    .map(item => item.cellId);

  return cellIds;
}
