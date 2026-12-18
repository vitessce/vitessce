import React from 'react';
import {
  Grid,
  Typography,
  Slider,
} from '@vitessce/styles';
import { abbreviateNumber } from '@vitessce/spatial-utils';
import type { AbstractImageWrapper } from '@vitessce/types';
import type { Setter } from './coordination-parameters.js';

function DimensionSlider(props: {
  boundingSlice: [number, number];
  sliceValue: number[] | null;
  setSliceValue: (value: number[]) => void;
  label: string;
}) {
  const {
    boundingSlice,
    sliceValue,
    setSliceValue,
    label,
  } = props;

  const [min, max] = boundingSlice;
  const val = sliceValue || boundingSlice;

  return (
    <Grid
      container
      direction="row"
      key={label}
      sx={{
        justifyContent: 'flex-start',
        alignItems: 'center',
      }}
    >
      <Grid size={1}>
        <Typography
          style={{ marginBottom: 0 }}
        >
          {label}:
        </Typography>
      </Grid>
      <Grid size={11}>
        <Slider
          value={val}
          onChange={(e, v) => setSliceValue(v)}
          valueLabelDisplay="auto"
          valueLabelFormat={v => abbreviateNumber(v)}
          getAriaLabel={index => `${label}-axis clipping plane slider ${index === 0 ? 'min' : 'max'}`}
          min={min}
          max={max}
          step={0.005}
          orientation="horizontal"
        />
      </Grid>
    </Grid>
  );
}

export default function ClippingSliders(props: {
  image: Pick<AbstractImageWrapper, 'getBoundingCube'>;
  spatialSliceX: number[] | null;
  spatialSliceY: number[] | null;
  spatialSliceZ: number[] | null;
  setSpatialSliceX: Setter<'spatialSliceX'>;
  setSpatialSliceY: Setter<'spatialSliceY'>;
  setSpatialSliceZ: Setter<'spatialSliceZ'>;
}) {
  const {
    image,
    spatialSliceX,
    spatialSliceY,
    spatialSliceZ,
    setSpatialSliceX,
    setSpatialSliceY,
    setSpatialSliceZ,
  } = props;

  const [xSliceInit, ySliceInit, zSliceInit] = image.getBoundingCube();

  return (
    <>
      <DimensionSlider
        label="X"
        boundingSlice={xSliceInit}
        sliceValue={spatialSliceX}
        setSliceValue={setSpatialSliceX}
      />
      <DimensionSlider
        label="Y"
        boundingSlice={ySliceInit}
        sliceValue={spatialSliceY}
        setSliceValue={setSpatialSliceY}
      />
      <DimensionSlider
        label="Z"
        boundingSlice={zSliceInit}
        sliceValue={spatialSliceZ}
        setSliceValue={setSpatialSliceZ}
      />
    </>
  );
}
