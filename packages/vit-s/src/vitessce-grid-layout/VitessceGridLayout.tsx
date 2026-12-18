import React, { useState, useMemo, useCallback } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Responsive, WidthProvider } from 'react-grid-layout-with-lodash';
import type { Layout, Layouts, ResponsiveProps } from 'react-grid-layout-with-lodash';
import { ErrorBoundary } from 'react-error-boundary';
import type {
  PluginCoordinationType,
  PluginFileType,
  PluginHelpViewType,
  PluginViewType,
} from '@vitessce/plugins';
import type { CoordinationScopes, CoordinationScopesBy } from '@vitessce/types';
import type { Theme } from '@vitessce/utils';
import { getChangedPositions, getMaxRows, resolveLayout } from './layout-utils.js';
import { PageModeViewContext } from '../contexts.js';
import { FallbackForView } from '../FallbackForView.js';
import type { Stores } from '../vitessce-grid-utils.js';

const ResponsiveGridLayout = WidthProvider<ResponsiveProps & { height?: number }>(Responsive);

class ResponsiveHeightGridLayout extends ResponsiveGridLayout {
  componentDidUpdate(prevProps: ResponsiveProps & { height?: number }) {
    if (this.props.height !== prevProps.height) {
      this.onWindowResize();
    }
  }
}

/** The props that the grid passes to each view component. */
export type ViewProps = {
  uuid: string | undefined;
  coordinationScopes: CoordinationScopes;
  coordinationScopesBy: CoordinationScopesBy;
  theme: Theme;
  removeGridComponent: (() => void) | null;
  viewTypes: PluginViewType[] | undefined;
  fileTypes: PluginFileType[] | undefined;
  coordinationTypes: PluginCoordinationType[] | undefined;
  stores: Stores | null | undefined;
  areAnnotationsEditable: boolean | undefined;
  helpViewTypes: PluginHelpViewType[] | undefined;
};

/** The view-level props from the view config, plus the props from the grid. */
type GridViewProps = Record<string, unknown> & ViewProps;

type VitessceGridLayoutProps = {
  layout: Parameters<typeof resolveLayout>[0];
  viewTypes?: PluginViewType[];
  coordinationTypes?: PluginCoordinationType[];
  fileTypes?: PluginFileType[];
  stores?: Stores | null;
  padding?: number;
  margin?: number;
  draggableHandle: string;
  onResize?: () => void;
  onResizeStop?: () => void;
  rowHeight?: number;
  theme: Theme;
  height?: number;
  onRemoveComponent?: (uid: string) => void;
  onLayoutChange?: (newComponentProps: ReturnType<typeof getChangedPositions>) => void;
  isBounded?: boolean;
  areAnnotationsEditable?: boolean;
  pageMode?: boolean;
  children?: ReactNode;
  helpViewTypes?: PluginHelpViewType[];
};

export function VitessceGridLayout(props: VitessceGridLayoutProps) {
  const {
    layout,
    viewTypes, coordinationTypes, fileTypes, stores,
    padding = 10, margin: marginProp = 10, draggableHandle: draggableHandleClass,
    onResize, onResizeStop, rowHeight, theme, height,
    onRemoveComponent, onLayoutChange: onLayoutChangeProp,
    isBounded, areAnnotationsEditable,
    pageMode, children,
    helpViewTypes,
  } = props;

  const getComponent = useCallback((viewType: string): ComponentType<GridViewProps> => {
    if (Array.isArray(viewTypes)) {
      const matchingViewType = viewTypes.find(v => v.name === viewType);
      if (matchingViewType) {
        // View type components receive the props of the view and the grid.
        return matchingViewType.component as ComponentType<GridViewProps>;
      }
    }
    return () => null;
  }, [viewTypes]);

  const draggableHandle = `.${draggableHandleClass}`;

  // If layout changes, update grid components.
  const {
    cols: gridCols, layouts: gridLayouts, breakpoints: gridBreakpoints, components: gridComponents,
  } = useMemo(() => resolveLayout(layout), [layout]);

  const containerPadding = useMemo((): [number, number] => ([padding, padding]), [padding]);
  const margin = useMemo((): [number, number] => ([marginProp, marginProp]), [marginProp]);

  const maxRows = getMaxRows(gridLayouts);

  // Inline CSS is generally avoided, but this saves the end-user a little work,
  // and prevents class names from getting out of sync.
  const style = (
    <style>
      {`
        ${draggableHandle} {
          cursor: grab;
        }
        ${draggableHandle}:active {
          cursor: grabbing;
        }
     `}
    </style>
  );

  // A bit of hacky feeling stuff to prevent users from stacking elements and forcing the
  // grid boundary to change even when isBounded is set to true. It seems like react-grid-layout
  // should support this through isBounded and maxRows, but neither of these actually works for the
  // edge case where a user drags one element above another and forces the first element downwards.
  //
  // Additionally, react-grid-layout doesn't revert if you don't save a new/changed layouts. If you
  // wish to do this, first you have to save the new layouts and render the grid with it, and then
  // you can revert to the original layouts. Thus, we need one state for a temporary grid layout,
  // which gets called on every onLayoutChange. If the grid height is still valid, we then call
  // onValidLayoutChange, otherwise we clear the temporary layouts to revert to the layouts
  // from the parent.
  //
  // See the following GitHub issue for more information.
  // https://github.com/react-grid-layout/react-grid-layout/issues/1104#issuecomment-827785217
  const [tempGridLayouts, setTempGridLayouts] = useState<Layouts | null>(null);

  const onValidLayoutChange = useCallback((newLayout: Layout[]) => {
    if (newLayout.length === Object.entries(gridComponents).length) {
      const newComponentProps = getChangedPositions(newLayout, gridComponents);
      if (Object.keys(newComponentProps).length > 0) {
        onLayoutChangeProp?.(newComponentProps);
      }
    }
  }, [gridComponents, onLayoutChangeProp]);

  const onLayoutChange = useCallback((newLayout: Layout[], allLayouts: Layouts) => {
    // We first need to set the new layout to the potentially-invalid allLayouts
    // (see comments above about react-grid-layout limitations).
    setTempGridLayouts(allLayouts);
    // Then we wait 50ms and validate/set the new layout.
    setTimeout(() => {
      if (!isBounded || getMaxRows({ ID: newLayout }) <= maxRows) {
        // Good, new layout was valid with respect to isBounded, so set in parent.
        onValidLayoutChange(newLayout);
      }
      // Otherwise, the new layout was not valid with respect to isBounded,
      // so it is not set in the parent, and resetting the temporary layouts
      // reverts the grid to the last valid layouts.
      setTempGridLayouts(null);
    }, 50);
  }, [isBounded, maxRows, onValidLayoutChange]);

  const [layoutChildren, pageModeViews] = useMemo(() => {
    const gridComponentsValues = Object.values(gridComponents);

    const contextValue = Object.fromEntries(gridComponentsValues.map((v) => {
      const Component = getComponent(v.component);
      return [v.uid, () => (
        <div key={v.uid} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <ErrorBoundary FallbackComponent={FallbackForView}>
            <Component
              {... v.props}
              uuid={v.uid}
              coordinationScopes={v.coordinationScopes}
              coordinationScopesBy={v.coordinationScopesBy}
              theme={theme}
              removeGridComponent={null}
              // Props used by LinkControllerSubscriber:
              viewTypes={viewTypes}
              fileTypes={fileTypes}
              coordinationTypes={coordinationTypes}
              stores={stores}
              areAnnotationsEditable={areAnnotationsEditable}
              helpViewTypes={helpViewTypes}
            />
          </ErrorBoundary>
        </div>
      )];
    }));

    // Not pageMode, so no children to render.
    // We render the grid components based on the layout information.
    return [gridComponentsValues.map((v) => {
      const Component = getComponent(v.component);
      const removeGridComponent = () => {
        if (v.uid) {
          onRemoveComponent?.(v.uid);
        }
      };
      return (
        <div key={v.uid}>
          <ErrorBoundary FallbackComponent={FallbackForView}>
            <Component
              {...v.props}
              uuid={v.uid}
              coordinationScopes={v.coordinationScopes}
              coordinationScopesBy={v.coordinationScopesBy}
              theme={theme}
              removeGridComponent={removeGridComponent}
              // Props used by LinkControllerSubscriber:
              viewTypes={viewTypes}
              fileTypes={fileTypes}
              coordinationTypes={coordinationTypes}
              stores={stores}
              areAnnotationsEditable={areAnnotationsEditable}
              helpViewTypes={helpViewTypes}
            />
          </ErrorBoundary>
        </div>
      );
    }), contextValue];
  }, [gridComponents, getComponent, onRemoveComponent, theme,
    areAnnotationsEditable, helpViewTypes,
  ]);

  return (pageMode
    ? (
      <PageModeViewContext.Provider value={pageModeViews}>
        {children}
      </PageModeViewContext.Provider>
    ) : ((gridLayouts && gridComponents && gridBreakpoints && gridCols) && (
      <>
        {style}
        <ResponsiveHeightGridLayout
          className="layout"
          cols={gridCols}
          layouts={tempGridLayouts || gridLayouts}
          breakpoints={gridBreakpoints}
          height={height}
          rowHeight={
            rowHeight
            || (
              (window.innerHeight - 2 * padding - (maxRows - 1) * marginProp)
              / maxRows
            )}
          containerPadding={containerPadding}
          margin={margin}
          draggableHandle={draggableHandle}
          onLayoutChange={onLayoutChange}
          isBounded={isBounded}
          onResize={onResize}
          onResizeStop={onResizeStop}
        >
          {layoutChildren}
        </ResponsiveHeightGridLayout>
      </>
    )));
}
