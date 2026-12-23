import React, { useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { useId } from 'react-aria';
import { debounce } from 'lodash-es';
import {
  Checkbox,
  TableCell,
  TableRow,
  Slider,
  makeStyles,
} from '@vitessce/styles';
import { capitalize } from '@vitessce/utils';
import {
  usePlotOptionsStyles, OptionsContainer, CellColorEncodingOption, OptionSelect,
} from '@vitessce/vit-s';
import { GLSL_COLORMAPS } from '@vitessce/gl';
import type { CoordinationValueOf } from '@vitessce/schemas';

type Setter<T> = (value: T) => void;

type ToggleFixedAxisButtonProps = {
  setSpatialAxisFixed: Setter<boolean>;
  spatialAxisFixed: boolean | null | undefined;
  use3d: boolean | undefined;
};

type SpatialOptionsProps = ToggleFixedAxisButtonProps & {
  observationsLabel: string;
  cellColorEncoding: CoordinationValueOf<'obsColorEncoding'>;
  setCellColorEncoding: Setter<CoordinationValueOf<'obsColorEncoding'>>;
  tooltipsVisible: boolean;
  setTooltipsVisible: Setter<boolean>;
  geneExpressionColormap: CoordinationValueOf<'featureValueColormap'>;
  setGeneExpressionColormap: Setter<string>;
  geneExpressionColormapRange: number[];
  setGeneExpressionColormapRange: Setter<number[]>;
  canShowExpressionOptions: boolean;
  canShowColorEncodingOption: boolean;
  canShow3DOptions: boolean;
  featureAggregationStrategy?: CoordinationValueOf<'featureAggregationStrategy'>;
  setFeatureAggregationStrategy?: Setter<string>;
};

const useToggleStyles = makeStyles()(() => ({
  cameraLabel: {
    padding: '0px 0px 0px 16px',
  },
  toggleBox: {
    padding: '0px',
  },
}));
const FEATURE_AGGREGATION_STRATEGIES = ['first', 'last', 'sum', 'mean'];

const ToggleFixedAxisButton = ({
  setSpatialAxisFixed,
  spatialAxisFixed,
  use3d,
}: ToggleFixedAxisButtonProps) => {
  const toggleAxisId = useId();
  const { classes } = useToggleStyles();
  return (
    <TableRow>
      <TableCell className={classes.cameraLabel} variant="head" scope="row">
        <label
          htmlFor={`spatial-camera-axis-${toggleAxisId}`}
        >
          Fix Camera Axis
        </label>
      </TableCell>
      <TableCell className={classes.toggleBox} variant="body">
        <Checkbox
          onClick={() => setSpatialAxisFixed(!spatialAxisFixed)}
          disabled={!use3d}
          checked={Boolean(spatialAxisFixed)}
          slotProps={{ input: {
            'aria-label': 'Fix or not fix spatial camera axis',
            id: `spatial-camera-axis-${toggleAxisId}`,
          } }}
        />
      </TableCell>
    </TableRow>
  );
};

export default function SpatialOptions(props: SpatialOptionsProps) {
  const {
    observationsLabel,
    cellColorEncoding,
    setCellColorEncoding,
    setSpatialAxisFixed,
    spatialAxisFixed,
    use3d,
    tooltipsVisible,
    setTooltipsVisible,
    geneExpressionColormap,
    setGeneExpressionColormap,
    geneExpressionColormapRange,
    setGeneExpressionColormapRange,
    canShowExpressionOptions,
    canShowColorEncodingOption,
    canShow3DOptions,
    featureAggregationStrategy,
    setFeatureAggregationStrategy,
  } = props;

  const spatialOptionsId = useId();

  function handleGeneExpressionColormapChange(event: ChangeEvent<HTMLSelectElement>) {
    setGeneExpressionColormap(event.target.value);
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

  function handleTooltipsVisibilityChange(event: ChangeEvent<HTMLInputElement>) {
    setTooltipsVisible(event.target.checked);
  }

  const { classes } = usePlotOptionsStyles();

  return (
    <OptionsContainer>
      {canShowColorEncodingOption ? (
        <CellColorEncodingOption
          observationsLabel={observationsLabel}
          cellColorEncoding={cellColorEncoding}
          setCellColorEncoding={setCellColorEncoding}
        />
      ) : null}
      {canShow3DOptions ? (
        <ToggleFixedAxisButton
          setSpatialAxisFixed={setSpatialAxisFixed}
          spatialAxisFixed={spatialAxisFixed}
          use3d={use3d}
        />
      ) : null}
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`gene-expression-colormap-option-tooltip-visibility-${spatialOptionsId}`}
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
            name="gene-expression-colormap-option-tooltip-visibility"
            color="default"
            slotProps={{ input: {
              'aria-label': 'Enable or disable tooltips',
              id: `gene-expression-colormap-option-tooltip-visibility-${spatialOptionsId}`,
            } }}
          />
        </TableCell>
      </TableRow>
      {canShowExpressionOptions ? (
        <>
          <TableRow>
            <TableCell className={classes.labelCell} variant="head" scope="row">
              <label
                htmlFor={`gene-expression-colormap-select-${spatialOptionsId}`}
              >
                Gene Expression Colormap
              </label>
            </TableCell>
            <TableCell className={classes.inputCell} variant="body">
              <OptionSelect
                key="gene-expression-colormap-select"
                className={classes.select}
                value={geneExpressionColormap}
                onChange={handleGeneExpressionColormapChange}
                inputProps={{
                  id: `gene-expression-colormap-select-${spatialOptionsId}`,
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
                htmlFor={`gene-expression-colormap-range-${spatialOptionsId}`}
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
                getAriaLabel={(index) => {
                  const labelPrefix = index === 0 ? 'Low value slider' : 'High value slider';
                  return `${labelPrefix} for spatial gene expression colormap range`;
                }}
                id={`gene-expression-colormap-range-${spatialOptionsId}`}
                valueLabelDisplay="auto"
                step={0.005}
                min={0.0}
                max={1.0}
              />
            </TableCell>
          </TableRow>
          {setFeatureAggregationStrategy ? (
            <TableRow>
              <TableCell className={classes.labelCell} variant="head" scope="row">
                <label htmlFor={`feature-aggregation-strategy-${spatialOptionsId}`}>
                  Feature Aggregation Strategy
                </label>
              </TableCell>
              <TableCell className={classes.inputCell} variant="body">
                <OptionSelect
                  className={classes.select}
                  value={featureAggregationStrategy ?? 'first'}
                  onChange={e => setFeatureAggregationStrategy(e.target.value)}
                  inputProps={{ id: `feature-aggregation-strategy-${spatialOptionsId}` }}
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
        </>
      ) : null}
    </OptionsContainer>
  );
}
