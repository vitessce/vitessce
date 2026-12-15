/* eslint-disable no-underscore-dangle */
/* eslint-disable camelcase */
import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import { getDebugMode } from '@vitessce/globals';
import { isEqual } from 'lodash-es';
import type { z, featureSetStatsAnndataSchema } from '@vitessce/schemas';
import type { ComparisonMetadataJson, ComparisonResult, FeatureSetStatsData } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';
import {
  getSetSelections, isEqualPathPair, loadComparisonMetadata,
} from './comparative-utils.js';
import { loadNumericColumn } from './utils.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class FeatureSetStatsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof featureSetStatsAnndataSchema>;

  metadata: ComparisonMetadataJson | undefined;

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadSignificances(dfPath: string): Promise<Float64Array> {
    const { pValueColumn } = this.options;
    return loadNumericColumn(this.dataSource, `${dfPath}/${pValueColumn}`);
  }

  async loadFeatureSetNames(dfPath: string): Promise<string[]> {
    const { indexColumn } = this.options;
    if (indexColumn) {
      return this.dataSource._loadColumn(`${dfPath}/${indexColumn}`);
    }
    // Use the default dataframe index column in this case.
    return this.dataSource.loadDataFrameIndex(dfPath);
  }

  async loadFeatureSetTerms(dfPath: string): Promise<string[]> {
    const { termColumn } = this.options;
    return this.dataSource._loadColumn(`${dfPath}/${termColumn}`);
  }

  async loadDataFrame(dfPath: string): Promise<FeatureSetStatsData['featureSetStats'][number]['df']> {
    const [
      featureSetName,
      featureSetTerm,
      featureSetSignificance,
    ] = await Promise.all([
      this.loadFeatureSetNames(dfPath),
      this.loadFeatureSetTerms(dfPath),
      this.loadSignificances(dfPath),
    ]);

    // TODO: this is temporary until KPMP data has been re-processed.
    const cleanName = (s: string) => {
      if (s.includes('R-HSA-')) {
        return s.substring(0, s.indexOf('R-HSA-') - 1);
      }
      return s;
    };
    const cleanTerm = (s: string) => {
      if (s.includes('R-HSA-')) {
        return `REACTOME:${s.substring(s.indexOf('R-HSA-'))}`;
      }
      return s;
    };
    return {
      featureSetName: featureSetName.map(s => cleanName(s)),
      featureSetTerm: featureSetTerm.map(s => cleanTerm(s)),
      featureSetSignificance,
    };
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
  ): Promise<LoaderResult<FeatureSetStatsData> | null> {
    const {
      analysisType: targetAnalysisType = 'pertpy_hypergeometric',
      featureSetLibrary: targetFeatureSetLibrary = 'Reactome_2022',
    } = this.options;
    const { sampleSetSelection, obsSetSelection } = getSetSelections(volcanoOptions);

    // TODO: should this also depend on a "featureSetType" such as "pathway"
    // or an ontology id/name such as "GO" vs. "CHEMBL"?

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
          analysis_params,
          coordination_values,
          // path,
        } = resultObject;
        if (
          analysis_type === targetAnalysisType
          && (analysis_params
            ?.pertpy_hypergeometric
            ?.enrichr_library_name === targetFeatureSetLibrary)
        ) {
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
    return new LoaderResult({ featureSetStats: result }, null);
  }

  // eslint-disable-next-line class-methods-use-this
  load(): Promise<never> {
    return Promise.reject(new Error('The load() method is not implemented for FeatureSetStatsAnndataLoader.'));
  }
}
