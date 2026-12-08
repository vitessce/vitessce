import React, { useState } from 'react';
import {
  Grid,
} from '@vitessce/styles';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useRemoveImageChannelInMetaCoordinationScopes,
} from '@vitessce/vit-s';
import { VIEWER_PALETTE } from '@vitessce/utils';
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


export default function ImageChannelController(props) {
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
    // opacity, // TODO: support per-channel opacity?
    // setOpacity,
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
  const minMaxQuery = useQuery({
    enabled: Boolean(image?.getData()) && !isLoading,
    structuralSharing: false,
    queryKey: ['minMaxDomain', image?.getName(), targetT, targetC, is3dMode ? 0 : targetZ, is3dMode],
    queryFn: async (ctx) => {
      const stats = await ctx.meta.image.getChannelWindow(
        ctx.meta.queryClient,
        ctx.queryKey[3],
        ctx.queryKey[4],
        ctx.queryKey[2],
        ctx.queryKey[5],
      );
      return stats ? {
        minMax: stats.minMax,
        // This seems to work better than the IQR for the slider
        // upper bound.
        upperThreeQuarters: [stats.iqr[0], stats.minMax[1]],
      } : null;
    },
    meta: { image, queryClient },
  });

  const minMaxDomain = minMaxQuery.data;
  const disabled = isLoading || minMaxQuery.isLoading;

  function handleResetWindowUsingIQR() {
    if (!disabled) {
      setWindow(minMaxDomain?.upperThreeQuarters);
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
          setColor={setColor}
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
          setVisible={setVisible}
          disabled={isLoading}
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
          targetT={targetT}
          targetZ={targetZ}
          targetC={targetC}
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
