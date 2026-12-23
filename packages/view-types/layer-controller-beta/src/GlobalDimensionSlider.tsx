import React, { type ChangeEvent } from 'react';
import {
  makeStyles,
  Grid,
  Paper,
  Typography,
  Slider,
  FormGroup,
  FormControlLabel,
  Switch,
} from '@vitessce/styles';
import {
  DimensionsSVG,
} from '@vitessce/icons';
import {
  useControllerSectionStyles,
  channelRowContainerSx,
  channelSliderCellSx,
  channelSelectorCellSx,
  channelControlCellSx,
} from './styles.js';
import type { Setter, Value } from './coordination-parameters.js';

const useStyles = makeStyles()(theme => ({
  dimensionsIcon: {
    height: '40px',
    width: '40px',
    '& path': {
      fill: theme.palette.primaryForeground,
    },
  },
  switchFormGroup: {
    float: 'right',
    marginTop: '3px',
  },
  dimensionLabel: {
    padding: 0,
    marginBottom: '0 !important',
    marginTop: '12px !important',
  },
  dimensionSlider: {
    marginTop: '9px',
  },
}));

/**
 * The Z variant of this slider also carries the view's 3D rendering-mode switch.
 * `enable3d` allows a view config to withhold that switch, for data which cannot usefully be
 * volume-rendered. It is a single boolean rather than the legacy `layerController`'s per-layer
 * `disable3d` name list because the beta stack has one switch per view driving the shared
 * `spatialRenderingMode`, and because beta layer names come from the image's own OME metadata
 * (`ImageWrapper.getName()`) rather than from the view config, so a config author has no names to
 * match against.
 */
export type GlobalDimensionSliderProps = {
  label: string;
  targetValue: number | null;
  setTargetValue: (value: number) => void;
  min?: number;
  max?: number;
  /** Only the Z slider has a rendering mode. */
  spatialRenderingMode?: Value<'spatialRenderingMode'>;
  setSpatialRenderingMode?: Setter<'spatialRenderingMode'> | null;
  enable3d?: boolean;
};

export default function GlobalDimensionSlider(props: GlobalDimensionSliderProps) {
  const {
    label,
    targetValue,
    setTargetValue,
    min = 0,
    max = 0,
    spatialRenderingMode = null,
    setSpatialRenderingMode = null,
    enable3d = true,
  } = props;

  const { classes: lcClasses } = useControllerSectionStyles();
  const { classes } = useStyles();
  const isForZ = spatialRenderingMode !== null;
  const is3dMode = spatialRenderingMode === '3D';

  function handleRenderingModeChange(event: ChangeEvent<HTMLInputElement>) {
    setSpatialRenderingMode?.(event.target.checked ? '3D' : '2D');
    if (!event.target.checked) {
      // From 3D to 2D
      // Need to make sure that the targetZ is an integer
      setTargetValue(Math.floor(targetValue ?? 0));
    }
  }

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
            <DimensionsSVG className={classes.dimensionsIcon} />
          </Grid>
          <Grid size={1} sx={channelSelectorCellSx}>
            <Typography className={classes.dimensionLabel}>
              {label}
            </Typography>
          </Grid>
          <Grid size={8} sx={channelSliderCellSx}>
            {/* max > min: there's an actual range of slices to pick between. Without this,
            * forceEnable3d (used to show the 3D switch for Neuroglancer-only configs with no
            * Z-stack image, e.g. meshes/points only) would also show a useless slider stuck
            * at a single value. */}
            {!is3dMode && max > min ? (
              <Slider
                value={targetValue ?? min}
                min={min}
                max={max}
                step={1}
                onChange={(e, v) => setTargetValue(v)}
                className={classes.dimensionSlider}
                valueLabelDisplay="auto"
                orientation="horizontal"
                aria-label={`${label}-slice slider`}
              />
            ) : null}
          </Grid>
          <Grid size={2} sx={channelControlCellSx}>
            {isForZ && enable3d ? (
              <FormGroup row className={classes.switchFormGroup}>
                <FormControlLabel
                  control={<Switch color="primary" checked={spatialRenderingMode === '3D'} onChange={handleRenderingModeChange} name="is3dMode" />}
                  label="3D"
                />
              </FormGroup>
            ) : null}
          </Grid>
        </Grid>
      </Paper>
    </Grid>
  );
}
