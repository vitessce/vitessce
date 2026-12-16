import React, { useMemo, type RefObject } from 'react';
import type { CoordinationSettersByScope, CoordinationValuesByScope } from '@vitessce/vit-s';
import type { CoordinationScopes, ImageData } from '@vitessce/types';
import type { Theme } from '@vitessce/utils';
import SpotLayerController from './SpotLayerController.js';
import PointLayerController, {
  type PointMatrixIndicesData,
  type TiledPointsLoadingProgress,
} from './PointLayerController.js';
import SegmentationLayerController from './SegmentationLayerController.js';
import ImageLayerController from './ImageLayerController.js';
import GlobalDimensionSlider from './GlobalDimensionSlider.js';
import type { LoadingProgress } from './LoadingStatusIndicator.js';
import type {
  IMAGE_CHANNEL_PARAMETERS,
  IMAGE_LAYER_PARAMETERS,
  POINT_LAYER_PARAMETERS,
  SEGMENTATION_CHANNEL_PARAMETERS,
  SEGMENTATION_LAYER_PARAMETERS,
  SPOT_LAYER_PARAMETERS,
  Setter,
  Value,
} from './coordination-parameters.js';

/** The [values, setters] by layer scope, as useComplexCoordination returns them. */
type LayerCoordination<P extends readonly string[]> = [
  CoordinationValuesByScope<P>, CoordinationSettersByScope<P>,
];

/**
 * The [values, setters] by layer scope, then by channel scope,
 * as useComplexCoordinationSecondary returns them.
 */
type ChannelCoordination<P extends readonly string[]> = [
  Record<string, CoordinationValuesByScope<P>>,
  Record<string, CoordinationSettersByScope<P>>,
];

/** The volume loading status, which the spatial-accelerated view reports. */
export type VolumeLoadingStatus = {
  loadingProgress?: LoadingProgress | null;
  onStopLoading?: () => void;
  onRestartLoading?: () => void;
  stillRef?: RefObject<boolean>;
};

export type LayerControllerProps = {
  theme: Theme;
  coordinationScopesRaw: CoordinationScopes;

  segmentationLayerScopes: string[];
  segmentationLayerCoordination: LayerCoordination<typeof SEGMENTATION_LAYER_PARAMETERS>;

  segmentationChannelScopesByLayer: Record<string, string[]>;
  segmentationChannelCoordination: ChannelCoordination<typeof SEGMENTATION_CHANNEL_PARAMETERS>;

  images: Record<string, ImageData | undefined>;
  imageLayerScopes: string[];
  imageLayerCoordination: LayerCoordination<typeof IMAGE_LAYER_PARAMETERS>;
  targetT: number | null;
  targetZ: number | null;
  setTargetT: Setter<'spatialTargetT'>;
  setTargetZ: Setter<'spatialTargetZ'>;
  spatialRenderingMode: Value<'spatialRenderingMode'>;
  setSpatialRenderingMode: Setter<'spatialRenderingMode'>;

  imageChannelScopesByLayer: Record<string, string[]>;
  imageChannelCoordination: ChannelCoordination<typeof IMAGE_CHANNEL_PARAMETERS>;

  spotLayerScopes: string[];
  spotLayerCoordination: LayerCoordination<typeof SPOT_LAYER_PARAMETERS>;

  pointLayerScopes: string[];
  pointLayerCoordination: LayerCoordination<typeof POINT_LAYER_PARAMETERS>;
  pointMultiIndicesData: Record<string, PointMatrixIndicesData | undefined> | undefined;

  volumeLoadingStatus: VolumeLoadingStatus | undefined;
  tiledPointsLoadingProgress: TiledPointsLoadingProgress | undefined;
  layerPerFeatureForPoints: boolean;
  globalDisable3d: boolean;
  forceEnable3d: boolean;
};

export default function LayerController(props: LayerControllerProps) {
  const {
    theme,
    coordinationScopesRaw,

    segmentationLayerScopes,
    segmentationLayerCoordination,

    segmentationChannelScopesByLayer,
    segmentationChannelCoordination,

    images,
    imageLayerScopes,
    imageLayerCoordination,
    targetT,
    targetZ,
    setTargetT,
    setTargetZ,
    spatialRenderingMode,
    setSpatialRenderingMode,

    imageChannelScopesByLayer,
    imageChannelCoordination,

    spotLayerScopes,
    spotLayerCoordination,

    pointLayerScopes,
    pointLayerCoordination,
    pointMultiIndicesData,

    volumeLoadingStatus,
    tiledPointsLoadingProgress,
    layerPerFeatureForPoints,
    globalDisable3d,
    forceEnable3d,
  } = props;

  const anyLayerHasT = Object.values(images || {})
    .some(image => image?.image?.instance.hasTStack());
  // forceEnable3d lets a config show the switch with no Z-stack image at all (e.g. a
  // Neuroglancer-only view with just segmentation meshes and/or points, which is always
  // 3D-capable)
  const anyLayerHasZ = forceEnable3d || Object.values(images || {})
    .some(image => image?.image?.instance.hasZStack());

  const maxT = Object.values(images || {})
    .reduce((a, h) => Math.max(a, h?.image?.instance.getNumT() ?? 1), 1) - 1;
  const maxZ = Object.values(images || {})
    .reduce((a, h) => Math.max(a, h?.image?.instance.getNumZ() ?? 1), 1) - 1;

  const reversedImageLayerScopes = useMemo(() => (
    [...(imageLayerScopes || [])].reverse()
  ), [imageLayerScopes]);

  const reversedSpotLayerScopes = useMemo(() => (
    [...(spotLayerScopes || [])].reverse()
  ), [spotLayerScopes]);
  const reversedPointLayerScopes = useMemo(() => (
    [...(pointLayerScopes || [])].reverse()
  ), [pointLayerScopes]);

  const reversedSegmentationLayerScopes = useMemo(() => (
    [...(segmentationLayerScopes || [])].reverse()
  ), [segmentationLayerScopes]);

  return (
    <div>
      {/* Global T and Z sliders */}
      {anyLayerHasZ ? (
        <GlobalDimensionSlider
          label="Z"
          targetValue={targetZ}
          setTargetValue={setTargetZ}
          max={maxZ}
          spatialRenderingMode={spatialRenderingMode}
          setSpatialRenderingMode={setSpatialRenderingMode}
          enable3d={!globalDisable3d}
        />
      ) : null}
      {anyLayerHasT ? (
        <GlobalDimensionSlider
          label="T"
          targetValue={targetT}
          setTargetValue={setTargetT}
          max={maxT}
        />
      ) : null}
      {/* Point layers: */}
      {pointLayerScopes && reversedPointLayerScopes.map(layerScope => (
        <PointLayerController
          key={layerScope}
          theme={theme}
          layerCoordination={pointLayerCoordination[0][layerScope]}
          setLayerCoordination={pointLayerCoordination[1][layerScope]}
          pointMatrixIndicesData={pointMultiIndicesData?.[layerScope]}
          tiledPointsLoadingProgress={tiledPointsLoadingProgress}
          layerPerFeatureForPoints={layerPerFeatureForPoints}
        />
      ))}
      {/* Spot layers: */}
      {spotLayerScopes && reversedSpotLayerScopes.map(layerScope => (
        <SpotLayerController
          key={layerScope}
          theme={theme}
          layerCoordination={spotLayerCoordination[0][layerScope]}
          setLayerCoordination={spotLayerCoordination[1][layerScope]}
        />
      ))}
      {/* Segmentation layers: */}
      {segmentationLayerScopes && reversedSegmentationLayerScopes.map(layerScope => (
        <SegmentationLayerController
          key={layerScope}
          theme={theme}
          layerScope={layerScope}
          layerCoordination={segmentationLayerCoordination[0][layerScope]}
          channelScopes={segmentationChannelScopesByLayer[layerScope]}
          channelCoordination={segmentationChannelCoordination[0][layerScope]}
          setChannelCoordination={segmentationChannelCoordination[1][layerScope]}
        />
      ))}
      {/* Image layers: */}
      {imageLayerScopes && reversedImageLayerScopes.map(layerScope => (
        <ImageLayerController
          key={layerScope}
          theme={theme}
          coordinationScopesRaw={coordinationScopesRaw}
          layerScope={layerScope}
          layerCoordination={imageLayerCoordination[0][layerScope]}
          setLayerCoordination={imageLayerCoordination[1][layerScope]}
          channelScopes={imageChannelScopesByLayer[layerScope]}
          channelCoordination={imageChannelCoordination[0][layerScope]}
          setChannelCoordination={imageChannelCoordination[1][layerScope]}
          image={images[layerScope]?.image?.instance} /* TODO: remove extra instance accessor */
          featureIndex={images[layerScope]?.featureIndex}
          targetT={targetT}
          targetZ={targetZ}
          spatialRenderingMode={spatialRenderingMode}
          volumeLoadingProgress={volumeLoadingStatus?.loadingProgress}
          onStopVolumeLoading={volumeLoadingStatus?.onStopLoading}
          onRestartVolumeLoading={volumeLoadingStatus?.onRestartLoading}
          volumeStillRef={volumeLoadingStatus?.stillRef}
        />
      ))}
    </div>
  );
}
