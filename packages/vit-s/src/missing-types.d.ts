// Declarations for the parts of untyped dependencies that this package uses.

declare module 'internmap' {
  // A Map whose keys are compared by the value that `key` returns for them.
  export class InternMap<K, V> extends Map<K, V> {
    constructor(entries?: Iterable<readonly [K, V]> | null, key?: (key: K) => unknown);
  }
}

declare module 'react-grid-layout-with-lodash' {
  import type { Component, ComponentType, ReactNode } from 'react';

  export type Layout = { i: string; x: number; y: number; w: number; h: number };

  // Keys are breakpoint names.
  export type Layouts = Record<string, Layout[]>;

  type ItemCallback = (
    layout: Layout[], oldItem: Layout, newItem: Layout, placeholder: Layout,
    event: MouseEvent, element: HTMLElement,
  ) => void;

  export type ResponsiveProps = {
    className?: string;
    cols: Record<string, number>;
    layouts: Layouts;
    breakpoints: Record<string, number | string>;
    rowHeight: number;
    containerPadding?: [number, number];
    margin?: [number, number];
    draggableHandle?: string;
    isBounded?: boolean;
    onLayoutChange?: (currentLayout: Layout[], allLayouts: Layouts) => void;
    onResizeStart?: ItemCallback;
    onResize?: ItemCallback;
    onResizeStop?: ItemCallback;
    onDragStart?: ItemCallback;
    children?: ReactNode;
  };

  export const Responsive: ComponentType<ResponsiveProps>;

  /** Wraps a grid layout component, which it re-measures on window resize. */
  export function WidthProvider<P>(
    component: ComponentType<P>,
  ): new (props: P) => Component<P> & { onWindowResize(): void };
}

// The package has types, but its package.json exports do not include them.
declare module '@placemarkio/flat-drop-files' {
  export function getFilesFromDataTransferItems(
    dataTransferItems: DataTransferItemList,
  ): Promise<(File & { path: string })[]>;
}
