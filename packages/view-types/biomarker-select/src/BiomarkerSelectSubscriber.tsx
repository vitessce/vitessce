/* eslint-disable max-len */
/* eslint-disable no-unused-vars */
import React, { useState, useCallback, useMemo } from 'react';
import {
  useAsyncFunction,
  useViewConfigStoreApi,
  useSetViewConfig,
  useViewConfig,
  useCoordination,
  useLoaders,
  useComparisonMetadata,
  useMatchingLoader,
  useColumnNameMapping,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import type { KgNode, KgStratification } from '@vitessce/types';
import { AsyncFunctionType, ViewType, COMPONENT_COORDINATION_TYPES, DataType } from '@vitessce/constants-internal';
import { ScmdUi } from './scmd-ui.js';
import { getStratificationOptions } from './utils.js';
import type { AutocompleteNode, GetEdges } from './utils.js';

export function BiomarkerSelectSubscriber(props: ViewProps & {
  stratificationOptions?: KgStratification[];
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    stratificationOptions: stratificationOptionsProp, // TODO: Remove; Get from comparisonMetadata instead
  } = props;

  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  const [{
    dataset,
    obsType,
    sampleType,
    sampleSetSelection,
    featureSelection,
  }, {
    setSampleSetSelection,
    setFeatureSelection,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.BIOMARKER_SELECT],
    coordinationScopes,
  );

  const viewConfigStoreApi = useViewConfigStoreApi();
  const viewConfig = useViewConfig();
  const setViewConfig = useSetViewConfig(viewConfigStoreApi);

  // Need obsSets and sampleSets options to obtain mapping between
  // group names and column names.
  const obsSetsLoader = useMatchingLoader(
    loaders, dataset, DataType.OBS_SETS, { obsType },
  );
  const sampleSetsLoader = useMatchingLoader(
    loaders, dataset, DataType.SAMPLE_SETS, { sampleType },
  );
  const sampleSetsColumnNameMappingReversed = useColumnNameMapping(sampleSetsLoader, true);

  // TODO: make isSelecting a coordination type plugin.
  // TODO: use store hooks from @vitessce/vit-s to update the view config based on the selections.
  const [isSelecting, setIsSelecting] = useState(true);

  const [mode, setMode] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [
    currentModalityAgnosticSelection, setCurrentModalityAgnosticSelection,
  ] = useState<KgNode[] | null>(null);
  const [
    currentModalitySpecificSelection, setCurrentModalitySpecificSelection,
  ] = useState<KgNode[] | null>(null);
  const [
    currentStratificationSelection, setCurrentStratificationSelection,
  ] = useState<KgStratification | null>(null);

  const autocompleteFeature = useAsyncFunction<KgNode[]>(AsyncFunctionType.AUTOCOMPLETE_FEATURE);
  const transformFeature = useAsyncFunction<KgNode[]>(AsyncFunctionType.TRANSFORM_FEATURE);

  const autocompleteNode = useCallback<AutocompleteNode>(
    async inputValue => autocompleteFeature(inputValue),
    [autocompleteFeature],
  );
  const getEdges = useCallback<GetEdges>(
    async (node, targetModality) => transformFeature(node, targetModality),
    [transformFeature],
  );

  const [{ comparisonMetadata }, cmpMetadataStatus, cmpMetadataUrls] = useComparisonMetadata(
    loaders, dataset, false, {}, {}, { obsType, sampleType },
  );
  const stratificationOptions = useMemo(
    () => getStratificationOptions(comparisonMetadata, sampleSetsColumnNameMappingReversed),
    [comparisonMetadata, sampleSetsColumnNameMappingReversed],
  );

  return (
    <>
      {isSelecting ? (
        <ScmdUi
          mode={mode}
          setMode={setMode}
          step={step}
          setStep={setStep}
          currentModalityAgnosticSelection={currentModalityAgnosticSelection}
          setCurrentModalityAgnosticSelection={setCurrentModalityAgnosticSelection}
          currentModalitySpecificSelection={currentModalitySpecificSelection}
          setCurrentModalitySpecificSelection={setCurrentModalitySpecificSelection}
          currentStratificationSelection={currentStratificationSelection}
          setCurrentStratificationSelection={setCurrentStratificationSelection}
          autocompleteNode={autocompleteNode}
          getEdges={getEdges}
          stratifications={stratificationOptions}
          onFinish={() => {
            if (mode === 'exploratory') {
              // mode is exploratory, configure accordingly.

              // TODO

            } else {
              // mode is confirmatory, configure accordingly.

              // TODO
            }

            const newViewConfig = {
              ...viewConfig,
              coordinationSpace: {
                ...viewConfig.coordinationSpace,
                sampleSetFilter: {
                  ...viewConfig.coordinationSpace?.sampleSetFilter,
                  __comparison__: currentStratificationSelection?.sampleSets,
                },
                sampleSetSelection: {
                  ...viewConfig.coordinationSpace?.sampleSetSelection,
                  __comparison__: currentStratificationSelection?.sampleSets,
                },
                featureSelection: {
                  ...viewConfig.coordinationSpace?.featureSelection,
                  __comparison__: currentModalitySpecificSelection ? currentModalitySpecificSelection.map(d => d.label) : null,
                },
              },
            };

            // TODO: can the normal coordination value setters be used instead?
            // (e.g., setFeatureSelection, setSampleSetSelection)
            setViewConfig(newViewConfig);
          }}
        />
      ) : null}
    </>
  );
}
