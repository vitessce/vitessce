// Here, we re-export all MUI things
// used in the rest of the monorepo packages.
// This is intended to make upgrading MUI easier.
export { CacheProvider } from '@emotion/react';
export { default as createCache } from '@emotion/cache';
export { GlobalStyles } from 'tss-react';
export { makeStyles, useStyles as useTheme } from 'tss-react/mui';
// The return type of makeStyles refers to these types, so packages that export
// a styles hook need them in their declarations.
export type { Css, Cx } from 'tss-react';
// TODO: to customize the theme argument passed in makeStyles, use createMakeAndWithStyles
// Reference: https://mui.com/material-ui/integrations/interoperability/#jss-tss

// The custom palette colors of the Vitessce themes.
export type {} from './theme-augmentation.js';

// Utils
export {
  createTheme,
  ThemeProvider,
} from '@mui/material/styles';
export { grey } from '@mui/material/colors';

// A stable callback that always calls the latest function.
// Unlike React's useEffectEvent, the returned function may be passed to
// child components and called from any event handler.
export { useEventCallback } from '@mui/material/utils';

// Mark a style object value as !important.
export { important } from './utils.js';

// Components
export { default as Accordion } from '@mui/material/Accordion';
export { default as AccordionDetails } from '@mui/material/AccordionDetails';
export { default as AccordionSummary } from '@mui/material/AccordionSummary';
export { default as Alert } from '@mui/material/Alert';
export { default as Autocomplete } from '@mui/material/Autocomplete';
export { default as Box } from '@mui/material/Box';
export { default as Button } from '@mui/material/Button';
export { default as ButtonGroup } from '@mui/material/ButtonGroup';
export { default as Checkbox } from '@mui/material/Checkbox';
export { default as Chip } from '@mui/material/Chip';
export { default as CircularProgress } from '@mui/material/CircularProgress';
export { default as ClickAwayListener } from '@mui/material/ClickAwayListener';
export { default as Dialog } from '@mui/material/Dialog';
export { default as DialogActions } from '@mui/material/DialogActions';
export { default as DialogContent } from '@mui/material/DialogContent';
export { default as DialogContentText } from '@mui/material/DialogContentText';
export { default as DialogTitle } from '@mui/material/DialogTitle';
export { default as Fade } from '@mui/material/Fade';
export { default as FormControl } from '@mui/material/FormControl';
export { default as FormControlLabel } from '@mui/material/FormControlLabel';
export { default as FormGroup } from '@mui/material/FormGroup';
export { default as FormHelperText } from '@mui/material/FormHelperText';
export { default as FormLabel } from '@mui/material/FormLabel';
export { default as Grid } from '@mui/material/Grid';
export { default as IconButton } from '@mui/material/IconButton';
export { default as InputLabel } from '@mui/material/InputLabel';
export { default as LinearProgress } from '@mui/material/LinearProgress';
export { default as Link } from '@mui/material/Link';
export { default as List } from '@mui/material/List';
export { default as ListSubheader } from '@mui/material/ListSubheader';
export { default as ListItem } from '@mui/material/ListItem';
export { default as ListItemText } from '@mui/material/ListItemText';
export { default as ListItemIcon } from '@mui/material/ListItemIcon';
export { default as MenuList } from '@mui/material/MenuList';
export { default as MenuItem } from '@mui/material/MenuItem';
export { default as NativeSelect } from '@mui/material/NativeSelect';
export { default as Paper } from '@mui/material/Paper';
export { default as Popper } from '@mui/material/Popper';
export { default as Radio } from '@mui/material/Radio';
export { default as RadioGroup } from '@mui/material/RadioGroup';
export { default as Select } from '@mui/material/Select';
export { default as Slider } from '@mui/material/Slider';
export { default as Step } from '@mui/material/Step';
export { default as StepLabel } from '@mui/material/StepLabel';
export { default as Stepper } from '@mui/material/Stepper';
export { default as Switch } from '@mui/material/Switch';
export { default as Tab } from '@mui/material/Tab';
export { default as Table } from '@mui/material/Table';
export { default as TableBody } from '@mui/material/TableBody';
export { default as TableCell } from '@mui/material/TableCell';
export { default as TableContainer } from '@mui/material/TableContainer';
export { default as TableRow } from '@mui/material/TableRow';
export { default as Tabs } from '@mui/material/Tabs';
export { default as TextField } from '@mui/material/TextField';
export { default as Tooltip } from '@mui/material/Tooltip';
export { default as Typography } from '@mui/material/Typography';
export { default as Input } from '@mui/material/Input';
export { default as InputAdornment } from '@mui/material/InputAdornment';
export { default as TextareaAutosize } from '@mui/material/TextareaAutosize';
export { default as Card } from '@mui/material/Card';
export { default as CardContent } from '@mui/material/CardContent';

// Icons
export { default as Add } from '@mui/icons-material/Add';
export { default as ArrowDropDown } from '@mui/icons-material/ArrowDropDown';
export { default as ArrowDropUp } from '@mui/icons-material/ArrowDropUp';
export { default as ArrowRight } from '@mui/icons-material/ArrowRight';
export { default as ArrowLeft } from '@mui/icons-material/ArrowLeft';
export { default as CenterFocusStrong } from '@mui/icons-material/CenterFocusStrong';
export { default as Close } from '@mui/icons-material/Close';
export { default as CloudDownload } from '@mui/icons-material/CloudDownload';
export { default as MenuBook } from '@mui/icons-material/MenuBook';
export { default as ExpandLess } from '@mui/icons-material/ExpandLess';
export { default as ExpandMore } from '@mui/icons-material/ExpandMore';
export { default as Help } from '@mui/icons-material/Help';
export { default as Image } from '@mui/icons-material/Image';
export { default as Info } from '@mui/icons-material/Info';
export { default as Lens } from '@mui/icons-material/Lens';
export { default as MoreVert } from '@mui/icons-material/MoreVert';
export { default as Pause } from '@mui/icons-material/Pause';
export { default as RemoveCircle } from '@mui/icons-material/RemoveCircle';
export { default as Replay } from '@mui/icons-material/Replay';
export { default as Settings } from '@mui/icons-material/Settings';
export { default as Stop } from '@mui/icons-material/Stop';
export { default as Visibility } from '@mui/icons-material/Visibility';
export { default as VisibilityOff } from '@mui/icons-material/VisibilityOff';
export { default as Edit } from '@mui/icons-material/Edit';
export { default as Undo } from '@mui/icons-material/Undo';
export { default as Redo } from '@mui/icons-material/Redo';
export { default as AddToPhotos } from '@mui/icons-material/AddToPhotos';
export { default as LinkIcon } from '@mui/icons-material/Link';
export { default as InvertColors } from '@mui/icons-material/InvertColors';
export { default as Code } from '@mui/icons-material/Code';
export { default as FiberNew } from '@mui/icons-material/FiberNew';
export { default as Storage } from '@mui/icons-material/Storage';
export { default as ViewCompact } from '@mui/icons-material/ViewCompact';
export { default as LeakAdd } from '@mui/icons-material/LeakAdd';
export { default as Warning } from '@mui/icons-material/Warning';
export { default as Palette } from '@mui/icons-material/Palette';
export { default as ClearIcon } from '@mui/icons-material/Clear';
export { default as SortIcon } from '@mui/icons-material/Sort';
export { default as ContentCopy } from '@mui/icons-material/ContentCopy';
export { default as Check } from '@mui/icons-material/Check';
export { default as WaterDrop } from '@mui/icons-material/WaterDrop';
export { default as WaterDropOutlined } from '@mui/icons-material/WaterDropOutlined';

// Data Grid
export { DataGrid } from '@mui/x-data-grid/DataGrid';

// Tree View (MIT package only; drag-and-drop reordering is a paid feature.)
export { SimpleTreeView } from '@mui/x-tree-view/SimpleTreeView';
export { TreeItem } from '@mui/x-tree-view/TreeItem';

// Local exports
export { Popper as PopperV4 } from './Popper.js';
export { ScopedGlobalStyles } from './ScopedGlobalStyles.js';
export { SimpleAutocomplete, VirtualizedListbox } from './SimpleAutocomplete.js';
export type { SimpleAutocompleteProps, AutocompleteItem } from './SimpleAutocomplete.js';
