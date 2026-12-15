import React, { useMemo } from 'react';

import { Checkbox, NativeSelect } from '@vitessce/styles';
import { useSelectStyles } from './styles.js';
import { getSortedChannelOptions } from './channel-sort-utils.js';

/**
 * Dropdown for selecting a channel.
 * @prop handleChange Callback for each new selection.
 * @prop channelOptions List of available selections, like ['DAPI', 'FITC', ...].
 * @prop disabled Whether or not the component is disabled.
 * @prop selectionIndex Current numeric index of a selection.
 * @prop channelsSortOrder Either 'original' or 'alphabetical'.
 */
export function ChannelSelectionDropdown({
  handleChange,
  disabled,
  channelOptions,
  selectionIndex,
  channelsSortOrder,
}: {
  handleChange: (channelIndex: number) => void;
  disabled?: boolean;
  channelOptions: string[];
  selectionIndex: number;
  channelsSortOrder: string;
}) {
  const { classes } = useSelectStyles();
  const sortedOptions = useMemo(
    () => getSortedChannelOptions(channelOptions, channelsSortOrder),
    [channelOptions, channelsSortOrder],
  );
  return (
    <NativeSelect
      classes={{ root: classes.selectRoot }}
      value={selectionIndex}
      onChange={e => handleChange(Number(e.target.value))}
      inputProps={{ 'aria-label': 'Select a channel' }}
    >
      {sortedOptions.map(({ channelName, channelIndex }) => (
        <option disabled={disabled} key={`${channelName}-${channelIndex}`} value={channelIndex}>
          {channelName}
        </option>
      ))}
    </NativeSelect>
  );
}

/**
 * Checkbox for toggling on/off of a channel.
 * @prop color Current color for this channel.
 * @prop checked Whether or not this channel is "on".
 * @prop disabled Whether or not the component is disabled.
 * @prop toggle Callback for toggling on/off.
 */
export function ChannelVisibilityCheckbox({
  color, checked, toggle, disabled,
}: {
  color?: string;
  checked: boolean;
  toggle: () => void;
  disabled?: boolean;
}) {
  return (
    <Checkbox
      onChange={toggle}
      checked={checked}
      disabled={disabled}
      sx={{ paddingLeft: 0 }}
      style={{ color }}
      slotProps={{
        input: { 'aria-label': 'Toggle on or off a channel' },
      }}
    />
  );
}
