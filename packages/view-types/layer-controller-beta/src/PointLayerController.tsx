/* eslint-disable jsx-a11y/label-has-associated-control */
// eslint gets confused by the "id" being within MUI's inputProps.
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useId } from 'react-aria';
import { GLSL_COLORMAPS } from '@vitessce/gl';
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
  ExpandMore,
  ExpandLess,
  MoreVert as MoreVertIcon,
  Input,
  Box,
  InputAdornment,
  Tabs,
  Tab,
  MenuList,
  ListItemText,
  ListItemIcon,
  LinearProgress,
  Palette as PaletteIcon,
  Tooltip,
} from '@vitessce/styles';
import { PopperMenu } from '@vitessce/vit-s';
import { PointsIconSVG } from '@vitessce/icons';
import {
  capitalize, getDefaultColor, PALETTE, type Theme,
} from '@vitessce/utils';
import {
  useControllerSectionStyles,
  useEllipsisMenuStyles,
  useSelectStyles,
  channelRowContainerSx,
  channelSelectorCellSx,
  channelControlCellSx,
  channelSliderCellSx,
} from './styles.js';
import ChannelColorPickerMenu from './ChannelColorPickerMenu.js';
import LayerPerFeatureController from './LayerPerFeatureController.js';
import {
  isObsColorEncoding,
  type PointLayerSetters,
  type PointLayerValues,
  type Setter,
  type Value,
} from './coordination-parameters.js';

/** The loading status of each tile of a tiled point layer. */
export type TiledPointsLoadingProgress = Record<string, string>;

/** The feature index of the point layer, as usePointMultiObsFeatureMatrixIndices returns it. */
export type PointMatrixIndicesData = {
  featureIndex?: string[] | null;
};

const DEFAULT_POINT_RADIUS = 2.5;

const useStyles = makeStyles()(() => ({
  pointLayerButton: {
    borderStyle: 'dashed',
    marginTop: '10px',
    marginBottom: '10px',
    fontWeight: 400,
  },
  pointFeatureControllerGrid: {
    padding: '0',
    flexWrap: 'nowrap',
  },
  pointFeatureExpansionButton: {
    display: 'inline-block',
    margin: 0,
    padding: 0,
    minWidth: 0,
    lineHeight: 1,
    width: '50%',
  },
  layerTypePointIcon: {
    height: '100%',
    paddingLeft: '2px',
    fill: 'currentColor',
    fontSize: '14px',
    width: '50%',
    maxWidth: '20px',
  },
}));

function PointLayerEllipsisMenu(props: {
  featureFilterMode: Value<'featureFilterMode'>;
  setFeatureFilterMode: Setter<'featureFilterMode'>;
  obsColorEncoding: Value<'obsColorEncoding'>;
  setObsColorEncoding: Setter<'obsColorEncoding'>;
  featureValueColormap: string | null;
  setFeatureValueColormap: Setter<'featureValueColormap'>;
  featureValueColormapRange: number[];
  setFeatureValueColormapRange: Setter<'featureValueColormapRange'>;
  tooltipsVisible: boolean;
  setTooltipsVisible: Setter<'tooltipsVisible'>;
  tooltipCrosshairsVisible: boolean;
  setTooltipCrosshairsVisible: Setter<'tooltipCrosshairsVisible'>;
  legendVisible: boolean;
  setLegendVisible: Setter<'legendVisible'>;
  strokeWidth: number;
  setStrokeWidth: Setter<'spatialPointStrokeWidth'>;
  pointRadius: number;
  setpointRadius: Setter<'spatialPointRadius'>;
}) {
  const {
    featureFilterMode,
    setFeatureFilterMode,
    obsColorEncoding,
    setObsColorEncoding,
    featureValueColormap,
    setFeatureValueColormap,
    featureValueColormapRange,
    setFeatureValueColormapRange,
    tooltipsVisible,
    setTooltipsVisible,
    tooltipCrosshairsVisible,
    setTooltipCrosshairsVisible,
    legendVisible,
    setLegendVisible,
    strokeWidth,
    setStrokeWidth,
    pointRadius,
    setpointRadius,
  } = props;
  const [open, setOpen] = useState(false);
  const { classes: selectClasses } = useSelectStyles();
  const { classes: menuClasses } = useEllipsisMenuStyles();

  const quantitativeColormapId = useId();
  const colormapRangeId = useId();
  const tooltipsVisibleId = useId();
  const crosshairsVisibleId = useId();
  const legendVisibleId = useId();
  const featureFilterModeId = useId();
  const colormapSelectorId = useId();
  const strokeWidthId = useId();
  const pointRadiusId = useId();

  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<MoreVertIcon />}
      buttonClassName={menuClasses.imageLayerMenuButton}
      containerClassName={menuClasses.imageLayerPopperContainer}
      withPaper
      aria-label="Open point layer options menu"
    >
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={colormapSelectorId}>
          Colormap:&nbsp;
        </label>
        <NativeSelect
          onChange={e => setFeatureValueColormap(e.target.value)}
          value={featureValueColormap ?? undefined}
          inputProps={{ id: colormapSelectorId, 'aria-label': 'Colormap selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          {GLSL_COLORMAPS.map(cmap => (
            <option key={cmap} value={cmap}>{cmap}</option>
          ))}
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={quantitativeColormapId}>
          Color Encoding:&nbsp;
        </label>
        <NativeSelect
          onChange={(e) => {
            if (isObsColorEncoding(e.target.value)) setObsColorEncoding(e.target.value);
          }}
          value={obsColorEncoding}
          inputProps={{ id: quantitativeColormapId, 'aria-label': 'Color encoding selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option value="spatialLayerColor">Static Color</option>
          <option value="geneSelection">Feature Color</option>
          <option value="randomByFeature">Random Color per Feature</option>
          <option value="random">Random Color per Point</option>
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={featureFilterModeId}>
          Filter to Feature Selection:&nbsp;
        </label>
        <Checkbox
          color="primary"
          className={menuClasses.menuItemCheckbox}
          checked={featureFilterMode === 'featureSelection'}
          onChange={(e, v) => setFeatureFilterMode(v ? 'featureSelection' : null)}
          slotProps={{ input: { id: featureFilterModeId, 'aria-label': 'Toggle feature filter mode' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={colormapRangeId}>
          Colormap Range:&nbsp;
        </label>
        <Slider
          disabled={obsColorEncoding !== 'geneSelection'}
          value={featureValueColormapRange}
          min={0.0}
          max={1.0}
          step={0.01}
          onChange={(e, v) => setFeatureValueColormapRange(v)}
          className={menuClasses.menuItemSlider}
          orientation="horizontal"
          id={colormapRangeId}
          getAriaLabel={index => (index === 0 ? 'Low value colormap range slider' : 'High value colormap range slider')}
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={tooltipsVisibleId}>
          Tooltips Visible:&nbsp;
        </label>
        <Checkbox
          color="primary"
          className={menuClasses.menuItemCheckbox}
          checked={tooltipsVisible}
          onChange={(e, v) => setTooltipsVisible(v)}
          slotProps={{ input: { id: tooltipsVisibleId, 'aria-label': 'Toggle tooltip visibility' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={crosshairsVisibleId}>
          Tooltip Crosshairs Visible:&nbsp;
        </label>
        <Checkbox
          color="primary"
          className={menuClasses.menuItemCheckbox}
          checked={tooltipCrosshairsVisible}
          onChange={(e, v) => setTooltipCrosshairsVisible(v)}
          slotProps={{ input: { id: crosshairsVisibleId, 'aria-label': 'Toggle tooltip crosshair visibility' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={legendVisibleId}>
          Legend Visible:&nbsp;
        </label>
        <Checkbox
          color="primary"
          className={menuClasses.menuItemCheckbox}
          checked={legendVisible}
          onChange={(e, v) => setLegendVisible(v)}
          slotProps={{ input: { id: legendVisibleId, 'aria-label': 'Toggle legend visibility' } }}
        />
      </MenuItem>
      {setStrokeWidth ? (
        <MenuItem dense disableGutters>
          <label className={menuClasses.imageLayerMenuLabel} htmlFor={strokeWidthId}>
            Stroke Width:&nbsp;
          </label>
          <Slider
            value={strokeWidth ?? 0.0}
            min={0.0}
            max={5.0}
            step={0.1}
            valueLabelDisplay="auto"
            onChange={(e, v) => setStrokeWidth(v)}
            className={menuClasses.menuItemSlider}
            orientation="horizontal"
            id={strokeWidthId}
            aria-label="Point stroke width slider"
          />
        </MenuItem>
      ) : null}
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={pointRadiusId}>
          Point Size:&nbsp;
        </label>
        <Slider
          value={pointRadius ?? DEFAULT_POINT_RADIUS}
          min={0.1}
          max={20.0}
          step={0.1}
          valueLabelDisplay="auto"
          onChange={(e, v) => setpointRadius(v)}
          className={menuClasses.menuItemSlider}
          orientation="horizontal"
          id={pointRadiusId}
          aria-label="Point size slider"
        />
      </MenuItem>
    </PopperMenu>
  );
}

export default function PointLayerController(props: {
  theme: Theme;
  layerCoordination: PointLayerValues;
  setLayerCoordination: PointLayerSetters;
  palette?: number[][] | null;
  pointMatrixIndicesData: PointMatrixIndicesData | undefined;
  tiledPointsLoadingProgress: TiledPointsLoadingProgress | undefined;
  layerPerFeatureForPoints: boolean;
}) {
  const {
    theme,
    layerCoordination,
    setLayerCoordination,
    palette = null,
    pointMatrixIndicesData,
    tiledPointsLoadingProgress,
    layerPerFeatureForPoints,
  } = props;

  const [open, setOpen] = useState(false); // TODO: make false after development

  const loadingDoneFraction = useMemo(() => {
    if (tiledPointsLoadingProgress && typeof tiledPointsLoadingProgress === 'object') {
      return 1.0 - (
        Object.values(tiledPointsLoadingProgress).filter(status => status === 'loading').length
        / Object.values(tiledPointsLoadingProgress).length
      );
    }
    return 1.0;
  }, [tiledPointsLoadingProgress]);

  const {
    obsType,
    spatialLayerVisible: visible,
    spatialLayerOpacity: opacity,
    spatialLayerOpacityUnselected,
    spatialLayerLabel,
    obsColorEncoding,
    featureColor,
    featureFilterMode,
    featureSelection,
    featureValueColormap,
    featureValueColormapRange,
    spatialLayerColor,
    tooltipsVisible,
    tooltipCrosshairsVisible,
    legendVisible,
    spatialPointStrokeWidth,
    spatialPointRadius,
  } = layerCoordination;
  const {
    setSpatialLayerVisible: setVisible,
    setSpatialLayerOpacity: setOpacity,
    setSpatialLayerOpacityUnselected,
    setObsColorEncoding,
    setFeatureColor,
    setFeatureFilterMode,
    setFeatureSelection,
    setFeatureValueColormap,
    setFeatureValueColormapRange,
    setSpatialLayerColor,
    setTooltipsVisible,
    setTooltipCrosshairsVisible,
    setLegendVisible,
    setSpatialPointStrokeWidth,
    setSpatialPointRadius,
  } = setLayerCoordination;

  const label = spatialLayerLabel ?? capitalize(obsType);
  const visibleSetting = typeof visible === 'boolean' ? visible : true;
  const Visibility = useMemo(() => (
    visibleSetting
      ? VisibilityIcon
      : VisibilityOffIcon
  ), [visibleSetting]);

  const hasSelectedFeatures = (
    Array.isArray(featureSelection)
    && featureSelection.length > 0
  );
  // Sublayer rows are shown for each selected feature.
  const hasSublayers = Boolean(layerPerFeatureForPoints && hasSelectedFeatures);

  // Modes where the shader uses spatialLayerColor.
  const usesLayerColor = (
    obsColorEncoding === 'spatialLayerColor'
    || obsColorEncoding === 'geneSelection'
  );
  // spatialLayerColor is only used by the shader when:
  // - Static Color mode with no sublayers (sublayers set colors otherwise), or
  // - Feature Color mode with no features selected (selected features use featureColor).
  const colorEditable = (
    (obsColorEncoding === 'spatialLayerColor' && !hasSublayers)
    || (obsColorEncoding === 'geneSelection' && !hasSelectedFeatures)
  );

  const isStaticColor = colorEditable;
  const isColormap = obsColorEncoding === 'geneSelection' && !hasSublayers;
  const color = usesLayerColor ? spatialLayerColor : null;
  const setColor = useCallback((newColor: number[]) => {
    setSpatialLayerColor(newColor);
  }, [setSpatialLayerColor]);

  let colorTooltip: string | null = null;
  if (hasSublayers && usesLayerColor) {
    colorTooltip = 'Colors are set per feature in the rows below.';
  } else if (!usesLayerColor) {
    colorTooltip = 'The layer color is not used by the current Color Encoding mode.';
  }

  const { classes } = useStyles();
  const { classes: lcClasses } = useControllerSectionStyles();
  const { classes: menuClasses } = useEllipsisMenuStyles();

  const handleVisibleChange = useCallback(() => {
    const nextVisible = typeof visible === 'boolean' ? !visible : false;
    setVisible(nextVisible);
  }, [visible, setVisible]);

  const handleOpacityChange = useCallback(
    (e: Event, v: number) => setOpacity(v), [setOpacity],
  );
  const handleUnselectedOpacityChange = useCallback(
    (e: Event, v: number) => setSpatialLayerOpacityUnselected(v),
    [setSpatialLayerOpacityUnselected],
  );

  const handleOpenChange = useCallback(() => setOpen(prev => !prev), []);

  const enableFeaturesAndSetsDropdown = false;

  const [coloringTabIndex, setColoringTabIndex] = useState(0);

  const handleColoringTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setColoringTabIndex(newValue);
  };

  // We only match on FEATURE_TYPE, so only the featureIndex
  // will be relevant/correct here.
  const { featureIndex } = pointMatrixIndicesData || {};

  // // Sync featureColor with featureSelection whenever the selection changes.
  // Removes stale entries for genes that are no longer selected, and seeds
  // new entries with their assigned palette color so the view reflects the
  // correct color immediately on add — without requiring manual picker interaction.
  useEffect(() => {
    if (obsColorEncoding !== 'geneSelection' || !Array.isArray(featureSelection)) return;

    // Remove stale entries for genes no longer selected
    // TODO: is this the ideal behavior? We could alternatively keep the prior entries,
    // so that if a user deselects and reselects a gene, it retains its prior color.
    const cleanedFeatureColor = (featureColor ?? []).filter(
      fc => featureSelection.includes(fc.name),
    );

    // Find genes with no color entry yet
    const missingEntries = featureSelection
      .filter(featureName => !cleanedFeatureColor.find(fc => fc.name === featureName))
      .map((featureName) => {
        const varIdx = featureIndex?.indexOf(featureName) ?? -1;
        const fColor = varIdx >= 0
          ? PALETTE[varIdx % PALETTE.length]
          : getDefaultColor(theme);
        return { name: featureName, color: fColor };
      });

    const nextFeatureColor = [...cleanedFeatureColor, ...missingEntries];

    // Only call setter if something actually changed
    const changed = nextFeatureColor.length !== featureColor?.length
      || missingEntries.length > 0;

    if (changed) {
      setFeatureColor(nextFeatureColor);
    }
  }, [featureSelection, obsColorEncoding, featureIndex, featureColor]);

  return (
    <Grid className={lcClasses.layerControllerGrid}>
      <Paper elevation={4} className={lcClasses.layerControllerRoot}>
        <Grid
          container
          direction="row"
          sx={[{
            justifyContent: 'space-between',
          }, channelRowContainerSx]}
        >
          <Grid size={1} sx={channelControlCellSx}>
            <Button
              onClick={handleVisibleChange}
              className={menuClasses.imageLayerVisibleButton}
              aria-label="Toggle layer visibility"
            >
              <Visibility />
            </Button>
          </Grid>
          <Grid size={1} sx={channelControlCellSx}>
            <Tooltip
              title={colorTooltip ?? ''}
              disableHoverListener={!colorTooltip}
              placement="top"
            >
              <span>
                <ChannelColorPickerMenu
                  theme={theme}
                  color={color}
                  setColor={colorEditable ? setColor : null}
                  palette={palette}
                  isStaticColor={isStaticColor}
                  isColormap={isColormap}
                  featureValueColormap={featureValueColormap}
                  visible={visible}
                />
              </span>
            </Tooltip>
          </Grid>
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
            <PointLayerEllipsisMenu
              obsColorEncoding={obsColorEncoding}
              setObsColorEncoding={setObsColorEncoding}
              featureValueColormapRange={featureValueColormapRange}
              setFeatureValueColormapRange={setFeatureValueColormapRange}
              tooltipsVisible={tooltipsVisible}
              setTooltipsVisible={setTooltipsVisible}
              tooltipCrosshairsVisible={tooltipCrosshairsVisible}
              setTooltipCrosshairsVisible={setTooltipCrosshairsVisible}
              legendVisible={legendVisible}
              setLegendVisible={setLegendVisible}
              featureFilterMode={featureFilterMode}
              setFeatureFilterMode={setFeatureFilterMode}
              featureValueColormap={featureValueColormap}
              setFeatureValueColormap={setFeatureValueColormap}
              strokeWidth={spatialPointStrokeWidth}
              setStrokeWidth={setSpatialPointStrokeWidth}
              pointRadius={spatialPointRadius}
              setpointRadius={setSpatialPointRadius}
            />
          </Grid>
          <Grid size={1} container direction="row" sx={channelControlCellSx}>
            <PointsIconSVG className={classes.layerTypePointIcon} />
            {enableFeaturesAndSetsDropdown ? (
              <Button
                onClick={handleOpenChange}
                className={classes.pointFeatureExpansionButton}
                aria-label="Expand or collapse coloring controls"
              >
                {open ? <ExpandLess /> : <ExpandMore />}
              </Button>
            ) : null}
          </Grid>
        </Grid>
        {loadingDoneFraction < 1.0 ? (
          <Grid
            size={12}
            container
            className={classes.pointFeatureControllerGrid}
            sx={{
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <LinearProgress
              variant={loadingDoneFraction === 0.0 ? 'indeterminate' : 'determinate'}
              value={loadingDoneFraction * 100.0}
            />
          </Grid>
        ) : null}
        {enableFeaturesAndSetsDropdown && open ? (
          <Grid
            container
            className={classes.pointFeatureControllerGrid}
            sx={{
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Tabs
              value={coloringTabIndex}
              onChange={handleColoringTabChange}
              aria-label="Tabs for coloring by feature or set"
            >
              <Tab label="Feature List" />
            </Tabs>
            {coloringTabIndex === 0 && (
              <Grid size={12} container sx={{ flexDirection: 'column' }}>
                <MenuList style={{ maxHeight: '200px', overflowY: 'auto' }} dense>
                  {featureIndex && featureIndex.length > 0 ? featureIndex.map(featureName => (
                    <MenuItem
                      key={featureName}
                    >
                      <ListItemIcon>
                        {/*
                        TODO: deterministically assign colors based on feature index
                        using same method here as in Spatial view implementation
                        */}
                        <PaletteIcon fontSize="small" />
                      </ListItemIcon>
                      <ListItemText>{featureName}</ListItemText>
                    </MenuItem>
                  )) : null}
                </MenuList>
              </Grid>
            )}
          </Grid>
        ) : null}
      </Paper>

      {layerPerFeatureForPoints && hasSelectedFeatures ? (
        <>
          {featureSelection.map(featureName => (
            <LayerPerFeatureController
              key={featureName}
              theme={theme}
              featureName={featureName}
              featureColor={featureColor}
              setFeatureColor={setFeatureColor}
              spatialLayerColor={spatialLayerColor}
              featureIndex={featureIndex}
              featureValueColormap={featureValueColormap}
              featureSelection={featureSelection}
              setFeatureSelection={setFeatureSelection}
              obsColorEncoding={obsColorEncoding}
              loadingDoneFraction={loadingDoneFraction}
            />
          ))}
          <Grid className={lcClasses.layerControllerGrid}>
            <Paper elevation={2} className={lcClasses.layerControllerSubRow}>
              <Grid
                container
                direction="row"
                sx={{
                  justifyContent: 'space-between',
                }}
              >
                <Grid size={1}>
                  <Button
                    onClick={() => setFeatureFilterMode(
                      featureFilterMode === 'featureSelection' ? null : 'featureSelection',
                    )}
                    className={menuClasses.imageLayerVisibleButton}
                    aria-label="Toggle visibility of unselected points"
                  >
                    {featureFilterMode === 'featureSelection'
                      ? <VisibilityOffIcon />
                      : <VisibilityIcon />
                    }
                  </Button>
                </Grid>
                <Grid size={1}>
                  <ChannelColorPickerMenu
                    theme={theme}
                    color={getDefaultColor(theme)}
                    setColor={null}
                    isStaticColor
                    isColormap={false}
                    visible
                  />
                </Grid>
                <Grid size={6}>
                  <Typography className={menuClasses.imageLayerName}>
                    Unselected
                  </Typography>
                </Grid>
                <Grid size={2} sx={{ paddingRight: '12px', overflow: 'visible' }}>
                  <Slider
                    value={spatialLayerOpacityUnselected ?? 0.25}
                    min={0}
                    max={1}
                    step={0.001}
                    onChange={handleUnselectedOpacityChange}
                    className={menuClasses.imageLayerOpacitySlider}
                    orientation="horizontal"
                    aria-label="Adjust opacity for unselected layer"
                  />
                </Grid>
                <Grid size={1}>
                  <PointsIconSVG className={classes.layerTypePointIcon} />
                </Grid>
              </Grid>
            </Paper>
          </Grid>
        </>
      ) : null}
    </Grid>
  );
}
