// Declarations for the parts of untyped dependencies that this package uses.

declare module 'concaveman' {
  export default function concaveman(
    points: number[][], concavity?: number, lengthThreshold?: number,
  ): number[][];
}

declare module 'internmap' {
  // A Map whose keys are compared by the value that `key` returns for them.
  export class InternMap<K, V> extends Map<K, V> {
    constructor(entries?: Iterable<readonly [K, V]> | null, key?: (key: K) => unknown);
  }
}

declare module 'tinycolor2' {
  type Rgb = { r: number; g: number; b: number; a?: number };
  type TinyColor = {
    toHexString(): string;
    toRgb(): Required<Rgb>;
  };
  export default function tinycolor(color: string | Rgb): TinyColor;
}
