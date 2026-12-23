import { useState, useEffect, useMemo } from 'react';
import { CoordinationType, DataType, STATUS } from '@vitessce/constants-internal';
import { useQuery, useQueries } from '@tanstack/react-query';
import type { DataLoader, DataLoaderResult } from '@vitessce/plugins';
import type {
  ComparisonMetadata,
  CoordinationScopes,
  CoordinationScopesBy,
  FeatureLabelsData,
  FeatureSetStatsData,
  FeatureStatsData,
  ObsSetStatsData,
  ObsEmbeddingData,
  ObsFeatureMatrixAttrs,
  ObsFeatureMatrixData,
  ObsLabelsData,
  ObsLocationsData,
  ObsPointsData,
  ObsSegmentationsData,
  ObsSetsData,
  ObsSpotsData,
  SampleEdgesData,
  SampleSetsData,
} from '@vitessce/types';
import type { FeatureArray } from '@vitessce/utils';
import {
  LoaderNotFoundError,
} from '@vitessce/error';
import {
  useMultiCoordinationValues,
  useComplexCoordination,
  getMatchingLoader,
} from './state/hooks.js';
import {
  getMatchingMatrixLoader,
  getPayloadUrls,
  useDataType,
  useDataTypeMulti,
} from './data-hook-utils.js';
import type {
  CoordinationSetters,
  DataHookResult,
  DataQueryResult,
  DataMultiHookResult,
} from './data-hook-utils.js';
import type { ViewConfigStoreState } from './state/hooks.js';
import type { Loaders } from './vitessce-grid-utils.js';

/** A loader of comparative data, which may load the results of several comparisons. */
type ComparativeLoader = DataLoader & {
  loadMulti?: (options: Record<string, unknown>) => Promise<DataLoaderResult | null | undefined>;
};

/**
 * Get the dataset description string.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @returns [description] where
 * description is a string.
 */
export function useDescription(
  loaders: Loaders, dataset: string | null,
): [string | null | undefined] {
  const [description, setDescription] = useState<string | null>();

  useEffect(() => {
    const datasetLoaders = dataset === null ? undefined : loaders[dataset];
    if (!datasetLoaders) {
      return;
    }

    if (datasetLoaders.description) {
      setDescription(datasetLoaders.description);
    } else {
      setDescription(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaders, dataset]);

  return [description];
}

/**
 * Get data from a cells data type loader,
 * updating "ready" and URL state appropriately.
 * Throw warnings if the data is marked as required.
 * Subscribe to loader updates.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @param isRequired Should a warning be thrown if
 * loading is unsuccessful?
 * @param coordinationSetters Object where
 * keys are coordination type names with the prefix 'set',
 * values are coordination setter functions.
 * @param initialCoordinationValues Object where
 * keys are coordination type names with the prefix 'initialize',
 * values are initialization preferences as boolean values.
 * @returns [data, status, urls, error]
 */
export function useObsEmbeddingData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsEmbeddingData>> {
  return useDataType<Partial<ObsEmbeddingData>>(
    DataType.OBS_EMBEDDING,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsSpotsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsSpotsData>> {
  return useDataType<Partial<ObsSpotsData>>(
    DataType.OBS_SPOTS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsPointsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsPointsData>> {
  return useDataType<Partial<ObsPointsData>>(
    DataType.OBS_POINTS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsLocationsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsLocationsData>> {
  return useDataType<Partial<ObsLocationsData>>(
    DataType.OBS_LOCATIONS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsLabelsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsLabelsData>> {
  return useDataType<Partial<ObsLabelsData>>(
    DataType.OBS_LABELS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsSegmentationsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsSegmentationsData>> {
  return useDataType<Partial<ObsSegmentationsData>>(
    DataType.OBS_SEGMENTATIONS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsSetsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsSetsData>> {
  return useDataType<Partial<ObsSetsData>>(
    DataType.OBS_SETS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useSampleSetsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<SampleSetsData>> {
  return useDataType<Partial<SampleSetsData>>(
    DataType.SAMPLE_SETS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useSampleEdgesData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<SampleEdgesData>> {
  return useDataType<Partial<SampleEdgesData>>(
    DataType.SAMPLE_EDGES,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useObsFeatureMatrixData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsFeatureMatrixData>> {
  return useDataType<Partial<ObsFeatureMatrixData>>(
    DataType.OBS_FEATURE_MATRIX,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useFeatureLabelsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<FeatureLabelsData>> {
  return useDataType<Partial<FeatureLabelsData>>(
    DataType.FEATURE_LABELS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useImageData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult {
  return useDataType(
    DataType.IMAGE,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useGenomicProfilesData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult {
  return useDataType(
    DataType.GENOMIC_PROFILES,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useNeighborhoodsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult {
  return useDataType(
    DataType.NEIGHBORHOODS,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useDataType.
 * @returns [data, status, urls, error]
 */
export function useComparisonMetadata(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<Partial<ComparisonMetadata>> {
  return useDataType<Partial<ComparisonMetadata>>(
    DataType.COMPARISON_METADATA,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Get data from the expression matrix data type loader for a given gene selection.
 * Throw warnings if the data is marked as required.
 * Subscribe to loader updates.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @param isRequired Should a warning be thrown if
 * loading is unsuccessful?
 * @param selection A list of gene names to get expression data for.
 * @param matchOn Coordination values used to obtain a matching loader.
 * @returns [geneData, geneName, status, errors]
 * where geneData is an array [Uint8Array, ..., Uint8Array]
 * for however many genes are in the selection.
 */
export function useFeatureSelection(
  loaders: Loaders,
  dataset: string | null,
  isRequired: boolean,
  selection: string[] | null | undefined,
  matchOn: Record<string, unknown>,
): [(FeatureArray | null)[] | null, (string | null)[] | null, string, Error[]] {
  const featureQueries = useQueries({
    queries: selection?.map(featureId => ({
      structuralSharing: false,
      placeholderData: null,
      queryKey: [dataset, DataType.OBS_FEATURE_MATRIX, matchOn, featureId, 'useFeatureSelection'],
      // Query function should return an object
      // { data, dataKey } where dataKey is the loaded gene selection.
      queryFn: async () => {
        const loader = getMatchingMatrixLoader(
          loaders, dataset, DataType.OBS_FEATURE_MATRIX, matchOn,
        );
        if (loader) {
          if (loader.loadGeneSelection) {
            const payload = await loader.loadGeneSelection({ selection: [featureId] });
            if (!payload) return null;
            const { data } = payload;
            return { data: data[0], dataKey: featureId };
          }
          // Loader does not implement loadGeneSelection.
          const payload = await loader.load();
          if (!payload) return null;
          const { data } = payload;
          const { obsIndex, featureIndex, obsFeatureMatrix } = data;
          // Compute expressionData
          const geneIndex = featureIndex.indexOf(featureId);
          const numGenes = featureIndex.length;
          const numCells = obsIndex.length;
          const expressionData = new Float32Array(numCells);
          for (let cellIndex = 0; cellIndex < numCells; cellIndex += 1) {
            expressionData[cellIndex] = obsFeatureMatrix.data[cellIndex * numGenes + geneIndex];
          }
          return { data: expressionData, dataKey: featureId };
        }
        // No loader was found.
        if (isRequired) {
          throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${DataType.OBS_FEATURE_MATRIX}, ${JSON.stringify(matchOn)}`);
        } else {
          return { data: null, dataKey: null };
        }
      },
    })) || [],
  });
  const anyLoading = featureQueries.some(q => q.isFetching);
  const anyError = featureQueries.some(q => q.isError);
  const errors = featureQueries.flatMap(q => (q.isError ? [q.error] : []));
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading
    ? STATUS.LOADING
    : (anyError ? STATUS.ERROR : STATUS.SUCCESS);
  const isSuccess = dataStatus === STATUS.SUCCESS;
  const geneData = useMemo(() => (
    isSuccess ? featureQueries.map(q => q.data?.data || null) : null
  ), [isSuccess, selection, dataset]);
  const loadedGeneName = useMemo(() => (
    isSuccess ? featureQueries.map(q => q.data?.dataKey || null) : null
  ), [isSuccess, selection, dataset]);

  return [geneData, loadedGeneName, dataStatus, errors];
}

/**
 * Utility hook function which can be used to define
 * dataType-specific data hooks which call a loader.loadMulti
 * method to obtain multiple data frames resulting from
 * multiple comparative analyses.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @param isRequired Should a warning be thrown if
 * loading is unsuccessful?
 * @param matchOn Coordination values used to obtain a matching loader.
 * @param volcanoOptions Options to pass to the loadMulti function of the loader.
 * @param dataType A data type.
 * @returns [{ df, metadata }, status, urls, error]
 * Array of dataframes and their metadata, where
 * df is an object in which each column is stored
 * as an array like { col1: arr1, col2: arr2 }.
 */
export function useComparativeDataType<T = unknown>(
  loaders: Loaders, dataset: string | null, isRequired: boolean, matchOn: Record<string, unknown>,
  volcanoOptions: Record<string, unknown>, dataType: string,
): DataHookResult<T> {
  const placeholderObject = useMemo((): DataQueryResult => ({}), []);
  const statsQuery = useQuery({
    // TODO: only enable once `loaders` is available?
    structuralSharing: false,
    placeholderData: placeholderObject,
    // Include the hook name in the queryKey to prevent the case in which an identical queryKey
    // in a different hook would cause an accidental cache hit.
    queryKey: [dataset, dataType, matchOn, volcanoOptions, 'useComparativeData'],
    // TODO: use TypeScript to type the return value?
    queryFn: async (): Promise<DataQueryResult & { dataKey?: null }> => {
      const loader: ComparativeLoader | null | undefined = getMatchingLoader(
        loaders, dataset, dataType, matchOn,
      );
      if (loader) {
        // FeatureStats loader has a special loadMulti function
        // that depends on coordination values such as sampleSetSelection.
        if (loader.loadMulti) {
          // Has loadMulti function.
          const payload = await loader.loadMulti(volcanoOptions);
          if (!payload) return placeholderObject;
          const { data: payloadData } = payload;

          return {
            data: payloadData,
            urls: undefined,
          };
        }
        // No loadAttrs function.
        const payload = await loader.load();
        if (!payload) return placeholderObject;
        const { data: payloadData } = payload;
        return {
          data: payloadData,
          urls: undefined,
        };
      }
      // No loader was found.
      if (isRequired) {
        // Status: error
        throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${dataType}, ${JSON.stringify(matchOn)}`);
      } else {
        // Status: success
        return { data: placeholderObject, dataKey: null };
      }
    },
  });
  const { data, status, isFetching, error } = statsQuery;
  const loadedData = data?.data || placeholderObject;

  const dataStatus = isFetching ? STATUS.LOADING : status;
  const urls = data?.urls;

  // The loaders of a data type return data of the same shape.
  return [loadedData as T, dataStatus, urls, error];
}

/**
 * Wrapper around useComparativeDataType.
 * @returns [data, status, urls, error].
 */
export function useFeatureStatsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): DataHookResult<Partial<FeatureStatsData>> {
  return useComparativeDataType<Partial<FeatureStatsData>>(
    loaders, dataset, isRequired, matchOn, volcanoOptions,
    DataType.FEATURE_STATS,
  );
}

/**
 * Wrapper around useComparativeDataType.
 * @returns [data, status, urls, error].
 */
export function useFeatureSetStatsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): DataHookResult<Partial<FeatureSetStatsData>> {
  return useComparativeDataType<Partial<FeatureSetStatsData>>(
    loaders, dataset, isRequired, matchOn, volcanoOptions,
    DataType.FEATURE_SET_STATS,
  );
}

/**
 * Wrapper around useDataType.
 * The loaded story is used to initialize the annotationStory
 * coordination value, only if the coordination space value is null.
 * @returns [data, status, urls, error]
 */
export function useAnnotationStoryData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult {
  return useDataType(
    DataType.ANNOTATION_STORY,
    loaders, dataset, isRequired,
    coordinationSetters, initialCoordinationValues, matchOn,
  );
}

/**
 * Wrapper around useComparativeDataType.
 * @returns [data, status, urls, error].
 */
export function useObsSetStatsData(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): DataHookResult<Partial<ObsSetStatsData>> {
  return useComparativeDataType<Partial<ObsSetStatsData>>(
    loaders, dataset, isRequired, matchOn, volcanoOptions,
    DataType.OBS_SET_STATS,
  );
}

/**
 * Get the attributes for the expression matrix data type loader,
 * i.e names of cells and genes.
 * Throw warnings if the data is marked as required.
 * Subscribe to loader updates.  Should not be used in conjunction (called in the same component)
 * with useExpressionMatrixData.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @param isRequired Should a warning be thrown if
 * loading is unsuccessful?
 * @param matchOn Coordination values used to obtain a matching loader.
 * [attrs, status, urls, error]
 * where attrs is { obsIndex, featureIndex } object containing cell and gene names.
 */
export function useObsFeatureMatrixIndices(
  loaders: Loaders, dataset: string | null, isRequired: boolean, matchOn: Record<string, unknown>,
): DataHookResult<Partial<ObsFeatureMatrixAttrs>> {
  const placeholderObject = useMemo((): DataQueryResult => ({}), []);
  const indicesQuery = useQuery({
    // TODO: only enable once `loaders` is available?
    structuralSharing: false,
    placeholderData: placeholderObject,
    // Include the hook name in the queryKey to prevent the case in which an identical queryKey
    // in a different hook would cause an accidental cache hit.
    // Note: this uses the same key structure/suffix as
    // getMatrixIndicesQueryKeyScopeTuplesAux for shared caching.
    queryKey: [dataset, DataType.OBS_FEATURE_MATRIX, matchOn, isRequired, 'useObsFeatureMatrixIndices'],
    // Query function should return an object
    // { data, dataKey } where dataKey is the loaded gene selection.
    // TODO: use TypeScript to type the return value?
    queryFn: async (): Promise<DataQueryResult & { dataKey?: null }> => {
      const loader = getMatchingMatrixLoader(
        loaders, dataset, DataType.OBS_FEATURE_MATRIX, matchOn,
      );
      if (loader) {
        if (loader.loadAttrs) {
          // Has loadAttrs function.
          const payload = await loader.loadAttrs();
          if (!payload) return placeholderObject;
          const { data: payloadData, url } = payload;

          return {
            data: {
              obsIndex: payloadData.rows,
              featureIndex: payloadData.cols,
            },
            urls: getPayloadUrls(url, DataType.OBS_FEATURE_MATRIX),
          };
        }
        // No loadAttrs function.
        const payload = await loader.load();
        if (!payload) return placeholderObject;
        const { data: payloadData, url } = payload;
        return {
          data: {
            obsIndex: payloadData.obsIndex,
            featureIndex: payloadData.featureIndex,
          },
          urls: getPayloadUrls(url, DataType.OBS_FEATURE_MATRIX),
        };
      }
      // No loader was found.
      if (isRequired) {
        // Status: error
        throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${DataType.OBS_FEATURE_MATRIX}, ${JSON.stringify(matchOn)}`);
      } else {
        // Status: success
        return { data: placeholderObject, dataKey: null };
      }
    },
  });
  const { data, status, isFetching, error } = indicesQuery;
  const loadedData = data?.data || placeholderObject;

  const dataStatus = isFetching ? STATUS.LOADING : status;
  const urls = data?.urls;

  // The query function returns the obsIndex and featureIndex of the matrix.
  return [loadedData as Partial<ObsFeatureMatrixAttrs>, dataStatus, urls, error];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiObsPoints(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
  mergeCoordination: ViewConfigStoreState['mergeCoordination'], viewUid: string,
) {
  const obsTypeCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.OBS_POINTS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiObsSpots(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
  mergeCoordination: ViewConfigStoreState['mergeCoordination'], viewUid: string,
) {
  const obsTypeCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.OBS_SPOTS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useSpotMultiObsSets(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsTypeCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.OBS_SETS, loaders, dataset,
    false, {}, {},
    matchOnObj,
  );
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useSpotMultiFeatureLabels(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const featureTypeCoordination = useComplexCoordination(
    [
      CoordinationType.FEATURE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const matchOnObj = useMemo(() => featureTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.FEATURE_LABELS, loaders, dataset,
    false, {}, {},
    matchOnObj,
  );
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [labelsTypes, data, status, urls, errors]
 */
export function useMultiObsLabels(
  coordinationScopes: CoordinationScopes, obsType: unknown,
  loaders: Loaders, dataset: string | null,
): [Record<string, unknown>, ...DataMultiHookResult<Partial<ObsLabelsData>>] {
  const obsLabelsTypes = useMultiCoordinationValues(
    CoordinationType.OBS_LABELS_TYPE,
    coordinationScopes,
  );
  const obsLabelsMatchOnObj = useMemo(() => Object.fromEntries(
    Object.entries(obsLabelsTypes).map(([scope, obsLabelsType]) => ([
      scope,
      { obsLabelsType, obsType },
    ])),
  ), [obsLabelsTypes, obsType]);
  const [
    obsLabelsData, obsLabelsDataStatus, obsLabelsUrls, obsLabelsErrors,
  ] = useDataTypeMulti<Partial<ObsLabelsData>>(
    DataType.OBS_LABELS, loaders, dataset,
    false, {}, {},
    obsLabelsMatchOnObj,
  );
  return [obsLabelsTypes, obsLabelsData, obsLabelsDataStatus, obsLabelsUrls, obsLabelsErrors];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiObsSegmentations(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
  mergeCoordination: ViewConfigStoreState['mergeCoordination'], viewUid: string,
) {
  const imageCoordination = useComplexCoordination(
    [
      CoordinationType.FILE_UID,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
  );
  const matchOnObj = useMemo(() => imageCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.OBS_SEGMENTATIONS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiImages(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
  mergeCoordination: ViewConfigStoreState['mergeCoordination'], viewUid: string,
) {
  // TODO: delegate the generation of matchOnObj to a different hoook and pass as a parameter?
  // (in all of the useMulti data hooks)?
  const imageCoordination = useComplexCoordination(
    [
      CoordinationType.FILE_UID,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
  );
  const matchOnObj = useMemo(() => imageCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useDataTypeMulti(
    DataType.IMAGE, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
}
