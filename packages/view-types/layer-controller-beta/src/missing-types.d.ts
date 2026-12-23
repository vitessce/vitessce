// Declarations for the parts of untyped dependencies that this package uses.

declare module 'react-color-with-lodash' {
  import type { ComponentType } from 'react';

  export type ColorResult = { rgb: { r: number; g: number; b: number; a?: number } };

  export const TwitterPicker: ComponentType<{
    className?: string;
    disableAlpha?: boolean;
    width?: number | string;
    triangle?: 'hide' | 'top-left' | 'top-right';
    colors?: string[];
    color?: string;
    onChangeComplete?: (color: ColorResult) => void;
  }>;
}
