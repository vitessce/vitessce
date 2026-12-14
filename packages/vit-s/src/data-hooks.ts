import { useState, useEffect, useMemo } from 'react';
import { CoordinationType, DataType, STATUS } from '@vitessce/constants-internal';
import { useQuery, useQueries } from '@tanstack/react-query';
import {
  LoaderNotFoundError,
} from '@vitessce/error';
import {
  useMultiCoordinationValues,
  useComplexCoordination,
  getMatchingLoader,
} from './state/hooks.js';
import {
  useDataType,
  useDataTypeMulti,
} from './data-hook-utils.js';

/**
 * Get the dataset description string.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @returns [description] where
 * description is a string.
 */
export function useDescription(loaders: Record<string, unknown>, dataset: string): unknown[] {
  const [description, setDescription] = useState();

  useEffect(() => {
    if (!loaders[dataset]) {
      return;
    }

    if (loaders[dataset].description) {
      setDescription(loaders[dataset].description);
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
  return useDataType(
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
  loaders: Record<string, unknown>,
  dataset: string,
  isRequired: boolean,
  selection: boolean,
  matchOn: Record<string, unknown>,
): unknown[] {
  const featureQueries = useQueries({
    queries: selection?.map(featureId => ({
      structuralSharing: false,
      placeholderData: null,
      queryKey: [dataset, DataType.OBS_FEATURE_MATRIX, matchOn, featureId, 'useFeatureSelection'],
      // Query function should return an object
      // { data, dataKey } where dataKey is the loaded gene selection.
      queryFn: async (ctx) => {
        const loader = getMatchingLoader(
          ctx.meta.loaders, ctx.queryKey[0], ctx.queryKey[1], ctx.queryKey[2],
        );
        if (loader) {
          const implementsGeneSelection = typeof loader.loadGeneSelection === 'function';
          if (implementsGeneSelection) {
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
      meta: { loaders },
    })) || [],
  });
  const anyLoading = featureQueries.some(q => q.isFetching);
  const anyError = featureQueries.some(q => q.isError);
  const errors = anyError ? featureQueries.filter(q => q.isError).map(q => q.error) : [];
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
export function useComparativeDataType(
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean, matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>, dataType: string,
): unknown[] {
  const placeholderObject = useMemo(() => ({}), []);
  const statsQuery = useQuery({
    // TODO: only enable once `loaders` is available?
    structuralSharing: false,
    placeholderData: placeholderObject,
    // Include the hook name in the queryKey to prevent the case in which an identical queryKey
    // in a different hook would cause an accidental cache hit.
    queryKey: [dataset, dataType, matchOn, volcanoOptions, 'useComparativeData'],
    // TODO: use TypeScript to type the return value?
    queryFn: async (ctx) => {
      const loader = getMatchingLoader(
        ctx.meta.loaders, ctx.queryKey[0], ctx.queryKey[1], ctx.queryKey[2],
      );
      if (loader) {
        // FeatureStats loader has a special loadMulti function
        // that depends on coordination values such as sampleSetSelection.
        const implementsLoadAttrs = typeof loader.loadMulti === 'function';
        if (implementsLoadAttrs) {
          // Has loadMulti function.
          const payload = await loader.loadMulti(volcanoOptions);
          if (!payload) return placeholderObject;
          const { data: payloadData } = payload;

          return {
            data: payloadData,
            urls: null,
          };
        }
        // No loadAttrs function.
        const payload = await loader.load();
        if (!payload) return placeholderObject;
        const { data: payloadData } = payload;
        return {
          data: payloadData,
          urls: null,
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
    meta: { loaders },
  });
  const { data, status, isFetching, error } = statsQuery;
  const loadedData = data?.data || placeholderObject;

  const dataStatus = isFetching ? STATUS.LOADING : status;
  const urls = data?.urls;

  return [loadedData, dataStatus, urls, error];
}

/**
 * Wrapper around useComparativeDataType.
 * @returns [data, status, urls, error].
 */
export function useFeatureStatsData(
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean, matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): unknown[] {
  return useComparativeDataType(
    loaders, dataset, isRequired, matchOn, volcanoOptions,
    DataType.FEATURE_STATS,
  );
}

/**
 * Wrapper around useComparativeDataType.
 * @returns [data, status, urls, error].
 */
export function useFeatureSetStatsData(
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean, matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): unknown[] {
  return useComparativeDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean,
  coordinationSetters: Record<string, unknown>, initialCoordinationValues: Record<string, unknown>, matchOn: Record<string, unknown>,
): unknown[] {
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean, matchOn: Record<string, unknown>, volcanoOptions: Record<string, unknown>,
): unknown[] {
  return useComparativeDataType(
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
  loaders: Record<string, unknown>, dataset: string, isRequired: boolean, matchOn: Record<string, unknown>,
): [Record<string, unknown>, string, Record<string, unknown>[] | undefined, Error | null] {
  const placeholderObject = useMemo(() => ({}), []);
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
    queryFn: async (ctx) => {
      const loader = getMatchingLoader(
        ctx.meta.loaders, ctx.queryKey[0], ctx.queryKey[1], ctx.queryKey[2],
      );
      if (loader) {
        const implementsLoadAttrs = typeof loader.loadAttrs === 'function';
        if (implementsLoadAttrs) {
          // Has loadAttrs function.
          const payload = await loader.loadAttrs();
          if (!payload) return placeholderObject;
          const { data: payloadData, url } = payload;

          return {
            data: {
              obsIndex: payloadData.rows,
              featureIndex: payloadData.cols,
            },
            urls: (url ? [{ url, name: DataType.OBS_FEATURE_MATRIX }] : null),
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
          urls: [{ url, name: DataType.OBS_FEATURE_MATRIX }],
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
    meta: { loaders },
  });
  const { data, status, isFetching, error } = indicesQuery;
  const loadedData = data?.data || placeholderObject;

  const dataStatus = isFetching ? STATUS.LOADING : status;
  const urls = data?.urls;

  return [loadedData, dataStatus, urls, error];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiObsPoints(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
  mergeCoordination: ((...args: unknown[]) => unknown), viewUid: string,
): unknown[] {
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
  const [obsPointsData, obsPointsDataStatus, obsPointsUrls, obsPointsErrors] = useDataTypeMulti(
    DataType.OBS_POINTS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
  return [obsPointsData, obsPointsDataStatus, obsPointsUrls, obsPointsErrors];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiObsSpots(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
  mergeCoordination: ((...args: unknown[]) => unknown), viewUid: string,
): unknown[] {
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
  const [obsSpotsData, obsSpotsDataStatus, obsSpotsUrls, obsSpotsErrors] = useDataTypeMulti(
    DataType.OBS_SPOTS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
  return [obsSpotsData, obsSpotsDataStatus, obsSpotsUrls, obsSpotsErrors];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useSpotMultiObsSets(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [obsSetsData, obsSetsDataStatus, obsSetsUrls, obsSetsErrors] = useDataTypeMulti(
    DataType.OBS_SETS, loaders, dataset,
    false, {}, {},
    matchOnObj,
  );
  return [obsSetsData, obsSetsDataStatus, obsSetsUrls, obsSetsErrors];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useSpotMultiFeatureLabels(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [
    featureLabelsData,
    featureLabelsStatus,
    featureLabelsUrls,
    featureLabelsErrors,
  ] = useDataTypeMulti(
    DataType.FEATURE_LABELS, loaders, dataset,
    false, {}, {},
    matchOnObj,
  );
  return [
    featureLabelsData,
    featureLabelsStatus,
    featureLabelsUrls,
    featureLabelsErrors,
  ];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [labelsTypes, data, status, urls, errors]
 */
export function useMultiObsLabels(
  coordinationScopes: Record<string, unknown>, obsType, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [obsLabelsData, obsLabelsDataStatus, obsLabelsUrls, obsLabelsErrors] = useDataTypeMulti(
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
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
  mergeCoordination: ((...args: unknown[]) => unknown), viewUid: string,
): unknown[] {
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
  const [
    obsSegmentationsData,
    obsSegmentationsDataStatus,
    obsSegmentationsUrls,
    obsSegmentationsErrors,
  ] = useDataTypeMulti(
    DataType.OBS_SEGMENTATIONS, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
  return [
    obsSegmentationsData,
    obsSegmentationsDataStatus,
    obsSegmentationsUrls,
    obsSegmentationsErrors,
  ];
}

/**
 * Wrapper around useDataTypeMulti.
 * @returns [data, status, urls, errors]
 */
export function useMultiImages(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
  mergeCoordination: ((...args: unknown[]) => unknown), viewUid: string,
): unknown[] {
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
  const [imageData, imageDataStatus, imageUrls, imageErrors] = useDataTypeMulti(
    DataType.IMAGE, loaders, dataset,
    false, {}, {},
    matchOnObj, mergeCoordination, viewUid,
  );
  return [imageData, imageDataStatus, imageUrls, imageErrors];
}
