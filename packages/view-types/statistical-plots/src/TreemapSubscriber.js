/* eslint-disable no-unused-vars */
import React, { useMemo, useCallback } from 'react';
import {
  TitleInfo,
  useCoordination,
  useLoaders,
  useUrls,
  useReady,
  useGridItemSize,
  useObsFeatureMatrixIndices,
  useObsSetsData,
  useSampleEdgesData,
  useSampleSetsData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { treeToSelectedSetMap, treeToSetSizesBySetNames, mergeObsSets } from '@vitessce/sets-utils';
import { pluralize as plur, commaNumber, unnestMap, capitalize } from '@vitessce/utils';
import { InternMap } from 'internmap';
import { isEqual } from 'lodash-es';
import Treemap from './Treemap.js';
import { useStyles } from './styles.js';
import TreemapOptions from './TreemapOptions.js';

const DEFAULT_HIERARCHY_LEVELS = ['obsSet', 'sampleSet'];

export function TreemapSubscriber(props) {
  const {
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    theme,
    helpText = ViewHelpMapping.TREEMAP,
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
    obsFilter,
    obsHighlight,
    obsSetSelection,
    obsSetFilter,
    obsSelection,
    obsSelectionMode,
    obsSetHighlight,
    obsSetColor,
    obsColorEncoding,
    additionalObsSets,
    sampleType,
    sampleSetSelection,
    sampleSetFilter,
    sampleSetColor,
    sampleSelection,
    sampleSelectionMode,
    sampleFilter,
    sampleFilterMode,
    sampleHighlight,
    hierarchyLevels,
  }, {
    setObsFilter,
    setObsSelection,
    setObsSetFilter,
    setObsSetSelection,
    setObsSelectionMode,
    setObsFilterMode,
    setObsHighlight,
    setObsSetColor,
    setObsColorEncoding,
    setAdditionalObsSets,
    setSampleFilter,
    setSampleSetFilter,
    setSampleFilterMode,
    setSampleSelection,
    setSampleSetSelection,
    setSampleSelectionMode,
    setSampleHighlight,
    setSampleSetColor,
    setHierarchyLevels,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.TREEMAP],
    coordinationScopes,
  );

  const [width, height, containerRef] = useGridItemSize();

  // TODO: how to deal with multimodal cases (multiple obsIndex, one per modality)?
  const [
    { obsIndex }, matrixIndicesStatus, matrixIndicesUrls, matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );
  const [{ obsSets }, obsSetsStatus, obsSetsUrls, obsSetsError] = useObsSetsData(
    loaders, dataset, true, {}, {},
    { obsType },
  );

  const [
    { sampleIndex, sampleSets }, sampleSetsStatus, sampleSetsUrls, sampleSetsError,
  ] = useSampleSetsData(
    loaders,
    dataset,
    // Not required: the treemap can be used in configurations
    // that lack sampleSets (e.g., a dataset with a single sample).
    false,
    { setSampleSetColor },
    { sampleSetColor },
    { sampleType },
  );

  const [
    { sampleEdges }, sampleEdgesStatus, sampleEdgesUrls, sampleEdgesError,
  ] = useSampleEdgesData(
    loaders,
    dataset,
    // Not required: the treemap can be used in configurations
    // that lack sampleEdges (e.g., a dataset with a single sample).
    false,
    {},
    {},
    { obsType, sampleType },
  );

  const errors = [
    matrixIndicesError,
    obsSetsError,
    sampleSetsError,
    sampleEdgesError,
  ];

  const isReady = useReady([
    matrixIndicesStatus,
    obsSetsStatus,
    sampleSetsStatus,
    sampleEdgesStatus,
  ]);
  const urls = useUrls([
    matrixIndicesUrls,
    obsSetsUrls,
    sampleSetsUrls,
    sampleEdgesUrls,
  ]);

  const mergedObsSets = useMemo(
    () => mergeObsSets(obsSets, additionalObsSets),
    [obsSets, additionalObsSets],
  );
  const mergedSampleSets = useMemo(
    () => mergeObsSets(sampleSets, null),
    [sampleSets],
  );

  // TODO: use obsFilter / sampleFilter to display
  // _all_ cells/samples in gray / transparent in background,
  // and use obsSetSelection/sampleSetSelection to display
  // the _selected_ samples in color in the foreground.
  const [obsCounts, sampleCounts] = useMemo(() => {
    const obsResult = new InternMap([], JSON.stringify);
    const sampleResult = new InternMap([], JSON.stringify);

    const hasSampleSetSelection = (
      Array.isArray(sampleSetSelection)
      && sampleSetSelection.length > 0
    );
    const hasCellSetSelection = (
      Array.isArray(obsSetSelection)
      && obsSetSelection.length > 0
    );

    const sampleSetKeys = hasSampleSetSelection ? sampleSetSelection : [null];
    const cellSetKeys = hasCellSetSelection ? obsSetSelection : [null];

    // First level: cell set
    cellSetKeys.forEach((cellSetKey) => {
      obsResult.set(cellSetKey, new InternMap([], JSON.stringify));
      // Second level: sample set
      sampleSetKeys.forEach((sampleSetKey) => {
        obsResult.get(cellSetKey).set(sampleSetKey, 0);
      });
    });

    const sampleSetSizes = hasSampleSetSelection ? treeToSetSizesBySetNames(
      mergedSampleSets, sampleSetSelection, sampleSetSelection, sampleSetColor, theme,
    ) : null;

    sampleSetKeys.forEach((sampleSetKey) => {
      const sampleSetSize = sampleSetSizes?.find(d => isEqual(d.setNamePath, sampleSetKey))?.size;
      sampleResult.set(sampleSetKey, sampleSetSize || 0);
    });

    if (mergedObsSets && obsSetSelection && obsIndex) {
      const sampleIdToSetMap = sampleSets && sampleSetSelection
        ? treeToSelectedSetMap(sampleSets, sampleSetSelection)
        : null;
      const cellIdToSetMap = treeToSelectedSetMap(mergedObsSets, obsSetSelection);

      for (let i = 0; i < obsIndex.length; i += 1) {
        const obsId = obsIndex[i];

        const cellSet = cellIdToSetMap?.get(obsId);
        const sampleId = sampleEdges?.get(obsId);
        const sampleSet = sampleId && hasSampleSetSelection
          ? sampleIdToSetMap?.get(sampleId)
          : null;

        if (hasSampleSetSelection && !sampleSet) {
          // Skip this sample if it is not in the selected sample set.
          // eslint-disable-next-line no-continue
          continue;
        }
        const prevObsCount = obsResult.get(cellSet)?.get(sampleSet);
        obsResult.get(cellSet)?.set(sampleSet, prevObsCount + 1);
      }
    }

    return [
      unnestMap(obsResult, ['obsSetPath', 'sampleSetPath', 'value']),
      unnestMap(sampleResult, ['sampleSetPath', 'value']),
    ];
  }, [obsIndex, sampleEdges, sampleSets, obsSetColor,
    sampleSetColor, mergedObsSets, obsSetSelection, mergedSampleSets,
    sampleSetSelection, obsIndex,
    // TODO: consider filtering-related coordination values
  ]);

  // When the dataset has no sampleSets (e.g., a single-sample dataset),
  // the treemap only shows the counts of obs per obsSet.
  const hasSampleSets = Boolean(sampleSets);
  const effectiveHierarchyLevels = hasSampleSets
    ? (hierarchyLevels || DEFAULT_HIERARCHY_LEVELS)
    : DEFAULT_HIERARCHY_LEVELS;
  const effectiveObsColorEncoding = hasSampleSets
    ? obsColorEncoding
    : 'cellSetSelection';

  const totalObsCount = obsIndex?.length || 0;
  const totalSampleCount = sampleIndex?.length || 0;

  const selectedObsCount = obsCounts.reduce((a, h) => a + h.value, 0);
  const selectedSampleCount = sampleCounts.reduce((a, h) => a + h.value, 0);

  const unselectedObsCount = totalObsCount - selectedObsCount;
  const unselectedSampleCount = totalSampleCount - selectedSampleCount;


  const getSampleSuffix = sampleCount => (hasSampleSets
    ? ` from ${commaNumber(sampleCount)} ${plur(sampleType, sampleCount)}`
    : '');

  const onNodeClick = useCallback((obsSetPath) => {
    setObsSetSelection([obsSetPath]);
  }, [setObsSetSelection]);

  return (
    <TitleInfo
      title={`Treemap of ${capitalize(plur(obsType, 2))}`}
      info={`${commaNumber(selectedObsCount)} ${plur(obsType, selectedObsCount)}${getSampleSuffix(selectedSampleCount)}`}
      removeGridComponent={removeGridComponent}
      urls={urls}
      theme={theme}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      withPadding={false}
      // Only show options when sampleSets exist, since all options
      // relate to sampleSets.
      options={hasSampleSets ? (
        <TreemapOptions
          obsType={obsType}
          sampleType={sampleType}
          obsColorEncoding={effectiveObsColorEncoding}
          setObsColorEncoding={setObsColorEncoding}
          hierarchyLevels={effectiveHierarchyLevels}
          setHierarchyLevels={setHierarchyLevels}
          // TODO:
          // - Add option to only include cells in treemap which express selected gene
          //   above some threshold (kind of like a dot plot)
          // - Add option to _only_ consider sampleSets or obsSets
          //   (not both sampleSets and obsSets)
        />
      ) : null}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        <Treemap
          obsCounts={obsCounts}
          sampleCounts={sampleCounts}
          obsColorEncoding={effectiveObsColorEncoding}
          hierarchyLevels={effectiveHierarchyLevels}
          theme={theme}
          width={width}
          height={Math.max(height * (selectedObsCount / totalObsCount), 40)}
          obsType={obsType}
          sampleType={sampleType}
          obsSetColor={obsSetColor}
          sampleSetColor={sampleSetColor}
          obsSetSelection={obsSetSelection}
          sampleSetSelection={sampleSetSelection}
          onNodeClick={onNodeClick}
        />
      </div>
      <div style={{ position: 'absolute', right: '2px', bottom: '2px', fontSize: '10px' }}>
        {unselectedObsCount > 0 ? (
          <span>{`${commaNumber(unselectedObsCount)} ${plur(obsType, unselectedObsCount)}${getSampleSuffix(unselectedSampleCount)} currently omitted`}</span>
        ) : null}
      </div>
    </TitleInfo>
  );
}
