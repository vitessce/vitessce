import React from 'react';
import {
  Checkbox,
  makeStyles,
} from '@vitessce/styles';
import { isEqual } from 'lodash-es';
import { toRgbUIString } from '@vitessce/spatial-utils';
import type { Theme } from '@vitessce/utils';

const useStyles = makeStyles()(() => ({
  visibilityCheckbox: {
    padding: '10px 0',
  },
}));

function getCheckboxColor(colormapOn: boolean, color: number[] | null, theme: Theme) {
  if (theme !== 'dark' && isEqual(color, [255, 255, 255])) {
    // Use gray instead of white on white background.
    return toRgbUIString(colormapOn, [132, 132, 132], theme);
  }
  return toRgbUIString(colormapOn, color, theme);
}

/**
 * Checkbox for toggling on/off of a channel.
 * @prop color Current color for this channel.
 */
export default function ChannelVisibilityCheckbox(props: {
  color: number[] | null;
  visible: boolean;
  setVisible: (visible: boolean) => void;
  disabled?: boolean;
  theme: Theme;
  colormapOn: boolean;
}) {
  const {
    color,
    visible,
    setVisible,
    disabled,
    theme,
    colormapOn,
  } = props;
  const rgbColor = getCheckboxColor(colormapOn, color, theme);

  const { classes } = useStyles();
  return (
    <Checkbox
      onChange={(e, v) => setVisible(v)}
      checked={visible}
      disabled={disabled}
      className={classes.visibilityCheckbox}
      style={{ color: rgbColor }}
      slotProps={{ input: { 'aria-label': 'Toggle channel visibility' } }}
    />
  );
}
