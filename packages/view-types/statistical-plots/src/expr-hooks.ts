/* eslint-disable camelcase */
/* eslint-disable max-len */
import { InternMap } from 'internmap';
import { scaleLinear } from 'd3-scale';
import {
  bin,
  min,
  max,
  mean as d3_mean,
  deviation as d3_deviation,
  ascending as d3_ascending,
  quantileSorted,
} from 'd3-array';

export const DEFAULT_FEATURE_VALUE_OUTLIER_MODE = 'keepWithinChauvenetFences';

/** A selected set path, or null when there is no selection to stratify by. */
type StratumKey = string[] | null;

/** Keyed by cell set path, then by sample set path (as InternMaps). */
export type StratifiedMap<V> = Map<StratumKey, Map<StratumKey, V>>;

export type ExpressionSummary = {
  quartiles: [number, number, number];
  range: [number, number];
  whiskers: [number, number];
  chauvenetRange: [number, number];
  nonOutliers: number[];
};

export type DotSummary = {
  meanExpInGroup: number;
  fracPosInGroup: number;
};

/**
 * Get the [min, max] interval of values to retain,
 * according to the outlier mode.
 * @param outlierMode One of 'keepAll', 'keepWithinChauvenetFences', 'keepWithinTukeyInnerFences'.
 * @returns The interval of retained values.
 */
function getRetainedRange(
  { chauvenetRange, quartiles }: Pick<ExpressionSummary, 'chauvenetRange' | 'quartiles'>,
  outlierMode: string | null,
): [number, number] {
  const mode = outlierMode ?? DEFAULT_FEATURE_VALUE_OUTLIER_MODE;
  if (mode === 'keepAll') {
    return [-Infinity, Infinity];
  }
  if (mode === 'keepWithinTukeyInnerFences') {
    // Tukey's fences.
    const [q1, , q3] = quartiles;
    const iqr = q3 - q1;
    return [q1 - 1.5 * iqr, q3 + 1.5 * iqr];
  }
  // 'keepWithinChauvenetFences'
  return chauvenetRange;
}

// Reference: https://github.com/d3/d3-array/issues/180#issuecomment-851378012
// The values of an empty group are undefined, which gives NaN summary statistics.
function summarize(
  iterable: number[], keepZeros: boolean, outlierMode: string | null,
): ExpressionSummary {
  const values = iterable
    .filter(d => keepZeros || d !== 0.0)
    .sort(d3_ascending);
  const minVal = values[0];
  const maxVal = values[values.length - 1];
  const q1 = quantileSorted(values, 0.25) ?? NaN;
  const q2 = quantileSorted(values, 0.5) ?? NaN;
  const q3 = quantileSorted(values, 0.75) ?? NaN;
  const iqr = q3 - q1; // interquartile range
  const r0 = Math.max(minVal, q1 - iqr * 1.5);
  const r1 = Math.min(maxVal, q3 + iqr * 1.5);
  let i = -1;
  while (values[++i] < r0);
  const w0 = values[i];
  while (values[++i] <= r1);
  const w1 = values[i - 1];

  // Chauvenet
  // Reference: https://en.wikipedia.org/wiki/Chauvenet%27s_criterion
  const mean = d3_mean(values) ?? NaN;
  const stdv = d3_deviation(values) ?? NaN;
  const c0 = mean - 3 * stdv;
  const c1 = mean + 3 * stdv;

  const quartiles: [number, number, number] = [q1, q2, q3];
  const chauvenetRange: [number, number] = [c0, c1];
  const [lo, hi] = getRetainedRange({ quartiles, chauvenetRange }, outlierMode);

  return {
    quartiles,
    range: [r0, r1],
    whiskers: [w0, w1],
    chauvenetRange,
    nonOutliers: values.filter(v => lo <= v && v <= hi),
  };
}

/**
 * Supports three-level stratified input
 * (cell set, sample set, gene).
 */
export function dotStratifiedExpressionData(
  stratifiedResult: StratifiedMap<Map<string, number[]>>, posThreshold: number,
): StratifiedMap<Map<string, DotSummary>> {
  const result: StratifiedMap<Map<string, DotSummary>> = new InternMap([], JSON.stringify);
  Array.from(stratifiedResult.entries()).forEach(([cellSetKey, firstLevelInternMap]) => {
    const sampleMap = new InternMap<StratumKey, Map<string, DotSummary>>([], JSON.stringify);
    result.set(cellSetKey, sampleMap);
    Array.from(firstLevelInternMap.entries()).forEach(([sampleSetKey, secondLevelInternMap]) => {
      const geneMap = new InternMap<string, DotSummary>([], JSON.stringify);
      sampleMap.set(sampleSetKey, geneMap);
      Array.from(secondLevelInternMap.entries()).forEach(([geneKey, values]) => {
        if (values) {
          const exprMean = d3_mean(values) ?? NaN;
          const numPos = values.reduce((acc, val) => (val > posThreshold ? acc + 1 : acc), 0);
          const fracPos = numPos / values.length;

          const dotSummary = {
            meanExpInGroup: exprMean,
            fracPosInGroup: fracPos,
          };

          geneMap.set(geneKey, dotSummary);
        }
      });
    });
  });
  return result;
}

/**
 * Supports two-level stratified input
 * (cell set, sample set).
 * @param outlierMode How to handle outliers
 * within each group: 'keepAll', 'keepWithinChauvenetFences' (mean +/- 3 SD), or
 * 'keepWithinTukeyInnerFences' (Q1 - 1.5 * IQR, Q3 + 1.5 * IQR). Defaults to 'keepWithinChauvenetFences'.
 */
export function summarizeStratifiedExpressionData(
  stratifiedResult: StratifiedMap<number[] | undefined>, keepZeros: boolean,
  outlierMode: string | null = null,
): StratifiedMap<ExpressionSummary> {
  const summarizedResult: StratifiedMap<ExpressionSummary> = new InternMap([], JSON.stringify);
  Array.from(stratifiedResult.entries()).forEach(([cellSetKey, firstLevelInternMap]) => {
    const sampleMap = new InternMap<StratumKey, ExpressionSummary>([], JSON.stringify);
    summarizedResult.set(cellSetKey, sampleMap);
    Array.from(firstLevelInternMap.entries()).forEach(([sampleSetKey, secondLevelInternMap]) => {
      const values = secondLevelInternMap ?? [];
      const summary = summarize(values, keepZeros, outlierMode);
      sampleMap.set(sampleSetKey, summary);
    });
  });

  return summarizedResult;
}

/**
 * Supports two-level summarized input
 * (cell set, sample set),
 * the output from summarizeStratifiedExpressionData.
 */
export function histogramStratifiedExpressionData(
  summarizedResult: StratifiedMap<ExpressionSummary>, binCount: number, yMinProp: number | null,
) {
  const groupSummaries = Array.from(summarizedResult.entries())
    .map(([cellSetKey, firstLevelInternMap]) => ({
      key: cellSetKey,
      value: Array.from(firstLevelInternMap.entries())
        .map(([sampleSetKey, secondLevelInternMap]) => ({
          key: sampleSetKey,
          value: secondLevelInternMap,
        })),
    }));

  const groupData = groupSummaries
    .map(({ key, value }) => ({
      key,
      value: value.map(({ key: subKey, value: subValue }) => (
        { key: subKey, value: subValue.nonOutliers }
      )),
    }));
  const trimmedData = groupData
    .map(kv => kv.value.map(subKv => subKv.value).flat())
    .flat();

  // Without data, the domain is [0, 0].
  const yMin = (yMinProp === null ? Math.min(0, min(trimmedData) ?? 0) : yMinProp);

  // For the y domain, use the yMin prop
  // to support a use case such as 'Aspect Ratio',
  // where the domain minimum should be 1 rather than 0.
  const y = scaleLinear()
    .domain([yMin, max(trimmedData) ?? 0]);

  const [domainMin, domainMax] = y.domain();
  const histogram = bin<number, number>()
    .thresholds(y.ticks(binCount))
    .domain([domainMin, domainMax]);

  const groupBins = groupData.map(kv => ({ key: kv.key,
    value: kv.value.map(subKv => (
      { key: subKv.key, value: histogram(subKv.value) }
    )) }));
  const groupBinsMax = max(
    groupBins
      .flatMap(d => d.value.flatMap(subKv => subKv.value.map(v => v.length))),
  );

  return {
    // Array of [{ key, value: [
    //   { key, value: {
    //      quartiles, range, whiskers, chauvenetRange, nonOutliers }
    //   }
    // ] }]
    groupSummaries,
    groupData, // Array of [{ key, value: [{ key, value: nonOutliers }] }]
    groupBins, // Array of [{ key, value: [{ key, value: histogram(nonOutliers) }] }]
    groupBinsMax, // Number
    y, // d3.scaleLinear without a range set
  };
}
