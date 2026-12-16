import React, { useCallback, useEffect } from 'react';

import { Slider, makeStyles } from '@vitessce/styles';
import { debounce } from 'lodash-es';
import {
  abbreviateNumber,
  toRgbUIString,
  DOMAINS,
} from '@vitessce/spatial-utils';
import type { AbstractImageWrapper } from '@vitessce/types';
import type { Theme } from '@vitessce/utils';

/** The value range of a channel, and the range to use for its initial window. */
export type ChannelDomain = {
  minMax: number[];
  upperThreeQuarters: number[];
};

const useStyles = makeStyles()(() => ({
  channelSlider: {
    marginTop: '7px',
  },
}));

/**
 * Slider for controlling current colormap.
 * @prop image The image instance.
 * @prop color Current color for this channel.
 * @prop window Current value of the slider.
 * @prop setWindow Callback for each slider change.
 * @prop minMaxDomain Current max/min values for the channel.
 * @prop showValueExtent Whether or not to use
 * minMaxDomain vs. fullDomain for the slider extent.
 */
export default function ChannelSlider(props: {
  image: AbstractImageWrapper | undefined;
  color: number[] | null;
  window: number[] | null;
  setWindow: (window: number[]) => void;
  showValueExtent: boolean;
  disabled: boolean;
  minMaxDomain: ChannelDomain | null | undefined;
  colormapOn: boolean;
  theme: Theme;
}) {
  const {
    image,
    color,
    window,
    setWindow,
    showValueExtent,
    disabled,
    minMaxDomain,
    colormapOn,
    theme,
  } = props;

  const rgbColor = toRgbUIString(colormapOn, color, theme);

  const dtype = image?.getDtype();
  const fullDomain = dtype ? DOMAINS[dtype] : [0, 0];
  const { classes } = useStyles();

  useEffect(() => {
    // If the `window` value is null, then assume it should be
    // auto-initialized using the min/max domain. This can occur
    // upon first load, or when the channel is changed.
    if (!window && !disabled && Array.isArray(minMaxDomain?.upperThreeQuarters)) {
      setWindow(minMaxDomain.upperThreeQuarters);
    }
  }, [minMaxDomain, window, disabled]);

  const [min, max] = (showValueExtent ? minMaxDomain?.minMax : fullDomain) || [0, 0];
  const step = max - min < 500 && dtype?.startsWith('Float') ? (max - min) / 500 : 1;

  const handleChangeDebounced = useCallback(
    debounce(setWindow, 3, { trailing: true }),
    [setWindow],
  );

  return (
    <Slider
      value={window || [0, 0]}
      valueLabelFormat={abbreviateNumber}
      onChange={(e, v) => handleChangeDebounced(v)}
      valueLabelDisplay="auto"
      getAriaLabel={(index) => {
        const labelPrefix = index === 0 ? 'Low value slider' : 'High value slider';
        return `${labelPrefix} for ${rgbColor} colormap channel`;
      }}
      getAriaValueText={() => `Current colormap values: ${rgbColor}-${window}`}
      min={min}
      max={max}
      step={step}
      orientation="horizontal"
      className={classes.channelSlider}
      style={{ color: rgbColor }}
      disabled={disabled}
    />
  );
}
