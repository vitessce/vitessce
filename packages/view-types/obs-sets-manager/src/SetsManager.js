import React, { useState, useMemo, useRef } from 'react';
import { SimpleTreeView, useEventCallback } from '@vitessce/styles';
import { pathToKey } from '@vitessce/sets-utils';
import { getDefaultColor } from '@vitessce/utils';
import { SetsTreeItem } from './SetsTreeItem.js';
import { PlusButton, SetOperationButtons } from './SetsManagerButtons.js';
import {
  getCheckedState, getExpandedItemIds, getSetSizes, getTreeItems,
} from './tree-utils.js';
import { useStyles, TooltipGlobalStyles } from './styles.js';

const HIDDEN_ICONS = { expandIcon: null, collapseIcon: null };

// Rows only re-render when their own props change, so that checking or expanding
// one set does not re-render every row. This relies on SetsManager passing
// stable callbacks (see useEventCallback below).
const MemoizedSetsTreeItem = React.memo(SetsTreeItem);

/**
 * One Tree View for a set hierarchy tree (either the sets from the data,
 * or the user-defined "additional" sets).
 */
function SetsTree(props) {
  const {
    tree,
    setColor,
    setSelection,
    setExpansion,
    expandable,
    onExpandNode,
    editingKey,
    theme,
    checkedLevel,
    includedObsIds,
    ...itemProps
  } = props;

  const { checked, indeterminate } = useMemo(
    () => getCheckedState(tree, setSelection),
    [tree, setSelection],
  );
  const expandedItems = useMemo(
    () => getExpandedItemIds(tree, setExpansion),
    [tree, setExpansion],
  );
  const sizes = useMemo(
    () => getSetSizes(tree, includedObsIds),
    [tree, includedObsIds],
  );
  const items = useMemo(
    () => getTreeItems(tree, setColor, getDefaultColor(theme)),
    [tree, setColor, theme],
  );
  // The child elements last rendered for each item (keyed by item object,
  // so that a new tree, colors, or theme starts over).
  const childElementsRef = useRef(new WeakMap());

  function renderItems(itemsToRender) {
    return itemsToRender.map((item, index) => {
      const { children: childItems, ...renderProps } = item;
      const { nodeKey } = renderProps;
      const isExpanded = expandedItems.includes(nodeKey);
      // The Tree View does not show the children of a collapsed row
      // (they stay mounted only while the row collapses, unchanged).
      // So a collapsed row keeps its previous child elements, which lets it skip
      // re-rendering (via React.memo) when another row is expanded, collapsed, or checked.
      let childElements = childElementsRef.current.get(item);
      if (childItems.length === 0) {
        childElements = null;
      } else if (isExpanded || !childElements) {
        childElements = renderItems(childItems);
        childElementsRef.current.set(item, childElements);
      }
      return (
        <MemoizedSetsTreeItem
          key={nodeKey}
          {...itemProps}
          {...renderProps}
          index={index}
          isEditing={nodeKey === editingKey}
          size={sizes.get(nodeKey) ?? 0}
          isExpanded={isExpanded}
          isChecked={checked.has(nodeKey)}
          isIndeterminate={indeterminate.has(nodeKey)}
          // Only hierarchy rows use the checked level, so other rows
          // do not re-render when it changes (on every check or uncheck).
          checkedLevel={renderProps.level === 0 ? checkedLevel : null}
        >
          {childElements}
        </MemoizedSetsTreeItem>
      );
    });
  }

  if (tree.length === 0) {
    return null;
  }
  return (
    <SimpleTreeView
      disableSelection
      expansionTrigger="iconContainer"
      itemChildrenIndentation={16}
      expandedItems={expandedItems}
      onItemExpansionToggle={(event, itemId, isExpanded) => {
        if (!expandable) return;
        const newExpandedKeys = isExpanded
          ? [...expandedItems, itemId]
          : expandedItems.filter(k => k !== itemId);
        onExpandNode(newExpandedKeys, itemId, isExpanded);
      }}
      slots={expandable ? undefined : HIDDEN_ICONS}
    >
      {renderItems(items)}
    </SimpleTreeView>
  );
}

/**
 * A generic hierarchical set manager component.
 * @prop {object} tree An object representing set hierarchies.
 * @prop {string} datatype The data type for sets (e.g. "cell")
 * @prop {function} clearPleaseWait A callback to signal that loading is complete.
 * @prop {boolean} draggable Whether user-defined tree nodes can be rearranged
 * via drag-and-drop. By default, true.
 * @prop {boolean} checkable Whether to show the "Check" menu button
 * and checkboxes for selecting multiple sets. By default, true.
 * @prop {boolean} editable Whether to show rename, delete, color, or create options.
 * By default, true.
 * @prop {boolean} expandable Whether to allow hierarchies to be expanded
 * to show the list or tree of sets contained. By default, true.
 * @prop {boolean} operatable Whether to enable union, intersection,
 * and complement operations on checked sets. By default, true.
 * @prop {boolean} exportable Whether to enable exporting hierarchies and sets to files.
 * By default, true.
 * @prop {boolean} importable Whether to enable importing hierarchies from files.
 * By default, true.
 * @prop {function} onError Function to call with error messages (failed import validation, etc).
 * @prop {function} onCheckNode Function to call when a single node has been checked or un-checked.
 * @prop {function} onCheckGroup Function to call when the checkbox of a level zero node
 * has been clicked, to check or un-check all of its sets.
 * @prop {function} onExpandNode Function to call when a node has been expanded.
 * @prop {function} onDropNode Function to call when a node has been dragged-and-dropped.
 * @prop {function} onCheckLevel Function to call when an entire hierarchy level has been selected,
 * via the "color by" droplet button of a level zero node, its menu,
 * or a click on the name of a collapsed level zero node.
 * @prop {function} onNodeSetColor Function to call when a new node color has been selected.
 * @prop {function} onNodeSetName Function to call when a node has been renamed.
 * @prop {function} onNodeRemove Function to call when the user clicks the "Delete" menu button
 * to remove a node.
 * @prop {function} onNodeView Function to call when the user wants to view the set associated
 * with a particular node.
 * @prop {function} onImportTree Function to call when a tree has been imported
 * using the "plus" button.
 * @prop {function} onCreateLevelZeroNode Function to call when a user clicks the "Create hierarchy"
 * menu option using the "plus" button.
 * @prop {function} onExportLevelZeroNode Function to call when a user wants to
 * export an entire hierarchy via the "Export hierarchy" menu button for a
 * particular level zero node.
 * @prop {function} onExportSet Function to call when a user wants to export a set associated with
 * a particular node via the "Export set" menu button.
 * @prop {function} onUnion Function to call when a user wants to create a new set from the union
 * of the sets associated with the currently-checked nodes.
 * @prop {function} onIntersection Function to call when a user wants to create a new set from the
 * intersection of the sets associated with the currently-checked nodes.
 * @prop {function} onComplement Function to call when a user wants to create a new set from the
 * complement of the (union of the) sets associated with the currently-checked nodes.
 * @prop {function} onView Function to call when a user wants to view the sets
 * associated with the currently-checked nodes.
 * @prop {Set<string>|null} includedObsIds When provided, set sizes only count
 * these observations (e.g. those in the selected sample sets).
 * @prop {boolean} isFilteredBySampleSets Whether set sizes only count
 * the observations in the selected sample sets (used in tooltips).
 * @prop {string} theme "light" or "dark" for the vitessce theme
 */
export default function SetsManager(props) {
  const {
    theme,
    sets,
    additionalSets,
    setColor,
    levelSelection,
    setSelection,
    setExpansion,
    hasColorEncoding,
    datatype,
    draggable = true,
    checkable = true,
    editable = true,
    expandable = true,
    operatable = true,
    exportable = true,
    importable = true,
    onError,
    onCheckNode,
    onCheckGroup,
    onExpandNode,
    onDropNode,
    onCheckLevel,
    onNodeSetColor,
    onNodeSetName,
    onNodeCheckNewName,
    onNodeRemove,
    onNodeView,
    onImportTree,
    onCreateLevelZeroNode,
    onExportLevelZeroNodeJSON,
    onExportLevelZeroNodeTabular,
    onExportSetJSON,
    onUnion,
    onIntersection,
    onComplement,
    hasCheckedSetsToUnion,
    hasCheckedSetsToIntersect,
    hasCheckedSetsToComplement,
    includedObsIds = null,
    isFilteredBySampleSets = false,
  } = props;

  // The path of the item being dragged (also hides tooltips while dragging).
  const [dragPath, setDragPath] = useState(null);
  const [editingPath, setEditingPath] = useState(null);

  // The rows are memoized, so they get stable callbacks that call the latest props.
  const rowCallbacks = {
    onDragEndItem: useEventCallback(() => setDragPath(null)),
    onCheckNode: useEventCallback((...args) => onCheckNode(...args)),
    onCheckGroup: useEventCallback((...args) => onCheckGroup(...args)),
    onCheckLevel: useEventCallback((...args) => onCheckLevel(...args)),
    onNodeView: useEventCallback((...args) => onNodeView(...args)),
    onNodeSetColor: useEventCallback((...args) => onNodeSetColor(...args)),
    onNodeSetName: useEventCallback((targetPath, name) => {
      onNodeSetName(targetPath, name);
      setEditingPath(null);
    }),
    onNodeCheckNewName: useEventCallback((...args) => onNodeCheckNewName(...args)),
    onNodeRemove: useEventCallback((...args) => onNodeRemove(...args)),
    onExportLevelZeroNodeJSON: useEventCallback((...args) => onExportLevelZeroNodeJSON(...args)),
    onExportLevelZeroNodeTabular: useEventCallback(
      (...args) => onExportLevelZeroNodeTabular(...args),
    ),
    onExportSetJSON: useEventCallback((...args) => onExportSetJSON(...args)),
    onDropNode: useEventCallback((...args) => onDropNode(...args)),
  };

  const sharedProps = {
    ...rowCallbacks,
    theme,
    setColor,
    setSelection,
    setExpansion,
    expandable,
    onExpandNode,
    datatype,
    checkable,
    exportable,
    checkedLevel: levelSelection,
    hasColorEncoding,
    isDragging: Boolean(dragPath),
    dragPath,
    onDragStartItem: setDragPath,
    onNodeSetIsEditing: setEditingPath,
    editingKey: editingPath ? pathToKey(editingPath) : null,
    includedObsIds,
    isFilteredBySampleSets,
  };

  const { classes } = useStyles();

  return (
    <div className={classes.setsManager}>
      <TooltipGlobalStyles />
      <div className={classes.setsManagerTree}>
        <SetsTree
          {...sharedProps}
          tree={sets?.tree || []}
          editable={false}
          draggable={false}
        />
        <SetsTree
          {...sharedProps}
          tree={additionalSets?.tree || []}
          editable={editable}
          draggable={draggable}
        />
        <PlusButton
          datatype={datatype}
          onError={onError}
          onImportTree={onImportTree}
          onCreateLevelZeroNode={onCreateLevelZeroNode}
          importable={importable}
          editable={editable}
        />
      </div>
      <div className={classes.setOperationButtons}>
        <SetOperationButtons
          onUnion={onUnion}
          onIntersection={onIntersection}
          onComplement={onComplement}
          operatable={operatable}

          hasCheckedSetsToUnion={hasCheckedSetsToUnion}
          hasCheckedSetsToIntersect={hasCheckedSetsToIntersect}
          hasCheckedSetsToComplement={hasCheckedSetsToComplement}
        />
      </div>
    </div>
  );
}
