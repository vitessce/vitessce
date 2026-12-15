import { useEffect, useMemo } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import {
  capitalize,
  getInitialCoordinationScopePrefix,
} from '@vitessce/utils';
import { extent } from 'd3-array';
import { STATUS } from '@vitessce/constants-internal';
import {
  LoaderNotFoundError,
} from '@vitessce/error';
import type { DataLoader, DataLoaderResult } from '@vitessce/plugins';
import {
  getMatchingLoader,
  useMatchingLoader,
} from './state/hooks.js';
import type { ViewConfigStoreState } from './state/hooks.js';
import type { Loaders } from './vitessce-grid-utils.js';

/** The URL of a loaded file, and a name to show for it. */
export type DataUrl = { url: string; name: string };

/** The setters of coordination values, keyed by 'set' and the capitalized coordination type. */
// The parameter is `never` so that setters of any coordination value type fit.
export type CoordinationSetters = Record<string, ((value: never) => void) | undefined>;

/** The value of a data query, or an empty object when the loader returned no payload. */
export type DataQueryResult = {
  data?: unknown;
  coordinationValues?: Record<string, unknown> | null;
  urls?: DataUrl[];
  requestInit?: RequestInit | null;
};

/** [dataset, dataType, matchOn, isRequired, hookName] */
export type DataQueryKey = [string | null, string, Record<string, unknown>, boolean, string];

/** [data, status, urls, error] */
export type DataHookResult<T = unknown> = [T, string, DataUrl[] | undefined, Error | null];

/** [data, status, urls, errors], where data and urls are keyed by scope. */
export type DataMultiHookResult<T = unknown> = [
  Record<string, T | undefined>, string, Record<string, DataUrl[] | undefined>, Error[],
];

/**
 * A loader of the obsFeatureMatrix data type. Matrix loaders may also load
 * the row and column labels, or the values of some columns, on their own.
 */
export type ObsFeatureMatrixLoader = Omit<DataLoader, 'load'> & {
  load: () => Promise<DataLoaderResult<{
    obsIndex: string[];
    featureIndex: string[];
    obsFeatureMatrix: { data: ArrayLike<number> };
  }> | null | undefined>;
  loadAttrs?: () => Promise<
    DataLoaderResult<{ rows: string[]; cols: string[] }> | null | undefined
  >;
  loadGeneSelection?: (params: { selection: string[] }) =>
    Promise<DataLoaderResult<(ArrayLike<number> & Iterable<number>)[]> | null | undefined>;
};

/**
 * The matching loader of the obsFeatureMatrix data type. The plugin registry
 * does not relate data types to their loader types, so this asserts it.
 */
export function getMatchingMatrixLoader(
  loaders: Loaders, dataset: string | null, dataType: string, matchOn: Record<string, unknown>,
): ObsFeatureMatrixLoader | null | undefined {
  return getMatchingLoader(loaders, dataset, dataType, matchOn) as
    ObsFeatureMatrixLoader | null | undefined;
}

/** The [min, max] extent of the values, and the values scaled to [0, 255]. */
export function getExtentAndNormData(
  values: ArrayLike<number> & Iterable<number>,
): [[number, number] | [undefined, undefined], Uint8Array] {
  const dataExtent = extent(values);
  const [min = NaN, max = NaN] = dataExtent;
  const ratio = 255 / (max - min);
  // Fill the array in place: Uint8Array.from(values, mapFn) first collects
  // every value into a temporary list, which runs out of memory
  // for a large obsFeatureMatrix.
  const normData = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    normData[i] = Math.floor((values[i] - min) * ratio);
  }
  return [dataExtent, normData];
}

/** The URLs of a loader payload, which may be a single URL or a list of named URLs. */
export function getPayloadUrls(url: DataLoaderResult['url'], dataType: string): DataUrl[] {
  const urls = Array.isArray(url) ? url : [{ url, name: dataType }];
  return urls.filter((d): d is DataUrl => Boolean(d.url));
}

/**
 * Initialize values in the coordination space.
 * @param values Object where
 * keys are coordination type names,
 * values are initial coordination values.
 * @param setters Object where
 * keys are coordination type names with the prefix 'set',
 * values are coordination setter functions.
 * @param initialValues Object where
 * keys are coordination type names and keys are values.
 */
export function initCoordinationSpace(
  values: Record<string, unknown> | null | undefined,
  setters: CoordinationSetters,
  initialValues: Record<string, unknown>,
) {
  if (!values || !setters) {
    return;
  }
  Object.entries(values).forEach(([coordinationType, value]) => {
    const setterName = `set${capitalize(coordinationType)}`;
    const setterFunc = setters[setterName];
    const initialValue = initialValues && initialValues[coordinationType];
    // Interpret null as "uninitialized" and therefore needing initialization.
    const shouldInit = initialValue === null;
    if (shouldInit && setterFunc) {
      // The loader returned the value for this coordination type.
      (setterFunc as (newValue: unknown) => void)(value);
    }
  });
}

export async function dataQueryFn(
  queryKey: DataQueryKey, loaders: Loaders, placeholderObject?: DataQueryResult,
): Promise<DataQueryResult | undefined> {
  // This ordering of the queryKey must match.
  const [dataset, dataType, matchOn, isRequired] = queryKey;
  const loader = getMatchingLoader(loaders, dataset, dataType, matchOn);
  if (loader) {
    // TODO: can cacheing logic be removed from all loaders?
    const payload = await loader.load();
    if (!payload) return placeholderObject; // TODO: throw error instead?
    const { data, url, requestInit, coordinationValues } = payload;
    // Status: success
    // Array of objects like  { url, name }.
    const urls = getPayloadUrls(url, dataType);
    return { data, coordinationValues, urls, requestInit };
  }
  // No loader was found.
  if (isRequired) {
    // Status: error
    throw new LoaderNotFoundError(`Loader not found for parameters: ${dataset}, ${dataType}, ${JSON.stringify(matchOn)}`);
  } else {
    // Status: success
    return { data: placeholderObject };
  }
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
 * @returns [data, status, urls, error] where
 * cells is an object and cellsCount is the
 * number of items in the cells object.
 */
export function useDataType<T = unknown>(
  dataType: string, loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOn: Record<string, unknown>,
): DataHookResult<T> {
  const placeholderObject = useMemo((): DataQueryResult => ({}), []);
  const queryKey: DataQueryKey = [dataset, dataType, matchOn, isRequired, 'useDataType'];
  const dataQuery = useQuery({
    // TODO: only enable when loaders has been initialized?
    structuralSharing: false,
    placeholderData: placeholderObject,
    // Include the hook name in the queryKey to prevent the case in which an identical queryKey
    // in a different hook would cause an accidental cache hit.
    // Note: same key structure/suffix as
    // useDataTypeMulti() and getQueryKeyScopeTuplesAux()
    // for shared caching.
    queryKey,
    // Query function should return an object
    // { data, dataKey } where dataKey is the loaded gene selection.
    queryFn: () => dataQueryFn(queryKey, loaders, placeholderObject),
  });
  const { data, status, isFetching, error } = dataQuery;
  const loadedData = data?.data || placeholderObject;

  const coordinationValues = data?.coordinationValues;
  const urls = data?.urls;

  useEffect(() => {
    initCoordinationSpace(
      coordinationValues,
      coordinationSetters,
      initialCoordinationValues,
    );
  }, [coordinationValues]);

  const dataStatus = isFetching ? STATUS.LOADING : status;
  // The loaders of a data type return data of the same shape.
  return [loadedData as T, dataStatus, urls, error];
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
 * @param matchOnObj Coordination values used to obtain a matching loader.
 * @param mergeCoordination Function to merge coordination values.
 * @param viewUid The view UID to use for merging coordination values.
 * @returns [data, status, urls, errors]
 */
export function useDataTypeMulti<T = unknown>(
  dataType: string, loaders: Loaders, dataset: string | null, isRequired: boolean,
  coordinationSetters: CoordinationSetters, initialCoordinationValues: Record<string, unknown>,
  matchOnObj: Record<string, Record<string, unknown>> | null | undefined,
  mergeCoordination?: ViewConfigStoreState['mergeCoordination'], viewUid?: string,
): DataMultiHookResult<T> {
  const placeholderObject = useMemo((): DataQueryResult => ({}), []);
  const matchOnEntries = matchOnObj ? Object.entries(matchOnObj) : [];
  const dataQueries = useQueries({
    queries: matchOnEntries.map(([, matchOn]) => {
      // Query key should match useDataType for shared cacheing
      // and correctness of dataQueryFn.
      // Note: same key structure/suffix as
      // useDataType() and getQueryKeyScopeTuplesAux()
      // for shared caching.
      const queryKey: DataQueryKey = [dataset, dataType, matchOn, isRequired, 'useDataType'];
      return {
        structuralSharing: false,
        placeholderData: placeholderObject,
        queryKey,
        // Query function should return an object
        // { data, dataKey } where dataKey is the loaded gene selection.
        queryFn: () => dataQueryFn(queryKey, loaders, placeholderObject),
      };
    }),
  });

  const anyLoading = dataQueries.some(q => q.isFetching);
  const anyError = dataQueries.some(q => q.isError);
  const errors = dataQueries.flatMap(q => (q.isError ? [q.error] : []));
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading ? STATUS.LOADING : (anyError ? STATUS.ERROR : STATUS.SUCCESS);
  const isSuccess = dataStatus === STATUS.SUCCESS;

  useEffect(() => {
    dataQueries
      .forEach((q) => {
        const coordinationValues = q.data?.coordinationValues;
        if (!coordinationValues) {
          return;
        }
        if (mergeCoordination) {
          mergeCoordination(
            coordinationValues,
            // Auto-generate based on the dataset and data type.
            getInitialCoordinationScopePrefix(dataset, dataType),
            viewUid,
          );
        } else {
          initCoordinationSpace(
            coordinationValues,
            coordinationSetters,
            initialCoordinationValues,
          );
        }
      });
  // Deliberate dependency omissions: use indirect dependencies for efficiency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess]);

  // Convert data to object keyed by scopeKey.
  const data = useMemo(() => Object.fromEntries(
    matchOnEntries.map(([scopeKey], i) => ([scopeKey, dataQueries[i].data?.data])),
  // Deliberate dependency omissions: dataQueries and matchOnEntries,
  // since dataQueries changes every re-render. We use the in-direct
  // dependency of matchOnObj and the derived primitive value dataStatus.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [matchOnObj, dataStatus]);

  // Convert data to object keyed by scopeKey.
  const urls = useMemo(() => Object.fromEntries(
    matchOnEntries.map(([scopeKey], i) => ([scopeKey, dataQueries[i].data?.urls])),
  // Deliberate dependency omissions: matchOnEntries, since dataQueries depends on it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [dataQueries]);

  // The loaders of a data type return data of the same shape.
  return [data as Record<string, T | undefined>, dataStatus, urls, errors];
}

export function useHasLoader(
  loaders: Loaders, dataset: string | null, dataType: string, matchOn: Record<string, unknown>,
) {
  const loader = useMatchingLoader(loaders, dataset, dataType, matchOn);
  return loader !== null;
}
