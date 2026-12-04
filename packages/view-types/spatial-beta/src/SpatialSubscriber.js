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
} from '@vitessce/vit-s';
import { log } from '@vitessce/globals';
import { COMPONENT_COORDINATION_TYPES, ViewType, CoordinationType, ViewHelpMapping } from '@vitessce/constants-internal';
import { commaNumber, pluralize, getAnnotationFrameCoordinationValues } from '@vitessce/utils';
import { useAnnotationFrameTransition } from '@vitessce/scatterplot';
import { setObsSelection } from '@vitessce/sets-utils';
import { MultiLegend, ChannelNamesLegend } from '@vitessce/legend';
import Spatial from './Spatial.js';
import SpatialTooltipSubscriber from './SpatialTooltipSubscriber.js';
import { getInitialSpatialTargets } from './utils.js';
import { SpatialThreeAdapter } from './SpatialThreeAdapter.js';
import { SpatialAcceleratedAdapter } from './SpatialAcceleratedAdapter.js';
import SpatialOptions from './SpatialOptions.js';
import {
  useAggregatedNormalizedExpressionDataForLayers,
  useAggregatedNormalizedExpressionDataForChannels,
} from './expr-agg-hooks.js';

// Reference: https://deck.gl/docs/api-reference/core/orbit-view#view-state
const DEFAULT_VIEW_STATE = {
  zoom: 0,
  target: [0, 0, 0],
  rotationX: 0,
  rotationOrbit: 0,
};
const SET_VIEW_STATE_NOOP = () => {};


function getHoverData(hoverInfo, layerType) {
  const { coordinate, sourceLayer: layer, tile, index: pointIndex } = hoverInfo;
  if (layerType === 'segmentation-bitmask' || layerType === 'image' || layerType === 'point') {
    if (coordinate && layer) {
      if (layer.id.startsWith('Tiled') && tile) {
        // Adapted from https://github.com/hms-dbmi/viv/blob/2b28cc1db6ad1dacb44e6b1cd145ae90c46a2ef3/packages/viewers/src/VivViewer.jsx#L209
        const {
          content,
          bbox,
          index: { z },
        } = tile;
        if (content) {
          if (layerType === 'point' && pointIndex >= 0) {
            const { src } = content || {};
            const { x, y, featureIndices } = src || {};
            return {
              pointIndex,
              x: x?.[pointIndex],
              y: y?.[pointIndex],
              featureIndex: featureIndices?.[pointIndex],
            };
          }
          const { data, width, height } = content;
          const {
            left, right, top, bottom,
          } = bbox;
          const bounds = [
            left,
            data.height < layer.tileSize ? height : bottom,
            data.width < layer.tileSize ? width : right,
            top,
          ];
          // Tiled layer needs a custom layerZoomScale.
          // The zoomed out layer needs to use the fixed zoom at which it is rendered.
          const layerZoomScale = Math.max(
            1,
            2 ** Math.round(-z),
          );
          const dataCoords = [
            Math.floor((coordinate[0] - bounds[0]) / layerZoomScale),
            Math.floor((coordinate[1] - bounds[3]) / layerZoomScale),
          ];
          const coords = dataCoords[1] * width + dataCoords[0];
          const hoverData = data.map(d => d[coords]);
          return hoverData;
        }
      }
    }
  }
  if (layerType === 'segmentation-polygon' || layerType === 'spot' || layerType === 'point') {
    if (hoverInfo.index) {
      if (layerType === 'segmentation-polygon') {
        // To match 'segmentation-bitmask', we return an array of one index per channel.
        // For 'segmentation-polygon', we assume one channel per layer.
        return [hoverInfo.index];
      }
      return hoverInfo.index;
    }
  }
  return null;
}

/**
 * A subscriber component for the spatial plot.
 * @param {object} props
 * @param {string} props.theme The current theme name.
 * @param {object} props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param {function} props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param {string} props.title The component title.
 */
export function SpatialSubscriber(props) {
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
    spatialRotationY: rotationY,
    spatialRotationZ: rotationZ,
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
    setSpatialRotationY: setRotationY,
    setSpatialRotationZ: setRotationZ,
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
    [
      CoordinationType.FILE_UID,
      CoordinationType.SEGMENTATION_CHANNEL,
      CoordinationType.SPATIAL_LAYER_VISIBLE,
      CoordinationType.SPATIAL_LAYER_OPACITY,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
  );

  // Object keys are coordination scope names for spatialSegmentationChannel.
  const segmentationChannelCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.SPATIAL_TARGET_C,
      CoordinationType.SPATIAL_CHANNEL_VISIBLE,
      CoordinationType.SPATIAL_CHANNEL_OPACITY,
      CoordinationType.SPATIAL_CHANNEL_COLOR,
      CoordinationType.SPATIAL_SEGMENTATION_FILLED,
      CoordinationType.SPATIAL_SEGMENTATION_STROKE_WIDTH,
      CoordinationType.OBS_COLOR_ENCODING,
      CoordinationType.FEATURE_SELECTION,
      CoordinationType.FEATURE_AGGREGATION_STRATEGY,
      CoordinationType.FEATURE_VALUE_COLORMAP,
      CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
      CoordinationType.OBS_SET_COLOR,
      CoordinationType.OBS_SET_SELECTION,
      CoordinationType.ADDITIONAL_OBS_SETS,
      CoordinationType.OBS_HIGHLIGHT,
      CoordinationType.TOOLTIPS_VISIBLE,
      CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
      CoordinationType.TOOLTIP_OBS_SETS_MODE,
      CoordinationType.LEGEND_VISIBLE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );

  const imageLayerCoordination = useComplexCoordination(
    [
      CoordinationType.FILE_UID,
      CoordinationType.IMAGE_CHANNEL,
      CoordinationType.SPATIAL_LAYER_VISIBLE,
      CoordinationType.SPATIAL_LAYER_OPACITY,
      CoordinationType.SPATIAL_LAYER_COLORMAP,
      CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR,
      CoordinationType.SPATIAL_LAYER_MODEL_MATRIX,
      CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM,
      CoordinationType.SPATIAL_TARGET_RESOLUTION,
      CoordinationType.SPATIAL_LOD_FACTOR,
      CoordinationType.SPATIAL_SLICE_X,
      CoordinationType.SPATIAL_SLICE_Y,
      CoordinationType.SPATIAL_SLICE_Z,
      CoordinationType.PHOTOMETRIC_INTERPRETATION,
      CoordinationType.PIXEL_HIGHLIGHT,
      CoordinationType.TOOLTIPS_VISIBLE,
      CoordinationType.SPATIAL_CHANNEL_LABELS_VISIBLE,
      CoordinationType.SPATIAL_CHANNEL_LABELS_ORIENTATION,
      CoordinationType.SPATIAL_CHANNEL_LABEL_SIZE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
  );

  // Object keys are coordination scope names for spatialImageChannel.
  const imageChannelCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.SPATIAL_TARGET_C,
      CoordinationType.SPATIAL_CHANNEL_VISIBLE,
      CoordinationType.SPATIAL_CHANNEL_COLOR,
      CoordinationType.SPATIAL_CHANNEL_WINDOW,
      CoordinationType.SPATIAL_MAX_RESOLUTION,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
    CoordinationType.IMAGE_CHANNEL,
  );

  // Spot layer
  const spotLayerCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.SPATIAL_LAYER_VISIBLE,
      CoordinationType.SPATIAL_LAYER_OPACITY,
      CoordinationType.SPATIAL_SPOT_RADIUS,
      CoordinationType.SPATIAL_SPOT_SHAPE,
      CoordinationType.SPATIAL_SPOT_FILLED,
      CoordinationType.SPATIAL_SPOT_STROKE_WIDTH,
      CoordinationType.OBS_COLOR_ENCODING,
      CoordinationType.FEATURE_SELECTION,
      CoordinationType.FEATURE_AGGREGATION_STRATEGY,
      CoordinationType.FEATURE_VALUE_COLORMAP,
      CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
      CoordinationType.OBS_SET_COLOR,
      CoordinationType.OBS_SET_SELECTION,
      CoordinationType.ADDITIONAL_OBS_SETS,
      CoordinationType.SPATIAL_LAYER_COLOR,
      CoordinationType.OBS_HIGHLIGHT,
      CoordinationType.TOOLTIPS_VISIBLE,
      CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
      CoordinationType.LEGEND_VISIBLE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );

  // Point layer
  const pointLayerCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.SPATIAL_LAYER_VISIBLE,
      CoordinationType.SPATIAL_LAYER_OPACITY,
      CoordinationType.SPATIAL_LAYER_OPACITY_UNSELECTED,
      CoordinationType.OBS_COLOR_ENCODING,
      CoordinationType.FEATURE_COLOR,
      CoordinationType.FEATURE_FILTER_MODE,
      CoordinationType.FEATURE_SELECTION,
      CoordinationType.FEATURE_VALUE_COLORMAP,
      CoordinationType.FEATURE_VALUE_COLORMAP_RANGE,
      CoordinationType.SPATIAL_LAYER_COLOR,
      CoordinationType.OBS_HIGHLIGHT,
      CoordinationType.TOOLTIPS_VISIBLE,
      CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE,
      CoordinationType.LEGEND_VISIBLE,
      CoordinationType.SPATIAL_POINT_RADIUS,
      CoordinationType.SPATIAL_POINT_STROKE_WIDTH,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );

  // State for volume loading status (shared with LayerController via auxiliary coordination)
  const [volumeLoadingStatus, setVolumeLoadingStatus] = useState(null);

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
  const handleVolumeLoadingUpdate = useCallback((status) => {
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

  const [deckWidth, deckHeight, deckRef] = useDeckCanvasSize();
  const [threeWidth, threeHeight, threeRef] = useGridItemSize();
  const width = threeFor3d && deckWidth === undefined
    ? threeWidth
    : deckWidth;
  const height = threeFor3d && deckHeight === undefined
    ? threeHeight
    : deckHeight;

  // Points data
  const [obsPointsData, obsPointsDataStatus, obsPointsUrls, obsPointsErrors] = useMultiObsPoints(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );

  const [pointMultiObsLabelsData, pointMultiObsLabelsDataStatus, pointMultiObsLabelsErrors] = usePointMultiObsLabels(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [pointMultiIndicesData, pointMultiIndicesDataStatus, pointMultiIndicesDataErrors] = usePointMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  // Spots data
  const [obsSpotsData, obsSpotsDataStatus, obsSpotsUrls, obsSpotsErrors] = useMultiObsSpots(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );

  const [obsSpotsSetsData, obsSpotsSetsDataStatus, obsSpotSetsUrls, obsSpotsSetsErrors] = useSpotMultiObsSets(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [obsSpotsFeatureLabelsData, obsSpotsFeatureLabelsDataStatus, obsSpotsFeatureLabelsUrls, obsSpotsFeatureLabelsErrors] = useSpotMultiFeatureLabels(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [
    spotMultiExpressionData,
    spotMultiLoadedFeatureSelection,
    spotMultiExpressionExtents,
    spotMultiExpressionNormData,
    spotMultiFeatureSelectionStatus,
    spotMultiFeatureSelectionErrors,
  ] = useSpotMultiFeatureSelection(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [spotMultiIndicesData, spotMultiIndicesDataStatus, spotMultiIndicesDataErrors] = useSpotMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  // Segmentations data
  const [obsSegmentationsLocationsData, obsSegmentationsLocationsDataStatus, obsSegmentationsLocationsDataErrors] = useSegmentationMultiObsLocations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [obsSegmentationsData, obsSegmentationsDataStatus, obsSegmentationsUrls, obsSegmentationsDataErrors] = useMultiObsSegmentations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );

  const [obsSegmentationsSetsData, obsSegmentationsSetsDataStatus, obsSegmentationsSetsDataErrors] = useSegmentationMultiObsSets(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [
    segmentationMultiExpressionData,
    segmentationMultiLoadedFeatureSelection,
    segmentationMultiExpressionExtents,
    segmentationMultiExpressionNormData,
    segmentationMultiFeatureSelectionStatus,
    segmentationMultiFeatureSelectionErrors,
  ] = useSegmentationMultiFeatureSelection(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  const [segmentationMultiIndicesData, segmentationMultiIndicesDataStatus, segmentationMultiIndicesDataErrors] = useSegmentationMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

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
    layerCoordination: segmentationLayerCoordination,
    channelScopesByLayer: segmentationChannelScopesByLayer,
    channelCoordination: segmentationChannelCoordination,
  });

  // Image data
  const [imageData, imageDataStatus, imageUrls, imageDataErrors] = useMultiImages(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );

  // Initialize the windows of image channels that do not have one
  // (the loader leaves them null when the image metadata lacks a window),
  // using the channel's value statistics: [q1, max].
  const queryClient = useQueryClient();
  const [imageChannelValues, imageChannelSetters] = imageChannelCoordination;
  useEffect(() => {
    const channelsWithoutWindow = (imageLayerScopes ?? []).flatMap(layerScope => (
      (imageChannelScopesByLayer?.[layerScope] ?? []).map(channelScope => ({
        layerScope,
        channelScope,
        image: imageData?.[layerScope]?.image?.instance,
        channelValues: imageChannelValues?.[layerScope]?.[channelScope],
      }))
    )).filter(({ image, channelValues }) => (
      image
      && channelValues
      && channelValues.spatialChannelWindow == null
      && channelValues.spatialTargetC != null
    ));
    if (channelsWithoutWindow.length === 0) {
      return undefined;
    }
    let isCancelled = false;
    Promise.all(channelsWithoutWindow.map(({ image, channelValues }) => (
      image.getChannelWindow(
        queryClient, channelValues.spatialTargetC, targetZ, targetT, is3dMode,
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
    Object.values(obsSpotsUrls || {}).flat(),
    Object.values(obsPointsUrls || {}).flat(),
    Object.values(obsSegmentationsUrls || {}).flat(),
    Object.values(imageUrls || {}).flat(),
    annotationStoryUrls,
    // TODO: more urls
    // TODO: a bit of memoization
  ]);

  const [originalViewState, setOriginalViewState] = useState(null);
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

  const setSceneCameraSnapshot = useCallback((snapshot) => {
    setSpatialCameraSnapshot({ ...snapshot, metersPerUnit: sceneMetersPerUnit });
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
  const sliceBefore3d = useRef(null);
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
  const annotationTransitionProps = useAnnotationFrameTransition(
    { zoom, targetX, targetY },
    {
      zoom: annotationFrameCoordinationValues?.[CoordinationType.SPATIAL_ZOOM],
      targetX: annotationFrameCoordinationValues?.[CoordinationType.SPATIAL_TARGET_X],
      targetY: annotationFrameCoordinationValues?.[CoordinationType.SPATIAL_TARGET_Y],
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
  }) => {
    setZoom(newZoom);
    setTargetX(target[0]);
    setTargetY(target[1]);
    if (is3dMode) {
      if (target[2] !== undefined) {
        setTargetZ(target[2]);
      }
      setRotationX(newRotationX);
      setRotationOrbit(newRotationOrbit);
      // spatialOrbitAxis is a declared camera coordination type for this view,
      // so it has to round-trip through here like the rest of the camera state.
      // DeckGL does not emit it (orbitAxis is an OrbitView prop rather than part
      // of its viewState), but callers that reset the camera do supply it.
      if (newOrbitAxis !== undefined) {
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

    return [
      [totalNumPoints, 'point'],
      [totalNumSpots, 'spot'],
      [totalNumSegmentations, 'segmentation'],
      [totalNumImages, 'image'],
    ]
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

  const [hoverCoord, setHoverCoord] = useState(null);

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
   * @param {object} hoverInfo The hoverInfo object passed to the DeckGL layer's onHover callback.
   * @param {'spot'|'point'|'segmentation-polygon'|'segmentation-bitmask'|'image'} layerType
   * @param {string} layerScope
   */
  const delegateHover = useCallback((hoverInfo, layerType, layerScope) => {
    const { coordinate } = hoverInfo;
    let showAnyTooltip = false;

    const hoverData = getHoverData(hoverInfo, layerType);

    // We always iterate over everything because we want to clear
    // any highlights that are not the current hover.
    imageLayerScopes?.forEach((imageLayerScope) => {
      const { setPixelHighlight } = imageLayerCoordination?.[1]?.[imageLayerScope] || {};
      if (hoverData && layerType === 'image' && layerScope === imageLayerScope) {
        showAnyTooltip = true;
        setPixelHighlight(hoverData);
      } else {
        setPixelHighlight(null);
      }
    });

    segmentationLayerScopes?.forEach((segmentationLayerScope) => {
      const channelScopes = segmentationChannelScopesByLayer?.[segmentationLayerScope];
      channelScopes?.forEach((channelScope, channelI) => {
        const { setObsHighlight } = segmentationChannelCoordination[1][segmentationLayerScope][channelScope];
        if (hoverData && ['segmentation-bitmask', 'segmentation-polygon'].includes(layerType) && layerScope === segmentationLayerScope) {
          const channelValue = hoverData[channelI];
          let obsI = channelValue;
          if (channelValue > 0) {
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

    spotLayerScopes?.forEach((spotLayerScope) => {
      const { setObsHighlight } = spotLayerCoordination?.[1]?.[spotLayerScope] || {};
      if (hoverData && layerType === 'spot' && layerScope === spotLayerScope) {
        const obsI = hoverData;
        const { obsIndex } = obsSpotsData?.[spotLayerScope] || {};
        const obsId = obsIndex?.[obsI];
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
    pointLayerScopes?.forEach((pointLayerScope) => {
      const { setObsHighlight } = pointLayerCoordination?.[1]?.[pointLayerScope] || {};
      if (hoverData && layerType === 'point' && layerScope === pointLayerScope) {
        if (typeof hoverData === 'object' && hoverData?.pointIndex) {
          // When using Tiled layers, hoverData is an object with x, y, featureIndex, pointIndex.
          // Note: the hoverData only seems to be correct for the first tile.
          // This may be fixed in DeckGL v9.
          showAnyTooltip = true;
          setObsHighlight(hoverData.pointIndex);
        } else {
          // Not tiled.
          const obsI = hoverData;
          const { obsIndex } = obsPointsData?.[pointLayerScope] || {};
          const obsId = obsIndex?.[obsI];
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
      setHoverCoord(coordinate);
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
  const onEntitySelected = (obsId, layerScope, channelScope) => {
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
      theme={theme}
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
              width={width}
              height={height}
              theme={theme}
              spatialBackgroundTheme={spatialBackgroundTheme ?? 'dark'}
              hideTools={!isSelectable}
              rotation={[rotationX, rotationY, rotationZ]}
              setRotationX={setRotationX}
              setRotationY={setRotationY}
              setRotationZ={setRotationZ}
              targetT={targetT}
              targetZ={targetZ}
              // The camera is shared with the other 3D views (spatialBeta,
              // Neuroglancer) via the snapshot, which the view converts to
              // the units of its scene, rather than via spatialZoom etc.
              spatialCameraSnapshot={is3dMode ? spatialCameraSnapshot : null}
              setSpatialCameraSnapshot={is3dMode ? setSpatialCameraSnapshot : null}
              orbitAxis={orbitAxis}
              spatialAxisFixed={spatialAxisFixed}
              originalViewState={originalViewState}
              spatialRenderingMode={spatialRenderingMode}
              updateViewInfo={setComponentViewInfo}
              delegateHover={delegateHover}
              onEntitySelected={onEntitySelected}
              onVolumeLoadingUpdate={handleVolumeLoadingUpdate}
              volumeZReduction={volumeZReduction}
              volumeMaxConcurrentBrickRequests={maxConcurrentBrickRequests}
              volumeProgressiveLoading={isProgressiveLoadingEnabled}
              obsPoints={obsPointsData}
              pointLayerScopes={pointLayerScopes}
              pointLayerCoordination={pointLayerCoordination}
              pointMultiObsLabels={pointMultiObsLabelsData}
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
            />
          ) : (
            <SpatialThreeAdapter
              ref={threeRef}
              uuid={uuid}
              width={width}
              height={height}
              theme={theme}
              hideTools={!isSelectable}
              rotation={[rotationX, rotationY, rotationZ]}
              setRotationX={setRotationX}
              setRotationY={setRotationY}
              setRotationZ={setRotationZ}
              targetT={targetT}
              targetZ={targetZ}
              viewState={isValidViewState ? ({
                zoom,
                target: [targetX, targetY, targetZ],
                rotationX,
                rotationOrbit,
              }) : DEFAULT_VIEW_STATE}
              orbitAxis={orbitAxis}
              spatialAxisFixed={spatialAxisFixed}
              setViewState={isValidViewState ? setViewState : SET_VIEW_STATE_NOOP}
              originalViewState={originalViewState}
              spatialRenderingMode={spatialRenderingMode}
              updateViewInfo={setComponentViewInfo}
              delegateHover={delegateHover}
              onEntitySelected={onEntitySelected}
              obsPoints={obsPointsData}
              pointLayerScopes={pointLayerScopes}
              pointLayerCoordination={pointLayerCoordination}
              pointMultiObsLabels={pointMultiObsLabelsData}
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
              rotationX,
              rotationOrbit,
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
            setSpatialCameraSnapshot={hasSpatialCameraSnapshot ? setSceneCameraSnapshot : null}
            annotationShapes={annotationShapes}
            annotationOverlayVisible={annotationOverlayVisible}
            annotationSemanticZoom={annotationSemanticZoom}
            // Synced to Neuroglancer: recenter asks NG to restore its home camera (snapshot follows).
            onRequestCameraReset={hasSpatialCameraSnapshot ? requestCameraReset : undefined}
            {...annotationEditingProps}
          />
        )
      }
      {!disableTooltip && (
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
