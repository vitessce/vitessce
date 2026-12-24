import type {
  ComparisonMetadataJson, KgNode, KgStratification, TargetModalityType,
} from '@vitessce/types';

/** Searches the knowledge graph for nodes which match the input. */
export type AutocompleteNode = (inputValue: string) => Promise<KgNode[]>;

/** Transforms a node into nodes of the target modality (e.g., a pathway into its genes). */
export type GetEdges = (node: KgNode, targetModality: TargetModalityType) => Promise<KgNode[]>;

/** The props shared by the steps of the biomarker selection UI. */
export type BiomarkerStepProps = {
  autocompleteNode: AutocompleteNode;
  getEdges: GetEdges;
  stratifications: KgStratification[] | null;
  currentModalityAgnosticSelection: KgNode[] | null;
  setCurrentModalityAgnosticSelection: (selection: KgNode[] | null) => void;
  currentModalitySpecificSelection: KgNode[] | null;
  setCurrentModalitySpecificSelection: (selection: KgNode[] | null) => void;
  currentStratificationSelection: KgStratification | null;
  setCurrentStratificationSelection: (selection: KgStratification | null) => void;
};

/**
 * Get the stratification options from the sample group pairs of the comparison metadata.
 * For example, {
 *   stratificationId: 'aki-vs-hr',
 *   name: 'Acute kidney injury (AKI) vs. Healthy reference',
 *   stratificationType: 'sampleSet',
 *   sampleSets: [
 *     ['Disease Type', 'AKI'],
 *     ['Disease Type', 'Reference'],
 *   ],
 * }
 * @param comparisonMetadata The comparison metadata.
 * @param sampleSetsColumnNameMappingReversed Mapping from column name to group name,
 * from the options of the sampleSets loader.
 * @returns The stratification options, or null if there are no sample group pairs.
 */
export function getStratificationOptions(
  comparisonMetadata: ComparisonMetadataJson | undefined,
  sampleSetsColumnNameMappingReversed: Record<string, string>,
): KgStratification[] | null {
  if (!comparisonMetadata?.sample_group_pairs) {
    return null;
  }
  return comparisonMetadata.sample_group_pairs.map((sampleGroupPair) => {
    const [sampleGroupCol, sampleGroupValues] = sampleGroupPair;
    const [sampleGroupCtrl, sampleGroupCase] = sampleGroupValues;
    const groupName = sampleSetsColumnNameMappingReversed[sampleGroupCol];
    return {
      stratificationId: `${sampleGroupCol}_${sampleGroupCtrl}-vs-${sampleGroupCase}`,
      name: `${groupName}: ${sampleGroupCtrl} vs. ${sampleGroupCase}`,
      stratificationType: 'sampleSet',
      sampleSets: [
        // With sampleSets coming from the comparison_metadata,
        // need to use loader options from obsSets and sampleSets to get mapping
        // from column name to group name.
        [groupName, sampleGroupCtrl],
        [groupName, sampleGroupCase],
      ],
    };
  });
}
