import React, { useMemo, useCallback } from 'react';
import { isEqual } from 'lodash-es';
import clsx from 'clsx';
import { makeStyles } from '@vitessce/styles';
import {
  TitleInfo,
  useReady,
  useCoordination,
  useLoaders,
  useComparisonMetadata,
  useMatchingLoader,
  useColumnNameMapping,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { ViewType, DataType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { getStratificationOptions } from './utils.js';

const useStyles = makeStyles()(() => ({
  selectedPair: {
    fontWeight: 'bold',
  },
  pairUl: {
    paddingLeft: '15px',
    marginTop: 0,
    fontSize: '12px',
    '& button': {
      fontSize: '12px',
    },
  },
}));

export function SampleSetPairManagerSubscriber(props: ViewProps & {
  title?: string;
  closeButtonVisible?: boolean;
  helpText?: string;
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    removeGridComponent,
    title = 'Sample Sets',
    closeButtonVisible,
    helpText = ViewHelpMapping.SAMPLE_SET_PAIR_MANAGER,
  } = props;

  const { classes } = useStyles();
  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    sampleType,
    sampleSetSelection,
  }, {
    setSampleSetSelection,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.SAMPLE_SET_PAIR_MANAGER],
    coordinationScopes,
  );

  const sampleSetsLoader = useMatchingLoader(
    loaders, dataset, DataType.SAMPLE_SETS, { sampleType },
  );
  const sampleSetsColumnNameMappingReversed = useColumnNameMapping(sampleSetsLoader, true);

  const [
    // eslint-disable-next-line no-unused-vars
    { comparisonMetadata }, cmpMetadataStatus, cmpMetadataUrls, cmpMetadataError,
  ] = useComparisonMetadata(
    loaders, dataset, false, {}, {}, { obsType, sampleType },
  );

  const errors = [
    cmpMetadataError,
  ];

  const isReady = useReady([
    cmpMetadataStatus,
  ]);

  const stratificationOptions = useMemo(
    () => getStratificationOptions(comparisonMetadata, sampleSetsColumnNameMappingReversed),
    [comparisonMetadata, sampleSetsColumnNameMappingReversed],
  );

  const onSelectPair = useCallback((sampleSetPair: string[][] | undefined) => {
    setSampleSetSelection(sampleSetPair ?? null);
  }, [sampleSetSelection, setSampleSetSelection]);

  return (
    <TitleInfo
      title={title}
      closeButtonVisible={closeButtonVisible}
      removeGridComponent={removeGridComponent}
      isScroll
      isReady={isReady}
      helpText={helpText}
      errors={errors}
    >
      <ul className={classes.pairUl}>
        {stratificationOptions?.map((pairObj) => {
          const isSelected = Array.isArray(sampleSetSelection)
            && sampleSetSelection.length === 2
            && (
              isEqual(pairObj.sampleSets, sampleSetSelection)
              || isEqual(pairObj.sampleSets, [sampleSetSelection?.[1], sampleSetSelection?.[0]])
            );
          return (
            <li
              key={pairObj.stratificationId}
              className={clsx({ [classes.selectedPair]: isSelected })}
            >
              {pairObj.name}&nbsp;
              {!isSelected ? (
                <button
                  type="button"
                  onClick={() => onSelectPair(pairObj.sampleSets)}
                >
                  Select
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </TitleInfo>
  );
}
