import React, {
  useMemo, useCallback,
} from 'react';
import {
  TitleInfo,
  useCoordination, useLoaders,
  useUrls, useReady, useGridItemSize,
  useObsFeatureMatrixData, useFeatureSelection,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { setObsSelection, getObsInfoFromDataWithinRange } from '@vitessce/sets-utils';
import { aggregateFeatureArrays, resolveFeatureAggregationStrategy } from '@vitessce/utils';
import ExpressionHistogram from './ExpressionHistogram.js';
import type { HistogramDatum } from './ExpressionHistogram.js';
import { useStyles } from './styles.js';
/**
 * A subscriber component for `ExpressionHistogram`,
 * which listens for gene selection updates and
 * `GRID_RESIZE` events.
 * @param props.removeGridComponent The grid component removal function.
 * @param props.coordinationScopes An object mapping coordination
 * types to coordination scopes.
 * @param props.theme The name of the current Vitessce theme.
 */
export function ExpressionHistogramSubscriber(props: ViewProps & {
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  helpText?: string;
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    helpText = ViewHelpMapping.FEATURE_VALUE_HISTOGRAM,
    helpViewTypes,
  } = props;

  const { classes } = useStyles();
  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    featureType,
    featureValueType,
    featureSelection: geneSelection,
    featureAggregationStrategy,
    additionalObsSets: additionalCellSets,
    obsSetColor: cellSetColor,
  }, {
    setAdditionalObsSets: setAdditionalCellSets,
    setObsSetColor: setCellSetColor,
    setObsColorEncoding: setCellColorEncoding,
    setObsSetSelection: setCellSetSelection,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.FEATURE_VALUE_HISTOGRAM],
    coordinationScopes,
  );

  const [width, height, containerRef] = useGridItemSize();

  // Get data from loaders using the data hooks.
  const [
    { obsIndex, featureIndex, obsFeatureMatrix },
    matrixStatus, matrixUrls, matrixError,
  ] = useObsFeatureMatrixData(
    loaders, dataset, true, {}, {},
    { obsType, featureType, featureValueType },
  );
  const [
    // eslint-disable-next-line no-unused-vars
    expressionData, loadedFeatureSelection, featureSelectionStatus, featureSelectionErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, geneSelection,
    { obsType, featureType, featureValueType },
  );
  // Consolidate error values from data hooks.
  const errors = [
    matrixError,
    ...featureSelectionErrors,
  ];

  const isReady = useReady([
    matrixStatus,
    featureSelectionStatus,
  ]);
  const urls = useUrls([
    matrixUrls,
  ]);

  const numGenesSelected = geneSelection ? geneSelection.length : 0;
  // Convert a feature name into its index within the geneSelection.
  const aggregationStrategy = resolveFeatureAggregationStrategy(
    featureAggregationStrategy, geneSelection,
  ) ?? 'first';
  // Show the feature name rather than its index.
  const aggregationStrategyLabel = typeof aggregationStrategy === 'number'
    ? geneSelection?.[aggregationStrategy]
    : aggregationStrategy;
  const titleSuffix = (
    // eslint-disable-next-line no-nested-ternary
    numGenesSelected > 1 ? ` (${numGenesSelected} genes, ${aggregationStrategyLabel})`
      : (numGenesSelected === 1 ? ` (${geneSelection?.[0]})` : '')
  );

  // From the expression matrix and the list of selected genes,
  // generate the array of data points for the histogram.
  const data = useMemo((): HistogramDatum[] | null => {
    if (!obsIndex || !featureIndex || !obsFeatureMatrix) {
      return null;
    }
    if (numGenesSelected > 0 && expressionData) {
      // Wait until the values of every selected gene have loaded.
      const loadedExpressionData = expressionData.flatMap(arr => (arr ? [arr] : []));
      if (loadedExpressionData.length < expressionData.length) {
        return null;
      }
      let firstValues = loadedExpressionData[0];
      if (numGenesSelected > 1) {
        const aggregatedData = aggregateFeatureArrays(loadedExpressionData, aggregationStrategy);
        if (aggregatedData) {
          firstValues = aggregatedData;
        } else {
          console.error('Error aggregating feature arrays');
        }
      }
      return obsIndex.map((cellId, cellIndex) => {
        const value = firstValues[cellIndex];
        // Create new cellColors map based on the selected gene.
        const newItem = { value, cellId };
        return newItem;
      });
    }
    const numGenes = featureIndex.length;
    const { data: matrixData } = obsFeatureMatrix;
    return obsIndex.map((cellId, cellIndex) => {
      // Sum the row, skipping NaN values as d3.sum does.
      let sumValue = 0;
      for (let j = cellIndex * numGenes; j < (cellIndex + 1) * numGenes; j += 1) {
        sumValue += matrixData[j] || 0;
      }
      const newItem = { value: sumValue, cellId };
      return newItem;
    });
  }, [obsIndex, featureIndex, obsFeatureMatrix, expressionData,
    numGenesSelected, aggregationStrategy,
  ]);

  const onSelect = useCallback((value: [number, number]) => {
    const geneName = (
      // eslint-disable-next-line no-nested-ternary
      numGenesSelected > 1 ? `${numGenesSelected} genes (${aggregationStrategyLabel})`
        : (numGenesSelected === 1 ? ` ${geneSelection?.[0]}` : 'transcript count')
    );

    const selectedCellIds = getObsInfoFromDataWithinRange(value, data ?? []);
    setObsSelection(
      selectedCellIds, additionalCellSets, cellSetColor,
      setCellSetSelection, setAdditionalCellSets, setCellSetColor,
      setCellColorEncoding,
      'Selection ',
      `: based on ${geneName} in range [${value[0].toFixed(1)}, ${value[1].toFixed(1)}] `,
    );
  }, [additionalCellSets, cellSetColor, data, setAdditionalCellSets,
    setCellColorEncoding, setCellSetColor, setCellSetSelection,
    numGenesSelected, aggregationStrategyLabel, geneSelection,
  ]);

  return (
    <TitleInfo
      title={`Histogram ${titleSuffix}`}
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      urls={urls}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.FEATURE_VALUE_HISTOGRAM}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        <ExpressionHistogram
          geneSelection={geneSelection}
          obsType={obsType}
          featureType={featureType}
          featureValueType={featureValueType}
          onSelect={onSelect}
          data={data}
          theme={theme}
          width={width}
          height={height}
        />
      </div>
    </TitleInfo>
  );
}
