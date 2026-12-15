import React, { useState } from 'react';
import clsx from 'clsx';
import { range, isEqual } from 'lodash-es';
import {
  TreeItem,
  Checkbox,
  IconButton,
  MoreVert as MoreVertIcon,
  WaterDrop as WaterDropIcon,
  WaterDropOutlined as WaterDropOutlinedIcon,
} from '@vitessce/styles';
import {
  callbackOnKeyPress,
  colorArrayToString,
  getLevelTooltipText,
  isEqualOrPrefix,
  pathToKey,
} from '@vitessce/sets-utils';
import HelpTooltip from './HelpTooltip.js';
import PopoverMenu from './PopoverMenu.js';
import { getDropPosition } from './tree-utils.js';
import { useStyles } from './styles.js';

const numberFormatter = new Intl.NumberFormat('en-US');
const compactNumberFormatter = new Intl.NumberFormat('en-US', { notation: 'compact' });

// Drop positions (from getDropPosition) to Tree View drag-and-drop overlay styles.
const DROP_OVERLAY_ACTIONS = { '-1': 'reorder-above', 0: 'make-child', 1: 'reorder-below' };

/**
 * Construct a `menuConfig` array for the PopoverMenu component.
 * @param {object} props The props for the SetsTreeItem component.
 * @returns {object[]} An array of menu items to pass to PopoverMenu.
 */
function makeNodeMenuConfig(props) {
  const {
    nodeKey,
    path,
    level,
    height,
    isChecked,
    onCheckNode,
    onCheckLevel,
    onNodeRemove,
    onNodeSetIsEditing,
    onExportLevelZeroNodeJSON,
    onExportLevelZeroNodeTabular,
    onExportSetJSON,
    checkable,
    editable,
    exportable,
  } = props;

  return [
    // The droplet button colors by the first level,
    // so deeper levels (e.g. subclusters) are offered here.
    ...(level === 0 && height > 1 ? range(1, height + 1).map(i => ({
      title: getLevelTooltipText(i),
      handler: () => { onCheckLevel(nodeKey, i); },
      handlerKey: String(i),
    })) : []),
    ...(editable ? [
      {
        title: 'Rename',
        handler: () => { onNodeSetIsEditing(path, true); },
        handlerKey: 'r',
      },
      {
        title: 'Delete',
        confirm: true,
        handler: () => { onNodeRemove(path); },
        handlerKey: 'd',
      },
    ] : []),
    ...(level === 0 && exportable ? [
      {
        title: 'Export hierarchy',
        subtitle: '(to JSON file)',
        handler: () => { onExportLevelZeroNodeJSON(path); },
        handlerKey: 'j',
      },
      ...(height <= 1 ? [
        {
          title: 'Export hierarchy',
          subtitle: '(to CSV file)',
          handler: () => { onExportLevelZeroNodeTabular(path); },
          handlerKey: 't',
        },
      ] : []),
    ] : []),
    ...(level > 0 ? [
      ...(checkable ? [
        {
          title: (isChecked ? 'Uncheck' : 'Check'),
          handler: () => { onCheckNode(path, !isChecked); },
          handlerKey: 's',
        },
      ] : []),
      ...(exportable ? [
        {
          title: 'Export set',
          subtitle: '(to JSON file)',
          handler: () => { onExportSetJSON(path); },
          handlerKey: 'e',
        },
      ] : []),
    ] : []),
  ];
}

/**
 * The text input and save button shown while renaming a node.
 * @param {object} props The props for the SetsTreeItem component.
 */
function RenameInput(props) {
  const {
    title,
    path,
    onNodeSetName,
    onNodeCheckNewName,
  } = props;
  const [currentTitle, setCurrentTitle] = useState(title);

  // Do not allow the user to save a potential name if it conflicts with
  // another name in the hierarchy.
  const hasConflicts = onNodeCheckNewName(path, currentTitle);
  function trySetName() {
    if (!hasConflicts) {
      onNodeSetName(path, currentTitle);
    }
  }
  const { classes } = useStyles();
  return (
    <span className={classes.titleButtonWithInput}>
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        className={classes.titleInput}
        type="text"
        aria-label="Name"
        value={currentTitle}
        onChange={(e) => { setCurrentTitle(e.target.value); }}
        // Keep the Tree View from treating typing as keyboard navigation.
        onKeyDown={e => e.stopPropagation()}
        onKeyPress={e => callbackOnKeyPress(e, 'Enter', trySetName)}
        onFocus={e => e.target.select()}
      />
      {!hasConflicts && (
        <button
          type="button"
          className={classes.titleSaveButton}
          onClick={trySetName}
        >
          Save
        </button>
      )}
    </span>
  );
}

/**
 * The contents of a row: checkbox, title, menu,
 * and either the set size and color (sets) or the color-by droplet (hierarchies).
 * @param {object} props The props for the SetsTreeItem component.
 */
function NodeRow(props) {
  const {
    nodeKey,
    title,
    path,
    level,
    height,
    size,
    color,
    isLeaf,
    isExpanded,
    isChecked,
    isIndeterminate,
    checkable,
    editable,
    isDragging,
    datatype,
    checkedLevel,
    hasColorEncoding,
    isFilteredBySampleSets,
    onCheckNode,
    onCheckGroup,
    onCheckLevel,
    onNodeView,
    onNodeSetColor,
  } = props;
  const { classes } = useStyles();
  const isGroup = level === 0;
  const checkedLevelPath = checkedLevel?.levelZeroPath;
  const checkedLevelIndex = checkedLevel?.levelIndex;
  const tooltipProps = (isDragging ? { visible: false } : {});

  // Clicking a collapsed hierarchy colors by its first or next level.
  // Clicking anything else views that set (or its expanded descendants).
  const shouldCheckNextLevel = isGroup && !isExpanded;
  const nextLevelToCheck = (
    (checkedLevelIndex && isEqual(path, checkedLevelPath) && checkedLevelIndex < height)
      ? checkedLevelIndex + 1
      : 1
  );
  const niceSize = numberFormatter.format(size);
  const compactSize = compactNumberFormatter.format(size);
  let tooltipText;
  if (shouldCheckNextLevel) {
    tooltipText = getLevelTooltipText(nextLevelToCheck);
  } else if (isLeaf || !isExpanded) {
    const sizeText = `${niceSize} ${datatype}${(size === 1 ? '' : 's')}`;
    tooltipText = `Color individual set (${sizeText}${isFilteredBySampleSets ? ' in selected sample sets' : ''})`;
  } else {
    tooltipText = 'Color by expanded descendants';
  }
  const onTitleClick = (shouldCheckNextLevel
    ? () => onCheckLevel(nodeKey, nextLevelToCheck)
    : () => onNodeView(path)
  );

  const menuConfig = makeNodeMenuConfig(props);
  const isColoringPlots = isGroup && hasColorEncoding && isEqual(path, checkedLevelPath);
  const colorString = colorArrayToString(color);

  return (
    // Enter and Space activate the row's own controls,
    // rather than toggling the Tree View item.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      className={classes.setsManagerRow}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}
    >
      {checkable ? (
        <Checkbox
          size="small"
          color="default"
          className={classes.setsManagerCheckbox}
          checked={isChecked}
          indeterminate={!isChecked && isIndeterminate}
          onChange={() => (isGroup
            ? onCheckGroup(path, !(isChecked || isIndeterminate))
            : onCheckNode(path, !isChecked)
          )}
          slotProps={{ input: { 'aria-label': `${isChecked ? 'Uncheck' : 'Check'} ${title}` } }}
        />
      ) : null}
      <HelpTooltip title={tooltipText} {...tooltipProps}>
        <button
          type="button"
          onClick={onTitleClick}
          onKeyPress={e => callbackOnKeyPress(e, 'v', () => onNodeView(path))}
          className={classes.titleButton}
        >
          {title}
        </button>
      </HelpTooltip>
      {menuConfig.length > 0 ? (
        <PopoverMenu menuConfig={menuConfig}>
          <IconButton size="small" className={classes.setsManagerMenuButton} aria-label={`Open menu for ${title}`}>
            <MoreVertIcon fontSize="inherit" />
          </IconButton>
        </PopoverMenu>
      ) : null}
      {isGroup ? (
        <HelpTooltip title={getLevelTooltipText(1)} {...tooltipProps}>
          <IconButton
            size="small"
            className={clsx(classes.setsManagerEnd, classes.setsManagerDroplet)}
            aria-label={`Color by ${title}`}
            aria-pressed={isColoringPlots}
            onClick={() => onCheckLevel(nodeKey, 1)}
          >
            {isColoringPlots
              ? <WaterDropIcon fontSize="inherit" />
              : <WaterDropOutlinedIcon fontSize="inherit" />}
          </IconButton>
        </HelpTooltip>
      ) : (
        <>
          <span className={clsx(classes.setsManagerEnd, classes.nodeSizeLabel)}>
            {compactSize === niceSize ? niceSize : (
              // Which one is shown depends on the view width (see styles.js).
              <>
                <span className={classes.fullSize}>{niceSize}</span>
                <span className={classes.compactSize} title={niceSize}>{compactSize}</span>
              </>
            )}
          </span>
          {editable ? (
            <PopoverMenu
              menuConfig={[]}
              color={color}
              setColor={c => onNodeSetColor(path, c)}
            >
              <button
                type="button"
                className={classes.setsManagerSwatch}
                style={{ backgroundColor: colorString }}
                aria-label={`Change color of ${title}`}
              />
            </PopoverMenu>
          ) : (
            <span className={classes.setsManagerSwatch} style={{ backgroundColor: colorString }} />
          )}
        </>
      )}
    </span>
  );
}

/**
 * A Tree View item for one set or hierarchy.
 * Drag-and-drop is implemented here with HTML5 drag events,
 * since Tree View item reordering is not part of the MIT package.
 * @param {object} props
 * @param {string[]} props.path The set path.
 * @param {number} props.index The index of the node among its siblings.
 * @param {boolean} props.draggable Can this item be dragged and dropped onto?
 * @param {string[]|null} props.dragPath The path of the item being dragged, if any.
 * @param {function} props.onDropNode Called with
 * (dropKey, dragKey, dropPosition, dropToGap), as rc-tree's onDrop provided them:
 * dropPosition is -1/0/1 (before/inside/after) plus the drop node's sibling index.
 */
export function SetsTreeItem(props) {
  const {
    path,
    nodeKey,
    index,
    isEditing,
    draggable,
    dragPath,
    onDragStartItem,
    onDragEndItem,
    onDropNode,
    children,
  } = props;
  const [dropPosition, setDropPosition] = useState(null);
  const { classes } = useStyles();

  const canDrag = draggable && !isEditing;
  // An item cannot be dropped onto itself or its own descendants.
  const canDropHere = draggable && dragPath && !isEqualOrPrefix(dragPath, path);

  const dragProps = draggable ? {
    draggable: canDrag,
    onDragStart: (e) => {
      e.dataTransfer.effectAllowed = 'move';
      // Firefox only starts a drag when data is set.
      e.dataTransfer.setData('text/plain', nodeKey);
      onDragStartItem(path);
    },
    onDragEnd: onDragEndItem,
    onDragOver: (e) => {
      if (!canDropHere) return;
      e.preventDefault();
      setDropPosition(getDropPosition(e.clientY, e.currentTarget.getBoundingClientRect()));
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDropPosition(null);
    },
    onDrop: (e) => {
      setDropPosition(null);
      if (!canDropHere) return;
      e.preventDefault();
      const position = getDropPosition(e.clientY, e.currentTarget.getBoundingClientRect());
      onDropNode(nodeKey, pathToKey(dragPath), position + index, position !== 0);
    },
  } : {};

  return (
    <TreeItem
      itemId={nodeKey}
      label={isEditing ? <RenameInput {...props} /> : <NodeRow {...props} />}
      slotProps={{
        content: { ...dragProps, className: clsx({ [classes.setsManagerDraggable]: canDrag }) },
        dragAndDropOverlay: {
          action: canDropHere ? DROP_OVERLAY_ACTIONS[dropPosition] : undefined,
        },
      }}
    >
      {children}
    </TreeItem>
  );
}
