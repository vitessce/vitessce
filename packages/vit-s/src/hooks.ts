import {
  useRef, useState, useEffect, useCallback, useMemo,
} from 'react';
import type { RefObject } from 'react';
import { debounce, every } from 'lodash-es';
import { useQuery } from '@tanstack/react-query';
import { capitalize } from '@vitessce/utils';
import type { FeatureArray } from '@vitessce/utils';
import type { ObsSetsMembership } from '@vitessce/types';
import { getObsIndexMap, filterObsMembershipForTooltip } from '@vitessce/sets-utils';
import { STATUS, AsyncFunctionType } from '@vitessce/constants-internal';
import { VITESSCE_CONTAINER } from './classNames.js';
import { useGridResize, useEmitGridResize } from './state/hooks.js';
import { useAsyncFunction } from './contexts.js';
import { getExtentAndNormData } from './data-hook-utils.js';
import type { DataUrl } from './data-hook-utils.js';

function getWindowDimensions() {
  const { innerWidth: width, innerHeight: height } = window;
  return {
    width,
    height,
  };
}

export function useVitessceContainer(ref: RefObject<HTMLElement | null>) {
  return useCallback(() => {
    if (ref.current) {
      return ref.current.closest<HTMLElement>(`.${VITESSCE_CONTAINER}`);
    }
    return null;
  }, [ref]);
}

/**
 * Custom hook, gets the full window dimensions.
 * @returns `{ width, height }` where width and height
 * are numbers.
 */
export function useWindowDimensions(): { width: number; height: number } {
  const [windowDimensions, setWindowDimensions] = useState(
    getWindowDimensions(),
  );

  useEffect(() => {
    function handleResize() {
      setWindowDimensions(getWindowDimensions());
    }
    const onResizeDebounced = debounce(handleResize, 100, { trailing: true });

    window.addEventListener('resize', onResizeDebounced);
    return () => window.removeEventListener('resize', onResizeDebounced);
  }, []);

  return windowDimensions;
}

type Size = { width: number | undefined; height: number | undefined };

const EMPTY_SIZE: Size = { width: undefined, height: undefined };

/** [width, height, ref] for a measured element. */
type SizeAndRef<T> = [number | undefined, number | undefined, RefObject<T | null>];

/**
 * Custom hook, observes the size of a grid item's container element.
 *
 * The size is obtained from a ResizeObserver on the container element itself,
 * so it stays in sync with window resizes, react-grid-layout resizes, and any
 * other layout change, without the view needing to listen for those events or
 * to broadcast anything to sibling views.
 * @returns `[width, height, containerRef]` where width and height
 * are numbers and containerRef is a React ref.
 */
export function useGridItemSize(): SizeAndRef<HTMLDivElement> {
  const containerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const observedRef = useRef<Element | null>(null);

  const [size, setSize] = useState(EMPTY_SIZE);

  // Create one ResizeObserver for the lifetime of the component.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') {
      // Environments without a ResizeObserver implementation (such as jsdom)
      // do not receive size updates.
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      // Prefer getBoundingClientRect over the ResizeObserver entry's box sizes,
      // so that the result accounts for CSS transforms on ancestor elements.
      const { width, height } = entry.target.getBoundingClientRect();
      // Bail out when the size is unchanged, both to avoid a wasted re-render
      // and to guarantee that a callback cannot feed back into itself.
      setSize(prevSize => (
        prevSize.width === width && prevSize.height === height
          ? prevSize
          : { width, height }
      ));
    });
    observerRef.current = observer;
    return () => {
      observer.disconnect();
      observerRef.current = null;
      observedRef.current = null;
    };
  }, []);

  // The container element is not necessarily mounted on the first render, and
  // some views swap it out or assign containerRef.current imperatively, so
  // re-check which element to observe after every render rather than only once.
  useEffect(() => {
    const observer = observerRef.current;
    const element = containerRef.current ?? null;
    if (!observer || element === observedRef.current) {
      return;
    }
    if (observedRef.current) {
      observer.unobserve(observedRef.current);
    }
    observedRef.current = element;
    if (element) {
      // ResizeObserver invokes its callback once upon observe(),
      // which provides the initial measurement.
      observer.observe(element);
    }
    // Deliberately no dependency array: the effect body is a cheap
    // identity comparison in the common case where nothing changed.
  });

  return [size.width, size.height, containerRef];
}

/** The part of a DeckGL ref that is used to measure its canvas. */
type DeckRef = {
  deck?: { getCanvas(): HTMLCanvasElement | null; props: { canvas?: unknown } };
};

/**
 * Custom hook, subscribes to GRID_RESIZE and window resize events.
 * @returns `[width, height, deckRef]` where width and height
 * are numbers and deckRef is a React ref to be used with
 * a <DeckGL/> element (or a forwardRef to one).
 * The type parameter can name the type of the DeckGL ref.
 */
export function useDeckCanvasSize<T extends DeckRef = DeckRef>(): SizeAndRef<T> {
  const deckRef = useRef<T>(null);

  const [height, setHeight] = useState<number>();
  const [width, setWidth] = useState<number>();

  const resizeCount = useGridResize();
  const incrementResizeCount = useEmitGridResize();

  // On window resize events, increment the grid resize count.
  useEffect(() => {
    function onWindowResize() {
      incrementResizeCount();
    }
    const onResizeDebounced = debounce(onWindowResize, 100, { trailing: true });
    window.addEventListener('resize', onResizeDebounced);
    onWindowResize();
    return () => {
      window.removeEventListener('resize', onResizeDebounced);
    };
  }, [incrementResizeCount]);

  // On new grid resize counts, re-compute the DeckGL canvas
  // width/height.
  useEffect(() => {
    const deck = deckRef.current?.deck;
    // deck.gl creates its device (and sets deck.canvas) asynchronously,
    // but the canvas element passed by the React component is available immediately.
    const canvas = deck?.getCanvas() ?? deck?.props.canvas;
    if (!(canvas instanceof HTMLCanvasElement)) return undefined;
    function measure() {
      if (!(canvas instanceof HTMLCanvasElement)) return;
      const canvasRect = canvas.getBoundingClientRect();
      setHeight(canvasRect.height);
      setWidth(canvasRect.width);
    }
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    // deck.gl only applies the canvas CSS size once its device has been created,
    // so the size measured above can be the default canvas size (300x150).
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [resizeCount]);

  return [width, height, deckRef];
}

/**
 * This hook handles a boolean isReady value,
 * which only returns true once every item in the
 * input list has been marked as "ready".
 * @param statusValues The items to wait on.
 * @returns Whether the status values are all success.
 */
export function useReady(statusValues: string[]): boolean {
  return useMemo(() => every(
    statusValues, val => val !== STATUS.LOADING,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), statusValues);
}

/**
 * This hook helps manage a list of URLs.
 * @param urls Array of (null or array of { url, name }).
 * @returns An array of { url, name } objects (flattened from the input).
 */
export function useUrls(urls: (DataUrl[] | null | undefined)[]): DataUrl[] {
  const mergedUrls = useMemo(
    () => urls.filter(a => Array.isArray(a)).flat().filter((url, index, array) => {
      const firstIndex = array.findIndex(u => u && url && u.name === url.name);
      return index === firstIndex;
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    urls,
  );
  return mergedUrls;
}

/**
 * Custom hook, subscribes to the width and height of the closest .vitessce-container
 * element and updates upon window resize events.
 * @param ref A React ref object within the `.vitessce-container`.
 * @returns `[width, height]` where width and height
 * are numbers.
 */
export function useClosestVitessceContainerSize(
  ref: RefObject<HTMLElement | null>, sidebarWidth?: number,
): [number | undefined, number | undefined] {
  const [height, setHeight] = useState<number>();
  const [width, setWidth] = useState<number>();

  useEffect(() => {
    function onWindowResize() {
      const container = ref.current?.closest(`.${VITESSCE_CONTAINER}`);
      if (container) {
        const {
          clientHeight: componentHeight, clientWidth: componentWidth,
        } = container;
        setWidth(componentWidth - (sidebarWidth ?? 0));
        setHeight(componentHeight);
      }
    }
    const onResizeDebounced = debounce(onWindowResize, 100, { trailing: true });
    window.addEventListener('resize', onResizeDebounced);
    onWindowResize();
    return () => {
      window.removeEventListener('resize', onResizeDebounced);
    };
  }, [ref]);

  return [width, height];
}

/**
 * Normalize an obsFeatureMatrix to a Uint8Array.
 * @param params.obsFeatureMatrix The obsFeatureMatrix
 * returned by the useObsFeatureMatrix hook.
 * @returns A tuple [obsFeatureMatrix, dataExtent]
 * where obsFeatureMatrix
 * is a Uint8Array with the same shape as
 * params.obsFeatureMatrix.data, and dataExtent is the
 * [min, max] of the original data.
 */
export function useUint8ObsFeatureMatrix({ obsFeatureMatrix }: {
  obsFeatureMatrix: { data?: ArrayLike<number> & Iterable<number> } | null | undefined;
}): [{ data: Uint8Array } | null, [number, number] | [undefined, undefined] | null] {
  return useMemo(() => {
    if (obsFeatureMatrix && obsFeatureMatrix.data) {
      const [dataExtent, data] = getExtentAndNormData(obsFeatureMatrix.data);
      return [{ data }, dataExtent];
    }
    return [null, null];
  }, [obsFeatureMatrix]);
}

/**
 * Normalize a feature selection (data for selected
 * columns of an obsFeatureMatrix) to a Uint8Array.
 * @param expressionData The expressionData
 * returned by the useFeatureSelection hook,
 * where each element corresponds to an
 * array of values for a selected feature.
 * @returns An object tuple {normData, extents, missing} where
 * normData is an array of Uint8Arrays (or null),
 * extents is an array of [min, max] values for each feature (or null), and
 * missing is an array of numbers (between 0 and 1) for each feature (or null).
 */
export function useUint8FeatureSelection(expressionData: (FeatureArray | null)[] | null): {
  normData: Uint8Array[] | null;
  extents: ([number, number] | [undefined, undefined])[] | null;
  missing: number[] | null;
} {
  return useMemo(() => {
    // A feature without values (e.g., one that has not loaded) has no normalized data.
    if (
      !expressionData?.length
      || !expressionData.every((arr): arr is FeatureArray => arr != null)
    ) {
      return { normData: null, extents: null, missing: null };
    }
    const extentsAndNormData = expressionData.map(arr => getExtentAndNormData(arr));
    const extents = extentsAndNormData.map(([dataExtent]) => dataExtent);
    const normData = extentsAndNormData.map(([, arrNormData]) => arrNormData);
    const missing = expressionData.map((arr) => {
      let numMissing = 0;
      for (let i = 0; i < arr.length; i += 1) {
        if (Number.isNaN(arr[i])) {
          numMissing += 1;
        }
      }
      return numMissing / arr.length;
    });
    return { normData, extents, missing };
  }, [expressionData]);
}

// Marks an instance index that equals the matrix row index, so that no
// per-observation mapping needs to be built.
const IDENTITY_MAPPING = 'identity';

export function useExpressionValueGetter(
  { instanceObsIndex, matrixObsIndex, expressionData }: {
    instanceObsIndex: string[] | null | undefined;
    matrixObsIndex: string[] | null | undefined;
    expressionData: ArrayLike<number>[] | null | undefined;
  },
) {
  // Get a mapping from cell ID to row index in the gene expression matrix.
  // Since the two obsIndices (instanceObsIndex = the obsIndex from obsEmbedding)
  // may be ordered differently (matrixObsIndex = the obsIndex from obsFeatureMatrix),
  // we need a way to look up an obsFeatureMatrix obsIndex index
  // given an obsEmbedding obsIndex index.
  const toMatrixIndexMap = useMemo(() => {
    if (!instanceObsIndex || !matrixObsIndex) {
      return null;
    }
    if (instanceObsIndex === matrixObsIndex) {
      // The same array (the usual case when both come from one data source)
      // is already aligned by position.
      return IDENTITY_MAPPING;
    }
    // The map is shared with other consumers of this index via getObsIndexMap.
    const matrixIndexMap = getObsIndexMap(matrixObsIndex);
    const mapping = new Int32Array(instanceObsIndex.length);
    for (let i = 0; i < instanceObsIndex.length; i += 1) {
      const rowIndex = matrixIndexMap.get(instanceObsIndex[i]);
      mapping[i] = rowIndex === undefined ? -1 : rowIndex;
    }
    return mapping;
  }, [instanceObsIndex, matrixObsIndex]);

  // Set up a getter function for gene expression values, to be used
  // by the DeckGL layer to obtain values for instanced attributes.
  const getExpressionValue = useCallback((
    entry: unknown, { index: instanceIndex }: { index: number },
  ) => {
    if (toMatrixIndexMap && expressionData && expressionData[0]) {
      const rowIndex = toMatrixIndexMap === IDENTITY_MAPPING
        ? instanceIndex
        : toMatrixIndexMap[instanceIndex];
      // An observation absent from the matrix (-1) reads as undefined, as before.
      const val = expressionData[0][rowIndex];
      return val;
    }
    return 0;
  }, [toMatrixIndexMap, expressionData]);
  return getExpressionValue;
}


export function useGetObsMembership(obsSetsMembership: ObsSetsMembership | null | undefined) {
  return useCallback((obsId: string | null | undefined) => {
    if (obsId) {
      return obsSetsMembership?.get(obsId) || [];
    }
    return [];
  }, [obsSetsMembership]);
}

export function useGetObsInfo(
  obsType: string,
  obsLabelsTypes: Record<string, unknown>,
  obsLabelsData: Record<string, {
    obsLabels?: string[]; obsIndex?: string[];
  } | null | undefined> | null | undefined,
  obsSetsMembership: ObsSetsMembership | null | undefined,
  obsSetSelection: string[][] | null,
  tooltipObsSetsMode?: 'all' | 'selected',
) {
  return useCallback((obsId: string | null | undefined) => {
    if (obsId) {
      const obsMembership = obsSetsMembership?.get(obsId) || [];
      return {
        [`${capitalize(obsType)} ID`]: obsId,
        ...Object.fromEntries(
          filterObsMembershipForTooltip(obsMembership, obsSetSelection, tooltipObsSetsMode)
            .flatMap(path => path.slice(1).map((pathEl, elLevel) => ([
              `${path[0]}${path.length > 2 ? ` L${elLevel + 1}` : ''}`,
              pathEl,
            ]))),
        ),
        ...Object.fromEntries(
          Object.entries(obsLabelsTypes).flatMap(([scopeKey, obsLabelsType]) => (
            typeof obsLabelsType === 'string' && obsLabelsType ? [[
              obsLabelsType,
              obsLabelsData?.[scopeKey]?.obsLabels?.[
                // TODO: Maybe all loaders that return obsIndex should also return an obsIndexMap
                // with keys: obsId, values: obsIdx
                // which would avoid the indexOf calls.
                obsLabelsData?.[scopeKey]?.obsIndex?.indexOf(obsId) ?? -1
              ],
            ]] : []
          )),
        ),
      };
    }
    return null;
  }, [
    obsType, obsLabelsTypes, obsLabelsData, obsSetsMembership,
    obsSetSelection, tooltipObsSetsMode,
  ]);
}

/**
 * This hook expands a featureLabelsMap
 * by including mappings from ENSEMBL to HGNC IDs.
 * User-provided mappings should take precedence,
 * but they are not always provided in the config or contained
 * in a column of the AnnData.var dataframe, for example.
 * @param featureType A feature type. Fetching is only done for 'gene'.
 * @param featureLabelsMap An optional user-supplied feature labels
 * mapping from the dataset.
 * @returns [featureLabelsMap, status]
 */
export function useExpandedFeatureLabelsMap(
  featureType: string,
  featureLabelsMap: Map<string, string> | null | undefined,
  options?: { stripCuriePrefixes?: boolean },
): [Map<string, string> | null | undefined, string] {
  // TODO: Should this be done via a hook?
  // We could alternatively expand these types of mappings in the featureLabels data loader class.
  // TODO: Add an option to opt-out?
  const { stripCuriePrefixes = true } = options || {};
  const getTermMapping = useAsyncFunction<Map<string, string>>(AsyncFunctionType.GET_TERM_MAPPING);

  const enabled = (featureType === 'gene');
  const termMappingQuery = useQuery({
    enabled,
    queryKey: ['useExpandedFeatureLabelsMap', 'ensembl', 'hgnc'],
    queryFn: async () => getTermMapping('ensembl', 'hgnc'),
  });
  const { data: fetchedMapping, status, isFetching } = termMappingQuery;

  const updatedFeatureLabelsMap = useMemo(() => {
    if (!fetchedMapping) return featureLabelsMap;
    return new Map<string, string>([
      ...(stripCuriePrefixes
        ? Array.from(fetchedMapping, ([k, v]): [string, string] => ([k.split(':')[1], v.split(':')[1]]))
        : fetchedMapping
      ),
      ...Array.from(featureLabelsMap?.entries() || []),
    ]);
  }, [fetchedMapping, featureLabelsMap, stripCuriePrefixes]);
  // If not enabled, return success
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = (enabled
    ? (isFetching ? STATUS.LOADING : status)
    : STATUS.SUCCESS
  );
  return [updatedFeatureLabelsMap, dataStatus];
}

/** The options of an obsSets or sampleSets loader, for one column of sets. */
type SetsLoaderOption = { name: string; path?: string; column?: string };

/**
 * Get the per-column options of an obsSets or sampleSets loader.
 * @param loader The loader, which stores the file definition options.
 * @returns The options for each column of sets (empty if none).
 */
function getSetsLoaderOptions(loader: object | null | undefined): SetsLoaderOption[] {
  const options = loader && 'options' in loader ? loader.options : undefined;
  if (typeof options !== 'object' || options === null) {
    return [];
  }
  const optionsArray = ('obsSets' in options && options.obsSets)
    || ('sampleSets' in options && options.sampleSets);
  return Array.isArray(optionsArray) ? optionsArray : [];
}

/**
 * Using a loader object's options,
 * return a mapping from group name to column name.
 * @param loader obsSets or sampleSets loader class
 * @param reverse Optionally, reverse
 * (so, return column name to group name mapping).
 * @returns Mapping from group name to column name.
 */
export function useColumnNameMapping(
  loader: object | null | undefined, reverse = false,
): Record<string, string> {
  return useMemo(() => {
    const result: Record<string, string> = {};
    getSetsLoaderOptions(loader).forEach((optionObject) => {
      const { name, path } = optionObject;
      let columnName: string;
      if (optionObject.column) {
        columnName = optionObject.column;
      } else if (path) {
        columnName = path.split('/').at(-1) ?? path;
      } else {
        columnName = name;
      }
      result[name] = columnName;
    });
    if (reverse) {
      return Object.fromEntries(
        Object.entries(result)
          .map(([k, v]) => ([v, k])),
      );
    }
    return result;
  }, [loader]);
}
