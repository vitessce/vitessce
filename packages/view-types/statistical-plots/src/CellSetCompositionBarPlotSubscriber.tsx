/* eslint-disable no-unused-vars */
import React, { useCallback } from 'react';
import {
  TitleInfo,
  useCoordination,
  useLoaders,
  useReady,
  useGridItemSize,
  useObsSetStatsData,
  useMatchingLoader,
  useColumnNameMapping,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import {
  ViewType,
  COMPONENT_COORDINATION_TYPES,
  ViewHelpMapping,
  DataType,
} from '@vitessce/constants-internal';
import { capitalize } from '@vitessce/utils';
import CellSetCompositionBarPlot from './CellSetCompositionBarPlot.js';
import { useStyles } from './styles.js';
import { useRawSetPaths } from './utils.js';

export function CellSetCompositionBarPlotSubscriber(props: ViewProps & { helpText?: string }) {
  const {
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    theme,
    helpText = ViewHelpMapping.OBS_SET_COMPOSITION_BAR_PLOT,
    helpViewTypes,
  } = props;

  const { classes } = useStyles();
  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    sampleType,
    obsSetSelection,
    obsSetColor,
    additionalObsSets: additionalCellSets,
    sampleSetSelection,
    sampleSetColor,
  }, {
    setObsSetSelection,
    setObsSetColor: setCellSetColor,
    setAdditionalObsSets: setAdditionalCellSets,
    setSampleSetSelection,
    setSampleSetColor,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.OBS_SET_COMPOSITION_BAR_PLOT],
    coordinationScopes,
  );
  const [width, height, containerRef] = useGridItemSize();

  const obsSetsLoader = useMatchingLoader(
    loaders, dataset, DataType.OBS_SETS, { obsType },
  );
  const sampleSetsLoader = useMatchingLoader(
    loaders, dataset, DataType.SAMPLE_SETS, { sampleType },
  );
  const obsSetsColumnNameMapping = useColumnNameMapping(obsSetsLoader);
  const obsSetsColumnNameMappingReversed = useColumnNameMapping(obsSetsLoader, true);
  const sampleSetsColumnNameMapping = useColumnNameMapping(sampleSetsLoader);
  const sampleSetsColumnNameMappingReversed = useColumnNameMapping(sampleSetsLoader, true);

  const rawSampleSetSelection = useRawSetPaths(sampleSetsColumnNameMapping, sampleSetSelection);
  const rawObsSetSelection = useRawSetPaths(obsSetsColumnNameMapping, obsSetSelection);

  const [
    { obsSetStats }, obsSetStatsStatus, obsSetStatsUrls, obsSetStatsError,
  ] = useObsSetStatsData(
    loaders, dataset, false,
    { obsType, sampleType },
    // These volcanoOptions are passed to ObsSetStatsAnndataLoader.loadMulti():
    { sampleSetSelection: rawSampleSetSelection, obsSetSelection: rawObsSetSelection },
  );

  const errors = [
    obsSetStatsError,
  ];

  const isReady = useReady([
    obsSetStatsStatus,
  ]);

  // Support a click handler which selects individual cell set bars.
  const onBarSelect = useCallback((setNamePath: string[], isShiftDown = false) => {
    // TODO: Implement different behavior when isShiftDown
    setObsSetSelection([setNamePath]);
  }, [setObsSetSelection]);

  // TODO: support the following options
  // - Use logFoldChange vs. intercept+effect for the bar y-value.
  // - Boolean flag to allow hiding non-significant bars.

  return (
    <TitleInfo
      title={`${capitalize(obsType)} Set Composition Analysis Plot`}
      removeGridComponent={removeGridComponent}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.OBS_SET_COMPOSITION_BAR_PLOT}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        {obsSetStats ? (
          <CellSetCompositionBarPlot
            theme={theme}
            width={width}
            height={height}
            obsType={obsType}
            obsSetsColumnNameMappingReversed={obsSetsColumnNameMappingReversed}
            sampleSetsColumnNameMappingReversed={sampleSetsColumnNameMappingReversed}
            sampleSetSelection={sampleSetSelection}
            obsSetSelection={obsSetSelection}
            obsSetColor={obsSetColor}
            sampleSetColor={sampleSetColor}
            data={obsSetStats}
            onBarSelect={onBarSelect}
          />
        ) : (
          <span>Select at least one {obsType} set and a pair of {sampleType} sets.</span>
        )}
      </div>
    </TitleInfo>
  );
}
