/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable max-len */
import React, { useEffect, useCallback, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Table } from 'react-virtualized';
import type { TableHeaderRowProps, TableRowProps } from 'react-virtualized';
import { v4 as uuidv4 } from 'uuid';
import { union, difference, isEqual } from 'lodash-es';
import clsx from 'clsx';
import { useStyles } from './styles.js';

const SHIFT_KEYCODE = 16;

/** A table row: a value per column. */
export type TableRow = Record<string, string>;

/** A selected row: its ID under the `idKey` property, and its data. */
export type RowSelection<K extends string> = { [P in K]: string } & { data: TableRow | undefined };

type SelectableTableProps<K extends string> = {
  hasColorEncoding?: boolean;
  columns: string[];
  columnLabels: string[];
  data: TableRow[];
  onChange?: (selection: RowSelection<K> | RowSelection<K>[] | null) => void;
  idKey?: K;
  selectedIds?: string[] | null;
  allowMultiple?: boolean;
  allowUncheck?: boolean;
  requireShiftForMultiSelect?: boolean;
  showTableHead?: boolean;
  showTableInputs?: boolean;
  testHeight?: number;
  testWidth?: number;
  width?: number;
  height?: number;
};

/**
 * A table with "selectable" rows.
 * @prop columns An array of column names, corresponding to data object properties.
 * @prop columnLabels An array of labels to be used for the columns, corresponding to `columns`.
 * columnLabels.length must be equal to columns.length.
 * @prop data An array of data objects used to populate table rows.
 * @prop onChange Callback function,
 * passed a selection object when `allowMultiple` is false (and `null` if `allowUncheck` is true),
 * or passed an array of selection objects when `allowMultiple` is true.
 * @prop idKey The key for a unique identifier property of `data` objects.
 * @prop valueKey If initially-selected rows are required,
 * this key specifies a boolean property of the `data` objects
 * indicating those rows that should be initially selected.
 * @prop allowMultiple Whether to allow multiple rows to be selected.
 * @prop allowUncheck Whether to allow selected rows to be un-checked. By default, false.
 * @prop requireShiftForMultiSelect When `allowMultiple` is true, whether the shift key
 * must be held to add rows to the selection. If false, each click toggles a row in or out of
 * the selection. By default, true.
 * @prop showTableHead Whether to show the table header element. By default, true.
 * @prop showTableInputs Whether to show the table input elements for each row.
 * By default, false.
 */
export default function SelectableTable<K extends string = 'id'>(
  props: SelectableTableProps<K>,
) {
  const {
    hasColorEncoding,
    columns,
    columnLabels,
    data,
    onChange,
    // The default type argument of K is 'id'.
    idKey = 'id' as K,
    selectedIds,
    allowMultiple = false,
    allowUncheck = false,
    requireShiftForMultiSelect = true,
    showTableHead = true,
    showTableInputs = false,
    testHeight = undefined,
    testWidth = undefined,
    width,
    height,
  } = props;

  const [selectedRows, setSelectedRows] = useState<string[] | null>(null);
  const [isShiftDown, setIsShiftDown] = useState(false);

  // When shift is not required, every click adds to (or removes from) the selection.
  const isCheckingMultiple = allowMultiple && (isShiftDown || !requireShiftForMultiSelect);

  // Enable selecting multiple rows while the shift key is down.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (allowMultiple && event.keyCode === SHIFT_KEYCODE) {
        setIsShiftDown(true);
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (allowMultiple && event.keyCode === SHIFT_KEYCODE) {
        setIsShiftDown(false);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [allowMultiple]);

  // Callback function to update the `selectedRows` state.
  const onSelectRow = useCallback((value: string, checked: boolean) => {
    if (checked || allowUncheck) {
      if (!isCheckingMultiple
        && (checked || (!checked && allowMultiple && selectedRows && selectedRows.length > 1))
      ) {
        setSelectedRows([value]);
      } else if (!allowMultiple && !checked) {
        setSelectedRows([]);
      } else {
        setSelectedRows(
          checked
            ? union(selectedRows || [], [value])
            : difference(selectedRows || [], [value]),
        );
      }
    }
  }, [allowMultiple, isCheckingMultiple, allowUncheck, selectedRows]);

  // Handler for checkbox input elements.
  const handleInputChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { target } = event;
    const { checked } = target;
    const { value } = target;
    onSelectRow(value, checked);
  }, [onSelectRow]);

  // Function to map row IDs to corresponding objects
  // to pass to the `onChange` callback.
  const getDataFromIds = useCallback((ids: string[]) => ids.map(id => ({
    [idKey]: id,
    data: data.find(item => item[idKey] === id),
    // A computed key has the type string, so TypeScript cannot check this object type.
  }) as RowSelection<K>), [data, idKey]);

  // Function to check if a row ID has been selected.
  const isSelected = useCallback((id: string) => (
    Array.isArray(selectedRows) && selectedRows.includes(id)
  ), [selectedRows]);

  // When selectedIds is provided, sync selectedRows from it while preserving
  // existing click order: keep already-selected items first, append newly selected ones.
  useEffect(() => {
    if (selectedIds === undefined) return;
    setSelectedRows((prev) => {
      // Determine the next selected rows state.
      // For newly selected items,
      // we want them to appear at the end of the list,
      // so that featureAggregationStrategy: 'last' means
      // both "final" and "most-recent".
      const prevList = prev || [];
      const nextList = selectedIds || [];
      const sharedList = prevList.filter(id => nextList.includes(id));
      const nextUnique = nextList.filter(id => !prevList.includes(id));
      const merged = [...sharedList, ...nextUnique];
      if (isEqual(merged, prevList)) {
        return prev;
      }
      return merged.length > 0 ? merged : null;
    });
  }, [selectedIds]);

  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    // Call the `onChange` prop function with an updated row or set of rows.
    if (!onChange || !selectedRows) {
      return;
    }
    const selectedRowData = getDataFromIds(selectedRows);
    if (allowMultiple) {
      onChange(selectedRowData);
    } else if (selectedRows.length === 1) {
      onChange(selectedRowData[0]);
    } else if (selectedRows.length === 0) {
      onChange(null);
    }
  }, [selectedRows, allowMultiple]);

  const { classes } = useStyles();

  // Generate a unique ID to use in (for, id) label-input pairs.
  const inputUuid = uuidv4();

  const rowRenderer = ({ index, style }: TableRowProps) => (
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      key={data[index][idKey]}
      className={clsx(classes.tableItem, classes.tableRow, { 'row-checked': isSelected(data[index][idKey]) })}
      style={style}
      role="button"
      onClick={() => onSelectRow(
        data[index][idKey],
        // Without shift-to-multi-select, clicking a selected row must be able to deselect it.
        !isSelected(data[index][idKey]) || (!hasColorEncoding && requireShiftForMultiSelect),
      )}
    >
      <div className={clsx(classes.inputContainer, classes.tableCell, { [classes.hiddenInputColumn]: !showTableInputs })}>
        {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
        <label htmlFor={`${inputUuid}_${data[index][idKey]}`}>
          <input
            id={`${inputUuid}_${data[index][idKey]}`}
            type="checkbox"
            className={clsx(classes.radioOrCheckbox, isCheckingMultiple ? classes.tableCheckbox : classes.tableRadio)}
            name={inputUuid}
            value={data[index][idKey]}
            onChange={handleInputChange}
            checked={isSelected(data[index][idKey])}
          />
        </label>
      </div>
      {columns.map(column => (
        <div
          className={classes.tableCell}
          key={column}
        >
          {data[index][column]}
        </div>
      ))}
    </div>
  );

  const headerRowRenderer = ({ style }: TableHeaderRowProps) => (
    <div className={classes.tableRow} style={style}>
      {columnLabels.map(columnLabel => (<div key={columnLabel} className={classes.tableCell} style={{ fontWeight: 'bold' }}>{columnLabel}</div>))}
    </div>
  );

  return (
    <div className={classes.selectableTable}>
      <Table
        height={testHeight || height || 0}
        gridStyle={{ outline: 'none' }}
        rowCount={data.length}
        // 24 is 1 em + padding in either direction (see _selectable_table.scss).
        rowHeight={24}
        headerHeight={showTableHead ? 24 : undefined}
        rowRenderer={rowRenderer}
        width={testWidth || width || 0}
        headerRowRenderer={showTableHead ? headerRowRenderer : undefined}
        rowGetter={({ index }) => data[index]}
      />
    </div>
  );
}
