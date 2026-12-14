import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
  render, screen, fireEvent, createEvent, within,
} from '@testing-library/react';
import SetsManager from './SetsManager.js';

vi.mock('@vitessce/vit-s', () => ({ useVitessceContainer: () => () => null }));

const sets = {
  tree: [{
    name: 'Cell Type',
    children: [
      { name: 'T cell', set: [['a', null], ['b', null]] },
      { name: 'B cell', set: [['c', null]] },
    ],
  }],
};
const additionalSets = {
  tree: [{
    name: 'My Selections',
    children: [
      { name: 'Selection 1', set: [['a', null]] },
      { name: 'Selection 2', set: [['b', null]] },
    ],
  }],
};

// The same array in every render, as the coordination value would be.
const setColor = [];

function renderManager(props = {}) {
  const callbacks = {
    onCheckNode: vi.fn(),
    onCheckGroup: vi.fn(),
    onCheckLevel: vi.fn(),
    onExpandNode: vi.fn(),
    onDropNode: vi.fn(),
    onNodeView: vi.fn(),
  };
  const renderWithProps = renderFunc => newProps => renderFunc(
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
      {...callbacks}
      {...newProps}
    />,
  );
  const { rerender } = renderWithProps(render)(props);
  return { ...callbacks, rerender: renderWithProps(rerender) };
}

// jsdom has no DragEvent, so set the pointer position on a generic event.
function drag(type, element, clientY = 0) {
  const event = createEvent[type](element, { dataTransfer: { setData: vi.fn() } });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(element, event);
}

const row = name => screen.getByRole('button', { name }).closest('.MuiTreeItem-content');

describe('SetsManager.js', () => {
  it('shows checked state, counts, and expansion from the coordination values', () => {
    renderManager();
    expect(screen.getByRole('checkbox', { name: 'Uncheck T cell' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Check B cell' }).checked).toBe(false);
    expect(screen.getByRole('checkbox', { name: 'Check Cell Type' }).dataset.indeterminate).toEqual('true');
    expect(within(row('T cell')).getByText('2')).toBeTruthy();
    expect(within(row('B cell')).getByText('1')).toBeTruthy();
    expect(row('Cell Type').closest('[role="treeitem"]').getAttribute('aria-expanded')).toEqual('true');
  });

  it('also has a shortened count for narrow views, with the full count on hover', () => {
    const bigSet = Array.from({ length: 2976 }, (_, i) => [`cell-${i}`, null]);
    renderManager({
      additionalSets: { tree: [{ name: 'Big', children: [{ name: 'Many', set: bigSet }] }] },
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
    const iconContainer = row('Cell Type').querySelector('.MuiTreeItem-iconContainer');
    fireEvent.click(iconContainer);
    // Like rc-tree, each tree (data and user-defined sets) reports its own expanded keys.
    expect(onExpandNode).toHaveBeenLastCalledWith([], 'Cell Type', false);
  });

  it('shows the current state of sets that changed while their hierarchy was collapsed', () => {
    const { rerender } = renderManager({ setExpansion: [] });
    rerender({ setExpansion: [], setSelection: [['Cell Type', 'B cell']] });
    rerender({ setExpansion: [['Cell Type']], setSelection: [['Cell Type', 'B cell']] });
    expect(screen.getByRole('checkbox', { name: 'Uncheck B cell' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Check T cell' }).checked).toBe(false);
  });

  it('does not expand or collapse when expandable is false', () => {
    const { onExpandNode } = renderManager({ expandable: false });
    fireEvent.click(row('Cell Type').querySelector('.MuiTreeItem-iconContainer'));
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
    target.getBoundingClientRect = () => ({ top: 100, bottom: 132, height: 32 });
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
