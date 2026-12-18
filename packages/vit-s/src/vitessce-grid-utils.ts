import {
  useState, useEffect, useRef,
} from 'react';
import type { RefObject } from 'react';
import { InternMap } from 'internmap';
import { isEqual, pick } from 'lodash-es';
import { DATA_TYPE_COORDINATION_VALUE_USAGE } from '@vitessce/constants-internal';
import { getSourceAndLoaderFromFileType, getDataTypeFromFileType } from '@vitessce/abstract';
import { log } from '@vitessce/globals';
import type {
  DataLoader,
  DataSource,
  FileDef,
  PluginCoordinationType,
  PluginFileType,
} from '@vitessce/plugins';
import type { DataSourceParams, QueryClientLike } from '@vitessce/types';
import type { ViewConfig, ViewConfigDataset } from './view-config-types.js';
import { isPlainObject } from './state/coordination-utils.js';

/** The loaders for one dataset, by data type and then by file coordination values. */
export type DatasetLoaders = {
  name?: string;
  description?: string;
  loaders: Record<string, Map<Record<string, unknown>, DataLoader>>;
};

/** The loaders for each dataset, by dataset uid. */
export type Loaders = Record<string, DatasetLoaders>;

// The plugin registry accepts classes with any constructor parameters (see @vitessce/plugins).
/** Keys are URLs and values are the stores to use for them. */
export type Stores = Record<string, DataSourceParams['store']>;

// Data sources are constructed with DataSourceParams, and loaders with (dataSource, fileDef).
type DataSourceConstructor = new (params: DataSourceParams) => DataSource;
type DataLoaderConstructor = new (dataSource: DataSource, fileDef: FileDef) => DataLoader;
/**
 * Return the bottom coordinate of the layout.
 * https://github.com/STRML/react-grid-layout/blob/20dac73f91274526034c00968b5bedb9c2ed36b9/lib/utils.js#L82
 * @param  layout react-grid-layout layout array.
 * @returns Bottom coordinate.
 */
function getNumRows(layout: { y: number; h?: number }[]): number {
  let max = 0;
  let bottomY;
  // eslint-disable-next-line no-plusplus
  for (let i = 0, len = layout.length; i < len; i++) {
    bottomY = layout[i].y + (layout[i].h ?? 0);
    if (bottomY > max) max = bottomY;
  }
  return max;
}

/**
 * Compute the row height based on the container height, number of rows,
 * and margin/padding. Basically the reverse of the react-grid-layout's
 * `.containerHeight()` function.
 * https://github.com/STRML/react-grid-layout/blob/83251e5e682abfa3252ff89d4bacf47fdc1f4270/lib/ReactGridLayout.jsx#L223
 * @param containerHeight The height of the .vitessce-container element.
 * @param numRows The number of rows in the layout.
 * @param margin The margin value that will be passed to VitessceGrid.
 * @param padding The padding value that will be passed to VitessceGrid.
 * @returns The new row height value.
 */
function getRowHeight(
  containerHeight: number, numRows: number, margin: number, padding: number,
): number {
  const effectiveContainerHeight = containerHeight - 2 * padding - (numRows - 1) * margin;
  return effectiveContainerHeight / numRows;
}

export function useRowHeight(
  config: Pick<ViewConfig, 'layout'>,
  initialRowHeight: number | undefined,
  height: number | undefined,
  margin: number,
  padding: number,
): [number | undefined, RefObject<HTMLDivElement | null>] {
  const [containerHeight, setContainerHeight] = useState(height);
  const [rowHeight, setRowHeight] = useState(initialRowHeight);
  const containerRef = useRef<HTMLDivElement>(null);

  // Detect when the `config` or `containerHeight` variables
  // have changed, and update `rowHeight` in response.
  useEffect(() => {
    // The container has not been measured yet.
    if (containerHeight === undefined) return;
    const numRows = getNumRows(config.layout);
    const newRowHeight = getRowHeight(containerHeight, numRows, margin, padding);
    setRowHeight(newRowHeight);
  }, [containerHeight, config, margin, padding]);

  // Update the `containerHeight` state when the `height` prop has changed.
  useEffect(() => {
    if (height !== null && height !== undefined) {
      setContainerHeight(height);
    }
  }, [height]);

  // If no height prop has been provided, set the `containerHeight`
  // using height of the `.vitessce-container` element.
  // Check the container element height whenever the window has been
  // resized, as it may change if `.vitessce-container` should be
  // sized relative to its parent (and by extension, potentially the window).
  useEffect(() => {
    if (height !== null && height !== undefined) {
      // eslint will complain if the return value is inconsistent,
      // so return a no-op function.
      return () => undefined;
    }
    function onWindowResize() {
      if (!containerRef.current) return;
      const containerRect = containerRef.current.getBoundingClientRect();
      setContainerHeight(containerRect.height);
    }
    window.addEventListener('resize', onWindowResize);
    onWindowResize();
    return () => {
      window.removeEventListener('resize', onWindowResize);
    };
  }, [containerRef, height]);

  return [rowHeight, containerRef];
}

function withDefaults(
  coordinationValues: Record<string, unknown>,
  dataType: string,
  fileType: string,
  datasetUid: string,
  defaultCoordinationValues: Record<string, unknown>,
) {
  const defaultKeys = DATA_TYPE_COORDINATION_VALUE_USAGE[dataType]
    .filter(k => (
      Object.keys(defaultCoordinationValues).includes(k)
      // && defaultCoordinationValues[k]
      && !Object.keys(coordinationValues).includes(k)
    ));
  const defaultValues = pick(defaultCoordinationValues, defaultKeys);
  const coordinationValuesWithDefaults = {
    ...defaultValues,
    // The user-provided values should take precedence.
    ...coordinationValues,
  };
  if (!isEqual(coordinationValues, coordinationValuesWithDefaults)) {
    // eslint-disable-next-line max-len
    log.warn(`Using coordination value defaults for file type ${fileType} in dataset ${datasetUid}\nBefore: ${JSON.stringify(coordinationValues)}\nAfter: ${JSON.stringify(coordinationValuesWithDefaults)}`);
  }
  return coordinationValuesWithDefaults;
}

/**
 * Create a mapping from dataset ID to loader objects by data type.
 * @param datasets The datasets array from the view config.
 * @param configDescription The top-level description in the
 * view config.
 * @param stores Optional mapping from URLs to Zarrita stores.
 * @param queryClient A react-query QueryClient instance.
 * @returns Mapping from dataset ID to data type to loader
 * instance.
 */
export function createLoaders(
  datasets: ViewConfigDataset[],
  configDescription: string | undefined,
  fileTypes: PluginFileType[],
  coordinationTypes: PluginCoordinationType[],
  stores: Stores | null | undefined,
  queryClient: QueryClientLike,
): Loaders {
  const result: Loaders = {};
  const dataSources = new InternMap<[string, number], DataSource>([], JSON.stringify);
  const defaultCoordinationValues = Object.fromEntries(
    coordinationTypes.map(ct => ([ct.name, ct.defaultValue])),
  );
  // Create an array of unique data source classes.
  // This is used to get a unique index for each data source class,
  // which is used below to construct `dataSourceKey`s.
  const dataSourceClasses = Array.from(new Set(fileTypes.map(ft => ft.dataSourceClass)));
  datasets.forEach((dataset) => {
    const datasetLoaders: DatasetLoaders = {
      name: dataset.name,
      description: dataset.description || configDescription,
      loaders: {},
    };
    dataset.files.forEach((file) => {
      const {
        url,
        options,
        requestInit,
        fileType,
        coordinationValues = {},
      } = file;
      const dataType = getDataTypeFromFileType(fileType, fileTypes);
      const [SourceClass, LoaderClass] = getSourceAndLoaderFromFileType(fileType, fileTypes);
      if (!dataType || !SourceClass || !LoaderClass) {
        throw new Error(`The file type ${fileType} is not registered as a plugin file type.`);
      }
      const DataSourceClass = SourceClass as DataSourceConstructor;
      const DataLoaderClass = LoaderClass as DataLoaderConstructor;
      const coordinationValuesWithDefaults = withDefaults(
        coordinationValues,
        dataType,
        fileType,
        dataset.uid,
        defaultCoordinationValues,
      );
      // Create _one_ DataSourceClass instance per (URL, DataSource class name) pair.
      // Derived loaders share this object.
      const fileId = url || JSON.stringify(options);
      const refSpecUrl = isPlainObject(options) && typeof options.refSpecUrl === 'string'
        ? options.refSpecUrl
        : undefined;
      // The DataSourceClass class name might be minified, so
      // DataSourceClass.prototype.constructor.name
      // will not work, as it can result in conflicting strings.
      const dataSourceIndex = dataSourceClasses.indexOf(SourceClass);
      const dataSourceKey: [string, number] = [fileId, dataSourceIndex];
      let dataSource = dataSources.get(dataSourceKey);
      if (!dataSource) {
        dataSource = new DataSourceClass({
          url,
          fileType,
          // The view config schema only checks that the requestInit values are strings.
          requestInit: requestInit as RequestInit | undefined,
          refSpecUrl,
          // Optionally, pass a Zarrita store to the data source,
          // if one was mapped to this URL.
          store: url ? stores?.[url] : undefined,
          queryClient,
        });
        dataSources.set(dataSourceKey, dataSource);
      }
      const loader = new DataLoaderClass(dataSource, file);
      const dataTypeLoaders = datasetLoaders.loaders[dataType];
      if (dataTypeLoaders) {
        dataTypeLoaders.set(coordinationValuesWithDefaults, loader);
      } else {
        datasetLoaders.loaders[dataType] = new InternMap([
          [coordinationValuesWithDefaults, loader],
        ], JSON.stringify);
      }
    });
    result[dataset.uid] = datasetLoaders;
  });
  return result;
}
