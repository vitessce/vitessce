import React, { useEffect, useMemo, useCallback, useState } from 'react';
import { debounce } from 'lodash-es';
import { useQueryClient } from '@tanstack/react-query';
import {
  TitleInfo,
  useDeckCanvasSize, useReady, useUrls,
  useObsLocationsData,
  useObsSegmentationsData,
  useObsSetsData,
  useFeatureSelection,
  useImageData,
  useObsFeatureMatrixIndices,
  useFeatureLabelsData,
  useNeighborhoodsData,
  useObsLabelsData,
  useMultiObsLabels,
  useUint8FeatureSelection,
  useExpressionValueGetter,
  useGetObsInfo,
  useInitialCoordination,
  useCoordination,
  useLoaders,
  useSetComponentHover,
  useSetComponentViewInfo,
  useAuxiliaryCoordination,
  useHasLoader,
  useExpandedFeatureLabelsMap,
  useAnnotationStoryData,
  useAnnotationFrameCoordination,
  useAnnotationEditingForView,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import {
  aggregateFeatureArrays, getAnnotationFrameCoordinationValues, resolveFeatureAggregationStrategy,
} from '@vitessce/utils';
import type { FeatureArray } from '@vitessce/utils';
import { useAnnotationFrameTransition } from '@vitessce/scatterplot';
import type { DeckRef, ViewState } from '@vitessce/scatterplot';
import {
  setObsSelection,
  mergeObsSets,
  colorArrayToString,
  getCellColors,
} from '@vitessce/sets-utils';
import { canLoadResolution } from '@vitessce/spatial-utils';
import { Legend } from '@vitessce/legend';
import { log } from '@vitessce/globals';
import {
  COMPONENT_COORDINATION_TYPES, ViewType, CoordinationType, DataType, STATUS, ViewHelpMapping,
} from '@vitessce/constants-internal';
import { Typography } from '@vitessce/styles';
import Spatial from './Spatial.js';
import SpatialOptions from './SpatialOptions.js';
import SpatialTooltipSubscriber from './SpatialTooltipSubscriber.js';
import {
  makeSpatialSubtitle, getInitialSpatialTargets, getObsIdFromHoverData, HOVER_MODE,
} from './utils.js';
import type { HoverMode } from './utils.js';
import type {
  LayerCallback, Neighborhoods, SpatialImageData, SpatialImageLoader, SpatialSegmentationsData,
} from './types.js';

const DEFAULT_FEATURE_AGGREGATION_STRATEGY = 'first';

type OriginalViewState = { target: (number | null)[]; zoom: number | null };

export type SpatialSubscriberProps = Omit<ViewProps, 'uuid'> & {
  uuid: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  observationsLabelOverride?: string;
  subobservationsLabelOverride?: string;
  title?: string;
  // The names of the image layers that cannot be rendered in 3D.
  disable3d?: string[];
  globalDisable3d?: boolean;
  // The names of the image layers to render at full resolution.
  useFullResolutionImage?: string[];
  channelNamesVisible?: boolean;
  helpText?: string;
};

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
    coordinationScopes,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    observationsLabelOverride,
    subobservationsLabelOverride: subobservationsLabel = 'molecule',
    theme,
    title = 'Spatial',
    disable3d,
    globalDisable3d,
    useFullResolutionImage = [],
    channelNamesVisible = false,
    helpText = ViewHelpMapping.SPATIAL,
    // Passed down from the ancestor <Vitessce/> or <VitS/> component.
    areAnnotationsEditable,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const setComponentHover = useSetComponentHover();
  const setComponentViewInfo = useSetComponentViewInfo(uuid);

  // Merge the coordination values that the current annotation frame defines for this view
  // into the coordination space, whenever the frame changes. The story itself is read-only.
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
    spatialRotationX: rotationX,
    spatialRotationY: rotationY,
    spatialRotationZ: rotationZ,
    spatialRotationOrbit: rotationOrbit,
    spatialOrbitAxis: orbitAxis,
    spatialImageLayer: imageLayers,
    spatialSegmentationLayer: cellsLayer,
    spatialPointLayer: moleculesLayer,
    spatialNeighborhoodLayer: neighborhoodsLayer,
    obsFilter: cellFilter,
    obsHighlight: cellHighlight,
    moleculeHighlight,
    featureSelection: geneSelection,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
    obsColorEncoding: cellColorEncoding,
    additionalObsSets: additionalCellSets,
    spatialAxisFixed,
    featureValueColormap: geneExpressionColormap,
    featureValueColormapRange: geneExpressionColormapRange,
    tooltipsVisible,
    tooltipObsSetsMode,
    photometricInterpretation: photometricInterpretationFromCoordination,
    featureAggregationStrategy,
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
    setSpatialImageLayer: setRasterLayers,
    setSpatialSegmentationLayer: setCellsLayer,
    setSpatialPointLayer: setMoleculesLayer,
    setSpatialNeighborhoodLayer: setNeighborhoodsLayer,
    setObsFilter: setCellFilter,
    setObsSetSelection: setCellSetSelection,
    setObsHighlight: setCellHighlight,
    setObsSetColor: setCellSetColor,
    setObsColorEncoding: setCellColorEncoding,
    setAdditionalObsSets: setAdditionalCellSets,
    setMoleculeHighlight,
    setSpatialAxisFixed,
    setFeatureValueColormap: setGeneExpressionColormap,
    setFeatureValueColormapRange: setGeneExpressionColormapRange,
    setTooltipsVisible,
    setFeatureAggregationStrategy,
    setAnnotationStory,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.SPATIAL], coordinationScopes);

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
    COMPONENT_COORDINATION_TYPES[ViewType.SPATIAL], coordinationScopes,
  );

  const observationsLabel = observationsLabelOverride || obsType;

  const [auxiliaryValues] = useAuxiliaryCoordination(
    COMPONENT_COORDINATION_TYPES.layerController,
    coordinationScopes,
  );
  // The layer controller sets these callbacks.
  const { imageLayerCallbacks, segmentationLayerCallbacks } = auxiliaryValues as {
    imageLayerCallbacks?: LayerCallback[];
    segmentationLayerCallbacks?: LayerCallback[];
  };

  const use3d = imageLayers?.some(l => l.use3d);

  const [width, height, deckRef] = useDeckCanvasSize<DeckRef>();

  const [
    // eslint-disable-next-line no-unused-vars
    obsLabelsTypes, obsLabelsData, obsLabelsStatusMulti, obsLabelsUrlsMulti, obsLabelsErrorsMulti,
  ] = useMultiObsLabels(
    coordinationScopes, obsType, loaders, dataset,
  );

  const hasExpressionData = useHasLoader(
    loaders, dataset, DataType.OBS_FEATURE_MATRIX,
    { obsType, featureType, featureValueType },
    // TODO: get per-spatialLayerType expression data once #1240 is merged.
  );
  const hasSegmentationsLoader = useHasLoader(
    loaders, dataset, DataType.OBS_SEGMENTATIONS,
    { obsType }, // TODO: use obsType in matchOn once #1240 is merged.
  );
  const hasLocationsData = useHasLoader(
    loaders, dataset, DataType.OBS_LOCATIONS,
    { obsType }, // TODO: use obsType in matchOn once #1240 is merged.
  );
  const hasImageData = useHasLoader(
    loaders, dataset, DataType.IMAGE,
    {}, // TODO: which properties to match on. Revisit after #830.
  );
  // Get data from loaders using the data hooks.
  const [{
    obsIndex: obsLocationsIndex,
    obsLocations,
  }, obsLocationsStatus, obsLocationsUrls, obsLocationsError] = useObsLocationsData(
    loaders, dataset, false,
    { setSpatialPointLayer: setMoleculesLayer },
    { spatialPointLayer: moleculesLayer },
    { obsType: 'molecule' }, // TODO: use dynamic obsType in matchOn once #1240 is merged.
  );
  const [{
    obsLabels: obsLocationsLabels,
  }, obsLabelsStatus, obsLabelsUrls, obsLabelsError] = useObsLabelsData(
    loaders, dataset, false, {}, {},
    { obsType: 'molecule' }, // TODO: use obsType in matchOn once #1240 is merged.
  );
  const [{
    obsIndex: obsCentroidsIndex,
    obsLocations: obsCentroids,
  }, obsCentroidsStatus, obsCentroidsUrls, obsCentroidsError] = useObsLocationsData(
    loaders, dataset, false, {}, {},
    { obsType }, // TODO: use dynamic obsType in matchOn once #1240 is merged.
  );
  const [
    obsSegmentationsData,
    obsSegmentationsStatus,
    obsSegmentationsUrls,
    obsSegmentationsError,
  ] = useObsSegmentationsData(
    loaders, dataset, false,
    { setSpatialSegmentationLayer: setCellsLayer },
    { spatialSegmentationLayer: cellsLayer },
    { obsType }, // TODO: use obsType in matchOn once #1240 is merged.
  );
  // The polygon and bitmask obsSegmentations loaders return this data.
  const {
    obsIndex: obsSegmentationsIndex,
    obsSegmentations,
    obsSegmentationsType,
  } = obsSegmentationsData as SpatialSegmentationsData;
  // In the case of obsSegmentations.raster.json files that have been
  // auto-upgraded from raster.json in older config versions,
  // it is possible to have an obsSegmentations file type in the dataset,
  // but one that returns `null` if all of the raster layers end up being
  // images rather than segmentation bitmasks.
  const hasSegmentationsData = hasSegmentationsLoader && !(
    obsSegmentationsStatus === STATUS.SUCCESS
    && !(obsSegmentations || obsSegmentationsType)
  );
  const [
    { obsSets: cellSets, obsSetsMembership }, obsSetsStatus, obsSetsUrls, obsSetsError,
  ] = useObsSetsData(
    loaders, dataset, false,
    { setObsSetSelection: setCellSetSelection, setObsSetColor: setCellSetColor },
    { obsSetSelection: cellSetSelection, obsSetColor: cellSetColor },
    { obsType },
  );

  const [
    // eslint-disable-next-line no-unused-vars
    expressionData, loadedFeatureSelection, featureSelectionStatus, featureSelectionErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, geneSelection,
    { obsType, featureType, featureValueType },
  );
  const [
    { obsIndex: matrixObsIndex }, matrixIndicesStatus, matrixIndicesUrls, matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );
  const [imageData, imageStatus, imageUrls, imageError] = useImageData(
    loaders, dataset, false,
    { setSpatialImageLayer: setRasterLayers },
    { spatialImageLayer: imageLayers },
    {}, // TODO: which properties to match on. Revisit after #830.
  );
  // The raster.json, OME-TIFF and OME-Zarr image loaders return this data.
  const { image } = (imageData ?? {}) as { image?: SpatialImageData | null };
  const { loaders: imageLayerLoaders = [], meta = [], instance } = image || {};

  // Initialize the sliders of image channels that do not have one,
  // using the channel's value statistics: [q1, max].
  // The image instance (an ImageWrapper) is only available for
  // OME-TIFF and OME-Zarr, which have a single image layer loader.
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!instance || imageLayerLoaders.length !== 1 || !Array.isArray(imageLayers)) {
      return undefined;
    }
    const channelsWithoutSlider = imageLayers.flatMap((layer, layerIndex) => (
      (layer.channels ?? []).map((channel, channelIndex) => ({
        layerIndex, channelIndex, channel, is3d: Boolean(layer.use3d),
      }))
    )).filter(({ channel }) => channel.slider == null && channel.selection?.c != null);
    if (channelsWithoutSlider.length === 0) {
      return undefined;
    }
    let isCancelled = false;
    Promise.all(channelsWithoutSlider.map(({ channel, is3d }) => (
      instance.getChannelWindow(
        queryClient,
        channel.selection.c,
        channel.selection.z ?? null,
        channel.selection.t ?? null,
        is3d,
      )
    ))).then((statsList) => {
      if (isCancelled) {
        return;
      }
      const newImageLayers = imageLayers.map((layer, layerIndex) => ({
        ...layer,
        channels: layer.channels?.map((channel, channelIndex) => {
          const i = channelsWithoutSlider.findIndex(item => (
            item.layerIndex === layerIndex && item.channelIndex === channelIndex
          ));
          const stats = statsList[i];
          return stats ? { ...channel, slider: [stats.iqr[0], stats.minMax[1]] } : channel;
        }),
      }));
      setRasterLayers(newImageLayers);
    }).catch((e) => {
      log.error('Failed to initialize image channel sliders.', e);
    });
    return () => {
      isCancelled = true;
    };
    // Deliberate dependency omission: setRasterLayers,
    // which is not referentially stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, imageLayers, imageLayerLoaders, queryClient]);
  const [
    neighborhoodsData, neighborhoodsStatus, neighborhoodsUrls, neighborhoodsError,
  ] = useNeighborhoodsData(
    loaders, dataset, false,
    { setSpatialNeighborhoodLayer: setNeighborhoodsLayer },
    { spatialNeighborhoodLayer: neighborhoodsLayer },
    {},
  );
  // The neighborhoods.json loader returns this data.
  const neighborhoods = neighborhoodsData as Neighborhoods | null;
  const [
    { featureLabelsMap: featureLabelsMapOrig },
    featureLabelsStatus,
    featureLabelsUrls,
    featureLabelsError,
  ] = useFeatureLabelsData(
    loaders, dataset, false, {}, {},
    { featureType },
  );
  const [featureLabelsMap, expandedFeatureLabelsStatus] = useExpandedFeatureLabelsMap(
    featureType, featureLabelsMapOrig, { stripCuriePrefixes: true },
  );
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
    ...obsLabelsErrorsMulti,
    obsLocationsError,
    obsLabelsError,
    obsCentroidsError,
    obsSegmentationsError,
    obsSetsError,
    ...featureSelectionErrors,
    matrixIndicesError,
    imageError,
    neighborhoodsError,
    featureLabelsError,
    annotationStoryError,
  ];

  const photometricInterpretation = (
    photometricInterpretationFromCoordination
    ?? instance?.getPhotometricInterpretation()
  );

  const isReady = useReady([
    obsLocationsStatus,
    obsLabelsStatus,
    obsCentroidsStatus,
    obsSegmentationsStatus,
    obsSetsStatus,
    featureSelectionStatus,
    matrixIndicesStatus,
    imageStatus,
    neighborhoodsStatus,
    featureLabelsStatus,
    expandedFeatureLabelsStatus,
    annotationStoryStatus,
  ]);
  const urls = useUrls([
    obsLocationsUrls,
    obsLabelsUrls,
    obsCentroidsUrls,
    obsSegmentationsUrls,
    obsSetsUrls,
    matrixIndicesUrls,
    imageUrls,
    neighborhoodsUrls,
    featureLabelsUrls,
    annotationStoryUrls,
  ]);

  const obsLocationsFeatureIndex = useMemo(() => {
    if (obsLocationsLabels) {
      return Array.from(new Set(obsLocationsLabels));
    }
    return null;
  }, [obsLocationsLabels]);
  const moleculesCount = obsLocationsFeatureIndex?.length || 0;
  const locationsCount = obsLocationsIndex?.length || 0;

  const [originalViewState, setOriginalViewState] = useState<OriginalViewState | null>(null);
  const [isSelectionPending, setIsSelectionPending] = useState(false);

  // Compute initial viewState values to use if targetX and targetY are not
  // defined in the initial configuration.
  const {
    initialTargetX: defaultTargetX, initialTargetY: defaultTargetY,
    initialTargetZ: defaultTargetZ, initialZoom: defaultZoom,
  } = useMemo(() => getInitialSpatialTargets({
    width,
    height,
    obsCentroids,
    obsSegmentations,
    obsSegmentationsType,
    // TODO: use obsLocations (molecules) here too.
    imageLayerLoaders,
    useRaster: Boolean(hasImageData),
    use3d,
    modelMatrices: meta.map(({ metadata }) => metadata?.transform?.matrix),
  }),
  // Deliberate dependency omissions: imageLayerLoaders and meta - using `image` as
  // an indirect dependency instead.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [image, use3d, hasImageData, obsCentroids, obsSegmentations, obsSegmentationsType,
    width, height,
  ]);

  useEffect(() => {
    // If it has not already been set, set the initial view state using
    // the auto-computed values from the useMemo above.
    if (typeof initialTargetX !== 'number' || typeof initialTargetY !== 'number') {
      const notYetInitialized = (typeof targetX !== 'number' || typeof targetY !== 'number');
      const stillDefaultInitialized = (targetX === defaultTargetX && targetY === defaultTargetY);
      if (notYetInitialized || stillDefaultInitialized) {
        setTargetX(defaultTargetX);
        setTargetY(defaultTargetY);
        setTargetZ(defaultTargetZ);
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
    // Deliberate dependency omissions: targetX, targetY
    // since we do not this to re-run on every single zoom/pan interaction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultTargetX, defaultTargetY, defaultTargetZ, defaultZoom,
    initialTargetX, initialTargetY, initialTargetZ, initialZoom,
  ]);

  const mergedCellSets = useMemo(() => mergeObsSets(
    cellSets, additionalCellSets,
  ), [cellSets, additionalCellSets]);

  const setCellSelectionProp = useCallback((v: string[]) => {
    setObsSelection(
      v, additionalCellSets, cellSetColor,
      setCellSetSelection, setAdditionalCellSets, setCellSetColor,
      setCellColorEncoding,
    );
  }, [additionalCellSets, cellSetColor, setCellColorEncoding,
    setAdditionalCellSets, setCellSetColor, setCellSetSelection]);

  const cellColors = useMemo(() => getCellColors({
    cellSets: mergedCellSets,
    cellSetSelection,
    cellSetColor,
    obsIndex: matrixObsIndex ?? null,
    theme,
  }), [mergedCellSets, theme,
    cellSetColor, cellSetSelection, matrixObsIndex]);

  const cellSelection = useMemo(() => Array.from(cellColors.keys()), [cellColors]);

  const getObsInfo = useGetObsInfo(
    observationsLabel, obsLabelsTypes, obsLabelsData, obsSetsMembership,
    cellSetSelection, tooltipObsSetsMode,
  );

  const getTooltipObsInfo = useCallback((
    tooltipObsId: string, tooltipObsType: HoverMode | null,
  ) => {
    if (tooltipObsType === HOVER_MODE.MOLECULE_LAYER) {
      // TODO: Augment getObsInfo to work with molecule obsTypes and obsLocationsLabels.
      return {
        'Molecule ID': tooltipObsId,
        // The molecule IDs are their indices (see MoleculesJsonAsObsLabels).
        'Molecule Name': obsLocationsLabels?.[Number(tooltipObsId)],
      };
    }
    return getObsInfo(tooltipObsId);
  }, [getObsInfo, obsLocationsLabels]);

  const [hoverData, setHoverData] = useState<(string | number)[] | null>(null);
  const [hoverCoord, setHoverCoord] = useState<number[] | null>(null);
  const [hoverMode, setHoverMode] = useState<HoverMode | null>(null);

  // Should hover position be used for tooltips?
  // If there are centroids for each observation, then we can use those
  // to position tooltips. However if there are not centroids,
  // the other option is to use the mouse location.
  const useHoverInfoForTooltip = !obsCentroids;

  const setHoverInfo = useCallback(debounce((
    data: (string | number)[] | null,
    coord: number[] | null,
    hoveredMode?: HoverMode,
  ) => {
    setHoverData(data);
    setHoverCoord(coord);
    setHoverMode(hoveredMode ?? null);
  }, 10, { trailing: true }),
  [setHoverData, setHoverCoord, setHoverMode]);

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
    use3d ? 0 : annotationTransitionDuration,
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
    setTargetZ(target[2] || null);
    setRotationX(newRotationX ?? null);
    setRotationOrbit(newRotationOrbit ?? null);
    setOrbitAxis(typeof newOrbitAxis === 'string' && newOrbitAxis ? newOrbitAxis : null);
  };

  const subtitle = makeSpatialSubtitle({
    observationsCount: obsSegmentationsIndex?.length || matrixObsIndex?.length || 0,
    observationsLabel,
    subobservationsCount: moleculesCount,
    subobservationsLabel,
    locationsCount,
  });

  // Convert a feature name into its index within the geneSelection.
  const featureAggregationStrategyToUse = resolveFeatureAggregationStrategy(
    featureAggregationStrategy, geneSelection,
  ) ?? DEFAULT_FEATURE_AGGREGATION_STRATEGY;

  const aggregatedExpressionData = useMemo(() => {
    if (
      featureAggregationStrategyToUse != null && expressionData && expressionData.length > 1
      && expressionData.every((arr): arr is FeatureArray => arr != null)
    ) {
      const aggregated = aggregateFeatureArrays(expressionData, featureAggregationStrategyToUse);
      return [aggregated];
    }
    return expressionData;
  }, [expressionData, featureAggregationStrategyToUse]);

  const {
    normData: uint8ExpressionData,
    extents: expressionExtents,
  } = useUint8FeatureSelection(aggregatedExpressionData);

  // The bitmask layer needs access to a array (i.e a texture) lookup of cell -> expression value
  // where each cell id indexes into the array.
  // Cell ids in `attrs.rows` do not necessaryily correspond to indices in that array, though,
  // so we create a "shifted" array where this is the case.
  const shiftedExpressionDataForBitmask = useMemo(() => {
    if (matrixObsIndex && uint8ExpressionData && obsSegmentationsType === 'bitmask') {
      const maxId = matrixObsIndex.reduce((max, curr) => Math.max(max, Number(curr)), 0);
      const result = new Uint8Array(maxId + 1);
      // eslint-disable-next-line no-plusplus
      for (let i = 0; i < matrixObsIndex.length; i++) {
        const id = matrixObsIndex[i];
        result.set(uint8ExpressionData[0].slice(i, i + 1), Number(id));
      }
      return [result];
    } return [new Uint8Array()];
  }, [matrixObsIndex, uint8ExpressionData, obsSegmentationsType]);

  // Set up a getter function for gene expression values, to be used
  // by the DeckGL layer to obtain values for instanced attributes.
  const getExpressionValue = useExpressionValueGetter({
    // eslint-disable-next-line no-unneeded-ternary
    instanceObsIndex: (obsSegmentationsIndex
      // When there are polygon cell segmentations.
      ? obsSegmentationsIndex
      // When there are not polygon cell segmentations, and we need to make fake diamonds.
      : obsCentroidsIndex
    ),
    matrixObsIndex,
    expressionData: uint8ExpressionData,
  });
  const canLoad3DLayers = imageLayerLoaders.some((loader) => {
    const resolutions = Array.isArray(loader.data) ? loader.data : [];
    return resolutions.some((_, res) => canLoadResolution(resolutions, res));
  });
  // Only show 3D options if we can theoretically load the data and it is allowed to be loaded.
  const canShow3DOptions = canLoad3DLayers
    && !(disable3d?.length === imageLayerLoaders.length) && !globalDisable3d;

  const options = useMemo(() => {
    // Only show button if there is expression or 3D data because only cells data
    // does not have any options (i.e for color encoding, you need to switch to expression data)
    if (canShow3DOptions || hasExpressionData) {
      return (
        <SpatialOptions
          observationsLabel={observationsLabel}
          cellColorEncoding={cellColorEncoding}
          setCellColorEncoding={setCellColorEncoding}
          setSpatialAxisFixed={setSpatialAxisFixed}
          spatialAxisFixed={spatialAxisFixed}
          use3d={use3d}
          tooltipsVisible={tooltipsVisible}
          setTooltipsVisible={setTooltipsVisible}
          geneExpressionColormap={geneExpressionColormap}
          setGeneExpressionColormap={setGeneExpressionColormap}
          geneExpressionColormapRange={geneExpressionColormapRange}
          setGeneExpressionColormapRange={setGeneExpressionColormapRange}
          canShowExpressionOptions={hasExpressionData}
          canShowColorEncodingOption={
            (hasLocationsData || hasSegmentationsData) && hasExpressionData
          }
          canShow3DOptions={canShow3DOptions}
          featureAggregationStrategy={featureAggregationStrategy}
          setFeatureAggregationStrategy={setFeatureAggregationStrategy}
        />
      );
    }
    return null;
  }, [canShow3DOptions, cellColorEncoding, geneExpressionColormap,
    geneExpressionColormapRange, setGeneExpressionColormap,
    hasLocationsData, hasSegmentationsData, hasExpressionData,
    observationsLabel, setCellColorEncoding,
    setGeneExpressionColormapRange, setSpatialAxisFixed, spatialAxisFixed, use3d,
    tooltipsVisible, setTooltipsVisible,
    featureAggregationStrategy, setFeatureAggregationStrategy,
  ]);

  useEffect(() => {
    // For backwards compatibility (diamond case).
    // Log to the console to alert the user that the auto-generated diamonds are being used.
    if (!hasSegmentationsData
      && cellsLayer && !obsSegmentations && !obsSegmentationsIndex
      && obsCentroids && obsCentroidsIndex
    ) {
      log.warn('Rendering cell segmentation diamonds for backwards compatibility.');
    }
  }, [hasSegmentationsData, cellsLayer, obsSegmentations, obsSegmentationsIndex,
    obsCentroids, obsCentroidsIndex,
  ]);

  // Without useMemo, this would propagate a change every time the component
  // re - renders as opposed to when it has to.
  const resolutionFilteredImageLayerLoaders = useMemo(() => {
    const shouldUseFullData = (index: number) => (
      Array.isArray(useFullResolutionImage) && useFullResolutionImage.includes(meta[index].name)
    );
    return imageLayerLoaders.map((ll, index): SpatialImageLoader => (
      shouldUseFullData(index) && Array.isArray(ll.data) ? { ...ll, data: ll.data[0] } : ll
    ));
  }, [imageLayerLoaders, useFullResolutionImage, meta]);

  const [channelNames, channelColors] = useMemo(() => {
    let names: string[] = [];
    let colors: number[][] = [];

    if (
      imageLayers && imageLayers.length > 0
      && imageLayerLoaders && imageLayerLoaders.length > 0
    ) {
      const firstImageLayer = imageLayers[0];
      const firstImageLayerLoader = imageLayerLoaders?.[firstImageLayer?.index];
      if (
        firstImageLayer && !firstImageLayer.colormap && firstImageLayer.channels
        && firstImageLayerLoader
      ) {
        const allChannels = firstImageLayerLoader.channels;
        // Bioformats-Zarr uses selection.channel but OME-TIFF and OME-Zarr use selection.c
        names = firstImageLayer.channels
          .map(c => allChannels[
            c.selection.channel === undefined ? c.selection.c : c.selection.channel
          ]);
        // A channel without a color is not rendered, so its name is white.
        colors = firstImageLayer
          .channels.map(c => c.color ?? [255, 255, 255]);
      }
    }

    return [names, colors];
  }, [imageLayers, imageLayerLoaders]);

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
      options={options}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.SPATIAL}
    >
      <div style={{
        position: 'absolute',
        bottom: '5px',
        left: '5px',
        zIndex: 6,
      }}
      >
        {channelNamesVisible && channelNames ? channelNames.map((name, i) => (
          <Typography
            variant="h6"
            key={`${name}-${colorArrayToString(channelColors[i])}`}
            style={{
              color: colorArrayToString(channelColors[i]),
              fontSize: '14px',
            }}
          >
            {name}
          </Typography>
        )) : null}
      </div>
      <Spatial
        ref={deckRef}
        uuid={uuid}
        onSelectionBusy={setIsSelectionPending}
        width={width}
        height={height}
        viewState={{
          zoom,
          target: [targetX, targetY, targetZ],
          rotationX: rotationX ?? undefined,
          rotationY,
          rotationZ,
          rotationOrbit: rotationOrbit ?? undefined,
          orbitAxis,
          ...annotationTransitionProps,
        }}
        setViewState={setViewState}
        originalViewState={originalViewState}
        imageLayerDefs={imageLayers}
        obsSegmentationsLayerDefs={cellsLayer}
        obsLocationsLayerDefs={moleculesLayer}
        neighborhoodLayerDefs={neighborhoodsLayer}
        obsLocationsIndex={obsLocationsIndex}
        obsSegmentationsIndex={obsSegmentationsIndex}
        obsLocations={obsLocations}
        obsLocationsLabels={obsLocationsLabels}
        obsLocationsFeatureIndex={obsLocationsFeatureIndex}
        hasSegmentations={hasSegmentationsData}
        obsSegmentations={obsSegmentations}
        obsSegmentationsType={obsSegmentationsType}
        obsCentroids={obsCentroids}
        obsCentroidsIndex={obsCentroidsIndex}
        cellFilter={cellFilter}
        cellSelection={cellSelection}
        cellHighlight={cellHighlight}
        cellColors={cellColors}
        neighborhoods={neighborhoods}
        imageLayerLoaders={resolutionFilteredImageLayerLoaders}
        setCellFilter={setCellFilter}
        setCellSelection={setCellSelectionProp}
        setCellHighlight={setCellHighlight}
        setHoverInfo={setHoverInfo}
        setMoleculeHighlight={setMoleculeHighlight}
        setComponentHover={() => {
          setComponentHover(uuid);
        }}
        updateViewInfo={setComponentViewInfo}
        imageLayerCallbacks={imageLayerCallbacks}
        segmentationLayerCallbacks={segmentationLayerCallbacks}
        spatialAxisFixed={spatialAxisFixed}
        geneExpressionColormap={geneExpressionColormap}
        geneExpressionColormapRange={geneExpressionColormapRange}
        expressionData={shiftedExpressionDataForBitmask}
        cellColorEncoding={cellColorEncoding}
        getExpressionValue={getExpressionValue}
        theme={theme}
        useFullResolutionImage={useFullResolutionImage}
        photometricInterpretation={photometricInterpretation}
        annotationShapes={annotationShapes}
        annotationOverlayVisible={annotationOverlayVisible}
        annotationSemanticZoom={annotationSemanticZoom}
        {...annotationEditingProps}
      />
      {tooltipsVisible && width && height && (
        <SpatialTooltipSubscriber
          parentUuid={uuid}
          obsHighlight={cellHighlight || moleculeHighlight}
          width={width}
          height={height}
          getObsInfo={getTooltipObsInfo}
          useHoverInfoForTooltip={useHoverInfoForTooltip}
          hoverData={hoverData}
          hoverCoord={hoverCoord}
          hoverMode={hoverMode}
          getObsIdFromHoverData={getObsIdFromHoverData}
          featureType={featureType}
          featureLabelsMap={featureLabelsMap}
        />
      )}
      <Legend
        visible
        // Fix to dark theme due to black background of spatial plot.
        theme="dark"
        featureType={featureType}
        featureValueType={featureValueType}
        obsColorEncoding={cellColorEncoding}
        obsSetSelection={cellSetSelection}
        featureSelection={geneSelection}
        featureLabelsMap={featureLabelsMap}
        featureValueColormap={geneExpressionColormap}
        featureValueColormapRange={geneExpressionColormapRange}
        setFeatureValueColormapRange={setGeneExpressionColormapRange}
        extent={expressionExtents?.[0]}
        featureAggregationStrategy={featureAggregationStrategyToUse}
      />
    </TitleInfo>
  );
}
