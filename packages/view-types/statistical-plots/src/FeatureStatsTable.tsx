import React, { useMemo, useState, useCallback } from 'react';
import type { ComponentProps } from 'react';
import { DataGrid } from '@vitessce/styles';
import { capitalize } from '@vitessce/utils';
import type { FeatureStatsData } from '@vitessce/types';
import { useFilteredVolcanoData } from './utils.js';

type DataGridProps = ComponentProps<typeof DataGrid>;
type SortModel = NonNullable<DataGridProps['sortModel']>;
type RowSelectionModel = NonNullable<DataGridProps['rowSelectionModel']>;

type FeatureStatsTableProps = {
  obsType: string;
  featureType: string;
  obsSetsColumnNameMappingReversed: Record<string, string>;
  sampleSetsColumnNameMappingReversed: Record<string, string>;
  sampleSetSelection: string[][] | null;
  data: FeatureStatsData['featureStats'];
  setFeatureSelection: (featureIds: string[]) => void;
  setFeatureAggregationStrategy: (strategy: null) => void;
  featurePointSignificanceThreshold: number | null;
  featurePointFoldChangeThreshold: number | null;
};

type FeatureStatsRow = {
  id: string;
  featureId: string;
  logFoldChange: number;
  featureSignificance: number;
  minusLog10p: number;
  obsSetName: string | undefined;
};

const ROW_ID_DELIMITER = '___';
const INITIAL_SORT_MODEL: SortModel = [
  // We initially set the sorting this way
  { field: 'logFoldChange', sort: 'desc' },
];

const initialState = {
  pagination: {
    paginationModel: {
      pageSize: 10,
    },
  },
};
const pageSizeOptions = [10];

export default function FeatureStatsTable(props: FeatureStatsTableProps) {
  const {
    obsType,
    featureType,
    obsSetsColumnNameMappingReversed,
    sampleSetsColumnNameMappingReversed,
    sampleSetSelection,
    data,
    setFeatureSelection,
    setFeatureAggregationStrategy,
    featurePointSignificanceThreshold,
    featurePointFoldChangeThreshold,
  } = props;

  const [
    // eslint-disable-next-line no-unused-vars
    computedData,
    filteredData,
  ] = useFilteredVolcanoData({
    data,
    obsSetsColumnNameMappingReversed,
    sampleSetsColumnNameMappingReversed,
    featurePointFoldChangeThreshold,
    featurePointSignificanceThreshold,
    sampleSetSelection,
  });

  // Reference: https://v4.mui.com/api/data-grid/data-grid/
  const columns = useMemo(() => ([
    {
      field: 'featureId',
      headerName: capitalize(featureType),
      width: 200,
      editable: false,
    },
    {
      field: 'logFoldChange',
      headerName: 'Log Fold-Change',
      width: 200,
      editable: false,
    },
    {
      field: 'featureSignificance',
      headerName: 'P-value',
      width: 200,
      editable: false,
    },
    {
      field: 'obsSetName',
      headerName: `${capitalize(obsType)} Set`,
      width: 200,
      editable: false,
    },
  ]), [obsType, featureType]);

  const rows = useMemo(() => {
    let result: FeatureStatsRow[] = [];
    if (filteredData) {
      filteredData.forEach((comparisonObject) => {
        const { df, metadata } = comparisonObject;

        const coordinationValues = metadata.coordination_values;

        const rawObsSetPath = coordinationValues.obsSetFilter
          ? coordinationValues.obsSetFilter[0]
          : coordinationValues.obsSetSelection?.[0] ?? [];
        const obsSetPath = [...rawObsSetPath];
        obsSetPath[0] = obsSetsColumnNameMappingReversed[rawObsSetPath[0]];
        const obsSetName = obsSetPath.at(-1);

        result = result.concat(df.map(row => ({
          ...row,
          id: `${row.featureId}${ROW_ID_DELIMITER}${obsSetName}`,
          obsSetName,
        })));
      });
    }
    return result;
  }, [filteredData, obsSetsColumnNameMappingReversed]);

  const onSelectionModelChange = useCallback((rowIds: RowSelectionModel) => {
    const featureIds = Array.from(rowIds.ids)
      .map(rowId => String(rowId).split(ROW_ID_DELIMITER)[0]);
    // We want to clear this value upon selection, in case it was previously set.
    setFeatureAggregationStrategy(null);

    setFeatureSelection(featureIds);
  }, []);

  const rowSelectionModel = useMemo(
    (): RowSelectionModel => ({ ids: new Set(), type: 'include' }),
    [],
  );

  const [sortModel, setSortModel] = useState(INITIAL_SORT_MODEL);

  const getRowId = useCallback((row: FeatureStatsRow) => row.id, []);

  return (
    <DataGrid
      density="compact"
      rows={rows}
      columns={columns}
      initialState={initialState}
      pageSizeOptions={pageSizeOptions}
      // checkboxSelection // TODO: uncomment to enable multiple-row selection
      onRowSelectionModelChange={onSelectionModelChange}
      rowSelectionModel={rowSelectionModel}
      getRowId={getRowId}
      sortModel={sortModel}
      onSortModelChange={setSortModel}
    />
  );
}
