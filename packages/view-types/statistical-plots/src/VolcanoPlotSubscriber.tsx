/* eslint-disable no-unused-vars */
/* eslint-disable no-nested-ternary */
import React, { useMemo, useCallback } from 'react';
import {
  TitleInfo,
  useCoordination,
  useLoaders,
  useReady,
  useGridItemSize,
  useFeatureStatsData,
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
import VolcanoPlot from './VolcanoPlot.js';
import { useStyles } from './styles.js';
import VolcanoPlotOptions from './VolcanoPlotOptions.js';
import { useRawSetPaths } from './utils.js';

export function VolcanoPlotSubscriber(props: ViewProps & { title?: string; helpText?: string }) {
  const {
    title = 'Volcano Plot',
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    theme,
    helpText = ViewHelpMapping.VOLCANO_PLOT,
  } = props;

  const { classes } = useStyles();
  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    sampleType,
    featureType,
    obsSetSelection,
    obsSetColor,
    additionalObsSets: additionalCellSets,
    featurePointSignificanceThreshold,
    featurePointFoldChangeThreshold,
    featureLabelSignificanceThreshold,
    featureLabelFoldChangeThreshold,
    featureSelection,
    sampleSetSelection,
    sampleSetColor,
  }, {
    setObsSetSelection,
    setObsSetColor: setCellSetColor,
    setAdditionalObsSets: setAdditionalCellSets,
    setFeaturePointSignificanceThreshold,
    setFeaturePointFoldChangeThreshold,
    setFeatureLabelSignificanceThreshold,
    setFeatureLabelFoldChangeThreshold,
    setFeatureSelection,
    setSampleSetSelection,
    setSampleSetColor,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.VOLCANO_PLOT],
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

  // Get data from loaders using the data hooks.
  const [
    { featureStats },
    featureStatsStatus,
    featureStatsUrls,
    featureStatsError,
  ] = useFeatureStatsData(
    loaders, dataset, false,
    { obsType, featureType, sampleType },
    // These volcanoOptions are passed to FeatureStatsAnndataLoader.loadMulti():
    { sampleSetSelection: rawSampleSetSelection, obsSetSelection: rawObsSetSelection },
  );
  // Consolidate error values from data hooks.
  const errors = [
    featureStatsError,
  ];

  const isReady = useReady([
    featureStatsStatus,
  ]);

  const onFeatureClick = useCallback((featureId: string) => {
    setFeatureSelection([featureId]);
  }, [setFeatureSelection]);

  const anyNonEmpty = useMemo(() => featureStats?.some(
    d => !d.metadata?.analysis_params?.is_empty,
  ), [featureStats]);

  return (
    <TitleInfo
      title={title}
      removeGridComponent={removeGridComponent}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      options={(
        <VolcanoPlotOptions
          featurePointSignificanceThreshold={featurePointSignificanceThreshold}
          featurePointFoldChangeThreshold={featurePointFoldChangeThreshold}
          featureLabelSignificanceThreshold={featureLabelSignificanceThreshold}
          featureLabelFoldChangeThreshold={featureLabelFoldChangeThreshold}

          setFeaturePointSignificanceThreshold={setFeaturePointSignificanceThreshold}
          setFeaturePointFoldChangeThreshold={setFeaturePointFoldChangeThreshold}
          setFeatureLabelSignificanceThreshold={setFeatureLabelSignificanceThreshold}
          setFeatureLabelFoldChangeThreshold={setFeatureLabelFoldChangeThreshold}
        />
      )}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        {featureStats ? (
          anyNonEmpty ? (
            <VolcanoPlot
              theme={theme}
              width={width}
              height={height}
              obsType={obsType}
              featureType={featureType}
              obsSetsColumnNameMappingReversed={obsSetsColumnNameMappingReversed}
              sampleSetsColumnNameMappingReversed={sampleSetsColumnNameMappingReversed}
              sampleSetSelection={sampleSetSelection}
              obsSetSelection={obsSetSelection}
              obsSetColor={obsSetColor}
              sampleSetColor={sampleSetColor}
              data={featureStats}
              onFeatureClick={onFeatureClick}

              featurePointSignificanceThreshold={featurePointSignificanceThreshold}
              featurePointFoldChangeThreshold={featurePointFoldChangeThreshold}
              featureLabelSignificanceThreshold={featureLabelSignificanceThreshold}
              featureLabelFoldChangeThreshold={featureLabelFoldChangeThreshold}
            />
          ) : (
            <span>
              Differential expression tests were not performed
              for the currently selected groups due to insufficient data.
            </span>
          )
        ) : (
          <span>Select at least one {obsType} set.</span>
        )}
      </div>
    </TitleInfo>
  );
}
