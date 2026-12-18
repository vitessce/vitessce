/* eslint-disable no-unused-vars */
import React from 'react';
import {
  TitleInfo,
  useCoordination,
  useLoaders,
  useReady,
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
import FeatureStatsTable from './FeatureStatsTable.js';
import { useRawSetPaths } from './utils.js';

export function FeatureStatsTableSubscriber(props: ViewProps & {
  title?: string;
  helpText?: string;
}) {
  const {
    title = 'Differential Expression Results',
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    helpText = ViewHelpMapping.FEATURE_STATS_TABLE,
    helpViewTypes,
  } = props;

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
    featureAggregationStrategy,
    featureSelection,
    sampleSetSelection,
    sampleSetColor,
  }, {
    setObsSetSelection,
    setObsSetColor: setCellSetColor,
    setAdditionalObsSets: setAdditionalCellSets,
    setFeaturePointSignificanceThreshold,
    setFeaturePointFoldChangeThreshold,
    setFeatureAggregationStrategy,
    setFeatureSelection,
    setSampleSetSelection,
    setSampleSetColor,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.FEATURE_STATS_TABLE],
    coordinationScopes,
  );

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
    { featureStats }, featureStatsStatus, featureStatsUrls, featureStatsError,
  ] = useFeatureStatsData(
    loaders, dataset, false,
    { obsType, featureType, sampleType },
    // These volcanoOptions are passed to FeatureStatsAnndataLoader.loadMulti():
    { sampleSetSelection: rawSampleSetSelection, obsSetSelection: rawObsSetSelection },
  );

  const errors = [
    featureStatsError,
  ];

  const isReady = useReady([
    featureStatsStatus,
  ]);

  return (
    <TitleInfo
      title={title}
      removeGridComponent={removeGridComponent}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      withPadding={false}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.FEATURE_STATS_TABLE}
    >
      {featureStats ? (
        <FeatureStatsTable
          obsType={obsType}
          featureType={featureType}
          obsSetsColumnNameMappingReversed={obsSetsColumnNameMappingReversed}
          sampleSetsColumnNameMappingReversed={sampleSetsColumnNameMappingReversed}
          sampleSetSelection={sampleSetSelection}
          data={featureStats}
          setFeatureSelection={setFeatureSelection}
          setFeatureAggregationStrategy={setFeatureAggregationStrategy}
          featurePointSignificanceThreshold={featurePointSignificanceThreshold}
          featurePointFoldChangeThreshold={featurePointFoldChangeThreshold}
        />
      ) : (
        <p style={{ padding: '12px' }}>Select at least one {obsType} set.</p>
      )}
    </TitleInfo>
  );
}
