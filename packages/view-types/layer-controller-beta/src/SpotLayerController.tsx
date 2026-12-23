/* eslint-disable jsx-a11y/label-has-associated-control */
// eslint gets confused by the "id" being within MUI's inputProps.
import React, { useState, useMemo, useCallback } from 'react';
import { useId } from 'react-aria';
import {
  makeStyles,
  Grid,
  Checkbox,
  Paper,
  Typography,
  Slider,
  MenuItem,
  Button,
  NativeSelect,

  MoreVert as MoreVertIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@vitessce/styles';
import { PopperMenu } from '@vitessce/vit-s';
import { SpotsIconSVG } from '@vitessce/icons';
import { capitalize, type Theme } from '@vitessce/utils';
import { GLSL_COLORMAPS } from '@vitessce/gl';
import {
  useControllerSectionStyles,
  useEllipsisMenuStyles,
  useSelectStyles,
} from './styles.js';
import ChannelColorPickerMenu from './ChannelColorPickerMenu.js';
import { SingleFeatureSelect } from './SingleFeatureSelect.js';
import {
  isObsColorEncoding,
  type Setter,
  type SpotLayerSetters,
  type SpotLayerValues,
  type Value,
} from './coordination-parameters.js';

const useStyles = makeStyles()(() => ({
  layerTypeSpotIcon: {
    height: '100%',
    marginLeft: '1px',
    fill: 'currentColor',
    fontSize: '20px',
    width: '50%',
    maxWidth: '20px',
  },
}));

function SpotLayerEllipsisMenu(props: {
  strokeWidth: number;
  setStrokeWidth: Setter<'spatialSpotStrokeWidth'>;
  filled: boolean;
  setFilled: Setter<'spatialSpotFilled'>;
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
}) {
  const {
    strokeWidth,
    setStrokeWidth,
    filled,
    setFilled,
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
  } = props;
  const [open, setOpen] = useState(false);
  const { classes: selectClasses } = useSelectStyles();
  const { classes: menuClasses } = useEllipsisMenuStyles();

  const filledId = useId();
  const strokeWidthId = useId();
  const colorEncodingId = useId();
  const quantitativeColormapId = useId();
  const colormapRangeId = useId();
  const tooltipsVisibleId = useId();
  const crosshairsVisibleId = useId();
  const legendVisibleId = useId();

  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<MoreVertIcon />}
      buttonClassName={menuClasses.imageLayerMenuButton}
      containerClassName={menuClasses.imageLayerPopperContainer}
      withPaper
      aria-label="Open spot layer options menu"
    >
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={filledId}>
          Filled:&nbsp;
        </label>
        <Checkbox
          color="primary"
          className={menuClasses.menuItemCheckbox}
          checked={filled}
          onChange={(e, v) => setFilled(v)}
          slotProps={{ input: { id: filledId, 'aria-label': 'Toggle between filled and stroked spots' } }}
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={strokeWidthId}>
          Stroke Width:
        </label>
        <Slider
          disabled={filled}
          value={strokeWidth}
          min={0.01}
          max={5.0}
          step={0.01}
          onChange={(e, v) => setStrokeWidth(v)}
          className={menuClasses.menuItemSlider}
          orientation="horizontal"
          id={strokeWidthId}
          aria-label="Stroke width slider"
        />
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={colorEncodingId}>
          Color Encoding:&nbsp;
        </label>
        <NativeSelect
          onChange={(e) => {
            if (isObsColorEncoding(e.target.value)) setObsColorEncoding(e.target.value);
          }}
          value={obsColorEncoding}
          inputProps={{ id: colorEncodingId, 'aria-label': 'Color encoding selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          <option value="spatialLayerColor">Static Color</option>
          <option value="geneSelection">Feature Value</option>
          <option value="cellSetSelection">Set Selection</option>
        </NativeSelect>
      </MenuItem>
      <MenuItem dense disableGutters>
        <label className={menuClasses.imageLayerMenuLabel} htmlFor={quantitativeColormapId}>
          Colormap:&nbsp;
        </label>
        {/* TODO: disable the Select when obsColorEncoding is not 'geneSelection'? */}
        <NativeSelect
          onChange={e => setFeatureValueColormap(e.target.value)}
          value={featureValueColormap ?? undefined}
          inputProps={{ id: quantitativeColormapId, 'aria-label': 'Colormap selector' }}
          classes={{ root: selectClasses.selectRoot }}
        >
          {GLSL_COLORMAPS.map(cmap => (
            <option key={cmap} value={cmap}>{cmap}</option>
          ))}
        </NativeSelect>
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
    </PopperMenu>
  );
}

export default function SpotLayerController(props: {
  theme: Theme;
  layerCoordination: SpotLayerValues;
  setLayerCoordination: SpotLayerSetters;
  palette?: number[][] | null;
}) {
  const {
    theme,
    layerCoordination,
    setLayerCoordination,
    palette = null,
  } = props;

  const {
    obsType,
    spatialLayerVisible: visible,
    spatialLayerLabel,
    spatialLayerOpacity: opacity,
    spatialSpotFilled: filled,
    spatialSpotStrokeWidth: strokeWidth,
    spatialLayerColor: color,

    obsColorEncoding,
    featureSelection,
    featureAggregationStrategy,
    featureValueColormap,
    featureValueColormapRange,
    tooltipsVisible,
    tooltipCrosshairsVisible,
    legendVisible,
  } = layerCoordination;
  const {
    setSpatialLayerVisible: setVisible,
    setSpatialLayerOpacity: setOpacity,
    setSpatialSpotFilled: setFilled,
    setSpatialSpotStrokeWidth: setStrokeWidth,
    setSpatialLayerColor: setColor,
    setObsColorEncoding,
    setFeatureAggregationStrategy,
    setFeatureValueColormap,
    setFeatureValueColormapRange,
    setTooltipsVisible,
    setTooltipCrosshairsVisible,
    setLegendVisible,
  } = setLayerCoordination;

  const label = spatialLayerLabel || capitalize(obsType);

  const visibleSetting = typeof visible === 'boolean' ? visible : true;
  const Visibility = useMemo(() => (
    visibleSetting
      ? VisibilityIcon
      : VisibilityOffIcon
  ), [visibleSetting]);

  const isStaticColor = obsColorEncoding === 'spatialLayerColor';
  const isColormap = obsColorEncoding === 'geneSelection';
  const hasMultipleFeaturesSelected = (
    Array.isArray(featureSelection) && featureSelection.length > 1
  );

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

  return (
    <>
      <Grid className={lcClasses.layerControllerGrid}>
        <Paper elevation={4} className={lcClasses.layerControllerRoot}>
          <Grid
            container
            direction="row"
            sx={{
              justifyContent: 'space-between',
            }}
          >
            <Grid size={1}>
              <Button
                onClick={handleVisibleChange}
                className={menuClasses.imageLayerVisibleButton}
                aria-label="Toggle spot layer visibility"
              >
                <Visibility />
              </Button>
            </Grid>
            <Grid size={1}>
              <ChannelColorPickerMenu
                theme={theme}
                color={color}
                setColor={setColor}
                palette={palette}
                isStaticColor={isStaticColor}
                isColormap={isColormap}
                featureValueColormap={featureValueColormap}
                visible={visible}
              />
            </Grid>
            <Grid size={6}>
              <Typography className={menuClasses.imageLayerName}>
                {label}
              </Typography>
            </Grid>
            <Grid size={2}>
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
            <Grid size={1}>
              <SpotLayerEllipsisMenu
                filled={filled}
                setFilled={setFilled}
                strokeWidth={strokeWidth}
                setStrokeWidth={setStrokeWidth}
                obsColorEncoding={obsColorEncoding}
                setObsColorEncoding={setObsColorEncoding}
                featureValueColormap={featureValueColormap}
                setFeatureValueColormap={setFeatureValueColormap}
                featureValueColormapRange={featureValueColormapRange}
                setFeatureValueColormapRange={setFeatureValueColormapRange}
                tooltipsVisible={tooltipsVisible}
                setTooltipsVisible={setTooltipsVisible}
                tooltipCrosshairsVisible={tooltipCrosshairsVisible}
                setTooltipCrosshairsVisible={setTooltipCrosshairsVisible}
                legendVisible={legendVisible}
                setLegendVisible={setLegendVisible}
              />
            </Grid>
            <Grid size={1}>
              <SpotsIconSVG className={classes.layerTypeSpotIcon} />
            </Grid>
          </Grid>
        </Paper>
      </Grid>
      {isColormap && hasMultipleFeaturesSelected ? (
        <SingleFeatureSelect
          featureSelection={featureSelection}
          featureAggregationStrategy={featureAggregationStrategy}
          setFeatureAggregationStrategy={setFeatureAggregationStrategy}
        />
      ) : null}
    </>
  );
}
