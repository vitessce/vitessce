import React, { useState, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { SimpleTreeView, useEventCallback } from '@vitessce/styles';
import { pathToKey } from '@vitessce/sets-utils';
import { getDefaultColor } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';
import type { SetColor, SetsTree as SetsTreeData } from '@vitessce/types';
import { SetsTreeItem } from './SetsTreeItem.js';
import type { CheckedLevel, SetsTreeItemCallbacks, SetsTreeItemProps } from './SetsTreeItem.js';
import { PlusButton, SetOperationButtons } from './SetsManagerButtons.js';
import {
  getCheckedState, getExpandedItemIds, getSetSizes, getTreeItems,
} from './tree-utils.js';
import type { TreeItem } from './tree-utils.js';
import { useStyles, TooltipGlobalStyles } from './styles.js';

const HIDDEN_ICONS = { expandIcon: null, collapseIcon: null };

// Rows only re-render when their own props change, so that checking or expanding
// one set does not re-render every row. This relies on SetsManager passing
// stable callbacks (see useEventCallback below).
const MemoizedSetsTreeItem = React.memo(SetsTreeItem);

type OnExpandNode = (expandedKeys: string[], targetKey: string, isExpanded: boolean) => void;

/** The props of SetsTree that it passes on to every row. */
type SharedItemProps = Omit<
  SetsTreeItemProps,
  keyof TreeItem | 'index' | 'isEditing' | 'isExpanded' | 'isChecked' | 'isIndeterminate'
>;

type SetsTreeProps = SharedItemProps & {
  tree: SetsTreeData['tree'];
  setColor: SetColor[] | null;
  setSelection: string[][] | null;
  setExpansion: string[][] | null;
  expandable: boolean;
  onExpandNode: OnExpandNode;
  editingKey: string | null;
  includedObsIds: Set<string> | null;
  theme: Theme;
};

/**
 * One Tree View for a set hierarchy tree (either the sets from the data,
 * or the user-defined "additional" sets).
 */
function SetsTree(props: SetsTreeProps) {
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
  const childElementsRef = useRef(new WeakMap<TreeItem, ReactNode[]>());

  function renderItems(itemsToRender: TreeItem[]): ReactNode[] {
    return itemsToRender.map((item, index) => {
      const { children: childItems, ...renderProps } = item;
      const { nodeKey } = renderProps;
      const isExpanded = expandedItems.includes(nodeKey);
      // The Tree View does not show the children of a collapsed row
      // (they stay mounted only while the row collapses, unchanged).
      // So a collapsed row keeps its previous child elements, which lets it skip
      // re-rendering (via React.memo) when another row is expanded, collapsed, or checked.
      let childElements: ReactNode[] | null | undefined = childElementsRef.current.get(item);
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
 * @prop tree An object representing set hierarchies.
 * @prop datatype The data type for sets (e.g. "cell")
 * @prop clearPleaseWait A callback to signal that loading is complete.
 * @prop draggable Whether user-defined tree nodes can be rearranged
 * via drag-and-drop. By default, true.
 * @prop checkable Whether to show the "Check" menu button
 * and checkboxes for selecting multiple sets. By default, true.
 * @prop editable Whether to show rename, delete, color, or create options.
 * By default, true.
 * @prop expandable Whether to allow hierarchies to be expanded
 * to show the list or tree of sets contained. By default, true.
 * @prop operatable Whether to enable union, intersection,
 * and complement operations on checked sets. By default, true.
 * @prop exportable Whether to enable exporting hierarchies and sets to files.
 * By default, true.
 * @prop importable Whether to enable importing hierarchies from files.
 * By default, true.
 * @prop onError Function to call with error messages (failed import validation, etc).
 * @prop onCheckNode Function to call when a single node has been checked or un-checked.
 * @prop onCheckGroup Function to call when the checkbox of a level zero node
 * has been clicked, to check or un-check all of its sets.
 * @prop onExpandNode Function to call when a node has been expanded.
 * @prop onDropNode Function to call when a node has been dragged-and-dropped.
 * @prop onCheckLevel Function to call when an entire hierarchy level has been selected,
 * via the "color by" droplet button of a level zero node, its menu,
 * or a click on the name of a collapsed level zero node.
 * @prop onNodeSetColor Function to call when a new node color has been selected.
 * @prop onNodeSetName Function to call when a node has been renamed.
 * @prop onNodeRemove Function to call when the user clicks the "Delete" menu button
 * to remove a node.
 * @prop onNodeView Function to call when the user wants to view the set associated
 * with a particular node.
 * @prop onImportTree Function to call when a tree has been imported
 * using the "plus" button.
 * @prop onCreateLevelZeroNode Function to call when a user clicks the "Create hierarchy"
 * menu option using the "plus" button.
 * @prop onExportLevelZeroNode Function to call when a user wants to
 * export an entire hierarchy via the "Export hierarchy" menu button for a
 * particular level zero node.
 * @prop onExportSet Function to call when a user wants to export a set associated with
 * a particular node via the "Export set" menu button.
 * @prop onUnion Function to call when a user wants to create a new set from the union
 * of the sets associated with the currently-checked nodes.
 * @prop onIntersection Function to call when a user wants to create a new set from the
 * intersection of the sets associated with the currently-checked nodes.
 * @prop onComplement Function to call when a user wants to create a new set from the
 * complement of the (union of the) sets associated with the currently-checked nodes.
 * @prop onView Function to call when a user wants to view the sets
 * associated with the currently-checked nodes.
 * @prop includedObsIds When provided, set sizes only count
 * these observations (e.g. those in the selected sample sets).
 * @prop isFilteredBySampleSets Whether set sizes only count
 * the observations in the selected sample sets (used in tooltips).
 * @prop theme "light" or "dark" for the vitessce theme
 */
type SetsManagerProps = Pick<SetsTreeItemCallbacks,
  'onCheckNode' | 'onCheckGroup' | 'onDropNode' | 'onCheckLevel' | 'onNodeSetColor'
  | 'onNodeSetName' | 'onNodeCheckNewName' | 'onNodeRemove' | 'onNodeView'
  | 'onExportLevelZeroNodeJSON' | 'onExportLevelZeroNodeTabular' | 'onExportSetJSON'
> & {
  theme: Theme;
  sets: SetsTreeData | null | undefined;
  additionalSets: SetsTreeData | null;
  setColor: SetColor[] | null;
  levelSelection: CheckedLevel;
  setSelection: string[][] | null;
  setExpansion: string[][] | null;
  hasColorEncoding: boolean;
  datatype: string;
  draggable?: boolean;
  checkable?: boolean;
  editable?: boolean;
  expandable?: boolean;
  operatable?: boolean;
  exportable?: boolean;
  importable?: boolean;
  onError: (message: string | null) => void;
  onExpandNode: OnExpandNode;
  onImportTree: (tree: SetsTreeData) => void;
  onCreateLevelZeroNode: () => void;
  onUnion: () => void;
  onIntersection: () => void;
  onComplement: () => void;
  hasCheckedSetsToUnion: boolean;
  hasCheckedSetsToIntersect: boolean;
  hasCheckedSetsToComplement: boolean;
  includedObsIds?: Set<string> | null;
  isFilteredBySampleSets?: boolean;
};

export default function SetsManager(props: SetsManagerProps) {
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
  const [dragPath, setDragPath] = useState<string[] | null>(null);
  const [editingPath, setEditingPath] = useState<string[] | null>(null);

  // The rows are memoized, so they get stable callbacks that call the latest props.
  const rowCallbacks = {
    onDragEndItem: useEventCallback(() => setDragPath(null)),
    // useEventCallback returns a stable function that calls the latest callback.
    onCheckNode: useEventCallback(onCheckNode),
    onCheckGroup: useEventCallback(onCheckGroup),
    onCheckLevel: useEventCallback(onCheckLevel),
    onNodeView: useEventCallback(onNodeView),
    onNodeSetColor: useEventCallback(onNodeSetColor),
    onNodeSetName: useEventCallback((targetPath: string[], name: string) => {
      onNodeSetName(targetPath, name);
      setEditingPath(null);
    }),
    onNodeCheckNewName: useEventCallback(onNodeCheckNewName),
    onNodeRemove: useEventCallback(onNodeRemove),
    onExportLevelZeroNodeJSON: useEventCallback(onExportLevelZeroNodeJSON),
    onExportLevelZeroNodeTabular: useEventCallback(onExportLevelZeroNodeTabular),
    onExportSetJSON: useEventCallback(onExportSetJSON),
    onDropNode: useEventCallback(onDropNode),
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
          theme={theme}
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
