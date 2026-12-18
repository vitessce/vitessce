import type { FileDef } from '@vitessce/plugins';
import type {
  CoordinationScopes,
  CoordinationScopesBy,
  CoordinationSpace,
} from '@vitessce/types';

/** A view definition, as in a view config's layout[]. */
export type ViewConfigView = {
  /** Assigned during initialization when the view config omits it. */
  uid?: string;
  component: string;
  coordinationScopes?: CoordinationScopes;
  coordinationScopesBy?: CoordinationScopesBy;
  coordinationValues?: Record<string, unknown>;
  props?: Record<string, unknown>;
  x: number;
  y: number;
  w?: number;
  h?: number;
};

/** A dataset definition, as in a view config's datasets[]. */
export type ViewConfigDataset = {
  uid: string;
  name?: string;
  description?: string;
  files: FileDef[];
};

/** A view config, after upgrading to the latest schema version. */
export type ViewConfig = {
  version: string;
  name?: string;
  description?: string;
  uid?: string;
  datasets: ViewConfigDataset[];
  coordinationSpace?: CoordinationSpace;
  layout: ViewConfigView[];
  initStrategy?: string;
};
