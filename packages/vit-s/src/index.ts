export { VitS } from './VitS.js';
export type { VitSProps } from './VitS.js';
export type { ViewConfig, ViewConfigView, ViewConfigDataset } from './view-config-types.js';
export { VitSContainer } from './VitSContainer.js';
export { TitleInfo } from './TitleInfo.js';
export type { TitleInfoProps } from './TitleInfo.js';
export type { ViewProps } from './vitessce-grid-layout/VitessceGridLayout.js';
export { PopperMenu } from './shared-mui/components.js';
// For plugin view types:
export {
  useReady,
  useUrls,
  useVitessceContainer,
  useDeckCanvasSize,
  useUint8ObsFeatureMatrix,
  useUint8FeatureSelection,
  useExpressionValueGetter,
  useGetObsMembership,
  useGetObsInfo,
  useClosestVitessceContainerSize,
  useWindowDimensions,
  useGridItemSize,
  useExpandedFeatureLabelsMap,
  useColumnNameMapping,
} from './hooks.js';
export {
  useCoordinationScopes,
  useCoordinationScopesBy,
  useRawViewMapping,
  useViewMapping,
  useInitialCoordination,
  useCoordination,
  useComplexCoordination,
  useComplexCoordinationSecondary,
  useMultiCoordinationScopes,
  useMultiCoordinationScopesNonNull,
  useMultiCoordinationScopesSecondary,
  useMultiCoordinationScopesSecondaryNonNull,
  useMultiCoordinationValues,
  useMultiDatasetCoordination,
  useDatasetUids,
  useLoaders,
  useMergeCoordination,
  useAnnotationFrameCoordination,
  useMatchingLoader,
  useViewConfigStore,
  useViewConfigStoreApi,
  useViewConfig,
  useSetViewConfig,
  useComponentHover,
  useSetComponentHover,
  useComponentViewInfo,
  useSetComponentViewInfo,
  useWarning,
  useSetWarning,
  useAuxiliaryCoordination,
  useComponentLayout,
  useRemoveImageChannelInMetaCoordinationScopes,
  useAddImageChannelInMetaCoordinationScopes,
  getAnnotationFrameUpdate,
} from './state/hooks.js';
export type {
  ViewConfigStoreState,
  CoordinationValuesByScope,
  CoordinationSettersByScope,
} from './state/hooks.js';
export {
  useAnnotationEditingStore,
  useAnnotationEditingStoreApi,
  useAnnotationEditingStoreShallow,
  useAnnotationEditingForView,
  getViewCoordinationValuesForFrame,
} from './state/annotation-editing.js';
export type {
  AnnotationDrawing,
  SelectedAnnotationShape,
  AnnotationEditingState,
} from './state/annotation-editing.js';
export {
  useDescription,
  useImageData,
  useObsSetsData,
  useObsEmbeddingData,
  useFeatureSelection,
  useObsFeatureMatrixIndices,
  useSampleSetsData,
  useSampleEdgesData,
  useMultiObsLabels,
  useMultiObsSpots,
  useMultiObsPoints,
  useSpotMultiObsSets,
  useSpotMultiFeatureLabels,
  useMultiObsSegmentations,
  useMultiImages,

  useObsSpotsData,
  useObsPointsData,
  useObsLocationsData,
  useObsSegmentationsData,
  useNeighborhoodsData,
  useObsLabelsData,

  useObsFeatureMatrixData,
  useFeatureLabelsData,
  useGenomicProfilesData,

  useComparisonMetadata,
  useFeatureStatsData,
  useFeatureSetStatsData,
  useObsSetStatsData,
  useAnnotationStoryData,
} from './data-hooks.js';
export {
  usePointMultiObsLabels,
  usePointMultiObsFeatureMatrixIndices,
  useSpotMultiFeatureSelection,
  useSpotMultiObsFeatureMatrixIndices,
  useSegmentationMultiFeatureSelection,
  useSegmentationMultiObsFeatureMatrixIndices,
  useSegmentationMultiObsLocations,
  useSegmentationMultiObsSets,
  useSegmentationMultiObsColors,
} from './data-hooks-multilevel.js';
export type { MultiLevelHookResult } from './data-hooks-multilevel-utils.js';
export {
  useHasLoader,
} from './data-hook-utils.js';
export type {
  DataUrl,
  CoordinationSetters,
  DataHookResult,
  DataMultiHookResult,
} from './data-hook-utils.js';
export {
  aggregateExpressionForScope,
  useAggregatedNormalizedExpressionDataForLayers,
  useAggregatedNormalizedExpressionDataForChannels,
} from './expr-agg-hooks.js';
export {
  CellColorEncodingOption,
  OptionsContainer,
  OptionSelect,
  usePlotOptionsStyles,
} from './shared-plot-options/index.js';
export { logConfig } from './view-config-utils.js';
export { useAsyncFunction, usePageModeView } from './contexts.js';
export { createLoaders } from './vitessce-grid-utils.js';
export type { Loaders, DatasetLoaders } from './vitessce-grid-utils.js';
export { createOnDrop } from './on-drop.js';
export {
  useMemoCustomComparison,
  shallowDiff,
  shallowDiffByLayer,
  shallowDiffByLayerWithKeys,
  shallowDiffByChannel,
  shallowDiffByChannelWithKeys,
  shallowDiffByLayerCoordination,
  shallowDiffByLayerCoordinationWithKeys,
  shallowDiffByChannelCoordination,
  shallowDiffByChannelCoordinationWithKeys,
} from './use-memo-custom-comparison.js';
