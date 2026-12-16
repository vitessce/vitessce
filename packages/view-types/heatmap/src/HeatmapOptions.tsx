import React, { useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { useId } from 'react-aria';
import { debounce } from 'lodash-es';
import { Checkbox, Slider, TableCell, TableRow } from '@vitessce/styles';
import { usePlotOptionsStyles, OptionsContainer, OptionSelect } from '@vitessce/vit-s';
import { GLSL_COLORMAPS } from '@vitessce/gl';

const FEATURE_SORT_ORDER_OPTIONS = [
  { value: 'original', label: 'Original' },
  { value: 'alphabetical', label: 'Alphabetical' },
  { value: 'expression', label: 'Total expression (highest first)' },
] as const;

const OBS_SET_SORT_ORDER_OPTIONS = [
  { value: 'original', label: 'Original' },
  { value: 'alphabetical', label: 'Alphabetical' },
  { value: 'size', label: 'Size (largest first)' },
] as const;

export type FeatureSortOrder = typeof FEATURE_SORT_ORDER_OPTIONS[number]['value'];
export type FeatureSortKey = 'featureLabels' | 'featureIndex';
export type ObsSetSortOrder = typeof OBS_SET_SORT_ORDER_OPTIONS[number]['value'];

type HeatmapOptionsProps = {
  geneExpressionColormap: string | null;
  setGeneExpressionColormap: (colormap: string) => void;
  geneExpressionColormapRange: number[];
  setGeneExpressionColormapRange: (range: number[]) => void;
  tooltipsVisible: boolean;
  setTooltipsVisible: (isVisible: boolean) => void;
  featureSortOrder: FeatureSortOrder;
  setFeatureSortOrder: (sortOrder: FeatureSortOrder) => void;
  featureSortKey: FeatureSortKey;
  setFeatureSortKey: (sortKey: FeatureSortKey) => void;
  obsSetSortOrder: ObsSetSortOrder;
  setObsSetSortOrder: (sortOrder: ObsSetSortOrder) => void;
  hasFeatureLabels: boolean;
  primaryColumnName: string;
};

export default function HeatmapOptions(props: HeatmapOptionsProps) {
  const {
    geneExpressionColormap,
    setGeneExpressionColormap,
    geneExpressionColormapRange,
    setGeneExpressionColormapRange,
    tooltipsVisible,
    setTooltipsVisible,
    featureSortOrder,
    setFeatureSortOrder,
    featureSortKey,
    setFeatureSortKey,
    obsSetSortOrder,
    setObsSetSortOrder,
    hasFeatureLabels,
    primaryColumnName,
  } = props;

  const { classes } = usePlotOptionsStyles();
  const heatmapOptionsId = useId();

  function handleGeneExpressionColormapChange(event: ChangeEvent<HTMLSelectElement>) {
    setGeneExpressionColormap(event.target.value);
  }

  function handleTooltipsVisibilityChange(event: ChangeEvent<HTMLInputElement>) {
    setTooltipsVisible(event.target.checked);
  }

  function handleFeatureSortOrderChange(event: ChangeEvent<HTMLSelectElement>) {
    const option = FEATURE_SORT_ORDER_OPTIONS.find(o => o.value === event.target.value);
    if (option) {
      setFeatureSortOrder(option.value);
    }
  }

  function handleFeatureSortKeyChange(event: ChangeEvent<HTMLSelectElement>) {
    const { value } = event.target;
    if (value === 'featureLabels' || value === 'featureIndex') {
      setFeatureSortKey(value);
    }
  }

  function handleObsSetSortOrderChange(event: ChangeEvent<HTMLSelectElement>) {
    const option = OBS_SET_SORT_ORDER_OPTIONS.find(o => o.value === event.target.value);
    if (option) {
      setObsSetSortOrder(option.value);
    }
  }

  function handleColormapRangeChange(event: Event, value: number | number[]) {
    if (Array.isArray(value)) {
      setGeneExpressionColormapRange(value);
    }
  }
  const handleColormapRangeChangeDebounced = useCallback(
    debounce(handleColormapRangeChange, 5, { trailing: true }),
    [handleColormapRangeChange],
  );

  return (
    <OptionsContainer>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label htmlFor={`heatmap-gene-expression-colormap-${heatmapOptionsId}`}>Gene Expression Colormap</label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={geneExpressionColormap ?? ''}
            onChange={handleGeneExpressionColormapChange}
            inputProps={{
              'aria-label': 'Select gene expression colormap',
              id: `heatmap-gene-expression-colormap-${heatmapOptionsId}`,
            }}
          >
            {GLSL_COLORMAPS.map(cmap => (
              <option key={cmap} value={cmap}>{cmap}</option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`heatmap-gene-expression-colormap-tooltip-visibility-${heatmapOptionsId}`}
          >
            Tooltips Visible
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Checkbox
            className={classes.checkbox}
            /**
             * We have to use "checked" here, not "value".
             * The checkbox state is not persisting with value.
             * For reference, https://v4.mui.com/api/checkbox/
             */
            checked={tooltipsVisible}
            onChange={handleTooltipsVisibilityChange}
            name="heatmap-gene-expression-colormap-tooltip-visibility"
            color="default"
            slotProps={{ input: {
              'aria-label': 'Show or hide tooltips',
              id: `heatmap-gene-expression-colormap-tooltip-visibility-${heatmapOptionsId}`,
            } }}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`heatmap-gene-expression-colormap-range-${heatmapOptionsId}`}
          >
            Gene Expression Colormap Range
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={geneExpressionColormapRange}
            onChange={handleColormapRangeChangeDebounced}
            getAriaLabel={index => (index === 0 ? 'Low value colormap range slider' : 'High value colormap range slider')}
            id={`heatmap-gene-expression-colormap-range-${heatmapOptionsId}`}
            valueLabelDisplay="auto"
            step={0.005}
            min={0.0}
            max={1.0}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label htmlFor={`heatmap-feature-sort-order-${heatmapOptionsId}`}>Feature Sort Ordering</label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={featureSortOrder}
            onChange={handleFeatureSortOrderChange}
            inputProps={{
              id: `heatmap-feature-sort-order-${heatmapOptionsId}`,
            }}
          >
            {FEATURE_SORT_ORDER_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
      {hasFeatureLabels ? (
        <TableRow>
          <TableCell className={classes.labelCell} variant="head" scope="row">
            <label htmlFor={`heatmap-feature-sort-key-${heatmapOptionsId}`}>Feature Sort Key</label>
          </TableCell>
          <TableCell className={classes.inputCell} variant="body">
            <OptionSelect
              className={classes.select}
              disabled={featureSortOrder !== 'alphabetical'}
              value={featureSortKey}
              onChange={handleFeatureSortKeyChange}
              inputProps={{
                'aria-label': 'Select the feature sort key',
                id: `heatmap-feature-sort-key-${heatmapOptionsId}`,
              }}
            >
              <option value="featureLabels">{primaryColumnName}</option>
              <option value="featureIndex">Alternate ID</option>
            </OptionSelect>
          </TableCell>
        </TableRow>
      ) : null}
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label htmlFor={`heatmap-obs-set-sort-order-${heatmapOptionsId}`}>Obs Set Sort Ordering</label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={obsSetSortOrder}
            onChange={handleObsSetSortOrderChange}
            inputProps={{
              id: `heatmap-obs-set-sort-order-${heatmapOptionsId}`,
            }}
          >
            {OBS_SET_SORT_ORDER_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
    </OptionsContainer>
  );
}
