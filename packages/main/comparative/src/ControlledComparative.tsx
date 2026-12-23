/* eslint-disable max-len */
/* eslint-disable no-underscore-dangle */
import React, { useMemo, useState, useCallback } from 'react';
import { Vitessce } from '@vitessce/all';
import { isEqual } from 'lodash-es';
import type { ViewConfig } from '@vitessce/vit-s';
import {
  ComparativePageComponent,
  generateComparativeConfig,
  getSelectedModality,
  resolveSelectedModality,
  withSelectedModality,
} from './ComparativeConfig.js';
import type { DatasetUrls } from './ComparativeConfig.js';

export type ControlledComparativeProps = DatasetUrls & {
  selectedModality?: string | null;
  setSelectedModality?: (selectedModality: string) => void;
  geneSelection: string[] | null;
  setGeneSelection: (geneSelection: string[] | null) => void;
  sampleSetSelection: string[][] | null;
  setSampleSetSelection: (sampleSetSelection: string[][] | null) => void;
  theme?: string;
  debugMode?: boolean;
  logLevel?: string;
};

/**
 * A controlled component for comparative visualization that synchronizes
 * gene selection and sample set selection state with its parent.
 * At least one of singleCellDatasetUrl or singleNucleusDatasetUrl must be provided.
 * @param [props.singleCellDatasetUrl] - URL to the single-cell
 * comparative AnnData-Zarr store.
 * @param [props.singleNucleusDatasetUrl] - URL to the single-nucleus
 * comparative AnnData-Zarr store.
 * @param [props.selectedModality] - The modality currently being viewed
 * (one of 'sc-rna-seq' or 'sn-rna-seq'). By default, the first modality for which a URL was provided.
 * @param [props.setSelectedModality] - Setter function
 * called when the selected modality has been updated from inside.
 * @param props.geneSelection - Array of selected gene names.
 * @param props.setGeneSelection - Setter function
 * called when the gene selection has been updated from inside.
 * @param props.sampleSetSelection - Array of sample set
 * selections, where each element is an array of sample identifiers,
 * like [["Enrollment Category", "CKD"], ["Enrollment Category", "AKI"]].
 * @param props.setSampleSetSelection - Setter function
 * called when the sample set selection has been updated from inside.
 * @param [props.theme='light2'] - Theme name.
 * @param [props.debugMode=false] - Enable debug mode.
 * @param props.logLevel - Log level.
 * @returns The comparative visualization component.
 */
export function ControlledComparative(props: ControlledComparativeProps): React.ReactElement {
  const {
    singleCellDatasetUrl,
    singleNucleusDatasetUrl,
    selectedModality: selectedModalityProp,
    setSelectedModality,
    geneSelection,
    setGeneSelection,
    sampleSetSelection,
    setSampleSetSelection,
    theme = 'light2',
    debugMode = false,
    logLevel = undefined,
  } = props;

  const initialConfig = useMemo(() => generateComparativeConfig(
    { singleCellDatasetUrl, singleNucleusDatasetUrl },
    false,
  ), [singleCellDatasetUrl, singleNucleusDatasetUrl]);
  // Fall back to the first available modality if the selected one is not available.
  const selectedModality = useMemo(() => resolveSelectedModality(
    initialConfig.datasets.map(d => d.uid),
    selectedModalityProp,
  ), [initialConfig, selectedModalityProp]);
  const [currentConfig, setCurrentConfig] = useState<ViewConfig | null>(null);
  // Merge currentConfig with geneSelection and sampleSetSelection,
  // which may have been updated from outside Vitessce (e.g., from URL params).
  const mergedConfig = useMemo(() => {
    if (!currentConfig) {
      return withSelectedModality(initialConfig, selectedModality);
    }
    // Merge currentConfig with geneSelection and sampleSetSelection.
    // Note: null is a valid value, which represents a cleared selection
    // (e.g., after selecting "All" in the "In group" dropdown of the BiomarkerSelect UI).
    const isValidGeneSelection = geneSelection === null || (Array.isArray(geneSelection) && geneSelection.every(g => typeof g === 'string'));
    const isValidSampleSetSelection = sampleSetSelection === null || (Array.isArray(sampleSetSelection) && sampleSetSelection.every(s => Array.isArray(s) && s.every(t => typeof t === 'string')));

    // Check if geneSelection or sampleSetSelection have changed before specifying a different config.uid value.
    const prevGeneSelection = currentConfig.coordinationSpace?.featureSelection?.__comparison__;
    const prevSampleSetSelection = currentConfig.coordinationSpace?.sampleSetSelection?.__comparison__;
    const prevModality = getSelectedModality(currentConfig);
    if (isEqual(prevGeneSelection, geneSelection)
          && isEqual(prevSampleSetSelection, sampleSetSelection)
          && prevModality === selectedModality
    ) {
      return currentConfig;
    }

    const newConfig = withSelectedModality({
      ...currentConfig,
      // Note: this forces Vitessce to re-initialize the coordination space for featureSelection and sampleSetSelection,
      // but it also causes the data to be re-loaded.
      uid: `controlled-comparative-${Date.now()}`,
      coordinationSpace: {
        ...currentConfig.coordinationSpace,
        featureSelection: {
          ...currentConfig.coordinationSpace?.featureSelection,
          __comparison__: (isValidGeneSelection
            ? geneSelection
            : currentConfig.coordinationSpace?.featureSelection?.__comparison__
          ),
        },
        sampleSetSelection: {
          ...currentConfig.coordinationSpace?.sampleSetSelection,
          __comparison__: (
            isValidSampleSetSelection
              ? sampleSetSelection
              : currentConfig.coordinationSpace?.sampleSetSelection?.__comparison__
          ),
        },
      },
    }, selectedModality);

    return newConfig;
  }, [initialConfig, currentConfig, geneSelection, sampleSetSelection, selectedModality]);

  const onConfigChange = useCallback((newConfig: ViewConfig) => {
    // Listen for changes to the config from inside vITESSCE
    setCurrentConfig(newConfig);

    // Listen for changes to featureSelection and sampleSetSelection in the coordination space.
    const newFeatureSelection = newConfig.coordinationSpace?.featureSelection?.__comparison__;
    const newSampleSetSelection = newConfig.coordinationSpace?.sampleSetSelection?.__comparison__;

    // Was there a new selection made from inside Vitessce?
    // Note: this will prevent from CLEARING the selections from inside Vitessce
    // (any clearing will need to be done from the BiomarkerSelect UI).
    const hasNewGeneSelection = (
      Array.isArray(newFeatureSelection)
        && newFeatureSelection.length > 0
        && !isEqual(newFeatureSelection, geneSelection)
    );
    const hasNewSampleSetSelection = (
      Array.isArray(newSampleSetSelection)
        && newSampleSetSelection.length > 0
        && !isEqual(newSampleSetSelection, sampleSetSelection)
    );

    if (hasNewGeneSelection) {
      setGeneSelection(newFeatureSelection);
    }
    if (hasNewSampleSetSelection) {
      setSampleSetSelection(newSampleSetSelection);
    }

    // Was a different modality (i.e., dataset) selected from inside Vitessce?
    const newModality = getSelectedModality(newConfig);
    if (typeof newModality === 'string' && newModality !== selectedModality) {
      setSelectedModality?.(newModality);
    }
  }, [geneSelection, sampleSetSelection, selectedModality,
    setGeneSelection, setSampleSetSelection, setSelectedModality]);

  const didFirstValidation = currentConfig !== null;

  return (
    <div>
      <Vitessce
        config={mergedConfig}
        onConfigChange={onConfigChange}
        remountOnUidChange={false}
        validateConfig={!didFirstValidation}
        validateOnConfigChange={false}
        rowHeight={null}
        theme={theme}
        pageMode
        debugMode={debugMode}
        logLevel={logLevel}
      >
        <ComparativePageComponent />
      </Vitessce>
    </div>
  );
}
