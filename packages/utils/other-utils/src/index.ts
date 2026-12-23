// eslint-disable-next-line react-refresh/only-export-components
export {
  commaNumber,
  capitalize,
  pluralize,
  cleanFeatureId,
  getLongestString,
  getNextScope,
  getNextScopeNumeric,
  createPrefixedGetNextScopeNumeric,
  getInitialCoordinationScopePrefix,
  getInitialCoordinationScopeName,
  unnestMap,
  MISSING_VALUE_PLACEHOLDER,
  headersToRecord,
} from './root.js';
// eslint-disable-next-line react-refresh/only-export-components
export {
  DEFAULT_DARK_COLOR,
  DEFAULT_LIGHT_COLOR,
  getDefaultColor,
  getDefaultForegroundColor,
  PALETTE,
  VIEWER_PALETTE,
  PATHOLOGY_PALETTE,
  LARGE_PATHOLOGY_PALETTE,
  COLORMAP_OPTIONS,
  createDefaultUpdateStatus,
  createDefaultUpdateCellsSelection,
  createDefaultUpdateCellsHover,
  createDefaultUpdateGenesHover,
  createDefaultUpdateTracksHover,
  createDefaultUpdateViewInfo,
  createDefaultClearPleaseWait,
  copyUint8Array,
  asEsModule,
  formatBytes,
} from './components.js';
export type { Theme } from './components.js';
export {
  getValueTransformFunction,
  VALUE_TRANSFORM_OPTIONS,
} from './gating.js';
export { default as Pool } from './Pool.js';
export {
  DEFAULT_MAX_ALLOCATION_BYTES,
  getJsHeapSizeLimit,
  getAllocationBudgetBytes,
  exceedsAllocationBudget,
} from './memory.js';
export {
  aggregateFeatureArrays,
  normalizeAggregatedFeatureArray,
  filterValidExpressionArrays,
  resolveFeatureAggregationStrategy,
  RESERVED_FEATURE_AGGREGATION_STRATEGIES,
} from './expr.js';
export type { FeatureArray } from './expr.js';
export {
  getAnnotationFrameCoordinationValues,
  isAnnotationFrameViewStateChange,
} from './annotation.js';
export type { AnnotationStory, AnnotationTransitionViewState } from './annotation.js';
export { UNIT_TO_METERS } from './units.js';
