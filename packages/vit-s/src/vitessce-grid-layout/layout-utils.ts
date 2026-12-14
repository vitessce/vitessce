import { isEqual, range } from 'lodash-es';
import type { CoordinationScopes, CoordinationScopesBy } from '@vitessce/types';
import type { ViewConfigView } from '../view-config-types.js';

/** A view position in grid columns, which makeGridLayout converts to grid units. */
type ColumnPosition = { x: number; y: number; w?: number; h?: number };

/** A react-grid-layout item. */
export type GridItem = { i: string; x: number; y: number; w: number; h: number };

/** A layout whose column widths depend on the width of the grid. */
type ResponsiveLayout = {
  // Keys are grid widths and values are the x positions of the column boundaries.
  columns: Record<string, number[]>;
  components: ViewConfigView[];
};

/** A view definition, with its position in the view config. */
export type GridComponent = ColumnPosition & {
  uid: string | undefined;
  component: string;
  props: Record<string, unknown>;
  coordinationScopes: CoordinationScopes;
  coordinationScopesBy: CoordinationScopesBy;
};

function sum(a: number[]) {
  return a.reduce((x, y) => x + y, 0);
}

export function makeGridLayout(
  colXs: number[], colLayout: Record<string, ColumnPosition>,
): GridItem[] {
  const colWs: number[] = [];
  for (let i = 0; i < colXs.length; i++) { // eslint-disable-line no-plusplus
    colWs.push(colXs[i + 1] - colXs[i]);
  }
  return Object.entries(colLayout).map(([id, spec]) => ({
    i: id,
    y: spec.y,
    h: spec.h || 1,
    x: colXs[spec.x],
    w: sum(colWs.slice(spec.x, spec.x + (spec.w || 1))),
  }));
}

export function getMaxRows(layouts: Record<string, GridItem[]> | GridItem[][]) {
  return Math.max(
    ...Object.values(layouts).map(
      layout => Math.max(
        ...layout.map(xywh => xywh.y + xywh.h),
      ),
    ),
  );
}

export function resolveLayout(layout: ViewConfigView[] | ResponsiveLayout) {
  const cols: Record<string, number> = {};
  const layouts: Record<string, GridItem[]> = {};
  const breakpoints: Record<string, number | string> = {};
  const components: Record<string, GridComponent> = {};
  const positions: Record<string, ColumnPosition & { id: string | undefined }> = {};

  (('components' in layout) ? layout.components : layout).forEach(
    (def) => {
      const id = String(def.uid);
      components[id] = {
        uid: def.uid,
        x: def.x,
        y: def.y,
        w: def.w,
        h: def.h,
        component: def.component,
        props: def.props || {},
        coordinationScopes: def.coordinationScopes || {},
        coordinationScopesBy: def.coordinationScopesBy || {},
      };
      positions[id] = {
        id: def.uid, x: def.x, y: def.y, w: def.w, h: def.h,
      };
    },
  );

  if ('components' in layout) {
    Object.entries(layout.columns).forEach(
      ([width, columnXs]) => {
        cols[width] = columnXs[columnXs.length - 1];
        layouts[width] = makeGridLayout(columnXs, positions);
        breakpoints[width] = width;
      },
    );
  } else {
    // static layout
    const id = 'ID';
    const columnCount = 12;
    cols[id] = columnCount;
    layouts[id] = makeGridLayout(range(columnCount + 1), positions);
    breakpoints[id] = 1000;
    // Default has different numbers of columns at different widths,
    // so we do need to override that to ensure the same number of columns,
    // regardless of window width.
  }
  return {
    cols, layouts, breakpoints, components,
  };
}

/**
 * The positions of the views which a react-grid-layout layout has changed.
 * @param newLayout The new grid layout.
 * @param components The grid components, from resolveLayout.
 * @returns Keys are view uids and values are the new positions.
 */
export function getChangedPositions(
  newLayout: GridItem[], components: Record<string, GridComponent>,
): Record<string, ColumnPosition> {
  const newComponentProps: Record<string, ColumnPosition> = {};
  newLayout.forEach((nextC) => {
    const id = nextC.i;
    const prevC = components[id];
    if (prevC) {
      const nextProps = {
        x: nextC.x, y: nextC.y, w: nextC.w, h: nextC.h,
      };
      const prevProps = {
        x: prevC.x, y: prevC.y, w: prevC.w, h: prevC.h,
      };
      if (!isEqual(nextProps, prevProps)) {
        newComponentProps[id] = nextProps;
      }
    }
  });
  return newComponentProps;
}
