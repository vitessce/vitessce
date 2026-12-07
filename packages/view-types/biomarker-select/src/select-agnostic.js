import React from 'react';
import {
  Grid, Button, TextField, Typography, Add as AddIcon, Info as InfoIcon, Autocomplete,
  VirtualizedListbox,
} from '@vitessce/styles';
import { useStyles } from './styles.js';

function getItemLabel(option) {
  return `${option.label} (${option.nodeType})`;
}

export function SelectAgnostic(props) {
  const {
    autocompleteNode,
    currentModalityAgnosticSelection,
    setCurrentModalityAgnosticSelection,
  } = props;
  const { classes } = useStyles();

  const [selectedItem, setSelectedItem] = React.useState(null);

  const [potentialItems, setPotentialItems] = React.useState([]);

  const handleChange = async (event) => {
    const { value } = event.target;
    if (!value) {
      return;
    }
    const autocompleteResult = await autocompleteNode(value);
    setPotentialItems(autocompleteResult);
  };


  function confirmSelectedItem() {
    // eslint-disable-next-line max-len
    if (selectedItem && !currentModalityAgnosticSelection?.find(item => item.kgId === selectedItem?.kgId)) {
      setCurrentModalityAgnosticSelection([
        ...(currentModalityAgnosticSelection || []),
        selectedItem,
      ]);
    }
  }
  return (
    <>
      <Grid container size={12}>
        <Typography variant="h6">
          Search by gene, protein, pathway (by term name), or cell type:
        </Typography>
      </Grid>
      <Grid container size={12}>
        <Grid size={4}>
          <Autocomplete
            options={potentialItems}
            autoComplete
            includeInputInList
            onInputChange={handleChange}
            onChange={(event, item) => setSelectedItem(item)}
            classes={{ input: classes.searchInput }}
            renderInput={params => (
              <TextField label="Search" variant="outlined" onChange={handleChange} {...params} />
            )}
            getOptionLabel={option => option.label}
            renderOption={(props0, option) => [props0, option, getItemLabel]}
            slotProps={{
              listbox: {
                component: VirtualizedListbox,
              },
            }}
          />
        </Grid>
        <Grid
          size={8}
          style={{
            border: selectedItem ? '1px solid gray' : '1px solid transparent',
            borderRadius: '4px',
          }}
        >
          {selectedItem ? (
            <>
              <Grid container size={12}>
                <Grid size={9}>
                  <Typography variant="h4" title={selectedItem.term}>
                    {selectedItem.label}
                  </Typography>
                </Grid>
                <Grid size={3} sx={{ position: 'relative' }}>
                  <Button
                    className={classes.selectButton}
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={confirmSelectedItem}
                  >
                    Select
                  </Button>
                </Grid>
              </Grid>
              <Grid container size={12}>
                <InfoIcon />
                <Typography variant="h6">About this {selectedItem.nodeType}</Typography>
              </Grid>
              <Grid container size={12} key={selectedItem.term}>
                <iframe
                  title={`Embedded metadata page for ontology term ${selectedItem.term}`}
                  src={`https://identifiers.org/${selectedItem.term}`}
                  width="100%"
                  height="500"
                  style={{ border: 0 }}
                />
              </Grid>
            </>
          ) : null}
        </Grid>
      </Grid>
    </>
  );
}
