import React from 'react';
import { Grid } from '@vitessce/styles';
import { BiomarkerSelectAltGeneAutocomplete } from './BiomarkerSelectAltGeneAutocomplete.js';
import { BiomarkerSelectAltSampleGroups } from './BiomarkerSelectAltSampleGroups.js';
import { BiomarkerSelectAltDatasetSelect } from './BiomarkerSelectAltDatasetSelect.js';
import { useStyles } from './styles.js';


export function BiomarkerSelectAlt(props) {
  const {
    setFeatureSelection,
    setSampleSetFilter,
    setSampleSetSelection,
    sampleSetSelection,

    biomarkerSelection,
    setBiomarkerSelection,
    resolvedBiomarker,

    autocompleteNode,
    getEdges,

    stratifications,
    omittedSampleSets,

    datasetOptions,
    dataset,
    setDataset,
  } = props;
  const { classes } = useStyles();
  const hasMultipleDatasets = Array.isArray(datasetOptions) && datasetOptions.length > 1;

  return (
    <Grid container sx={{ border: '0px solid red' }}>
      <Grid container size={12} className={classes.header}>
        <Grid
          container
          size={4}
          sx={{
            justifyContent: 'flex-end',
          }}
        >
          <BiomarkerSelectAltGeneAutocomplete
            setFeatureSelection={setFeatureSelection}
            autocompleteNode={autocompleteNode}
            getEdges={getEdges}

            biomarkerSelection={biomarkerSelection}
            setBiomarkerSelection={setBiomarkerSelection}
            resolvedBiomarker={resolvedBiomarker}
          />
        </Grid>
        {hasMultipleDatasets ? (
          <Grid
            container
            size={4}
            sx={{
              justifyContent: 'flex-start',
              flexDirection: 'column',
              minWidth: 0,
              paddingLeft: '8px',
              paddingRight: '8px',
            }}
          >
            <BiomarkerSelectAltDatasetSelect
              datasetOptions={datasetOptions}
              dataset={dataset}
              setDataset={setDataset}
            />
          </Grid>
        ) : null}
        <Grid
          container
          size={hasMultipleDatasets ? 4 : 5}
          sx={{
            justifyContent: 'flex-start',
            flexDirection: 'column',
          }}
        >
          <BiomarkerSelectAltSampleGroups
            setSampleSetFilter={setSampleSetFilter}
            setSampleSetSelection={setSampleSetSelection}
            sampleSetSelection={sampleSetSelection}

            stratifications={stratifications}
            omittedSampleSets={omittedSampleSets}
          />
        </Grid>
      </Grid>
    </Grid>
  );
}
