/* eslint-disable max-len */
import { useMemo } from 'react';
import { InternMap } from 'internmap';
import { v4 as uuidv4 } from 'uuid';
import {
  mergeObsSets,
  stratifyExpressionData,
} from '@vitessce/sets-utils';
import type { SetsTree, SetColor, ObsSetsColumns } from '@vitessce/types';
import {
  dotStratifiedExpressionData,
} from './expr-hooks.js';

export type DotPlotDatum = {
  key: string;
  featureKey: string | undefined;
  feature: string;
  groupKey: string | undefined;
  group: string | undefined;
  secondaryGroup: string | undefined;
  secondaryGroupKey: string | undefined;
  meanExpInGroup: number;
  fracPosInGroup: number;
  pctPosInGroup: number;
};

/**
 * Get expression data for the cells
 * in the selected cell sets.
 * @param expressionMatrix.rows Cell IDs.
 * @param expressionMatrix.cols Gene names.
 * @param expressionMatrix.matrix The
 * flattened expression matrix as a typed array.
 * @param cellSets The cell sets from the dataset.
 * @param additionalCellSets The user-defined cell sets
 * from the coordination space.
 * @param geneSelection Array of selected genes.
 * @param cellSetSelection Array of selected cell set paths.
 * @param cellSetColor Array of objects with properties
 * @param featureValueTransform The name of the
 * feature value transform function.
 * @param featureValueTransformCoefficient A coefficient
 * to be used in the transform function.
 * @param theme "light" or "dark" for the vitessce theme
 * `path` and `color`.
 */
export function useExpressionSummaries(
  sampleEdges: Map<string, string> | null | undefined, sampleSets: SetsTree | null | undefined,
  sampleSetSelection: string[][] | null,
  expressionData: (ArrayLike<number> | null | undefined)[] | null,
  obsIndex: string[] | undefined,
  cellSets: SetsTree | null | undefined, additionalCellSets: SetsTree | null,
  geneSelection: string[] | null, cellSetSelection: string[][] | null,
  cellSetColor: SetColor[] | null,
  featureValueTransform: Parameters<typeof stratifyExpressionData>[9],
  featureValueTransformCoefficient: number,
  posThreshold: number, featureLabelsMap: Map<string, string> | null | undefined,
  obsSetsColumns: ObsSetsColumns | null | undefined,
): [DotPlotDatum[] | null, number | null] {
  const mergedCellSets = useMemo(
    () => mergeObsSets(cellSets, additionalCellSets),
    [cellSets, additionalCellSets],
  );

  // From the expression matrix and the list of selected genes / cell sets,
  // generate the array of data points for the plot.
  const [resultArr, meanExpressionMax] = useMemo((): [DotPlotDatum[] | null, number | null] => {
    const [stratifiedData, exprMax] = stratifyExpressionData(
      sampleEdges ?? null, sampleSets ?? null, sampleSetSelection,
      expressionData, obsIndex ?? [], mergedCellSets,
      geneSelection ?? [], cellSetSelection, cellSetColor,
      featureValueTransform, featureValueTransformCoefficient,
      // Raw codes let the strata come from typed arrays when the indices match.
      { obsSetsColumns },
    );
    if (stratifiedData) {
      const dotData = dotStratifiedExpressionData(
        stratifiedData, posThreshold,
      );

      const geneToUuid = new Map(geneSelection?.map(gene => [gene, uuidv4()]));
      // Keyed by set path (or null, when there is no sample set selection).
      const cellSetToUuid = new InternMap<string[] | null, string>(
        cellSetSelection?.map(cellSet => ([cellSet, uuidv4()])),
        JSON.stringify,
      );
      const sampleSetToUuid = new InternMap<string[] | null, string>(
        sampleSetSelection?.map(sampleSet => ([sampleSet, uuidv4()])),
        JSON.stringify,
      );

      const result: DotPlotDatum[] = [];
      Array.from(dotData.entries()).forEach(([cellSetKey, firstLevelInternMap]) => {
        Array.from(firstLevelInternMap.entries()).forEach(([sampleSetKey, secondLevelInternMap]) => {
          Array.from(secondLevelInternMap.entries()).forEach(([geneKey, dotObj]) => {
            const featureName = geneKey;
            result.push({
              key: uuidv4(), // Unique key for this dot.

              featureKey: geneToUuid.get(geneKey),
              feature: featureLabelsMap?.get(featureName) || featureName,

              groupKey: cellSetToUuid.get(cellSetKey),
              group: cellSetKey?.at(-1),

              secondaryGroup: sampleSetKey?.at(-1),
              secondaryGroupKey: sampleSetToUuid.get(sampleSetKey),

              meanExpInGroup: dotObj.meanExpInGroup,
              fracPosInGroup: dotObj.fracPosInGroup,
              pctPosInGroup: dotObj.fracPosInGroup * 100.0,
            });
          });
        });
      });

      return [result, exprMax];
    }
    return [null, null];
  }, [expressionData, obsIndex, geneSelection,
    mergedCellSets, cellSetSelection,
    featureValueTransform, featureValueTransformCoefficient,
    posThreshold, featureLabelsMap,
    sampleEdges, sampleSets, sampleSetSelection, obsSetsColumns,
  ]);

  return [resultArr, meanExpressionMax];
}
