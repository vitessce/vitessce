import React, { useMemo, type ChangeEvent } from 'react';
import {
  makeStyles,
  NativeSelect,
} from '@vitessce/styles';
import { getSortedChannelOptions } from '@vitessce/layer-controller';
import { useSelectStyles } from './styles.js';

const useStyles = makeStyles()(() => ({
  oneLineChannelSelect: {
    width: '90%',
    marginLeft: '5%',
    fontSize: '12px',
  },
}));

/**
 * Dropdown for selecting a channel.
 * @prop disabled Whether or not the component is disabled.
 * @prop featureIndex The feature index.
 * @prop channelsSortOrder Either 'original' or 'alphabetical'.
 */
export default function ChannelSelectionDropdown(props: {
  featureIndex: string[] | undefined;
  channelsSortOrder: string;
  targetC: number | undefined;
  setTargetC: (targetC: number | null) => void;
  setWindow: (window: null) => void;
  disabled: boolean;
}) {
  const {
    featureIndex,
    channelsSortOrder,
    targetC,
    setTargetC,
    setWindow,
    disabled,
  } = props;
  const { classes } = useStyles();
  const { classes: selectClasses } = useSelectStyles();

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    setTargetC(event.target.value === '' ? null : Number(event.target.value));
    setWindow(null); // Clear the window value so that it can be re-auto-calculated.
    // TODO: also clear the window and re-calculate upon change of Z/T.
  }

  const sortedOptions = useMemo(
    () => getSortedChannelOptions(featureIndex ?? [], channelsSortOrder),
    [featureIndex, channelsSortOrder],
  );
  return (Array.isArray(featureIndex) ? (
    <NativeSelect
      classes={{ root: selectClasses.selectRoot }}
      className={classes.oneLineChannelSelect}
      value={targetC ?? ''}
      onChange={handleChange}
      inputProps={{ 'aria-label': 'Channel selector' }}
    >
      {sortedOptions.map(({ channelName, channelIndex }) => (
        <option disabled={disabled} key={`${channelName}-${channelIndex}`} value={channelIndex}>
          {channelName}
        </option>
      ))}
    </NativeSelect>
  ) : null);
}
