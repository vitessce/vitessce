import React, { useCallback } from 'react';
import {
  TitleInfo,
  useCoordination, useLoaders,
  useUrls, useReady, useGridItemSize,
  useFeatureSelection, useObsSetsData,
  useObsFeatureMatrixIndices,
  useFeatureLabelsData,
  useSampleSetsData,
  useSampleEdgesData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { VALUE_TRANSFORM_OPTIONS } from '@vitessce/utils';
import CellSetExpressionPlotOptions from './CellSetExpressionPlotOptions.js';
import DotPlot from './DotPlot.js';
import { useStyles } from './styles.js';
import { useExpressionSummaries } from './dot-plot-hook.js';

/**
 * A subscriber component for DotPlot.
 * @param props.removeGridComponent The grid component removal function.
 * @param props.coordinationScopes An object mapping coordination
 * types to coordination scopes.
 * @param props.theme The name of the current Vitessce theme.
 */
export function DotPlotSubscriber(props: { removeGridComponent: ((...args: unknown[]) => unknown); coordinationScopes: Record<string, unknown>; theme: string; }) {
  const {
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    theme,
    title = 'Dot Plot',
    transpose = true,
    helpText = ViewHelpMapping.DOT_PLOT,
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
    featureValuePositivityThreshold: posThreshold,
    featureValueColormap,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
    additionalObsSets: additionalCellSets,
    sampleType,
    sampleSetSelection,
    // eslint-disable-next-line no-unused-vars
    featureAggregationStrategy,
  }, {
    setFeatureValueTransform,
    setFeatureValueTransformCoefficient,
    setFeatureValuePositivityThreshold: setPosThreshold,
    setFeatureValueColormap,
    setFeatureAggregationStrategy,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.DOT_PLOT],
    coordinationScopes,
  );

  const [width, height, containerRef] = useGridItemSize();

  const transformOptions = VALUE_TRANSFORM_OPTIONS;
  const isStratified = Array.isArray(sampleSetSelection) && sampleSetSelection.length > 1;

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
    { featureLabelsMap }, featureLabelsStatus, featureLabelsUrl, featureLabelsError,
  ] = useFeatureLabelsData(
    loaders, dataset, false, {}, {},
    { featureType },
  );
  const [
    { obsIndex }, matrixIndicesStatus, matrixIndicesUrl, matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );
  const [
    { obsSets: cellSets, obsSetsColumns }, obsSetsStatus, obsSetsUrl, obsSetsError,
  ] = useObsSetsData(
    loaders, dataset, true, {}, {},
    { obsType },
  );

  const [
    { sampleSets }, sampleSetsStatus, sampleSetsUrl, sampleSetsError,
  ] = useSampleSetsData(
    loaders, dataset, false, {}, {},
    { sampleType },
  );

  const [
    { sampleEdges }, sampleEdgesStatus, sampleEdgesUrl, sampleEdgesError,
  ] = useSampleEdgesData(
    loaders, dataset, false, {}, {},
    { obsType, sampleType },
  );

  // Consolidate error values from data hooks.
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
    sampleSetsStatus,
    sampleEdgesStatus,
  ]);
  const urls = useUrls([
    featureLabelsUrl,
    matrixIndicesUrl,
    obsSetsUrl,
    sampleSetsUrl,
    sampleEdgesUrl,
  ]);

  const [resultArr, meanExpressionMax] = useExpressionSummaries(
    sampleEdges, sampleSets, sampleSetSelection,
    expressionData, obsIndex, cellSets, additionalCellSets,
    geneSelection, cellSetSelection, cellSetColor,
    featureValueTransform, featureValueTransformCoefficient,
    posThreshold, featureLabelsMap,
    obsSetsColumns,
  );
  const selectedTransformName = transformOptions.find(
    o => o.value === featureValueTransform,
  )?.name;

  // eslint-disable-next-line no-unused-vars
  const onDotSelect = useCallback((featureName, isShiftDown = false) => {
    // TODO: Implement different behavior when isShiftDown
    // / (featureName array will need to be aggregated)
    // Store the feature name rather than its index, so that the
    // selection remains valid when the geneSelection is reordered.
    if (geneSelection.includes(featureName?.[0])) {
      setFeatureAggregationStrategy(featureName[0]);
    }
  }, [setFeatureAggregationStrategy, geneSelection]);

  return (
    <TitleInfo
      title={title}
      removeGridComponent={removeGridComponent}
      urls={urls}
      theme={theme}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.DOT_PLOT}
      options={(
        <CellSetExpressionPlotOptions
          featureValueTransform={featureValueTransform}
          setFeatureValueTransform={setFeatureValueTransform}
          featureValueTransformCoefficient={featureValueTransformCoefficient}
          setFeatureValueTransformCoefficient={setFeatureValueTransformCoefficient}
          transformOptions={transformOptions}
          featureValuePositivityThreshold={posThreshold}
          setFeatureValuePositivityThreshold={setPosThreshold}
          featureValueColormap={featureValueColormap}
          setFeatureValueColormap={setFeatureValueColormap}
        />
      )}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        {resultArr ? (
          <DotPlot
            isStratified={isStratified}
            transpose={transpose}
            domainMax={meanExpressionMax}
            data={resultArr}
            theme={theme}
            width={width}
            height={height}
            obsType={obsType}
            sampleType={sampleType}
            featureType={featureType}
            featureValueType={featureValueType}
            featureValueTransformName={selectedTransformName}
            featureValueColormap={featureValueColormap}
            obsSetSelection={cellSetSelection}
            obsSetColor={cellSetColor}
            onDotSelect={onDotSelect}
          />
        ) : (
          <span>Select at least one {featureType}.</span>
        )}
      </div>
    </TitleInfo>
  );
}
