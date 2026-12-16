import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { clamp, debounce } from 'lodash-es';
import { VegaPlot, VEGA_THEMES } from '@vitessce/vega';
import type { VegaPlotProps } from '@vitessce/vega';
import { capitalize, pluralize } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';

export type HistogramDatum = { value: number; cellId: string };

type ExpressionHistogramProps = {
  geneSelection: string[] | null;
  obsType: string;
  featureType: string;
  featureValueType: string;
  data: HistogramDatum[] | null;
  theme: Theme;
  width: number | undefined;
  height: number | undefined;
  marginRight?: number;
  marginBottom?: number;
  onSelect: (range: [number, number]) => void;
};

/**
 * We use debounce, so that onSelect is called only after the user has finished the selection.
 * Due to vega-lite limitations, we cannot use the vega-lite signals to implement this.
 * See this issue: https://github.com/vega/vega-lite/issues/5728
 * See this for reference on what is supported: https://vega.github.io/vega-lite/docs/selection.html
 */

/**
 * Gene expression histogram displayed as a bar chart,
 * implemented with the VegaPlot component.
 * @param props.geneSelection The list of genes
 * currently selected.
 * @param props.data The expression data, an array
 * of objects with properties `value` and `gene`.
 * @param props.theme The name of the current Vitessce theme.
 * @param props.width The container width.
 * @param props.height The container height.
 * @param props.marginRight The size of the margin
 * on the right side of the plot, to account for the vega menu button.
 * By default, 90.
 * @param props.marginBottom The size of the margin
 * on the bottom of the plot, to account for long x-axis labels.
 * By default, 50.
 */
export default function ExpressionHistogram(props: ExpressionHistogramProps) {
  const {
    geneSelection,
    obsType,
    featureType,
    featureValueType,
    data,
    theme,
    width = 0,
    height = 0,
    marginRight = 90,
    marginBottom = 50,
    onSelect,
  } = props;

  const [selectedRanges, setSelectedRanges] = useState<[number, number] | undefined>(undefined);

  const isExpression = (
    featureType === 'gene' && featureValueType === 'expression'
  );
  // eslint-disable-next-line no-nested-ternary
  const xTitle = useMemo(() => {
    if (!geneSelection || geneSelection.length === 0) {
      return isExpression ? 'Total Transcript Count' : 'Sum of Feature Values';
    }
    if (geneSelection.length > 1) {
      // For multiple genes, use a generic label since aggregation strategy
      // is shown in the component title
      return isExpression ? 'Expression Value (aggregated)' : 'Aggregated Feature Value';
    }
    // Single gene selected
    return isExpression ? `Expression Value (${geneSelection[0]})` : `${geneSelection[0]}`;
  }, [geneSelection, isExpression]);

  const spec: VegaPlotProps['spec'] = {
    mark: 'bar',
    encoding: {
      x: {
        field: 'value',
        type: 'quantitative',
        bin: { maxbins: 50 },
        title: xTitle,
      },
      y: {
        type: 'quantitative',
        aggregate: 'count',
        title: `Number of ${capitalize(pluralize(obsType, 2))}`,
      },
      color: { value: 'gray' },
      opacity: {
        condition: { param: 'brush', value: 1 },
        value: 0.7,
      },
    },
    params: [
      {
        name: 'brush',
        select: { type: 'interval', encodings: ['x'] },
      },
    ],
    width: clamp(width - marginRight, 10, Infinity),
    height: clamp(height - marginBottom, 10, Infinity),
    config: VEGA_THEMES[theme],
  };

  const handleSignal = (name: string, value: { value?: [number, number] }) => {
    if (name === 'brush') {
      setSelectedRanges(value.value);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedOnSelect = useCallback(debounce((
    ranges: [number, number],
    latestOnSelect: ExpressionHistogramProps['onSelect'],
  ) => {
    latestOnSelect(ranges);
    // We set a debounce timer of 1000ms: the assumption here is that the user has
    // finished the selection when there's been no mouse movement on the histogram for a second.
    // We do not pass any dependencies for the useCallback
    // since we only want to define the debounced function once (on the initial render).
  }, 1000), []);

  useEffect(() => {
    if (!selectedRanges) return undefined;

    // Call the debounced function instead of directly calling onSelect
    debouncedOnSelect(selectedRanges, onSelect);

    // Clean up the debounce timer when the component unmounts or the dependency changes
    return () => {
      debouncedOnSelect.cancel();
    };
  // We only want to call the debounced function when the selectedRanges changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRanges]);

  const signalListeners = { brush: handleSignal };

  return (
    <VegaPlot
      data={data}
      signalListeners={signalListeners}
      spec={spec}
    />
  );
}
