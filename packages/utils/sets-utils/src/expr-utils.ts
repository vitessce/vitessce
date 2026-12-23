/* eslint-disable camelcase */
import { InternMap } from 'internmap';
import { getValueTransformFunction } from '@vitessce/utils';
import type { ObsSetsColumns, SetsTree } from '@vitessce/types';
import {
  treeToSelectedSetMap,
  treeToSetIndicesArray,
  setIndicesFromCodes,
} from './cell-set-utils.js';

/** A selected set path, or null when there is no selection to stratify by. */
type StratumKey = string[] | null;

/**
 * Keyed by cell set path, then by sample set path. The maps are InternMaps, so a
 * lookup with an equal (rather than identical) path finds the entry.
 */
type StratifiedMap<V> = Map<StratumKey, Map<StratumKey, V>>;

type WritableNumericArray = { [index: number]: number | undefined; readonly length: number };

const hasSelection = <T>(selection: T[] | null | undefined): selection is T[] => (
  Array.isArray(selection) && selection.length > 0
);

/**
 * The smallest unsigned typed array able to hold 1..count plus 0.
 * @param count The number of selected sets.
 */
function getSlotArrayType(count: number) {
  if (count + 1 <= 256) {
    return Uint8Array;
  }
  return count + 1 <= 65536 ? Uint16Array : Uint32Array;
}

/**
 * Resolve the selections to positional "slot" arrays, so that the per-observation
 * work below is a typed-array read rather than a string-keyed map lookup.
 *
 * cellSlot[i] is 1 + the position in cellSetSelection of the selected set
 * containing observation i (0 when in none); null when there is no cell set
 * selection. sampleSlot[i] is the same for sampleSetSelection via sampleEdges
 * (obsId -> sampleId); null when there is no sample set selection.
 *
 * When raw categorical codes are available for this same observation index
 * (checked by reference), the cell set slots come from the codes without
 * walking the tree; otherwise from the tree, resolving each selected set's
 * members once rather than once per observation.
 */
function computeStrata({
  obsIndex, mergedCellSets, cellSetSelection, obsSetsColumns,
  sampleEdges, sampleSets, sampleSetSelection,
}: {
  obsIndex: string[];
  mergedCellSets: SetsTree | null;
  cellSetSelection: string[][] | null;
  obsSetsColumns: ObsSetsColumns | null;
  sampleEdges: Map<string, string> | null;
  sampleSets: SetsTree | null;
  sampleSetSelection: string[][] | null;
}): { cellSlot: ArrayLike<number> | null; sampleSlot: ArrayLike<number> | null } {
  const numObs = obsIndex?.length || 0;
  let cellSlot = null;
  if (hasSelection(cellSetSelection)) {
    if (obsSetsColumns && obsSetsColumns.obsIndex === obsIndex) {
      cellSlot = setIndicesFromCodes({
        columns: obsSetsColumns.columns,
        obsIndex,
        selectedNamePaths: cellSetSelection,
      });
    }
    if (cellSlot === null) {
      cellSlot = treeToSetIndicesArray(mergedCellSets, cellSetSelection, obsIndex);
    }
  }
  let sampleSlot = null;
  if (hasSelection(sampleSetSelection)) {
    const SlotArrayType = getSlotArrayType(sampleSetSelection.length);
    sampleSlot = new SlotArrayType(numObs);
    if (sampleSets && sampleEdges) {
      // Sample sets are small: resolve sampleId -> slot once, then one map lookup
      // per observation to find its sample.
      const slotByPath = new InternMap<string[], number>(
        sampleSetSelection.map((path, i) => [path, i + 1]),
        JSON.stringify,
      );
      const sampleIdToSlot = new Map<string, number>();
      treeToSelectedSetMap(sampleSets, sampleSetSelection).forEach((path, sampleId) => {
        sampleIdToSlot.set(sampleId, slotByPath.get(path) ?? 0);
      });
      for (let i = 0; i < numObs; i += 1) {
        const sampleId = sampleEdges.get(obsIndex[i]);
        if (sampleId !== undefined) {
          sampleSlot[i] = sampleIdToSlot.get(sampleId) ?? 0;
        }
      }
    }
  }
  return { cellSlot, sampleSlot };
}

/**
 * Assign every observation to a (cell set, sample set) group and count the
 * members of each, so that per-group arrays can be allocated at their final size.
 * @param params.cellSlot From computeStrata.
 * @param params.sampleSlot From computeStrata.
 * @param params.numSampleGroups Number of sample set keys.
 * @param params.numCellGroups Number of cell set keys.
 * groupOfObs[i] = cellGroup * numSampleGroups + sampleGroup, or -1 when excluded.
 */
function assignGroups({
  numObs, cellSlot, sampleSlot, numSampleGroups, numCellGroups,
}: {
  numObs: number;
  cellSlot: ArrayLike<number> | null;
  sampleSlot: ArrayLike<number> | null;
  numSampleGroups: number;
  numCellGroups: number;
}): { groupOfObs: Int32Array; counts: Int32Array; numGroups: number } {
  const numGroups = numCellGroups * numSampleGroups;
  const groupOfObs = new Int32Array(numObs);
  const counts = new Int32Array(numGroups);
  for (let i = 0; i < numObs; i += 1) {
    const cellGroup = cellSlot ? cellSlot[i] - 1 : 0;
    const sampleGroup = sampleSlot ? sampleSlot[i] - 1 : 0;
    if (cellGroup < 0 || sampleGroup < 0) {
      groupOfObs[i] = -1;
    } else {
      const group = cellGroup * numSampleGroups + sampleGroup;
      groupOfObs[i] = group;
      counts[group] += 1;
    }
  }
  return { groupOfObs, counts, numGroups };
}

/**
 * Stratify per-observation arrays (e.g. embedding coordinates) by selected cell
 * set and selected sample set.
 *
 * Output: an InternMap keyed by cell set path (or null) of InternMaps keyed by
 * sample set path (or null), each holding one array per key of arraysToStratify
 * (of the same constructor as the input) plus 'obsIndex', all aligned with one
 * another and in observation-index order.
 * @param sampleEdges Mapping from obsId to sampleId.
 * @param sampleSets Sample sets tree.
 * @param sampleSetSelection Selected sample set paths.
 * @param obsIndex The observation index the arrays align to.
 * @param mergedCellSets Cell sets tree.
 * @param cellSetSelection Selected cell set paths.
 * @param arraysToStratify Arrays aligned with obsIndex. The key
 * 'featureValue' holds an array of per-feature arrays, aggregated per
 * featureAggregationStrategy.
 * @param featureAggregationStrategy How to combine several
 * features: 'first', 'last', a feature index, 'sum', or 'mean'.
 * @param [options.obsSetsColumns] Raw categorical columns for the
 * observation sets, as loaded alongside the tree, for a code-based fast path.
 * @returns The stratified arrays and the number of
 * observations placed.
 */
export function stratifyArrays(
  sampleEdges: Map<string, string> | null,
  sampleSets: SetsTree | null,
  sampleSetSelection: string[][] | null,
  obsIndex: string[],
  mergedCellSets: SetsTree | null,
  cellSetSelection: string[][] | null,
  // Assumed to be sorted with respect to the obsIndex.
  arraysToStratify: Record<string, ArrayLike<number> | ArrayLike<number>[]>,
  featureAggregationStrategy: string | number,
  options: { obsSetsColumns?: ObsSetsColumns | null } = {},
): [StratifiedMap<Map<string, WritableNumericArray | string[]>>, number] {
  const { obsSetsColumns = null } = options;
  const arrKeys = Object.keys(arraysToStratify);
  if (arrKeys.includes('obsIndex') || arrKeys.includes('i')) {
    throw new Error('The keys "obsIndex" and "i" are reserved for internal use.');
  }
  const hasSampleSetSelection = hasSelection(sampleSetSelection);
  const hasCellSetSelection = hasSelection(cellSetSelection);
  const sampleSetKeys: StratumKey[] = hasSampleSetSelection ? sampleSetSelection : [null];
  const cellSetKeys: StratumKey[] = hasCellSetSelection ? cellSetSelection : [null];
  const numObs = obsIndex?.length || 0;

  const { cellSlot, sampleSlot } = computeStrata({
    obsIndex,
    mergedCellSets,
    cellSetSelection,
    obsSetsColumns,
    sampleEdges,
    sampleSets,
    sampleSetSelection,
  });
  const { groupOfObs, counts, numGroups } = assignGroups({
    numObs,
    cellSlot,
    sampleSlot,
    numSampleGroups: sampleSetKeys.length,
    numCellGroups: cellSetKeys.length,
  });

  // One accessor per array, resolved once rather than per observation.
  const getters = arrKeys.map((arrKey): ((i: number) => number | undefined) => {
    if (arrKey !== 'featureValue') {
      // Every key other than featureValue holds a single array.
      const values = arraysToStratify[arrKey] as ArrayLike<number>;
      return i => values[i];
    }
    const arr = arraysToStratify[arrKey] as ArrayLike<number>[];
    if (featureAggregationStrategy === 'first') {
      return i => arr[0][i];
    }
    if (featureAggregationStrategy === 'last') {
      return i => arr[arr.length - 1][i];
    }
    if (typeof featureAggregationStrategy === 'number') {
      // TODO: more checks here for array index validity.
      const j = featureAggregationStrategy;
      return i => arr[j][i];
    }
    if (featureAggregationStrategy === 'sum' || featureAggregationStrategy === 'mean') {
      const divisor = featureAggregationStrategy === 'mean' ? arr.length : 1;
      return (i) => {
        let sum = 0;
        for (let h = 0; h < arr.length; h += 1) {
          sum += arr[h][i];
        }
        return sum / divisor;
      };
    }
    return () => undefined;
  });

  // Allocate every group's arrays at their final size.
  const groupArrays = new Array<{ arrays: WritableNumericArray[]; obsIndex: string[] }>(numGroups);
  for (let g = 0; g < numGroups; g += 1) {
    groupArrays[g] = {
      // Of the same type as each input array.
      arrays: arrKeys.map((arrKey) => {
        const ArrayType = arraysToStratify[arrKey].constructor as
          new (length: number) => WritableNumericArray;
        return new ArrayType(counts[g]);
      }),
      obsIndex: new Array<string>(counts[g]),
    };
  }
  const positions = new Int32Array(numGroups);
  let cellCount = 0;
  for (let i = 0; i < numObs; i += 1) {
    const g = groupOfObs[i];
    if (g >= 0) {
      const pos = positions[g];
      positions[g] += 1;
      const target = groupArrays[g];
      for (let a = 0; a < arrKeys.length; a += 1) {
        target.arrays[a][pos] = getters[a](i);
      }
      target.obsIndex[pos] = obsIndex[i];
      cellCount += 1;
    }
  }

  const result: StratifiedMap<Map<string, WritableNumericArray | string[]>> = new InternMap(
    [], JSON.stringify,
  );
  cellSetKeys.forEach((cellSetKey, c) => {
    const sampleMap = new InternMap<StratumKey, Map<string, WritableNumericArray | string[]>>(
      [], JSON.stringify,
    );
    result.set(cellSetKey, sampleMap);
    sampleSetKeys.forEach((sampleSetKey, s) => {
      const group = groupArrays[c * sampleSetKeys.length + s];
      const arrayMap = new InternMap<string, WritableNumericArray | string[]>([], JSON.stringify);
      arrKeys.forEach((arrKey, a) => {
        arrayMap.set(arrKey, group.arrays[a]);
      });
      arrayMap.set('obsIndex', group.obsIndex);
      sampleMap.set(sampleSetKey, arrayMap);
    });
  });
  return [result, cellCount];
}

/**
 * Stratify expression values by selected cell set, selected sample set, and gene.
 *
 * Output: an InternMap keyed by cell set path of InternMaps keyed by sample set
 * path (or null) of InternMaps keyed by gene, each holding a plain array of
 * transformed values in observation-index order, plus the maximum transformed
 * value overall.
 * @param sampleEdges Mapping from obsId to sampleId.
 * @param sampleSets Sample sets tree.
 * @param sampleSetSelection Selected sample set paths.
 * @param expressionData One array per selected gene,
 * aligned with obsIndex.
 * @param obsIndex The observation index.
 * @param mergedCellSets Cell sets tree.
 * @param geneSelection Selected genes.
 * @param cellSetSelection Selected cell set paths.
 * @param cellSetColor Unused; kept for call compatibility.
 * @param featureValueTransform Transform name, e.g. 'log1p'.
 * @param featureValueTransformCoefficient Transform coefficient.
 * @param [options.obsSetsColumns] Raw categorical columns for the
 * observation sets, for a code-based fast path.
 * @returns The stratified values and the maximum.
 */
export function stratifyExpressionData(
  sampleEdges: Map<string, string> | null,
  sampleSets: SetsTree | null,
  sampleSetSelection: string[][] | null,
  expressionData: (ArrayLike<number> | null | undefined)[] | null,
  obsIndex: string[],
  mergedCellSets: SetsTree | null,
  geneSelection: string[],
  cellSetSelection: string[][] | null,
  cellSetColor: unknown, // TODO: remove this parameter
  featureValueTransform: Parameters<typeof getValueTransformFunction>[0],
  featureValueTransformCoefficient: number,
  options: { obsSetsColumns?: ObsSetsColumns | null } = {},
): [StratifiedMap<Map<string, number[]>> | null, number | null] {
  const { obsSetsColumns = null } = options;
  if (!(mergedCellSets && cellSetSelection
    && geneSelection && geneSelection.length >= 1
    && expressionData
  )) {
    return [null, null];
  }
  const hasSampleSetSelection = hasSelection(sampleSetSelection);
  const hasCellSetSelection = hasSelection(cellSetSelection);
  const sampleSetKeys: StratumKey[] = hasSampleSetSelection ? sampleSetSelection : [null];
  const cellSetKeys: StratumKey[] = hasCellSetSelection ? cellSetSelection : [null];
  const geneKeys = geneSelection;
  const numObs = obsIndex?.length || 0;
  let exprMax = -Infinity;

  const numGroups = cellSetKeys.length * sampleSetKeys.length;
  // With an empty cell set selection nothing is assigned; the groups stay empty.
  let groupOfObs: Int32Array | null = null;
  let counts: Int32Array = new Int32Array(numGroups);
  if (hasCellSetSelection) {
    const { cellSlot, sampleSlot } = computeStrata({
      obsIndex,
      mergedCellSets,
      cellSetSelection,
      obsSetsColumns,
      sampleEdges,
      sampleSets,
      sampleSetSelection,
    });
    ({ groupOfObs, counts } = assignGroups({
      numObs,
      cellSlot,
      sampleSlot,
      numSampleGroups: sampleSetKeys.length,
      numCellGroups: cellSetKeys.length,
    }));
  }

  const transform = getValueTransformFunction(
    featureValueTransform, featureValueTransformCoefficient,
  );
  // leaves[group][geneI] is the plain array of values for that group and gene,
  // allocated at its final size (consumers rely on Array methods such as flat()).
  const leaves = new Array<number[][]>(numGroups);
  for (let g = 0; g < numGroups; g += 1) {
    leaves[g] = geneKeys.map(() => new Array<number>(counts[g]));
  }
  if (groupOfObs) {
    const obsGroups = groupOfObs;
    const positions = new Int32Array(numGroups);
    geneKeys.forEach((geneKey, geneI) => {
      const column = expressionData[geneI];
      if (!column) {
        // Not loaded yet; leave this gene's arrays unfilled.
        return;
      }
      positions.fill(0);
      for (let i = 0; i < numObs; i += 1) {
        const g = obsGroups[i];
        if (g >= 0) {
          const value = transform(column[i]);
          if (value > exprMax) {
            exprMax = value;
          }
          leaves[g][geneI][positions[g]] = value;
          positions[g] += 1;
        }
      }
    });
  }

  const result: StratifiedMap<Map<string, number[]>> = new InternMap([], JSON.stringify);
  cellSetKeys.forEach((cellSetKey, c) => {
    const sampleMap = new InternMap<StratumKey, Map<string, number[]>>([], JSON.stringify);
    result.set(cellSetKey, sampleMap);
    sampleSetKeys.forEach((sampleSetKey, s) => {
      const geneMap = new InternMap<string, number[]>([], JSON.stringify);
      const group = leaves[c * sampleSetKeys.length + s];
      geneKeys.forEach((geneKey, geneI) => {
        geneMap.set(geneKey, group[geneI]);
      });
      sampleMap.set(sampleSetKey, geneMap);
    });
  });
  return [result, exprMax];
}

/**
 * Supports three-level stratified input
 * (cell set, sample set, gene).
 * Returns two-level stratified output (cell set, sample set).
 * Aggregate stratified expression data so that there is
 * a single value for each (cell set, sample set) tuple.
 * I.e., aggregate along the gene axis.
 */
export function aggregateStratifiedExpressionData(
  stratifiedResult: StratifiedMap<Map<string, number[]>>,
  geneSelection: string[],
  featureAggregationStrategy: number | string,
): StratifiedMap<number[] | undefined> {
  const result: StratifiedMap<number[] | undefined> = new InternMap([], JSON.stringify);
  Array.from(stratifiedResult.entries()).forEach(([cellSetKey, firstLevelInternMap]) => {
    const sampleMap = new InternMap<StratumKey, number[] | undefined>([], JSON.stringify);
    result.set(cellSetKey, sampleMap);
    Array.from(firstLevelInternMap.entries()).forEach(([sampleSetKey, secondLevelInternMap]) => {
      const getFeatureValues = (geneId: string) => {
        const featureValues = secondLevelInternMap.get(geneId);
        if (!featureValues) {
          throw new Error(`No stratified values were found for the feature ${geneId}.`);
        }
        return featureValues;
      };
      // For now, we just take the first gene.
      // TODO: support multiple genes via signature score method.
      let values: number[] | undefined;
      if (featureAggregationStrategy === 'first') {
        values = secondLevelInternMap.get(geneSelection[0]);
      } else if (featureAggregationStrategy === 'last') {
        values = secondLevelInternMap.get(geneSelection[geneSelection.length - 1]);
      } else if (typeof featureAggregationStrategy === 'number') {
        const i = featureAggregationStrategy;
        if (i >= 0 && i < geneSelection.length) {
          values = secondLevelInternMap.get(geneSelection[i]);
        } else {
          throw new Error('Feature index used for featureAggregationStrategy is invalid.');
        }
      } else if (featureAggregationStrategy === 'sum' || featureAggregationStrategy === 'mean') {
        // Array of per-gene arrays.
        const subarrays = geneSelection.map(getFeatureValues);
        // Use reduce+map to sum the arrays element-wise.
        values = subarrays
          .reduce((acc, curr) => acc.map((val, idx) => val + curr[idx]));
        if (featureAggregationStrategy === 'mean') {
          const N = geneSelection.length;
          values = values.map(val => val / N);
        }
      } else if (featureAggregationStrategy === 'difference') {
        if (geneSelection.length === 2) {
          const subarrays = geneSelection.map(getFeatureValues);
          values = subarrays
            .reduce((acc, curr) => acc.map((val, idx) => val - curr[idx]));
        } else {
          throw new Error('Expected exactly two selected features when featureAggregationStrategy is difference.');
        }
      }
      sampleMap.set(sampleSetKey, values);
    });
  });
  return result;
}
