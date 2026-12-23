import { describe, it, expect, vi } from 'vitest';
import { pathToKey } from '@vitessce/sets-utils';
import type { SetsTreeNode, SetsTreeNodeLeaf } from '@vitessce/types';
import {
  getCheckedState,
  getExpandedItemIds,
  getSetSizes,
  getTreeItems,
  getDropPosition,
} from './tree-utils.js';

// Cell Type
// ├── T cell
// │   ├── CD4 (a, b)
// │   └── CD8 (c)
// └── B cell (d, e)
// Empty hierarchy (no children)
const tree: SetsTreeNode[] = [
  {
    name: 'Cell Type',
    children: [
      {
        name: 'T cell',
        children: [
          { name: 'CD4', set: [['a', null], ['b', null]] },
          { name: 'CD8', set: [['c', null]] },
        ],
      },
      { name: 'B cell', set: [['d', null], ['e', null]] },
    ],
  },
  { name: 'Empty hierarchy', children: [] },
];

const key = (...path: string[]) => pathToKey(path);

describe('tree-utils.js', () => {
  // These pin how rc-tree 2.1 showed the obsSetSelection paths.
  describe('getCheckedState', () => {
    it('checks nothing when no paths are checked', () => {
      const { checked, indeterminate } = getCheckedState(tree, []);
      expect([...checked]).toEqual([]);
      expect([...indeterminate]).toEqual([]);
    });

    it('marks the ancestors of a checked leaf as indeterminate', () => {
      const { checked, indeterminate } = getCheckedState(tree, [['Cell Type', 'T cell', 'CD4']]);
      expect([...checked]).toEqual([key('Cell Type', 'T cell', 'CD4')]);
      expect([...indeterminate].sort()).toEqual([key('Cell Type'), key('Cell Type', 'T cell')]);
    });

    it('checks every node beneath a checked path', () => {
      const { checked, indeterminate } = getCheckedState(tree, [['Cell Type', 'T cell']]);
      expect([...checked].sort()).toEqual([
        key('Cell Type', 'T cell'),
        key('Cell Type', 'T cell', 'CD4'),
        key('Cell Type', 'T cell', 'CD8'),
      ]);
      expect([...indeterminate]).toEqual([key('Cell Type')]);
    });

    it('checks a parent whose children are all checked, up to level zero', () => {
      const { checked, indeterminate } = getCheckedState(tree, [
        ['Cell Type', 'T cell', 'CD4'],
        ['Cell Type', 'T cell', 'CD8'],
        ['Cell Type', 'B cell'],
      ]);
      expect(checked.has(key('Cell Type', 'T cell'))).toBe(true);
      expect(checked.has(key('Cell Type'))).toBe(true);
      expect([...indeterminate]).toEqual([]);
    });

    it('checks the whole hierarchy when its level zero path is checked', () => {
      const { checked } = getCheckedState(tree, [['Cell Type']]);
      expect(checked.size).toEqual(5);
    });

    it('checks an empty hierarchy only when its own path is checked', () => {
      expect(getCheckedState(tree, []).checked.has(key('Empty hierarchy'))).toBe(false);
      expect(getCheckedState(tree, [['Empty hierarchy']]).checked.has(key('Empty hierarchy'))).toBe(true);
    });

    it('ignores paths that are not in the tree', () => {
      const { checked, indeterminate } = getCheckedState(tree, [['Other', 'Set'], ['Cell Type', 'NK cell']]);
      expect(checked.size).toEqual(0);
      expect(indeterminate.size).toEqual(0);
    });
  });

  describe('getExpandedItemIds', () => {
    it('expands the ancestors of an expanded path', () => {
      expect(getExpandedItemIds(tree, [['Cell Type', 'T cell']]).sort())
        .toEqual([key('Cell Type'), key('Cell Type', 'T cell')]);
    });

    it('ignores paths that are not in the tree', () => {
      expect(getExpandedItemIds(tree, [['Cell Type', 'NK cell'], ['Other']])).toEqual([]);
      expect(getExpandedItemIds(tree, undefined)).toEqual([]);
    });
  });

  describe('getSetSizes', () => {
    it('counts leaf members and skips level zero nodes', () => {
      const sizes = getSetSizes(tree);
      expect(sizes.get(key('Cell Type', 'T cell', 'CD4'))).toEqual(2);
      expect(sizes.get(key('Cell Type', 'B cell'))).toEqual(2);
      expect(sizes.get(key('Cell Type', 'T cell'))).toEqual(3);
      expect(sizes.has(key('Cell Type'))).toBe(false);
    });

    it('counts the union of descendants for non-leaf nodes', () => {
      const overlapping: SetsTreeNode[] = [{
        name: 'My hierarchy',
        children: [{
          name: 'Group',
          children: [
            { name: 'A', set: [['a', null], ['b', null]] },
            { name: 'B', set: [['b', null], ['c', null]] },
          ],
        }],
      }];
      expect(getSetSizes(overlapping).get(key('My hierarchy', 'Group'))).toEqual(3);
    });

    it('does not read the members of leaf sets', () => {
      const set: SetsTreeNodeLeaf['set'] = [['a', null], ['b', null]];
      const readMember = vi.fn(() => ['a', null]);
      Object.defineProperty(set, '0', { get: readMember });
      const sizes = getSetSizes([{ name: 'My Selections', children: [{ name: 'Selection 1', set }] }]);
      expect(sizes.get(key('My Selections', 'Selection 1'))).toEqual(2);
      expect(readMember).not.toHaveBeenCalled();
    });

    it('only counts included observations when a filter is provided', () => {
      // e.g. the observations from samples in the selected sample sets.
      const sizes = getSetSizes(tree, new Set(['a', 'c', 'd']));
      expect(sizes.get(key('Cell Type', 'T cell', 'CD4'))).toEqual(1);
      expect(sizes.get(key('Cell Type', 'T cell', 'CD8'))).toEqual(1);
      expect(sizes.get(key('Cell Type', 'T cell'))).toEqual(2);
      expect(sizes.get(key('Cell Type', 'B cell'))).toEqual(1);
    });

    it('counts zero when no observations are included', () => {
      const sizes = getSetSizes(tree, new Set());
      expect(sizes.get(key('Cell Type', 'T cell'))).toEqual(0);
      expect(sizes.get(key('Cell Type', 'B cell'))).toEqual(0);
    });
  });

  describe('getTreeItems', () => {
    it('nests items and looks up colors by path, with a default', () => {
      const red = [255, 0, 0];
      const gray = [128, 128, 128];
      const items = getTreeItems(tree, [{ path: ['Cell Type', 'T cell', 'CD4'], color: red }], gray);
      expect(items.map(item => item.nodeKey)).toEqual([key('Cell Type'), key('Empty hierarchy')]);
      const tCell = items[0].children[0];
      expect(tCell.path).toEqual(['Cell Type', 'T cell']);
      expect(tCell.level).toEqual(1);
      expect(tCell.color).toBe(gray);
      expect(tCell.children.map(item => [item.title, item.color, item.isLeaf])).toEqual([
        ['CD4', red, true],
        ['CD8', gray, true],
      ]);
    });
  });

  describe('getDropPosition', () => {
    const rect = { top: 100, bottom: 132, height: 32 };
    it('drops before the row in its top quarter', () => {
      expect(getDropPosition(100, rect)).toEqual(-1);
      expect(getDropPosition(108, rect)).toEqual(-1);
    });
    it('drops inside the row in its middle', () => {
      expect(getDropPosition(109, rect)).toEqual(0);
      expect(getDropPosition(123, rect)).toEqual(0);
    });
    it('drops after the row in its bottom quarter', () => {
      expect(getDropPosition(124, rect)).toEqual(1);
      expect(getDropPosition(132, rect)).toEqual(1);
    });
    it('keeps a gap of at least 2px for short rows', () => {
      const short = { top: 0, bottom: 4, height: 4 };
      expect(getDropPosition(2, short)).toEqual(-1);
      expect(getDropPosition(3, short)).toEqual(1);
    });
  });
});
