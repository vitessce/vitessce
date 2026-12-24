import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
  render, screen, fireEvent, waitFor,
} from '@testing-library/react';
import { DEFAULT_DARK_COLOR } from '@vitessce/utils';
import { PlusButton } from './SetsManagerButtons.js';

vi.mock('@vitessce/vit-s', () => ({ useVitessceContainer: () => () => null }));
// The popover uses ResizeObserver, which jsdom does not have.
vi.stubGlobal('ResizeObserver', class {
  observe = vi.fn();

  unobserve = vi.fn();

  disconnect = vi.fn();
});

describe('PlusButton', () => {
  it('gives sets imported from CSV without a color the default color of the theme', async () => {
    const onImportTree = vi.fn();
    render(
      <PlusButton
        datatype="cell"
        theme="dark"
        onError={vi.fn()}
        onImportTree={onImportTree}
        onCreateLevelZeroNode={vi.fn()}
        importable
        editable
      />,
    );
    // Keep the file input that the import creates.
    let input: HTMLInputElement | undefined;
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName, options) => {
      const element = createElement(tagName, options);
      if (element instanceof HTMLInputElement) {
        input = element;
      }
      return element;
    });
    fireEvent.click(screen.getByRole('button', { name: '+' }));
    fireEvent.click(screen.getByRole('button', { name: /CSV/ }));
    vi.mocked(document.createElement).mockRestore();
    if (!input) throw new Error('No file input');

    const file = new File(['groupName,setName,obsId\nGroup,Set,cell-1'], 'sets.csv');
    Object.defineProperty(input, 'files', { value: [file] });
    fireEvent.change(input);

    await waitFor(() => expect(onImportTree).toHaveBeenCalled());
    expect(onImportTree.mock.lastCall?.[0].tree[0].children[0].color)
      .toEqual(DEFAULT_DARK_COLOR);
  });
});
