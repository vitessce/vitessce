/* eslint-disable no-underscore-dangle */
/* eslint-disable camelcase */
import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import { getDebugMode, log } from '@vitessce/globals';
import { isEqual } from 'lodash-es';
import type { z, featureStatsAnndataSchema } from '@vitessce/schemas';
import type { ComparisonMetadataJson, ComparisonResult, FeatureStatsData } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';
import {
  getSetSelections, isEqualPathPair, loadComparisonMetadata,
} from './comparative-utils.js';
import { loadNumericColumn } from './utils.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class FeatureStatsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof featureStatsAnndataSchema>;

  metadata: ComparisonMetadataJson | undefined;

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadSignificances(dfPath: string): Promise<Float64Array> {
    const { pValueColumn, pValueTransformation } = this.options;
    // Check the options to determine whether the significance values are pre-transformed
    // or if we still need to compute minus log10 here.
    const values = await loadNumericColumn(this.dataSource, `${dfPath}/${pValueColumn}`);
    if (pValueTransformation === 'minuslog10') {
      // Invert the transformation, to return the plain p-values.
      // The view will do the -Math.log10 transformation if needed.
      return values.map(val => (10 ** -val));
    }
    return values;
  }

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadFoldChanges(dfPath: string): Promise<Float64Array> {
    const { foldChangeColumn, foldChangeTransformation } = this.options;
    // Check the options to determine whether the significance values are pre-transformed
    // or if we still need to compute log2 here.
    const values = await loadNumericColumn(this.dataSource, `${dfPath}/${foldChangeColumn}`);
    // Invert the transformation
    if (foldChangeTransformation === 'log2') {
      return values.map(val => (2 ** val));
    }
    return values;
  }

  async loadFeatureNames(dfPath: string): Promise<string[]> {
    const { indexColumn } = this.options;
    if (indexColumn) {
      return this.dataSource._loadColumn(`${dfPath}/${indexColumn}`);
    }
    // Use the default dataframe index column in this case.
    return this.dataSource.loadDataFrameIndex(dfPath);
  }

  async loadDataFrame(dfPath: string): Promise<FeatureStatsData['featureStats'][number]['df']> {
    try {
      const [
        featureId,
        featureFoldChange,
        featureSignificance,
      ] = await Promise.all([
        this.loadFeatureNames(dfPath),
        this.loadFoldChanges(dfPath),
        this.loadSignificances(dfPath),
      ]);
      return {
        featureId,
        featureFoldChange,
        featureSignificance,
      };
    } catch (e) {
      log.warn('Dataframe not found at', dfPath);
      return {
        featureId: [],
        featureFoldChange: new Float64Array(),
        featureSignificance: new Float64Array(),
      };
    }
  }

  async loadMetadata(): Promise<ComparisonMetadataJson> {
    if (!this.metadata) {
      this.metadata = await loadComparisonMetadata(this.dataSource, this.options.metadataPath);
    }
    return this.metadata;
  }

  /**
   * Load data from multiple dataframes, merged.
   */
  async loadMulti(
    volcanoOptions: Record<string, unknown> | undefined,
  ): Promise<LoaderResult<FeatureStatsData> | null> {
    const { analysisType: targetAnalysisType = 'pydeseq2' } = this.options;
    const { sampleSetSelection, obsSetSelection } = getSetSelections(volcanoOptions);

    // We expect these set paths to have already been transformed
    // to use the "raw" column names,
    // according to the mappings defined in obsSets and sampleSets loader options.
    // The values in the comparison_metadata have the "raw" column names.

    if (sampleSetSelection) {
      if (sampleSetSelection.length !== 2) {
        if (getDebugMode()) {
          return Promise.reject(new Error('Expected exactly two sample sets for volcano plot.'));
        }
        return null;
      }
    }

    if (!obsSetSelection) {
      if (getDebugMode()) {
        return Promise.reject(new Error('Expected obsSetSelection to be present.'));
      }
      return null;
    }

    const metadata = await this.loadMetadata();

    // Match metadata against to get paths to dataframe(s) of interest.
    const matchingComparisons: ComparisonResult[] = [];
    Object.values(metadata.comparisons).forEach((comparisonGroupObject) => {
      const { results } = comparisonGroupObject;
      results.forEach((resultObject) => {
        const {
          analysis_type,
          // analysis_params,
          coordination_values,
          // path,
        } = resultObject;
        if (analysis_type === targetAnalysisType) {
          // This is a diff. exp. result.
          if (sampleSetSelection) {
            // Comparing two sample groups.
            obsSetSelection.forEach((obsSetPath) => {
              if (isEqual([obsSetPath], coordination_values.obsSetFilter)) {
                // The obsSetSelection matches.
                // Now check whether the sampleSetSelection matches.
                if (isEqualPathPair(sampleSetSelection, coordination_values.sampleSetFilter)) {
                  matchingComparisons.push(resultObject);
                }
              }
            });
          } else if (obsSetSelection) {
            // Comparing no sample groups but have selected cell type(s) of interest.
            obsSetSelection.forEach((obsSetPath) => {
              if (isEqual([obsSetPath], coordination_values.obsSetSelection)) {
                matchingComparisons.push(resultObject);
              }
            });
          }
        }
      });
    });

    // Using this matchingComparisons list,
    // load the relevant columns of each matching dataframe and concatenate them together.
    const result = await Promise.all(matchingComparisons.map(async (comparisonObject) => {
      const df = await this.loadDataFrame(comparisonObject.path);
      return {
        df,
        metadata: comparisonObject,
      };
    }));
    return new LoaderResult({ featureStats: result }, null);
  }

  // eslint-disable-next-line class-methods-use-this
  load(): Promise<never> {
    return Promise.reject(new Error('The load() method is not implemented for FeatureStatsAnndataLoader.'));
  }
}
