import { lazyTreeToMembershipMap, dataToCellSetsTree, parseScore } from '@vitessce/sets-utils';
import type { ObsSetsMembership, SetsTree } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';

/** One hierarchy of the obsSets or sampleSets option of a CSV file definition. */
export type CsvSetsOption = {
  name: string;
  column: string | string[];
  scoreColumn?: string;
};

/**
 * Build a sets tree from the rows of a CSV file.
 * @param data The parsed rows.
 * @param indexCol The name of the index column.
 * @param setsArr The set hierarchies to build, one per option.
 * @returns The index, the sets tree, and the membership lookup.
 */
export function rowsToSets(
  data: DSVRowArray,
  indexCol: string,
  setsArr: CsvSetsOption[],
): { index: string[]; sets: SetsTree; membership: ObsSetsMembership } {
  const index = data.map(d => String(d[indexCol]));
  const setIds = setsArr.map(({ column }) => (Array.isArray(column)
    ? column.map(subCol => data.map(d => d[subCol]))
    : data.map(d => d[column])
  ));
  const setScores = setsArr.map(({ scoreColumn }) => (
    scoreColumn ? data.map(d => parseScore(d[scoreColumn])) : undefined
  ));
  const sets = dataToCellSetsTree([
    setIds.map(() => index),
    setIds,
    setScores,
  ], setsArr);
  const membership = lazyTreeToMembershipMap(sets, index);
  return { index, sets, membership };
}
