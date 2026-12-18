/* eslint-disable no-nested-ternary */
/* eslint-disable max-len */
/* eslint-disable no-unused-vars */
import React, { useEffect, useMemo, useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  TitleInfo,
  useDeckCanvasSize,
  useReady,
  useUrls,
  useMultiObsSpots,
  useMultiObsPoints,
  useSpotMultiObsSets,
  useMultiObsSegmentations,
  useMultiImages,
  usePointMultiObsLabels,
  usePointMultiObsFeatureMatrixIndices,
  useSpotMultiFeatureSelection,
  useSpotMultiObsFeatureMatrixIndices,
  useSegmentationMultiFeatureSelection,
  useSegmentationMultiObsFeatureMatrixIndices,
  useSegmentationMultiObsLocations,
  useSegmentationMultiObsSets,
  useInitialCoordination,
  useCoordination,
  useLoaders,
  useMergeCoordination,
  useSetComponentHover,
  useSetComponentViewInfo,
  useComplexCoordination,
  useMultiCoordinationScopesNonNull,
  useMultiCoordinationScopesSecondaryNonNull,
  useComplexCoordinationSecondary,
  useCoordinationScopes,
  useCoordinationScopesBy,
  useSpotMultiFeatureLabels,
  useGridItemSize,
  useAuxiliaryCoordination,
  useAnnotationStoryData,
  useAnnotationFrameCoordination,
  useAnnotationEditingForView,
  useAggregatedNormalizedExpressionDataForLayers,
  useAggregatedNormalizedExpressionDataForChannels,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { log } from '@vitessce/globals';
import { COMPONENT_COORDINATION_TYPES, ViewType, CoordinationType, ViewHelpMapping } from '@vitessce/constants-internal';
import { commaNumber, pluralize, getAnnotationFrameCoordinationValues } from '@vitessce/utils';
import { useAnnotationFrameTransition } from '@vitessce/scatterplot';
import type { DeckRef, SpatialCameraSnapshot, ViewState } from '@vitessce/scatterplot';
import { setObsSelection } from '@vitessce/sets-utils';
import { MultiLegend, ChannelNamesLegend } from '@vitessce/legend';
import Spatial from './Spatial.js';
import SpatialTooltipSubscriber from './SpatialTooltipSubscriber.js';
import { getHoverData, getInitialSpatialTargets } from './utils.js';
import { SpatialThreeAdapter } from './SpatialThreeAdapter.js';
import type { SpatialThreeAdapterProps } from './SpatialThreeAdapter.js';
import { SpatialAcceleratedAdapter } from './SpatialAcceleratedAdapter.js';
import type { SpatialAcceleratedAdapterProps } from './SpatialAcceleratedAdapter.js';
import SpatialOptions from './SpatialOptions.js';
import {
  IMAGE_CHANNEL_PARAMETERS,
  IMAGE_LAYER_PARAMETERS,
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
  SPOT_LAYER_PARAMETERS,
} from './coordination-parameters.js';
import type {
  ByChannel, ByLayer, DelegateHover, ImageLayerData, MatrixIndicesData,
  ObsLabelsData, ObsLocationsData, ObsSetsData, PointsLayerData, SegmentationsLayerData,
  SpotsLayerData,
} from './types.js';

type VolumeZReduction = NonNullable<SpatialAcceleratedAdapterProps['volumeZReduction']>;
type VolumeLoadingUpdate = Parameters<
  NonNullable<SpatialAcceleratedAdapterProps['onVolumeLoadingUpdate']>
>[0];
type LayerAggregationInput = Parameters<typeof useAggregatedNormalizedExpressionDataForLayers>[0];
type ChannelAggregationInput = Parameters<
  typeof useAggregatedNormalizedExpressionDataForChannels
>[0];
type FeatureLabelsData = { featureLabelsMap?: Map<string, string> };

export type SpatialSubscriberProps = Omit<ViewProps, 'uuid'> & {
  uuid: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  observationsLabelOverride?: string;
  subobservationsLabelOverride?: string;
  disableTooltip?: boolean;
  title?: string;
  bitmaskValueIsIndex?: boolean;
  three?: boolean;
  accelerated?: boolean;
  volumeZReduction?: VolumeZReduction;
  volumeMaxConcurrentBrickRequests?: number;
  volumeProgressiveLoading?: boolean;
  helpText?: string;
};

// Reference: https://deck.gl/docs/api-reference/core/orbit-view#view-state
const DEFAULT_VIEW_STATE = {
  zoom: 0,
  target: [0, 0, 0],
  rotationX: 0,
  rotationOrbit: 0,
};
const SET_VIEW_STATE_NOOP = () => undefined;

/**
 * A subscriber component for the spatial plot.
 * @param props.theme The current theme name.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title The component title.
 */
export function SpatialSubscriber(props: SpatialSubscriberProps) {
  const {
    uuid,
    coordinationScopes: coordinationScopesRaw,
    coordinationScopesBy: coordinationScopesByRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    observationsLabelOverride,
    subobservationsLabelOverride: subobservationsLabel = 'molecule',
    theme,
    disableTooltip = false,
    title = 'Spatial',
    bitmaskValueIsIndex = false, // TODO: move to coordination type
    three: threeFor3d = false,
    accelerated: acceleratedFor3d = false,
    // Z reduction of coarse levels in the accelerated 3D view:
    // 'auto' | 'none' | 'sample' | 'mean' | 'max'. Read once when the volume loads.
    volumeZReduction = 'auto',
    // Maximum number of bricks the accelerated 3D view fetches at once: a positive
    // integer, or Infinity for no limit. Unset uses the default (6). Batches grow
    // with it (at least 40 bricks, at most a quarter of the brick cache).
    volumeMaxConcurrentBrickRequests = 6,
    // Opt in to the accelerated 3D view loading the missing coarser levels of a
    // region before the requested level, so that zooming in refines gradually.
    volumeProgressiveLoading = false,
    helpText = ViewHelpMapping.SPATIAL_BETA,
    // Passed down from the ancestor <Vitessce/> or <VitS/> component.
    areAnnotationsEditable,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const setComponentHover = useSetComponentHover();
  const setComponentViewInfo = useSetComponentViewInfo(uuid);
  const mergeCoordination = useMergeCoordination();

  // Acccount for possible meta-coordination.
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);
  const coordinationScopesBy = useCoordinationScopesBy(coordinationScopes, coordinationScopesByRaw);

  // Merge the coordination values that the current annotation frame defines for this view
  // into the coordination space, whenever the frame changes. The story itself is read-only.
  // This includes multi-level (e.g., per-layer/per-channel) coordination values.
  useAnnotationFrameCoordination(uuid, coordinationScopes);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    featureType,
    featureValueType,
    spatialZoom: zoom,
    spatialTargetX: targetX,
    spatialTargetY: targetY,
    spatialTargetZ: targetZ,
    spatialTargetT: targetT,
    spatialRenderingMode,
    spatialRotationX: rotationX,
    spatialRotationOrbit: rotationOrbit,
    spatialOrbitAxis: orbitAxis,
    spatialAxisFixed,
    spatialBackgroundTheme,
    spatialCameraSnapshot,

    // TODO: get obsSets per-layer or per-channel
    additionalObsSets,
    obsSetColor,
    obsColorEncoding,
    obsSetSelection,

    annotationStory,
    annotationShapes,
    annotationOverlayVisible,
    annotationSemanticZoom,
    annotationTransitionDuration,
    annotationEditable,
    annotationFrameIndex,
  }, {
    setSpatialZoom: setZoom,
    setSpatialTargetX: setTargetX,
    setSpatialTargetY: setTargetY,
    setSpatialTargetZ: setTargetZ,
    setSpatialRotationX: setRotationX,
    setSpatialRotationOrbit: setRotationOrbit,
    setSpatialOrbitAxis: setOrbitAxis,
    setSpatialAxisFixed,
    setSpatialBackgroundTheme,
    setSpatialCameraSnapshot,

    // TODO: get obsSets per-layer or per-channel
    setAdditionalObsSets,
    setObsSetColor,
    setObsColorEncoding,
    setObsSetSelection,

    setAnnotationStory,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.SPATIAL_BETA], coordinationScopes);

  // Props for drawing annotation shapes in this view (while authoring the story
  // via the annotation controller), and for highlighting the selected shape.
  const annotationEditingProps = useAnnotationEditingForView(
    uuid,
    Boolean(areAnnotationsEditable && annotationEditable && typeof annotationFrameIndex === 'number'),
  );

  const {
    spatialZoom: initialZoom,
    spatialTargetX: initialTargetX,
    spatialTargetY: initialTargetY,
    spatialTargetZ: initialTargetZ,
  } = useInitialCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.SPATIAL_BETA], coordinationScopes,
  );

  // A non-null camera snapshot in the coordination space indicates that
  // another 3D view (neuroglancer, accelerated spatialBeta) is publishing its camera state.
  const hasSpatialCameraSnapshot = Boolean(spatialCameraSnapshot) && spatialRenderingMode === '3D';
  const requestCameraReset = useCallback(() => {
    setSpatialCameraSnapshot(null);
  }, [setSpatialCameraSnapshot]);

  const observationsLabel = observationsLabelOverride || obsType;

  const [segmentationLayerScopes, segmentationChannelScopesByLayer] = useMultiCoordinationScopesSecondaryNonNull(
    CoordinationType.SEGMENTATION_CHANNEL,
    CoordinationType.SEGMENTATION_LAYER,
    coordinationScopes,
    coordinationScopesBy,
  );

  const [imageLayerScopes, imageChannelScopesByLayer] = useMultiCoordinationScopesSecondaryNonNull(
    CoordinationType.IMAGE_CHANNEL,
    CoordinationType.IMAGE_LAYER,
    coordinationScopes,
    coordinationScopesBy,
  );

  const spotLayerScopes = useMultiCoordinationScopesNonNull(
    CoordinationType.SPOT_LAYER,
    coordinationScopes,
  );

  const pointLayerScopes = useMultiCoordinationScopesNonNull(
    CoordinationType.POINT_LAYER,
    coordinationScopes,
  );

  // Object keys are coordination scope names for spatialSegmentationLayer.
  const segmentationLayerCoordination = useComplexCoordination(
    SEGMENTATION_LAYER_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
  );

  // Object keys are coordination scope names for spatialSegmentationChannel.
  const segmentationChannelCoordination = useComplexCoordinationSecondary(
    SEGMENTATION_CHANNEL_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );

  const imageLayerCoordination = useComplexCoordination(
    IMAGE_LAYER_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
  );

  // Object keys are coordination scope names for spatialImageChannel.
  const imageChannelCoordination = useComplexCoordinationSecondary(
    IMAGE_CHANNEL_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
    CoordinationType.IMAGE_CHANNEL,
  );

  // Spot layer
  const spotLayerCoordination = useComplexCoordination(
    SPOT_LAYER_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );

  // Point layer
  const pointLayerCoordination = useComplexCoordination(
    POINT_LAYER_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );

  // State for volume loading status (shared with LayerController via auxiliary coordination)
  const [volumeLoadingStatus, setVolumeLoadingStatus] = useState<VolumeLoadingUpdate | null>(null);

  // Set up auxiliary coordination to share volume loading status with LayerController
  // TODO: Use alternative approach https://github.com/vitessce/vitessce/issues/1233#issuecomment-3564729507
  const [
    {
      volumeLoadingProgress,
      tiledPointsLoadingProgress,
    },
    {
      setVolumeLoadingProgress,
      setTiledPointsLoadingProgress,
    },
  ] = useAuxiliaryCoordination(
    [
      'spatialAcceleratedVolumeLoadingProgress',
      'spatialTiledPointsLoadingProgress',
    ],
    coordinationScopes,
  );

  // Update auxiliary coordination when local state changes
  useEffect(() => {
    if (volumeLoadingStatus && volumeLoadingStatus.loadingProgress) {
      setVolumeLoadingProgress(volumeLoadingStatus);
    }
  }, [volumeLoadingStatus, setVolumeLoadingProgress]);

  // Callback to receive volume loading updates from VolumeView
  const handleVolumeLoadingUpdate = useCallback((status: VolumeLoadingUpdate) => {
    setVolumeLoadingStatus(status);
  }, []);

  /*
  const [
    {
      imageLayerCallbacks,
      segmentationLayerCallbacks,
    },
  ] = useAuxiliaryCoordination(
    COMPONENT_COORDINATION_TYPES.layerController,
    coordinationScopes,
  );
  */

  const is3dMode = spatialRenderingMode === '3D';
  const shouldUseThree = threeFor3d && is3dMode;
  // spatialAxisFixed is only read by the DeckGL renderer.
  const hasCameraAxisOption = !shouldUseThree;
  const hasVolumeLoadingOptions = threeFor3d && acceleratedFor3d;

  // Brick loading options of the accelerated 3D view. The props set the initial
  // values; the options menu changes them for this view (until the props change).
  const [maxConcurrentBrickRequests, setMaxConcurrentBrickRequests] = useState(
    volumeMaxConcurrentBrickRequests,
  );
  const [isProgressiveLoadingEnabled, setIsProgressiveLoadingEnabled] = useState(
    volumeProgressiveLoading,
  );
  useEffect(() => {
    setMaxConcurrentBrickRequests(volumeMaxConcurrentBrickRequests);
  }, [volumeMaxConcurrentBrickRequests]);
  useEffect(() => {
    setIsProgressiveLoadingEnabled(volumeProgressiveLoading);
  }, [volumeProgressiveLoading]);

  const [deckWidth, deckHeight, deckRef] = useDeckCanvasSize<DeckRef>();
  const [threeWidth, threeHeight, threeRef] = useGridItemSize();
  const width = threeFor3d && deckWidth === undefined
    ? threeWidth
    : deckWidth;
  const height = threeFor3d && deckHeight === undefined
    ? threeHeight
    : deckHeight;

  // Points data
  // The data hooks return unknown data. The casts below give the shapes that the loaders return.
  const [obsPointsDataRaw, obsPointsDataStatus, obsPointsUrls, obsPointsErrors] = useMultiObsPoints(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const obsPointsData = obsPointsDataRaw as ByLayer<PointsLayerData>;

  const [pointMultiObsLabelsDataRaw, pointMultiObsLabelsDataStatus, pointMultiObsLabelsErrors] = usePointMultiObsLabels(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const pointMultiObsLabelsData = pointMultiObsLabelsDataRaw as ByLayer<ObsLabelsData>;

  const [pointMultiIndicesDataRaw, pointMultiIndicesDataStatus, pointMultiIndicesDataErrors] = usePointMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const pointMultiIndicesData = pointMultiIndicesDataRaw as ByLayer<MatrixIndicesData>;

  // Spots data
  const [obsSpotsDataRaw, obsSpotsDataStatus, obsSpotsUrls, obsSpotsErrors] = useMultiObsSpots(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const obsSpotsData = obsSpotsDataRaw as ByLayer<SpotsLayerData>;

  const [obsSpotsSetsDataRaw, obsSpotsSetsDataStatus, obsSpotSetsUrls, obsSpotsSetsErrors] = useSpotMultiObsSets(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSpotsSetsData = obsSpotsSetsDataRaw as ByLayer<ObsSetsData>;

  const [obsSpotsFeatureLabelsDataRaw, obsSpotsFeatureLabelsDataStatus, obsSpotsFeatureLabelsUrls, obsSpotsFeatureLabelsErrors] = useSpotMultiFeatureLabels(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSpotsFeatureLabelsData = obsSpotsFeatureLabelsDataRaw as ByLayer<FeatureLabelsData>;

  const [
    spotMultiExpressionDataRaw,
    spotMultiLoadedFeatureSelection,
    spotMultiExpressionExtentsRaw,
    spotMultiExpressionNormDataRaw,
    spotMultiFeatureSelectionStatus,
    spotMultiFeatureSelectionErrors,
  ] = useSpotMultiFeatureSelection(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const spotMultiExpressionData = spotMultiExpressionDataRaw as LayerAggregationInput['multiExpressionData'];
  const spotMultiExpressionExtents = spotMultiExpressionExtentsRaw as LayerAggregationInput['multiExpressionExtents'];
  const spotMultiExpressionNormData = spotMultiExpressionNormDataRaw as LayerAggregationInput['multiExpressionNormData'];

  const [spotMultiIndicesDataRaw, spotMultiIndicesDataStatus, spotMultiIndicesDataErrors] = useSpotMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const spotMultiIndicesData = spotMultiIndicesDataRaw as ByLayer<MatrixIndicesData>;

  // Segmentations data
  const [obsSegmentationsLocationsDataRaw, obsSegmentationsLocationsDataStatus, obsSegmentationsLocationsDataErrors] = useSegmentationMultiObsLocations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSegmentationsLocationsData = obsSegmentationsLocationsDataRaw as ByChannel<ObsLocationsData>;

  const [obsSegmentationsDataRaw, obsSegmentationsDataStatus, obsSegmentationsUrls, obsSegmentationsDataErrors] = useMultiObsSegmentations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const obsSegmentationsData = obsSegmentationsDataRaw as ByLayer<SegmentationsLayerData>;

  const [obsSegmentationsSetsDataRaw, obsSegmentationsSetsDataStatus, obsSegmentationsSetsDataErrors] = useSegmentationMultiObsSets(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSegmentationsSetsData = obsSegmentationsSetsDataRaw as ByChannel<ObsSetsData>;

  const [
    segmentationMultiExpressionDataRaw,
    segmentationMultiLoadedFeatureSelection,
    segmentationMultiExpressionExtentsRaw,
    segmentationMultiExpressionNormDataRaw,
    segmentationMultiFeatureSelectionStatus,
    segmentationMultiFeatureSelectionErrors,
  ] = useSegmentationMultiFeatureSelection(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const segmentationMultiExpressionData = segmentationMultiExpressionDataRaw as ChannelAggregationInput['multiExpressionData'];
  const segmentationMultiExpressionExtents = segmentationMultiExpressionExtentsRaw as ChannelAggregationInput['multiExpressionExtents'];
  const segmentationMultiExpressionNormData = segmentationMultiExpressionNormDataRaw as ChannelAggregationInput['multiExpressionNormData'];

  const [segmentationMultiIndicesDataRaw, segmentationMultiIndicesDataStatus, segmentationMultiIndicesDataErrors] = useSegmentationMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const segmentationMultiIndicesData = segmentationMultiIndicesDataRaw as ByChannel<MatrixIndicesData>;

  // Hooks that aggregate and normalize expression data for spot layers and segmentation channels.
  const [
    spotMultiExpressionNormDataAggregated,
    spotMultiExpressionExtentsAggregated,
  ] = useAggregatedNormalizedExpressionDataForLayers({
    multiExpressionData: spotMultiExpressionData,
    multiExpressionNormData: spotMultiExpressionNormData,
    multiExpressionExtents: spotMultiExpressionExtents,
    layerScopes: spotLayerScopes,
    layerCoordination: spotLayerCoordination,
  });

  const [
    segmentationMultiExpressionNormDataAggregated,
    segmentationMultiExpressionExtentsAggregated,
  ] = useAggregatedNormalizedExpressionDataForChannels({
    multiExpressionData: segmentationMultiExpressionData,
    multiExpressionNormData: segmentationMultiExpressionNormData,
    multiExpressionExtents: segmentationMultiExpressionExtents,
    layerScopes: segmentationLayerScopes,
    channelScopesByLayer: segmentationChannelScopesByLayer,
    channelCoordination: segmentationChannelCoordination,
  });

  // Image data
  const [imageDataRaw, imageDataStatus, imageUrls, imageDataErrors] = useMultiImages(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const imageData = imageDataRaw as ByLayer<ImageLayerData>;

  // Initialize the windows of image channels that do not have one
  // (the loader leaves them null when the image metadata lacks a window),
  // using the channel's value statistics: [q1, max].
  const queryClient = useQueryClient();
  const [imageChannelValues, imageChannelSetters] = imageChannelCoordination;
  useEffect(() => {
    const channelsWithoutWindow = imageLayerScopes.flatMap(layerScope => (
      (imageChannelScopesByLayer[layerScope] ?? []).flatMap((channelScope) => {
        const image = imageData?.[layerScope]?.image?.instance;
        const channelValues = imageChannelValues[layerScope]?.[channelScope];
        const spatialTargetC = channelValues?.spatialTargetC;
        return (image && channelValues?.spatialChannelWindow == null && spatialTargetC != null)
          ? [{
            layerScope, channelScope, image, spatialTargetC,
          }]
          : [];
      })
    ));
    if (channelsWithoutWindow.length === 0) {
      return undefined;
    }
    let isCancelled = false;
    Promise.all(channelsWithoutWindow.map(({ image, spatialTargetC }) => (
      image.getChannelWindow(
        queryClient, spatialTargetC, targetZ, targetT, is3dMode,
      )
    ))).then((statsList) => {
      if (isCancelled) {
        return;
      }
      statsList.forEach((stats, i) => {
        const { layerScope, channelScope } = channelsWithoutWindow[i];
        if (stats) {
          imageChannelSetters?.[layerScope]?.[channelScope]
            ?.setSpatialChannelWindow([stats.iqr[0], stats.minMax[1]]);
        }
      });
    }).catch((e) => {
      log.error('Failed to initialize image channel windows.', e);
    });
    return () => {
      isCancelled = true;
    };
    // Deliberate dependency omission: imageChannelSetters,
    // which is not referentially stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageData, imageLayerScopes, imageChannelScopesByLayer, imageChannelValues,
    queryClient, targetZ, targetT, is3dMode,
  ]);

  // The loaded story is only used to initialize the annotationStory
  // coordination value (when it is currently null), so the data is not needed here.
  const [
    , annotationStoryStatus, annotationStoryUrls, annotationStoryError,
  ] = useAnnotationStoryData(
    loaders, dataset, false,
    { setAnnotationStory },
    { annotationStory },
    {},
  );

  const errors = [
    ...obsPointsErrors,
    ...obsSpotsErrors,
    ...obsSegmentationsDataErrors,
    ...imageDataErrors,
    ...obsSpotsSetsErrors,
    ...obsSegmentationsSetsDataErrors,
    ...obsSpotsFeatureLabelsErrors,
    ...spotMultiFeatureSelectionErrors,
    ...spotMultiIndicesDataErrors,
    ...pointMultiObsLabelsErrors,
    ...pointMultiIndicesDataErrors,
    ...segmentationMultiFeatureSelectionErrors,
    ...segmentationMultiIndicesDataErrors,
    ...obsSegmentationsLocationsDataErrors,
    annotationStoryError,
  ];

  /*
  const [neighborhoods, neighborhoodsStatus, neighborhoodsUrls] = useNeighborhoodsData(
    loaders, dataset, false,
    { setSpatialNeighborhoodLayer: setNeighborhoodsLayer },
    { spatialNeighborhoodLayer: neighborhoodsLayer },
  );
  */

  // TODO: per-layer featureLabels
  /*
  const [{ featureLabelsMap }, featureLabelsStatus, featureLabelsUrls] = useFeatureLabelsData(
    loaders, dataset, false, {}, {},
    { featureType },
  );
  */

  const isReadyToComputeInitialViewState = useReady([
    obsPointsDataStatus,
    obsSpotsDataStatus,
    obsSegmentationsDataStatus,
    imageDataStatus,
  ]);

  const isReady = useReady([
    // Spots
    obsSpotsDataStatus,
    obsSpotsSetsDataStatus,
    spotMultiFeatureSelectionStatus,
    spotMultiIndicesDataStatus,
    // Points
    obsPointsDataStatus,
    pointMultiObsLabelsDataStatus,
    pointMultiIndicesDataStatus,
    // Segmentations
    obsSegmentationsDataStatus,
    obsSegmentationsSetsDataStatus,
    segmentationMultiFeatureSelectionStatus,
    segmentationMultiIndicesDataStatus,
    obsSegmentationsLocationsDataStatus,
    // Images
    imageDataStatus,
    // Annotations
    annotationStoryStatus,
  ]);
  const urls = useUrls([
    Object.values(obsSpotsUrls).flatMap(u => u ?? []),
    Object.values(obsPointsUrls).flatMap(u => u ?? []),
    Object.values(obsSegmentationsUrls).flatMap(u => u ?? []),
    Object.values(imageUrls).flatMap(u => u ?? []),
    annotationStoryUrls,
    // TODO: more urls
    // TODO: a bit of memoization
  ]);

  const [originalViewState, setOriginalViewState] = useState<ViewState | null>(null);
  const [isSelectionPending, setIsSelectionPending] = useState(false);

  // Compute initial viewState values to use if targetX and targetY are not
  // defined in the initial configuration.
  const {
    initialTargetX: defaultTargetX, initialTargetY: defaultTargetY,
    initialTargetZ: defaultTargetZ, initialZoom: defaultZoom,
  } = useMemo(() => getInitialSpatialTargets({
    width,
    height,
    obsPoints: obsPointsData,
    obsSpots: obsSpotsData,
    obsSegmentations: obsSegmentationsData,
    obsSegmentationsLocations: obsSegmentationsLocationsData,
    segmentationChannelScopesByLayer,
    images: imageData,
    is3dMode,
    isReady: isReadyToComputeInitialViewState,
  }),
  // Deliberate dependency omissions: imageLayerLoaders and meta - using `image` as
  // an indirect dependency instead.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [imageData, is3dMode, obsSegmentationsData,
    width, height, obsSpotsData, isReadyToComputeInitialViewState,
    obsSegmentationsLocationsData, obsPointsData,
    segmentationChannelScopesByLayer,
  ]);

  // Physical size of one 3D scene unit (e.g. 1e-6 for µm), taken from the first
  // image layer. Used to convert camera snapshots coming from other views
  // (e.g. Neuroglancer in nm) into this view's coordinate space.

  const sceneMetersPerUnit = useMemo(() => {
    const firstLayer = Object.values(imageData ?? {})[0];
    return firstLayer?.image?.instance?.getSceneMetersPerUnit() ?? null;
  }, [imageData]);

  // Rescale an incoming snapshot (position, projectionScale) into scene units.
  // Passed through unchanged when units already match or either side is unknown,
  // which also preserves object identity for the echo checks in the renderer.
  const sceneCameraSnapshot = useMemo(() => {
    if (!spatialCameraSnapshot) return null;
    const inMpu = spatialCameraSnapshot.metersPerUnit;
    if (!sceneMetersPerUnit || !inMpu || inMpu === sceneMetersPerUnit) {
      return spatialCameraSnapshot;
    }
    const k = inMpu / sceneMetersPerUnit;
    return {
      ...spatialCameraSnapshot,
      position: spatialCameraSnapshot.position.map(p => p * k),
      projectionScale: spatialCameraSnapshot.projectionScale * k,
      metersPerUnit: sceneMetersPerUnit,
    };
  }, [spatialCameraSnapshot, sceneMetersPerUnit]);

  const setSceneCameraSnapshot = useCallback((snapshot: SpatialCameraSnapshot) => {
    setSpatialCameraSnapshot({ ...snapshot, metersPerUnit: sceneMetersPerUnit ?? undefined });
  }, [setSpatialCameraSnapshot, sceneMetersPerUnit]);

  useEffect(() => {
    // If it has not already been set, set the initial view state using
    // the auto-computed values from the useMemo above.
    if (width && height) {
      if (typeof initialTargetX !== 'number' || typeof initialTargetY !== 'number') {
        const notYetInitialized = (typeof targetX !== 'number' || typeof targetY !== 'number');
        const stillDefaultInitialized = (targetX === defaultTargetX && targetY === defaultTargetY);
        if (notYetInitialized || stillDefaultInitialized) {
          setTargetX(defaultTargetX);
          setTargetY(defaultTargetY);
          // In 2D, spatialTargetZ is the selected slice rather than part of the camera,
          // so it keeps its value from the view config or the image loader.
          if (is3dMode) {
            setTargetZ(defaultTargetZ);
          }
          setZoom(defaultZoom);
        }
        setOriginalViewState(
          { target: [defaultTargetX, defaultTargetY, defaultTargetZ], zoom: defaultZoom },
        );
      } else if (!originalViewState) {
        // originalViewState has not yet been set and
        // the view config defined an initial viewState.
        setOriginalViewState({
          target: [initialTargetX, initialTargetY, initialTargetZ], zoom: initialZoom,
        });
      }
    }
    // Deliberate dependency omissions: targetX, targetY
    // since we do not this to re-run on every single zoom/pan interaction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultTargetX, defaultTargetY, defaultTargetZ, defaultZoom,
    initialTargetX, initialTargetY, initialTargetZ, initialZoom,
  ]);

  // Re-initialize the camera when the user switches between 2D and 3D.
  //
  // The effect above deliberately does not re-run after a pan or zoom, so on its
  // own it leaves the camera wherever the previous mode left it: switch to 3D
  // after panning in 2D and the volume can be off-screen or framed for a
  // completely different extent. The legacy layer controller did this reset
  // explicitly whenever its resolution select moved between 2D and a 3D
  // resolution (see LayerOptions in @vitessce/layer-controller).
  const prevIs3dMode = useRef(is3dMode);
  // The 2D slice to return to after leaving 3D, where spatialTargetZ is the camera target.
  const sliceBefore3d = useRef<number | null>(null);
  useEffect(() => {
    if (prevIs3dMode.current === is3dMode) {
      return;
    }
    if (hasSpatialCameraSnapshot) {
      // Entering 3D while synced with Neuroglancer: the camera comes from the
      // snapshot, so resetting the shared camera values would only cause the
      // Neuroglancer view to jump back to the default camera.
      prevIs3dMode.current = is3dMode;
      return;
    }
    if (typeof defaultTargetX !== 'number' || typeof defaultTargetY !== 'number') {
      // Not computable yet. Leave the camera alone and re-run once the data for
      // the new mode is ready, rather than resetting the target to null.
      return;
    }
    prevIs3dMode.current = is3dMode;
    setTargetX(defaultTargetX);
    setTargetY(defaultTargetY);
    if (is3dMode) {
      sliceBefore3d.current = targetZ;
      setTargetZ(defaultTargetZ);
    } else {
      const firstImage = Object.values(imageData ?? {})[0]?.image?.instance;
      setTargetZ(sliceBefore3d.current ?? firstImage?.getDefaultTargetZ() ?? 0);
    }
    setZoom(defaultZoom);
    // Rotation is meaningless outside of the OrbitView used in 3D.
    setRotationX(is3dMode ? 0 : null);
    setRotationOrbit(is3dMode ? 0 : null);
    // Deliberate dependency omissions: the setters, which are not referentially
    // stable across renders and would re-run this on every one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [is3dMode, hasSpatialCameraSnapshot,
    defaultTargetX, defaultTargetY, defaultTargetZ, defaultZoom]);

  // Animate the 2D zoom/target when they change due to the current annotation frame.
  const annotationFrameCoordinationValues = getAnnotationFrameCoordinationValues(
    annotationStory, annotationFrameIndex, uuid,
  );
  const getFrameNumber = (coordinationType: string) => {
    const value = annotationFrameCoordinationValues?.[coordinationType];
    return typeof value === 'number' ? value : undefined;
  };
  const annotationTransitionProps = useAnnotationFrameTransition(
    { zoom, targetX, targetY },
    {
      zoom: getFrameNumber(CoordinationType.SPATIAL_ZOOM),
      targetX: getFrameNumber(CoordinationType.SPATIAL_TARGET_X),
      targetY: getFrameNumber(CoordinationType.SPATIAL_TARGET_Y),
    },
    // Only 2D transitions are supported.
    is3dMode ? 0 : annotationTransitionDuration,
  );

  const setViewState = ({
    zoom: newZoom,
    target,
    rotationX: newRotationX,
    rotationOrbit: newRotationOrbit,
    orbitAxis: newOrbitAxis,
  }: ViewState) => {
    setZoom(newZoom);
    setTargetX(target[0]);
    setTargetY(target[1]);
    if (is3dMode) {
      if (target[2] !== undefined) {
        setTargetZ(target[2]);
      }
      setRotationX(newRotationX ?? null);
      setRotationOrbit(newRotationOrbit ?? null);
      // spatialOrbitAxis is a declared camera coordination type for this view,
      // so it has to round-trip through here like the rest of the camera state.
      // DeckGL does not emit it (orbitAxis is an OrbitView prop rather than part
      // of its viewState), but callers that reset the camera do supply it.
      if (typeof newOrbitAxis === 'string') {
        setOrbitAxis(newOrbitAxis);
      }
    }
  };

  // Make subtitle text based on the aggregate number of items in each type of spatial layer.
  const subtitle = useMemo(() => {
    const totalNumPoints = Object.values(obsPointsData || {})
      .reduce((a, h) => a + (h?.obsIndex?.length || 0), 0);
    const totalNumSpots = Object.values(obsSpotsData || {})
      .reduce((a, h) => a + (h?.obsIndex?.length || 0), 0);
    const totalNumSegmentations = segmentationLayerScopes
      .map(layerScope => segmentationChannelScopesByLayer[layerScope]
        .map(channelScope => ([layerScope, channelScope])))
      .flat(1)
      .map(([layerScope, channelScope]) => {
        let obsIndex = obsSegmentationsLocationsData?.[layerScope]?.[channelScope]?.obsIndex;
        if (!obsIndex) {
          obsIndex = obsSegmentationsSetsData?.[layerScope]?.[channelScope]?.obsIndex;
          if (!obsIndex) {
            obsIndex = segmentationMultiIndicesData?.[layerScope]?.[channelScope]?.obsIndex;
          }
        }
        return obsIndex;
      })
      .reduce((a, h) => a + (h?.length || 0), 0);
    const totalNumImages = imageLayerScopes?.length || 0;

    const layerCounts: [number, string][] = [
      [totalNumPoints, 'point'],
      [totalNumSpots, 'spot'],
      [totalNumSegmentations, 'segmentation'],
      [totalNumImages, 'image'],
    ];
    return layerCounts
      .filter(([numItems]) => numItems > 0)
      .map(([numItems, layerType]) => `${commaNumber(numItems)} ${pluralize(layerType, numItems)}`)
      .join(', ');
  }, [
    obsPointsData,
    obsSpotsData,
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    obsSegmentationsLocationsData,
    obsSegmentationsSetsData,
    segmentationMultiIndicesData,
    imageLayerScopes,
  ]);

  const [hoverCoord, setHoverCoord] = useState<number[] | null>(null);

  // Without useMemo, this would propagate a change every time the component
  // re - renders as opposed to when it has to.
  /*
  const resolutionFilteredImageLayerLoaders = useMemo(() => {
    // eslint-disable-next-line max-len
    const shouldUseFullData = (ll, index) => Array.isArray(useFullResolutionImage) && useFullResolutionImage.includes(meta[index].name) && Array.isArray(ll.data);
    // eslint-disable-next-line max-len
    return imageLayerLoaders.map((ll, index) => (shouldUseFullData(ll, index) ? { ...ll, data: ll.data[0] } : ll));
  }, [imageLayerLoaders, useFullResolutionImage, meta]);
  */

  // Passing an invalid viewState (e.g., with null values) will cause DeckGL
  // to throw a mercator projection assertion error (in 3D mode / when using OrbitView).
  const isValidViewState = is3dMode
    ? (
      zoom !== null && targetX !== null && targetY !== null && targetZ !== null
      && rotationX !== null && rotationOrbit !== null && orbitAxis !== null
    )
    : zoom !== null && targetX !== null && targetY !== null;

  /**
   * @param hoverInfo The hoverInfo object passed to the DeckGL layer's onHover callback.
   */
  const delegateHover = useCallback<DelegateHover>((hoverInfo, layerType, layerScope) => {
    const { coordinate } = hoverInfo;
    let showAnyTooltip = false;

    const hoverData = getHoverData(hoverInfo, layerType);

    // We always iterate over everything because we want to clear
    // any highlights that are not the current hover.
    imageLayerScopes.forEach((imageLayerScope) => {
      const { setPixelHighlight } = imageLayerCoordination[1][imageLayerScope];
      if (Array.isArray(hoverData) && layerType === 'image' && layerScope === imageLayerScope) {
        showAnyTooltip = true;
        setPixelHighlight(hoverData);
      } else {
        setPixelHighlight(null);
      }
    });

    segmentationLayerScopes.forEach((segmentationLayerScope) => {
      const channelScopes = segmentationChannelScopesByLayer[segmentationLayerScope];
      channelScopes?.forEach((channelScope, channelI) => {
        const { setObsHighlight } = segmentationChannelCoordination[1][segmentationLayerScope][channelScope];
        if (Array.isArray(hoverData) && (layerType === 'segmentation-bitmask' || layerType === 'segmentation-polygon') && layerScope === segmentationLayerScope) {
          const channelValue = hoverData[channelI];
          let obsI = channelValue;
          // Bitmask pixel values of 0 are the background, while polygon indices start at 0.
          if (layerType === 'segmentation-polygon' ? channelValue >= 0 : channelValue > 0) {
            let obsId;
            if (layerType === 'segmentation-bitmask') {
              const { obsIndex } = segmentationMultiIndicesData?.[segmentationLayerScope]?.[channelScope] || {};
              if (obsIndex && bitmaskValueIsIndex) {
                obsI -= 1; // We subtract one because we use 0 to represent background.
                obsId = obsIndex?.[obsI];
              } else {
                // When there is not a corresponding obsIndex to use,
                // fall back to the observation index (based on the pixel value).
                obsId = String(obsI);
              }
            } else {
              const { obsIndex } = obsSegmentationsData?.[segmentationLayerScope] || {};
              obsId = obsIndex?.[obsI];
            }

            if (obsId) {
              showAnyTooltip = true;
              setObsHighlight(obsId);
            } else {
              setObsHighlight(null);
            }
          } else {
            setObsHighlight(null);
          }
        } else {
          setObsHighlight(null);
        }
      });
    });

    spotLayerScopes.forEach((spotLayerScope) => {
      const { setObsHighlight } = spotLayerCoordination[1][spotLayerScope];
      if (typeof hoverData === 'number' && layerType === 'spot' && layerScope === spotLayerScope) {
        const { obsIndex } = obsSpotsData?.[spotLayerScope] || {};
        const obsId = obsIndex?.[hoverData];
        if (obsIndex && obsId) {
          showAnyTooltip = true;
          setObsHighlight(obsId);
        } else {
          setObsHighlight(null);
        }
      } else {
        setObsHighlight(null);
      }
    });
    pointLayerScopes.forEach((pointLayerScope) => {
      const { setObsHighlight } = pointLayerCoordination[1][pointLayerScope];
      if (hoverData !== null && !Array.isArray(hoverData) && layerType === 'point' && layerScope === pointLayerScope) {
        if (typeof hoverData === 'object') {
          // When using Tiled layers, hoverData is an object with x, y, featureIndex, pointIndex.
          // Note: the hoverData only seems to be correct for the first tile.
          // This may be fixed in DeckGL v9.
          showAnyTooltip = true;
          setObsHighlight(String(hoverData.pointIndex));
        } else {
          // Not tiled.
          const { obsIndex } = obsPointsData?.[pointLayerScope] || {};
          const obsId = obsIndex?.[hoverData];
          if (obsIndex && obsId) {
            showAnyTooltip = true;
            setObsHighlight(obsId);
          } else {
            setObsHighlight(null);
          }
        }
      } else {
        setObsHighlight(null);
      }
    });

    if (showAnyTooltip) {
      setHoverCoord(coordinate ?? null);
      setComponentHover(uuid);
    } else {
      setHoverCoord(null);
    }

    // "If this callback returns a truthy value,
    // the hover event is marked as handled and
    // will not bubble up to the onHover callback of the DeckGL canvas."
    // Reference: https://deck.gl/docs/api-reference/core/layer#interaction-properties
    return false;
  }, [obsSegmentationsData, obsSpotsData, obsPointsData, segmentationMultiIndicesData]);

  const isSelectable = (
    spotLayerScopes.length > 0
    || pointLayerScopes.length > 0
    || segmentationLayerScopes
      .flatMap(layerScope => segmentationChannelScopesByLayer[layerScope]
        .map(channelScope => obsSegmentationsLocationsData?.[layerScope]?.[channelScope])).length > 0
  );

  // For SpatialThree
  const onEntitySelected = (obsId: string, layerScope: string, channelScope: string) => {
    if (layerScope && channelScope) {
      const channelCoordinationValues = segmentationChannelCoordination[0][layerScope][channelScope];
      const channelCoordinationSetters = segmentationChannelCoordination[1][layerScope][channelScope];
      if (channelCoordinationValues && channelCoordinationSetters) {
        const {
          additionalObsSets: channelAdditionalObsSets,
          obsSetColor: channelObsSetColor,
        } = channelCoordinationValues;
        const {
          setObsSetColor: setChannelObsSetColor,
          setAdditionalObsSets: setChannelAdditionalObsSets,
          setObsColorEncoding: setChannelObsColorEncoding,
          setObsSetSelection: setChannelObsSetSelection,
        } = channelCoordinationSetters;
        const obsIdsToSelect = [obsId];
        setObsSelection(
          obsIdsToSelect, channelAdditionalObsSets, channelObsSetColor,
          setChannelObsSetSelection, setChannelAdditionalObsSets, setChannelObsSetColor,
          setChannelObsColorEncoding,
        );
      }
    }
  };

  return (
    <TitleInfo
      title={title}
      info={subtitle}
      isSpatial
      urls={urls}
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      isReady={isReady && !isSelectionPending}
      errors={errors}
      helpText={helpText}
      spatialBackgroundTheme={spatialBackgroundTheme ?? 'dark'}
      options={(
        <SpatialOptions
          spatialAxisFixed={spatialAxisFixed}
          setSpatialAxisFixed={setSpatialAxisFixed}
          use3d={is3dMode}
          hasCameraAxisOption={hasCameraAxisOption}
          hasVolumeLoadingOptions={hasVolumeLoadingOptions}
          volumeMaxConcurrentBrickRequests={maxConcurrentBrickRequests}
          setVolumeMaxConcurrentBrickRequests={setMaxConcurrentBrickRequests}
          volumeProgressiveLoading={isProgressiveLoadingEnabled}
          setVolumeProgressiveLoading={setIsProgressiveLoadingEnabled}
          spatialBackgroundTheme={spatialBackgroundTheme ?? 'dark'}
          setSpatialBackgroundTheme={setSpatialBackgroundTheme}
        />
      )}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.SPATIAL_BETA}
    >
      {
        shouldUseThree ? (
          acceleratedFor3d ? (
            <SpatialAcceleratedAdapter
              ref={threeRef}
              uuid={uuid}
              spatialBackgroundTheme={spatialBackgroundTheme ?? 'dark'}
              // The camera is shared with the other 3D views (spatialBeta,
              // Neuroglancer) via the snapshot, which the view converts to
              // the units of its scene, rather than via spatialZoom etc.
              spatialCameraSnapshot={is3dMode ? spatialCameraSnapshot : null}
              setSpatialCameraSnapshot={is3dMode ? setSpatialCameraSnapshot : null}
              spatialRenderingMode={spatialRenderingMode}
              onVolumeLoadingUpdate={handleVolumeLoadingUpdate}
              volumeZReduction={volumeZReduction}
              volumeMaxConcurrentBrickRequests={maxConcurrentBrickRequests}
              volumeProgressiveLoading={isProgressiveLoadingEnabled}
              images={imageData}
              imageLayerScopes={imageLayerScopes}
              imageLayerCoordination={imageLayerCoordination}
              imageChannelScopesByLayer={imageChannelScopesByLayer}
              imageChannelCoordination={imageChannelCoordination}
            />
          ) : (
            <SpatialThreeAdapter
              ref={threeRef}
              uuid={uuid}
              width={width}
              height={height}
              theme={theme}
              spatialRenderingMode={spatialRenderingMode}
              updateViewInfo={setComponentViewInfo}
              onEntitySelected={onEntitySelected}
              segmentationLayerCoordination={segmentationLayerCoordination}
              segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
              segmentationChannelCoordination={segmentationChannelCoordination}
              // spatial-three declares the parts of the mesh and image data that it reads.
              obsSegmentations={obsSegmentationsDataRaw as SpatialThreeAdapterProps['obsSegmentations']}
              images={imageDataRaw as SpatialThreeAdapterProps['images']}
              imageLayerScopes={imageLayerScopes}
              imageLayerCoordination={imageLayerCoordination}
              imageChannelScopesByLayer={imageChannelScopesByLayer}
              imageChannelCoordination={imageChannelCoordination}
            />
          )
        ) : (
          <Spatial
            ref={deckRef}
            uuid={uuid}
            onSelectionBusy={setIsSelectionPending}
            width={width}
            height={height}
            theme={theme}
            hideTools={!isSelectable}
            targetT={targetT}
            targetZ={targetZ}
            viewState={isValidViewState ? ({
              zoom,
              target: [targetX, targetY, targetZ],
              // Null in 2D, where the view state has no rotation.
              rotationX: rotationX ?? undefined,
              rotationOrbit: rotationOrbit ?? undefined,
              ...annotationTransitionProps,
            }) : DEFAULT_VIEW_STATE}
            orbitAxis={orbitAxis}
            spatialAxisFixed={spatialAxisFixed}
            setViewState={isValidViewState ? setViewState : SET_VIEW_STATE_NOOP}
            originalViewState={originalViewState}
            spatialRenderingMode={spatialRenderingMode}
            updateViewInfo={setComponentViewInfo}
            delegateHover={delegateHover}
            obsPoints={obsPointsData}
            pointLayerScopes={pointLayerScopes}
            pointLayerCoordination={pointLayerCoordination}
            pointMultiObsLabels={pointMultiObsLabelsData}
            pointMatrixIndices={pointMultiIndicesData}
            obsSpots={obsSpotsData}
            spotLayerScopes={spotLayerScopes}
            spotLayerCoordination={spotLayerCoordination}
            obsSpotsSets={obsSpotsSetsData}
            spotMatrixIndices={spotMultiIndicesData}
            spotMultiExpressionData={spotMultiExpressionNormDataAggregated || spotMultiExpressionNormData}
            segmentationLayerScopes={segmentationLayerScopes}
            segmentationLayerCoordination={segmentationLayerCoordination}
            segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
            segmentationChannelCoordination={segmentationChannelCoordination}
            obsSegmentations={obsSegmentationsData}
            obsSegmentationsLocations={obsSegmentationsLocationsData}
            obsSegmentationsSets={obsSegmentationsSetsData}
            segmentationMatrixIndices={segmentationMultiIndicesData}
            segmentationMultiExpressionData={segmentationMultiExpressionNormDataAggregated || segmentationMultiExpressionNormData}
            bitmaskValueIsIndex={bitmaskValueIsIndex}
            images={imageData}
            imageLayerScopes={imageLayerScopes}
            imageLayerCoordination={imageLayerCoordination}
            imageChannelScopesByLayer={imageChannelScopesByLayer}
            imageChannelCoordination={imageChannelCoordination}
            setTiledPointsLoadingProgress={setTiledPointsLoadingProgress}
            spatialCameraSnapshot={hasSpatialCameraSnapshot ? sceneCameraSnapshot : null}
            setSpatialCameraSnapshot={hasSpatialCameraSnapshot ? setSceneCameraSnapshot : undefined}
            annotationShapes={annotationShapes}
            annotationOverlayVisible={annotationOverlayVisible}
            annotationSemanticZoom={annotationSemanticZoom}
            // Synced to Neuroglancer: recenter asks NG to restore its home camera (snapshot follows).
            onRequestCameraReset={hasSpatialCameraSnapshot ? requestCameraReset : undefined}
            {...annotationEditingProps}
          />
        )
      }
      {!disableTooltip && width !== undefined && height !== undefined && (
        <SpatialTooltipSubscriber
          parentUuid={uuid}
          width={width}
          height={height}
          hoverCoord={hoverCoord}

          // Points
          obsPoints={obsPointsData}
          pointLayerScopes={pointLayerScopes}
          pointLayerCoordination={pointLayerCoordination}

          // Spots
          obsSpots={obsSpotsData}
          spotLayerScopes={spotLayerScopes}
          spotLayerCoordination={spotLayerCoordination}

          // Segmentations
          obsSegmentationsLocations={obsSegmentationsLocationsData}
          segmentationLayerScopes={segmentationLayerScopes}
          segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
          segmentationChannelCoordination={segmentationChannelCoordination}
          obsSegmentationsSetsData={obsSegmentationsSetsData}

          // Images
          imageLayerScopes={imageLayerScopes}
          imageLayerCoordination={imageLayerCoordination}
        />
      )}
      <MultiLegend
        // Match the plot background, which is configurable.
        theme={spatialBackgroundTheme ?? 'dark'}
        maxHeight={height}

        // Segmentations
        segmentationLayerScopes={segmentationLayerScopes}
        segmentationLayerCoordination={segmentationLayerCoordination}
        segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
        segmentationChannelCoordination={segmentationChannelCoordination}
        segmentationMultiExpressionExtents={segmentationMultiExpressionExtentsAggregated || segmentationMultiExpressionExtents}

        // Spots
        spotLayerScopes={spotLayerScopes}
        spotLayerCoordination={spotLayerCoordination}
        spotMultiExpressionExtents={spotMultiExpressionExtentsAggregated || spotMultiExpressionExtents}
        spotMultiFeatureLabels={obsSpotsFeatureLabelsData}

        // Points
        pointLayerScopes={pointLayerScopes}
        pointLayerCoordination={pointLayerCoordination}
        pointMultiIndicesData={pointMultiIndicesData}
      />
      <ChannelNamesLegend
        // Images
        images={imageData}
        imageLayerScopes={imageLayerScopes}
        imageLayerCoordination={imageLayerCoordination}

        imageChannelScopesByLayer={imageChannelScopesByLayer}
        imageChannelCoordination={imageChannelCoordination}
      />
    </TitleInfo>
  );
}
