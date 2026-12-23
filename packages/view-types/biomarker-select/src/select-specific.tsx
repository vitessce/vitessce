import React, { useMemo } from 'react';
import type { ComponentProps } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Grid, FormHelperText, Typography, NativeSelect, FormControl, DataGrid } from '@vitessce/styles';
import { useStyles } from './styles.js';
import type { BiomarkerStepProps } from './utils.js';

type RowSelectionModel = NonNullable<ComponentProps<typeof DataGrid>['rowSelectionModel']>;

const columns = [
  {
    field: 'targetLabel',
    headerName: 'Gene symbol',
    width: 200,
    editable: false,
  },
  {
    field: 'sourceRelationship',
    headerName: 'Relationship to modality-agnostic selections',
    width: 400,
    editable: false,
  },
];

const initialState = {
  pagination: {
    paginationModel: {
      pageSize: 10,
    },
  },
};
const pageSizeOptions = [10];

export function SelectSpecific(props: BiomarkerStepProps) {
  const {
    currentModalityAgnosticSelection,
    currentModalitySpecificSelection,
    setCurrentModalitySpecificSelection,
    getEdges,
  } = props;
  const { classes } = useStyles();

  const queries = useQueries({
    queries: currentModalityAgnosticSelection?.map(item => ({
      queryKey: [item.nodeType, item.kgId],
      queryFn: async () => {
        const matchingGenes = await getEdges(item, 'gene');
        return matchingGenes.map(d => ({ target: d, source: item }));
      },
    })) || [],
  });

  const anyLoading = queries.some(q => q.isFetching);
  const anyError = queries.some(q => q.isError);
  // eslint-disable-next-line no-unused-vars
  const errors = anyError ? queries.filter(q => q.isError).map(q => q.error) : [];
  // eslint-disable-next-line no-nested-ternary
  const dataStatus = anyLoading ? 'loading' : (anyError ? 'error' : 'success');

  const data = queries.flatMap(q => q.data ?? []);

  const rows = useMemo(() => data.map(d => ({
    id: d.target.kgId,
    targetLabel: d.target.label,
    sourceRelationship: (d.source.nodeType === 'gene'
      ? 'Directly-selected gene'
      : `Member of ${d.source.label} ${d.source.nodeType}`
    ),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [currentModalityAgnosticSelection, dataStatus]);

  // Derive the set of selected row ids from the
  // currentModalitySpecificSelection.
  const rowSelectionModel = useMemo<RowSelectionModel>(
    () => ({
      ids: new Set(currentModalitySpecificSelection?.map(d => d.kgId) || []),
      type: 'include',
    }),
    [rows, currentModalitySpecificSelection],
  );

  function handleSelection(newRowSelectionModel: RowSelectionModel) {
    const newSelection = Array.from(newRowSelectionModel.ids).flatMap((kgId) => {
      const target = data.find(d => d.target.kgId === kgId)?.target;
      return target ? [target] : [];
    });
    // console.log('New specific selection:', newSelection);
    setCurrentModalitySpecificSelection(newSelection);
  }

  return (
    <>
      <Grid size={6}>
        <Typography variant="h6">Select a feature type:</Typography>
      </Grid>
      <Grid container size={6}>
        <Grid>
          <FormControl fullWidth>
            <NativeSelect
              defaultValue="gene"
              classes={{ select: classes.selectInput }}
              inputProps={{
                name: 'age',
                id: 'uncontrolled-native',
              }}
            >
              <option value="gene">Gene (RNA-seq)</option>
            </NativeSelect>
            <FormHelperText>Feature type (experimental modality)</FormHelperText>
          </FormControl>
        </Grid>
      </Grid>
      <Grid container size={12} sx={{ height: '450px' }}>
        <DataGrid
          rows={rows}
          columns={columns}
          initialState={initialState}
          pageSizeOptions={pageSizeOptions}
          checkboxSelection
          onRowSelectionModelChange={handleSelection}
          rowSelectionModel={rowSelectionModel}
        />
      </Grid>
    </>
  );
}
