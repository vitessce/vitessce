/* eslint-disable no-underscore-dangle */
/* eslint-disable camelcase */
import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import { getDebugMode } from '@vitessce/globals';
import { isEqual } from 'lodash-es';
import type { z, obsSetStatsAnndataSchema } from '@vitessce/schemas';
import type { ComparisonMetadataJson, ComparisonResult, ObsSetStatsData } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';
import {
  getSetSelections, isEqualPathPair, loadComparisonMetadata,
} from './comparative-utils.js';
import { loadNumericColumn } from './utils.js';

/**
 * Loader for string arrays located in anndata.zarr stores.
 */
export default class ObsSetStatsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof obsSetStatsAnndataSchema>;

  metadata: ComparisonMetadataJson | undefined;

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadInterceptValues(dfPath: string): Promise<Float64Array> {
    const { interceptExpectedSampleColumn } = this.options;
    return loadNumericColumn(this.dataSource, `${dfPath}/${interceptExpectedSampleColumn}`);
  }

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadEffectValues(dfPath: string): Promise<Float64Array> {
    const { effectExpectedSampleColumn } = this.options;
    return loadNumericColumn(this.dataSource, `${dfPath}/${effectExpectedSampleColumn}`);
  }

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadIsCredible(dfPath: string): Promise<unknown[]> {
    const { isCredibleEffectColumn } = this.options;
    // Boolean values, so not loaded with loadNumericColumn.
    const { data } = await this.dataSource.loadNumeric(`${dfPath}/${isCredibleEffectColumn}`);
    const values: Iterable<unknown> = data;
    return Array.from(values);
  }

  /**
   * Class method for loading feature string labels.
   * @returns A promise for the array.
   */
  async loadFoldChanges(dfPath: string): Promise<Float64Array> {
    const { foldChangeColumn, foldChangeTransformation } = this.options;
    // Check the options to determine whether the values are pre-transformed
    // or if we still need to compute log2 here.
    const values = await loadNumericColumn(this.dataSource, `${dfPath}/${foldChangeColumn}`);
    // Invert the transformation
    if (foldChangeTransformation === 'log2') {
      return values.map(val => (2 ** val));
    }
    return values;
  }

  async loadObsSetNames(dfPath: string): Promise<string[]> {
    const { indexColumn } = this.options;
    if (indexColumn) {
      return this.dataSource._loadColumn(`${dfPath}/${indexColumn}`);
    }
    // Use the default dataframe index column in this case.
    return this.dataSource.loadDataFrameIndex(dfPath);
  }

  async loadDataFrame(dfPath: string): Promise<ObsSetStatsData['obsSetStats'][number]['df']> {
    const [
      obsSetId,
      obsSetFoldChange,
      interceptExpectedSample,
      effectExpectedSample,
      isCredibleEffect,
      // TODO: rather than passing this down,
      // do the fold change direction swapping in the loader
      // (as opposed to in the view).
    ] = await Promise.all([
      this.loadObsSetNames(dfPath),
      this.loadFoldChanges(dfPath),
      this.loadInterceptValues(dfPath),
      this.loadEffectValues(dfPath),
      this.loadIsCredible(dfPath),
    ]);
    return {
      obsSetId,
      obsSetFoldChange,
      interceptExpectedSample,
      effectExpectedSample,
      isCredibleEffect,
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
  ): Promise<LoaderResult<ObsSetStatsData> | null> {
    const { analysisType: targetAnalysisType = 'sccoda_df' } = this.options;
    const { sampleSetSelection, obsSetSelection } = getSetSelections(volcanoOptions);

    // We expect these set paths to have already been transformed
    // to use the "raw" column names,
    // according to the mappings defined in obsSets and sampleSets loader options.
    // The values in the comparison_metadata have the "raw" column names.

    if (!sampleSetSelection || sampleSetSelection?.length !== 2) {
      if (getDebugMode()) {
        return Promise.reject(new Error('Expected exactly two sample sets for cell type composition analysis plot.'));
      }
      return null;
    }

    if (!obsSetSelection) {
      if (getDebugMode()) {
        return Promise.reject(new Error('Expected obsSetSelection to be present.'));
      }
      return null;
    }

    const metadata = await this.loadMetadata();
    // For cell type composition analysis,
    // results have `obsSetSelection: [['cell_type']]`
    // to indicate that the analysis was performed using this obsSet grouping.
    // Here, we obtain the unique obsSet groupings from the obsSetSelection paths.
    const rawObsSetGroups = Array.from(
      new Set(obsSetSelection.map(setPath => setPath?.[0])),
    );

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
            if (isEqual([rawObsSetGroups], coordination_values.obsSetSelection)) {
              // The obsSetSelection matches.
              // Now check whether the sampleSetSelection matches.
              if (isEqualPathPair(sampleSetSelection, coordination_values.sampleSetFilter)) {
                matchingComparisons.push(resultObject);
              }
            }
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
    return new LoaderResult({ obsSetStats: result }, null);
  }

  // eslint-disable-next-line class-methods-use-this
  load(): Promise<never> {
    return Promise.reject(new Error('The load() method is not implemented for ObsSetStatsAnndataLoader.'));
  }
}
