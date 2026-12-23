import React, { useState } from 'react';
import type { ChangeEvent } from 'react';
import { useId } from 'react-aria';
import { TableCell, TableRow, TextField, Slider } from '@vitessce/styles';
import { usePlotOptionsStyles, OptionsContainer, OptionSelect } from '@vitessce/vit-s';
import { GLSL_COLORMAPS } from '@vitessce/gl';
import { capitalize } from '@vitessce/utils';
import type { CoordinationValueOf } from '@vitessce/schemas';

type ValueTransform = CoordinationValueOf<'featureValueTransform'>;
type AggregationStrategy = CoordinationValueOf<'featureAggregationStrategy'>;
type OutlierMode = CoordinationValueOf<'featureValueOutlierMode'>;

type CellSetExpressionPlotOptionsProps = {
  featureValueTransform: ValueTransform;
  setFeatureValueTransform: (transform: ValueTransform) => void;
  featureValueTransformCoefficient: number;
  setFeatureValueTransformCoefficient: (coefficient: number) => void;
  transformOptions: readonly { name: string; value: ValueTransform }[];
  featureValuePositivityThreshold?: number;
  setFeatureValuePositivityThreshold?: (threshold: number) => void;
  featureValueColormap?: string | null;
  setFeatureValueColormap?: (colormap: string | null) => void;
  featureAggregationStrategy?: AggregationStrategy;
  setFeatureAggregationStrategy?: (strategy: AggregationStrategy) => void;
  featureValueOutlierMode?: OutlierMode;
  setFeatureValueOutlierMode?: (mode: OutlierMode) => void;
};

const FEATURE_AGGREGATION_STRATEGIES = ['first', 'last', 'sum', 'mean'];

const FEATURE_VALUE_OUTLIER_MODES: { value: NonNullable<OutlierMode>; name: string }[] = [
  { value: 'keepWithinTukeyInnerFences', name: 'Keep within inner Tukey fences' },
  { value: 'keepWithinChauvenetFences', name: 'Keep within Chauvenet fences' },
  { value: 'keepAll', name: 'Keep all values' },
];

export default function CellSetExpressionPlotOptions(
  props: CellSetExpressionPlotOptionsProps,
) {
  const {
    featureValueTransform,
    setFeatureValueTransform,
    featureValueTransformCoefficient,
    setFeatureValueTransformCoefficient,
    transformOptions,
    featureValuePositivityThreshold,
    setFeatureValuePositivityThreshold,
    featureValueColormap,
    setFeatureValueColormap,
    featureAggregationStrategy,
    setFeatureAggregationStrategy,
    featureValueOutlierMode,
    setFeatureValueOutlierMode,
  } = props;

  const cellSetExpressionPlotOptionsId = useId();

  // The text of the coefficient input while it is being edited,
  // which can be empty or not yet a number.
  const [coefficientText, setCoefficientText] = useState<string | null>(null);

  const { classes } = usePlotOptionsStyles();

  function handleFeatureValueColormapChange(event: ChangeEvent<HTMLSelectElement>) {
    setFeatureValueColormap?.(event.target.value);
  }

  function handleTransformChange(event: ChangeEvent<HTMLSelectElement>) {
    const { value } = event.target;
    const option = transformOptions.find(opt => (opt.value ?? '') === value);
    if (option) {
      setFeatureValueTransform(option.value);
    }
  }

  function handleFeatureAggregationStrategyChange(event: ChangeEvent<HTMLSelectElement>) {
    setFeatureAggregationStrategy?.(event.target.value);
  }

  function handleFeatureValueOutlierModeChange(event: ChangeEvent<HTMLSelectElement>) {
    const mode = FEATURE_VALUE_OUTLIER_MODES.find(opt => opt.value === event.target.value);
    if (mode) {
      setFeatureValueOutlierMode?.(mode.value);
    }
  }

  function handlePositivityThresholdChange(event: Event, value: number | number[]) {
    if (typeof value === 'number') {
      setFeatureValuePositivityThreshold?.(value);
    }
  }

  const handleTransformCoefficientChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setCoefficientText(value);
    const newCoefficient = Number(value);
    if (value && !Number.isNaN(newCoefficient) && newCoefficient >= 0) {
      setFeatureValueTransformCoefficient(newCoefficient);
    }
  };

  return (
    <OptionsContainer>
      {setFeatureValueColormap ? (
        <TableRow>
          <TableCell className={classes.labelCell} variant="head" scope="row">
            <label htmlFor={`cellset-expression-feature-value-colormap-${cellSetExpressionPlotOptionsId}`}>
              Feature Value Colormap
            </label>
          </TableCell>
          <TableCell className={classes.inputCell} variant="body">
            <OptionSelect
              className={classes.select}
              value={featureValueColormap}
              onChange={handleFeatureValueColormapChange}
              inputProps={{
                'aria-label': 'Select feature value colormap',
                id: `cellset-expression-feature-value-colormap-${cellSetExpressionPlotOptionsId}`,
              }}
            >
              {GLSL_COLORMAPS.map(cmap => (
                <option key={cmap} value={cmap}>{cmap}</option>
              ))}
            </OptionSelect>
          </TableCell>
        </TableRow>
      ) : null}
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`cellset-expression-transform-select-${cellSetExpressionPlotOptionsId}`}
          >
            Transform
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={featureValueTransform === null ? '' : featureValueTransform}
            onChange={handleTransformChange}
            inputProps={{
              id: `cellset-expression-transform-select-${cellSetExpressionPlotOptionsId}`,
            }}
          >
            {transformOptions.map(opt => (
              <option key={opt.name} value={opt.value === null ? '' : opt.value}>
                {opt.name}
              </option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`cellset-expression-transform-coeff-${cellSetExpressionPlotOptionsId}`}
          >
            Transform Coefficient
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <TextField
            label="Transform Coefficient"
            type="number"
            onChange={handleTransformCoefficientChange}
            onBlur={() => setCoefficientText(null)}
            value={coefficientText ?? String(featureValueTransformCoefficient)}
            slotProps={{ inputLabel: { shrink: true } }}
            id={`cellset-expression-transform-coeff-${cellSetExpressionPlotOptionsId}`}
          />
        </TableCell>
      </TableRow>
      {setFeatureAggregationStrategy ? (
        <TableRow>
          <TableCell className={classes.labelCell} variant="head" scope="row">
            <label
              htmlFor={`feature-aggregation-strategy-${cellSetExpressionPlotOptionsId}`}
            >
              Feature Aggregation Strategy
            </label>
          </TableCell>
          <TableCell className={classes.inputCell} variant="body">
            <OptionSelect
              className={classes.select}
              value={featureAggregationStrategy ?? 'first'}
              onChange={handleFeatureAggregationStrategyChange}
              inputProps={{
                id: `feature-aggregation-strategy-${cellSetExpressionPlotOptionsId}`,
              }}
            >
              {FEATURE_AGGREGATION_STRATEGIES.map(opt => (
                <option key={opt} value={opt}>
                  {capitalize(opt)}
                </option>
              ))}
            </OptionSelect>
          </TableCell>
        </TableRow>
      ) : null}
      {setFeatureValueOutlierMode ? (
        <TableRow>
          <TableCell className={classes.labelCell} variant="head" scope="row">
            <label
              htmlFor={`feature-value-outlier-mode-${cellSetExpressionPlotOptionsId}`}
            >
              Outlier Handling
            </label>
          </TableCell>
          <TableCell className={classes.inputCell} variant="body">
            <OptionSelect
              className={classes.select}
              value={featureValueOutlierMode ?? 'keepWithinChauvenetFences'}
              onChange={handleFeatureValueOutlierModeChange}
              inputProps={{
                id: `feature-value-outlier-mode-${cellSetExpressionPlotOptionsId}`,
              }}
            >
              {FEATURE_VALUE_OUTLIER_MODES.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.name}
                </option>
              ))}
            </OptionSelect>
          </TableCell>
        </TableRow>
      ) : null}
      {setFeatureValuePositivityThreshold ? (
        <TableRow key="transform-coefficient-option-row">
          <TableCell className={classes.labelCell}>
            Positivity Threshold
          </TableCell>
          <TableCell className={classes.inputCell}>
            <Slider
              slotProps={{
                root: { className: classes.slider },
                valueLabel: { className: classes.sliderValueLabel },
              }}
              value={featureValuePositivityThreshold}
              onChange={handlePositivityThresholdChange}
              aria-labelledby="pos-threshold-slider"
              valueLabelDisplay="auto"
              step={1.0}
              min={0.0}
              max={100.0}
            />
          </TableCell>
        </TableRow>
      ) : null}
    </OptionsContainer>
  );
}
