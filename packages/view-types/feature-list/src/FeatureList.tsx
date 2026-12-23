import React, { useState, useMemo } from 'react';
import type { ChangeEvent } from 'react';
import { makeStyles } from '@vitessce/styles';
import { cleanFeatureId } from '@vitessce/utils';
import { SelectableTable } from './selectable-table/index.js';
import { ALT_COLNAME } from './constants.js';
import type { FeatureListSort, FeatureListSortKey } from './constants.js';
import type { RowSelection } from './selectable-table/SelectableTable.js';

const useStyles = makeStyles()(() => ({
  searchBar: {
    marginTop: '10px',
    marginLeft: '10px',
    marginRight: '10px',
    marginBottom: '4px',
    border: '0',
    padding: '2px',
    borderRadius: '2px',
  },
}));

type FeatureListProps = {
  width: number | undefined;
  height: number | undefined;
  hasColorEncoding: boolean;
  geneList?: string[];
  featureLabelsMap?: Map<string, string> | null;
  geneSelection?: string[] | null;
  geneFilter?: string[] | null;
  setGeneSelection?: (newSelection: string[] | null) => void;
  enableMultiSelect: boolean;
  requireShiftForMultiSelect: boolean;
  showFeatureTable: boolean;
  featureListSort: FeatureListSort;
  featureListSortKey: FeatureListSortKey;
  hasFeatureLabels: boolean;
  primaryColumnName: string;
};

export default function FeatureList(props: FeatureListProps) {
  const {
    width,
    height,
    hasColorEncoding,
    geneList = [],
    featureLabelsMap,
    geneSelection = [],
    geneFilter = null,
    setGeneSelection,
    enableMultiSelect,
    requireShiftForMultiSelect,
    showFeatureTable,
    featureListSort,
    featureListSortKey,
    hasFeatureLabels,
    primaryColumnName,
  } = props;

  const { classes } = useStyles();

  const [searchTerm, setSearchTerm] = useState('');

  // In FeatureListSubscriber, we think in terms of 'featureIndex' and 'featureLabels'.
  // Here in FeatureList, we need to map these to 'key' or 'name' before
  // passing to the SelectableTable component.
  const selectableTableSortKey = (featureListSortKey === 'featureIndex' ? 'key' : 'name');

  const searchResults = useMemo(() => geneList
    .filter(gene => (
      gene.toLowerCase().includes(searchTerm.toLowerCase())
        || featureLabelsMap?.get(gene)
          ?.toLowerCase().includes(searchTerm.toLowerCase())
        || featureLabelsMap?.get(cleanFeatureId(gene))
          ?.toLowerCase().includes(searchTerm.toLowerCase())
    )), [geneList, searchTerm, featureLabelsMap]);

  function onChange(selection: RowSelection<'key'> | RowSelection<'key'>[] | null) {
    if (setGeneSelection && selection) {
      const selectedHiddenKeys = (geneSelection || []).filter(
        key => !searchResults.includes(key),
      );
      const selectionArray = Array.isArray(selection)
        ? selection
        : [selection];
      const selectedVisibleKeys = selectionArray.map(s => s.key).filter(
        key => searchResults.includes(key),
      );

      const newSelection = enableMultiSelect ? (
        [...selectedHiddenKeys, ...selectedVisibleKeys]
          .filter(Boolean)
      ) : selectionArray.map(s => s.key).filter(Boolean);

      if (newSelection.length > 0) {
        setGeneSelection(newSelection);
      } else {
        setGeneSelection(null);
      }
    }
  }

  const data = useMemo(() => {
    const preSortedData = searchResults
      .filter(gene => (geneFilter ? geneFilter.includes(gene) : true))
      .map(
        gene => ({
          key: gene,
          name: (
            featureLabelsMap?.get(gene)
            || featureLabelsMap?.get(cleanFeatureId(gene))
            || gene
          ),
        }),
      );

    if (preSortedData && featureListSort === 'alphabetical' && preSortedData.length > 0) {
      return preSortedData.sort(
        (a, b) => a[selectableTableSortKey].localeCompare(b[selectableTableSortKey]),
      );
    }

    return preSortedData;
  }, [featureListSort, selectableTableSortKey, searchResults,
    geneFilter, featureLabelsMap,
  ]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value);
  };

  const [columns, columnLabels] = useMemo(() => {
    if (showFeatureTable && hasFeatureLabels) {
      return [
        ['name', 'key'],
        [primaryColumnName, ALT_COLNAME],
      ];
    }
    return [
      ['name'],
      [primaryColumnName],
    ];
  }, [showFeatureTable, primaryColumnName, hasFeatureLabels]);

  return (width !== undefined && height !== undefined && width > 0 && height > 0) ? (
    <>
      <input
        className={classes.searchBar}
        type="text"
        placeholder="Search"
        value={searchTerm}
        onChange={handleChange}
      />
      <SelectableTable
        columns={columns}
        columnLabels={columnLabels}
        data={data}
        hasColorEncoding={hasColorEncoding}
        idKey="key"
        selectedIds={geneSelection}
        onChange={onChange}
        allowMultiple={enableMultiSelect}
        allowUncheck={enableMultiSelect}
        requireShiftForMultiSelect={requireShiftForMultiSelect}
        showTableHead={columnLabels.length > 1}
        width={width}
        height={height - 34}
      />
    </>
  ) : null;
}
