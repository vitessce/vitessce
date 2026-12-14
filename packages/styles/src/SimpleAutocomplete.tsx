import React, { useState } from 'react';
import { List, type RowComponentProps } from 'react-window';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { makeStyles } from 'tss-react/mui';

export interface AutocompleteItem<Data = unknown> {
  label: string;
  data: Data; // Additional data can be included as needed
}

export interface SimpleAutocompleteProps<Data = unknown> {
  /**
   * Async function that takes a search string and returns matching items.
   */
  getMatches: (inputValue: string) => Promise<AutocompleteItem<Data>[]>;
  /**
   * Callback fired when the user selects an item from the dropdown.
   */
  onChange: (item: AutocompleteItem<Data> | null) => void;
  /**
   * Label for the text input.
   */
  textInputLabel?: string;
  /**
   * Function to get the label for an option, used in rendering the dropdown.
   */
  getItemLabel?: (option: AutocompleteItem<Data>) => string;
  /**
   * The currently-selected item. If provided (including null),
   * the autocomplete is controlled. Otherwise, it is uncontrolled.
   */
  value?: AutocompleteItem<Data> | null;
}

const LIST_ROW_HEIGHT = 48;

const useStyles = makeStyles()(() => ({
  searchInput: {
    lineHeight: 'initial',
    height: 'auto !important',
  },
}));

// Top and bottom padding of the listbox, as in the MUI Autocomplete listbox.
const LISTBOX_PADDING = 8;

// Each item is the array created by the renderOption function of the Autocomplete component.
type ListboxItem = [
  React.HTMLAttributes<HTMLLIElement> & { key: React.Key },
  AutocompleteItem,
  (option: AutocompleteItem) => string,
  number,
];

type ListRowProps = { items: ListboxItem[] };

function ListRow(props: RowComponentProps<ListRowProps>) {
  const { items, index, style } = props;
  const [props0, option, getItemLabel] = items[index];
  const { key, ...optionProps } = props0;
  const inlineStyle = {
    ...style,
    top: ((style.top as number) ?? 0) + LISTBOX_PADDING,
  };

  return (
    <Typography key={key} component="li" {...optionProps} noWrap style={inlineStyle}>
      {getItemLabel(option)}
    </Typography>
  );
}

/**
 * Virtualized listbox for the MUI Autocomplete `listbox` slot.
 * The Autocomplete's `renderOption` must return `[props, option, getItemLabel]`.
 * Based on https://mui.com/material-ui/react-autocomplete/#virtualization
 */
export const VirtualizedListbox = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>((props, ref) => {
  const {
    children, className, style, ...other
  } = props;

  const items = children as ListboxItem[];
  const itemCount = items.length;

  // The wrapper receives the listbox props (role, ARIA, and event handlers)
  // and the ref that the Autocomplete uses to scroll the highlighted option into view.
  return (
    <div ref={ref} {...other}>
      <List
        className={className}
        // Re-create the list when the items change, to reset its scroll position.
        key={itemCount}
        rowCount={itemCount}
        rowHeight={LIST_ROW_HEIGHT}
        rowComponent={ListRow}
        rowProps={{ items }}
        style={{
          height: Math.min(8, itemCount) * LIST_ROW_HEIGHT + 2 * LISTBOX_PADDING,
          width: '100%',
        }}
        overscanCount={5}
        tagName="ul"
      />
    </div>
  );
});

/**
 * A reusable virtualized autocomplete for searching genes (and other
 * ontology nodes such as proteins, pathways, or cell types).
 *
 * The caller supplies an async `getMatches` function that receives
 * the current input value and returns matching `AutocompleteItem[]`.
 */
export function SimpleAutocomplete<Data = unknown>(props: SimpleAutocompleteProps<Data>) {
  const {
    getMatches,
    onChange,
    textInputLabel = 'Enter a gene',
    getItemLabel = (option: AutocompleteItem<Data>) => option.label,
    value: selectedItem,
  } = props;
  const { classes } = useStyles();

  const [potentialItems, setPotentialItems] = useState<AutocompleteItem<Data>[]>([]);

  const handleInputChange = async (
    _event: React.SyntheticEvent,
    value: string,
  ) => {
    if (!value) {
      setPotentialItems([]);
      return;
    }
    const results = await getMatches(value);
    setPotentialItems(results);
  };

  const isItemEqual = (a: AutocompleteItem<Data>, b: AutocompleteItem<Data>) => (
    getItemLabel(a) === getItemLabel(b)
  );
  // When controlled, ensure the value is among the options
  // (e.g., prior to any search, or when the value is set from outside).
  const options = (selectedItem && !potentialItems.some(item => isItemEqual(item, selectedItem)))
    ? [selectedItem, ...potentialItems]
    : potentialItems;

  return (
    <Autocomplete
      options={options}
      {...(selectedItem !== undefined ? { value: selectedItem } : {})}
      isOptionEqualToValue={isItemEqual}
      autoComplete
      includeInputInList
      onInputChange={handleInputChange}
      onChange={(_event, item) => onChange(item)}
      classes={{ input: classes.searchInput }}
      renderInput={params => (
        <TextField label={textInputLabel} variant="outlined" {...params} />
      )}
      getOptionLabel={option => option.label}
      renderOption={(props0, option, state) => (
        [props0, option, getItemLabel, state.index] as React.ReactNode
      )}
      slotProps={{
        listbox: {
          component: VirtualizedListbox,
        },
      }}
    />
  );
}
