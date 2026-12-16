import React, { useMemo, useCallback } from 'react';
import {
  TitleInfo,
  useCoordination,
  useLoaders,
  useUrls,
  useReady,
  useGridItemSize,
  useFeatureSelection,
  useObsFeatureMatrixIndices,
  useFeatureLabelsData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { setObsSelection } from '@vitessce/sets-utils';
import FeatureBarPlot from './FeatureBarPlot.js';
import type { FeatureBarDatum } from './FeatureBarPlot.js';
import { useStyles } from './styles.js';

export function FeatureBarPlotSubscriber(props: ViewProps & {
  yMin?: number;
  yUnits?: string | null;
  helpText?: string;
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    theme,
    yMin = 0,
    yUnits = null,
    helpText = ViewHelpMapping.FEATURE_BAR_PLOT,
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
    obsHighlight: cellHighlight,
    additionalObsSets: additionalCellSets,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
  }, {
    setObsSetSelection: setCellSetSelection,
    setObsHighlight: setCellHighlight,
    setObsSetColor: setCellSetColor,
    setObsColorEncoding: setCellColorEncoding,
    setAdditionalObsSets: setAdditionalCellSets,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.FEATURE_BAR_PLOT],
    coordinationScopes,
  );
  // console.log("BarPlot: " + cellHighlight)
  const [width, height, containerRef] = useGridItemSize();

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
    { featureLabelsMap }, featureLabelsStatus, featureLabelsUrls, featureLabelsError,
  ] = useFeatureLabelsData(
    loaders, dataset, false, {}, {},
    { featureType },
  );
  const [
    { obsIndex }, matrixIndicesStatus, matrixIndicesUrls, matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );
  // Consolidate error values from data hooks.
  const errors = [
    ...featureSelectionErrors,
    featureLabelsError,
    matrixIndicesError,
  ];
  const isReady = useReady([
    featureSelectionStatus,
    matrixIndicesStatus,
    featureLabelsStatus,
  ]);
  const urls = useUrls([
    featureLabelsUrls,
    matrixIndicesUrls,
  ]);

  const onBarSelect = useCallback((obsId: string) => {
    const obsIdsToSelect = [obsId];
    setObsSelection(
      obsIdsToSelect, additionalCellSets, cellSetColor,
      setCellSetSelection, setAdditionalCellSets, setCellSetColor,
      setCellColorEncoding,
    );
  }, [additionalCellSets, cellSetColor, setCellColorEncoding,
    setAdditionalCellSets, setCellSetColor, setCellSetSelection]);

  const onBarHighlight = useCallback((obsId: string | null) => {
    setCellHighlight(obsId);
  }, []);

  const firstGeneSelected = geneSelection && geneSelection.length >= 1
    ? (featureLabelsMap?.get(geneSelection[0]) || geneSelection[0])
    : null;

  const [expressionArr, expressionMax] = useMemo((): [FeatureBarDatum[] | null, number | null] => {
    const firstGeneValues = expressionData?.[0];
    if (firstGeneSelected && firstGeneValues && obsIndex) {
      let exprMax = -Infinity;
      const exprValues = obsIndex.map((obsId, cellIndex) => {
        const value = firstGeneValues[cellIndex];
        exprMax = Math.max(value, exprMax);
        return { obsId, value, feature: firstGeneSelected };
      });
      return [exprValues, exprMax];
    }
    return [null, null];
  }, [expressionData, obsIndex, geneSelection, theme,
    featureValueTransform, featureValueTransformCoefficient,
    firstGeneSelected,
  ]);

  return (
    <TitleInfo
      title={`Feature Values${(firstGeneSelected ? ` (${firstGeneSelected})` : '')}`}
      removeGridComponent={removeGridComponent}
      urls={urls}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.FEATURE_BAR_PLOT}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        {expressionArr && expressionMax !== null ? (
          <FeatureBarPlot
            yMin={yMin}
            yMax={expressionMax}
            yUnits={yUnits}
            data={expressionArr}
            theme={theme}
            width={width}
            height={height}
            obsType={obsType}
            cellHighlight={cellHighlight}
            cellSetSelection={cellSetSelection}
            additionalCellSets={additionalCellSets}
            cellSetColor={cellSetColor}
            featureType={featureType}
            featureValueType={featureValueType}
            featureName={firstGeneSelected}
            onBarSelect={onBarSelect}
            onBarHighlight={onBarHighlight}
          />
        ) : (
          <span>Select a {featureType}.</span>
        )}
      </div>
    </TitleInfo>
  );
}
