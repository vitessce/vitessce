import React from 'react';
import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { renderHook, render, act } from '@testing-library/react';
import {
  useExpressionValueGetter, useGridItemSize, useDeckCanvasSize, useUint8FeatureSelection,
} from './hooks.js';
import { useGridResize } from './state/hooks.js';

describe('useUint8FeatureSelection', () => {
  it('normalizes each feature and counts its missing values', () => {
    const { result } = renderHook(() => useUint8FeatureSelection([
      [0, 5, NaN, 10],
    ]));
    expect(result.current.extents).toEqual([[0, 10]]);
    expect(Array.from(result.current.normData?.[0] ?? [])).toEqual([0, 127, 0, 255]);
    expect(result.current.missing).toEqual([0.25]);
  });

  it('returns no data while any feature has no values', () => {
    const { result } = renderHook(() => useUint8FeatureSelection([
      new Float32Array([1, 2]), null,
    ]));
    expect(result.current).toEqual({ normData: null, extents: null, missing: null });
  });
});

describe('useExpressionValueGetter', () => {
  const expressionData = [new Uint8Array([10, 20, 30])];

  it('reads by position when the instance and matrix indices are the same array', () => {
    const obsIndex = ['a', 'b', 'c'];
    const { result } = renderHook(() => useExpressionValueGetter({
      instanceObsIndex: obsIndex, matrixObsIndex: obsIndex, expressionData,
    }));
    expect(result.current(null, { index: 0 })).toEqual(10);
    expect(result.current(null, { index: 2 })).toEqual(30);
  });

  it('maps through observation IDs when the indices differ', () => {
    const { result } = renderHook(() => useExpressionValueGetter({
      instanceObsIndex: ['c', 'unknown', 'a'],
      matrixObsIndex: ['a', 'b', 'c'],
      expressionData,
    }));
    expect(result.current(null, { index: 0 })).toEqual(30);
    // An observation absent from the matrix reads as undefined, as before.
    expect(result.current(null, { index: 1 })).toEqual(undefined);
    expect(result.current(null, { index: 2 })).toEqual(10);
  });

  it('returns 0 without indices or without data', () => {
    const { result: noIndices } = renderHook(() => useExpressionValueGetter({
      instanceObsIndex: null, matrixObsIndex: ['a'], expressionData,
    }));
    expect(noIndices.current(null, { index: 0 })).toEqual(0);
    const { result: noData } = renderHook(() => useExpressionValueGetter({
      instanceObsIndex: ['a'], matrixObsIndex: ['a'], expressionData: null,
    }));
    expect(noData.current(null, { index: 0 })).toEqual(0);
  });
});

type Size = { width: number; height: number };

function toDomRect({ width, height }: Size): DOMRect {
  const values = {
    x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height,
  };
  return { ...values, toJSON: () => values };
}

type FakeResizeObserver = ResizeObserver & {
  callback: ResizeObserverCallback;
  element: Element | null;
};

/**
 * Invoke the callback of a fake ResizeObserver,
 * as the browser does after the observed element resizes.
 */
function triggerResize(observer: FakeResizeObserver) {
  const { element } = observer;
  if (!element) {
    throw new Error('The ResizeObserver is not observing an element.');
  }
  const boxSizes: ResizeObserverSize[] = [];
  observer.callback([{
    target: element,
    contentRect: element.getBoundingClientRect(),
    borderBoxSize: boxSizes,
    contentBoxSize: boxSizes,
    devicePixelContentBoxSize: boxSizes,
  }], observer);
}

describe('useGridItemSize', () => {
  let observers: FakeResizeObserver[];
  let rect: Size;
  let originalResizeObserver: typeof ResizeObserver;

  function GridItem(props: {
    sizes: [number | undefined, number | undefined][];
    withContainer?: boolean;
  }) {
    const { sizes, withContainer = true } = props;
    const [width, height, containerRef] = useGridItemSize();
    sizes.push([width, height]);
    return withContainer ? <div ref={containerRef} /> : null;
  }

  beforeEach(() => {
    observers = [];
    rect = { width: 0, height: 0 };
    // eslint-disable-next-line no-undef
    originalResizeObserver = globalThis.ResizeObserver;
    // jsdom does not implement ResizeObserver.
    // eslint-disable-next-line no-undef
    globalThis.ResizeObserver = class implements FakeResizeObserver {
      element: Element | null;

      callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        this.element = null;
        observers.push(this);
      }

      observe(element: Element) {
        this.element = element;
        // The real ResizeObserver invokes its callback once upon observe().
        triggerResize(this);
      }

      unobserve() {
        this.element = null;
      }

      disconnect() {
        this.element = null;
      }
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => toDomRect(rect));
  });

  afterEach(() => {
    // eslint-disable-next-line no-undef
    globalThis.ResizeObserver = originalResizeObserver;
    vi.restoreAllMocks();
  });

  it('measures the container element on mount and on subsequent resizes', () => {
    rect = { width: 300, height: 200 };
    const sizes: [number | undefined, number | undefined][] = [];
    render(<GridItem sizes={sizes} />);
    expect(sizes.at(-1)).toEqual([300, 200]);

    // A later element resize is picked up without any window or grid event.
    rect = { width: 320, height: 180 };
    act(() => {
      triggerResize(observers[0]);
    });
    expect(sizes.at(-1)).toEqual([320, 180]);
  });

  it('stops re-rendering when the observed size is unchanged', () => {
    rect = { width: 300, height: 200 };
    const sizes: [number | undefined, number | undefined][] = [];
    render(<GridItem sizes={sizes} />);
    const renderCount = sizes.length;
    // Repeated callbacks reporting the same size must not keep re-rendering,
    // otherwise a ResizeObserver callback could feed back into itself.
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-loop-func
      act(() => {
        triggerResize(observers[0]);
      });
    }
    // React may still render once before bailing out on the unchanged state.
    expect(sizes.length).toBeLessThanOrEqual(renderCount + 1);
    expect(sizes.at(-1)).toEqual([300, 200]);
  });

  it('observes a container element which only mounts after the first render', () => {
    rect = { width: 300, height: 200 };
    const sizes: [number | undefined, number | undefined][] = [];
    const { rerender } = render(<GridItem sizes={sizes} withContainer={false} />);
    expect(sizes.at(-1)).toEqual([undefined, undefined]);

    rerender(<GridItem sizes={sizes} withContainer />);
    expect(sizes.at(-1)).toEqual([300, 200]);
  });

  it('does not notify sibling views when it mounts', () => {
    // Regression test: emitting a global grid-resize event on mount caused
    // every other view in the grid to re-render (and DeckGL views to re-measure)
    // whenever any view mounted.
    const resizeCounts: number[] = [];
    function Sibling() {
      resizeCounts.push(useGridResize());
      return null;
    }
    const { rerender } = render(<><Sibling /></>);
    rerender(<><Sibling /><GridItem sizes={[]} /></>);
    expect(new Set(resizeCounts).size).toEqual(1);
  });
});

describe('useDeckCanvasSize', () => {
  let observers: (ResizeObserver & { callback: ResizeObserverCallback; isConnected: boolean })[];
  let rect: Size;
  let originalResizeObserver: typeof ResizeObserver;

  beforeEach(() => {
    observers = [];
    rect = { width: 0, height: 0 };
    // eslint-disable-next-line no-undef
    originalResizeObserver = globalThis.ResizeObserver;
    // jsdom does not implement ResizeObserver.
    // eslint-disable-next-line no-undef
    globalThis.ResizeObserver = class {
      isConnected: boolean;

      callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        this.isConnected = false;
        observers.push(this);
      }

      observe() {
        this.isConnected = true;
      }

      unobserve() {
        this.isConnected = false;
      }

      disconnect() {
        this.isConnected = false;
      }
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => toDomRect(rect));
  });

  afterEach(() => {
    // eslint-disable-next-line no-undef
    globalThis.ResizeObserver = originalResizeObserver;
    vi.restoreAllMocks();
  });

  it('re-measures the canvas once deck.gl sizes it, and disconnects on unmount', () => {
    const canvas = document.createElement('canvas');
    // Before deck.gl creates its device, getCanvas() returns null,
    // and the canvas element passed by the React component has the default size.
    const deck = { getCanvas: () => null, props: { canvas } };
    rect = { width: 300, height: 150 };
    const sizes: [number | undefined, number | undefined][] = [];
    function DeckView() {
      const [width, height, deckRef] = useDeckCanvasSize();
      deckRef.current = { deck };
      sizes.push([width, height]);
      return null;
    }
    const { unmount } = render(<DeckView />);
    expect(sizes.at(-1)).toEqual([300, 150]);

    // deck.gl applies the canvas CSS size asynchronously.
    rect = { width: 800, height: 600 };
    const observer = observers[observers.length - 1];
    expect(observer.isConnected).toBe(true);
    act(() => {
      observer.callback([], observer);
    });
    expect(sizes.at(-1)).toEqual([800, 600]);

    unmount();
    expect(observers.every(o => !o.isConnected)).toBe(true);
  });
});
