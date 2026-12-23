/* eslint-disable jsx-a11y/label-has-associated-control */
// eslint gets confused by the "id" being within MUI's inputProps.
import React, {
  useState, useMemo, useCallback, useEffect, type ChangeEvent, type FocusEvent, type RefObject,
} from 'react';
import { useId } from 'react-aria';
import { CHANNELS_SORT_ORDER_OPTIONS } from '@vitessce/layer-controller';
import {
  makeStyles,
  Grid,
  Paper,
  Typography,
  Slider,
  Button,
  NativeSelect,
  Checkbox,
  MenuItem,
  Add as AddIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Image as ImageIcon,
  ExpandMore,
  ExpandLess,
  MoreVert as MoreVertIcon,
  Input,
  Box,
  InputAdornment,
} from '@vitessce/styles';
import { viv } from '@vitessce/gl';
import {
  useAddImageChannelInMetaCoordinationScopes,
  PopperMenu,
} from '@vitessce/vit-s';
import { COLORMAP_OPTIONS, formatBytes, type Theme } from '@vitessce/utils';
import type { AbstractImageWrapper, CoordinationScopes } from '@vitessce/types';
import type {
  ImageChannelSetters,
  ImageChannelValues,
  ImageLayerSetters,
  ImageLayerValues,
  Setter,
  Value,
} from './coordination-parameters.js';
import {
  useControllerSectionStyles,
  useSelectStyles,
  useEllipsisMenuStyles,
  channelRowContainerSx,
  channelSelectorCellSx,
  channelControlCellSx,
  channelSliderCellSx,
  channelSpacerCellSx,
} from './styles.js';
import ImageChannelController from './ImageChannelController.js';
import ClippingSliders from './ClippingSliders.js';
import LoadingStatusIndicator, { type LoadingProgress } from './LoadingStatusIndicator.js';
import { getTargetResolution } from './utils.js';

const useStyles = makeStyles()(() => ({
  imageLayerButton: {
    borderStyle: 'dashed',
    marginTop: '10px',
    marginBottom: '10px',
    fontWeight: 400,
  },
  imageChannelControllerGrid: {
    padding: '0',
    flexWrap: 'nowrap',
  },
  channelExpansionButton: {
    display: 'inline-block',
    margin: 0,
    padding: 0,
    minWidth: 0,
    lineHeight: 1,
    width: '50%',
  },
  layerTypeImageIcon: {
    height: '100%',
    width: '50%',
    maxWidth: '24px',
  },
  clippingPanesLabel: {
    marginBottom: '0 !important',
  },
  clippingSliders: {
    padding: '0 8px',
  },
}));

// Convert LOD slider value (0-100) to LOD factor (inverse relationship)
// Higher slider values = higher quality = lower LOD factor. Each 25 halves it.
// The LOD factor f gives 1/f to 2/f voxels of the level drawn per screen pixel.
// Slider 0 -> LOD factor 8 (lowest quality: each voxel spans 4-8 pixels)
// Slider 75 -> LOD factor 1 (default quality: 1-2 voxels per pixel)
// Slider 100 -> LOD factor 0.5 (highest quality: 2-4 voxels per pixel)
const LOD_SLIDER_DEFAULT = 75;
const LOD_SLIDER_STEPS_PER_HALVING = 25;

function convertLogarithmicSliderValueToLodFactor(sliderValue: number) {
  return 2 ** ((LOD_SLIDER_DEFAULT - sliderValue) / LOD_SLIDER_STEPS_PER_HALVING);
}

// LOD factors beyond the slider range (e.g. 0.1 in a view config) show at its end.
function convertLodFactorToLogarithmicSliderValue(lodFactor: number) {
  const sliderValue = LOD_SLIDER_DEFAULT - LOD_SLIDER_STEPS_PER_HALVING * Math.log2(lodFactor);
  return Math.min(100, Math.max(0, sliderValue));
}

const lodSliderRangeConfig = {
  min: 0,
  max: 100,
  step: 1,
};

function ImageLayerEllipsisMenu(props: {
  colormap: string | null;
  setColormap: Setter<'spatialLayerColormap'>;
  photometricInterpretation: Value<'photometricInterpretation'>;
  setPhotometricInterpretation: Setter<'photometricInterpretation'>;
  spatialTargetResolution: number | null;
  setSpatialTargetResolution: Setter<'spatialTargetResolution'>;
  spatialLodFactor: number;
  setSpatialLodFactor: Setter<'spatialLodFactor'>;
  volumetricRenderingAlgorithm: Value<'volumetricRenderingAlgorithm'>;
  setVolumetricRenderingAlgorithm: Setter<'volumetricRenderingAlgorithm'>;
  spatialLayerTransparentColor: number[] | null;
  setSpatialLayerTransparentColor: Setter<'spatialLayerTransparentColor'>;
  spatialRenderingMode: Value<'spatialRenderingMode'>;
  image: AbstractImageWrapper | undefined;
  channelScopes: string[];
  tooltipsVisible: boolean;
  setTooltipsVisible: Setter<'tooltipsVisible'>;
  channelLabelsVisible: boolean;
  setChannelLabelsVisible: Setter<'spatialChannelLabelsVisible'>;
  channelLabelsOrientation: Value<'spatialChannelLabelsOrientation'>;
  setChannelLabelsOrientation: Setter<'spatialChannelLabelsOrientation'>;
  channelLabelSize: number;
  setChannelLabelSize: Setter<'spatialChannelLabelSize'>;
  channelsSortOrder: Value<'spatialChannelsSortOrder'>;
  setChannelsSortOrder: Setter<'spatialChannelsSortOrder'>;
}) {
  const {
    colormap,
    setColormap,
    photometricInterpretation,
    setPhotometricInterpretation,
    spatialTargetResolution,
    setSpatialTargetResolution,
    spatialLodFactor,
    setSpatialLodFactor,
    volumetricRenderingAlgorithm,
    setVolumetricRenderingAlgorithm,
    spatialLayerTransparentColor,
    setSpatialLayerTransparentColor,
    spatialRenderingMode,
    image,
    channelScopes,
    tooltipsVisible,
    setTooltipsVisible,
    channelLabelsVisible,
    setChannelLabelsVisible,
    channelLabelsOrientation,
    setChannelLabelsOrientation,
    channelLabelSize,
    setChannelLabelSize,
    channelsSortOrder,
    setChannelsSortOrder,
  } = props;
  const [open, setOpen] = useState(false);
  const { classes: selectClasses } = useSelectStyles();
  const { classes: menuClasses } = useEllipsisMenuStyles();

  // Local state for LOD slider to update immediately on drag
  const [localLodSliderValue, setLocalLodSliderValue] = useState(
    convertLodFactorToLogarithmicSliderValue(spatialLodFactor || 1.0),
  );

  // Sync local slider value when spatialLodFactor changes externally
  useEffect(() => {
    setLocalLodSliderValue(convertLodFactorToLogarithmicSliderValue(spatialLodFactor || 1.0));
  }, [spatialLodFactor]);

  const is3dMode = spatialRenderingMode === '3D';
  const isMultiResolution = image?.isMultiResolution();
  const multiResolutionStats = image?.getMultiResolutionStats();

  function handleColormapChange(event: ChangeEvent<HTMLSelectElement>) {
    setColormap(event.target.value === '' ? null : event.target.value);
  }

  function handleInterpretationChange(event: ChangeEvent<HTMLSelectElement>) {
    setPhotometricInterpretation(event.target.value === 'RGB' ? 'RGB' : 'BlackIsZero');
  }

  function handleVolumetricChange(event: ChangeEvent<HTMLSelectElement>) {
    setVolumetricRenderingAlgorithm(
      event.target.value === 'additive' ? 'additive' : 'maximumIntensityProjection',
    );
  }

  function handleResolutionChange(event: ChangeEvent<HTMLSelectElement>) {
    setSpatialTargetResolution(getTargetResolution(event.target.value));
  }

  function handleChannelLabelsOrientationChange(event: ChangeEvent<HTMLSelectElement>) {
    setChannelLabelsOrientation(event.target.value === 'vertical' ? 'vertical' : 'horizontal');
  }

  function handleChannelsSortOrderChange(event: ChangeEvent<HTMLSelectElement>) {
    setChannelsSortOrder(event.target.value === 'alphabetical' ? 'alphabetical' : 'original');
  }

  // Update local LOD slider value immediately on drag
  function handleLodFactorChange(event: Event, value: number) {
    setLocalLodSliderValue(value);
  }

  // Update the actual LOD factor when user finishes sliding
  function handleLodFactorChangeCommitted(event: Event | React.SyntheticEvent, value: number) {
    setLocalLodSliderValue(value);
    setSpatialLodFactor(convertLogarithmicSliderValueToLodFactor(value));
  }

  function handleLodFactorInputChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
      | FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const value = event.target.value === '' ? 0 : Number(event.target.value);
    setLocalLodSliderValue(value);
  }

  const colormapId = useId();
  const interpretationId = useId();
  const transparentId = useId();
  const volumetricId = useId();
  const resolutionId = useId();
  const tooltipsVisibleId = useId();
  const channelLabelsVisibleId = useId();
  const channelLabelsOrientationId = useId();
  const channelLabelSizeId = useId();
  const lodFactorId = useId();
  const channelsSortOrderId = useId();

  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<MoreVertIcon />}
      buttonClassName={menuClasses.imageLayerMenuButton}
      containerClassName={menuClasses.imageLayerPopperContainer}
      withPaper
      aria-label="Open image layer options menu"
    >
      {is3dMode && (
        <MenuItem dense disableGutters className={menuClasses.menuItem}>
          <label id={`${lodFactorId}-label`} className={menuClasses.imageLayerMenuLabel} htmlFor={lodFactorId}>
            LOD Factor:&nbsp;
          </label>
          <Slider
            disabled={!is3dMode}
            value={localLodSliderValue}
            onChange={handleLodFactorChange}
            onChangeCommitted={handleLodFactorChangeCommitted}
            className={menuClasses.menuItemSlider}
            orientation="horizontal"
            id={lodFactorId}
            aria-label="Level of detail factor slider"
            valueLabelDisplay="off"
            {...lodSliderRangeConfig}
          />
          <Box sx={{
            px: 1,
          }}
          />
          <Input
            value={localLodSliderValue}
            onChange={handleLodFactorInputChange}
            onBlur={handleLodFactorInputChange}
            aria-labelledby={`${lodFactorId}-label`}
            size="small"
            sx={{ width: '6ch', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
            endAdornment={<InputAdornment position="end" variant="standard" sx={{ '& > p': { marginBottom: 0 } }}>%</InputAdornment>}
            inputProps={{
              ...lodSliderRangeConfig,
              inputMode: 'numeric',
              pattern: '[0-9]*',
            }}
          />
        </MenuItem>
      )}
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={colormapId}>
          Colormap:&nbsp;
        </label>
        <NativeSelect
          disabled={photometricInterpretation === 'RGB'}
          onChange={handleColormapChange}
          value={colormap === null ? '' : colormap}
          inputProps={{ id: colormapId, 'aria-label': 'Colormap selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option aria-label="None" value="">None</option>
          {COLORMAP_OPTIONS.map(name => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={interpretationId}>
          Photometric Interpretation:&nbsp;
        </label>
        <NativeSelect
          onChange={handleInterpretationChange}
          value={photometricInterpretation}
          inputProps={{ id: interpretationId, 'aria-label': 'Photometric interpretation selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option aria-label="RGB" value="RGB">RGB</option>
          {channelScopes.length > 0 ? (
            <option aria-label="BlackIsZero" value="BlackIsZero">BlackIsZero</option>
          ) : null}
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={transparentId}>
          Zero Transparent:&nbsp;
        </label>
        <Checkbox
          color="primary"
          checked={spatialLayerTransparentColor !== null}
          onChange={(e, v) => setSpatialLayerTransparentColor(v ? ([0, 0, 0]) : null)}
          slotProps={{ input: { id: transparentId, 'aria-label': 'Render zero-value pixels as transparent' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={volumetricId}>
          Volumetric Rendering:&nbsp;
        </label>
        <NativeSelect
          onChange={handleVolumetricChange}
          value={volumetricRenderingAlgorithm}
          inputProps={{ id: volumetricId, 'aria-label': 'Volumetric rendering algorithm selector' }}
          classes={{ root: selectClasses.selectRoot }}
          disabled={!is3dMode}
        >
          <option aria-label="Additive" value="additive">Additive</option>
          <option aria-label="Maximum Intensity Projection" value="maximumIntensityProjection">Maximum Intensity Projection</option>
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={resolutionId}>
          Volume Resolution:&nbsp;
        </label>
        <NativeSelect
          disabled={!is3dMode || !isMultiResolution}
          onChange={handleResolutionChange}
          value={spatialTargetResolution === null ? 'auto' : spatialTargetResolution}
          inputProps={{ id: resolutionId, 'aria-label': 'Volumetric resolution selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option value="auto">Auto</option>
          {Array.isArray(multiResolutionStats) ? multiResolutionStats.map((stats, resolution) => (
            stats.canLoad ? (
              <option
                key={`(${stats.height}, ${stats.width}, ${stats.depthDownsampled})`}
                value={resolution}
              >
                {`3D: ${resolution}x Downsampled, ~${formatBytes(
                  stats.totalBytes,
                )} per channel, (${stats.height}, ${stats.width}, ${stats.depthDownsampled})`}
              </option>
            ) : null)) : null}
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={tooltipsVisibleId}>
          Tooltips Visible:&nbsp;
        </label>
        <Checkbox
          color="primary"
          checked={tooltipsVisible}
          onChange={(e, v) => setTooltipsVisible(v)}
          slotProps={{ input: { id: tooltipsVisibleId, 'aria-label': 'Render pixel value tooltips' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={channelLabelsVisibleId}>
          Channel Labels Visible:&nbsp;
        </label>
        <Checkbox
          disabled={photometricInterpretation === 'RGB'}
          color="primary"
          checked={channelLabelsVisible}
          onChange={(e, v) => setChannelLabelsVisible(v)}
          slotProps={{ input: { id: channelLabelsVisibleId, 'aria-label': 'Render channel labels' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={channelLabelsOrientationId}>
          Channel Labels Orientation:&nbsp;
        </label>
        <NativeSelect
          disabled={photometricInterpretation === 'RGB'}
          onChange={handleChannelLabelsOrientationChange}
          value={channelLabelsOrientation}
          inputProps={{ id: channelLabelsOrientationId, 'aria-label': 'Channel labels orientation selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option aria-label="Vertical" value="vertical">Vertical</option>
          <option aria-label="Horizontal" value="horizontal">Horizontal</option>
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={channelLabelSizeId}>
          Channel Labels Size:&nbsp;
        </label>
        <Slider
          disabled={photometricInterpretation === 'RGB'}
          value={channelLabelSize}
          min={8}
          max={36}
          step={1}
          onChange={(e, v) => setChannelLabelSize(v)}
          className={menuClasses.menuItemSlider}
          orientation="horizontal"
          id={channelLabelSizeId}
          aria-label="Channel labels text size slider"
        />
      </MenuItem>
      <MenuItem dense disableGutters className={menuClasses.menuItem}>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={channelsSortOrderId}>
          Channel Ordering:&nbsp;
        </label>
        <NativeSelect
          onChange={handleChannelsSortOrderChange}
          value={channelsSortOrder}
          inputProps={{ id: channelsSortOrderId, 'aria-label': 'Channel sort order selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          {CHANNELS_SORT_ORDER_OPTIONS.map(({ value, label }) => (
            <option key={value} aria-label={label} value={value}>{label}</option>
          ))}
        </NativeSelect>
      </MenuItem>
    </PopperMenu>
  );
}

export default function ImageLayerController(props: {
  theme: Theme;
  coordinationScopesRaw: CoordinationScopes;
  layerScope: string;
  layerCoordination: ImageLayerValues;
  setLayerCoordination: ImageLayerSetters;
  channelScopes: string[];
  channelCoordination: Record<string, ImageChannelValues>;
  setChannelCoordination: Record<string, ImageChannelSetters>;
  image: AbstractImageWrapper | undefined;
  featureIndex: string[] | undefined;
  targetT: number | null;
  targetZ: number | null;
  spatialRenderingMode: Value<'spatialRenderingMode'>;
  volumeLoadingProgress?: LoadingProgress | null;
  onStopVolumeLoading?: () => void;
  onRestartVolumeLoading?: () => void;
  volumeStillRef?: RefObject<boolean> | null;
}) {
  const {
    theme,
    coordinationScopesRaw,
    layerScope,
    layerCoordination,
    setLayerCoordination,
    channelScopes,
    channelCoordination,
    setChannelCoordination,
    image,
    featureIndex,
    targetT,
    targetZ,
    spatialRenderingMode,
    // Volume loading status props (optional, will be undefined if not in 3D mode)
    volumeLoadingProgress = null,
    onStopVolumeLoading = () => undefined,
    onRestartVolumeLoading = () => undefined,
    volumeStillRef = null,
  } = props;

  const [open, setOpen] = useState(true);

  const {
    spatialLayerVisible: visible,
    spatialLayerOpacity: opacity,
    spatialLayerColormap: colormap,
    photometricInterpretation,
    spatialTargetResolution,
    spatialLodFactor,
    volumetricRenderingAlgorithm,
    spatialLayerTransparentColor,
    spatialSliceX,
    spatialSliceY,
    spatialSliceZ,
    tooltipsVisible,
    spatialLayerLabel,
    spatialChannelLabelsVisible: channelLabelsVisible,
    spatialChannelLabelsOrientation: channelLabelsOrientation,
    spatialChannelLabelSize: channelLabelSize,
    spatialChannelsSortOrder: channelsSortOrder,
  } = layerCoordination;
  const {
    setSpatialLayerVisible: setVisible,
    setSpatialLayerOpacity: setOpacity,
    setSpatialLayerColormap: setColormap,
    setPhotometricInterpretation,
    setSpatialTargetResolution,
    setSpatialLodFactor,
    setVolumetricRenderingAlgorithm,
    setSpatialLayerTransparentColor,
    setSpatialSliceX,
    setSpatialSliceY,
    setSpatialSliceZ,
    setTooltipsVisible,
    setSpatialChannelLabelsVisible: setChannelLabelsVisible,
    setSpatialChannelLabelsOrientation: setChannelLabelsOrientation,
    setSpatialChannelLabelSize: setChannelLabelSize,
    setSpatialChannelsSortOrder: setChannelsSortOrder,
  } = setLayerCoordination;

  const addChannel = useAddImageChannelInMetaCoordinationScopes();

  const visibleSetting = typeof visible === 'boolean' ? visible : true;
  const Visibility = useMemo(() => (
    visibleSetting
      ? VisibilityIcon
      : VisibilityOffIcon
  ), [visibleSetting]);

  const label = spatialLayerLabel || image?.getName();
  const imageNumChannels = image?.getNumChannels();
  const is3dMode = spatialRenderingMode === '3D';

  const handleChannelAdd = useCallback(() => {
    addChannel(
      coordinationScopesRaw,
      layerScope,
    );
  }, [addChannel, coordinationScopesRaw, layerScope]);

  const handleVisibleChange = useCallback(() => {
    const nextVisible = typeof visible === 'boolean' ? !visible : false;
    setVisible(nextVisible);
  }, [visible, setVisible]);

  const handleOpacityChange = useCallback(
    (e: Event, v: number) => setOpacity(v), [setOpacity],
  );
  const handleOpenChange = useCallback(() => setOpen(prev => !prev), []);

  const { classes } = useStyles();
  const { classes: menuClasses } = useEllipsisMenuStyles();
  const { classes: controllerSectionClasses } = useControllerSectionStyles();
  const isMultiChannel = photometricInterpretation !== 'RGB';
  return (
    <Grid className={controllerSectionClasses.layerControllerGrid}>
      <Paper elevation={4} className={controllerSectionClasses.layerControllerRoot}>
        <Grid
          container
          direction="row"
          sx={[{
            justifyContent: 'space-between',
          }, channelRowContainerSx]}
        >
          <Grid size={1} sx={channelControlCellSx}>
            <Button
              className={menuClasses.imageLayerVisibleButton}
              onClick={handleVisibleChange}
              aria-label="Toggle layer visibility"
            >
              <Visibility />
            </Button>
          </Grid>
          {/* Empty cell to align the label with the channel rows' labels;
              it keeps its width at every container size. */}
          <Grid size={1} sx={channelSpacerCellSx} />
          <Grid size={6} sx={channelSelectorCellSx}>
            <Typography className={menuClasses.imageLayerName} title={label}>
              {label}
            </Typography>
          </Grid>
          <Grid size={2} sx={channelSliderCellSx}>
            <Slider
              value={opacity}
              min={0}
              max={1}
              step={0.001}
              onChange={handleOpacityChange}
              className={menuClasses.imageLayerOpacitySlider}
              orientation="horizontal"
              aria-label={`Adjust opacity for layer ${label}`}
            />
          </Grid>
          <Grid size={1} sx={channelControlCellSx}>
            <ImageLayerEllipsisMenu
              colormap={colormap}
              setColormap={setColormap}
              photometricInterpretation={photometricInterpretation}
              setPhotometricInterpretation={setPhotometricInterpretation}
              spatialTargetResolution={spatialTargetResolution}
              setSpatialTargetResolution={setSpatialTargetResolution}
              spatialLodFactor={spatialLodFactor}
              setSpatialLodFactor={setSpatialLodFactor}
              volumetricRenderingAlgorithm={volumetricRenderingAlgorithm}
              setVolumetricRenderingAlgorithm={setVolumetricRenderingAlgorithm}
              spatialLayerTransparentColor={spatialLayerTransparentColor}
              setSpatialLayerTransparentColor={setSpatialLayerTransparentColor}
              spatialRenderingMode={spatialRenderingMode}
              image={image}
              channelScopes={channelScopes}
              tooltipsVisible={tooltipsVisible}
              setTooltipsVisible={setTooltipsVisible}
              channelLabelsVisible={channelLabelsVisible}
              setChannelLabelsVisible={setChannelLabelsVisible}
              channelLabelsOrientation={channelLabelsOrientation}
              setChannelLabelsOrientation={setChannelLabelsOrientation}
              channelLabelSize={channelLabelSize}
              setChannelLabelSize={setChannelLabelSize}
              channelsSortOrder={channelsSortOrder}
              setChannelsSortOrder={setChannelsSortOrder}
            />
          </Grid>
          <Grid size={1} container direction="row" sx={channelControlCellSx}>
            <ImageIcon className={classes.layerTypeImageIcon} />
            {isMultiChannel ? (
              <Button
                onClick={handleOpenChange}
                className={classes.channelExpansionButton}
                aria-label="Expand or collapse channel controls"
              >
                {open ? <ExpandLess /> : <ExpandMore />}
              </Button>
            ) : null}
          </Grid>
        </Grid>
        {isMultiChannel && open ? (
          <Grid
            container
            className={classes.imageChannelControllerGrid}
            sx={{
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {channelScopes.map((cScope) => {
              const {
                spatialTargetC,
                spatialChannelVisible,
                spatialChannelColor,
                spatialChannelWindow,
                spatialMaxResolution,
              } = channelCoordination[cScope];
              const {
                setSpatialTargetC,
                setSpatialChannelVisible,
                setSpatialChannelColor,
                setSpatialChannelWindow,
                setSpatialMaxResolution,
              } = setChannelCoordination[cScope];

              const channelIndex = spatialTargetC !== null
                ? image?.getChannelIndex(spatialTargetC)
                : undefined;
              // Before the image loads, there is a single resolution.
              const numResolutions = image?.getNumResolutions() ?? 1;

              return (
                <ImageChannelController
                  key={cScope}
                  theme={theme}
                  coordinationScopesRaw={coordinationScopesRaw}
                  layerScope={layerScope}
                  channelScope={cScope}
                  targetT={targetT}
                  targetZ={targetZ}
                  targetC={channelIndex}
                  setTargetC={setSpatialTargetC}
                  visible={spatialChannelVisible}
                  setVisible={setSpatialChannelVisible}
                  color={spatialChannelColor}
                  setColor={setSpatialChannelColor}
                  window={spatialChannelWindow}
                  setWindow={setSpatialChannelWindow}
                  colormapOn={colormap !== null}
                  featureIndex={featureIndex}
                  image={image}
                  channelsSortOrder={channelsSortOrder}
                  spatialRenderingMode={spatialRenderingMode}
                  numResolutions={numResolutions}
                  spatialMaxResolution={spatialMaxResolution}
                  setSpatialMaxResolution={setSpatialMaxResolution}
                />
              );
            })}
            <Button
              disabled={(
                channelScopes.length === viv.MAX_CHANNELS
                || channelScopes.length === imageNumChannels
              )}
              onClick={handleChannelAdd}
              fullWidth
              variant="outlined"
              className={classes.imageLayerButton}
              startIcon={<AddIcon />}
              size="small"
              aria-label="Add a channel to this layer"
            >
              Add Channel
            </Button>
          </Grid>
        ) : null}
        {is3dMode && image ? (
          <Grid
            container
            className={classes.imageChannelControllerGrid}
            sx={{
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Typography className={classes.clippingPanesLabel}>Clipping planes:</Typography>
            <Grid size={12} className={classes.clippingSliders}>
              <ClippingSliders
                image={image}
                spatialSliceX={spatialSliceX}
                spatialSliceY={spatialSliceY}
                spatialSliceZ={spatialSliceZ}
                setSpatialSliceX={setSpatialSliceX}
                setSpatialSliceY={setSpatialSliceY}
                setSpatialSliceZ={setSpatialSliceZ}
              />
            </Grid>
            <LoadingStatusIndicator
              loadingProgress={volumeLoadingProgress}
              onStopLoading={onStopVolumeLoading}
              onRestartLoading={onRestartVolumeLoading}
              stillRef={volumeStillRef}
              spatialRenderingMode={spatialRenderingMode}
            />
          </Grid>
        ) : null}
      </Paper>
    </Grid>
  );
}
