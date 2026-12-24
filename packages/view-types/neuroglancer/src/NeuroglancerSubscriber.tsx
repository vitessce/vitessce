/* eslint-disable max-len */
/* eslint-disable no-unused-vars */
import React, { useCallback, useMemo, useRef, useEffect, useState, useReducer } from 'react';
import { isEqual, throttle } from 'lodash-es';
import {
  TitleInfo,
  useReady,
  useInitialCoordination,
  useCoordination,
  useCoordinationScopes,
  useCoordinationScopesBy,
  useComplexCoordination,
  useMultiCoordinationScopesNonNull,
  useMultiCoordinationScopesSecondaryNonNull,
  useComplexCoordinationSecondary,
  useLoaders,
  useMergeCoordination,
  useMultiObsPoints,
  usePointMultiObsFeatureMatrixIndices,
  useMultiObsSegmentations,
  useSetComponentHover,
  useSegmentationMultiFeatureSelection,
  useSegmentationMultiObsFeatureMatrixIndices,
  useSegmentationMultiObsSets,
  useSegmentationMultiObsColors,
  useSegmentationMultiObsLocations,
  useGridItemSize,
  useMemoCustomComparison,
  useMultiImages,
  useAggregatedNormalizedExpressionDataForChannels,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import {
  ViewHelpMapping,
  ViewType,
  CoordinationType,
  COMPONENT_COORDINATION_TYPES,
} from '@vitessce/constants-internal';
import { Chip, Tooltip } from '@vitessce/styles';
import { ToolMenu } from '@vitessce/gl';
import {
  mergeObsSets, getCellColors, setObsSelection, colorArrayToString as rgbToHex,
} from '@vitessce/sets-utils';
import { MultiLegend } from '@vitessce/legend';
import type { CoordinationValueOf } from '@vitessce/schemas';
import type { SetsTreeNode } from '@vitessce/types';
import { commaNumber, pluralize } from '@vitessce/utils';
import { NeuroglancerComp } from './Neuroglancer.js';
import type { AnnotationSourceInfo, CameraPatch, CellColorMapping } from './ReactNeuroglancer.js';
import {
  useNeuroglancerViewerState,
  getSegmentationCentroidSources,
  sanitizeNgCameraState,
  getObsSetColumnsByName,
  CENTROID_POINT_STROKE_WIDTH,
  countSelectedObs,
  getDefaultCrossSectionScale,
  getNgInfoFromImageWrapper,
} from './data-hook-ng-utils.js';
import { DEFAULT_POINT_MARKER_SIZE } from './shader-utils.js';
import {
  getCentroidOverlaySpecs,
  buildCentroidOverlayLayers,
  isCentroidOverlayLayer,
} from './centroids-overlay.js';

import { customIsEqualForCellColors } from './use-memo-custom-equals.js';
import NeuroglancerTooltipSubscriber from './NeuroglancerTooltipSubscriber.js';
import { useStyles } from './styles.js';
import {
  eulerToQuaternion,
  valueGreaterThanEpsilon,
  nearEq,
  multiplyQuat,
  deg2rad,
  Q_Y_UP,
  applyColormap,
  parseAnnotationChunkSegmentsWithPositions,
  GREY_HEX,
  remapCellColors,
  autoColorForId,
  reuseIfShallowEqual,
  getAnnotationPropertyIndices,
  parseAnnotationById,
  ngMetersPerUnit,
  getVisibleAnnotationChunks,
  getMatrixRowIndices,
  isFiniteNumber,
} from './utils.js';
import NeuroglancerOptions from './NeuroglancerOptions.js';
import type { AnnotationEntry, AnnotationLayout, AnnotationSerializer } from './utils.js';
import type { CentroidSource } from './data-hook-ng-utils.js';
import {
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
} from './coordination-parameters.js';
import type {
  ByChannel, ByLayer, MatrixIndicesData, NgAnnotationInfo, NgDimensions, ObsColorsData,
  ObsLocationsData, ObsSetsData, PointsLayerData, SegmentationChannelValues,
  ImageLayerData,
  SegmentationsLayerData,
} from './types.js';

type ChannelAggregationInput = Parameters<
  typeof useAggregatedNormalizedExpressionDataForChannels
>[0];
type SpatialCameraSnapshot = NonNullable<CoordinationValueOf<'spatialCameraSnapshot'>>;
// The info JSON of a centroid layer, with its source URL.
type CentroidAnnotationInfo = NgAnnotationInfo & { url: string; segmentIdProp?: string | null };
type AnnotationTransform = Omit<AnnotationSourceInfo, 'layerName'>;
type ChunkCoord = ReturnType<typeof getVisibleAnnotationChunks>[number];
type ThrottledUpdate = ReturnType<typeof throttle<() => Promise<void>>>;
// Cell colors (keyed by cell ID) of each channel of a segmentation layer.
type LayerColorMapping = {
  colorsByChannel: Record<string, Record<string, string>>;
  opacity?: number;
  defaultColor?: string;
  // Set only when "hide unselected" is active (unselected opacity 0 + a set selection).
  visibleMeshIds?: Set<string>;
};
type LayerCellColors = NonNullable<CellColorMapping[string]> & {
  visibleMeshIds: Set<string> | null;
};

/** The URL of an obsSets loader that reads a CSV file, which can carry the MeshID/CellID columns. */
function getCsvUrl(loader: object): string | null {
  if (!('dataSource' in loader) || !('url' in loader)) return null;
  const { dataSource, url } = loader;
  const hasLoadCsv = typeof dataSource === 'object' && dataSource !== null
    && 'loadCsv' in dataSource && typeof dataSource.loadCsv === 'function';
  return hasLoadCsv && typeof url === 'string' ? url : null;
}

export type NeuroglancerSubscriberProps = Omit<ViewProps, 'uuid'> & {
  uuid: string;
  disableTooltip?: boolean;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  showAxisLines?: boolean;
  title?: string;
  subtitle?: string;
  helpText?: string;
  meshLoadProjectionScaleThreshold?: number;
  meshLoadViewportMargin?: number;
  initialNgCameraState?: Record<string, unknown> | null;
  detailMode?: boolean;
  detailUseSelection?: boolean;
  cameraZoomFactor?: number;
  viewerDimensions?: NgDimensions | null;
  meshIdColumn?: string;
  cellIdColumn?: string;
};

const ROTATION_EPS = 1e-3;
const TARGET_EPS = 0.5;
const MESH_LOAD_THRESHOLD = 100;
// Wait up to MAX_MAT_RETRIES * MAT_RETRY_DELAY_MS (5 s) for NG's view-projection matrix.
const MAX_MAT_RETRIES = 20;
const MAT_RETRY_DELAY_MS = 250;

const GUIDE_URL = 'https://vitessce.io/docs/ng-guide/';
const DEFAULT_UNSELECTED_OPACITY = 0.25;
// Culling margin on each side, as a fraction of the viewport size on that axis.
const MESH_LOAD_VIEWPORT_MARGIN = 0.25;

const LAST_INTERACTION_SOURCE = {
  vitessce: 'vitessce',
  neuroglancer: 'neuroglancer',
};

export function NeuroglancerSubscriber(props: NeuroglancerSubscriberProps) {
  const {
    uuid,
    disableTooltip = false,
    coordinationScopes: coordinationScopesRaw,
    coordinationScopesBy: coordinationScopesByRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    showAxisLines = true,
    title = 'Spatial',
    subtitle = 'Powered by Neuroglancer',
    helpText = ViewHelpMapping.NEUROGLANCER,
    meshLoadProjectionScaleThreshold,
    // Extra area around the view (for on-demand loading) in which meshes are loaded (for panning), per side,
    // as a fraction of the viewport width (x) and height (y). Default 0.25.
    meshLoadViewportMargin,
    initialNgCameraState,
    // Detail mode: render only the meshes selected (obsSets) or hovered
    // (obsHighlight) elsewhere, with an independent camera.
    detailMode = false,
    detailUseSelection = false,
    // >1: this view shows the shared camera N× more zoomed in.
    // Pan/rotation are shared via spatialCameraSnapshot; zoom keeps a fixed ratio.
    cameraZoomFactor = 1,
    // Optional global NG coordinate space, e.g.
    // { x: [1e-9, 'm'], y: [1e-9, 'm'], z: [1e-9, 'm'] }.
    // Overrides dimensions inferred from point layer transforms.
    viewerDimensions,
    // Column names in the obsSets CSV used to map mesh segment IDs <-> cell IDs.
    // If either column is missing from the CSV, IDs are assumed identical.
    meshIdColumn = 'MeshID',
    cellIdColumn = 'CellID',
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const mergeCoordination = useMergeCoordination();

  const { classes } = useStyles();

  const initialRotationPushedRef = useRef(false);
  const getViewProjectionMatRef = useRef<(() => ArrayLike<number> | undefined) | null>(null);
  // Retries while NG's perspective panel has no view-projection matrix yet.
  const matRetryCountRef = useRef(0);
  // meshId -> [x, y, z] in viewer coordinates, filled from decoded centroid chunks.
  const centroidPosByMeshIdRef = useRef(new Map<string, number[]>());
  // Latest centroid overlay specs (lasso etc.), read by updateVisibleSegments.
  const centroidOverlaySpecsRef = useRef<ReturnType<typeof getCentroidOverlaySpecs>>([]);
  // const obsIdToMeshIdRef = useRef({});
  const meshIdToCellIdRef = useRef<Record<string, string>>({});
  // TODO: maynot be needed for other dataset
  const cellIdToMeshIdRef = useRef<Record<string, string>>({});

  const lastInteractionSource = useRef<string | null>(null);
  const translationOffsetRef = useRef([0, 0, 0]);
  // Keyed by (centroid) point layer scope: { ...info JSON, url }.
  const annotationInfoByScopeRef = useRef<Record<string, CentroidAnnotationInfo>>({});
  // Keyed by centroid layer scope: { x, y, z, serializers, serializer }.
  const annotationTransformByScopeRef = useRef<Record<string, AnnotationTransform>>({});
  // Keyed by segmentation layer scope: mesh IDs currently in view.
  const visibleSegmentIdsBySegLayerRef = useRef<Record<string, string[]>>({});
  const chunkCacheRef = useRef(new Map<string, AnnotationEntry[]>());
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Track layer loading state for showing loading indicator
  const [isLayersLoaded, setIsLayersLoaded] = useState(false);
  // For overlay when meshes are loaded on demand (from NG's chunk stats)
  const [isMeshLoading, setIsMeshLoading] = useState(false);
  // True once NG reports the meshes needed for the current view as loaded.
  const [meshesLoaded, setMeshesLoaded] = useState(false);

  // Incremented whenever a centroid point layer has both its info JSON and
  // its NG chunk transform available (one bump per newly-ready layer).
  const [annotationReadyIteration, bumpAnnotationReady] = useReducer(x => x + 1, 0);
  const [csvLoaded, setCsvLoaded] = useState(false);
  const updateVisibleSegmentsThrottledRef = useRef<ThrottledUpdate | null>(null);
  // Monotonic id so a slow, stale updateVisibleSegments call can't overwrite a newer result.
  const visibleSegReqIdRef = useRef(0);
  const viewportSizeRef = useRef({ width: 0, height: 0 });
  // Counter that forces derivedViewerState to re-run when visibleSegmentIdsBySegLayerRef changes.
  // Since refs don't trigger re-renders, incrementing this value (used as a dep in the useMemo)
  // is the mechanism to propagate culling updates to the NG viewer state.
  const [latestViewerStateIteration, incrementLatestViewerStateIteration] = useReducer(x => x + 1, 0);

  // Acccount for possible meta-coordination.
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);
  const coordinationScopesBy = useCoordinationScopesBy(coordinationScopes, coordinationScopesByRaw);

  const [{
    dataset,
    obsType,
    spatialZoom,
    spatialTargetX,
    spatialTargetY,
    spatialRotationX,
    spatialRotationY,
    spatialRotationZ,
    spatialRotationOrbit,
    // spatialOrbitAxis, // always along Y-axis - not used in conversion
    embeddingType: mapping,
    obsSetColor: cellSetColor,
    obsSetSelection: cellSetSelection,
    additionalObsSets: additionalCellSets,
    obsHighlight: cellHighlight,
    spatialCameraSnapshot,
    spatialRenderingMode,
    spatialAxisLinesVisible,
    spatialBoundsVisible,
    spatialScaleBarVisible,
    spatialBackgroundTheme,
  }, {
    setSpatialCameraSnapshot,
    setSpatialAxisLinesVisible,
    setSpatialBoundsVisible,
    setSpatialScaleBarVisible,
    setSpatialBackgroundTheme,
    setAdditionalObsSets: setAdditionalCellSets,
    setObsSetColor: setCellSetColor,
    setObsColorEncoding: setCellColorEncoding,
    setObsSetSelection: setCellSetSelection,
    setObsHighlight: setCellHighlight,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.NEUROGLANCER],
    coordinationScopes,
  );

  // obsSet group name -> column name, from the obsSets file options.
  // Used to match obsSet groups to the annotation properties of the centroids.
  const obsSetColumnsByName = useMemo(() => getObsSetColumnsByName(
    Array.from((dataset ? loaders?.[dataset]?.loaders?.obsSets?.values() : undefined) ?? []),
  ), [loaders, dataset]);

  const csvUrlRef = useRef<string | null>(null);
  const csvUrl = useMemo(() => {
    if (csvUrlRef.current) return csvUrlRef.current;
    const obsSetsMap = dataset ? loaders?.[dataset]?.loaders?.obsSets : undefined;
    if (!obsSetsMap) return null;
    // Only a CSV obsSets file can carry the MeshID/CellID columns
    // (obsSets.json / anndata have none: mesh ids == cell ids).
    const url = Array.from(obsSetsMap.values()).map(getCsvUrl).find(Boolean) ?? null;
    if (url) csvUrlRef.current = url;
    return url;
  }, [loaders, dataset]);

  const [ngWidth, ngHeight, containerRef] = useGridItemSize();
  const setComponentHover = useSetComponentHover();
  const [hoverCoord, setHoverCoord] = useState<number[] | null>(null);
  const [
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
  ] = useMultiCoordinationScopesSecondaryNonNull(
    CoordinationType.SEGMENTATION_CHANNEL,
    CoordinationType.SEGMENTATION_LAYER,
    coordinationScopes,
    coordinationScopesBy,
  );

  const pointLayerScopes = useMultiCoordinationScopesNonNull(
    CoordinationType.POINT_LAYER,
    coordinationScopes,
  );

  // Image layers (image.ome-zarr): one Neuroglancer image layer per image channel.
  const [
    imageLayerScopes,
    imageChannelScopesByLayer,
  ] = useMultiCoordinationScopesSecondaryNonNull(
    CoordinationType.IMAGE_CHANNEL,
    CoordinationType.IMAGE_LAYER,
    coordinationScopes,
    coordinationScopesBy,
  );

  // Object keys are coordination scope names for imageLayer.
  const imageLayerCoordination = useComplexCoordination(
    [
      CoordinationType.FILE_UID,
      CoordinationType.IMAGE_CHANNEL,
      CoordinationType.SPATIAL_LAYER_VISIBLE,
      CoordinationType.SPATIAL_LAYER_OPACITY,
      CoordinationType.SPATIAL_LAYER_LABEL,
      CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR,
      CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
  );

  // Object keys are coordination scope names for imageChannel.
  const imageChannelCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.SPATIAL_TARGET_C,
      CoordinationType.SPATIAL_CHANNEL_VISIBLE,
      CoordinationType.SPATIAL_CHANNEL_COLOR,
      CoordinationType.SPATIAL_CHANNEL_WINDOW,
      CoordinationType.SPATIAL_CHANNEL_OPACITY,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.IMAGE_LAYER,
    CoordinationType.IMAGE_CHANNEL,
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

  // Point layer
  const pointLayerCoordination = useComplexCoordination(
    POINT_LAYER_PARAMETERS,
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );

  // Points data
  const [obsPointsDataRaw, obsPointsDataStatus, obsPointsUrls, obsPointsErrors] = useMultiObsPoints(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  // The multi-level data hooks return Record<string, unknown>.
  const obsPointsData = obsPointsDataRaw as ByLayer<PointsLayerData>;

  const [pointMultiIndicesDataRaw, pointMultiIndicesDataStatus, pointMultiIndicesDataErrors] = usePointMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const pointMultiIndicesData = pointMultiIndicesDataRaw as ByLayer<MatrixIndicesData>;

  // Images data
  const [imageDataRaw, imageDataStatus, imageUrls, imageDataErrors] = useMultiImages(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const imageData = imageDataRaw as ByLayer<ImageLayerData>;

  // Segmentations data
  const [obsSegmentationsDataRaw, obsSegmentationsDataStatus, obsSegmentationsUrls, obsSegmentationsDataErrors] = useMultiObsSegmentations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const obsSegmentationsData = obsSegmentationsDataRaw as ByLayer<SegmentationsLayerData>;

  const [obsSegmentationsSetsDataRaw, obsSegmentationsSetsDataStatus, obsSegmentationsSetsDataErrors] = useSegmentationMultiObsSets(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSegmentationsSetsData = obsSegmentationsSetsDataRaw as ByChannel<ObsSetsData>;

  // Optional: per-observation RGB colors, if an obsColors file is present.
  const [obsSegmentationsColorsDataRaw, obsSegmentationsColorsDataStatus, obsSegmentationsColorsDataErrors] = useSegmentationMultiObsColors(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSegmentationsColorsData = obsSegmentationsColorsDataRaw as ByChannel<ObsColorsData>;

  // Optional: segmentation centroids, if an obsLocations.ng-annotations file is present.
  const [obsSegmentationsLocationsDataRaw, obsSegmentationsLocationsDataStatus, obsSegmentationsLocationsDataErrors] = useSegmentationMultiObsLocations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );
  const obsSegmentationsLocationsData = obsSegmentationsLocationsDataRaw as ByChannel<ObsLocationsData>;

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

  // When multiple features are selected, combine them into a single array per channel
  // according to featureAggregationStrategy (e.g., 'first', 'last', 'sum', 'mean',
  // 'difference', a feature index, or a feature name).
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

  // Stabilize by value so an inline object prop doesn't rebuild the viewer state each render.
  const viewerDimensionsKey = viewerDimensions ? JSON.stringify(viewerDimensions) : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const viewerDimensionsOverride = useMemo(() => viewerDimensions ?? null, [viewerDimensionsKey]);

  // Obtain the Neuroglancer viewerState object.
  const initialViewerState = useNeuroglancerViewerState(
    theme,
    showAxisLines,
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    segmentationLayerCoordination,
    segmentationChannelCoordination,
    obsSegmentationsUrls,
    obsSegmentationsData,
    obsSegmentationsLocationsData,
    pointLayerScopes,
    pointLayerCoordination,
    obsPointsUrls,
    obsPointsData,
    pointMultiIndicesData,
    viewerDimensionsOverride,
    obsSegmentationsSetsData,
    obsSetColumnsByName,
    imageLayerScopes,
    imageChannelScopesByLayer,
    imageLayerCoordination,
    imageChannelCoordination,
    imageUrls,
    imageData,
    spatialRenderingMode,
  );

  // Validate the initial camera once. Invalid orientation falls back to Q_Y_UP,
  // the orientation the rotation sync produces for spatialRotation* = 0. Invalid scales fall back to
  // DEFAULT_NG_PROPS; an invalid position is dropped (derived from data instead).
  const validInitialNgCamera = useMemo(() => sanitizeNgCameraState(
    initialNgCameraState, { projectionOrientation: Q_Y_UP },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), []);
  // Only a valid position suppresses the data-derived center.
  const hasInitialNgPosition = 'position' in validInitialNgCamera;

  const [hasResolvedInitialCamera, setHasResolvedInitialCamera] = useState(hasInitialNgPosition);

  const latestViewerStateRef = useRef({
    ...initialViewerState,
    ...validInitialNgCamera,
  });

  const segmentationUrl = useMemo(() => {
    const firstScope = segmentationLayerScopes?.[0];
    return obsSegmentationsUrls?.[firstScope]?.[0]?.url ?? null;
  }, [segmentationLayerScopes, obsSegmentationsUrls]);

  // Centroids of segmentation layers/channels (from obsLocations.ng-annotations files),
  // which drive on-demand mesh culling + hover-to-cell. Kept referentially
  // stable by value, so loader results that are new containers each render
  // don't re-trigger effects downstream.
  const centroidSourcesCacheRef = useRef<CentroidSource[]>([]);
  const centroidSources = useMemo(() => {
    const next = getSegmentationCentroidSources({
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
      obsSegmentationsLocationsData,
    });
    if (!isEqual(next, centroidSourcesCacheRef.current)) {
      centroidSourcesCacheRef.current = next;
    }
    return centroidSourcesCacheRef.current;
  }, [segmentationLayerScopes, segmentationChannelScopesByLayer, obsSegmentationsLocationsData]);

  // Centroid layer scopes (for centroids, the NG layer name is used as the scope),
  // and the segmentation layers whose meshes they cull (loaded on demand).
  const centroidLayerRoles = useMemo(() => {
    const centroidToSegLayers = Object.fromEntries(
      centroidSources.map(({ name, layerScope }) => [name, [layerScope]]),
    );
    return {
      centroidScopes: centroidSources.map(({ name }) => name),
      centroidToSegLayers,
      culledSegLayerScopes: new Set(Object.values(centroidToSegLayers).flat()),
    };
  }, [centroidSources]);

  const centroidLayerUrls = useMemo(() => Object.fromEntries(
    centroidSources.map(({ name, url }) => [name, url]),
  ), [centroidSources]);

  // NG annotation layer name -> centroid layer scope.
  const pointScopeByNgLayerName = useMemo(() => Object.fromEntries(
    centroidLayerRoles.centroidScopes.map(scope => [scope, scope]),
  ), [centroidLayerRoles]);

  // NG annotation layer name -> annotation source URL, centroid layers only.
  // Used by the hover handler to resolve a picked centroid back to its mesh ID.
  const centroidAnnotationUrlsByLayerName = useMemo(() => Object.fromEntries(
    centroidLayerRoles.centroidScopes
      .filter(scope => centroidLayerUrls[scope])
      .map(scope => [scope, centroidLayerUrls[scope]]),
  ), [centroidLayerRoles, centroidLayerUrls]);

  // Contents of the precomputed `info` JSON files, fetched by the data loaders.
  // For OME-Zarr segmentations and images (read by Neuroglancer with zarr://),
  // the same shape is derived from the ImageWrapper, to center the camera.
  const segmentationInfo = useMemo(() => {
    const firstSegmentations = obsSegmentationsData?.[segmentationLayerScopes?.[0]];
    if (firstSegmentations?.neuroglancerInfo) return firstSegmentations.neuroglancerInfo;
    const instance = firstSegmentations?.obsSegmentationsType === 'bitmask'
      ? firstSegmentations.obsSegmentations?.instance
      : imageData?.[imageLayerScopes?.[0]]?.image?.instance;
    return getNgInfoFromImageWrapper(instance);
  }, [obsSegmentationsData, segmentationLayerScopes, imageData, imageLayerScopes]);

  const annotationInfoByScopeCacheRef = useRef<Record<string, NgAnnotationInfo>>({});
  const annotationInfoByScope = useMemo(() => {
    const next = Object.fromEntries([
      ...(pointLayerScopes ?? [])
        .map(scope => [scope, obsPointsData?.[scope]?.neuroglancerInfo] as const),
      ...centroidSources.map(({ name, neuroglancerInfo }) => [name, neuroglancerInfo] as const),
    ].filter((entry): entry is readonly [string, NgAnnotationInfo] => Boolean(entry[1])));
    return reuseIfShallowEqual(annotationInfoByScopeCacheRef, next);
  }, [pointLayerScopes, obsPointsData, centroidSources]);

  // Per centroid layer: which annotation property holds the mesh segment ID
  // (options.segmentIdProp; undefined -> 'id' if declared in the info).
  const segmentIdPropByScope = useMemo(() => Object.fromEntries(
    centroidSources.map(({ name, neuroglancerOptions }) => [
      name, neuroglancerOptions.segmentIdProp,
    ]),
  ), [centroidSources]);

  const derivedCenter = useMemo(() => {
    // Prefer the annotation layer's real content bounds when available --
    // the raw raster volume's declared size can span far more empty space
    // than where the actual data sits (e.g. a thin tissue section inside
    // a much taller declared Z range). Mirrors the priority order in
    // tissue-map-tools' compute_initial_camera_state (mesh bounds > point
    // annotation bounds > raw volume bounds), minus the mesh-vertex tier,
    // which would need fetching actual mesh geometry rather than a single
    // info JSON.
    // With multiple point layers, take the union of bounds -- centroid layers
    // first, falling back to all point layers (e.g. transcripts-only).
    // Assumes all point layers share one annotation coordinate space.
    const validBounds = (scopes: string[]) => scopes
      .map(scope => annotationInfoByScope[scope])
      .map(info => [info?.lower_bound, info?.upper_bound])
      .filter((b): b is number[][] => b.every(v => Array.isArray(v)
        && v.length === 3 && v.every(Number.isFinite)));
    let bounds = validBounds(centroidLayerRoles.centroidScopes);
    if (!bounds.length) bounds = validBounds(Object.keys(annotationInfoByScope));
    if (bounds.length) {
      const lower = [0, 1, 2].map(i => Math.min(...bounds.map(([lo]) => lo[i])));
      const upper = [0, 1, 2].map(i => Math.max(...bounds.map(([, up]) => up[i])));
      return lower.map((lo, i) => (lo + upper[i]) / 2);
    }
    const scale = segmentationInfo?.scales?.[0];
    const size = scale?.size;
    const voxelOffset = scale?.voxel_offset ?? [0, 0, 0];
    const resolution = scale?.resolution ?? [1, 1, 1];
    if (Array.isArray(size) && size.length === 3 && size.every(Number.isFinite)) {
      return size.map((s, i) => ((voxelOffset[i] ?? 0) + s / 2) * (resolution[i] ?? 1));
    }
    return null;
  }, [segmentationInfo, annotationInfoByScope, centroidLayerRoles]);

  useEffect(() => {
    if (hasInitialNgPosition || !segmentationUrl) {
      setHasResolvedInitialCamera(true);
      return;
    }
    if (derivedCenter) {
      latestViewerStateRef.current = {
        ...latestViewerStateRef.current,
        position: derivedCenter,
      };
      incrementLatestViewerStateIteration();
    }
    setHasResolvedInitialCamera(true);
  }, [segmentationUrl, derivedCenter, hasInitialNgPosition]);

  // 2D zoom from the volume size, unless set in the config
  // (initialNgCameraState.crossSectionScale).
  const derivedCrossSectionScale = useMemo(
    () => getDefaultCrossSectionScale(segmentationInfo),
    [segmentationInfo],
  );

  // Only for layouts with 2D panels: precomputed-only (3D) views keep their
  // camera state untouched.
  const effectiveLayout = validInitialNgCamera.layout ?? initialViewerState.layout;


  useEffect(() => {
    if ('crossSectionScale' in validInitialNgCamera || !derivedCrossSectionScale) return;
    if (effectiveLayout === '3d') return;
    latestViewerStateRef.current = {
      ...latestViewerStateRef.current,
      crossSectionScale: derivedCrossSectionScale,
    };
    incrementLatestViewerStateIteration();
  }, [derivedCrossSectionScale, validInitialNgCamera, effectiveLayout]);
  const errors = [
    ...imageDataErrors,
    ...obsPointsErrors,
    ...obsSegmentationsDataErrors,
    ...obsSegmentationsSetsDataErrors,
    ...obsSegmentationsColorsDataErrors,
    ...obsSegmentationsLocationsDataErrors,
    ...pointMultiIndicesDataErrors,
    ...segmentationMultiFeatureSelectionErrors,
    ...segmentationMultiIndicesDataErrors,
  ];

  const isReady = useReady([
    // Images
    imageDataStatus,
    // Points
    obsPointsDataStatus,
    pointMultiIndicesDataStatus,
    // Segmentations
    obsSegmentationsDataStatus,
    obsSegmentationsSetsDataStatus,
    obsSegmentationsColorsDataStatus,
    obsSegmentationsLocationsDataStatus,
    segmentationMultiFeatureSelectionStatus,
    segmentationMultiIndicesDataStatus,
  ]);

  const lastVitessceRotationRef = useRef({
    x: spatialRotationX,
    y: spatialRotationY,
    z: spatialRotationZ,
    orbit: spatialRotationOrbit,
  });

  // Track the last coord values we saw, and only mark "vitessce"
  // when *those* actually change. This prevents cell set renders
  // from spoofing the source.
  const prevCoordsRef = useRef({
    zoom: spatialZoom,
    rx: spatialRotationX,
    ry: spatialRotationY,
    rz: spatialRotationZ,
    orbit: spatialRotationOrbit,
    tx: spatialTargetX,
    ty: spatialTargetY,
  });

  // The most recent camera snapshot that was either published by this view
  // or already applied to it. Used to ignore our own writes when they
  // come back to us via the coordination space.
  const lastSeenCameraSnapshotRef = useRef<SpatialCameraSnapshot | null>(null);
  const spatialBetaJustPushedRef = useRef(false);

  // Sync in the reverse direction (spatialBeta -> NG), for direct dragging
  // inside spatialBeta's own panel. The snapshot is shared via the
  // spatialCameraSnapshot coordination type.
  // Only respected when the linked spatialRenderingMode is '3D',
  // matching the corresponding check in SpatialSubscriber.
  const is3dMode = spatialRenderingMode === '3D';
  // Allow the detail NG view to have synced camera
  const fromNeuroglancer = spatialCameraSnapshot?.source === 'neuroglancer';
  const hasSpatialCameraSnapshot = Boolean(spatialCameraSnapshot) && (fromNeuroglancer || is3dMode);
  useEffect(() => {
    if (detailMode) return;
    if (!spatialCameraSnapshot || !hasSpatialCameraSnapshot) return;
    if (spatialCameraSnapshot === lastSeenCameraSnapshotRef.current) return;
    lastSeenCameraSnapshotRef.current = spatialCameraSnapshot;

    const { quaternion } = spatialCameraSnapshot;
    let { position, projectionScale } = spatialCameraSnapshot;
    if (!Array.isArray(position) || !Array.isArray(quaternion)) return;
    // Convert an incoming snapshot (e.g. from spatialBeta, in µm scene units)
    // into NG's coordinate units. Skipped if either side's unit is unknown.
    const ownMpu = ngMetersPerUnit(latestViewerStateRef.current?.dimensions);
    const inMpu = spatialCameraSnapshot.metersPerUnit;
    if (ownMpu && inMpu && ownMpu !== inMpu) {
      const k = inMpu / ownMpu;
      position = position.map(p => p * k);
      projectionScale *= k;
    }
    // The snapshot quaternion lives in the Q_Y_UP-flipped frame (see the
    // matching multiplyQuat(..., Q_Y_UP) applied when publishing NG's state
    // in handleStateUpdate below). Q_Y_UP is self-inverse, so
    // applying it again un-does that flip before pushing back into NG.
    const unflipped = multiplyQuat(quaternion, Q_Y_UP);

    lastInteractionSource.current = LAST_INTERACTION_SOURCE.vitessce;
    spatialBetaJustPushedRef.current = true;
    latestViewerStateRef.current = {
      ...latestViewerStateRef.current,
      position,
      projectionOrientation: unflipped,
      projectionScale: Number.isFinite(projectionScale)
        ? projectionScale / cameraZoomFactor
        : latestViewerStateRef.current.projectionScale,
    };
    incrementLatestViewerStateIteration();
  }, [spatialCameraSnapshot, hasSpatialCameraSnapshot, detailMode, cameraZoomFactor]);

  // Segmentation layers that have meshes (an obsSegmentations file with a URL).
  // Layers without meshes only render their centroids, which are colored in
  // the annotation shader from enum properties, so they need no per-segment
  // colors -- building those for millions of centroids slows the app
  const meshLayerScopesKey = (segmentationLayerScopes ?? [])
    .filter(layerScope => obsSegmentationsUrls?.[layerScope]?.[0]?.url)
    .join(',');

  const segmentationColorMapping = useMemoCustomComparison(() => {
    // TODO: ultimately, segmentationColorMapping becomes cellColorMapping, and makes its way into the viewerState.
    // It may make sense to merge the multiple useMemoCustomComparisons upstream of derivedViewerState into one.
    // This would complicate the comparison function, but the multiple separate useMemos are not really necessary.
    const result: Record<string, LayerColorMapping> = {};
    const meshLayerScopes = new Set(meshLayerScopesKey.split(','));
    segmentationLayerScopes?.forEach((layerScope) => {
      const layerResult: LayerColorMapping = { colorsByChannel: {} };
      result[layerScope] = layerResult;
      if (!meshLayerScopes.has(layerScope)) {
        // Centroid-only layer: nothing to color per segment.
        return;
      }
      segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        // Prefer obsFeatureMatrix.obsIndex from segmentationMultiIndicesData,
        // but fall back to obsSets.obsIndex if not available.
        const { obsSets: layerSets, obsIndex: layerIndexFromSets } = obsSegmentationsSetsData
          ?.[layerScope]?.[channelScope] || {};
        const { obsIndex: layerIndexFromMatrix } = segmentationMultiIndicesData
          ?.[layerScope]?.[channelScope] || {};
        const { obsIndex: layerIndexFromColors, obsColorMap } = obsSegmentationsColorsData
          ?.[layerScope]?.[channelScope] || {};
          // Set coloring must cover every cell in the sets, not only those in the
        // feature matrix (e.g. cells excluded from quantification).
        const channelEncoding = segmentationChannelCoordination?.[0]
          ?.[layerScope]?.[channelScope]?.obsColorEncoding;

        // Prefer the observation index from obsFeatureMatrix,
        // then from the per-observation colors,
        // and finally, if neither of those are provided, from obsSets.
        const rawLayerIndex = (channelEncoding === 'cellSetSelection' && layerIndexFromSets)
          ? layerIndexFromSets
          : (layerIndexFromMatrix ?? layerIndexFromColors ?? layerIndexFromSets ?? null);
        // obsFeatureMatrix's own index can carry a dataset-specific prefix
        // (e.g. "F8iia-quantification3_1") for the same segment IDs NG's
        // own mesh/segments use in plain numeric form ("1") -- normalize so
        // every downstream consumer (idsToColor, knownIdSet, cellColors
        // lookups) works with one consistent id per segment, matching the
        // same stripping already applied in the geneSelection branch below.
        const layerIndex = rawLayerIndex
          ? Array.from(new Set(rawLayerIndex.map(id => String(id).replace(/^.*_/, ''))))
          : rawLayerIndex;
        const idsToColor = layerIndex;
        const knownIdSet = new Set((layerIndex ?? []).map(String));

        const {
          obsSetColor,
          obsColorEncoding,
          obsSetSelection,
          additionalObsSets,
          spatialChannelColor,
          spatialChannelOpacity,
          featureValueColormap,
          featureValueColormapRange,
        } = segmentationChannelCoordination[0][layerScope][channelScope];

        // Applies the explicit segmentColors override (if any) on top of
        // whatever colors were computed, then commits to `result`.
        const finalizeChannelColors = (
          ngCellColors: Record<string, string>, opacity: number | null, defaultColor?: string,
        ) => {
          const merged = ngCellColors;
          // Store hex as default even if no layerIndex
          // so applyColorsAndVisibility knows the intended color
          // TODO: Remove remapping when Meshid/cellID mismatch is fixed
          layerResult.colorsByChannel[channelScope] = remapCellColors(merged, cellIdToMeshIdRef);
          layerResult.opacity = opacity ?? 1.0;
          if (defaultColor !== undefined) {
            layerResult.defaultColor = defaultColor;
          }
        };

        if (obsColorEncoding === 'obsColors') {
          // Each segment gets its own color, from the obsColors data type.
          if (obsColorMap && idsToColor) {
            const ngCellColors: Record<string, string> = {};
            idsToColor.forEach((id) => {
              if (knownIdSet.has(String(id))) {
                const color = obsColorMap.get(id);
                if (color) {
                  ngCellColors[id] = rgbToHex(color);
                } else {
                  // Not part of obsColors at all - use a default grey.
                  ngCellColors[id] = GREY_HEX;
                }
              }
            });
            finalizeChannelColors(ngCellColors, spatialChannelOpacity);
          } else if (idsToColor) {
            // No obsColors data available yet (e.g. still loading, or none
            // provided) -- fall back to flat grey for every
            // known segment rather than leaving colors unset entirely.
            const ngCellColors: Record<string, string> = {};
            idsToColor.forEach((id) => {
              if (knownIdSet.has(String(id))) {
                ngCellColors[id] = GREY_HEX;
              }
            });
            finalizeChannelColors(ngCellColors, spatialChannelOpacity, GREY_HEX);
          }
        } else if (obsColorEncoding === 'spatialChannelColor') {
          // All segments get the same static channel color
          const hex = spatialChannelColor ? rgbToHex(spatialChannelColor) : autoColorForId(layerScope + channelScope);
          if (spatialChannelColor) {
            const ngCellColors: Record<string, string> = {};
            if (layerIndex) {
              // Has obs sets — use layerIndex for IDs
              if (obsSetSelection && obsSetSelection.length > 0) {
                const mergedCellSets = mergeObsSets(layerSets, additionalObsSets);
                const selectedIds = new Set<string>();
                obsSetSelection.forEach((setPath) => {
                  const rootNode = mergedCellSets?.tree?.find(n => n.name === setPath[0]);
                  const leafNode = setPath.length > 1
                    ? rootNode?.children?.find(n => n.name === setPath[1])
                    : rootNode;
                  leafNode?.set?.forEach(([id]) => selectedIds.add(String(id)));
                });
                layerIndex.forEach((id) => {
                  if (selectedIds.has(String(id))) {
                    ngCellColors[id] = hex;
                  }
                });
              } else {
                // null or empty selection - show ALL segments
                layerIndex.forEach((id) => {
                  ngCellColors[id] = hex;
                });
              }
            }
            finalizeChannelColors(ngCellColors, spatialChannelOpacity, hex);
          }
        } else if (obsColorEncoding === 'geneSelection') {
          // For NG mesh segmentations, obsIndex comes from obsSegmentationsSetsData
          const instanceObsIndex = obsSegmentationsSetsData
            ?.[layerScope]?.[channelScope]?.obsIndex;
          const restrictedObsIndex = instanceObsIndex?.filter(id => knownIdSet.has(String(id)));
          const matrixObsIndex = segmentationMultiIndicesData
            ?.[layerScope]?.[channelScope]?.obsIndex;
          // Already aggregated across the selected features (featureAggregationStrategy).
          const expressionValues = segmentationMultiExpressionNormDataAggregated
            ?.[layerScope]?.[channelScope]?.[0];
          if (restrictedObsIndex && matrixObsIndex && expressionValues) {
            // matrixObsIndex uses 'MIS_X' format, instanceObsIndex uses 'X'.
            const toMatrixIndex = getMatrixRowIndices(restrictedObsIndex, matrixObsIndex);
            const [low, high] = featureValueColormapRange ?? [0, 1];
            const ngCellColors: Record<string, string> = {};
            restrictedObsIndex.forEach((id, i) => {
              const rowIndex = toMatrixIndex[i];
              const rawVal = (rowIndex === undefined ? undefined : expressionValues[rowIndex]) ?? 0;
              // Uint8Array values are 0-255, already normalized — convert to 0-1
              const t = rawVal / 255;
              // Apply colormapRange scaling
              const tScaled = (t - low) / Math.max(high - low, 0.0001);
              const tClamped = Math.max(0, Math.min(1, tScaled));
              const color = applyColormap(featureValueColormap ?? 'viridis', tClamped);
              ngCellColors[id] = rgbToHex(color);
            });
            finalizeChannelColors(ngCellColors, spatialChannelOpacity);
          } else if (restrictedObsIndex) {
            // No expression data available — use default color for all segments
            const fallbackColor = spatialChannelColor ? rgbToHex(spatialChannelColor) : GREY_HEX;
            const ngCellColors: Record<string, string> = {};
            restrictedObsIndex.forEach((id) => {
              ngCellColors[id] = fallbackColor;
            });
            finalizeChannelColors(ngCellColors, spatialChannelOpacity);
          }
        } else if (layerSets && layerIndex) {
          // cellSetSelection encoding — color by obs set membership
          const mergedCellSets = mergeObsSets(layerSets, additionalObsSets);
          const cellColors = getCellColors({
            cellSets: mergedCellSets,
            cellSetSelection: obsSetSelection,
            cellSetColor: obsSetColor,
            obsIndex: layerIndex,
            theme,
          });
          const ngCellColors: Record<string, string> = {};
          const selectedCellIds: string[] = [];
          // cellColors is a Map keyed by segment ID
          layerIndex.forEach((id) => {
            if (knownIdSet.has(String(id))) {
              const color = cellColors.get(String(id));
              if (color) {
                ngCellColors[id] = rgbToHex(color);
                selectedCellIds.push(id);
              } else {
                // Not part of obsSets at all — auto-color deterministically.
                ngCellColors[id] = GREY_HEX;
              }
            }
          });
          finalizeChannelColors(ngCellColors, spatialChannelOpacity);
          // Hide unselected meshes when unselected opacity is 0 (NG can't fade individual segments).
          const { spatialLayerOpacityUnselected } = segmentationChannelCoordination[0][layerScope][channelScope];
          // An empty selection ([]) must hide everything too; only a null/undefined
          // (not yet initialized) selection shows all meshes.
          if (spatialLayerOpacityUnselected === 0 && Array.isArray(obsSetSelection)) {
            // Same cell -> mesh id remap as remapCellColors.
            layerResult.visibleMeshIds = new Set(
              selectedCellIds.map(id => String(cellIdToMeshIdRef.current?.[String(id)] ?? id)),
            );
          }
        }
      });
    });
    return result;
  }, {
    // The dependencies for the comparison,
    // used by the custom equality function.
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    obsSegmentationsSetsData,
    obsSegmentationsColorsData,
    segmentationChannelCoordination,
    theme,
    segmentationMultiExpressionNormData: segmentationMultiExpressionNormDataAggregated,
    segmentationMultiIndicesData,
    csvLoaded,
    meshLayerScopesKey,
  }, customIsEqualForCellColors);

  // TODO: For debugging in console uncomment
  // useEffect(() => {
  //   // eslint-disable-next-line no-underscore-dangle
  //   window.__chunkCache = chunkCacheRef.current;
  // }, []);

  useEffect(() => {
    if (!csvUrl) return;
    fetch(csvUrl)
      .then(r => r.text())
      .then((text) => {
        // Tolerate CRLF line endings and quoted fields.
        const clean = (v: string | undefined) => v?.trim().replace(/^"(.*)"$/, '$1');
        const lines = text.split(/\r?\n/);
        const header = lines[0].split(',').map(clean);
        const meshIdIdx = header.indexOf(meshIdColumn);
        const cellIdIdx = header.indexOf(cellIdColumn);
        if (meshIdIdx < 0 || cellIdIdx < 0) {
          // No MeshID/CellID pair: mesh IDs and cell IDs are assumed identical.
          setCsvLoaded(true);
          return;
        }
        const meshMap: Record<string, string> = {};
        const cellMap: Record<string, string> = {};
        lines.slice(1).forEach((l) => {
          const cols = l.split(',');
          const meshId = clean(cols[meshIdIdx]);
          const cellId = clean(cols[cellIdIdx]);
          if (meshId && cellId) {
            meshMap[meshId] = cellId;
            cellMap[cellId] = meshId; // ← add reverse map
          }
        });
        meshIdToCellIdRef.current = meshMap;
        cellIdToMeshIdRef.current = cellMap;
        setCsvLoaded(true);
        // TODO: For debugging
        // window.__meshIdToCellId = meshIdToCellIdRef.current;
        // window.__cellIdToMeshIdRef = cellIdToMeshIdRef.current
      })
      .catch(() => setCsvLoaded(true)); // no map: mesh ids == cell ids
  }, [csvUrl, meshIdColumn, cellIdColumn]);

  // clear cache when annotation source changes
  useEffect(() => {
    chunkCacheRef.current.clear();
  }, [centroidSources]);

  // Keep ref in sync with latest dimensions
  useEffect(() => {
    if (ngWidth && ngHeight) {
      viewportSizeRef.current = { width: ngWidth, height: ngHeight };
    }
  }, [ngWidth, ngHeight]);

  // Fallback: directly observe the container's own size.
  // The shared/global grid-resize signal (useGridItemSize) can race with this
  // view's mount order relative to sibling views, leaving viewportSizeRef
  // stuck at {0, 0} until an unrelated resize event happens to fire again.
  // A local ResizeObserver guarantees we get real dimensions as soon as
  // this container has a layout size, regardless of that timing.
  const setContainerNode = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node; // keep useGridItemSize's internal logic in sync
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
    if (node) {
      // Seed synchronously in case the first ResizeObserver callback is delayed,
      // so updateVisibleSegments doesn't wait an extra tick for real dimensions.
      const rect = node.getBoundingClientRect();
      if (rect.width && rect.height) {
        viewportSizeRef.current = { width: rect.width, height: rect.height };
      }
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (width && height) {
          viewportSizeRef.current = { width, height };
        }
      });
      observer.observe(node);
      resizeObserverRef.current = observer;
    }
  }, [containerRef]);

  // Core viewport culling function — determines which mesh segments are visible
  // in the current camera view and updates visibleSegmentIdsBySegLayerRef accordingly.
  // Note: When loading overlay stops after zooming, the meshes appears after some time as fetching takes time
  /**
   ** Following are the steps/Pseudocode that provide the on-demand-mesh-loading
      Zoom in past threshold
      updateVisibleSegments() fires (throttled 500ms)
      Use the spatial index to pick, at every spatial level, only the chunks whose
      bounding box projects into the (margin-extended) viewport; fetch those (cached)
      Parse binary to array of { id, x, y, z, ... } per point
      Deduplicate by id across LOD levels
      Project each centroid through NG's view-projection matrix to screen pixels
      Keep only centroids within [-marginX, ngWidth+marginX] × [-marginY, ngHeight+marginY]
      visibleSegmentIdsBySegLayerRef[segLayer] = surviving IDs (per centroid layer, routed by obsType)
      Increment latestViewerStateIteration, derivedViewerState re-runs
      derivedViewerState puts IDs into segmentation layer's segments array
      componentDidUpdate in ReactNeuroglancer.js detects segments changed and calls restoreState({ layers })
      NG receives updated segments and fetches and renders meshes for those IDs
   */
  const updateVisibleSegments = useCallback(async () => {
    // TODO: For Debugging
    // if (window.__disableCulling) return;
    if (detailMode) return;
    if (!segmentationLayerScopes?.length) return;
    const reqId = ++visibleSegReqIdRef.current;
    const { centroidToSegLayers } = centroidLayerRoles;
    const infoByScope = annotationInfoByScopeRef.current;
    const transformByScope = annotationTransformByScopeRef.current;
    // Only centroid layers that have both info JSON and NG chunk transform.
    const readyScopes = Object.keys(infoByScope)
      .filter(scope => centroidToSegLayers[scope] && transformByScope[scope]);
    if (!readyScopes.length) return;

    const { position, projectionScale } = latestViewerStateRef.current;
    if (!position || !projectionScale) return;

    // Commit per-segmentation-layer visible IDs; only bump NG state on real change.
    // Returns the number of newly-added IDs across all segmentation layers.
    const commitVisibleIds = (nextBySegLayer: Record<string, string[]>) => {
      const prevBySegLayer = visibleSegmentIdsBySegLayerRef.current ?? {};
      const segLayers = new Set([...Object.keys(prevBySegLayer), ...Object.keys(nextBySegLayer)]);
      let changed = false;
      let added = 0;
      segLayers.forEach((segLayer) => {
        const prevIds = prevBySegLayer[segLayer] ?? [];
        const nextIds = nextBySegLayer[segLayer] ?? [];
        const prevSet = new Set(prevIds);
        added += nextIds.filter(id => !prevSet.has(id)).length;
        if ([...prevIds].sort().join(',') !== [...nextIds].sort().join(',')) changed = true;
      });
      if (changed) {
        visibleSegmentIdsBySegLayerRef.current = nextBySegLayer;
        incrementLatestViewerStateIteration();
      }
      return added;
    };

    // Threshold check - too zoomed out, clear segments. If an overlay set is
    // selected, still fetch centroid positions for it (no meshes are loaded).
    const maxProjectionScale = meshLoadProjectionScaleThreshold ?? MESH_LOAD_THRESHOLD;
    const aboveThreshold = projectionScale > maxProjectionScale;
    const needsOverlayPositions = centroidOverlaySpecsRef.current.length > 0;
    if (aboveThreshold) {
      commitVisibleIds({});
      if (!needsOverlayPositions) return;
    }
    const { width, height } = viewportSizeRef.current;
    if (!width || !height) return;
    // Current view-projection matrix from the NG panel. It is missing until the
    // perspective panel has rendered once; culling without it would load every
    // mesh, so retry shortly instead.
    const mat = getViewProjectionMatRef.current?.();
    if (!mat) {
      if (matRetryCountRef.current < MAX_MAT_RETRIES) {
        matRetryCountRef.current += 1;
        setTimeout(() => updateVisibleSegmentsThrottledRef.current?.(), MAT_RETRY_DELAY_MS);
      } else {
        console.warn('[updateVisibleSegments] No viewProjectionMatrix from Neuroglancer; meshes not loaded.');
      }
      return;
    }
    matRetryCountRef.current = 0;
    // Extend the viewport on each side (to allow mesh-loading when panning around),
    // per axis: a margin from the larger side would be several view heights tall
    // in a wide, short panel and pull in nearly every centroid.
    const marginFraction = meshLoadViewportMargin ?? MESH_LOAD_VIEWPORT_MARGIN;
    const margin = { x: width * marginFraction, y: height * marginFraction };

    const fetchChunkWithPositions = async (
      cellsInfoUrl: string, serializer: AnnotationSerializer, layout: AnnotationLayout,
      { level, cx, cy, cz }: ChunkCoord,
    ): Promise<AnnotationEntry[]> => {
      const chunkUrl = `${cellsInfoUrl}/${level}/${cx}_${cy}_${cz}`;
      const cacheKey = `${chunkUrl}#${layout.segmentIdProp}`;
      const cached = chunkCacheRef.current.get(cacheKey);
      if (cached) return cached;
      try {
        const res = await fetch(chunkUrl);
        if (!res.ok) {
          chunkCacheRef.current.set(cacheKey, []);
          return [];
        }
        const buffer = await res.arrayBuffer();
        const entries = parseAnnotationChunkSegmentsWithPositions(buffer, serializer, layout);
        chunkCacheRef.current.set(cacheKey, entries);
        return entries;
      } catch (e) {
        chunkCacheRef.current.set(cacheKey, []);
        return [];
      }
    };
    // Fetch the spatial-index chunks of one centroid layer that intersect the
    // view (at every level), deduplicated by mesh ID across LOD levels.
    const collectEntriesForScope = async (scope: string) => {
      const info = infoByScope[scope];
      const { serializers, serializer: defaultSerializer } = transformByScope[scope];
      // serializers is indexed by NG AnnotationType (makeAnnotationPropertySerializers
      // in neuroglancer/annotation/index.js); POINT === 0.
      const serializer = serializers?.[0] ?? defaultSerializer;
      if (!serializer || !Array.isArray(info.spatial)) return [];
      // Property names/positions come from the annotation info, not hardcoded indices.
      const layout = getAnnotationPropertyIndices(info, { segmentIdProp: info.segmentIdProp });
      if (layout.segmentIdIndex < 0) {
        console.warn(
          `[updateVisibleSegments] No segment ID property found for centroid layer "${scope}" `
          + `(properties: ${layout.propertyIds.join(', ') || 'none'}). `
          + 'Set options.segmentIdProp on the obsLocations.ng-annotations file.',
        );
        return [];
      }
      const chunkCoords = getVisibleAnnotationChunks(
        info, transformByScope[scope], mat, width, height, margin,
      );
      const results = await Promise.all(
        chunkCoords.map(c => fetchChunkWithPositions(info.url, serializer, layout, c)),
      );
      const seenIds = new Set<string>();
      return results.flat().filter(({ id }) => {
        if (seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      });
    };

    try {
      const entriesByScope = await Promise.all(readyScopes.map(collectEntriesForScope));
      // A newer call (e.g. zoomed out past the threshold) has started since; drop this result.
      if (reqId !== visibleSegReqIdRef.current) return;

      const nextBySegLayer: Record<string, string[]> = {};
      let addedPositions = 0;
      readyScopes.forEach((scope, i) => {
        const allEntries = entriesByScope[i];
        const transform = transformByScope[scope];
        // Positions for crosshairs when the highlight comes from another view,
        // and for the centroid overlay.
        allEntries.forEach(({ id, x, y, z }) => {
          if (!centroidPosByMeshIdRef.current.has(String(id))) addedPositions += 1;
          centroidPosByMeshIdRef.current.set(
            String(id),
            [x / transform.x, y / transform.y, (z || 0) / transform.z],
          );
        });

        // Screen-space culling: project each centroid from annotation space
        // to screen pixels and keep only those within the viewport bounds.
        const visibleEntries = allEntries.filter(({ x, y, z }) => {
          // Annotation to viewer coordinates (per-layer transform)
          const vx = x / transform.x;
          const vy = y / transform.y;
          const vz = (z || 0) / transform.z;
          // Project to clip space (column-major matrix)
          const cx = mat[0] * vx + mat[4] * vy + mat[8] * vz + mat[12];
          const cy = mat[1] * vx + mat[5] * vy + mat[9] * vz + mat[13];
          const cw = mat[3] * vx + mat[7] * vy + mat[11] * vz + mat[15];
          // Perspective divide to screen pixels
          const screenX = ((cx / cw) + 1) * 0.5 * width;
          const screenY = (1 - (cy / cw)) * 0.5 * height;
          return screenX >= -margin.x && screenX <= width + margin.x
            && screenY >= -margin.y && screenY <= height + margin.y;
        });

        // Route this centroid layer's visible IDs to every segmentation layer
        // it is the centroid source for (matched by obsType).
        centroidToSegLayers[scope].forEach((segLayer) => {
          const merged = new Set(nextBySegLayer[segLayer] ?? []);
          visibleEntries.forEach(({ id }) => merged.add(id));
          nextBySegLayer[segLayer] = Array.from(merged);
        });
      });
      // The "Loading meshes..." chip follows NG's chunk statistics (onMeshLoadingChange).
      // Above the threshold only positions were wanted: keep segments cleared.
      if (!aboveThreshold) commitVisibleIds(nextBySegLayer);
      // New positions: re-derive state so the overlay picks them up.
      if (addedPositions > 0 && needsOverlayPositions) incrementLatestViewerStateIteration();
    } catch (e) {
      console.warn('[updateVisibleSegments] error:', e);
    }
  }, [segmentationLayerScopes, centroidLayerRoles, meshLoadProjectionScaleThreshold, meshLoadViewportMargin, detailMode]);

  useEffect(() => {
    updateVisibleSegmentsThrottledRef.current = throttle(updateVisibleSegments, 500);
    return () => updateVisibleSegmentsThrottledRef.current?.cancel();
  }, [updateVisibleSegments]);

  useEffect(() => {
    const prevNgCameraState = {
      position: latestViewerStateRef.current.position,
      projectionOrientation: latestViewerStateRef.current.projectionOrientation,
      projectionScale: latestViewerStateRef.current.projectionScale,
      crossSectionScale: latestViewerStateRef.current.crossSectionScale,
    };
    latestViewerStateRef.current = {
      ...initialViewerState,
      // A layout from the config (initialNgCameraState.layout) takes precedence
      // over the data-derived default (getDefaultNgLayout).
      ...(validInitialNgCamera.layout ? { layout: validInitialNgCamera.layout } : {}),
      ...prevNgCameraState,
    };
    // Force a re-render by incrementing a piece of state.
    // This works because we have made latestViewerStateIteration
    // a dependency for derivedViewerState, triggering the useMemo downstream.
    incrementLatestViewerStateIteration();
  }, [initialViewerState, validInitialNgCamera]);

  // True when at least one centroid layer (obsType matches a segmentation
  // channel) has a source URL -- i.e., on-demand mesh culling is active for
  // at least one segmentation layer. Transcript-only point layers never set this.
  const hasCentroidLayers = useMemo(
    () => centroidLayerRoles.centroidScopes.some(scope => centroidLayerUrls[scope]),
    [centroidLayerRoles, centroidLayerUrls],
  );

  // Annotation info (<url>/info) for each centroid layer, along with its URL,
  // used to fetch spatial chunk files for viewport culling.

  // Scopes that have already been signalled as ready (info + transform).
  // Bumping is idempotent per scope: re-running the effects below with
  // unchanged data must never trigger another render (avoids an update loop).
  const readyCentroidScopesRef = useRef(new Set<string>());
  const markScopeReadyIfComplete = useCallback((scope: string) => {
    if (readyCentroidScopesRef.current.has(scope)) return;
    if (annotationInfoByScopeRef.current[scope] && annotationTransformByScopeRef.current[scope]) {
      readyCentroidScopesRef.current.add(scope);
      bumpAnnotationReady();
    }
  }, []);

  useEffect(() => {
    const prev = annotationInfoByScopeRef.current;
    const next: Record<string, CentroidAnnotationInfo> = {};
    centroidLayerRoles.centroidScopes.forEach((scope) => {
      const url = centroidLayerUrls[scope];
      const info = annotationInfoByScope[scope];
      if (url && info) {
        next[scope] = { ...info, url, segmentIdProp: segmentIdPropByScope[scope] };
      }
    });
    // A scope whose source or segment ID property changed (or went away) must become ready again.
    Object.keys(prev).forEach((scope) => {
      if (prev[scope]?.url !== next[scope]?.url
       || prev[scope]?.segmentIdProp !== next[scope]?.segmentIdProp) {
        readyCentroidScopesRef.current.delete(scope);
      }
    });
    annotationInfoByScopeRef.current = next;
    Object.keys(next).forEach(markScopeReadyIfComplete);
  }, [centroidLayerRoles, centroidLayerUrls, annotationInfoByScope, segmentIdPropByScope, markScopeReadyIfComplete]);

  // Whenever a centroid layer becomes ready (info + transform),
  // re-run culling so its meshes are included. Keyed only on the ready contouner.
  const updateVisibleSegmentsRef = useRef(updateVisibleSegments);
  updateVisibleSegmentsRef.current = updateVisibleSegments;
  useEffect(() => {
    if (annotationReadyIteration > 0) {
      // The loading overlay is cleared by the chunk statistics (onLayerLoadingChange)
      // once the points have arrived; meshes load on demand when zoomed in.
      updateVisibleSegmentsRef.current();
    }
  }, [annotationReadyIteration]);

  // Callback passed to ReactNeuroglancer when an annotation layer's first chunk loads.
  // Called once per NG annotation layer, with its layerName, layerToChunkTransform
  // (for coordinate space conversion) and NG property serializers (for binary chunk parsing).
  const onAnnotationSourceReady = useCallback(({ layerName, ...transform }: AnnotationSourceInfo) => {
    const scope = pointScopeByNgLayerName[layerName];
    if (!scope) return;
    annotationTransformByScopeRef.current = {
      ...annotationTransformByScopeRef.current,
      [scope]: transform,
    };
    markScopeReadyIfComplete(scope);
  }, [pointScopeByNgLayerName, markScopeReadyIfComplete]);

  // Decode a hovered centroid's by_id record into its mesh segment ID, using the
  // same info-derived property layout and NG serializer as culling.
  const decodeCentroidById = useCallback((layerName: string, buffer: ArrayBuffer) => {
    const scope = pointScopeByNgLayerName[layerName];
    const info = scope ? annotationInfoByScopeRef.current[scope] : null;
    const transform = scope ? annotationTransformByScopeRef.current[scope] : null;
    const serializer = transform?.serializers?.[0] ?? transform?.serializer;
    if (!info || !serializer) return null;
    const layout = getAnnotationPropertyIndices(info, { segmentIdProp: info.segmentIdProp });
    return parseAnnotationById(buffer, serializer, layout)?.id ?? null;
  }, [pointScopeByNgLayerName]);

  /*
   * handleStateUpdate - Interactions from NG to Vitessce are pushed here
   */
  const handleStateUpdate = useCallback((newState: CameraPatch) => {
    lastInteractionSource.current = LAST_INTERACTION_SOURCE.neuroglancer;
    const { projectionScale, projectionOrientation, position } = newState;
    // Publish NG's raw camera state via the spatialCameraSnapshot
    // coordination type -- no Euler decomposition, position/quaternion pass
    // through unchanged. spatialBeta's RawView reads this directly.
    const snapshotScale = isFiniteNumber(projectionScale)
      ? projectionScale * cameraZoomFactor
      : latestViewerStateRef.current?.projectionScale;
    if (!detailMode && Array.isArray(position) && Array.isArray(projectionOrientation)
      && snapshotScale !== undefined) {
      const flippedQuaternion = multiplyQuat(projectionOrientation, Q_Y_UP);
      const snapshot: SpatialCameraSnapshot = {
        position: Array.from(position),
        quaternion: Array.from(flippedQuaternion),
        projectionScale: snapshotScale,
        fovDegrees: 45,
        metersPerUnit: ngMetersPerUnit(latestViewerStateRef.current?.dimensions) ?? undefined,
        source: 'neuroglancer',
      };
      lastSeenCameraSnapshotRef.current = snapshot;
      setSpatialCameraSnapshot(snapshot);
    }
    // NG updates it's current state
    latestViewerStateRef.current = {
      ...latestViewerStateRef.current,
      projectionOrientation,
      projectionScale,
      position,
    };
    if (!detailMode) updateVisibleSegmentsThrottledRef.current?.();
  }, [setSpatialCameraSnapshot, detailMode, cameraZoomFactor]);

  const onSegmentClick = useCallback((value: unknown) => {
    // Note: this callback is no longer called by the child component.
    // Reference: https://github.com/vitessce/vitessce/pull/2439
    if (value) {
      const id = String(value);
      const selectedCellIds = [id];
      const alreadySelectedId = cellSetSelection?.flat()?.some(sel => sel.includes(id));
      // Don't create new selection from same ids
      if (alreadySelectedId) {
        return;
      }
      // TODO: update this now that we are using layer/channel-based organization of segmentations.
      // There is no more "top-level" obsSets coordination; it is only on a per-layer basis.
      // We should probably just assume the first segmentation layer/channel when updating the logic,
      // since it is not clear how we would determine which layer/channel to update if there are multiple.
      setObsSelection(
        selectedCellIds, additionalCellSets, cellSetColor,
        setCellSetSelection, setAdditionalCellSets, setCellSetColor,
        setCellColorEncoding,
        'Selection ',
        `: based on selected segments ${value}`,
      );
    }
  }, [additionalCellSets, cellSetColor, setAdditionalCellSets, cellSetSelection,
    setCellColorEncoding, setCellSetColor, setCellSetSelection,
  ]);

  // Get the ultimate cellColorMapping for each layer to pass to NeuroglancerComp as a prop.

  const cellColorMappingByLayer = useMemo(() => {
    const result: Record<string, LayerCellColors> = {};
    segmentationLayerScopes?.forEach((layerScope) => {
      const channelScope = segmentationChannelScopesByLayer?.[layerScope]?.[0];
      const layerColors = segmentationColorMapping?.[layerScope];

      result[layerScope] = {
        colors: (channelScope ? layerColors?.colorsByChannel[channelScope] : undefined) ?? {},
        opacity: layerColors?.opacity ?? 1.0,
        defaultColor: layerColors?.defaultColor,
        visibleMeshIds: layerColors?.visibleMeshIds ?? null,
      };
    });
    return result;
  }, [segmentationColorMapping, segmentationLayerScopes, segmentationChannelScopesByLayer]);

  useEffect(() => {
    if (!hasCentroidLayers && isReady && !segmentationLayerScopes?.length) {
      // If no segmentation layers at all — show the loading overlay
      setIsLayersLoaded(true);
    }
  }, [hasCentroidLayers, isReady, segmentationLayerScopes]);

  // ---- Detail mode: which mesh IDs to show ----
  // Sticky hover: keep the last hovered id so the detail view doesn't
  // flicker to empty when the mouse leaves a mesh in the primary view.
  const lastHoveredIdRef = useRef<string | null>(null);
  if (detailMode && cellHighlight != null) {
    lastHoveredIdRef.current = String(cellHighlight);
  }
  const detailSegmentIds = useMemo(() => {
    if (!detailMode) return null;
    const layerScope = segmentationLayerScopes?.[0];
    const channelScope = segmentationChannelScopesByLayer?.[layerScope]?.[0];
    if (!layerScope || !channelScope) return [];
    const channel: Partial<SegmentationChannelValues> = segmentationChannelCoordination
      ?.[0]?.[layerScope]?.[channelScope] ?? {};
    // Prefer per-channel selection (what the primary view colors by),
    // fall back to the top-level one.
    const selection = channel.obsSetSelection ?? cellSetSelection;
    const extraSets = channel.additionalObsSets ?? additionalCellSets;
    const layerSets = obsSegmentationsSetsData?.[layerScope]?.[channelScope]?.obsSets;

    // obsSets ids are cell ids; NG needs mesh ids.
    const toMeshId = (id: string) => {
      const stripped = String(id).replace(/^.*_/, '');
      return String(cellIdToMeshIdRef.current?.[stripped] ?? stripped);
    };

    const ids = new Set<string>();
    if (detailUseSelection && selection?.length && (layerSets || extraSets)) {
      const merged = mergeObsSets(layerSets, extraSets ?? null);
      selection.forEach(([rootName, ...childNames]) => {
        // Walk the full path (supports nesting deeper than 2 levels).
        const node = childNames.reduce<SetsTreeNode | undefined>(
          (parent, name) => parent?.children?.find(n => n.name === name),
          merged.tree.find(n => n.name === rootName),
        );
        node?.set?.forEach(([id]) => ids.add(toMeshId(id)));
      });
    }
    if (lastHoveredIdRef.current != null) {
      ids.add(toMeshId(lastHoveredIdRef.current));
    }
    return [...ids].sort();
    // cellHighlight and csvLoaded are read through refs (lastHoveredIdRef,
    // cellIdToMeshIdRef): listed so the ids are recomputed when those refs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailMode, detailUseSelection, segmentationLayerScopes, segmentationChannelScopesByLayer,
    segmentationChannelCoordination, cellSetSelection, additionalCellSets,
    obsSegmentationsSetsData, cellHighlight, csvLoaded]);

  // Centroid layer name -> true while its meshes are shown (on-demand meshes are
  // loaded once zoomed in past the mesh-load threshold). Centroids are hidden
  // only once NG reports the meshes for the view as loaded (so the view never
  // goes empty while they load), and shown again immediately once the meshes
  // are unloaded (zoomed out, or panned to an empty area).
  const [centroidsHiddenByMeshes, setCentroidsHiddenByMeshes] = useState<Record<string, boolean>>({});
  // Centroid layer name -> 'show' | 'auto' | 'hide' (gear menu).
  const centroidVisibilityByNameRef = useRef<Record<string, string>>({});
  const centroidVisibilityByName = useMemo(() => reuseIfShallowEqual(
    centroidVisibilityByNameRef,
    Object.fromEntries(centroidSources.map(({ name, layerScope, channelScope }) => [
      name,
      segmentationChannelCoordination?.[0]?.[layerScope]?.[channelScope]
        ?.spatialCentroidsVisible ?? 'auto',
    ])),
  ), [centroidSources, segmentationChannelCoordination]);

  const hideCentroidsTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const meshesShownNames = Object.entries(centroidLayerRoles.centroidToSegLayers)
      .filter(([, segLayers]) => segLayers.some(
        segLayer => (visibleSegmentIdsBySegLayerRef.current?.[segLayer]?.length ?? 0) > 0,
      ))
      .map(([name]) => name);
    // Show immediately.
    setCentroidsHiddenByMeshes((prev) => {
      const next = Object.fromEntries(
        Object.entries(prev).filter(([name]) => meshesShownNames.includes(name)),
      );
      return isEqual(prev, next) ? prev : next;
    });
    // Hide after a delay.
    clearTimeout(hideCentroidsTimerRef.current);
    if (meshesShownNames.length > 0 && meshesLoaded) {
      hideCentroidsTimerRef.current = setTimeout(() => {
        setCentroidsHiddenByMeshes((prev) => {
          const next = { ...prev };
          meshesShownNames.forEach((name) => { next[name] = true; });
          return isEqual(prev, next) ? prev : next;
        });
      }, 100);
    }
  }, [latestViewerStateIteration, centroidLayerRoles, meshesLoaded]);
  useEffect(() => () => clearTimeout(hideCentroidsTimerRef.current), []);

  // Selected sets the centroid shader can't color (e.g. lasso selections):
  // mesh id -> color, drawn by a local annotation overlay in derivedViewerState.
  const centroidOverlaySpecs = useMemo(() => getCentroidOverlaySpecs({
    centroidSources,
    segmentationLayerCoordination,
    segmentationChannelCoordination,
    obsSegmentationsSetsData,
    obsSetColumnsByName,
    // Same cell -> mesh id lookup as getObsPosition.
    cellIdToMeshId: (cellId) => {
      const stripped = String(cellId).replace(/^.*_/, '');
      return String(cellIdToMeshIdRef.current?.[stripped] ?? stripped);
    },
    theme,
    // csvLoaded: cellIdToMeshIdRef is filled when the CSV loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [centroidSources, segmentationLayerCoordination, segmentationChannelCoordination,
    obsSegmentationsSetsData, obsSetColumnsByName, theme, csvLoaded]);

  centroidOverlaySpecsRef.current = centroidOverlaySpecs;
  // A new lasso/overlay selection doesn't move the camera, so fetch its positions here.
  useEffect(() => {
    if (centroidOverlaySpecs.length) updateVisibleSegmentsThrottledRef.current?.();
  }, [centroidOverlaySpecs]);

  // TODO: try to simplify using useMemoCustomComparison?
  // This would allow us to refactor a lot of the checking-for-changes logic into a comparison function,
  // simplify some of the manual bookkeeping like with prevCoordsRef and lastInteractionSource,
  // and would allow us to potentially remove usage of some refs (e.g., latestViewerStateRef)
  // by relying on the memoization to prevent unnecessary updates.
  const derivedViewerState = useMemo(() => {
    // console.log('[derivedViewerState] iteration:', latestViewerStateIteration);
    // console.log('[derivedViewerState] visibleSegmentIdsBySegLayerRef:', visibleSegmentIdsBySegLayerRef.current);
    const { current } = latestViewerStateRef;
    // console.log("lastInteractionSource", lastInteractionSource.current)
    if (spatialBetaJustPushedRef.current) {
      // A direct spatialBeta drag already placed the correct raw
      // position/projectionOrientation/projectionScale into `current`
      // above -- skip the Euler-based rotation-source resolution below
      // entirely for this one pass, so it can't clobber the raw push with
      // stale spatialRotationX/spatialRotationOrbit-derived values.
      spatialBetaJustPushedRef.current = false;
      if (lastInteractionSource.current === LAST_INTERACTION_SOURCE.vitessce) {
        lastInteractionSource.current = null;
      }
      prevCoordsRef.current = {
        zoom: spatialZoom,
        rx: spatialRotationX,
        ry: spatialRotationY,
        rz: spatialRotationZ,
        orbit: spatialRotationOrbit,
        tx: spatialTargetX,
        ty: spatialTargetY,
      };
      return current;
    }

    if (current.layers.length <= 0) {
      return current;
    }

    if (detailMode) {
      // Segmentation layers only, restricted to the detail ids.
      // Camera is left entirely to the user / NG (no Vitessce sync).
      const ids = detailSegmentIds ?? [];
      const detailLayers = current.layers
        .filter(layer => layer.type === 'segmentation')
        .map((layer) => {
          const layerScope = segmentationLayerScopes?.find(
            scope => layer.name?.includes(scope),
          );
          const layerColors = layerScope ? cellColorMappingByLayer[layerScope] : undefined;
          const colors = layerColors?.colors ?? {};
          const fallback = layerColors?.defaultColor ?? GREY_HEX;
          const segmentColors: Record<string, string> = {};
          ids.forEach((id) => { segmentColors[id] = colors[id] || fallback; });
          return {
            ...layer,
            segments: ids,
            segmentColors,
            objectAlpha: 1.0,
          };
        });
      const updated = isEqual(current.layers, detailLayers)
        ? current
        : { ...current, layers: detailLayers };
      latestViewerStateRef.current = updated;
      return updated;
    }

    const { projectionScale, projectionOrientation, position } = current;

    // Did Vitessce coords change vs the *previous* render?
    // Linked camera values are only respected in 3D mode. Outside of 3D,
    // changes are ignored (but still recorded in prevCoordsRef below), so that
    // e.g. the camera reset performed by spatialBeta when switching to 2D
    // does not reset the Neuroglancer camera.
    const rotChangedNow = is3dMode && (
      !nearEq(spatialRotationX, prevCoordsRef.current.rx, ROTATION_EPS)
        || !nearEq(spatialRotationY, prevCoordsRef.current.ry, ROTATION_EPS)
        || !nearEq(spatialRotationZ, prevCoordsRef.current.rz, ROTATION_EPS)
        || !nearEq(spatialRotationOrbit, prevCoordsRef.current.orbit, ROTATION_EPS)
    );

    const zoomChangedNow = is3dMode
      && !nearEq(spatialZoom, prevCoordsRef.current.zoom, ROTATION_EPS);

    const transChangedNow = is3dMode && (
      !nearEq(spatialTargetX, prevCoordsRef.current.tx, ROTATION_EPS)
        || !nearEq(spatialTargetY, prevCoordsRef.current.ty, ROTATION_EPS)
    );

    let nextPosition = position;

    // ** --- Translation handling --- ** //
    const [ox, oy, oz] = translationOffsetRef.current;
    const [px = 0, py = 0, pz = (current.position?.[2] ?? oz)] = current.position || [];
    if (isFiniteNumber(spatialTargetX) && isFiniteNumber(spatialTargetY)
        && lastInteractionSource.current !== LAST_INTERACTION_SOURCE.neuroglancer
        && transChangedNow) {
      const nx = spatialTargetX + ox; // Vitessce → NG
      const ny = spatialTargetY + oy;
      if (Math.abs(nx - px) > TARGET_EPS || Math.abs(ny - py) > TARGET_EPS) {
        nextPosition = [nx, ny, pz];
      }
    }

    // ** --- Orientation/Rotation handling --- ** //
    const vitessceRotationRaw = eulerToQuaternion(
      deg2rad(spatialRotationX ?? 0),
      deg2rad(spatialRotationOrbit ?? 0),
      deg2rad(spatialRotationZ ?? 0),
    );

    // Apply Y-up to have both views with same axis-direction (xy)
    const vitessceRotation = multiplyQuat(Q_Y_UP, vitessceRotationRaw);

    // // Round-trip check: NG -> Vit (remove Y-UP)
    // const qVitBack = multiplyQuat(conjQuat(Q_Y_UP), vitessceRotation);
    // const dotVitLoop = quatdotAbs(qVitBack, vitessceRotationRaw);

    // // Expect ~1 (± sign OK)
    // const fmt = (v) => Array.isArray(v) ? v.map(n => Number(n).toFixed(6)) : v;
    // console.log('[CHK Vit→NG→Vit] |dot| =', dotVitLoop.toFixed(6),
    //             ' qVitRaw=', fmt(vitessceRotationRaw),
    //             ' qVitBack=', fmt(qVitBack));

    // // Cross-view check: does the NG orientation we're about to send match our Vit -> NG?
    // const dotVsNg = quatdotAbs(vitessceRotation, projectionOrientation);
    // console.log('[CHK Vit→NG vs current NG] |dot| =', dotVsNg.toFixed(6));

    // If NG quat != Vitessce quat on first render, push Vitessce once.
    const shouldForceInitialVitPush = is3dMode
      && !initialRotationPushedRef.current
      && valueGreaterThanEpsilon(vitessceRotation, projectionOrientation, ROTATION_EPS);

    const changedNowOrIInitialVitPush = rotChangedNow
      || zoomChangedNow || transChangedNow || shouldForceInitialVitPush;

    const src = lastInteractionSource.current
      ?? (changedNowOrIInitialVitPush ? LAST_INTERACTION_SOURCE.vitessce : null);

    let nextOrientation = projectionOrientation; // start from NG's current quat

    if (src === LAST_INTERACTION_SOURCE.vitessce) {
      // Only push if Vitessce rotation actually changed since last time.
      const rotDiffers = valueGreaterThanEpsilon(
        vitessceRotation,
        projectionOrientation,
        ROTATION_EPS,
      );

      if (rotDiffers) {
        nextOrientation = vitessceRotation;
        lastVitessceRotationRef.current = {
          x: spatialRotationX,
          y: spatialRotationY,
          z: spatialRotationZ,
          orbit: spatialRotationOrbit,
        };
        initialRotationPushedRef.current = true;
        // Re-anchor NG -> Vitessce translation once we commit the initial orientation,
        // the center shows a right translated image
        const [cx = 0, cy = 0,
          cz = (nextPosition?.[2] ?? current.position?.[2] ?? 0),
        ] = nextPosition
          || current.position || [];
        const tX = isFiniteNumber(spatialTargetX) ? spatialTargetX : 0;
        const tY = isFiniteNumber(spatialTargetY) ? spatialTargetY : 0;
        translationOffsetRef.current = [cx - tX, cy - tY, cz];
      }
      if (lastInteractionSource.current === LAST_INTERACTION_SOURCE.vitessce) {
        lastInteractionSource.current = null;
      }
    } else if (src === LAST_INTERACTION_SOURCE.neuroglancer) {
      nextOrientation = projectionOrientation;
      lastInteractionSource.current = null;
    }

    // Overlay layers are rebuilt below, not carried over.
    const baseLayers = current?.layers?.filter(layer => !isCentroidOverlayLayer(layer));
    const updatedLayers = baseLayers?.map((layer, idx) => {
      if (layer.type === 'annotation' && centroidLayerRoles.centroidToSegLayers[layer.name]) {
        // 'auto': centroids hide while their meshes are shown ('show'/'hide' are
        // already in the base visibility). Recomputed from the initial state each
        // time: `current` already holds the last output.
        const baseVisible = initialViewerState?.layers
          ?.find(l => l.name === layer.name)?.visible ?? true;
        const hiddenByMeshes = centroidVisibilityByName[layer.name] === 'auto'
          && Boolean(centroidsHiddenByMeshes[layer.name]);
        const visible = Boolean(baseVisible) && !hiddenByMeshes;
        return layer.visible === visible ? layer : { ...layer, visible };
      }
      if (layer.type !== 'segmentation') return layer;

      const layerScope = segmentationLayerScopes?.find(
        scope => layer.name?.includes(scope),
      );
      if (!layerScope) return layer;
      const layerColorMapping = cellColorMappingByLayer?.[layerScope]?.colors ?? {};
      const defaultColor = cellColorMappingByLayer?.[layerScope]?.defaultColor;

      // Culling is per segmentation layer: only layers with a matching
      // centroid point layer are culled; others show all colored segments.
      const isCulled = centroidLayerRoles.culledSegLayerScopes.has(layerScope);

      // Determine which segment IDs to pass to NG:
      let segments: string[] = [];
      if (isCulled) {
        // Viewport culling active — use only visible segment IDs
        segments = visibleSegmentIdsBySegLayerRef.current?.[layerScope] ?? [];
      } else if (Object.keys(layerColorMapping).length > 0) {
        // No culling — show all segments from color mapping
        segments = Object.keys(layerColorMapping);
      }
      // Hide unselected obsSet members (set when spatialLayerOpacityUnselected === 0).
      const visibleMeshIds = cellColorMappingByLayer?.[layerScope]?.visibleMeshIds;
      if (visibleMeshIds) {
        segments = segments.filter(id => visibleMeshIds.has(String(id)));
      }
      // only include colors for visible segments
      let derivedSegmentColors: Record<string, string> = {};
      if (isCulled && segments.length > 0) {
        segments.forEach((meshId) => {
          const color = layerColorMapping[meshId] || defaultColor;
          if (color) derivedSegmentColors[meshId] = color;
        });
      } else if (!isCulled) {
        derivedSegmentColors = layerColorMapping;
      }
      return {
        ...layer,
        segments,
        segmentColors: derivedSegmentColors,
        objectAlpha: cellColorMappingByLayer?.[layerScope]?.opacity ?? 1.0,
      };
    }) ?? [];
    // Centroids of selected sets the centroid shader can't color (see centroid-overlay.js).
    // Each overlay follows the final visibility of its base centroid layer
    // (layer/channel visibility, Show/Auto/Hide, auto-hidden while meshes are shown).
    updatedLayers.push(...buildCentroidOverlayLayers(
      centroidOverlaySpecs,
      meshId => centroidPosByMeshIdRef.current.get(meshId) ?? null,
      current.dimensions,
      baseName => Boolean(updatedLayers.find(l => l.name === baseName)?.visible),
    ));
    const layersChanged = !isEqual(current.layers, updatedLayers);
    const updated = {
      ...current,
      projectionScale,
      projectionOrientation: nextOrientation,
      position: nextPosition,
      ...(layersChanged ? { layers: updatedLayers } : {}),
    };

    latestViewerStateRef.current = updated;

    prevCoordsRef.current = {
      zoom: spatialZoom,
      rx: spatialRotationX,
      ry: spatialRotationY,
      rz: spatialRotationZ,
      orbit: spatialRotationOrbit,
      tx: spatialTargetX,
      ty: spatialTargetY,
    };

    return updated;
    // latestViewerStateIteration: latestViewerStateRef changed (e.g. culling committed
    // new visible ids); listed so the derived state is recomputed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cellColorMappingByLayer, spatialZoom, spatialRotationX, spatialRotationY, spatialRotationOrbit,
    spatialRotationZ, spatialTargetX, spatialTargetY, initialViewerState,
    latestViewerStateIteration, detailMode, detailSegmentIds, segmentationLayerScopes,
    is3dMode, centroidLayerRoles, centroidsHiddenByMeshes, centroidOverlaySpecs, centroidVisibilityByName]);

  // Same pattern as spatialBeta's delegateHover: highlight + hoverCoord + component hover.
  const onSegmentHighlight = useCallback((obsId: string | null, coord: number[] | null = null) => {
    // console.debug('[NG tip 2] highlight', obsId, 'coord', coord);
    const next = obsId != null ? String(obsId) : null;
    if (next != null && coord) {
      setHoverCoord(coord);
      setComponentHover(uuid);
    } else {
      setHoverCoord(null);
    }
    setCellHighlight(next);
  }, [setCellHighlight, setComponentHover, uuid]);

  // obsId (cell id) -> centroid position in viewer coordinates, or null.
  const getObsPosition = useCallback((obsId: string | null | undefined) => {
    if (obsId == null) return null;
    const stripped = String(obsId).replace(/^.*_/, '');
    const meshId = String(cellIdToMeshIdRef.current?.[stripped] ?? stripped);
    return centroidPosByMeshIdRef.current.get(meshId) ?? null;
  }, []);

  const handleLayerLoadingChange = useCallback((isLoaded: boolean) => {
    if (!isLayersLoaded && isLoaded) {
      setIsLayersLoaded(true);
    }
  }, [isLayersLoaded]);

  // TODO: if all cells are deselected, a black view is shown, rather we want to show empty NG view?
  // if (!cellColorMapping || Object.keys(cellColorMapping).length === 0) {
  //   return;
  // }
  const hasLayers = derivedViewerState?.layers?.length > 0;

  // Legend shows standalone point layers (e.g. transcripts) only;
  // centroid layers are represented by their segmentation's legend entry.
  const legendPointLayerScopes = pointLayerScopes?.length > 0
    ? pointLayerScopes
    : undefined;

  const axisLinesVisibleEffective = spatialAxisLinesVisible ?? showAxisLines;
  const boundsVisibleEffective = spatialBoundsVisible ?? false;
  // Neuroglancer draws the scale bar of the 3D panel only in orthographic
  // projection (derived from spatialRenderingMode), but always in the 2D
  // cross-section panels (any layout other than '3d', e.g., for image layer).
  const orthographicEffective = spatialRenderingMode !== '3D';
  const hasCrossSectionPanels = effectiveLayout !== '3d';
  const scaleBarVisibleEffective = spatialScaleBarVisible ?? true;

  // One options group per point layer and per centroid layer.
  // Spacing display = effective value NG received (coordination > file option > 1.0).
  const pointLayersForOptions = useMemo(() => [
    ...(pointLayerScopes || []).map((scope) => {
      const values = pointLayerCoordination[0]?.[scope] ?? {};
      const setters = pointLayerCoordination[1]?.[scope] ?? {};
      const ngLayer = derivedViewerState?.layers?.find(l => l?.name === `obsPoints-${scope}`);
      return {
        scope,
        label: values.spatialLayerLabel || `Points ${scope}`,
        strokeWidth: values.spatialPointStrokeWidth,
        setStrokeWidth: setters.setSpatialPointStrokeWidth,
        spacing: ngLayer?.projectionAnnotationSpacing ?? values.spatialPointProjectionSpacing,
        setSpacing: setters.setSpatialPointProjectionSpacing,
      };
    }),
    // Centroid layers: spacing is stored on their segmentation channel.
    ...centroidSources.map(({ layerScope, channelScope, name }) => {
      const values = segmentationChannelCoordination[0]?.[layerScope]?.[channelScope] ?? {};
      const setters = segmentationChannelCoordination[1]?.[layerScope]?.[channelScope] ?? {};
      const ngLayer = derivedViewerState?.layers?.find(l => l?.name === name);
      return {
        scope: name,
        label: 'Centroids',
        spacing: ngLayer?.projectionAnnotationSpacing ?? values.spatialPointProjectionSpacing,
        setSpacing: setters.setSpatialPointProjectionSpacing,
        // Point layers have these in the layer controller; centroids have no
        // layer controller row of their own, so they get them here.
        strokeWidth: values.spatialPointStrokeWidth
       ?? values.spatialSegmentationStrokeWidth ?? CENTROID_POINT_STROKE_WIDTH,
        setStrokeWidth: setters.setSpatialPointStrokeWidth,
        pointRadius: values.spatialPointRadius ?? DEFAULT_POINT_MARKER_SIZE / 2,
        setPointRadius: setters.setSpatialPointRadius,
        visible: values.spatialCentroidsVisible ?? 'auto',
        setVisible: setters.setSpatialCentroidsVisible,
        showMarkerControls: true,
      };
    }),
  ], [
    pointLayerScopes, pointLayerCoordination, derivedViewerState, centroidSources,
    segmentationChannelCoordination,
  ]);

  // "Hide unselected" = unselected opacity 0 on all segmentation channels (+ their centroid layers).
  // Meshes can only hide (NG has no per-segment alpha); centroids fade via the same value.
  const hideUnselected = useMemo(() => (segmentationLayerScopes ?? []).some(layerScope => (
    (segmentationChannelScopesByLayer?.[layerScope] ?? []).some(channelScope => (
      segmentationChannelCoordination?.[0]?.[layerScope]?.[channelScope]
        ?.spatialLayerOpacityUnselected === 0
    ))
  )), [segmentationLayerScopes, segmentationChannelScopesByLayer, segmentationChannelCoordination]);

  const setHideUnselected = useCallback((hide: boolean) => {
    const value = hide ? 0 : DEFAULT_UNSELECTED_OPACITY;
    (segmentationLayerScopes ?? []).forEach((layerScope) => {
      (segmentationChannelScopesByLayer?.[layerScope] ?? []).forEach((channelScope) => {
        segmentationChannelCoordination?.[1]?.[layerScope]?.[channelScope]
          ?.setSpatialLayerOpacityUnselected?.(value);
      });
    });
  }, [segmentationLayerScopes, segmentationChannelScopesByLayer, segmentationChannelCoordination]);
  // Recenter: clear the shared spatialCameraSnapshot to signal "reset to home",
  const onRecenter = useCallback(() => {
    setSpatialCameraSnapshot(null);
  }, [setSpatialCameraSnapshot]);

  // Detect that null transition (snapshot present -> cleared) and turn it into
  // a value that changes exactly once per request, since ReactNeuroglancer's
  // cameraResetRequest prop fires its home-camera restore on any prop change.
  const [cameraResetTick, setCameraResetTick] = useState(0);
  const prevSpatialCameraSnapshotForResetRef = useRef(spatialCameraSnapshot);
  useEffect(() => {
    if (prevSpatialCameraSnapshotForResetRef.current && !spatialCameraSnapshot) {
      setCameraResetTick(tick => tick + 1);
    }
    prevSpatialCameraSnapshotForResetRef.current = spatialCameraSnapshot;
  }, [spatialCameraSnapshot]);

  const backgroundTheme = spatialBackgroundTheme ?? 'dark';
  // Number of observations per obsType, as in the spatialBeta subtitle.
  // Counts come from the tabular data (obsSets / obsFeatureMatrix index), since
  // the precomputed annotation info does not include the number of annotations.
  // With a set selection (cellSetSelection), shows "<selected> of <total>".
  const countsSubtitle = useMemo(() => {
    const parts: string[] = [];
    const totals = new Map<string, number>();
    const selected = new Map<string, number>();
    const add = (map: Map<string, number>, label: string, n: number) => {
      if (n > 0) map.set(label, (map.get(label) ?? 0) + n);
    };

    // Segmentation observations (cells): total, or "<selected> of <total>"
    // when colored by a set selection.
    (segmentationLayerScopes ?? []).forEach((layerScope) => {
      (segmentationChannelScopesByLayer?.[layerScope] ?? []).forEach((channelScope) => {
        const channel = segmentationChannelCoordination[0]?.[layerScope]?.[channelScope] ?? {};
        const obsTypeLabel = channel.obsType ?? 'segmentation';
        const setsData = obsSegmentationsSetsData?.[layerScope]?.[channelScope];
        const obsIndex = setsData?.obsIndex
          ?? segmentationMultiIndicesData?.[layerScope]?.[channelScope]?.obsIndex;
        add(totals, obsTypeLabel, obsIndex?.length ?? 0);
        if (channel.obsColorEncoding === 'cellSetSelection' && setsData?.obsSets) {
          const n = countSelectedObs(
            setsData.obsSets,
            mergeObsSets(setsData.obsSets, channel.additionalObsSets),
            channel.obsSetSelection,
          );
          if (n !== null) add(selected, obsTypeLabel, n);
        }
      });
    });
    totals.forEach((n, obsTypeLabel) => {
      const selectedCount = selected.get(obsTypeLabel);
      parts.push(selectedCount !== undefined
        ? `${commaNumber(selectedCount)} of ${commaNumber(n)} ${pluralize(obsTypeLabel, n)} selected`
        : `${commaNumber(n)} ${pluralize(obsTypeLabel, n)}`);
    });

    // Meshes shown by on-demand loading: only for layers that have meshes and
    // are culled via their centroids (otherwise all meshes are shown).
    const onDemandMeshLayers = (meshLayerScopesKey ? meshLayerScopesKey.split(',') : [])
      .filter(layerScope => centroidLayerRoles.culledSegLayerScopes.has(layerScope));
    if (onDemandMeshLayers.length > 0) {
      // Count what NG is given (after culling + hide unselected), not the raw culled ids.
      const shownMeshes = (derivedViewerState?.layers ?? [])
        .filter(layer => layer?.type === 'segmentation'
          && onDemandMeshLayers.some(layerScope => layer.name?.includes(layerScope)))
        .reduce((sum, layer) => sum + (layer.segments?.length ?? 0), 0);
      parts.push(`${commaNumber(shownMeshes)} ${pluralize('mesh', shownMeshes)} shown`);
    }

    // Point layers (e.g. transcripts), labeled by their layer label or obsType are
    // counted separately from the cells. The point data's own obsIndex is null
    // and the annotations info file does not provide any counts yet.
    const pointTotals = new Map();
    (pointLayerScopes ?? []).forEach((layerScope) => {
      const values = pointLayerCoordination[0]?.[layerScope] ?? {};
      const pointLabel = values.spatialLayerLabel || values.obsType || 'point';
      add(pointTotals, pointLabel, obsPointsData?.[layerScope]?.obsIndex?.length ?? 0);
    });
    pointTotals.forEach((n, pointLabel) => {
      parts.push(`${commaNumber(n)} ${pluralize(pointLabel, n)}`);
    });

    return parts.join(', ');
  }, [
    segmentationLayerScopes, segmentationChannelScopesByLayer, segmentationChannelCoordination,
    obsSegmentationsSetsData, segmentationMultiIndicesData,
    meshLayerScopesKey, derivedViewerState, centroidLayerRoles,
    pointLayerScopes, pointLayerCoordination, obsPointsData,
  ]);
  const infoText = [countsSubtitle, subtitle].filter(Boolean).join(' | ');
  // Meshes are loaded on demand (viewport culling) for every segmentation layer
  // with a centroid layer; not in the detail view.
  const isOnDemandMeshes = !detailMode
    && Object.keys(centroidLayerRoles.centroidToSegLayers).length > 0;

  return (

    <TitleInfo
      title={isOnDemandMeshes ? (
        <>
          {title}
          <Tooltip
            title="On-demand mesh loading: meshes load only for the area in view, once zoomed in."
            placement="bottom-start"
          >
            <span className={classes.onDemandBadge}>
              <span role="img" aria-label="lightning">⚡</span> on-demand
            </span>
          </Tooltip>
        </>
      ) : title}

      info={infoText}
      helpText={helpText}
      isSpatial
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      isReady={isReady && isLayersLoaded}// && !(hasCentroidLayers && isMeshLoading)}
      errors={errors}
      withPadding={false}
      guideUrl={GUIDE_URL}
      spatialBackgroundTheme={backgroundTheme}
      options={(
        <NeuroglancerOptions
          axisLinesVisible={axisLinesVisibleEffective}
          setAxisLinesVisible={setSpatialAxisLinesVisible}
          boundsVisible={boundsVisibleEffective}
          orthographic={orthographicEffective}
          hasCrossSectionPanels={hasCrossSectionPanels}
          setBoundsVisible={setSpatialBoundsVisible}
          pointLayers={pointLayersForOptions}
          scaleBarVisible={scaleBarVisibleEffective}
          setScaleBarVisible={setSpatialScaleBarVisible}
          hideUnselected={hideUnselected}
          setHideUnselected={segmentationLayerScopes?.length ? setHideUnselected : undefined}
          backgroundTheme={backgroundTheme}
          setBackgroundTheme={setSpatialBackgroundTheme}
        />
      )}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.NEUROGLANCER}
    >
      {hasLayers && hasResolvedInitialCamera ? (
        <div style={{ position: 'relative', width: '100%', height: '100%' }} ref={setContainerNode}>
          <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 1000 }}>
            <ToolMenu
              activeTool={null}
              setActiveTool={() => undefined}
              visibleTools={{ pan: false, selectLasso: false, recenter: true }}
              recenterOnClick={onRecenter}
            />
          </div>
          <div style={{ position: 'absolute', top: 0, right: 0, zIndex: 50 }}>
            <MultiLegend
              theme={backgroundTheme}
              maxHeight={ngHeight}

              // Segmentations
              segmentationLayerScopes={segmentationLayerScopes}
              segmentationLayerCoordination={segmentationLayerCoordination}
              segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
              segmentationChannelCoordination={segmentationChannelCoordination}
              segmentationMultiExpressionExtents={segmentationMultiExpressionExtentsAggregated}

              // Points
              pointLayerScopes={legendPointLayerScopes}
              pointLayerCoordination={pointLayerCoordination}
              pointMultiIndicesData={pointMultiIndicesData}
            />
          </div>
          {isMeshLoading && isOnDemandMeshes ? (
            <Chip
              label="Loading meshes..."
              size="small"
              color="primary"
              className={classes.meshLoadingIndicator}
            />
          ) : null}
          <NeuroglancerComp
            classes={classes}
            onSegmentClick={onSegmentClick}
            onSelectHoveredCoords={detailMode ? undefined : onSegmentHighlight}
            viewerState={derivedViewerState}
            cellColorMapping={cellColorMappingByLayer}
            setViewerState={handleStateUpdate}
            onLayerLoadingChange={handleLayerLoadingChange}
            onAnnotationSourceReady={onAnnotationSourceReady}
            onMeshLoadingChange={setIsMeshLoading}
            onViewerReady={(getFn) => { getViewProjectionMatRef.current = getFn; }}
            getMeshIdToCellId={meshId => meshIdToCellIdRef.current[meshId]}
            centroidAnnotationUrlsByLayerName={centroidAnnotationUrlsByLayerName}
            decodeCentroidById={decodeCentroidById}
            // Hiding unselected (esp. with on-demand culling) can legitimately leave zero meshes in view.
            allowEmptySegments={detailMode || hideUnselected}
            axisLinesVisible={axisLinesVisibleEffective}
            boundsVisible={boundsVisibleEffective}
            scaleBarVisible={scaleBarVisibleEffective}
            orthographic={orthographicEffective}
            cameraResetRequest={cameraResetTick}
            backgroundTheme={spatialBackgroundTheme ?? 'dark'}
            onMeshesLoadedChange={setMeshesLoaded}
          />
          {!disableTooltip && !detailMode ? (
          // Overlay pinned to the container's top-left so the tooltip anchor's (x, y)
          // offsets are relative to the canvas, not to the end of the NG wrapper.
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 60,
            }}
            >
              <NeuroglancerTooltipSubscriber
                parentUuid={uuid}
                hoverCoord={hoverCoord}
              // useGridItemSize can report 0x0; viewportSizeRef holds the real container size.
                width={viewportSizeRef.current.width || ngWidth || 0}
                height={viewportSizeRef.current.height || ngHeight || 0}
                getViewProjectionMat={() => getViewProjectionMatRef.current?.()}
                obsHighlight={cellHighlight}
                getObsPosition={getObsPosition}
                segmentationLayerScopes={segmentationLayerScopes}
                segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
                segmentationChannelCoordination={segmentationChannelCoordination}
                obsSegmentationsSetsData={obsSegmentationsSetsData}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </TitleInfo>
  );
}
