// Declarations for the parts of untyped dependencies that this package uses.

declare module 'internmap' {
  // A Map whose keys are compared by the value that `key` returns for them.
  export class InternMap<K, V> extends Map<K, V> {
    constructor(entries?: Iterable<readonly [K, V]> | null, key?: (key: K) => unknown);
  }
}

declare module 'vega-scale' {
  // The band scale is a d3 band scale that also accepts non-primitive domain values.
  import type { ScaleBand } from 'd3-scale';

  export function scale(type: 'band'): <Domain extends { toString(): string }>() => ScaleBand<Domain>;
}
