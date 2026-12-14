import {
  useRef, useState, useEffect, useCallback, useMemo,
} from 'react';
import { debounce, every } from 'lodash-es';
import { extent } from 'd3-array';
import { useQuery } from '@tanstack/react-query';
import { capitalize } from '@vitessce/utils';
import { getObsIndexMap, filterObsMembershipForTooltip } from '@vitessce/sets-utils';
import { STATUS, AsyncFunctionType } from '@vitessce/constants-internal';
import { VITESSCE_CONTAINER } from './classNames.js';
import { useGridResize, useEmitGridResize } from './state/hooks.js';
import { useAsyncFunction } from './contexts.js';

function getWindowDimensions() {
  const { innerWidth: width, innerHeight: height } = window;
  return {
    width,
    height,
  };
}

export function useVitessceContainer(ref) {
  return useCallback(() => {
    if (ref.current) {
      return ref.current.closest(`.${VITESSCE_CONTAINER}`);
    }
    return null;
  }, [ref]);
}

/**
 * Custom hook, gets the full window dimensions.
 * @returns `[width, height]` where width and height
 * are numbers.
 */
export function useWindowDimensions(): unknown[] {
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

const EMPTY_SIZE = { width: undefined, height: undefined };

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
export function useGridItemSize(): unknown[] {
  const containerRef = useRef();
  const observerRef = useRef(null);
  const observedRef = useRef(null);

  const [size, setSize] = useState(EMPTY_SIZE);

  // Create one ResizeObserver for the lifetime of the component.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') {
      // Environments without a ResizeObserver implementation (such as jsdom)
      // do not receive size updates.
      return () => {};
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

/**
 * Custom hook, subscribes to GRID_RESIZE and window resize events.
 * @returns `[width, height, deckRef]` where width and height
 * are numbers and deckRef is a React ref to be used with
 * a <DeckGL/> element (or a forwardRef to one).
 */
export function useDeckCanvasSize(): unknown[] {
  const deckRef = useRef();

  const [height, setHeight] = useState();
  const [width, setWidth] = useState();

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
    if (!canvas) return undefined;
    function measure() {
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
export function useUrls(urls: (null | Record<string, unknown>[])[]): unknown[] {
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
export function useClosestVitessceContainerSize(ref: Ref, sidebarWidth): unknown[] {
  const [height, setHeight] = useState();
  const [width, setWidth] = useState();

  useEffect(() => {
    function onWindowResize() {
      if (ref.current) {
        const {
          clientHeight: componentHeight, clientWidth: componentWidth,
        } = ref.current.closest(`.${VITESSCE_CONTAINER}`);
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
export function useUint8ObsFeatureMatrix({ obsFeatureMatrix }: { obsFeatureMatrix: Record<string, unknown>; }): unknown[] {
  return useMemo(() => {
    if (obsFeatureMatrix && obsFeatureMatrix.data) {
      const dataExtent = extent(obsFeatureMatrix.data);
      const [min, max] = dataExtent;
      const ratio = 255 / (max - min);
      const data = new Uint8Array(
        obsFeatureMatrix.data.map(i => Math.floor((i - min) * ratio)),
      );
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
export function useUint8FeatureSelection(expressionData: Float32Array[] | null): {
  normData: Uint8Array[] | null;
  extents: [number, number][] | null;
  missing: number[];
} {
  return useMemo(() => {
    if (expressionData?.[0] == null) {
      return { normData: null, extents: null, missing: null };
    }
    const extents = expressionData.map(arr => extent(arr));
    const normData = expressionData.map((arr, i) => {
      const [min, max] = extents[i];
      const ratio = 255 / (max - min);
      return new Uint8Array(
        arr.map(j => Math.floor((j - min) * ratio)),
      );
    });
    const missing = expressionData.map((arr) => {
      const numMissing = arr.reduce((prev, curr) => (Number.isNaN(curr) ? prev + 1 : prev), 0);
      return numMissing / arr.length;
    });
    return { normData, extents, missing };
  }, [expressionData]);
}

// Marks an instance index that equals the matrix row index, so that no
// per-observation mapping needs to be built.
const IDENTITY_MAPPING = 'identity';

export function useExpressionValueGetter(
  { instanceObsIndex, matrixObsIndex, expressionData },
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
  const getExpressionValue = useCallback((entry, { index: instanceIndex }) => {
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

export function useGetObsMembership(obsSetsMembership) {
  return useCallback((obsId) => {
    if (obsId) {
      return obsSetsMembership?.get(obsId) || [];
    }
    return [];
  }, [obsSetsMembership]);
}

export function useGetObsInfo(
  obsType, obsLabelsTypes, obsLabelsData, obsSetsMembership,
  obsSetSelection, tooltipObsSetsMode,
) {
  return useCallback((obsId) => {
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
          Object.entries(obsLabelsTypes).map(([scopeKey, obsLabelsType]) => ([
            obsLabelsType,
            obsLabelsData?.[scopeKey]?.obsLabels?.[
              // TODO: Maybe all loaders that return obsIndex should also return an obsIndexMap
              // with keys: obsId, values: obsIdx
              // which would avoid the indexOf calls.
              obsLabelsData?.[scopeKey]?.obsIndex?.indexOf(obsId)
            ],
          ])).filter(([obsLabelsType]) => Boolean(obsLabelsType)),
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
 * @returns An options object.
 */
export function useExpandedFeatureLabelsMap(featureType: string, featureLabelsMap: Map<unknown, unknown> | null, options): { stripCuriePrefixes: boolean; } | null {
  // TODO: Should this be done via a hook?
  // We could alternatively expand these types of mappings in the featureLabels data loader class.
  // TODO: Add an option to opt-out?
  const { stripCuriePrefixes = true } = options || {};
  const getTermMapping = useAsyncFunction(AsyncFunctionType.GET_TERM_MAPPING);

  const enabled = (featureType === 'gene');
  const termMappingQuery = useQuery({
    enabled,
    queryKey: ['useExpandedFeatureLabelsMap', 'ensembl', 'hgnc'],
    queryFn: async () => getTermMapping('ensembl', 'hgnc'),
  });
  const { data: fetchedMapping, status, isFetching } = termMappingQuery;

  const updatedFeatureLabelsMap = useMemo(() => {
    if (!fetchedMapping) return featureLabelsMap;
    return new Map([
      ...(stripCuriePrefixes
        ? Array.from(fetchedMapping).map(([k, v]) => ([k.split(':')[1], v.split(':')[1]]))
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

/**
 * Using a loader object's options,
 * return a mapping from group name to column name.
 * @param loader obsSets or sampleSets loader class
 * @param reverse Optionally, reverse
 * (so, return column name to group name mapping).
 * @returns Mapping from group name to column name.
 */
export function useColumnNameMapping(loader: unknown, reverse: [boolean] = false): Record<string, string> {
  return useMemo(() => {
    const result = {};
    if (loader?.options) {
      const optionsArray = loader.options.obsSets
        ? loader.options.obsSets
        : loader.options.sampleSets;
      optionsArray.forEach((optionObject) => {
        const { name, path } = optionObject;
        let columnName;
        if (optionObject.column) {
          columnName = optionObject.column;
        } else if (path) {
          columnName = path.split('/').at(-1);
        } else {
          columnName = name;
        }
        result[name] = columnName;
      });
    }
    if (reverse) {
      return Object.fromEntries(
        Object.entries(result)
          .map(([k, v]) => ([v, k])),
      );
    }
    return result;
  }, [loader]);
}
