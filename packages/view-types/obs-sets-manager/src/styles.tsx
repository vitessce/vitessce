/* eslint-disable max-len */
/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import { makeStyles, useTheme, GlobalStyles, ScopedGlobalStyles } from '@vitessce/styles';

const nodeHeight = 32;
// The space around the tree (the view has no padding of its own).
const padding = 12;

// When the view is narrower than this, less space is used for padding
// and spacing, and set sizes are shortened (e.g. 2,976 to 3K),
// so that set names have more room before they are cut off.
// ponytail: threshold is a visual calibration knob, tune against the panel.
const NARROW_WIDTH = 320; // px
const narrowPadding = 4;
const narrowQuery = `@container (max-width: ${NARROW_WIDTH}px)`;

export const useStyles = makeStyles()(theme => ({
  setsManager: {
    position: 'relative',
    width: '100%',
    display: 'block',
    height: 'auto',
    // Lets the styles below depend on the width of the view.
    containerType: 'inline-size',
  },
  setOperationButtons: {
    backgroundColor: theme.palette.grayLight,
    borderRadius: '4px',
    padding: '2px',
    display: 'flex',
    flexDirection: 'row',
    position: 'absolute',
    bottom: `${28 + padding}px`,
    right: `${4 + padding}px`,
    [narrowQuery]: {
      bottom: `${28 + narrowPadding}px`,
      right: `${4 + narrowPadding}px`,
    },
    boxShadow: '-2px -2px 5px rgba(0, 0, 0, 0.06)',
    '& button': {
      cursor: 'pointer',
      border: '0',
      backgroundColor: 'transparent',
      color: theme.palette.grayDarkL5,
      '&[disabled]': {
        pointerEvents: 'none',
        '& svg': {
          fill: 'silver',
        },
      },
      '& svg': {
        fill: theme.palette.grayDark,
        verticalAlign: 'top',
        height: '20px',
        marginTop: '1px',
      },
      '&:hover,:hover path': {
        color: theme.palette.grayDarkD15,
        fill: theme.palette.grayDarkD15,
      },
    },
  },
  setsManagerTree: {
    position: 'relative',
    top: '0',
    left: '0',
    width: '100%',
    height: 'auto',
    display: 'block',
    color: theme.palette.primaryForegroundL5,
    boxSizing: 'border-box',
    padding: `${padding}px`,
    [narrowQuery]: {
      padding: `${narrowPadding}px`,
      // Less indentation and spacing in the Tree View rows
      // (MUI uses 8px plus the indentation per level on the left, 8px on the right,
      // and an 8px gap after the expand icon).
      '& .MuiTreeItem-content': {
        paddingLeft: 'calc(2px + 8px * var(--TreeView-itemDepth))',
        paddingRight: '2px',
        gap: '2px',
      },
    },
  },
  plusButton: {
    border: '0',
    backgroundColor: 'transparent',
    color: theme.palette.primaryForegroundL5,
    padding: '0',
    fontSize: '18px',
    marginBottom: '32px',
    marginLeft: '8px',
    cursor: 'pointer',
  },
  // One row of the tree: [checkbox] [title] [menu] ... [size] [color] or [droplet].
  setsManagerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: `${nodeHeight - 8}px`,
    [narrowQuery]: {
      gap: '2px',
    },
  },
  setsManagerCheckbox: {
    padding: '2px',
  },
  setsManagerMenuButton: {
    padding: '2px',
    color: theme.palette.grayMid,
    '&:hover': {
      color: theme.palette.grayMidL10,
    },
  },
  // Pushes the trailing controls of a row to the right edge.
  setsManagerEnd: {
    marginLeft: 'auto',
  },
  setsManagerDroplet: {
    padding: '2px',
    color: theme.palette.primaryForegroundL5,
  },
  setsManagerSwatch: {
    flexShrink: 0,
    width: '14px',
    height: '14px',
    margin: '0 4px',
    padding: 0,
    border: 0,
    borderRadius: '3px',
    [narrowQuery]: {
      margin: '0 2px',
    },
    'button&': {
      cursor: 'pointer',
    },
  },
  setsManagerDraggable: {
    cursor: 'grab',
    userSelect: 'none',
  },
  nodeSizeLabel: {
    flexShrink: 0,
    fontSize: '12px',
    fontVariantNumeric: 'tabular-nums',
    color: theme.palette.primaryForegroundD15,
  },
  // A set size is shown in full (2,976), or shortened (3K) in a narrow view.
  fullSize: {
    [narrowQuery]: {
      display: 'none',
    },
  },
  compactSize: {
    display: 'none',
    [narrowQuery]: {
      display: 'inline',
    },
  },
  titleButton: {
    padding: 0,
    margin: 0,
    minWidth: 0,
    height: `${nodeHeight - 8}px`,
    lineHeight: `${nodeHeight - 8}px`,
    border: '1px solid transparent',
    color: theme.palette.primaryForegroundL5,
    background: 'transparent',
    backgroundColor: 'transparent',
    fontSize: '14px',
    cursor: 'pointer',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  titleButtonWithInput: {
    padding: 0,
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    height: `${nodeHeight - 6}px`,
    boxSizing: 'border-box',
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    fontSize: '14px',
    height: `${nodeHeight - 8}px`,
    lineHeight: `${nodeHeight - 8}px`,
    marginRight: '10px',
    backgroundColor: theme.palette.grayLight,
    color: theme.palette.black,
    borderRadius: '4px',
    outline: 'none',
    padding: ' 4px 0px 4px 4px',
    border: `1px solid ${theme.palette.grayLight}`,
    '& :focus': {
      border: `1px solid ${theme.palette.primaryForegroundActive}`,
    },
  },
  titleSaveButton: {
    backgroundColor: theme.palette.grayDark,
    border: `1px solid ${theme.palette.grayDark}`,
    color: theme.palette.grayLight,
    borderRadius: '3px',
    width: '50px',
    height: `${nodeHeight - 8}px`,
    lineHeight: '20px',
    fontSize: '13px',
    margin: 0,
    padding: 0,
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: theme.palette.grayDarkL5,
      border: `1px solid ${theme.palette.grayDarkL5}`,
    },
  },
}));

const antTooltipGlobalStyles = {
  // TODO(monorepo): is this style used anywhere?
  '.vitessce-tooltip .ant-tooltip-content .ant-tooltip-inner': {
    fontSize: '12px',
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
};

export function AntTooltipGlobalStyles() {
  return (
    <GlobalStyles styles={antTooltipGlobalStyles} />
  );
}

/*
  Tooltips and popovers for showing help info to the user.
  Some styles here (for .rc-tooltip and descendants) have been adapted from the ant-design tooltip and popover styles:
  https://github.com/ant-design/ant-design/blob/34c2fad6368cce0d3e1959613d092274f567582a/components/tooltip/style/index.less
  https://github.com/ant-design/ant-design/blob/34c2fad6368cce0d3e1959613d092274f567582a/components/popover/style/index.less
 */
const helpTooltipCommon = {
  boxSizing: 'border-box',
  margin: '0',
  padding: '0',
  color: 'rgba(0, 0, 0, 0.65)',
  fontSize: '14px',
  listStyle: 'none',
  position: 'absolute',
} as const;

export const useHelpTooltipStyles = makeStyles()(theme => ({
  helpTooltip: {
    zIndex: 1060,
    display: 'block',
    maxWidth: '250px',
    visibility: 'visible',
    paddingTop: '8px', // Assumes placement: 'top'
    ...helpTooltipCommon,
  },
  popover: {
    top: 0,
    left: 0,
    zIndex: 1030,
    fontWeight: 'normal',
    whiteSpace: 'normal',
    textAlign: 'left',
    cursor: 'auto',
    userSelect: 'text',
    paddingBottom: '10px', // Assumes placement: 'top'
    '&.rc-tooltip-placement-top': {
      paddingBottom: '10px',
    },
    '&.rc-tooltip-placement-right': {
      paddingLeft: '10px',
    },
    '&.rc-tooltip-placement-bottom': {
      paddingTop: '10px',
    },
    '&.rc-tooltip-placement-left': {
      paddingRight: '10px',
    },
    '&.rc-tooltip-placement-top > .rc-tooltip-arrow': {
      bottom: '6px !important',
      borderTopColor: 'transparent',
      borderRightColor: '#fff',
      borderBottomColor: '#fff',
      borderLeftColor: 'transparent',
      boxShadow: '3px 3px 7px rgba(0, 0, 0, 0.07)',
      left: '50%;',
      transform: 'translateX(-50%) rotate(45deg)',
    },
    '&.rc-tooltip-placement-right > .rc-tooltip-arrow': {
      left: '6px !important',
      borderTopColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: '#fff',
      borderLeftColor: '#fff',
      boxShadow: '-3px 3px 7px rgba(0, 0, 0, 0.07)',
      top: '50%',
      transform: 'translateY(-50%) rotate(45deg)',
    },
    '&.rc-tooltip-placement-bottom > .rc-tooltip-arrow': {
      top: '6px !important',
      borderTopColor: '#fff',
      borderRightColor: 'transparent',
      borderBottomColor: 'transparent',
      borderLeftColor: '#fff',
      boxShadow: '-2px -2px 5px rgba(0, 0, 0, 0.06)',
      left: '50%',
      transform: 'translateX(-50%) rotate(45deg)',
    },
    '&.rc-tooltip-placement-left > .rc-tooltip-arrow': {
      right: '6px !important',
      borderTopColor: '#fff',
      borderRightColor: '#fff',
      borderBottomColor: 'transparent',
      borderLeftColor: 'transparent',
      boxShadow: '3px -3px 7px rgba(0, 0, 0, 0.07)',
      top: '50%',
      transform: 'translateY(-50%) rotate(45deg)',
    },
    ...helpTooltipCommon,
    '& ::after': {
      position: 'absolute',
      background: 'rgba(255, 255, 255, 0.01)',
      content: "''",
    },
  },
  popoverMenuList: {
    listStyleType: 'none',
    padding: 0,
    marginBottom: 0,
    marginTop: 0,
    '& dl, ol, ul': {
      marginTop: 0,
      marginBottom: '16px',
    },
    '& li button': {
      border: 0,
      padding: '4px 16px',
      cursor: 'pointer',
      width: '100%',
      backgroundColor: 'transparent',
      color: theme.palette.grayDarkD15,
      borderRadius: '2px',
      '&:hover': {
        backgroundColor: theme.palette.grayLightL10,
      },
    },
    '& li:not(:last-child)': {
      borderBottom: `1px solid ${theme.palette.grayMid}`,
    },
    '& button': {
      appearance: 'button',
      textTransform: 'none',
      overflow: 'visible',
      margin: 0,
      fontFamily: 'inherit',
      fontSize: '14px',
      lineHeight: 'inherit',
      borderRadius: 0,
    },
  },
  small: {
    fontSize: '11px',
  },
  popoverMenuColor: {
    boxShadow: 'none !important',
    margin: '0 auto',
    /* Sets margins around color picker and centers */
    '& > div:nth-of-type(3)': {
      padding: '6px !important',
      transform: 'translate(2px, 0)',
    },
    '& > div > div:nth-of-type(1)': {
      fontSize: '12px',
      width: '20px !important',
    },
    '& input': {
      width: '60px !important',
      fontSize: '12px',
    },
    /* Sets smaller color squares */
    '& > div > span > div': {
      width: '18px !important',
      height: '18px !important',
    },
  },
}));

function HelpTooltipGlobalStyles(props: { classes: { helpTooltip: string } }) {
  const { classes } = props;
  return (
    <ScopedGlobalStyles
      parentClassName={classes.helpTooltip}
      styles={{
        '.rc-tooltip-inner': {
          fontSize: '10px',
          minWidth: '30px',
          padding: '6px 8px',
          color: '#fff',
          textAlign: 'left',
          textDecoration: 'none',
          wordWrap: 'break-word',
          backgroundColor: 'rgba(0, 0, 0, 0.9)',
          borderRadius: '2px',
          boxShadow: '0 3px 6px -4px rgba(100, 100, 100, 0.12), 0 6px 16px 0 rgba(100, 100, 100, 0.08), 0 9px 28px 8px rgba(100, 100, 100, 0.05)',
        },
        '.rc-tooltip-arrow': {
          display: 'none',
        },
      }}
    />
  );
}

function PopoverGlobalStyles(props: { classes: { popover: string } }) {
  const { classes } = props;
  const { theme } = useTheme();
  return (
    <ScopedGlobalStyles
      parentClassName={classes.popover}
      styles={{
        '.rc-tooltip-inner': {
          boxSizing: 'border-box',
          backgroundColor: `${theme.palette.white} !important`,
          backgroundClip: 'padding-box',
          borderRadius: '2px',
          boxShadow: '0 3px 6px -4px rgba(100, 100, 100, 0.12), 0 6px 16px 0 rgba(100, 100, 100, 0.08), 0 9px 28px 8px rgba(100, 100, 100, 0.05)',
        },
        '.rc-tooltip-content': {
          padding: 0,
        },
        '.rc-tooltip-inner-content': {
          padding: '12px 16px',
          color: 'rgba(0, 0, 0, 0.65)',
        },
        '.rc-tooltip-arrow': {
          position: 'absolute',
          display: 'block !important',
          width: '8px',
          height: '8px',
          background: 'transparent',
          borderStyle: 'solid',
          borderWidth: '4px',
        },
      }}
    />
  );
}

/**
 * The global styles for all HelpTooltip and Popover instances in a SetsManager.
 * Rendered once, because each GlobalStyles element inserts its own style
 * rules on mount and removes them on unmount, which made expanding
 * or collapsing a hierarchy with many sets slow.
 */
export function TooltipGlobalStyles() {
  const { classes } = useHelpTooltipStyles();
  return (
    <>
      <HelpTooltipGlobalStyles classes={classes} />
      <PopoverGlobalStyles classes={classes} />
    </>
  );
}
