import {
  assert, describe, it, expect,
} from 'vitest';
import {
  stratifyExpressionData,
  aggregateStratifiedExpressionData,
} from '@vitessce/sets-utils';
import type { SetsTree } from '@vitessce/types';
import {
  summarizeStratifiedExpressionData,
  histogramStratifiedExpressionData,
} from './expr-hooks.js';

describe('Utility functions for processing expression data for statistical plots', () => {
  describe('summarizeStratifiedExpressionData function', () => {
    it('computes summarized information accurately', () => {
      const sampleEdges = new Map([
        ['cell1-1', 'donor1'],
        ['cell1-2', 'donor1'],
        ['cell1-3', 'donor1'],
        ['cell1-4', 'donor1'],

        ['cell2-1', 'donor2'],
        ['cell2-2', 'donor2'],
        ['cell2-3', 'donor2'],
        ['cell2-4', 'donor2'],
      ]);
      const sampleSets: SetsTree = {
        version: '0.1.3',
        tree: [
          {
            name: 'Clinical groups',
            children: [
              {
                name: 'AKI',
                set: [['donor1', null]],
              },
              {
                name: 'CKD',
                set: [['donor2', null]],
              },
            ],
          },
        ],
      };
      const sampleSetSelection = [
        ['Clinical groups', 'AKI'],
        ['Clinical groups', 'CKD'],
      ];
      const expressionData = [
        // Gene 1
        [10, 20, 30, 40, 11, 21, 31, 41],
      ];
      const obsIndex = ['cell1-1', 'cell1-2', 'cell1-3', 'cell1-4', 'cell2-1', 'cell2-2', 'cell2-3', 'cell2-4'];
      const mergedCellSets: SetsTree = {
        version: '0.1.3',
        tree: [
          {
            name: 'Cell type',
            children: [
              {
                name: 'T cell',
                set: [['cell1-1', null], ['cell1-3', null], ['cell2-1', null], ['cell2-3', null]],
              },
              {
                name: 'B cell',
                set: [['cell1-2', null], ['cell1-4', null], ['cell2-2', null], ['cell2-4', null]],
              },
            ],
          },
        ],
      };
      const geneSelection = [
        'Gene 1',
      ];
      const cellSetSelection = [
        ['Cell type', 'T cell'],
        ['Cell type', 'B cell'],
      ];
      const cellSetColor = [
        { set: ['Cell type', 'T cell'], color: [255, 0, 0] },
        { set: ['Cell type', 'B cell'], color: [0, 255, 0] },
      ];
      const featureValueTransform = null;
      const featureValueTransformCoefficient = 1;
      const featureAggregationStrategy = 'first';

      const [result] = stratifyExpressionData(
        sampleEdges, sampleSets, sampleSetSelection,
        expressionData, obsIndex, mergedCellSets,
        geneSelection, cellSetSelection, cellSetColor,
        featureValueTransform, featureValueTransformCoefficient,
      );
      assert(result);
      const aggregateData = aggregateStratifiedExpressionData(
        result, geneSelection, featureAggregationStrategy,
      );
      const summaryResult = summarizeStratifiedExpressionData(aggregateData, true);

      expect(Array.from(summaryResult.keys())).toEqual([['Cell type', 'T cell'], ['Cell type', 'B cell']]);
      const tCellSummaries = summaryResult.get(['Cell type', 'T cell']);
      assert(tCellSummaries);
      expect(Array.from(tCellSummaries.keys())).toEqual([['Clinical groups', 'AKI'], ['Clinical groups', 'CKD']]);
      const akiSummary = tCellSummaries.get(['Clinical groups', 'AKI']);
      assert(akiSummary);
      expect(Object.keys(akiSummary)).toEqual([
        'quartiles',
        'range',
        'whiskers',
        'chauvenetRange',
        'nonOutliers',
      ]);

      const histogramResult = histogramStratifiedExpressionData(summaryResult, 16, null);

      expect(Object.keys(histogramResult)).toEqual([
        'groupSummaries',
        'groupData',
        'groupBins',
        'groupBinsMax',
        'y',
      ]);
      expect(histogramResult.groupSummaries.map(d => d.key)).toEqual([['Cell type', 'T cell'], ['Cell type', 'B cell']]);
      expect(histogramResult.groupBinsMax).toEqual(1);
    });
  });

  describe('summarizeStratifiedExpressionData outlier modes', () => {
    // Values 1..20, plus a moderate outlier (50) and an extreme outlier (1000).
    const values = [...Array.from({ length: 20 }, (_, i) => i + 1), 50, 1000];
    const stratified = new Map([
      [['Cell type', 'T cell'], new Map([[['all'], values]])],
    ]);
    const getNonOutliers = (outlierMode: string | null | undefined) => {
      const summary = summarizeStratifiedExpressionData(stratified, true, outlierMode)
        .get(['Cell type', 'T cell'])?.get(['all']);
      assert(summary);
      return summary.nonOutliers;
    };

    it('removes values beyond mean +/- 3 SD by default', () => {
      const defaultResult = getNonOutliers(undefined);
      expect(defaultResult).toEqual(getNonOutliers(null));
      expect(defaultResult).toEqual(getNonOutliers('keepWithinChauvenetFences'));
      expect(defaultResult).toContain(50);
      expect(defaultResult).not.toContain(1000);
      expect(defaultResult.length).toEqual(21);
    });

    it('removes values beyond 1.5 IQR in iqr mode', () => {
      const result = getNonOutliers('keepWithinTukeyInnerFences');
      expect(result).not.toContain(50);
      expect(result).not.toContain(1000);
      expect(result.length).toEqual(20);
    });

    it('keeps all values in keepAll mode', () => {
      const result = getNonOutliers('keepAll');
      expect(result.length).toEqual(22);
      expect(result).toContain(1000);
      const { y } = histogramStratifiedExpressionData(
        summarizeStratifiedExpressionData(stratified, true, 'keepAll'), 16, null,
      );
      expect(y.domain()[1]).toEqual(1000);
    });
  });
});
