import React, { useState } from 'react';
import {
  Grid,
} from '@vitessce/styles';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useRemoveImageChannelInMetaCoordinationScopes,
} from '@vitessce/vit-s';
import { VIEWER_PALETTE, type Theme } from '@vitessce/utils';
import type { AbstractImageWrapper, CoordinationScopes } from '@vitessce/types';
import type { ChannelDomain } from './ChannelSlider.js';
import type { Setter, Value } from './coordination-parameters.js';
import ChannelOptions from './ChannelOptions.js';
import ChannelSlider from './ChannelSlider.js';
import ChannelVisibilityCheckbox from './ChannelVisibilityCheckbox.js';
import ChannelColorPickerMenu from './ChannelColorPickerMenu.js';
import ChannelSelectionDropdown from './ChannelSelectionDropdown.js';
import {
  channelRowContainerSx,
  channelSliderCellSx,
  channelSelectorCellSx,
  channelControlCellSx,
} from './styles.js';

export default function ImageChannelController(props: {
  theme: Theme;
  coordinationScopesRaw: CoordinationScopes;
  layerScope: string;
  channelScope: string;
  targetT: number | null;
  targetZ: number | null;
  /** The index of the channel, or undefined when the image or its channel is not known. */
  targetC: number | undefined;
  setTargetC: Setter<'spatialTargetC'>;
  visible: boolean;
  setVisible: Setter<'spatialChannelVisible'>;
  color: number[] | null;
  setColor: Setter<'spatialChannelColor'>;
  window: number[] | null;
  setWindow: Setter<'spatialChannelWindow'>;
  colormapOn: boolean;
  featureIndex: string[] | undefined;
  image: AbstractImageWrapper | undefined;
  spatialRenderingMode: Value<'spatialRenderingMode'>;
  numResolutions: number;
  spatialMaxResolution: number | null;
  setSpatialMaxResolution: Setter<'spatialMaxResolution'>;
  channelsSortOrder: string;
}) {
  const {
    theme,
    coordinationScopesRaw,
    layerScope,
    channelScope,
    targetT,
    targetZ,
    targetC,
    setTargetC,
    visible,
    setVisible,
    color,
    setColor,
    window,
    setWindow,
    colormapOn,
    featureIndex, // The channel names.
    image, // To get the channel window extent using image metadata.
    spatialRenderingMode,
    numResolutions,
    spatialMaxResolution,
    setSpatialMaxResolution,
    channelsSortOrder,
  } = props;

  const removeChannel = useRemoveImageChannelInMetaCoordinationScopes();
  const [showValueExtent, setShowValueExtent] = useState(true);

  const isLoading = false; // TODO
  const is3dMode = spatialRenderingMode === '3D';

  function onRemove() {
    removeChannel(
      coordinationScopesRaw,
      layerScope,
      channelScope,
    );
  }

  const queryClient = useQueryClient();
  const targetZForQuery = is3dMode ? 0 : targetZ;
  const minMaxQuery = useQuery({
    enabled: Boolean(image?.getData()) && targetC !== undefined && !isLoading,
    structuralSharing: false,
    queryKey: ['minMaxDomain', image?.getName(), targetT, targetC, targetZForQuery, is3dMode],
    queryFn: async (): Promise<ChannelDomain | null> => {
      // The query is enabled only when the image and channel are known.
      if (!image || targetC === undefined) return null;
      const stats = await image.getChannelWindow(
        queryClient,
        targetC,
        targetZForQuery,
        targetT,
        is3dMode,
      );
      return stats ? {
        minMax: stats.minMax,
        // This seems to work better than the IQR for the slider
        // upper bound.
        upperThreeQuarters: [stats.iqr[0], stats.minMax[1]],
      } : null;
    },
  });

  const minMaxDomain = minMaxQuery.data;
  const disabled = isLoading || minMaxQuery.isLoading;

  function handleResetWindowUsingIQR() {
    if (!disabled && minMaxDomain) {
      setWindow(minMaxDomain.upperThreeQuarters);
    }
  }

  return (
    <Grid
      container
      direction="row"
      sx={[{
        justifyContent: 'space-between',
      }, channelRowContainerSx]}
    >
      <Grid size={1} sx={channelControlCellSx}>
        <ChannelVisibilityCheckbox
          color={color}
          visible={visible}
          setVisible={setVisible}
          disabled={isLoading}
          theme={theme}
          colormapOn={colormapOn}
        />
      </Grid>
      <Grid size={1} sx={channelControlCellSx}>
        <ChannelColorPickerMenu
          color={color}
          setColor={setColor}
          visible={visible}
          theme={theme}
          isStaticColor={!colormapOn}
          palette={VIEWER_PALETTE}
        />
      </Grid>
      <Grid size={6} sx={channelSelectorCellSx}>
        <ChannelSelectionDropdown
          featureIndex={featureIndex}
          targetC={targetC}
          setTargetC={setTargetC}
          setWindow={setWindow}
          disabled={isLoading}
          channelsSortOrder={channelsSortOrder}
        />
      </Grid>

      <Grid size={3} sx={channelSliderCellSx}>
        <ChannelSlider
          image={image}
          window={window}
          setWindow={setWindow}
          disabled={disabled}
          color={color}
          theme={theme}
          colormapOn={colormapOn}
          showValueExtent={showValueExtent}
          minMaxDomain={minMaxDomain}
        />
      </Grid>
      <Grid size={1} sx={channelControlCellSx}>
        <ChannelOptions
          onRemove={onRemove}
          showValueExtent={showValueExtent}
          setShowValueExtent={setShowValueExtent}
          onResetWindowUsingIQR={handleResetWindowUsingIQR}
          numResolutions={numResolutions}
          spatialMaxResolution={spatialMaxResolution}
          setSpatialMaxResolution={setSpatialMaxResolution}
        />
      </Grid>
    </Grid>
  );
}
