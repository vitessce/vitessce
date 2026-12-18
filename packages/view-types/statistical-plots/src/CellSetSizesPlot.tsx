import React, { useCallback } from 'react';
import { clamp } from 'lodash-es';
import { VegaPlot, VEGA_THEMES } from '@vitessce/vega';
import type { VegaPlotProps } from '@vitessce/vega';
import { colorArrayToString } from '@vitessce/sets-utils';
import type { treeToSetSizesBySetNames } from '@vitessce/sets-utils';
import { capitalize, getDefaultColor } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';

type SetSize = ReturnType<typeof treeToSetSizesBySetNames>[number];
type SetSizeBar = SetSize & { keyName: string; colorString: string };

type CellSetSizesPlotProps = {
  data: SetSize[];
  theme: Theme;
  width: number | undefined;
  height: number | undefined;
  marginRight?: number;
  marginBottom?: number;
  keyLength?: number;
  obsType: string;
  onBarSelect: (
    setNamePath: string[], wasGrayedOut: boolean, selectOnlyEnabled?: boolean,
  ) => void;
};

// The maximum length (in pixels) of an x-axis label, and the maximum
// fraction of the view height that a label may take up. Longer labels
// are truncated by Vega-Lite with an ellipsis.
const MAX_LABEL_LIMIT = 180;
const MAX_LABEL_HEIGHT_FRACTION = 0.4;

/**
 * Cell set sizes displayed as a bar chart,
 * implemented with the VegaPlot component.
 * @param props.data The set size data, an array
 * of objects with properties `name`, `key`, `color`, and `size`.
 * @param props.theme The name of the current Vitessce theme.
 * @param props.width The container width.
 * @param props.height The container height.
 * @param props.marginRight The size of the margin
 * on the right side of the plot, to account for the vega menu button.
 * By default, 90.
 * @param props.marginBottom The size of the margin
 * below the view. The axis labels and title are already included
 * in the fitted view height, so this only needs to be small.
 * By default, 8.
 * @param props.keyLength The length of the `key` property of
 * each data point. Assumes all key strings have the same length.
 * By default, 36.
 */
export default function CellSetSizesPlot(props: CellSetSizesPlotProps) {
  const {
    data: rawData,
    theme,
    width = 0,
    height = 0,
    marginRight = 90,
    marginBottom = 8,
    keyLength = 36,
    obsType,
    onBarSelect,
  } = props;

  // Add a property `keyName` which concatenates the key and the name,
  // which is both unique and can easily be converted
  // back to the name by taking a substring.
  // Add a property `colorString` which contains the `[r, g, b]` color
  // after converting to a color hex string.
  const data = rawData.map((d): SetSizeBar => ({
    ...d,
    keyName: d.key + d.name,
    colorString: colorArrayToString(d.color),
  }));

  // Get an array of keys for sorting purposes.
  const keys = data.map(d => d.keyName);

  const colorScale = {
    // Manually set the color scale so that Vega-Lite does
    // not choose the colors automatically.
    domain: data.map(d => d.key),
    range: data.map((d) => {
      const [r, g, b] = !d.isGrayedOut ? d.color : getDefaultColor(theme);
      return `rgba(${r}, ${g}, ${b}, 1)`;
    }),
  };
  const captializedObsType = capitalize(obsType);

  // Truncate long x-axis labels with an ellipsis,
  // so that they cannot take up most of the view height.
  const labelLimit = Math.max(0, Math.min(
    MAX_LABEL_LIMIT,
    height * MAX_LABEL_HEIGHT_FRACTION,
  ));

  const spec: VegaPlotProps['spec'] = {
    mark: { type: 'bar', stroke: 'black', cursor: 'pointer' },
    params: [
      {
        name: 'highlight',
        select: {
          type: 'point',
          on: 'mouseover',
        },
      },
      {
        name: 'select',
        select: 'point',
      },
      {
        name: 'bar_select',
        select: {
          type: 'point',
          on: 'click[event.shiftKey === false]',
          fields: ['setNamePath', 'isGrayedOut'],
        },
      },
      {
        name: 'shift_bar_select',
        select: {
          type: 'point',
          on: 'click[event.shiftKey]',
          fields: ['setNamePath', 'isGrayedOut'],
        },
      },
    ],
    encoding: {
      x: {
        field: 'keyName',
        type: 'nominal',
        axis: {
          labelExpr: `substring(datum.label, ${keyLength})`,
          labelLimit,
        },
        title: `${captializedObsType} Set`,
        sort: keys,
      },
      y: {
        field: 'size',
        type: 'quantitative',
        title: `${captializedObsType} Set Size`,
      },
      color: {
        field: 'key',
        type: 'nominal',
        scale: colorScale,
        legend: null,
      },
      tooltip: {
        field: 'size',
        type: 'quantitative',
      },
      fillOpacity: {
        condition: {
          param: 'select',
          value: 1,
        },
        value: 0.3,
      },
      strokeWidth: {
        condition: [
          {
            param: 'select',
            empty: false,
            value: 1,
          },
          {
            param: 'highlight',
            empty: false,
            value: 2,
          },
        ],
        value: 0,
      },
    },
    // Fit the full view height (including the x-axis labels and title)
    // to the container, so that Vega-Lite computes the plot height
    // from the actual size of the axis, rather than from an estimate.
    autosize: { type: 'fit-y', contains: 'padding' },
    width: clamp(width - marginRight, 10, Infinity),
    height: clamp(height - marginBottom, 10, Infinity),
    config: VEGA_THEMES[theme],
  };

  // Vega flattens the array-valued setNamePath field into the selection value.
  const handleSignal = (name: string, value: { setNamePath: string[]; isGrayedOut: boolean[] }) => {
    if (name === 'bar_select') {
      onBarSelect(value.setNamePath, value.isGrayedOut[0]);
    } else if (name === 'shift_bar_select') {
      const isGrayedOut = false;
      const selectOnlyEnabled = true;
      onBarSelect(value.setNamePath, isGrayedOut, selectOnlyEnabled);
    }
  };

  const signalListeners = { bar_select: handleSignal, shift_bar_select: handleSignal };
  const getTooltipText = useCallback((item: { datum: SetSizeBar }) => ({
    [`${captializedObsType} Set`]: item.datum.name,
    [`${captializedObsType} Set Size`]: item.datum.size,
  }
  ), [captializedObsType]);

  return (
    <VegaPlot
      data={data}
      spec={spec}
      signalListeners={signalListeners}
      getTooltipText={getTooltipText}
    />
  );
}
