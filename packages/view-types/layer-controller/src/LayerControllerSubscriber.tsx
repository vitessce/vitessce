import React, { useCallback, useRef } from 'react';
import type { Ref } from 'react';
import { Grid } from '@vitessce/styles';
import {
  TitleInfo,
  useReady,
  useClosestVitessceContainerSize, useWindowDimensions,
  useImageData,
  useObsLocationsData,
  useObsSegmentationsData,
  useCoordination,
  useLoaders,
  useAuxiliaryCoordination,
  useComponentLayout,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import type { CoordinationValueOf } from '@vitessce/schemas';
import type { RasterLayerMeta } from '@vitessce/spatial-utils';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import { capitalize } from '@vitessce/utils';
import { initializeLayerChannels, DEFAULT_RASTER_LAYER_PROPS } from '@vitessce/spatial-utils';
import { BITMASK_MAX_CHANNELS } from '@vitessce/gl';
import RasterChannelController from './RasterChannelController.js';
import BitmaskChannelController from './BitmaskChannelController.js';
import VectorLayerController from './VectorLayerController.js';
import LayerController from './LayerController.js';
import ImageAddButton from './ImageAddButton.js';
import type {
  ImageLayer, LayerCallback, LayerLoader, LayerViewState,
} from './types.js';

type ChannelsSortOrder = 'original' | 'alphabetical';
type MoleculesLayer = NonNullable<CoordinationValueOf<'spatialPointLayer'>>;
type SegmentationLayer = NonNullable<CoordinationValueOf<'spatialSegmentationLayer'>>;
type ViewStateSetter = (value: number | null) => void;

/** The images of the legacy raster loaders, such as raster.json and image.ome-zarr. */
type LegacyImageLayers = {
  loaders?: LayerLoader[];
  meta?: RasterLayerMeta[];
  instance?: { getPhotometricInterpretation(): string };
};

/** The values of the auxiliary store that this view and the spatial view share. */
type AuxiliaryValues = {
  imageLayerCallbacks?: LayerCallback[];
  areLoadingImageChannels?: boolean[][];
  segmentationLayerCallbacks?: LayerCallback[];
  areLoadingSegmentationChannels?: boolean[][];
};
type AuxiliarySetter = (value: unknown) => void;

type LayerControllerMemoizedProps = {
  title: string;
  errors: (Error | null | undefined)[];
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  removeGridComponent: ViewProps['removeGridComponent'];
  theme: string;
  isReady: boolean;
  dataset: string | null;
  obsType: string;
  moleculesLayer: MoleculesLayer | null;
  setMoleculesLayer: (layer: MoleculesLayer | null) => void;
  // May be one polygon layer object or an array of bitmask layers.
  cellsLayer: SegmentationLayer | null;
  setCellsLayer: (layer: SegmentationLayer | null) => void;
  rasterLayers: ImageLayer[] | null;
  imageLayerLoaders: LayerLoader[] | undefined;
  imageLayerMeta: RasterLayerMeta[] | undefined;
  imageLayerCallbacks: LayerCallback[] | undefined;
  setImageLayerCallbacks: AuxiliarySetter;
  areLoadingImageChannels: boolean[][] | undefined;
  setAreLoadingImageChannels: AuxiliarySetter;
  handleRasterLayerChange: (layer: ImageLayer, i: number) => void;
  handleRasterLayerRemove: (i: number) => void;
  photometricInterpretation: string | undefined;
  obsSegmentationsType: string | undefined;
  segmentationLayerLoaders: LayerLoader[] | null | undefined;
  segmentationLayerMeta: RasterLayerMeta[] | null | undefined;
  segmentationLayerCallbacks: LayerCallback[] | undefined;
  setSegmentationLayerCallbacks: AuxiliarySetter;
  areLoadingSegmentationChannels: boolean[][] | undefined;
  setAreLoadingSegmentationChannels: AuxiliarySetter;
  handleSegmentationLayerChange: (layer: ImageLayer, i: number) => void;
  handleSegmentationLayerRemove: (i: number) => void;
  disable3d: string[] | undefined;
  globalDisable3d: boolean | undefined;
  layerIs3DIndex: number | undefined;
  setZoom: ViewStateSetter;
  setTargetX: ViewStateSetter;
  setTargetY: ViewStateSetter;
  setTargetZ: ViewStateSetter;
  setRotationX: ViewStateSetter;
  setRotationOrbit: ViewStateSetter;
  componentHeight: number;
  componentWidth: number;
  spatialLayout: { h?: number; w?: number } | undefined;
  handleImageAdd: (index: number) => void;
  enableLayerButtonsWithOneLayer: boolean | undefined;
  channelsSortOrder: ChannelsSortOrder;
  setChannelsSortOrder: (channelsSortOrder: ChannelsSortOrder) => void;
  helpText: string;
  helpViewTypes: ViewProps['helpViewTypes'];
  ref: Ref<HTMLDivElement>;
};

function LayerControllerView(props: LayerControllerMemoizedProps) {
  const {
    ref,
    title,
    errors,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    isReady,
    dataset,
    obsType,
    moleculesLayer,
    setMoleculesLayer,
    cellsLayer, // May be one polygon layer object or an array of bitmask layers.
    setCellsLayer,

    rasterLayers,
    imageLayerLoaders,
    imageLayerMeta,
    imageLayerCallbacks,
    setImageLayerCallbacks,
    areLoadingImageChannels,
    setAreLoadingImageChannels,
    handleRasterLayerChange,
    handleRasterLayerRemove,
    photometricInterpretation,

    obsSegmentationsType,
    segmentationLayerLoaders,
    segmentationLayerMeta,
    segmentationLayerCallbacks,
    setSegmentationLayerCallbacks,
    areLoadingSegmentationChannels,
    setAreLoadingSegmentationChannels,
    handleSegmentationLayerChange,
    handleSegmentationLayerRemove,

    disable3d,
    globalDisable3d,
    layerIs3DIndex,
    setZoom,
    setTargetX,
    setTargetY,
    setTargetZ,
    setRotationX,
    setRotationOrbit,
    componentHeight,
    componentWidth,
    spatialLayout,
    handleImageAdd,
    enableLayerButtonsWithOneLayer,
    channelsSortOrder,
    setChannelsSortOrder,
    helpText,
    helpViewTypes,
  } = props;
  const shouldShowImageLayerButton = Boolean(
    enableLayerButtonsWithOneLayer || (imageLayerLoaders?.length ?? 0) > 1,
  );
  const setViewState = ({
    zoom: newZoom,
    target,
    rotationX: newRotationX,
    rotationOrbit: newRotationOrbit,
  }: LayerViewState) => {
    setZoom(newZoom);
    setTargetX(target[0]);
    setTargetY(target[1]);
    setTargetZ(target[2]);
    setRotationX(newRotationX);
    setRotationOrbit(newRotationOrbit);
  };
  const spatialHeight = (componentHeight * (spatialLayout?.h ?? 1)) / 12;
  const spatialWidth = (componentWidth * (spatialLayout?.w ?? 1)) / 12;
  return (
    <TitleInfo
      title={title}
      isScroll
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.LAYER_CONTROLLER}
    >
      <div className="layer-controller-container" ref={ref}>
        {moleculesLayer && (
          <VectorLayerController
            key={`${dataset}-molecules`}
            label="Molecules"
            layerType="molecules"
            layer={moleculesLayer}
            handleLayerChange={setMoleculesLayer}
          />
        )}
        {cellsLayer && !Array.isArray(cellsLayer) && obsSegmentationsType === 'polygon' && (
          <VectorLayerController
            key={`${dataset}-cells`}
            label={`${capitalize(obsType)} Segmentations`}
            layerType="cells"
            layer={cellsLayer}
            handleLayerChange={setCellsLayer}
          />
        )}
        {/* Segmentation bitmask layers: */}
        {Array.isArray(cellsLayer) && obsSegmentationsType === 'bitmask'
          && cellsLayer.map((layer, i) => {
            const { index } = layer;
            const loader = segmentationLayerLoaders?.[index];
            const layerMeta = segmentationLayerMeta?.[index];
            const isRaster = false;
            // Set up the call back mechanism so that each layer manages
            // callbacks/loading state for itself and its channels.
            const setSegmentationLayerCallback = (cb: LayerCallback) => {
              const newRasterLayersCallbacks = [
                ...(segmentationLayerCallbacks || []),
              ];
              newRasterLayersCallbacks[i] = cb;
              setSegmentationLayerCallbacks(newRasterLayersCallbacks);
            };
            const areLayerChannelsLoading = (areLoadingSegmentationChannels || [])[i] || [];
            const setAreLayerChannelsLoading = (v: boolean[]) => {
              const newAreLoadingImageChannels = [
                ...(areLoadingSegmentationChannels || []),
              ];
              newAreLoadingImageChannels[i] = v;
              setAreLoadingSegmentationChannels(newAreLoadingImageChannels);
            };
            return loader && layerMeta ? (
              <Grid
                // eslint-disable-next-line react/no-array-index-key
                key={`${dataset}-raster-${index}-${i}`}
                sx={{ marginTop: '10px' }}
              >
                <LayerController
                  name={layerMeta.name}
                  layer={layer}
                  loader={loader}
                  theme={theme}
                  handleLayerChange={v => handleSegmentationLayerChange(v, i)}
                  handleLayerRemove={() => handleSegmentationLayerRemove(i)}
                  ChannelController={BitmaskChannelController}
                  maxChannels={BITMASK_MAX_CHANNELS}
                  shouldShowTransparentColor={isRaster}
                  shouldShowDomain={isRaster}
                  shouldShowColormap={isRaster}
                  // Disable 3D if given explicit instructions to do so
                  // or if another layer is using 3D mode.
                  disable3d={
                    globalDisable3d
                    || (disable3d || []).indexOf(layerMeta.name) >= 0
                    || (typeof layerIs3DIndex === 'number'
                      && layerIs3DIndex !== -1
                      && layerIs3DIndex !== i)
                  }
                  disabled={
                    typeof layerIs3DIndex === 'number'
                    && layerIs3DIndex !== -1
                    && layerIs3DIndex !== i
                  }
                  setImageLayerCallback={setSegmentationLayerCallback}
                  setViewState={setViewState}
                  setAreLayerChannelsLoading={setAreLayerChannelsLoading}
                  areLayerChannelsLoading={areLayerChannelsLoading}
                  spatialHeight={spatialHeight}
                  spatialWidth={spatialWidth}
                  shouldShowRemoveLayerButton={shouldShowImageLayerButton}
                  channelsSortOrder={channelsSortOrder}
                  setChannelsSortOrder={setChannelsSortOrder}
                />
              </Grid>
            ) : null;
          })}
        {/* Image layers: */}
        {rasterLayers
          && rasterLayers.map((layer, i) => {
            const { index } = layer;
            const loader = imageLayerLoaders?.[index];
            const layerMeta = imageLayerMeta?.[index];
            // Bitmasks are handled above.
            const isRaster = true;
            // Set up the call back mechanism so that each layer manages
            // callbacks/loading state for itself and its channels.
            const setImageLayerCallback = (cb: LayerCallback) => {
              const newRasterLayersCallbacks = [
                ...(imageLayerCallbacks || []),
              ];
              newRasterLayersCallbacks[i] = cb;
              setImageLayerCallbacks(newRasterLayersCallbacks);
            };
            const areLayerChannelsLoading = (areLoadingImageChannels || [])[i] || [];
            const setAreLayerChannelsLoading = (v: boolean[]) => {
              const newAreLoadingImageChannels = [
                ...(areLoadingImageChannels || []),
              ];
              newAreLoadingImageChannels[i] = v;
              setAreLoadingImageChannels(newAreLoadingImageChannels);
            };
            return loader && layerMeta ? (
              <Grid
                // eslint-disable-next-line react/no-array-index-key
                key={`${dataset}-raster-${index}-${i}`}
                sx={{ marginTop: '10px' }}
              >
                <LayerController
                  name={layerMeta.name}
                  layer={layer}
                  loader={loader}
                  theme={theme}
                  handleLayerChange={v => handleRasterLayerChange(v, i)}
                  handleLayerRemove={() => handleRasterLayerRemove(i)}
                  ChannelController={RasterChannelController}
                  shouldShowTransparentColor={isRaster}
                  shouldShowDomain={isRaster}
                  shouldShowColormap={isRaster}
                  // Disable 3D if given explicit instructions to do so
                  // or if another layer is using 3D mode.
                  disable3d={
                    globalDisable3d
                    || (disable3d || []).indexOf(layerMeta.name) >= 0
                    || (typeof layerIs3DIndex === 'number'
                      && layerIs3DIndex !== -1
                      && layerIs3DIndex !== i)
                  }
                  disabled={
                    typeof layerIs3DIndex === 'number'
                    && layerIs3DIndex !== -1
                    && layerIs3DIndex !== i
                  }
                  photometricInterpretation={photometricInterpretation}
                  setImageLayerCallback={setImageLayerCallback}
                  setViewState={setViewState}
                  setAreLayerChannelsLoading={setAreLayerChannelsLoading}
                  areLayerChannelsLoading={areLayerChannelsLoading}
                  spatialHeight={spatialHeight}
                  spatialWidth={spatialWidth}
                  shouldShowRemoveLayerButton={shouldShowImageLayerButton}
                  channelsSortOrder={channelsSortOrder}
                  setChannelsSortOrder={setChannelsSortOrder}
                />
              </Grid>
            ) : null;
          })}
        {shouldShowImageLayerButton
          ? (
            <Grid>
              <ImageAddButton
                imageOptions={imageLayerMeta}
                handleImageAdd={handleImageAdd}
              />
            </Grid>
          ) : null}
      </div>
    </TitleInfo>
  );
}

// LayerController is memoized to prevent updates from prop changes that
// are caused by view state updates i.e zooming and panning within
// the actual Spatial component.  Re-rendering this component is very
// expensive so we have to be careful with props in this file in general.
const LayerControllerMemoized = React.memo(LayerControllerView);

/**
 * A subscriber component for the spatial layer controller.
 * @param props.theme The current theme name.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title The component title.
 * @param props.disable3d Which layers should have 3D disabled (from `raster.json` names).
 * @param props.globalDisable3d Disable 3D for all layers. Overrides the `disable3d` prop.
 * @param props.enableLayerButtonsWithOneLayer If there is only one layer,
 * show the the layer add/remove buttons.
 */
type LayerControllerSubscriberProps = ViewProps & {
  title?: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  disable3d?: string[];
  globalDisable3d?: boolean;
  enableLayerButtonsWithOneLayer?: boolean;
  helpText?: string;
};

export function LayerControllerSubscriber(props: LayerControllerSubscriberProps) {
  const {
    coordinationScopes,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    title = 'Spatial Layers',
    disable3d,
    globalDisable3d,
    enableLayerButtonsWithOneLayer,
    helpText = ViewHelpMapping.LAYER_CONTROLLER,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();

  // Get "props" from the coordination space.
  const [
    {
      dataset,
      obsType,
      spatialImageLayer: rasterLayers,
      spatialSegmentationLayer: cellsLayer,
      spatialPointLayer: moleculesLayer,
      photometricInterpretation: photometricInterpretationFromCoordination,
      spatialChannelsSortOrder: channelsSortOrder,
    },
    {
      setSpatialImageLayer: setRasterLayers,
      setSpatialSegmentationLayer: setCellsLayer,
      setSpatialPointLayer: setMoleculesLayer,
      setSpatialTargetX: setTargetX,
      setSpatialTargetY: setTargetY,
      setSpatialTargetZ: setTargetZ,
      setSpatialRotationX: setRotationX,
      setSpatialRotationOrbit: setRotationOrbit,
      setSpatialZoom: setZoom,
      setSpatialChannelsSortOrder: setChannelsSortOrder,
    },
  ] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.LAYER_CONTROLLER],
    coordinationScopes,
  );

  const [
    auxiliaryValues,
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
  const {
    imageLayerCallbacks,
    areLoadingImageChannels,
    segmentationLayerCallbacks,
    areLoadingSegmentationChannels,
  } = auxiliaryValues as AuxiliaryValues;
  // Spatial layout + window size is needed for the "re-center" button to work properly.
  // Dimensions of the Spatial component can be inferred and used for resetting view state to
  // a nice, centered view.
  const [spatialLayout] = useComponentLayout('spatial', ['spatialImageLayer'], coordinationScopes);
  const layerControllerRef = useRef<HTMLDivElement>(null);
  const [componentWidth, componentHeight] = useClosestVitessceContainerSize(layerControllerRef);
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();

  // Get data from loaders using the data hooks.
  const [
    , obsLocationsStatus, , obsLocationsError,
  ] = useObsLocationsData(
    loaders, dataset, false,
    { setSpatialPointLayer: setMoleculesLayer },
    { spatialPointLayer: moleculesLayer },
    {}, // TODO: use obsType once #1240 is merged.
  );
  const [
    { obsSegmentations, obsSegmentationsType },
    obsSegmentationsStatus,
    obsSegmentationsUrls,
    obsSegmentationsError,
  ] = useObsSegmentationsData(
    loaders, dataset, false,
    { setSpatialSegmentationLayer: setCellsLayer },
    { spatialSegmentationLayer: cellsLayer },
    {}, // TODO: use obsType once #1240 is merged.
  );
  const [imageData, imageStatus, , imageError] = useImageData(
    loaders, dataset, false,
    { setSpatialImageLayer: setRasterLayers },
    { spatialImageLayer: rasterLayers },
    {}, // TODO: which values to match on
  );
  // This view reads the image data of the legacy raster loaders.
  const { image } = (imageData ?? {}) as { image?: LegacyImageLayers | null };
  const { loaders: imageLayerLoaders, meta: imageLayerMeta, instance } = image || {};

  const errors = [
    obsLocationsError,
    obsSegmentationsError,
    imageError,
  ];
  const isReady = useReady([
    obsLocationsStatus,
    obsSegmentationsStatus,
    imageStatus,
  ]);

  const photometricInterpretation = (
    photometricInterpretationFromCoordination
    ?? instance?.getPhotometricInterpretation()
  );
  // The bitmask segmentations of the legacy raster loaders have the same shape as their images.
  const bitmaskLayers = obsSegmentationsType === 'bitmask'
    ? obsSegmentations as LegacyImageLayers | undefined
    : undefined;
  const segmentationLayerLoaders = bitmaskLayers ? bitmaskLayers.loaders : null;
  const segmentationLayerMeta = bitmaskLayers ? bitmaskLayers.meta : null;

  // useCallback prevents new functions from propogating
  // changes to the underlying component.
  const handleImageAdd = useCallback(async (index: number) => {
    if (!imageLayerLoaders || !imageLayerMeta) {
      return;
    }
    const loader = imageLayerLoaders[index];
    const newChannels = await initializeLayerChannels(
      loader,
      rasterLayers?.[index]?.use3d,
    );
    const newLayer: ImageLayer = {
      index,
      modelMatrix: imageLayerMeta[index]?.metadata?.transform?.matrix,
      ...DEFAULT_RASTER_LAYER_PROPS,
      channels: newChannels,
      type: imageLayerMeta[index]?.metadata?.isBitmask ? 'bitmask' : 'raster',
    };
    const newLayers = [...(rasterLayers || []), newLayer];
    setRasterLayers(newLayers);
  }, [imageLayerLoaders, imageLayerMeta, rasterLayers, setRasterLayers]);

  const handleRasterLayerChange = useCallback((newLayer: ImageLayer, i: number) => {
    const newLayers = [...(rasterLayers || [])];
    newLayers[i] = newLayer;
    setRasterLayers(newLayers);
  }, [rasterLayers, setRasterLayers]);

  const handleRasterLayerRemove = useCallback((i: number) => {
    const newLayers = [...(rasterLayers || [])];
    newLayers.splice(i, 1);
    setRasterLayers(newLayers);
  }, [rasterLayers, setRasterLayers]);

  const handleSegmentationLayerChange = useCallback((newLayer: ImageLayer, i: number) => {
    // Currently only used when obsSegmentationsType is 'bitmask'
    if (!Array.isArray(cellsLayer)) return;
    const newLayers = [...cellsLayer];
    newLayers[i] = newLayer;
    setCellsLayer(newLayers);
  }, [cellsLayer, setCellsLayer]);

  const handleSegmentationLayerRemove = useCallback((i: number) => {
    // Currently only used when obsSegmentationsType is 'bitmask'
    if (!Array.isArray(cellsLayer)) return;
    const newLayers = [...cellsLayer];
    newLayers.splice(i, 1);
    setCellsLayer(newLayers);
  }, [cellsLayer, setCellsLayer]);

  const layerIs3DIndex = rasterLayers?.findIndex(layer => layer.use3d);
  return (
    <LayerControllerMemoized
      ref={layerControllerRef}
      title={title}
      errors={errors}
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      theme={theme}
      isReady={isReady}
      moleculesLayer={moleculesLayer}
      dataset={dataset}
      obsType={obsType}
      setMoleculesLayer={setMoleculesLayer}
      cellsLayer={cellsLayer}
      setCellsLayer={setCellsLayer}
      helpText={helpText}

      rasterLayers={rasterLayers}
      imageLayerLoaders={imageLayerLoaders}
      imageLayerMeta={imageLayerMeta}
      imageLayerCallbacks={imageLayerCallbacks}
      setImageLayerCallbacks={setImageLayerCallbacks}
      areLoadingImageChannels={areLoadingImageChannels}
      setAreLoadingImageChannels={setAreLoadingImageChannels}
      handleRasterLayerChange={handleRasterLayerChange}
      handleRasterLayerRemove={handleRasterLayerRemove}
      photometricInterpretation={photometricInterpretation}
      channelsSortOrder={channelsSortOrder}
      setChannelsSortOrder={setChannelsSortOrder}

      obsSegmentationsType={obsSegmentationsType}
      segmentationLayerLoaders={segmentationLayerLoaders}
      segmentationLayerMeta={segmentationLayerMeta}
      segmentationLayerCallbacks={segmentationLayerCallbacks}
      setSegmentationLayerCallbacks={setSegmentationLayerCallbacks}
      areLoadingSegmentationChannels={areLoadingSegmentationChannels}
      setAreLoadingSegmentationChannels={setAreLoadingSegmentationChannels}
      handleSegmentationLayerChange={handleSegmentationLayerChange}
      handleSegmentationLayerRemove={handleSegmentationLayerRemove}

      disable3d={disable3d}
      globalDisable3d={globalDisable3d}
      layerIs3DIndex={layerIs3DIndex}
      enableLayerButtonsWithOneLayer={enableLayerButtonsWithOneLayer}
      setZoom={setZoom}
      setTargetX={setTargetX}
      setTargetY={setTargetY}
      setTargetZ={setTargetZ}
      setRotationX={setRotationX}
      setRotationOrbit={setRotationOrbit}
      // Fall back to window for height and width.
      componentHeight={componentHeight || windowHeight}
      componentWidth={componentWidth || windowWidth}
      spatialLayout={spatialLayout}
      handleImageAdd={handleImageAdd}
      helpViewTypes={helpViewTypes}
    />
  );
}
