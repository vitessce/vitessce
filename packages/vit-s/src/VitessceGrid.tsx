import React, {
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import type { QueryClient } from '@tanstack/react-query';
import type { Theme } from '@vitessce/utils';
import type {
  PluginCoordinationType,
  PluginFileType,
  PluginHelpViewType,
  PluginViewType,
} from '@vitessce/plugins';
import { VITESSCE_CONTAINER } from './classNames.js';
import { VitessceGridLayout } from './vitessce-grid-layout/index.js';
import { useRowHeight, createLoaders } from './vitessce-grid-utils.js';
import type { Stores } from './vitessce-grid-utils.js';
import type { ViewConfig } from './view-config-types.js';
import {
  useViewConfigStoreApi,
  useSetViewConfig,
  useSetLoaders,
  useEmitGridResize,
  useRemoveComponent,
  useChangeLayout,
  useLayout,
} from './state/hooks.js';
import {
  useClosestVitessceContainerSize,
} from './hooks.js';
import {
  useVitessceContainerStyles,
  GridLayoutGlobalStyles,
} from './shared-mui/container.js';
import { useTitleStyles } from './title-styles.js';
import { getAltText } from './generate-alt-text.js';

const padding = 10;
const margin = 5;

/**
 * The wrapper for the VitessceGrid and LoadingIndicator components.
 * @param props.rowHeight The height of each grid row. Optional.
 * @param props.config The view config.
 * @param props.theme The theme name.
 * @param props.height Total height for grid. Optional.
 * @param props.onWarn A callback for warning messages. Optional.
 */
export default function VitessceGrid(props: {
  configKey: string;
  rowHeight?: number;
  config: ViewConfig;
  theme: Theme;
  height?: number;
  isBounded?: boolean;
  viewTypes: PluginViewType[];
  fileTypes: PluginFileType[];
  coordinationTypes: PluginCoordinationType[];
  stores?: Stores | null;
  pageMode?: boolean;
  children?: ReactNode;
  queryClient: QueryClient;
  areAnnotationsEditable?: boolean;
  helpViewTypes?: PluginHelpViewType[];
}) {
  const {
    configKey,
    rowHeight: initialRowHeight,
    config,
    theme,
    height,
    isBounded,
    viewTypes,
    fileTypes,
    coordinationTypes,
    stores,
    pageMode,
    children,
    queryClient,
    areAnnotationsEditable,
    helpViewTypes,
  } = props;

  const [rowHeight, containerRef] = useRowHeight(config, initialRowHeight, height, margin, padding);
  const onResize = useEmitGridResize();

  const [componentWidth] = useClosestVitessceContainerSize(containerRef);

  const { classes } = useVitessceContainerStyles();
  const { classes: titleClasses } = useTitleStyles();

  const altText = useMemo(() => getAltText(config), [configKey]);

  // When the row height has changed, publish a GRID_RESIZE event.
  useEffect(() => {
    onResize();
  }, [rowHeight, onResize]);

  const viewConfigStoreApi = useViewConfigStoreApi();
  const setViewConfig = useSetViewConfig(viewConfigStoreApi);
  const setLoaders = useSetLoaders();
  const removeComponent = useRemoveComponent();
  const changeLayout = useChangeLayout();
  const layout = useLayout();

  const changeLayoutPostMount = useCallback((
    newComponentProps: Parameters<typeof changeLayout>[0],
  ) => {
    if (componentWidth !== undefined && componentWidth > 0) {
      changeLayout(newComponentProps);
    }
  }, [changeLayout, componentWidth]);

  // Update the view config and loaders in the global state.
  // This effect is needed for the controlled component case in which
  // the store has already been initialized with a view config,
  // and we want to replace it with a new view config.
  // VitS only renders the VitessceGrid for a valid view config.
  useEffect(() => {
    const newLoaders = createLoaders(
      config.datasets,
      config.description,
      fileTypes,
      coordinationTypes,
      stores,
      queryClient,
    );
    setViewConfig(config);
    setLoaders(newLoaders);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey]);

  return (
    <div
      ref={containerRef}
      className={clsx(VITESSCE_CONTAINER, classes.vitessceContainer)}
      role="group"
      aria-label={altText}
    >
      <GridLayoutGlobalStyles classes={classes} />
      {layout ? (
        <VitessceGridLayout
          pageMode={pageMode}
          layout={layout}
          height={height}
          rowHeight={rowHeight}
          theme={theme}
          viewTypes={viewTypes}
          fileTypes={fileTypes}
          coordinationTypes={coordinationTypes}
          stores={stores}
          draggableHandle={titleClasses.titleLeft}
          margin={margin}
          padding={padding}
          onRemoveComponent={removeComponent}
          onLayoutChange={changeLayoutPostMount}
          isBounded={isBounded}
          onResize={onResize}
          onResizeStop={onResize}
          areAnnotationsEditable={areAnnotationsEditable}
          helpViewTypes={helpViewTypes}
        >
          {children}
        </VitessceGridLayout>
      ) : null}
    </div>
  );
}
