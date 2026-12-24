import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { DataType, STATUS } from '@vitessce/constants-internal';
import {
  LoaderNotFoundError,
} from '@vitessce/error';
import {
  dataQueryFn,
  getExtentAndNormData,
  getMatchingMatrixLoader,
} from './data-hook-utils.js';
import type { DataQueryKey } from './data-hook-utils.js';
import { asObject, isPlainObject } from './state/coordination-utils.js';
import type { Loaders } from './vitessce-grid-utils.js';

/** The level scopes of a query, such as an image layer scope and a channel scope. */
export type ScopeInfo = { levelScopes: string[] };

/** The level scopes of a feature query, and the position of its feature in the selection. */
export type FeatureScopeInfo = ScopeInfo & { featureIndex: number; numFeatures: number };

/** [dataset, dataType, matchOn, featureId, isRequired, hookName] */
export type FeatureSelectionQueryKey = [
  string | null, string, Record<string, unknown>, string, boolean, string,
];

function getFeatureSelectionQueryKeyScopeTuplesAux(
  allSelections: unknown, allMatchOnObj: unknown, depth: number, dataset: string | null,
  dataType: string, isRequired: boolean,
  prevLevelScopes: string[], currSelection: unknown, currMatchOn: unknown,
): [FeatureSelectionQueryKey, FeatureScopeInfo][] {
  // Base case
  if (depth === 0) {
    if (!Array.isArray(currSelection)) {
      return [];
    }
    return currSelection
      .map((featureId: string, featureIndex): [FeatureSelectionQueryKey, FeatureScopeInfo] => ([
        // queryKey:
        // TODO: use same key suffix as useFeatureSelection for shared caching?
        [dataset, dataType, asObject(currMatchOn), featureId, isRequired, 'useFeatureSelectionMultiLevel'],
        // scope info (for rolling up later)
        { levelScopes: prevLevelScopes, featureIndex, numFeatures: currSelection.length },
      ]));
  }
  // Recursive case
  return Object.entries(asObject(currSelection))
    .flatMap(([levelScope, levelSelections]) => getFeatureSelectionQueryKeyScopeTuplesAux(
      allSelections,
      allMatchOnObj,
      depth - 1,
      dataset,
      dataType,
      isRequired,
      [...prevLevelScopes, levelScope],
      levelSelections,
      asObject(currMatchOn)[levelScope],
    ));
}

/**
 * Get a flat list of tuples like (queryKey, scopeInfo)
 * where scopeInfo is an object like { levelScopes, featureIndex, numFeatures }.
 * Selections and matchOnObj are assumed to be objects with the same keys,
 * both nested to the specified depth. For example, if depth is 2,
 * the first level of keys might be for image layer scopes,
 * and the second level of keys might be for channel scopes.
 */
export function getFeatureSelectionQueryKeyScopeTuples(
  selections: Record<string, unknown>, matchOnObj: Record<string, unknown>, depth: number,
  dataset: string | null, dataType: string, isRequired: boolean,
) {
  // Begin recursion.
  return getFeatureSelectionQueryKeyScopeTuplesAux(
    selections,
    matchOnObj,
    depth,
    dataset,
    dataType,
    isRequired,
    [],
    selections,
    matchOnObj,
  );
}

function getMatrixIndicesQueryKeyScopeTuplesAux(
  allMatchOnObj: unknown, depth: number, dataset: string | null,
  dataType: string, isRequired: boolean,
  prevLevelScopes: string[], currMatchOn: unknown,
): [DataQueryKey, ScopeInfo][] {
  // Base case
  if (depth === 0) {
    return ([[
      // queryKey:
      // Note: this uses the same key structure/suffix as
      // useObsFeatureMatrixIndices for shared caching.
      [dataset, dataType, asObject(currMatchOn), isRequired, 'useObsFeatureMatrixIndices'],
      // scope info (for rolling up later)
      { levelScopes: prevLevelScopes },
    ]]);
  }
  // Recursive case
  return Object.entries(asObject(currMatchOn))
    .flatMap(([levelScope, levelMatchOn]) => getMatrixIndicesQueryKeyScopeTuplesAux(
      allMatchOnObj,
      depth - 1,
      dataset,
      dataType,
      isRequired,
      [...prevLevelScopes, levelScope],
      levelMatchOn,
    ));
}

/**
 * Get a flat list of tuples like (queryKey, scopeInfo)
 * where scopeInfo is an object like { levelScopes, featureIndex, numFeatures }.
 * Selections and matchOnObj are assumed to be objects with the same keys,
 * both nested to the specified depth. For example, if depth is 2,
 * the first level of keys might be for image layer scopes,
 * and the second level of keys might be for channel scopes.
 */
export function getMatrixIndicesQueryKeyScopeTuples(
  matchOnObj: Record<string, unknown>, depth: number,
  dataset: string | null, dataType: string, isRequired: boolean,
) {
  // Begin recursion.
  return getMatrixIndicesQueryKeyScopeTuplesAux(
    matchOnObj,
    depth,
    dataset,
    dataType,
    isRequired,
    [],
    matchOnObj,
  );
}

function getQueryKeyScopeTuplesAux(
  allMatchOnObj: unknown, depth: number, dataset: string | null,
  dataType: string, isRequired: boolean,
  prevLevelScopes: string[], currMatchOn: unknown,
): [DataQueryKey, ScopeInfo][] {
  // Base case
  if (depth === 0) {
    return ([[
      // queryKey:
      // Note: same key structure/suffix as
      // useDataType() and useDataTypeMulti()
      // for shared caching.
      [dataset, dataType, asObject(currMatchOn), isRequired, 'useDataType'],
      // scope info (for rolling up later)
      { levelScopes: prevLevelScopes },
    ]]);
  }
  // Recursive case
  return Object.entries(asObject(currMatchOn))
    .flatMap(([levelScope, levelMatchOn]) => getQueryKeyScopeTuplesAux(
      allMatchOnObj,
      depth - 1,
      dataset,
      dataType,
      isRequired,
      [...prevLevelScopes, levelScope],
      levelMatchOn,
    ));
}

/**
 * Get a flat list of tuples like (queryKey, scopeInfo)
 * where scopeInfo is an object like { levelScopes, featureIndex, numFeatures }.
 * Selections and matchOnObj are assumed to be objects with the same keys,
 * both nested to the specified depth. For example, if depth is 2,
 * the first level of keys might be for image layer scopes,
 * and the second level of keys might be for channel scopes.
 */
export function getQueryKeyScopeTuples(
  matchOnObj: Record<string, unknown>, depth: number,
  dataset: string | null, dataType: string, isRequired: boolean,
) {
  // Begin recursion.
  return getQueryKeyScopeTuplesAux(
    matchOnObj,
    depth,
    dataset,
    dataType,
    isRequired,
    [],
    matchOnObj,
  );
}

function initializeNestedObjectAux(
  levelScopes: string[], currObj: Record<string, unknown>,
  getBaseValue: () => unknown, currLevel: number,
): unknown {
  const currScope = levelScopes[currLevel];
  const depthRemaining = levelScopes.length - currLevel;
  // Base case.
  if (depthRemaining === 0) {
    return currObj;
  }
  // Recursive case.
  if (!currObj[currScope]) {
    if (depthRemaining === 1) {
      // eslint-disable-next-line no-param-reassign
      currObj[currScope] = getBaseValue();
    } else {
      // eslint-disable-next-line no-param-reassign
      currObj[currScope] = {};
    }
  }
  const nextObj = currObj[currScope];
  if (depthRemaining === 1 || !isPlainObject(nextObj)) {
    return nextObj;
  }
  return initializeNestedObjectAux(levelScopes, nextObj, getBaseValue, currLevel + 1);
}

/**
 * For a list of paths into a nested object,
 * initialize the object if the object keys do not yet exist.
 * For the first level, the object is initialized to the return
 * value of getBaseValue. For example, this allows initializing
 * to an empty array (without reusing the same array object reference).
 * @returns The value at the end of the path specified by `levelScopes`.
 */
export function initializeNestedObject(
  levelScopes: string[], currObj: Record<string, unknown>, getBaseValue: () => unknown,
) {
  // Begin recursion.
  return initializeNestedObjectAux(levelScopes, currObj, getBaseValue, 0);
}

/**
 * Nest query results.
 * @param flatQueryResults Return value of useQueries,
 * after .map() to get inner data elements.
 * @returns The nested object.
 */
export function nestFeatureSelectionQueryResults(
  queryKeyScopeTuples: [unknown, FeatureScopeInfo][], flatQueryResults: unknown[],
) {
  const nestedData: Record<string, unknown> = {};

  queryKeyScopeTuples.forEach(([, { levelScopes, featureIndex, numFeatures }], i) => {
    const getBaseValue = () => new Array(numFeatures);
    const subObj = initializeNestedObject(levelScopes, nestedData, getBaseValue);
    if (Array.isArray(subObj)) {
      subObj[featureIndex] = flatQueryResults?.[i];
    }
  });
  return nestedData;
}

/**
 * Nest query results.
 * @param flatQueryResults Return value of useQueries,
 * after .map() to get inner data elements.
 * @returns The nested object.
 */
export function nestQueryResults(
  queryKeyScopeTuples: [unknown, ScopeInfo][], flatQueryResults: unknown[],
) {
  const nestedData: Record<string, unknown> = {};

  queryKeyScopeTuples.forEach(([, { levelScopes }], i) => {
    const getBaseValue = () => ({});
    const subObj = initializeNestedObject(levelScopes, nestedData, getBaseValue);
    if (isPlainObject(subObj)) {
      Object.assign(subObj, flatQueryResults?.[i]);
    }
  });
  return nestedData;
}

/** [data, status, errors], where data is nested by level scopes. */
export type MultiLevelHookResult = [Record<string, unknown>, string, Error[]];

async function featureSelectionQueryFn(queryKey: FeatureSelectionQueryKey, loaders: Loaders) {
  // (copied from  useFeatureSelection queryFn)
  const [dataset, dataType, matchOn, featureId, isRequired] = queryKey;
  const loader = getMatchingMatrixLoader(loaders, dataset, dataType, matchOn);
  if (loader) {
    if (loader.loadGeneSelection) {
      const payload = await loader.loadGeneSelection({ selection: [featureId] });
      if (!payload) return null;
      const { data } = payload;
      const expressionData = data[0];
      // Compute [min, max] extent of the data, and also a normalized version.
      const [dataExtent, normData] = getExtentAndNormData(expressionData);
      return {
        data: expressionData,
        normData,
        dataExtent,
        dataKey: featureId,
      };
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
    // Compute [min, max] extent of the data, and also a normalized version.
    const [dataExtent, normData] = getExtentAndNormData(expressionData);
    return {
      data: expressionData,
      normData,
      dataExtent,
      dataKey: featureId,
    };
  }
  // No loader was found.
  if (isRequired) {
    throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${dataType}, ${JSON.stringify(matchOn)}`);
  } else {
    return { data: null, dataKey: null };
  }
}

/**
 * Get feature values for a multi-level feature selection.
 * @returns [data, geneName, extents, normData, status, errors]
 */
export function useFeatureSelectionMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  selections: Record<string, unknown>, depth: number,
): [
  Record<string, unknown>, Record<string, unknown>,
  Record<string, unknown>, Record<string, unknown>,
  string, Error[],
] {
  // Create a flat list of tuples (queryKey, scopeInfo).
  const queryKeyScopeTuples = useMemo(() => getFeatureSelectionQueryKeyScopeTuples(
    selections, matchOnObj, depth, dataset, DataType.OBS_FEATURE_MATRIX, isRequired,
  ), [selections, matchOnObj, depth, dataset]);

  const featureQueries = useQueries({
    queries: queryKeyScopeTuples.map(([queryKey]) => ({
      structuralSharing: false,
      placeholderData: null,
      queryKey,
      queryFn: () => featureSelectionQueryFn(queryKey, loaders),
    })),
  });

  const anyLoading = featureQueries.some(q => q.isFetching);
  const anyError = featureQueries.some(q => q.isError);
  const errors = featureQueries.flatMap(q => (q.isError ? [q.error] : []));
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading ? STATUS.LOADING : (anyError ? STATUS.ERROR : STATUS.SUCCESS);
  const flatGeneData = featureQueries.map(q => q.data?.data || null);
  const flatLoadedGeneName = featureQueries.map(q => q.data?.dataKey || null);
  const flatExtents = featureQueries.map(q => q.data?.dataExtent || null);
  const flatNormData = featureQueries.map(q => q.data?.normData || null);

  // Need to re-nest the geneData and the loadedGeneName info.
  const [geneData, loadedGeneName, extents, normData] = useMemo(() => {
    const nestedGeneData = nestFeatureSelectionQueryResults(queryKeyScopeTuples, flatGeneData);
    const nestedLoadedGeneName = nestFeatureSelectionQueryResults(
      queryKeyScopeTuples, flatLoadedGeneName,
    );
    const nestedExtents = nestFeatureSelectionQueryResults(queryKeyScopeTuples, flatExtents);
    const nestedNormData = nestFeatureSelectionQueryResults(queryKeyScopeTuples, flatNormData);
    return [nestedGeneData, nestedLoadedGeneName, nestedExtents, nestedNormData];

  // We do not want this useMemo to execute on every re-render, only when the
  // featureQueries results change. Unfortunately, the featureQueries array
  // reference is not stable on each re-render, so we use dataUpdatedAt instead.
  // We use .reduce to ensure the number of dependencies is stable
  // (i.e., a single number, despite possibly different numbers of queries).
  // Reference: https://github.com/TanStack/query/issues/3049#issuecomment-1253201068
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featureQueries.reduce((a, h) => a + h.dataUpdatedAt, 0), queryKeyScopeTuples]);

  return [geneData, loadedGeneName, extents, normData, dataStatus, errors];
}

async function matrixIndicesQueryFn(queryKey: DataQueryKey, loaders: Loaders) {
  // (copied from  useFeatureSelection queryFn)
  const [dataset, dataType, matchOn, isRequired] = queryKey;
  const loader = getMatchingMatrixLoader(loaders, dataset, dataType, matchOn);
  if (loader) {
    if (loader.loadAttrs) {
      const payload = await loader.loadAttrs();
      if (!payload) return null;
      const { data: payloadData } = payload;
      return {
        data: {
          obsIndex: payloadData.rows,
          featureIndex: payloadData.cols,
        },
      };
    }
    // Loader does not implement loadAttrs.
    const payload = await loader.load();
    if (!payload) return null;
    const { data: payloadData } = payload;
    return {
      data: {
        obsIndex: payloadData.obsIndex,
        featureIndex: payloadData.featureIndex,
      },
    };
  }
  // No loader was found.
  if (isRequired) {
    throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${dataType}, ${JSON.stringify(matchOn)}`);
  } else {
    return { data: null, dataKey: null };
  }
}

/**
 * Get matrix indices for a multi-level coordination.
 * @returns [data, dataStatus, errors]
 */
export function useObsFeatureMatrixIndicesMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number,
): MultiLevelHookResult {
  // Create a flat list of tuples (queryKey, scopeInfo).
  const queryKeyScopeTuples = useMemo(() => getMatrixIndicesQueryKeyScopeTuples(
    matchOnObj, depth, dataset, DataType.OBS_FEATURE_MATRIX, isRequired,
  ), [matchOnObj, depth, dataset]);

  const indicesQueries = useQueries({
    queries: queryKeyScopeTuples.map(([queryKey]) => ({
      structuralSharing: false,
      placeholderData: null,
      queryKey,
      queryFn: () => matrixIndicesQueryFn(queryKey, loaders),
    })),
  });

  const anyLoading = indicesQueries.some(q => q.isFetching);
  const anyError = indicesQueries.some(q => q.isError);
  const errors = indicesQueries.flatMap(q => (q.isError ? [q.error] : []));
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading ? STATUS.LOADING : (anyError ? STATUS.ERROR : STATUS.SUCCESS);
  const flatIndicesData = indicesQueries.map(q => q.data?.data || null);

  // Need to re-nest the geneData and the loadedGeneName info.
  const indicesData = useMemo(() => {
    const nestedIndicesData = nestQueryResults(queryKeyScopeTuples, flatIndicesData);
    return nestedIndicesData;

  // We do not want this useMemo to execute on every re-render, only when the
  // featureQueries results change. Unfortunately, the featureQueries array
  // reference is not stable on each re-render, so we use dataUpdatedAt instead.
  // We use .reduce to ensure the number of dependencies is stable
  // (i.e., a single number, despite possibly different numbers of queries).
  // Reference: https://github.com/TanStack/query/issues/3049#issuecomment-1253201068
  // We also want to re-compute if any of the keys within the matchOnObj change,
  // so we also use queryKeyScopeTuples as a dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicesQueries.reduce((a, h) => a + h.dataUpdatedAt, 0), queryKeyScopeTuples]);

  return [indicesData, dataStatus, errors];
}

/**
 * Get data for multi-level coordination.
 * @returns [data, status, errors]
 */
function useDataTypeMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number, dataType: string,
): MultiLevelHookResult {
  // Create a flat list of tuples (queryKey, scopeInfo).
  const queryKeyScopeTuples = useMemo(() => getQueryKeyScopeTuples(
    matchOnObj, depth, dataset, dataType, isRequired,
  ), [matchOnObj, depth, dataset]);

  const locationsQueries = useQueries({
    queries: queryKeyScopeTuples.map(([queryKey]) => ({
      structuralSharing: false,
      placeholderData: null,
      queryKey,
      queryFn: () => dataQueryFn(queryKey, loaders),
    })),
  });

  const anyLoading = locationsQueries.some(q => q.isFetching);
  const anyError = locationsQueries.some(q => q.isError);
  const errors = locationsQueries.flatMap(q => (q.isError ? [q.error] : []));
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading ? STATUS.LOADING : (anyError ? STATUS.ERROR : STATUS.SUCCESS);
  const flatIndicesData = locationsQueries.map(q => q.data?.data || null);

  // Need to re-nest the geneData and the loadedGeneName info.
  const locationsData = useMemo(() => {
    const nestedIndicesData = nestQueryResults(queryKeyScopeTuples, flatIndicesData);
    return nestedIndicesData;

  // We do not want this useMemo to execute on every re-render, only when the
  // featureQueries results change. Unfortunately, the featureQueries array
  // reference is not stable on each re-render, so we use dataUpdatedAt instead.
  // We use .reduce to ensure the number of dependencies is stable
  // (i.e., a single number, despite possibly different numbers of queries).
  // Reference: https://github.com/TanStack/query/issues/3049#issuecomment-1253201068
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationsQueries.reduce((a, h) => a + h.dataUpdatedAt, 0), queryKeyScopeTuples]);

  return [locationsData, dataStatus, errors];
}

/**
 * Wrapper around useDataTypeMultiLevel.
 * @returns [data, status, errors]
 */
export function useObsLocationsMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number,
): MultiLevelHookResult {
  return useDataTypeMultiLevel(
    loaders, dataset, isRequired, matchOnObj,
    depth, DataType.OBS_LOCATIONS,
  );
}

/**
 * Wrapper around useDataTypeMultiLevel.
 * @returns [data, status, errors]
 */
export function useObsSetsMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number,
): MultiLevelHookResult {
  return useDataTypeMultiLevel(
    loaders, dataset, isRequired, matchOnObj,
    depth, DataType.OBS_SETS,
  );
}

/**
 * Wrapper around useDataTypeMultiLevel.
 * @returns [data, status, errors]
 */
export function useObsLabelsMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number,
): MultiLevelHookResult {
  return useDataTypeMultiLevel(
    loaders, dataset, isRequired, matchOnObj,
    depth, DataType.OBS_LABELS,
  );
}

/**
 * Wrapper around useDataTypeMultiLevel.
 * @returns [data, status, errors]
 */
export function useObsColorsMultiLevel(
  loaders: Loaders, dataset: string | null, isRequired: boolean,
  matchOnObj: Record<string, unknown>,
  depth: number,
): MultiLevelHookResult {
  return useDataTypeMultiLevel(
    loaders, dataset, isRequired, matchOnObj,
    depth, DataType.OBS_COLORS,
  );
}
