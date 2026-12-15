// Pure helpers for the sets tree.
// Tree View item ids are set paths joined with PATH_SEP (`pathToKey`),
// the same keys that the previous rc-tree implementation used.
// The subscriber maps them back to paths with `key.split(PATH_SEP)`.
import { nodeToRenderProps, nodeToSet, pathToKey } from '@vitessce/sets-utils';

/**
 * Get the rows to show as checked or indeterminate.
 * This reproduces how rc-tree 2.1 (with checkStrictly=false) conducted
 * the `checkedKeys` prop, which is what the sets manager showed before:
 * - a checked path checks every node beneath it,
 * - a node whose children are all checked is checked,
 * - an unchecked node with a checked path beneath it is indeterminate.
 * @param {object[]} tree The level zero nodes of a set hierarchy.
 * @param {string[][]} checkedPaths The checked set paths (`obsSetSelection`).
 * @returns {{ checked: Set<string>, indeterminate: Set<string> }} Sets of item ids.
 */
export function getCheckedState(tree, checkedPaths) {
  const listed = new Set((checkedPaths || []).map(pathToKey));
  const checked = new Set();
  const indeterminate = new Set();
  // Returns whether this node or a node beneath it is listed.
  function visit(node, path, hasCheckedAncestor) {
    const key = pathToKey(path);
    const isListed = listed.has(key);
    let hasListedDescendant = false;
    let areAllChildrenChecked = node.children?.length > 0;
    node.children?.forEach((child) => {
      const childPath = [...path, child.name];
      if (visit(child, childPath, hasCheckedAncestor || isListed)) {
        hasListedDescendant = true;
      }
      if (!checked.has(pathToKey(childPath))) {
        areAllChildrenChecked = false;
      }
    });
    if (isListed || hasCheckedAncestor || areAllChildrenChecked) {
      checked.add(key);
    } else if (hasListedDescendant) {
      indeterminate.add(key);
    }
    return isListed || hasListedDescendant;
  }
  tree.forEach(node => visit(node, [node.name], false));
  return { checked, indeterminate };
}

/**
 * Get the item ids to show as expanded.
 * Like rc-tree 2.1 with autoExpandParent, an expanded path also expands
 * its ancestors, and paths that are not in the tree are ignored.
 * @param {object[]} tree The level zero nodes of a set hierarchy.
 * @param {string[][]} expandedPaths The expanded set paths (`obsSetExpansion`).
 * @returns {string[]} The expanded item ids.
 */
export function getExpandedItemIds(tree, expandedPaths) {
  const treeKeys = new Set();
  function visit(node, path) {
    treeKeys.add(pathToKey(path));
    node.children?.forEach(child => visit(child, [...path, child.name]));
  }
  tree.forEach(node => visit(node, [node.name]));
  const expanded = new Set();
  (expandedPaths || []).forEach((path) => {
    if (treeKeys.has(pathToKey(path))) {
      path.forEach((_, i) => expanded.add(pathToKey(path.slice(0, i + 1))));
    }
  });
  return [...expanded];
}

/**
 * Get the render props (title, key, path, level, height, color, ...) of every node.
 * Computed once per tree and colors, rather than on every render of the tree.
 * @param {object[]} tree The level zero nodes of a set hierarchy.
 * @param {object[]} setColor The set colors (`obsSetColor`), as { path, color } objects.
 * @param {number[]} defaultColor The color for sets without one.
 * @returns {object[]} One item per level zero node, with its render props
 * and its child items in `children`.
 */
export function getTreeItems(tree, setColor, defaultColor) {
  const colors = new Map((setColor || []).map(({ path, color }) => [pathToKey(path), color]));
  function toItem(node, path) {
    const renderProps = nodeToRenderProps(node, path);
    return {
      ...renderProps,
      color: colors.get(renderProps.nodeKey) || defaultColor,
      children: (node.children || []).map(child => toItem(child, [...path, child.name])),
    };
  }
  return tree.map(node => toItem(node, [node.name]));
}

/**
 * Get the number of observations in each set below level zero.
 * A leaf counts the members of its set. A node with children counts the
 * union of its descendants' members, so an observation in two child sets
 * is counted once.
 * @param {object[]} tree The level zero nodes of a set hierarchy.
 * @param {Set<string>|null} [includedObsIds] When provided, only these
 * observations are counted (e.g. those in the selected sample sets).
 * @returns {Map<string, number>} Map from item id to size.
 */
export function getSetSizes(tree, includedObsIds = null) {
  const sizes = new Map();
  function countLeaf(node) {
    if (!includedObsIds) {
      // Without a filter, leaves only need the length, so set members are not read.
      return node.set?.length ?? 0;
    }
    let count = 0;
    node.set?.forEach(([obsId]) => {
      if (includedObsIds.has(obsId)) {
        count += 1;
      }
    });
    return count;
  }
  function countNode(node) {
    const obsIds = new Set(nodeToSet(node).map(([obsId]) => obsId));
    if (!includedObsIds) {
      return obsIds.size;
    }
    let count = 0;
    obsIds.forEach((obsId) => {
      if (includedObsIds.has(obsId)) {
        count += 1;
      }
    });
    return count;
  }
  function visit(node, path) {
    if (path.length > 1) {
      sizes.set(pathToKey(path), node.children ? countNode(node) : countLeaf(node));
    }
    node.children?.forEach(child => visit(child, [...path, child.name]));
  }
  tree.forEach(node => visit(node, [node.name]));
  return sizes;
}

/**
 * Where a dragged item will be dropped relative to the row under the pointer.
 * Same rule as rc-tree's calcDropPosition: the top and bottom quarters of
 * the row (at least 2px) mean before and after, the middle means inside.
 * @param {number} clientY The pointer position.
 * @param {{ top: number, bottom: number, height: number }} rect The row bounds.
 * @returns {-1|0|1} -1 for before, 0 for inside, 1 for after.
 */
export function getDropPosition(clientY, rect) {
  const gap = Math.max(rect.height * 0.25, 2);
  if (clientY <= rect.top + gap) {
    return -1;
  }
  if (clientY >= rect.bottom - gap) {
    return 1;
  }
  return 0;
}
