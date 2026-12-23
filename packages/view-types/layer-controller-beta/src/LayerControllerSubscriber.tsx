/* eslint-disable max-len */
import React, { useRef, useEffect, useCallback } from 'react';
import {
  TitleInfo,
  useReady,
  useClosestVitessceContainerSize,
  useWindowDimensions,
  useCoordination,
  useLoaders,
  useAuxiliaryCoordination,
  useComponentLayout,
  useMultiObsSpots,
  useMultiObsPoints,
  useMultiObsSegmentations,
  useMultiImages,
  usePointMultiObsFeatureMatrixIndices,
  useMergeCoordination,
  useComplexCoordination,
  useMultiCoordinationScopesNonNull,
  useMultiCoordinationScopesSecondaryNonNull,
  useComplexCoordinationSecondary,
  useCoordinationScopes,
  useCoordinationScopesBy,
} from '@vitessce/vit-s';
import {
  ViewType,
  CoordinationType,
  COMPONENT_COORDINATION_TYPES,
  ViewHelpMapping,
} from '@vitessce/constants-internal';
import type { ViewProps } from '@vitessce/vit-s';
import LayerController, { type LayerControllerProps } from './LayerController.js';
import {
  IMAGE_CHANNEL_PARAMETERS,
  IMAGE_LAYER_PARAMETERS,
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
  SPOT_LAYER_PARAMETERS,
} from './coordination-parameters.js';

/**
 * A camera preset. Each property is a coordination value to set
 * when the preset is applied.
 */
export type CameraPreset = {
  spatialZoom?: number;
  spatialTargetX?: number;
  spatialTargetY?: number;
  spatialTargetZ?: number;
  spatialTargetT?: number;
  spatialRotationX?: number;
  spatialRotationOrbit?: number;
};

export type LayerControllerSubscriberProps = Omit<ViewProps, 'uuid'> & {
  uuid: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  title?: string;
  layerPerFeatureForPoints?: boolean;
  globalDisable3d?: boolean;
  forceEnable3d?: boolean;
  cameraPresets?: CameraPreset[];
  helpText?: string;
};

/**
 * A subscriber component for the spatial layer controller.
 * @param props.theme The current theme name.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title The component title.
 * @param props.globalDisable3d Hide the 3D rendering-mode switch, so this view cannot
 * enter volume rendering. Named to match the equivalent prop on the legacy `layerController`.
 * @param props.cameraPresets An array of camera preset objects,
 * which can be applied by the user by pressing CTRL+[0-9].
 * Each preset object can have the following coordination properties:
 * spatialTargetX, spatialTargetY, spatialTargetZ, spatialTargetT,
 * spatialRotationX, spatialRotationOrbit, and spatialZoom.
 */
export function LayerControllerSubscriber(props: LayerControllerSubscriberProps) {
  const {
    coordinationScopes: coordinationScopesRaw,
    coordinationScopesBy: coordinationScopesByRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    title = 'Spatial Layers',
    uuid,
    layerPerFeatureForPoints = false,
    globalDisable3d = false,
    forceEnable3d = false,
    cameraPresets,
    helpText = ViewHelpMapping.LAYER_CONTROLLER_BETA,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const mergeCoordination = useMergeCoordination();

  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);
  const coordinationScopesBy = useCoordinationScopesBy(coordinationScopes, coordinationScopesByRaw);

  // Get "props" from the coordination space.
  const [
    {
      dataset,
      spatialTargetT: targetT,
      spatialTargetZ: targetZ,
      spatialRenderingMode,
    },
    {
      setSpatialTargetX: setTargetX,
      setSpatialTargetY: setTargetY,
      setSpatialTargetZ: setTargetZ,
      setSpatialTargetT: setTargetT,
      setSpatialRotationX: setRotationX,
      setSpatialRotationOrbit: setRotationOrbit,
      setSpatialZoom: setZoom,
      setSpatialRenderingMode,
    },
  ] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.LAYER_CONTROLLER_BETA],
    coordinationScopes,
  );

  // Apply a camera preset by calling the coordination setters.
  const applyPreset = useCallback((preset: CameraPreset) => {
    if (!preset) return;
    if (typeof preset?.spatialZoom === 'number') setZoom(preset.spatialZoom);
    if (typeof preset?.spatialTargetX === 'number') setTargetX(preset.spatialTargetX);
    if (typeof preset?.spatialTargetY === 'number') setTargetY(preset.spatialTargetY);
    if (typeof preset?.spatialTargetZ === 'number') setTargetZ(preset.spatialTargetZ);
    if (typeof preset?.spatialTargetT === 'number') setTargetT(preset.spatialTargetT);
    if (typeof preset?.spatialRotationX === 'number') setRotationX(preset.spatialRotationX);
    if (typeof preset?.spatialRotationOrbit === 'number') setRotationOrbit(preset.spatialRotationOrbit);
  }, [setZoom, setTargetX, setTargetY, setTargetZ, setTargetT, setRotationX, setRotationOrbit]);

  // Listen for CTRL + digit keypresses to apply camera presets
  useEffect(() => {
    // Do not set up any listeners if no camera presets were passed.
    if (!Array.isArray(cameraPresets)) return undefined;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey;
      if (!isCtrl) return;
      const digitMatch = e.code.match(/^Digit(\d)$/);
      if (!digitMatch || !Array.isArray(digitMatch) || digitMatch.length < 2) return;

      // If we get to this point, digitMatch is an array like ['Digit1', '1'],
      // so the digit is at index 1 as a string.
      const index = parseInt(digitMatch[1], 10);
      if (index >= 0 && index <= 9 && index < cameraPresets.length) {
        const preset = cameraPresets[index];
        applyPreset(preset);
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cameraPresets, applyPreset]);

  // Normalize arrays and non-arrays to always be arrays.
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

  // Get volume loading status from auxiliary coordination (shared with Spatial view)
  const [
    {
      volumeLoadingProgress: volumeLoadingStatus,
      tiledPointsLoadingProgress,
    },
  ] = useAuxiliaryCoordination(
    [
      'spatialAcceleratedVolumeLoadingProgress',
      'spatialTiledPointsLoadingProgress',
    ],
    coordinationScopes,
  );

  /*
  const [
    {
      imageLayerCallbacks,
      areLoadingImageChannels,
      segmentationLayerCallbacks,
      areLoadingSegmentationChannels,
    },
    {
      setImageLayerCallbacks,
      setAreLoadingImageChannels,
      setSegmentationLayerCallbacks,
      setAreLoadingSegmentationChannels,
    },
  ] = useAuxiliaryCoordination(
    COMPONENT_COORDINATION_TYPES.layerController,
    coordinationScopes,
  );
  */
  // Spatial layout + window size is needed for the "re-center" button to work properly.
  // Dimensions of the Spatial component can be inferred and used for resetting view state to
  // a nice, centered view.
  const [spatialLayout] = useComponentLayout('spatial', ['spatialImageLayer'], coordinationScopes);
  const layerControllerRef = useRef<HTMLDivElement>(null);
  const [componentWidth, componentHeight] = useClosestVitessceContainerSize(layerControllerRef);
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();

  const [, obsSegmentationsDataStatus, , obsSegmentationsErrors] = useMultiObsSegmentations(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const [imageDataRaw, imageDataStatus, , imageErrors] = useMultiImages(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const [, obsSpotsDataStatus, , obsSpotsErrors] = useMultiObsSpots(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );
  const [, obsPointsDataStatus, , obsPointsErrors] = useMultiObsPoints(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
    mergeCoordination, uuid,
  );

  const [pointMultiIndicesDataRaw, pointMultiIndicesDataStatus, pointMultiIndicesDataErrors] = usePointMultiObsFeatureMatrixIndices(
    coordinationScopes, coordinationScopesBy, loaders, dataset,
  );

  // The data hooks and the auxiliary store return unknown values.
  // The casts below give the shapes that the loaders and the spatial views provide.
  const imageData = imageDataRaw as LayerControllerProps['images'];
  const pointMultiIndicesData = pointMultiIndicesDataRaw as LayerControllerProps['pointMultiIndicesData'];

  // Consolidate error values from data hooks.
  const errors = [
    ...obsSegmentationsErrors,
    ...imageErrors,
    ...obsSpotsErrors,
    ...obsPointsErrors,
    ...pointMultiIndicesDataErrors,
  ];

  const isReady = useReady([
    obsSpotsDataStatus,
    obsPointsDataStatus,
    obsSegmentationsDataStatus,
    imageDataStatus,
    pointMultiIndicesDataStatus,
  ]);

  return (
    <TitleInfo
      title={title}
      isScroll
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      isReady={isReady}
      errors={errors}
      helpText={helpText}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.LAYER_CONTROLLER_BETA}
    >
      <LayerController
        theme={theme}
        coordinationScopesRaw={coordinationScopesRaw}

        segmentationLayerScopes={segmentationLayerScopes}
        segmentationLayerCoordination={segmentationLayerCoordination}

        segmentationChannelScopesByLayer={segmentationChannelScopesByLayer}
        segmentationChannelCoordination={segmentationChannelCoordination}

        images={imageData}
        imageLayerScopes={imageLayerScopes}
        imageLayerCoordination={imageLayerCoordination}
        targetT={targetT}
        targetZ={targetZ}
        setTargetT={setTargetT}
        setTargetZ={setTargetZ}
        spatialRenderingMode={spatialRenderingMode}
        setSpatialRenderingMode={setSpatialRenderingMode}

        imageChannelScopesByLayer={imageChannelScopesByLayer}
        imageChannelCoordination={imageChannelCoordination}

        spotLayerScopes={spotLayerScopes}
        spotLayerCoordination={spotLayerCoordination}

        pointLayerScopes={pointLayerScopes}
        pointLayerCoordination={pointLayerCoordination}
        pointMultiIndicesData={pointMultiIndicesData}
        layerPerFeatureForPoints={layerPerFeatureForPoints}
        globalDisable3d={globalDisable3d}
        forceEnable3d={forceEnable3d}
        volumeLoadingStatus={volumeLoadingStatus as LayerControllerProps['volumeLoadingStatus']}
        tiledPointsLoadingProgress={
          tiledPointsLoadingProgress as LayerControllerProps['tiledPointsLoadingProgress']
        }
      />
    </TitleInfo>
  );
}
