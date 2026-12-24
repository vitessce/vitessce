import React from 'react';
import type { ReactNode } from 'react';
import { useId } from 'react-aria';
import { TableCell, TableRow, Slider } from '@vitessce/styles';
import {
  usePlotOptionsStyles, OptionsContainer,
} from '@vitessce/vit-s';

type VolcanoPlotOptionsProps = {
  children?: ReactNode;
  featurePointSignificanceThreshold: number | null;
  featurePointFoldChangeThreshold: number | null;
  featureLabelSignificanceThreshold: number | null;
  featureLabelFoldChangeThreshold: number | null;
  setFeaturePointSignificanceThreshold: (threshold: number | null) => void;
  setFeaturePointFoldChangeThreshold: (threshold: number | null) => void;
  setFeatureLabelSignificanceThreshold: (threshold: number | null) => void;
  setFeatureLabelFoldChangeThreshold: (threshold: number | null) => void;
};

export default function VolcanoPlotOptions(props: VolcanoPlotOptionsProps) {
  const {
    children,

    featurePointSignificanceThreshold,
    featurePointFoldChangeThreshold,
    featureLabelSignificanceThreshold,
    featureLabelFoldChangeThreshold,

    setFeaturePointSignificanceThreshold,
    setFeaturePointFoldChangeThreshold,
    setFeatureLabelSignificanceThreshold,
    setFeatureLabelFoldChangeThreshold,
  } = props;

  const volcanoOptionsId = useId();
  const { classes } = usePlotOptionsStyles();

  function handlePointSignificanceChange(event: Event, value: number | number[]) {
    if (typeof value !== 'number') return;
    setFeaturePointSignificanceThreshold(10 ** -value);
  }

  function handlePointFoldChangeChange(event: Event, value: number | number[]) {
    if (typeof value !== 'number') return;
    setFeaturePointFoldChangeThreshold(value);
  }

  function handleLabelSignificanceChange(event: Event, value: number | number[]) {
    if (typeof value !== 'number') return;
    setFeatureLabelSignificanceThreshold(10 ** -value);
  }

  function handleLabelFoldChangeChange(event: Event, value: number | number[]) {
    if (typeof value !== 'number') return;
    setFeatureLabelFoldChangeThreshold(value);
  }

  return (
    <OptionsContainer>
      {children}
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`volcano-label-significance-${volcanoOptionsId}`}
          >
            Label Significance Threshold
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={-Math.log10(featureLabelSignificanceThreshold ?? 0)}
            onChange={handleLabelSignificanceChange}
            aria-label="Volcano plot label significance threshold slider"
            id={`volcano-label-significance-${volcanoOptionsId}`}
            valueLabelDisplay="auto"
            step={1}
            min={0}
            max={50}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`volcano-label-fc-${volcanoOptionsId}`}
          >
            Label Fold-Change Threshold
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={featureLabelFoldChangeThreshold ?? 0}
            onChange={handleLabelFoldChangeChange}
            aria-label="Volcano plot label fold-change threshold slider"
            id={`volcano-label-fc-${volcanoOptionsId}`}
            valueLabelDisplay="auto"
            step={0.5}
            min={0}
            max={10}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`volcano-point-significance-${volcanoOptionsId}`}
          >
            Point Significance Threshold
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={-Math.log10(featurePointSignificanceThreshold ?? 0)}
            onChange={handlePointSignificanceChange}
            aria-label="Volcano plot point significance threshold slider"
            id={`volcano-point-significance-${volcanoOptionsId}`}
            valueLabelDisplay="auto"
            step={1}
            min={0}
            max={100}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`volcano-point-fc-${volcanoOptionsId}`}
          >
            Point Fold-Change Threshold
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={featurePointFoldChangeThreshold ?? 0}
            onChange={handlePointFoldChangeChange}
            aria-label="Volcano plot point fold-change threshold slider"
            id={`volcano-point-fc-${volcanoOptionsId}`}
            valueLabelDisplay="auto"
            step={0.5}
            min={0}
            max={50}
          />
        </TableCell>
      </TableRow>
    </OptionsContainer>
  );
}
