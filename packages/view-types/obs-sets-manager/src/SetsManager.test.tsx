import React from 'react';
import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
  render, screen, fireEvent, createEvent, within,
} from '@testing-library/react';
import type { SetColor, SetsTree } from '@vitessce/types';
import SetsManager from './SetsManager.js';

vi.mock('@vitessce/vit-s', () => ({ useVitessceContainer: () => () => null }));

const sets: SetsTree = {
  version: '0.1.3',
  tree: [{
    name: 'Cell Type',
    children: [
      { name: 'T cell', set: [['a', null], ['b', null]] },
      { name: 'B cell', set: [['c', null]] },
    ],
  }],
};
const additionalSets: SetsTree = {
  version: '0.1.3',
  tree: [{
    name: 'My Selections',
    children: [
      { name: 'Selection 1', set: [['a', null]] },
      { name: 'Selection 2', set: [['b', null]] },
    ],
  }],
};

// The same array in every render, as the coordination value would be.
const setColor: SetColor[] = [];

type SetsManagerProps = ComponentProps<typeof SetsManager>;

function renderManager(props: Partial<SetsManagerProps> = {}) {
  const callbacks = {
    onCheckNode: vi.fn(),
    onCheckGroup: vi.fn(),
    onCheckLevel: vi.fn(),
    onExpandNode: vi.fn(),
    onDropNode: vi.fn(),
    onNodeView: vi.fn(),
    onError: vi.fn(),
    onNodeSetColor: vi.fn(),
    onNodeSetName: vi.fn(),
    onNodeCheckNewName: vi.fn(() => false),
    onNodeRemove: vi.fn(),
    onImportTree: vi.fn(),
    onCreateLevelZeroNode: vi.fn(),
    onExportLevelZeroNodeJSON: vi.fn(),
    onExportLevelZeroNodeTabular: vi.fn(),
    onExportSetJSON: vi.fn(),
    onUnion: vi.fn(),
    onIntersection: vi.fn(),
    onComplement: vi.fn(),
  };
  const ui = (newProps: Partial<SetsManagerProps>) => (
    <SetsManager
      sets={sets}
      additionalSets={additionalSets}
      setColor={setColor}
      setSelection={[['Cell Type', 'T cell']]}
      setExpansion={[['Cell Type'], ['My Selections']]}
      levelSelection={null}
      hasColorEncoding
      datatype="cell"
      theme="light"
      hasCheckedSetsToUnion={false}
      hasCheckedSetsToIntersect={false}
      hasCheckedSetsToComplement={false}
      {...callbacks}
      {...newProps}
    />
  );
  const { rerender } = render(ui(props));
  return {
    ...callbacks,
    rerender: (newProps: Partial<SetsManagerProps>) => rerender(ui(newProps)),
  };
}

// jsdom has no DragEvent, so set the pointer position on a generic event.
function drag(
  type: 'dragStart' | 'dragOver' | 'dragEnd' | 'drop', element: HTMLElement, clientY = 0,
) {
  const event = createEvent[type](element, { dataTransfer: { setData: vi.fn() } });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(element, event);
}

function row(name: string) {
  const element = screen.getByRole('button', { name }).closest<HTMLElement>('.MuiTreeItem-content');
  if (!element) throw new Error(`No row for ${name}`);
  return element;
}

const checkbox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const iconContainer = (name: string) => {
  const element = row(name).querySelector('.MuiTreeItem-iconContainer');
  if (!element) throw new Error(`No icon container for ${name}`);
  return element;
};

describe('SetsManager.js', () => {
  it('shows checked state, counts, and expansion from the coordination values', () => {
    renderManager();
    expect(checkbox('Uncheck T cell').checked).toBe(true);
    expect(checkbox('Check B cell').checked).toBe(false);
    expect(checkbox('Check Cell Type').dataset.indeterminate).toEqual('true');
    expect(within(row('T cell')).getByText('2')).toBeTruthy();
    expect(within(row('B cell')).getByText('1')).toBeTruthy();
    expect(row('Cell Type').closest('[role="treeitem"]')?.getAttribute('aria-expanded')).toEqual('true');
  });

  it('also has a shortened count for narrow views, with the full count on hover', () => {
    const bigSet = Array.from({ length: 2976 }, (_, i): [string, null] => [`cell-${i}`, null]);
    renderManager({
      additionalSets: {
        version: '0.1.3',
        tree: [{ name: 'Big', children: [{ name: 'Many', set: bigSet }] }],
      },
      setExpansion: [['Big']],
    });
    expect(within(row('Many')).getByText('2,976')).toBeTruthy();
    expect(within(row('Many')).getByText('3K').title).toEqual('2,976');
  });

  it('calls onCheckNode with the path and the new checked state', () => {
    const { onCheckNode } = renderManager();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Uncheck T cell' }));
    expect(onCheckNode).toHaveBeenLastCalledWith(['Cell Type', 'T cell'], false);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Check B cell' }));
    expect(onCheckNode).toHaveBeenLastCalledWith(['Cell Type', 'B cell'], true);
  });

  it('unchecks every set of a partly checked hierarchy via its checkbox', () => {
    const { onCheckGroup } = renderManager();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Check Cell Type' }));
    expect(onCheckGroup).toHaveBeenLastCalledWith(['Cell Type'], false);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Check My Selections' }));
    expect(onCheckGroup).toHaveBeenLastCalledWith(['My Selections'], true);
  });

  it('colors by the first level of a hierarchy via its droplet', () => {
    const { onCheckLevel } = renderManager({
      setSelection: [['Cell Type', 'T cell'], ['Cell Type', 'B cell']],
      levelSelection: { levelZeroPath: ['Cell Type'], levelIndex: 1 },
    });
    const droplet = screen.getByRole('button', { name: 'Color by Cell Type' });
    expect(droplet.getAttribute('aria-pressed')).toEqual('true');
    expect(screen.getByRole('button', { name: 'Color by My Selections' }).getAttribute('aria-pressed')).toEqual('false');
    fireEvent.click(screen.getByRole('button', { name: 'Color by My Selections' }));
    expect(onCheckLevel).toHaveBeenLastCalledWith('My Selections', 1);
  });

  it('shows the droplet as outlined when cells are colored by something else', () => {
    renderManager({
      levelSelection: { levelZeroPath: ['Cell Type'], levelIndex: 1 },
      hasColorEncoding: false,
    });
    expect(screen.getByRole('button', { name: 'Color by Cell Type' }).getAttribute('aria-pressed')).toEqual('false');
  });

  it('calls onExpandNode with the item id when a hierarchy is collapsed', () => {
    const { onExpandNode } = renderManager();
    fireEvent.click(iconContainer('Cell Type'));
    // Like rc-tree, each tree (data and user-defined sets) reports its own expanded keys.
    expect(onExpandNode).toHaveBeenLastCalledWith([], 'Cell Type', false);
  });

  it('shows the current state of sets that changed while their hierarchy was collapsed', () => {
    const { rerender } = renderManager({ setExpansion: [] });
    rerender({ setExpansion: [], setSelection: [['Cell Type', 'B cell']] });
    rerender({ setExpansion: [['Cell Type']], setSelection: [['Cell Type', 'B cell']] });
    expect(checkbox('Uncheck B cell').checked).toBe(true);
    expect(checkbox('Check T cell').checked).toBe(false);
  });

  it('does not expand or collapse when expandable is false', () => {
    const { onExpandNode } = renderManager({ expandable: false });
    fireEvent.click(iconContainer('Cell Type'));
    expect(onExpandNode).not.toHaveBeenCalled();
  });

  it('hides checkboxes when checkable is false', () => {
    renderManager({ checkable: false });
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
  });

  it('lets only user-defined set colors be changed, and only when editable', () => {
    renderManager();
    expect(screen.queryByRole('button', { name: 'Change color of T cell' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Change color of Selection 1' })).toBeTruthy();
  });

  it('hides editing controls when editable is false', () => {
    renderManager({ editable: false });
    expect(screen.queryByRole('button', { name: 'Change color of Selection 1' })).toBeNull();
  });

  it('only lets user-defined sets be dragged', () => {
    renderManager();
    expect(row('T cell').getAttribute('draggable')).toBeNull();
    expect(row('Selection 1').getAttribute('draggable')).toEqual('true');
  });

  it('does not let sets be dragged when draggable is false', () => {
    renderManager({ draggable: false });
    expect(row('Selection 1').getAttribute('draggable')).toBeNull();
  });

  it('drops with the same arguments that rc-tree passed to onDropNode', () => {
    const { onDropNode } = renderManager();
    const dragged = row('Selection 2');
    const target = row('Selection 1');
    target.getBoundingClientRect = () => new DOMRect(0, 100, 0, 32);
    drag('dragStart', dragged);
    // Top quarter of the first sibling: before index 0, so -1 + 0.
    drag('dragOver', target, 101);
    drag('drop', target, 101);
    expect(onDropNode).toHaveBeenLastCalledWith(
      'My Selections___Selection 1', 'My Selections___Selection 2', -1, true,
    );
    // Middle of the row: inside, so 0 + 0.
    drag('drop', target, 116);
    expect(onDropNode).toHaveBeenLastCalledWith(
      'My Selections___Selection 1', 'My Selections___Selection 2', 0, false,
    );
    // Bottom quarter of the second sibling: after index 1, so 1 + 1.
    dragged.getBoundingClientRect = target.getBoundingClientRect;
    drag('dragStart', target);
    drag('drop', dragged, 131);
    expect(onDropNode).toHaveBeenLastCalledWith(
      'My Selections___Selection 2', 'My Selections___Selection 1', 2, true,
    );
    drag('dragEnd', target);
  });

  it('does not drop an item onto itself or its descendants', () => {
    const { onDropNode } = renderManager();
    const dragged = row('My Selections');
    drag('dragStart', dragged);
    drag('drop', row('Selection 1'));
    drag('drop', dragged);
    expect(onDropNode).not.toHaveBeenCalled();
  });
});
