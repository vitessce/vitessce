// vite-plugin-svgr turns each imported SVG file into a React component.
declare module '*.svg' {
  import type { ComponentType, SVGProps } from 'react';

  export const ReactComponent: ComponentType<SVGProps<SVGSVGElement>>;
}
