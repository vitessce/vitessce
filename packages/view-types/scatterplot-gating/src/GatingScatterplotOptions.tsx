import React, { useState } from 'react';
import type { ChangeEvent } from 'react';
import { useId } from 'react-aria';
import { TableCell, TableRow, TextField } from '@vitessce/styles';
import { usePlotOptionsStyles, OptionSelect } from '@vitessce/vit-s';
import { capitalize } from '@vitessce/utils';
import type { CoordinationValueOf } from '@vitessce/schemas';

type ValueTransform = CoordinationValueOf<'featureValueTransform'>;

type GatingScatterplotOptionsProps = {
  featureType: string;
  gatingFeatureSelectionX: string | null;
  setGatingFeatureSelectionX: (featureId: string | null) => void;
  gatingFeatureSelectionY: string | null;
  setGatingFeatureSelectionY: (featureId: string | null) => void;
  gatingFeatureValueTransform: ValueTransform;
  setGatingFeatureValueTransform: (transform: ValueTransform) => void;
  gatingFeatureValueTransformCoefficient: number;
  setGatingFeatureValueTransformCoefficient: (coefficient: number) => void;
  geneSelectOptions: string[];
  transformOptions: readonly { name: string; value: ValueTransform }[];
};

export default function GatingScatterplotOptions(props: GatingScatterplotOptionsProps) {
  const {
    featureType,
    gatingFeatureSelectionX,
    setGatingFeatureSelectionX,
    gatingFeatureSelectionY,
    setGatingFeatureSelectionY,
    gatingFeatureValueTransform,
    setGatingFeatureValueTransform,
    gatingFeatureValueTransformCoefficient,
    setGatingFeatureValueTransformCoefficient,
    geneSelectOptions,
    transformOptions,
  } = props;

  const gatingScatterplotOptionsId = useId();
  const gatingScatterplotGeneXId = useId();
  const gatingScatterplotGeneYId = useId();

  // The text of the coefficient input while it is being edited,
  // which can be empty or not yet a number.
  const [coefficientText, setCoefficientText] = useState<string | null>(null);

  const { classes } = usePlotOptionsStyles();

  // Handlers for custom option field changes.
  const handleSelectionX = (event: ChangeEvent<HTMLSelectElement>) => {
    setGatingFeatureSelectionX(event.target.value === '' ? null : event.target.value);
  };

  const handleSelectionY = (event: ChangeEvent<HTMLSelectElement>) => {
    setGatingFeatureSelectionY(event.target.value === '' ? null : event.target.value);
  };

  const handleTransformChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target;
    const option = transformOptions.find(opt => (opt.value ?? '') === value);
    if (option) {
      setGatingFeatureValueTransform(option.value);
    }
  };

  // The coefficient is only set once the input is a valid number.
  const handleTransformCoefficientChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setCoefficientText(value);
    const newCoefficient = Number(value);
    if (value && !Number.isNaN(newCoefficient) && newCoefficient >= 0) {
      setGatingFeatureValueTransformCoefficient(newCoefficient);
    }
  };

  return (
    <>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`scatterplot-gating-gene-select-${gatingScatterplotGeneXId}`}
          >
            {capitalize(featureType)} along X
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={gatingFeatureSelectionX ?? ''}
            onChange={handleSelectionX}
            inputProps={{
              id: `scatterplot-gating-gene-select-${gatingScatterplotGeneXId}`,
            }}
          >
            <option value="">
              None
            </option>
            {geneSelectOptions.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`scatterplot-gating-gene-select-${gatingScatterplotGeneYId}`}
          >
            {capitalize(featureType)} along Y
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={gatingFeatureSelectionY ?? ''}
            onChange={handleSelectionY}
            inputProps={{
              id: `scatterplot-gating-gene-select-${gatingScatterplotGeneYId}`,
            }}
          >
            <option value="">
              None
            </option>
            {geneSelectOptions.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </OptionSelect>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell className={classes.labelCell} variant="head" scope="row">
          <label
            htmlFor={`scatterplot-gating-transform-select-${gatingScatterplotOptionsId}`}
          >
            Transform
          </label>
        </TableCell>
        <TableCell className={classes.inputCell} variant="body">
          <OptionSelect
            className={classes.select}
            value={gatingFeatureValueTransform === null ? '' : gatingFeatureValueTransform}
            onChange={handleTransformChange}
            inputProps={{
              id: `scatterplot-gating-transform-select-${gatingScatterplotOptionsId}`,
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
            htmlFor={`scatterplot-gating-transform-coefficient-${gatingScatterplotOptionsId}`}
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
            value={coefficientText ?? String(gatingFeatureValueTransformCoefficient)}
            slotProps={{ inputLabel: { shrink: true } }}
            id={`scatterplot-gating-transform-coefficient-${gatingScatterplotOptionsId}`}
          />
        </TableCell>
      </TableRow>
    </>
  );
}
