import React, { useMemo } from 'react';
import {
  TitleInfo,
  useCoordination, useLoaders,
  useUrls, useReady, useGridItemSize,
  useFeatureSelection, useObsSetsData,
  useObsFeatureMatrixIndices,
  useFeatureLabelsData,
  useSampleSetsData,
  useSampleEdgesData,
  useExpandedFeatureLabelsMap,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import type { ObsSetsColumns, SetColor, SetsTree } from '@vitessce/types';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import {
  VALUE_TRANSFORM_OPTIONS, capitalize, cleanFeatureId, resolveFeatureAggregationStrategy,
} from '@vitessce/utils';
import type { FeatureArray, Theme } from '@vitessce/utils';
import {
  treeToSetSizesBySetNames,
  mergeObsSets,
  stratifyExpressionData,
  aggregateStratifiedExpressionData,
} from '@vitessce/sets-utils';
import CellSetExpressionPlotOptions from './CellSetExpressionPlotOptions.js';
import CellSetExpressionPlot from './CellSetExpressionPlot.js';
import { useStyles } from './styles.js';
import {
  summarizeStratifiedExpressionData,
  histogramStratifiedExpressionData,
} from './expr-hooks.js';

const DEFAULT_FEATURE_AGGREGATION_STRATEGY = 'first';

function featureSummary(geneSelection: string[], featureAggregationStrategy: string | number) {
  if (featureAggregationStrategy === 'first') {
    return geneSelection?.[0];
  } if (featureAggregationStrategy === 'last') {
    return geneSelection?.at(-1);
  } if (typeof featureAggregationStrategy === 'number') {
    const i = featureAggregationStrategy;
    return geneSelection?.[i];
  } if (featureAggregationStrategy === 'sum') {
    // TODO: make these .join()-ed labels more scalable,
    // in particular, if more than 10 or so elements.
    return geneSelection?.join(' + ');
  } if (featureAggregationStrategy === 'mean') {
    return `Mean of ${geneSelection?.join(', ')}`;
  } if (featureAggregationStrategy === 'difference') {
    return geneSelection?.join(' - ');
  }
  return '';
}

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
 */
function useExpressionByCellSet(
  sampleEdges: Map<string, string> | undefined, sampleSets: SetsTree | undefined,
  sampleSetSelection: string[][] | null,
  expressionData: (FeatureArray | null)[] | null, obsIndex: string[] | undefined,
  cellSets: SetsTree | undefined, additionalCellSets: SetsTree | null,
  geneSelection: string[] | null, cellSetSelection: string[][] | null,
  cellSetColor: SetColor[] | null,
  featureValueTransform: Parameters<typeof stratifyExpressionData>[9],
  featureValueTransformCoefficient: number,
  theme: Theme, yMinProp: number | null, featureAggregationStrategy: string | number,
  obsSetsColumns: ObsSetsColumns | undefined, featureValueOutlierMode: string | null,
) {
  const mergedCellSets = useMemo(
    () => mergeObsSets(cellSets, additionalCellSets),
    [cellSets, additionalCellSets],
  );

  // From the expression matrix and the list of selected genes / cell sets,
  // generate the array of data points for the plot.
  const [expressionArr, expressionMax] = useMemo(() => {
    const [stratifiedData, exprMax] = stratifyExpressionData(
      sampleEdges ?? null, sampleSets ?? null, sampleSetSelection,
      expressionData, obsIndex ?? [], mergedCellSets,
      geneSelection ?? [], cellSetSelection, cellSetColor,
      featureValueTransform, featureValueTransformCoefficient,
      // Raw codes let the strata come from typed arrays when the indices match.
      { obsSetsColumns },
    );
    if (stratifiedData && geneSelection) {
      const aggregateData = aggregateStratifiedExpressionData(
        stratifiedData, geneSelection, featureAggregationStrategy,
      );
      const summarizedData = summarizeStratifiedExpressionData(
        aggregateData, true, featureValueOutlierMode,
      );
      const histogramData = histogramStratifiedExpressionData(
        summarizedData, 16, yMinProp,
      );
      return [histogramData, exprMax] as const;
    }
    return [null, null] as const;
  }, [expressionData, obsIndex, geneSelection, theme,
    mergedCellSets, cellSetSelection, cellSetColor,
    featureValueTransform, featureValueTransformCoefficient,
    yMinProp, sampleEdges, sampleSets, sampleSetSelection,
    featureAggregationStrategy, obsSetsColumns, featureValueOutlierMode,
  ]);

  // From the cell sets hierarchy and the list of selected cell sets,
  // generate the array of set sizes data points for the bar plot.
  const setArr = useMemo(() => (mergedCellSets && cellSetSelection && cellSetColor
    ? treeToSetSizesBySetNames(
      mergedCellSets, cellSetSelection, cellSetSelection, cellSetColor, theme,
    )
    : []
  ), [mergedCellSets, cellSetSelection, cellSetColor, theme]);

  return [expressionArr, setArr, expressionMax] as const;
}

/**
 * A subscriber component for `CellSetExpressionPlot`,
 * which listens for gene selection updates and
 * `GRID_RESIZE` events.
 * @param props.removeGridComponent The grid component removal function.
 * @param props.coordinationScopes An object mapping coordination
 * types to coordination scopes.
 * @param props.theme The name of the current Vitessce theme.
 */
export function CellSetExpressionPlotSubscriber(props: ViewProps & {
  title?: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  xAxisTitle?: string;
  jitter?: boolean;
  yMin?: number | null;
  yUnits?: string | null;
  helpText?: string;
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    title,
    xAxisTitle,
    jitter = false,
    yMin = null,
    yUnits = null,
    helpText = ViewHelpMapping.OBS_SET_FEATURE_VALUE_DISTRIBUTION,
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
    featureValueTransform,
    featureValueTransformCoefficient,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
    additionalObsSets: additionalCellSets,
    sampleType,
    sampleSetSelection,
    sampleSetColor,
    featureAggregationStrategy,
    featureValueOutlierMode,
  }, {
    setFeatureValueTransform,
    setFeatureValueTransformCoefficient,
    setSampleSetColor,
    setFeatureAggregationStrategy,
    setFeatureValueOutlierMode,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.OBS_SET_FEATURE_VALUE_DISTRIBUTION],
    coordinationScopes,
  );

  const [width, height, containerRef] = useGridItemSize();

  const transformOptions = VALUE_TRANSFORM_OPTIONS;

  // Get data from loaders using the data hooks.
  const [
    // eslint-disable-next-line no-unused-vars
    expressionData, loadedFeatureSelection, featureSelectionStatus, featureSelectionErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, geneSelection,
    { obsType, featureType, featureValueType },
  );
  // TODO: support multiple feature labels using featureLabelsType coordination values.
  const [
    { featureLabelsMap: featureLabelsMapOrig },
    featureLabelsStatus,
    featureLabelsUrls,
    featureLabelsError,
  ] = useFeatureLabelsData(
    loaders, dataset, false, {}, {},
    { featureType },
  );
  const [featureLabelsMap, expandedFeatureLabelsStatus] = useExpandedFeatureLabelsMap(
    featureType, featureLabelsMapOrig, { stripCuriePrefixes: true },
  );
  const [
    { obsIndex }, matrixIndicesStatus, matrixIndicesUrls, matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );
  const [
    { obsSets: cellSets, obsSetsColumns }, obsSetsStatus, obsSetsUrls, obsSetsError,
  ] = useObsSetsData(
    loaders, dataset, true, {}, {},
    { obsType },
  );

  const [
    { sampleSets }, sampleSetsStatus, sampleSetsUrls, sampleSetsError,
  ] = useSampleSetsData(
    loaders, dataset, false,
    { setSampleSetColor },
    { sampleSetColor },
    { sampleType },
  );

  const [
    { sampleEdges }, sampleEdgesStatus, sampleEdgesUrls, sampleEdgesError,
  ] = useSampleEdgesData(
    loaders, dataset, false, {}, {},
    { obsType, sampleType },
  );

  const errors = [
    ...featureSelectionErrors,
    featureLabelsError,
    matrixIndicesError,
    obsSetsError,
    sampleSetsError,
    sampleEdgesError,
  ];

  const isReady = useReady([
    featureSelectionStatus,
    matrixIndicesStatus,
    obsSetsStatus,
    featureLabelsStatus,
    expandedFeatureLabelsStatus,
    sampleSetsStatus,
    sampleEdgesStatus,
  ]);
  const urls = useUrls([
    featureLabelsUrls,
    matrixIndicesUrls,
    obsSetsUrls,
    sampleSetsUrls,
    sampleEdgesUrls,
  ]);

  // Convert a feature name into its index within the geneSelection.
  const featureAggregationStrategyToUse = resolveFeatureAggregationStrategy(
    featureAggregationStrategy, geneSelection,
  ) ?? DEFAULT_FEATURE_AGGREGATION_STRATEGY;

  const [histogramData, setArr] = useExpressionByCellSet(
    sampleEdges, sampleSets, sampleSetSelection,
    expressionData, obsIndex, cellSets, additionalCellSets,
    geneSelection, cellSetSelection, cellSetColor,
    featureValueTransform, featureValueTransformCoefficient,
    theme, yMin, featureAggregationStrategyToUse,
    obsSetsColumns, featureValueOutlierMode,
  );

  const featureSuffix = useMemo(() => {
    const cleanedGeneSelection = geneSelection?.map(geneName => (
      featureLabelsMap?.get(geneName)
      || featureLabelsMap?.get(cleanFeatureId(geneName))
      || geneName
    ));
    if (Array.isArray(cleanedGeneSelection)) {
      return featureSummary(cleanedGeneSelection, featureAggregationStrategyToUse);
    }
    return null;
  }, [geneSelection, featureAggregationStrategyToUse]);

  const selectedTransformName = transformOptions.find(
    o => o.value === featureValueTransform,
  )?.name;
    // Use empty string when firstGeneSelected is null
  const titleSuffix = featureSuffix ? ` (${featureSuffix})` : '';

  return (
    <TitleInfo
      title={title ? `${title}${titleSuffix}`
        : `${capitalize(featureValueType)} by ${capitalize(obsType)} Set${titleSuffix}`
      }
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      urls={urls}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.OBS_SET_FEATURE_VALUE_DISTRIBUTION}
      options={(
        <CellSetExpressionPlotOptions
          featureValueTransform={featureValueTransform}
          setFeatureValueTransform={setFeatureValueTransform}
          featureValueTransformCoefficient={featureValueTransformCoefficient}
          setFeatureValueTransformCoefficient={setFeatureValueTransformCoefficient}
          transformOptions={transformOptions}
          featureAggregationStrategy={featureAggregationStrategy}
          setFeatureAggregationStrategy={setFeatureAggregationStrategy}
          featureValueOutlierMode={featureValueOutlierMode}
          setFeatureValueOutlierMode={setFeatureValueOutlierMode}
        />
      )}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        {histogramData ? (
          <CellSetExpressionPlot
            yMin={yMin}
            yUnits={yUnits}
            jitter={jitter}
            obsSetSelection={cellSetSelection}
            obsSetColor={cellSetColor}
            sampleSetSelection={sampleSetSelection}
            sampleSetColor={sampleSetColor}
            colors={setArr}
            data={histogramData}
            theme={theme}
            width={width}
            height={height}
            obsType={obsType}
            featureType={featureType}
            featureValueType={featureValueType}
            featureValueTransformName={selectedTransformName}
            xAxisTitle={xAxisTitle}
          />
        ) : (
          <span>Select a {featureType}.</span>
        )}
      </div>
    </TitleInfo>
  );
}
